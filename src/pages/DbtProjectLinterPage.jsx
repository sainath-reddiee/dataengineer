// src/pages/DbtProjectLinterPage.jsx (Batch T3 · C6)
import { useMemo, useState } from 'react';
import { ListChecks } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Presets, ErrorBox, CopyButton, RelatedLinks, PrivacyNote, panelCls, inputCls, btnCls } from '@/components/tools/ToolWidgets';
import { lintDbtProject, SAMPLE_SCHEMA_YML } from '@/lib/tools/dbtProjectLinter';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'What does this linter check that dbt parse does not?', a: 'dbt parse checks the YAML is structurally valid and refs resolve. This checks the practitioner layer on top: grain columns without unique + not_null, models with zero tests, missing descriptions, sources without freshness, relationships tests missing to/field, layer-prefix naming, and mixing the old tests: key with data_tests:. All of those parse fine and still hurt in production.' },
  { q: 'Why is the first *_id column treated as the grain?', a: 'In most marts the first documented *_id is the entity key, and duplicates or nulls there silently fan out every downstream join. Later *_id columns are treated as foreign keys and checked for relationships or not_null instead. If your grain is composite, use dbt_utils.unique_combination_of_columns — this linter cannot infer that from YAML alone.' },
  { q: 'tests: or data_tests: in schema.yml?', a: 'data_tests: is the dbt 1.8+ name; tests: still works but is the legacy spelling. Either is fine alone — mixing both in one project is what confuses reviewers, so the linter flags the mix, not the choice.' },
  { q: 'Does it upload my schema.yml anywhere?', a: 'No. Parsing and linting run entirely in your browser with a small YAML-subset parser. Anchors/aliases and merge keys are reported as unsupported rather than guessed at — expand them first if your file uses them.' },
  { q: 'Why does a source without freshness matter?', a: 'Without loaded_at_field plus warn_after/error_after, dbt source freshness cannot run, and a stalled loader looks identical to a quiet business day. The thresholds should come from the loader cadence, not round numbers.' },
  { q: 'Is the score a grade I should report?', a: 'No — it is a triage number (errors cost most). Fix errors first, then warnings. A file can score 100 and still model the wrong grain; no linter can see that.' },
];

const CLEAN_YML = `version: 2
models:
  - name: dim_customers
    description: One row per customer, current state.
    columns:
      - name: customer_id
        description: Surrogate key from the CRM.
        data_tests: [unique, not_null]
      - name: email
        description: Login email, lowercased.
        data_tests: [not_null]
sources:
  - name: crm_raw
    description: CRM extract, owned by ingestion.
    tables:
      - name: customers
        loaded_at_field: _loaded_at
        freshness:
          warn_after: {count: 6, period: hour}
          error_after: {count: 12, period: hour}
`;

const PRESETS = [
  { label: 'Sample with real problems', v: { text: SAMPLE_SCHEMA_YML } },
  { label: 'Clean file', v: { text: CLEAN_YML } },
  { label: 'Bare minimum (bad)', v: { text: 'models:\n  - name: Orders\n    columns:\n      - name: OrderID\n' } },
];

const SEV_CLS = { error: 'border-rust-300 bg-rust-50 text-rust-700', warn: 'border-amber-300 bg-amber-50 text-amber-800', info: 'border-paper-500 bg-paper text-ink-muted' };

export default function DbtProjectLinterPage() {
  const [v, setV] = useState(PRESETS[0].v);
  const [strict, setStrict] = useState(true);
  useToolExample('dbt-project-linter', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const r = useMemo(() => lintDbtProject(v.text, { requireDescriptions: strict, requireFreshness: strict }), [v.text, strict]);
  const summary = r.errors?.length ? '' : `dbt schema.yml lint: score ${r.score}/100, ${r.counts.error} errors, ${r.counts.warn} warnings, ${r.counts.info} info across ${r.stats.models} models / ${r.stats.columns} columns.`;

  return (
    <ToolPageShell
      slug="dbt-project-linter"
      name="dbt Project Linter (schema.yml)"
      seoTitle="dbt schema.yml Linter — Grain Tests, Descriptions, Freshness"
      seoDescription="Paste a dbt schema.yml and lint it for missing grain tests, undocumented models and columns, sources without freshness, broken relationships tests and naming drift. 100% in-browser."
      keywords="dbt schema.yml linter, dbt best practices check, dbt project lint, schema.yml validation"
      icon={ListChecks}
      intro="dbt parse tells you the YAML is valid. It does not tell you the grain column has no unique test, the source has no freshness check, or half the models are undocumented. Paste a schema.yml and get that second, practitioner report — nothing leaves your browser."
      guide={[
        { h: 'The failures parse cannot see', p: [
          'The expensive dbt bugs are rarely syntax errors. They are a fact table whose order_id quietly duplicates after a loader change, fanning out revenue in every dashboard; a source that stopped loading on Friday and looked like a quiet weekend until Monday; a relationships test missing its field: that never compiled. Each one is visible in schema.yml before it reaches the warehouse — if something reads the file looking for it.',
          'That is what this linter does: grain-column unique + not_null, zero-test models, descriptions on models and columns, freshness wiring on sources, relationships and accepted_values completeness, layer-prefix naming (stg_/int_/fct_/dim_), duplicate declarations, and tests:/data_tests: mixing. Findings are ordered error, warning, info, each with the fix spelled out.',
        ] },
        { h: 'How to use it in a real project', p: [
          'Paste one schema.yml at a time — the file beside the models it documents. Fix errors in the same PR that introduced them; warnings are a backlog you burn down model by model, starting with marts that feed dashboards. Turn strict mode off if your team has consciously decided against descriptions or freshness, so the remaining signal stays worth reading.',
        ], list: [
          'Error: fix before merge — grain tests, duplicates, broken test wiring.',
          'Warning: schedule it — descriptions, freshness, layer prefixes.',
          'Info: polish — column descriptions, boolean guards.',
          'Anchors/aliases in YAML are reported, not expanded — flatten them first.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Your schema.yml</h2>
            <label className="block">
              <span className="text-sm font-medium text-ink">Paste schema.yml contents</span>
              <textarea className={`${inputCls} font-mono`} rows={20} value={v.text} onChange={(e) => setV({ text: e.target.value })} spellCheck={false} />
            </label>
            <button type="button" className={btnCls} onClick={() => setStrict((s) => !s)}>
              Strict mode (descriptions + freshness): {strict ? 'on' : 'off'}
            </button>
            <PrivacyNote>Your schema.yml is parsed and linted in this tab only. Nothing is uploaded or stored.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Lint report</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                  <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Score</div>
                  <div className="font-serif text-4xl font-semibold text-ink">{r.score}/100</div>
                  <p className="mt-1 text-sm text-ink-muted">{r.verdict}</p>
                  <p className="mt-1 text-sm text-ink-muted">{r.stats.models} models · {r.stats.sources} sources · {r.stats.columns} columns ({r.stats.testedColumns} tested) · {r.counts.error} errors · {r.counts.warn} warnings · {r.counts.info} info</p>
                </div>
                <ul className="space-y-2">
                  {r.findings.map((f, i) => (
                    <li key={`${f.rule}-${f.path}-${i}`} className={`rounded-xl border p-3 text-sm ${SEV_CLS[f.severity]}`}>
                      <strong className="uppercase">{f.severity}</strong> <span className="font-mono text-xs">{f.path}</span>
                      <span className="block">{f.message}</span>
                      <span className="block opacity-80">Fix: {f.fix}</span>
                    </li>
                  ))}
                  {!r.findings.length && <li className="text-sm text-ink-muted">No findings. Ship it.</li>}
                </ul>
                <CopyButton text={summary} label="Copy summary for the PR" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/dbt-schema-generator', label: 'dbt Schema Generator', why: 'scaffold the schema.yml this linter then checks' },
          { href: '/tools/dbt-tests-generator', label: 'dbt Tests Generator', why: 'generate the grain and relationships tests flagged here' },
          { href: '/cheatsheets/dbt-commands', label: 'dbt commands cheatsheet', why: 'parse, build and test commands for the fix loop' },
          { href: '/how-to/how-to-configure-source-freshness-in-dbt', label: 'Configure source freshness in dbt', why: 'the warn_after/error_after wiring in depth' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
