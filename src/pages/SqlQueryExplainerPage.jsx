// src/pages/SqlQueryExplainerPage.jsx (Batch T3/T4 · g1-sql-snowflake, staging)
import { useMemo, useState } from 'react';
import { ScanSearch } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { explainSql } from '@/lib/tools/sqlExplainer';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  {
    "q": "Is this an execution plan?",
    "a": "No. It is a clause-level reading aid over the SQL text. Execution plans need table statistics and the optimiser; use EXPLAIN / the query profile in your warehouse for cost and row estimates."
  },
  {
    "q": "Why does NOT IN return no rows sometimes?",
    "a": "If the subquery contains any NULL, NOT IN evaluates to UNKNOWN for every row. NOT EXISTS does not have this trap and is the standard anti-join."
  },
  {
    "q": "What order does SQL actually execute in?",
    "a": "Roughly FROM/JOIN \u2192 WHERE \u2192 GROUP BY \u2192 HAVING \u2192 window functions/QUALIFY \u2192 SELECT \u2192 DISTINCT \u2192 ORDER BY \u2192 LIMIT. That is why SELECT aliases are unavailable in WHERE."
  },
  {
    "q": "How do I check if a join is fanning out?",
    "a": "Group the joined table by the join key and look for counts above 1 where you expected uniqueness. Fan-out inflates SUM and COUNT silently; COUNT(DISTINCT key) hides it rather than fixing it."
  },
  {
    "q": "UNION vs UNION ALL?",
    "a": "UNION removes duplicates across branches (extra dedupe work); UNION ALL keeps everything. Default to UNION ALL unless duplicates are impossible to tolerate and you mean the dedupe."
  },
  {
    "q": "Does my SQL leave the browser?",
    "a": "No. The breakdown is computed locally in your browser; nothing is sent to a server. That matters when the query contains real table and column names."
  }
];
const PRESETS = [
  {
    "label": "CTE + window dedupe",
    "v": {
      "sql": "WITH ranked AS (\n  SELECT *, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) AS rn\n  FROM orders\n  WHERE status <> 'cancelled'\n)\nSELECT c.region, COUNT(*) AS orders, SUM(r.amount) AS revenue\nFROM ranked r\nJOIN customers c ON c.id = r.customer_id\nWHERE r.rn = 1\nGROUP BY c.region\nHAVING SUM(r.amount) > 1000\nORDER BY revenue DESC\nLIMIT 10;"
    }
  },
  {
    "label": "Anti-join trap",
    "v": {
      "sql": "SELECT * FROM users WHERE id NOT IN (SELECT user_id FROM churned_users) ORDER BY created_at LIMIT 100;"
    }
  },
  {
    "label": "Reconciliation EXCEPT",
    "v": {
      "sql": "SELECT order_id, amount FROM billing UNION ALL SELECT order_id, amount FROM payments EXCEPT SELECT order_id, amount FROM refunds;"
    }
  }
];

export default function SqlQueryExplainerPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('sql-query-explainer', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const setCheck = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.checked }));
  const r = useMemo(() => explainSql(v), [v]);
  return (
    <ToolPageShell
      slug="sql-query-explainer"
      name="SQL Query Explainer"
      seoTitle="SQL Query Explainer \u2014 Clause-by-Clause Breakdown"
      seoDescription="Paste SQL and get a clause-by-clause plain-English breakdown with tables, CTEs, joins and subqueries inventoried. Honest scope: a reading aid, not an execution plan."
      keywords="explain sql query, sql clause breakdown, understand sql, sql query analyser"
      icon={ScanSearch}
      intro="Inherited a 200-line query? Paste it and get each top-level clause explained in plain English, the tables and CTEs inventoried, and the shapes worth a second look flagged. This reads SQL text \u2014 it is not an execution plan and does not pretend to be."
      guide={[
  {
    "h": "How to read a query you did not write",
    "p": [
      "Read in execution order, not written order: FROM and JOINs first (what rows exist), then WHERE (which survive), GROUP BY/HAVING (how they collapse), window functions and QUALIFY, then SELECT (what is shown), ORDER BY/LIMIT last. CTEs are pipeline stages \u2014 read them top to bottom and give each a one-line job description; if you cannot, that CTE is doing too much.",
      "The inventory matters as much as the clauses. Every join is a chance to multiply rows if the key is not unique on one side, and every subquery is a stage someone chose not to name. Count them, then check the riskiest join key with a GROUP BY ... HAVING COUNT(*) > 1 before trusting any aggregate downstream."
    ]
  },
  {
    "h": "What this explainer cannot tell you",
    "p": [
      "It cannot tell you cost, row counts, or whether the optimiser will prune, spill or broadcast \u2014 that needs EXPLAIN and the warehouse query profile with real statistics. Tools that claim to explain performance from text alone are guessing. What text analysis can do reliably is structure: clauses, tables, join count, and known trap shapes like NOT IN over a nullable subquery or LIMIT without ORDER BY.",
      "Use it to build the mental model, then verify with the real plan: Snowflake query profile, BigQuery execution graph, or EXPLAIN ANALYZE in Postgres. Structure first, statistics second."
    ],
    "list": [
      "NOT IN + nullable subquery \u2192 returns nothing; use NOT EXISTS.",
      "LEFT JOIN + WHERE on right table \u2192 silently inner.",
      "SELECT * in a model \u2192 schema changes propagate without review."
    ]
  }
]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Your SQL</h2>
            <label className="block"><span className="text-sm font-medium text-ink">Query</span>
              <textarea className={inputCls + ' font-mono'} rows={14} value={v.sql} onChange={set('sql')} spellCheck={false} />
            </label>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Breakdown</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (<>
              <p className="text-sm text-ink-muted">{r.summary}</p>
              <dl className="grid grid-cols-2 gap-2 text-sm text-ink-muted">
                <div>Tables: <span className="font-mono text-ink">{r.tables.join(', ') || '—'}</span></div>
                <div>CTEs: <span className="font-mono text-ink">{r.ctes.join(', ') || '—'}</span></div>
                <div>Joins: <span className="font-mono text-ink">{r.joins}</span> · Subqueries: <span className="font-mono text-ink">{r.subqueries}</span></div>
                <div>Windows: <span className="font-mono text-ink">{r.windows}</span> · CASE: <span className="font-mono text-ink">{r.caseCount}</span></div>
              </dl>
              {r.flags.length > 0 && (<div className="rounded-xl border border-rust-200 bg-rust-50 p-4 text-sm text-ink-muted"><p className="font-semibold text-ink">Worth a second look</p><ul className="mt-1 list-disc space-y-1 pl-5">{r.flags.map((f) => <li key={f}>{f}</li>)}</ul></div>)}
              <ol className="space-y-3">
                {r.clauses.map((c, i) => (<li key={i} className="rounded-xl border border-paper-500 bg-paper p-3">
                  <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">{c.clause}</span>
                  <pre className="mt-1 overflow-auto whitespace-pre-wrap text-xs text-ink">{c.body}</pre>
                  <p className="mt-1 text-sm text-ink-muted">{c.note}</p>
                </li>))}
              </ol>
              <CopyButton text={r.summary} label="Copy summary" />
            </>)}
          </div>
        </div>
        <RelatedLinks links={[
  {
    "href": "/tools/sql-anti-pattern-linter",
    "label": "SQL Anti-Pattern Linter",
    "why": "deeper checks on the same query"
  },
  {
    "href": "/tools/join-visualiser",
    "label": "Join Visualiser",
    "why": "see what each join keeps"
  },
  {
    "href": "/tools/sql-lineage-extractor",
    "label": "SQL Lineage Extractor",
    "why": "tables in, tables out"
  },
  {
    "href": "/tools/sql-playground",
    "label": "SQL Playground",
    "why": "run a trimmed version"
  }
]} />
      </div>
    </ToolPageShell>
  );
}
