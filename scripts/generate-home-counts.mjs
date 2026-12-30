// generate-home-counts.mjs — build-time counts manifest for Homepage Option A.
// Staged by Agent 2/3, 19 Dec 2026. Intended home in repo:
//   scripts/generate-home-counts.mjs  (run from prebuild, like sitemap:generate)
// Output: src/data/homeCounts.json — tiny; the homepage imports this instead
// of the full pSEO corpora / toolsCatalog / cheatsheetData (bundle weight).
//
// Every number is derived from the same data files the site renders from:
//   articles     src/data/pseo/articles.json            (catalog length)
//   how-to       src/data/pseo/howto/*.json             (entry count)
//   glossary     src/data/pseo/glossary/*.json
//   comparisons  src/data/pseo/comparisons/*.json
//   errors       src/data/pseo/errors/*.json
//   reference    src/data/pseo/reference/*.json
//   cheatsheets  src/data/cheatsheetData.js `cheatsheets` array length
//   tools        src/data/toolsCatalog.js routedTools() (excludes the one
//                external certification-practice entry)
//   homeTools    HOME_TOOL_SLUGS resolved via pickHomeTools()
//   latestWeekly newest Weekly entry in articles.json (strip seed; the live
//                tag query overrides it at runtime)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'src', 'data');

function countJsonDir(rel) {
  const dir = path.join(dataDir, rel);
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .reduce((sum, f) => {
      const entries = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      if (!Array.isArray(entries)) throw new Error(`${rel}/${f} is not an array`);
      // Guard against duplicate slugs inflating a section count.
      return sum + entries.length;
    }, 0);
}

function assertUniqueSlugs(label, entries) {
  const slugs = entries.map((e) => e.slug).filter(Boolean);
  if (new Set(slugs).size !== slugs.length) {
    throw new Error(`${label}: duplicate slugs — count would overstate the section`);
  }
}

const articles = JSON.parse(
  fs.readFileSync(path.join(dataDir, 'pseo', 'articles.json'), 'utf8')
);
assertUniqueSlugs('articles', articles);
const { EXCLUDED_ARTICLE_SLUGS } = await import(path.join(dataDir, 'excludedSlugs.js'));
const excludedSlugs = new Set(EXCLUDED_ARTICLE_SLUGS);

const { cheatsheets } = await import(path.join(dataDir, 'cheatsheetData.js'));
assertUniqueSlugs('cheatsheets', cheatsheets);

const { TOOLS, routedTools } = await import(path.join(dataDir, 'toolsCatalog.js'));
const { pickHomeTools, weeklyFromCatalog } = await import(path.join(dataDir, 'homeData.js'));

const seedPosts = fs.readdirSync(path.join(dataDir, 'wp-seed'))
  .filter((f) => /^posts-\d+\.json$/.test(f))
  .flatMap((f) => JSON.parse(fs.readFileSync(path.join(dataDir, 'wp-seed', f), 'utf8')).posts || [])
  .filter((p) => p.seed_only)
  .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  .slice(0, 20)
  .map((p) => {
    const media = p._embedded?.['wp:featuredmedia']?.[0];
    const words = (p.content?.rendered || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    return {
      slug: p.slug,
      title: p.title?.rendered || p.title || '',
      excerpt: (p.excerpt?.rendered || '').replace(/<[^>]+>/g, '').trim(),
      date: p.date,
      category: p._embedded?.['wp:term']?.[0]?.find((t) => t.slug !== 'data-engineer')?.name || 'Articles',
      tags: (p._embedded?.['wp:term']?.[1] || []).map((t) => ({ slug: t.slug, name: t.name || t.slug })),
      // Lead figure + byline: without these the homepage lead had no
      // image/author until (unless) the live WP fetch landed.
      image: p.featured_image_url || p.jetpack_featured_media_url || media?.source_url || '',
      imageAlt: media?.alt_text || '',
      author: p._embedded?.author?.[0]?.name || '',
      readTime: words > 0 ? `${Math.max(1, Math.round(words / 200))} min read` : '',
    };
  });

const manifest = {
  frontPagePosts: seedPosts,
  generatedAt: new Date().toISOString(),
  // Indexable archive count from source data: catalog minus the excluded
  // redirect slugs (308 - 4 = 304 at 23 Dec 2026, matching the live audit).
  // The old derivation read public/sitemap.xml, which is stale whenever
  // this runs before sitemap:generate — it shipped "Browse all 295
  // articles" against a 304-article archive.
  articles: (() => {
    const seedSlugs = new Set(fs.readdirSync(path.join(dataDir, 'wp-seed'))
      .filter((f) => /^posts-\d+\.json$/.test(f))
      .flatMap((f) => JSON.parse(fs.readFileSync(path.join(dataDir, 'wp-seed', f), 'utf8')).posts || [])
      .map((p) => p.slug).filter(Boolean));
    return [...seedSlugs].filter((s) => !excludedSlugs.has(s)).length;
  })(),
  reference: {
    concepts: JSON.parse(fs.readFileSync(path.join(dataDir, 'concepts.json'), 'utf8')).nodes.length,
    'how-to': countJsonDir('pseo/howto'),
    glossary: countJsonDir('pseo/glossary'),
    'technical-dictionary': (() => { const pe = JSON.parse(fs.readFileSync(path.join(dataDir, 'plainEnglish.json'), 'utf8'));
      return (pe.terms || []).filter((t) => (t.tldr || t.oneLiner) && t.analogy && t.status !== 'planned').length; })(),
    comparisons: countJsonDir('pseo/comparisons'),
    errors: countJsonDir('pseo/errors'),
    reference: countJsonDir('pseo/reference'),
    cheatsheets: cheatsheets.length,
  },
  tools: routedTools().length,
  homeTools: pickHomeTools(TOOLS),
  latestWeekly: (() => {
    const weekly = weeklyFromCatalog([...articles, ...seedPosts]);
    return weekly
      ? { slug: weekly.post.slug, title: weekly.post.title, issue: weekly.issue, href: weekly.href }
      : null;
  })(),
};

const out = path.join(dataDir, 'homeCounts.json');
fs.writeFileSync(out, `${JSON.stringify(manifest, null, 2)}\n`);
const refTotal = Object.values(manifest.reference).reduce((a, b) => a + b, 0);
console.log(
  `homeCounts.json: articles=${manifest.articles} reference=${refTotal} ` +
  `(${Object.entries(manifest.reference).map(([k, v]) => `${k}=${v}`).join(' ')}) ` +
  `tools=${manifest.tools} homeTools=${manifest.homeTools.map((t) => t.slug).join(',')} ` +
  `latestWeekly=${manifest.latestWeekly?.slug ?? 'none'}#${manifest.latestWeekly?.issue ?? '-'}`
);
