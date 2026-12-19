// Pipeline all-in unit cost: compute + storage + orchestration + egress
// (+ other fixed) divided by runs and by models, with a chargeback split.
// Pure functions, no pricing baked in: every rate is caller-supplied.

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function validatePipelineInputs(i) {
  const errors = [];
  const nonNeg = [
    ['computeUnits', 'Compute units per month'],
    ['computeRate', 'Compute rate'],
    ['storageGB', 'Storage (GB)'],
    ['storageRatePerGB', 'Storage rate'],
    ['orchestrationMonthly', 'Orchestration cost'],
    ['egressGB', 'Egress (GB)'],
    ['egressRatePerGB', 'Egress rate'],
    ['otherMonthly', 'Other monthly cost'],
  ];
  for (const [key, label] of nonNeg) {
    if (!isNum(i[key]) || i[key] < 0) errors.push(`${label} must be a number of 0 or more.`);
  }
  if (!isNum(i.runsPerMonth) || i.runsPerMonth <= 0) {
    errors.push('Runs per month must be more than 0 — cost per run is undefined for a pipeline that never runs.');
  }
  if (!isNum(i.models) || i.models <= 0) {
    errors.push('Model / table count must be more than 0 — cost per model is undefined with no models.');
  }
  for (const t of i.teams || []) {
    if (!t || !String(t.name || '').trim()) errors.push('Every chargeback row needs a team or cost-centre name.');
    if (!isNum(t?.sharePct) || t.sharePct < 0) errors.push(`Share for "${t?.name || '?'}" must be a number of 0 or more.`);
  }
  return errors;
}

export function computePipelineCost(i) {
  const errors = validatePipelineInputs(i);
  if (errors.length) return { errors };

  const lines = [
    { id: 'compute', label: 'Compute', amount: i.computeUnits * i.computeRate },
    { id: 'storage', label: 'Storage', amount: i.storageGB * i.storageRatePerGB },
    { id: 'orchestration', label: 'Orchestration / scheduling', amount: i.orchestrationMonthly },
    { id: 'egress', label: 'Egress / data transfer', amount: i.egressGB * i.egressRatePerGB },
    { id: 'other', label: 'Other (ingestion, BI, tooling)', amount: i.otherMonthly },
  ];
  const total = lines.reduce((s, l) => s + l.amount, 0);
  const withShare = lines.map((l) => ({ ...l, sharePct: total > 0 ? (l.amount / total) * 100 : 0 }));

  // Chargeback: shares are normalised, so 60/30 splits the same as 2/1.
  // Cents are allocated exactly; the rounding remainder goes to the largest
  // share so the table always sums to the total.
  const teams = (i.teams || []).filter((t) => String(t.name || '').trim());
  const shareSum = teams.reduce((s, t) => s + t.sharePct, 0);
  let chargeback = [];
  if (teams.length && shareSum > 0) {
    const totalCents = Math.round(total * 100);
    chargeback = teams.map((t) => {
      const exactCents = (totalCents * t.sharePct) / shareSum;
      return {
        name: String(t.name).trim(),
        sharePct: (t.sharePct / shareSum) * 100,
        cents: Math.floor(exactCents),
        remainder: exactCents - Math.floor(exactCents),
      };
    });
    let left = totalCents - chargeback.reduce((s, t) => s + t.cents, 0);
    const byRemainder = [...chargeback].sort((a, b) => b.remainder - a.remainder);
    for (let k = 0; left > 0 && byRemainder.length; k = (k + 1) % byRemainder.length) {
      byRemainder[k].cents += 1;
      left -= 1;
    }
    chargeback = chargeback.map(({ name, sharePct, cents }) => ({ name, sharePct, amount: cents / 100 }));
  }

  return {
    errors: [],
    lines: withShare,
    total,
    annualTotal: total * 12,
    costPerRun: total / i.runsPerMonth,
    costPerModel: total / i.models,
    costPerModelPerRun: total / (i.models * i.runsPerMonth),
    chargeback,
    chargebackNote:
      teams.length && shareSum === 0
        ? 'All chargeback shares are 0, so nothing was allocated. Give at least one team a share above 0.'
        : null,
  };
}

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function pipelineCostCsv(result, inputs) {
  if (!result || result.errors?.length) return '';
  const rows = [
    ['Pipeline cost breakdown', 'Amount (USD/month)', 'Share %'],
    ...result.lines.map((l) => [l.label, l.amount.toFixed(2), l.sharePct.toFixed(1)]),
    ['Total', result.total.toFixed(2), '100.0'],
    [],
    ['Unit cost', 'USD'],
    ['Cost per run', result.costPerRun.toFixed(4)],
    ['Cost per model per month', result.costPerModel.toFixed(4)],
    ['Cost per model per run', result.costPerModelPerRun.toFixed(6)],
    ['Runs per month', inputs.runsPerMonth],
    ['Models / tables', inputs.models],
  ];
  if (result.chargeback.length) {
    rows.push([], ['Chargeback', 'Share %', 'Amount (USD/month)']);
    for (const t of result.chargeback) rows.push([t.name, t.sharePct.toFixed(1), t.amount.toFixed(2)]);
  }
  return rows.map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
}
