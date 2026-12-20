// src/pages/IcebergDeltaMetadataInspectorPage.jsx (Batch T4 · H7)
import { useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Presets, ErrorBox, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { inspectMetadata, ICEBERG_SAMPLE, DELTA_SAMPLE } from '@/lib/tools/icebergDelta';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Where do I get the metadata to paste?', a: 'Iceberg: the table metadata JSON your catalog points at (metadata/vN.metadata.json in the table location, or SHOW CREATE / table properties via your engine). Delta: the JSON lines in _delta_log/ (00000000000000000000.json and friends) — paste one or several log files concatenated. The samples below show both shapes.' },
  { q: 'Does this read my actual data files?', a: 'No — and it cannot from a paste. File counts, record counts and sizes come from Iceberg snapshot summaries or Delta add actions in what you pasted. Manifest lists, manifests and Parquet footers are not fetched; for per-file stats use the engine (Iceberg files table, Delta DESCRIBE DETAIL / log replay).' },
  { q: 'What does the schema evolution timeline show?', a: 'For Iceberg, each schema version is diffed by field id — so a rename shows as a rename, not a drop-plus-add, and type promotions (decimal widening, int to long) are named. Delta schema history needs the metaData actions across log versions; paste multiple log files to see configuration and protocol, and use DESCRIBE HISTORY for the version timeline.' },
  { q: 'Why are there so many snapshots, and is that bad?', a: 'Every commit creates one. Snapshots enable time travel but pin the data files they reference, so storage grows until expire_snapshots (Iceberg) or VACUUM (Delta) runs past the retention window. Hundreds of snapshots usually means no expiry job, not a busy table.' },
  { q: 'Small files: how small is too small?', a: 'As a rule of thumb, data files well under 16–128 MB (depending on engine) waste scan planning and object-store requests. The inspector flags when the latest Iceberg append averaged few records per file, or when most live Delta files in your paste are under 16 MB. The fix is compaction/rewrite, not more partitions.' },
  { q: 'Iceberg or Delta — which should I pick?', a: 'Both are open table formats with snapshots, schema evolution and partition evolution (Iceberg) or log-based versioning (Delta). The deciding factors are usually engine/ecosystem fit — Spark/Databricks gravity for Delta, multi-engine (Trino, Flink, Snowflake, BigQuery) gravity for Iceberg — not the metadata format. The comparison linked below goes deeper.' },
];
const PRESETS = [
  { label: 'Iceberg sample', v: { input: ICEBERG_SAMPLE } },
  { label: 'Delta log sample', v: { input: DELTA_SAMPLE } },
  { label: 'Paste your own', v: { input: '' } },
];

export default function IcebergDeltaMetadataInspectorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('iceberg-delta-metadata-inspector', { v: (patch) => setV((p) => ({ ...p, ...patch })) });
  const r = useMemo(() => inspectMetadata(v.input), [v.input]);
  return (
    <ToolPageShell slug="iceberg-delta-metadata-inspector" name="Iceberg / Delta Metadata Inspector"
      seoTitle="Iceberg Metadata JSON & Delta Log Inspector — Snapshots, Schema Evolution"
      seoDescription="Paste Iceberg table metadata JSON or Delta _delta_log lines to read snapshots, partition specs, schema evolution, protocol features and small-file warnings. Client-side."
      keywords="iceberg metadata json, delta log inspector, iceberg snapshots, delta lake transaction log, schema evolution"
      icon={Layers}
      intro="Open table formats hide their state in JSON most engineers never read. Paste an Iceberg metadata file or Delta log lines and get the readable version: current schema, how it evolved, partition spec, snapshot/commit history, and the small-file or snapshot-retention warnings hiding in the summaries."
      guide={[
        { h: 'Reading metadata like an operator', p: [
          'Three questions answer most table incidents. What is the current schema and when did it change — the evolution diff shows renames by field id and type promotions that a column list hides. What does the latest snapshot contain — added files and records per append tell you whether ingestion is writing healthy 128 MB files or a confetti of tiny ones. And how much history is being retained — snapshot count and tombstones translate directly into storage you are paying for and time-travel you can actually use.',
          'Partition spec deserves the same read. Iceberg transforms (day(ordered_at), bucket(16, user_id)) are where pruning performance is decided, and a spec that partitions by a high-cardinality column is visible here long before it shows up as a slow query.',
        ] },
        { h: 'Honest limits: paste-only, summary-level', p: [
          'This inspector reads only what you paste. It does not fetch manifest lists or data files, so per-file min/max stats, delete files and exact live-file sets need your engine (Iceberg metadata tables, Delta log replay). A single Delta log file is one version\u2019s actions, not the whole table state — paste several, or treat counts as “in this paste”, which is how they are labelled.',
        ], list: [
          'Iceberg: metadata/vN.metadata.json from the table location.',
          'Delta: _delta_log/*.json lines (protocol, metaData, add, remove, commitInfo).',
          'Schema diffs are by Iceberg field id — renames stay renames.',
          'Nothing is uploaded; bucket names in your paste stay in the browser.',
        ] },
      ]} faq={FAQ}>
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Metadata JSON / Delta log lines</h2>
            <textarea rows={18} className={`${inputCls} font-mono`} value={v.input} spellCheck={false}
              onChange={(e) => setV({ input: e.target.value })} placeholder="Paste Iceberg metadata JSON or Delta _delta_log lines…" />
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Inspection</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && <>
              <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">{r.format}</div>
                <p className="mt-1 font-serif text-lg font-semibold text-ink">{r.headline}</p>
              </div>
              {r.warnings?.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                {r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
              <dl className="space-y-2 text-sm text-ink-muted">
                {r.rows.map(([k, val]) => <div key={k} className="flex justify-between gap-4"><dt>{k}</dt><dd className="text-right font-mono text-xs text-ink">{val}</dd></div>)}
              </dl>
              <h3 className="font-serif text-base font-semibold text-ink">Current columns</h3>
              <ul className="space-y-1 font-mono text-xs text-ink-muted">
                {r.columns.map((c) => <li key={String(c.id) + c.name}>{c.name} · {c.type}{c.required ? ' · required' : ''} · id {c.id}</li>)}
              </ul>
              {r.evolution?.length > 0 && <>
                <h3 className="font-serif text-base font-semibold text-ink">Schema evolution</h3>
                {r.evolution.map((e) => <div key={`${e.from}-${e.to}`} className="text-sm text-ink-muted">
                  <strong className="text-ink">schema {e.from} → {e.to}</strong>
                  <ul className="list-disc pl-5 font-mono text-xs">{(e.changes.length ? e.changes : ['no column changes']).map((c) => <li key={c}>{c}</li>)}</ul>
                </div>)}
              </>}
              {r.snapshots?.length > 0 && <>
                <h3 className="font-serif text-base font-semibold text-ink">Snapshots / commits</h3>
                <ul className="space-y-1 font-mono text-xs text-ink-muted">
                  {r.snapshots.map((s) => <li key={String(s.id) + s.when}>{s.current ? '● ' : '○ '}{s.operation} · {s.when} · +{s.addedFiles} files · +{Number(s.addedRecords).toLocaleString()} records · total {s.totalSize}</li>)}
                </ul>
              </>}
              {r.files?.length > 0 && <>
                <h3 className="font-serif text-base font-semibold text-ink">Live files in paste (first {r.files.length})</h3>
                <ul className="space-y-1 break-all font-mono text-xs text-ink-muted">
                  {r.files.map((f) => <li key={f.path}>{f.path} · {f.size}{f.partitions ? ` · ${f.partitions}` : ''}</li>)}
                </ul>
              </>}
            </>}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/compare/delta-lake-vs-iceberg', label: 'Delta Lake vs Iceberg', why: 'the format decision behind the metadata' },
          { href: '/glossary/apache-iceberg', label: 'Apache Iceberg (glossary)', why: 'snapshots, manifests and partition evolution' },
          { href: '/how-to/how-to-optimize-and-vacuum-delta-tables-in-databricks', label: 'Optimise and vacuum Delta tables', why: 'act on the small-file and tombstone warnings' },
          { href: '/tools/parquet-file-inspector', label: 'Parquet File Inspector', why: 'drop to file-level schema and row-group stats' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
