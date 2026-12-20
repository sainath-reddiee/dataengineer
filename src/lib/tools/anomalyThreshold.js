// Anomaly threshold calculator (T4 · F10): pasted metric series -> mean/std,
// median/IQR and MAD bands, alert thresholds and a false-positive note.
// Statistics only — seasonality is the user's to handle, and said so.
const quantile = (sorted, q) => {
  const pos = (sorted.length - 1) * q; const base = Math.floor(pos); const rest = pos - base;
  return sorted[base + 1] != null ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base];
};
// Abramowitz-Stegun normal CDF approximation for the tail note.
function normalCdf(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
export function parseSeries(text) {
  const tokens = String(text || '').split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
  const values = []; const bad = [];
  for (const t of tokens) { const n = Number(t); if (Number.isFinite(n)) values.push(n); else bad.push(t); }
  return { values, bad };
}

export function computeAnomalyThreshold(v = {}) {
  const { values, bad } = parseSeries(v.series);
  const z = Number(v.zThreshold ?? 3); const k = Number(v.iqrMultiplier ?? 1.5);
  const errors = [];
  if (bad.length) errors.push(`Could not parse as numbers: ${bad.slice(0, 5).join(', ')}. Paste one number per line or comma-separated.`);
  if (values.length < 5) errors.push(`Need at least 5 observations to set a threshold (got ${values.length}); 20+ is far more honest.`);
  if (!(z > 0)) errors.push('Z threshold must be above zero.');
  if (!(k > 0)) errors.push('IQR multiplier must be above zero.');
  if (errors.length) return { errors };

  const n = values.length;
  const mean = values.reduce((s, x) => s + x, 0) / n;
  const variancePop = values.reduce((s, x) => s + (x - mean) ** 2, 0) / n;
  const stdPop = Math.sqrt(variancePop);
  const stdSample = n > 1 ? Math.sqrt(variancePop * n / (n - 1)) : 0;
  const sorted = [...values].sort((a, b) => a - b);
  const median = quantile(sorted, 0.5); const q1 = quantile(sorted, 0.25); const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const mad = quantile(values.map((x) => Math.abs(x - median)).sort((a, b) => a - b), 0.5);
  const robustStd = 1.4826 * mad;
  const bands = {
    zLow: mean - z * stdPop, zHigh: mean + z * stdPop,
    iqrLow: q1 - k * iqr, iqrHigh: q3 + k * iqr,
    robustLow: median - z * robustStd, robustHigh: median + z * robustStd,
  };
  const outliers = values.map((value, i) => ({ index: i + 1, value, zScore: stdPop > 0 ? (value - mean) / stdPop : 0 }))
    .filter((o) => Math.abs(o.zScore) >= z || o.value < bands.iqrLow || o.value > bands.iqrHigh);
  const tailPct = (1 - normalCdf(z)) * 100;
  const skewed = stdPop > 0 && Math.abs(mean - median) > 0.5 * stdPop;
  const verdict = stdPop === 0
    ? 'The series is constant — any change at all is the anomaly. Alert on "not equal to the constant", not on a statistical band.'
    : skewed
      ? `Mean and median disagree, so the series is skewed or already contains outliers: prefer the robust (median/MAD) band ${bands.robustLow.toFixed(2)} to ${bands.robustHigh.toFixed(2)} over the z-score band, or one bad day inflates the standard deviation and hides the next one.`
      : `A z=${z} band (${bands.zLow.toFixed(2)} to ${bands.zHigh.toFixed(2)}) would false-alarm on roughly ${tailPct.toFixed(2)}% of normal observations per side. If the metric has weekly seasonality, threshold each weekday separately — a single band will page every Monday or sleep through every Sunday.`;
  return {
    errors: [], n, mean, stdPop, stdSample, median, q1, q3, iqr, mad, robustStd,
    min: sorted[0], max: sorted[n - 1], bands, outliers, tailPct, skewed, verdict,
    recommended: { warnLow: bands.robustLow, warnHigh: bands.robustHigh, alertLow: bands.zLow, alertHigh: bands.zHigh },
  };
}
