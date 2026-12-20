// src/pages/SnowflakeAutoSuspendCalculatorPage.jsx (Batch T3/T4 · g1-sql-snowflake, staging)
import { useMemo, useState } from 'react';
import { Timer } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { computeAutoSuspend } from '@/lib/tools/autoSuspend';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  {
    "q": "What is the best AUTO_SUSPEND setting?",
    "a": "It depends on gap length vs query length. Long gaps + short queries: 60s. Interactive BI with think-time: 300\u2013600s to protect cache warmth. The calculator ranks settings for your pattern instead of giving one number."
  },
  {
    "q": "Why is there a 60-second minimum bill?",
    "a": "Every resume bills at least 60 seconds of warehouse time. Frequent suspend/resume cycles with tiny queries can cost more than staying warm \u2014 that is the tradeoff modelled here."
  },
  {
    "q": "Does suspending lose cached data?",
    "a": "The local SSD cache is dropped on suspend; the result cache is separate and survives. First queries after resume may be slower until the cache warms."
  },
  {
    "q": "How do I measure my idle gaps?",
    "a": "WAREHOUSE_METERING_HISTORY shows credits per hour; query history timestamps show session clustering. Estimate gaps per day and average gap from when queries actually arrive."
  },
  {
    "q": "AUTO_SUSPEND = 0 or NULL?",
    "a": "That disables auto-suspend \u2014 the warehouse runs (and bills) until manually suspended. The never-suspend baseline in the results shows what that costs for your pattern."
  },
  {
    "q": "Are credit prices exact here?",
    "a": "No \u2014 the credit price is an editable list-price estimate (default dated 2026-12-20). Credits are the stable unit; verify your contract rate before quoting money."
  }
];
const PRESETS = [
  {
    "label": "BI warehouse, bursty",
    "v": {
      "creditsPerHour": "4",
      "creditPrice": "3",
      "gapsPerDay": "60",
      "avgGapSeconds": "900",
      "avgQuerySeconds": "25",
      "daysPerMonth": "30.44"
    }
  },
  {
    "label": "ETL warehouse, hourly",
    "v": {
      "creditsPerHour": "8",
      "creditPrice": "3",
      "gapsPerDay": "24",
      "avgGapSeconds": "3000",
      "avgQuerySeconds": "240",
      "daysPerMonth": "30.44"
    }
  },
  {
    "label": "Nearly always busy",
    "v": {
      "creditsPerHour": "2",
      "creditPrice": "3",
      "gapsPerDay": "200",
      "avgGapSeconds": "90",
      "avgQuerySeconds": "40",
      "daysPerMonth": "30.44"
    }
  }
];

export default function SnowflakeAutoSuspendCalculatorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('snowflake-auto-suspend-calculator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const setCheck = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.checked }));
  const r = useMemo(() => computeAutoSuspend(v), [v]);
  return (
    <ToolPageShell
      slug="snowflake-auto-suspend-calculator"
      name="Snowflake Auto-Suspend Savings Calculator"
      seoTitle="Snowflake AUTO_SUSPEND Calculator \u2014 Best Setting & Savings"
      seoDescription="Compare AUTO_SUSPEND settings against the 60-second resume minimum: billed idle time, monthly credits and savings vs never suspending, with editable credit price."
      keywords="snowflake auto suspend best setting, auto_suspend 60, warehouse idle cost, snowflake resume minimum billing"
      icon={Timer}
      intro="Idle warehouses bill by the second; resumed ones bill a 60-second minimum. That tradeoff decides the right AUTO_SUSPEND \u2014 enter your idle-gap pattern and compare every common setting in credits and money."
      guide={[
  {
    "h": "The 60-second minimum is the whole game",
    "p": [
      "Snowflake bills a resumed warehouse for at least 60 seconds, however fast the first query runs. So suspending after 60 idle seconds and resuming for a 5-second query still bills 60. Per idle gap, the maths is: billed idle is the smaller of the gap and your suspend setting, plus the following query billed at max(query, 60) if a resume happened. Short queries and long gaps favour aggressive suspend; long queries make resumes nearly free because they exceed the minimum anyway.",
      "This calculator uses your average gap, and real gap distributions are bursty \u2014 a warehouse idle 8 hours overnight and 30 seconds between dashboard queries has no meaningful \"average\". Treat the ranking as a starting point, change one warehouse, and compare WAREHOUSE_METERING_HISTORY credits week over week."
    ]
  },
  {
    "h": "Cost-optimal is not always latency-optimal",
    "p": [
      "Suspending drops the local SSD cache. The first query after resume may scan remote storage and run noticeably slower, which BI users experience as \"the dashboard is slow in the morning\". For interactive warehouses, 5\u201310 minutes of auto-suspend is a common compromise: it rides out think-time between clicks while still sleeping overnight. For ETL warehouses with scheduled bursts, 60 seconds is usually right.",
      "Separate warehouses per workload remain the bigger lever: a small BI warehouse that suspends aggressively and an ETL warehouse sized for bursts beat one compromise warehouse with one compromise setting. Price that split with the sizing estimator, then tune suspend per warehouse here."
    ],
    "list": [
      "AUTO_RESUME must be TRUE or the first query after suspend fails to start the warehouse.",
      "Multi-cluster warehouses suspend per cluster \u2014 idle cost scales with clusters left running.",
      "Resource monitors cap the damage when a setting is wrong; set one before experimenting."
    ]
  }
]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Warehouse pattern</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Credits / hour" type="number" min="0" step="any" value={v.creditsPerHour} onChange={set('creditsPerHour')} hint="XS=1, S=2, M=4, L=8, XL=16" />
              <Field label="Credit price (USD, editable)" type="number" min="0" step="any" value={v.creditPrice} onChange={set('creditPrice')} hint="List-price estimate as of 2026-12-20 — verify" />
              <Field label="Idle gaps / day" type="number" min="0" value={v.gapsPerDay} onChange={set('gapsPerDay')} />
              <Field label="Average idle gap (seconds)" type="number" min="0" value={v.avgGapSeconds} onChange={set('avgGapSeconds')} />
              <Field label="Average query (seconds)" type="number" min="0" value={v.avgQuerySeconds} onChange={set('avgQuerySeconds')} />
              <Field label="Days / month" type="number" min="0" step="any" value={v.daysPerMonth} onChange={set('daysPerMonth')} />
            </div>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Settings compared</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (<>
              <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Cheapest (average-gap model)</div>
                <div className="font-serif text-4xl font-semibold text-ink">AUTO_SUSPEND = {r.best.suspendSeconds}s</div>
                <p className="mt-1 text-sm text-ink-muted">≈ ${r.best.costPerMonth.toFixed(0)}/month · saves ≈ ${r.savingVsNever.toFixed(0)}/month vs never suspending{r.savingVs60 > 0.5 ? ` and $${r.savingVs60.toFixed(0)} vs 60s` : ''}.</p>
              </div>
              {r.warnings?.length > 0 && (<div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted"><p className="font-semibold text-ink">Worth knowing</p><ul className="mt-1 list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>)}
              <ul className="space-y-1 text-sm text-ink-muted">
                {r.rows.map((row) => <li key={row.suspendSeconds} className="flex justify-between"><span>{row.suspendSeconds}s{row.suspendSeconds === r.best.suspendSeconds ? ' ★' : ''}</span><span className="font-mono text-ink">{row.creditsPerMonth.toFixed(1)} credits · ${row.costPerMonth.toFixed(0)}/mo</span></li>)}
                <li className="flex justify-between"><span>never suspend</span><span className="font-mono text-ink">{r.never.creditsPerMonth.toFixed(1)} credits · ${r.never.costPerMonth.toFixed(0)}/mo</span></li>
              </ul>
              <p className="text-sm text-ink-muted">{r.modelNote}</p>
              <CodeBlock code={r.ddl} />
            </>)}
          </div>
        </div>
        <RelatedLinks links={[
  {
    "href": "/tools/snowflake-warehouse-sizing",
    "label": "Warehouse Sizing Estimator",
    "why": "size first, then suspend tuning"
  },
  {
    "href": "/tools/snowflake-query-cost-estimator",
    "label": "Query Cost Estimator",
    "why": "price the queries themselves"
  },
  {
    "href": "/tools/snowflake-cost-calculator",
    "label": "Snowflake Cost Calculator",
    "why": "full monthly picture"
  },
  {
    "href": "/tools/pipeline-cost-per-run-calculator",
    "label": "Pipeline Cost per Run",
    "why": "ETL-side equivalent"
  }
]} />
      </div>
    </ToolPageShell>
  );
}
