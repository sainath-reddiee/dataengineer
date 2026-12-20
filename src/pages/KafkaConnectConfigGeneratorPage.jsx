// src/pages/KafkaConnectConfigGeneratorPage.jsx (Batch T4 · I6)
import { useMemo, useState } from 'react';
import { Plug } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { generateConnect, CONNECT_TYPES } from '@/lib/tools/kafkaConnect';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'JDBC source or Debezium?', a: 'JDBC source polls: simple, works anywhere with a JDBC driver, but deletes are invisible and updates inside one poll interval collapse. Debezium reads the transaction log: true CDC with deletes and ordering, at the cost of WAL/binlog prerequisites. If downstream must reflect deletes, polling is the wrong tool however easy the config looks.' },
  { q: 'What should tasks.max be?', a: 'For sinks, up to the topic partition count — each task consumes a subset of partitions. For JDBC source, tasks parallelise across tables, not within one. For S3 sink, tasks × flush.size decides file count and size. More tasks than partitions or tables just idle.' },
  { q: 'Upsert needs what, exactly?', a: 'A primary key the sink can target: pk.mode=record_key (key on the Kafka record) or record_value with pk.fields, plus insert.mode=upsert. Deletes additionally need delete.enabled=true and tombstone records. Most “upsert is not updating” bugs are a missing or null key, which is why the ExtractField SMT preset exists.' },
  { q: 'errors.tolerance=all — safe?', a: 'It keeps the task alive by routing poison records to a dead-letter topic with context headers. It is safe only if someone monitors that DLQ; otherwise it converts loud failures into silent data loss. The generator wires the DLQ and says so in the warnings.' },
  { q: 'Which SMTs do Debezium payloads usually need?', a: 'RegexRouter to strip prefix.schema. from topic names, Flatten$Value if the sink needs flat columns, and ExtractField$Key to promote the id to the record key for upserts. Order matters: transforms run in the listed sequence.' },
  { q: 'Are these class names universal?', a: 'They are the Confluent community connectors most clusters run (JDBC, S3, Elasticsearch). Aiven and vendor forks use different class names and some different keys — verify against the plugins actually installed on your workers (GET /connector-plugins) before applying.' },
];
const PRESETS = [
  { label: 'JDBC sink upsert', v: { type: 'jdbc-sink', name: 'orders-sink', topics: 'orders', tasksMax: '4', format: 'avro', schemaRegistry: 'http://schema-registry:8081', jdbcUrl: 'jdbc:postgresql://warehouse.internal:5432/analytics', user: 'connect_writer', tableWhitelist: '', jdbcMode: 'timestamp+incrementing', incrementingColumn: 'id', timestampColumn: 'updated_at', topicPrefix: 'jdbc-', insertMode: 'upsert', pkMode: 'record_key', pkFields: 'id', autoCreate: 'off', deleteEnabled: 'on', bucket: '', region: 'ap-south-1', s3Format: 'parquet', flushSize: '10000', esUrl: '', smts: 'flatten,extract-key', dlq: 'on' } },
  { label: 'S3 sink (Parquet lake)', v: { type: 's3-sink', name: 'events-to-lake', topics: 'clickstream', tasksMax: '6', format: 'avro', schemaRegistry: 'http://schema-registry:8081', jdbcUrl: '', user: '', tableWhitelist: '', jdbcMode: 'timestamp+incrementing', incrementingColumn: 'id', timestampColumn: 'updated_at', topicPrefix: 'jdbc-', insertMode: 'upsert', pkMode: 'record_key', pkFields: 'id', autoCreate: 'off', deleteEnabled: 'off', bucket: 'lake-raw', region: 'ap-south-1', s3Format: 'parquet', flushSize: '50000', esUrl: '', smts: '', dlq: 'on' } },
  { label: 'JDBC source polling', v: { type: 'jdbc-source', name: 'dim-source', topics: '', tasksMax: '2', format: 'json', schemaRegistry: '', jdbcUrl: 'jdbc:postgresql://db.internal:5432/appdb', user: 'connect_reader', tableWhitelist: 'public.customers,public.products', jdbcMode: 'timestamp+incrementing', incrementingColumn: 'id', timestampColumn: 'updated_at', topicPrefix: 'jdbc-', insertMode: 'upsert', pkMode: 'record_key', pkFields: 'id', autoCreate: 'off', deleteEnabled: 'off', bucket: '', region: 'ap-south-1', s3Format: 'parquet', flushSize: '10000', esUrl: '', smts: '', dlq: 'on' } },
];

export default function KafkaConnectConfigGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('kafka-connect-config-generator', { v: (patch) => setV((p) => ({ ...p, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => generateConnect(v), [v]);
  return (
    <ToolPageShell slug="kafka-connect-config-generator" name="Kafka Connect Config Generator"
      seoTitle="Kafka Connect Config Generator — JDBC, S3 & Elasticsearch, SMTs + DLQ"
      seoDescription="Generate Kafka Connect connector JSON for JDBC source/sink, S3 sink and Elasticsearch sink with converters, SMT chains, upsert keys and dead-letter queue wiring. Client-side."
      keywords="kafka connect jdbc sink config, s3 sink connector config, kafka connect smt flatten, errors tolerance dead letter queue"
      icon={Plug}
      intro="Pick a connector type and get deployable Kafka Connect JSON — converters, SMT chain, upsert/delete semantics and a dead-letter queue wired in — plus the warnings that decide whether it silently loses data. JDBC source, JDBC sink, S3 sink and Elasticsearch sink covered."
      guide={[
        { h: 'The three decisions inside every connector config', p: [
          'Keys decide semantics. Upsert and delete only work with a real primary key — record key or pk.fields — and most broken sinks trace back to a null or missing key, not the connector. Error handling decides failure mode: tolerance none kills the task loudly, tolerance all with a DLQ keeps it running and moves the problem to a topic somebody must watch. And tasks.max decides parallelism against partitions, tables or files depending on connector type; copying a number from a blog post is how you get idle tasks or a small-file swamp.',
          'SMTs are the glue for Debezium-shaped data: RegexRouter strips topic prefixes, Flatten turns nested envelopes into sink columns, ExtractField promotes the id to the record key. They run in listed order, and each one is a place a record can fail — which is another reason the DLQ headers are enabled here.',
        ] },
        { h: 'Honest limits', p: [
          'Class names and keys target the Confluent community connectors; Aiven/vendor forks differ, so check GET /connector-plugins on your workers. This generator does not validate that your JDBC URL, bucket or index exists, that converters match the actual topic format, or that the sink table schema matches the record schema — auto.create is off by default because letting a connector invent production tables is how types go wrong quietly.',
        ], list: [
          'JDBC source polls — deletes invisible; use Debezium for true CDC.',
          'DLQ on by default; monitor it or it is silent data loss.',
          'Secrets are file-provider placeholders, never typed here.',
          'S3: tasks × flush.size = file size and count. Do the arithmetic.',
        ] },
      ]} faq={FAQ}>
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Connector</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Type" value={v.type} onChange={set('type')}>
                {Object.entries(CONNECT_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
              </SelectField>
              <Field label="Connector name" value={v.name} onChange={set('name')} />
              <Field label="Topics (sinks)" value={v.topics} onChange={set('topics')} />
              <Field label="tasks.max" type="number" min="1" value={v.tasksMax} onChange={set('tasksMax')} />
              <SelectField label="Format" value={v.format} onChange={set('format')}>
                <option value="avro">Avro + Schema Registry</option><option value="json">JSON (no schema)</option>
              </SelectField>
              <Field label="Schema Registry URL" value={v.schemaRegistry} onChange={set('schemaRegistry')} />
              <Field label="JDBC URL" value={v.jdbcUrl} onChange={set('jdbcUrl')} />
              <Field label="DB user" value={v.user} onChange={set('user')} />
              <Field label="JDBC source tables" value={v.tableWhitelist} onChange={set('tableWhitelist')} hint="Whitelist, comma-separated" />
              <SelectField label="JDBC source mode" value={v.jdbcMode} onChange={set('jdbcMode')}>
                <option value="timestamp+incrementing">timestamp + incrementing</option>
                <option value="incrementing">incrementing</option><option value="timestamp">timestamp</option>
                <option value="bulk">bulk (whole table)</option>
              </SelectField>
              <SelectField label="Sink insert mode" value={v.insertMode} onChange={set('insertMode')}>
                <option value="upsert">upsert</option><option value="insert">insert</option><option value="update">update</option>
              </SelectField>
              <SelectField label="Primary key mode" value={v.pkMode} onChange={set('pkMode')}>
                <option value="record_key">record_key</option><option value="record_value">record_value (pk.fields)</option>
                <option value="kafka">kafka (topic/partition/offset)</option><option value="none">none</option>
              </SelectField>
              <Field label="S3 bucket" value={v.bucket} onChange={set('bucket')} />
              <Field label="S3 flush.size (records/file)" type="number" min="1" value={v.flushSize} onChange={set('flushSize')} />
              <SelectField label="Dead-letter queue" value={v.dlq} onChange={set('dlq')}>
                <option value="on">On (tolerance=all)</option><option value="off">Off (fail the task)</option>
              </SelectField>
              <SelectField label="Delete handling" value={v.deleteEnabled} onChange={set('deleteEnabled')}>
                <option value="on">Propagate deletes/tombstones</option><option value="off">Ignore deletes</option>
              </SelectField>
            </div>
            <label className="block"><span className="text-sm font-medium text-ink">SMT chain (comma list: flatten, extract-key, regex-router, timestamp-router, insert-source)</span>
              <input className={inputCls} value={v.smts} onChange={set('smts')} /></label>
            <PrivacyNote>passwords are placeholders in the output — never paste a real secret into any web page.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">{r.label || 'Connector config'}</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && <>
              <CodeBlock code={r.json} filename={`${v.name || 'connector'}.json`} />
              <CodeBlock code={r.curl} />
              <details><summary className="cursor-pointer text-sm font-medium text-ink">Properties format (standalone worker)</summary>
                <CodeBlock code={r.properties} filename={`${v.name || 'connector'}.properties`} /></details>
              <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                {r.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            </>}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/how-to/how-to-configure-kafka-connect-transforms-and-dlq', label: 'Configure Kafka Connect transforms and DLQ', why: 'SMT + dead-letter walkthrough' },
          { href: '/glossary/kafka-connect', label: 'Kafka Connect (glossary)', why: 'workers, tasks and converters in one page' },
          { href: '/tools/kafka-consumer-lag-calculator', label: 'Kafka Consumer Lag Calculator', why: 'is the sink keeping up with the topic?' },
          { href: '/tools/kafka-partition-calculator', label: 'Kafka Partition Calculator', why: 'partitions cap sink task parallelism' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
