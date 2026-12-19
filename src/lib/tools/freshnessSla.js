// F5: Freshness SLA threshold calculator. Thresholds are derived from the
// pipeline's cadence plus the *observed* upstream lag distribution, not
// from round numbers: warn/error age limits = cadence + lag percentile,
// rounded up to a sane increment, with the expected alert rate spelled out
// so a threshold that pages weekly for normal behaviour is visible before
// it ships. Also emits dbt source-freshness YAML and a SodaCL snippet.

export const FRESHNESS_PRESETS = {
  hourlyOrders: {
    label: 'Hourly orders load',
    cadenceMinutes: 60,
    lagSamples: '8, 11, 9, 14, 12, 10, 18, 22, 9, 13, 15, 11, 26, 12, 10, 17, 31, 12, 14, 9, 19, 12, 44, 13',
    warnPercentile: 90,
    errorPercentile: 99,
    bufferPct: 10,
    table: 'raw.orders',
    timestampColumn: 'loaded_at',
  },
  dailyFinance: {
    label: 'Daily finance close',
    cadenceMinutes: 1440,
    lagSamples: '95, 110, 88, 130, 102, 145, 99, 118, 160, 92, 105, 210, 97, 112, 101, 124, 89, 135, 108, 98',
    warnPercentile: 90,
    errorPercentile: 99,
    bufferPct: 5,
    table: 'raw.gl_entries',
    timestampColumn: 'posted_at',
  },
  nearRealtime: {
    label: '15-minute clickstream',
    cadenceMinutes: 15,
    lagSamples: '2, 3, 2, 4, 3, 5, 2, 3, 6, 4, 3, 2, 9, 3, 4, 3, 2, 5, 12, 3',
    warnPercentile: 95,
    errorPercentile: 99,
    bufferPct: 20,
    table: 'raw.clickstream',
    timestampColumn: 'event_at',
  },
};

// Accepts "12, 18m, 1.5h, 2d" style samples, whitespace/newline separated.
export function parseLagSamples(text) {
  const errors = [];
  const values = [];
  const tokens = String(text ?? '').split(/[\s,;]+/).filter(Boolean);
  for (const tok of tokens) {
    const m = tok.match(/^(\d+(?:\.\d+)?)(m|min|h|hr|d)?$/i);
    if (!m) { errors.push(`"${tok}" is not a lag value — use minutes, or suffix m/h/d (e.g. 45, 90m, 1.5h).`); continue; }
    let v = Number(m[1]);
    const unit = (m[2] || 'm').toLowerCase();
    if (unit === 'h' || unit === 'hr') v *= 60;
    if (unit === 'd') v *= 1440;
    values.push(v);
  }
  return { values, errors };
}

// Linear-interpolation percentile (the numpy/Excel PERCENTILE.INC method),
// stated on the page so numbers can be reproduced in a spreadsheet.
export function percentile(sortedValues, p) {
  if (!sortedValues.length) return null;
  if (sortedValues.length === 1) return sortedValues[0];
  const rank = (p / 100) * (sortedValues.length - 1);
  const lo = Math.floor(rank);
  const hi = Math.ceil(rank);
  if (lo === hi) return sortedValues[lo];
  return sortedValues[lo] + (sortedValues[hi] - sortedValues[lo]) * (rank - lo);
}

export function formatMinutes(min) {
  if (!Number.isFinite(min)) return '—';
  const m = Math.round(min);
  if (m < 60) return `${m}m`;
  if (m < 1440) return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`;
  const d = Math.floor(m / 1440);
  const rem = m % 1440;
  return rem ? `${d}d ${formatMinutes(rem)}` : `${d}d`;
}

// Round a threshold UP to an increment a human would actually configure.
function roundUpThreshold(minutes) {
  const step = minutes <= 30 ? 1 : minutes <= 120 ? 5 : minutes <= 720 ? 15 : minutes <= 2880 ? 60 : 360;
  return Math.ceil(minutes / step) * step;
}

const IDENT = /^[A-Za-z_][A-Za-z0-9_$]*(\.[A-Za-z_][A-Za-z0-9_$]*){0,2}$/;
const COL = /^[A-Za-z_][A-Za-z0-9_$]*$/;

export function computeFreshnessSla(input) {
  const errors = [];
  const warnings = [];
  const cadence = Number(input.cadenceMinutes);
  const warnP = Number(input.warnPercentile);
  const errorP = Number(input.errorPercentile);
  const bufferPct = Number(input.bufferPct ?? 0);
  const { values, errors: sampleErrors } = parseLagSamples(input.lagSamples);
  errors.push(...sampleErrors);

  if (!(cadence > 0)) errors.push('Cadence must be a positive number of minutes (60 for hourly, 1440 for daily).');
  if (!(warnP > 0 && warnP < 100)) errors.push('Warn percentile must be between 1 and 99 (90 is a sane start).');
  if (!(errorP > 0 && errorP <= 100)) errors.push('Error percentile must be between 1 and 100 (99 is a sane start).');
  if (warnP >= errorP) errors.push('Warn percentile must be below the error percentile — otherwise warn can never fire before error.');
  if (!(bufferPct >= 0 && bufferPct <= 200)) errors.push('Buffer must be between 0% and 200%.');
  if (!values.length && !sampleErrors.length) errors.push('Paste observed lag samples — minutes between period end (or event time) and data landing. Without samples any threshold is a guess.');
  if (values.some((v) => v < 0)) errors.push('Lag samples cannot be negative.');
  const table = String(input.table || '').trim();
  const tsCol = String(input.timestampColumn || '').trim();
  if (table && !IDENT.test(table)) errors.push('Table must look like raw.orders (letters, digits, underscores, dots).');
  if (tsCol && !COL.test(tsCol)) errors.push('Timestamp column must be a single column name.');

  if (errors.length) return { errors, warnings };

  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const stats = {
    count: n,
    min: sorted[0],
    p50: percentile(sorted, 50),
    p90: percentile(sorted, 90),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
    max: sorted[n - 1],
    mean: values.reduce((s, v) => s + v, 0) / n,
  };
  if (n < 20) warnings.push(`Only ${n} lag samples — percentiles above p${Math.floor((1 - 1 / n) * 100)} are extrapolation, not observation. Collect at least 20 runs (a month of daily loads) before treating the error threshold as proven.`);
  if (stats.max > 0 && stats.p50 > 0 && stats.max / stats.p50 > 5) {
    warnings.push(`Worst lag (${formatMinutes(stats.max)}) is over 5× the median — the tail is incident-shaped, not distribution-shaped. Consider excluding known incidents from the samples and paging on them separately.`);
  }
  if (stats.min === stats.max) warnings.push('All lag samples are identical — thresholds below are cadence + that constant. Real pipelines vary; re-measure after a few weeks.');

  const buffer = 1 + bufferPct / 100;
  const warnLag = percentile(sorted, warnP);
  const errorLag = percentile(sorted, errorP);
  const warnThreshold = roundUpThreshold((cadence + warnLag) * buffer);
  let errorThreshold = roundUpThreshold((cadence + errorLag) * buffer);
  if (errorThreshold <= warnThreshold) {
    errorThreshold = warnThreshold + (cadence >= 1440 ? 60 : 15);
    warnings.push('Lag distribution is so tight that warn and error rounded to the same value — error was nudged one step above warn so the two levels stay distinct.');
  }

  // Alert-fatigue arithmetic: at warn percentile p, ~(100-p)% of normal
  // runs cross warn. Convert to expected alerts per month at this cadence.
  const runsPerMonth = (30 * 1440) / cadence;
  const expectedWarnPerMonth = runsPerMonth * (1 - warnP / 100);
  const expectedErrorPerMonth = runsPerMonth * (1 - errorP / 100);
  if (expectedWarnPerMonth > 30) {
    warnings.push(`Alert fatigue check: at p${warnP} warn and this cadence, expect ~${Math.round(expectedWarnPerMonth)} warn alerts/month from normal variation alone. That is a muted channel waiting to happen — raise the warn percentile or warn only on consecutive breaches.`);
  }
  if (warnThreshold < cadence) {
    warnings.push('Warn threshold is below one cadence interval — data would breach warn before the next scheduled load even lands. Check the cadence value.');
  }

  return {
    errors, warnings, stats,
    cadenceMinutes: cadence,
    warnPercentile: warnP, errorPercentile: errorP, bufferPct,
    warnLag, errorLag, warnThreshold, errorThreshold,
    runsPerMonth, expectedWarnPerMonth, expectedErrorPerMonth,
    dbtYaml: dbtFreshnessYaml(table || 'raw.your_table', tsCol || 'loaded_at', warnThreshold, errorThreshold),
    sodaYaml: sodaFreshnessYaml(table || 'raw.your_table', tsCol || 'loaded_at', errorThreshold),
  };
}

function dbtDuration(minutes) {
  if (minutes % 1440 === 0) return { count: minutes / 1440, period: 'day' };
  if (minutes % 60 === 0) return { count: minutes / 60, period: 'hour' };
  return { count: minutes, period: 'minute' };
}

export function dbtFreshnessYaml(table, tsCol, warnMinutes, errorMinutes) {
  const w = dbtDuration(warnMinutes);
  const e = dbtDuration(errorMinutes);
  const [schema, name] = table.includes('.') ? table.split(/\.(?=[^.]+$)/) : ['raw', table];
  return [
    '# models/sources.yml — thresholds from observed lag, not round numbers',
    'sources:',
    `  - name: ${schema}`,
    '    tables:',
    `      - name: ${name}`,
    `        loaded_at_field: ${tsCol}`,
    '        freshness:',
    `          warn_after: {count: ${w.count}, period: ${w.period}}`,
    `          error_after: {count: ${e.count}, period: ${e.period}}`,
  ].join('\n');
}

export function sodaFreshnessYaml(table, tsCol, errorMinutes) {
  const dur = errorMinutes % 1440 === 0 ? `${errorMinutes / 1440}d`
    : errorMinutes % 60 === 0 ? `${errorMinutes / 60}h` : `${errorMinutes}m`;
  return [
    `checks for ${table}:`,
    `  - freshness(${tsCol}) < ${dur}`,
  ].join('\n');
}
