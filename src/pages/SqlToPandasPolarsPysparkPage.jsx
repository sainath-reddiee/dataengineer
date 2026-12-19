// src/pages/SqlToPandasPolarsPysparkPage.jsx (Batch T2 · K3)
import { useMemo, useState } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeftRight } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, btnCls, btnActiveCls } from '@/components/tools/ToolWidgets';
import { PATTERNS, convertPattern } from '@/lib/tools/sqlToDataFrame';

const FAQ = [
  { q: 'Does this parse my SQL query?', a: 'No — and it says so on purpose. This is a pattern picker: you choose one of eight common SQL shapes (filter, group-by, join, dedupe-latest, CASE WHEN, LAG, pivot, union + top-N) and fill in table and column names. Arbitrary SQL with nested subqueries, correlated predicates or vendor functions needs a real transpiler such as sqlglot, or a hand rewrite. A tool that pretends to parse everything and silently mistranslates is worse than one with an honest scope.' },
  { q: 'Why show pandas, Polars and PySpark side by side?', a: 'Because the migration path is the point. The same GROUP BY is groupby().agg() in pandas, group_by().agg() in Polars and groupBy().agg() in PySpark — seeing all three teaches which differences are spelling and which are semantics (lazy vs eager, mean vs avg, null handling). Pick the column for the engine you run; read the others when you are choosing one.' },
  { q: 'Where do NULL semantics bite?', a: 'Three places. Filter != keeps NaN rows in pandas but drops UNKNOWN in SQL. Anti-joins via isin treat NaN keys differently from SQL NOT EXISTS with NULL keys. CASE WHEN sends nulls to ELSE everywhere, which may not be what you want. The notes under each pattern call out the specific trap; test every translation with nulls and duplicate keys before trusting it.' },
  { q: 'How do I dedupe to the latest row per key?', a: 'That is the ROW_NUMBER / QUALIFY pattern: partition by the key, order by the timestamp descending, keep row 1. In pandas it is sort + drop_duplicates, in Polars sort + unique(keep="first"), in PySpark a Window spec. Add a tiebreaker to the ordering — equal timestamps otherwise pick an arbitrary winner in every engine.' },
  { q: 'Can I share a prefilled pattern?', a: 'Yes. URL parameters prefill the form: ?pattern=groupby-agg&table=orders&groupBy=customer_id,status&aggColumn=amount — pattern, table, table2, columns, groupBy and aggColumn are supported, so an article or runbook can deep-link the exact shape it discusses.' },
  { q: 'What should I use for real SQL transpilation?', a: 'sqlglot for dialect-to-dialect SQL, and DuckDB if the goal is running SQL directly over pandas/Polars frames. This tool is for learning the DataFrame idiom for a shape you already understand in SQL — the moment the query stops matching a pattern, switch tools rather than forcing it.' },
];

const BASE = { pattern: 'groupby-agg', table: 'orders', table2: 'customers', columns: 'order_id, customer_id, amount, status', filterColumn: 'status', filterOperator: '=', filterValue: "'paid'", groupBy: 'customer_id', aggFunction: 'sum', aggColumn: 'amount', aggAlias: 'total_amount', havingValue: '1000', joinType: 'left', joinKey: 'customer_id', partitionBy: 'customer_id', orderBy: 'updated_at', valueColumn: 'amount', caseColumn: 'amount', caseThreshold: '1000', caseThen: 'high', caseElse: 'standard', caseAlias: 'amount_band', pivotColumn: 'status', limit: '100' };

const PRESETS = [
  { label: 'Revenue by customer (HAVING)', v: { ...BASE } },
  { label: 'Dedupe latest per customer', v: { ...BASE, pattern: 'dedupe-latest' } },
  { label: 'Anti-join: orders without customer', v: { ...BASE, pattern: 'join', joinType: 'anti' } },
  { label: 'Paid orders only', v: { ...BASE, pattern: 'filter-select' } },
];

export default function SqlToPandasPolarsPysparkPage() {
  const [params] = useSearchParams();
  const [v, setV] = useState(() => ({
  useToolExample('sql-to-pandas-polars-pyspark-converter', { v: (patch) => setV((s) => ({ ...s, ...patch })) });
    ...BASE,
    ...(PATTERNS.some((p) => p.id === params.get('pattern')) ? { pattern: params.get('pattern') } : {}),
    ...(params.get('table') ? { table: params.get('table') } : {}),
    ...(params.get('table2') ? { table2: params.get('table2') } : {}),
    ...(params.get('columns') ? { columns: params.get('columns') } : {}),
    ...(params.get('groupBy') ? { groupBy: params.get('groupBy') } : {}),
    ...(params.get('aggColumn') ? { aggColumn: params.get('aggColumn') } : {}),
  }));
  const [tab, setTab] = useState('pandas');
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => convertPattern(v), [v]);
  const p = v.pattern;

  return (
    <ToolPageShell
      slug="sql-to-pandas-polars-pyspark-converter"
      name="SQL to pandas / Polars / PySpark Converter"
      seoTitle="SQL to pandas, Polars & PySpark Converter — Pattern Equivalents Side by Side"
      seoDescription="Pick a common SQL pattern (group by, join, dedupe latest, CASE WHEN, LAG, pivot) and get equivalent pandas, Polars and PySpark code, with NULL and duplicate-key traps called out."
      keywords="sql to pandas equivalent, sql to pyspark, pandas groupby sql, polars vs pandas syntax, row_number pandas dedupe"
      icon={ArrowLeftRight}
      intro="You know the SQL; you need the DataFrame idiom. Pick the pattern, name your tables and columns, and get the same operation in pandas, Polars and PySpark — plus the semantic traps (NULLs, duplicate keys, ties) that a syntax-only translation hides. Honest scope: this translates eight common patterns, it does not parse arbitrary SQL."
      guide={[
        { h: 'Translation is semantics, not spelling', p: [
          'Most SQL-to-DataFrame mistakes are not syntax errors — the code runs and returns slightly wrong rows. A != filter that keeps NaNs, an anti-join that behaves differently around NULL keys, a dedupe whose tiebreaker was never specified: each engine makes a defensible choice, and the choices differ. That is why every pattern here ships with its trap notes, and why the three engines are shown together — the differences between pandas, Polars and PySpark columns are exactly where your assumptions need checking.',
          'The other honest boundary is scope. Real production SQL — nested subqueries, correlated predicates, recursive CTEs, vendor functions — does not reduce to a pattern, and pretending otherwise produces confident wrong code. For that, use sqlglot to transpile between SQL dialects, or DuckDB to run SQL directly over DataFrames. This tool covers the shapes that account for most day-to-day translation: filter, aggregate, join, dedupe-latest, bucket, lag, pivot and top-N.',
        ] },
        { h: 'Choosing an engine from the code shape', p: [
          'Read the three columns as a decision aid. pandas is eager and index-centric; Polars is expression-based and lazy-capable, so filters and projections optimise before anything runs; PySpark is distributed and lazy, where every shuffle (group-by, join, window) is a network cost you should count. If your data fits in memory and the Polars column reads cleanly, that is usually the modern default; if it does not fit, the PySpark column is the same logic with distribution added.',
        ], list: [
          'Test every translation with NULLs and duplicate keys — the two inputs demos never include.',
          'Specify tiebreakers wherever ORDER BY decides which row survives.',
          'Semi/anti joins never duplicate left rows; prefer them over IN / NOT IN.',
          'Pivot output schema depends on data values — fine for reports, risky for pipelines.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(x) => setV(x.v)} />
        <div className={panelCls}>
          <h2 className="font-serif text-xl font-semibold text-ink">1 · Pick the SQL pattern</h2>
          <div className="flex flex-wrap gap-2">
            {PATTERNS.map((x) => (
              <button key={x.id} type="button" className={p === x.id ? btnActiveCls : btnCls} onClick={() => setV((s) => ({ ...s, pattern: x.id }))}>{x.label}</button>
            ))}
          </div>
          <p className="text-sm text-ink-muted">SQL shape: <code className="text-ink">{PATTERNS.find((x) => x.id === p)?.sql}</code></p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Main table / DataFrame (df)" value={v.table} onChange={set('table')} />
            {['join', 'union-sort-limit'].includes(p) && <Field label="Second table (df2)" value={v.table2} onChange={set('table2')} />}
            {['filter-select', 'join', 'union-sort-limit'].includes(p) && <Field label="Columns (comma-separated)" value={v.columns} onChange={set('columns')} />}
            {p === 'filter-select' && (<>
              <Field label="Filter column" value={v.filterColumn} onChange={set('filterColumn')} />
              <SelectField label="Operator" value={v.filterOperator} onChange={set('filterOperator')}>
                {['=', '!=', '>', '>=', '<', '<='].map((o) => <option key={o} value={o}>{o}</option>)}
              </SelectField>
              <Field label="Filter value" value={v.filterValue} onChange={set('filterValue')} hint="Quote text: 'paid' — numbers bare: 1000" />
            </>)}
            {['groupby-agg', 'pivot'].includes(p) && <Field label={p === 'pivot' ? 'Index (row) columns' : 'GROUP BY keys'} value={v.groupBy} onChange={set('groupBy')} hint="Comma-separated" />}
            {p === 'groupby-agg' && (<>
              <SelectField label="Aggregate" value={v.aggFunction} onChange={set('aggFunction')}>
                <option value="sum">SUM</option><option value="count">COUNT(*)</option><option value="avg">AVG</option>
                <option value="min">MIN</option><option value="max">MAX</option><option value="nunique">COUNT DISTINCT</option>
              </SelectField>
              <Field label="Aggregate column" value={v.aggColumn} onChange={set('aggColumn')} />
              <Field label="Output alias" value={v.aggAlias} onChange={set('aggAlias')} />
              <Field label="HAVING > (optional)" value={v.havingValue} onChange={set('havingValue')} />
            </>)}
            {p === 'join' && (<>
              <SelectField label="Join type" value={v.joinType} onChange={set('joinType')}>
                <option value="inner">INNER</option><option value="left">LEFT</option><option value="right">RIGHT</option>
                <option value="full">FULL OUTER</option><option value="semi">LEFT SEMI (exists)</option><option value="anti">LEFT ANTI (not exists)</option>
              </SelectField>
              <Field label="Join key (same name both sides)" value={v.joinKey} onChange={set('joinKey')} />
            </>)}
            {['dedupe-latest', 'window-lag'].includes(p) && (<>
              <Field label="PARTITION BY keys" value={v.partitionBy} onChange={set('partitionBy')} hint="Comma-separated" />
              <Field label="ORDER BY column" value={v.orderBy} onChange={set('orderBy')} hint="Usually a timestamp; add a tiebreaker in code" />
            </>)}
            {p === 'window-lag' && <Field label="LAG value column" value={v.valueColumn} onChange={set('valueColumn')} />}
            {p === 'case-when' && (<>
              <Field label="CASE column" value={v.caseColumn} onChange={set('caseColumn')} />
              <Field label="Threshold (>=)" value={v.caseThreshold} onChange={set('caseThreshold')} />
              <Field label="THEN label" value={v.caseThen} onChange={set('caseThen')} />
              <Field label="ELSE label" value={v.caseElse} onChange={set('caseElse')} />
              <Field label="New column name" value={v.caseAlias} onChange={set('caseAlias')} />
            </>)}
            {p === 'pivot' && (<>
              <Field label="Pivot column (values become columns)" value={v.pivotColumn} onChange={set('pivotColumn')} />
              <Field label="Value column" value={v.aggColumn} onChange={set('aggColumn')} />
              <SelectField label="Aggregate" value={v.aggFunction} onChange={set('aggFunction')}>
                <option value="sum">SUM</option><option value="avg">AVG</option>
              </SelectField>
            </>)}
            {p === 'union-sort-limit' && (<>
              <Field label="ORDER BY column (desc)" value={v.orderBy} onChange={set('orderBy')} />
              <Field label="LIMIT" type="number" min="1" value={v.limit} onChange={set('limit')} />
            </>)}
          </div>
          <PrivacyNote>pattern translation is local — table and column names never leave your browser.</PrivacyNote>
        </div>
        <ErrorBox errors={r.errors} />
        {!r.errors?.length && (
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">2 · The same operation, four ways</h2>
            <div className="flex flex-wrap gap-2">
              {[['sql', 'SQL'], ['pandas', 'pandas'], ['polars', 'Polars'], ['pyspark', 'PySpark']].map(([id, label]) => (
                <button key={id} type="button" className={tab === id ? btnActiveCls : btnCls} onClick={() => setTab(id)}>{label}</button>
              ))}
            </div>
            <CodeBlock code={r[tab]} filename={tab === 'sql' ? 'pattern.sql' : `${tab}_pattern.py`} />
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
              {r.notes.map((n) => <li key={n}>{n}</li>)}
              <li>{r.scope}</li>
            </ul>
          </div>
        )}
        <RelatedLinks links={[
          { href: '/articles/data-pipelines-python', label: 'Data pipelines in Python (article)', why: 'where these patterns sit in a real pipeline' },
          { href: '/compare/pandas-vs-polars', label: 'pandas vs Polars', why: 'choosing between the first two columns' },
          { href: '/compare/pyspark-vs-pandas', label: 'PySpark vs pandas', why: 'when distribution is worth it' },
          { href: '/cheatsheets/pyspark', label: 'PySpark cheat sheet', why: 'the wider API surface' },
          { href: '/cheatsheets/python-for-data-engineers', label: 'Python for Data Engineers (cheat sheet)', why: 'language patterns behind the code' },
          { href: '/tools/spark-executor-sizing-calculator', label: 'Spark Executor Sizing Calculator', why: 'size the cluster the PySpark column runs on' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
