// Storage lifecycle / tiering savings calculator (T4 · E7).
// Age-distribution arithmetic + an S3-style lifecycle policy skeleton.
// Editable rates: list prices as of Dec 2026, verify for your cloud/region.
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : NaN; };

export function computeStorageLifecycle(v = {}) {
  const f = {
    totalGb: num(v.totalGb),
    pctHot: num(v.pctHot), pctWarm: num(v.pctWarm), pctCold: num(v.pctCold), pctArchive: num(v.pctArchive),
    rateHot: num(v.rateHot), rateWarm: num(v.rateWarm), rateCold: num(v.rateCold), rateArchive: num(v.rateArchive),
    retrievalGb: num(v.retrievalGb ?? 0), retrievalRate: num(v.retrievalRate ?? 0),
    warmAfterDays: num(v.warmAfterDays ?? 30), coldAfterDays: num(v.coldAfterDays ?? 90),
    archiveAfterDays: num(v.archiveAfterDays ?? 180), expireAfterDays: num(v.expireAfterDays ?? 0),
  };
  const errors = [];
  for (const [k, val] of Object.entries(f)) if (!Number.isFinite(val) || val < 0) errors.push(`${k} must be a number of 0 or more.`);
  const pctSum = f.pctHot + f.pctWarm + f.pctCold + f.pctArchive;
  if (Math.abs(pctSum - 100) > 0.5) errors.push(`Tier percentages must add to 100 (they add to ${pctSum.toFixed(1)}). Adjust the age distribution.`);
  if (!(f.warmAfterDays < f.coldAfterDays && f.coldAfterDays < f.archiveAfterDays)) errors.push('Transition days must increase: warm < cold < archive.');
  if (f.expireAfterDays > 0 && f.expireAfterDays <= f.archiveAfterDays) errors.push('Expiry must be after the archive transition, or blank/0 for never expire.');
  if (errors.length) return { errors };

  const tiers = [
    { id: 'hot', label: 'Hot / standard', pct: f.pctHot, rate: f.rateHot },
    { id: 'warm', label: 'Warm / infrequent access', pct: f.pctWarm, rate: f.rateWarm },
    { id: 'cold', label: 'Cold / instant archive', pct: f.pctCold, rate: f.rateCold },
    { id: 'archive', label: 'Archive / deep archive', pct: f.pctArchive, rate: f.rateArchive },
  ].map((t) => ({ ...t, gb: (f.totalGb * t.pct) / 100, cost: (f.totalGb * t.pct) / 100 * t.rate }));
  const storage = tiers.reduce((s, t) => s + t.cost, 0);
  const retrieval = f.retrievalGb * f.retrievalRate;
  const total = storage + retrieval;
  const allHot = f.totalGb * f.rateHot;
  const saving = allHot - total;
  const policy = {
    Rules: [{
      ID: 'tier-by-age', Status: 'Enabled', Filter: { Prefix: '' },
      Transitions: [
        { Days: f.warmAfterDays, StorageClass: 'STANDARD_IA' },
        { Days: f.coldAfterDays, StorageClass: 'GLACIER_IR' },
        { Days: f.archiveAfterDays, StorageClass: 'DEEP_ARCHIVE' },
      ],
      ...(f.expireAfterDays > 0 ? { Expiration: { Days: f.expireAfterDays } } : {}),
    }],
  };
  const verdict = saving > 0
    ? `Tiering saves about $${saving.toFixed(2)}/month (${allHot ? ((saving / allHot) * 100).toFixed(0) : 0}%) versus keeping everything hot, after the retrieval volume you entered. The trap is retrieval and minimum-duration charges: cold tiers only win for data that genuinely stays cold.`
    : 'Tiering does not save money at these inputs — retrieval fees or a mostly-hot age distribution eat the storage saving. Revisit the percentages from access logs, not object age alone.';
  return {
    errors: [], ...f, tiers, storage, retrieval, total, allHot, saving,
    savingPct: allHot > 0 ? (saving / allHot) * 100 : 0, annualSaving: saving * 12,
    policyJson: JSON.stringify(policy, null, 2), verdict,
  };
}
export const LIFECYCLE_STAMP = 'Editable rates — list prices as of Dec 2026, verify. Storage-class names in the policy skeleton are S3-style; map them to your cloud before applying.';
