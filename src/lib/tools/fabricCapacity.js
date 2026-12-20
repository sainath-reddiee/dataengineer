// Azure Fabric / Synapse capacity calculator (T3 · E5).
// Capacity-unit arithmetic with editable rates: list prices as of Dec 2026,
// verify. No vendor price is asserted — replace the rate with yours.
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : NaN; };

export function computeFabricCapacity(v = {}) {
  const f = {
    units: num(v.units), ratePerUnitHour: num(v.ratePerUnitHour),
    activeHoursPerDay: num(v.activeHoursPerDay), daysPerMonth: num(v.daysPerMonth),
    reservedDiscountPct: num(v.reservedDiscountPct ?? 0),
    storageGb: num(v.storageGb ?? 0), storageRate: num(v.storageRate ?? 0),
  };
  const errors = [];
  for (const [k, val] of Object.entries(f)) if (!Number.isFinite(val) || val < 0) errors.push(`${k} must be a number of 0 or more.`);
  if (f.units === 0) errors.push('Capacity units (CU or DWU) must be above zero.');
  if (f.activeHoursPerDay > 24) errors.push('Active hours per day cannot exceed 24 — pausing is modelled by lowering this number.');
  if (f.daysPerMonth > 31) errors.push('Days per month cannot exceed 31.');
  if (f.reservedDiscountPct > 100) errors.push('Reserved discount cannot exceed 100%.');
  if (errors.length) return { errors };

  const activeHoursMonth = f.activeHoursPerDay * f.daysPerMonth;
  const alwaysOnHoursMonth = 24 * f.daysPerMonth;
  const grossCompute = f.units * f.ratePerUnitHour * activeHoursMonth;
  const discount = grossCompute * (f.reservedDiscountPct / 100);
  const compute = grossCompute - discount;
  const storage = f.storageGb * f.storageRate;
  const total = compute + storage;
  const alwaysOnCompute = f.units * f.ratePerUnitHour * alwaysOnHoursMonth * (1 - f.reservedDiscountPct / 100);
  const pauseSaving = alwaysOnCompute - compute;
  const verdict = f.activeHoursPerDay >= 24
    ? 'This capacity never pauses, so you pay for every hour in the month. If nights and weekends are idle, a pause schedule is usually the single biggest lever — model it by lowering active hours per day.'
    : `Pausing outside ${f.activeHoursPerDay} active hours/day saves about $${pauseSaving.toFixed(2)}/month versus always-on at the same size, before any reserved-capacity discount. Check that resume time and throttling/smoothing behaviour still meet your refresh SLAs.`;
  return {
    errors: [], ...f, activeHoursMonth, alwaysOnHoursMonth, grossCompute, discount,
    compute, storage, total, annual: total * 12, alwaysOnTotal: alwaysOnCompute + storage,
    pauseSaving, pauseSavingPct: alwaysOnCompute > 0 ? (pauseSaving / alwaysOnCompute) * 100 : 0,
    costPerActiveHour: activeHoursMonth > 0 ? total / activeHoursMonth : 0, verdict,
  };
}
export const FABRIC_STAMP = 'Editable rates — list prices as of Dec 2026, verify. Capacity-unit names and billing rules differ by SKU; confirm pause, smoothing and reserved terms for yours.';
