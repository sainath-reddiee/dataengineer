// URL prefill helpers for tool pages: read scalar inputs from the query
// string on first render, and build a shareable link carrying them back.
// Large pasted payloads (schemas, CSV text) are never put in the URL by
// default — only presets and scalar settings travel.

export function readPrefill(search, keys) {
  const params = new URLSearchParams(search || '');
  const out = {};
  keys.forEach((k) => { if (params.has(k)) out[k] = params.get(k); });
  return out;
}

export function prefillUrl(pathname, values) {
  const params = new URLSearchParams();
  Object.entries(values || {}).forEach(([k, v]) => {
    if (v !== '' && v != null && String(v).length <= 300) params.set(k, String(v));
  });
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}
