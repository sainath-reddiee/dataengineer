// src/pages/RetentionPurgeSqlGeneratorPage.jsx (Batch T4 · J6)
import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls } from '@/components/tools/ToolWidgets';
import { generatePurge } from '@/lib/tools/retentionPurge';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Why dry-run first, every time?', a: 'Because the count query is the last cheap moment to discover the retention rule is wrong — wrong column, wrong timezone, retention in days vs months, a legal hold nobody mentioned. The generated script is ordered count → archive → batched delete → verify so the destructive step is never the first thing that runs.' },
  { q: 'Does DELETE actually free storage / erase data?', a: 'Often not immediately. Snowflake Time Travel and Fail-safe retain deleted rows; Delta DELETE tombstones files until VACUUM; Postgres leaves dead tuples for autovacuum; BigQuery time-travel retains deleted data for its window. For a regulatory erasure deadline, the retention/VACUUM step is part of the purge, and the generator calls it out per dialect.' },
  { q: 'Partition expiration vs DELETE on BigQuery?', a: 'If the table is date-partitioned, partition_expiration_days is free, instant and consumes no DML quota — prefer it. DML deletes are for non-partitioned tables or row-level rules (legal hold, per-tenant retention), and they cannot touch the streaming buffer.' },
  { q: 'Why batch the delete?', a: 'One giant DELETE means one giant transaction: lock time, undo/redo pressure, warehouse credits, and a rollback that hurts. Deleting in date batches (repeat until zero) bounds each transaction and lets you stop safely mid-purge. The Postgres variant batches by ctid with LIMIT.' },
  { q: 'What about legal holds?', a: 'If any records are under litigation or regulatory hold, they must survive retention. Give the generator the hold flag column and it is excluded from every step; without one it warns loudly. Confirm with the data owner/legal before the first run — this is the one purge mistake that becomes a legal problem.' },
  { q: 'Timezone: whose midnight is the cutoff?', a: 'CURRENT_DATE in the session timezone. A purge run from a UTC session against IST business dates deletes a different slice than intended. Pin the session timezone or compare against an explicit UTC timestamp, and sanity-check the dry-run oldest/newest values against expectations.' },
];
const PRESETS = [
  { label: 'Snowflake events, 1 year', v: { dialect: 'snowflake', table: 'analytics.events', dateColumn: 'event_date', retentionDays: '365', batchDays: '30', archiveTable: 'analytics.events_archive', legalHoldColumn: 'legal_hold' } },
  { label: 'BigQuery partitioned', v: { dialect: 'bigquery', table: 'project.dataset.events', dateColumn: 'event_date', retentionDays: '90', batchDays: '7', archiveTable: '', legalHoldColumn: '' } },
  { label: 'Delta / Databricks', v: { dialect: 'databricks', table: 'lake.bronze.clickstream', dateColumn: 'event_date', retentionDays: '180', batchDays: '14', archiveTable: '', legalHoldColumn: 'legal_hold' } },
];

export default function RetentionPurgeSqlGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('retention-purge-sql-generator', { v: (patch) => setV((p) => ({ ...p, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => generatePurge(v), [v]);
  return (
    <ToolPageShell slug="retention-purge-sql-generator" name="Retention & Purge SQL Generator"
      seoTitle="Data Retention Purge SQL — Dry-Run, Archive, Batched Delete, Verify"
      seoDescription="Generate retention purge SQL for Snowflake, BigQuery, Postgres, Delta/Databricks and DuckDB: dry-run count, optional archive, batched delete, verify, legal-hold exclusion. Client-side."
      keywords="data retention purge sql, delete old partitions sql, bigquery partition expiration, delta vacuum retention, snowflake time travel delete"
      icon={Trash2}
      intro="Retention deletes are the SQL you least want to improvise. This generator emits the safe sequence — dry-run count, optional archive, batched delete, verify — with legal-hold exclusion and the per-dialect truth about when storage is actually reclaimed."
      guide={[
        { h: 'A purge is a sequence, not a statement', p: [
          'The bare DELETE FROM t WHERE date < cutoff is how teams delete the wrong year. The safe shape is boring on purpose: count what would go and eyeball the oldest/newest bounds, archive if the policy requires a cold copy, delete in date batches so each transaction is bounded and stoppable, then verify zero remain. Each step is idempotent to re-check, and the destructive step is never first.',
          'Legal hold sits above all of it. Retention policy says delete; a litigation hold says preserve, and hold wins. If the table has a hold flag, it is excluded from every generated step. If it does not, the generator warns — because “we did not know about the hold” is not a defence anyone wants to test.',
        ] },
        { h: 'Deleted is not erased, per dialect', p: [
          'Snowflake keeps deleted rows in Time Travel, then Fail-safe. Delta tombstones files until VACUUM passes its retention. Postgres marks dead tuples for autovacuum and keeps the pages. BigQuery retains deleted data through its time-travel window, while partition expiration avoids DML entirely on partitioned tables. Storage savings and erasure deadlines both depend on that second step, so the output names it for your dialect instead of pretending DELETE is the end.',
        ], list: [
          'Dry-run count first; check oldest/newest against expectations.',
          'Batch by date (or ctid on Postgres); repeat until zero.',
          'Cutoff is session-timezone CURRENT_DATE — pin it deliberately.',
          'Identifiers are validated; expressions and quoted names are rejected.',
        ] },
      ]} faq={FAQ}>
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Retention rule</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Dialect" value={v.dialect} onChange={set('dialect')}>
                <option value="snowflake">Snowflake</option><option value="bigquery">BigQuery</option>
                <option value="postgres">PostgreSQL</option><option value="databricks">Databricks / Delta</option>
                <option value="duckdb">DuckDB</option>
              </SelectField>
              <Field label="Table" value={v.table} onChange={set('table')} hint="db.schema.table" />
              <Field label="Date / partition column" value={v.dateColumn} onChange={set('dateColumn')} />
              <Field label="Keep (days)" type="number" min="0" value={v.retentionDays} onChange={set('retentionDays')} />
              <Field label="Delete batch (days)" type="number" min="1" value={v.batchDays} onChange={set('batchDays')} />
              <Field label="Archive table (optional)" value={v.archiveTable} onChange={set('archiveTable')} />
              <Field label="Legal-hold flag column (optional)" value={v.legalHoldColumn} onChange={set('legalHoldColumn')} hint="TRUE = preserve" />
            </div>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Purge script{r.label ? ` (${r.label})` : ''}</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && <>
              <CodeBlock code={r.sql} filename="retention-purge.sql" />
              <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                {r.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            </>}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/glossary/data-retention', label: 'Data retention (glossary)', why: 'policy before SQL' },
          { href: '/how-to/how-to-optimize-and-vacuum-delta-tables-in-databricks', label: 'Optimise and vacuum Delta tables', why: 'the physical-removal step on Delta' },
          { href: '/tools/s3-storage-cost-calculator', label: 'S3 Storage Cost Calculator', why: 'what the archive tier will cost' },
          { href: '/tools/partitioning-clustering-ddl-generator', label: 'Partitioning / Clustering DDL Generator', why: 'partition so future purges are drops, not deletes' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
