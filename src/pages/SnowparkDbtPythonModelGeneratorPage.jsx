// src/pages/SnowparkDbtPythonModelGeneratorPage.jsx (Batch T4 · K7)
import { useMemo, useState } from 'react';
import { FileCode2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls } from '@/components/tools/ToolWidgets';
import { generateSnowparkDbt } from '@/lib/tools/snowparkDbt';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Snowpark job or dbt Python model — which do I want?', a: 'If the transformation belongs in your dbt DAG with lineage, tests and docs, use a dbt Python model: dbt passes a Snowpark session and ref() resolves dependencies. A standalone Snowpark job fits ingestion-adjacent or procedural work outside dbt. The DataFrame code is nearly identical either way, which is why one form generates both.' },
  { q: 'Does the generated code run as-is?', a: 'The operation wiring (filter, join, aggregate, dedupe, rank) is complete; environment specifics are stubbed honestly. Snowpark needs your connection_parameters from a secret store, and an incremental dbt model needs its real unique_key and watermark column set before the first run.' },
  { q: 'How does dedupe pick the surviving row?', a: 'row_number() over a window partitioned by your key columns, ordered by the order-by column descending, keeping rn = 1 — latest wins. Ties on the order-by column are arbitrary, so add a tiebreaker if duplicate timestamps are possible.' },
  { q: 'Why does the join keep both key columns?', a: 'Snowpark join on df["key"] == other["key"] retains both sides\' columns, unlike SQL USING. Select the columns you need after joining to drop the duplicate — the generator adds that select when you list columns.' },
  { q: 'When is a Python model the wrong choice?', a: 'When plain SQL expresses it. Python models cost a Snowpark session, lose some dbt SQL tooling, and are harder for SQL-first teammates to review. Reach for them for procedural logic, ML-adjacent transforms, or libraries SQL cannot call — not for a filter and a join SQL does fine.' },
  { q: 'What materializations do dbt Python models support?', a: 'table, view and incremental on the Snowflake adapter. Incremental needs unique_key plus an is_incremental() guard so repeat runs merge instead of duplicating; the generator stubs both and flags them as TODOs.' },
];

const PRESETS = [
  { label: 'dbt dedupe model', v: { target: 'dbt', operation: 'dedupe', modelName: 'fct_orders', source: 'stg_orders', columns: '', condition: '', groupBy: '', aggColumn: '', aggFunc: 'sum', joinSource: '', joinKey: '', joinType: 'left', partitionBy: 'order_id', orderBy: 'updated_at', materialized: 'table' } },
  { label: 'Snowpark aggregate job', v: { target: 'snowpark', operation: 'aggregate', modelName: 'daily_revenue', source: 'ANALYTICS.MART.ORDERS', columns: '', condition: '', groupBy: 'order_date, region', aggColumn: 'order_total', aggFunc: 'sum', joinSource: '', joinKey: '', joinType: 'left', partitionBy: '', orderBy: '', materialized: 'table' } },
  { label: 'dbt incremental join', v: { target: 'dbt', operation: 'join', modelName: 'orders_enriched', source: 'stg_orders', columns: 'order_id, customer_id, customer_name, order_total', condition: '', groupBy: '', aggColumn: '', aggFunc: 'sum', joinSource: 'dim_customers', joinKey: 'customer_id', joinType: 'left', partitionBy: 'order_id', orderBy: 'updated_at', materialized: 'incremental' } },
];

export default function SnowparkDbtPythonModelGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('snowpark-dbt-python-model-generator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => generateSnowparkDbt(v), [v]);

  return (
    <ToolPageShell
      slug="snowpark-dbt-python-model-generator"
      name="Snowpark / dbt Python Model Generator"
      seoTitle="Snowpark & dbt Python Model Generator — DataFrame Code Skeleton"
      seoDescription="Pick an operation (filter, join, aggregate, dedupe, rank) and get runnable Snowpark DataFrame code or a dbt Python model skeleton for Snowflake."
      keywords="snowpark dataframe example, dbt python model example, snowpark dedupe row_number, dbt incremental python model"
      icon={FileCode2}
      intro="Warehouse-native Python has two front doors — a Snowpark job and a dbt Python model — and the DataFrame code behind them is the same. Describe the operation once and get either skeleton, with the window, join and incremental wiring done correctly and the environment-specific parts stubbed where you can see them."
      guide={[
        { h: 'Same DataFrame, different lifecycle', p: [
          'A dbt Python model is a function dbt calls with a Snowpark session: dbt.config sets materialization, dbt.ref resolves upstream models into the DAG, and the returned DataFrame becomes the model. That buys lineage, tests and scheduling for free. A standalone Snowpark job owns its session and its write, which suits procedural work — file handling, API calls, control flow — that does not belong in a transformation DAG.',
          'Choosing wrongly is not fatal, because the operation code ports directly. Choosing deliberately still matters: Python models that merely filter and join add session overhead and review friction over SQL, while procedural logic forced into SQL macros becomes unmaintainable. The generator keeps both outputs side by side so the trade-off is visible.',
        ] },
        { h: 'The operations that trip people up', p: [
          'Dedupe and rank are window functions wearing Python clothes: partition by the business key, order by the freshness column, keep rn = 1. Joins keep both copies of a same-named key unless you select explicitly. Incremental models need a unique_key and an is_incremental() watermark filter, or every run appends duplicates. Each of these is wired in the generated code and called out in warnings rather than left as a runtime surprise.',
        ], list: [
          'Latest-wins dedupe needs a tiebreaker when timestamps can tie.',
          'Select columns after a join to drop the duplicate key.',
          'Incremental: set unique_key and the watermark column before run one.',
          'Connection parameters come from a secret store, never hard-coded.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Operation</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Target" value={v.target} onChange={set('target')}>
                <option value="dbt">dbt Python model</option>
                <option value="snowpark">Snowpark job</option>
              </SelectField>
              <SelectField label="Operation" value={v.operation} onChange={set('operation')}>
                <option value="filter-select">Filter + select</option>
                <option value="join">Join</option>
                <option value="aggregate">Aggregate</option>
                <option value="dedupe">Dedupe (latest wins)</option>
                <option value="window-rank">Window rank</option>
              </SelectField>
              <Field label="Model / job name" value={v.modelName} onChange={set('modelName')} />
              <Field label={v.target === 'dbt' ? 'Source ref() model' : 'Source table'} value={v.source} onChange={set('source')} hint={v.target === 'dbt' ? 'e.g. stg_orders' : 'e.g. ANALYTICS.RAW.ORDERS'} />
              <Field label="Columns to keep (optional, comma list)" value={v.columns} onChange={set('columns')} />
              {v.operation === 'filter-select' && <Field label="Filter condition" value={v.condition} onChange={set('condition')} hint='Snowpark expr, e.g. col("status") == "paid"' />}
              {v.operation === 'join' && <>
                <Field label={v.target === 'dbt' ? 'Join ref() model' : 'Join table'} value={v.joinSource} onChange={set('joinSource')} />
                <Field label="Join key column" value={v.joinKey} onChange={set('joinKey')} />
                <SelectField label="Join type" value={v.joinType} onChange={set('joinType')}>
                  <option value="left">left</option><option value="inner">inner</option>
                  <option value="right">right</option><option value="full">full</option>
                </SelectField>
              </>}
              {v.operation === 'aggregate' && <>
                <Field label="Group by (comma list)" value={v.groupBy} onChange={set('groupBy')} />
                <Field label="Aggregate column" value={v.aggColumn} onChange={set('aggColumn')} />
                <SelectField label="Function" value={v.aggFunc} onChange={set('aggFunc')}>
                  {['sum', 'count', 'avg', 'min', 'max'].map((f) => <option key={f} value={f}>{f}</option>)}
                </SelectField>
              </>}
              {(v.operation === 'dedupe' || v.operation === 'window-rank') && <>
                <Field label="Partition by (comma list)" value={v.partitionBy} onChange={set('partitionBy')} />
                <Field label="Order by (latest first)" value={v.orderBy} onChange={set('orderBy')} />
              </>}
              {v.target === 'dbt' && (
                <SelectField label="Materialization" value={v.materialized} onChange={set('materialized')}>
                  <option value="table">table</option><option value="view">view</option><option value="incremental">incremental</option>
                </SelectField>
              )}
            </div>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">{v.target === 'dbt' ? 'dbt Python model' : 'Snowpark job'}</h2>
            <ErrorBox errors={r.errors} />
            {r.warnings?.length > 0 && (
              <div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted">
                <ul className="list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
              </div>
            )}
            {r.code && <CodeBlock code={r.code} filename={r.filename} />}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/cheatsheets/dbt-commands', label: 'dbt commands (cheatsheet)', why: 'run and test the model once written' },
          { href: '/cheatsheets/python-for-data-engineers', label: 'Python for data engineers (cheatsheet)', why: 'the language layer under Snowpark' },
          { href: '/tools/dbt-incremental-model-generator', label: 'dbt Incremental Model Generator', why: 'the SQL version of incremental wiring' },
          { href: '/tools/pyspark-snippet-generator', label: 'PySpark Snippet Generator', why: 'same operations, Spark DataFrame dialect' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
