// src/lib/tools/sqlSnowflakeT2.js
// Pure client-side logic for Batch T2 SQL + Snowflake tools (A4-A6, B4-B6).
// No DOM, no network. Every function returns { errors, warnings, ... }
// and never throws on user input. Heuristics and cost models are labelled
// as such in the returned copy; rates are editable example assumptions,
// never asserted list prices.

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_$]*(\.[A-Za-z_][A-Za-z0-9_$]*){0,2}$/;
export const isValidIdent = (name) => IDENT_RE.test(String(name || '').trim());

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
};
const splitList = (v) =>
  String(v || '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean);

// ---------------------------------------------------------------- A4 ----
// SQL Anti-Pattern Linter. Deliberately a documented heuristic ruleset
// over a comment/string-stripped copy of the SQL — not a full AST parse
// and not an execution plan. The page says so.

export function stripSqlNoise(sql) {
  // Blank out string literals, quoted identifiers and comments while
  // preserving length/newlines, so rules never fire inside them.
  const s = String(sql || '');
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    const next = s[i + 1] || '';
    if (c === '-' && next === '-') {
      while (i < s.length && s[i] !== '\n') { out += ' '; i += 1; }
    } else if (c === '/' && next === '*') {
      out += '  '; i += 2;
      while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) {
        out += s[i] === '\n' ? '\n' : ' '; i += 1;
      }
      if (i < s.length) { out += '  '; i += 2; }
    } else if (c === "'" || c === '"' || c === '`') {
      const quote = c;
      out += ' '; i += 1;
      while (i < s.length) {
        if (s[i] === quote && s[i + 1] === quote) { out += '  '; i += 2; continue; }
        if (s[i] === quote) { out += ' '; i += 1; break; }
        out += s[i] === '\n' ? '\n' : ' '; i += 1;
      }
    } else {
      out += c; i += 1;
    }
  }
  return out;
}

const LINT_LINKS = {
  nulls: { to: '/how-to/how-to-handle-null-values-in-snowflake', label: 'How to Handle NULL Values in Snowflake' },
  profile: { to: '/articles/snowflake-query-profile-spilling-exploding-joins', label: 'Reading a Snowflake Query Profile' },
  pruning: { to: '/tools/query-pruning-estimator', label: 'Query Pruning / Partition Estimator' },
  joins: { to: '/tools/join-visualiser', label: 'JOIN Visualiser & Type Picker' },
  window: { to: '/cheatsheets/sql-window-functions', label: 'SQL Window Functions cheat sheet' },
  dateFn: { to: '/reference/snowflake-date-time-functions-reference', label: 'Snowflake Date/Time Functions reference' },
};

export function lintSql({ sql = '', dialect = 'snowflake' } = {}) {
  const errors = [];
  const warnings = [];
  const raw = String(sql || '');
  if (!raw.trim()) return { errors: ['Paste a SQL statement to lint.'], warnings, findings: [], score: null };
  const clean = stripSqlNoise(raw);
  const upper = clean.toUpperCase();
  const findings = [];
  const add = (id, severity, title, detail, fix, link) =>
    findings.push({ id, severity, title, detail, fix, link: link || null });

  const opens = (clean.match(/\(/g) || []).length;
  const closes = (clean.match(/\)/g) || []).length;
  if (opens !== closes) {
    warnings.push(`Unbalanced parentheses (${opens} opening, ${closes} closing) — results below may be unreliable until the statement parses.`);
  }

  const statement = (upper.match(/^\s*(WITH|SELECT|INSERT|UPDATE|DELETE|MERGE|CREATE)\b/) || [])[1] || 'OTHER';

  // SELECT * (COUNT(*) excluded by requiring SELECT/DISTINCT/comma before *)
  if (/\bSELECT\s+(DISTINCT\s+)?(\w+\.)?\*/.test(upper) || /,\s*(\w+\.)?\*\s*(,|\bFROM\b)/.test(upper)) {
    add('select-star', 'medium', 'SELECT * pulls every column',
      'Columnar warehouses charge and shuffle for every column you name. SELECT * also breaks silently when upstream adds or reorders columns, and it defeats column pruning entirely.',
      'List the columns the consumer actually needs. Keep * for throwaway exploration, not for models, views or BI extracts.', LINT_LINKS.profile);
  }

  if (/\bNOT\s+IN\s*\(\s*SELECT\b/.test(upper)) {
    add('not-in-subquery', 'high', 'NOT IN (SELECT ...) — one NULL empties the result',
      'NOT IN is a chain of <> comparisons. If the subquery returns even one NULL, every comparison is UNKNOWN and the query returns zero rows — no error, just silently wrong output.',
      'Rewrite as NOT EXISTS (correlated), or add IS NOT NULL inside the subquery. NOT EXISTS also lets the optimiser use an anti-join.', LINT_LINKS.nulls);
  } else if (/\bNOT\s+IN\s*\([^)]*\bNULL\b/.test(upper)) {
    add('not-in-null-list', 'high', 'NOT IN list contains NULL',
      'x NOT IN (1, 2, NULL) matches nothing, because x <> NULL is UNKNOWN rather than TRUE.',
      'Remove the NULL and handle missing values explicitly with IS NULL / IS NOT NULL.', LINT_LINKS.nulls);
  }

  const fnOnCol = upper.match(/\b(?:WHERE|AND|OR|ON)\s+(?:\(?\s*)(DATE|LOWER|UPPER|TRIM|YEAR|MONTH|DAY|TO_CHAR|TO_DATE|CAST|TRUNC|DATE_TRUNC)\s*\(\s*([A-Z_][\w.]*)/);
  if (fnOnCol) {
    add('function-on-column', 'high', `Function wrapped around a filtered column (${fnOnCol[1]}(${fnOnCol[2].toLowerCase()}...))`,
      'Wrapping the column in a function stops the engine using partition min/max metadata (Snowflake pruning, BigQuery partition elimination, index ranges elsewhere), so a selective filter can scan the whole table.',
      'Rewrite as a range on the bare column, e.g. ts >= \'2026-12-01\' AND ts < \'2026-12-02\' instead of DATE(ts) = \'2026-12-01\'. Normalise case/whitespace at load time instead of in every WHERE clause.', LINT_LINKS.pruning);
  }

  if (/\bON\b[^;]*?\bOR\b/.test(upper) && /\bJOIN\b/.test(upper)) {
    add('or-in-join', 'medium', 'OR inside a JOIN condition',
      'OR in ON usually prevents a clean hash/merge join and can explode intermediate rows; engines often fall back to nested-loop style plans.',
      'Split into UNION ALL branches, or pre-filter each side and join on equality keys only. Check the profile for the join operator actually chosen.', LINT_LINKS.joins);
  }

  if (/\bLIKE\s+'%/.test(raw.toUpperCase()) || /\bILIKE\s+'%/.test(raw.toUpperCase())) {
    add('leading-wildcard', 'medium', 'Leading-wildcard LIKE (\'%...\')',
      'A pattern starting with % cannot use min/max metadata or an index range; every value must be inspected.',
      'If this is search, use the warehouse text-search feature or a tokenised column. If it is suffix matching, store a reversed key. At minimum, pair it with a selective date/partition filter.', LINT_LINKS.profile);
  }

  const implicit = clean.match(/([A-Za-z_][\w.]*)\s*=\s*'(\d+(?:\.\d+)?)'/);
  if (implicit) {
    add('implicit-cast', 'medium', `Possible implicit cast: ${implicit[1]} = '${implicit[2]}'`,
      'Comparing a column to a quoted number forces a cast on one side. Depending on the engine the cast lands on the column, which defeats pruning/indexes, and values like \'00123\' stop matching 123.',
      'Match literal types to column types: numbers unquoted for numeric columns, quoted strings only for text columns. Cast explicitly once, on the literal side.', LINT_LINKS.nulls);
  }

  if (/\bFROM\s+[\w.]+\s*,\s*[\w.]+/.test(upper) && !/\bJOIN\b/.test(upper)) {
    add('comma-join', 'medium', 'Comma join (implicit cross join)',
      'FROM a, b is a cross join filtered by WHERE. A missing or mistyped predicate silently becomes a cartesian product, and readers cannot tell intent from accident.',
      'Use explicit JOIN ... ON so the join keys sit next to the tables they connect.', LINT_LINKS.joins);
  }
  if (/\bCROSS\s+JOIN\b/.test(upper)) {
    add('cross-join', 'info', 'CROSS JOIN present — confirm it is intentional',
      'Cross joins multiply row counts (left rows x right rows). Legitimate for calendars and parameter grids; catastrophic when a key predicate was forgotten.',
      'If both sides are large, add the missing key. If intentional, comment why so the next reader does not "fix" it.', LINT_LINKS.joins);
  }

  if (/\bSELECT\s+DISTINCT\b/.test(upper) && /\bJOIN\b/.test(upper)) {
    add('distinct-after-join', 'medium', 'DISTINCT after a JOIN may be masking fan-out',
      'DISTINCT over joined rows often hides a one-to-many fan-out: the join duplicated rows and DISTINCT papers over it, at full shuffle cost, while aggregates downstream stay wrong.',
      'Check grain before and after the join (COUNT vs COUNT DISTINCT key). Fix the join grain — dedupe the many-side first, e.g. QUALIFY ROW_NUMBER() = 1 — instead of distinct-ing the result.', LINT_LINKS.window);
  }

  if (/\bUNION\b(?!\s+ALL)/.test(upper)) {
    add('union-not-all', 'low', 'UNION without ALL pays for dedupe',
      'Plain UNION sorts/hashes both sides to remove duplicates. If branches cannot overlap (different sources, disjoint date ranges), that work is pure cost.',
      'Use UNION ALL unless duplicate removal is a stated requirement.', null);
  }

  const inList = upper.match(/\bIN\s*\(([^)]*)\)/);
  if (inList && (inList[1].match(/,/g) || []).length >= 100) {
    add('huge-in-list', 'low', 'Very large literal IN list (100+ values)',
      'Huge literal lists bloat query text, defeat plan caching and are painful to review or reuse.',
      'Load the values into a temp/staging table and JOIN (or use a semi-join), so the set is data, not SQL text.', null);
  }

  const offset = upper.match(/\bOFFSET\s+(\d+)/);
  if (offset && Number(offset[1]) >= 10000) {
    add('deep-offset', 'medium', `Deep OFFSET pagination (${offset[1]})`,
      'OFFSET forces the engine to produce and discard every skipped row on every page; cost grows linearly with page depth.',
      'Use keyset pagination: WHERE (created_at, id) > (:last_created_at, :last_id) ORDER BY created_at, id LIMIT n.', null);
  }

  if (statement === 'DELETE' && !/\bWHERE\b/.test(upper)) {
    add('delete-no-where', 'critical', 'DELETE without WHERE empties the table',
      'Every row will be deleted. In a warehouse this also churns micro-partitions/partitions and Time Travel storage.',
      'Add the predicate, run it as SELECT COUNT(*) first, and prefer partition-level retention where the platform supports it.', null);
  }
  if (statement === 'UPDATE' && !/\bWHERE\b/.test(upper)) {
    add('update-no-where', 'critical', 'UPDATE without WHERE rewrites every row',
      'Every row will be updated, rewriting the whole table storage in columnar engines.',
      'Add the predicate and preview affected rows with the same WHERE in a SELECT first.', null);
  }

  // Heuristic, labelled: fact/event table with no date-ish predicate.
  const fromTables = [...upper.matchAll(/\b(?:FROM|JOIN)\s+([A-Z_][\w.]*)/g)].map((m) => m[1]);
  const factLike = fromTables.filter((t) => /(^|[._])(FACT|FCT|EVENTS?|LOGS?|CLICKS?)([._]|$)/.test(t));
  const hasDatePredicate = /\b\w*(DATE|_AT|_TS|DAY|MONTH)\w*\s*(>=|<=|>|<|=|BETWEEN)/.test(upper);
  if (factLike.length && !hasDatePredicate && (statement === 'SELECT' || statement === 'WITH')) {
    add('no-partition-filter', 'info', `Heuristic: no date/partition filter on ${factLike[0].toLowerCase()}`,
      'Fact/event tables are usually pruned or partitioned by date. With no date predicate the engine may scan full history. This is a name-based heuristic — ignore it if the table is small or intentionally full-history.',
      'Add the business date range the consumer needs, on the bare partition/clustering column (no function wrapper).', LINT_LINKS.pruning);
  }

  if (/\bORDER\s+BY\s+(RAND|RANDOM)\s*\(/.test(upper)) {
    add('order-by-random', 'low', 'ORDER BY RAND()/RANDOM() sorts the whole result',
      'Random ordering forces a full sort of every row before LIMIT applies.',
      'Sample instead: TABLESAMPLE / SAMPLE where available, or filter on a hash of the key.', null);
  }

  const weights = { critical: 40, high: 25, medium: 12, low: 5, info: 2 };
  const score = Math.max(0, 100 - findings.reduce((s, f) => s + weights[f.severity], 0));
  const order = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  return {
    errors, warnings, findings, score, statement,
    dialect,
    verdict: findings.length === 0
      ? 'No anti-patterns from this ruleset matched. That is not a clean bill of health — check the execution profile for pruning, spilling and join fan-out.'
      : `${findings.length} finding${findings.length === 1 ? '' : 's'} — fix critical/high items first; they change results or scan cost, the rest are hygiene.`,
  };
}

// ---------------------------------------------------------------- A5 ----
// JOIN Visualiser & Type Picker. Real join semantics computed in JS on
// sample rows: NULL keys never match, duplicate keys fan out.

export const JOIN_TYPES = ['inner', 'left', 'right', 'full', 'anti', 'semi', 'cross'];

export function parseCsvTable(text, { maxRows = 200 } = {}) {
  const lines = String(text || '').split(/\r?\n/).filter((l) => l.trim() !== '');
  if (!lines.length) return { errors: ['Table is empty — paste a header row plus data rows.'], columns: [], rows: [] };
  const parseLine = (line) => {
    const cells = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const c = line[i];
      if (inQuotes) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i += 1; }
        else if (c === '"') inQuotes = false;
        else cur += c;
      } else if (c === '"') inQuotes = true;
      else if (c === ',') { cells.push(cur.trim()); cur = ''; }
      else cur += c;
    }
    cells.push(cur.trim());
    return cells;
  };
  const columns = parseLine(lines[0]);
  const errors = [];
  if (columns.some((c) => !c)) errors.push('Header row has an empty column name.');
  if (new Set(columns).size !== columns.length) errors.push('Header row has duplicate column names.');
  const rows = [];
  lines.slice(1, maxRows + 1).forEach((line, idx) => {
    const cells = parseLine(line);
    if (cells.length !== columns.length) {
      errors.push(`Row ${idx + 2} has ${cells.length} cells, expected ${columns.length}.`);
      return;
    }
    const row = {};
    columns.forEach((c, i) => {
      const v = cells[i];
      row[c] = v === '' || /^null$/i.test(v) ? null : v;
    });
    rows.push(row);
  });
  const warnings = lines.length - 1 > maxRows
    ? [`Only the first ${maxRows} rows are used in the visualiser.`] : [];
  return { errors, warnings, columns, rows };
}

export function computeJoin({ left, right, leftKey, rightKey, type = 'inner', cap = 500 } = {}) {
  const errors = [];
  const warnings = [];
  if (!JOIN_TYPES.includes(type)) errors.push(`Unknown join type "${type}".`);
  if (!left?.columns?.includes(leftKey)) errors.push(`Left table has no column "${leftKey}".`);
  if (!right?.columns?.includes(rightKey)) errors.push(`Right table has no column "${rightKey}".`);
  if (errors.length) return { errors, warnings, rows: [], columns: [] };

  const rightCols = right.columns.map((c) => (left.columns.includes(c) ? `r_${c}` : c));
  const outCols = type === 'anti' || type === 'semi'
    ? [...left.columns]
    : [...left.columns, ...rightCols];
  const blankRight = Object.fromEntries(rightCols.map((c) => [c, null]));
  const blankLeft = Object.fromEntries(left.columns.map((c) => [c, null]));
  const merge = (l, r) => {
    const row = { ...(l || blankLeft) };
    right.columns.forEach((c, i) => { row[rightCols[i]] = r ? r[c] : null; });
    return row;
  };

  const rows = [];
  let truncated = false;
  const push = (row) => {
    if (rows.length >= cap) { truncated = true; return false; }
    rows.push(row);
    return true;
  };

  if (type === 'cross') {
    outer: for (const l of left.rows) {
      for (const r of right.rows) {
        if (!push(merge(l, r))) break outer;
      }
    }
  } else {
    const index = new Map();
    right.rows.forEach((r, i) => {
      const k = r[rightKey];
      if (k === null) return; // NULL never matches, in any join type
      if (!index.has(k)) index.set(k, []);
      index.get(k).push(i);
    });
    const matchedRight = new Set();
    for (const l of left.rows) {
      const k = l[leftKey];
      const hits = k === null ? [] : (index.get(k) || []);
      hits.forEach((i) => matchedRight.add(i));
      if (type === 'anti') { if (!hits.length) push({ ...l }); continue; }
      if (type === 'semi') { if (hits.length) push({ ...l }); continue; }
      if (hits.length) hits.forEach((i) => push(merge(l, right.rows[i])));
      else if (type === 'left' || type === 'full') push(merge(l, null));
    }
    if (type === 'right' || type === 'full') {
      right.rows.forEach((r, i) => { if (!matchedRight.has(i)) push(merge(null, r)); });
    }
  }

  const leftNullKeys = left.rows.filter((r) => r[leftKey] === null).length;
  const rightNullKeys = right.rows.filter((r) => r[rightKey] === null).length;
  if (leftNullKeys) warnings.push(`${leftNullKeys} left row(s) have a NULL key — NULL never matches, so they only survive LEFT/FULL/ANTI joins.`);
  if (rightNullKeys) warnings.push(`${rightNullKeys} right row(s) have a NULL key — they can never match and only survive RIGHT/FULL joins.`);
  if (truncated) warnings.push(`Result capped at ${cap} rows for display; the true result is larger.`);
  const fanOut = type !== 'anti' && type !== 'semi' && left.rows.length > 0 && rows.length > left.rows.length;
  if (fanOut) warnings.push(`Fan-out: ${left.rows.length} left rows became ${rows.length} result rows — duplicate keys on the right multiply rows (and any SUM over left columns).`);

  return {
    errors, warnings, rows, columns: outCols, truncated,
    stats: { leftRows: left.rows.length, rightRows: right.rows.length, resultRows: rows.length, fanOut },
  };
}

export function buildJoinSql({ leftTable, rightTable, leftKey, rightKey, type = 'inner', dialect = 'snowflake' } = {}) {
  const errors = [];
  const warnings = [];
  if (!isValidIdent(leftTable)) errors.push('Left table name is not a valid identifier (letters, digits, underscore; dot-qualified ok).');
  if (!isValidIdent(rightTable)) errors.push('Right table name is not a valid identifier.');
  if (!isValidIdent(leftKey)) errors.push('Left key column is not a valid identifier.');
  if (!isValidIdent(rightKey)) errors.push('Right key column is not a valid identifier.');
  if (!JOIN_TYPES.includes(type)) errors.push(`Unknown join type "${type}".`);
  if (errors.length) return { errors, warnings, sql: '', alternative: '' };

  const on = `l.${leftKey} = r.${rightKey}`;
  let sql = '';
  let alternative = '';
  if (type === 'anti') {
    sql = `SELECT l.*\nFROM ${leftTable} AS l\nWHERE NOT EXISTS (\n  SELECT 1\n  FROM ${rightTable} AS r\n  WHERE ${on}\n);`;
    alternative = `-- Equivalent LEFT JOIN form (the IS NULL test must be on a\n-- non-nullable right column, ideally the key):\nSELECT l.*\nFROM ${leftTable} AS l\nLEFT JOIN ${rightTable} AS r\n  ON ${on}\nWHERE r.${rightKey} IS NULL;`;
    warnings.push('Prefer NOT EXISTS over NOT IN for anti-joins: NOT IN returns nothing at all if the subquery contains one NULL.');
  } else if (type === 'semi') {
    sql = `SELECT l.*\nFROM ${leftTable} AS l\nWHERE EXISTS (\n  SELECT 1\n  FROM ${rightTable} AS r\n  WHERE ${on}\n);`;
    alternative = '-- A plain INNER JOIN is NOT equivalent: it duplicates left rows\n-- once per matching right row. EXISTS keeps each left row at most once.';
  } else if (type === 'cross') {
    sql = `SELECT l.*, r.*\nFROM ${leftTable} AS l\nCROSS JOIN ${rightTable} AS r;`;
    warnings.push('CROSS JOIN multiplies row counts: result rows = left rows x right rows. Confirm that is intentional.');
  } else {
    const joinWord = { inner: 'INNER JOIN', left: 'LEFT JOIN', right: 'RIGHT JOIN', full: 'FULL OUTER JOIN' }[type];
    sql = `SELECT l.*, r.*\nFROM ${leftTable} AS l\n${joinWord} ${rightTable} AS r\n  ON ${on};`;
    if (type === 'left' || type === 'full') {
      warnings.push('Filters on right-table columns in WHERE turn a LEFT/FULL join back into an INNER join (NULL-extended rows fail the predicate). Put right-side filters in ON, or allow NULL explicitly.');
    }
    if (dialect === 'bigquery' && type === 'full') {
      alternative = '-- BigQuery note: FULL OUTER JOIN is supported; qualify every\n-- column in the SELECT list because both sides can be NULL.';
    }
  }
  return { errors, warnings, sql, alternative };
}

export function recommendJoin({ goal = 'enrich' } = {}) {
  const map = {
    enrich: { type: 'left', why: 'Keep every left row and attach right attributes where they exist — the dimension-enrichment default. Unmatched left rows get NULL attributes instead of disappearing.' },
    matched: { type: 'inner', why: 'Only rows present on both sides matter (e.g. orders that have a payment). Unmatched rows on either side are dropped on purpose.' },
    missing: { type: 'anti', why: 'Find left rows with no match on the right (customers with no orders, keys missing from a dimension). Use NOT EXISTS, never NOT IN, so NULLs cannot empty the result.' },
    exists: { type: 'semi', why: 'Keep left rows that have at least one match, without duplicating them per match — EXISTS, not INNER JOIN.' },
    reconcile: { type: 'full', why: 'Reconciliation needs both sides\' orphans visible: matched pairs plus left-only and right-only rows in one result.' },
    grid: { type: 'cross', why: 'Every combination is the point (calendar x store, parameter grid). Only safe when at least one side is small and known.' },
  };
  return map[goal] || map.enrich;
}

// ---------------------------------------------------------------- A6 ----
// Date Spine / Calendar Table Generator.

const DAY_MS = 86400000;
const parseIsoDate = (v) => {
  const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? d : null;
};
const isoOf = (d) => d.toISOString().slice(0, 10);
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

export function fiscalParts(date, fiscalStartMonth, fiscalLabel = 'end') {
  const month = date.getUTCMonth() + 1;
  const year = date.getUTCFullYear();
  const fiscalMonth = ((month - fiscalStartMonth + 12) % 12) + 1;
  const inNewFiscal = month >= fiscalStartMonth;
  const fiscalYear = fiscalStartMonth === 1
    ? year
    : fiscalLabel === 'end'
      ? (inNewFiscal ? year + 1 : year)
      : (inNewFiscal ? year : year - 1);
  return { fiscalYear, fiscalMonth, fiscalQuarter: Math.ceil(fiscalMonth / 3) };
}

export function buildDateSpine({
  dialect = 'snowflake', start = '2026-01-01', end = '2026-12-31', grain = 'day',
  fiscalStartMonth = 4, fiscalLabel = 'end', tableName = 'dim_date',
  includeFiscal = true, includeHoliday = true,
} = {}) {
  const errors = [];
  const warnings = [];
  const s = parseIsoDate(start);
  const e = parseIsoDate(end);
  if (!s) errors.push('Start date must be a real date in YYYY-MM-DD form.');
  if (!e) errors.push('End date must be a real date in YYYY-MM-DD form.');
  if (s && e && e < s) errors.push('End date is before start date.');
  if (!['day', 'week', 'month'].includes(grain)) errors.push(`Unknown grain "${grain}" (day, week or month).`);
  const fsm = num(fiscalStartMonth);
  if (!Number.isInteger(fsm) || fsm < 1 || fsm > 12) errors.push('Fiscal year start month must be 1-12.');
  if (!['snowflake', 'bigquery', 'postgres', 'duckdb'].includes(dialect)) errors.push(`Unknown dialect "${dialect}".`);
  if (tableName && !isValidIdent(tableName)) errors.push('Table name is not a valid identifier.');
  if (errors.length) return { errors, warnings, sql: '', preview: [], rowCount: 0 };

  // JS-side spine (UTC, so no DST surprises) for preview + row count.
  const dates = [];
  let cur = new Date(s);
  if (grain === 'week') { // align back to Monday
    const dow = (cur.getUTCDay() + 6) % 7;
    cur = new Date(cur.getTime() - dow * DAY_MS);
    if (isoOf(cur) !== isoOf(s)) warnings.push(`Week grain: spine starts Monday ${isoOf(cur)} (aligned back from ${isoOf(s)}).`);
  }
  if (grain === 'month') cur = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), 1));
  let guard = 0;
  while (cur <= e && guard < 100000) {
    dates.push(new Date(cur));
    guard += 1;
    if (grain === 'day') cur = new Date(cur.getTime() + DAY_MS);
    else if (grain === 'week') cur = new Date(cur.getTime() + 7 * DAY_MS);
    else cur = new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth() + 1, 1));
  }
  const rowCount = dates.length;
  if (rowCount > 36600) warnings.push(`${rowCount.toLocaleString()} rows is a century of days — check the range is intentional.`);
  if (fsm !== 1 && includeFiscal) {
    warnings.push(`Fiscal year starts in ${MONTH_NAMES[fsm - 1]} and is labelled by the year it ${fiscalLabel === 'end' ? 'ends' : 'starts'} in — state this convention wherever the table is documented; finance teams disagree about it.`);
  }

  const preview = dates.slice(0, 14).map((d) => {
    const isoDow = ((d.getUTCDay() + 6) % 7) + 1;
    const row = {
      date_key: Number(isoOf(d).replace(/-/g, '')),
      date: isoOf(d),
      year: d.getUTCFullYear(),
      quarter: Math.floor(d.getUTCMonth() / 3) + 1,
      month: d.getUTCMonth() + 1,
      month_name: MONTH_NAMES[d.getUTCMonth()],
      day_of_month: d.getUTCDate(),
      iso_day_of_week: isoDow,
      day_name: DAY_NAMES[d.getUTCDay()],
      is_weekend: isoDow >= 6,
    };
    if (includeFiscal) Object.assign(row, (() => {
      const f = fiscalParts(d, fsm, fiscalLabel);
      return { fiscal_year: f.fiscalYear, fiscal_quarter: f.fiscalQuarter, fiscal_month: f.fiscalMonth };
    })());
    if (includeHoliday) { row.is_holiday = false; row.holiday_name = null; }
    return row;
  });

  const startIso = isoOf(dates[0]);
  const endIso = isoOf(dates[dates.length - 1]);
  const stepUnit = { day: 'DAY', week: 'WEEK', month: 'MONTH' }[grain];
  let spineCte;
  if (dialect === 'snowflake') {
    spineCte = `WITH spine AS (\n  SELECT DATEADD(${stepUnit}, SEQ4(), DATE '${startIso}') AS d\n  FROM TABLE(GENERATOR(ROWCOUNT => ${rowCount}))\n)`;
  } else if (dialect === 'bigquery') {
    spineCte = `WITH spine AS (\n  SELECT d\n  FROM UNNEST(GENERATE_DATE_ARRAY(DATE '${startIso}', DATE '${endIso}', INTERVAL 1 ${stepUnit})) AS d\n)`;
  } else if (dialect === 'postgres') {
    spineCte = `WITH spine AS (\n  SELECT generate_series(DATE '${startIso}', DATE '${endIso}', INTERVAL '1 ${stepUnit.toLowerCase()}')::date AS d\n)`;
  } else {
    spineCte = `WITH spine AS (\n  SELECT CAST(range AS DATE) AS d\n  FROM range(DATE '${startIso}', DATE '${endIso}' + INTERVAL 1 ${stepUnit}, INTERVAL 1 ${stepUnit})\n)`;
  }

  const ex = {
    snowflake: {
      key: `TO_NUMBER(TO_CHAR(d, 'YYYYMMDD'))`, year: 'YEAR(d)', quarter: 'QUARTER(d)',
      month: 'MONTH(d)', monthName: `TO_CHAR(d, 'MMMM')`, dom: 'DAY(d)',
      isoDow: 'DAYOFWEEKISO(d)', dayName: `TO_CHAR(d, 'DY')`,
      weekend: 'DAYOFWEEKISO(d) IN (6, 7)',
    },
    bigquery: {
      key: `CAST(FORMAT_DATE('%Y%m%d', d) AS INT64)`, year: 'EXTRACT(YEAR FROM d)',
      quarter: 'EXTRACT(QUARTER FROM d)', month: 'EXTRACT(MONTH FROM d)',
      monthName: `FORMAT_DATE('%B', d)`, dom: 'EXTRACT(DAY FROM d)',
      isoDow: 'EXTRACT(ISODAYOFWEEK FROM d)', dayName: `FORMAT_DATE('%A', d)`,
      weekend: 'EXTRACT(ISODAYOFWEEK FROM d) IN (6, 7)',
    },
    postgres: {
      key: `TO_CHAR(d, 'YYYYMMDD')::int`, year: 'EXTRACT(YEAR FROM d)::int',
      quarter: 'EXTRACT(QUARTER FROM d)::int', month: 'EXTRACT(MONTH FROM d)::int',
      monthName: `TO_CHAR(d, 'FMMonth')`, dom: 'EXTRACT(DAY FROM d)::int',
      isoDow: 'EXTRACT(ISODOW FROM d)::int', dayName: `TO_CHAR(d, 'FMDay')`,
      weekend: 'EXTRACT(ISODOW FROM d) IN (6, 7)',
    },
    duckdb: {
      key: `CAST(strftime(d, '%Y%m%d') AS INTEGER)`, year: 'YEAR(d)', quarter: 'QUARTER(d)',
      month: 'MONTH(d)', monthName: `strftime(d, '%B')`, dom: 'DAY(d)',
      isoDow: 'ISODOW(d)', dayName: `strftime(d, '%A')`,
      weekend: 'ISODOW(d) IN (6, 7)',
    },
  }[dialect];

  const cols = [
    `${ex.key} AS date_key`,
    'd AS date',
    `${ex.year} AS year`,
    `${ex.quarter} AS quarter`,
    `${ex.month} AS month`,
    `${ex.monthName} AS month_name`,
    `${ex.dom} AS day_of_month`,
    `${ex.isoDow} AS iso_day_of_week`,
    `${ex.dayName} AS day_name`,
    `${ex.weekend} AS is_weekend`,
  ];
  if (includeFiscal) {
    if (fsm === 1) {
      cols.push(`${ex.year} AS fiscal_year`, `${ex.quarter} AS fiscal_quarter`, `${ex.month} AS fiscal_month`);
    } else {
      const fm = `(MOD(${ex.month} - ${fsm} + 12, 12) + 1)`;
      const fy = fiscalLabel === 'end'
        ? `(CASE WHEN ${ex.month} >= ${fsm} THEN ${ex.year} + 1 ELSE ${ex.year} END)`
        : `(CASE WHEN ${ex.month} >= ${fsm} THEN ${ex.year} ELSE ${ex.year} - 1 END)`;
      const fq = dialect === 'postgres'
        ? `CEIL(${fm} / 3.0)::int`
        : `CEIL(${fm} / 3)`;
      cols.push(`${fy} AS fiscal_year`, `${fq} AS fiscal_quarter`, `${fm} AS fiscal_month`);
    }
  }
  if (includeHoliday) {
    cols.push('FALSE AS is_holiday -- placeholder: join your holiday calendar and update');
    cols.push(dialect === 'bigquery' ? 'CAST(NULL AS STRING) AS holiday_name' : 'CAST(NULL AS VARCHAR) AS holiday_name');
  }

  const select = `${spineCte}\nSELECT\n  ${cols.join(',\n  ')}\nFROM spine\nORDER BY d;`;
  const sql = tableName
    ? `-- ${rowCount.toLocaleString()} rows, ${grain} grain, ${startIso} to ${endIso}\nCREATE OR REPLACE TABLE ${tableName} AS\n${select}`
    : select;
  return { errors, warnings, sql, preview, rowCount, startIso, endIso };
}

// ---------------------------------------------------------------- B4 ----
// Dynamic Table DDL + Target-Lag Estimator. Cost figures are a labelled
// range from editable assumptions, not a quote.

export function buildDynamicTable({
  name = 'dt_orders_daily', query = '', targetLagValue = 5, targetLagUnit = 'minutes',
  downstream = false, warehouse = 'transform_wh', refreshMode = 'AUTO',
  initialize = 'ON_CREATE', clusterBy = '',
  creditsPerHour = 2, creditPrice = 2, refreshSeconds = 45,
  baseChangesPerDay = 96, activeHoursPerDay = 24,
} = {}) {
  const errors = [];
  const warnings = [];
  if (!isValidIdent(name)) errors.push('Dynamic table name is not a valid identifier.');
  if (!isValidIdent(warehouse)) errors.push('Warehouse name is not a valid identifier.');
  const q = String(query || '').trim().replace(/;\s*$/, '');
  if (!q) errors.push('Paste the defining SELECT query.');
  else if (!/^(SELECT|WITH)\b/i.test(q)) errors.push('The defining query must start with SELECT or WITH — a dynamic table stores a query result, not DML.');
  if (!['AUTO', 'FULL', 'INCREMENTAL'].includes(refreshMode)) errors.push(`Unknown refresh mode "${refreshMode}".`);
  if (!['ON_CREATE', 'ON_SCHEDULE'].includes(initialize)) errors.push(`Unknown initialize option "${initialize}".`);
  const clusterCols = splitList(clusterBy);
  clusterCols.forEach((c) => { if (!isValidIdent(c)) errors.push(`Cluster column "${c}" is not a valid identifier.`); });

  const lagVal = num(targetLagValue);
  const unitMinutes = { seconds: 1 / 60, minutes: 1, hours: 60, days: 1440 }[targetLagUnit];
  if (!downstream) {
    if (!Number.isFinite(lagVal) || lagVal <= 0) errors.push('Target lag must be a positive number.');
    else if (unitMinutes === undefined) errors.push(`Unknown target-lag unit "${targetLagUnit}".`);
    else if (lagVal * unitMinutes < 1) errors.push('Target lag below 1 minute is not supported — 1 minute is the minimum. If you truly need sub-minute freshness, look at streaming ingestion instead of a dynamic table.');
  }
  const cph = num(creditsPerHour); const price = num(creditPrice);
  const rSec = num(refreshSeconds); const changes = num(baseChangesPerDay);
  const activeH = num(activeHoursPerDay);
  if (!(cph > 0)) errors.push('Warehouse credits/hour must be positive (XS=1, S=2, M=4, L=8, XL=16).');
  if (!(price >= 0)) errors.push('Credit price must be zero or positive.');
  if (!(rSec > 0)) errors.push('Assumed refresh duration must be positive seconds.');
  if (!(changes >= 0)) errors.push('Base-table changes per day cannot be negative.');
  if (!(activeH > 0 && activeH <= 24)) errors.push('Active hours per day must be between 1 and 24.');
  if (errors.length) return { errors, warnings, ddl: '', checks: '', estimate: null };

  const lagMinutes = downstream ? null : lagVal * unitMinutes;
  const lagClause = downstream ? 'DOWNSTREAM' : `'${lagVal} ${targetLagUnit}'`;
  const ddl = [
    `CREATE OR REPLACE DYNAMIC TABLE ${name}`,
    `  TARGET_LAG = ${lagClause}`,
    `  WAREHOUSE = ${warehouse}`,
    `  REFRESH_MODE = ${refreshMode}`,
    `  INITIALIZE = ${initialize}`,
    ...(clusterCols.length ? [`  CLUSTER BY (${clusterCols.join(', ')})`] : []),
    'AS',
    `${q};`,
  ].join('\n');

  const checks = [
    `-- Is it keeping up? Lag and refresh history:`,
    `SELECT name, scheduling_state, last_suspended_on`,
    `FROM TABLE(INFORMATION_SCHEMA.DYNAMIC_TABLES());`,
    ``,
    `SELECT *`,
    `FROM TABLE(INFORMATION_SCHEMA.DYNAMIC_TABLE_REFRESH_HISTORY())`,
    `WHERE name = '${name.split('.').pop().toUpperCase()}'`,
    `ORDER BY refresh_start_time DESC`,
    `LIMIT 20;`,
    ``,
    `-- Suspend / resume (resume re-checks target lag against base tables):`,
    `-- ALTER DYNAMIC TABLE ${name} SUSPEND;`,
    `-- ALTER DYNAMIC TABLE ${name} RESUME;`,
  ].join('\n');

  if (refreshMode === 'FULL') warnings.push('REFRESH_MODE = FULL recomputes the whole query every refresh — simple and always correct, but cost scales with table size, not change size. Prefer AUTO/INCREMENTAL unless the query uses constructs incremental refresh cannot handle.');
  if (initialize === 'ON_SCHEDULE') warnings.push('INITIALIZE = ON_SCHEDULE leaves the table empty until the first scheduled refresh — downstream consumers must tolerate that window.');
  if (lagMinutes !== null && lagMinutes <= 5) warnings.push('A target lag of 5 minutes or less keeps the warehouse busy almost continuously when base tables change often. Price it with the estimator below before committing.');
  if (rSec > (lagMinutes || Infinity) * 60) warnings.push('Assumed refresh duration exceeds the target lag — the table can never catch up; it will run back-to-back refreshes and still miss the lag target. Enlarge the warehouse, simplify the query, or relax the lag.');

  // Labelled estimate range: refreshes happen at most once per lag
  // window, and only when base data changed (incremental/auto).
  const windowsPerDay = lagMinutes ? Math.min(1440 / lagMinutes, (activeH * 60) / lagMinutes) : null;
  const effectiveRefreshes = windowsPerDay === null
    ? changes
    : Math.min(windowsPerDay, Math.max(changes, 0));
  const creditsPerRefresh = (rSec / 3600) * cph;
  const lowCreditsDay = effectiveRefreshes * creditsPerRefresh;
  const highCreditsDay = (windowsPerDay === null ? changes : windowsPerDay) * creditsPerRefresh;
  const estimate = {
    lagMinutes,
    windowsPerDay: windowsPerDay === null ? null : Math.round(windowsPerDay),
    effectiveRefreshesPerDay: Math.round(effectiveRefreshes * 10) / 10,
    creditsPerRefresh,
    monthlyCreditsLow: lowCreditsDay * 30.44,
    monthlyCreditsHigh: highCreditsDay * 30.44,
    monthlyCostLow: lowCreditsDay * 30.44 * price,
    monthlyCostHigh: highCreditsDay * 30.44 * price,
    note: 'Estimate from your editable assumptions (refresh seconds, warehouse size, base changes/day, example credit price). Actual refresh cost depends on change volume and whether incremental refresh applies; verify the credit price against your contract. Assumptions checked December 2026.',
  };
  return { errors, warnings, ddl, checks, estimate };
}

// ---------------------------------------------------------------- B5 ----
// Snowflake RBAC Grant Generator.

export const RBAC_PRESETS = {
  reader: {
    label: 'Reader (BI / analyst)',
    database: ['USAGE'], schema: ['USAGE'], warehouse: ['USAGE'],
    tables: ['SELECT'], views: ['SELECT'],
  },
  transformer: {
    label: 'Transformer (dbt / ELT)',
    database: ['USAGE'], schema: ['USAGE', 'CREATE TABLE', 'CREATE VIEW'],
    warehouse: ['USAGE'], tables: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
    views: ['SELECT'],
  },
  loader: {
    label: 'Loader (ingestion)',
    database: ['USAGE'], schema: ['USAGE', 'CREATE TABLE', 'CREATE STAGE'],
    warehouse: ['USAGE'], tables: ['SELECT', 'INSERT'], views: [],
  },
};

const RBAC_ALLOWED = {
  database: ['USAGE', 'CREATE SCHEMA', 'MONITOR'],
  schema: ['USAGE', 'CREATE TABLE', 'CREATE VIEW', 'CREATE STAGE', 'CREATE PIPE', 'CREATE TASK', 'CREATE FUNCTION', 'CREATE PROCEDURE', 'CREATE SEQUENCE', 'CREATE STREAM', 'MONITOR'],
  warehouse: ['USAGE', 'OPERATE', 'MONITOR'],
  tables: ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES'],
  views: ['SELECT', 'REFERENCES'],
};

export function buildRbacGrants({
  role = 'ANALYST_RO', preset = 'reader', custom = null,
  database = 'ANALYTICS', schema = 'MARTS', warehouse = 'BI_WH',
  futureGrants = true, grantOption = false, createRole = true,
  parentRole = 'SYSADMIN',
} = {}) {
  const errors = [];
  const warnings = [];
  if (!isValidIdent(role)) errors.push('Role name is not a valid identifier.');
  if (!isValidIdent(database)) errors.push('Database name is not a valid identifier.');
  if (!isValidIdent(schema)) errors.push('Schema name is not a valid identifier.');
  if (warehouse && !isValidIdent(warehouse)) errors.push('Warehouse name is not a valid identifier.');
  if (parentRole && !isValidIdent(parentRole)) errors.push('Parent role is not a valid identifier.');
  const matrix = preset === 'custom' ? (custom || {}) : RBAC_PRESETS[preset];
  if (!matrix) errors.push(`Unknown preset "${preset}" (reader, transformer, loader, custom).`);
  if (errors.length) return { errors, warnings, sql: '', audit: '' };

  for (const [scope, privs] of Object.entries(matrix)) {
    if (scope === 'label') continue;
    if (!RBAC_ALLOWED[scope]) { errors.push(`Unknown privilege scope "${scope}".`); continue; }
    (privs || []).forEach((p) => {
      if (!RBAC_ALLOWED[scope].includes(p)) errors.push(`"${p}" is not a grantable ${scope} privilege in this generator.`);
    });
  }
  if (errors.length) return { errors, warnings, sql: '', audit: '' };

  const R = role.toUpperCase();
  if (['ACCOUNTADMIN', 'SECURITYADMIN', 'SYSADMIN'].includes(R)) {
    warnings.push(`${R} is a system role — granting object privileges directly to it defeats least-privilege design. Create a functional role and grant that role to users instead.`);
  }
  if (grantOption) warnings.push('WITH GRANT OPTION lets this role re-grant every privilege below to anyone. Reserve it for admin roles; functional roles should not have it.');
  if (futureGrants) warnings.push('Future grants cover objects created after the grant, in that schema, by any owner. Existing objects still need the ALL TABLES/VIEWS grants below — both are generated.');
  if ((matrix.tables || []).includes('DELETE') || (matrix.tables || []).includes('TRUNCATE')) {
    warnings.push('DELETE/TRUNCATE on all tables is destructive power. Confirm the role really needs it on every table, not just its own staging tables.');
  }

  const opt = grantOption ? ' WITH GRANT OPTION' : '';
  const lines = [];
  if (createRole) {
    lines.push(`-- Run as SECURITYADMIN (role administration) or a role with CREATE ROLE.`);
    lines.push(`CREATE ROLE IF NOT EXISTS ${R};`);
    if (parentRole) lines.push(`GRANT ROLE ${R} TO ROLE ${parentRole.toUpperCase()};  -- keeps the role hierarchy manageable`);
    lines.push('');
  }
  const grant = (privs, target) => {
    if (privs?.length) lines.push(`GRANT ${privs.join(', ')} ON ${target} TO ROLE ${R}${opt};`);
  };
  grant(matrix.database, `DATABASE ${database}`);
  grant(matrix.schema, `SCHEMA ${database}.${schema}`);
  if (warehouse) grant(matrix.warehouse, `WAREHOUSE ${warehouse}`);
  grant(matrix.tables, `ALL TABLES IN SCHEMA ${database}.${schema}`);
  grant(matrix.views, `ALL VIEWS IN SCHEMA ${database}.${schema}`);
  if (futureGrants) {
    grant(matrix.tables, `FUTURE TABLES IN SCHEMA ${database}.${schema}`);
    grant(matrix.views, `FUTURE VIEWS IN SCHEMA ${database}.${schema}`);
  }
  lines.push('');
  lines.push(`-- Then grant the role to people/service users, never privileges directly:`);
  lines.push(`-- GRANT ROLE ${R} TO USER <username>;`);

  const audit = [
    `-- What does ${R} actually hold?`,
    `SHOW GRANTS TO ROLE ${R};`,
    ``,
    `-- Account-wide view (ACCOUNT_USAGE can lag up to ~2 hours):`,
    `SELECT grantee_name, privilege, granted_on, name, table_schema, granted_by`,
    `FROM SNOWFLAKE.ACCOUNT_USAGE.GRANTS_TO_ROLES`,
    `WHERE grantee_name = '${R}' AND deleted_on IS NULL`,
    `ORDER BY granted_on, name;`,
    ``,
    `-- Who can assume the role?`,
    `SHOW GRANTS OF ROLE ${R};`,
  ].join('\n');

  return { errors, warnings, sql: lines.join('\n'), audit };
}

// ---------------------------------------------------------------- B6 ----
// Snowpipe File-Sizing & Cost Calculator. All rates are editable example
// assumptions with a verify stamp — no list price is asserted.

export function estimateSnowpipe({
  filesPerDay = 288, avgFileMB = 8, latencyMinutes = 5, mode = 'auto-ingest',
  creditPrice = 2, creditsPer1000Files = 0.06, creditsPerGB = 0.5,
  creditsPerMillionRows = 0.5, rowsPerDay = 5000000,
  targetFileMB = 150, daysPerMonth = 30.44,
  copyWarehouseCreditsPerHour = 2, copyMinutesPerLoad = 4, copyLoadsPerDay = 24,
} = {}) {
  const errors = [];
  const warnings = [];
  const files = num(filesPerDay); const sizeMB = num(avgFileMB);
  const latency = num(latencyMinutes); const price = num(creditPrice);
  const perK = num(creditsPer1000Files); const perGB = num(creditsPerGB);
  const perMR = num(creditsPerMillionRows); const rows = num(rowsPerDay);
  const target = num(targetFileMB); const days = num(daysPerMonth);
  if (!(files > 0)) errors.push('Files per day must be positive.');
  if (!(sizeMB > 0)) errors.push('Average file size (MB) must be positive.');
  if (!(latency > 0)) errors.push('Latency requirement must be positive minutes.');
  if (!['auto-ingest', 'rest', 'streaming'].includes(mode)) errors.push(`Unknown mode "${mode}" (auto-ingest, rest, streaming).`);
  if (!(price >= 0) || !(perK >= 0) || !(perGB >= 0) || !(perMR >= 0)) errors.push('Rates cannot be negative.');
  if (mode === 'streaming' && !(rows > 0)) errors.push('Rows per day must be positive for Snowpipe Streaming.');
  if (!(target >= 10 && target <= 1000)) errors.push('Target file size should be 10-1000 MB (100-250 MB compressed is the usual guidance range).');
  if (!(days > 0 && days <= 31)) errors.push('Days per month must be 1-31.');
  if (errors.length) return { errors, warnings, estimate: null, advice: [] };

  const gbPerDay = (files * sizeMB) / 1024;
  const filesPerMonth = files * days;
  let creditsPerDay;
  let breakdown;
  if (mode === 'streaming') {
    creditsPerDay = (rows / 1e6) * perMR;
    breakdown = [{ label: 'Streaming row throughput (assumption)', creditsPerDay }];
  } else {
    const fileOverhead = (files / 1000) * perK;
    const compute = gbPerDay * perGB;
    creditsPerDay = fileOverhead + compute;
    breakdown = [
      { label: 'Per-file overhead (editable assumption)', creditsPerDay: fileOverhead },
      { label: 'Serverless compute to load data (editable assumption)', creditsPerDay: compute },
    ];
  }

  const consolidatedFilesPerDay = Math.max(1, Math.ceil((files * sizeMB) / target));
  const consolidatedOverhead = mode === 'streaming' ? creditsPerDay
    : (consolidatedFilesPerDay / 1000) * perK + gbPerDay * perGB;
  const copyCreditsPerDay = (num(copyWarehouseCreditsPerHour) || 0)
    * ((num(copyMinutesPerLoad) || 0) / 60) * (num(copyLoadsPerDay) || 0);

  const advice = [];
  if (sizeMB < 10 && mode !== 'streaming') {
    advice.push(`Small-file warning: ${sizeMB} MB average files mean ${Math.round(files).toLocaleString()} pipe loads/day. Per-file overhead and metadata churn dominate at this size. Consolidating to ~${target} MB files cuts that to ~${consolidatedFilesPerDay.toLocaleString()} files/day.`);
  } else if (sizeMB >= 100 && sizeMB <= 250) {
    advice.push('File size is inside the usual 100-250 MB compressed guidance range — parallel load efficiency should be good.');
  } else if (sizeMB > 250) {
    advice.push(`Files average ${sizeMB} MB, above the usual 100-250 MB guidance range. Very large files reduce load parallelism and make a single bad file expensive to retry; consider splitting at source.`);
  }
  if (latency >= 60) {
    advice.push('Latency need is an hour or more: a scheduled COPY INTO on a warehouse you control is usually the cheaper, simpler default. Compare the COPY estimate below before committing to a pipe.');
  } else if (latency < 5 && mode !== 'streaming') {
    advice.push('Sub-5-minute latency with file-based Snowpipe depends on cloud event delivery plus pipe queueing; if the requirement is hard, evaluate Snowpipe Streaming (row-based, no files) instead.');
  }
  if (mode === 'rest') {
    advice.push('REST API inserts suit producers that cannot write files to a stage; you own retry/idempotency handling on the client. Auto-ingest is less code when files already land in cloud storage.');
  }
  if (mode === 'streaming') {
    advice.push('Snowpipe Streaming loads rows via SDK channels — no files, no stage. Cost follows row throughput and channel count, so the file-sizing advice does not apply; watch for many idle channels instead.');
  }

  const estimate = {
    gbPerDay,
    filesPerMonth: Math.round(filesPerMonth),
    creditsPerDay,
    monthlyCredits: creditsPerDay * days,
    monthlyCost: creditsPerDay * days * price,
    breakdown: breakdown.map((b) => ({ ...b, monthlyCost: b.creditsPerDay * days * price })),
    consolidatedFilesPerDay,
    consolidatedMonthlyCost: consolidatedOverhead * days * price,
    copyMonthlyCost: copyCreditsPerDay * days * price,
    copyCreditsPerDay,
    note: 'Estimate from editable example assumptions (per-file overhead, compute per GB, credit price) — not quoted Snowflake list prices. Calibrate against SNOWFLAKE.ACCOUNT_USAGE.PIPE_USAGE_HISTORY after a trial week and verify your contracted credit price. Assumptions checked December 2026.',
  };
  return { errors, warnings, estimate, advice };
}
