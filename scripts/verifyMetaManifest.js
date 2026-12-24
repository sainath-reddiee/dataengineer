/**
 * Verify SSG head parity + meta lengths on the built dist/ tree.
 *
 * Regression guard for the 24 Dec 2026 crawl findings:
 *  - 694 guide/concepts pages shipped with no <link rel="manifest"> and
 *    no AdSense loader while every other template emitted both.
 *  - 370 meta descriptions ran past 170 chars (practice/tools templates
 *    emitted raw data; essential/article/category/tag/concepts shells
 *    never capped at the site-wide 155).
 *  - 80 concept titles exceeded 70 chars from template suffixes alone.
 *
 * Content titles (articles, tools, guides) may still exceed 70 chars —
 * that is editorial, Google truncates for display, and rewriting H1s to
 * chase a length number is worse. This verifier therefore gates only
 * the template-controlled invariants: manifest + AdSense loader on
 * every page, descriptions <= 170 (home pitch exempt, deliberate),
 * concept titles <= 70, and zero duplicate titles/descriptions.
 *
 * Run after build:incremental:  node scripts/verifyMetaManifest.js
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(ROOT, 'dist');

if (!fs.existsSync(distDir)) {
  console.error('✗ dist/ missing — run the SSG build first');
  process.exit(1);
}

const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (entry.name === 'index.html') files.push(p);
  }
})(distDir);

const decode = (s) => s
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');

const rows = files.map((file) => {
  const html = fs.readFileSync(file, 'utf8');
  const rel = path.relative(distDir, path.dirname(file)).replace(/\\/g, '/');
  const url = rel === '' ? '/' : `/${rel}/`;
  return {
    url,
    title: decode((html.match(/<title>([^<]*)<\/title>/) || [])[1] || ''),
    description: decode((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || ''),
    manifest: /rel="manifest"/.test(html),
    // Home loads AdSense via the delayed loader in index.html (perf,
    // deliberate); the loader URL string is present either way.
    adsense: /adsbygoogle\.js\?client=ca-pub-/.test(html),
  };
});

let failures = 0;
const check = (label, bad) => {
  const ok = bad.length === 0;
  console.log(`${ok ? '✓' : '✗ FAIL'} ${label}${ok ? '' : ` — ${bad.length} pages, e.g. ${bad.slice(0, 5).join(' ')}`}`);
  if (!ok) failures += 1;
};

console.log(`Meta/manifest check over ${rows.length} dist pages`);
check('every page links /manifest.json', rows.filter((r) => !r.manifest).map((r) => r.url));
check('every page carries the AdSense loader', rows.filter((r) => !r.adsense).map((r) => r.url));
check(
  'meta descriptions <= 170 chars (home pitch exempt)',
  rows.filter((r) => r.url !== '/' && r.description.length > 170).map((r) => `${r.url}(${r.description.length})`),
);
check(
  'concept titles <= 70 chars (template suffix fit)',
  rows.filter((r) => r.url.startsWith('/concepts/') && r.title.length > 70).map((r) => `${r.url}(${r.title.length})`),
);
for (const key of ['title', 'description']) {
  const seen = new Map();
  for (const r of rows) {
    if (!r[key]) continue;
    seen.set(r[key], [...(seen.get(r[key]) || []), r.url]);
  }
  check(`no duplicate ${key}s`, [...seen.values()].filter((v) => v.length > 1).flat());
}
check('every page has a title and description',
  rows.filter((r) => !r.title || !r.description).map((r) => r.url));

if (failures) {
  console.error(`\n✗ verifyMetaManifest: ${failures} failing check(s)`);
  process.exit(1);
}
console.log('✓ verifyMetaManifest passed');
