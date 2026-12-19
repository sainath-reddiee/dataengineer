// src/lib/ddlParse.js
// Dependency-free CREATE TABLE parser shared by the ERD generator and the
// DDL dialect converter. Handles Snowflake / PostgreSQL / BigQuery /
// Databricks-flavoured DDL: quoted identifiers, schema-qualified names,
// parameterised and nested types (ARRAY<STRUCT<...>>, VARCHAR[]), inline
// and table-level PRIMARY KEY / FOREIGN KEY / UNIQUE, defaults, comments.
// It is a structural parser, not a full SQL grammar: CHECK expressions,
// generated-column expressions and vendor table options are captured as
// warnings, never silently dropped.

export const MAX_DDL_CHARS = 200000; // ~200 KB of pasted DDL
export const MAX_TABLES = 100;

const IDENT = String.raw`(?:"(?:[^"]|"")+"|\`(?:[^\`]|\`\`)+\`|\[[^\]]+\]|[A-Za-z_][\w$]*)`;

export function unquoteIdent(raw) {
  const s = String(raw || '').trim();
  if (s.startsWith('"') && s.endsWith('"')) return s.slice(1, -1).replace(/""/g, '"');
  if (s.startsWith('`') && s.endsWith('`')) return s.slice(1, -1).replace(/``/g, '`');
  if (s.startsWith('[') && s.endsWith(']')) return s.slice(1, -1);
  return s;
}

function stripComments(sql) {
  let out = '';
  let i = 0;
  while (i < sql.length) {
    const two = sql.slice(i, i + 2);
    if (two === '--') { const e = sql.indexOf('\n', i); i = e === -1 ? sql.length : e; continue; }
    if (two === '/*') { const e = sql.indexOf('*/', i + 2); i = e === -1 ? sql.length : e + 2; out += ' '; continue; }
    const ch = sql[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === ch) { if (sql[j + 1] === ch) { j += 2; continue; } break; }
        j += 1;
      }
      out += sql.slice(i, Math.min(j + 1, sql.length));
      i = j + 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

// Split on top-level semicolons (paren / quote aware).
export function splitStatements(sql) {
  const parts = [];
  let depth = 0; let start = 0; let quote = null;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (quote) {
      if (ch === quote) { if (sql[i + 1] === quote) i += 1; else quote = null; }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') quote = ch;
    else if (ch === '(' || ch === '<') depth += 1;
    else if (ch === ')' || ch === '>') depth = Math.max(0, depth - 1);
    else if (ch === ';' && depth === 0) { parts.push(sql.slice(start, i)); start = i + 1; }
  }
  const tail = sql.slice(start);
  if (tail.trim()) parts.push(tail);
  return parts.map((p) => p.trim()).filter(Boolean);
}

// Split a parenthesised body on top-level commas.
function splitTopLevel(body) {
  const parts = [];
  let depth = 0; let start = 0; let quote = null;
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (quote) {
      if (ch === quote) { if (body[i + 1] === quote) i += 1; else quote = null; }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') quote = ch;
    else if (ch === '(' || ch === '<' || ch === '[') depth += 1;
    else if (ch === ')' || ch === '>' || ch === ']') depth -= 1;
    else if (ch === ',' && depth === 0) { parts.push(body.slice(start, i)); start = i + 1; }
  }
  parts.push(body.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
}

// Index of the ')' matching the '(' at openIdx, quote aware. -1 if none.
function matchingParen(s, openIdx) {
  let depth = 0; let quote = null;
  for (let i = openIdx; i < s.length; i += 1) {
    const ch = s[i];
    if (quote) {
      if (ch === quote) { if (s[i + 1] === quote) i += 1; else quote = null; }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') quote = ch;
    else if (ch === '(') depth += 1;
    else if (ch === ')') { depth -= 1; if (depth === 0) return i; }
  }
  return -1;
}

const MULTI_WORD_TYPES = [
  'DOUBLE PRECISION', 'TIMESTAMP WITH TIME ZONE', 'TIMESTAMP WITHOUT TIME ZONE',
  'TIME WITH TIME ZONE', 'TIME WITHOUT TIME ZONE', 'BIT VARYING', 'CHARACTER VARYING',
  'NATIONAL CHARACTER', 'TIMESTAMP_LTZ', 'TIMESTAMP_NTZ', 'TIMESTAMP_TZ',
];

// Read a type starting at pos in `rest`. Returns { type, consumed }.
function readType(rest) {
  const upper = rest.toUpperCase();
  let base = null;
  for (const mw of MULTI_WORD_TYPES) {
    if (upper.startsWith(mw) && !/[\w$]/.test(upper[mw.length] || '')) { base = mw; break; }
  }
  if (!base) {
    const m = rest.match(/^[A-Za-z_][\w$]*/);
    if (!m) return null;
    base = m[0].toUpperCase();
  }
  let i = base.length;
  let suffix = '';
  // Nested generic: ARRAY<...>, STRUCT<...>, MAP<k,v> (BigQuery / Databricks)
  const lt = rest.slice(i).match(/^\s*</);
  if (lt) {
    let depth = 0; let j = i + lt[0].length - 1;
    for (; j < rest.length; j += 1) {
      if (rest[j] === '<') depth += 1;
      else if (rest[j] === '>') { depth -= 1; if (depth === 0) break; }
    }
    if (j >= rest.length) return { type: rest.trim().toUpperCase(), consumed: rest.length, unbalanced: true };
    suffix = rest.slice(i, j + 1).replace(/\s+/g, ' ').trim().toUpperCase();
    i = j + 1;
  } else {
    const paren = rest.slice(i).match(/^\s*\(([^()]*)\)/);
    if (paren) { suffix = `(${paren[1].replace(/\s+/g, '')})`; i += paren[0].length; }
  }
  // Array suffixes: VARCHAR[], INT[][] (Postgres), STRING ARRAY handled by caller words
  while (/^\s*\[\s*\]/.test(rest.slice(i))) {
    const m = rest.slice(i).match(/^\s*\[\s*\]/);
    suffix += '[]';
    i += m[0].length;
  }
  const arrayWord = rest.slice(i).match(/^\s+ARRAY\b/i);
  if (arrayWord && !suffix.includes('<')) { suffix += ' ARRAY'; i += arrayWord[0].length; }
  return { type: (base + suffix).trim(), consumed: i };
}

function parseColumnList(text) {
  return splitTopLevel(text).map((c) => unquoteIdent(c.trim().split(/\s+/)[0]));
}

function parseTableBody(body, table, warnings) {
  for (const item of splitTopLevel(body)) {
    const upper = item.toUpperCase();
    let m;
    if (/^(CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\b/.test(upper)) {
      const open = item.indexOf('('); const close = matchingParen(item, open);
      if (open !== -1 && close !== -1) table.primaryKey = parseColumnList(item.slice(open + 1, close));
      continue;
    }
    if (/^(CONSTRAINT\s+\S+\s+)?FOREIGN\s+KEY\b/.test(upper)) {
      m = item.match(new RegExp(
        String.raw`FOREIGN\s+KEY\s*\(([^)]*)\)\s*REFERENCES\s+(${IDENT}(?:\s*\.\s*${IDENT}){0,2})\s*(?:\(([^)]*)\))?`, 'i'));
      if (m) {
        table.foreignKeys.push({
          columns: parseColumnList(m[1]),
          refTable: splitQualified(m[2]).pop(),
          refQualified: m[2].trim(),
          refColumns: m[3] ? parseColumnList(m[3]) : [],
          inferred: false,
        });
      } else warnings.push(`Could not parse FOREIGN KEY clause in ${table.name}: "${item.slice(0, 80)}"`);
      continue;
    }
    if (/^(CONSTRAINT\s+\S+\s+)?UNIQUE\b/.test(upper)) {
      const open = item.indexOf('('); const close = matchingParen(item, open);
      if (open !== -1 && close !== -1) table.uniques.push(parseColumnList(item.slice(open + 1, close)));
      continue;
    }
    if (/^(CONSTRAINT\s+\S+\s+)?CHECK\b/.test(upper)) {
      warnings.push(`CHECK constraint on ${table.name} noted but not modelled: "${item.slice(0, 80)}"`);
      continue;
    }
    if (/^(KEY|INDEX|EXCLUDE|LIKE)\b/.test(upper)) {
      warnings.push(`Skipped non-column clause in ${table.name}: "${item.slice(0, 80)}"`);
      continue;
    }
    // Column definition: name type [constraints...]
    m = item.match(new RegExp(String.raw`^(${IDENT})\s+([\s\S]+)$`));
    if (!m) { warnings.push(`Could not parse line in ${table.name}: "${item.slice(0, 80)}"`); continue; }
    const col = {
      name: unquoteIdent(m[1]), type: '', nullable: true, primaryKey: false,
      unique: false, default: null, references: null, comment: null, autoIncrement: false,
    };
    const rest = m[2].trim();
    const t = readType(rest);
    if (!t) { warnings.push(`No type found for ${table.name}.${col.name}`); continue; }
    col.type = t.type;
    if (t.unbalanced) warnings.push(`Unbalanced <...> in type of ${table.name}.${col.name}`);
    const tail = rest.slice(t.consumed);
    const tailUpper = tail.toUpperCase();
    if (/\bNOT\s+NULL\b/.test(tailUpper)) col.nullable = false;
    if (/\bPRIMARY\s+KEY\b/.test(tailUpper)) { col.primaryKey = true; col.nullable = false; }
    if (/\bUNIQUE\b/.test(tailUpper)) col.unique = true;
    if (/\b(AUTOINCREMENT|AUTO_INCREMENT|SERIAL|IDENTITY)\b/.test(tailUpper) || /^(SERIAL|BIGSERIAL|SMALLSERIAL)$/.test(col.type)) col.autoIncrement = true;
    const def = tail.match(/\bDEFAULT\s+('(?:[^']|'')*'|\([^)]*\)|[^\s,]+(?:\([^)]*\))?)/i);
    if (def) col.default = def[1];
    const ref = tail.match(new RegExp(
      String.raw`REFERENCES\s+(${IDENT}(?:\s*\.\s*${IDENT}){0,2})\s*(?:\(([^)]*)\))?`, 'i'));
    if (ref) {
      col.references = {
        table: splitQualified(ref[1]).pop(),
        qualified: ref[1].trim(),
        column: ref[2] ? parseColumnList(ref[2])[0] : null,
      };
    }
    const comment = tail.match(/\bCOMMENT\s+'((?:[^']|'')*)'/i);
    if (comment) col.comment = comment[1].replace(/''/g, "'");
    if (/\bGENERATED\b/.test(tailUpper)) warnings.push(`${table.name}.${col.name} is a generated column — expression not modelled.`);
    table.columns.push(col);
  }
  // Fold inline PK / FK into table-level lists.
  for (const col of table.columns) {
    if (col.primaryKey && !table.primaryKey.includes(col.name)) table.primaryKey.push(col.name);
    if (col.references) {
      table.foreignKeys.push({
        columns: [col.name], refTable: col.references.table,
        refQualified: col.references.qualified,
        refColumns: col.references.column ? [col.references.column] : [], inferred: false,
      });
    }
  }
  for (const pk of table.primaryKey) {
    const col = table.columns.find((c) => c.name.toLowerCase() === pk.toLowerCase());
    if (col) { col.primaryKey = true; col.nullable = false; }
  }
}

/**
 * Parse one or more CREATE TABLE statements.
 * Returns { tables, errors, warnings } — never throws on bad input.
 */
export function parseDDL(input) {
  const errors = [];
  const warnings = [];
  const tables = [];
  const text = String(input || '');
  if (!text.trim()) return { tables, errors: ['Paste at least one CREATE TABLE statement.'], warnings };
  if (text.length > MAX_DDL_CHARS) {
    return { tables, errors: [`Input is ${text.length.toLocaleString()} characters; the cap is ${MAX_DDL_CHARS.toLocaleString()} (~200 KB). Split the DDL and convert it in batches.`], warnings };
  }
  const statements = splitStatements(stripComments(text));
  let createCount = 0;
  for (const stmt of statements) {
    const head = stmt.match(new RegExp(
      String.raw`^CREATE\s+(?:OR\s+REPLACE\s+)?(?:GLOBAL\s+|LOCAL\s+)?(?:TEMP(?:ORARY)?\s+|TRANSIENT\s+|EXTERNAL\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(${IDENT}(?:\s*\.\s*${IDENT}){0,2})`, 'i'));
    if (!head) {
      if (/^CREATE\b/i.test(stmt)) warnings.push(`Skipped non-table statement: "${stmt.slice(0, 70).replace(/\s+/g, ' ')}…"`);
      else if (stmt.trim()) warnings.push(`Skipped statement that is not CREATE TABLE: "${stmt.slice(0, 70).replace(/\s+/g, ' ')}…"`);
      continue;
    }
    createCount += 1;
    if (createCount > MAX_TABLES) { errors.push(`More than ${MAX_TABLES} tables — only the first ${MAX_TABLES} were parsed.`); break; }
    const qualified = head[1].trim();
    const parts = splitQualified(qualified);
    const table = {
      name: parts[parts.length - 1],
      schema: parts.length > 1 ? parts.slice(0, -1).join('.') : null,
      qualified,
      columns: [], primaryKey: [], foreignKeys: [], uniques: [], options: '',
    };
    const afterName = stmt.slice(head[0].length);
    if (/\bAS\s+(SELECT|WITH)\b/i.test(afterName) && !afterName.trim().startsWith('(')) {
      errors.push(`${table.name}: CREATE TABLE AS SELECT has no column list to parse — paste the explicit column DDL instead.`);
      continue;
    }
    const open = afterName.indexOf('(');
    if (open === -1) { errors.push(`${table.name}: no column list "(...)" found.`); continue; }
    const close = matchingParen(afterName, open);
    if (close === -1) { errors.push(`${table.name}: unbalanced parentheses in the column list.`); continue; }
    table.options = afterName.slice(close + 1).trim().replace(/\s+/g, ' ');
    parseTableBody(afterName.slice(open + 1, close), table, warnings);
    if (!table.columns.length) errors.push(`${table.name}: no columns could be parsed.`);
    else tables.push(table);
  }
  if (!tables.length && !errors.length) errors.push('No CREATE TABLE statement found. Check the input starts with CREATE TABLE.');
  const seen = new Set();
  for (const t of tables) {
    const key = t.name.toLowerCase();
    if (seen.has(key)) warnings.push(`Table "${t.name}" is defined more than once — later definitions may shadow earlier ones in exports.`);
    seen.add(key);
  }
  return { tables, errors, warnings };
}

export function splitQualified(qualified) {
  const raw = String(qualified || '').trim();
  // BigQuery writes the whole path in one pair of backticks: `proj.ds.tbl`
  if (raw.startsWith('`') && raw.endsWith('`') && raw.slice(1, -1).includes('.')) {
    return raw.slice(1, -1).split('.');
  }
  const parts = [];
  let cur = ''; let quote = null;
  for (const ch of String(qualified || '')) {
    if (quote) { cur += ch; if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === '`') { quote = ch; cur += ch; continue; }
    if (ch === '.') { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur) parts.push(cur);
  return parts.map((x) => unquoteIdent(x.trim()));
}

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const singular = (s) => (s.endsWith('ies') ? `${s.slice(0, -3)}y` : s.endsWith('ses') ? s.slice(0, -2) : s.endsWith('s') ? s.slice(0, -1) : s);

/**
 * Infer relationships that are not declared: a column named <table>_id /
 * <singular>_id / id_<table> whose stem matches another table that has a
 * primary key. Every inferred edge is labelled inferred:true — callers
 * must show that label; inference is a guess, not a constraint.
 */
export function inferRelationships(tables) {
  const declared = new Set();
  for (const t of tables) {
    for (const fk of t.foreignKeys) fk.columns.forEach((c) => declared.add(`${norm(t.name)}.${norm(c)}`));
  }
  const inferred = [];
  for (const t of tables) {
    for (const col of t.columns) {
      if (declared.has(`${norm(t.name)}.${norm(col.name)}`)) continue;
      const cn = norm(col.name);
      let stem = null;
      if (cn.endsWith('id') && cn.length > 2) stem = cn.slice(0, -2);
      else if (cn.startsWith('id') && cn.length > 2) stem = cn.slice(2);
      else if (cn.endsWith('key') && cn.length > 3) stem = cn.slice(0, -3);
      if (!stem) continue;
      const stemOf = (name) => norm(name).replace(/^(dim|fct|fact|tbl|stg|int|mart)/, '');
      const target = tables.find((o) => o !== t
        && [norm(o.name), stemOf(o.name)].some((n) => n === stem || singular(n) === stem || n === singular(stem)));
      if (!target) continue;
      const refCol = target.primaryKey[0]
        || (target.columns.find((c) => norm(c.name) === 'id') || {}).name
        || null;
      inferred.push({
        fromTable: t.name, fromColumn: col.name,
        toTable: target.name, toColumn: refCol,
        inferred: true,
        reason: `column name "${col.name}" matches table "${target.name}"${refCol ? ` (key ${refCol})` : ''} — no FOREIGN KEY declared`,
      });
    }
  }
  return inferred;
}

/** All relationships: declared FKs plus (optionally) inferred ones. */
export function relationships(tables, includeInferred = true) {
  const rels = [];
  for (const t of tables) {
    for (const fk of t.foreignKeys) {
      fk.columns.forEach((c, i) => rels.push({
        fromTable: t.name, fromColumn: c, toTable: fk.refTable,
        toColumn: fk.refColumns[i] || fk.refColumns[0] || null, inferred: false,
      }));
    }
  }
  if (includeInferred) rels.push(...inferRelationships(tables));
  return rels;
}

const mermaidName = (s) => String(s).replace(/[^A-Za-z0-9_]/g, '_');

export function toMermaid(tables, includeInferred = true) {
  const lines = ['erDiagram'];
  for (const t of tables) {
    lines.push(`  ${mermaidName(t.name)} {`);
    for (const c of t.columns) {
      const flags = [c.primaryKey ? 'PK' : '', t.foreignKeys.some((fk) => fk.columns.includes(c.name)) ? 'FK' : ''].filter(Boolean).join(',');
      lines.push(`    ${c.type.replace(/[^A-Za-z0-9_]/g, '_')} ${mermaidName(c.name)}${flags ? ` "${flags}"` : ''}`);
    }
    lines.push('  }');
  }
  const known = new Set(tables.map((t) => norm(t.name)));
  for (const r of relationships(tables, includeInferred)) {
    if (!known.has(norm(r.toTable))) continue;
    const label = r.inferred ? `inferred: ${r.fromColumn}` : r.fromColumn;
    lines.push(`  ${mermaidName(r.toTable)} ||--o{ ${mermaidName(r.fromTable)} : "${label}"`);
  }
  return lines.join('\n');
}

export function toDBML(tables, includeInferred = true) {
  const out = [];
  for (const t of tables) {
    out.push(`Table ${t.name} {`);
    for (const c of t.columns) {
      const settings = [];
      if (c.primaryKey) settings.push('pk');
      if (!c.nullable && !c.primaryKey) settings.push('not null');
      if (c.unique) settings.push('unique');
      if (c.default != null) settings.push(`default: ${c.default}`);
      if (c.comment) settings.push(`note: '${c.comment.replace(/'/g, "\\'")}'`);
      out.push(`  ${c.name} ${c.type.toLowerCase()}${settings.length ? ` [${settings.join(', ')}]` : ''}`);
    }
    out.push('}', '');
  }
  const known = new Set(tables.map((t) => norm(t.name)));
  for (const r of relationships(tables, includeInferred)) {
    if (!known.has(norm(r.toTable)) || !r.toColumn) continue;
    if (r.inferred) out.push('// inferred — no FOREIGN KEY declared in the source DDL');
    out.push(`Ref: ${r.fromTable}.${r.fromColumn} > ${r.toTable}.${r.toColumn}`);
  }
  return out.join('\n').trim();
}
