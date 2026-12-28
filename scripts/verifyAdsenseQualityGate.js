// Guardrail for the AdSense review quality gate.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ADSENSE_REVIEW_MODE,
  isAdSenseNoindexPath,
  ADSENSE_REVIEW_CHEATSHEETS,
  ADSENSE_REVIEW_TOOLS,
  ADSENSE_GATE_VERSION,
} from '../src/data/adsenseQualityGate.js';
import { NAV_DESTINATIONS, getNavGroups } from '../src/data/navDestinations.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const mustNoindex = [
  '/glossary',
  '/glossary/snowflake',
  '/compare',
  '/compare/airflow-vs-prefect',
  '/tag/snowflake',
  '/tags',
  '/cheatsheets/category/sql',
  '/category/snowflake',
  '/interview-prep',
  '/practice',
  '/practice/snowpro-core',
  '/practice/snowpro-core/mock-exam',
  '/practice/aws-de-associate/mock-exam',
  '/roadmaps',
  '/roadmaps/data-engineer',
  '/interview-prep/questions',
  '/interview-prep/drill',
  '/tools/warehouse-cost-estimator',
  '/advertise',
  '/contribute',
  '/contributors',
  '/contributors/sainath',
  '/news',
  '/newsletter',
  '/reading-list',
  '/cheatsheets/snowflake-interview-questions',
  '/cheatsheets/snowflake-cortex-ai-interview',
  '/tools/cron-expression-builder',
  '/tools/sql-formatter',
  '/tools/unix-timestamp-converter',
];

const mustIndex = [
  '/',
  '/articles',
  '/articles/from-etl-pipelines-to-reusable-data-products',
  '/about',
  '/editorial-standards',
  '/contact',
  '/privacy-policy',
  '/refund-policy',
  '/cheatsheets',
  '/tools',
  '/certification',
  ...ADSENSE_REVIEW_CHEATSHEETS.map((slug) => `/cheatsheets/${slug}`),
  ...ADSENSE_REVIEW_TOOLS.map((slug) => `/tools/${slug}`),
];

let failed = 0;

{
  const footerGroups = getNavGroups('footer');
  const footerItems = footerGroups.flatMap((g) => g.items);
  if (footerItems.length !== 26 || footerGroups.map((g) => g.items.length).join('/') !== '10/6/3/7') {
    console.error(`❌ Footer destinations must be 26 grouped 10/6/3/7 (got ${footerItems.length})`);
    failed += 1;
  }
  for (const path of ['/roadmaps', '/glossary', '/advertise', '/reading-list']) {
    const dest = NAV_DESTINATIONS.find((d) => d.path === path);
    if (!dest || !dest.surfaces.footer || !dest.surfaces.ssgFooter) {
      console.error(`❌ ${path} must be a footer + SSG-footer destination (visible sitewide, owner-approved)`);
      failed += 1;
    }
  }
  if (failed > 0) {
    console.error(`\n❌ Nav destination parity failed (${failed} check(s))`);
    process.exit(1);
  }
}

if (!ADSENSE_REVIEW_MODE) {
  console.log('ℹ️  ADSENSE_REVIEW_MODE is off — path checks are skipped.');
  process.exit(0);
}

for (const path of mustNoindex) {
  if (!isAdSenseNoindexPath(path)) {
    console.error(`❌ expected noindex: ${path}`);
    failed += 1;
  }
}

for (const path of mustIndex) {
  if (isAdSenseNoindexPath(path)) {
    console.error(`❌ expected indexable: ${path}`);
    failed += 1;
  }
}

const header = readFileSync(join(root, 'src/components/Header.jsx'), 'utf8');
const footer = readFileSync(join(root, 'src/components/Footer.jsx'), 'utf8');
const robots = readFileSync(join(root, 'public/robots.txt'), 'utf8');
const shell = readFileSync(join(root, 'index.html'), 'utf8');
const cta = readFileSync(join(root, 'src/components/InArticleCTA.jsx'), 'utf8');
const meta = readFileSync(join(root, 'src/components/SEO/MetaTags.jsx'), 'utf8');

if (!header.includes('REVIEW_HIDDEN_LEARN') || !header.includes('REVIEW_HIDDEN_MAIN')) {
  console.error('❌ Header must hide glossary/compare/practice during review');
  failed += 1;
}
if (/REVIEW_HIDDEN_MAIN = new Set\(\[\s*['"]\/advertise['"]/.test(header)) {
  console.error('❌ Header must keep Advertise in the main nav during review');
  failed += 1;
}
// Community-feature prefixes are held out in all four layers, not just the gate.
const htaccessRules = readFileSync(join(root, 'public/.htaccess'), 'utf8');
const ssgSource = readFileSync(join(root, 'scripts/generateStaticPagesIncremental.js'), 'utf8');
for (const prefix of ['roadmaps']) {
  const layers = {
    '.htaccess ADSENSE_REVIEW_PATH': new RegExp(`SetEnvIf Request_URI "[^"]*\\|${prefix}\\|`).test(htaccessRules),
    'index.html isHeldOut': shell.includes(`path === '/${prefix}'`),
    'SSG stampHeldOutRobots roots': new RegExp(`function stampHeldOutRobots[\\s\\S]{0,600}'${prefix}'`).test(ssgSource),
    'Header REVIEW_HIDDEN_LEARN': new RegExp(`REVIEW_HIDDEN_LEARN = new Set\\(\\[[^\\]]*'/${prefix}'`).test(header),
  };
  for (const [layer, ok] of Object.entries(layers)) {
    if (!ok) {
      console.error(`❌ /${prefix} is not held out in ${layer}`);
      failed += 1;
    }
  }
  // Footer link is required since 28 Dec 2026 (footer C, visibility !=
  // indexation); in-article CTAs still must not walk reviewers into it.
  if (cta.includes(`/${prefix}`)) {
    console.error(`❌ /${prefix} is linked from in-article CTAs during review`);
    failed += 1;
  }
}

if (header.includes('=> (}')) {
  console.error('❌ Header.jsx has a broken JSX map callback (=> (})');
  failed += 1;
}
// Owner decision 19 Dec 2026: footer section links visible sitewide during
// review (sections stay noindex; visibility != indexation).
if (!footer.includes("getNavGroups('footer')")) {
  console.error("❌ Footer must render getNavGroups('footer') incl. Glossary (owner-approved visible)");
  failed += 1;
}
// Held-out sections are noindexed, not hidden. Ad crawlers must be able to
// see everything humans and Googlebot can, so no public section is disallowed.
for (const section of ['/glossary', '/compare', '/category', '/interview-prep', '/news', '/newsletter', '/reading-list', '/advertise']) {
  if (new RegExp(`^Disallow: ${section}(/|$)`, 'm').test(robots)) {
    console.error(`❌ robots.txt must not hide public section ${section} from any crawler`);
    failed += 1;
  }
}
if (!shell.includes('cheatOk') || !shell.includes('toolOk')) {
  console.error('❌ index.html must noindex non-allowlisted cheat sheets and tools');
  failed += 1;
}

const reviewBlock = cta.slice(cta.indexOf('reviewLinks'), cta.indexOf('const InArticleCTA'));
if (reviewBlock.includes('/interview-prep') || reviewBlock.includes('/glossary') || reviewBlock.includes('/compare')) {
  console.error('❌ In-article review CTAs must not walk reviewers into held-out hubs');
  failed += 1;
}
if (!meta.includes('isAdSenseNoindexPath')) {
  console.error('❌ MetaTags must apply the review-mode path gate');
  failed += 1;
}
const ssg = readFileSync(join(root, 'scripts/generateStaticPagesIncremental.js'), 'utf8');
if (!ssg.includes('ADSENSE_GATE_VERSION') || !Number.isInteger(ADSENSE_GATE_VERSION)) {
  console.error('❌ Incremental SSG must invalidate cache when the AdSense gate version changes');
  failed += 1;
}
if (!ssg.includes('robotsForWordCount(totalWords, pagePath)')) {
  console.error('❌ Cheat-sheet SSG must pass the URL into the robots gate');
  failed += 1;
}
if (!ssg.includes('isAdSenseNoindexPath(pagePath)') || !ssg.includes('categoryArticles.length')) {
  console.error('❌ Category SSG must noindex archives during review');
  failed += 1;
}
if (!ssg.includes('function stampHeldOutRobots')) {
  console.error('❌ Incremental SSG must stamp leftover held-out HTML as noindex');
  failed += 1;
}
if (!ssg.includes('pruneSitemaps')) {
  console.error('❌ Incremental SSG must prune noindex URLs from sitemap.xml');
  failed += 1;
}
// Crawlers and humans must get the same page. Trimming code only in the
// static HTML that bots keep, or branching on user agent at boot, is cloaking.
if (ssg.includes('collapseLongCodeBlocks') || ssg.includes('adsense-code-preview')) {
  console.error('❌ Article SSG must not rewrite code blocks for crawlers');
  failed += 1;
}
const mainEntry = readFileSync(join(root, 'src/main.jsx'), 'utf8');
if (mainEntry.includes('isCrawlerUserAgent')) {
  console.error('❌ main.jsx must render React for every visitor, not branch on crawler user agents');
  failed += 1;
}
if (/googlebot|adsbot-google|mediapartners-google/i.test(shell.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\/[^\n]*/g, ''))) {
  console.error('❌ index.html scripts must not branch on Google crawler user agents');
  failed += 1;
}
if (!ssg.includes('renderArticleFaqHtml') || !ssg.includes('enhanceArticleCodeBlocks')) {
  console.error('❌ Article SSG must render visible FAQ and wrap code blocks');
  failed += 1;
}
// Reading List + Advertise footer visibility is asserted on the
// destination contract above (runs regardless of review mode).
const htaccess = readFileSync(join(root, 'public/.htaccess'), 'utf8');
if (!htaccess.includes('interview-prep') || !htaccess.includes('snowflake-sql')) {
  console.error('❌ .htaccess X-Robots-Tag must cover the expanded review hold-outs');
  failed += 1;
}
// Hostinger's LiteSpeed ignores SetEnvIfExpr, which silently disabled the
// X-Robots-Tag safety net in production. Only plain SetEnvIf works there.
if (/^\s*SetEnvIfExpr\b/m.test(htaccess)) {
  console.error('❌ .htaccess must use SetEnvIf, not SetEnvIfExpr (unsupported on Hostinger LiteSpeed)');
  failed += 1;
}
const reviewEnvLines = htaccess
  .split('\n')
  .filter((line) => /^\s*SetEnvIf Request_URI .* ADSENSE_REVIEW_PATH\s*$/.test(line));
const cheatsheetLine = reviewEnvLines.find((line) => line.includes('^/cheatsheets/(?!')) || '';
const toolLine = reviewEnvLines.find((line) => line.includes('^/tools/(?!')) || '';
for (const slug of ADSENSE_REVIEW_CHEATSHEETS) {
  if (!cheatsheetLine.includes(slug)) {
    console.error(`❌ .htaccess cheat-sheet allowlist is missing ${slug}`);
    failed += 1;
  }
}
for (const slug of ADSENSE_REVIEW_TOOLS) {
  if (!toolLine.includes(slug)) {
    console.error(`❌ .htaccess tool allowlist is missing ${slug}`);
    failed += 1;
  }
}
const pagesHeaders = readFileSync(join(root, 'public/_headers'), 'utf8');
const pagesRedirects = readFileSync(join(root, 'public/_redirects'), 'utf8');
if (/^\s*\/\* \/index\.html 200\s*$/m.test(pagesRedirects)) {
  console.error('❌ public/_redirects must not SPA-fallback unknown URLs (AdSense duplicate homepage)');
  failed += 1;
}
// Cloudflare Pages merges every matching header rule (a specific rule does not override a
// wildcard) and ignores rules past the first 100. The allowlist is therefore enforced by
// absence: an indexable page must have no noindex rule in public/_headers.
const headerRuleBlocks = pagesHeaders.split(/\r?\n\s*\r?\n/);
const hasNoindexRule = (path) => headerRuleBlocks.some((block) => {
  const lines = block.split(/\r?\n/).filter((line) => line.trim() && !line.trim().startsWith('#'));
  const first = (lines[0] || '').trim();
  return (first === path || first === `${path}/`) && /noindex/i.test(lines.slice(1).join('\n'));
});
for (const slug of ADSENSE_REVIEW_CHEATSHEETS) {
  if (hasNoindexRule(`/cheatsheets/${slug}`)) {
    console.error(`❌ public/_headers sends noindex for the allowlisted cheat sheet ${slug}`);
    failed += 1;
  }
}
for (const slug of ADSENSE_REVIEW_TOOLS) {
  if (hasNoindexRule(`/tools/${slug}`)) {
    console.error(`❌ public/_headers sends noindex for the allowlisted tool ${slug}`);
    failed += 1;
  }
}

if (failed > 0) {
  console.error(`\n❌ AdSense quality gate failed (${failed} check(s))`);
  process.exit(1);
}

console.log(`✅ AdSense quality gate: ${mustNoindex.length} held-out paths, ${mustIndex.length} indexable paths`);
