// Port-as-is of wordpress/dehub-newsletter/includes/class-dehub-nl2-renderer.php
// (substitute / placeholder_scan / validate_payload_urls / canonical_url /
// also-published injection / hosted wrap). Semantics preserved exactly:
// optional blocks removed whole when their trigger var is empty, unresolved
// {{...}} left in place so the scan blocks the send, no allowlist.
// NOT yet wired into dispatch: renderCandidate (src/render.js) still serves
// the skeleton payload path. Wiring renderEmail into newsletter.js is a
// cutover step (payload vars + signed footer tokens), not a shadow change.
import { TEMPLATE_FILES } from './templates-data.js';

export const MAX_HTML_BYTES = 81920; // 80 KB; Gmail clips around 102 KB

const TEMPLATE_MAP = {
  weekly: ['E-weekly.html', 'E-weekly.txt'],
  article: ['D-article.html', 'D-article.txt'],
  welcome: ['G-welcome.html', 'G-welcome.txt'],
  confirm: ['G-confirm.html', 'G-confirm.txt'],
};

export function loadTemplate(type) {
  const files = TEMPLATE_MAP[type];
  if (!files) throw new Error('Unknown email type: ' + type);
  const html = TEMPLATE_FILES[files[0]];
  const text = TEMPLATE_FILES[files[1]];
  if (html === undefined || text === undefined) {
    throw new Error('Template files missing for type: ' + type);
  }
  return { html, text };
}

export function escHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

/** Canonical form of a public content URL (SSG canonicals end in '/'). */
export function canonicalUrl(url) {
  let parts;
  try { parts = new URL(String(url)); } catch { return String(url); }
  if (!parts.host) return String(url);
  let path = parts.pathname || '/';
  if (!path.endsWith('/') && !/\.[a-z0-9]+$/i.test(path)) path += '/';
  return `${parts.protocol}//${parts.host}${path}`;
}

export function substitute(body, vars, isHtml) {
  const triggers = {
    sponsor: 'sponsor_headline', tool: 'tool_title',
    skill: 'skill_title', practice: 'practice_question',
    pull_quote: 'cover_pull_quote',
  };
  for (const [block, trigger] of Object.entries(triggers)) {
    if (!vars[trigger]) {
      body = body.replace(new RegExp(`<!--\\s*OPTIONAL:${block}:START.*?OPTIONAL:${block}:END\\s*-->`, 'gs'), '');
      body = body.replace(new RegExp(`\\[OPTIONAL:${block}:START\\].*?\\[OPTIONAL:${block}:END\\]\\n?`, 'gs'), '');
    }
  }
  if (!vars.sponsor_headline && !vars.sponsor_name) {
    body = body.replace(/<!--\s*SPONSOR:START.*?SPONSOR:END\s*-->/gs, '');
    body = body.replace(/\[SPONSOR:START.*?\n\[SPONSOR:END\]\n?/gs, '');
  }
  if (isHtml) {
    body = body.replace(/<!--(?!\[(?:if)|<!\[endif).*?-->/gs, '');
    for (const block of Object.keys(triggers)) {
      body = body.split(`<!-- OPTIONAL:${block}:START -->`).join('')
        .split(`<!-- OPTIONAL:${block}:END -->`).join('');
    }
  } else {
    body = body.replace(/^\[OPTIONAL:[a-z_]+:(START|END)\]\n?/gm, '');
  }
  return body.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (m, key) => {
    if (vars[key] === undefined || vars[key] === null || String(vars[key]) === '') return m;
    const value = String(vars[key]);
    if (isHtml && !/_url$/.test(key) && !value.includes('<')) return escHtml(value);
    return value;
  });
}

/** '' when clean, else the blocking reason. Runs on the final rendered pair. */
export function placeholderScanFull(html, text, subject = '', preheader = '') {
  for (const [part, body] of Object.entries({ html, text, subject, preheader })) {
    const b = String(body ?? '');
    let m = b.match(/\{\{[^}]*\}\}|\{%/);
    if (m) return `Unresolved placeholder in ${part}: ${m[0]}`;
    m = b.match(/OPTIONAL:[a-z_]+:(START|END)|Sample sponsor:/);
    if (m) return `Optional-marker/sample residue in ${part}: ${m[0]}`;
    m = b.match(/\b(TBD|Lorem ipsum)\b|example\.(com|org|net)/i);
    if (m) return `Placeholder residue in ${part}: ${m[0]}`;
  }
  if (/href=(""|'')|href="\?"|utm_campaign=(&|"|$)/m.test(html)) {
    return 'Empty href or empty utm_campaign in html';
  }
  for (const [part, body] of Object.entries({ html, text })) {
    if (/https?:\/\/[^\s"'<>]*\?[^\s"'<>]*\?/.test(String(body ?? ''))) {
      return `Double query string in ${part} URL`;
    }
  }
  // v0.1.7: dead compliance links block the send (empty/preview/hosted token).
  for (const [part, body] of Object.entries({ html, text })) {
    if (/[?&]token=(&|"|'|\s|$)|token=(preview-token|hosted-view)\b/.test(String(body ?? ''))) {
      return `Dead token link (empty/preview/hosted token) in ${part}`;
    }
  }
  if (new TextEncoder().encode(html).length > MAX_HTML_BYTES) {
    return `Rendered HTML is ${new TextEncoder().encode(html).length} bytes, over the 80 KB budget`;
  }
  if (String(text).trim() === '') return 'Plain-text part is empty';
  if (String(subject).trim() === '') return 'Subject is empty';
  if (String(preheader).length > 90) return 'Preheader exceeds 90 characters';
  return '';
}

export function validatePayloadUrls(vars) {
  for (const [key, value] of Object.entries(vars)) {
    if (!/_url$/.test(key) || typeof value !== 'string' || value === '') continue;
    if (['unsubscribe_url', 'preferences_url', 'confirm_url', 'friday_digest_url', 'view_in_browser_url'].includes(key)) {
      return `${key} must not be supplied in the payload; it is generated per subscriber`;
    }
    let parts;
    try { parts = new URL(value); } catch { return `${key} must be an absolute https URL`; }
    if (parts.protocol !== 'https:' || !parts.host) return `${key} must be an absolute https URL`;
    if (parts.search) return `${key} must be bare (no query string); the template appends UTM parameters`;
  }
  if (vars.campaign !== undefined && !/^[a-z0-9-]+$/.test(String(vars.campaign))) {
    return 'campaign must be lowercase letters, digits and hyphens only';
  }
  return '';
}

function injectAlsoHtml(html, items) {
  const lis = items.map((i) =>
    `<li style="margin:0 0 8px;"><a href="${escHtml(i.url)}">${escHtml(i.title)}</a></li>`).join('');
  const block = '<div style="max-width:600px;margin:0 auto;padding:0 24px 24px;'
    + 'font-family:Georgia,serif;color:#1B1A17;">'
    + '<h2 style="font-size:18px;margin:24px 0 10px;">Also published</h2>'
    + `<ul style="margin:0;padding-left:20px;">${lis}</ul></div>`;
  if (html.includes('<div class="footer">')) return html.replace('<div class="footer">', block + '<div class="footer">');
  if (html.includes('</body>')) return html.replace('</body>', block + '</body>');
  return html + block;
}

function injectAlsoText(text, items) {
  const marker = '----------------------------------------------------------------\nDataEngineer Hub';
  const pos = text.indexOf(marker);
  const head = (pos === -1 ? text : text.slice(0, pos)).replace(/\s+$/, '');
  const tail = pos === -1 ? '' : '\n\n' + text.slice(pos);
  let out = head + '\n\nAlso published:\n';
  for (const i of items) out += `- ${i.title}\n  ${i.url}\n`;
  return out + tail;
}

function hostedWrap(html, type, isTest) {
  const meta = '<meta name="robots" content="noindex,nofollow,noarchive">'
    + '<meta name="referrer" content="no-referrer">';
  if (html.includes('</head>')) html = html.replace('</head>', meta + '</head>');
  let note = type === 'confirm'
    ? 'Browser copy — to confirm, use the button in your email. This page confirms nothing.'
    : 'Browser copy of your email. Preferences and unsubscribe links stay in the email itself.';
  if (isTest) note = '[TEST] seed browser copy. ' + note;
  const banner = '<div style="max-width:600px;margin:0 auto;padding:14px 24px;'
    + 'font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;'
    + 'font-size:13px;line-height:1.5;color:#6F6455;text-align:center;">'
    + escHtml(note) + '</div>';
  return html.replace(/(<body[^>]*>)/i, '$1' + banner);
}

/**
 * Render one E/D/G email. vars = candidate payload variables;
 * baseVars = per-subscriber vars (win over payload, as in PHP base_vars).
 * Throws on placeholder-scan failure (fail closed, like WP_Error upstream).
 */
export function renderEmail(type, vars, baseVars = {}, subject = '', preheader = '', alsoItems = [], viewContext = {}) {
  const template = loadTemplate(type);
  const v = { ...vars };
  const siteBase = viewContext.siteBase ?? 'https://dataengineerhub.blog';
  if (!v.archive_url) v.archive_url = siteBase + '/weekly/';
  if (!v.forward_url) v.forward_url = siteBase + '/newsletter/';
  if (!v.article_why && v.article_intro) v.article_why = v.article_intro;
  if (!v.topic && v.topic_1) v.topic = v.topic_1;
  const merged = { ...v, ...baseVars };
  if (merged.preheader !== undefined && preheader === '') preheader = String(merged.preheader);
  merged.preheader = preheader;
  let html = substitute(template.html, merged, true);
  let text = substitute(template.text, merged, false);
  subject = substitute(String(subject), merged, false);
  preheader = substitute(String(preheader), merged, false);
  if (alsoItems.length) {
    html = injectAlsoHtml(html, alsoItems);
    text = injectAlsoText(text, alsoItems);
  }
  if (viewContext.hosted) html = hostedWrap(html, type, !!viewContext.isTest);
  const scan = placeholderScanFull(html, text, subject, preheader);
  if (scan !== '') throw new Error(scan);
  return { html, text, subject, preheader };
}
