// Amazon Redshift cost model: Serverless (RPU-hours + managed storage +
// concurrency-scaling RPU-hours) and provisioned RA3 (nodes x editable
// node-hour rate + managed storage).
//
// Pricing rule: Serverless defaults come from src/data/warehousePricing.js
// (the repo's single sourced pricing table) and are passed in by the page.
// RA3 node prices are NOT baked in anywhere in this repo, so the provisioned
// rate starts empty and the user enters their region's list price. Every
// rate is editable in the UI; nothing here invents a price.

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
export const HOURS_PER_MONTH = 730; // AWS convention for a full month

export function validateRedshiftInputs(i) {
  const errors = [];
  if (i.mode !== 'serverless' && i.mode !== 'provisioned') errors.push('Choose Serverless or provisioned RA3.');
  const nonNeg = [
    ['storageGB', 'Managed storage (GB)'],
    ['storageRatePerGB', 'Storage rate'],
  ];
  if (i.mode === 'serverless') {
    nonNeg.push(
      ['baseRpus', 'Base capacity (RPUs)'],
      ['activeHours', 'Active hours per month'],
      ['rpuHourRate', 'RPU-hour rate'],
      ['concurrencyRpus', 'Extra concurrency capacity (RPUs)'],
      ['concurrencyHours', 'Concurrency-scaling hours per month'],
    );
  } else {
    nonNeg.push(['nodes', 'RA3 node count'], ['nodeHours', 'Node hours per month']);
    if (!isNum(i.nodeHourRate) || i.nodeHourRate <= 0) {
      errors.push(
        'Enter your region\u2019s RA3 node price per hour (AWS Redshift pricing page, RA3 section). This tool does not guess node prices, because they vary by node type and region.',
      );
    }
  }
  for (const [key, label] of nonNeg) {
    if (!isNum(i[key]) || i[key] < 0) errors.push(`${label} must be a number of 0 or more.`);
  }
  if (i.mode === 'serverless' && isNum(i.activeHours) && i.activeHours > HOURS_PER_MONTH) {
    errors.push(`Active hours cannot exceed ${HOURS_PER_MONTH} in a month. Serverless bills only while queries run, so most workloads are far below this.`);
  }
  if (i.mode === 'provisioned' && isNum(i.nodeHours) && i.nodeHours > HOURS_PER_MONTH) {
    errors.push(`Node hours cannot exceed ${HOURS_PER_MONTH} in a month. Use ${HOURS_PER_MONTH} for a cluster that never pauses.`);
  }
  if (i.mode === 'serverless' && isNum(i.concurrencyHours) && isNum(i.activeHours) && i.concurrencyHours > i.activeHours) {
    errors.push('Concurrency-scaling hours are part of active hours, so they cannot exceed active hours.');
  }
  return errors;
}

export function computeRedshiftCost(i) {
  const errors = validateRedshiftInputs(i);
  if (errors.length) return { errors };

  const storage = i.storageGB * i.storageRatePerGB;
  let lines;
  let notes = [];
  if (i.mode === 'serverless') {
    const baseRpuHours = i.baseRpus * i.activeHours;
    const concurrencyRpuHours = i.concurrencyRpus * i.concurrencyHours;
    lines = [
      { id: 'base', label: `Base compute (${i.baseRpus} RPU x ${i.activeHours} h = ${baseRpuHours.toLocaleString()} RPU-hours)`, amount: baseRpuHours * i.rpuHourRate },
      { id: 'concurrency', label: `Concurrency scaling (${i.concurrencyRpus} extra RPU x ${i.concurrencyHours} h)`, amount: concurrencyRpuHours * i.rpuHourRate },
      { id: 'storage', label: `Redshift Managed Storage (${i.storageGB.toLocaleString()} GB)`, amount: storage },
    ];
    notes = [
      'Serverless has a 60-second minimum charge each time capacity starts, and capacity scales in steps above your base RPU setting when queries need it. Treat active hours as billed RPU-hours divided by base RPUs if your bill shows scaling.',
      'Data sharing, Spectrum external-table scans, snapshots beyond the free allowance and data transfer are not included.',
    ];
  } else {
    lines = [
      { id: 'nodes', label: `RA3 nodes (${i.nodes} x ${i.nodeHours} h)`, amount: i.nodes * i.nodeHours * i.nodeHourRate },
      { id: 'storage', label: `Redshift Managed Storage (${i.storageGB.toLocaleString()} GB)`, amount: storage },
    ];
    notes = [
      'RA3 separates compute from managed storage, so storage above is billed per GB-month on top of nodes. Reserved-instance discounts, concurrency-scaling credits and pause/resume schedules are not modelled; lower the node hours to model pausing.',
      'Concurrency scaling on provisioned clusters is billed per second beyond earned credits and is not included.',
    ];
  }
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return {
    errors: [],
    lines: lines.map((l) => ({ ...l, sharePct: total > 0 ? (l.amount / total) * 100 : 0 })),
    total,
    annualTotal: total * 12,
    notes,
  };
}
