// src/pages/SqlAntiPatternLinterPage.jsx
// A4: paste SQL -> heuristic anti-pattern findings with fixes.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ScanSearch } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import useToolExample from '@/hooks/useToolExample';
import { lintSql } from '@/lib/tools/sqlSnowflakeT2';
import {
  Field, Messages, RelatedLinks, Stat,
  inputCls, monoInputCls, panelCls,
} from '@/components/tools/SqlSnowflakeT2ToolUi';

const EXAMPLE = `SELECT DISTINCT c.*, o.order_id
FROM customers c
JOIN orders o
  ON o.customer_id = c.customer_id OR o.email = c.email
WHERE DATE(o.order_date) = '2026-12-01'
  AND c.customer_id NOT IN (SELECT customer_id FROM churned_customers)
  AND c.name LIKE '%son'`;

const PRESETS = [
  { id: 'slow', label: 'Slow + wrong', form: { sql: EXAMPLE, dialect: 'snowflake' } },
  {
    id: 'clean', label: 'Clean query',
    form: {
      sql: "SELECT customer_id, COUNT(*) AS orders\nFROM fct_orders\nWHERE order_date >= '2026-12-01'\n  AND order_date < '2027-01-01'\nGROUP BY customer_id",
      dialect: 'snowflake',
    },
  },
  {
    id: 'danger', label: 'Dangerous DML',
    form: { sql: 'DELETE FROM staging_orders;\nUPDATE dim_customer SET segment = \'unknown\'', dialect: 'snowflake' },
  },
];

const FAQ = [
  {
    q: 'Is this a real SQL parser or an execution plan?',
    a: 'Neither, and it says so on purpose. The linter runs a documented heuristic ruleset over your SQL with strings and comments stripped out, so patterns inside literals never trigger findings. It cannot see your schema, statistics or plan — pair it with the Snowflake query profile (partitions scanned, spilling, join operators) for ground truth.',
  },
  {
    q: 'Why is NOT IN (SELECT ...) flagged as high severity?',
    a: 'Because it fails silently. NOT IN is a chain of <> comparisons; if the subquery returns one NULL, every comparison is UNKNOWN and the query returns zero rows with no error. NOT EXISTS has the semantics people usually mean and lets the optimiser choose an anti-join.',
  },
  {
    q: 'My query has SELECT * and it is fast. Should I care?',
    a: 'For throwaway exploration, no. For models, views and BI extracts, yes: columnar engines read and shuffle every column you name, and SELECT * silently changes shape when upstream adds or reorders columns, breaking positional consumers downstream.',
  },
  {
    q: 'What does the score mean?',
    a: 'A triage aid, not a grade: 100 minus weighted findings (critical 40, high 25, medium 12, low 5, info 2). Fix critical/high findings first — they change results or scan cost. A score of 100 only means none of these rules matched.',
  },
  {
    q: 'Does my SQL leave the browser?',
    a: 'No. Linting is pure client-side JavaScript; nothing is uploaded, stored or logged. That is why it is safe to paste production SQL with real table names.',
  },
  {
    q: 'Which dialects does it understand?',
    a: 'The rules target the common Snowflake/BigQuery/PostgreSQL subset: pruning-defeating function wrappers, NULL semantics, join fan-out and pagination shape behave the same way in all three. Dialect-specific syntax outside that subset may produce info-level noise rather than errors.',
  },
];

const SEVERITY_CLS = {
  critical: 'border-red-400/60 text-red-500',
  high: 'border-rust-500 text-rust-600',
  medium: 'border-paper-600 text-ink',
  low: 'border-paper-600 text-ink-muted',
  info: 'border-paper-600 text-ink-faint',
};

export default function SqlAntiPatternLinterPage() {
  const [form, setForm] = useState(PRESETS[0].form);
  const [presetId, setPresetId] = useState('slow');
  useToolExample('sql-anti-pattern-linter', {
    form: (patch) => setForm((s) => ({ ...s, ...patch })),
  });
  const set = (k) => (e) => { setPresetId(''); setForm((s) => ({ ...s, [k]: e.target.value })); };
  const result = useMemo(() => lintSql(form), [form]);

  return (
    <ToolPageShell
      slug="sql-anti-pattern-linter"
      name="SQL Anti-Pattern Linter — why is my query slow or wrong?"
      seoTitle="SQL Anti-Pattern Linter 2026 - SELECT *, NOT IN NULL, Function-on-Column Checks"
      seoDescription="Paste SQL and get heuristic findings for the failure modes that make warehouse queries slow or silently wrong, each with the fix. 100% client-side."
      keywords="sql anti pattern linter, why is my snowflake query slow, not in null trap, select star bad, function on column pruning"
      icon={ScanSearch}
      intro="Paste a query and get the data-engineering failure modes flagged in severity order — the NULL that empties a NOT IN, the function wrapper that kills pruning, the DISTINCT masking join fan-out — each with the rewrite."
      updated="December 2026"
      presets={PRESETS.map((p) => ({
        id: p.id, label: p.label, active: presetId === p.id,
        onSelect: () => { setPresetId(p.id); setForm(p.form); },
      }))}
      guide={[
        {
          h: 'The two ways a query betrays you',
          p: [
            'Warehouse SQL fails in two directions: slow, and silently wrong. Slow is visible — credits burn, dashboards time out, someone opens the query profile. Silently wrong is the expensive one: NOT IN over a nullable column returns zero rows, a LEFT JOIN filtered in WHERE quietly becomes an INNER JOIN, DISTINCT over a fanned-out join produces plausible numbers at the wrong grain. No error is raised in any of these cases, so they survive code review unless a reviewer happens to be looking for exactly that shape.',
            'This linter encodes that reviewer. It strips strings and comments first (so a literal containing "SELECT *" never triggers a finding), then applies a documented ruleset: SELECT *, NOT IN with NULL exposure, functions wrapped around filtered columns, OR in join conditions, leading-wildcard LIKE, implicit casts, comma and cross joins, DISTINCT after JOIN, UNION without ALL, huge literal IN lists, deep OFFSET pagination, and WHERE-less DELETE/UPDATE. A name-based heuristic also warns when a fact/event table has no date predicate — labelled as a heuristic, because only you know the table size.',
          ],
        },
        {
          h: 'What to do with the findings',
          p: [
            'Severity is ordered by consequence, not style. Critical and high findings change results or scan cost: fix those before anything else, and re-check row counts after the rewrite — a NOT EXISTS rewrite that suddenly returns rows is the bug revealing itself. Medium findings (OR joins, DISTINCT masking fan-out, deep OFFSET) are performance and correctness risks that deserve a profile check. Low and info findings are hygiene: UNION ALL where branches cannot overlap, sampling instead of ORDER BY RAND().',
            'Know the limits. This is not a parser and not a plan: it cannot see selectivity, clustering, warehouse size or spilling. A clean score means none of these patterns matched, not that the query is fast. The workflow that works is lint first for shape, then read the actual execution profile for partitions scanned and operator costs, then price the fix. Each finding links to the guide that explains the underlying mechanism.',
          ],
          list: [
            'Rewrite DATE(ts) = ... as a bare-column range so partition pruning can work.',
            'Replace NOT IN (SELECT ...) with NOT EXISTS; verify the row count changes as expected.',
            'Check grain before and after every join instead of DISTINCT-ing the result.',
            'Paginate with a keyset predicate, not OFFSET, once offsets reach five figures.',
          ],
        },
      ]}
      faq={FAQ}
      relatedReading={[
        { kind: 'Article', title: 'Reading a Snowflake Query Profile: Spilling, Exploding Joins and Pruning Failures', href: '/articles/snowflake-query-profile-spilling-exploding-joins' },
        { kind: 'Article', title: 'Snowflake Query Optimization: What Actually Works in 2026', href: '/articles/snowflake-query-optimization-guide-2026' },
        { kind: 'How-to', title: 'How to Handle NULL Values in Snowflake', href: '/how-to/how-to-handle-null-values-in-snowflake' },
      ]}
    >
      <div className={panelCls}>
        <Field label="SQL to lint" hint="Runs entirely in your browser — safe for production table names.">
          <textarea rows={9} value={form.sql} onChange={set('sql')} className={monoInputCls} spellCheck={false} />
        </Field>
        <Field label="Dialect">
          <select value={form.dialect} onChange={set('dialect')} className={inputCls}>
            <option value="snowflake">Snowflake</option>
            <option value="bigquery">BigQuery</option>
            <option value="postgres">PostgreSQL</option>
          </select>
        </Field>
      </div>

      <Messages errors={result.errors} warnings={result.warnings} />

      {!result.errors.length && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Score" value={`${result.score}/100`} note="100 minus weighted findings" />
            <Stat label="Findings" value={result.findings.length} note={result.statement} />
            <Stat
              label="Highest severity"
              value={result.findings[0]?.severity || 'none'}
              note={result.findings[0]?.title || 'No rules matched'}
            />
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">{result.verdict}</p>
          <div className="space-y-3">
            {result.findings.map((f) => (
              <article key={f.id} className={`rounded-2xl border bg-paper-50 p-5 ${SEVERITY_CLS[f.severity]}`}>
                <h2 className="font-serif text-lg font-semibold text-ink">
                  <span className="mr-2 text-xs font-bold uppercase tracking-wider">{f.severity}</span>
                  {f.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.detail}</p>
                <p className="mt-2 text-sm leading-relaxed text-ink"><strong>Fix:</strong> {f.fix}</p>
                {f.link && (
                  <p className="mt-2 text-sm">
                    <Link to={f.link.to} className="font-medium text-rust-600 underline">{f.link.label}</Link>
                  </p>
                )}
              </article>
            ))}
          </div>
        </>
      )}

      <RelatedLinks
        links={[
          { to: '/articles/snowflake-query-profile-spilling-exploding-joins', label: 'Reading a Snowflake Query Profile', note: 'Ground truth after the lint: pruning, spilling and exploding joins.' },
          { to: '/tools/query-pruning-estimator', label: 'Query Pruning / Partition Estimator', note: 'Turn partitions scanned/total into a clustering verdict.' },
          { to: '/tools/join-visualiser', label: 'JOIN Visualiser & Type Picker', note: 'See ANTI/SEMI and NULL-key behaviour on sample rows.' },
          { to: '/how-to/how-to-handle-null-values-in-snowflake', label: 'How to Handle NULL Values', note: 'The semantics behind the NOT IN and join findings.' },
        ]}
      />
    </ToolPageShell>
  );
}
