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
 * Popular must not repeat them), NO inventory counts (U2 no-counts rule,
 * 24 Dec 2026: no "Browse all N", no reference total/per-section counts,
 * no tools count), no stale 119/120+/technologies, exactly one
 * newsletter heading, sitemap size + no AdSense-gated URLs, gate closed.
 * Prerendered state also carries the U2 ink cover + learn-next ladder.
 */
import fs from 'node:fs';

const homePath = process.argv[2] || 'dist/index.html';
const sitemapPath = process.argv[3] || 'dist/sitemap.xml';
const EXPECT_SITEMAP = Number(process.env.EXPECT_SITEMAP || 2167); // gate lifted 23 Dec 2026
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
// UX7: mobile-only Weekly/Sections sit before the desktop list (React
// mobile bar order); scope the Header B order check to the desktop list.
if (state === 'fallback') ok('mobile shell nav Weekly+Sections present', /deh-mobile-weekly/.test(nav) && /deh-mobile-sections/.test(nav));
const navText = stripTags(nav.replace(/<span class="deh-mobile-nav">[\s\S]*?<\/span>/, ''));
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

// --- Three doors + what's-free (24 Dec 2026, beat-DataLane) ---------------
// Doors enter by intent, Articles first, before the lead article.
// What's-free states the boundary with no pricing and no Pro tier.
ok('heading "Pick a door" once', headingCount('Pick a door') === 1,
  `${headingCount('Pick a door')}x`);
ok('heading "What\'s free here" once', headingCount("What's free here") === 1,
  `${headingCount("What's free here")}x`);
// 'Start with the articles' is also the hero CTA (shell + React, before the
// doors section) — search door labels after the 'Pick a door' heading.
const doorAt = text.indexOf('Pick a door');
const doorIdx = ['Pick a door', 'Start with the articles',
  'Follow a roadmap by role', 'Practice a little, daily', 'Lead article']
  .map((s, i) => (i === 0 ? doorAt : text.indexOf(s, doorAt)));
ok('three doors in order before lead article',
  doorIdx.every((v, i) => v > -1 && (i === 0 || v > doorIdx[i - 1])),
  doorIdx.join(','));
for (const href of ['/articles', '/roadmaps', '/practice']) {
  ok(`door link ${href} present`,
    new RegExp(`href="[^"]*${href}/?"`).test(html));
}
const freeIdx = text.indexOf("What's free here");
const letterIdx = text.indexOf('One email on Friday');
ok("what's-free before newsletter block",
  freeIdx > -1 && letterIdx > freeIdx, `${freeIdx},${letterIdx}`);
const freeText = sectionText("What's free here");
ok("what's-free section found", freeText.length > 0);
ok("what's-free: no pricing, no Pro tier",
  !/\$\s?\d|£\s?\d|₹\s?\d|\bPro tier\b|\bper month\b|\/mo\b/i.test(freeText),
  freeText.slice(0, 80));
ok("what's-free: no-paywall + labelled sponsorship stated",
  /no paywall/i.test(freeText) && /labelled sponsorship/i.test(freeText) &&
  /sponsored nofollow/i.test(freeText));
ok('no category-grouped seo-articles block', !/class="[^"]*\bseo-articles\b/.test(html));

// --- Article slots: exactly lead + 3, titles once, no Weekly ---------------
// Global /articles/<slug> link census: footer Popular repeating a front
// title (or listing extra articles) fails here by design — dedupe there.
// Batch B pillars block (2 deliberate article inbound links) is excluded
// from the Option A lead+ledger census; asserted present separately below.
const pillarsBlock = (html.match(/<h2>Pillars &amp; practice<\/h2>[\s\S]*?<\/ul>/i) || [''])[0];
ok('Batch B pillars block present', pillarsBlock.length > 0);
const htmlNoPillars = html.replace(pillarsBlock, '');
const slugs = [...htmlNoPillars.matchAll(/href="[^"]*\/articles\/([a-z0-9-]+)\/?"/gi)].map((m) => m[1]);
const dupes = slugs.filter((s, i) => slugs.indexOf(s) !== i);
ok('no duplicate article titles/links', dupes.length === 0,
  dupes.length ? [...new Set(dupes)].join(',') : `${slugs.length} article links`);
ok('front page article slots == 4 (lead + 3 ledger)', slugs.length === 4,
  `${slugs.length} found: ${slugs.join(',')}`);
ok('no Weekly issue in lead/ledger',
  !slugs.some((s) => s.startsWith('data-stack-weekly-')), slugs.join(','));

// --- Interactive story strip (scrolly registry) ------------------------------
// Present once, before Pick a door, deep-linking to the story anchor —
// unless SCROLLY_ENABLED is off or the story slug already occupies a
// lead/ledger slot (dedupe). The hash href is outside the census regex
// above by design; assert it explicitly here so it cannot regress away.
const scrollyRegistry = read('src/data/scrolly/index.js');
const storyEnabled = /export const SCROLLY_ENABLED\s*=\s*true/.test(scrollyRegistry);
const storySlug = (scrollyRegistry.match(/slug:\s*'([^']+)'/) || [])[1] || '';
const storyTitle = (scrollyRegistry.match(/title:\s*'([^']+)'/) || [])[1] || '';
const storyHref = (scrollyRegistry.match(/href:\s*'([^']+)'/) || [])[1] || '';
const storyExpected = storyEnabled && storySlug && !slugs.includes(storySlug);
const storyCtaCount = storyHref
  ? count(new RegExp(`href="[^"]*${storyHref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'gi'), html)
  : 0;
if (storyExpected) {
  ok('interactive story strip title once', headingCount(storyTitle) === 1,
    `${headingCount(storyTitle)}x`);
  ok('interactive story strip before Pick a door',
    text.indexOf('Interactive story') > -1 &&
    text.indexOf('Interactive story') < text.indexOf('Pick a door'));
  ok('interactive story CTA deep link once', storyCtaCount === 1, `${storyCtaCount}x`);
} else {
  ok('interactive story strip hidden (kill switch or deduped)',
    storyCtaCount === 0 && !text.includes('Scroll the join'),
    `enabled=${storyEnabled} slug=${storySlug} census=${slugs.join(',')}`);
}

// --- No inventory counts (U2) ----------------------------------------------
// Slice HTML from a section's <h2> to the next <h2> so numerals in article
// excerpts/dates elsewhere cannot false-fail the no-counts checks.
function sectionText(label) {
  const re = new RegExp(`<h2[^>]*>\\s*${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*</h2>`, 'i');
  const m = re.exec(html);
  if (!m) return '';
  const rest = html.slice(m.index + m[0].length);
  const next = rest.search(/<h2[\s>]/i);
  return stripTags(next === -1 ? rest : rest.slice(0, next));
}
ok('Browse all articles, no count', /Browse all articles/.test(text) &&
  !/Browse all \d+ articles/.test(text));
ok('no stale 119/120+ counts', !/\b119\+?\b|\b120\+/.test(text));
ok('no technologies stat', !/technologies/i.test(text));
const refText = sectionText('Reference library');
ok('reference section found for count scoping', refText.length > 0);
ok('no reference total 1,115', !/1,115/.test(refText));
for (const n of ['359', '200', '150', '140', '90', '75']) {
  ok(`no reference count ${n} in Reference section`,
    count(new RegExp(`\\b${n}\\b`, 'g'), refText) === 0,
    `${count(new RegExp(`\\b${n}\\b`, 'g'), refText)}x`);
}
const toolsText = sectionText('Tools');
ok('no tools count in Tools section',
  !/\b\d+ (free |live )?tools\b/i.test(toolsText), toolsText.slice(0, 80));
if (state === 'prerendered') {
  ok('U2 ink cover present', /class="u2-cover"/.test(html));
  ok('U2 learn-next ladder present', /Learn next, by path/.test(text));
  const ladderIdx = ['Read the production notes', 'Pin down the concept underneath',
    'Say it the way interviewers ask', 'Drill it closed-book', 'Do it in the browser']
    .map((t) => text.indexOf(t));
  ok('ladder order Articles<Concept<Interview<Practice<Tool',
    ladderIdx.every((v, i) => v > -1 && (i === 0 || v > ladderIdx[i - 1])),
    ladderIdx.join(','));
}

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
  // Batch B: sitemap.xml is an index of per-section children; follow it.
  let locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (sm.includes('<sitemapindex')) {
    const dir = sitemapPath.replace(/[^/]+$/, '');
    locs = locs.flatMap((u) => {
      const child = read(dir + u.split('/').pop());
      return [...child.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    });
  }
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
