// src/pages/SnowflakeTimeTravelCostCalculatorPage.jsx (Batch T3/T4 · g1-sql-snowflake, staging)
import { useMemo, useState } from 'react';
import { History } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { computeTimeTravelCost } from '@/lib/tools/timeTravelCost';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  {
    "q": "How much does Snowflake Time Travel cost?",
    "a": "Storage for retained old versions: roughly table size \u00d7 daily churn \u00d7 retention days, at your per-TB-month storage rate. High churn and long retention multiply; append-only tables cost almost nothing."
  },
  {
    "q": "What is Fail-safe and can I turn it off?",
    "a": "A fixed 7-day window after Time Travel on permanent tables, recoverable only via Snowflake support. It cannot be disabled on permanent tables; transient/temporary tables do not have it."
  },
  {
    "q": "Do clones double storage cost?",
    "a": "No \u2014 clones share unchanged micro-partitions and bill only divergence since cloning. Divergence grows with churn, so old clones of busy tables do approach a second copy."
  },
  {
    "q": "What retention should I set?",
    "a": "From your recovery window: how long before a bad load is noticed? Many teams need 1\u20137 days, not 90. Price the sweep and set per-table retention where tables differ."
  },
  {
    "q": "Where do I see actual Time Travel bytes?",
    "a": "ACCOUNT_USAGE.TABLE_STORAGE_METRICS exposes ACTIVE_BYTES, TIME_TRAVEL_BYTES and FAILSAFE_BYTES per table \u2014 compare with this estimate after representative churn."
  },
  {
    "q": "Are the rates here exact?",
    "a": "No. The storage rate is an editable list-price estimate (default dated 2026-12-20 in the UI) \u2014 verify against your edition, region and contract before budgeting."
  }
];
const PRESETS = [
  {
    "label": "High-churn fact, 30d retention",
    "v": {
      "sizeTB": "2",
      "churnPctPerDay": "5",
      "retentionDays": "30",
      "tableType": "permanent",
      "cloneCount": "0",
      "cloneAgeDays": "30",
      "storageRatePerTBMonth": "23"
    }
  },
  {
    "label": "Append-only events",
    "v": {
      "sizeTB": "5",
      "churnPctPerDay": "0.1",
      "retentionDays": "7",
      "tableType": "permanent",
      "cloneCount": "2",
      "cloneAgeDays": "14",
      "storageRatePerTBMonth": "23"
    }
  },
  {
    "label": "Transient staging",
    "v": {
      "sizeTB": "0.5",
      "churnPctPerDay": "20",
      "retentionDays": "1",
      "tableType": "transient",
      "cloneCount": "0",
      "cloneAgeDays": "30",
      "storageRatePerTBMonth": "23"
    }
  }
];

export default function SnowflakeTimeTravelCostCalculatorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('snowflake-time-travel-cost-calculator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const setCheck = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.checked }));
  const r = useMemo(() => computeTimeTravelCost(v), [v]);
  return (
    <ToolPageShell
      slug="snowflake-time-travel-cost-calculator"
      name="Snowflake Time Travel & Fail-safe Cost Calculator"
      seoTitle="Snowflake Time Travel Cost Calculator \u2014 Retention Storage"
      seoDescription="Estimate Time Travel, Fail-safe and clone storage cost from table size, daily churn and retention days, with editable storage rates and a retention sweep."
      keywords="snowflake time travel storage cost, fail-safe cost, snowflake retention days cost, clone storage cost"
      icon={History}
      intro="Time Travel is not free storage \u2014 it is retained churn. Enter table size, daily update/delete churn and retention, and see what history actually costs, including the 7-day Fail-safe window permanent tables carry whether you asked or not."
      guide={[
  {
    "h": "The churn model, stated plainly",
    "p": [
      "Retained history is roughly size \u00d7 daily churn \u00d7 window. A 2 TB table updating 5% of rows daily with 30-day retention keeps about 3 TB of old versions \u2014 more than the live table. Append-only tables sit at the other extreme: near-zero churn means near-zero Time Travel cost at any retention, which is why ingestion design (append + merge vs update-in-place) is a storage-cost decision as much as a modelling one.",
      "This is an upper-bound style estimate. Snowflake bills compressed bytes and shares unchanged micro-partitions between active, Time Travel, Fail-safe and clones, so real numbers are usually lower. Verify against TABLE_STORAGE_METRICS (TIME_TRAVEL_BYTES, FAILSAFE_BYTES) after a week of representative churn, and treat the editable rate as a list-price estimate to check against your contract and region."
    ]
  },
  {
    "h": "Fail-safe, clones and the retention lever",
    "p": [
      "Permanent tables add a fixed 7-day Fail-safe window after Time Travel expires \u2014 recoverable only by Snowflake support, billed the whole time. Transient tables skip Fail-safe and cap Time Travel at one day, which makes them the right home for staging data you can rebuild. Clones share partitions at creation and only bill divergence, so a fresh clone is nearly free while an old clone of a high-churn table quietly becomes a second copy.",
      "Retention is the lever with the cleanest tradeoff: every extra day multiplies retained churn. Set it from recovery requirements (how far back might you need to undo a bad load?) rather than habit, and use the sweep below to price each option before committing."
    ],
    "list": [
      "Standard edition: permanent-table Time Travel caps at 1 day.",
      "DATA_RETENTION_TIME_IN_DAYS can be set per table, not just account-wide.",
      "Dropping a table moves it to Time Travel \u2014 storage bills until it expires or is purged."
    ]
  }
]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Table &amp; churn</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Table size (TB)" type="number" min="0" step="any" value={v.sizeTB} onChange={set('sizeTB')} />
              <Field label="Daily churn %" type="number" min="0" step="any" value={v.churnPctPerDay} onChange={set('churnPctPerDay')} hint="Rows updated/deleted per day" />
              <Field label="Time Travel retention (days)" type="number" min="0" max="90" value={v.retentionDays} onChange={set('retentionDays')} />
              <SelectField label="Table type" value={v.tableType} onChange={set('tableType')}><option value="permanent">Permanent (+7d Fail-safe)</option><option value="transient">Transient</option><option value="temporary">Temporary</option></SelectField>
              <Field label="Clones" type="number" min="0" value={v.cloneCount} onChange={set('cloneCount')} />
              <Field label="Clone age (days)" type="number" min="0" value={v.cloneAgeDays} onChange={set('cloneAgeDays')} />
              <Field label="Storage rate ($/TB-month, editable)" type="number" min="0" step="any" value={v.storageRatePerTBMonth} onChange={set('storageRatePerTBMonth')} hint="List-price estimate as of 2026-12-20 — verify your contract/region rate" />
            </div>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Monthly storage estimate</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (<>
              <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Total ≈</div>
                <div className="font-serif text-4xl font-semibold text-ink">${r.monthly.total.toFixed(0)}<span className="text-base text-ink-muted">/month · {r.totalTB.toFixed(2)} TB billed</span></div>
              </div>
              {r.warnings?.length > 0 && (<div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted"><p className="font-semibold text-ink">Worth knowing</p><ul className="mt-1 list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>)}
              <dl className="space-y-2 text-sm text-ink-muted">
                <div className="flex justify-between"><dt>Active data</dt><dd className="font-mono text-ink">{r.activeTB.toFixed(2)} TB · ${r.monthly.active.toFixed(0)}</dd></div>
                <div className="flex justify-between"><dt>Time Travel</dt><dd className="font-mono text-ink">{r.timeTravelTB.toFixed(2)} TB · ${r.monthly.timeTravel.toFixed(0)}</dd></div>
                <div className="flex justify-between"><dt>Fail-safe ({r.failsafeDays}d)</dt><dd className="font-mono text-ink">{r.failsafeTB.toFixed(2)} TB · ${r.monthly.failsafe.toFixed(0)}</dd></div>
                <div className="flex justify-between"><dt>Clone divergence</dt><dd className="font-mono text-ink">{r.cloneTB.toFixed(2)} TB · ${r.monthly.clones.toFixed(0)}</dd></div>
              </dl>
              <h3 className="font-serif text-lg font-semibold text-ink">Retention sweep</h3>
              <ul className="space-y-1 text-sm text-ink-muted">{r.retentionSweep.map((s) => <li key={s.days} className="flex justify-between"><span>{s.days} days</span><span className="font-mono text-ink">${s.monthlyCost.toFixed(0)}/month</span></li>)}</ul>
              <p className="text-sm text-ink-muted">{r.modelNote}</p>
              <CopyButton text={`Time Travel estimate: ${r.totalTB.toFixed(2)} TB billed, ~$${r.monthly.total.toFixed(0)}/month at $${r.storageRate}/TB-month (editable list-price estimate, verify).`} label="Copy summary" />
            </>)}
          </div>
        </div>
        <RelatedLinks links={[
  {
    "href": "/tools/s3-storage-cost-calculator",
    "label": "S3 Storage Cost Calculator",
    "why": "the lake side of the bill"
  },
  {
    "href": "/tools/snowflake-cost-calculator",
    "label": "Snowflake Cost Calculator",
    "why": "compute + storage together"
  },
  {
    "href": "/tools/query-pruning-estimator",
    "label": "Query Pruning Estimator",
    "why": "the compute side of big tables"
  },
  {
    "href": "/tools/dbt-snapshot-scd2-generator",
    "label": "dbt Snapshot (SCD2) Generator",
    "why": "history you query, vs history you retain"
  }
]} />
      </div>
    </ToolPageShell>
  );
}
