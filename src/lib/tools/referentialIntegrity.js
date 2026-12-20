// Referential integrity checker (T3 · F8): two pasted CSVs + key columns
// -> orphan keys in both directions + anti-join SQL. Client-side only.
// Cap is stated, not silent: parsing stops at MAX_ROWS data rows per side.
export const MAX_ROWS = 50000;
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function parseCsv(text) {
  const rows = []; let row = []; let field = ''; let inQuotes = false;
  const s = String(text || '');
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"' && s[i + 1] === '"') { field += '"'; i += 1; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"' && field === '') inQuotes = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i += 1;
      row.push(field); field = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  if (inQuotes) return { errors: ['Unterminated quoted field — check for a missing closing quote.'] };
  row.push(field);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  if (!rows.length) return { errors: ['CSV is empty — paste a header row plus data rows.'] };
  const headers = rows[0].map((h) => h.trim());
  const data = rows.slice(1);
  return { errors: [], headers, rows: data.slice(0, MAX_ROWS), truncated: data.length > MAX_ROWS, totalRows: data.length };
}

export function checkReferentialIntegrity(v = {}) {
  const errors = [];
  const parentTable = String(v.parentTable || 'parent').trim();
  const childTable = String(v.childTable || 'child').trim();
  const parentKey = String(v.parentKey || '').trim();
  const childKey = String(v.childKey || '').trim();
  for (const [label, val] of [['Parent table', parentTable], ['Child table', childTable], ['Parent key column', parentKey], ['Child key column', childKey]]) {
    if (!IDENT.test(val)) errors.push(`${label} must be a plain identifier (letters, numbers, underscore).`);
  }
  const parent = parseCsv(v.parentCsv); const child = parseCsv(v.childCsv);
  if (parent.errors?.length) errors.push(...parent.errors.map((e) => `Parent CSV: ${e}`));
  if (child.errors?.length) errors.push(...child.errors.map((e) => `Child CSV: ${e}`));
  if (errors.length) return { errors };
  const pi = parent.headers.indexOf(parentKey); const ci = child.headers.indexOf(childKey);
  if (pi < 0) errors.push(`Parent CSV has no "${parentKey}" column (headers: ${parent.headers.join(', ')}).`);
  if (ci < 0) errors.push(`Child CSV has no "${childKey}" column (headers: ${child.headers.join(', ')}).`);
  if (errors.length) return { errors };

  const keyOf = (row, idx) => { const k = (row[idx] ?? '').trim(); return k === '' || /^null$/i.test(k) ? null : k; };
  const parentKeys = new Map(); let parentNulls = 0;
  for (const r of parent.rows) { const k = keyOf(r, pi); if (k == null) parentNulls += 1; else parentKeys.set(k, (parentKeys.get(k) || 0) + 1); }
  const childKeys = new Map(); let childNulls = 0; let orphanRows = 0;
  for (const r of child.rows) {
    const k = keyOf(r, ci);
    if (k == null) { childNulls += 1; continue; }
    childKeys.set(k, (childKeys.get(k) || 0) + 1);
    if (!parentKeys.has(k)) orphanRows += 1;
  }
  const orphanKeys = [...childKeys.keys()].filter((k) => !parentKeys.has(k)).sort();
  const unreferencedKeys = [...parentKeys.keys()].filter((k) => !childKeys.has(k)).sort();
  const duplicateParentKeys = [...parentKeys.entries()].filter(([, n]) => n > 1).map(([k]) => k).sort();
  const sql = [
    '-- Orphan child rows (foreign key with no parent):',
    `SELECT c.* FROM ${childTable} c`,
    `LEFT JOIN ${parentTable} p ON p.${parentKey} = c.${childKey}`,
    `WHERE c.${childKey} IS NOT NULL AND p.${parentKey} IS NULL;`,
    '',
    '-- Unreferenced parent rows (no child points at them):',
    `SELECT p.* FROM ${parentTable} p`,
    `LEFT JOIN ${childTable} c ON c.${childKey} = p.${parentKey}`,
    `WHERE c.${childKey} IS NULL;`,
    '',
    '-- dbt equivalent: relationships test on the child model,',
    `--   column: ${childKey}, to: ref('${parentTable}'), field: ${parentKey}`,
  ].join('\n');
  const verdict = orphanKeys.length === 0
    ? `No orphans: every non-null ${childKey} in the child exists in the parent. ${unreferencedKeys.length} parent key(s) are unreferenced, which is usually fine for dimensions.`
    : `${orphanRows} child row(s) reference ${orphanKeys.length} key(s) missing from the parent — those rows will drop out of inner joins and inflate left-join nulls. Fix the parent load, the child keys, or quarantine the orphans before publishing.`;
  return {
    errors: [], parentRows: parent.rows.length, childRows: child.rows.length,
    truncated: Boolean(parent.truncated || child.truncated),
    distinctParentKeys: parentKeys.size, distinctChildKeys: childKeys.size,
    parentNulls, childNulls, orphanRows, orphanKeys, orphanSample: orphanKeys.slice(0, 20),
    unreferencedKeys, unreferencedSample: unreferencedKeys.slice(0, 20),
    duplicateParentKeys, sql, verdict,
  };
}
