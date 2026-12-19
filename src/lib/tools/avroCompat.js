// Avro schema compatibility — pure engine, no dependencies.
// Implements Avro schema-resolution rules (reader reads writer data):
//   BACKWARD = new schema (reader) can read data written with the old schema
//   FORWARD  = old schema (reader) can read data written with the new schema
//   FULL     = both. This matches Confluent Schema Registry naming.
// Named types (record/enum/fixed), namespaces, aliases, unions, defaults,
// primitive promotions and enum defaults are handled. Recursive records are
// guarded. Logical-type changes are warnings, not silently passed.

export const AVRO_MAX_CHARS = 200000;

const PRIMITIVES = new Set(['null', 'boolean', 'int', 'long', 'float', 'double', 'bytes', 'string']);
// writer -> reader promotions allowed by the Avro specification.
const PROMOTIONS = {
  int: ['long', 'float', 'double'],
  long: ['float', 'double'],
  float: ['double'],
  string: ['bytes'],
  bytes: ['string'],
};

function fullname(name, namespace) {
  if (!name) return name;
  if (name.includes('.')) return name;
  return namespace ? `${namespace}.${name}` : name;
}

function collectNamed(schema, registry, namespace, errors, label) {
  if (Array.isArray(schema)) { schema.forEach((s) => collectNamed(s, registry, namespace, errors, label)); return; }
  if (!schema || typeof schema !== 'object') return;
  const ns = schema.namespace || namespace;
  if (['record', 'enum', 'fixed'].includes(schema.type)) {
    if (!schema.name) { errors.push(`${label}: a ${schema.type} is missing its "name".`); return; }
    const full = fullname(schema.name, ns);
    if (registry.has(full)) errors.push(`${label}: named type "${full}" is defined more than once.`);
    else registry.set(full, { ...schema, _full: full, _ns: ns });
    (schema.aliases || []).forEach((a) => {
      const af = fullname(a, ns);
      if (!registry.has(af)) registry.set(af, { ...schema, _full: full, _ns: ns, _aliasOf: full });
    });
  }
  if (schema.type === 'record') {
    if (!Array.isArray(schema.fields)) errors.push(`${label}: record "${schema.name}" has no "fields" array.`);
    (schema.fields || []).forEach((f) => {
      if (!f.name || f.type === undefined) errors.push(`${label}: a field in "${schema.name}" is missing name or type.`);
      collectNamed(f.type, registry, ns, errors, label);
    });
  }
  if (schema.type === 'array') collectNamed(schema.items, registry, ns, errors, label);
  if (schema.type === 'map') collectNamed(schema.values, registry, ns, errors, label);
  if (schema.type && typeof schema.type === 'object') collectNamed(schema.type, registry, ns, errors, label);
}

function resolve(schema, registry, namespace) {
  if (typeof schema === 'string') {
    if (PRIMITIVES.has(schema)) return { type: schema };
    const hit = registry.get(fullname(schema, namespace)) || registry.get(schema);
    return hit || { type: '__unknown__', name: schema };
  }
  if (schema && typeof schema === 'object' && !Array.isArray(schema)) {
    if (typeof schema.type === 'string' && !PRIMITIVES.has(schema.type)
      && !['record', 'enum', 'fixed', 'array', 'map'].includes(schema.type)) {
      // {"type": "SomeNamedType"} reference form
      return resolve(schema.type, registry, schema.namespace || namespace);
    }
    if (['record', 'enum', 'fixed'].includes(schema.type)) {
      const full = fullname(schema.name, schema.namespace || namespace);
      return registry.get(full) || { ...schema, _full: full, _ns: schema.namespace || namespace };
    }
  }
  return schema;
}

function typeLabel(schema, registry, namespace) {
  if (Array.isArray(schema)) return `union[${schema.map((s) => typeLabel(s, registry, namespace)).join(', ')}]`;
  const r = resolve(schema, registry, namespace);
  if (!r || typeof r !== 'object') return String(schema);
  if (r.type === 'array') return `array<${typeLabel(r.items, registry, namespace)}>`;
  if (r.type === 'map') return `map<${typeLabel(r.values, registry, namespace)}>`;
  return r._full || r.name || r.type;
}

// Can `reader` read data written with `writer`? Pushes issues; returns bool.
function canRead(reader, writer, rReg, wReg, path, issues, seen, rNs, wNs) {
  // Union handling first.
  if (Array.isArray(writer)) {
    return writer.every((branch) => {
      const sub = [];
      const ok = canRead(reader, branch, rReg, wReg, path, sub, seen, rNs, wNs);
      if (!ok) issues.push({ severity: 'breaking', path, message: `writer union branch ${typeLabel(branch, wReg, wNs)} has no readable match in reader ${typeLabel(reader, rReg, rNs)}.` });
      return ok;
    });
  }
  if (Array.isArray(reader)) {
    const ok = reader.some((branch) => canRead(branch, writer, rReg, wReg, path, [], seen, rNs, wNs));
    if (!ok) issues.push({ severity: 'breaking', path, message: `writer type ${typeLabel(writer, wReg, wNs)} matches no branch of reader union ${typeLabel(reader, rReg, rNs)}.` });
    return ok;
  }

  const r = resolve(reader, rReg, rNs);
  const w = resolve(writer, wReg, wNs);
  if (r.type === '__unknown__' || w.type === '__unknown__') {
    issues.push({ severity: 'breaking', path, message: `unknown named type "${r.type === '__unknown__' ? r.name : w.name}" — define it in the schema or check the namespace.` });
    return false;
  }

  if (PRIMITIVES.has(r.type) || PRIMITIVES.has(w.type)) {
    if (r.type === w.type) {
      const rl = (reader && reader.logicalType) || r.logicalType;
      const wl = (writer && writer.logicalType) || w.logicalType;
      if (rl !== wl && (rl || wl)) {
        issues.push({ severity: 'warning', path, message: `logical type changed (${wl || 'none'} → ${rl || 'none'}) on ${w.type}; bytes still resolve, but consumers may interpret values differently.` });
      }
      if (rl === 'decimal' && wl === 'decimal'
        && (reader.precision !== writer.precision || reader.scale !== writer.scale)) {
        issues.push({ severity: 'warning', path, message: `decimal precision/scale changed (${writer.precision},${writer.scale} → ${reader.precision},${reader.scale}); check rounding on read.` });
      }
      return true;
    }
    if ((PROMOTIONS[w.type] || []).includes(r.type)) return true;
    issues.push({ severity: 'breaking', path, message: `writer ${w.type} cannot be read as ${r.type} (no Avro promotion exists in that direction).` });
    return false;
  }

  if (r.type !== w.type) {
    issues.push({ severity: 'breaking', path, message: `type kind changed: writer ${typeLabel(writer, wReg, wNs)} vs reader ${typeLabel(reader, rReg, rNs)}.` });
    return false;
  }

  if (r.type === 'array') return canRead(r.items, w.items, rReg, wReg, `${path}[]`, issues, seen, rNs, wNs);
  if (r.type === 'map') return canRead(r.values, w.values, rReg, wReg, `${path}{}`, issues, seen, rNs, wNs);

  if (r.type === 'fixed') {
    if (r.size !== w.size) {
      issues.push({ severity: 'breaking', path, message: `fixed size changed (${w.size} → ${r.size} bytes).` });
      return false;
    }
    if (r._full !== w._full && !(r.aliases || []).map((a) => fullname(a, r._ns)).includes(w._full)) {
      issues.push({ severity: 'breaking', path, message: `fixed type renamed ${w._full} → ${r._full} without an alias on the reader.` });
      return false;
    }
    return true;
  }

  if (r.type === 'enum') {
    const missing = (w.symbols || []).filter((s) => !(r.symbols || []).includes(s));
    if (missing.length && r.default === undefined) {
      issues.push({ severity: 'breaking', path, message: `enum symbol(s) ${missing.join(', ')} exist in the writer but not the reader, and the reader enum has no default.` });
      return false;
    }
    if (missing.length) {
      issues.push({ severity: 'warning', path, message: `enum symbol(s) ${missing.join(', ')} will be read as the reader default "${r.default}" — information is lost, not an error.` });
    }
    return true;
  }

  if (r.type === 'record') {
    const key = `${w._full}->${r._full}`;
    if (seen.has(key)) return true; // recursive record: already being checked
    seen.add(key);
    let ok = true;
    const wFields = new Map((w.fields || []).map((f) => [f.name, f]));
    for (const rf of r.fields || []) {
      let wf = wFields.get(rf.name);
      if (!wf && rf.aliases) {
        const aliasHit = rf.aliases.find((a) => wFields.has(a));
        if (aliasHit) wf = wFields.get(aliasHit);
      }
      const fp = path ? `${path}.${rf.name}` : rf.name;
      if (!wf) {
        if ('default' in rf) {
          issues.push({ severity: 'warning', path: fp, message: `reader field "${rf.name}" is absent in the writer; its default ${JSON.stringify(rf.default)} will be used.` });
        } else {
          issues.push({ severity: 'breaking', path: fp, message: `reader field "${rf.name}" is absent in the writer and has no default — old data cannot supply it.` });
          ok = false;
        }
        continue;
      }
      if (!canRead(rf.type, wf.type, rReg, wReg, fp, issues, seen, r._ns, w._ns)) ok = false;
    }
    seen.delete(key);
    return ok;
  }

  issues.push({ severity: 'breaking', path, message: `unsupported schema construct at ${path || 'root'} (${typeLabel(writer, wReg, wNs)}).` });
  return false;
}

function fieldDiff(oldS, newS, oReg, nReg) {
  const changes = [];
  const o = resolve(oldS, oReg); const n = resolve(newS, nReg);
  if (o?.type !== 'record' || n?.type !== 'record') {
    const a = typeLabel(oldS, oReg); const b = typeLabel(newS, nReg);
    if (a !== b) changes.push({ kind: 'type-changed', field: '(root)', detail: `${a} → ${b}` });
    return changes;
  }
  const oF = new Map((o.fields || []).map((f) => [f.name, f]));
  const nF = new Map((n.fields || []).map((f) => [f.name, f]));
  for (const [name, nf] of nF) {
    if (!oF.has(name)) {
      const aliasOf = (nf.aliases || []).find((a) => oF.has(a));
      if (aliasOf) changes.push({ kind: 'renamed-with-alias', field: name, detail: `"${aliasOf}" renamed to "${name}" with an alias — readers that know the alias resolve it.` });
      else changes.push({ kind: 'added', field: name, detail: `added as ${typeLabel(nf.type, nReg, n._ns)}${'default' in nf ? ` with default ${JSON.stringify(nf.default)}` : ' with NO default'}.` });
    } else {
      const a = typeLabel(oF.get(name).type, oReg, o._ns);
      const b = typeLabel(nf.type, nReg, n._ns);
      if (a !== b) changes.push({ kind: 'type-changed', field: name, detail: `${a} → ${b}.` });
      else if (('default' in oF.get(name)) !== ('default' in nf)) {
        changes.push({ kind: 'default-changed', field: name, detail: 'default' in nf ? `default added (${JSON.stringify(nf.default)}).` : 'default removed.' });
      }
    }
  }
  for (const [name, of] of oF) {
    if (!nF.has(name) && ![...nF.values()].some((nf) => (nf.aliases || []).includes(name))) {
      changes.push({ kind: 'removed', field: name, detail: `removed (was ${typeLabel(of.type, oReg, o._ns)}${'default' in of ? `, default ${JSON.stringify(of.default)}` : ', no default'}).` });
    }
  }
  return changes;
}

export function parseAvro(text, label) {
  if (!text || !String(text).trim()) return { error: `${label} schema is empty — paste the Avro JSON schema.` };
  if (String(text).length > AVRO_MAX_CHARS) return { error: `${label} schema is over the ${AVRO_MAX_CHARS.toLocaleString()}-character in-browser cap.` };
  try { return { schema: JSON.parse(text) }; }
  catch (e) { return { error: `${label} schema is not valid JSON: ${e.message}. Avro schemas are JSON — check trailing commas and quotes.` }; }
}

export function checkAvroCompatibility(oldText, newText) {
  const o = parseAvro(oldText, 'Old');
  const n = parseAvro(newText, 'New');
  const errors = [o.error, n.error].filter(Boolean);
  if (errors.length) return { errors };
  const oReg = new Map(); const nReg = new Map(); const regErrors = [];
  collectNamed(o.schema, oReg, undefined, regErrors, 'Old');
  collectNamed(n.schema, nReg, undefined, regErrors, 'New');
  if (regErrors.length) return { errors: regErrors };

  const backwardIssues = [];
  const backwardOk = canRead(n.schema, o.schema, nReg, oReg, '', backwardIssues, new Set());
  const forwardIssues = [];
  const forwardOk = canRead(o.schema, n.schema, oReg, nReg, '', forwardIssues, new Set());
  const full = backwardOk && forwardOk;
  const mode = full ? 'FULL' : backwardOk ? 'BACKWARD' : forwardOk ? 'FORWARD' : 'NONE';
  const verdict = {
    FULL: 'Fully compatible — old and new readers can each read the other version\u2019s data. Safe to register under FULL (and therefore BACKWARD or FORWARD).',
    BACKWARD: 'Backward compatible only — the new schema reads old data, but old readers cannot read new data. Upgrade consumers before producers write the new shape.',
    FORWARD: 'Forward compatible only — old readers tolerate new data, but the new schema cannot read old data (usually a new field without a default, or a removed default). Backfill or add defaults before registering under BACKWARD.',
    NONE: 'Not compatible in either direction. Registering this under BACKWARD, FORWARD or FULL will be rejected (Schema Registry 409); use a new subject/topic or fix the breaking fields below.',
  }[mode];
  return {
    errors: [], mode, backwardOk, forwardOk, full, verdict,
    backwardIssues, forwardIssues,
    changes: fieldDiff(o.schema, n.schema, oReg, nReg),
    registryHint: mode === 'NONE'
      ? 'No compatibility mode accepts this pair. Options: add defaults, restore removed symbols/fields, widen instead of narrow types, or version the subject (orders-value-v2) and migrate consumers.'
      : `Register under ${mode}${mode !== 'FULL' ? ' (or FULL_TRANSITIVE/BACKWARD_TRANSITIVE if you must also check against every older version, not just the latest)' : ''}. This checker compares one pair; transitive modes re-run the same rules against all prior versions.`,
  };
}

export const AVRO_PRESETS = [
  {
    label: 'Add field with default (FULL)',
    old: JSON.stringify({ type: 'record', name: 'Order', namespace: 'shop', fields: [
      { name: 'order_id', type: 'long' }, { name: 'total', type: 'double' }] }, null, 2),
    new: JSON.stringify({ type: 'record', name: 'Order', namespace: 'shop', fields: [
      { name: 'order_id', type: 'long' }, { name: 'total', type: 'double' },
      { name: 'currency', type: 'string', default: 'INR' }] }, null, 2),
  },
  {
    label: 'Add field, no default (FORWARD only)',
    old: JSON.stringify({ type: 'record', name: 'Order', namespace: 'shop', fields: [
      { name: 'order_id', type: 'long' }] }, null, 2),
    new: JSON.stringify({ type: 'record', name: 'Order', namespace: 'shop', fields: [
      { name: 'order_id', type: 'long' }, { name: 'currency', type: 'string' }] }, null, 2),
  },
  {
    label: 'Remove field + narrow type (NONE)',
    old: JSON.stringify({ type: 'record', name: 'Order', namespace: 'shop', fields: [
      { name: 'order_id', type: 'long' }, { name: 'note', type: 'string' }] }, null, 2),
    new: JSON.stringify({ type: 'record', name: 'Order', namespace: 'shop', fields: [
      { name: 'order_id', type: 'int' }] }, null, 2),
  },
  {
    label: 'Enum symbol added (BACKWARD only)',
    old: JSON.stringify({ type: 'record', name: 'Payment', fields: [
      { name: 'method', type: { type: 'enum', name: 'Method', symbols: ['CARD', 'UPI'] } }] }, null, 2),
    new: JSON.stringify({ type: 'record', name: 'Payment', fields: [
      { name: 'method', type: { type: 'enum', name: 'Method', symbols: ['CARD', 'UPI', 'COD'] } }] }, null, 2),
  },
];
