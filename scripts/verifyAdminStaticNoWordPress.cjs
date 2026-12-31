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
];
// Endpoint/import patterns, not prose: comments may name WordPress.
const zeroWpBanned = [/wp-json/i, /wordpressApi/, /app\.dataengineerhub\.blog/i, /xmlrpc/i];

const feedFedPages = [
  'SEODashboard.jsx', 'CtrLabPage.jsx', 'ReadabilityPage.jsx',
  'InternalLinksPage.jsx', 'FreshnessPage.jsx', 'RankDashboardPage.jsx',
  'RevenueProjectionPage.jsx', 'TopicClustersPage.jsx',
  'ContentCalendarPage.jsx', 'CannibalizationPage.jsx', 'WeeklyDigestPage.jsx',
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
if (failed) { console.error(`verifyAdminStaticNoWordPress: ${failed} failure(s)`); process.exit(1); }
console.log(`verifyAdminStaticNoWordPress: PASS (${zeroWpPages.length} zero-WP + ${feedFedPages.length} feed-fed direct-endpoint-free admin pages, 2 named gated exceptions)`);
