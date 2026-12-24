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
 * Backlog sweep 24 Dec 2026: the remaining 224 titles >70 chars
 * (articles 124, tools 32, errors 26, reference 26, practice 11,
 * cheatsheets 4, home 1) are fitted to <=70 by fitLongTitle /
 * practiceQuestionTitle / home meta edits — H1s and schema headlines
 * keep the full editorial title, only <title>/og shorten. The home
 * description (193, the last >170) fits at 167 with the pitch line
 * intact. This verifier now gates the full invariants: manifest +
 * AdSense loader on every page, titles <= 70, descriptions <= 170
 * (no home exemption), and zero duplicate titles/descriptions.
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
  'meta descriptions <= 170 chars',
  rows.filter((r) => r.description.length > 170).map((r) => `${r.url}(${r.description.length})`),
);
check(
  'titles <= 70 chars (fitLongTitle / practice / home fit)',
  rows.filter((r) => r.title.length > 70).map((r) => `${r.url}(${r.title.length})`),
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
