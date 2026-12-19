// F6: Dedupe key analyser. Paste/drop CSV, pick the grain columns, see the
// duplicate groups actually present in the sample, and get the keep-latest
// SQL that fixes them per dialect — QUALIFY ROW_NUMBER where the warehouse
// supports it (Snowflake, BigQuery, DuckDB), a ranked subquery where it
// does not (PostgreSQL, Redshift). NULL keys are counted separately because
// SQL uniqueness and GROUP BY treat them differently, and silently merging
// them is how dedupe jobs delete legitimate rows.
import { isNullCell } from './dataProfiler.js';

export const DEDUPE_DIALECTS = {
  snowflake: { label: 'Snowflake', quote: (c) => `"${c}"`, qualify: true },
  bigquery: { label: 'BigQuery', quote: (c) => `\`${c}\``, qualify: true },
  duckdb: { label: 'DuckDB', quote: (c) => `"${c}"`, qualify: true },
  postgres: { label: 'PostgreSQL', quote: (c) => `"${c}"`, qualify: false },
  redshift: { label: 'Redshift', quote: (c) => `"${c}"`, qualify: false },
};

const IDENT = /^[A-Za-z_][A-Za-z0-9_$]*(\.[A-Za-z_][A-Za-z0-9_$]*){0,2}$/;
const COL = /^[A-Za-z_][A-Za-z0-9_$]*$/;
const SEP = '\u0001';

export function analyseDuplicates(headers, rows, keyColumns, { sampleGroups = 20 } = {}) {
  const errors = [];
  const keys = (keyColumns || []).filter(Boolean);
  if (!headers.length) errors.push('No data loaded yet — paste CSV or drop a file.');
  if (!keys.length) errors.push('Pick at least one key column — the grain you believe should be unique.');
  const missing = keys.filter((k) => !headers.includes(k));
  if (missing.length) errors.push(`Key column(s) not in the data: ${missing.join(', ')}. Headers are: ${headers.join(', ')}.`);
  if (errors.length) return { errors };

  const keyIdx = keys.map((k) => headers.indexOf(k));
  const groups = new Map(); // key string -> { keyValues, rowIndexes }
  let nullKeyRows = 0;
  rows.forEach((row, idx) => {
    const keyValues = keyIdx.map((i) => String(row[i] ?? '').trim());
    if (keyValues.some((v) => isNullCell(v))) { nullKeyRows += 1; return; }
    const id = keyValues.join(SEP);
    if (!groups.has(id)) groups.set(id, { keyValues, rowIndexes: [] });
    groups.get(id).rowIndexes.push(idx);
  });

  const dupGroups = [...groups.values()]
    .filter((g) => g.rowIndexes.length > 1)
    .sort((a, b) => b.rowIndexes.length - a.rowIndexes.length);
  const excessRows = dupGroups.reduce((s, g) => s + g.rowIndexes.length - 1, 0);
  const rowsInDupGroups = dupGroups.reduce((s, g) => s + g.rowIndexes.length, 0);

  return {
    errors,
    keyColumns: keys,
    totalRows: rows.length,
    distinctKeys: groups.size,
    duplicateGroups: dupGroups.length,
    rowsInDupGroups,
    excessRows,
    nullKeyRows,
    isUnique: dupGroups.length === 0 && nullKeyRows === 0,
    sample: dupGroups.slice(0, sampleGroups).map((g) => ({
      keyValues: g.keyValues,
      count: g.rowIndexes.length,
      rows: g.rowIndexes.slice(0, 5).map((i) => rows[i]),
    })),
  };
}

export function generateDedupeSql({ table, keyColumns, orderColumn, direction = 'desc', dialect = 'snowflake', tieBreaker = '' }) {
  const errors = [];
  const d = DEDUPE_DIALECTS[dialect];
  if (!d) errors.push('Choose a SQL dialect.');
  const tbl = String(table || '').trim();
  if (!IDENT.test(tbl)) errors.push('Table must look like analytics.fct_orders (letters, digits, underscores, dots).');
  const keys = (keyColumns || []).map((k) => String(k).trim()).filter(Boolean);
  if (!keys.length) errors.push('Pick at least one key column.');
  for (const k of keys) if (!COL.test(k)) errors.push(`Key column "${k}" must be a single column name.`);
  const order = String(orderColumn || '').trim();
  if (!COL.test(order)) errors.push('Order column (the "latest" timestamp/sequence) must be a single column name — without it "keep latest" is arbitrary.');
  const tie = String(tieBreaker || '').trim();
  if (tie && !COL.test(tie)) errors.push('Tie-breaker must be a single column name.');
  if (keys.includes(order)) errors.push('The order column cannot also be a key column — within a key group it would be constant, so "latest" would be arbitrary.');
  if (!['desc', 'asc'].includes(direction)) errors.push('Direction must be desc (keep newest) or asc (keep earliest).');
  if (errors.length) return { errors };

  const q = d.quote;
  const partition = keys.map(q).join(', ');
  const dir = direction.toUpperCase();
  const orderBy = `${q(order)} ${dir} NULLS LAST${tie ? `, ${q(tie)} ${dir} NULLS LAST` : ''}`;
  const nullGuard = keys.map((k) => `${q(k)} IS NOT NULL`).join(' AND ');

  const keepLatest = d.qualify
    ? [
      `-- Keep the ${direction === 'desc' ? 'latest' : 'earliest'} row per (${keys.join(', ')}) — ${d.label}`,
      'SELECT *',
      `FROM ${tbl}`,
      `WHERE ${nullGuard}`,
      `QUALIFY ROW_NUMBER() OVER (PARTITION BY ${partition} ORDER BY ${orderBy}) = 1`,
    ].join('\n')
    : [
      `-- Keep the ${direction === 'desc' ? 'latest' : 'earliest'} row per (${keys.join(', ')}) — ${d.label} has no QUALIFY, so rank in a subquery`,
      'SELECT * FROM (',
      '  SELECT *,',
      `         ROW_NUMBER() OVER (PARTITION BY ${partition} ORDER BY ${orderBy}) AS _rn`,
      `  FROM ${tbl}`,
      `  WHERE ${nullGuard}`,
      ') ranked',
      'WHERE _rn = 1',
    ].join('\n');

  const duplicateAudit = [
    '-- Audit first: how many duplicate groups, and how many excess rows?',
    `SELECT ${partition}, COUNT(*) AS row_count`,
    `FROM ${tbl}`,
    `WHERE ${nullGuard}`,
    `GROUP BY ${partition}`,
    'HAVING COUNT(*) > 1',
    'ORDER BY row_count DESC',
  ].join('\n');

  const warnings = [
    'NULL-key rows are excluded by the WHERE guard, not deduplicated — decide separately whether they are legitimate (guest checkouts) or broken loads. Removing the guard would collapse all NULL keys into one row.',
  ];
  if (!tie) warnings.push(`No tie-breaker: rows sharing the same ${order} within a key group are picked arbitrarily. Add a sequence/ingest timestamp as tie-breaker for a deterministic result.`);
  if (direction === 'asc') warnings.push('Keeping the earliest row per key — correct for first-touch attribution, usually wrong for state tables. Double-check this is intentional.');

  return { errors, warnings, keepLatest, duplicateAudit };
}

export const DEDUPE_EXAMPLE = `order_id,customer_id,status,amount,updated_at
1001,501,placed,129.99,2026-12-01 09:14:00
1002,502,placed,59.50,2026-12-01 10:02:00
1001,501,shipped,129.99,2026-12-02 08:41:00
1003,503,placed,249.00,2026-12-02 11:20:00
1002,502,shipped,59.50,2026-12-03 07:05:00
1002,502,delivered,59.50,2026-12-04 13:12:00
,504,placed,19.99,2026-12-04 15:44:00
1004,505,placed,89.00,2026-12-05 09:00:00`;
