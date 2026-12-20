// src/pages/DbtExposuresSemanticYamlGeneratorPage.jsx (Batch T4 · C8)
import { useMemo, useState } from 'react';
import { Braces } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { generateExposuresSemantic } from '@/lib/tools/dbtExposuresSemantic';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'What is a dbt exposure, in one sentence?', a: 'A declaration that something downstream — a dashboard, an ML model, a reverse-ETL sync — depends on your dbt models, so it appears in the DAG and lineage instead of breaking silently when a model changes. The owner and depends_on fields are the whole point; both are required here.' },
  { q: 'Where do exposures.yml and semantic_models.yml live?', a: 'Anywhere under your model-paths — conventionally models/exposures.yml and models/semantic_models.yml, or beside the mart they describe. dbt merges every .yml it finds, so file naming is for humans.' },
  { q: 'What maturity should I pick?', a: 'high for exec/finance dashboards people make decisions from, medium for team dashboards, low for experiments. It is metadata for triage when something breaks: high-maturity exposures get fixed first and changed most carefully.' },
  { q: 'Entities, dimensions, measures — what is the difference?', a: 'Entities are join keys (order_id as primary, customer_id as foreign). Dimensions are group-by attributes (status categorical, ordered_at time). Measures are aggregations (revenue = sum of amount). MetricFlow combines them into metrics you query without rewriting SQL per dashboard.' },
  { q: 'Does this generate ratio or cumulative metrics?', a: 'No — simple metrics only, one per measure, as a skeleton. Ratio, derived and cumulative metrics are hand-written on top once the measures exist. The generator says so in its notes rather than emitting YAML that looks complete but is not.' },
  { q: 'What should I run after pasting the YAML?', a: 'dbt parse. A typo in depends_on or a ref() to a missing model fails parse immediately — that failure is exactly the protection exposures exist to provide, so you want it in CI, not discovered by a dashboard user.' },
];

const PRESETS = [
  { label: 'Revenue dashboard + orders semantic model', v: { exposureName: 'revenue_dashboard', exposureType: 'dashboard', maturity: 'high', ownerName: 'Analytics Team', ownerEmail: 'analytics@example.com', url: 'https://bi.example.com/dashboards/revenue', description: 'Daily revenue by channel for the exec review.', dependsOn: 'ref(rpt_daily_revenue)\nref(fct_orders)', semanticName: 'orders', semanticModel: 'fct_orders', semanticDescription: 'Order lines with revenue measures.', entities: 'order_id: primary\ncustomer_id: foreign', dimensions: 'status: categorical\nordered_at: time: ordered_at: day', measures: 'revenue: sum: amount\norder_count: count_distinct: order_id' } },
  { label: 'ML churn model exposure only', v: { exposureName: 'churn_model_features', exposureType: 'ml', maturity: 'medium', ownerName: 'ML Platform', ownerEmail: '', url: '', description: 'Feature table consumed by the churn model.', dependsOn: 'dim_customers\nfct_orders', semanticName: '', semanticModel: '', semanticDescription: '', entities: '', dimensions: '', measures: '' } },
  { label: 'Finance semantic model', v: { exposureName: 'month_end_close', exposureType: 'application', maturity: 'high', ownerName: 'Finance Data', ownerEmail: 'finance-data@example.com', url: '', description: 'Month-end close pack.', dependsOn: 'ref(fct_journal_entries)', semanticName: 'journal_entries', semanticModel: 'fct_journal_entries', semanticDescription: '', entities: 'entry_id: primary\naccount_id: foreign', dimensions: 'account_type: categorical\nposted_at: time: posted_at: month', measures: 'debit_total: sum: debit_amount\ncredit_total: sum: credit_amount' } },
];

export default function DbtExposuresSemanticYamlGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('dbt-exposures-semantic-yaml-generator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => generateExposuresSemantic(v), [v]);

  return (
    <ToolPageShell
      slug="dbt-exposures-semantic-yaml-generator"
      name="dbt Exposures & Semantic Model YAML Generator"
      seoTitle="dbt Exposures + Semantic Model YAML Generator (MetricFlow)"
      seoDescription="Generate exposures.yml with owner, maturity and depends_on wiring, plus a MetricFlow semantic model skeleton — entities, dimensions, measures and simple metrics — from a form."
      keywords="dbt exposures example yaml, dbt semantic model yaml, metricflow semantic_models generator, dbt exposures owner depends_on"
      icon={Braces}
      intro="Dashboards break when models change because nothing declared the dependency. Exposures fix that — if owner and depends_on are actually filled in. Generate the exposure and a MetricFlow semantic model skeleton together, with the forgettable fields required up front."
      guide={[
        { h: 'Exposures: the dependency you declare before it breaks', p: [
          'Every team has a dashboard that silently died when a column was renamed. An exposure puts that dashboard in the dbt DAG: lineage shows it downstream of your models, dbt parse fails if its depends_on points at a deleted model, and the owner field names who gets paged. The YAML is five minutes of work; remembering the owner, maturity and exact ref() wiring is the part people skip — so this form refuses to generate without them.',
          'Maturity is triage metadata, not decoration. When a source breaks at 9am, high-maturity exposures (exec review, month-end close) get fixed and communicated first. Declaring it honestly is what makes the field useful.',
        ] },
        { h: 'Semantic models: measures defined once', p: [
          'A MetricFlow semantic model sits on a dbt model and declares entities (join keys), dimensions (group-bys) and measures (aggregations) once, so every BI tool computes revenue the same way. This generator emits that skeleton plus a simple metric per measure. Ratio, cumulative and derived metrics are deliberately left to hand-write — a skeleton that admits it beats generated YAML that pretends to be finished.',
        ], list: [
          'Entities: one primary per semantic model, foreign keys for joins.',
          'Time dimensions need a grain (day/month) or defaults surprise you.',
          'Measure names become metric names — name them for business users.',
          'Run dbt parse in CI so broken depends_on fails the PR, not the dashboard.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Exposure</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Exposure name (snake_case)" value={v.exposureName} onChange={set('exposureName')} />
              <SelectField label="Type" value={v.exposureType} onChange={set('exposureType')}>
                {['dashboard', 'application', 'analysis', 'ml', 'notebook'].map((t) => <option key={t} value={t}>{t}</option>)}
              </SelectField>
              <SelectField label="Maturity" value={v.maturity} onChange={set('maturity')}>
                {['high', 'medium', 'low'].map((t) => <option key={t} value={t}>{t}</option>)}
              </SelectField>
              <Field label="URL (optional)" value={v.url} onChange={set('url')} placeholder="https://…" />
              <Field label="Owner name" value={v.ownerName} onChange={set('ownerName')} />
              <Field label="Owner email" value={v.ownerEmail} onChange={set('ownerEmail')} />
            </div>
            <Field label="Description" value={v.description} onChange={set('description')} />
            <label className="block">
              <span className="text-sm font-medium text-ink">depends_on — one per line</span>
              <textarea className={`${inputCls} font-mono`} rows={3} value={v.dependsOn} onChange={set('dependsOn')} spellCheck={false} />
              <span className="mt-0.5 block text-xs text-ink-faint">ref(model), source(src, table), or a bare model name</span>
            </label>
            <h2 className="font-serif text-xl font-semibold text-ink">Semantic model (optional)</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Semantic model name" value={v.semanticName} onChange={set('semanticName')} placeholder="orders" />
              <Field label="On dbt model" value={v.semanticModel} onChange={set('semanticModel')} placeholder="fct_orders" />
            </div>
            <label className="block">
              <span className="text-sm font-medium text-ink">Entities — name: primary|foreign</span>
              <textarea className={`${inputCls} font-mono`} rows={2} value={v.entities} onChange={set('entities')} spellCheck={false} />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-ink">Dimensions — name: categorical|time: expr: grain</span>
              <textarea className={`${inputCls} font-mono`} rows={2} value={v.dimensions} onChange={set('dimensions')} spellCheck={false} />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-ink">Measures — name: agg: expr</span>
              <textarea className={`${inputCls} font-mono`} rows={2} value={v.measures} onChange={set('measures')} spellCheck={false} />
            </label>
            <PrivacyNote>Generated in your browser. Owner emails you type here go nowhere.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Generated YAML</h2>
            <ErrorBox errors={r.errors} />
            {r.warnings?.length > 0 && (
              <ul className="list-disc space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-4 pl-8 text-sm text-amber-800">
                {r.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            )}
            {!r.errors?.length && (
              <>
                <h3 className="text-sm font-semibold text-ink">exposures.yml</h3>
                <CodeBlock code={r.exposureYaml} filename="exposures.yml" />
                {r.semanticYaml && (<>
                  <h3 className="text-sm font-semibold text-ink">semantic_models.yml</h3>
                  <CodeBlock code={r.semanticYaml} filename="semantic_models.yml" />
                </>)}
                <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                  {r.notes.map((n) => <li key={n}>{n}</li>)}
                </ul>
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/dbt-manifest-lineage-viewer', label: 'dbt Manifest Lineage Viewer', why: 'see the exposure land in the graph after you add it' },
          { href: '/glossary/dbt-exposures', label: 'dbt exposures (glossary)', why: 'the concept in brief' },
          { href: '/glossary/semantic-layer', label: 'Semantic layer (glossary)', why: 'why measures get defined once' },
          { href: '/how-to/how-to-define-exposures-in-dbt', label: 'Define exposures in dbt', why: 'step-by-step with project layout' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
