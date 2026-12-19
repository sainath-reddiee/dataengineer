// src/pages/PySparkSnippetGeneratorPage.jsx (Batch T2 · I3)
import { useMemo, useState } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { useSearchParams } from 'react-router-dom';
import { Code2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { CodeBlock, CopyButton, ErrorBox, Field, PrivacyNote, SelectField, panelCls } from '@/components/tools/ToolWidgets';
import { PYSPARK_OPS, PYSPARK_PRESETS, generatePySpark } from '@/lib/tools/pysparkSnippets';
import { prefillUrl, readPrefill } from '@/lib/tools/toolUrlPrefill';

const KEYS = ['op', 'path', 'table', 'format', 'keys', 'orderCol', 'partitionCols', 'groupCols', 'aggCol', 'aggFn', 'joinTable', 'joinKeys', 'mode'];

export default function PySparkSnippetGeneratorPage() {
  const [params] = useSearchParams();
  const pre = readPrefill(params.toString(), [...KEYS, 'preset']);
  const startIdx = Math.min(Math.max(parseInt(pre.preset, 10) || 0, 0), PYSPARK_PRESETS.length - 1);
  const [v, setV] = useState({ ...PYSPARK_PRESETS[startIdx].v, ...pre, header: true });
  useToolExample('pyspark-snippet-generator', { v: (patch) => setV((s) => ({ ...s, ...patch })) });
  const [active, setActive] = useState(startIdx);
  const set = (k) => (e) => { setV((s) => ({ ...s, [k]: e.target.value })); setActive(-1); };
  const r = useMemo(() => generatePySpark(v), [v]);

  return (
    <ToolPageShell
      slug="pyspark-snippet-generator"
      name="PySpark Snippet Generator"
      seoTitle="PySpark Snippet Generator — Read, Dedupe, Window, Delta MERGE + Spark SQL"
      seoDescription="Pick a PySpark operation (read, partitioned write, dedupe-latest, window rank, aggregate, broadcast join, Delta MERGE) and get runnable PySpark with the Spark SQL equivalent alongside."
      keywords="pyspark snippet generator, pyspark read parquet example, pyspark dedupe row_number, delta merge pyspark, spark sql equivalent"
      icon={Code2}
      intro="The seven PySpark patterns data engineers rewrite from memory every week — generated with your table, keys and path, and shown next to the Spark SQL equivalent so you can read whichever dialect your team reviews in."
      minutes={1}
      presets={PYSPARK_PRESETS.map((p, i) => ({
        id: String(i), label: p.label, active: active === i,
        onSelect: () => { setV(p.v); setActive(i); },
      }))}
      guide={[
        { h: 'Why both dialects, side by side', p: [
          'PySpark and Spark SQL compile to the same Catalyst plans; the choice is about who maintains the code. DataFrame code composes, unit-tests and parameterises better in a Python pipeline. SQL is what analysts review, what dbt models contain, and what you paste into a notebook cell to check a result. Most production teams need fluency in both, and the fastest way to build it is seeing the same operation written twice with identical names — which is exactly what this generator emits.',
          'The snippets are deliberately production-shaped rather than tutorial-shaped: a named SparkSession with an explicit UTC timezone (the silent cause of date-boundary bugs), functions imported as F, window definitions named once and reused, and comments where the default behaviour will bite you — schema inference on CSV, arbitrary tie-breaking in dedupe, broadcast joins on tables that are not small.',
        ] },
        { h: 'The patterns, and their traps', p: [
          'Dedupe-latest is the workhorse: ROW_NUMBER over a partition by key, ordered by the update timestamp descending, keep row 1. dropDuplicates looks shorter and keeps an arbitrary row — fine for exact duplicates, wrong for "latest state per order". Delta MERGE is the upsert twin, and it fails loudly when the source contains duplicate keys, which is why the dedupe pattern usually runs immediately before it.',
        ], list: [
          'Read: declare schemas; inferSchema scans data and guesses per file.',
          'Write partitioned: low-cardinality filter columns only, or small-files hell.',
          'Window rank: ROW_NUMBER vs RANK vs DENSE_RANK differ only on ties — decide what top-N means.',
          'Broadcast join: small side must fit executor memory; forcing it on a big table OOMs.',
          'Aggregate: SUM of all-NULL is NULL, not 0; COUNT(*) and COUNT(col) differ.',
        ] },
      ]}
      formula={{
        title: 'Dedupe-latest, the pattern in one line',
        code: 'ROW_NUMBER() OVER (PARTITION BY <keys> ORDER BY <updated_at> DESC NULLS LAST) = 1',
        note: 'Add a deterministic tie-breaker when duplicates can share a timestamp.',
      }}
      assumptions={[
        { label: 'Spark version', defaultValue: 'Spark 3.x / 4.x DataFrame API', changeWhen: 'Delta MERGE needs the Delta package or a Databricks runtime.' },
        { label: 'Identifiers', defaultValue: 'Plain column/table names', changeWhen: 'Names with spaces or dashes need backtick quoting — alias them first.' },
        { label: 'Session', defaultValue: 'Local getOrCreate() with UTC', changeWhen: 'On Databricks/EMR the session exists; drop the builder block.' },
      ]}
      examples={[
        { tag: 'Dedupe', title: 'Latest order state per order_id', body: 'Window partitioned by order_id, ordered by updated_at descending, keep row_number 1.', result: 'PySpark + SQL twin', resultNote: 'Ties need a tie-breaker column.' },
        { tag: 'Upsert', title: 'Delta MERGE from staging', body: 'MERGE INTO the Delta path on order_id, update matched, insert new.', result: 'DeltaTable API + MERGE INTO SQL', resultNote: 'Dedupe staging first or MERGE errors.' },
        { tag: 'Join', title: 'Orders broadcast-joined to customers', body: 'Small dimension shipped to every executor, skipping the shuffle.', result: 'F.broadcast + BROADCAST hint', resultNote: 'Only while the dimension stays small.' },
      ]}
      faq={[
        { q: 'How do I read Parquet / CSV / JSON in PySpark?', a: 'spark.read.format("parquet").load(path) for Parquet and Delta; CSV needs header handling and lands every column as string until you cast; JSON defaults to NDJSON (one object per line) unless multiLine is set. Declare a schema for scheduled jobs — inference costs a scan and can guess different types on different days.' },
        { q: 'How do I dedupe keeping the latest row per key?', a: 'ROW_NUMBER() over a window partitioned by the key and ordered by the update timestamp descending, then filter to row 1. dropDuplicates(keys) keeps an arbitrary row, not the latest. Add a tie-breaker (ingest sequence) if timestamps can repeat, and use desc_nulls_last so rows missing the timestamp never win.' },
        { q: 'PySpark or Spark SQL — which is faster?', a: 'Neither; both build the same logical plan and Catalyst optimises identically. Choose by maintainability: DataFrame API for composable Python pipelines and tests, SQL for analyst-reviewed logic and dbt. Mixing is normal — register a temp view and use spark.sql where SQL reads clearer.' },
        { q: 'What does a Delta MERGE need to run?', a: 'The Delta Lake library on the classpath (io.delta:delta-spark with the DeltaSparkSessionExtension) or a Databricks runtime where it is built in. Plain Spark cannot read or write Delta without it. The target must already exist as a Delta table; create it once with a partitioned write in delta format.' },
        { q: 'When should I broadcast a join?', a: 'When one side is small enough to fit comfortably in executor memory — Spark auto-broadcasts under spark.sql.autoBroadcastJoinThreshold (10 MB by default). Forcing F.broadcast on a growing dimension is a classic OOM: it worked at 5 MB and kills executors at 500 MB. Check dimension size in the plan, and let AQE convert joins at runtime where available.' },
        { q: 'Why partition the write by date?', a: 'Partition pruning: queries filtering on order_date read only matching folders. Partition by columns people actually filter on, with modest cardinality — date or region, not user_id. Too many partitions means millions of tiny files, slow listing and driver memory pressure; aim for files in the 128 MB–1 GB range.' },
      ]}
      relatedReading={[
        { kind: 'Article', title: 'DuckDB vs Spark: when to switch engines', href: '/articles/duckdb-vs-spark-when-to-switch', meta: 'Read first' },
        { kind: 'Cheat sheet', title: 'PySpark cheat sheet', href: '/cheatsheets/pyspark' },
        { kind: 'How-to', title: 'How to upsert with Delta MERGE in Apache Spark', href: '/how-to/how-to-upsert-with-delta-merge-in-apache-spark' },
        { kind: 'How-to', title: 'How to use broadcast joins in Apache Spark', href: '/how-to/how-to-use-broadcast-joins-in-apache-spark' },
      ]}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className={panelCls}>
          <h2 className="font-serif text-xl font-semibold text-ink">Operation</h2>
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Operation" value={v.op} onChange={set('op')}>
              {PYSPARK_OPS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </SelectField>
            <SelectField label="Format" value={v.format} onChange={set('format')}>
              <option value="parquet">Parquet</option><option value="csv">CSV</option>
              <option value="json">JSON (NDJSON)</option><option value="delta">Delta Lake</option>
            </SelectField>
            <Field label="Table / view name" value={v.table} onChange={set('table')} />
            <Field label="Path" value={v.path} onChange={set('path')} hint="s3://, abfss://, gs:// or local" />
            <Field label="Key columns (comma-separated)" value={v.keys} onChange={set('keys')} hint="Dedupe / MERGE keys" />
            <Field label="Order column (latest wins)" value={v.orderCol} onChange={set('orderCol')} />
            <Field label="Partition columns" value={v.partitionCols} onChange={set('partitionCols')} />
            <SelectField label="Write mode" value={v.mode} onChange={set('mode')}>
              <option value="overwrite">overwrite</option><option value="append">append</option>
              <option value="ignore">ignore</option><option value="errorifexists">errorifexists</option>
            </SelectField>
            <Field label="Group-by columns" value={v.groupCols} onChange={set('groupCols')} />
            <Field label="Aggregate column" value={v.aggCol} onChange={set('aggCol')} />
            <SelectField label="Aggregate function" value={v.aggFn} onChange={set('aggFn')}>
              <option value="sum">sum</option><option value="count">count</option>
              <option value="avg">avg</option><option value="min">min</option><option value="max">max</option>
            </SelectField>
            <Field label="Join table (small side)" value={v.joinTable} onChange={set('joinTable')} />
            <Field label="Join keys" value={v.joinKeys} onChange={set('joinKeys')} />
          </div>
          <CopyButton text={`${window.location.origin}${prefillUrl(window.location.pathname, Object.fromEntries(KEYS.map((k) => [k, v[k]])))}`} label="Copy link with these settings" />
          <PrivacyNote>Snippets are generated locally; the share link carries only these settings as URL parameters.</PrivacyNote>
        </div>
        <div className={panelCls} aria-live="polite">
          <h2 className="font-serif text-xl font-semibold text-ink">PySpark</h2>
          <ErrorBox errors={r.errors} />
          {!r.errors?.length && (
            <>
              <CodeBlock code={r.pyspark} filename="snippet.py" />
              <h2 className="font-serif text-xl font-semibold text-ink">Spark SQL equivalent</h2>
              <CodeBlock code={r.sparkSql} filename="snippet.sql" />
              {r.notes.map((n, i) => <p key={i} className="text-sm text-ink-muted">{n}</p>)}
            </>
          )}
        </div>
      </div>
    </ToolPageShell>
  );
}
