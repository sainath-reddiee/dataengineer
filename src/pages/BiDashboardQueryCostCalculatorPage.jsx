// src/pages/BiDashboardQueryCostCalculatorPage.jsx (T3/T4 · E8) — staging, not yet integrated.
import { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CopyButton, RelatedLinks, PrivacyNote, panelCls } from '@/components/tools/ToolWidgets';
import { computeBiDashboardCost, BI_STAMP } from '@/lib/tools/biDashboardCost';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: "How do I count queries per dashboard per day?", a: "Tiles multiplied by refreshes multiplied by viewers is the estimate; query history filtered by the BI tool’s user or query tag is the truth. Include scheduled refreshes and exports — they query too, often at the worst scan sizes." },
  { q: "Result cache vs BI cache — what is the difference?", a: "The BI cache avoids issuing the query; the warehouse result cache executes it but returns stored results without scanning. They stack, but not additively, and they invalidate differently: data changes bust result caches, extract schedules bust BI caches." },
  { q: "My warehouse bills credits, not TB scanned. How do I use this?", a: "Convert from your bill: total warehouse cost for BI divided by TB scanned in the same period gives your effective $/TB. Enter that as the editable rate. It will not be exact per query, but it is the right average for dashboard-level decisions." },
  { q: "Why is my cache hit rate so low?", a: "Distinct SQL per user (row-level security, personal filters), relative dates, and frequently-changing underlying tables are the usual causes. Each is sometimes necessary — the point is to budget for the scans they cause instead of assuming cache savings." },
  { q: "Extracts or live queries?", a: "Extracts trade freshness for predictable cost and fast dashboards; live queries trade cost for current data. This calculator prices the live side and the cache/extract cost line lets you compare honestly, including the extract infrastructure." },
  { q: "Are these Snowflake or BigQuery prices?", a: "No named vendor price is asserted. The $/TB rate is an editable starting point at list prices as of Dec 2026 — verify and replace it with your billing equivalent." },
];

const PRESETS = [
  { label: "Exec dashboards", v: {"dashboards": "25", "queriesPerDashboardPerDay": "400", "daysPerMonth": "22", "gbScannedPerQuery": "2", "resultCacheHitPct": "40", "biCacheHitPct": "50", "costPerTbScanned": "6.25", "cacheCostMonthly": "200"} },
  { label: "No cache, heavy scans", v: {"dashboards": "10", "queriesPerDashboardPerDay": "1000", "daysPerMonth": "30", "gbScannedPerQuery": "20", "resultCacheHitPct": "0", "biCacheHitPct": "0", "costPerTbScanned": "6.25", "cacheCostMonthly": "0"} },
  { label: "Extract-heavy BI", v: {"dashboards": "60", "queriesPerDashboardPerDay": "200", "daysPerMonth": "22", "gbScannedPerQuery": "1", "resultCacheHitPct": "30", "biCacheHitPct": "85", "costPerTbScanned": "6.25", "cacheCostMonthly": "500"} },
];

const usd = (x) => '$' + Number(x).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function BiDashboardQueryCostCalculatorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample("bi-dashboard-query-cost-calculator", { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => computeBiDashboardCost(v), [v]);
  const summary = r.errors?.length ? '' : `BI dashboard cost: ${r.grossQueries.toLocaleString()} queries/month, ${r.effectiveHitPct.toFixed(0)}% cache-hit, ${r.tbScanned.toFixed(2)} TB scanned = ${usd(r.total)}/month (${usd(r.costPerDashboard)}/dashboard). Rates editable — verify.`;

  return (
    <ToolPageShell
      slug="bi-dashboard-query-cost-calculator"
      name="BI Dashboard Query-Cost Calculator"
      seoTitle="BI Dashboard Query Cost Calculator — Cache Hit Rate vs Warehouse Bill"
      seoDescription="Price dashboard query workloads: queries/day, GB scanned, result-cache and BI-cache hit rates modelled separately, cache ROI and cost per dashboard. Editable rates."
      keywords="dashboard query cost calculator, bi cache cost, snowflake dashboard cost, bigquery dashboard cost, result cache hit rate"
      icon={Calculator}
      intro="A dashboard is a query generator with a refresh timer. Price it like one: dashboards times queries times scan size, with the warehouse result cache and the BI cache modelled as the separate layers they are."
      guide={[
        { h: "Two caches, modelled in sequence", p: ["Dashboard queries pass through two independent chances to avoid the warehouse. The BI tool’s own cache or extract serves repeat views without issuing SQL at all; queries that do reach the warehouse may still hit its result cache if the SQL and underlying data are unchanged. The layers multiply rather than add — a 40% result-cache hit followed by a 50% BI hit on the remainder is a 70% effective hit, not 90% — so this calculator applies them in sequence and reports the effective rate.", "Hit rates collapse for predictable reasons: per-user row-level security makes every query distinct, relative-date filters change the SQL daily, and auto-refresh timers fire for empty rooms. Measure hit rates from query history (cached versus executed) over a real week before believing a vendor default."], list: ["Same SQL, many viewers: result cache does the work.", "Extracts refreshed hourly: BI cache hit is high, freshness is the cost.", "Row-level security per user: expect low hit rates, budget for scans.", "Auto-refresh on wallboards: count the queries nobody sees."] },
        { h: "Scan size is the other lever", p: ["When caching is maxed out, GB scanned per query decides the bill. Partition pruning, clustering, pre-aggregated marts and narrower default date ranges all cut scan size for every cache miss, forever. Get the real number from query history — bytes scanned per dashboard query — rather than table size, and re-run this calculator after each optimisation to prove the saving. The $/TB rate is editable: use your scan price, or convert warehouse credits to an equivalent from your bill. List prices as of Dec 2026 — verify."] }
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Dashboard workload</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Dashboards" type="number" min="0" step="any" value={v.dashboards} onChange={set("dashboards")} />
              <Field label="Queries / dashboard / day" type="number" min="0" step="any" value={v.queriesPerDashboardPerDay} onChange={set("queriesPerDashboardPerDay")} hint="Tiles x refreshes x viewers" />
              <Field label="Days per month" type="number" min="0" step="any" value={v.daysPerMonth} onChange={set("daysPerMonth")} />
              <Field label="GB scanned per query" type="number" min="0" step="any" value={v.gbScannedPerQuery} onChange={set("gbScannedPerQuery")} hint="After pruning, from query history" />
              <Field label="Warehouse result-cache hit (%)" type="number" min="0" step="any" value={v.resultCacheHitPct} onChange={set("resultCacheHitPct")} />
              <Field label="BI cache hit on misses (%)" type="number" min="0" step="any" value={v.biCacheHitPct} onChange={set("biCacheHitPct")} hint="Applied after result cache" />
              <Field label="Cost per TB scanned ($)" type="number" min="0" step="any" value={v.costPerTbScanned} onChange={set("costPerTbScanned")} hint="Editable — your billing equivalent" />
              <Field label="Cache layer cost ($/month)" type="number" min="0" step="any" value={v.cacheCostMonthly} onChange={set("cacheCostMonthly")} hint="BI cache / extract infra" />
            </div>
            <p className="text-xs text-ink-faint">{BI_STAMP}</p>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Query bill</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                  <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Total with caching</div>
                  <div className="font-serif text-4xl font-semibold text-ink">{usd(r.total)}<span className="text-base text-ink-muted"> / month</span></div>
                  <p className="mt-1 text-sm text-ink-muted">{r.verdict}</p>
                </div>
                <dl className="space-y-2 text-sm text-ink-muted">
                  <div className="flex justify-between"><dt>Gross queries / month</dt><dd className="font-mono text-ink">{Math.round(r.grossQueries).toLocaleString()}</dd></div>
                  <div className="flex justify-between"><dt>Billed queries after caches</dt><dd className="font-mono text-ink">{Math.round(r.billedQueries).toLocaleString()}</dd></div>
                  <div className="flex justify-between"><dt>Effective hit rate</dt><dd className="font-mono text-ink">{`${r.effectiveHitPct.toFixed(1)}%`}</dd></div>
                  <div className="flex justify-between"><dt>TB scanned</dt><dd className="font-mono text-ink">{r.tbScanned.toFixed(2)}</dd></div>
                  <div className="flex justify-between"><dt>No-cache equivalent</dt><dd className="font-mono text-ink">{`${usd(r.noCacheCost)}/mo`}</dd></div>
                  <div className="flex justify-between"><dt>Cache saving</dt><dd className="font-mono text-ink">{`${usd(r.cacheSaving)}/mo`}</dd></div>
                  <div className="flex justify-between"><dt>Cost per dashboard</dt><dd className="font-mono text-ink">{usd(r.costPerDashboard)}</dd></div>
                  <div className="flex justify-between"><dt>Annualised</dt><dd className="font-mono text-ink">{usd(r.annual)}</dd></div>
                </dl>
                <CopyButton text={summary} label="Copy summary" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: "/how-to/how-to-accelerate-dashboards-with-bi-engine-in-bigquery", label: "Accelerate dashboards with BI Engine (how-to)", why: "cache layer, warehouse-side" },
          { href: "/tools/snowflake-query-cost-estimator", label: "Snowflake Query Cost Estimator", why: "price a single query first" },
          { href: "/tools/bigquery-cost-calculator", label: "BigQuery Cost Calculator", why: "scan-based billing in full" },
          { href: "/tools/query-pruning-estimator", label: "Query Pruning Estimator", why: "cut GB scanned per query" },
        ]} />
      </div>
    </ToolPageShell>
  );
}
