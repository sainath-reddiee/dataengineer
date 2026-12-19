// E1 flagship: all-in pipeline cost per run / per model with chargeback.
// Every rate is editable; defaults are a labelled worked example, not a
// claim about any vendor's current price.
import { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { computePipelineCost, pipelineCostCsv } from '@/lib/tools/pipelineCost';
import { Field, PresetBar, ErrorBox, CopyButton, DownloadButton, RelatedLinks, cardClass, usd } from './costDqShared';
import useToolExample from '@/hooks/useToolExample';

const PRESETS = [
  {
    id: 'dbt-hourly', label: 'dbt project, hourly (worked example)',
    values: { computeUnits: '1000', computeRate: '3', storageGB: '10000', storageRatePerGB: '0.023', orchestrationMonthly: '200', egressGB: '500', egressRatePerGB: '0.09', otherMonthly: '100', runsPerMonth: '720', models: '120' },
    teams: [{ name: 'Growth', sharePct: '60' }, { name: 'Finance', sharePct: '40' }],
  },
  {
    id: 'nightly', label: 'Nightly batch, small warehouse',
    values: { computeUnits: '90', computeRate: '3', storageGB: '2000', storageRatePerGB: '0.023', orchestrationMonthly: '0', egressGB: '0', egressRatePerGB: '0.09', otherMonthly: '0', runsPerMonth: '30', models: '45' },
    teams: [{ name: 'Data platform', sharePct: '100' }],
  },
  {
    id: 'streaming', label: 'Near-real-time, egress-heavy',
    values: { computeUnits: '8760', computeRate: '2', storageGB: '50000', storageRatePerGB: '0.023', orchestrationMonthly: '600', egressGB: '20000', egressRatePerGB: '0.09', otherMonthly: '450', runsPerMonth: '43200', models: '60' },
    teams: [{ name: 'Product', sharePct: '50' }, { name: 'Marketing', sharePct: '30' }, { name: 'Finance', sharePct: '20' }],
  },
];

const FAQ = [
  { q: 'What counts as "all-in" pipeline cost?', a: 'Everything the pipeline makes you pay for in a month: warehouse or cluster compute, storage for the tables it maintains, the orchestrator (Airflow hosting, dbt Cloud, Step Functions), data transfer out, and ingestion or BI tooling that exists only to feed or serve it. Vendor calculators price one of those lines. The unit cost only becomes honest when all of them are in the numerator.' },
  { q: 'How do I get compute units and rate for Snowflake, BigQuery or Databricks?', a: 'Use the unit your bill already uses: Snowflake credits per month times your credit price, BigQuery TB scanned times the per-TB rate (or slot-hours times the slot rate), Databricks DBUs times the DBU price. Account-usage views and billing exports give the monthly unit count; the Snowflake and warehouse comparison calculators on this site help sanity-check the rate.' },
  { q: 'Cost per run or cost per model — which should I report?', a: 'Both, because they answer different questions. Cost per run prices freshness: it tells you what moving from hourly to every-15-minutes actually costs. Cost per model prices scope: it tells you what each maintained table costs to keep alive, which is the number that exposes the long tail of models nobody queries. Cost per model per run is the fairest single number for comparing pipelines of different shapes.' },
  { q: 'How should chargeback shares be chosen?', a: 'By a driver the receiving team can influence: models owned, query volume against the outputs, rows processed, or headcount served. Shares here are normalised, so 60/40 and 3/2 split identically, and cents are allocated exactly so the table always sums to the total. Publish the driver next to the number; a chargeback nobody can reproduce becomes an argument, not a signal.' },
  { q: 'Does this include engineer time?', a: 'No, deliberately. Loaded engineering cost usually dwarfs infrastructure and behaves differently (it does not scale with runs). If you want a fully-loaded figure for a build-vs-buy decision, add a monthly engineering allocation to the "Other" line and say so in the footnote.' },
  { q: 'Why is my cost per run so high when the warehouse bill looks small?', a: 'Usually one of three things: storage and orchestration are fixed costs being divided by few runs, egress is quietly larger than compute, or the run count is lower than you think because retries and backfills are not counted. Check the share column first — the biggest line is rarely the one people argue about.' },
];

export default function PipelineCostPerRunPage() {
  const [values, setValues] = useState(PRESETS[0].values);
  const [teams, setTeams] = useState(PRESETS[0].teams);
  useToolExample('pipeline-cost-per-run-calculator', { values: (patch) => setValues((prev) => ({ ...prev, ...patch })), teams: setTeams });
  const set = (k) => (e) => setValues((s) => ({ ...s, [k]: e.target.value }));

  const inputs = useMemo(() => ({
    computeUnits: Number(values.computeUnits), computeRate: Number(values.computeRate),
    storageGB: Number(values.storageGB), storageRatePerGB: Number(values.storageRatePerGB),
    orchestrationMonthly: Number(values.orchestrationMonthly), egressGB: Number(values.egressGB),
    egressRatePerGB: Number(values.egressRatePerGB), otherMonthly: Number(values.otherMonthly),
    runsPerMonth: Number(values.runsPerMonth), models: Number(values.models),
    teams: teams.map((t) => ({ name: t.name, sharePct: Number(t.sharePct) })),
  }), [values, teams]);
  const result = useMemo(() => computePipelineCost(inputs), [inputs]);
  const csv = result.errors.length ? '' : pipelineCostCsv(result, inputs);

  return (
    <ToolPageShell
      slug="pipeline-cost-per-run-calculator"
      name="Pipeline Cost-per-Run & Cost-per-Model Calculator"
      seoTitle="Pipeline Cost per Run & Cost per Model Calculator — All-In Unit Cost"
      seoDescription="Divide compute, storage, orchestration and egress by runs and models to get the true unit cost of a data pipeline, with a chargeback table and CSV export. Editable rates, runs in your browser."
      keywords="cost per dbt model, pipeline cost allocation, cost per run data pipeline, data platform chargeback, warehouse unit cost"
      icon={Calculator}
      intro="Vendor calculators price one line of the bill. This one adds compute, storage, orchestration and egress together, then divides by runs and by models — the two unit costs that make freshness and scope decisions honest. Every rate is editable; the preset is a worked example, not a price quote."
      guide={[
        {
          h: 'The task moment: "what does this pipeline actually cost us?"',
          p: [
            'It comes up in budget reviews, in build-vs-buy arguments, and the first time finance asks why the warehouse bill doubled while dashboards stayed the same. The honest answer is never a single vendor number, because a pipeline bill is five bills wearing one name: compute that runs the models, storage that keeps every historical partition, an orchestrator that wakes up on schedule, egress when data leaves the cloud, and the ingestion or BI tooling around the edges.',
            'Dividing that total by runs prices freshness. Dividing by models prices scope. A pipeline that costs $3,575 a month sounds expensive until you learn it runs 720 times and maintains 120 models — about $4.97 a run, $29.79 a model a month, and four cents per model per run. The same total for a nightly job with 45 models is a very different conversation. Unit cost turns an argument about totals into a decision about cadence and scope, which are the levers engineers actually control.',
          ],
        },
        {
          h: 'Getting defensible inputs',
          p: ['Pull unit counts from the bill, not from estimates: credits, DBUs, TB scanned or slot-hours for a representative month, storage GB from the warehouse or bucket inventory, egress from the cloud bill\u2019s data-transfer line. Use your contracted rate where you have one.'],
          list: [
            'Count retries and backfills in runs per month if they burn real compute — they are part of the cost of the freshness you promise.',
            'Include dev and CI compute in "Other" if the pipeline\u2019s team causes it; excluding it flatters the unit cost.',
            'Re-run the numbers quarterly. Storage grows monotonically, so cost per model drifts up even when nothing changes.',
            'When comparing two platforms, keep runs and models identical and change only the rates — otherwise you are comparing scopes, not prices.',
          ],
        },
        {
          h: 'Chargeback without the fight',
          p: [
            'The chargeback table normalises whatever shares you enter and allocates cents exactly, so it always reconciles to the total. The politics matter more than the arithmetic: pick a driver the receiving team can influence, publish it next to the number, and show the unallocated total alongside. Showback first, chargeback later — teams that can see their cost per model usually delete the dead models themselves.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <PresetBar presets={PRESETS} onPick={(p) => { setValues(p.values); setTeams(p.teams); }} />
        <ErrorBox errors={result.errors} />
        <div className="grid gap-6 lg:grid-cols-2">
          <section className={`${cardClass} space-y-4`} aria-label="Monthly inputs">
            <h2 className="font-serif text-lg font-semibold text-ink">Monthly inputs (all rates editable)</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Compute units / month" hint="Credits, DBUs, TB scanned or slot-hours" type="number" min="0" value={values.computeUnits} onChange={set('computeUnits')} />
              <Field label="$ per compute unit" type="number" min="0" step="0.01" value={values.computeRate} onChange={set('computeRate')} />
              <Field label="Storage (GB)" type="number" min="0" value={values.storageGB} onChange={set('storageGB')} />
              <Field label="$ per GB-month" type="number" min="0" step="0.001" value={values.storageRatePerGB} onChange={set('storageRatePerGB')} />
              <Field label="Orchestration ($/month)" hint="Airflow hosting, dbt Cloud, Step Functions" type="number" min="0" value={values.orchestrationMonthly} onChange={set('orchestrationMonthly')} />
              <Field label="Other ($/month)" hint="Ingestion, BI, tooling caused by this pipeline" type="number" min="0" value={values.otherMonthly} onChange={set('otherMonthly')} />
              <Field label="Egress (GB/month)" type="number" min="0" value={values.egressGB} onChange={set('egressGB')} />
              <Field label="$ per GB egress" type="number" min="0" step="0.01" value={values.egressRatePerGB} onChange={set('egressRatePerGB')} />
              <Field label="Runs / month" hint="Include retries and backfills" type="number" min="0" value={values.runsPerMonth} onChange={set('runsPerMonth')} />
              <Field label="Models / tables maintained" type="number" min="0" value={values.models} onChange={set('models')} />
            </div>
            <h3 className="pt-2 text-sm font-semibold text-ink">Chargeback shares</h3>
            {teams.map((t, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_7rem_auto] items-end gap-2">
                <Field label={idx === 0 ? 'Team / cost centre' : ''} aria-label={`Team ${idx + 1} name`} value={t.name} onChange={(e) => setTeams((s) => s.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))} />
                <Field label={idx === 0 ? 'Share %' : ''} aria-label={`Team ${idx + 1} share`} type="number" min="0" value={t.sharePct} onChange={(e) => setTeams((s) => s.map((x, i) => (i === idx ? { ...x, sharePct: e.target.value } : x)))} />
                <button type="button" aria-label={`Remove team ${idx + 1}`} onClick={() => setTeams((s) => s.filter((_, i) => i !== idx))} className="rounded-lg border border-paper-600 px-2 py-2 text-xs text-ink-muted hover:text-rust-600">Remove</button>
              </div>
            ))}
            <button type="button" onClick={() => setTeams((s) => [...s, { name: '', sharePct: '0' }])} className="text-sm font-medium text-rust-600 hover:underline">+ Add team</button>
          </section>

          <section className={`${cardClass} space-y-4`} aria-label="Results">
            <h2 className="font-serif text-lg font-semibold text-ink">All-in unit cost</h2>
            {!result.errors.length && (
              <>
                <div className="grid grid-cols-3 gap-3 text-center">
                  {[['Per run', usd(result.costPerRun)], ['Per model / month', usd(result.costPerModel)], ['Per model per run', usd(result.costPerModelPerRun, 4)]].map(([label, v]) => (
                    <div key={label} className="rounded-xl border border-rust-100 bg-rust-50 p-3">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{label}</div>
                      <div className="mt-1 text-xl font-bold tabular-nums text-rust-600">{v}</div>
                    </div>
                  ))}
                </div>
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-ink-muted"><th className="py-1">Line</th><th className="py-1 text-right">$/month</th><th className="py-1 text-right">Share</th></tr></thead>
                  <tbody>
                    {result.lines.map((l) => (
                      <tr key={l.id} className="border-t border-paper-500">
                        <td className="py-1.5 text-ink">{l.label}</td>
                        <td className="py-1.5 text-right tabular-nums text-ink">{usd(l.amount)}</td>
                        <td className="py-1.5 text-right tabular-nums text-ink-muted">{l.sharePct.toFixed(1)}%</td>
                      </tr>
                    ))}
                    <tr className="border-t-2 border-paper-600 font-semibold">
                      <td className="py-1.5 text-ink">Total ({usd(result.annualTotal, 0)}/year)</td>
                      <td className="py-1.5 text-right tabular-nums text-ink">{usd(result.total)}</td>
                      <td />
                    </tr>
                  </tbody>
                </table>
                {result.chargebackNote && <p className="text-sm text-ink-muted">{result.chargebackNote}</p>}
                {result.chargeback.length > 0 && (
                  <table className="w-full text-sm" aria-label="Chargeback">
                    <thead><tr className="text-left text-ink-muted"><th className="py-1">Chargeback</th><th className="py-1 text-right">Share</th><th className="py-1 text-right">$/month</th></tr></thead>
                    <tbody>
                      {result.chargeback.map((t) => (
                        <tr key={t.name} className="border-t border-paper-500">
                          <td className="py-1.5 text-ink">{t.name}</td>
                          <td className="py-1.5 text-right tabular-nums text-ink-muted">{t.sharePct.toFixed(1)}%</td>
                          <td className="py-1.5 text-right tabular-nums text-ink">{usd(t.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <div className="flex gap-2">
                  <CopyButton text={csv} label="Copy CSV" />
                  <DownloadButton text={csv} filename="pipeline-unit-cost.csv" label="Download CSV" />
                </div>
              </>
            )}
          </section>
        </div>
        <RelatedLinks links={[
          { to: '/tools/snowflake-cost-calculator', label: 'Snowflake Cost Calculator', why: 'build the compute line from warehouse size, edition and hours' },
          { to: '/tools/cloud-data-warehouse-cost-comparison', label: 'Cloud Warehouse Cost Comparison', why: 'same workload priced across Snowflake, BigQuery and Databricks' },
          { to: '/articles/snowflake-true-cost-per-dbt-model', label: 'The true cost per dbt model', why: 'the practitioner write-up behind this calculator' },
          { to: '/tools/redshift-cost-calculator', label: 'Redshift Cost Calculator', why: 'price the Redshift compute line before allocating it' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
