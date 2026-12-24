// Tool <-> article deep links (19 Dec 2026).
//
// One param scheme for every tool, shareable and safe to paste anywhere:
//
//   /tools/<slug>?ex=<example-id>            curated prefilled example
//   /tools/<slug>?in=<base64url(JSON)>       arbitrary prefilled state
//   /tools/<slug>?ex=<id>&from=<article>     example + referring article
//
// Rules (enforced here, not per page):
//   - `ex` must match /^[a-z0-9][a-z0-9-]{0,63}$/ and exist in the
//     registry for that tool; unknown ids are ignored (tool defaults).
//   - `in` is base64url of a flat JSON object, capped at 6000 chars
//     encoded / 24 keys. Only keys the page declares (its setter map)
//     are applied; values are type-checked against the curated example
//     state for that tool when available, strings are length-capped and
//     stripped of control characters, numbers must be finite and are
//     clamped, booleans must be booleans. Anything else is dropped.
//   - `from` must look like an article slug; it is attribution only and
//     is never rendered as HTML or used as a redirect target.
//   - Invalid params NEVER throw and NEVER blank the tool: the page
//     simply keeps its defaults. Legacy per-tool short params
//     (?b=, ?s=, ?c=, ...) keep working untouched alongside these.
//
// State values are only ever placed into React state (controlled
// inputs / textareas). They are never injected as HTML, so a crafted
// link cannot XSS the page; at worst it prefills odd-looking text the
// visitor can clear.

export const DEEP_LINK_PARAMS = { example: 'ex', input: 'in', from: 'from' };

const EXAMPLE_ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const ARTICLE_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;
const MAX_ENCODED_INPUT = 6000;
const MAX_KEYS = 24;
const MAX_STRING = 4000;
const MAX_NUMBER = 1e12;

/** Strip C0/C1 control chars (keep \n and \t: SQL/CSV/JSON need them). */
export function sanitizeString(value) {
  return String(value)
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
    .slice(0, MAX_STRING);
}

function sanitizeValue(value, template) {
  // When the registry has a curated value for this key, match its type.
  const expected = template === undefined ? typeof value : typeof template;
  if (expected === 'string') {
    if (typeof value !== 'string' && typeof value !== 'number') return undefined;
    return sanitizeString(value);
  }
  if (expected === 'number') {
    const n = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(n)) return undefined;
    return Math.min(MAX_NUMBER, Math.max(-MAX_NUMBER, n));
  }
  if (expected === 'boolean') {
    if (typeof value === 'boolean') return value;
    if (value === 'true' || value === 1) return true;
    if (value === 'false' || value === 0) return false;
    return undefined;
  }
  if (Array.isArray(template)) {
    if (!Array.isArray(value)) return undefined;
    const itemTemplate = template[0];
    return value.slice(0, 50).map((v) =>
      itemTemplate && typeof itemTemplate === 'object'
        ? sanitizeValue(v, itemTemplate)
        : sanitizeString(v),
    ).filter((v) => v !== undefined);
  }
  if (expected === 'object' && template && typeof template === 'object') {
    // One level of nesting (form/values objects). Same rules recursively.
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const out = {};
    // Nested state objects (tools-120 pages) run to ~25 keys; cap at 48.
    for (const [k, v] of Object.entries(value).slice(0, 48)) {
      if (!(k in template)) continue;
      const clean = sanitizeValue(v, template[k]);
      if (clean !== undefined) out[k] = clean;
    }
    return out;
  }
  return undefined;
}

/**
 * Keep only declared keys with clean values.
 * @param {object} state    candidate state (from ?in= or a registry example)
 * @param {string[]} keys   keys the page accepts (its setter map keys)
 * @param {object} template curated example state used as the type template
 */
export function sanitizeToolState(state, keys, template = {}) {
  const out = {};
  if (!state || typeof state !== 'object' || Array.isArray(state)) return out;
  const allowed = new Set(keys);
  for (const [key, value] of Object.entries(state).slice(0, MAX_KEYS)) {
    if (!allowed.has(key)) continue;
    const clean = sanitizeValue(value, template[key]);
    if (clean !== undefined) out[key] = clean;
  }
  return out;
}

/** base64url(JSON) encode. Unicode-safe. Returns '' on failure. */
export function encodeToolInput(state) {
  try {
    const json = JSON.stringify(state);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

/** Decode ?in= back to an object, or null for anything malformed. */
export function decodeToolInput(encoded) {
  if (!encoded || typeof encoded !== 'string' || encoded.length > MAX_ENCODED_INPUT) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  try {
    const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Resolve the deep-link intent from a URLSearchParams-like object.
 * Returns { exampleId, input, from } with invalid pieces nulled out.
 */
export function parseDeepLink(params) {
  const get = (k) => (params && typeof params.get === 'function' ? params.get(k) : null);
  const ex = get(DEEP_LINK_PARAMS.example);
  const from = get(DEEP_LINK_PARAMS.from);
  return {
    exampleId: ex && EXAMPLE_ID_RE.test(ex) ? ex : null,
    input: decodeToolInput(get(DEEP_LINK_PARAMS.input)),
    from: from && ARTICLE_SLUG_RE.test(from) ? from : null,
  };
}

/** Build a shareable deep link. Exactly one of exampleId / state is used. */
export function buildToolDeepLink(slug, { exampleId, state, from } = {}) {
  const params = new URLSearchParams();
  if (exampleId && EXAMPLE_ID_RE.test(exampleId)) {
    params.set(DEEP_LINK_PARAMS.example, exampleId);
  } else if (state && typeof state === 'object') {
    const encoded = encodeToolInput(state);
    if (encoded) params.set(DEEP_LINK_PARAMS.input, encoded);
  }
  if (from && ARTICLE_SLUG_RE.test(from)) params.set(DEEP_LINK_PARAMS.from, from);
  const qs = params.toString();
  return `/tools/${slug}${qs ? `?${qs}` : ''}`;
}
