// Kafka Connect config generator: JDBC source/sink, S3 sink, Elasticsearch sink.
// Class names are the Confluent/Aiven community connectors most teams deploy;
// verify the class + keys against the plugin actually installed on your workers.
export const CONNECT_TYPES = {
  'jdbc-source': { label: 'JDBC source (DB → Kafka)', cls: 'io.confluent.connect.jdbc.JdbcSourceConnector' },
  'jdbc-sink': { label: 'JDBC sink (Kafka → DB)', cls: 'io.confluent.connect.jdbc.JdbcSinkConnector' },
  's3-sink': { label: 'S3 sink (Kafka → S3)', cls: 'io.confluent.connect.s3.S3SinkConnector' },
  'es-sink': { label: 'Elasticsearch sink', cls: 'io.confluent.connect.elasticsearch.ElasticsearchSinkConnector' },
};
const SMT = {
  flatten: { type: 'org.apache.kafka.connect.transforms.Flatten$Value', extra: { 'transforms.flatten.delimiter': '_' },
    note: 'Flatten$Value turns nested Debezium/JSON into flat columns a JDBC sink can map.' },
  'extract-key': { type: 'org.apache.kafka.connect.transforms.ExtractField$Key', extra: { 'transforms.extract.field': 'id' },
    note: 'ExtractField$Key promotes one field to the record key — required for upsert/delete semantics in most sinks.' },
  'timestamp-router': { type: 'org.apache.kafka.connect.transforms.TimestampRouter', extra: { 'transforms.tsrouter.topic.format': '${topic}-${timestamp}', 'transforms.tsrouter.timestamp.format': 'yyyyMMdd' },
    note: 'TimestampRouter partitions output topics by date — check downstream consumers expect the suffixed names.' },
  'insert-source': { type: 'org.apache.kafka.connect.transforms.InsertField$Value', extra: { 'transforms.insert.static.field': 'source_system', 'transforms.insert.static.value': 'kafka-connect' },
    note: 'InsertField stamps provenance on every record.' },
  'regex-router': { type: 'org.apache.kafka.connect.transforms.RegexRouter', extra: { 'transforms.router.regex': '^(.*)\\.(.*)\\.(.*)$', 'transforms.router.replacement': '$3' },
    note: 'RegexRouter strips Debezium topic prefixes (prefix.schema.table → table).' },
};
export function generateConnect(v) {
  const errors = []; const warnings = [];
  const type = CONNECT_TYPES[v.type] ? v.type : 'jdbc-sink';
  const name = (v.name || 'connect-connector').trim();
  const topics = String(v.topics || '').split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
  const tasks = Math.max(1, Math.round(Number(v.tasksMax) || 1));
  if (type !== 'jdbc-source' && !topics.length) errors.push('Sink connectors need at least one topic.');
  if (type === 'jdbc-source' && !String(v.tableWhitelist || '').trim()) errors.push('JDBC source needs a table whitelist — never capture every table in the database by accident.');
  if (errors.length) return { errors };
  const avro = v.format === 'avro';
  const cfg = {
    name,
    config: {
      'connector.class': CONNECT_TYPES[type].cls,
      'tasks.max': String(tasks),
      'key.converter': avro ? 'io.confluent.connect.avro.AvroConverter' : 'org.apache.kafka.connect.json.JsonConverter',
      'value.converter': avro ? 'io.confluent.connect.avro.AvroConverter' : 'org.apache.kafka.connect.json.JsonConverter',
      ...(avro ? { 'key.converter.schema.registry.url': v.schemaRegistry || 'http://schema-registry:8081',
                   'value.converter.schema.registry.url': v.schemaRegistry || 'http://schema-registry:8081' }
               : { 'key.converter.schemas.enable': 'false', 'value.converter.schemas.enable': 'false' }),
      'errors.tolerance': v.dlq === 'off' ? 'none' : 'all',
      ...(v.dlq === 'off' ? {} : { 'errors.deadletterqueue.topic.name': `${name}-dlq`,
        'errors.deadletterqueue.topic.replication.factor': '3',
        'errors.deadletterqueue.context.headers.enable': 'true', 'errors.log.enable': 'true' }),
    },
  };
  const c = cfg.config;
  if (type === 'jdbc-source') Object.assign(c, {
    'connection.url': v.jdbcUrl || 'jdbc:postgresql://db.internal:5432/appdb',
    'connection.user': v.user || 'connect_reader',
    'connection.password': '${file:/run/secrets/connect.properties:connection.password}',
    'table.whitelist': v.tableWhitelist.trim(),
    mode: v.jdbcMode || 'timestamp+incrementing',
    ...(v.jdbcMode === 'incrementing' || !v.jdbcMode || v.jdbcMode === 'timestamp+incrementing'
      ? { 'incrementing.column.name': v.incrementingColumn || 'id' } : {}),
    ...(v.jdbcMode === 'timestamp' || v.jdbcMode === 'timestamp+incrementing' || !v.jdbcMode
      ? { 'timestamp.column.name': v.timestampColumn || 'updated_at' } : {}),
    'topic.prefix': v.topicPrefix || 'jdbc-',
    'poll.interval.ms': '5000', 'batch.max.rows': '1000',
  });
  if (type === 'jdbc-sink') Object.assign(c, {
    topics: topics.join(','),
    'connection.url': v.jdbcUrl || 'jdbc:postgresql://warehouse.internal:5432/analytics',
    'connection.user': v.user || 'connect_writer',
    'connection.password': '${file:/run/secrets/connect.properties:connection.password}',
    'insert.mode': v.insertMode || 'upsert',
    'pk.mode': v.pkMode || 'record_key',
    ...((v.pkMode || 'record_key') === 'record_value' ? { 'pk.fields': v.pkFields || 'id' } : {}),
    'auto.create': v.autoCreate === 'on' ? 'true' : 'false',
    'auto.evolve': 'false',
    'delete.enabled': v.deleteEnabled === 'on' ? 'true' : 'false',
    'batch.size': '1000',
  });
  if (type === 's3-sink') Object.assign(c, {
    topics: topics.join(','),
    's3.bucket.name': v.bucket || 'lake-raw',
    's3.region': v.region || 'ap-south-1',
    'storage.class': 'io.confluent.connect.s3.storage.S3Storage',
    'format.class': v.s3Format === 'json' ? 'io.confluent.connect.s3.format.json.JsonFormat'
      : 'io.confluent.connect.s3.format.parquet.ParquetFormat',
    'partitioner.class': 'io.confluent.connect.storage.partitioner.TimeBasedPartitioner',
    'partition.duration.ms': '3600000', 'path.format': "'year'=YYYY/'month'=MM/'day'=dd/'hour'=HH",
    'locale': 'en', 'timezone': 'UTC',
    'flush.size': String(Math.max(1, Number(v.flushSize) || 10000)),
    'rotate.interval.ms': '3600000',
    'schema.compatibility': 'BACKWARD',
  });
  if (type === 'es-sink') Object.assign(c, {
    topics: topics.join(','),
    'connection.url': v.esUrl || 'http://elasticsearch:9200',
    'type.name': '_doc', 'key.ignore': 'false', 'schema.ignore': 'true',
    'behavior.on.null.values': v.deleteEnabled === 'on' ? 'delete' : 'ignore',
    'batch.size': '2000',
  });
  // SMT chain
  const chosen = String(v.smts || '').split(',').map((s) => s.trim()).filter((s) => SMT[s]);
  if (chosen.length) {
    const aliases = { flatten: 'flatten', 'extract-key': 'extract', 'timestamp-router': 'tsrouter', 'insert-source': 'insert', 'regex-router': 'router' };
    c.transforms = chosen.map((s) => aliases[s]).join(',');
    for (const s of chosen) {
      c[`transforms.${aliases[s]}.type`] = SMT[s].type;
      Object.assign(c, SMT[s].extra);
      warnings.push(SMT[s].note);
    }
  }
  if (type === 'jdbc-source' && (v.jdbcMode || 'timestamp+incrementing') === 'bulk')
    warnings.push('Bulk mode re-reads the whole table every poll — fine for tiny dimension tables, a self-inflicted load test on anything else.');
  if (type === 'jdbc-source')
    warnings.push('JDBC source is polling, not CDC: deletes are invisible and sub-poll-interval updates collapse. If deletes matter, that is the Debezium generator next door.');
  if (type === 'jdbc-sink' && v.deleteEnabled === 'on' && (v.pkMode || 'record_key') === 'none')
    warnings.push('delete.enabled with pk.mode=none cannot work — deletes need a primary key to target.');
  if (type === 's3-sink')
    warnings.push('flush.size × tasks.max decides file size. Too small = small-file swamp in the lake; too large = long latency before data lands. One file per partition per flush, per task.');
  if (tasks > 1 && type === 'jdbc-source')
    warnings.push('JDBC source tasks parallelise across tables, not within one table. One big table still gets one task.');
  if (v.dlq !== 'off') warnings.push(`errors.tolerance=all sends poison records to ${name}-dlq instead of killing the task — someone must actually monitor that topic, or it is a silent data-loss bucket.`);
  const json = JSON.stringify(cfg, null, 2);
  const properties = Object.entries(c).map(([k, val]) => `${k}=${val}`).join('\n');
  const curl = `curl -X POST http://localhost:8083/connectors \\\n  -H 'Content-Type: application/json' \\\n  -d @${name}.json`;
  return { errors, warnings, json, properties, curl, label: CONNECT_TYPES[type].label };
}
