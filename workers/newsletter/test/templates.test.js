import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { TEMPLATE_FILES, TEMPLATE_SHA256 } from '../src/templates-data.js';
import { buildTemplatesData } from '../scripts/build-templates.mjs';
import { renderEmail, placeholderScanFull, validatePayloadUrls, canonicalUrl } from '../src/template-renderer.js';

const sha = (s) => createHash('sha256').update(s).digest('hex');

test('templates-data matches templates/ files byte-for-byte (no drift)', () => {
  const files = readdirSync(new URL('../templates', import.meta.url)).sort();
  assert.deepEqual(Object.keys(TEMPLATE_FILES).sort(), files);
  for (const f of files) {
    const body = readFileSync(new URL(`../templates/${f}`, import.meta.url), 'utf8');
    assert.equal(TEMPLATE_FILES[f], body, f);
    assert.equal(TEMPLATE_SHA256[f], sha(body), f);
  }
  assert.equal(buildTemplatesData(), readFileSync(new URL('../src/templates-data.js', import.meta.url), 'utf8'));
});

// Fill every {{var}} in a template with a plausible value so the real
// E/D/G files render end-to-end through the ported PHP semantics.
function varsFor(type) {
  const files = { weekly: 'E-weekly.html', article: 'D-article.html', welcome: 'G-welcome.html', confirm: 'G-confirm.html' };
  const txt = { weekly: 'E-weekly.txt', article: 'D-article.txt', welcome: 'G-welcome.txt', confirm: 'G-confirm.txt' };
  const names = new Set([...(TEMPLATE_FILES[files[type]] + TEMPLATE_FILES[txt[type]])
    .matchAll(/\{\{([a-z0-9_]+)\}\}/g)].map((m) => m[1]));
  const vars = {};
  for (const n of names) {
    vars[n] = n.endsWith('_url') ? `https://dataengineerhub.blog/x-${n}/`
      : n.startsWith('count_') ? '42'
      : n === 'postal_address' ? 'DataEngineer Hub, Hyderabad, India'
      : n === 'campaign' ? 'weekly-test'
      : `Value ${n}`;
  }
  // Optional-block triggers empty => blocks removed whole (unsold sponsor).
  // Only sponsor/pull_quote are OPTIONAL blocks in the real templates;
  // tool/skill/practice shelf vars are required (scan blocks without them).
  for (const t of ['sponsor_headline', 'cover_pull_quote']) delete vars[t];
  vars.campaign = 'weekly-test';
  return vars;
}
const base = {
  first_name: 'Reader', email: 'reader@dataengineerhub.blog',
  postal_address: 'DataEngineer Hub, Hyderabad, India',
  unsubscribe_url: 'https://dataengineerhub.blog/api/newsletter/unsubscribe?token=manage1.abc',
  preferences_url: 'https://dataengineerhub.blog/api/newsletter/preferences?token=manage1.abc',
  confirm_url: 'https://dataengineerhub.blog/api/newsletter/confirm?token=confirm1.abc',
  friday_digest_url: 'https://dataengineerhub.blog/api/newsletter/friday-digest?token=manage1.abc',
  view_in_browser_url: 'https://dataengineerhub.blog/api/newsletter/view?token=view1.abc',
};

for (const type of ['weekly', 'article', 'welcome', 'confirm']) {
  test(`renderEmail ${type}: real template renders, scan clean, sponsor absent`, () => {
    const r = renderEmail(type, varsFor(type), base, 'Subject line', 'Preheader');
    assert.ok(r.html.length > 1000 && r.text.trim().length > 100);
    assert.ok(!r.html.includes('{{') && !r.text.includes('{{'));
    assert.ok(!/OPTIONAL:|Sample sponsor:/.test(r.html + r.text));
    assert.ok(r.html.includes('DataEngineer Hub, Hyderabad, India'));
    assert.equal(placeholderScanFull(r.html, r.text, r.subject, r.preheader), '');
  });
}

test('renderEmail: missing var blocks (fail closed), sponsor partial blocks', () => {
  const vars = varsFor('weekly'); delete vars.item_1_title;
  assert.throws(() => renderEmail('weekly', vars, base, 'S', 'P'), /Unresolved placeholder/);
  const partial = { ...varsFor('weekly'), sponsor_headline: 'Sponsor' };
  delete partial.sponsor_body;
  assert.throws(() => renderEmail('weekly', partial, base, 'S', 'P'), /Unresolved placeholder/);
});

test('renderEmail: sponsor block renders when fully supplied', () => {
  const vars = { ...varsFor('weekly'), sponsor_headline: 'Head', sponsor_body: 'Body',
    sponsor_cta: 'Go', sponsor_url: 'https://dataengineerhub.blog/sponsor/' };
  const r = renderEmail('weekly', vars, base, 'S', 'P');
  assert.ok(r.html.includes('Head'));
});

test('v0.1.7 dead-token scan blocks empty/preview/hosted tokens', () => {
  assert.match(placeholderScanFull('<a href="https://x.blog/u?token=">u</a>', 't', 's'), /Dead token/);
  assert.match(placeholderScanFull('<a href="https://x.blog/u?token=preview-token">u</a>', 't', 's'), /Dead token/);
  assert.equal(placeholderScanFull('<a href="https://x.blog/u?token=manage1.abc">u</a>', 't', 's'), '');
});

test('validatePayloadUrls + canonicalUrl port semantics', () => {
  assert.match(validatePayloadUrls({ unsubscribe_url: 'https://x.blog/' }), /must not be supplied/);
  assert.match(validatePayloadUrls({ item_1_url: 'https://x.blog/a/?utm=1' }), /bare/);
  assert.match(validatePayloadUrls({ item_1_url: 'http://x.blog/a/' }), /absolute https/);
  assert.equal(validatePayloadUrls({ item_1_url: 'https://x.blog/a/' }), '');
  assert.equal(canonicalUrl('https://dataengineerhub.blog/articles/x'), 'https://dataengineerhub.blog/articles/x/');
  assert.equal(canonicalUrl('https://dataengineerhub.blog/a.png'), 'https://dataengineerhub.blog/a.png');
});

test('also-published injection + HTML escaping', () => {
  const vars = varsFor('article');
  const r = renderEmail('article', vars, base, 'S', 'P',
    [{ title: 'A <b>post</b>', url: 'https://dataengineerhub.blog/articles/a/' }]);
  assert.ok(r.html.includes('Also published') && r.html.includes('A &lt;b&gt;post&lt;/b&gt;'));
  assert.ok(r.text.includes('Also published:'));
});
