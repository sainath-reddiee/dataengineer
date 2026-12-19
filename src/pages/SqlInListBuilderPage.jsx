// src/pages/SqlInListBuilderPage.jsx
// A1: paste a column of values -> quoted, deduped IN / NOT IN list,
// with dialect-correct escaping and the NULL-semantics warning.
import useToolExample from '@/hooks/useToolExample';
import { useMemo, useState } from 'react';
import { Code2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { buildInList } from '@/lib/tools/sqlSnowflake';
import {
  Field, CheckField, SqlOutput, Messages, RelatedLinks,
  inputCls, monoInputCls, panelCls, presetBtnCls,
} from '@/components/tools/SqlSnowflakeToolUi';

const PRESETS = [
  {
    label: 'Customer IDs from a spreadsheet',
    state: { input: 'C-101\nC-102\nC-103\nC-102\nC-104', column: 'customer_id', valueType: 'auto', operator: 'IN' },
  },
  {
    label: 'Numeric IDs with a duplicate',
    state: { input: '1042, 1043, 1044, 1043, 1051', column: 'order_id', valueType: 'auto', operator: 'IN' },
  },
  {
    label: 'NOT IN with a NULL (the trap)',
    state: { input: 'active\ntrial\nNULL\nchurned', column: 'status', valueType: 'string', operator: 'NOT IN' },
  },
  {
    label: "Names with apostrophes",
    state: { input: "O'Brien\nD'Angelo\nSmith", column: 'last_name', valueType: 'string', operator: 'IN' },
  },
];

const FAQ = [
  {
    q: 'How do I convert a list of values to a SQL IN clause?',
    a: 'Paste the values one per line (commas, tabs and semicolons also work as separators), pick your dialect, and copy the generated predicate. Strings are quoted and escaped for that dialect, numbers stay unquoted in Auto mode, and duplicates are removed so the list you paste into a query is the list you meant.',
  },
  {
    q: 'Why does NOT IN return no rows when the list contains NULL?',
    a: 'Because x NOT IN (a, b, NULL) is evaluated as x <> a AND x <> b AND x <> NULL. The last comparison is UNKNOWN, never TRUE, so no row can satisfy the whole predicate and the result is empty. This bites hardest with NOT IN (SELECT ...) when the subquery can produce a NULL. The safe rewrites are NOT EXISTS, or adding IS NOT NULL inside the subquery. This tool strips NULLs from a pasted list and warns you, but it cannot see inside your subquery.',
  },
  {
    q: 'How are quotes and backslashes escaped per dialect?',
    a: 'PostgreSQL and ANSI dialects only need single quotes doubled (O\'\'Brien). Snowflake and MySQL also treat backslash as an escape character inside string literals, so backslashes are doubled too. BigQuery does not accept doubled quotes at all; it requires backslash escapes (O\\\'Brien). Picking the wrong dialect is how a harmless value becomes a syntax error, or worse, a different value.',
  },
  {
    q: 'Is there a limit on how many values an IN list can hold?',
    a: 'Oracle famously caps an IN list at 1,000 expressions; use the chunk option to split into OR-ed groups (AND-ed for NOT IN). Other engines accept far more, but a list with tens of thousands of literals makes the query text huge, defeats plan caching, and is usually a sign the values belong in a temp table joined or checked with EXISTS instead.',
  },
  {
    q: 'Should IDs be quoted as strings or left as numbers?',
    a: 'Match the column type. Comparing a numeric column to string literals forces implicit casts that can disable index use or partition pruning in some engines, and comparing a string column to numbers can silently coerce values like 007 to 7. Auto mode quotes everything if any value is non-numeric, and warns about mixed input and leading zeros so you can decide.',
  },
  {
    q: 'Is my pasted data uploaded anywhere?',
    a: 'No. Parsing, deduplication and quoting run entirely in your browser. Nothing is sent to a server, which matters when the list you are pasting is customer IDs from a production extract.',
  },
];

export default function SqlInListBuilderPage() {
  const [input, setInput] = useState(PRESETS[0].state.input);
  const [column, setColumn] = useState('customer_id');
  const [dialect, setDialect] = useState('snowflake');
  const [valueType, setValueType] = useState('auto');
  const [operator, setOperator] = useState('IN');
  const [dedupe, setDedupe] = useState(true);
  useToolExample('sql-in-list-builder', { input: setInput, column: setColumn, dialect: setDialect, operator: setOperator, dedupe: setDedupe });
  const [sort, setSort] = useState('none');
  const [chunkSize, setChunkSize] = useState(0);

  const result = useMemo(
    () => buildInList({ input, dialect, valueType, operator, column, dedupe, sort, chunkSize: Number(chunkSize) || 0 }),
    [input, dialect, valueType, operator, column, dedupe, sort, chunkSize],
  );

  const applyPreset = (p) => {
    setInput(p.state.input);
    setColumn(p.state.column);
    setValueType(p.state.valueType);
    setOperator(p.state.operator);
  };

  return (
    <ToolPageShell
      slug="sql-in-list-builder"
      name="SQL IN-List Builder — convert a list to an IN clause"
      seoTitle="SQL IN List Builder 2026 - Convert List to IN Clause (Snowflake, BigQuery, Postgres)"
      seoDescription="Paste a column of IDs and get a quoted, deduped SQL IN or NOT IN list with dialect-correct escaping for Snowflake, BigQuery, PostgreSQL and MySQL, plus the NULL trap warning generic converters omit."
      keywords="convert list to sql in clause, sql in list builder, list to in clause generator, not in null, sql in clause formatter"
      icon={Code2}
      intro="Paste a column of IDs from a spreadsheet, a ticket, or a query result and get a clean IN (...) predicate: quoted for your dialect, deduplicated, and checked for the NULL that silently empties a NOT IN query."
      guide={[
        {
          h: 'The task moment: a list arrives, SQL needs it',
          p: [
            'It usually starts with someone else\'s data: a support ticket with forty customer IDs, a spreadsheet column of SKUs to exclude, a query result you need to feed into the next query. Hand-quoting that list is where the bugs creep in — a missed comma, an unescaped apostrophe in O\'Brien, a duplicate that makes a reconciliation count look wrong, or a stray NULL that turns NOT IN into a predicate nothing can satisfy.',
            'This builder does the mechanical parts exactly: it splits on lines, commas, tabs and semicolons, strips quotes you already added, removes duplicates, and escapes each value the way your dialect actually parses string literals. That last point matters more than it looks. PostgreSQL only wants single quotes doubled. Snowflake and MySQL also treat backslash as an escape character, so a Windows path or a regex fragment needs its backslashes doubled. BigQuery rejects doubled quotes entirely and requires backslash escapes. A list built for one engine can be a syntax error — or quietly a different set of values — on another.',
          ],
        },
        {
          h: 'The NULL trap, and when IN is the wrong tool',
          p: [
            'IN and NOT IN are not mirror images once NULL shows up. x IN (1, 2, NULL) still matches 1 and 2; the NULL is simply never equal to anything. But x NOT IN (1, 2, NULL) matches nothing at all, because NOT IN is really a chain of <> comparisons and x <> NULL is UNKNOWN rather than TRUE. The same trap waits inside NOT IN (SELECT ...) whenever the subquery column is nullable — the query runs, returns zero rows, and looks like a data problem instead of a logic problem. Prefer NOT EXISTS for anti-joins, or filter the subquery with IS NOT NULL.',
            'Size is the second limit. A few hundred literals are fine. Thousands make query text unwieldy, break plan-cache reuse, and hit hard caps such as Oracle\'s 1,000-expression IN limit (the chunk option splits the list into OR-ed groups, AND-ed for NOT IN). Past that, load the values into a temporary table and JOIN or EXISTS against it: the optimizer gets statistics, the query stays readable, and the list can be audited later.',
          ],
          list: [
            'Match the literal type to the column type; mixed lists get quoted as strings, which can disable pruning on numeric columns.',
            'Leading zeros (007) mean the value is a code, not a number — keep it quoted.',
            'Dedupe before you count: duplicates in an IN list do not change results, but they do change how many values you think you filtered on.',
            'For exclusion logic against another table, reach for NOT EXISTS first and NOT IN only when the subquery is provably NULL-free.',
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
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Values (one per line, or comma/tab separated)">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={8}
              spellCheck={false}
              className={monoInputCls}
              placeholder={'C-101\nC-102\nC-103'}
            />
          </Field>
          <div className="grid content-start gap-4 sm:grid-cols-2">
            <Field label="Column">
              <input value={column} onChange={(e) => setColumn(e.target.value)} className={monoInputCls} />
            </Field>
            <Field label="Operator">
              <select value={operator} onChange={(e) => setOperator(e.target.value)} className={inputCls}>
                <option value="IN">IN</option>
                <option value="NOT IN">NOT IN</option>
              </select>
            </Field>
            <Field label="Dialect (quoting rules)">
              <select value={dialect} onChange={(e) => setDialect(e.target.value)} className={inputCls}>
                <option value="snowflake">Snowflake</option>
                <option value="bigquery">BigQuery</option>
                <option value="postgres">PostgreSQL</option>
                <option value="mysql">MySQL</option>
                <option value="ansi">ANSI / DuckDB / Redshift</option>
              </select>
            </Field>
            <Field label="Value type">
              <select value={valueType} onChange={(e) => setValueType(e.target.value)} className={inputCls}>
                <option value="auto">Auto-detect</option>
                <option value="string">String (always quote)</option>
                <option value="number">Number (never quote)</option>
              </select>
            </Field>
            <Field label="Sort">
              <select value={sort} onChange={(e) => setSort(e.target.value)} className={inputCls}>
                <option value="none">Keep input order</option>
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </Field>
            <Field label="Chunk size (0 = one list)" hint="Oracle caps IN at 1,000; try 1000 there.">
              <input
                type="number" min="0" value={chunkSize}
                onChange={(e) => setChunkSize(e.target.value)}
                className={inputCls}
              />
            </Field>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <CheckField label="Remove duplicates" checked={dedupe} onChange={setDedupe} />
          <span className="text-xs text-ink-faint">
            {result.stats.total} value(s) in · {result.stats.unique} out
            {result.stats.duplicatesRemoved > 0 && ` · ${result.stats.duplicatesRemoved} duplicate(s) removed`}
            {result.stats.nulls > 0 && ` · ${result.stats.nulls} NULL(s) removed`}
          </span>
        </div>
      </div>

      <Messages errors={result.errors} warnings={result.warnings} />
      <SqlOutput title="SQL predicate" sql={result.sql} />

      <RelatedLinks
        links={[
          { to: '/cheatsheets/snowflake-sql', label: 'Snowflake SQL Cheat Sheet', note: 'Predicates, QUALIFY, COPY INTO and the rest of the daily Snowflake surface.' },
          { to: '/how-to/how-to-handle-null-values-in-snowflake', label: 'How to Handle NULL Values in Snowflake', note: 'Three-valued logic in practice: IS NULL, EQUAL_NULL and safe comparisons.' },
          { to: '/tools/sql-formatter', label: 'SQL Formatter', note: 'Pretty-print the full query once the predicate is pasted in.' },
          { to: '/tools/sql-playground', label: 'SQL Playground', note: 'Run the predicate against sample data in your browser with DuckDB.' },
        ]}
      />
    </ToolPageShell>
  );
}
