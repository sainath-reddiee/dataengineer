// src/pages/NamingConventionLinterPage.jsx (Batch T4 · G8)
import { useMemo, useState } from 'react';
import { ScanSearch } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { lintNames } from '@/lib/tools/namingLinter';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Why snake_case everywhere?', a: 'Because warehouses disagree about case folding: Snowflake folds unquoted identifiers to UPPER, Postgres to lower, BigQuery is case-insensitive but preserves case. snake_case is the only spelling that means the same thing everywhere without quoted identifiers — and quoted mixed-case names must then be quoted forever, in every query, by everyone.' },
  { q: 'What layer prefixes does it expect for dbt models?', a: 'stg_ (staging), int_ (intermediate), fct_/dim_ (marts), plus mart_, rpt_, snap_, seed_, base_ and src_. The point is not the exact list — it is that a reader can tell a model\'s layer from its name in a lineage graph or a stack trace.' },
  { q: 'Singular or plural table names?', a: 'Either, consistently. The linter flags plurals as info, not error, because the sin is mixing fct_order with dim_customers in one project. Pick a house style, write it down, lint for it.' },
  { q: 'Why flag reserved words like "user" or "order"?', a: 'They need quoting in most dialects and fail outright in some contexts (CREATE TABLE order …). Each dialect reserves a different set — qualify in Snowflake, returning in Postgres, unnest in BigQuery — so pick your dialect and the linter checks that list plus the common core.' },
  { q: 'Boolean and timestamp naming rules?', a: 'Booleans read as questions: is_active, has_paid. Timestamps end _at (created_at), dates end _date (order_date). A bare "deleted" or "created" forces every reader to check the type before writing a filter.' },
  { q: 'Does the converter rename things in my warehouse?', a: 'No — it produces a corrected name list you can diff and apply deliberately. Renaming warehouse objects is a migration with downstream impact; use the manifest lineage viewer to find dependents first.' },
];

const PRESETS = [
  { label: 'Mixed dbt models', v: { kind: 'model', dialect: 'snowflake', text: 'stg_orders\nfct_orders\nDimCustomers\norders_daily\nint_order_lines\ncustomer_snapshot_v2_FINAL\nrpt_revenue' } },
  { label: 'Messy columns', v: { kind: 'column', dialect: 'postgres', text: 'order_id\nCustomerID\ncreated\nis_active\ndeleted\ntotal_amt\nuser\norder_date\nid' } },
  { label: 'Clean mart', v: { kind: 'auto', dialect: 'common', text: 'fct_orders\norder_id\ncustomer_id\nordered_at\nis_refunded\namount_inr' } },
];

const SEV_CLS = { error: 'text-rust-700', warn: 'text-amber-800', info: 'text-ink-muted' };

export default function NamingConventionLinterPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('naming-convention-linter', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => lintNames(v.text, { kind: v.kind, dialect: v.dialect }), [v]);

  return (
    <ToolPageShell
      slug="naming-convention-linter"
      name="Naming Convention Linter & Converter"
      seoTitle="dbt Naming Convention Checker — snake_case, Prefixes, Reserved Words"
      seoDescription="Lint table, column and dbt model names for snake_case, stg_/int_/fct_/dim_ layer prefixes, reserved words per dialect, length limits and boolean/timestamp suffixes. Fixed list included."
      keywords="dbt naming conventions checker, snake_case converter warehouse, reserved words snowflake postgres bigquery, fct dim naming"
      icon={ScanSearch}
      intro="Names are the API of your warehouse. Paste models, tables or columns and lint them against dbt layer conventions, snake_case, per-dialect reserved words and length limits — with a corrected list ready to diff."
      guide={[
        { h: 'Case folding is why snake_case wins', p: [
          'Snowflake folds unquoted identifiers to UPPER, Postgres to lower, BigQuery preserves case but compares insensitively. A column created as CustomerID in one system becomes CUSTOMERID, customerid or a quoted-forever "CustomerID" in the next — and every query, join and BI field inherits the mess. snake_case is the one spelling that survives every warehouse, loader and BI tool unchanged, which is why this linter treats anything else as an error, not a preference.',
          'On top of case, dbt layer prefixes (stg_, int_, fct_, dim_) make lineage graphs and stack traces readable without opening files, and reserved-word checks per dialect catch the user/order/date names that need quoting or fail outright. Length limits matter too: Postgres silently truncates identifiers at 63 characters, turning two distinct long names into a collision.',
        ] },
        { h: 'Conventions worth enforcing, and how', p: [
          'Booleans as questions (is_active), timestamps with _at, dates with _date, entity-named keys (order_id, never bare id), abbreviations spelled out. None of these is enforced by any warehouse — they are enforced by review, or by linting the name list in CI before models merge. Paste a whole schema\'s names at once; duplicates that differ only by case are flagged because warehouses will collide them for you.',
        ], list: [
          'Error: not snake_case, reserved word, duplicate, over length limit.',
          'Warning: missing layer prefix, boolean/timestamp suffix habits, bare id.',
          'Info: plural tables, abbreviations, long names — house-style calls.',
          'Renaming is a migration: check lineage dependents before applying fixes.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Names to lint</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Kind" value={v.kind} onChange={set('kind')}>
                <option value="auto">Auto-detect</option>
                <option value="model">dbt models</option>
                <option value="table">Tables</option>
                <option value="column">Columns</option>
              </SelectField>
              <SelectField label="Dialect (reserved words)" value={v.dialect} onChange={set('dialect')}>
                <option value="common">Common core</option>
                <option value="snowflake">Snowflake</option>
                <option value="postgres">Postgres</option>
                <option value="bigquery">BigQuery</option>
              </SelectField>
            </div>
            <label className="block">
              <span className="text-sm font-medium text-ink">One name per line</span>
              <textarea className={`${inputCls} font-mono`} rows={16} value={v.text} onChange={set('text')} spellCheck={false} />
            </label>
            <PrivacyNote>Your schema names are linted in this tab only — nothing is uploaded.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Lint report</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                  <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Score</div>
                  <div className="font-serif text-4xl font-semibold text-ink">{r.score}/100</div>
                  <p className="mt-1 text-sm text-ink-muted">{r.verdict} {r.counts.error} errors · {r.counts.warn} warnings · {r.counts.info} info.</p>
                </div>
                <ul className="max-h-80 space-y-2 overflow-auto">
                  {r.results.map((res, i) => (
                    <li key={`${res.name}-${i}`} className="rounded-xl border border-paper-500 bg-paper p-3 text-sm">
                      <span className="font-mono text-ink">{res.name}</span>
                      {res.suggestion !== res.name && <span className="font-mono text-ink-muted"> → {res.suggestion}</span>}
                      <span className="text-xs text-ink-faint"> ({res.kind})</span>
                      {res.issues.map((iss) => (
                        <span key={iss.rule} className={`block ${SEV_CLS[iss.severity]}`}><strong className="uppercase">{iss.severity}</strong> {iss.message}</span>
                      ))}
                      {!res.issues.length && <span className="block text-ink-muted">Clean.</span>}
                    </li>
                  ))}
                </ul>
                <h3 className="text-sm font-semibold text-ink">Corrected list (snake_case)</h3>
                <CodeBlock code={r.fixedList} filename="names-fixed.txt" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/dbt-project-linter', label: 'dbt Project Linter', why: 'the same discipline applied to schema.yml' },
          { href: '/tools/dbt-schema-generator', label: 'dbt Schema Generator', why: 'scaffold models with conventional names from the start' },
          { href: '/tools/data-dictionary-generator', label: 'Data Dictionary Generator', why: 'document the names you standardise' },
          { href: '/cheatsheets/data-modeling', label: 'Data modeling cheatsheet', why: 'fct/dim conventions in context' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
