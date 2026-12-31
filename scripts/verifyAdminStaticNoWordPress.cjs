#!/usr/bin/env node
// Admin matrix Batch 1 (Hostinger exit): STATIC 5 verify-only pages must
// make zero WordPress calls, so they survive WordPress removal unchanged.
const fs = require('fs');
const path = require('path');
const pages = [
  'SchemaPage.jsx', 'ChecklistPage.jsx', 'ContentRadarPage.jsx',
  'ActivityHistoryPage.jsx', 'GuestProposalsPage.jsx',
];
const banned = [/wp-json/i, /wordpress/i, /app\.dataengineerhub\.blog/i, /xmlrpc/i];
let failed = 0;
for (const page of pages) {
  const file = path.join(__dirname, '..', 'src', 'pages', 'admin', page);
  const src = fs.readFileSync(file, 'utf8');
  for (const re of banned) {
    if (re.test(src)) { console.error(`FAIL ${page}: WordPress reference ${re}`); failed++; }
  }
}
if (failed) { console.error(`verifyAdminStaticNoWordPress: ${failed} failure(s)`); process.exit(1); }
console.log(`verifyAdminStaticNoWordPress: PASS (${pages.length} static admin pages, zero WordPress references)`);
