// E2: Redshift Serverless + provisioned RA3 estimate.
// Serverless defaults come from src/data/warehousePricing.js (sourced +
// dated). RA3 node prices are not in that table, so the rate starts empty
// and the user enters their region's list price — no invented pricing.
import { useMemo, useState } from 'react';
import { Cloud } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { WAREHOUSE_PRICING } from '@/data/warehousePricing';
import { computeRedshiftCost } from '@/lib/tools/redshiftCost';
import { Field, PresetBar, ErrorBox, RelatedLinks, cardClass, inputClass, labelClass, usd } from './costDqShared';
import useToolExample from '@/hooks/useToolExample';

const RS = WAREHOUSE_PRICING.redshift;

const PRESETS = [
  { id: 'bi', label: 'BI workload, business hours', values: { mode: 'serverless', baseRpus: '32', activeHours: '220', concurrencyRpus: '32', concurrencyHours: '30', storageGB: '5000' } },
  { id: 'etl', label: 'Nightly ETL bursts', values: { mode: 'serverless', baseRpus: '64', activeHours: '90', concurrencyRpus: '0', concurrencyHours: '0', storageGB: '20000' } },
  { id: 'ra3', label: 'Provisioned RA3, always on', values: { mode: 'provisioned', nodes: '4', nodeHours: '730', storageGB: '20000' } },
];

const FAQ = [
  { q: 'How does Redshift Serverless pricing work?', a: 'You pay for compute in Redshift Processing Units (RPUs) while queries run, billed per second with a 60-second minimum each time capacity starts, plus Redshift Managed Storage per GB-month. Base capacity is the floor you configure; the service scales above it automatically when concurrency demands, and that extra capacity bills at the same RPU-hour rate — which is why this calculator has a separate concurrency line.' },
  { q: 'What base RPU setting should I start with?', a: 'Base capacity is mostly a performance floor, not a cost commitment, because idle time is not billed. Start at the smallest setting that keeps your heaviest query\u2019s latency acceptable, then watch the billed RPU-hours: if actual consumption is consistently far above base times active hours, your workload is scaling often and a higher base (or query optimisation) is worth testing.' },
  { q: 'Why does the RA3 mode ask me to type the node price?', a: 'RA3 node prices vary by node type (ra3.xlplus, ra3.4xlarge, ra3.16xlarge) and region, and this site does not publish a rate it has not verified. Copy the per-hour price for your node type and region from the AWS Redshift pricing page into the field; storage uses the verified managed-storage rate, which you can also edit. A calculator that guesses a node price gives you a confident wrong number.' },
  { q: 'Serverless or provisioned RA3 — which is cheaper?', a: 'Spiky, business-hours or unpredictable workloads usually win on Serverless because idle hours are free. Steady, around-the-clock load with predictable concurrency often wins on provisioned nodes, especially with reserved-instance discounts, which this calculator does not model. Run both modes with the same storage and compare; then sanity-check against a month of real RPU-hour consumption before migrating.' },
  { q: 'What is not included in this estimate?', a: 'Concurrency-scaling credits and charges on provisioned clusters, Spectrum external-table scans, data sharing transfer, snapshots beyond the free allowance, cross-region transfer, and taxes. Reserved pricing is also excluded, so a provisioned estimate here is the on-demand ceiling, not a negotiated floor.' },
  { q: 'How current are these list prices?', a: `Serverless defaults are the US East (N. Virginia) list prices from this site's sourced pricing table, verified ${RS.verifiedOn}: $${RS.rpuHourPrice} per RPU-hour and $${RS.storagePerGB} per GB-month of managed storage. Every rate is editable — verify against the AWS pricing page before budgeting, especially outside us-east-1.` },
];

export default function RedshiftCostPage() {
  const [values, setValues] = useState({
    mode: 'serverless', baseRpus: '32', activeHours: '220', rpuHourRate: String(RS.rpuHourPrice),
    concurrencyRpus: '32', concurrencyHours: '30', storageGB: '5000', storageRatePerGB: String(RS.storagePerGB),
    nodes: '4', nodeHours: '730', nodeHourRate: '',
  });
  useToolExample('redshift-cost-calculator', { values: (patch) => setValues((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setValues((s) => ({ ...s, [k]: e.target.value }));

  const inputs = useMemo(() => ({
    mode: values.mode,
    baseRpus: Number(values.baseRpus), activeHours: Number(values.activeHours), rpuHourRate: Number(values.rpuHourRate),
    concurrencyRpus: Number(values.concurrencyRpus), concurrencyHours: Number(values.concurrencyHours),
    storageGB: Number(values.storageGB), storageRatePerGB: Number(values.storageRatePerGB),
    nodes: Number(values.nodes), nodeHours: Number(values.nodeHours),
    nodeHourRate: values.nodeHourRate === '' ? NaN : Number(values.nodeHourRate),
  }), [values]);
  const result = useMemo(() => computeRedshiftCost(inputs), [inputs]);

  return (
    <ToolPageShell
      slug="redshift-cost-calculator"
      name="Amazon Redshift Cost Calculator — Serverless RPU & RA3"
      seoTitle="Redshift Cost Calculator — Serverless RPU, RA3 Nodes & Managed Storage"
      seoDescription="Estimate monthly Amazon Redshift cost: Serverless base RPUs, concurrency scaling and managed storage, or provisioned RA3 nodes with your region's node price. Editable list prices with source and date."
      keywords="redshift serverless cost calculator, redshift rpu pricing, ra3 cost, redshift managed storage price"
      icon={Cloud}
      intro={`Price a Redshift workload two ways: Serverless (base RPUs, concurrency scaling, managed storage) or provisioned RA3 nodes. Serverless defaults are ${RS.region} list prices verified ${RS.verifiedOn} — verify before budgeting. Every rate is editable.`}
      guide={[
        {
          h: 'Two billing shapes, one storage line',
          p: [
            'Redshift Serverless bills compute only while queries run, in RPU-hours, and storage separately per GB-month. Provisioned RA3 clusters bill nodes by the hour whether or not anyone queries, with the same managed-storage line on top. That single difference — idle time free versus idle time billed — decides most Serverless-versus-provisioned arguments, and it is why "active hours" is the most important input on this page.',
            'Concurrency is the second trap. Serverless scales capacity above your base RPU setting when simultaneous queries need it, and the extra capacity bills at the same rate. A dashboard fleet that all refreshes at 9 a.m. can quietly double the compute line. Model it explicitly: extra RPUs times the hours per month that level of concurrency actually happens.',
          ],
        },
        {
          h: 'Worked example',
          p: [
            `A BI workload at 32 base RPUs, active 220 hours a month, with 32 extra RPUs of concurrency for 30 of those hours and 5 TB of managed storage: base compute 32 x 220 x $${RS.rpuHourPrice} = $2,640, concurrency 32 x 30 x $${RS.rpuHourPrice} = $360, storage 5,000 x $${RS.storagePerGB} = $120 — about $3,120 a month at list. Storage is rounding error next to compute, which is typical until retention grows unchecked.`,
          ],
        },
        {
          h: 'Before you budget on this',
          p: ['List prices are a ceiling for negotiation, not a forecast.'],
          list: [
            'Check billed RPU-hours in the Redshift console after a representative week; replace active-hours guesses with measured consumption.',
            'Reserved instances change the provisioned maths materially and are not modelled here.',
            'Spectrum scans, data sharing and snapshot storage bill separately — add them from your AWS bill if you use them.',
            'Region matters: edit every rate if you are not in US East (N. Virginia).',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <PresetBar presets={PRESETS} onPick={(p) => setValues((s) => ({ ...s, ...p.values }))} />
        <ErrorBox errors={result.errors} />
        <div className="grid gap-6 lg:grid-cols-2">
          <section className={`${cardClass} space-y-4`} aria-label="Redshift inputs">
            <label className={labelClass}>
              Billing model
              <select value={values.mode} onChange={set('mode')} className={inputClass}>
                <option value="serverless">Serverless (RPU-hours)</option>
                <option value="provisioned">Provisioned RA3 nodes</option>
              </select>
            </label>
            {values.mode === 'serverless' ? (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Base capacity (RPUs)" type="number" min="0" value={values.baseRpus} onChange={set('baseRpus')} />
                <Field label="Active hours / month" hint="Hours queries actually run; idle is free" type="number" min="0" max="730" value={values.activeHours} onChange={set('activeHours')} />
                <Field label="Extra concurrency RPUs" type="number" min="0" value={values.concurrencyRpus} onChange={set('concurrencyRpus')} />
                <Field label="Concurrency hours / month" hint="Subset of active hours" type="number" min="0" value={values.concurrencyHours} onChange={set('concurrencyHours')} />
                <Field label="$ per RPU-hour" hint={`List ${RS.region}, verified ${RS.verifiedOn}`} type="number" min="0" step="0.001" value={values.rpuHourRate} onChange={set('rpuHourRate')} />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Field label="RA3 node count" type="number" min="0" value={values.nodes} onChange={set('nodes')} />
                <Field label="Node hours / month" hint="730 = never paused" type="number" min="0" max="730" value={values.nodeHours} onChange={set('nodeHours')} />
                <Field label="$ per node-hour (your region)" hint="From the AWS Redshift pricing page, RA3 section — not guessed here" type="number" min="0" step="0.001" value={values.nodeHourRate} onChange={set('nodeHourRate')} placeholder="e.g. from aws.amazon.com/redshift/pricing" />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Managed storage (GB)" type="number" min="0" value={values.storageGB} onChange={set('storageGB')} />
              <Field label="$ per GB-month storage" hint={`List, verified ${RS.verifiedOn}`} type="number" min="0" step="0.001" value={values.storageRatePerGB} onChange={set('storageRatePerGB')} />
            </div>
            <p className="text-xs text-ink-muted">
              Source: <a href={RS.source.url} target="_blank" rel="noopener noreferrer" className="text-rust-600 underline">{RS.source.title}</a>, {RS.region}, verified {RS.verifiedOn}. List prices change; verify before budgeting.
            </p>
          </section>

          <section className={`${cardClass} space-y-4`} aria-label="Estimate">
            <h2 className="font-serif text-lg font-semibold text-ink">Monthly estimate</h2>
            {!result.errors.length && (
              <>
                <div className="rounded-xl border border-rust-100 bg-rust-50 p-4 text-center">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Total per month</div>
                  <div className="mt-1 text-3xl font-bold tabular-nums text-rust-600">{usd(result.total)}</div>
                  <div className="text-xs text-ink-muted">{usd(result.annualTotal, 0)} per year at list prices</div>
                </div>
                <table className="w-full text-sm">
                  <tbody>
                    {result.lines.map((l) => (
                      <tr key={l.id} className="border-t border-paper-500">
                        <td className="py-1.5 text-ink">{l.label}</td>
                        <td className="py-1.5 text-right tabular-nums text-ink">{usd(l.amount)}</td>
                        <td className="py-1.5 text-right tabular-nums text-ink-muted">{l.sharePct.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {result.notes.map((n) => <p key={n} className="text-xs leading-relaxed text-ink-muted">{n}</p>)}
              </>
            )}
          </section>
        </div>
        <RelatedLinks links={[
          { to: '/compare/redshift-vs-snowflake', label: 'Redshift vs Snowflake', why: 'the platform decision behind the price' },
          { to: '/compare/bigquery-vs-redshift', label: 'BigQuery vs Redshift', why: 'slot and per-TB pricing against RPU-hours' },
          { to: '/tools/warehouse-cost-estimator', label: 'Warehouse Cost Estimator', why: 'one workload across four platforms with every formula shown' },
          { to: '/tools/pipeline-cost-per-run-calculator', label: 'Pipeline Cost-per-Run Calculator', why: 'turn this monthly total into cost per run and per model' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
