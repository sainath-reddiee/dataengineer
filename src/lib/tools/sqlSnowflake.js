// src/lib/tools/sqlSnowflake.js
// Pure client-side logic for the Batch T1 SQL + Snowflake tools:
//   A1 SQL IN-List Builder          buildInList()
//   A2 Window Function Builder      buildWindowSql() + computeWindowRows()
//   A3 SQL MERGE / Upsert Generator buildMerge()
//   B1 Snowflake COPY INTO          buildCopyInto()
//   B2 Snowflake TASK DDL           buildTask()
//   B3 Query Pruning Estimator      estimatePruning()
// No DOM, no network: every function takes plain inputs and returns
// { sql/output, warnings[], errors[] } so it can be unit-tested in Node.

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_$]*(\.[A-Za-z_][A-Za-z0-9_$]*)*$/;

export function isValidIdent(name) {
  return IDENT_RE.test(String(name || '').trim());
}

function parseColumnList(text) {
  return String(text || '')
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/* ------------------------------------------------------------------ A1 -- */

const NUMERIC_RE = /^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

// Escape one string value as a SQL string literal for the dialect.
// Snowflake/MySQL/BigQuery treat backslash as an escape character inside
// string literals; PostgreSQL (standard_conforming_strings=on) and ANSI
// dialects do not, and doubling the quote is the only escape needed there.
// BigQuery does not accept '' doubling, it requires \'.
export function quoteSqlString(value, dialect) {
  const v = String(value);
  if (dialect === 'bigquery') {
    return `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r')}'`;
  }
  if (dialect === 'snowflake' || dialect === 'mysql') {
    return `'${v.replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
  }
  return `'${v.replace(/'/g, "''")}'`;
}

export function buildInList({
  input = '',
  dialect = 'snowflake',
  valueType = 'auto', // auto | string | number
  operator = 'IN', // IN | NOT IN
  column = 'id',
  dedupe = true,
  sort = 'none', // none | asc | desc
  chunkSize = 0, // 0 = single list; >0 splits into OR-ed groups (Oracle 1000 cap)
  perLine = 6,
} = {}) {
  const warnings = [];
  const errors = [];
  const rawTokens = String(input).split(/[\n\r\t,;]+/);
  let blanks = 0;
  let nulls = 0;
  const values = [];
  for (const token of rawTokens) {
    let t = token.trim();
    if (!t) { blanks += 1; continue; }
    // Strip one layer of surrounding quotes pasted from a spreadsheet/SQL.
    if ((t.startsWith("'") && t.endsWith("'") && t.length >= 2) ||
        (t.startsWith('"') && t.endsWith('"') && t.length >= 2)) {
      t = t.slice(1, -1).replace(/''/g, "'");
    }
    if (/^(null|\\n|n\/a)$/i.test(t)) { nulls += 1; continue; }
    values.push(t);
  }

  if (!values.length) {
    errors.push('No values found. Paste one value per line (commas, tabs and semicolons also work as separators).');
    return { sql: '', warnings, errors, stats: { total: 0, unique: 0, duplicatesRemoved: 0, nulls, blanks } };
  }

  const numericCount = values.filter((v) => NUMERIC_RE.test(v)).length;
  const allNumeric = numericCount === values.length;
  let asNumber = valueType === 'number' || (valueType === 'auto' && allNumeric);
  if (valueType === 'number' && !allNumeric) {
    const bad = values.filter((v) => !NUMERIC_RE.test(v)).slice(0, 5);
    errors.push(`Number mode is on but these values are not numeric: ${bad.join(', ')}. Switch to Auto/String or fix the values.`);
    return { sql: '', warnings, errors, stats: { total: values.length, unique: 0, duplicatesRemoved: 0, nulls, blanks } };
  }
  if (valueType === 'auto' && !allNumeric && numericCount > 0) {
    warnings.push(`Mixed input: ${numericCount} of ${values.length} values look numeric. Everything is quoted as a string so the list has one type; comparing a numeric column to string literals can disable index/pruning use in some engines.`);
  }
  // Leading zeros usually mean the value is really a code, not a number.
  if (asNumber && values.some((v) => /^-?0\d/.test(v))) {
    warnings.push('Some values have leading zeros (e.g. 007). As numbers they lose the zeros; if these are codes, switch the type to String.');
  }

  let unique = values;
  let duplicatesRemoved = 0;
  if (dedupe) {
    const seen = new Set();
    unique = values.filter((v) => {
      const key = asNumber ? String(Number(v)) : v;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    duplicatesRemoved = values.length - unique.length;
  }
  if (sort !== 'none') {
    unique = [...unique].sort((a, b) => {
      const cmp = asNumber ? Number(a) - Number(b) : a.localeCompare(b);
      return sort === 'asc' ? cmp : -cmp;
    });
  }

  if (nulls > 0) {
    if (operator === 'NOT IN') {
      warnings.push(`NULL trap: ${nulls} NULL value(s) were removed. If a NULL ever reaches a NOT IN list (or the subquery behind it), the predicate is UNKNOWN for every row and the query returns nothing. Prefer NOT EXISTS, or add IS NOT NULL to the subquery.`);
    } else {
      warnings.push(`${nulls} NULL value(s) were removed. NULL never matches with IN (x = NULL is UNKNOWN, not true); use IS NULL if you also want the NULL rows.`);
    }
  }
  if (unique.length > 1000 && !chunkSize) {
    warnings.push(`${unique.length} values: Oracle caps an IN list at 1,000 expressions. For very long lists on any engine, load the values into a temp table and JOIN/EXISTS instead of pasting literals.`);
  }

  const literal = (v) => (asNumber ? String(Number(v)) : quoteSqlString(v, dialect));
  const col = (column || 'id').trim() || 'id';
  const renderList = (list) => {
    const lits = list.map(literal);
    const lines = [];
    for (let i = 0; i < lits.length; i += perLine) lines.push(`  ${lits.slice(i, i + perLine).join(', ')}`);
    return `${col} ${operator} (\n${lines.join(',\n')}\n)`;
  };

  let sql;
  if (chunkSize > 0 && unique.length > chunkSize) {
    const groups = [];
    for (let i = 0; i < unique.length; i += chunkSize) groups.push(unique.slice(i, i + chunkSize));
    const joiner = operator === 'NOT IN' ? '\nAND ' : '\nOR ';
    sql = groups.map(renderList).join(joiner);
    if (operator === 'NOT IN') {
      warnings.push('Chunked NOT IN groups are combined with AND (a row must miss every group). OR would let almost everything through.');
    }
  } else {
    sql = renderList(unique);
  }

  return {
    sql,
    warnings,
    errors,
    stats: { total: values.length, unique: unique.length, duplicatesRemoved, nulls, blanks, asNumber },
  };
}

/* ------------------------------------------------------------------ A2 -- */

export const WINDOW_DATASETS = {
  orders: {
    label: 'Orders per customer',
    table: 'orders',
    columns: ['customer_id', 'order_date', 'amount'],
    rows: [
      { customer_id: 'C-101', order_date: '2026-11-02', amount: 120 },
      { customer_id: 'C-101', order_date: '2026-11-19', amount: 75 },
      { customer_id: 'C-101', order_date: '2026-12-05', amount: 210 },
      { customer_id: 'C-102', order_date: '2026-11-08', amount: 340 },
      { customer_id: 'C-102', order_date: '2026-12-01', amount: 340 },
      { customer_id: 'C-103', order_date: '2026-12-10', amount: 59 },
    ],
  },
  employees: {
    label: 'Employees per department',
    table: 'employees',
    columns: ['department', 'employee', 'salary'],
    rows: [
      { department: 'Data', employee: 'Asha', salary: 180 },
      { department: 'Data', employee: 'Ravi', salary: 180 },
      { department: 'Data', employee: 'Meera', salary: 150 },
      { department: 'Platform', employee: 'Jonas', salary: 200 },
      { department: 'Platform', employee: 'Priya', salary: 165 },
    ],
  },
};

function compareValues(a, b) {
  if (a === b) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b));
}

// Compute the window result over sample rows in JS so the page can show a
// worked mini-result next to the generated SQL. Mirrors SQL semantics:
// PARTITION BY groups, ORDER BY orders inside the group, RANK leaves gaps
// after ties, LAG/LEAD return the default (NULL) past the partition edge.
export function computeWindowRows(rows, { fn, partitionBy = [], orderBy = [], orderDir = 'asc', valueCol, offset = 1, defaultValue = null }) {
  const groups = new Map();
  rows.forEach((row, idx) => {
    const key = partitionBy.map((c) => String(row[c])).join('\u0001');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ row, idx });
  });
  const out = new Array(rows.length);
  const itemOrder = [];
  for (const group of groups.values()) {
    const sorted = [...group].sort((x, y) => {
      for (const col of orderBy) {
        const cmp = compareValues(x.row[col], y.row[col]);
        if (cmp !== 0) return orderDir === 'desc' ? -cmp : cmp;
      }
      return x.idx - y.idx; // stable, like a deterministic tiebreak
    });
    sorted.forEach((item, pos) => {
      let result;
      if (fn === 'ROW_NUMBER') result = pos + 1;
      else if (fn === 'RANK' || fn === 'DENSE_RANK') {
        if (pos === 0) result = 1;
        else {
          const prev = sorted[pos - 1];
          const tied = orderBy.every((c) => compareValues(item.row[c], prev.row[c]) === 0);
          result = tied ? out[prev.idx] : (fn === 'RANK' ? pos + 1 : out[prev.idx] + 1);
        }
      } else if (fn === 'LAG' || fn === 'LEAD') {
        const j = fn === 'LAG' ? pos - offset : pos + offset;
        result = j >= 0 && j < sorted.length ? sorted[j].row[valueCol] : defaultValue;
      }
      out[item.idx] = result;
    });
    // Present rows in window order (partition, then ORDER BY) like a query
    // with the same ORDER BY would return them.
    itemOrder.push(...sorted.map((s) => s.idx));
  }
  return { values: out, displayOrder: itemOrder };
}

export function buildWindowSql({
  fn = 'ROW_NUMBER',
  table = 'orders',
  columns = [],
  partitionBy = [],
  orderBy = [],
  orderDir = 'asc',
  valueCol = '',
  offset = 1,
  defaultValue = '',
  alias = '',
} = {}) {
  const warnings = [];
  const errors = [];
  const needsValue = fn === 'LAG' || fn === 'LEAD';
  if (!isValidIdent(table)) errors.push(`Table name "${table}" is not a plain identifier (letters, digits, underscore, optional db.schema. prefix).`);
  if (needsValue && !valueCol) errors.push(`${fn} needs a value column to look back/forward at.`);
  if (needsValue && (!Number.isInteger(offset) || offset < 1)) errors.push('Offset must be a whole number of 1 or more. Offset 0 returns the current row, which is almost never what you want.');
  if (!orderBy.length) {
    warnings.push(fn === 'RANK' || fn === 'DENSE_RANK'
      ? 'No ORDER BY: every row in a partition ties, so every rank is 1. Ranking needs an ordering column.'
      : `No ORDER BY inside OVER (...): ${fn} order is arbitrary and can change between runs. Add an ordering column (plus a tiebreaker) for a deterministic result.`);
  }
  if (errors.length) return { sql: '', qualifySql: '', warnings, errors };

  const overParts = [];
  if (partitionBy.length) overParts.push(`PARTITION BY ${partitionBy.join(', ')}`);
  if (orderBy.length) overParts.push(`ORDER BY ${orderBy.map((c) => `${c} ${orderDir.toUpperCase()}`).join(', ')}`);
  const over = overParts.length ? `OVER (${overParts.join(' ')})` : 'OVER ()';

  let call;
  if (needsValue) {
    const dflt = defaultValue === '' || defaultValue == null
      ? ''
      : `, ${NUMERIC_RE.test(String(defaultValue).trim()) ? String(defaultValue).trim() : quoteSqlString(defaultValue, 'snowflake')}`;
    call = `${fn}(${valueCol}, ${offset}${dflt}) ${over}`;
    if (!dflt) warnings.push(`${fn} returns NULL for the first ${offset} row(s) of each partition. Pass a default (third argument) or COALESCE the result if NULLs break downstream math.`);
  } else {
    call = `${fn}() ${over}`;
  }
  const aliasName = alias || fn.toLowerCase();
  const selectCols = columns.length ? columns.join(', ') : '*';
  const sql = `SELECT\n  ${selectCols},\n  ${call} AS ${aliasName}\nFROM ${table};`;

  // QUALIFY filters on the window result without a subquery
  // (Snowflake, BigQuery, DuckDB, Teradata; not PostgreSQL/MySQL).
  let qualifySql = '';
  if (fn === 'ROW_NUMBER' || fn === 'RANK' || fn === 'DENSE_RANK') {
    qualifySql = `SELECT ${selectCols}\nFROM ${table}\nQUALIFY ${call} = 1;`;
    if (fn === 'ROW_NUMBER') {
      warnings.push('QUALIFY ... = 1 with ROW_NUMBER is the dedupe / latest-row-per-group pattern. It needs a tiebreaker in ORDER BY, otherwise "latest" is arbitrary when timestamps tie.');
    }
  }
  return { sql, qualifySql, warnings, errors };
}

/* ------------------------------------------------------------------ A3 -- */

export function buildMerge({
  dialect = 'snowflake', // snowflake | bigquery | postgres
  target = 'dim_customer',
  source = 'stg_customer',
  keys = 'customer_id',
  columns = 'customer_id, name, email, updated_at',
  updateColumns = '', // blank = all non-key columns
  deleteNotMatched = false,
  dedupeSource = true,
  tiebreaker = 'updated_at',
  nullSafeKeys = false,
} = {}) {
  const warnings = [];
  const errors = [];
  const keyList = parseColumnList(keys);
  const colList = parseColumnList(columns);
  const updateList = updateColumns.trim()
    ? parseColumnList(updateColumns)
    : colList.filter((c) => !keyList.includes(c));

  if (!isValidIdent(target)) errors.push(`Target table "${target}" is not a plain identifier.`);
  if (!isValidIdent(source)) errors.push(`Source table "${source}" is not a plain identifier.`);
  if (!keyList.length) errors.push('At least one key column is required: the key is how a source row finds its target row.');
  if (!colList.length) errors.push('List the columns the source provides (keys included).');
  const missingKeys = keyList.filter((k) => !colList.includes(k));
  if (missingKeys.length) errors.push(`Key column(s) not in the column list: ${missingKeys.join(', ')}. The INSERT branch needs them.`);
  const badUpdate = updateList.filter((c) => !colList.includes(c));
  if (badUpdate.length) errors.push(`Update column(s) not in the column list: ${badUpdate.join(', ')}.`);
  if (errors.length) return { sql: '', guardrailSql: '', warnings, errors };

  // Duplicate-source guardrail: MERGE fails (or worse, picks arbitrarily)
  // when two source rows match one target row.
  const guardrailSql =
    `-- Run this first: it must return zero rows.\n` +
    `-- Duplicate keys in the source make MERGE error out\n` +
    `-- ("multiple source rows matched the same target row")\n` +
    `-- or, in upsert dialects, silently apply one of them.\n` +
    `SELECT ${keyList.join(', ')}, COUNT(*) AS dup_count\n` +
    `FROM ${source}\nGROUP BY ${keyList.join(', ')}\nHAVING COUNT(*) > 1;`;

  let sourceExpr = source;
  if (dedupeSource) {
    if (dialect === 'postgres') {
      sourceExpr = `(SELECT DISTINCT ON (${keyList.join(', ')}) ${colList.join(', ')}\n  FROM ${source}\n  ORDER BY ${keyList.join(', ')}${tiebreaker ? `, ${tiebreaker} DESC` : ''})`;
    } else {
      sourceExpr = `(SELECT ${colList.join(', ')}\n  FROM ${source}\n  QUALIFY ROW_NUMBER() OVER (\n    PARTITION BY ${keyList.join(', ')}${tiebreaker ? `\n    ORDER BY ${tiebreaker} DESC` : ''}\n  ) = 1)`;
    }
    if (!tiebreaker) warnings.push('Deduping the source without a tiebreaker column keeps an arbitrary duplicate. Add an updated_at / load timestamp so "latest wins" is a decision, not luck.');
  } else {
    warnings.push('Source dedupe is off: if the source can contain duplicate keys, run the guardrail query below first and fix duplicates upstream.');
  }

  if (nullSafeKeys && dialect === 'postgres') {
    warnings.push('PostgreSQL ON CONFLICT cannot match NULL keys (a unique index treats NULLs as distinct), so NULL-key rows will insert repeatedly. Filter or coalesce NULL keys before the upsert.');
  } else if (!nullSafeKeys) {
    warnings.push('NULL keys never match in the ON condition, so a NULL-key source row inserts on every run. If keys can be NULL, filter them out or enable null-safe key matching.');
  }

  let sql;
  if (dialect === 'postgres') {
    const setClause = updateList.map((c) => `${c} = EXCLUDED.${c}`).join(',\n    ');
    sql =
      `INSERT INTO ${target} (${colList.join(', ')})\n` +
      `SELECT ${colList.join(', ')}\nFROM ${sourceExpr} AS src\n` +
      `ON CONFLICT (${keyList.join(', ')})` +
      (updateList.length ? `\nDO UPDATE SET\n    ${setClause};` : `\nDO NOTHING;`);
    warnings.push('ON CONFLICT requires a unique index or constraint on the key columns; without one PostgreSQL raises "there is no unique or exclusion constraint matching the ON CONFLICT specification".');
    if (deleteNotMatched) {
      sql += `\n\n-- PostgreSQL has no WHEN NOT MATCHED BY SOURCE; delete separately,\n-- inside the same transaction as the upsert:\n` +
        `DELETE FROM ${target} AS tgt\nWHERE NOT EXISTS (\n  SELECT 1 FROM ${source} AS src\n  WHERE ${keyList.map((k) => `src.${k} = tgt.${k}`).join(' AND ')}\n);`;
    }
  } else {
    const onClause = keyList
      .map((k) => (nullSafeKeys ? `tgt.${k} IS NOT DISTINCT FROM src.${k}` : `tgt.${k} = src.${k}`))
      .join('\n  AND ');
    const parts = [
      `MERGE INTO ${target} AS tgt`,
      `USING ${sourceExpr} AS src`,
      `ON ${onClause}`,
    ];
    if (updateList.length) {
      parts.push(`WHEN MATCHED THEN UPDATE SET\n  ${updateList.map((c) => `${c} = src.${c}`).join(',\n  ')}`);
    } else {
      warnings.push('No update columns: matched rows are left untouched (insert-only merge). That is fine for append-only loads, wrong for slowly changing attributes.');
    }
    parts.push(`WHEN NOT MATCHED THEN INSERT (${colList.join(', ')})\n  VALUES (${colList.map((c) => `src.${c}`).join(', ')})`);
    if (deleteNotMatched && dialect === 'bigquery') {
      parts.push('WHEN NOT MATCHED BY SOURCE THEN DELETE');
    }
    sql = `${parts.join('\n')};`;
    if (deleteNotMatched && dialect === 'snowflake') {
      sql += `\n\n-- Snowflake MERGE has no WHEN NOT MATCHED BY SOURCE clause;\n-- delete target rows missing from the source separately:\n` +
        `DELETE FROM ${target} AS tgt\nWHERE NOT EXISTS (\n  SELECT 1 FROM ${source} AS src\n  WHERE ${keyList.map((k) => `src.${k} = tgt.${k}`).join(' AND ')}\n);`;
      warnings.push('Delete-not-matched on Snowflake is a second statement. Run both in one transaction, and double-check the source is a full snapshot before deleting: a partial source would wipe the target.');
    }
    if (deleteNotMatched && dialect === 'bigquery') {
      warnings.push('WHEN NOT MATCHED BY SOURCE deletes every target row absent from the source. Only use it when the source is a complete snapshot, never a delta.');
    }
  }
  return { sql, guardrailSql, warnings, errors };
}

/* ------------------------------------------------------------------ B1 -- */

export function buildCopyInto({
  target = 'raw_orders',
  stage = '@raw_stage',
  path = 'orders/2026/12/',
  formatType = 'csv', // csv | json | parquet | avro | orc | xml
  formatName = '', // named file format object; blank = inline options
  skipHeader = 1,
  fieldDelimiter = ',',
  nullIf = '',
  emptyFieldAsNull = true,
  stripOuterArray = false,
  matchByColumnName = false,
  pattern = '',
  onError = 'abort_statement',
  purge = false,
  force = false,
  validationMode = 'return_errors',
} = {}) {
  const warnings = [];
  const errors = [];
  if (!isValidIdent(target)) errors.push(`Target table "${target}" is not a plain identifier.`);
  const stageRef = String(stage || '').trim();
  if (!stageRef.startsWith('@')) errors.push('Stage must be a stage reference starting with @ (e.g. @my_stage, @%my_table, @~).');
  if (errors.length) return { sql: '', validationSql: '', warnings, errors };

  const from = `${stageRef}${path ? `/${String(path).replace(/^\/+/, '')}` : ''}`;
  const lines = [`COPY INTO ${target}`, `FROM ${from}`];

  if (formatName.trim()) {
    lines.push(`FILE_FORMAT = (FORMAT_NAME = '${formatName.trim()}')`);
    if (matchByColumnName) lines.push('MATCH_BY_COLUMN_NAME = CASE_INSENSITIVE');
  } else {
    const opts = [`TYPE = ${formatType.toUpperCase()}`];
    if (formatType === 'csv') {
      if (skipHeader > 0) opts.push(`SKIP_HEADER = ${skipHeader}`);
      if (fieldDelimiter && fieldDelimiter !== ',') opts.push(`FIELD_DELIMITER = '${fieldDelimiter}'`);
      opts.push('FIELD_OPTIONALLY_ENCLOSED_BY = \'"\'');
      if (emptyFieldAsNull) opts.push('EMPTY_FIELD_AS_NULL = TRUE');
    }
    if (formatType === 'json' && stripOuterArray) opts.push('STRIP_OUTER_ARRAY = TRUE');
    if (nullIf.trim()) {
      const vals = nullIf.split(',').map((s) => s.trim()).filter(Boolean)
        .map((s) => quoteSqlString(s, 'snowflake')).join(', ');
      opts.push(`NULL_IF = (${vals})`);
    }
    lines.push(`FILE_FORMAT = (\n  ${opts.join('\n  ')}\n)`);
    if (matchByColumnName) {
      if (formatType === 'csv') {
        warnings.push('MATCH_BY_COLUMN_NAME does not apply to CSV: CSV loads positionally. It works for Parquet, Avro, ORC and JSON, where column names travel with the file.');
      } else {
        lines.push('MATCH_BY_COLUMN_NAME = CASE_INSENSITIVE');
      }
    }
  }

  if (pattern.trim()) lines.push(`PATTERN = '${pattern.trim().replace(/'/g, "''")}'`);
  lines.push(`ON_ERROR = ${onError.toUpperCase()}`);
  if (purge) lines.push('PURGE = TRUE');
  if (force) lines.push('FORCE = TRUE');
  const sql = `${lines.join('\n')};`;

  if (onError === 'continue') warnings.push('ON_ERROR = CONTINUE loads the good rows and skips the bad ones silently. Always follow it with the VALIDATE / COPY_HISTORY checks below, or bad rows vanish without a trace.');
  if (onError === 'skip_file') warnings.push('ON_ERROR = SKIP_FILE drops a whole file on its first bad row. One malformed record can discard a day of data; check COPY_HISTORY row counts per file.');
  if (purge) warnings.push('PURGE = TRUE deletes files from the stage after a successful load. With an external stage that is your only copy gone; keep PURGE off until the load is proven.');
  if (force) warnings.push('FORCE = TRUE reloads files Snowflake already loaded (load history normally skips them for 64 days). Expect duplicates unless the target is truncated or deduped downstream.');
  if (formatType === 'csv' && skipHeader === 0) warnings.push('SKIP_HEADER = 0: if the CSV has a header row it will be loaded as data (or fail type conversion). Most CSV drops need SKIP_HEADER = 1.');
  if (pattern.trim()) warnings.push('PATTERN is a regular expression matched against the full file path in the stage, not a glob: use .*\\.csv\\.gz style patterns, and test with LIST first.');

  const validationSql =
    `-- 1. See what is actually in the stage before loading\n` +
    `LIST ${from};\n\n` +
    `-- 2. Dry-run: parse files without loading (no rows are inserted)\n` +
    `COPY INTO ${target}\nFROM ${from}\n` +
    (formatName.trim()
      ? `FILE_FORMAT = (FORMAT_NAME = '${formatName.trim()}')\n`
      : `FILE_FORMAT = (TYPE = ${formatType.toUpperCase()}${formatType === 'csv' && skipHeader > 0 ? ` SKIP_HEADER = ${skipHeader}` : ''})\n`) +
    `VALIDATION_MODE = ${validationMode.toUpperCase()};\n\n` +
    `-- 3. After a load with ON_ERROR = CONTINUE, inspect rejected rows\n` +
    `--    (use the query ID of the COPY statement)\n` +
    `SELECT * FROM TABLE(VALIDATE(${target}, JOB_ID => '<copy_query_id>'));\n\n` +
    `-- 4. Load history: rows loaded / parsed / errors per file\n` +
    `SELECT file_name, row_count, row_parsed, error_count, status, last_load_time\n` +
    `FROM TABLE(INFORMATION_SCHEMA.COPY_HISTORY(\n` +
    `  TABLE_NAME => '${target}',\n` +
    `  START_TIME => DATEADD(hours, -24, CURRENT_TIMESTAMP())))\n` +
    `ORDER BY last_load_time DESC;`;

  return { sql, validationSql, warnings, errors };
}

/* ------------------------------------------------------------------ B2 -- */

export function buildTask({
  name = 'load_orders_task',
  warehouse = 'etl_wh',
  serverless = false,
  scheduleType = 'cron', // cron | interval | after
  cron = '0 6 * * *',
  timezone = 'Asia/Kolkata',
  intervalMinutes = 60,
  afterTasks = '',
  whenStream = '',
  body = 'CALL load_orders();',
  suspendAfterFailures = 0,
  allowOverlap = false,
} = {}) {
  const warnings = [];
  const errors = [];
  const parents = parseColumnList(afterTasks);
  if (!isValidIdent(name)) errors.push(`Task name "${name}" is not a plain identifier.`);
  if (!serverless && !warehouse.trim()) errors.push('A warehouse is required unless the task is serverless (managed compute).');
  if (!body.trim()) errors.push('The task body (the SQL it runs) is empty.');
  if (scheduleType === 'cron') {
    const fields = cron.trim().split(/\s+/).filter(Boolean);
    if (fields.length !== 5) errors.push(`Snowflake cron needs exactly 5 fields (minute hour day-of-month month day-of-week); found ${fields.length}. Seconds/year fields from Quartz/EventBridge do not belong here.`);
    if (!timezone.trim()) errors.push('Cron schedules need an explicit time zone (e.g. UTC, Asia/Kolkata); Snowflake will not guess one.');
    if (parents.length) errors.push('A task cannot have both SCHEDULE and AFTER: child tasks in a graph are triggered by their parents, only the root task carries the schedule.');
  }
  if (scheduleType === 'interval' && (!Number.isFinite(intervalMinutes) || intervalMinutes < 1)) {
    errors.push('Interval must be at least 1 minute.');
  }
  if (scheduleType === 'after' && !parents.length) errors.push('AFTER mode needs at least one parent task name.');
  if (whenStream.trim() && !isValidIdent(whenStream.trim())) errors.push(`Stream name "${whenStream}" is not a plain identifier.`);
  if (errors.length) return { sql: '', opsSql: '', warnings, errors };

  const lines = [`CREATE OR REPLACE TASK ${name}`];
  if (serverless) {
    lines.push('  USER_TASK_MANAGED_INITIAL_WAREHOUSE_SIZE = \'XSMALL\'');
  } else {
    lines.push(`  WAREHOUSE = ${warehouse.trim()}`);
  }
  if (scheduleType === 'cron') lines.push(`  SCHEDULE = 'USING CRON ${cron.trim()} ${timezone.trim()}'`);
  if (scheduleType === 'interval') lines.push(`  SCHEDULE = '${Math.round(intervalMinutes)} MINUTE'`);
  if (scheduleType === 'after') lines.push(`  AFTER ${parents.join(', ')}`);
  if (allowOverlap) lines.push('  ALLOW_OVERLAPPING_EXECUTION = TRUE');
  if (suspendAfterFailures > 0) lines.push(`  SUSPEND_TASK_AFTER_NUM_FAILURES = ${Math.round(suspendAfterFailures)}`);
  if (whenStream.trim()) lines.push(`  WHEN SYSTEM$STREAM_HAS_DATA('${whenStream.trim()}')`);
  const bodySql = body.trim().replace(/;$/, '');
  lines.push(`AS\n${bodySql};`);
  const sql = lines.join('\n');

  // Resume order: children first, root last. Suspending is the reverse.
  const resumeOrder = scheduleType === 'after' ? [name, ...parents] : [name];
  const opsSql =
    `-- Tasks are created SUSPENDED. Resume children first, root last,\n` +
    `-- or the root can fire before its children are listening:\n` +
    resumeOrder.map((t) => `ALTER TASK ${t} RESUME;`).join('\n') +
    `\n\n-- Or resume a whole graph from its root in one call:\n` +
    `-- SELECT SYSTEM$TASK_DEPENDENTS_ENABLE('<root_task>');\n\n` +
    `-- Check state and recent runs:\n` +
    `SHOW TASKS LIKE '${name}';\n` +
    `SELECT name, state, scheduled_time, completed_time, error_message\n` +
    `FROM TABLE(INFORMATION_SCHEMA.TASK_HISTORY(\n` +
    `  TASK_NAME => '${name}',\n` +
    `  SCHEDULED_TIME_RANGE_START => DATEADD(hours, -24, CURRENT_TIMESTAMP())))\n` +
    `ORDER BY scheduled_time DESC;\n\n` +
    `-- To stop the graph: suspend the ROOT first, then children.\n` +
    `-- ALTER TASK <root_task> SUSPEND;`;

  warnings.push('CREATE OR REPLACE TASK leaves the task suspended (and replacing a root task suspends its graph). Nothing runs until you RESUME, children first and root last.');
  if (whenStream.trim()) {
    warnings.push('WHEN SYSTEM$STREAM_HAS_DATA is checked on the schedule: the task wakes, finds no new data, and skips without consuming the stream offset. The check itself is cheap, but a 1-minute schedule still wakes the task 1,440 times a day.');
    if (scheduleType === 'after') warnings.push('WHEN on a child task is evaluated when the parent finishes; if the stream is empty the child is skipped for that graph run.');
  }
  if (!allowOverlap) warnings.push('ALLOW_OVERLAPPING_EXECUTION defaults to FALSE: if a run overruns the next schedule, the next run is skipped, not queued. For hourly loads that occasionally take 70 minutes, that silently drops an hour.');
  if (serverless) warnings.push('Serverless tasks bill per run with a per-second rate and no warehouse to size, but you lose warehouse-level resource monitors and multi-cluster scaling. Good for small, frequent tasks; measure before moving heavy ETL.');
  return { sql, opsSql, warnings, errors };
}

/* ------------------------------------------------------------------ B3 -- */

export function estimatePruning({
  partitionsScanned,
  partitionsTotal,
  bytesScannedGB = 0,
  tableBytesGB = 0,
  rowsScanned = 0,
  rowsReturned = 0,
  seconds = 0,
  creditsPerHour = 1,
  creditPrice = 2, // editable example rate, not a quoted list price
  runsPerMonth = 30,
  targetScannedPct = 10,
} = {}) {
  const warnings = [];
  const errors = [];
  const scanned = Number(partitionsScanned);
  const total = Number(partitionsTotal);
  if (!Number.isFinite(scanned) || !Number.isFinite(total) || total <= 0 || scanned < 0) {
    errors.push('Enter partitions scanned and partitions total from the query profile (both must be numbers, total above zero).');
  } else if (scanned > total) {
    errors.push(`Partitions scanned (${scanned}) cannot exceed partitions total (${total}). Check the two numbers in the query profile: scanned is the smaller one.`);
  }
  if (Number(seconds) < 0 || Number(creditsPerHour) < 0 || Number(creditPrice) < 0 || Number(runsPerMonth) < 0) {
    errors.push('Seconds, credits/hour, credit price and runs/month cannot be negative.');
  }
  if (errors.length) return { errors, warnings };

  const scannedPct = (scanned / total) * 100;
  const pruningPct = 100 - scannedPct;
  const avgPartitionMB = tableBytesGB > 0 ? (tableBytesGB * 1024) / total : null;
  const selectivity = rowsScanned > 0 && rowsReturned >= 0 ? rowsReturned / rowsScanned : null;

  const creditsPerRun = (Number(creditsPerHour) * Number(seconds)) / 3600;
  const costPerRun = creditsPerRun * Number(creditPrice);
  const monthlyCost = costPerRun * Number(runsPerMonth);
  // Scan-bound assumption: if pruning improves to the target scanned share,
  // runtime (and therefore credits) scales with partitions scanned.
  const target = Math.min(Math.max(Number(targetScannedPct) || 10, 0.1), 100);
  const improvementFactor = scannedPct > target ? target / scannedPct : 1;
  const potentialMonthlySaving = monthlyCost * (1 - improvementFactor);
  const wastedSharePct = scannedPct > target ? ((scannedPct - target) / scannedPct) * 100 : 0;

  let verdict;
  let verdictDetail;
  if (scannedPct <= 5) {
    verdict = 'Excellent pruning';
    verdictDetail = 'The filter is eliminating almost every micro-partition. Clustering would add cost for near-zero gain; leave the table alone and look at joins or warehouse size if the query is still slow.';
  } else if (scannedPct <= 20) {
    verdict = 'Good pruning';
    verdictDetail = 'Most partitions are skipped. Clustering only pays if this exact filter runs constantly and the remaining scan is still the dominant cost.';
  } else if (scannedPct <= 50) {
    verdict = 'Partial pruning';
    verdictDetail = 'Half or more of the table is being read. Check that the filter column matches how data is naturally ordered (usually load date), avoid functions on the filter column, and consider a clustering key on the filter column if the query is frequent.';
  } else if (scannedPct < 100) {
    verdict = 'Poor pruning';
    verdictDetail = 'The predicate barely eliminates partitions. Common causes: filtering on a high-cardinality ID, wrapping the column in a function, or data loaded in an order unrelated to the filter. A clustering key (or re-sorting on load) is likely to pay for itself.';
  } else {
    verdict = 'No pruning at all';
    verdictDetail = 'Every partition was scanned: either there is no usable filter, the filter column has no min/max separation between partitions, or the table is too small/young to have useful metadata. Check the predicate first; clustering cannot fix a missing WHERE clause.';
  }

  if (total < 100) warnings.push(`Only ${total} partitions: pruning percentages are noisy on small tables, and clustering a table this size rarely pays. Snowflake micro-partitions hold roughly 50-500 MB compressed, so small tables prune coarsely by nature.`);
  if (selectivity != null && selectivity < 0.001 && scannedPct > 50) {
    warnings.push('Selectivity is tiny (rows returned are under 0.1% of rows scanned) while most partitions are read: this is the classic clustering/search-optimization candidate, or a sign the filter belongs on a differently ordered table.');
  }
  if (Number(seconds) > 0 && Number(seconds) < 60) {
    warnings.push('Runs under 60 seconds still bill the 60-second warehouse resume minimum if the warehouse was suspended. Frequent short queries are often cheaper on a warehouse that stays warm a little longer (higher auto-suspend).');
  }
  warnings.push('Cost math assumes the query is scan-bound and runtime scales with partitions scanned. Joins, spills and result size break that assumption; treat the saving as an upper bound, not a promise.');

  return {
    errors,
    warnings,
    scannedPct,
    pruningPct,
    avgPartitionMB,
    selectivity,
    creditsPerRun,
    costPerRun,
    monthlyCost,
    potentialMonthlySaving,
    wastedSharePct,
    verdict,
    verdictDetail,
  };
}
