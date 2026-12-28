// Copy dist/ into dist-pages/ and strip files Cloudflare Pages will reject.
// Hostinger FTP still deploys dist/ (including .htaccess and DuckDB wasm).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { slashLinksInDirectory } from './lib/slashLinks.js';

const MAX_ASSET_BYTES = 25 * 1024 * 1024;
const FREE_FILE_LIMIT = 20_000;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'dist');
const dest = path.join(root, 'dist-pages');

function fail(message) {
  console.error(`❌ ${message}`);
  process.exit(1);
}

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

if (!fs.existsSync(path.join(src, 'index.html'))) {
  fail('dist/index.html is missing. Run the site build before pages:prepare.');
}

fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true });

// Rename cleanup (28 Dec 2026): /plain-english/ is 301-only; never ship
// stale pre-rename pages/assets from a cached dist (duplicate descriptions
// failed build:verify and aborted the rename deploy).
fs.rmSync(path.join(dest, 'plain-english'), { recursive: true, force: true });

// Old-asset cleanup (28 Dec 2026): same strip as SSG — unreferenced
// *-hero.svg, superseded -diagram.svg (v2 live), 11 dropped diagrams.
try {
  const tdDir = path.join(dest, 'technical-dictionary');
  const stripExact = new Set(['api-diagram.svg', 'pipeline-diagram.svg', 'mcp-diagram.svg', 'scd-type-2-diagram.svg',
    ...['http-methods','bug','dry','kiss','yagni','headless','the-cloud','join-types','null-value','primary-key','foreign-key'].map((s) => `${s}-diagram.svg`)]);
  for (const name of fs.readdirSync(tdDir)) {
    if (name.endsWith('-hero.svg') || stripExact.has(name)) fs.rmSync(path.join(tdDir, name), { force: true });
  }
} catch { /* no TD dir in this dist */ }

// Vite copies these into dist, but an SSG-only rebuild leaves stale copies.
// Pages must always ship the current public/_headers and public/_redirects.
for (const name of ['_headers', '_redirects']) {
  const from = path.join(root, 'public', name);
  if (!fs.existsSync(from)) fail(`public/${name} is missing`);
  fs.copyFileSync(from, path.join(dest, name));
}

// Favicon: public/favicon.ico in git is still the 285 KB original (binary
// assets cannot ride the connector snapshot push), so ship the 5,065 B
// 3-icon PNG-in-ICO (16/32/48) from base64 here. Keep in sync with
// public/favicon.ico in the integrator clone; smallest valid wins.
const FAVICON_ICO_B64 = [
  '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',
].join('');
fs.writeFileSync(path.join(dest, 'favicon.ico'), Buffer.from(FAVICON_ICO_B64, 'base64'));

// Same staleness trap for sitemaps: on content-only deploys (WordPress
// publish / daily schedule, code_changed=false) dist/ is a restored cache
// and Prepare Files refreshes only sitemap.xml + sitemap-index.xml in it,
// so the sitemap-*.xml children copied above can be a deploy (or more) old
// while the index pointing at them is fresh. The sitemap generator always
// runs before this script and writes public/, so re-copy every sitemap
// file from there and drop children dist/ still carries that public/ no
// longer has. (dist/ itself is left alone: the Hostinger FTP rollback copy
// keeps its stale children until deploy.yml's Prepare Files copies them.)
const publicSitemaps = fs
  .readdirSync(path.join(root, 'public'))
  .filter((name) => /^sitemap(-.*)?\.xml$/.test(name))
  .sort();
if (!publicSitemaps.includes('sitemap.xml') || !publicSitemaps.includes('sitemap-index.xml')) {
  fail('public/sitemap.xml or public/sitemap-index.xml is missing; run the sitemap generator before pages:prepare');
}
for (const name of publicSitemaps) {
  fs.copyFileSync(path.join(root, 'public', name), path.join(dest, name));
  console.log(`   sitemap refreshed from public/: ${name}`);
}
for (const name of fs.readdirSync(dest)) {
  if (/^sitemap(-.*)?\.xml$/.test(name) && !publicSitemaps.includes(name)) {
    fs.unlinkSync(path.join(dest, name));
    console.log(`   sitemap stale child removed from dist-pages/: ${name}`);
  }
}

// _redirects rewrites /admin, /debug, etc. to /app-shell/. Pages turns a
// rewrite to /index.html into a 308 to /, so the SPA shell needs its own path.
fs.mkdirSync(path.join(dest, 'app-shell'), { recursive: true });
fs.copyFileSync(path.join(dest, 'index.html'), path.join(dest, 'app-shell', 'index.html'));

// Pages answers the 200 rewrites to /app-shell/ with a 404 in production (checked live on
// 2026-12-07: /admin, /debug, /sponsors/dashboard and /advertise/checkout
// were all 404 while /app-shell/ itself was 200). Real files always win, so every private
// SPA route also gets its own copy of the shell. The rewrites stay as a fallback.
function privateShellRoutes() {
  const app = fs.readFileSync(path.join(root, 'src/App.jsx'), 'utf8');
  // /announcements is NOT a shell route: the SSG prerenders the hub as an
  // essential page and each announcement detail as a real file with its own
  // title/canonical/JSON-LD (audit 23 Dec 2026; details 24 Dec 2026).
  const routes = new Set(['admin', 'debug', 'sponsors/dashboard', 'advertise/checkout', 'reading-list']);
  const adminStart = app.indexOf('<Route path="/admin"');
  if (adminStart === -1) fail('src/App.jsx has no /admin route block; update privateShellRoutes()');
  const adminBlock = app.slice(adminStart);
  for (const m of adminBlock.matchAll(/<Route path="([a-z0-9-]+(?:\/[a-z0-9-]+)*)"/g)) {
    routes.add('admin/' + m[1]);
  }
  return [...routes];
}
const shellHtml = fs.readFileSync(path.join(dest, 'index.html'));
const shellRoutes = [];
for (const route of privateShellRoutes()) {
  const target = path.join(dest, route, 'index.html');
  if (fs.existsSync(target)) continue; // a real prerendered page already lives here
  fs.mkdirSync(path.dirname(target), { recursive: true });
  // Shell canonical must be the route itself, never the homepage.
  // Attribute order/spacing in the built shell is not guaranteed (Vite
  // minify/prerender), so match the canonical link loosely and fail loudly
  // if it cannot be rewritten — a silent no-op shipped homepage canonicals
  // on shell routes (audit 23 Dec 2026).
  let routeHtml = shellHtml.toString('utf8').replace(
    /<link[^>]*rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="https://dataengineerhub.blog/${route}/" />`
  );
  if (!routeHtml.includes(`<link rel="canonical" href="https://dataengineerhub.blog/${route}/" />`)) {
    fail(`could not rewrite canonical for shell route /${route}/ — built index.html has no canonical link`);
  }
  // Indexable shells also need their own title/description/OG in static
  // HTML, not the homepage's. (Private shells are noindexed; canonical
  // self-reference above is enough for them.)
  const SHELL_META = {
    'reading-list': {
      title: 'Reading List - DataEngineer Hub',
      description: 'Articles you saved on DataEngineer Hub, kept in this browser for later reading.',
    },
  };
  const meta = SHELL_META[route];
  if (meta) {
    routeHtml = routeHtml
      .replace(/<title>[^<]*<\/title>/i, `<title>${meta.title}</title>`)
      .replace(/<meta[^>]*name=["']description["'][^>]*>/i, `<meta name="description" content="${meta.description}" />`)
      .replace(/<meta[^>]*property=["']og:url["'][^>]*>/i, `<meta property="og:url" content="https://dataengineerhub.blog/${route}/" />`)
      .replace(/<meta[^>]*property=["']og:title["'][^>]*>/i, `<meta property="og:title" content="${meta.title}" />`)
      .replace(/<meta[^>]*property=["']og:description["'][^>]*>/i, `<meta property="og:description" content="${meta.description}" />`);
    if (!routeHtml.includes(`<title>${meta.title}</title>`)) {
      fail(`could not rewrite title for shell route /${route}/`);
    }
  }
  fs.writeFileSync(target, routeHtml);
  shellRoutes.push(route);
}
console.log(`   private app shells written for ${shellRoutes.length} route(s)`);

const removed = [];
for (const file of walk(dest)) {
  const base = path.basename(file);
  if (base === '.htaccess' || base === '.ftp-deploy-sync-state.json') {
    fs.unlinkSync(file);
    removed.push(`${path.relative(dest, file)} (host-only)`);
    continue;
  }
  const size = fs.statSync(file).size;
  if (size >= MAX_ASSET_BYTES) {
    fs.unlinkSync(file);
    removed.push(`${path.relative(dest, file)} (${(size / (1024 * 1024)).toFixed(1)} MiB)`);
  }
}

// Point internal links at the slash URLs Pages actually serves (saves a 308 hop).
const slashed = slashLinksInDirectory(dest, walk(dest));
console.log(`   slash-normalized ${slashed.links} internal link(s) across ${slashed.pages} page(s)`);

const remaining = walk(dest);
const oversized = remaining.filter((file) => fs.statSync(file).size >= MAX_ASSET_BYTES);
if (oversized.length) {
  fail(`still over 25 MiB after strip: ${oversized.map((file) => path.relative(dest, file)).join(', ')}`);
}

for (const required of ['_headers', '_redirects', '404.html', 'index.html']) {
  if (!fs.existsSync(path.join(dest, required))) {
    fail(`dist-pages/${required} is missing`);
  }
}

const redirects = fs.readFileSync(path.join(dest, '_redirects'), 'utf8');
if (/^\s*\/\* \/index\.html 200\s*$/m.test(redirects)) {
  fail('SPA catch-all /* /index.html 200 would duplicate the homepage onto unknown URLs');
}
if (/^\S+ \/index\.html 200\s*$/m.test(redirects)) {
  fail('a 200 rewrite to /index.html is answered with a 308 to / by Pages; target /app-shell/ instead');
}
if (!redirects.includes('/admin /app-shell/ 200')) {
  fail('_redirects must rewrite /admin to /app-shell/');
}
if (!redirects.includes('/.well-known/* /well-known/:splat 200')) {
  fail('_redirects must map /.well-known/* onto /well-known/');
}
if (/^\s*\/\*\/ \/:splat 301\s*$/m.test(redirects)) {
  fail('_redirects must not strip trailing slashes; Pages 308s directories onto a slash and the pair loops');
}

const headers = fs.readFileSync(path.join(dest, '_headers'), 'utf8');
if (!headers.includes('https://:project.pages.dev/*')) {
  fail('_headers must noindex the *.pages.dev preview host');
}
const headerRuleCount = headers.split(/\r?\n/).filter((line) => line && !/^[\s#]/.test(line)).length;
if (headerRuleCount > 100) {
  fail(`_headers has ${headerRuleCount} rules; Cloudflare Pages ignores everything past 100, so later noindex rules would not apply`);
}

if (remaining.length > FREE_FILE_LIMIT) {
  console.warn(
    `⚠️  ${remaining.length} files exceeds the Cloudflare Pages Free limit of ${FREE_FILE_LIMIT}. Prune glossary/compare HTML or set PAGES_WRANGLER_MAJOR_VERSION=4 on a paid plan.`
  );
}

const bytes = remaining.reduce((sum, file) => sum + fs.statSync(file).size, 0);
console.log(`✅ Cloudflare Pages bundle: ${remaining.length} files, ${(bytes / (1024 * 1024)).toFixed(1)} MiB in dist-pages/`);
if (removed.length) {
  console.log(`   stripped ${removed.length} Hostinger-only/oversize file(s):`);
  for (const item of removed.slice(0, 12)) console.log(`   - ${item}`);
  if (removed.length > 12) console.log(`   - … ${removed.length - 12} more`);
}
