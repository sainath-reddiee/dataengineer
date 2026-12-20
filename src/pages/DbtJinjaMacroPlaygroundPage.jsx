// src/pages/DbtJinjaMacroPlaygroundPage.jsx (Batch T4 · C9)
// Documented-subset renderer — limits are stated on the page, in the engine,
// and in every error message. Not a Jinja2 replacement.
import { useMemo, useState } from 'react';
import { Code2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { renderDbtJinja, parseContextJson, SUPPORTED } from '@/lib/tools/dbtJinja';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Is this real Jinja2 / real dbt?', a: 'No, and the page says so up front. It is a documented-subset renderer written for this playground: if/elif/else, for with loop.*, set, macro definitions and calls, a named filter list, comparisons, and dbt stubs (ref, source, config, var, env_var, is_incremental, this). Anything outside the subset — imports, namespace(), adapter.*, Python methods — fails with the construct named, instead of rendering something subtly wrong.' },
  { q: 'Why not just run dbt compile?', a: 'You should, for anything shipping. The playground is for the 30-second question mid-writing: does this loop put commas in the right places, does the incremental branch render, what does this macro emit for these columns? No project, no profile, no warehouse round-trip.' },
  { q: 'What do ref() and source() render as?', a: 'Fully-qualified quoted relations using placeholder database/schema (analytics.dbt_dev by default in the engine): ref(\'fct_orders\') becomes "analytics"."dbt_dev"."fct_orders". The shape is what matters for checking generated SQL; your real target decides the actual names.' },
  { q: 'How do I pass variables?', a: 'Context JSON on the left: top-level keys become template variables, "vars" feeds var(), "env" feeds env_var(), and "is_incremental": true flips the incremental branch. Undefined variables are errors unless guarded with | default(...) or is defined — same discipline dbt enforces.' },
  { q: 'My macro uses namespace() / adapter.dispatch — now what?', a: 'That is outside the subset, deliberately. Those need real dbt context (graph, adapter, warehouse). Test those with dbt compile --select your_model and read target/compiled. The playground tells you this instead of faking it.' },
  { q: 'Is my macro code sent anywhere?', a: 'No. Rendering is a small parser in this tab; there is no eval() and no server. Paste proprietary macros freely — they never leave the browser.' },
];

const PRESETS = [
  { label: 'Column-list macro', v: {
    template: "{% macro column_list(columns) %}\n  {%- for col in columns %}\n    {{ col }}{% if not loop.last %},{% endif %}\n  {%- endfor %}\n{% endmacro %}\n\nselect\n{{ column_list(columns) }}\nfrom {{ ref('fct_orders') }}",
    context: '{\n  "columns": ["order_id", "customer_id", "amount", "ordered_at"]\n}',
  } },
  { label: 'Incremental model branch', v: {
    template: "{{ config(materialized='incremental', unique_key='order_id') }}\n\nselect *\nfrom {{ source('shopify_raw', 'orders') }}\n{% if is_incremental() %}\nwhere _loaded_at > (select max(_loaded_at) from {{ this }})\n  and _loaded_at >= current_date - interval '{{ var('lookback_days', 3) }} days'\n{% endif %}",
    context: '{\n  "is_incremental": true,\n  "vars": { "lookback_days": 7 }\n}',
  } },
  { label: 'Pivot-style case generator', v: {
    template: "{% set statuses = ['placed', 'shipped', 'cancelled'] %}\nselect\n  order_date,\n{% for s in statuses %}\n  sum(case when status = '{{ s }}' then amount else 0 end) as {{ s }}_amount{% if not loop.last %},{% endif %}\n{% endfor %}\nfrom {{ ref('fct_orders') }}\ngroup by 1",
    context: '{}',
  } },
];

export default function DbtJinjaMacroPlaygroundPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('dbt-jinja-macro-playground', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const ctx = useMemo(() => parseContextJson(v.context), [v.context]);
  const r = useMemo(
    () => (ctx.errors.length ? { errors: ctx.errors, output: '' } : renderDbtJinja(v.template, ctx.value)),
    [v.template, ctx],
  );

  return (
    <ToolPageShell
      slug="dbt-jinja-macro-playground"
      name="dbt Jinja Macro Playground"
      seoTitle="dbt Jinja Macro Playground — Render Macros With ref/source Stubs"
      seoDescription="Test dbt Jinja macros and model templates in the browser: documented subset renderer with ref(), source(), config(), var() and is_incremental() stubs. Honest limits, no upload."
      keywords="dbt jinja macro playground, test dbt macro online, jinja render sql, dbt ref source stub"
      icon={Code2}
      intro="Does this loop put the commas in the right places? Render dbt macros and model templates against stub ref()/source()/config() calls and your own context variables — with the supported subset stated plainly, and everything outside it refused by name."
      guide={[
        { h: 'A subset renderer, on purpose', p: [
          'Real dbt Jinja runs with a graph, an adapter and a warehouse connection; no browser page can honestly reproduce that. What it can do is cover the constructs macros actually use day to day — loops over column lists, conditionals on is_incremental(), set variables, macro calls with defaults, string filters — and render them exactly. That is the documented subset below, and the engine enforces it: import, namespace(), adapter.* and Python methods produce an error naming the construct, never a plausible-looking wrong render.',
          'The dbt stubs behave like dbt where it matters for checking SQL shape: ref() and source() become fully-qualified quoted relations, config() renders empty (and is reported), var() and env_var() read from your context JSON and error when missing without a default, exactly the discipline that saves you in CI.',
        ] },
        { h: 'What to test here, what to test in dbt', p: [
          'Here: comma placement, branch rendering, generated column lists, case-when pivots, quoting. In dbt compile: anything touching adapter.dispatch, graph introspection, packages, or warehouse-specific functions. The playground is the 30-second check while writing; dbt compile --select remains the authority before merge.',
        ], list: [
          `Statements: ${SUPPORTED.statements.join('; ')}.`,
          `Filters: ${SUPPORTED.filters.join(', ')}.`,
          `dbt stubs: ${SUPPORTED.dbtStubs.join(', ')}.`,
          `Not supported: ${SUPPORTED.notSupported.join('; ')}.`,
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Template</h2>
            <label className="block">
              <span className="text-sm font-medium text-ink">Macro / model SQL (Jinja subset)</span>
              <textarea className={`${inputCls} font-mono`} rows={16} value={v.template} onChange={set('template')} spellCheck={false} />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-ink">Context JSON</span>
              <textarea className={`${inputCls} font-mono`} rows={6} value={v.context} onChange={set('context')} spellCheck={false} />
              <span className="mt-0.5 block text-xs text-ink-faint">Top-level keys = variables · "vars" feeds var() · "env" feeds env_var() · "is_incremental": true flips the branch</span>
            </label>
            <PrivacyNote>Rendered by a parser in this tab — no eval(), no server, nothing uploaded.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Rendered SQL</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <CodeBlock code={r.output} filename="rendered.sql" />
                {(r.usedStubs?.length > 0 || r.macrosDefined?.length > 0) && (
                  <p className="text-sm text-ink-muted">
                    {r.macrosDefined?.length ? `Macros defined: ${r.macrosDefined.join(', ')}. ` : ''}
                    {r.usedStubs?.length ? `dbt stubs used: ${r.usedStubs.join(', ')}.` : ''}
                  </p>
                )}
                {r.notes?.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                    {r.notes.map((n) => <li key={n}>{n}</li>)}
                  </ul>
                )}
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/dbt-incremental-model-generator', label: 'dbt Incremental Model Generator', why: 'generate the is_incremental() pattern, then render it here' },
          { href: '/how-to/how-to-write-reusable-macros-in-dbt', label: 'Write reusable macros in dbt', why: 'macro design beyond the syntax' },
          { href: '/errors/dbt-macro-undefined-compilation-error', label: 'dbt macro undefined error', why: 'when dbt compile disagrees with your mental render' },
          { href: '/cheatsheets/dbt-commands', label: 'dbt commands cheatsheet', why: 'compile --select for the authoritative render' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
