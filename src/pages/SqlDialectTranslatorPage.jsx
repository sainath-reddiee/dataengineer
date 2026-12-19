// src/pages/SqlDialectTranslatorPage.jsx
// Searchable function and syntax equivalents across Snowflake, BigQuery, Spark SQL and PostgreSQL.
import { useMemo, useState } from 'react';
import { Code2, Copy, Check } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { DIALECTS, SQL_GROUPS, SQL_MAP } from '@/data/sqlDialectMap';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  {
    q: 'Is this an automatic SQL converter?',
    a: 'No. It is a lookup of equivalent functions and syntax across four engines, curated by hand. Automatic translators can silently change semantics (null handling, argument order, case sensitivity, time zones), so this page shows the equivalent and the gotcha, and you apply it in your query and test the result.',
  },
  {
    q: 'Which engines are covered?',
    a: 'Snowflake, Google BigQuery, Apache Spark SQL with Databricks, and PostgreSQL. Version-specific functions are marked, for example Spark 3.4+ for try_cast and median, and PostgreSQL 15+ for MERGE. Redshift is close to PostgreSQL 8.x with many differences and is not covered here.',
  },
  {
    q: 'What are the most common migration bugs between these engines?',
    a: 'Argument order in date functions (DATEDIFF versus DATE_DIFF), date format tokens (YYYY versus yyyy versus %Y), case sensitivity of string comparison and identifiers, integer division behaviour, and time zone defaults of timestamp types. Always compare row counts and a checksum of key columns between old and new systems.',
  },
  {
    q: 'Does the QUALIFY clause work everywhere?',
    a: 'QUALIFY filters window function results without a subquery. It works in Snowflake, BigQuery and Databricks SQL. PostgreSQL and open-source Apache Spark do not support it; use a subquery with row_number() or, in PostgreSQL, DISTINCT ON.',
  },
];

export default function SqlDialectTranslatorPage() {
  const [query, setQuery] = useState('');
  useToolExample('sql-dialect-translator', { query: setQuery });
  const [selected, setSelected] = useState(DIALECTS.map((d) => d.id));
  const [group, setGroup] = useState('All');
  const [copied, setCopied] = useState('');

  const cols = DIALECTS.filter((d) => selected.includes(d.id));
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SQL_MAP.filter((r) => {
      if (group !== 'All' && r.group !== group) return false;
      if (!q) return true;
      return [r.concept, r.note, ...DIALECTS.map((d) => r[d.id])].join(' ').toLowerCase().includes(q);
    });
  }, [query, group]);

  const toggle = (id) =>
    setSelected((cur) => {
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      return next.length < 2 ? cur : next; // keep at least two columns to compare
    });

  const copy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text.replace(/\s+--.*$/, ''));
      setCopied(key);
      setTimeout(() => setCopied(''), 1200);
    } catch { /* ignore */ }
  };

  return (
    <ToolPageShell
      slug="sql-dialect-translator"
      name="SQL Dialect Translator"
      seoTitle="SQL Dialect Translator 2026 - Snowflake vs BigQuery vs Spark SQL vs PostgreSQL Functions"
      seoDescription="Free SQL function equivalents across Snowflake, BigQuery, Spark SQL (Databricks) and PostgreSQL. Dates, regex, JSON, arrays, QUALIFY, MERGE and more, with migration gotchas for each."
      keywords="snowflake to bigquery sql, sql dialect converter, snowflake vs bigquery functions, spark sql vs postgres, sql function equivalents, datediff bigquery, qualify postgres"
      icon={Code2}
      intro="Look up the equivalent of a function or pattern across Snowflake, BigQuery, Spark SQL (Databricks) and PostgreSQL. Each row shows the syntax in every engine plus the migration gotcha, such as argument order or format tokens, that usually breaks a straight copy."
      guide={[
        {
          h: 'How to use it in a migration',
          p: [
            'Search for the function you are porting, or filter by group. Select the engines you care about (at least two) to compare them side by side, and copy the expression for the target engine. Placeholders such as d, s, n and arr stand for your column or value.',
            'The notes call out semantic differences, not just spelling. Two functions with the same name can behave differently, for example REGEXP_LIKE matching the whole string in Snowflake but anywhere in the string elsewhere, or Spark split treating its delimiter as a regular expression.',
          ],
        },
        {
          h: 'Validate after translating',
          p: ['A query that runs is not a query that is right.'],
          list: [
            'Compare row counts and aggregates (sum, min, max) of key columns between old and new engines.',
            'Test edge cases: NULLs, empty strings, leap days, daylight saving and negative numbers.',
            'Run both versions on a small sample in the SQL Playground first when the syntax is DuckDB-compatible.',
            'Cost the target platform before committing to the migration.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-5 space-y-4">
        <div className="grid md:grid-cols-3 gap-3">
          <label className="block md:col-span-2">
            <span className="text-sm text-gray-300">Search functions, concepts or syntax</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="datediff, regex, qualify, merge" className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-white px-3 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="text-sm text-gray-300">Group</span>
            <select value={group} onChange={(e) => setGroup(e.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-white px-3 py-2 text-sm">
              <option>All</option>
              {SQL_GROUPS.map((g) => <option key={g}>{g}</option>)}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-4">
          {DIALECTS.map((d) => (
            <label key={d.id} className="inline-flex items-center gap-2 text-sm text-gray-300">
              <input type="checkbox" checked={selected.includes(d.id)} onChange={() => toggle(d.id)} /> {d.label}
            </label>
          ))}
        </div>
        <p className="text-xs text-gray-500">{rows.length} of {SQL_MAP.length} entries.</p>

        <div className="space-y-4">
          {rows.map((r) => (
            <div key={r.concept} className="rounded-xl border border-slate-700 bg-slate-900/40 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                <h2 className="text-base font-semibold text-white">{r.concept}</h2>
                <span className="text-xs text-gray-500">{r.group}</span>
              </div>
              <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(14rem, 1fr))` }}>
                {cols.map((d) => (
                  <div key={d.id} className="min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">{d.label}</span>
                      <button onClick={() => copy(`${r.concept}-${d.id}`, r[d.id])} aria-label={`Copy ${d.label} expression`} className="text-gray-400 hover:text-white">
                        {copied === `${r.concept}-${d.id}` ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>
                    <pre className="bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs font-mono text-gray-100 whitespace-pre-wrap break-words">{r[d.id]}</pre>
                  </div>
                ))}
              </div>
              {r.note && <p className="mt-3 text-xs text-gray-400 leading-relaxed"><span className="text-amber-300">Gotcha:</span> {r.note}</p>}
            </div>
          ))}
          {rows.length === 0 && <p className="text-sm text-gray-400">No entries match. Try a shorter search such as "date" or "json".</p>}
        </div>
      </div>
    </ToolPageShell>
  );
}
