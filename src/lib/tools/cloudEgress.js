// Cloud egress & cross-region transfer calculator (T3 · E4).
// Editable rates only: defaults are starting points, list prices as of
// Dec 2026, verify against your cloud bill / pricing page before quoting.
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : NaN; };

export function computeEgress(v = {}) {
  const f = {
    egressGb: num(v.egressGb), freeGb: num(v.freeGb ?? 0), egressRate: num(v.egressRate),
    crossRegionGb: num(v.crossRegionGb ?? 0), crossRegionRate: num(v.crossRegionRate ?? 0),
    replicaGb: num(v.replicaGb ?? 0), replicaStorageRate: num(v.replicaStorageRate ?? 0),
    syncGb: num(v.syncGb ?? 0),
  };
  const errors = [];
  for (const [k, val] of Object.entries(f)) {
    if (!Number.isFinite(val) || val < 0) errors.push(`${k} must be a number of 0 or more.`);
  }
  if (errors.length) return { errors };
  if (f.egressGb === 0 && f.crossRegionGb === 0) errors.push('Enter egress or cross-region GB above zero — otherwise there is nothing to price.');
  if (errors.length) return { errors };

  const billableEgressGb = Math.max(0, f.egressGb - f.freeGb);
  const egressCost = billableEgressGb * f.egressRate;
  const crossRegionCost = f.crossRegionGb * f.crossRegionRate;
  const total = egressCost + crossRegionCost;
  // Alternative: keep a replica near the consumers. You still pay to sync
  // changes (at the cross-region rate) plus storage, but reads stop egressing.
  const replicaStorageCost = f.replicaGb * f.replicaStorageRate;
  const replicaSyncCost = f.syncGb * f.crossRegionRate;
  const replicaTotal = replicaStorageCost + replicaSyncCost;
  const hasReplica = f.replicaGb > 0;
  const replicaSaving = hasReplica ? total - replicaTotal : null;
  // Break-even egress volume where paying egress equals running the replica.
  const breakEvenEgressGb = hasReplica && f.egressRate > 0
    ? f.freeGb + Math.max(0, replicaTotal - crossRegionCost) / f.egressRate : null;

  const verdict = !hasReplica
    ? `Moving this data costs $${total.toFixed(2)}/month at your rates. Add a replica size to compare replicating once against paying egress on every read.`
    : replicaSaving > 0
      ? `Replicating wins by $${replicaSaving.toFixed(2)}/month at these volumes: reads near the replica stop paying egress, and you only pay storage plus change sync. Re-check if read volume falls below about ${Math.round(breakEvenEgressGb).toLocaleString()} GB/month.`
      : `Paying egress wins by $${Math.abs(replicaSaving).toFixed(2)}/month: the replica's storage plus sync costs more than the transfer it avoids. Query in place, federate, or move the compute to the data instead.`;

  return {
    errors: [], ...f, billableEgressGb, egressCost, crossRegionCost, total,
    annual: total * 12,
    costPerTbEgress: f.egressGb > 0 ? (egressCost / f.egressGb) * 1024 : 0,
    replicaStorageCost, replicaSyncCost, replicaTotal, replicaSaving,
    breakEvenEgressGb, verdict,
  };
}
export const EGRESS_STAMP = 'Editable rates — defaults are starting points at list prices as of Dec 2026, verify against your provider pricing page and bill.';
