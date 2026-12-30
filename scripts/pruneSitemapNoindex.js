/**
 * Drop sitemap <url> entries whose generated dist HTML is noindex.
 *
 * Sitemap generation runs before SSG. Even after the sitemap uses the same
 * takeaways+collapse word count as article robots, path holds and later SSG
 * edits can still mark a page noindex. verifyBuild fails if sitemap.xml
 * advertises those URLs.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { EXCLUDED_ARTICLE_SLUGS } from '../src/data/excludedSlugs.js';
import { isAdSenseNoindexPath } from '../src/data/adsenseQualityGate.js';
import { SITEMAP_SECTION_FLOORS } from './lib/sitemapFloors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const EXCLUDED_SET = new Set(EXCLUDED_ARTICLE_SLUGS.map((s) => `/articles/${s}`));

export function pageHasNoindex(html) {
  const robots = String(html || '').match(/<meta\s+name=["']robots["']\s+content=["']([^"']+)["']/i);
  return Boolean(robots && /noindex/i.test(robots[1]));
}

export function distHtmlPath(distDir, pathname) {
  const clean = String(pathname || '').replace(/\/+$/, '') || '/';
  return clean === '/'
    ? path.join(distDir, 'index.html')
    : path.join(distDir, clean.replace(/^\//, ''), 'index.html');
}

export function filterSitemapXml(xml, distDir, { readFileSync = fs.readFileSync, existsSync = fs.existsSync } = {}) {
  const source = String(xml || '');
  const urlBlocks = source.match(/<url>[\s\S]*?<\/url>/g) || [];
  const kept = [];
  const removed = [];

  for (const block of urlBlocks) {
    const locMatch = block.match(/<loc>\s*([^<]+)\s*<\/loc>/i);
    if (!locMatch) {
      kept.push(block);
      continue;
    }

    let pathname;
    try {
      pathname = new URL(locMatch[1].trim()).pathname.replace(/\/+$/, '') || '/';
    } catch {
      kept.push(block);
      continue;
    }

    if (EXCLUDED_SET.has(pathname) || isAdSenseNoindexPath(pathname)) {
      removed.push(pathname);
      continue;
    }

    const htmlPath = distHtmlPath(distDir, pathname);
    if (!existsSync(htmlPath)) {
      kept.push(block);
      continue;
    }

    const html = readFileSync(htmlPath, 'utf8');
    if (pageHasNoindex(html)) {
      removed.push(pathname);
      continue;
    }
    kept.push(block);
  }

  const openMatch = source.match(/^[\s\S]*?<urlset\b[^>]*>/i);
  const open = openMatch ? openMatch[0] : '<?xml version="1.0" encoding="UTF-8"?>\n<urlset>';
  const next = `${open}\n${kept.join('\n')}\n</urlset>\n`;
  return { xml: next, removed, kept: kept.length };
}

export function pruneSitemapFile(sitemapPath, distDir, io = fs) {
  if (!io.existsSync(sitemapPath) || !io.existsSync(distDir)) {
    return { removed: [], kept: 0, skipped: true, sitemapPath };
  }

  const xml = io.readFileSync(sitemapPath, 'utf8');
  // Index files (sitemap.xml alias + sitemap-index.xml) list children,
  // not URLs — never rewrite them as urlsets (WS4 P0-1).
  if (xml.includes('<sitemapindex')) {
    return { removed: [], kept: 0, skipped: true, sitemapPath };
  }
  const result = filterSitemapXml(xml, distDir, io);
  // Post-prune shrink check (audit 24 Dec 2026): generation floors do
  // not help if pruning itself removes a section — a mass-noindex
  // regression in SSG would otherwise ship a shrunken sitemap. Only
  // enforced when the pre-prune file was at/above its section floor
  // (a real sitemap, not a test fixture). Throwing before the write
  // fails the deploy loudly and leaves the previous file in place.
  const floor = SITEMAP_SECTION_FLOORS[path.basename(sitemapPath)];
  const before = result.kept + result.removed.length;
  if (floor && before < floor) {
    throw new Error(`Refusing to prune ${path.basename(sitemapPath)}: input ${before} already below exact floor ${floor} — generation shrink`);
  }
  if (floor && result.kept < floor) {
    throw new Error(
      `Refusing to prune ${path.basename(sitemapPath)} below its floor: ${before} -> ${result.kept} URLs (floor ${floor}) — mass-noindex regression?`
    );
  }
  if (floor && result.removed.length > 10) {
    throw new Error(
      `Refusing to prune ${result.removed.length}/${before} URLs from ${path.basename(sitemapPath)} (>10 in one pass) — mass-noindex regression?`
    );
  }
  if (result.removed.length > 0) {
    io.writeFileSync(sitemapPath, result.xml, 'utf8');
  }
  return { ...result, skipped: false, sitemapPath };
}

export function pruneSitemaps({ rootDir } = {}, io = fs) {
  const root = rootDir || path.join(__dirname, '..');
  const distDir = path.join(root, 'dist');
  // Per-section children in public/ and dist/ (WS4 P0-1), plus the
  // legacy single-file locations for older checkouts.
  const candidates = [];
  for (const dir of [path.join(root, 'public'), distDir]) {
    candidates.push(path.join(dir, 'sitemap.xml'));
    try {
      for (const name of io.readdirSync(dir)) {
        if (/^sitemap-[a-z-]+\.xml$/.test(name) && name !== 'sitemap-index.xml') {
          candidates.push(path.join(dir, name));
        }
      }
    } catch { /* dir absent: pruneSitemapFile skips */ }
  }
  return [...new Set(candidates)].map((sitemapPath) => pruneSitemapFile(sitemapPath, distDir, io));
}

function isDirectRun() {
  const invoked = process.argv[1] && path.resolve(process.argv[1]);
  return invoked === __filename;
}

if (isDirectRun()) {
  const reports = pruneSitemaps();
  let removed = 0;
  for (const report of reports) {
    const label = path.relative(path.join(__dirname, '..'), report.sitemapPath);
    if (report.skipped) {
      console.log(`🗺️  Skip ${label} (missing sitemap or dist)`);
      continue;
    }
    if (report.removed.length === 0) {
      console.log(`🗺️  ${label}: no noindex URLs to drop (${report.kept} kept)`);
      continue;
    }
    removed += report.removed.length;
    console.log(`🗺️  Pruned ${report.removed.length} noindex URL(s) from ${label}`);
    for (const pathname of report.removed) {
      console.log(`   ⏭️  ${pathname}`);
    }
  }
  if (removed === 0) {
    console.log('✅ Sitemap has no generated noindex URLs');
  }
}
