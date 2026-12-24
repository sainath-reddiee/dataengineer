// Verify the tools/cheatsheets audit cross-link map (20 Dec 2026):
// every proposal present exactly once, every source/target resolves to
// a real page, phase split intact, AdSense gate untouched, sitemap
// still exactly 318 URLs with no gated detail pages.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TOOLS } from '../src/data/toolsCatalog.js';
import { cheatsheets } from '../src/data/cheatsheetData.js';
import { TOOL_CROSS_LINKS } from '../src/data/toolCrossLinks.js';
import { CHEATSHEET_CROSS_LINKS } from '../src/data/cheatsheetCrossLinks.js';
import { ARTICLE_CROSS_LINKS } from '../src/data/articleCrossLinks.js';
import { HUB_CROSS_LINKS } from '../src/data/hubCrossLinks.js';
import {
  ADSENSE_REVIEW_MODE,
  isAdSenseNoindexPath,
} from '../src/data/adsenseQualityGate.js';
import { visibleCrossLinks, INCLUDE_GATE_OPEN_LINKS_NOW } from '../src/lib/crossLinks.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const ok = (label, cond, extra = '') => {
  console.log(`${cond ? '✓' : '✗'} ${label}${extra ? ` (${extra})` : ''}`);
  if (!cond) failures += 1;
};

// --- Universe of real pages -------------------------------------------------
const tools = new Set(TOOLS.filter((t) => !t.external).map((t) => t.slug));
const sheets = new Set(cheatsheets.map((s) => s.slug));
const articles = new Set(
  JSON.parse(fs.readFileSync(path.join(root, 'src/data/pseo/articles.json'), 'utf8')).map(
    (a) => a.slug
  )
);
const pseoDirs = {
  glossary: 'glossary',
  'how-to': 'howto',
  compare: 'comparisons',
  errors: 'errors',
  reference: 'reference',
};
const pseo = {};
for (const [section, dir] of Object.entries(pseoDirs)) {
  pseo[section] = new Set();
  const abs = path.join(root, 'src/data/pseo', dir);
  for (const file of fs.readdirSync(abs)) {
    if (!file.endsWith('.json')) continue;
    for (const rec of JSON.parse(fs.readFileSync(path.join(abs, file), 'utf8'))) {
      pseo[section].add(rec.slug);
    }
  }
}
function resolves(url) {
  if (url === '/' || url === '/tools/' || url === '/cheatsheets/') return true;
  const m = url.match(/^\/([^/]+)\/([^/]+)\/$/);
  if (!m) return false;
  const [, section, slug] = m;
  if (section === 'tools') return tools.has(slug);
  if (section === 'cheatsheets') return sheets.has(slug);
  if (section === 'articles') return articles.has(slug);
  return pseo[section]?.has(slug) ?? false;
}

// --- Flatten the map ----------------------------------------------------------
const pairs = [];
const collect = (source, entries) => {
  for (const [href, anchor, phase] of entries) pairs.push({ source, href, anchor, phase });
};
for (const [slug, rec] of Object.entries(TOOL_CROSS_LINKS)) {
  for (const entries of Object.values(rec)) collect(`/tools/${slug}/`, entries);
}
for (const [slug, rec] of Object.entries(CHEATSHEET_CROSS_LINKS)) {
  for (const entries of Object.values(rec)) collect(`/cheatsheets/${slug}/`, entries);
}
for (const [slug, rec] of Object.entries(ARTICLE_CROSS_LINKS)) {
  for (const entries of Object.values(rec)) collect(`/articles/${slug}/`, entries);
}
collect('/tools/', HUB_CROSS_LINKS.toolsHub);
collect('/cheatsheets/', HUB_CROSS_LINKS.cheatsheetsHub);
collect('/', HUB_CROSS_LINKS.home);

ok('120 tools in map', Object.keys(TOOL_CROSS_LINKS).length === 120);
ok('75 cheat sheets in map', Object.keys(CHEATSHEET_CROSS_LINKS).length === 75);
ok('1,122 proposals total', pairs.length === 1122, String(pairs.length));
const now = pairs.filter((p) => p.phase === 'now').length;
const gateOpen = pairs.filter((p) => p.phase === 'gate-open').length;
ok('phase split 658 now / 464 gate-open', now === 658 && gateOpen === 464, `${now}/${gateOpen}`);
ok(
  'no duplicate source->target pairs',
  new Set(pairs.map((p) => `${p.source} ${p.href}`)).size === pairs.length
);
ok('no self-links', pairs.every((p) => p.source !== p.href));
ok('every anchor non-empty', pairs.every((p) => p.anchor && p.anchor.trim().length > 2));
const badTargets = pairs.filter((p) => !resolves(p.href));
ok('every target resolves', badTargets.length === 0, badTargets.slice(0, 5).map((p) => p.href).join(', '));
const badSources = pairs.filter((p) => !resolves(p.source));
ok('every source resolves', badSources.length === 0, badSources.slice(0, 5).map((p) => p.source).join(', '));

// Per-source coverage the audit promised.
ok(
  'every tool has 3 related tools + 1 article',
  Object.values(TOOL_CROSS_LINKS).every((r) => r.related.length >= 3 && r.article.length === 1)
);
ok(
  'every cheat sheet has 3 paired tools',
  Object.values(CHEATSHEET_CROSS_LINKS).every((r) => r.tools.length === 3)
);
const articleToolTargets = new Set(
  Object.values(ARTICLE_CROSS_LINKS).flatMap((r) => r.tools.map((e) => e[0]))
);
ok('51 uncovered tools get an article link', articleToolTargets.size === 51, String(articleToolTargets.size));

// --- Gate + sitemap -----------------------------------------------------------
ok('AdSense gate lifted (23 Dec 2026)', ADSENSE_REVIEW_MODE === false);
ok('gate-open override off by default', INCLUDE_GATE_OPEN_LINKS_NOW === false);
const visibleNow = pairs.filter(
  (p) => visibleCrossLinks([[p.href, p.anchor, p.phase]]).length === 1
).length;
ok('all 1122 audit links visible (gate lifted)', visibleNow === 1122, String(visibleNow));

const sitemap = fs.readdirSync(path.join(root, 'public'))
  .filter((n) => /^sitemap-[a-z-]+\.xml$/.test(n) && n !== 'sitemap-index.xml')
  .map((n) => fs.readFileSync(path.join(root, 'public', n), 'utf8'))
  .join('\n');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
ok('sitemap children list >2000 URLs (gate lifted, split WS4 P0-1)', locs.length > 2000, String(locs.length));
const gatedInSitemap = locs.filter((u) => {
  try {
    return isAdSenseNoindexPath(new URL(u).pathname);
  } catch {
    return false;
  }
});
ok('no gated URLs in sitemap', gatedInSitemap.length === 0, gatedInSitemap.slice(0, 5).join(', '));

if (failures) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nAll tools/cheatsheets cross-link checks passed.');
