// API response profiler (Batch T2 · K4). Paste a JSON response body (and,
// optionally, response headers) -> field inventory, pagination-shape
// detection, rate-limit/auth hints and a flatten plan. Client-side only:
// real API payloads often carry customer data, so nothing is uploaded and
// sensitive-looking example values are redacted in the report.

const MAX_CHARS = 2_000_000;
const MAX_NODES = 200_000;
const SENSITIVE = /(token|secret|password|passwd|api[_-]?key|authorization|auth|ssn|aadhaar|pan\b|card|cvv|email|phone)/i;

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

function redact(key, v) {
  if (SENSITIVE.test(key)) return '•••redacted•••';
  if (typeof v === 'string') return v.length > 60 ? `${v.slice(0, 57)}…` : v;
  return v;
}

// Walk the payload once, collecting per-path stats. Array elements collapse
// to `path[]` so a 10k-record response yields one row per field, not per row.
function walk(root) {
  const fields = new Map();
  let nodes = 0, maxDepth = 0;
  const stack = [{ v: root, path: '$', depth: 0 }];
  while (stack.length) {
    const { v, path, depth } = stack.pop();
    if (++nodes > MAX_NODES) break;
    maxDepth = Math.max(maxDepth, depth);
    const key = path.split('.').pop().replace(/\[\]$/, '');
    let f = fields.get(path);
    if (!f) { f = { path, types: {}, count: 0, nulls: 0, example: undefined, min: null, max: null, maxLen: 0 }; fields.set(path, f); }
    f.count++;
    const t = typeOf(v);
    f.types[t] = (f.types[t] || 0) + 1;
    if (v === null) f.nulls++;
    if (typeof v === 'number') { f.min = f.min === null ? v : Math.min(f.min, v); f.max = f.max === null ? v : Math.max(f.max, v); }
    if (typeof v === 'string') f.maxLen = Math.max(f.maxLen, v.length);
    if (f.example === undefined && (v === null || typeof v !== 'object')) f.example = redact(key, v);
    if (Array.isArray(v)) {
      f.arrayLen = f.arrayLen || { min: Infinity, max: 0, total: 0, seen: 0 };
      f.arrayLen.min = Math.min(f.arrayLen.min, v.length);
      f.arrayLen.max = Math.max(f.arrayLen.max, v.length);
      f.arrayLen.total += v.length; f.arrayLen.seen++;
      for (let i = v.length - 1; i >= 0; i--) stack.push({ v: v[i], path: `${path}[]`, depth: depth + 1 });
    } else if (v && typeof v === 'object') {
      for (const [k, val] of Object.entries(v)) stack.push({ v: val, path: path === '$' ? k : `${path}.${k}`, depth: depth + 1 });
    }
  }
  return { fields: [...fields.values()], nodes, maxDepth, truncated: nodes > MAX_NODES };
}

// The records array is the largest array of objects — that is what you will
// paginate over and flatten. Everything else is envelope/metadata.
function findRecords(root, fields) {
  let best = null;
  const visit = (v, path) => {
    if (Array.isArray(v)) {
      const objs = v.filter((x) => x && typeof x === 'object' && !Array.isArray(x)).length;
      if (v.length && objs === v.length && (!best || v.length > best.length)) best = { path, length: v.length, sample: v[0] };
      v.slice(0, 3).forEach((x) => visit(x, `${path}[]`));
    } else if (v && typeof v === 'object') {
      for (const [k, val] of Object.entries(v)) visit(val, path === '$' ? k : `${path}.${k}`);
    }
  };
  visit(root, '$');
  return best;
}

function getPath(root, dotted) {
  return dotted.split('.').reduce((acc, k) => (acc && typeof acc === 'object' ? acc[k] : undefined), root);
}

const CURSOR_KEYS = ['next_cursor', 'nextCursor', 'cursor', 'after', 'end_cursor', 'next_page_token', 'page_token', 'continuation_token'];
const NEXT_URL_KEYS = ['next', 'next_url', 'nextUrl', 'next_link'];

export function detectPagination(root, headersText = '') {
  const signals = [];
  let style = 'none detected';
  const scan = (obj, prefix) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
    for (const [k, v] of Object.entries(obj)) {
      const p = prefix ? `${prefix}.${k}` : k;
      const lk = k.toLowerCase();
      if (CURSOR_KEYS.includes(k) && (typeof v === 'string' || typeof v === 'number')) {
        signals.push({ kind: 'cursor', detail: `${p} = ${JSON.stringify(redact(k, v))} — pass it back as the cursor parameter until it comes back null/absent.` });
      } else if (NEXT_URL_KEYS.includes(k) && typeof v === 'string' && /^https?:\/\//.test(v)) {
        signals.push({ kind: 'next-url', detail: `${p} is a full next-page URL — follow it verbatim; do not rebuild query params yourself.` });
      } else if (lk === 'has_more' || lk === 'hasmore' || lk === 'has_next' || lk === 'has_next_page') {
        signals.push({ kind: 'has-more', detail: `${p} = ${v} — loop while true, combined with the cursor/page field beside it.` });
      } else if (['total_pages', 'totalpages', 'page_count', 'last_page'].includes(lk)) {
        signals.push({ kind: 'page', detail: `${p} = ${v} — page-number pagination; you can pre-compute the page count (but totals can drift mid-scan).` });
      } else if (['total', 'total_count', 'totalcount', 'count'].includes(lk) && typeof v === 'number') {
        signals.push({ kind: 'total', detail: `${p} = ${v} — total record count; with limit/offset you can compute remaining pages.` });
      } else if (['offset', 'limit', 'per_page', 'page_size', 'pagesize'].includes(lk) && typeof v === 'number') {
        signals.push({ kind: 'offset', detail: `${p} = ${v} — offset/limit pagination. Beware inserts shifting boundaries mid-scan; prefer a cursor if offered.` });
      } else if (lk === 'page' && typeof v === 'number') {
        signals.push({ kind: 'page', detail: `${p} = ${v} — current page number.` });
      }
      if (v && typeof v === 'object' && !Array.isArray(v)) scan(v, p);
    }
  };
  scan(root, '');
  // Link header (GitHub-style): Link: <url>; rel="next", <url>; rel="last"
  const link = /^\s*link\s*:\s*(.+)$/im.exec(headersText || '');
  if (link) {
    const rels = [...link[1].matchAll(/<([^>]+)>\s*;\s*rel="([^"]+)"/g)].map((m) => m[2]);
    if (rels.includes('next')) signals.push({ kind: 'link-header', detail: `Link header carries rel="next" (rels present: ${rels.join(', ')}) — follow the next URL until the rel disappears.` });
  }
  const kinds = new Set(signals.map((s) => s.kind));
  if (kinds.has('link-header')) style = 'Link-header';
  else if (kinds.has('cursor')) style = 'cursor';
  else if (kinds.has('next-url')) style = 'next-URL';
  else if (kinds.has('page')) style = 'page-number';
  else if (kinds.has('offset')) style = 'offset/limit';
  else if (kinds.has('has-more')) style = 'has_more flag (find its cursor/page partner)';
  return { style, signals };
}

export function parseHeaders(headersText = '') {
  const hints = [];
  const h = {};
  for (const line of String(headersText).split(/\r?\n/)) {
    const m = /^\s*([A-Za-z0-9-]+)\s*:\s*(.+?)\s*$/.exec(line);
    if (m) h[m[1].toLowerCase()] = m[2];
  }
  if (h['www-authenticate']) hints.push(`WWW-Authenticate: ${h['www-authenticate']} — the auth scheme the API expects (Bearer = token header, Basic = user/password).`);
  for (const k of Object.keys(h)) {
    if (/ratelimit|rate-limit/.test(k)) hints.push(`${k}: ${h[k]} — rate-limit budget; pace requests and honour Retry-After on 429.`);
  }
  if (h['retry-after']) hints.push(`Retry-After: ${h['retry-after']} — seconds (or HTTP date) to wait before retrying.`);
  if (h['x-total-count']) hints.push(`x-total-count: ${h['x-total-count']} — total records across all pages (header-style pagination metadata).`);
  if (h.etag) hints.push('ETag present — conditional requests (If-None-Match) can skip unchanged payloads and save quota.');
  return { headers: h, hints };
}

const ISO_TS = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;

export function profileApiResponse(text, headersText = '') {
  const errors = [];
  if (!text || !String(text).trim()) return { errors: ['Paste a JSON response body first.'] };
  if (String(text).length > MAX_CHARS) return { errors: [`Payload is ${(String(text).length / 1e6).toFixed(1)} MB — profile a single page (cap 2 MB), not a full extract.`] };
  let root;
  try { root = JSON.parse(text); }
  catch (e) { return { errors: [`Not valid JSON: ${e.message}. If this came from curl, strip the status line/headers into the headers box below.`] }; }

  const { fields, nodes, maxDepth, truncated } = walk(root);
  const records = findRecords(root, fields);
  const pagination = detectPagination(root, headersText);
  const { hints: headerHints } = parseHeaders(headersText);

  const warnings = [];
  for (const f of fields) {
    const nonNull = Object.keys(f.types).filter((t) => t !== 'null');
    if (nonNull.length > 1) warnings.push(`${f.path} mixes types (${nonNull.join(' + ')}) — warehouse columns need one type; cast or land as JSON/VARIANT first.`);
    if (f.types.number && f.max !== null && Math.abs(f.max) > Number.MAX_SAFE_INTEGER) warnings.push(`${f.path} exceeds JS safe-integer range — IDs this large lose precision in JSON parsers; ask for string IDs or parse with a bigint-aware parser.`);
    if (typeof f.example === 'string' && ISO_TS.test(f.example)) warnings.push(`${f.path} looks like an ISO timestamp string ("${f.example}") — parse to TIMESTAMP on load; check whether offsets/timezones are present or implied UTC.`);
    if (SENSITIVE.test(f.path.split('.').pop())) warnings.push(`${f.path} looks sensitive — example redacted here; keep it out of logs, tickets and shared fixtures.`);
  }
  if (records && records.length === 0) warnings.push('Records array is empty — pagination and field types cannot be inferred from an empty page; capture a non-empty one.');
  if (maxDepth >= 6) warnings.push(`Nesting reaches depth ${maxDepth} — flatten deliberately (explode arrays, extract objects) rather than landing one giant JSON column you will re-parse forever.`);
  if (truncated) warnings.push(`Stopped after ${MAX_NODES.toLocaleString()} nodes — profile one page, not the whole extract.`);

  // Flatten plan from the records sample.
  let flatten = null;
  if (records?.sample) {
    const cols = [], explode = [], extract = [];
    for (const [k, v] of Object.entries(records.sample)) {
      if (Array.isArray(v)) explode.push(k);
      else if (v && typeof v === 'object') extract.push(k);
      else cols.push(k);
    }
    flatten = {
      recordsPath: records.path, recordCount: records.length,
      scalarColumns: cols, explodeArrays: explode, extractObjects: extract,
      advice: [
        `Records live at ${records.path} (${records.length} in this page). Land that array as rows; keep the envelope for pagination state only.`,
        explode.length ? `Explode array field(s) ${explode.join(', ')} into a child table (one row per element, parent key repeated) — inlining them multiplies rows unpredictably.` : 'No array fields inside records — a flat table works.',
        extract.length ? `Extract nested object(s) ${extract.join(', ')} into prefixed columns (${extract[0]}_…) or a dimension table.` : 'No nested objects inside records.',
        'Keep the raw JSON page in a bronze/raw layer before flattening — when the API adds a field, replay beats re-calling.',
      ],
    };
  }

  const envelopeKeys = root && typeof root === 'object' && !Array.isArray(root) ? Object.keys(root) : [];
  return {
    errors, rootType: typeOf(root), envelopeKeys, maxDepth, nodes,
    fields: fields
      .filter((f) => f.path !== '$')
      .map((f) => ({
        path: f.path,
        types: Object.entries(f.types).map(([t, n]) => `${t}×${n}`).join(', '),
        nullPct: f.count ? Math.round((f.nulls / f.count) * 100) : 0,
        example: f.example === undefined ? '—' : String(f.example),
        range: f.min !== null ? `${f.min} … ${f.max}` : (f.maxLen ? `≤${f.maxLen} chars` : '—'),
        arrayLen: f.arrayLen ? `${f.arrayLen.min}–${f.arrayLen.max} items` : null,
      }))
      .sort((a, b) => a.path.localeCompare(b.path)),
    records: records ? { path: records.path, length: records.length } : null,
    pagination, headerHints, flatten, warnings,
  };
}
