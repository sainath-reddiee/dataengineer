// U2 T3 shared presentation logic (concepts/glossary/reference/errors/
// cheatsheets). Pure string/data helpers so React and the SSG generator
// (scripts/generateStaticPagesIncremental.js) render identical order and
// markup classes. No new facts: everything reorders existing content or
// labels the canonical rule (glossary = definition, concept = production
// decision, article = deep dive).

export const escU2 = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/** Canonical-rule rows for the definition-vs-decision verdict table. */
export function canonicalRows(here, links = {}) {
  return [
    { kind: 'Definition', where: 'Glossary', what: 'What it is, in one sentence first.', href: links.glossary || '/glossary/', here: here === 'glossary' },
    { kind: 'Decision', where: 'Concepts', what: 'The production call it forces, where it bites, the failure mode.', href: links.concept || '/concepts/', here: here === 'concept' },
    { kind: 'Deep dive', where: 'Articles', what: 'The full mechanism, worked end to end.', href: links.article || '/articles/', here: here === 'article' },
  ];
}

export function canonicalTableHTML(here, links = {}) {
  const rows = canonicalRows(here, links).map((r) =>
    `<tr${r.here ? ' class="u2-here"' : ''}><th scope="row">${escU2(r.kind)}</th>` +
    `<td>${r.here ? `<strong>${escU2(r.where)} — you are here</strong>` : `<a href="https://dataengineerhub.blog${r.href}">${escU2(r.where)}</a>`}</td>` +
    `<td>${escU2(r.what)}</td></tr>`).join('');
  return `<div class="u2-table-frame u2-verdict"><table><caption class="u2-kicker">Definition vs decision — where to read what</caption><tbody>${rows}</tbody></table></div>`;
}

/** Go-deeper ladder (T0 .u2-ladder). Rungs: {kind,title,href,why}. */
export function ladderHTML(rungs, heading = 'Go deeper') {
  const clean = (rungs || []).filter((r) => r && r.href && r.title);
  if (!clean.length) return '';
  return `<nav class="u2-ladder" aria-label="${escU2(heading)}"><h2>${escU2(heading)}</h2><ol>` +
    clean.map((r) => `<li><a href="https://dataengineerhub.blog${r.href.startsWith('/') ? r.href : `/${r.href}`}">` +
      `<span><span class="u2-rung-title">${escU2(r.title)}</span>` +
      (r.why ? `<span class="u2-rung-why">${escU2(r.why)}</span>` : '') +
      `</span><span class="u2-chip">${escU2(r.kind || 'Next')}</span></a></li>`).join('') +
    '</ol></nav>';
}

/** Fallback rungs so no detail page is a dead end. */
export const LADDER_FALLBACKS = [
  { kind: 'Articles', title: 'Articles — the deep dives', href: '/articles/', why: 'Mechanisms worked end to end, Articles first.' },
  { kind: 'Concept', title: 'Concepts — the production atlas', href: '/concepts/', why: 'Each concept as the decision it forces.' },
  { kind: 'Practice', title: 'Interview prep & practice', href: '/interview-prep/', why: 'Say it back under interview conditions.' },
  { kind: 'Tool', title: 'Tools — try it in the browser', href: '/tools/', why: 'Turn the idea into a number or a query.' },
];

/** Dedupe rungs by href, top up from fallbacks to at least `min`. */
export function topUpRungs(rungs, min = 3) {
  const seen = new Set(); const out = [];
  for (const r of (rungs || [])) {
    if (!r?.href || seen.has(r.href) || out.length >= 5) continue;
    seen.add(r.href); out.push(r);
  }
  for (const r of LADDER_FALLBACKS) {
    if (out.length >= min) break;
    if (seen.has(r.href)) continue;
    seen.add(r.href); out.push(r);
  }
  return out;
}

/**
 * Concept depth HTML reorder: TL;DR pull-quote first, then the decision
 * rule (verdict), then where-it-bites/failure-mode (gotchas early), then
 * the mechanism and everything else in original order. Content is moved,
 * never trimmed or rewritten. Returns {html, headings} where headings is
 * the reading-map (mental-model strip) in display order.
 */
export function reorderConceptHtml(html) {
  const src = String(html || '');
  const parts = src.split(/(?=<h2[\s>])/i);
  let lead = '';
  const sections = [];
  for (const part of parts) {
    const m = part.match(/^<h2[^>]*>([\s\S]*?)<\/h2>/i);
    if (!m) { lead += part; continue; }
    const title = m[1].replace(/<[^>]+>/g, '').trim();
    const kind = /decision rule/i.test(title) ? 'decision'
      : /where it bites|failure mode/i.test(title) ? 'gotchas' : 'body';
    sections.push({ title, kind, html: part });
  }
  // Lead TL;DR paragraph -> pull-quote; any other lead prose stays after it.
  let tldr = '';
  lead = lead.replace(/<p>\s*<strong>\s*TL;DR:?\s*<\/strong>\s*([\s\S]*?)<\/p>/i, (m, inner) => {
    tldr = `<div class="u2-pullquote"><p class="u2-kicker">TL;DR — the decision in one breath</p><p class="u2-pullquote-text">${inner.trim()}</p></div>`;
    return '';
  });
  const order = { decision: 0, gotchas: 1, body: 2 };
  const sorted = sections
    .map((s, i) => ({ ...s, i }))
    .sort((a, b) => order[a.kind] - order[b.kind] || a.i - b.i);
  const wrapped = sorted.map((s) => {
    if (s.kind === 'decision') return `<section class="u2-callout u2-callout-decision" aria-label="Decision rule"><span class="u2-kicker">Verdict — decide by this</span>${s.html}</section>`;
    if (s.kind === 'gotchas') return `<section class="u2-gotchas" aria-label="Where it bites">${s.html}</section>`;
    return s.html;
  }).join('');
  return {
    tldrHtml: tldr,
    bodyHtml: lead + wrapped,
    html: tldr + lead + wrapped,
    headings: sorted.map((s) => s.title),
    hasDecision: sections.some((s) => s.kind === 'decision'),
    hasGotchas: sections.some((s) => s.kind === 'gotchas'),
  };
}

/** Mental-model / reading-map strip from real section headings. */
export function modelStripHTML(headings) {
  const items = (headings || []).filter(Boolean).slice(0, 5);
  if (items.length < 2) return '';
  return `<nav class="u2-model" aria-label="How this page is sequenced"><span class="u2-kicker">Mental model — read in this order</span><ol>` +
    items.map((h) => `<li>${escU2(h)}</li>`).join('') + '</ol></nav>';
}

/** Error verify step: derived only from the page's own prevention list. */
export function errorVerifyText(guide) {
  const first = (guide?.prevention || [])[0];
  return 'Re-run the failing statement or job end to end. You are done when it completes clean — not when the message merely changes.' +
    (first ? ` Then lock it in: ${first}` : ' Then work the Prevention list below so it stays fixed.');
}

export const HUB_STANDFIRST = {
  errors: 'Mid-incident order: symptom → fix → verify. Paste your error message into search — it matches the verbatim strings on each page.',
  reference: 'Syntax first, what breaks second. The copyable block leads; the explanation follows it.',
  glossary: 'Definitions here. The production decision each term forces lives in Concepts; the full mechanism lives in Articles.',
  cheatsheets: 'Table first — the sheet is the product. Jump with the sticky contents, revise with syntax hidden, print it clean.',
  concepts: 'Decisions here. Definitions live in the Glossary; the full mechanism lives in Articles.',
};
