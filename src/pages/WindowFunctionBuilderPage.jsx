// src/pages/WindowFunctionBuilderPage.jsx
// A2: ROW_NUMBER / RANK / DENSE_RANK / LAG / LEAD builder with a worked
// mini-result computed in JS over sample rows, plus the QUALIFY variant.
import useToolExample from '@/hooks/useToolExample';
import { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import ToolPageShell, { ToolVerdict } from '@/components/tools/ToolPageShell';
import { WINDOW_DATASETS, buildWindowSql, computeWindowRows } from '@/lib/tools/sqlSnowflake';
import {
  Field, SqlOutput, Messages, RelatedLinks,
  inputCls, monoInputCls, panelCls, presetBtnCls,
} from '@/components/tools/SqlSnowflakeToolUi';

const FAQ = [
  {
    q: 'What is the difference between ROW_NUMBER, RANK and DENSE_RANK?',
    a: 'ROW_NUMBER gives every row a unique sequential number, breaking ties arbitrarily unless you add a tiebreaker. RANK gives tied rows the same rank and then skips numbers (1, 1, 3). DENSE_RANK gives tied rows the same rank without skipping (1, 1, 2). Use ROW_NUMBER to pick exactly one row per group, RANK for competition-style standings, and DENSE_RANK for "top N distinct values" questions. Try the employees preset ordered by salary descending: two people share rank 1 in Data, and the next rank is 3 with RANK but 2 with DENSE_RANK.',
  },
  {
    q: 'How do I get the latest row per group?',
    a: 'Number rows inside each group newest-first and keep number 1: ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date DESC), filtered to = 1. On Snowflake, BigQuery and DuckDB the QUALIFY clause does this without a subquery: QUALIFY ROW_NUMBER() OVER (...) = 1. Always add a tiebreaker to the ORDER BY (an id or load timestamp); when two rows share the max timestamp, "latest" is otherwise whichever row the engine happens to visit first.',
  },
  {
    q: 'What do PARTITION BY and ORDER BY inside OVER actually do?',
    a: 'PARTITION BY splits rows into independent groups; the window function restarts at each group boundary. ORDER BY sorts rows inside the group, which is what makes "previous row" (LAG), "next row" (LEAD) and ranking meaningful. Neither clause changes which rows the query returns or their outer order: window functions annotate rows, they do not collapse them like GROUP BY. Without PARTITION BY the whole result is one group; without ORDER BY, ROW_NUMBER and LAG order is arbitrary.',
  },
  {
    q: 'Why does LAG return NULL for some rows?',
    a: 'The first row of each partition has no previous row, so LAG returns NULL (or the default you pass as the third argument). The same happens at the end of a partition for LEAD. If NULLs poison downstream arithmetic, pass a default such as LAG(amount, 1, 0) or wrap the result in COALESCE. Watch the partition boundary too: the first order of customer C-102 does not see the last order of C-101, which is exactly the behaviour you want.',
  },
  {
    q: 'Does QUALIFY work in PostgreSQL or MySQL?',
    a: 'No. QUALIFY is supported by Snowflake, BigQuery, DuckDB and Teradata. In PostgreSQL and MySQL, wrap the window function in a subquery or CTE and filter in the outer WHERE. The generated QUALIFY variant on this page is labelled for the engines that support it; the plain SELECT form works everywhere.',
  },
  {
    q: 'Is the mini-result computed by a real SQL engine?',
    a: 'It is computed in JavaScript over the sample rows shown, implementing the same semantics: partition grouping, ordering, RANK gaps after ties, and NULL at partition edges for LAG/LEAD. It is a worked example for checking your mental model, not a query against your data. Use the SQL Playground to run the generated SQL in DuckDB on larger sample sets.',
  },
];

export default function WindowFunctionBuilderPage() {
  const [datasetKey, setDatasetKey] = useState('orders');
  const dataset = WINDOW_DATASETS[datasetKey];
  const [fn, setFn] = useState('ROW_NUMBER');
  const [table, setTable] = useState(dataset.table);
  const [partitionBy, setPartitionBy] = useState([dataset.columns[0]]);
  const [orderBy, setOrderBy] = useState([dataset.columns[1]]);
  const [orderDir, setOrderDir] = useState('desc');
  const [valueCol, setValueCol] = useState(dataset.columns[2]);
  const [offset, setOffset] = useState(1);
  useToolExample('window-function-builder', { datasetKey: setDatasetKey, fn: setFn, orderDir: setOrderDir, offset: setOffset });
  const [defaultValue, setDefaultValue] = useState('');

  const switchDataset = (key) => {
    const d = WINDOW_DATASETS[key];
    setDatasetKey(key);
    setTable(d.table);
    setPartitionBy([d.columns[0]]);
    setOrderBy([key === 'employees' ? d.columns[2] : d.columns[1]]);
    setValueCol(d.columns[2]);
  };

  const toggle = (list, setList, col) =>
    setList(list.includes(col) ? list.filter((c) => c !== col) : [...list, col]);

  const built = useMemo(
    () => buildWindowSql({
      fn, table, columns: dataset.columns, partitionBy, orderBy, orderDir,
      valueCol, offset: Number(offset), defaultValue,
    }),
    [fn, table, dataset, partitionBy, orderBy, orderDir, valueCol, offset, defaultValue],
  );

  const computed = useMemo(
    () => (built.errors.length
      ? null
      : computeWindowRows(dataset.rows, {
        fn, partitionBy, orderBy, orderDir, valueCol,
        offset: Number(offset) || 1,
        defaultValue: defaultValue === '' ? null : (Number.isNaN(Number(defaultValue)) ? defaultValue : Number(defaultValue)),
      })),
    [built.errors.length, dataset, fn, partitionBy, orderBy, orderDir, valueCol, offset, defaultValue],
  );

  const alias = fn.toLowerCase();

  return (
    <ToolPageShell
      slug="window-function-builder"
      name="Window Function Builder — ROW_NUMBER, RANK, LAG, LEAD with a worked result"
      seoTitle="Window Function Builder 2026 - ROW_NUMBER PARTITION BY Example with Result Rows"
      seoDescription="Build ROW_NUMBER, RANK, DENSE_RANK, LAG and LEAD window functions with PARTITION BY and ORDER BY, see the worked result rows computed live, and copy the SQL plus the QUALIFY dedupe variant."
      keywords="row_number partition by example, window function builder, rank vs dense_rank, lag lead sql example, qualify row_number dedupe"
      icon={BarChart3}
      intro="Pick a function, partition and ordering, and see both the SQL and the actual result rows on sample data — including RANK ties, LAG NULLs at partition edges, and the QUALIFY form that dedupes to the latest row per group."
      guide={[
        {
          h: 'Window functions annotate, they do not collapse',
          p: [
            'The mental model that makes window functions click: GROUP BY collapses each group to one row, a window function keeps every row and writes an extra value computed over a sliding frame of related rows. PARTITION BY defines the group the calculation restarts on — per customer, per department, per device. ORDER BY inside OVER defines sequence within that group, which is what gives "previous", "next" and "rank" their meaning. Neither clause filters rows; filtering on a window result needs QUALIFY (Snowflake, BigQuery, DuckDB) or an outer query, because WHERE runs before window functions are computed.',
            'The worked table under the builder is the point of this page. Syntax references tell you LAG takes an offset; the result rows show you the NULL that appears at the top of every partition, the gap RANK leaves after a tie (1, 1, 3) that DENSE_RANK does not (1, 1, 2), and why ROW_NUMBER without a tiebreaker picks an arbitrary "latest" row when timestamps collide. Switch to the employees preset, order by salary descending, and flip between RANK and DENSE_RANK to see the two tied Data salaries change the next rank.',
          ],
        },
        {
          h: 'The three patterns you will actually ship',
          p: [
            'Latest row per group is the workhorse: ROW_NUMBER() OVER (PARTITION BY key ORDER BY updated_at DESC) filtered to 1, ideally with QUALIFY where the engine supports it. It is how incremental models dedupe source extracts and how "current state" tables are derived from history. The failure mode is ties: two rows with the same updated_at and no secondary sort means the survivor changes between runs, so always append a deterministic tiebreaker such as a surrogate id or load sequence.',
            'Change detection is the second pattern: LAG(status) OVER (PARTITION BY entity ORDER BY effective_at) compared to the current status finds transitions, and LAG(amount) turns a series into deltas. The third is ranking with intent: RANK for leaderboards where ties share a place and consume the next ones, DENSE_RANK for top-N-distinct-value questions, ROW_NUMBER only when exactly one row must win. Picking the wrong one is a silent correctness bug — the query runs, the numbers look plausible, and the tie handling is wrong.',
          ],
          list: [
            'No ORDER BY inside OVER means arbitrary order for ROW_NUMBER, LAG and LEAD — never ship it.',
            'LAG/LEAD return NULL past the partition edge; pass a default or COALESCE deliberately.',
            'QUALIFY filters window results without a subquery on Snowflake, BigQuery and DuckDB; PostgreSQL needs a CTE.',
            'Partition columns should be the entity you reason about (customer, device), not a high-cardinality id that makes every partition one row.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className={panelCls}>
        <div className="flex flex-wrap gap-2">
          {Object.entries(WINDOW_DATASETS).map(([key, d]) => (
            <button
              key={key} type="button" onClick={() => switchDataset(key)}
              className={presetBtnCls}
              aria-pressed={datasetKey === key}
            >
              {d.label}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Function" hint="Number, rank, or look at a neighbouring row.">
            <select value={fn} onChange={(e) => setFn(e.target.value)} className={inputCls}>
              <option>ROW_NUMBER</option>
              <option>RANK</option>
              <option>DENSE_RANK</option>
              <option>LAG</option>
              <option>LEAD</option>
            </select>
          </Field>
          <Field label="Table">
            <input value={table} onChange={(e) => setTable(e.target.value)} className={monoInputCls} />
          </Field>
          <Field label="Order direction">
            <select value={orderDir} onChange={(e) => setOrderDir(e.target.value)} className={inputCls}>
              <option value="desc">Descending (latest / largest first)</option>
              <option value="asc">Ascending (earliest / smallest first)</option>
            </select>
          </Field>
          {(fn === 'LAG' || fn === 'LEAD') && (
            <>
              <Field label="Value column">
                <select value={valueCol} onChange={(e) => setValueCol(e.target.value)} className={inputCls}>
                  {dataset.columns.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Offset (rows)">
                <input type="number" min="1" value={offset} onChange={(e) => setOffset(e.target.value)} className={inputCls} />
              </Field>
              <Field label="Default when no such row" hint="Blank = NULL.">
                <input value={defaultValue} onChange={(e) => setDefaultValue(e.target.value)} className={monoInputCls} placeholder="0" />
              </Field>
            </>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset>
            <legend className="text-sm font-medium text-ink">PARTITION BY <span className="font-normal text-ink-faint">— restart numbering for each…</span></legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {dataset.columns.map((c) => (
                <button
                  key={c} type="button" aria-pressed={partitionBy.includes(c)}
                  onClick={() => toggle(partitionBy, setPartitionBy, c)}
                  className={`${presetBtnCls} ${partitionBy.includes(c) ? 'border-rust-500 bg-rust-50 font-semibold text-rust-600' : ''}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-medium text-ink">ORDER BY (inside OVER) <span className="font-normal text-ink-faint">— sequence inside each group</span></legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {dataset.columns.map((c) => (
                <button
                  key={c} type="button" aria-pressed={orderBy.includes(c)}
                  onClick={() => toggle(orderBy, setOrderBy, c)}
                  className={`${presetBtnCls} ${orderBy.includes(c) ? 'border-rust-500 bg-rust-50 font-semibold text-rust-600' : ''}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      </div>

      <Messages errors={built.errors} warnings={built.warnings} />
      {!built.errors.length && (
        <ToolVerdict>
          {fn === 'ROW_NUMBER' && <>Each {partitionBy.join(' + ') || 'group'} is numbered from 1 in {orderBy.join(' + ')} {orderDir === 'desc' ? 'descending' : 'ascending'} order — keep number 1 to get one row per group.</>}
          {fn === 'RANK' && <>Tied rows share a rank and the next rank skips — 1, 1, 3 — inside each {partitionBy.join(' + ') || 'group'}.</>}
          {fn === 'DENSE_RANK' && <>Tied rows share a rank with no skip — 1, 1, 2 — inside each {partitionBy.join(' + ') || 'group'}.</>}
          {fn === 'LAG' && <>Each row sees the {valueCol} from {Number(offset) || 1} row{(Number(offset) || 1) === 1 ? '' : 's'} earlier in its {partitionBy.join(' + ') || 'group'}; the first row of each group has no predecessor, so it reads {defaultValue === '' ? 'NULL' : defaultValue}.</>}
          {fn === 'LEAD' && <>Each row sees the {valueCol} from {Number(offset) || 1} row{(Number(offset) || 1) === 1 ? '' : 's'} later in its {partitionBy.join(' + ') || 'group'}; the last row of each group has no successor, so it reads {defaultValue === '' ? 'NULL' : defaultValue}.</>}
        </ToolVerdict>
      )}
      {computed && (
        <div className="overflow-x-auto rounded-2xl border border-paper-500 bg-paper-50 p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-ink">
            Worked result on the sample rows
          </h2>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-paper-600 text-ink-muted">
                {dataset.columns.map((c) => <th key={c} className="px-2 py-1.5 font-mono text-xs">{c}</th>)}
                <th className="px-2 py-1.5 font-mono text-xs text-rust-600">{alias}</th>
              </tr>
            </thead>
            <tbody>
              {computed.displayOrder.map((idx) => (
                <tr key={idx} className="border-b border-paper-500/60 text-ink">
                  {dataset.columns.map((c) => (
                    <td key={c} className="px-2 py-1.5 font-mono text-[13px]">{String(dataset.rows[idx][c])}</td>
                  ))}
                  <td className="px-2 py-1.5 font-mono text-[13px] font-semibold text-rust-600">
                    {computed.values[idx] == null ? 'NULL' : String(computed.values[idx])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-ink-faint">
            Rows shown in partition + ORDER BY sequence. Computed in your browser from the sample data above.
          </p>
        </div>
      )}

      <SqlOutput title="SQL" sql={built.sql} />
      {built.qualifySql && (
        <SqlOutput title="QUALIFY variant — keep rank 1 (Snowflake / BigQuery / DuckDB)" sql={built.qualifySql} />
      )}

      <RelatedLinks
        links={[
          { to: '/cheatsheets/sql-window-functions', label: 'SQL Window Functions Cheat Sheet', note: 'Frames, NTILE, FIRST_VALUE and the rest of the window toolkit.' },
          { to: '/reference/snowflake-window-functions-reference', label: 'Snowflake Window Functions Reference', note: 'ROW_NUMBER, RANK, LAG, LEAD and QUALIFY in Snowflake syntax.' },
          { to: '/articles/dbt-incremental-models-late-arriving-data-snowflake', label: 'dbt Incremental Models & Late-Arriving Data', note: 'Where latest-row-per-group dedupe earns its keep in production models.' },
          { to: '/tools/sql-playground', label: 'SQL Playground', note: 'Run the generated SQL in DuckDB against bigger sample tables.' },
        ]}
      />
    </ToolPageShell>
  );
}
