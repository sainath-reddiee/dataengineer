// Guest-article link policy guard (owner, 26 Dec 2026):
//  1. Unit-checks src/utils/guestLinkPolicy.js (spam strip + nofollow).
//  2. Crawls dist/ guest articles (pages carrying the "Guest editorial"
//     chip) and fails if any external href is spam or lacks nofollow —
//     except first-party stackpile.dev, which must stay follow
//     (no nofollow/sponsored/ugc, noopener required).
//  3. Regression: an owner article's external citations stay follow.
// Run after build (dist present). Exits non-zero on any failure.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  cleanGuestArticleLinks,
  isFirstPartyFollowHref,
  isSpamGuestUrl,
} from '../src/utils/guestLinkPolicy.js';
import { authorCardModel } from '../src/lib/contributorIdentity.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const check = (name, cond) => {
  if (!cond) { failures += 1; console.error(`✗ ${name}`); }
};

// --- unit: spam detection ---
check('blocked host stripped', isSpamGuestUrl('https://proaccess.me/'));
check('blocked subdomain stripped', isSpamGuestUrl('https://shop.proaccess.me/x'));
check('casino stripped', isSpamGuestUrl('https://best-casino.example.com/'));
check('exam dumps stripped', isSpamGuestUrl('https://example.com/exam-dumps/snowpro'));
check('shortener stripped', isSpamGuestUrl('https://bit.ly/abc123'));
check('payday loan stripped', isSpamGuestUrl('https://quick-payday-loan.example.com/'));
check('legit docs kept', !isSpamGuestUrl('https://airflow.apache.org/docs/'));
check('github kept', !isSpamGuestUrl('https://github.com/apache/seatunnel'));
check('mysqldump prose path kept', !isSpamGuestUrl('https://dev.mysql.com/doc/refman/8.0/en/mysqldump.html'));

// --- unit: transform ---
const body = [
  '<p>See <a href="https://airflow.apache.org/docs/">Airflow docs</a> and',
  '<a href="/articles/x/">internal</a> and',
  '<a href="https://samta.ai/" rel="noopener">Samta</a> and',
  '<a href="https://proaccess.me">cheap premium accounts</a> and',
  '<a href="https://bit.ly/xyz">https://bit.ly/xyz</a> end.</p>',
].join(' ');
const cleaned = cleanGuestArticleLinks(body, { authorHost: 'samta.ai' });
check('external citation nofollow+noopener',
  /href="https:\/\/airflow\.apache\.org\/docs\/" rel="nofollow noopener"/.test(cleaned));
check('internal link untouched', cleaned.includes('<a href="/articles/x/">internal</a>'));
check('author-own-site sponsored nofollow',
  /href="https:\/\/samta\.ai\/" rel="noopener nofollow sponsored"/.test(cleaned));
check('spam href removed, anchor text kept',
  !cleaned.includes('proaccess.me') && cleaned.includes('cheap premium accounts'));
check('bare-url spam anchor dropped entirely', !cleaned.includes('bit.ly'));
check('stackpile.dev is first-party follow', isFirstPartyFollowHref('https://stackpile.dev/tool/x'));
check('www.stackpile.dev is first-party follow', isFirstPartyFollowHref('https://www.stackpile.dev/tool/x'));
check('stackpile subdomain not exempt', !isFirstPartyFollowHref('https://api.stackpile.dev/'));
check('stackpile lookalike not exempt', !isFirstPartyFollowHref('https://stackpile.dev.evil.com/') && !isFirstPartyFollowHref('https://evilstackpile.dev/'));
check('stackpile link follow rel=noopener',
  cleanGuestArticleLinks('<a href="https://stackpile.dev/tool/json-format">JSON Formatter</a>')
    === '<a href="https://stackpile.dev/tool/json-format" rel="noopener">JSON Formatter</a>');
check('stackpile source nofollow/sponsored/ugc stripped, noreferrer kept',
  cleanGuestArticleLinks('<a href="https://www.stackpile.dev/tool/x" rel="nofollow sponsored ugc noreferrer">Tool</a>')
    === '<a href="https://www.stackpile.dev/tool/x" rel="noreferrer noopener">Tool</a>');
check('stackpile author-own-host still follow, no sponsored',
  !/nofollow|sponsored/.test(cleanGuestArticleLinks('<a href="https://stackpile.dev/tool/x">Tool</a>', { authorHost: 'stackpile.dev' })));
check('stackpile subdomain link nofollowed',
  /rel="nofollow noopener"/.test(cleanGuestArticleLinks('<a href="https://api.stackpile.dev/x">API</a>')));
check('hidden empty-anchor stackpile link still stripped',
  cleanGuestArticleLinks('<h2>T <a href="https://stackpile.dev/tool/x"></a></h2>') === '<h2>T </h2>');
check('stackpile not spam', !isSpamGuestUrl('https://stackpile.dev/tool/json-format'));
check('empty-anchor hidden external link stripped',
  cleanGuestArticleLinks('<h2>Title <a href="https://gist.github.com/x/y#title"></a></h2>') === '<h2>Title </h2>');

// --- unit: author card model drops spam website, keeps legit ---
const spamCard = authorCardModel({ name: 'Guest One', website: 'https://proaccess.me', slug: 'guest-one' });
check('author card strips spam website', !spamCard.links.some((l) => l.href.includes('proaccess')));
const legitCard = authorCardModel({ name: 'Guest Two', website: 'https://samta.ai/', slug: 'guest-two' });
check('author card keeps legit website', legitCard.links.some((l) => l.href === 'https://samta.ai/'));

// --- dist crawl ---
const distArticles = path.join(root, 'dist', 'articles');
if (fs.existsSync(distArticles)) {
  let guestPages = 0;
  let guestExternal = 0;
  let guestFirstPartyFollow = 0;
  for (const slug of fs.readdirSync(distArticles)) {
    const file = path.join(distArticles, slug, 'index.html');
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, 'utf8');
    if (!html.includes('Guest editorial')) continue;
    guestPages += 1;
    for (const m of html.matchAll(/<a\b([^>]*)>/gi)) {
      const href = (m[1].match(/\bhref\s*=\s*["']([^"']+)["']/i) || [])[1] || '';
      if (!/^https?:\/\//i.test(href) || href.includes('dataengineerhub.blog')) continue;
      guestExternal += 1;
      const rel = (m[1].match(/\brel\s*=\s*["']([^"']*)["']/i) || [])[1] || '';
      check(`guest ${slug}: no spam href ${href}`, !isSpamGuestUrl(href.replace(/&amp;/g, '&')));
      if (isFirstPartyFollowHref(href.replace(/&amp;/g, '&'))) {
        guestFirstPartyFollow += 1;
        check(`guest ${slug}: first-party follow, no nofollow/sponsored/ugc on ${href}`,
          !/\b(nofollow|sponsored|ugc)\b/i.test(rel));
      } else {
        check(`guest ${slug}: nofollow on ${href}`, /\bnofollow\b/i.test(rel));
      }
      check(`guest ${slug}: noopener on ${href}`, /\bnoopener\b/i.test(rel));
    }
  }
  console.log(`guest pages crawled: ${guestPages}, external guest links checked: ${guestExternal}, first-party follow (stackpile.dev): ${guestFirstPartyFollow}, nofollow: ${guestExternal - guestFirstPartyFollow}`);
  check('at least one guest page crawled', guestPages > 0);
  check('stackpile.dev exemption exercised in dist', guestFirstPartyFollow > 0);

  // Owner regression: pick an owner article with external citations and
  // assert at least one remains follow (policy must not leak to owner).
  let ownerFollow = 0;
  for (const slug of fs.readdirSync(distArticles)) {
    const file = path.join(distArticles, slug, 'index.html');
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, 'utf8');
    if (html.includes('Guest editorial')) continue;
    for (const m of html.matchAll(/<a\b([^>]*)>/gi)) {
      const href = (m[1].match(/\bhref\s*=\s*["']([^"']+)["']/i) || [])[1] || '';
      if (!/^https?:\/\//i.test(href) || href.includes('dataengineerhub.blog')) continue;
      const rel = (m[1].match(/\brel\s*=\s*["']([^"']*)["']/i) || [])[1] || '';
      if (!/\bnofollow\b/i.test(rel)) ownerFollow += 1;
    }
    if (ownerFollow > 0) break;
  }
  check('owner article external citations unchanged (follow exists)', ownerFollow > 0);
} else {
  console.warn('dist/articles missing — unit checks only');
}

if (failures) {
  console.error(`verifyGuestLinkPolicy: ${failures} failure(s)`);
  process.exit(1);
}
console.log('verifyGuestLinkPolicy: OK');
