// F6: Dedupe key analyser — duplicate groups in the sample + keep-latest SQL.
import { useMemo, useState } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { Copy } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { parseCsv, MAX_ROWS } from '@/lib/tools/csvParse';
import { analyseDuplicates, generateDedupeSql, DEDUPE_DIALECTS, DEDUPE_EXAMPLE } from '@/lib/tools/dedupeKey';
import { Field, SelectField, ErrorBox, WarningList, OutputBlock, RelatedLinks, Stat, cardClass, inputClass, labelClass, usePrefill } from './dqSchemaShared';

const FAQ = [
  { q: 'How do I find duplicates and keep only the latest row?', a: 'Rank rows within each key group by your freshness column and keep rank 1: ROW_NUMBER() OVER (PARTITION BY key ORDER BY updated_at DESC) = 1. Snowflake, BigQuery and DuckDB let you write that as a QUALIFY clause; PostgreSQL and Redshift need the ranked-subquery form. This tool generates both, plus the GROUP BY … HAVING COUNT(*) > 1 audit query to run before you delete anything.' },
  { q: 'Why are NULL-key rows excluded instead of deduplicated?', a: 'Because SQL treats NULL keys inconsistently — GROUP BY collapses them into one group, a unique constraint allows many of them — and collapsing them in a dedupe would silently merge unrelated rows (every guest checkout becomes one order). The analyser counts NULL-key rows separately so you decide explicitly: legitimate, or a broken load to quarantine.' },
  { q: 'What makes a good "latest" order column?', a: 'A timestamp or sequence that increases with every version of the row: updated_at from the source, an ingest timestamp, or a CDC sequence number. If two versions share the same timestamp, the winner is arbitrary unless you add a tie-breaker — the generator warns when you have not. Never order by a business date that can stay equal across corrections.' },
  { q: 'Should I dedupe in the warehouse or fix the source?', a: 'Both, in that order of urgency. The keep-latest query unblocks downstream models today; then find why duplicates arrive — retries without idempotency keys, at-least-once delivery, a merge that matches on a non-unique key — because a dedupe step that runs forever is a tax on every pipeline run and a hiding place for the next bug. Add a unique/not-null check on the grain so the next duplicate fails loudly.' },
  { q: 'Is my data uploaded?', a: `No — parsing and duplicate analysis run in this page, capped at the first ${MAX_ROWS.toLocaleString()} rows and 10 MB. The generated SQL contains only the table and column names you type. For the full table, run the audit query in your warehouse; the sample here proves the grain problem exists, the audit measures it.` },
  { q: 'Keep latest or keep earliest?', a: 'Latest for state tables (current status, current price), earliest for first-touch facts (first order, first attribution). The generator defaults to latest and warns when you choose earliest, because that choice is usually a copy-paste accident — but when it is deliberate, ASC ordering is one click away.' },
];

export default function DedupeKeyAnalyserPage() {
  const [text, setText] = useState(DEDUPE_EXAMPLE);
  useToolExample('dedupe-key-analyser', { text: setText });
  const [form, setForm] = usePrefill({
    table: 'analytics.fct_orders', keyColumns: 'order_id', orderColumn: 'updated_at',
    tieBreaker: '', direction: 'desc', dialect: 'snowflake',
  });
  const set = (k) => (e) => setForm((s) => ({ ...s, [k]: e.target.value }));
  const parsed = useMemo(() => parseCsv(text), [text]);
  const keys = useMemo(() => form.keyColumns.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean), [form.keyColumns]);
  const analysis = useMemo(
    () => (parsed.headers.length ? analyseDuplicates(parsed.headers, parsed.rows, keys) : { errors: parsed.errors }),
    [parsed, keys],
  );
  const sql = useMemo(() => generateDedupeSql({ ...form, keyColumns: keys }), [form, keys]);
  const onFile = async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); };

  return (
    <ToolPageShell
      slug="dedupe-key-analyser"
      name="Dedupe Key Analyser — Duplicate Groups + Keep-Latest SQL"
      seoTitle="Find Duplicates & Keep Latest Row — Dedupe Analyser + QUALIFY SQL Generator"
      seoDescription="Paste CSV, pick the grain columns, see duplicate groups and excess rows, and get keep-latest SQL per dialect: QUALIFY ROW_NUMBER for Snowflake/BigQuery/DuckDB, ranked subquery for PostgreSQL/Redshift. In-browser, nothing uploaded."
      keywords="find duplicates sql keep latest row, qualify row_number dedupe, remove duplicate rows snowflake bigquery postgres, duplicate key check"
      icon={Copy}
      intro={`Prove the grain is broken, measure by how much, and get the fix: duplicate groups from your sample (first ${MAX_ROWS.toLocaleString()} rows, in-browser) plus keep-latest SQL in your dialect — QUALIFY where supported, ranked subquery where not.`}
      guide={[
        {
          h: 'Duplicates are a grain statement failing',
          p: [
            'Every table makes a promise: one row per order, per customer per day, per event id. Duplicates are that promise breaking — usually at a retry, a replay, or a join that fanned out. The first job is measurement, not deletion: how many key groups repeat, how many excess rows they carry, and whether the repeats are exact copies or conflicting versions. Exact copies are a load idempotency problem; conflicting versions are a "which one is true" problem, and only the second needs a latest-wins rule.',
            'Paste a sample here to see the shape, then run the generated audit query on the full table. If excess rows are 0.01% and stable, a dedupe step plus a uniqueness check is a reasonable permanent guardrail. If they are 8% and growing, you have an upstream bug wearing a data-quality costume.',
          ],
        },
        {
          h: 'The keep-latest pattern, and its two traps',
          p: [
            'ROW_NUMBER() partitioned by the key and ordered by freshness descending, keep rank 1 — that is the whole pattern. Trap one is ties: equal timestamps within a group make the survivor arbitrary and non-reproducible, which is why the generator asks for a tie-breaker sequence. Trap two is NULL keys: the generated SQL excludes them explicitly instead of collapsing every NULL into a single Franken-row. Decide their fate as a business rule, not as a side effect of GROUP BY semantics.',
            'Where you apply it matters too. Dedupe as close to ingestion as possible — a staging model with the QUALIFY filter — so every downstream consumer inherits the fixed grain instead of each dashboard re-implementing latest-wins slightly differently.',
          ],
        },
        {
          h: 'After the fix',
          p: ['Put a unique + not-null test on the grain (dbt tests or a SodaCL duplicate_count check) so the next duplicate fails the pipeline instead of inflating revenue. Then spend the hour on root cause: idempotency keys on retries, merge keys that are actually unique, CDC ordering. The cheapest duplicate is the one that never lands.'],
        },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <section className={`${cardClass} space-y-4`} aria-label="Dedupe inputs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="cursor-pointer rounded-lg bg-rust-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rust-600">
              Drop / choose a CSV
              <input type="file" accept=".csv,.tsv,.txt" className="hidden" onChange={onFile} />
            </label>
            <button type="button" onClick={() => setText(DEDUPE_EXAMPLE)} className="rounded-lg border border-paper-600 bg-paper px-3 py-2 text-sm font-medium text-ink hover:border-rust-400">Load example</button>
            <span className="text-xs text-ink-muted">In-browser only · first {MAX_ROWS.toLocaleString()} rows analysed</span>
          </div>
          <label className={labelClass}>
            CSV data
            <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} className={`${inputClass} font-mono`} spellCheck={false} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Key columns (the grain)" hint="Comma-separated, must match headers" value={form.keyColumns} onChange={set('keyColumns')} />
            <Field label="Table (for generated SQL)" value={form.table} onChange={set('table')} />
            <Field label="Order column (latest wins)" value={form.orderColumn} onChange={set('orderColumn')} />
            <Field label="Tie-breaker column (optional)" hint="Sequence/ingest ts for deterministic picks" value={form.tieBreaker} onChange={set('tieBreaker')} />
            <SelectField label="Keep" value={form.direction} onChange={set('direction')} options={[
              { value: 'desc', label: 'Latest row per key' },
              { value: 'asc', label: 'Earliest row per key' },
            ]} />
            <SelectField label="Dialect" value={form.dialect} onChange={set('dialect')} options={Object.entries(DEDUPE_DIALECTS).map(([value, d]) => ({ value, label: d.label }))} />
          </div>
        </section>

        <ErrorBox errors={[...(parsed.errors || []), ...(analysis.errors || []), ...(sql.errors || [])]} />
        <WarningList warnings={parsed.warnings} title="Parsing notes" />

        {!analysis.errors?.length && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Rows analysed" value={analysis.totalRows.toLocaleString()} />
              <Stat label="Duplicate groups" value={analysis.duplicateGroups.toLocaleString()} sub={`of ${analysis.distinctKeys.toLocaleString()} distinct keys`} />
              <Stat label="Excess rows" value={analysis.excessRows.toLocaleString()} sub="rows the dedupe would remove" />
              <Stat label="NULL-key rows" value={analysis.nullKeyRows.toLocaleString()} sub="counted separately, never merged" />
            </div>
            {analysis.isUnique
              ? <p className="rounded-xl border border-paper-500 bg-paper p-4 text-sm text-ink">Grain holds in this sample — no duplicate groups and no NULL keys. Run the audit query on the full table before declaring victory.</p>
              : analysis.sample.length > 0 && (
                <section className={cardClass} aria-label="Duplicate group samples">
                  <h2 className="mb-3 font-serif text-lg font-semibold text-ink">Largest duplicate groups</h2>
                  <ul className="space-y-2 text-sm">
                    {analysis.sample.map((g) => (
                      <li key={g.keyValues.join('|')} className="rounded-lg border border-paper-500 bg-paper p-3">
                        <span className="font-mono font-medium text-ink">{keys.map((k, i) => `${k}=${g.keyValues[i]}`).join(', ')}</span>
                        <span className="text-rust-600"> ×{g.count}</span>
                        <span className="block truncate font-mono text-xs text-ink-muted">{g.rows.map((r) => r.join(' · ')).join('  |  ')}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
          </>
        )}

        {!sql.errors?.length && (
          <>
            <WarningList warnings={sql.warnings} />
            <OutputBlock title="Keep-latest SQL" text={sql.keepLatest} filename="dedupe-keep-latest.sql" />
            <OutputBlock title="Duplicate audit SQL (run first, on the full table)" text={sql.duplicateAudit} filename="dedupe-audit.sql" />
          </>
        )}

        <RelatedLinks links={[
          { to: '/articles/sql-window-functions-guide', label: 'SQL window functions guide', why: 'ROW_NUMBER, PARTITION BY and friends in depth' },
          { to: '/how-to/how-to-delete-duplicates-keep-latest-in-snowflake', label: 'How to delete duplicates and keep the latest in Snowflake', why: 'the step-by-step for the QUALIFY pattern' },
          { to: '/glossary/deduplication', label: 'Deduplication (glossary)', why: 'grain, keys and idempotency definitions' },
          { to: '/errors/postgres-duplicate-key-violates-unique-constraint', label: 'Duplicate key violates unique constraint', why: 'when the warehouse rejects the duplicate for you' },
          { to: '/tools/window-function-builder', label: 'Window Function Builder', why: 'build the ranking expression interactively' },
          { to: '/tools/csv-json-data-profiler', label: 'CSV/JSON Data Profiler', why: 'check the whole file, not just the grain' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
