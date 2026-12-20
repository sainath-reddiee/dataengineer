// Ingestion tool cost estimator (T3 · E6): managed connector pricing model
// vs self-hosted / DIY pipeline. Vendor models differ and change often, so
// every rate is editable: list prices as of Dec 2026, verify. Nothing here
// asserts a named vendor's current price.
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : NaN; };

export function computeIngestionCost(v = {}) {
  const f = {
    marMillions: num(v.marMillions), ratePerMillionMar: num(v.ratePerMillionMar),
    connectors: num(v.connectors), perConnectorMonthly: num(v.perConnectorMonthly ?? 0),
    infraMonthly: num(v.infraMonthly ?? 0), engineerHoursMonth: num(v.engineerHoursMonth ?? 0),
    hourlyRate: num(v.hourlyRate ?? 0), setupHours: num(v.setupHours ?? 0),
    amortiseMonths: num(v.amortiseMonths ?? 12),
  };
  const errors = [];
  for (const [k, val] of Object.entries(f)) if (!Number.isFinite(val) || val < 0) errors.push(`${k} must be a number of 0 or more.`);
  if (f.marMillions === 0 && f.connectors === 0) errors.push('Enter monthly active rows (millions) or a connector count above zero.');
  if (f.amortiseMonths === 0) errors.push('Amortisation period must be at least 1 month.');
  if (errors.length) return { errors };

  const managedUsage = f.marMillions * f.ratePerMillionMar;
  const managedConnectors = f.connectors * f.perConnectorMonthly;
  const managed = managedUsage + managedConnectors;
  const diyRun = f.infraMonthly + f.engineerHoursMonth * f.hourlyRate;
  const diySetupMonthly = (f.setupHours * f.hourlyRate) / f.amortiseMonths;
  const diy = diyRun + diySetupMonthly;
  const diff = managed - diy; // positive = DIY cheaper
  // MAR volume where the two lines cross, holding everything else fixed.
  const breakEvenMarMillions = f.ratePerMillionMar > 0
    ? Math.max(0, (diy - managedConnectors) / f.ratePerMillionMar) : null;
  const verdict = Math.abs(diff) < 0.005
    ? 'The two models cost the same at these inputs — decide on reliability, connector coverage and who carries the pager, not price.'
    : diff > 0
      ? `Self-hosted/DIY is about $${diff.toFixed(2)}/month cheaper at this volume, if the engineer hours are honest. The crossover is near ${breakEvenMarMillions?.toFixed(1)}M monthly active rows; below that the managed model wins on these rates.`
      : `The managed model is about $${Math.abs(diff).toFixed(2)}/month cheaper at this volume. DIY only wins above roughly ${breakEvenMarMillions?.toFixed(1)}M monthly active rows on these rates — or when a connector you need does not exist.`;
  return {
    errors: [], ...f, managedUsage, managedConnectors, managed, diyRun, diySetupMonthly,
    diy, diff, annualManaged: managed * 12, annualDiy: diy * 12, breakEvenMarMillions,
    costPerMillionRowsManaged: f.marMillions > 0 ? managed / f.marMillions : null,
    costPerMillionRowsDiy: f.marMillions > 0 ? diy / f.marMillions : null, verdict,
  };
}
export const INGESTION_STAMP = 'Editable rates — list prices as of Dec 2026, verify. “Monthly active rows” is defined differently by each vendor; use your contract definition and rate.';
