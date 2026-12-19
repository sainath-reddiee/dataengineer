// src/pages/SqlLineageExtractorPage.jsx (Batch T1 · J1)
import { useMemo, useState } from 'react';
import { Code2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls, btnCls, btnActiveCls } from '@/components/tools/ToolWidgets';
import { extractLineage } from '@/lib/tools/sqlLineage';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'What SQL does this lineage extractor support?', a: 'A stated subset: SELECT with FROM/JOIN and aliases, WITH/CTEs, CREATE TABLE or VIEW AS SELECT, INSERT INTO ... SELECT, UNION branches, subqueries in FROM, expressions and functions, and dbt {{ ref() }} / {{ source() }} wrappers. It does not run your SQL and needs no warehouse connection.' },
  { q: 'What does "unresolved" mean — is the tool broken?', a: 'No: unresolved is the honest answer. SELECT * cannot be expanded without the table schema, a bare column name across a join is ambiguous, and an alias that matches no FROM/JOIN cannot be attributed. The tool lists each case instead of guessing, because guessed lineage is worse than none when you are tracing a bad number.' },
  { q: 'How do I get column-level lineage?', a: 'Qualify columns with table aliases (orders.amount, not amount) and alias expressions (SUM(amount) AS total). Qualified references resolve exactly; bare columns resolve only when there is a single source table. The output lists every output column with its source table.column pairs.' },
  { q: 'Can I export the lineage graph?', a: 'Yes. Copy the Mermaid flowchart into any Markdown that renders Mermaid (GitHub, GitLab, Notion, dbt docs), or download the full JSON — target, sources, columns, edges and the unresolved list — for a catalog or a script.' },
  { q: 'Does my SQL leave the browser?', a: 'No. Parsing runs entirely on your device. Production SQL often names internal tables and business logic, so nothing is uploaded, logged or stored.' },
  { q: 'How is this different from dbt or OpenLineage lineage?', a: 'dbt lineage covers models inside a dbt project; OpenLineage captures lineage from running jobs. This tool covers the ad-hoc SQL in between — the one-off query, the legacy stored procedure body, the dashboard SQL someone pasted into a ticket — where no project or runtime hook exists.' },
];

const PRESETS = [
  { label: 'CTE + join', sql: `CREATE TABLE analytics.customer_orders AS
WITH paid AS (
  SELECT customer_id, amount
  FROM raw.orders
  WHERE status = 'paid'
)
SELECT c.customer_id,
       c.name AS customer_name,
       SUM(p.amount) AS total_paid,
       COUNT(*) AS paid_orders
FROM raw.customers c
JOIN paid p ON p.customer_id = c.customer_id
GROUP BY 1, 2` },
  { label: 'dbt model', sql: `SELECT o.order_id,
       o.amount,
       u.email AS customer_email
FROM {{ ref('stg_orders') }} o
LEFT JOIN {{ source('crm', 'users') }} u ON u.id = o.user_id` },
  { label: 'Honest unresolved', sql: `SELECT *, amount, x.total
FROM warehouse.orders o
JOIN warehouse.customers c ON c.id = o.customer_id` },
];

export default function SqlLineageExtractorPage() {
  const [sql, setSql] = useState(PRESETS[0].sql);
  const [tab, setTab] = useState('list');
  useToolExample('sql-lineage-extractor', { sql: setSql, tab: setTab });
  const r = useMemo(() => extractLineage(sql), [sql]);
  const json = useMemo(() => JSON.stringify(r, null, 2), [r]);

  return (
    <ToolPageShell
      slug="sql-lineage-extractor"
      name="SQL Lineage Extractor"
      seoTitle="SQL Lineage Extractor — Table & Column Lineage from Pasted SQL"
      seoDescription="Paste SQL, get table and column lineage with Mermaid and JSON export. CTEs, joins, CREATE TABLE AS, INSERT SELECT and dbt ref() supported. Runs in your browser."
      keywords="sql lineage parser, column level lineage online, sql lineage extractor, mermaid lineage graph, dbt ref lineage"
      icon={Code2}
      intro="Paste the query nobody documented. Get its source tables, column-level lineage for every output column, a Mermaid graph and JSON export — plus an honest list of what could not be resolved, instead of a confident guess."
      guide={[
        { h: 'Supported dialect subset — and its edges', p: [
          'This is a parser for the SQL data engineers actually paste: SELECT with joins and aliases, WITH/CTEs, CREATE TABLE or VIEW AS, INSERT INTO ... SELECT, UNION branches, subqueries in FROM, and dbt ref/source wrappers. Snowflake, Postgres, BigQuery, DuckDB and ANSI syntax in that subset all parse the same way, because lineage only needs the FROM/JOIN graph and the select list, not full dialect semantics.',
          'What it will not do is invent. SELECT * stays unexpanded without a schema. A bare amount across a three-table join is reported ambiguous, not attributed to whichever table came first. Dynamic SQL, PIVOT, lateral joins and procedural blocks are outside the subset — when lineage matters for an audit, an explicit unresolved list tells you exactly which lines need a human, which is the difference between a tool and a liability.',
        ] },
        { h: 'Reading the output like an investigator', p: [
          'Start from the column that is wrong. Find it in the column list, follow its source table.column pairs back one hop, then paste that upstream model and repeat. The Mermaid export drops into a pull request or incident doc so reviewers see the blast radius without opening a catalog. The JSON export feeds scripts — for example, checking that no production model reads directly from a raw schema.',
        ], list: [
          'Qualify columns with aliases before pasting; resolution quality jumps immediately.',
          'One statement at a time: lineage per statement, not per script.',
          'CTEs appear as intermediate sources; their own inputs are folded into the source list.',
          'Treat unresolved entries as review comments on the original SQL, not tool errors.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setSql(p.sql)} />
        <div className={panelCls}>
          <label className="block">
            <span className="text-sm font-medium text-ink">SQL statement</span>
            <textarea rows={12} className={`${inputCls} font-mono`} value={sql} onChange={(e) => setSql(e.target.value)} spellCheck={false} />
          </label>
          <PrivacyNote>your SQL is parsed on this device only — internal table names never leave the browser.</PrivacyNote>
        </div>
        <ErrorBox errors={r.errors} />
        {!r.errors?.length && (
          <div className={panelCls} aria-live="polite">
            <div className="flex flex-wrap gap-2">
              {[['list', 'Lineage list'], ['mermaid', 'Mermaid'], ['json', 'JSON']].map(([k, l]) => (
                <button key={k} type="button" className={tab === k ? btnActiveCls : btnCls} onClick={() => setTab(k)}>{l}</button>
              ))}
            </div>
            {tab === 'list' && (
              <div className="space-y-4 text-sm text-ink-muted">
                <p><strong className="text-ink">Target:</strong> {r.target || '(ad-hoc SELECT — no target table)'}</p>
                <div>
                  <h3 className="font-semibold text-ink">Source tables</h3>
                  <ul className="mt-1 list-disc pl-5">
                    {r.sources.map((s) => <li key={`${s.alias}:${s.table}`}><span className="font-mono text-ink">{s.table}</span>{s.isCte ? ' (CTE)' : ''} <span className="text-ink-faint">as {s.alias}</span></li>)}
                    {!r.sources.length && <li>No source tables found.</li>}
                  </ul>
                </div>
                <div className="overflow-x-auto">
                  <h3 className="font-semibold text-ink">Column lineage</h3>
                  <table className="mt-2 w-full text-left">
                    <thead><tr className="border-b border-paper-600"><th className="py-1 pr-3">Output column</th><th className="py-1 pr-3">Expression</th><th className="py-1">Source columns</th></tr></thead>
                    <tbody>
                      {r.columns.map((c) => (
                        <tr key={c.output} className="border-b border-paper-500 align-top">
                          <td className="py-1.5 pr-3 font-mono text-ink">{c.output}</td>
                          <td className="py-1.5 pr-3 font-mono">{c.expression}</td>
                          <td className="py-1.5 font-mono">{c.sources.length ? c.sources.map((s) => `${s.table}.${s.column}`).join(', ') : '— unresolved'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {r.unresolved.length > 0 && (
                  <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                    <h3 className="font-semibold text-rust-700">Unresolved — needs a human, not a guess</h3>
                    <ul className="mt-1 list-disc pl-5 text-rust-700">{r.unresolved.map((u) => <li key={u}>{u}</li>)}</ul>
                  </div>
                )}
              </div>
            )}
            {tab === 'mermaid' && <CodeBlock code={r.mermaid} filename="lineage.mmd" />}
            {tab === 'json' && <CodeBlock code={json} filename="lineage.json" />}
          </div>
        )}
        <RelatedLinks links={[
          { href: '/glossary/data-lineage', label: 'Data lineage (glossary)', why: 'what lineage is and why audits ask for it' },
          { href: '/glossary/column-lineage', label: 'Column lineage (glossary)', why: 'table-level is rarely enough' },
          { href: '/glossary/data-catalog', label: 'Data catalog (glossary)', why: 'where lineage usually lives' },
          { href: '/how-to/how-to-emit-lineage-with-openlineage-in-airflow', label: 'Emit lineage with OpenLineage in Airflow', why: 'runtime lineage for scheduled pipelines' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
