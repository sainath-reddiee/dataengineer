// scripts/verifySitemapOrphans.js
// Guard: every sitemap URL must have at least one internal link from
// another sitemap page in the raw SSG HTML (first-pass crawler view,
// no JS rendering). 24 Dec 2026 crawl found 78 sitemap-only orphans
// (tag/category archives + /tag/ hub + one cheatsheet category);
// hub linking fixed them, this verifier keeps future tags/categories
// from re-orphaning silently.
//
// Reads the sitemap children copied into dist/ (falling back to
// public/) and the built page for each sitemap URL. Self-links and
// links from non-sitemap pages do not count. Home is exempt (it is
// linked from chrome everywhere; excluding it matches the crawl).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const SITE_ORIGIN = 'https://dataengineerhub.blog';

function sitemapPaths() {
  const dir = fs.existsSync(path.join(distDir, 'sitemap-index.xml'))
    ? distDir
    : path.join(rootDir, 'public');
  const children = fs.readdirSync(dir)
    .filter((f) => /^sitemap-.+\.xml$/.test(f) && f !== 'sitemap-index.xml')
    .sort();
  if (!children.length) throw new Error(`No sitemap children found in ${dir}`);
  const paths = new Set();
  for (const file of children) {
    const xml = fs.readFileSync(path.join(dir, file), 'utf-8');
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const url = new URL(m[1].trim());
      if (url.origin !== SITE_ORIGIN) continue;
      let p = decodeURIComponent(url.pathname);
      if (!p.endsWith('/')) p += '/';
      paths.add(p);
    }
  }
  return paths;
}

/** Normalise an href to a site path with trailing slash, or null. */
function toPath(href, fromPath) {
  if (!href) return null;
  const raw = href.trim();
  if (!raw || raw.startsWith('#') || /^(mailto:|tel:|javascript:|data:)/i.test(raw)) return null;
  let url;
  try {
    url = new URL(raw, `${SITE_ORIGIN}${fromPath}`);
  } catch {
    return null;
  }
  if (url.origin !== SITE_ORIGIN) return null;
  let p = decodeURIComponent(url.pathname);
  if (/\.[a-z0-9]+$/i.test(p)) return null; // assets, feeds, sitemaps
  if (!p.endsWith('/')) p += '/';
  return p;
}

function pageFile(p) {
  return p === '/'
    ? path.join(distDir, 'index.html')
    : path.join(distDir, p, 'index.html');
}

function main() {
  if (!fs.existsSync(distDir)) {
    console.error('❌ verifySitemapOrphans: dist/ not found — run the SSG build first.');
    process.exit(1);
  }
  const sitemap = sitemapPaths();
  const indegree = new Map([...sitemap].map((p) => [p, 0]));
  const missing = [];

  for (const from of sitemap) {
    const file = pageFile(from);
    if (!fs.existsSync(file)) {
      missing.push(from);
      continue;
    }
    const html = fs.readFileSync(file, 'utf-8');
    const targets = new Set();
    for (const m of html.matchAll(/href\s*=\s*"([^"]*)"|href\s*=\s*'([^']*)'/gi)) {
      const target = toPath(m[1] ?? m[2], from);
      if (target && target !== from && sitemap.has(target)) targets.add(target);
    }
    for (const target of targets) indegree.set(target, indegree.get(target) + 1);
  }

  const orphans = [...sitemap]
    .filter((p) => p !== '/' && indegree.get(p) === 0)
    .sort();

  console.log(
    `Sitemap orphans: ${orphans.length} of ${sitemap.size} sitemap URLs ` +
    `(raw SSG HTML indegree from other sitemap pages, excl. home).`
  );
  if (missing.length) {
    console.error(`❌ ${missing.length} sitemap URL(s) have no built page in dist/:`);
    for (const p of missing.sort()) console.error(`   ${p}`);
  }
  if (orphans.length) {
    console.error('❌ Orphan sitemap pages (zero internal links):');
    for (const p of orphans) console.error(`   ${p}`);
    console.error('Link them from their hub (articles/tag/cheatsheets) in SSG + React.');
  }
  if (missing.length || orphans.length) process.exit(1);
  console.log('✅ verifySitemapOrphans: 0 orphans.');
}

main();
