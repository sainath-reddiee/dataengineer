// Snowflake warehouse AUTO_SUSPEND savings calculator. Pure.
// The tradeoff, modelled explicitly: a suspended warehouse bills
// nothing while idle, but every resume bills a 60-second minimum.
// Per idle gap G followed by a query of Q seconds, with suspend
// setting S: billed = min(G,S) + (G > S ? max(Q,60) : Q).
// Average-gap model — bursty real workloads differ; labelled as such.

export const CANDIDATES = [60, 120, 300, 600, 900, 1800, 3600];

export function computeAutoSuspend(input = {}) {
  const errors = [];
  const warnings = [];
  const num = (k, def = 0) => (input[k] === '' || input[k] == null ? def : Number(input[k]));
  const creditsPerHour = num('creditsPerHour', 2);
  const creditPrice = num('creditPrice', 3);
  const gapsPerDay = num('gapsPerDay');
  const avgGapSeconds = num('avgGapSeconds');
  const avgQuerySeconds = num('avgQuerySeconds', 20);
  const daysPerMonth = num('daysPerMonth', 30.44);
  if (!(creditsPerHour > 0)) errors.push('Credits/hour must be greater than 0 (XS=1, S=2, M=4, L=8, XL=16…).');
  if (!(creditPrice >= 0)) errors.push('Credit price must be ≥ 0.');
  if (!(gapsPerDay > 0)) errors.push('Idle gaps per day must be greater than 0 — count resumes in WAREHOUSE_METERING_HISTORY or estimate query sessions.');
  if (!(avgGapSeconds > 0)) errors.push('Average idle gap (seconds) must be greater than 0.');
  if (!(avgQuerySeconds > 0)) errors.push('Average query seconds must be greater than 0.');
  if (errors.length) return { errors, warnings };

  const billedPerGap = (s) => Math.min(avgGapSeconds, s) + (avgGapSeconds > s ? Math.max(avgQuerySeconds, 60) : avgQuerySeconds);
  const rows = CANDIDATES.map((s) => {
    const billedSecondsPerDay = gapsPerDay * billedPerGap(s);
    const creditsPerMonth = (billedSecondsPerDay / 3600) * creditsPerHour * daysPerMonth;
    return { suspendSeconds: s, billedSecondsPerDay, creditsPerMonth, costPerMonth: creditsPerMonth * creditPrice, resumesPerDay: avgGapSeconds > s ? gapsPerDay : 0 };
  });
  // Never-suspend baseline: idle gaps billed in full.
  const neverBilled = gapsPerDay * (avgGapSeconds + avgQuerySeconds);
  const never = { suspendSeconds: null, billedSecondsPerDay: neverBilled, creditsPerMonth: (neverBilled / 3600) * creditsPerHour * daysPerMonth };
  never.costPerMonth = never.creditsPerMonth * creditPrice;
  const best = rows.reduce((a, b) => (b.costPerMonth < a.costPerMonth ? b : a));
  const at60 = rows[0];
  if (avgQuerySeconds >= 60) warnings.push('Average query already exceeds the 60-second resume minimum, so resuming is nearly free — short auto-suspend wins on cost; only cache warmth argues for longer.');
  if (best.suspendSeconds <= 120) warnings.push('Cheapest setting suspends aggressively: each resume also drops the local SSD cache, so the first query after idle may scan remote storage and run slower. Cost-optimal is not always latency-optimal for BI.');
  if (avgGapSeconds < 120) warnings.push('Average gap is under two minutes — this warehouse is busy; auto-suspend barely matters. Look at sizing/multi-cluster instead.');
  const ddl = `ALTER WAREHOUSE my_warehouse SET AUTO_SUSPEND = ${best.suspendSeconds} AUTO_RESUME = TRUE;\n-- Check current setting and resume history:\nSHOW WAREHOUSES LIKE 'my_warehouse';`;
  return { errors, warnings, rows, never, best, savingVsNever: never.costPerMonth - best.costPerMonth, savingVs60: at60.costPerMonth - best.costPerMonth, ddl, modelNote: 'Average-gap model: every gap is treated as the average. Real gap distributions are bursty — validate against WAREHOUSE_METERING_HISTORY credits before/after changing the setting.' };
}
