// Schema drift diff: parse two schemas (CREATE TABLE DDL, JSON Schema, or a
// JSON array of {name,type,nullable}) and classify every change as breaking,
// warning or safe for downstream consumers.
//
// Breaking = existing readers/writers can fail or silently lose data:
//   column removed, type narrowed or changed incompatibly, nullable tightened
//   (NULL -> NOT NULL can break writers), NOT NULL column added with no default.
// Warning = probably fine, verify: type widened, nullable loosened, column
//   added as NOT NULL with a default, primary-key change.
// Safe = nullable column added, identical schema.

const TYPE_ALIASES = {
  int: 'integer', int4: 'integer', integer: 'integer', int8: 'bigint', bigint: 'bigint',
  int2: 'smallint', smallint: 'smallint', tinyint: 'smallint',
  float: 'float', float4: 'float', float8: 'double', double: 'double', 'double precision': 'double',
  decimal: 'numeric', numeric: 'numeric', number: 'numeric',
  varchar: 'varchar', character: 'varchar', char: 'varchar', string: 'varchar', text: 'text',
  bool: 'boolean', boolean: 'boolean',
  timestamp: 'timestamp', 'timestamp_ntz': 'timestamp', datetime: 'timestamp',
  'timestamp_tz': 'timestamptz', timestamptz: 'timestamptz',
  date: 'date', time: 'time', variant: 'variant', json: 'json', jsonb: 'json', binary: 'binary', bytes: 'binary',
};
const INT_RANK = { smallint: 1, integer: 2, bigint: 3 };
const FLOAT_RANK = { float: 1, double: 2 };

export function normalizeType(raw) {
  const m = String(raw || '').trim().toLowerCase().match(/^([a-z_ ]+?)(?:\((\d+)(?:\s*,\s*(\d+))?\))?$/);
  if (!m) return { base: String(raw || '').trim().toLowerCase(), length: null, scale: null, raw: String(raw || '') };
  const base = TYPE_ALIASES[m[1].trim()] || m[1].trim();
  return { base, length: m[2] ? Number(m[2]) : null, scale: m[3] ? Number(m[3]) : null, raw: String(raw).trim() };
}

function splitTopLevel(s) {
  const parts = [];
  let depth = 0; let cur = ''; let quote = null;
  for (const ch of s) {
    if (quote) { cur += ch; if (ch === quote) quote = null; continue; }
    if (ch === "'" || ch === '"') { quote = ch; cur += ch; continue; }
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

export function parseDdl(text) {
  const body = String(text).match(/\(([\s\S]*)\)\s*;?\s*$/);
  if (!body) throw new Error('Could not find a column list in parentheses. Paste a full CREATE TABLE statement.');
  const columns = [];
  const tablePk = [];
  for (const part of splitTopLevel(body[1])) {
    const line = part.trim().replace(/\s+/g, ' ');
    if (!line) continue;
    const pkMatch = line.match(/^(?:constraint\s+\S+\s+)?primary key\s*\(([^)]+)\)/i);
    if (pkMatch) { tablePk.push(...pkMatch[1].split(',').map((c) => c.trim().replace(/["`[\]]/g, '').toLowerCase())); continue; }
    if (/^(foreign key|unique|check|constraint|key|index)\b/i.test(line)) continue;
    const m = line.match(/^["`[]?([A-Za-z_][A-Za-z0-9_$]*)["`\]]?\s+([A-Za-z][A-Za-z0-9_]*(?:\s+(?:precision|varying))?(?:\(\d+(?:\s*,\s*\d+)?\))?)(.*)$/i);
    if (!m) throw new Error(`Could not parse column definition: "${line.slice(0, 80)}"`);
    const rest = m[3] || '';
    columns.push({
      name: m[1].toLowerCase(),
      type: normalizeType(m[2]),
      nullable: !/not\s+null/i.test(rest) && !/primary\s+key/i.test(rest),
      primaryKey: /primary\s+key/i.test(rest),
      hasDefault: /\bdefault\b/i.test(rest),
    });
  }
  for (const c of columns) if (tablePk.includes(c.name)) { c.primaryKey = true; c.nullable = false; }
  if (!columns.length) throw new Error('No columns found in the DDL.');
  return columns;
}

export function parseJsonSchema(obj) {
  if (Array.isArray(obj)) {
    if (!obj.length) throw new Error('Column array is empty.');
    return obj.map((c) => {
      if (!c || typeof c.name !== 'string' || typeof c.type !== 'string') {
        throw new Error('Each entry in a column array needs "name" and "type", e.g. {"name":"order_id","type":"bigint","nullable":false}.');
      }
      return {
        name: c.name.toLowerCase(),
        type: normalizeType(c.type),
        nullable: c.nullable !== false,
        primaryKey: Boolean(c.primaryKey || c.primary_key),
        hasDefault: Boolean(c.hasDefault || c.default !== undefined),
      };
    });
  }
  if (obj && typeof obj === 'object' && obj.properties && typeof obj.properties === 'object') {
    const required = new Set((obj.required || []).map((r) => String(r).toLowerCase()));
    const jsonType = (t) => ({ string: 'varchar', integer: 'bigint', number: 'double', boolean: 'boolean', object: 'json', array: 'json' }[t] || t);
    return Object.entries(obj.properties).map(([name, def]) => {
      const types = Array.isArray(def?.type) ? def.type : [def?.type || 'string'];
      const nullable = types.includes('null') || !required.has(name.toLowerCase());
      const base = types.find((t) => t !== 'null') || 'string';
      return {
        name: name.toLowerCase(),
        type: normalizeType(def?.format === 'date-time' ? 'timestamp' : def?.format === 'date' ? 'date' : jsonType(base)),
        nullable,
        primaryKey: false,
        hasDefault: def?.default !== undefined,
      };
    });
  }
  throw new Error('JSON must be a JSON Schema with "properties", or an array of {"name","type","nullable"} columns.');
}

export function parseSchema(text, label = 'Schema') {
  const trimmed = String(text || '').trim();
  if (!trimmed) throw new Error(`${label} is empty. Paste a CREATE TABLE statement or a JSON schema.`);
  try {
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) return parseJsonSchema(JSON.parse(trimmed));
    return parseDdl(trimmed);
  } catch (e) {
    if (e instanceof SyntaxError) throw new Error(`${label} looks like JSON but does not parse: ${e.message}`);
    throw new Error(`${label}: ${e.message}`);
  }
}

function classifyTypeChange(from, to) {
  if (from.base === to.base) {
    if (from.base === 'varchar' || from.base === 'binary') {
      const a = from.length ?? Infinity; const b = to.length ?? Infinity;
      if (b < a) return ['breaking', `length shrinks ${from.raw} -> ${to.raw}; longer values will truncate or fail`];
      if (b > a) return ['warning', `length grows ${from.raw} -> ${to.raw}; safe for writers, check downstream length assumptions`];
      return null;
    }
    if (from.base === 'numeric') {
      const pa = from.length ?? 38; const pb = to.length ?? 38;
      const sa = from.scale ?? 0; const sb = to.scale ?? 0;
      if (pb < pa || sb < sa) return ['breaking', `precision/scale shrinks ${from.raw} -> ${to.raw}; values can overflow or round`];
      if (pb > pa || sb > sa) return ['warning', `precision/scale grows ${from.raw} -> ${to.raw}`];
      return null;
    }
    return null;
  }
  if (INT_RANK[from.base] && INT_RANK[to.base]) {
    return INT_RANK[to.base] > INT_RANK[from.base]
      ? ['warning', `integer widens ${from.base} -> ${to.base}; safe for data, check downstream column types`]
      : ['breaking', `integer narrows ${from.base} -> ${to.base}; large values will overflow`];
  }
  if (FLOAT_RANK[from.base] && FLOAT_RANK[to.base]) {
    return FLOAT_RANK[to.base] > FLOAT_RANK[from.base]
      ? ['warning', `float widens ${from.base} -> ${to.base}`]
      : ['breaking', `float narrows ${from.base} -> ${to.base}; precision loss`];
  }
  if (from.base === 'varchar' && to.base === 'text') return ['warning', 'varchar -> text removes the length limit'];
  if (from.base === 'text' && to.base === 'varchar') return ['breaking', 'text -> varchar adds a length limit; long values can truncate'];
  if (INT_RANK[from.base] && to.base === 'numeric') return ['warning', `${from.base} -> numeric; exact, but downstream types change`];
  if (from.base === 'date' && to.base === 'timestamp') return ['warning', 'date -> timestamp; comparisons still work, equality semantics change'];
  if (from.base === 'timestamp' && to.base === 'date') return ['breaking', 'timestamp -> date drops the time of day'];
  return ['breaking', `type changes ${from.raw} -> ${to.raw}; casts may fail or change meaning`];
}

export function diffSchemas(beforeText, afterText) {
  let before; let after;
  try { before = parseSchema(beforeText, 'Before schema'); } catch (e) { return { errors: [e.message] }; }
  try { after = parseSchema(afterText, 'After schema'); } catch (e) { return { errors: [e.message] }; }

  const dupes = (cols) => cols.filter((c, idx) => cols.findIndex((x) => x.name === c.name) !== idx).map((c) => c.name);
  const errors = [];
  if (dupes(before).length) errors.push(`Before schema has duplicate columns: ${[...new Set(dupes(before))].join(', ')}.`);
  if (dupes(after).length) errors.push(`After schema has duplicate columns: ${[...new Set(dupes(after))].join(', ')}.`);
  if (errors.length) return { errors };

  const bMap = new Map(before.map((c) => [c.name, c]));
  const aMap = new Map(after.map((c) => [c.name, c]));
  const changes = [];

  for (const c of before) {
    if (!aMap.has(c.name)) {
      changes.push({ column: c.name, kind: 'removed', severity: 'breaking', detail: `Column ${c.name} (${c.type.raw}) is removed. Any query, model or dashboard selecting it will fail. Rename looks identical to remove + add — check for that first.` });
    }
  }
  for (const c of after) {
    const old = bMap.get(c.name);
    if (!old) {
      if (!c.nullable && !c.hasDefault) {
        changes.push({ column: c.name, kind: 'added', severity: 'breaking', detail: `Column ${c.name} (${c.type.raw}) is added as NOT NULL with no default. Existing writers that do not supply it will fail.` });
      } else if (!c.nullable && c.hasDefault) {
        changes.push({ column: c.name, kind: 'added', severity: 'warning', detail: `Column ${c.name} (${c.type.raw}) is added as NOT NULL with a default. Writers keep working; backfill semantics need a decision.` });
      } else {
        changes.push({ column: c.name, kind: 'added', severity: 'safe', detail: `Nullable column ${c.name} (${c.type.raw}) is added. Existing readers and writers are unaffected.` });
      }
      continue;
    }
    const typeChange = classifyTypeChange(old.type, c.type);
    if (typeChange) {
      changes.push({ column: c.name, kind: 'type-changed', severity: typeChange[0], detail: `Column ${c.name}: ${typeChange[1]}.` });
    }
    if (old.nullable && !c.nullable) {
      changes.push({ column: c.name, kind: 'nullable-tightened', severity: 'breaking', detail: `Column ${c.name} becomes NOT NULL. Writers that currently send NULL (or omit it) will fail, and existing NULLs block the change.` });
    } else if (!old.nullable && c.nullable) {
      changes.push({ column: c.name, kind: 'nullable-loosened', severity: 'warning', detail: `Column ${c.name} becomes nullable. Writers are safe; downstream code that assumed no NULLs (joins, NOT IN, aggregates) can change behaviour.` });
    }
    if (old.primaryKey !== c.primaryKey) {
      changes.push({ column: c.name, kind: 'primary-key-changed', severity: 'warning', detail: `Column ${c.name} ${c.primaryKey ? 'joins' : 'leaves'} the primary key. Grain changes break dedupe and merge logic downstream.` });
    }
  }

  const order = { breaking: 0, warning: 1, safe: 2 };
  changes.sort((x, y) => order[x.severity] - order[y.severity] || x.column.localeCompare(y.column));
  const counts = { breaking: 0, warning: 0, safe: 0 };
  for (const c of changes) counts[c.severity] += 1;
  const verdict = counts.breaking > 0 ? 'breaking' : counts.warning > 0 ? 'warning' : 'safe';
  return { errors: [], changes, counts, verdict, beforeCount: before.length, afterCount: after.length };
}
