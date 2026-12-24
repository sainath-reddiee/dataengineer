#!/usr/bin/env node
// crawlInternalLinks.mjs — Batch 0 raw-HTML internal-link crawl (WS3 §8).
//
// Measures the link graph from raw HTML (not text extraction, which strips
// nav/footer/head): per-URL indegree split contextual vs chrome
// (header/nav/footer), outdegree, BFS depth from /, orphan list, generic
// anchors, and internal targets absent from the sitemap set.
//
// Usage:
//   node scripts/crawlInternalLinks.mjs --live [--base https://dataengineerhub.blog]
//        [--concurrency 3] [--limit N] [--out <dir>]
//   node scripts/crawlInternalLinks.mjs --dist <dir> [--out <dir>]
//        (dist mode: every <dir>/**/index.html is a page; sitemap set is
//         read from <dir>/sitemap*.xml when present, else the page set)
//
// Output: <out>/crawl-results.json + <out>/crawl-summary.md
// Denominators are labelled in both: sitemap URLs, fetched OK, failed.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};
const LIVE = args.includes('--live');
const DIST = opt('dist', null);
const BASE = opt('base', 'https://dataengineerhub.blog').replace(/\/$/, '');
const CONCURRENCY = Math.max(1, Number(opt('concurrency', '3')) || 3);
const LIMIT = Number(opt('limit', '0')) || 0;
const OUT = opt('out', 'crawl-out');
const UA = 'DataEngineerHub-Batch0LinkCrawl/1.0 (+internal audit)';

if (!LIVE && !DIST) {
  console.error('Usage: --live | --dist <dir> [--out <dir>] [--limit N]');
  process.exit(2);
}

const GENERIC_ANCHORS = new Set([
  'click here', 'read more', 'go deeper', 'keep going', 'articles',
  'concepts', 'tools', 'cheat sheet', 'cheat sheets', 'interview-prep',
  'interview prep hub', 'here', 'more', 'learn more', 'free data engineering tools',
]);

/** Normalise an href to a site path with trailing slash, or null. */
function toPath(href, fromPath) {
  if (!href) return null;
  const raw = href.trim();
  if (!raw || raw.startsWith('#') || /^(mailto:|tel:|javascript:|data:)/i.test(raw)) return null;
  let url;
  try {
    url = new URL(raw, `${BASE}${fromPath}`);
  } catch {
    return null;
  }
  if (url.origin !== new URL(BASE).origin) return null;
  let p = decodeURIComponent(url.pathname);
  if (/\.[a-z0-9]+$/i.test(p)) return null; // assets, feeds, sitemaps
  if (!p.endsWith('/')) p += '/';
  return p;
}

function extractLinks(html, fromPath) {
  // Chrome = header/nav/footer blocks; everything else is contextual body.
  const chromeSpans = [];
  for (const tag of ['header', 'nav', 'footer']) {
    const re = new RegExp(`<${tag}\\b[\\s\\S]*?</${tag}>`, 'gi');
    let m;
    while ((m = re.exec(html))) chromeSpans.push([m.index, m.index + m[0].length]);
  }
  const inChrome = (idx) => chromeSpans.some(([a, b]) => idx >= a && idx < b);
  const links = [];
  const re = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html))) {
    const target = toPath(m[1] ?? m[2] ?? '', fromPath);
    if (!target) continue;
    const anchor = m[3].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    links.push({ target, anchor, chrome: inChrome(m.index) });
  }
  return links;
}

function sectionOf(p) {
  if (p === '/') return 'home';
  return p.split('/')[1] || 'home';
}

async function fetchText(url, tries = 2) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
      const text = await res.text();
      return { status: res.status, text, finalUrl: res.url };
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
  throw lastErr;
}

async function sitemapUrlsLive() {
  const urls = new Set();
  const queue = [`${BASE}/sitemap-index.xml`];
  const seenFiles = new Set();
  while (queue.length) {
    const file = queue.shift();
    if (seenFiles.has(file)) continue;
    seenFiles.add(file);
    const { status, text } = await fetchText(file);
    if (status !== 200) throw new Error(`sitemap fetch ${file} -> ${status}`);
    for (const m of text.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const loc = m[1].trim();
      if (/sitemap[^/]*\.xml$/i.test(loc) && loc !== file) queue.push(loc);
      else urls.add(loc);
    }
  }
  return [...urls];
}

function distPages() {
  const pages = new Map(); // path -> file
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name === 'index.html') {
        const rel = path.relative(DIST, path.dirname(full)).split(path.sep).join('/');
        pages.set(rel ? `/${rel}/` : '/', full);
      }
    }
  };
  walk(DIST);
  return pages;
}

async function main() {
  let sitemapPaths;
  let getHtml; // path -> {status, html}
  if (LIVE) {
    const urls = await sitemapUrlsLive();
    sitemapPaths = urls.map((u) => toPath(u, '/')).filter(Boolean);
    getHtml = async (p) => {
      const r = await fetchText(`${BASE}${p}`);
      return { status: r.status, html: r.text };
    };
  } else {
    const pages = distPages();
    sitemapPaths = [...pages.keys()];
    getHtml = async (p) => ({ status: 200, html: fs.readFileSync(pages.get(p), 'utf8') });
  }
  sitemapPaths = [...new Set(sitemapPaths)].sort();
  const crawlList = LIMIT ? sitemapPaths.slice(0, LIMIT) : sitemapPaths;
  const sitemapSet = new Set(sitemapPaths);

  const pages = new Map(); // path -> {status, out:[], outContextual:Set}
  const failures = [];
  let cursor = 0;
  let done = 0;
  async function worker() {
    while (cursor < crawlList.length) {
      const p = crawlList[cursor++];
      try {
        const { status, html } = await getHtml(p);
        if (status !== 200) {
          failures.push({ path: p, status });
        } else {
          pages.set(p, { status, links: extractLinks(html, p) });
        }
      } catch (e) {
        failures.push({ path: p, status: `error:${e.message}` });
      }
      done += 1;
      if (done % 250 === 0) console.log(`  …${done}/${crawlList.length}`);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  // Indegree: distinct source pages (self-links excluded), split by chrome.
  const indegree = new Map(); // target -> {contextual:Set, chrome:Set, anchors:[]}
  const brokenTargets = new Map(); // target -> Set(source)
  let genericAnchorCount = 0;
  let totalLinks = 0;
  for (const [source, page] of pages) {
    for (const link of page.links) {
      totalLinks += 1;
      if (GENERIC_ANCHORS.has(link.anchor.toLowerCase())) genericAnchorCount += 1;
      if (!sitemapSet.has(link.target)) {
        if (!brokenTargets.has(link.target)) brokenTargets.set(link.target, new Set());
        brokenTargets.get(link.target).add(source);
        continue;
      }
      if (link.target === source) continue;
      if (!indegree.has(link.target)) {
        indegree.set(link.target, { contextual: new Set(), chrome: new Set(), anchors: [] });
      }
      const rec = indegree.get(link.target);
      (link.chrome ? rec.chrome : rec.contextual).add(source);
      if (!link.chrome && rec.anchors.length < 8) rec.anchors.push(link.anchor);
    }
  }

  // BFS depth from / over contextual+chrome links to sitemap pages.
  const depth = new Map([['/', 0]]);
  const queue = ['/'];
  while (queue.length) {
    const cur = queue.shift();
    const page = pages.get(cur);
    if (!page) continue;
    for (const link of page.links) {
      if (sitemapSet.has(link.target) && !depth.has(link.target)) {
        depth.set(link.target, depth.get(cur) + 1);
        queue.push(link.target);
      }
    }
  }

  const rows = sitemapPaths.map((p) => {
    const rec = indegree.get(p);
    return {
      path: p,
      section: sectionOf(p),
      fetched: pages.has(p),
      indegreeContextual: rec ? rec.contextual.size : 0,
      indegreeChrome: rec ? rec.chrome.size : 0,
      indegreeTotal: rec ? new Set([...rec.contextual, ...rec.chrome]).size : 0,
      outdegree: pages.has(p)
        ? new Set(pages.get(p).links.map((l) => l.target)).size
        : null,
      depth: depth.has(p) ? depth.get(p) : null,
      sampleAnchors: rec ? rec.anchors : [],
    };
  });

  const orphans = rows.filter((r) => r.path !== '/' && r.indegreeTotal === 0);
  const contextualOrphans = rows.filter((r) => r.path !== '/' && r.indegreeContextual === 0);
  const unreachable = rows.filter((r) => r.depth === null);

  const bySection = {};
  for (const r of rows) {
    const s = (bySection[r.section] ||= {
      urls: 0, fetched: 0, orphans: 0, contextualOrphans: 0,
      sumContextualIndegree: 0, maxDepth: 0, unreachable: 0,
    });
    s.urls += 1;
    if (r.fetched) s.fetched += 1;
    if (r.path !== '/' && r.indegreeTotal === 0) s.orphans += 1;
    if (r.path !== '/' && r.indegreeContextual === 0) s.contextualOrphans += 1;
    s.sumContextualIndegree += r.indegreeContextual;
    if (r.depth === null) s.unreachable += 1;
    else s.maxDepth = Math.max(s.maxDepth, r.depth);
  }

  const result = {
    generatedAt: new Date().toISOString(),
    mode: LIVE ? `live ${BASE}` : `dist ${DIST}`,
    denominators: {
      sitemapUrls: sitemapPaths.length,
      crawlAttempted: crawlList.length,
      fetchedOk: pages.size,
      failed: failures.length,
      coveragePct: crawlList.length
        ? Math.round((pages.size / crawlList.length) * 1000) / 10
        : 0,
    },
    totals: {
      internalLinks: totalLinks,
      genericAnchors: genericAnchorCount,
      orphans: orphans.length,
      contextualOrphans: contextualOrphans.length,
      unreachableFromHome: unreachable.length,
      brokenTargetPaths: brokenTargets.size,
    },
    bySection,
    failures: failures.slice(0, 100),
    orphanPaths: orphans.map((r) => r.path),
    contextualOrphanPaths: contextualOrphans.map((r) => r.path),
    brokenTargets: [...brokenTargets.entries()]
      .map(([target, sources]) => ({ target, sourceCount: sources.size, sampleSources: [...sources].slice(0, 5) }))
      .sort((a, b) => b.sourceCount - a.sourceCount),
    rows,
  };

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'crawl-results.json'), JSON.stringify(result, null, 1));

  const d = result.denominators;
  const md = [
    `# Batch 0 link crawl — ${result.mode}`,
    ``,
    `Generated ${result.generatedAt}. Raw HTML; chrome = header/nav/footer blocks,`,
    `contextual = all other body links. Indegree counts distinct source pages.`,
    ``,
    `| Denominator | Count |`,
    `|---|---:|`,
    `| Sitemap URLs | ${d.sitemapUrls} |`,
    `| Crawl attempted | ${d.crawlAttempted} |`,
    `| Fetched OK (200) | ${d.fetchedOk} (${d.coveragePct}% of attempted) |`,
    `| Failed | ${d.failed} |`,
    ``,
    `Internal links seen: ${result.totals.internalLinks}; generic anchors: ${result.totals.genericAnchors};`,
    `orphans (indegree 0, excl. home): ${result.totals.orphans}; contextual orphans: ${result.totals.contextualOrphans};`,
    `unreachable from / by BFS: ${result.totals.unreachableFromHome}; distinct non-sitemap internal targets: ${result.totals.brokenTargetPaths}.`,
    ``,
    `| Section | URLs | Fetched | Orphans | Contextual orphans | Avg contextual indegree | Max depth | Unreachable |`,
    `|---|---:|---:|---:|---:|---:|---:|---:|`,
    ...Object.entries(bySection).sort((a, b) => b[1].urls - a[1].urls).map(([name, s]) =>
      `| ${name} | ${s.urls} | ${s.fetched} | ${s.orphans} | ${s.contextualOrphans} | ${(s.sumContextualIndegree / s.urls).toFixed(2)} | ${s.maxDepth} | ${s.unreachable} |`),
    ``,
    `Full per-URL rows, orphan lists and broken targets: crawl-results.json.`,
    ``,
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'crawl-summary.md'), md);
  console.log(md);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
