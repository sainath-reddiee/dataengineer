#!/usr/bin/env node
// Admin matrix (Hostinger exit): STATIC pages must survive WordPress removal.
// Batch 1: verify-only STATIC 5, zero WordPress references at all.
// Batch 2 (feed-fed 14 + GSC 3): no direct WordPress endpoint in the page.
// Feed-fed pages read posts via wordpressApi.getAllPosts, which already
// serves the build-generated runtime JSON (public/data/runtime/); the
// import name alone is not a WordPress call. Two named exceptions remain
// gated on owner rulings and must not grow:
//   FreshnessPage    - wp-admin "edit" link (needs owner ruling: drop vs
//                      repoint to the public article URL)
//   WeeklyDigestPage - getNewsletterSubscribers (subscriber PII; needs the
//                      D1/newsletter cutover, never a public feed)
// Batch 3 (31 Dec 2026, code-only): every remaining page that is already
// direct-endpoint-free joins the guard (RETIRE/KEEP classification and
// behaviour unchanged; guard-covered != retired/applied). CompetitorGap's
// last direct wp-json fetch moved to runtime JSON in the same batch.
// Two pages stay wholly gated and are count-capped below so their WP
// surface cannot grow silently:
//   ContributorManagerPage (KEEP) - WP contributor CRUD; B export + D1 gate
//   RewritePublishPage (RETIRE)   - publishes to WP; localStorage export gate
const fs = require('fs');
const path = require('path');
const adminDir = path.join(__dirname, '..', 'src', 'pages', 'admin');

const zeroWpPages = [
  // Batch 1 verify-only STATIC 5
  'SchemaPage.jsx', 'ChecklistPage.jsx', 'ContentRadarPage.jsx',
  'ActivityHistoryPage.jsx', 'GuestProposalsPage.jsx',
  // Batch 2 GSC-only STATIC 3 (gscService + aiService only)
  'StrikingDistancePage.jsx', 'MoneyQueuePage.jsx', 'ContentDecayPage.jsx',
  // Batch 2 SSG/paste-in STATIC (G3b) with no WP import at all
  'ScannerPage.jsx', 'ComparePage.jsx', 'SerpPreviewPage.jsx',
  // Batch 3: already zero-WP, guard-only (RETIRE 5 + KEEP sponsors)
  'AISuitePage.jsx', 'ArticleWriterPage.jsx', 'ContentOptimizerPage.jsx',
  'SerpIntelligencePage.jsx', 'TrendIntelligencePage.jsx',
  'SponsorManagerPage.jsx',
];
// Endpoint/import patterns, not prose: comments may name WordPress.
const zeroWpBanned = [/wp-json/i, /wordpressApi/, /app\.dataengineerhub\.blog/i, /xmlrpc/i];

const feedFedPages = [
  'SEODashboard.jsx', 'CtrLabPage.jsx', 'ReadabilityPage.jsx',
  'InternalLinksPage.jsx', 'FreshnessPage.jsx', 'RankDashboardPage.jsx',
  'RevenueProjectionPage.jsx', 'TopicClustersPage.jsx',
  'ContentCalendarPage.jsx', 'CannibalizationPage.jsx', 'WeeklyDigestPage.jsx',
  // Batch 3: feed-fed via runtime JSON only (RETIRE 11 + KEEP content-patches;
  // getPostBySlug also serves runtime JSON, no WP fallback)
  'ArticleFixerPage.jsx', 'ArticleOptimizerPage.jsx', 'BulkScanPage.jsx',
  'CTRFixerPage.jsx', 'KeywordInjectorPage.jsx', 'KeywordTargetPage.jsx',
  'LinkManagerPage.jsx', 'PAAOptimizerPage.jsx', 'SmartLinkingPage.jsx',
  'SnippetOptimizerPage.jsx', 'CompetitorGapPage.jsx',
  'ContentPatchesPage.jsx',
];
const directWpBanned = [/wp-json/i, /app\.dataengineerhub\.blog/i, /xmlrpc/i, /getNewsletterSubscribers/];
const exceptions = {
  'FreshnessPage.jsx': [/app\.dataengineerhub\.blog\/wp-admin\/post\.php/],
  'WeeklyDigestPage.jsx': [/getNewsletterSubscribers/],
};
// Transitive: scanner/compare/serp reach article HTML only through this
// util; it must stay on runtime JSON, never back to a WP endpoint.
const transitiveFiles = [path.join(__dirname, '..', 'src', 'utils', 'fetchBlogArticleHTML.js')];

let failed = 0;
function check(label, src, banned, allowed = []) {
  // Named exceptions are stripped first; anything banned that remains fails.
  const stripped = allowed.reduce((acc, a) => acc.replace(new RegExp(a.source, 'g'), ''), src);
  for (const re of banned) {
    if (re.test(stripped)) { console.error(`FAIL ${label}: WordPress reference ${re}`); failed++; }
  }
}
for (const page of zeroWpPages) check(page, fs.readFileSync(path.join(adminDir, page), 'utf8'), zeroWpBanned);
for (const page of feedFedPages) {
  check(page, fs.readFileSync(path.join(adminDir, page), 'utf8'), directWpBanned, exceptions[page] || []);
}
for (const file of transitiveFiles) check(path.basename(file), fs.readFileSync(file, 'utf8'), zeroWpBanned);
// Wholly gated pages: exact wp-json occurrence caps (fail if they grow).
const gatedCaps = { 'ContributorManagerPage.jsx': 5, 'RewritePublishPage.jsx': 1 };
for (const [page, cap] of Object.entries(gatedCaps)) {
  const n = (fs.readFileSync(path.join(adminDir, page), 'utf8').match(/wp-json/g) || []).length;
  if (n !== cap) { console.error(`FAIL ${page}: gated wp-json count ${n} != cap ${cap} (owner gate, do not grow/shrink silently)`); failed++; }
}
// Census: guard lists + gated pages must cover every admin page file.
const allPages = fs.readdirSync(adminDir).filter((f) => f.endsWith('.jsx'));
const covered = new Set([...zeroWpPages, ...feedFedPages, ...Object.keys(gatedCaps)]);
if (covered.size !== allPages.length || allPages.some((f) => !covered.has(f))) {
  console.error(`FAIL census: ${covered.size} covered vs ${allPages.length} admin pages`); failed++;
}
if (failed) { console.error(`verifyAdminStaticNoWordPress: ${failed} failure(s)`); process.exit(1); }
console.log(`verifyAdminStaticNoWordPress: PASS (${zeroWpPages.length} zero-WP + ${feedFedPages.length} feed-fed direct-endpoint-free admin pages, 2 named gated exceptions + 2 gated count-capped pages, census ${covered.size}/${allPages.length})`);
