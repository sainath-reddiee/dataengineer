// F4: CSV/JSON data profiler core. Pure functions over { headers, rows }
// from csvParse.js — per-column null %, distinct count, type guess with
// confidence, numeric/date range, top values, and data-quality verdicts
// (PK candidate, constant column, high-null, ID-like). Runs entirely in
// the browser; the page states the row cap and that nothing is uploaded.

export const NULL_TOKENS = new Set(['', 'null', '\\n', 'na', 'n/a', 'none', 'nil', '-']);
export const isNullCell = (v) => NULL_TOKENS.has(String(v ?? '').trim().toLowerCase());

const INT_RE = /^[+-]?(0|[1-9]\d*)$/; // leading zeros (0123) stay strings: zip codes, SKUs
const DECIMAL_RE = /^[+-]?(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)$|^[+-]?(\d+\.\d+|\.\d+)$/;
const BOOL_RE = /^(true|false|yes|no)$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TS_RE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function classifyCell(v) {
  const s = String(v).trim();
  if (INT_RE.test(s)) return 'integer';
  if (DECIMAL_RE.test(s)) return 'decimal';
  if (BOOL_RE.test(s)) return 'boolean';
  if (DATE_RE.test(s) && !Number.isNaN(Date.parse(s))) return 'date';
  if (TS_RE.test(s) && !Number.isNaN(Date.parse(s.replace(' ', 'T')))) return 'timestamp';
  if (UUID_RE.test(s)) return 'uuid';
  return 'string';
}

// Dominant type wins only if it covers >= 90% of non-null values; integer
// values inside a decimal column count as decimal (widening, not mixing).
function guessType(counts, nonNull) {
  if (!nonNull) return { type: 'empty', confidence: 0 };
  const merged = { ...counts };
  if (merged.decimal && merged.integer) {
    merged.decimal += merged.integer;
    delete merged.integer;
  }
  if (merged.timestamp && merged.date) {
    merged.timestamp += merged.date;
    delete merged.date;
  }
  const [type, n] = Object.entries(merged).sort((a, b) => b[1] - a[1])[0];
  const confidence = n / nonNull;
  if (type !== 'string' && confidence < 0.9) return { type: 'string (mixed)', confidence };
  return { type, confidence };
}

const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

export function profileColumn(name, values) {
  const total = values.length;
  let nullCount = 0;
  const counts = new Map(); // value -> frequency (non-null)
  const typeCounts = {};
  const numbers = [];
  let minDate = null;
  let maxDate = null;
  let maxLen = 0;
  for (const raw of values) {
    if (isNullCell(raw)) { nullCount += 1; continue; }
    const v = String(raw).trim();
    counts.set(v, (counts.get(v) || 0) + 1);
    const t = classifyCell(v);
    typeCounts[t] = (typeCounts[t] || 0) + 1;
    if (t === 'integer' || t === 'decimal') numbers.push(Number(v));
    if (t === 'date' || t === 'timestamp') {
      if (minDate === null || v < minDate) minDate = v;
      if (maxDate === null || v > maxDate) maxDate = v;
    }
    if (v.length > maxLen) maxLen = v.length;
  }
  const nonNull = total - nullCount;
  const distinct = counts.size;
  const { type, confidence } = guessType(typeCounts, nonNull);
  const topValues = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, 5)
    .map(([value, count]) => ({ value, count, pct: total ? round((count / total) * 100, 1) : 0 }));

  let numeric = null;
  if (numbers.length && (type === 'integer' || type === 'decimal')) {
    const sorted = [...numbers].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    numeric = {
      min: sorted[0],
      max: sorted[sorted.length - 1],
      mean: round(numbers.reduce((s, n) => s + n, 0) / numbers.length, 4),
      median: round(median, 4),
    };
  }

  const nullPct = total ? round((nullCount / total) * 100, 1) : 0;
  const verdicts = [];
  if (total > 0 && distinct === total && nullCount === 0) {
    verdicts.push({ kind: 'pk-candidate', label: 'PK candidate — unique and never null in this sample' });
  } else if (total > 0 && distinct === nonNull && nonNull > 0 && nullCount > 0) {
    verdicts.push({ kind: 'unique-with-nulls', label: `Unique where present, but ${nullPct}% null — not a key until nulls are explained` });
  }
  if (distinct === 1 && nonNull > 0) {
    verdicts.push({ kind: 'constant', label: `Constant column — every row is "${topValues[0].value}"` });
  } else if (topValues.length && topValues[0].pct >= 95 && distinct > 1) {
    verdicts.push({ kind: 'near-constant', label: `Near-constant — "${topValues[0].value}" is ${topValues[0].pct}% of rows` });
  }
  if (nullPct >= 50 && total > 0) {
    verdicts.push({ kind: 'high-null', label: `High null rate (${nullPct}%) — check whether this field is optional or the feed is broken` });
  }
  if (distinct === 0 && total > 0) {
    verdicts.push({ kind: 'all-null', label: 'All null in this sample — dead column or broken extraction' });
  }
  if (type === 'string (mixed)') {
    verdicts.push({ kind: 'mixed-type', label: 'Mixed types — values do not agree on one type; expect cast failures on load' });
  }
  if (/(^|_)(id|key|uuid|guid)$/i.test(name) && distinct > 0 && distinct < nonNull) {
    verdicts.push({ kind: 'id-not-unique', label: 'Named like an ID but not unique — duplicates present (try the Dedupe Key Analyser)' });
  }

  return {
    name, total, nullCount, nullPct, distinct,
    distinctPct: total ? round((distinct / total) * 100, 1) : 0,
    type, typeConfidence: round(confidence * 100, 1),
    numeric, minDate, maxDate, maxLength: maxLen, topValues, verdicts,
  };
}

export function profileTable(headers, rows) {
  const columns = headers.map((h, i) => profileColumn(h, rows.map((r) => r[i] ?? '')));
  const seenRows = new Set();
  let duplicateRows = 0;
  for (const r of rows) {
    const key = r.join('\u0001');
    if (seenRows.has(key)) duplicateRows += 1;
    else seenRows.add(key);
  }
  const pkCandidates = columns.filter((c) => c.verdicts.some((v) => v.kind === 'pk-candidate')).map((c) => c.name);
  return {
    rowCount: rows.length,
    columnCount: headers.length,
    duplicateRows,
    pkCandidates,
    columns,
  };
}

// Suggested warehouse type per guessed type — a starting point, labelled as
// inferred from the sample, never a guarantee about unseen rows.
export const SUGGESTED_SQL_TYPE = {
  integer: 'BIGINT',
  decimal: 'DOUBLE',
  boolean: 'BOOLEAN',
  date: 'DATE',
  timestamp: 'TIMESTAMP',
  uuid: 'VARCHAR(36)',
  string: 'VARCHAR',
  'string (mixed)': 'VARCHAR',
  empty: 'VARCHAR',
};

export function profileCsvExport(profile) {
  const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const lines = ['column,type,type_confidence_pct,null_pct,distinct,distinct_pct,min,max,mean,median,top_value,top_value_pct,verdicts'];
  for (const c of profile.columns) {
    lines.push([
      c.name, c.type, c.typeConfidence, c.nullPct, c.distinct, c.distinctPct,
      c.numeric?.min ?? c.minDate ?? '', c.numeric?.max ?? c.maxDate ?? '',
      c.numeric?.mean ?? '', c.numeric?.median ?? '',
      c.topValues[0]?.value ?? '', c.topValues[0]?.pct ?? '',
      c.verdicts.map((v) => v.kind).join('; '),
    ].map(esc).join(','));
  }
  return lines.join('\n');
}

export const PROFILER_EXAMPLE = `order_id,customer_id,status,amount,ordered_at,region,notes
1001,501,shipped,129.99,2026-12-01T09:14:00Z,IN-South,
1002,502,shipped,59.50,2026-12-01T10:02:00Z,IN-South,first order
1003,501,pending,129.99,2026-12-02T08:41:00Z,IN-South,
1004,503,cancelled,0.00,2026-12-02T11:20:00Z,IN-North,duplicate payment
1005,504,shipped,249.00,2026-12-03T07:05:00Z,IN-South,
1006,,shipped,19.99,2026-12-03T09:30:00Z,IN-South,guest checkout
1007,505,refunded,-59.50,2026-12-04T13:12:00Z,IN-West,
1008,506,shipped,89.00,2026-12-04T15:44:00Z,IN-South,`;
