// src/pages/SqlMergeGeneratorPage.jsx
// A3: MERGE (Snowflake/BigQuery) and INSERT .. ON CONFLICT (Postgres)
// generator with a duplicate-source guardrail query.
import useToolExample from '@/hooks/useToolExample';
import { useMemo, useState } from 'react';
import { GitCompare } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { buildMerge } from '@/lib/tools/sqlSnowflake';
import {
  Field, CheckField, SqlOutput, Messages, RelatedLinks,
  inputCls, monoInputCls, panelCls, presetBtnCls,
} from '@/components/tools/SqlSnowflakeToolUi';

const PRESETS = [
  {
    label: 'Snowflake dimension upsert',
    state: { dialect: 'snowflake', target: 'dim_customer', source: 'stg_customer', keys: 'customer_id', columns: 'customer_id, name, email, updated_at', tiebreaker: 'updated_at' },
  },
  {
    label: 'BigQuery full-snapshot sync (with deletes)',
    state: { dialect: 'bigquery', target: 'dim_product', source: 'stg_product_snapshot', keys: 'product_id', columns: 'product_id, title, price, updated_at', tiebreaker: 'updated_at', deleteNotMatched: true },
  },
  {
    label: 'Postgres ON CONFLICT upsert',
    state: { dialect: 'postgres', target: 'app_users', source: 'stg_users', keys: 'user_id', columns: 'user_id, email, display_name, updated_at', tiebreaker: 'updated_at' },
  },
  {
    label: 'Composite key',
    state: { dialect: 'snowflake', target: 'fact_daily_sales', source: 'stg_daily_sales', keys: 'store_id, sale_date', columns: 'store_id, sale_date, revenue, units, loaded_at', tiebreaker: 'loaded_at' },
  },
];

const FAQ = [
  {
    q: 'Why does MERGE fail with "multiple source rows matched the same target row"?',
    a: 'Because the source contains duplicate keys: two staging rows claim the same target row, and the engine refuses to guess which one wins. It is the most common MERGE failure in production loads, usually caused by an upstream join fanning out or a source extract that was not deduped. This generator emits a guardrail query that finds duplicate keys before the merge, and can wrap the source in a ROW_NUMBER dedupe that keeps the latest row per key.',
  },
  {
    q: 'MERGE or INSERT ... ON CONFLICT: which should I use?',
    a: 'Use what your engine speaks. Snowflake and BigQuery have MERGE with matched/not-matched branches. PostgreSQL has no MERGE until version 15 (and its syntax differs); the idiomatic upsert is INSERT ... ON CONFLICT (key) DO UPDATE, which requires a unique index or constraint on the key. ON CONFLICT is atomic and handles concurrent writers well; MERGE is more expressive, especially BigQuery\'s WHEN NOT MATCHED BY SOURCE delete branch.',
  },
  {
    q: 'How do I delete target rows that disappeared from the source?',
    a: 'Only when the source is a complete snapshot, never a delta. BigQuery supports WHEN NOT MATCHED BY SOURCE THEN DELETE inside the MERGE. Snowflake MERGE has no such clause, and PostgreSQL ON CONFLICT cannot delete either, so this generator emits a separate DELETE ... WHERE NOT EXISTS to run in the same transaction. The dangerous mistake is pointing a delete-sync at a partial source and wiping the target.',
  },
  {
    q: 'What happens when the key column contains NULL?',
    a: 'NULL never equals NULL, so a NULL-key source row never matches and inserts a fresh copy on every run. In PostgreSQL it is worse: a unique index treats NULLs as distinct, so ON CONFLICT never fires for them. Filter NULL keys out of the source, coalesce them to a sentinel, or (Snowflake/BigQuery) enable null-safe matching with IS NOT DISTINCT FROM in the ON clause.',
  },
  {
    q: 'Should the update branch update every non-key column?',
    a: 'Usually yes for dimension-style upserts, but think about audit columns: overwriting created_at on every merge destroys history, and updating a column the source does not reliably populate can null out good data. Use the update-columns field to restrict the SET list. An empty update list turns the statement into an insert-only merge, which is right for append-only facts and wrong for slowly changing attributes.',
  },
  {
    q: 'Does the generated SQL run against my warehouse from here?',
    a: 'No. Generation is pure string templating in your browser; nothing connects to Snowflake, BigQuery or PostgreSQL. Review the statement, run the duplicate-key guardrail first, and test in a dev schema before pointing it at production tables.',
  },
];

export default function SqlMergeGeneratorPage() {
  const [dialect, setDialect] = useState('snowflake');
  const [target, setTarget] = useState('dim_customer');
  const [source, setSource] = useState('stg_customer');
  const [keys, setKeys] = useState('customer_id');
  const [columns, setColumns] = useState('customer_id, name, email, updated_at');
  const [updateColumns, setUpdateColumns] = useState('');
  const [tiebreaker, setTiebreaker] = useState('updated_at');
  const [dedupeSource, setDedupeSource] = useState(true);
  useToolExample('sql-merge-generator', { dialect: setDialect, target: setTarget, source: setSource, keys: setKeys, columns: setColumns, tiebreaker: setTiebreaker, dedupeSource: setDedupeSource });
  const [deleteNotMatched, setDeleteNotMatched] = useState(false);
  const [nullSafeKeys, setNullSafeKeys] = useState(false);

  const result = useMemo(
    () => buildMerge({
      dialect, target, source, keys, columns, updateColumns,
      deleteNotMatched, dedupeSource, tiebreaker, nullSafeKeys,
    }),
    [dialect, target, source, keys, columns, updateColumns, deleteNotMatched, dedupeSource, tiebreaker, nullSafeKeys],
  );

  const applyPreset = (p) => {
    setDialect(p.state.dialect);
    setTarget(p.state.target);
    setSource(p.state.source);
    setKeys(p.state.keys);
    setColumns(p.state.columns);
    setTiebreaker(p.state.tiebreaker);
    setDeleteNotMatched(Boolean(p.state.deleteNotMatched));
    setUpdateColumns('');
  };

  return (
    <ToolPageShell
      slug="sql-merge-generator"
      name="SQL MERGE / Upsert Generator — Snowflake, BigQuery & Postgres"
      seoTitle="MERGE Statement Generator 2026 - Snowflake & BigQuery MERGE, Postgres ON CONFLICT"
      seoDescription="Generate a MERGE upsert for Snowflake or BigQuery, or INSERT ON CONFLICT for PostgreSQL, from target, source, keys and columns — with a duplicate-source guardrail query and delete-not-matched handling per dialect."
      keywords="merge statement generator snowflake, sql merge generator, upsert generator, postgres on conflict do update, bigquery merge when not matched by source"
      icon={GitCompare}
      intro="Describe the target, source, keys and columns; get the upsert your engine actually speaks — MERGE for Snowflake and BigQuery, ON CONFLICT for PostgreSQL — plus the duplicate-key check that stops the classic MERGE failure before it happens."
      guide={[
        {
          h: 'An upsert is three decisions, not one statement',
          p: [
            'Every merge answers three questions: how does a source row find its target row (the key), what happens when it finds one (update which columns), and what happens when it does not (insert). A fourth question — what happens to target rows the source no longer contains — is where dialects diverge and where data gets deleted by accident. BigQuery answers it inside the statement with WHEN NOT MATCHED BY SOURCE THEN DELETE. Snowflake MERGE has no such clause. PostgreSQL ON CONFLICT cannot delete at all. This generator emits the separate DELETE ... WHERE NOT EXISTS for those engines and warns you to run it in the same transaction, only against a full snapshot source.',
            'The key decision deserves the most care. It must be unique in the target (PostgreSQL enforces this with a unique index before ON CONFLICT will even compile) and it must be non-NULL in the source, because NULL never equals NULL: a NULL-key row inserts a fresh copy on every run, quietly duplicating data while every dashboard still looks plausible. Composite keys are fine — list them comma-separated — but each extra key column is another chance for a NULL or a type mismatch to break matching.',
          ],
        },
        {
          h: 'The duplicate-source failure, and the guardrail',
          p: [
            'The error every data engineer meets is "multiple source rows matched the same target row". The source extract contained the same key twice — an upstream join fanned out, a CDC feed delivered two versions, a retry appended instead of replacing — and MERGE refuses to pick a winner. PostgreSQL fails differently: ON CONFLICT raises "cannot affect row a second time" when one statement tries to update the same row twice. Both are the engine protecting you from an ambiguous load.',
            'Two defences, and you want both. First, the guardrail query this page generates: group the source by key and assert no duplicates before merging, so the failure is a clear pre-flight check instead of a half-applied load. Second, a deduped source wrapper — ROW_NUMBER() OVER (PARTITION BY key ORDER BY updated_at DESC) = 1 on Snowflake/BigQuery, DISTINCT ON in PostgreSQL — that makes "latest wins" an explicit rule. The tiebreaker column is not decoration: dedupe without one keeps an arbitrary duplicate, which is the original bug wearing a disguise.',
          ],
          list: [
            'Restrict the update column list to protect audit columns like created_at from being overwritten.',
            'Insert-only merges (no update columns) suit append-only facts, not slowly changing dimensions.',
            'Delete-not-matched is only safe when the source is a complete snapshot, never a delta or a filtered extract.',
            'Run the guardrail in the pipeline, not just by hand: duplicate keys are a source-contract breach worth alerting on.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className={panelCls}>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => applyPreset(p)} className={presetBtnCls}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Dialect">
            <select value={dialect} onChange={(e) => setDialect(e.target.value)} className={inputCls}>
              <option value="snowflake">Snowflake MERGE</option>
              <option value="bigquery">BigQuery MERGE</option>
              <option value="postgres">PostgreSQL ON CONFLICT</option>
            </select>
          </Field>
          <Field label="Target table">
            <input value={target} onChange={(e) => setTarget(e.target.value)} className={monoInputCls} />
          </Field>
          <Field label="Source table">
            <input value={source} onChange={(e) => setSource(e.target.value)} className={monoInputCls} />
          </Field>
          <Field label="Key columns" hint="Comma-separated; composite keys welcome.">
            <input value={keys} onChange={(e) => setKeys(e.target.value)} className={monoInputCls} />
          </Field>
          <Field label="Dedupe tiebreaker" hint="Latest row per key wins. Blank = arbitrary.">
            <input value={tiebreaker} onChange={(e) => setTiebreaker(e.target.value)} className={monoInputCls} />
          </Field>
          <Field label="Update columns" hint="Blank = all non-key columns.">
            <input value={updateColumns} onChange={(e) => setUpdateColumns(e.target.value)} className={monoInputCls} placeholder="name, email" />
          </Field>
        </div>
        <Field label="Source columns (keys included)">
          <input value={columns} onChange={(e) => setColumns(e.target.value)} className={monoInputCls} />
        </Field>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <CheckField label="Dedupe source by key (latest wins)" checked={dedupeSource} onChange={setDedupeSource} />
          <CheckField label="Delete target rows missing from source" checked={deleteNotMatched} onChange={setDeleteNotMatched} />
          <CheckField label="Null-safe key matching" checked={nullSafeKeys} onChange={setNullSafeKeys} />
        </div>
      </div>

      <Messages errors={result.errors} warnings={result.warnings} />
      <SqlOutput title={dialect === 'postgres' ? 'Upsert SQL' : 'MERGE SQL'} sql={result.sql} />
      <SqlOutput title="Duplicate-source guardrail (run first)" sql={result.guardrailSql} />

      <RelatedLinks
        links={[
          { to: '/how-to/how-to-upsert-with-merge-in-snowflake', label: 'How to Upsert with MERGE in Snowflake', note: 'The full walkthrough behind the generated statement.' },
          { to: '/how-to/how-to-upsert-with-on-conflict-in-postgres', label: 'How to Upsert with ON CONFLICT in Postgres', note: 'Unique indexes, EXCLUDED, and concurrent-writer behaviour.' },
          { to: '/errors/bigquery-merge-multiple-source-rows-matched', label: 'BigQuery MERGE: Multiple Source Rows Matched', note: 'Cause and fix for the duplicate-key failure the guardrail prevents.' },
          { to: '/articles/dbt-incremental-models-late-arriving-data-snowflake', label: 'dbt Incremental Models & Late-Arriving Data', note: 'How merge-based incrementals behave when data arrives late.' },
        ]}
      />
    </ToolPageShell>
  );
}
