// src/lib/ddlConvert.js
// CREATE TABLE dialect conversion: Snowflake <-> PostgreSQL <-> BigQuery
// <-> Databricks (Spark SQL). The point of this tool is the warnings:
// every lossy or non-portable mapping (VARIANT, ARRAY/STRUCT, clustering,
// identity columns, timezone types, string-length semantics) is reported
// per column instead of being silently approximated.

export const DIALECTS = [
  { id: 'snowflake', label: 'Snowflake' },
  { id: 'postgres', label: 'PostgreSQL' },
  { id: 'bigquery', label: 'BigQuery' },
  { id: 'databricks', label: 'Databricks' },
];

// Canonical intermediate kinds. mapType returns { type, warnings[] }.
function splitType(raw) {
  const s = String(raw || '').trim();
  const generic = s.match(/^([A-Za-z_][\w ]*?)<([\s\S]+)>$/);
  if (generic) return { base: generic[1].trim().toUpperCase(), params: null, inner: generic[2].trim(), arrayDims: 0 };
  const m = s.match(/^([A-Za-z_][\w ]*?)(?:\(([^)]*)\))?((?:\[\]| ARRAY)*)$/i);
  if (!m) return { base: s.toUpperCase(), params: null, inner: null, arrayDims: 0 };
  const dims = (m[3].match(/\[\]/g) || []).length + (/\bARRAY\b/.test(m[3]) ? 1 : 0);
  return { base: m[1].trim().toUpperCase(), params: m[2] ? m[2].split(',').map((x) => x.trim()) : null, inner: null, arrayDims: dims };
}

const INT_RANK = { TINYINT: 1, SMALLINT: 2, INT2: 2, INT: 3, INTEGER: 3, INT4: 3, BIGINT: 4, INT8: 4, INT64: 4, BYTEINT: 1 };

function warn(list, msg) { list.push(msg); }

function scalarType(base, params, from, to, warnings, colLabel) {
  const p = params || [];
  const has = (t) => base === t;
  // Integers
  if (INT_RANK[base] || has('NUMBER') && (p.length === 0 || (p[1] === '0' || p.length === 1))) {
    let rank = INT_RANK[base] || 4;
    if (has('NUMBER')) {
      const prec = parseInt(p[0] || '38', 10);
      rank = prec <= 2 ? 1 : prec <= 4 ? 2 : prec <= 9 ? 3 : 4;
      if (prec > 19 && to !== 'snowflake') warn(warnings, `${colLabel}: NUMBER(${prec},0) exceeds 64-bit integer range — mapped to a 64-bit/decimal type; values above 9.2e18 will overflow or need DECIMAL.`);
    }
    if (to === 'snowflake') return `NUMBER(${[2, 4, 9, 38][rank - 1]},0)`;
    if (to === 'bigquery') return 'INT64';
    if (to === 'postgres') return ['SMALLINT', 'SMALLINT', 'INTEGER', 'BIGINT'][rank - 1];
    return ['TINYINT', 'SMALLINT', 'INT', 'BIGINT'][rank - 1]; // databricks
  }
  if (has('NUMBER') || has('NUMERIC') || has('DECIMAL') || has('DEC') || has('BIGNUMERIC') || has('BIGDECIMAL')) {
    const prec = p[0] || (to === 'bigquery' ? null : '38');
    const scale = p[1] || '0';
    if (base === 'BIGNUMERIC' && to !== 'bigquery') warn(warnings, `${colLabel}: BIGNUMERIC precision (76 digits) has no equivalent in ${to} — capped at DECIMAL(38,${scale}); check for overflow.`);
    if (to === 'bigquery') {
      if (prec && parseInt(prec, 10) > 38) { warn(warnings, `${colLabel}: precision ${prec} exceeds BigQuery NUMERIC (38) — mapped to BIGNUMERIC.`); return `BIGNUMERIC(${prec},${scale})`; }
      return prec ? `NUMERIC(${prec},${scale})` : 'NUMERIC';
    }
    if (to === 'postgres') return prec ? `NUMERIC(${prec},${scale})` : 'NUMERIC';
    if (to === 'snowflake') return `NUMBER(${prec || 38},${scale})`;
    return `DECIMAL(${prec || 38},${scale})`;
  }
  if (has('FLOAT') || has('FLOAT4') || has('REAL')) return to === 'bigquery' ? 'FLOAT64' : to === 'databricks' ? 'FLOAT' : to === 'postgres' ? 'REAL' : 'FLOAT';
  if (has('DOUBLE') || has('DOUBLE PRECISION') || has('FLOAT8') || has('FLOAT64')) {
    if (to === 'snowflake') warn(warnings, `${colLabel}: Snowflake FLOAT is always 64-bit double — no precision loss, but the declared single/double distinction disappears.`);
    return to === 'bigquery' ? 'FLOAT64' : to === 'postgres' ? 'DOUBLE PRECISION' : to === 'databricks' ? 'DOUBLE' : 'FLOAT';
  }
  if (has('BOOLEAN') || has('BOOL')) return to === 'bigquery' ? 'BOOL' : 'BOOLEAN';
  if (['VARCHAR', 'CHAR', 'CHARACTER', 'CHARACTER VARYING', 'NVARCHAR', 'NCHAR', 'TEXT', 'STRING', 'CLOB', 'BPCHAR'].includes(base)) {
    const len = p[0] ? parseInt(p[0], 10) : null;
    if (to === 'bigquery') {
      if (len) warn(warnings, `${colLabel}: BigQuery STRING has no length limit — VARCHAR(${len}) length enforcement is lost; add a CHECK(LENGTH(...)) if it matters.`);
      return 'STRING';
    }
    if (to === 'databricks') {
      if (len && base !== 'CHAR') warn(warnings, `${colLabel}: Databricks STRING ignores length — VARCHAR(${len}) enforcement is lost (VARCHAR(n) exists but is not enforced on write in Delta).`);
      return base === 'CHAR' && len ? `CHAR(${len})` : 'STRING';
    }
    if (to === 'snowflake') {
      if (len && len > 16777216) warn(warnings, `${colLabel}: length ${len} exceeds Snowflake VARCHAR max 16,777,216 — capped.`);
      return base === 'CHAR' && len ? `CHAR(${Math.min(len, 16777216)})` : `VARCHAR(${len ? Math.min(len, 16777216) : 16777216})`;
    }
    // postgres
    if (base === 'TEXT' || base === 'STRING' || !len) return 'TEXT';
    if (len > 10485760) { warn(warnings, `${colLabel}: VARCHAR(${len}) exceeds PostgreSQL's limit — mapped to TEXT.`); return 'TEXT'; }
    return base === 'CHAR' ? `CHAR(${len})` : `VARCHAR(${len})`;
  }
  if (has('DATE')) return 'DATE';
  if (has('TIME') || has('TIME WITH TIME ZONE') || has('TIME WITHOUT TIME ZONE')) {
    if (to === 'databricks') { warn(warnings, `${colLabel}: Databricks/Spark has no TIME type — mapped to STRING; time arithmetic will need casts.`); return 'STRING'; }
    if (base.includes('WITH TIME ZONE') && to !== 'postgres') warn(warnings, `${colLabel}: TIME WITH TIME ZONE offset semantics are dropped in ${to}.`);
    return 'TIME';
  }
  if (base.startsWith('TIMESTAMP') || has('DATETIME')) {
    const tz = base === 'TIMESTAMP_TZ' || base === 'TIMESTAMP_LTZ' || base.includes('WITH TIME ZONE');
    if (to === 'snowflake') return tz ? 'TIMESTAMP_TZ' : 'TIMESTAMP_NTZ';
    if (to === 'postgres') return tz ? 'TIMESTAMPTZ' : 'TIMESTAMP';
    if (to === 'bigquery') {
      if (!tz && base !== 'DATETIME') warn(warnings, `${colLabel}: mapped to BigQuery DATETIME (no timezone). Use TIMESTAMP instead if the values are instants in UTC.`);
      return tz ? 'TIMESTAMP' : 'DATETIME';
    }
    if (!tz) warn(warnings, `${colLabel}: Databricks TIMESTAMP is timezone-adjusted (session TZ); TIMESTAMP_NTZ exists in newer runtimes — verify your runtime before relying on naive semantics.`);
    return tz ? 'TIMESTAMP' : 'TIMESTAMP_NTZ';
  }
  if (['VARIANT', 'JSON', 'JSONB', 'OBJECT'].includes(base)) {
    if (to === 'snowflake') return base === 'OBJECT' ? 'OBJECT' : 'VARIANT';
    if (to === 'postgres') { if (base === 'VARIANT') warn(warnings, `${colLabel}: Snowflake VARIANT can hold scalars, arrays and objects; PostgreSQL JSONB is the closest match but path-access syntax and type coercion differ.`); return 'JSONB'; }
    if (to === 'bigquery') { warn(warnings, `${colLabel}: mapped to BigQuery JSON — JSON path functions differ from ${from} semi-structured access; queries must be rewritten.`); return 'JSON'; }
    warn(warnings, `${colLabel}: Databricks has no VARIANT in classic Delta tables (Variant type is newer/preview) — mapped to STRING holding JSON text; use from_json / schema_of_json to query it.`);
    return 'STRING';
  }
  if (['BINARY', 'VARBINARY', 'BLOB', 'BYTEA', 'BYTES'].includes(base)) {
    return to === 'bigquery' ? 'BYTES' : to === 'postgres' ? 'BYTEA' : to === 'databricks' ? 'BINARY' : 'BINARY';
  }
  if (has('UUID')) {
    if (to === 'postgres') return 'UUID';
    warn(warnings, `${colLabel}: ${to} has no native UUID type — mapped to a 36-character string; generation/validation moves to the application.`);
    return to === 'bigquery' ? 'STRING' : to === 'snowflake' ? 'VARCHAR(36)' : 'STRING';
  }
  if (has('SERIAL') || has('BIGSERIAL') || has('SMALLSERIAL')) {
    warn(warnings, `${colLabel}: ${base} is an auto-incrementing identity in PostgreSQL — the target needs its own identity/sequence clause; a plain integer alone will not generate values.`);
    const rank = base === 'SMALLSERIAL' ? 2 : base === 'SERIAL' ? 3 : 4;
    return scalarType(['', 'SMALLINT', 'SMALLINT', 'INTEGER', 'BIGINT'][rank], null, from, to, warnings, colLabel);
  }
  if (has('INTERVAL')) {
    if (to === 'bigquery') return 'INTERVAL';
    warn(warnings, `${colLabel}: INTERVAL semantics differ across engines — mapped to STRING; review every expression that uses it.`);
    return to === 'postgres' ? 'INTERVAL' : 'STRING';
  }
  if (has('GEOGRAPHY') || has('GEOMETRY')) {
    if (to === 'bigquery') return 'GEOGRAPHY';
    if (to === 'snowflake') return base;
    warn(warnings, `${colLabel}: ${base} has no native equivalent in ${to} without extensions (PostGIS / Sedona) — mapped to STRING (WKT).`);
    return 'STRING';
  }
  warn(warnings, `${colLabel}: unrecognised type "${base}" — carried over unchanged; verify it exists in ${to}.`);
  return p.length ? `${base}(${p.join(',')})` : base;
}

// Convert STRUCT<a INT, b STRING> / MAP<k,v> inners recursively (best effort).
function convertInner(inner, from, to, warnings, colLabel) {
  return inner.split(/,(?![^<]*>)/).map((part) => {
    const m = part.trim().match(/^([A-Za-z_][\w$]*)\s+([\s\S]+)$/);
    if (m && !/^(INT|STRING|VARCHAR|BIGINT|DOUBLE|FLOAT|BOOLEAN|DATE|TIMESTAMP|DECIMAL|NUMERIC|NUMBER|TEXT|ARRAY|STRUCT|MAP)$/i.test(m[1])) {
      return `${m[1]} ${mapType(m[2].trim(), from, to, warnings, colLabel)}`;
    }
    return mapType(part.trim(), from, to, warnings, colLabel);
  }).join(', ');
}

export function mapType(rawType, from, to, warnings = [], colLabel = 'column') {
  const { base, params, inner, arrayDims } = splitType(rawType);
  let result;
  if (base === 'ARRAY' && inner != null) {
    const elem = convertInner(inner, from, to, warnings, colLabel);
    if (to === 'bigquery') result = `ARRAY<${elem}>`;
    else if (to === 'databricks') result = `ARRAY<${elem}>`;
    else if (to === 'postgres') { result = `${elem}[]`; }
    else { warn(warnings, `${colLabel}: Snowflake ARRAY is untyped (elements are VARIANT) — element type ${elem} is not enforced.`); result = 'ARRAY'; }
  } else if (base === 'STRUCT' && inner != null) {
    if (to === 'bigquery' || to === 'databricks') result = `STRUCT<${convertInner(inner, from, to, warnings, colLabel)}>`;
    else if (to === 'snowflake') { warn(warnings, `${colLabel}: STRUCT mapped to Snowflake OBJECT — field names/types are no longer enforced by the schema.`); result = 'OBJECT'; }
    else { warn(warnings, `${colLabel}: STRUCT mapped to PostgreSQL JSONB — field access becomes JSON operators; consider a composite type if the shape is stable.`); result = 'JSONB'; }
  } else if (base === 'MAP' && inner != null) {
    if (to === 'databricks') result = `MAP<${convertInner(inner, from, to, warnings, colLabel)}>`;
    else if (to === 'snowflake') { warn(warnings, `${colLabel}: MAP mapped to Snowflake OBJECT — key type is not enforced.`); result = 'OBJECT'; }
    else { warn(warnings, `${colLabel}: MAP has no direct equivalent in ${to} — mapped to ${to === 'bigquery' ? 'JSON' : 'JSONB'}; key ordering/uniqueness semantics change.`); result = to === 'bigquery' ? 'JSON' : 'JSONB'; }
  } else if (base === 'ARRAY' && inner == null) {
    // Snowflake untyped ARRAY
    if (to === 'snowflake') result = 'ARRAY';
    else if (to === 'bigquery') { warn(warnings, `${colLabel}: Snowflake ARRAY is untyped — mapped to ARRAY<JSON>; pick a real element type if the contents are homogeneous.`); result = 'ARRAY<JSON>'; }
    else if (to === 'databricks') { warn(warnings, `${colLabel}: Snowflake ARRAY is untyped — mapped to ARRAY<STRING>; pick a real element type if the contents are homogeneous.`); result = 'ARRAY<STRING>'; }
    else { warn(warnings, `${colLabel}: Snowflake ARRAY is untyped — mapped to JSONB; element access becomes JSON operators.`); result = 'JSONB'; }
  } else if (base === 'OBJECT' && inner == null && to === 'snowflake') {
    result = 'OBJECT';
  } else {
    result = scalarType(base, params, from, to, warnings, colLabel);
  }
  if (arrayDims > 0) {
    if (to === 'postgres') result += '[]'.repeat(arrayDims);
    else if (to === 'bigquery') { for (let i = 0; i < arrayDims; i += 1) result = `ARRAY<${result}>`; if (arrayDims > 1) warn(warnings, `${colLabel}: BigQuery does not allow ARRAY of ARRAY directly — nested arrays need a STRUCT wrapper; the emitted type will not compile as-is.`); }
    else if (to === 'databricks') { for (let i = 0; i < arrayDims; i += 1) result = `ARRAY<${result}>`; }
    else { warn(warnings, `${colLabel}: typed array mapped to Snowflake ARRAY (untyped VARIANT elements).`); result = 'ARRAY'; }
  }
  return result;
}

const quoteIdent = (name, to) => (to === 'bigquery' || to === 'databricks' ? `\`${name}\`` : `"${name}"`);

/**
 * Convert parsed tables (from ddlParse.parseDDL) to the target dialect.
 * Returns { ddl, warnings } where warnings are human-readable loss notes.
 */
export function convertDDL(tables, from, to) {
  const warnings = [];
  if (from === to) warnings.push('Source and target dialect are the same — output is a normalised re-print, not a conversion.');
  const statements = tables.map((t) => {
    const lines = t.columns.map((c) => {
      const label = `${t.name}.${c.name}`;
      const type = mapType(c.type, from, to, warnings, label);
      let line = `  ${quoteIdent(c.name, to)} ${type}`;
      if (c.autoIncrement) {
        if (to === 'snowflake') line += ' AUTOINCREMENT';
        else if (to === 'postgres') line += ' GENERATED BY DEFAULT AS IDENTITY';
        else if (to === 'bigquery') warn(warnings, `${label}: BigQuery has no identity/autoincrement columns — generate keys upstream (UUID, row_number, or a sequence table).`);
        else line += ' GENERATED BY DEFAULT AS IDENTITY';
      }
      if (!c.nullable) line += ' NOT NULL';
      if (c.default != null) {
        line += ` DEFAULT ${c.default}`;
        if (/CURRENT_TIMESTAMP|NOW\(\)|SYSDATE|UUID_STRING|GENERATE_UUID/i.test(c.default)) {
          warn(warnings, `${label}: default expression ${c.default} is dialect-specific — check the ${to} equivalent (e.g. CURRENT_TIMESTAMP() vs now() vs GENERATE_UUID()).`);
        }
      }
      return line;
    });
    if (t.primaryKey.length) {
      if (to === 'bigquery') warn(warnings, `${t.name}: BigQuery PRIMARY KEY is informational only (not enforced) — duplicates will not be rejected.`);
      if (to === 'databricks') warn(warnings, `${t.name}: Databricks/Delta PRIMARY KEY is informational (RELY/NORELY) and not enforced on write — enforce uniqueness in the pipeline.`);
      if (to === 'snowflake') warn(warnings, `${t.name}: Snowflake PRIMARY KEY/UNIQUE are informational and not enforced (except NOT NULL) — duplicates will not be rejected.`);
      lines.push(`  PRIMARY KEY (${t.primaryKey.map((c) => quoteIdent(c, to)).join(', ')})`);
    }
    for (const fk of t.foreignKeys) {
      if (to !== 'postgres') warn(warnings, `${t.name}: FOREIGN KEY to ${fk.refTable} is not enforced in ${to} (informational metadata only) — referential integrity must be checked in the pipeline.`);
      lines.push(`  FOREIGN KEY (${fk.columns.map((c) => quoteIdent(c, to)).join(', ')}) REFERENCES ${quoteIdent(fk.refTable, to)}${fk.refColumns.length ? ` (${fk.refColumns.map((c) => quoteIdent(c, to)).join(', ')})` : ''}`);
    }
    for (const u of t.uniques) lines.push(`  UNIQUE (${u.map((c) => quoteIdent(c, to)).join(', ')})`);
    let stmt = `CREATE TABLE ${quoteIdent(t.name, to)} (\n${lines.join(',\n')}\n)`;
    if (t.options) {
      warn(warnings, `${t.name}: source table options "${t.options.slice(0, 120)}" were not converted — partitioning/clustering must be redesigned for ${to} (BigQuery PARTITION BY/CLUSTER BY, Snowflake CLUSTER BY, Databricks liquid clustering / PARTITIONED BY).`);
      stmt += `;\n-- source options not converted: ${t.options}`;
    } else stmt += ';';
    return stmt;
  });
  return { ddl: statements.join('\n\n'), warnings: [...new Set(warnings)] };
}
