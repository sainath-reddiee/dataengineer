// NDJSON <-> JSON array / CSV converter with bad-line quarantine report.
// Client-side; nested values flatten to dot-paths for CSV (arrays as JSON text).
export function parseNdjson(text) {
  const rows = []; const bad = [];
  String(text || '').split('\n').forEach((line, i) => {
    const s = line.trim(); if (!s) return;
    try { rows.push({ line: i + 1, value: JSON.parse(s) }); }
    catch (e) { bad.push({ line: i + 1, error: e.message, preview: s.slice(0, 120) }); }
  });
  return { rows, bad };
}
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  const s = String(text || '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  if (!rows.length) return { records: [], errors: ['No CSV rows found.'] };
  const [header, ...body] = rows;
  const errors = [];
  const records = body.map((r, i) => {
    if (r.length !== header.length) errors.push(`CSV row ${i + 2}: ${r.length} fields vs ${header.length} header columns (padded/truncated)`);
    return Object.fromEntries(header.map((h, j) => [h, coerce(r[j] ?? '')]));
  });
  return { records, errors, header };
}
const coerce = (s) => s === '' ? null : s === 'true' ? true : s === 'false' ? false
  : /^-?(0|[1-9]\d*)$/.test(s) ? parseInt(s, 10)
  : /^-?(\d+\.\d*|\.\d+)([eE][+-]?\d+)?$/.test(s) ? parseFloat(s) : s;

export function flattenRow(v, prefix = '', out = {}) {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const entries = Object.entries(v);
    if (!entries.length && prefix) out[prefix] = '{}';
    for (const [k, x] of entries) flattenRow(x, prefix ? `${prefix}.${k}` : k, out);
  } else out[prefix || 'value'] = Array.isArray(v) ? JSON.stringify(v) : v;
  return out;
}
const csvCell = (v) => v === null || v === undefined ? ''
  : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
export function toCsv(records, flatten = true) {
  const flat = records.map((r) => flatten ? flattenRow(r) : r);
  const cols = [...new Set(flat.flatMap((r) => Object.keys(r)))];
  const lines = [cols.map(csvCell).join(','),
    ...flat.map((r) => cols.map((c) => csvCell(r[c])).join(','))];
  return { csv: lines.join('\n') + '\n', columns: cols };
}
function typeStats(records) {
  const stats = {};
  for (const r of records) for (const [k, v] of Object.entries(flattenRow(r))) {
    stats[k] = stats[k] || { types: new Set(), nulls: 0, seen: 0 };
    stats[k].seen++;
    if (v === null || v === undefined) stats[k].nulls++;
    else stats[k].types.add(Array.isArray(v) ? 'array' : typeof v);
  }
  return Object.entries(stats).map(([col, s]) => ({ col, types: [...s.types].join('|') || 'null',
    nullPct: Math.round(1000 * s.nulls / Math.max(1, records.length)) / 10,
    presentPct: Math.round(1000 * s.seen / Math.max(1, records.length)) / 10 }));
}

export function convertNdjson(v) {
  const mode = v.mode || 'ndjson-to-csv';
  const text = String(v.input || '');
  if (!text.trim()) return { errors: ['Paste NDJSON, a JSON array, or CSV — depending on the direction chosen.'] };
  let records = []; let bad = []; const warnings = [];
  if (mode.startsWith('ndjson')) {
    const p = parseNdjson(text);
    records = p.rows.map((r) => r.value); bad = p.bad;
    if (!records.length) return { errors: ['No valid NDJSON lines.', ...bad.slice(0, 5).map((b) => `Line ${b.line}: ${b.error}`)], bad };
  } else if (mode.startsWith('json')) {
    try { const parsed = JSON.parse(text); records = Array.isArray(parsed) ? parsed : [parsed]; }
    catch (e) { return { errors: [`JSON array did not parse: ${e.message}. If each line is its own object, pick an NDJSON direction instead.`] }; }
  } else { // csv-to-ndjson
    const p = parseCsv(text);
    if (p.errors.length && !p.records.length) return { errors: p.errors };
    records = p.records; warnings.push(...p.errors);
  }
  if (bad.length) warnings.push(`${bad.length} bad line(s) quarantined — listed below with line numbers, excluded from output. That report is the point: fix or dead-letter them, do not silently drop.`);
  const nonObjects = records.filter((r) => !r || typeof r !== 'object' || Array.isArray(r)).length;
  if (nonObjects && mode.endsWith('csv')) warnings.push(`${nonObjects} record(s) are not objects — they land in a single "value" column.`);
  let output, filename, columns = [];
  if (mode.endsWith('csv')) { const r = toCsv(records, v.flatten !== 'off'); output = r.csv; columns = r.columns; filename = 'converted.csv'; }
  else if (mode.endsWith('ndjson')) { output = records.map((r) => JSON.stringify(r)).join('\n') + '\n'; filename = 'converted.ndjson'; }
  else { output = JSON.stringify(records, null, 2); filename = 'converted.json'; }
  return { errors: [], warnings, bad, output, filename, columns,
    count: records.length, stats: typeStats(records) };
}
