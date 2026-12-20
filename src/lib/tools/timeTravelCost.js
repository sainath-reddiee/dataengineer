// Snowflake Time Travel + Fail-safe storage cost estimator. Pure.
// Model (stated, not hidden): each day, churn% of the table is
// updated/deleted; the old versions are retained for the Time Travel
// window, then (permanent tables) a further 7-day Fail-safe window.
// Steady-state retained ≈ size × churn × window — an upper-bound
// style estimate: real billing is compressed micro-partitions, and
// unchanged partitions are shared, not copied. Rates are editable
// inputs; defaults are list-price estimates to verify, not quotes.

export function computeTimeTravelCost(input = {}) {
  const errors = [];
  const warnings = [];
  const num = (k, def = 0) => { const v = input[k] === '' || input[k] == null ? def : Number(input[k]); return v; };
  const sizeTB = num('sizeTB');
  const churnPctPerDay = num('churnPctPerDay');
  const retentionDays = num('retentionDays', 1);
  const tableType = ['permanent', 'transient', 'temporary'].includes(input.tableType) ? input.tableType : 'permanent';
  const cloneCount = Math.max(0, Math.round(num('cloneCount')));
  const cloneAgeDays = num('cloneAgeDays', 30);
  const storageRate = num('storageRatePerTBMonth', 23);
  if (!(sizeTB > 0)) errors.push('Table size (TB) must be greater than 0.');
  if (!(churnPctPerDay >= 0 && churnPctPerDay <= 100)) errors.push('Daily churn % must be between 0 and 100 (share of rows updated/deleted per day).');
  if (!(retentionDays >= 0 && retentionDays <= 90)) errors.push('Time Travel retention must be 0–90 days (edition limits apply: Standard max 1 day for permanent tables).');
  if (!(storageRate >= 0)) errors.push('Storage rate must be ≥ 0.');
  if (tableType !== 'permanent' && retentionDays > 1) warnings.push(`${tableType} tables cap Time Travel at 1 day and have no Fail-safe — the retention above would not be accepted as-is.`);
  if (errors.length) return { errors, warnings };

  const churn = churnPctPerDay / 100;
  const dailyChangedTB = sizeTB * churn;
  const timeTravelTB = dailyChangedTB * retentionDays;
  const failsafeDays = tableType === 'permanent' ? 7 : 0;
  const failsafeTB = dailyChangedTB * failsafeDays;
  // Clones share unchanged partitions; divergence grows with churn on
  // the source (or clone) since cloning — same retained-churn model.
  const cloneTB = cloneCount * dailyChangedTB * cloneAgeDays;
  const activeTB = sizeTB;
  const totalTB = activeTB + timeTravelTB + failsafeTB + cloneTB;
  const cost = (tb) => tb * storageRate;
  if (retentionDays >= 30 && churnPctPerDay >= 5) warnings.push('Long retention × high churn is the expensive corner: retained history can exceed the live table several times over. Shorten retention or reduce churn (append-only + merge) before paying this.');
  if (churnPctPerDay === 0) warnings.push('Zero churn means Time Travel/Fail-safe retain almost nothing — append-only tables are nearly free to protect. If you do UPDATE/DELETE, measure real churn from TABLE_STORAGE_METRICS.');
  const retentionSweep = [0, 1, 7, 30, 90].filter((d) => d <= 90).map((d) => ({
    days: d,
    retainedTB: dailyChangedTB * d + failsafeTB,
    monthlyCost: cost(activeTB + dailyChangedTB * d + failsafeTB + cloneTB),
  }));
  return {
    errors, warnings, activeTB, dailyChangedTB, timeTravelTB, failsafeTB, failsafeDays,
    cloneTB, totalTB, storageRate,
    monthly: { active: cost(activeTB), timeTravel: cost(timeTravelTB), failsafe: cost(failsafeTB), clones: cost(cloneTB), total: cost(totalTB) },
    retentionSweep,
    modelNote: 'Upper-bound style model: retained ≈ size × daily churn × window. Real Snowflake billing counts compressed bytes and shares unchanged micro-partitions, so verify against TABLE_STORAGE_METRICS (TIME_TRAVEL_BYTES, FAILSAFE_BYTES) after a week.',
  };
}
