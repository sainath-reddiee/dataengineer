import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ADSENSE_REVIEW_MODE,
  ADSENSE_REVIEW_CHEATSHEETS,
  ADSENSE_REVIEW_TOOLS,
} from '../src/data/adsenseQualityGate.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const redirectsJson = JSON.parse(readFileSync(join(root, 'src/data/redirects.json'), 'utf8'));

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ ${message}`);
    process.exit(1);
  }
}

const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
// Cloudflare Pages silently ignores header rules past the first 100.
const headerRuleCount = headers.split(/\r?\n/).filter((line) => line && !/^[\s#]/.test(line)).length;
assert(
  headerRuleCount <= 100,
  `public/_headers has ${headerRuleCount} rules; Cloudflare Pages ignores everything past 100, so later noindex rules would not apply`
);
const redirects = readFileSync(join(root, 'public/_redirects'), 'utf8');
const duckdb = readFileSync(join(root, 'src/lib/duckdb.js'), 'utf8');
const htaccess = readFileSync(join(root, 'public/.htaccess'), 'utf8');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const wrangler = readFileSync(join(root, 'wrangler.toml'), 'utf8');
const workflow = readFileSync(join(root, '.github/workflows/deploy.yml'), 'utf8');
const duckdbVersion = String(pkg.dependencies['@duckdb/duckdb-wasm'] || '').replace(/^\^/, '');

assert(!/^\s*\/\* \/index\.html 200\s*$/m.test(redirects), '_redirects must not SPA-fallback every unknown URL');
assert(redirects.includes('/.well-known/* /well-known/:splat 200'), '_redirects must rewrite /.well-known/');
assert(redirects.includes('/playground /tools/sql-playground/ 301'), '_redirects must keep the short playground URL');
assert(redirects.includes('/cookie-policy /privacy-policy/ 301'), '_redirects must keep the cookie-policy alias');
assert(!/^\s*\/\*\/ \/:splat 301\s*$/m.test(redirects), '_redirects must not strip trailing slashes (loops with Pages 308)');
assert(redirects.includes('/admin /app-shell/ 200'), '_redirects must still serve private app shells');
assert(!/^\S+ \/index\.html 200\s*$/m.test(redirects), '_redirects must not rewrite to /index.html (Pages 308s it to /)');
assert(headers.includes('/app-shell/'), '_headers must noindex the /app-shell/ copy of the SPA shell');

// Audit 23 Dec 2026 regressions:
// - A splat shell rule (/contributors/*) also matches the index URL and
//   shadows the prerendered page with the homepage-canonical app shell.
//   Detail shells must use :slug; index pages are real SSG files.
assert(!/^\/contributors\/\* /m.test(redirects), '_redirects /contributors/* splat shadows the prerendered /contributors/ page; use /contributors/:slug');
assert(!/^\/announcements(\/\*)? /m.test(redirects), '_redirects must not shell /announcements (prerendered SSG hub)');
assert(redirects.includes('/contributors/:slug /contributors/ 301'), '_redirects must 301 contributor profiles to the directory (SPA-only profiles shell as homepage-canonical soft-200 duplicates)');
assert(!redirects.includes('/contributors/:slug /app-shell/ 200'), '_redirects must not shell contributor profiles');
// Announcement details are SSG-prerendered real files (24 Dec 2026): any
// shell/redirect rule for /announcements/:slug resurrects the soft-200
// (real + invented slugs serving the homepage-canonical shell). Unknown
// slugs must 404; Pages 308s a real no-slash URL onto its slash canonical.
assert(!/^\/announcements\/:slug /m.test(redirects), '_redirects must not shell or redirect announcement detail routes (SSG-prerendered; invented slugs must 404)');
assert(!/announcements/.test((htaccess.match(/RewriteCond %\{REQUEST_URI\} \^\/\(([^)]+)\)/) || [])[1] || ''), '.htaccess SPA fallback must not shell /announcements (hub + details are real files; unknown slugs 404)');
// - Archives with no listable articles 404 and must 301 to real content,
//   within the first 100 rules Pages actually honours.
const redirectRules = redirects.split(/\r?\n/).filter((line) => line && !/^\s*#/.test(line));
// Backlog sweep 24 Dec 2026: 111 -> 89 rules. Pages honours only the
// first 100 on this project (live-verified 14 Dec), so rules 101-111
// (/tags/, /blog/, /category/, /glossary/kafka/ legacy tail) were
// dormant. The 22 removed rules are the /blog/<renamed-slug> pairs:
// the zone Redirect Rule sends /blog/<slug> -> /articles/<slug>/ and
// the retained /articles/<old-slug> rule completes the chain to the
// same final destination (one extra hop, nothing lost). .htaccess
// keeps the direct (articles|blog) rules for the Hostinger origin.
assert(
  redirectRules.length <= 100,
  `public/_redirects has ${redirectRules.length} rules; Pages ignores everything past 100 on this project, so the legacy tail would go dormant again`
);
assert(
  !/^\/blog\/[a-z0-9-]+\/? \S+ 301$/m.test(redirects),
  '_redirects /blog/<slug> rename pairs are consolidated into the zone rule + /articles/ chain; restoring them needs consolidating elsewhere to stay <=100'
);
assert(
  htaccess.includes('RewriteRule ^(articles|blog)/snowflake-sql-cheatsheets/?$')
    && htaccess.includes('RewriteRule ^blog/([^/]+)/?$ /articles/$1'),
  '.htaccess must keep direct (articles|blog) rename rules + generic /blog/ rule (Hostinger origin has no zone rule)'
);
for (const rule of [
  '/tags/ /tag/ 301',
  '/blog/ /articles/ 301',
  '/category/ /articles/ 301',
  '/category/data-engineering/ /articles/ 301',
  '/cheatsheets/category/ /cheatsheets/ 301',
  '/glossary/kafka/ /glossary/apache-kafka/ 301',
]) {
  assert(redirectRules.some((line) => line.trim() === rule), `_redirects is missing legacy tail rule ${rule}`);
}
for (const rule of [
  '/category/announcements/ /announcements/ 301',
  '/tag/monitoring/ /articles/snowflake-cortex-ai-hidden-token-costs/ 301',
]) {
  const idx = redirectRules.findIndex((line) => line.trim() === rule);
  assert(idx !== -1, `_redirects is missing ${rule}`);
  assert(idx < 100, `_redirects rule "${rule}" is at position ${idx + 1}; Pages ignores rules past 100`);
}
// Routes gap (31 Dec 2026): 8 slash pairs consolidated to prefix splats
// (100 -> 92 rules), /feed pair added (94 total, 6 spare). Each splat
// prefix must shadow NO sitemap URL, or a real page would 301 away; the
// pairs must stay gone or the budget silently refills.
const CONSOLIDATED_SPLATS = [
  ['/articles/building-snowflake-agents-in-10-minutes', '/articles/build-snowflake-cortex-ai-agent-guide/'],
  ['/articles/build-a-simple-rag-application-in-snowflake-using-streamlit-and-snowflake-cortex', '/articles/build-rag-snowflake-cortex-search-guide/'],
  ['/articles/snowflake-options-automate-query-optimization-guide', '/articles/snowflake-optima-automatic-query-optimization-guide/'],
  ['/articles/advanced-snowflake-interview-questions-experienced', '/articles/snowflake-expert-interview-questions/'],
  ['/articles/snowflake-aiceberg-v3-migration-guide', '/articles/native-tables-to-dynamic-iceberg-v3-snowflake/'],
  ['/articles/loading-data-from-s3-to-snowflake', '/articles/load-data-into-snowflake/'],
  ['/articles/dbt-state-skip-unchanged-nodes', '/articles/dbt-state-skip-unchanged-models/'],
  ['/articles/snowflake-cortex-token-usage-monitoring', '/articles/snowflake-cortex-ai-hidden-token-costs/'],
];
const sitemapLocs = readdirSync(join(root, 'public'))
  .filter((name) => /^sitemap-.*\.xml$/.test(name))
  .flatMap((name) => [...readFileSync(join(root, 'public', name), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1].replace('https://dataengineerhub.blog', '')));
assert(sitemapLocs.length > 0, 'no sitemap <loc> entries found in public/; splat-shadow gate cannot run');
for (const [prefix, destination] of CONSOLIDATED_SPLATS) {
  assert(
    redirectRules.some((line) => line.trim() === `${prefix}* ${destination} 301`),
    `_redirects is missing consolidated splat ${prefix}* ${destination} 301`
  );
  assert(
    !redirectRules.some((line) => line.trim() === `${prefix} ${destination} 301` || line.trim() === `${prefix}/ ${destination} 301`),
    `_redirects still carries the unconsolidated slash pair for ${prefix}; the splat replaces both`
  );
  const shadowed = sitemapLocs.filter((loc) => loc.startsWith(prefix));
  assert(
    shadowed.length === 0,
    `_redirects splat ${prefix}* shadows sitemap URL(s): ${shadowed.join(', ')}`
  );
}
// WordPress-era /feed must land on the canonical feed file in one hop,
// on Pages and on the Hostinger origin.
for (const rule of ['/feed /rss.xml 301', '/feed/ /rss.xml 301']) {
  assert(redirectRules.some((line) => line.trim() === rule), `_redirects is missing ${rule}`);
}
assert(existsSync(join(root, 'public/rss.xml')), 'public/rss.xml is missing; /feed would 301 to a 404');
assert(htaccess.includes('RewriteRule ^feed/?$ /rss.xml [R=301,L]'), '.htaccess must mirror /feed -> /rss.xml (Hostinger origin parity)');
// RFC 9116 security.txt, served at /.well-known/security.txt through the
// existing well-known rewrite on both hosts. Expires must stay in the
// future (and within ~1 year, per RFC 9116) so renewal cannot lapse silently.
const securityTxtPath = join(root, 'public/well-known/security.txt');
assert(existsSync(securityTxtPath), 'public/well-known/security.txt is missing (/.well-known/security.txt would 404)');
const securityTxt = readFileSync(securityTxtPath, 'utf8');
assert(/^Contact: mailto:\S+@dataengineerhub\.blog$/m.test(securityTxt), 'security.txt needs a Contact: mailto: on the site domain');
assert(securityTxt.includes('Canonical: https://dataengineerhub.blog/.well-known/security.txt'), 'security.txt Canonical must be the /.well-known/ URL');
const securityExpires = Date.parse((securityTxt.match(/^Expires: (.+)$/m) || [])[1] || '');
assert(Number.isFinite(securityExpires), 'security.txt needs a parseable Expires: date');
assert(securityExpires > Date.now(), 'security.txt Expires is in the past; renew it (RFC 9116)');
assert(securityExpires < Date.now() + 366 * 24 * 60 * 60 * 1000, 'security.txt Expires is more than ~1 year out (RFC 9116 recommends <1 year)');
assert(headers.includes('/.well-known/security.txt'), '_headers must set Content-Type for /.well-known/security.txt');
// Zone Redirect Rules live outside the repo; docs/zone-redirect-rules.json
// is the spec of record. _redirects depends on the blog-slug rule, so the
// spec must keep naming it (and the www rule) with 301s + verification cases.
const zoneSpec = JSON.parse(readFileSync(join(root, 'docs/zone-redirect-rules.json'), 'utf8'));
assert(zoneSpec.zone === 'dataengineerhub.blog', 'zone-redirect-rules.json must name the dataengineerhub.blog zone');
for (const name of ['blog-slug-to-articles', 'www-to-apex']) {
  const rule = (zoneSpec.rules || []).find((r) => r.name === name);
  assert(rule, `zone-redirect-rules.json is missing the ${name} rule`);
  assert(rule.then && rule.then.status_code === 301, `zone rule ${name} must be a 301`);
  assert(Array.isArray(rule.verification) && rule.verification.length > 0, `zone rule ${name} needs verification cases`);
}
const blogZoneRule = zoneSpec.rules.find((r) => r.name === 'blog-slug-to-articles');
assert(
  blogZoneRule.when.includes('/blog/') && blogZoneRule.then.target_url_expression.includes('/articles/'),
  'zone blog-slug rule must send /blog/<slug> to /articles/<slug>/ (_redirects consolidation depends on it)'
);
// 404 guard + /about/ canonical: unknown URLs get the real static 404
// (noindex, theme bootstrap, slash-form links), and /about/ is the SSG
// canonical that /author/admin points at — no _redirects rule may shadow
// it, and the origin must not strip its slash back to /about.
const notFound = readFileSync(join(root, 'public/404.html'), 'utf8');
assert(/<meta[^>]+name="robots"[^>]+content="noindex/i.test(notFound), 'public/404.html must carry robots noindex');
assert(notFound.includes('deh-theme') && notFound.includes('html.dark'), 'public/404.html must carry the pre-paint theme bootstrap');
assert(notFound.includes('href="/about/"'), 'public/404.html About link must use the canonical /about/ form');
assert(!notFound.includes('href="/about"'), 'public/404.html must not link the bare /about form (extra redirect hop)');
assert(!/^\/about\/?\s/m.test(redirects), '_redirects must not shadow the SSG /about/ page');
for (const rule of ['/author/admin /about/ 301', '/author/admin/ /about/ 301']) {
  assert(redirectRules.some((line) => line.trim() === rule), `_redirects is missing ${rule}`);
}
const aboutServeIdx = htaccess.indexOf('RewriteRule ^about/$ /about/index.html [END]');
const slashStripIdx = htaccess.indexOf('RewriteRule ^(.+)/$ /$1 [R=301,L]');
assert(aboutServeIdx !== -1, '.htaccess must serve /about/ directly (canonical slash form)');
assert(htaccess.includes('RewriteRule ^about$ /about/ [R=301,L]'), '.htaccess must 301 bare /about to canonical /about/');
assert(slashStripIdx !== -1 && aboutServeIdx < slashStripIdx, '.htaccess /about/ rules must sit ahead of the generic trailing-slash strip');

// Sitemap/SSG must agree: neither may emit the announcements category archive.
const sitemapGen = readFileSync(join(root, 'scripts/generateSitemap.js'), 'utf8');
assert(sitemapGen.includes("slug === 'announcements'"), 'generateSitemap.js must exclude /category/announcements/ (dedicated /announcements/ page)');
assert(sitemapGen.includes('listableByCategory') && sitemapGen.includes('listableByTag'), 'generateSitemap.js must only list category/tag archives with listable articles (SSG generates no page otherwise)');
const ssgGen = readFileSync(join(root, 'scripts/generateStaticPagesIncremental.js'), 'utf8');
assert(ssgGen.includes("path: '/announcements'"), 'SSG must prerender /announcements as an essential page');
assert(ssgGen.includes('`/announcements/${post.slug}`') && ssgGen.includes('isAnnouncement'), 'SSG must prerender announcement details under /announcements/<slug>/ (paid dated URL), not shell them');
assert(sitemapGen.includes('/announcements/${post.slug}'), 'generateSitemap.js must list announcement details under /announcements/<slug>/, not /articles/');
assert(ssgGen.includes("'@type': 'CollectionPage'") && ssgGen.includes("'@type': 'DefinedTerm'"), 'Concepts hub/detail pages must emit JSON-LD (CollectionPage/DefinedTerm)');

for (const [from, to] of Object.entries(redirectsJson)) {
  // Exact rule, or a prefix-splat rule covering it (28 Dec 2026 budget
  // consolidation: /articles/snowflake-performance* covers both the
  // performance and performance-tuning merges to the same destination).
  const covered = redirects.includes(`${from} ${to} 301`) ||
    redirectRules.some((line) => {
      const [src, dst] = line.trim().split(/\s+/);
      return dst === to && src.endsWith('*') && from.startsWith(src.slice(0, -1));
    });
  assert(covered, `_redirects is missing the ${from} → ${to} merge`);
}

if (ADSENSE_REVIEW_MODE) {
  const thinTags = htaccess.match(
    /RewriteRule \^tag\/\(([^)]+)\)\/\?\$ \/articles/
  );
  assert(thinTags, '.htaccess thin-tag list should exist so Pages can mirror it');
  for (const slug of thinTags[1].split('|')) {
    assert(redirects.includes(`/tag/${slug} /articles/ 301`), `_redirects missing thin tag /tag/${slug}`);
  }
} else {
  // Gate lifted 23 Dec 2026: no thin-tag redirects anywhere.
  assert(!/^\/tag\/[a-z0-9-]+\/? \/articles\/ 301/m.test(redirects), '_redirects still 301s thin tags after gate lift');
}

assert(headers.includes('https://:project.pages.dev/*'), '_headers must noindex pages.dev');
assert(headers.includes('X-Robots-Tag: noindex, follow'), '_headers must keep utility noindex (reading-list)');
assert(headers.includes('/assets/*'), '_headers must long-cache hashed /assets/*');
assert(headers.includes('Cache-Control: public, max-age=0, must-revalidate, s-maxage=300, stale-while-revalidate=600, stale-if-error=86400'), '_headers HTML: browser revalidates (max-age=0), edge may serve 5min + SWR; chunkReload/watchdog covers stale-chunk window');
assert(headers.includes('rel=api-catalog'), '_headers must advertise the agent catalog on /');

// Pages merges every matching rule, so an allowlisted (indexable) page must have NO noindex
// rule at all. Held-out pages carry exactly one rule on their trailing-slash URL.
const headerBlocks = headers.split(/\r?\n\s*\r?\n/).map((block) =>
  block.split(/\r?\n/).filter((line) => line.trim() && !line.trim().startsWith('#'))
);
const noindexRuleFor = (path) => headerBlocks.some(
  (lines) => [path, `${path}/`].includes((lines[0] || '').trim()) && /noindex/i.test(lines.slice(1).join('\n'))
);
for (const slug of ADSENSE_REVIEW_CHEATSHEETS) {
  assert(!noindexRuleFor(`/cheatsheets/${slug}`), `_headers sends noindex for the allowlisted cheat sheet ${slug}`);
}
for (const slug of ADSENSE_REVIEW_TOOLS) {
  assert(!noindexRuleFor(`/tools/${slug}`), `_headers sends noindex for the allowlisted tool ${slug}`);
}
// Pages applies a per-page rule only to the exact URL, and the page that returns 200 is the
// trailing-slash one. A bare-path rule only ever matches the 308 redirect and wastes a rule slot.
const noindexRuleOnSlash = (path) => headerBlocks.some(
  (lines) => (lines[0] || '').trim() === `${path}/` && /noindex/i.test(lines.slice(1).join('\n'))
);
if (ADSENSE_REVIEW_MODE) {
  assert(
    noindexRuleOnSlash('/tools/csv-to-sql') && noindexRuleOnSlash('/cheatsheets/dbt-best-practices'),
    '_headers must keep a noindex rule on the trailing-slash URL of held-out tools and cheat sheets'
  );
} else {
  assert(
    !noindexRuleOnSlash('/tools/csv-to-sql') && !noindexRuleOnSlash('/cheatsheets/dbt-best-practices'),
    '_headers still noindexes public tools/cheat sheets after gate lift'
  );
}
const bareRules = headers.match(/^\/(tools|cheatsheets)\/[a-z0-9-]+\r?$/gm) || [];
assert(
  bareRules.length === 0,
  `_headers has bare-path rules that never match the live page (use the trailing-slash form): ${bareRules.join(', ')}`
);
// The header budget is capped at 100 rules (93 in use), so pages added after the cap carry their
// noindex in the page's own robots meta tag instead. Google treats that exactly like X-Robots-Tag.
const hasNoindexMeta = (file) =>
  /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(readFileSync(file, 'utf8'));
// Every built tool / cheat-sheet page that is not allowlisted must be noindex (a header rule or the
// robots meta tag), so a
// newly added page is never indexable by header by accident. Needs a build, so skip without dist.
for (const [section, allowed] of ADSENSE_REVIEW_MODE ? [['tools', ADSENSE_REVIEW_TOOLS], ['cheatsheets', ADSENSE_REVIEW_CHEATSHEETS]] : []) {
  const dir = join(root, 'dist', section);
  if (!existsSync(dir)) continue;
  const uncovered = readdirSync(dir).filter((slug) =>
    slug !== 'category' &&
    !allowed.includes(slug) &&
    existsSync(join(dir, slug, 'index.html')) &&
    !noindexRuleOnSlash(`/${section}/${slug}`) &&
    !hasNoindexMeta(join(dir, slug, 'index.html'))
  );
  assert(
    uncovered.length === 0,
    `_headers has no noindex rule for held-out /${section}/ pages: ${uncovered.join(', ')}`
  );
}

assert(duckdb.includes('DUCKDB_NPM_VERSION'), 'DuckDB must pin the npm version used on the CDN fallback');
assert(duckdb.includes(duckdbVersion), `DuckDB CDN pin must match package.json (${duckdbVersion})`);
assert(duckdb.includes('cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@'), 'Pages 25 MiB cap: wasm must fall back to jsDelivr');
assert(duckdb.includes('bundledWasmOk'), 'CDN wasm is last resort after HEAD of the hashed Vite copy');
assert(duckdb.includes('createWorker'), 'Cross-origin DuckDB workers must load through a blob URL');

assert(wrangler.includes('pages_build_output_dir = "dist-pages"'), 'wrangler.toml must point at the stripped Pages bundle');
assert(workflow.includes('deploy_cloudflare'), 'Hostinger workflow must expose an opt-in Cloudflare Pages deploy');
assert(workflow.includes('prepareCloudflarePages.js'), 'Cloudflare deploy must strip 25 MiB wasm before upload');

// (integrator merge 31 Dec: htaccess parity assertions below, routes counted log kept at end)
// .htaccess/LiteSpeed parity (31 Dec 2026): cache + agent-file CORS rules
// and the Worker CORS layer must not silently regress. Full retire list:
// plans/htaccess-litespeed-retire-2026-12-31.md
for (const rule of ['/*.xml', '/*.txt', '/articles.json', '/openapi.json',
  '/llm-sitemap.json', '/manifest.json',
  '/well-known/agent-skills/index.json',
  '/well-known/agent-skills/cite-dataengineer-hub/SKILL.md',
  '/well-known/agent-skills/use-article-catalog/SKILL.md']) {
  assert(headers.includes(`\n${rule}\n`), `_headers missing .htaccess-parity rule ${rule}`);
}
assert(headers.includes('Vary: Accept'), '_headers / must Vary: Accept (agent Link parity)');
assert(!/^\/\*\n(?:[ \t]+.*\n)*?[ \t]+Access-Control-Allow-Origin/m.test(headers),
  '_headers /* must not set ACAO (apex CORS retires; live zone ACAO would duplicate)');
const workerCors = readFileSync(join(root, 'workers/newsletter/src/cors.js'), 'utf8');
const workerEntry = readFileSync(join(root, 'workers/newsletter/src/worker.js'), 'utf8');
for (const origin of ['https://dataengineerhub.blog', 'https://www.dataengineerhub.blog',
  'https://app.dataengineerhub.blog', 'http://localhost:5173']) {
  assert(workerCors.includes(`'${origin}'`), `Worker CORS allowlist missing ${origin}`);
}
assert(!workerCors.includes("access-control-allow-origin', '*'")
  && !workerCors.includes('access-control-allow-credentials\', \'true\''),
  'Worker CORS must never send ACAO * or Allow-Credentials (LiteSpeed workaround, retired)');
assert(workerCors.includes("'cache-control', 'no-store'"),
  'Worker API must no-store (LiteSpeed nocache replacement)');
assert(workerEntry.includes('isPreflight(req)') && workerEntry.includes('withCors(req,'),
  'Worker entry must route every response through the CORS/cache layer');

console.log(`✅ Cloudflare Pages headers (${headerRuleCount}), redirects (${redirectRules.length}), DuckDB fallback, and deploy wiring match Hostinger rules`);
