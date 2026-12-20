// JSON Schema inference + validation (draft 2020-12 subset). Pure client-side, no deps.
// Honest limits: infers structure/types/formats from samples only; validation covers
// type/required/properties/additionalProperties/items/enum/const/numeric+string bounds/
// pattern/format (advisory). No $ref resolution, allOf/anyOf/oneOf, or patternProperties.
const FORMATS = [
  ['date-time', /^\d{4}-\d{2}-\d{2}[Tt ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/],
  ['date', /^\d{4}-\d{2}-\d{2}$/],
  ['uuid', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i],
  ['email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/],
  ['uri', /^https?:\/\/[^\s]+$/],
];
export function parseSamples(text) {
  const t = String(text || '').trim();
  if (!t) return { errors: ['Paste at least one JSON sample (object, array of samples, or NDJSON lines).'] };
  try {
    const v = JSON.parse(t);
    return { samples: Array.isArray(v) ? v : [v] };
  } catch { /* fall through to NDJSON */ }
  const samples = []; const errors = [];
  t.split('\n').forEach((line, i) => {
    const s = line.trim(); if (!s) return;
    try { samples.push(JSON.parse(s)); } catch (e) { errors.push(`Line ${i + 1}: ${e.message}`); }
  });
  if (!samples.length) return { errors: errors.length ? errors : ['No parseable JSON found.'] };
  return { samples, warnings: errors };
}
const typeOf = (v) => v === null ? 'null' : Array.isArray(v) ? 'array'
  : typeof v === 'number' ? (Number.isInteger(v) ? 'integer' : 'number') : typeof v;

function infer(values, opts, path, fields) {
  const types = [...new Set(values.map(typeOf))];
  // integer+number collapses to number
  const merged = types.includes('number') && types.includes('integer')
    ? types.filter((x) => x !== 'integer') : types;
  const nonNull = values.filter((v) => v !== null);
  const schema = {};
  if (merged.length === 1) schema.type = merged[0];
  else if (merged.length) schema.type = merged;
  if (merged.includes('object') && nonNull.length) {
    const objs = nonNull.filter((v) => typeOf(v) === 'object');
    const keys = [...new Set(objs.flatMap((o) => Object.keys(o)))];
    schema.properties = {}; const required = [];
    for (const k of keys) {
      const present = objs.filter((o) => k in o);
      const freq = present.length / objs.length;
      fields.push({ path: path ? `${path}.${k}` : k, present: present.length, of: objs.length, freq });
      schema.properties[k] = infer(present.map((o) => o[k]), opts, path ? `${path}.${k}` : k, fields);
      if (freq >= opts.requiredThreshold) required.push(k);
    }
    if (required.length) schema.required = required;
    schema.additionalProperties = opts.additionalProperties;
  }
  if (merged.includes('array')) {
    const items = nonNull.filter(Array.isArray).flat();
    if (items.length) schema.items = infer(items, opts, `${path}[]`, fields);
  }
  if (merged.length === 1 && merged[0] === 'string' && opts.detectFormats && nonNull.length) {
    const hit = FORMATS.find(([, re]) => nonNull.every((v) => re.test(v)));
    if (hit) schema.format = hit[0];
  }
  if (opts.enumMax > 0 && nonNull.length >= 3 && merged.length === 1
      && ['string', 'integer'].includes(merged[0])) {
    const distinct = [...new Set(nonNull)];
    if (distinct.length <= opts.enumMax && distinct.length < nonNull.length) schema.enum = distinct.sort();
  }
  return schema;
}

export function validateAgainst(schema, value, path = '$', issues = []) {
  if (!schema || typeof schema !== 'object') return issues;
  if (schema.const !== undefined && value !== schema.const)
    issues.push(`${path}: expected const ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value))
    issues.push(`${path}: ${JSON.stringify(value)} is not one of ${schema.enum.map(JSON.stringify).join(', ')}`);
  if (schema.type) {
    const t = typeOf(value);
    const ok = (Array.isArray(schema.type) ? schema.type : [schema.type])
      .some((x) => x === t || (x === 'number' && t === 'integer'));
    if (!ok) { issues.push(`${path}: expected ${JSON.stringify(schema.type)}, got ${t}`); return issues; }
  }
  if (typeOf(value) === 'object') {
    for (const k of schema.required || []) if (!(k in value)) issues.push(`${path}.${k}: required property missing`);
    for (const [k, v] of Object.entries(value)) {
      if (schema.properties?.[k]) validateAgainst(schema.properties[k], v, `${path}.${k}`, issues);
      else if (schema.additionalProperties === false) issues.push(`${path}.${k}: additional property not allowed`);
    }
  }
  if (Array.isArray(value) && schema.items)
    value.forEach((v, i) => validateAgainst(schema.items, v, `${path}[${i}]`, issues));
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) issues.push(`${path}: ${value} < minimum ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) issues.push(`${path}: ${value} > maximum ${schema.maximum}`);
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) issues.push(`${path}: shorter than minLength ${schema.minLength}`);
    if (schema.pattern) { try { if (!new RegExp(schema.pattern).test(value)) issues.push(`${path}: does not match pattern ${schema.pattern}`); } catch { issues.push(`${path}: schema pattern is not a valid regex`); } }
    if (schema.format) {
      const f = FORMATS.find(([n]) => n === schema.format);
      if (f && !f[1].test(value)) issues.push(`${path}: does not look like format "${schema.format}" (advisory check)`);
    }
  }
  return issues;
}

export function runJsonSchema(v) {
  const errors = [];
  const parsed = parseSamples(v.samples);
  if (parsed.errors) return { errors: parsed.errors };
  const threshold = Math.min(1, Math.max(0, Number(v.requiredThreshold ?? 100) / 100));
  const opts = { requiredThreshold: threshold, additionalProperties: v.additionalProperties === 'allow',
    detectFormats: v.detectFormats !== 'off', enumMax: Number(v.enumMax ?? 0) || 0 };
  const fields = [];
  const schema = { $schema: 'https://json-schema.org/draft/2020-12/schema', title: v.title || 'Inferred schema',
    ...infer(parsed.samples, opts, '', fields) };
  let validation = null;
  if (String(v.payload || '').trim()) {
    const p = parseSamples(v.payload);
    if (p.errors) errors.push(`Validation payload: ${p.errors[0]}`);
    else {
      // Validate against the inferred schema, or the user's edited schema if supplied.
      let target = schema;
      if (String(v.schemaOverride || '').trim()) {
        try { target = JSON.parse(v.schemaOverride); } catch (e) { errors.push(`Edited schema is not valid JSON: ${e.message}`); }
      }
      if (!errors.length) {
        const issues = p.samples.flatMap((s, i) => validateAgainst(target, s, p.samples.length > 1 ? `$[${i}]` : '$'));
        validation = { valid: issues.length === 0, issues, checked: p.samples.length };
      }
    }
  }
  return { errors, warnings: parsed.warnings || [], schema, schemaText: JSON.stringify(schema, null, 2),
    fields, sampleCount: parsed.samples.length, validation,
    optionalFields: fields.filter((f) => f.freq < 1) };
}
