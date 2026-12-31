// Minimal renderer skeleton. The Editorial rich E/D/G templates (v0.1.6)
// must be ported from live source at build time — payload carries
// subject/body_html/body_text with {{vars}} until then. Placeholder scan
// is real: unresolved {{...}} blocks approval and dispatch (fail closed).
export function renderTemplate(tpl, vars) {
  return String(tpl ?? '').replace(/\{\{(\w+)\}\}/g, (m, k) =>
    vars[k] === undefined || vars[k] === null ? m : String(vars[k]));
}
export function placeholderScan(...parts) {
  for (const p of parts) {
    const m = String(p ?? '').match(/\{\{[^}]+\}\}/);
    if (m) return `unresolved_placeholder:${m[0]}`;
  }
  return null;
}
export function renderCandidate(cand, payload, vars) {
  const subject = renderTemplate(payload.subject ?? cand.subject, vars);
  const html = renderTemplate(payload.body_html ?? '', vars);
  const text = renderTemplate(payload.body_text ?? '', vars);
  // Loop17: legacy/imported payload with _also_items:'x' crashed approve/
  // consume rendering. Non-array (or non-object items) renders as none.
  const also = (Array.isArray(payload._also_items) ? payload._also_items : [])
    .map((i) => i && typeof i === 'object' ? i.title : null).filter(Boolean);
  const footer = `\n\n${vars.postal_address ?? ''}\nUnsubscribe: ${vars.unsubscribe_url ?? ''}\nPreferences: ${vars.preferences_url ?? ''}`;
  return { subject, html: html + (also.length ? `<p>Also: ${also.join(', ')}</p>` : ''),
    text: text + (also.length ? `\nAlso: ${also.join(', ')}` : '') + footer };
}
