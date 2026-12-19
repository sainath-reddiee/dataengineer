// src/lib/jsonFlatten.js
// Nested JSON -> flat rows + warehouse SQL (Snowflake FLATTEN, BigQuery
// UNNEST). The honest part: array explosion is quantified from the actual
// sample (rows in -> rows out, worst record), because flattening two
// sibling arrays multiplies rows and that is the bug that pages people.

export const MAX_JSON_CHARS = 500000; // ~500 KB pasted sample
export const MAX_FLAT_ROWS = 10000;
export const MAX_DEPTH = 12;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
export const pathKey = (path) => path.join('_').replace(/[^A-Za-z0-9_]/g, '_').toLowerCase();

/** Walk records and catalogue every path: kind, presence, array lengths. */
export function analyzeJson(records) {
  const paths = new Map();
  const note = (path, kind, len) => {
    const key = path.join('.');
    if (!paths.has(key)) paths.set(key, { path, key, kinds: new Set(), count: 0, maxLen: 0, totalLen: 0, arrayCount: 0 });
    const p = paths.get(key);
    p.kinds.add(kind);
    p.count += 1;
    if (kind === 'array') { p.maxLen = Math.max(p.maxLen, len); p.totalLen += len; p.arrayCount += 1; }
  };
  const walk = (value, path, depth) => {
    if (depth > MAX_DEPTH) { note(path, 'too-deep'); return; }
    if (Array.isArray(value)) {
      note(path, 'array', value.length);
      for (const el of value) walk(el, path, depth + 1);
    } else if (isObj(value)) {
      if (path.length) note(path, 'object');
      for (const [k, v] of Object.entries(value)) walk(v, [...path, k], depth + 1);
    } else {
      note(path, value === null ? 'null' : typeof value);
    }
  };
  for (const r of records) walk(r, [], 0);
  return [...paths.values()].map((p) => ({
    ...p,
    kinds: [...p.kinds],
    avgLen: p.arrayCount ? p.totalLen / p.arrayCount : 0,
    isArray: p.kinds.has('array'),
    isObject: p.kinds.has('object'),
    isLeaf: !p.kinds.has('array') && !p.kinds.has('object'),
  }));
}

/**
 * Flatten records. Objects become dotted columns; each array path in
 * `explodeArrays` (array of dotted keys) multiplies rows. Arrays not
 * exploded are kept as JSON text in one column. Returns
 * { columns, rows, stats, truncated }.
 */
export function flattenRecords(records, explodeArrays = []) {
  const explode = new Set(explodeArrays);
  const columns = [];
  const seenCol = new Set();
  const rows = [];
  let truncated = false;
  let worstRecord = { index: -1, rows: 0 };

  const addCol = (key) => { if (!seenCol.has(key)) { seenCol.add(key); columns.push(key); } };

  const expand = (value, path, acc, out) => {
    if (out.length > MAX_FLAT_ROWS) return;
    if (isObj(value)) {
      const entries = Object.entries(value);
      if (!entries.length) { out.push({ ...acc }); return; }
      let current = [acc];
      for (const [k, v] of entries) {
        const next = [];
        for (const row of current) expand(v, [...path, k], row, next);
        current = next;
        if (current.length > MAX_FLAT_ROWS) break;
      }
      out.push(...current);
      return;
    }
    if (Array.isArray(value)) {
      const key = path.join('.');
      if (!explode.has(key)) {
        addCol(pathKey(path));
        out.push({ ...acc, [pathKey(path)]: JSON.stringify(value) });
        return;
      }
      if (!value.length) {
        // Keep the parent row (LEFT JOIN semantics) but mark it: in SQL this
        // is OUTER => TRUE / LEFT JOIN UNNEST, and it changes row counts.
        out.push({ ...acc, __empty_array: key });
        return;
      }
      for (const el of value) {
        if (isObj(el) || Array.isArray(el)) expand(el, path, acc, out);
        else { addCol(pathKey(path)); out.push({ ...acc, [pathKey(path)]: el }); }
      }
      return;
    }
    addCol(pathKey(path));
    out.push({ ...acc, [pathKey(path)]: value });
  };

  records.forEach((record, idx) => {
    const out = [];
    expand(record, [], {}, out);
    if (out.length > worstRecord.rows) worstRecord = { index: idx, rows: out.length };
    for (const r of out) {
      if (rows.length >= MAX_FLAT_ROWS) { truncated = true; break; }
      rows.push(r);
    }
  });
  if (columns.length && rows.some((r) => r.__empty_array)) addCol('__empty_array');
  return {
    columns, rows, truncated,
    stats: {
      inputRows: records.length,
      outputRows: rows.length,
      multiplier: records.length ? rows.length / records.length : 0,
      worstRecord,
    },
  };
}

/** Parse pasted JSON into records with explicit error states. */
export function parseJsonRecords(input) {
  const text = String(input || '');
  if (!text.trim()) return { records: [], error: 'Paste a JSON object, an array of objects, or newline-delimited JSON.' };
  if (text.length > MAX_JSON_CHARS) {
    return { records: [], error: `Input is ${text.length.toLocaleString()} characters; the cap is ${MAX_JSON_CHARS.toLocaleString()} (~500 KB). Paste a representative sample, not the whole file.` };
  }
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      if (!parsed.length) return { records: [], error: 'The array is empty — nothing to flatten.' };
      if (!parsed.every(isObj)) return { records: [], error: 'Array elements must be JSON objects to flatten into rows.' };
      return { records: parsed, error: null };
    }
    if (isObj(parsed)) return { records: [parsed], error: null };
    return { records: [], error: 'Input must be a JSON object or an array of objects.' };
  } catch (firstError) {
    // NDJSON fallback: one object per line.
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length > 1) {
      try {
        const records = lines.map((l) => JSON.parse(l));
        if (records.every(isObj)) return { records, error: null, ndjson: true };
      } catch { /* fall through to the original error */ }
    }
    return { records: [], error: `Invalid JSON: ${firstError.message}` };
  }
}

const leafPaths = (analysis, explode) => analysis.filter((p) => p.isLeaf
  && !p.path.some((_, i) => {
    const prefix = p.path.slice(0, i + 1).join('.');
    const info = analysis.find((a) => a.key === prefix);
    return info && info.isArray && !explode.has(prefix);
  }));

/** Snowflake: LATERAL FLATTEN per exploded array, colon-path access. */
export function snowflakeFlattenSql(analysis, explodeArrays, table = 'raw_events', variantCol = 'payload') {
  const explode = new Set(explodeArrays);
  const leaves = leafPaths(analysis, explode);
  const aliasFor = (key) => `f_${pathKey(key.split('.'))}`;
  const select = leaves.map((p) => {
    // Deepest exploded ancestor determines the FLATTEN alias to read from.
    let alias = null; let rest = p.path;
    for (let i = p.path.length; i > 0; i -= 1) {
      const prefix = p.path.slice(0, i).join('.');
      if (explode.has(prefix)) { alias = aliasFor(prefix); rest = p.path.slice(i); break; }
    }
    const access = alias
      ? (rest.length ? `${alias}.value:${rest.join(':')}` : `${alias}.value`)
      : `${variantCol}:${p.path.join(':')}`;
    const cast = p.kinds.includes('number') ? '::NUMBER' : p.kinds.includes('boolean') ? '::BOOLEAN' : '::STRING';
    return `  ${access}${cast} AS ${pathKey(p.path)}`;
  });
  const joins = [...explode].map((key) => {
    const path = key.split('.');
    let input = `${variantCol}:${path.join(':')}`;
    for (let i = path.length - 1; i > 0; i -= 1) {
      const prefix = path.slice(0, i).join('.');
      if (explode.has(prefix)) { input = `${aliasFor(prefix)}.value:${path.slice(i).join(':')}`; break; }
    }
    return `, LATERAL FLATTEN(input => ${input}, OUTER => TRUE) ${aliasFor(key)}`;
  });
  return [
    '-- Snowflake: OUTER => TRUE keeps rows whose array is empty/missing',
    '-- (drop it and those parent rows disappear). Casts are inferred',
    '-- from the sample — tighten NUMBER precision before production.',
    'SELECT',
    select.join(',\n') || '  *',
    `FROM ${table}${joins.length ? `\n${joins.join('\n')}` : ''};`,
  ].join('\n');
}

/** BigQuery: LEFT JOIN UNNEST per exploded array (assumes ARRAY<STRUCT>). */
export function bigqueryUnnestSql(analysis, explodeArrays, table = 'project.dataset.raw_events') {
  const explode = new Set(explodeArrays);
  const leaves = leafPaths(analysis, explode);
  const aliasFor = (key) => pathKey(key.split('.'));
  const select = leaves.map((p) => {
    let expr = p.path.join('.');
    for (let i = p.path.length; i > 0; i -= 1) {
      const prefix = p.path.slice(0, i).join('.');
      if (explode.has(prefix)) {
        const rest = p.path.slice(i);
        expr = rest.length ? `${aliasFor(prefix)}.${rest.join('.')}` : aliasFor(prefix);
        break;
      }
    }
    return `  ${expr} AS ${pathKey(p.path)}`;
  });
  const joins = [...explode].map((key) => {
    const path = key.split('.');
    let source = path.join('.');
    for (let i = path.length - 1; i > 0; i -= 1) {
      const prefix = path.slice(0, i).join('.');
      if (explode.has(prefix)) { source = `${aliasFor(prefix)}.${path.slice(i).join('.')}`; break; }
    }
    return `LEFT JOIN UNNEST(${source}) AS ${aliasFor(key)}`;
  });
  return [
    '-- BigQuery: assumes the JSON was loaded as typed columns /',
    '-- ARRAY<STRUCT<...>>. For a JSON column use JSON_VALUE /',
    '-- JSON_QUERY_ARRAY + UNNEST instead. LEFT JOIN keeps parents',
    '-- with empty arrays; plain CROSS JOIN UNNEST drops them.',
    'SELECT',
    select.join(',\n') || '  *',
    `FROM \`${table}\`${joins.length ? `\n${joins.join('\n')}` : ''};`,
  ].join('\n');
}

export function rowsToCsv(columns, rows) {
  const esc = (v) => {
    if (v === null || v === undefined) return '';
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.join(','), ...rows.map((r) => columns.map((c) => esc(r[c])).join(','))].join('\n');
}
