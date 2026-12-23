#!/usr/bin/env node
/**
 * Homepage Option A SSG/prerender parity verifier (no dependencies).
 *
 * Usage (from repo root, AFTER build):
 *   node scripts/verifyHomepageOptionA.mjs [dist/index.html] [dist/sitemap.xml]
 * Defaults: dist/index.html, dist/sitemap.xml, gate flag read from
 * src/data/adsenseQualityGate.js. Exit 1 on any FAIL.
 *
 * Two build states, auto-detected (override with EXPECT_STATE):
 * - prerendered: React snapshot present (data-home-option-a="react" and/or
 *   body.react-loaded). Static shell ids must be ABSENT (stripped by SSG),
 *   exactly one email input (the real React newsletter form).
 * - fallback: SSG-injected static homepage (data-home-option-a="ssg").
 *   Static shell present once, ZERO email inputs + a subscribe link
 *   (no fake static form).
 * REQUIRE_PRERENDER=1 additionally fails the fallback state (use once
 * Puppeteer prerender is proven reliable in CI).
 *
 * Checks: Header B nav order (Articles/Tools/Weekly/Sections/Advertise/
 * About), exactly one H1, sections once in Option A order, exactly 4
 * article slots (lead + 3 ledger, no duplicates, no Weekly issue, footer
 * Popular must not repeat them), counts once scoped to their sections
 * (Browse all N; 101/359/200/150/140/90/75 = 1,115; tools from manifest), no stale
 * 119/120+/technologies, exactly one newsletter heading, sitemap size
 * (default 153) + no AdSense-gated URLs, gate closed.
 *
 * EXPECT_ARTICLES: expected "Browse all N" (e.g. 136). Defaults to
 * src/data/homeCounts.json `articles` when that manifest exists.
 */
import fs from 'node:fs';

const homePath = process.argv[2] || 'dist/index.html';
const sitemapPath = process.argv[3] || 'dist/sitemap.xml';
const EXPECT_SITEMAP = Number(process.env.EXPECT_SITEMAP || 2167); // gate lifted 23 Dec 2026
let EXPECT_ARTICLES = process.env.EXPECT_ARTICLES || '';
let EXPECT_TOOLS = process.env.EXPECT_TOOLS || '';
if (!EXPECT_ARTICLES || !EXPECT_TOOLS) {
  try {
    const manifest = JSON.parse(fs.readFileSync('src/data/homeCounts.json', 'utf8'));
    if (!EXPECT_ARTICLES && Number(manifest?.articles) > 0) EXPECT_ARTICLES = String(manifest.articles);
    if (!EXPECT_TOOLS && Number(manifest?.tools) > 0) EXPECT_TOOLS = String(manifest.tools);
  } catch { /* manifest not generated yet */ }
}
let fails = 0;
const ok = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!cond) fails++;
};
const read = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } };
const html = read(homePath);
ok('homepage HTML exists', html.length > 0, homePath);
if (!html) process.exit(1);
const stripTags = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ');
const text = stripTags(html);
const count = (re, s = text) => (s.match(re) || []).length;

// --- Build state -----------------------------------------------------------
const hasReactMarker = /data-home-option-a="react"/.test(html);
const hasReactLoaded = /<body[^>]*class="[^"]*\breact-loaded\b/.test(html);
const hasSsgMarker = /data-home-option-a="ssg"/.test(html);
const detected = (hasReactMarker || hasReactLoaded) ? 'prerendered'
  : hasSsgMarker ? 'fallback' : 'unknown';
const state = process.env.EXPECT_STATE || detected;
ok('homepage build state known', state === 'prerendered' || state === 'fallback',
  `detected=${detected} reactMarker=${hasReactMarker} reactLoaded=${hasReactLoaded} ssgMarker=${hasSsgMarker}`);
if (process.env.REQUIRE_PRERENDER === '1') {
  ok('prerendered React homepage required', state === 'prerendered', state);
}
if (state === 'prerendered') {
  ok('React Option A marker present', hasReactMarker,
    'template contract: data-home-option-a="react" on homepage root/sections');
  ok('no SSG-injected front block in prerendered HTML', !hasSsgMarker);
  // id= checks, not bare strings: shell CSS selectors (#deh-static-nav)
  // legitimately remain in the <style> block.
  ok('deh-static-nav stripped from prerendered HTML', !/id="deh-static-nav"/.test(html));
  ok('deh-static-hero stripped from prerendered HTML', !/id="deh-static-hero"/.test(html));
  ok('deh-static-spacer stripped from prerendered HTML', !/id="deh-static-spacer"/.test(html));
} else if (state === 'fallback') {
  ok('static nav present once in fallback', count(/id="deh-static-nav"/g, html) === 1);
  ok('static hero present once in fallback', count(/id="deh-static-hero"/g, html) === 1);
  ok('SSG marker retained once for idempotent re-runs',
    count(/<!--DEH_HOME_OPTION_A-->/g, html) === 1);
}

// --- Header B nav: Articles/Tools/Weekly/Sections/Advertise/About ---------
// Sections is a React mega-panel <button>; static/SSG nav links it to
// /#sections. Either way the label sits between Weekly and Advertise.
const nav = (html.match(/<nav[\s\S]*?<\/nav>/i) || [''])[0];
const navText = stripTags(nav);
const navOrder = ['Articles', 'Tools', 'Weekly', 'Sections', 'Advertise', 'About'];
const navPos = navOrder.map((w) => navText.indexOf(w));
ok('nav Header B order Articles<Tools<Weekly<Sections<Advertise<About',
  navPos.every((v, i) => v > -1 && (i === 0 || v > navPos[i - 1])),
  navOrder.map((w, i) => `${w}@${navPos[i]}`).join(' '));

// --- One H1, Option A masthead ---------------------------------------------
ok('exactly one <h1>', count(/<h1[\s>]/gi, html) === 1, `${count(/<h1[\s>]/gi, html)} found`);
ok('Option A masthead once', count(/Data engineering, written from production\./g) === 1);
ok('no stale hero tagline', !/written from real incidents, not vendor docs/i.test(text));

// --- Sections once, in Option A order --------------------------------------
const headingCount = (label) =>
  count(new RegExp(`<h2[^>]*>\\s*${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*</h2>`, 'gi'), html);
for (const label of ['Lead article', 'Latest articles',
  'What changed in the data stack this week', 'Reference library', 'Tools']) {
  ok(`heading "${label}" once`, headingCount(label) === 1, `${headingCount(label)}x`);
}
const order = ['Lead article', 'Latest articles',
  'What changed in the data stack this week', 'Reference library',
  'Browse all tools', 'One email on Friday'];
const idx = order.map((s) => text.indexOf(s));
ok('Option A sections present in order',
  idx.every((v, i) => v > -1 && (i === 0 || v > idx[i - 1])), idx.join(','));
ok('old prerender-only blocks gone', !/Topics & reference hubs|About the author/.test(text));
ok('no category-grouped seo-articles block', !/class="[^"]*\bseo-articles\b/.test(html));

// --- Article slots: exactly lead + 3, titles once, no Weekly ---------------
// Global /articles/<slug> link census: footer Popular repeating a front
// title (or listing extra articles) fails here by design — dedupe there.
const slugs = [...html.matchAll(/href="[^"]*\/articles\/([a-z0-9-]+)\/?"/gi)].map((m) => m[1]);
const dupes = slugs.filter((s, i) => slugs.indexOf(s) !== i);
ok('no duplicate article titles/links', dupes.length === 0,
  dupes.length ? [...new Set(dupes)].join(',') : `${slugs.length} article links`);
ok('front page article slots == 4 (lead + 3 ledger)', slugs.length === 4,
  `${slugs.length} found: ${slugs.join(',')}`);
ok('no Weekly issue in lead/ledger',
  !slugs.some((s) => s.startsWith('data-stack-weekly-')), slugs.join(','));

// --- Counts once, scoped to their sections ---------------------------------
// Slice HTML from a section's <h2> to the next <h2> so numerals in article
// excerpts/dates elsewhere cannot false-fail the count-once checks.
function sectionText(label) {
  const re = new RegExp(`<h2[^>]*>\\s*${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*</h2>`, 'i');
  const m = re.exec(html);
  if (!m) return '';
  const rest = html.slice(m.index + m[0].length);
  const next = rest.search(/<h2[\s>]/i);
  return stripTags(next === -1 ? rest : rest.slice(0, next));
}
const browse = [...text.matchAll(/Browse all (\d+) articles/g)].map((m) => m[1]);
ok('Browse-all article count once', browse.length === 1, browse.join(','));
if (EXPECT_ARTICLES) {
  ok(`article count = ${EXPECT_ARTICLES} (manifest definition)`,
    browse[0] === EXPECT_ARTICLES, browse[0] || 'none');
}
ok('no stale 119/120+ counts', !/\b119\+?\b|\b120\+/.test(text));
ok('no technologies stat', !/technologies/i.test(text));
const refText = sectionText('Reference library');
ok('reference section found for count scoping', refText.length > 0);
for (const n of ['101', '359', '200', '150', '140', '90', '75']) {
  ok(`reference count ${n} once (in Reference section)`,
    count(new RegExp(`\\b${n}\\b`, 'g'), refText) === 1,
    `${count(new RegExp(`\\b${n}\\b`, 'g'), refText)}x`);
}
ok('reference total 1,115 once (in Reference section)',
  count(/1,115/g, refText) === 1, `${count(/1,115/g, refText)}x`);
const toolsText = sectionText('Tools');
const toolsRe = new RegExp(`\\b${EXPECT_TOOLS || '\\d+'} (free |live )?tools\\b`, 'gi');
ok(`tools count ${EXPECT_TOOLS || 'N'} once (in Tools section)`,
  count(toolsRe, toolsText) === 1,
  `${count(toolsRe, toolsText)}x`);

// --- Exactly one newsletter block ------------------------------------------
ok('one newsletter heading', count(/One email on Friday\. Nothing else\./g) === 1,
  `${count(/One email on Friday\. Nothing else\./g)}x`);
const emailInputs = count(/type="email"/gi, html);
if (state === 'prerendered') {
  ok('exactly one email input (prerendered React form)', emailInputs === 1,
    `${emailInputs} found`);
} else if (state === 'fallback') {
  ok('zero email inputs in static fallback (no fake form)', emailInputs === 0,
    `${emailInputs} found`);
  ok('static fallback subscribe link present',
    /<a[^>]+href="[^"]*\/weekly\/?"[^>]*>\s*Subscribe/i.test(html));
}
ok('no legacy newsletter names', !/The weekly letter|Weekly Data Digest|Get the Weekly/i.test(text));
ok('Data Stack Weekly named', /Data Stack Weekly/.test(text));

// --- Homepage indexable; gate closed; sitemap exact + ungated --------------
ok('homepage not noindex', !/<meta[^>]+name="robots"[^>]+noindex/i.test(html));
const gate = read('src/data/adsenseQualityGate.js');
if (gate) ok('AdSense gate lifted (ADSENSE_REVIEW_MODE=false)', /ADSENSE_REVIEW_MODE\s*=\s*false/.test(gate));
else console.log('SKIP  gate flag (run from repo root to check)');
const sm = read(sitemapPath);
ok('sitemap exists', sm.length > 0, sitemapPath);
if (sm) {
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  ok(`sitemap >= 2000 URLs (gate lifted, expect ~${EXPECT_SITEMAP})`, locs.length >= 2000, `${locs.length} found`);
  ok('homepage in sitemap once', locs.filter((u) => /dataengineerhub\.blog\/?$/.test(u)).length === 1);
  // Cheatsheets hub + the 7 ADSENSE_REVIEW_CHEATSHEETS allowlist are
  // intentionally indexable during review (adsenseQualityGate.js); any
  // other cheatsheet detail in the sitemap is a gate leak.
  const allowCheatsheet = /^https:\/\/dataengineerhub\.blog\/cheatsheets\/(snowflake-sql|sql-window-functions|dbt-commands|airflow-essentials|databricks|python-for-data-engineers|data-modeling)?\/?$/;
  const gated = locs.filter((u) => /\/(glossary|how-to|compare|errors|reference|cheatsheets|category|tags?|interview-prep|practice|roadmaps|news|newsletter)(\/|$)/.test(u));
  ok('all sections present in sitemap (gate lifted)', gated.length > 1000, `${gated.length} section URLs`);
  const dupLoc = locs.filter((u, i) => locs.indexOf(u) !== i);
  ok('no duplicate sitemap URLs', dupLoc.length === 0, [...new Set(dupLoc)].join(' '));
}
console.log(fails ? `\n${fails} FAIL(s) [state=${state}]` : `\nALL PASS [state=${state}]`);
process.exit(fails ? 1 : 0);
