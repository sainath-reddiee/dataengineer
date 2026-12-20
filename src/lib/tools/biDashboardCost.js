// BI dashboard query-cost calculator (T4 · E8). Result-cache and BI-cache
// layers modelled separately, in sequence. Editable rate: list prices as
// of Dec 2026, verify. Scan-based arithmetic; warehouse-credit billing
// needs your own $/TB-equivalent or the query-cost estimator instead.
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : NaN; };

export function computeBiDashboardCost(v = {}) {
  const f = {
    dashboards: num(v.dashboards), queriesPerDashboardPerDay: num(v.queriesPerDashboardPerDay),
    daysPerMonth: num(v.daysPerMonth), gbScannedPerQuery: num(v.gbScannedPerQuery),
    resultCacheHitPct: num(v.resultCacheHitPct ?? 0), biCacheHitPct: num(v.biCacheHitPct ?? 0),
    costPerTbScanned: num(v.costPerTbScanned), cacheCostMonthly: num(v.cacheCostMonthly ?? 0),
  };
  const errors = [];
  for (const [k, val] of Object.entries(f)) if (!Number.isFinite(val) || val < 0) errors.push(`${k} must be a number of 0 or more.`);
  if (f.resultCacheHitPct > 100 || f.biCacheHitPct > 100) errors.push('Cache hit rates cannot exceed 100%.');
  if (f.daysPerMonth > 31) errors.push('Days per month cannot exceed 31.');
  if (errors.length) return { errors };

  const grossQueries = f.dashboards * f.queriesPerDashboardPerDay * f.daysPerMonth;
  const afterResultCache = grossQueries * (1 - f.resultCacheHitPct / 100);
  const billedQueries = afterResultCache * (1 - f.biCacheHitPct / 100);
  const tbScanned = (billedQueries * f.gbScannedPerQuery) / 1024;
  const queryCost = tbScanned * f.costPerTbScanned;
  const total = queryCost + f.cacheCostMonthly;
  const noCacheCost = ((grossQueries * f.gbScannedPerQuery) / 1024) * f.costPerTbScanned;
  const cacheSaving = noCacheCost - total;
  const verdict = grossQueries === 0
    ? 'No queries entered — add dashboards and queries per day to price the workload.'
    : cacheSaving > 0
      ? `Caching saves about $${cacheSaving.toFixed(2)}/month versus every dashboard query hitting the warehouse, after the cache cost you entered. The next lever is usually scan size: partition/cluster pruning and pre-aggregation cut GB per query for the queries that still miss.`
      : 'At these hit rates the cache layer costs more than it saves. Either the hit rate is too low (too many distinct filters/users), scans are already small, or the cache is over-provisioned — check which before renewing it.';
  return {
    errors: [], ...f, grossQueries, afterResultCache, billedQueries, tbScanned,
    queryCost, total, annual: total * 12, noCacheCost, cacheSaving,
    effectiveHitPct: grossQueries > 0 ? (1 - billedQueries / grossQueries) * 100 : 0,
    costPerDashboard: f.dashboards > 0 ? total / f.dashboards : 0,
    costPer1000GrossQueries: grossQueries > 0 ? (total / grossQueries) * 1000 : 0, verdict,
  };
}
export const BI_STAMP = 'Editable rates — list prices as of Dec 2026, verify. Hit rates are sequential: BI cache only sees queries the warehouse result cache already missed.';
