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

// Vite copies these into dist, but an SSG-only rebuild leaves stale copies.
// Pages must always ship the current public/_headers and public/_redirects.
for (const name of ['_headers', '_redirects']) {
  const from = path.join(root, 'public', name);
  if (!fs.existsSync(from)) fail(`public/${name} is missing`);
  fs.copyFileSync(from, path.join(dest, name));
}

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
