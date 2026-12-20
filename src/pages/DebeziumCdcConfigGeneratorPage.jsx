// src/pages/DebeziumCdcConfigGeneratorPage.jsx (Batch T3 · I5)
import { useMemo, useState } from 'react';
import { Radio } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { generateDebezium, DEBEZIUM_SOURCES } from '@/lib/tools/debezium';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Which snapshot mode should I start with?', a: 'initial for a new connector: snapshot existing rows, then stream changes — the only mode that gives downstream a complete table. never streams changes only and leaves existing rows missing unless something else backfills. initial_only snapshots and stops, useful for a one-off load. On large tables the initial snapshot is the risky part: window it, watch source load and replica lag.' },
  { q: 'Why is tasks.max 1? How do I parallelise?', a: 'A Debezium source is a single ordered log reader — one task reads the WAL/binlog in order. Parallelism lives downstream: topic partitions and consumer parallelism. Splitting capture means multiple connectors over disjoint table sets, each with its own slot/server-id.' },
  { q: 'Unwrap (ExtractNewRecordState) or raw envelope?', a: 'Unwrap gives consumers the row plus op/ts fields — right for sinks and materialised tables. The raw envelope (before/after/source) is what you need for audit, replay and correct delete handling. Many teams land raw to a bronze topic and unwrap in a stream processor, keeping both options. Once you flatten at the connector, before-images are gone.' },
  { q: 'JSON or Avro?', a: 'Avro with Schema Registry gives schema evolution checks and compact payloads — the production default where a registry exists. JSON with schemas disabled is simpler to debug and fine for internal topics, but every consumer then owns its own parsing contract.' },
  { q: 'What breaks first in production?', a: 'Postgres: an abandoned replication slot pinning WAL until the disk fills — monitor slot lag and drop slots for deleted connectors. MySQL: server.id collisions and snapshot locking. Everywhere: schema changes the connector was not ready for, and decimal columns arriving as base64 bytes because decimal.handling.mode was left at the default (this generator sets it to string).' },
  { q: 'Are these config keys current?', a: 'Keys follow Debezium 2.x/3.x naming (topic.prefix, schema.history.internal.*). Debezium renames keys between majors occasionally, so diff against the docs for your deployed version before applying — especially snapshot modes, which differ per source database.' },
];
const PRESETS = [
  { label: 'Postgres orders', v: { source: 'postgres', name: 'orders-cdc', hostname: 'db.internal', port: '5432', user: 'debezium', dbname: 'appdb', topicPrefix: 'prod', tables: 'public.orders\npublic.customers', snapshotMode: 'initial', format: 'avro', schemaRegistry: 'http://schema-registry:8081', unwrap: 'on', deleteMode: 'rewrite', tombstones: 'on', decimalMode: 'string', slotName: '', publication: '', serverId: '', bootstrap: '' } },
  { label: 'MySQL inventory', v: { source: 'mysql', name: 'inventory-cdc', hostname: 'mysql.internal', port: '3306', user: 'debezium', dbname: 'inventory', topicPrefix: 'mysql', tables: 'inventory.products\ninventory.stock', snapshotMode: 'initial', format: 'json', schemaRegistry: '', unwrap: 'on', deleteMode: 'rewrite', tombstones: 'on', decimalMode: 'string', slotName: '', publication: '', serverId: '184054', bootstrap: 'kafka:9092' } },
  { label: 'Raw envelope (audit)', v: { source: 'postgres', name: 'audit-cdc', hostname: 'db.internal', port: '5432', user: 'debezium', dbname: 'appdb', topicPrefix: 'raw', tables: 'public.payments', snapshotMode: 'when_needed', format: 'avro', schemaRegistry: 'http://schema-registry:8081', unwrap: 'off', deleteMode: 'rewrite', tombstones: 'on', decimalMode: 'precise', slotName: '', publication: '', serverId: '', bootstrap: '' } },
];

export default function DebeziumCdcConfigGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('debezium-cdc-config-generator', { v: (patch) => setV((p) => ({ ...p, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => generateDebezium(v), [v]);
  const snapshots = DEBEZIUM_SOURCES[v.source]?.snapshots || ['initial'];
  return (
    <ToolPageShell slug="debezium-cdc-config-generator" name="Debezium CDC Config Generator"
      seoTitle="Debezium Connector Config Generator — Postgres, MySQL, SQL Server, MongoDB"
      seoDescription="Generate a Debezium CDC connector JSON with snapshot mode, unwrap SMT, Avro/JSON converters and the per-database prerequisite checklist (WAL, binlog, CDC). Client-side."
      keywords="debezium postgres connector config, debezium mysql config example, cdc kafka connect debezium, extractnewrecordstate"
      icon={Radio}
      intro="Pick the source database and tables; get a deployable Debezium connector JSON — snapshot mode, converters, unwrap transform, delete handling — plus the prerequisite checklist (logical WAL, binlog format, CDC enablement) that decides whether it starts at all."
      guide={[
        { h: 'The config is easy; the prerequisites are the job', p: [
          'Most Debezium failures are not JSON typos. Postgres needs wal_level=logical and a restart before any slot exists, a publication covering the tables, and REPLICA IDENTITY FULL where before-images matter. MySQL needs ROW binlog with FULL row image and a unique server.id. SQL Server needs CDC enabled per database and table with the Agent running. The generator emits the checklist for your source next to the config because that is the part that pages people.',
          'Snapshot mode is the second decision with consequences. initial gives downstream a complete table but reads the whole thing first; never is gentle on the source and silently incomplete. Choose based on whether consumers need existing rows, and plan the snapshot window like a migration, not a deploy.',
        ] },
        { h: 'Envelope, deletes and decimals', p: [
          'ExtractNewRecordState flattening is convenient and irreversible: downstream gets the row, not before/after. Land raw and unwrap in processing if audit or replay is plausible. Delete handling (rewrite vs drop vs none) and tombstones decide whether sinks can actually remove rows — get them wrong and deleted records live forever in the warehouse. Decimal handling is set to string here so money columns do not arrive as base64 bytes, the default that surprises every first-time Debezium user.',
        ], list: [
          'tasks.max stays 1 — one ordered log reader; parallelise downstream.',
          'Secrets are file-provider placeholders, never typed into this page.',
          'Keys follow Debezium 2.x/3.x; diff against your deployed version.',
          'Monitor replication-slot lag from day one (Postgres).',
        ] },
      ]} faq={FAQ}>
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Source</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Database" value={v.source} onChange={set('source')}>
                {Object.entries(DEBEZIUM_SOURCES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
              </SelectField>
              <Field label="Connector name" value={v.name} onChange={set('name')} />
              <Field label="Hostname" value={v.hostname} onChange={set('hostname')} />
              <Field label="Port" type="number" value={v.port} onChange={set('port')} />
              <Field label="User" value={v.user} onChange={set('user')} />
              <Field label="Database" value={v.dbname} onChange={set('dbname')} />
              <Field label="Topic prefix" value={v.topicPrefix} onChange={set('topicPrefix')} hint="Topics: prefix.schema.table" />
              <SelectField label="Snapshot mode" value={snapshots.includes(v.snapshotMode) ? v.snapshotMode : snapshots[0]} onChange={set('snapshotMode')}>
                {snapshots.map((s) => <option key={s} value={s}>{s}</option>)}
              </SelectField>
              <SelectField label="Format" value={v.format} onChange={set('format')}>
                <option value="avro">Avro + Schema Registry</option><option value="json">JSON (no schema)</option>
              </SelectField>
              <Field label="Schema Registry URL" value={v.schemaRegistry} onChange={set('schemaRegistry')} />
              <SelectField label="Unwrap envelope (SMT)" value={v.unwrap} onChange={set('unwrap')}>
                <option value="on">On — flat rows downstream</option><option value="off">Off — raw before/after envelope</option>
              </SelectField>
              <SelectField label="Delete handling" value={v.deleteMode} onChange={set('deleteMode')}>
                <option value="rewrite">rewrite (flag __deleted)</option><option value="drop">drop deletes</option><option value="none">none</option>
              </SelectField>
            </div>
            <label className="block"><span className="text-sm font-medium text-ink">Tables (schema.table, one per line)</span>
              <textarea rows={4} className={inputCls} value={v.tables} onChange={set('tables')} /></label>
            <PrivacyNote>passwords are placeholders in the output — never paste a real secret into any web page, including this one.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Connector config</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && <>
              <p className="text-sm text-ink-muted">{r.sourceLabel} → topics: <span className="font-mono text-xs text-ink">{r.topics.join(', ')}</span></p>
              <CodeBlock code={r.json} filename={`${v.name || 'debezium'}.json`} />
              <CodeBlock code={r.curl} />
              <h3 className="font-serif text-base font-semibold text-ink">Before you deploy ({r.sourceLabel})</h3>
              <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                {r.checklist.map((c) => <li key={c}>{c}</li>)}
              </ul>
              <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                {r.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            </>}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/how-to/how-to-capture-postgres-cdc-with-debezium', label: 'Capture Postgres CDC with Debezium', why: 'the full setup walkthrough' },
          { href: '/glossary/cdc', label: 'CDC (glossary)', why: 'change data capture in one page' },
          { href: '/glossary/debezium', label: 'Debezium (glossary)', why: 'where it sits in the stack' },
          { href: '/tools/kafka-topic-config-generator', label: 'Kafka Topic Config Generator', why: 'size and retain the topics CDC lands in' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
