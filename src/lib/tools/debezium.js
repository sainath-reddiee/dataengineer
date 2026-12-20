// Debezium CDC connector config generator (Postgres/MySQL/SQL Server/MongoDB).
// Config keys follow Debezium 2.x/3.x naming; verify against your deployed
// version — keys are renamed between majors occasionally. Secrets are placeholders.
export const DEBEZIUM_SOURCES = {
  postgres: { label: 'PostgreSQL', cls: 'io.debezium.connector.postgresql.PostgresConnector', port: 5432,
    snapshots: ['initial', 'initial_only', 'never', 'when_needed', 'exported', 'custom'],
    checklist: ['wal_level = logical on the server (restart required)', 'REPLICATION privilege for the connector user',
      'A publication covering the captured tables (or let Debezium create one — needs CREATE on the database)',
      'REPLICA IDENTITY FULL on tables where you need before-images for updates/deletes',
      'max_replication_slots / max_wal_senders headroom; an abandoned slot pins WAL and can fill the disk'] },
  mysql: { label: 'MySQL', cls: 'io.debezium.connector.mysql.MySqlConnector', port: 3306,
    snapshots: ['initial', 'initial_only', 'never', 'when_needed', 'schema_only', 'schema_only_recovery'],
    checklist: ['binlog_format = ROW and binlog_row_image = FULL', 'REPLICATION SLAVE + REPLICATION CLIENT grants',
      'Unique server.id per connector (and not colliding with real replicas)',
      'GTID mode recommended; snapshot locking needs RELOAD / LOCK TABLES or use snapshot.locking.mode=none with care'] },
  sqlserver: { label: 'SQL Server', cls: 'io.debezium.connector.sqlserver.SqlServerConnector', port: 1433,
    snapshots: ['initial', 'initial_only', 'never', 'when_needed', 'schema_only'],
    checklist: ['CDC enabled on the database (sys.sp_cdc_enable_db) and per table (sys.sp_cdc_enable_table)',
      'SQL Server Agent running — CDC capture jobs depend on it',
      'Connector user in db_owner or with SELECT on cdc change tables',
      'Snapshot isolation / READ_COMMITTED_SNAPSHOT for consistent initial snapshot'] },
  mongodb: { label: 'MongoDB', cls: 'io.debezium.connector.mongodb.MongoDbConnector', port: 27017,
    snapshots: ['initial', 'initial_only', 'never', 'when_needed'],
    checklist: ['Replica set or sharded cluster required — change streams do not work on standalone mongod',
      'read concern majority / write concern majority for change-stream resume safety',
      'User with read on captured databases + changeStream privileges'] },
};
export function generateDebezium(v) {
  const errors = []; const warnings = [];
  const src = DEBEZIUM_SOURCES[v.source] || DEBEZIUM_SOURCES.postgres;
  const name = (v.name || 'cdc-connector').trim();
  const tables = String(v.tables || '').split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
  if (!tables.length) errors.push('List at least one table/collection to capture (schema.table, one per line).');
  if (!String(v.topicPrefix || '').trim()) errors.push('Topic prefix is required — Debezium names topics <prefix>.<schema>.<table>.');
  if (errors.length) return { errors };
  const avro = v.format === 'avro';
  if (avro && !String(v.schemaRegistry || '').trim()) warnings.push('Avro chosen without a Schema Registry URL — config uses a placeholder; the connector will not start until it points at a real registry.');
  const cfg = {
    name,
    config: {
      'connector.class': src.cls,
      'tasks.max': '1',
      'topic.prefix': v.topicPrefix.trim(),
      'database.hostname': v.hostname || 'db.internal',
      'database.port': String(v.port || src.port),
      'database.user': v.user || 'debezium',
      'database.password': '${file:/run/secrets/debezium.properties:database.password}',
      ...(v.source === 'mongodb'
        ? { 'mongodb.connection.string': `mongodb://${v.hostname || 'mongo.internal'}:${v.port || src.port}/?replicaSet=rs0`,
            'collection.include.list': tables.join(',') }
        : { 'database.dbname': v.dbname || 'appdb', 'table.include.list': tables.join(',') }),
      'snapshot.mode': v.snapshotMode || 'initial',
      'key.converter': avro ? 'io.confluent.connect.avro.AvroConverter' : 'org.apache.kafka.connect.json.JsonConverter',
      'value.converter': avro ? 'io.confluent.connect.avro.AvroConverter' : 'org.apache.kafka.connect.json.JsonConverter',
      ...(avro ? { 'key.converter.schema.registry.url': v.schemaRegistry || 'http://schema-registry:8081',
                   'value.converter.schema.registry.url': v.schemaRegistry || 'http://schema-registry:8081' }
               : { 'key.converter.schemas.enable': 'false', 'value.converter.schemas.enable': 'false' }),
      'tombstones.on.delete': v.tombstones === 'off' ? 'false' : 'true',
      'decimal.handling.mode': v.decimalMode || 'string',
      'heartbeat.interval.ms': '10000',
    },
  };
  if (v.source === 'postgres') Object.assign(cfg.config, {
    'plugin.name': 'pgoutput',
    'slot.name': (v.slotName || name.replace(/[^a-z0-9_]/gi, '_').toLowerCase()),
    'publication.name': v.publication || 'dbz_publication',
    'publication.autocreate.mode': 'filtered',
  });
  if (v.source === 'mysql') Object.assign(cfg.config, {
    'database.server.id': String(v.serverId || 184054),
    'schema.history.internal.kafka.bootstrap.servers': v.bootstrap || 'kafka:9092',
    'schema.history.internal.kafka.topic': `schema-history.${name}`,
  });
  if (v.source === 'sqlserver') cfg.config['database.names'] = v.dbname || 'appdb';
  if (v.unwrap !== 'off') {
    cfg.config.transforms = 'unwrap';
    cfg.config['transforms.unwrap.type'] = 'io.debezium.transforms.ExtractNewRecordState';
    cfg.config['transforms.unwrap.drop.tombstones'] = v.tombstones === 'off' ? 'true' : 'false';
    cfg.config['transforms.unwrap.delete.handling.mode'] = v.deleteMode || 'rewrite';
    cfg.config['transforms.unwrap.add.fields'] = 'op,source.ts_ms,source.lsn';
    warnings.push('ExtractNewRecordState flattens the envelope: downstream sees the row, not before/after. Keep the raw topic too if audit/replay matters — you cannot reconstruct before-images from the flattened stream.');
  }
  if ((v.snapshotMode || 'initial') === 'never')
    warnings.push('snapshot.mode=never: only changes from now on are captured. Existing rows never reach Kafka unless something else backfills them.');
  if ((v.snapshotMode || 'initial') === 'initial')
    warnings.push('snapshot.mode=initial reads the whole table first — size the snapshot window, watch source load and replica lag, and expect a long first run on big tables.');
  warnings.push('tasks.max is 1: a Debezium source connector is a single ordered log reader. Parallelism comes from topic partitions downstream, not more tasks.');
  const json = JSON.stringify(cfg, null, 2);
  const curl = `curl -X POST http://localhost:8083/connectors \\\n  -H 'Content-Type: application/json' \\\n  -d @${name}.json`;
  return { errors, warnings, json, curl, checklist: src.checklist, sourceLabel: src.label,
    topics: tables.map((t) => `${v.topicPrefix.trim()}.${t}`) };
}
