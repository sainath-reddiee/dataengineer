// Recursive CTE generator for hierarchies (org chart, BOM, category
// tree). Pure, no I/O. Includes depth, path and a cycle guard — the
// three things hand-written recursive CTEs usually forget until
// production data contains a loop.

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/;

export function generateRecursiveCte(input = {}) {
  const errors = [];
  const warnings = [];
  const dialect = ['snowflake', 'postgres', 'bigquery', 'duckdb'].includes(input.dialect) ? input.dialect : 'snowflake';
  const table = String(input.table ?? '').trim();
  const idCol = String(input.idCol ?? 'id').trim();
  const parentCol = String(input.parentCol ?? 'parent_id').trim();
  const labelCol = String(input.labelCol ?? 'name').trim();
  const rootCondition = String(input.rootCondition ?? '').trim() || `${parentCol} IS NULL`;
  const maxDepth = Math.max(1, Math.min(1000, Math.round(Number(input.maxDepth) || 50)));
  const extraCols = String(input.extraCols ?? '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  if (!IDENT.test(table)) errors.push('Table must be a plain identifier (schema.table is fine).');
  [idCol, parentCol, labelCol, ...extraCols].forEach((c) => { if (!IDENT.test(c)) errors.push(`Column "${c}" is not a plain identifier.`); });
  if (idCol === parentCol) errors.push('ID and parent columns must differ.');
  if (/;|--|\/\*/.test(rootCondition)) errors.push('Root condition must be a single predicate (no semicolons or comments).');
  if (errors.length) return { errors, warnings };

  const cast = dialect === 'bigquery' ? 'STRING' : 'VARCHAR';
  const concat = (parts) => dialect === 'bigquery' ? `CONCAT(${parts.join(', ')})` : parts.join(' || ');
  const cycleCheck = dialect === 'postgres' || dialect === 'duckdb'
    ? `POSITION('/' || CAST(c.${idCol} AS ${cast}) || '/' IN h.path) = 0`
    : dialect === 'bigquery'
      ? `INSTR(h.path, CONCAT('/', CAST(c.${idCol} AS STRING), '/')) = 0`
      : `POSITION('/' || CAST(c.${idCol} AS VARCHAR) || '/' IN h.path) = 0`;
  const recursiveKw = dialect === 'snowflake' ? '' : 'RECURSIVE ';
  const extras = extraCols.length ? `, ${extraCols.map((c) => `c.${c}`).join(', ')}` : '';
  const extrasAnchor = extraCols.length ? `, ${extraCols.join(', ')}` : '';

  const sql = `WITH ${recursiveKw}hierarchy AS (
  -- Anchor: roots
  SELECT
    ${idCol},
    ${parentCol},
    ${labelCol},
    0 AS depth,
    ${concat([`'/'`, `CAST(${idCol} AS ${cast})`, `'/'`])} AS path,
    CAST(${labelCol} AS ${cast}) AS path_labels${extrasAnchor}
  FROM ${table}
  WHERE ${rootCondition}

  UNION ALL

  -- Recursive step: children of the previous level
  SELECT
    c.${idCol},
    c.${parentCol},
    c.${labelCol},
    h.depth + 1,
    ${concat(['h.path', `CAST(c.${idCol} AS ${cast})`, `'/'`])},
    ${concat(['h.path_labels', `' > '`, `CAST(c.${labelCol} AS ${cast})`])}${extras}
  FROM ${table} c
  JOIN hierarchy h ON c.${parentCol} = h.${idCol}
  WHERE h.depth < ${maxDepth}
    AND ${cycleCheck}  -- cycle guard: never revisit a node on this path
)
SELECT *
FROM hierarchy
ORDER BY path;`;

  warnings.push(`Depth is capped at ${maxDepth} and the path check stops cycles, but both hide bad data quietly — run the cycle-check query below once against real data.`);
  const cycleSql = `-- Nodes whose parent chain loops (should return 0 rows on clean data)
WITH ${recursiveKw}walk AS (
  SELECT ${idCol} AS start_id, ${parentCol} AS next_id, 1 AS steps
  FROM ${table}
  UNION ALL
  SELECT w.start_id, t.${parentCol}, w.steps + 1
  FROM walk w JOIN ${table} t ON t.${idCol} = w.next_id
  WHERE w.next_id IS NOT NULL AND w.steps < ${maxDepth}
)
SELECT start_id FROM walk WHERE next_id = start_id;`;
  const orphanSql = `-- Orphans: parent_id pointing at a row that does not exist
SELECT c.*
FROM ${table} c
LEFT JOIN ${table} p ON p.${idCol} = c.${parentCol}
WHERE c.${parentCol} IS NOT NULL AND p.${idCol} IS NULL;`;
  const connectBy = dialect === 'snowflake'
    ? `-- Snowflake also supports CONNECT BY (Oracle-compatible):
SELECT ${idCol}, ${parentCol}, ${labelCol}, LEVEL - 1 AS depth,
       SYS_CONNECT_BY_PATH(${labelCol}, ' > ') AS path_labels
FROM ${table}
START WITH ${rootCondition}
CONNECT BY PRIOR ${idCol} = ${parentCol}
ORDER SIBLINGS BY ${labelCol};`
    : null;
  return { errors, warnings, sql, cycleSql, orphanSql, connectBy, maxDepth };
}
