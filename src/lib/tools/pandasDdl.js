// pandas DataFrame -> SQL DDL. Pure functions, no I/O.
// Accepts df.info() output, df.dtypes output, "column: dtype" lines, or a
// CSV head (header + sample rows, types inferred and labelled as inferred).

const TYPE_MAP = {
  // dtype base -> per-dialect SQL type
  int64: { snowflake: 'NUMBER(38,0)', postgres: 'BIGINT', bigquery: 'INT64', duckdb: 'BIGINT', mysql: 'BIGINT' },
  int32: { snowflake: 'NUMBER(10,0)', postgres: 'INTEGER', bigquery: 'INT64', duckdb: 'INTEGER', mysql: 'INT' },
  int16: { snowflake: 'NUMBER(5,0)', postgres: 'SMALLINT', bigquery: 'INT64', duckdb: 'SMALLINT', mysql: 'SMALLINT' },
  int8: { snowflake: 'NUMBER(3,0)', postgres: 'SMALLINT', bigquery: 'INT64', duckdb: 'TINYINT', mysql: 'TINYINT' },
  uint64: { snowflake: 'NUMBER(38,0)', postgres: 'NUMERIC(20,0)', bigquery: 'NUMERIC', duckdb: 'UBIGINT', mysql: 'BIGINT UNSIGNED' },
  float64: { snowflake: 'FLOAT', postgres: 'DOUBLE PRECISION', bigquery: 'FLOAT64', duckdb: 'DOUBLE', mysql: 'DOUBLE' },
  float32: { snowflake: 'FLOAT', postgres: 'REAL', bigquery: 'FLOAT64', duckdb: 'FLOAT', mysql: 'FLOAT' },
  bool: { snowflake: 'BOOLEAN', postgres: 'BOOLEAN', bigquery: 'BOOL', duckdb: 'BOOLEAN', mysql: 'BOOLEAN' },
  boolean: { snowflake: 'BOOLEAN', postgres: 'BOOLEAN', bigquery: 'BOOL', duckdb: 'BOOLEAN', mysql: 'BOOLEAN' },
  object: { snowflake: 'VARCHAR', postgres: 'TEXT', bigquery: 'STRING', duckdb: 'VARCHAR', mysql: 'TEXT' },
  string: { snowflake: 'VARCHAR', postgres: 'TEXT', bigquery: 'STRING', duckdb: 'VARCHAR', mysql: 'TEXT' },
  category: { snowflake: 'VARCHAR', postgres: 'TEXT', bigquery: 'STRING', duckdb: 'VARCHAR', mysql: 'VARCHAR(255)' },
  'datetime64[ns]': { snowflake: 'TIMESTAMP_NTZ', postgres: 'TIMESTAMP', bigquery: 'DATETIME', duckdb: 'TIMESTAMP', mysql: 'DATETIME' },
  'datetime64[us]': { snowflake: 'TIMESTAMP_NTZ', postgres: 'TIMESTAMP', bigquery: 'DATETIME', duckdb: 'TIMESTAMP', mysql: 'DATETIME' },
  date: { snowflake: 'DATE', postgres: 'DATE', bigquery: 'DATE', duckdb: 'DATE', mysql: 'DATE' },
};
export const DIALECTS = Object.keys(TYPE_MAP.int64);

function sqlType(dtypeRaw, dialect, warnings, column) {
  const dtype = dtypeRaw.trim().toLowerCase().replace(/\s+/g, '');
  if (/^datetime64\[ns,/.test(dtype) || /^datetime64\[us,/.test(dtype)) {
    const tz = { snowflake: 'TIMESTAMP_TZ', postgres: 'TIMESTAMPTZ', bigquery: 'TIMESTAMP', duckdb: 'TIMESTAMPTZ', mysql: 'TIMESTAMP' };
    warnings.push(`${column}: timezone-aware ${dtypeRaw} mapped to ${tz[dialect]} — confirm the warehouse stores the offset you expect.`);
    return tz[dialect];
  }
  if (/^timedelta64/.test(dtype)) {
    warnings.push(`${column}: timedelta has no direct warehouse type; mapped to BIGINT nanoseconds. Convert deliberately.`);
    return TYPE_MAP.int64[dialect];
  }
  const nullable = { int64: 'int64', int32: 'int32', boolean: 'boolean', string: 'string' };
  const base = dtype.replace(/^(int|float)/, (m) => m); // keep as-is
  const key = TYPE_MAP[dtype] ? dtype : nullable[dtype] || base;
  if (TYPE_MAP[key]) {
    if (key === 'object') warnings.push(`${column}: pandas object is ambiguous (strings, mixed types, lists). Mapped to text — check the real values before loading.`);
    if (key === 'category') warnings.push(`${column}: category mapped to text; the category list itself is not preserved in DDL.`);
    return TYPE_MAP[key][dialect];
  }
  warnings.push(`${column}: unrecognised dtype "${dtypeRaw}" mapped to text. Fix the dtype in pandas first if that is wrong.`);
  return TYPE_MAP.object[dialect];
}

export function parsePandasInput(text) {
  const lines = String(text || '').split('\n').map((l) => l.trimEnd()).filter((l) => l.trim() !== '');
  if (!lines.length) return { errors: ['Paste df.info(), df.dtypes, "column: dtype" lines, or a CSV head.'] };
  // df.info(): " 0   order_id   1000 non-null   int64"
  const infoRows = lines.map((l) => l.match(/^\s*\d+\s+(\S+)\s+\d+\s+non-null\s+(\S+)\s*$/)).filter(Boolean);
  if (infoRows.length >= 1 && infoRows.length >= lines.filter((l) => /non-null/.test(l)).length && infoRows.length > 0) {
    return { format: 'df.info()', columns: infoRows.map((m) => ({ name: m[1], dtype: m[2] })) };
  }
  // df.dtypes: "order_id    int64" (+ trailing "dtype: object" line)
  const dtypeLines = lines.filter((l) => !/^dtype:/.test(l));
  const dtypeRows = dtypeLines.map((l) => l.match(/^([A-Za-z_][\w ]*?)\s{2,}(.+?)\s*$/) || l.match(/^([A-Za-z_][\w]*)\s*:\s*(.+?)\s*$/)).filter(Boolean);
  if (dtypeRows.length === dtypeLines.length && dtypeRows.length) {
    return { format: 'df.dtypes', columns: dtypeRows.map((m) => ({ name: m[1].trim(), dtype: m[2] })) };
  }
  // CSV head
  if (lines[0].includes(',')) {
    const split = (l) => l.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const header = split(lines[0]);
    const data = lines.slice(1).map(split);
    const infer = (vals) => {
      const present = vals.filter((v) => v !== '' && !/^(null|none|nan)$/i.test(v));
      if (!present.length) return 'object';
      if (present.every((v) => /^(true|false)$/i.test(v))) return 'bool';
      if (present.every((v) => /^-?\d+$/.test(v))) return present.some((v) => Math.abs(Number(v)) > 2147483647) ? 'int64' : 'int32';
      if (present.every((v) => /^-?\d*\.?\d+([eE][-+]?\d+)?$/.test(v))) return 'float64';
      if (present.every((v) => /^\d{4}-\d{2}-\d{2}$/.test(v))) return 'date';
      if (present.every((v) => /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(v))) return 'datetime64[ns]';
      return 'object';
    };
    return { format: 'CSV head (inferred)', inferred: true,
      columns: header.map((name, i) => ({ name, dtype: infer(data.map((r) => r[i] ?? '')) })) };
  }
  return { errors: ['Could not recognise the input. Paste df.info() output, df.dtypes output, "column: dtype" lines, or a CSV head with a header row.'] };
}

const quoteIdent = (name, dialect) => {
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return dialect === 'snowflake' ? name.toUpperCase() : name;
  if (dialect === 'bigquery' || dialect === 'mysql') return `\`${name.replace(/`/g, '')}\``;
  return `"${name.replace(/"/g, '""')}"`;
};

export function generatePandasDdl(input = {}) {
  const dialect = DIALECTS.includes(input.dialect) ? input.dialect : 'snowflake';
  const table = String(input.table || '').trim();
  const errors = [];
  if (!table) errors.push('Table name is required.');
  if (table && !/^[A-Za-z_][\w.]*$/.test(table)) errors.push('Table name may contain letters, digits, underscores and dots (db.schema.table).');
  const parsed = parsePandasInput(input.text);
  if (parsed.errors) errors.push(...parsed.errors);
  if (errors.length) return { errors };
  const warnings = [];
  if (parsed.inferred) warnings.push('Types were inferred from the CSV sample rows only — a later row can break them (leading-zero codes, mixed types). Prefer pasting df.dtypes.');
  const pk = String(input.primaryKey || '').trim();
  if (pk && !parsed.columns.some((c) => c.name === pk)) warnings.push(`Primary key "${pk}" is not one of the columns, so it was left out.`);
  const cols = parsed.columns.map((c) => ({
    ...c, sqlType: sqlType(c.dtype, dialect, warnings, c.name),
  }));
  const tableSql = table.split('.').map((p) => quoteIdent(p, dialect)).join('.');
  const lines = cols.map((c) => `    ${quoteIdent(c.name, dialect)} ${c.sqlType}${pk === c.name ? ' NOT NULL' : ''}`);
  if (pk && cols.some((c) => c.name === pk)) lines.push(`    PRIMARY KEY (${quoteIdent(pk, dialect)})`);
  const ddl = `CREATE TABLE ${input.ifNotExists ? 'IF NOT EXISTS ' : ''}${tableSql} (\n${lines.join(',\n')}\n);`;
  const bareTable = table.split('.').pop();
  const toSql = [
    '# After creating the table above (or let to_sql create it and compare):',
    'df.to_sql(',
    `    name="${bareTable}",`,
    '    con=engine,  # SQLAlchemy engine for your warehouse',
    '    if_exists="append",  # "replace" drops and recreates — rarely what you want',
    '    index=False,  # set True only if the index is a real column',
    '    method="multi",',
    '    chunksize=10_000,',
    ')',
  ].join('\n');
  return { errors: [], warnings, format: parsed.format, columns: cols, ddl, toSql };
}
