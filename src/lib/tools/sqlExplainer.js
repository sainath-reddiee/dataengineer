// SQL Query Explainer — clause breakdown, NOT an execution plan.
// Pure text analysis: splits top-level clauses, inventories tables /
// CTEs / functions, and flags shapes worth a second look. It cannot
// know row counts, statistics or what the optimiser will do, and it
// says so. No I/O.

const CLAUSES = ['WITH', 'SELECT', 'FROM', 'JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'FULL JOIN', 'INNER JOIN', 'CROSS JOIN', 'WHERE', 'GROUP BY', 'HAVING', 'QUALIFY', 'WINDOW', 'ORDER BY', 'LIMIT', 'OFFSET', 'UNION', 'UNION ALL', 'INTERSECT', 'EXCEPT', 'INSERT INTO', 'UPDATE', 'DELETE FROM', 'SET', 'VALUES', 'RETURNING'];

const CLAUSE_NOTES = {
  WITH: 'Defines named subqueries (CTEs) the main query can reference like tables. Read these first — they are the pipeline stages.',
  SELECT: 'The columns/expressions the query returns. Aliases defined here are usually not visible in WHERE (QUALIFY/GROUP BY rules vary by dialect).',
  FROM: 'The driving table(s). Everything else joins onto this.',
  JOIN: 'Combines rows from another table on a condition. Check the join keys for fan-out: joining on a non-unique key multiplies rows.',
  'LEFT JOIN': 'Keeps every left row; unmatched right columns come back NULL. A WHERE filter on the right table silently turns this into an inner join.',
  'RIGHT JOIN': 'Keeps every right row. Rare in practice — most teams rewrite as LEFT JOIN with tables swapped for readability.',
  'FULL JOIN': 'Keeps unmatched rows from both sides. Common in reconciliation; expect NULL keys on both sides.',
  'INNER JOIN': 'Keeps only rows matching on both sides.',
  'CROSS JOIN': 'Cartesian product: every left row paired with every right row. Intentional for date-spine × entity grids, a bug otherwise.',
  WHERE: 'Row filter applied before grouping. Filters on join keys and partition/cluster columns are where pruning happens.',
  'GROUP BY': 'Collapses rows to one per key combination; aggregates in SELECT are computed per group.',
  HAVING: 'Filter applied after grouping — the place to filter on aggregates like COUNT(*) > 1.',
  QUALIFY: 'Filters on window-function results (Snowflake/BigQuery/DuckDB) — the tidy way to keep row_number() = 1.',
  WINDOW: 'Named window definitions reused by OVER clauses.',
  'ORDER BY': 'Sorts the result. Without LIMIT it is presentation only; inside a subquery it usually does nothing.',
  LIMIT: 'Caps returned rows. Without ORDER BY, which rows you get is arbitrary.',
  OFFSET: 'Skips rows — fine for small paging, slow and unstable for deep pages; prefer keyset pagination.',
  UNION: 'Stacks result sets and removes duplicates (extra sort/hash). Use UNION ALL if duplicates cannot occur or do not matter.',
  'UNION ALL': 'Stacks result sets keeping duplicates. Column count and types must line up across branches.',
  INTERSECT: 'Rows present in both branches.',
  EXCEPT: 'Rows in the first branch absent from the second — a classic reconciliation/anti-join shape.',
  'INSERT INTO': 'Writes rows into a target table. Check the column list matches the SELECT positionally.',
  UPDATE: 'Modifies existing rows. No WHERE means every row — confirm that is intended.',
  'DELETE FROM': 'Deletes rows. No WHERE means the whole table.',
  SET: 'Column assignments for UPDATE.',
  VALUES: 'Literal row constructor.',
  RETURNING: 'Returns affected rows from a write (Postgres/DuckDB style).',
};

function maskStringsAndComments(sql) {
  return sql
    .replace(/--[^\n]*/g, (m) => ' '.repeat(m.length))
    .replace(/\/\*[\s\S]*?\*\//g, (m) => ' '.repeat(m.length))
    .replace(/'(?:[^']|'')*'/g, (m) => `'${' '.repeat(Math.max(0, m.length - 2))}'`);
}

export function explainSql(input = {}) {
  const errors = [];
  const raw = String(input.sql ?? '').trim();
  if (!raw) errors.push('Paste a SQL query to explain.');
  if (raw.length > 50000) errors.push('Query is over 50k characters — explain one statement at a time.');
  if (errors.length) return { errors };
  const masked = maskStringsAndComments(raw);

  // Split into top-level clauses (paren depth 0).
  const hits = [];
  const upper = masked.toUpperCase();
  let depth = 0;
  for (let i = 0; i < masked.length; i++) {
    const ch = masked[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (depth !== 0) continue;
    for (const c of CLAUSES) {
      if (upper.startsWith(c, i) && !/[A-Z0-9_]/.test(upper[i - 1] ?? ' ') && !/[A-Z0-9_]/.test(upper[i + c.length] ?? ' ')) {
        // Prefer longest clause (UNION ALL over UNION, LEFT JOIN over JOIN).
        if (!hits.length || hits[hits.length - 1].start !== i) hits.push({ clause: c, start: i });
        else if (c.length > hits[hits.length - 1].clause.length) hits[hits.length - 1].clause = c;
        break;
      }
    }
  }
  // JOIN hits at same position as e.g. LEFT JOIN already merged above;
  // also drop a JOIN immediately following LEFT/RIGHT etc. handled by
  // longest-match at the LEFT position plus the JOIN at its own offset:
  const cleaned = hits.filter((h, idx) => !(h.clause === 'JOIN' && idx > 0 && /^(LEFT|RIGHT|FULL|INNER|CROSS) JOIN$/.test(hits[idx - 1].clause) && h.start - hits[idx - 1].start <= 6));
  const clauses = cleaned.map((h, idx) => {
    const end = idx + 1 < cleaned.length ? cleaned[idx + 1].start : raw.length;
    const body = raw.slice(h.start + h.clause.length, end).trim().replace(/;$/, '').trim();
    return { clause: h.clause, body: body.length > 400 ? `${body.slice(0, 400)} …` : body, note: CLAUSE_NOTES[h.clause] ?? '' };
  });

  const ctes = [...masked.matchAll(/(?:\bWITH\b|,)\s*([A-Za-z_][\w]*)\s*(?:\([^)]*\))?\s+AS\s*\(/gi)].map((m) => m[1]);
  const tables = [...new Set([...masked.matchAll(/\b(?:FROM|JOIN|INTO|UPDATE)\s+([A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*){0,2})/gi)].map((m) => m[1]).filter((t) => !ctes.includes(t.split('.').pop())))];
  const functions = [...new Set([...masked.matchAll(/\b([A-Za-z_][\w]*)\s*\(/g)].map((m) => m[1].toUpperCase()).filter((f) => !['IN', 'VALUES', 'EXISTS', 'CASE'].includes(f)))];
  const subqueries = (masked.match(/\(\s*SELECT\b/gi) ?? []).length;
  const joins = (masked.match(/\bJOIN\b/gi) ?? []).length;
  const windows = (masked.match(/\bOVER\s*\(/gi) ?? []).length;
  const caseCount = (masked.match(/\bCASE\b/gi) ?? []).length;

  const flags = [];
  if (/\bSELECT\s+\*/i.test(masked)) flags.push('SELECT * — fine for exploration, brittle in a model: a new upstream column silently changes your output schema.');
  if (/\b(DELETE|UPDATE)\b/i.test(masked) && !/\bWHERE\b/i.test(masked)) flags.push('Write statement with no WHERE — this touches every row. Confirm that is deliberate.');
  if (/\bNOT\s+IN\s*\(\s*SELECT/i.test(masked)) flags.push('NOT IN with a subquery: one NULL in the subquery makes the whole predicate UNKNOWN and returns no rows. NOT EXISTS is the safe anti-join.');
  if (/\bUNION\b(?!\s+ALL)/i.test(masked)) flags.push('UNION (distinct) pays a dedupe sort/hash. If branches cannot overlap, UNION ALL is cheaper and clearer about intent.');
  if (/\bLIMIT\b/i.test(masked) && !/\bORDER\s+BY\b/i.test(masked)) flags.push('LIMIT without ORDER BY returns an arbitrary subset — fine for a peek, wrong for "latest N".');
  if (joins >= 5) flags.push(`${joins} joins — check each join key's uniqueness; one fan-out join quietly inflates every aggregate downstream.`);
  if (subqueries >= 3) flags.push(`${subqueries} subqueries — consider naming stages as CTEs so the next reader gets the pipeline shape for free.`);
  if (/\bLIKE\s+'%/i.test(raw)) flags.push("Leading-wildcard LIKE ('%…') cannot use most indexes/clustering pruning — expect a scan.");
  if (/\bWHERE\b[^;]*\b(LOWER|UPPER|DATE|CAST|TRIM)\s*\(/i.test(masked)) flags.push('Function wrapped around a column in WHERE — can defeat partition/cluster pruning; filter on the raw column with a range instead where possible.');
  if (!clauses.length) flags.push('No recognised top-level clauses — this may be DDL or a dialect construct this explainer does not split. The inventory below is still text-based.');

  const statementType = /^\s*(WITH|SELECT)\b/i.test(masked) ? 'read query' : /^\s*INSERT\b/i.test(masked) ? 'insert' : /^\s*UPDATE\b/i.test(masked) ? 'update' : /^\s*DELETE\b/i.test(masked) ? 'delete' : /^\s*(CREATE|ALTER|DROP)\b/i.test(masked) ? 'DDL' : 'statement';
  const summary = `This ${statementType} reads ${tables.length ? tables.join(', ') : 'no named tables'}${ctes.length ? ` via ${ctes.length} CTE(s): ${ctes.join(', ')}` : ''}, with ${joins} join(s), ${subqueries} subquer${subqueries === 1 ? 'y' : 'ies'} and ${windows} window function(s). Clause breakdown below — this is a reading aid, not an execution plan: it knows nothing about row counts or statistics.`;
  return { errors, clauses, ctes, tables, functions, subqueries, joins, windows, caseCount, flags, statementType, summary };
}
