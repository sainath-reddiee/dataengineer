// scripts/generateSitemap.js - Per-section sitemaps (WS4 P0-1/P0-2, 24 Dec 2026).
// Children under sitemap-index.xml so GSC reports indexed-by-section;
// sitemap.xml is an alias copy of the index for one cycle (existing GSC
// submission). lastmod only where a real content date exists (article
// modified, cheatsheet lastUpdated, explicit static dates) — omission
// beats a bulk deploy-date stamp. No priority/changefreq (Google ignores
// both). Mock-exam shells are noindex app pages: excluded (WS4 P0-4).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { THIN_TAG_SLUGS, MIN_INDEXABLE_TAG_COUNT, MIN_INDEXABLE_CATEGORY_COUNT, MIN_INDEXABLE_WORD_COUNT } from '../src/data/thinTags.js';
import { EXCLUDED_ARTICLE_SLUGS } from '../src/data/excludedSlugs.js';
import {
  ADSENSE_REVIEW_MODE,
  getCheatsheetIndexableWordCount,
  isAdSenseNoindexPath,
} from '../src/data/adsenseQualityGate.js';
import { countArticleIndexableWords } from '../src/utils/articleIndexableWords.js';
import { cheatsheets } from '../src/data/cheatsheetData.js';
import { mergeSeedOnlyPosts } from './lib/seedOnlyPosts.js';
import { SITEMAP_SECTION_FLOORS } from './lib/sitemapFloors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// WP_API_URL override exists so the seed-fallback path can be exercised
// in tests (point it at an unreachable/stub endpoint).
const WORDPRESS_API_URL = process.env.WP_API_URL || 'https://app.dataengineerhub.blog/wp-json/wp/v2';
const SITE_URL = 'https://dataengineerhub.blog';

// Committed WP seed snapshot fallback (parity with the SSG in
// generateStaticPagesIncremental.js): Hostinger bot protection
// intermittently 403s CI runner IPs. On 24 Dec 2026 that made this
// generator silently publish articles=185 (184 seed-only posts + hub)
// and tags-categories=1 (hub only) — 2,055 total vs the 2,275 the
// seed-based llms files claimed. When the live WP fetch fails or is
// incomplete, fall back to the seed snapshot instead of writing a
// shrunken sitemap.
const WP_SEED_DIR = path.join(__dirname, '..', 'src', 'data', 'wp-seed');

function loadSeedPostsAll() {
  const posts = [];
  if (!fs.existsSync(WP_SEED_DIR)) return posts;
  const files = fs.readdirSync(WP_SEED_DIR)
    .filter((f) => /^posts-\d+\.json$/.test(f))
    .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  for (const file of files) {
    try {
      posts.push(...(JSON.parse(fs.readFileSync(path.join(WP_SEED_DIR, file), 'utf8')).posts || []));
    } catch (e) {
      console.warn(`  Warning: seed chunk ${file} unreadable: ${e.message}`);
    }
  }
  return posts.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

function loadSeedTerms(name, field) {
  try {
    const terms = JSON.parse(fs.readFileSync(path.join(WP_SEED_DIR, `${name}.json`), 'utf8'))[name] || [];
    // Candidate rule (siteCatalog parity): only terms carried by a
    // non-seed-only seed post can become archives — seed-only posts'
    // invented tags never become pages. The listable-article filter in
    // main() then keeps only terms a listable article still uses.
    const candidate = new Set(
      loadSeedPostsAll().filter((p) => !p.seed_only).flatMap((p) => p[field] || [])
    );
    return terms.filter((t) => t.count > 0 && candidate.has(t.id));
  } catch (e) {
    console.warn(`  Warning: seed ${name} unreadable: ${e.message}`);
    return [];
  }
}


// Static pages with realistic lastmod dates (not "today")
// Only include pages that:
// 1. Have a real public route in App.jsx
// 2. Are NOT noindexed by their React component
// 3. Have pre-rendered HTML or are meaningful indexable pages
// Excluded: /newsletter (noindexed), /news (noindexed until WP has dated posts),
//           /tags (noindexed), /explore (no route), /checklist (admin-only)
const STATIC_PAGES = [
  { url: '/', lastmod: 'today' },
  { url: '/articles', lastmod: 'today' },
  { url: '/weekly', lastmod: 'today' },
  { url: '/about', lastmod: '2026-03-01' },
  { url: '/contact', lastmod: '2026-03-01' },
  { url: '/privacy-policy', lastmod: '2026-10-17' },
  { url: '/terms-of-service', lastmod: '2026-10-17' },
  { url: '/disclaimer', lastmod: '2025-12-01' },
  { url: '/refund-policy', lastmod: '2026-10-17' },
  { url: '/editorial-standards', lastmod: '2026-08-31' },
  { url: '/how-to-cite', lastmod: '2026-12-24' },
  { url: '/contribute', lastmod: '2026-03-01' },
  // /news is noindexed until the WP news category has dated posts
  { url: '/practice', lastmod: 'today' },
  // Role roadmaps: held out by the AdSense gate (filtered here) until approval.
  { url: '/roadmaps', lastmod: '2026-10-17' },
  { url: '/interview-prep/questions', lastmod: '2026-12-24' }, // SSG enriched Batch B
  { url: '/roadmaps/data-engineer', lastmod: '2026-10-17' },
  { url: '/roadmaps/analytics-engineer', lastmod: '2026-10-17' },
  { url: '/roadmaps/data-platform-engineer', lastmod: '2026-10-17' },
  { url: '/practice/snowpro-core', lastmod: 'today' },
  { url: '/practice/snowpro-genai', lastmod: 'today' },
  { url: '/practice/databricks-de', lastmod: 'today' },
  { url: '/practice/aws-de-associate', lastmod: 'today' },
  { url: '/advertise', lastmod: 'today' },
  { url: '/contributors', lastmod: 'today' },
  { url: '/cheatsheets', lastmod: 'today' },
  { url: '/certification', lastmod: 'today' },
  { url: '/tools', lastmod: 'today' },
  { url: '/tools/snowflake-cost-calculator', lastmod: 'today' },
  { url: '/tools/snowflake-credit-cost', lastmod: 'today' },
  { url: '/tools/snowflake-query-cost-estimator', lastmod: 'today' },
  { url: '/tools/snowflake-warehouse-sizing', lastmod: 'today' },
  { url: '/tools/databricks-cost-calculator', lastmod: 'today' },
  { url: '/tools/dbt-cloud-cost-calculator', lastmod: 'today' },
  { url: '/tools/sql-formatter', lastmod: 'today' },
  { url: '/tools/cron-expression-builder', lastmod: 'today' },
  { url: '/tools/json-to-sql-ddl', lastmod: 'today' },
  { url: '/tools/csv-to-sql', lastmod: 'today' },
  { url: '/tools/dbt-schema-generator', lastmod: 'today' },
  { url: '/tools/unix-timestamp-converter', lastmod: 'today' },
  { url: '/tools/bigquery-cost-calculator', lastmod: 'today' },
  { url: '/tools/cloud-data-warehouse-cost-comparison', lastmod: 'today' },
  { url: '/tools/sql-playground', lastmod: 'today' },
  { url: '/tools/json-parquet-avro-converter', lastmod: 'today' },
  { url: '/tools/kafka-partition-calculator', lastmod: 'today' },
  { url: '/tools/spark-executor-sizing-calculator', lastmod: 'today' },
  { url: '/tools/regex-tester', lastmod: 'today' },
  { url: '/tools/parquet-storage-estimator', lastmod: 'today' },
  { url: '/tools/s3-storage-cost-calculator', lastmod: 'today' },
  { url: '/tools/cron-schedule-converter', lastmod: 'today' },
  { url: '/tools/sql-dialect-translator', lastmod: 'today' },
  { url: '/tools/jwt-base64-decoder', lastmod: 'today' },
  { url: '/interview-prep', lastmod: 'today' },
  // Gate lifted 23 Dec 2026: every public hub is indexable and in the sitemap.
  { url: '/glossary', lastmod: 'today' },
  { url: '/compare', lastmod: 'today' },
  { url: '/how-to', lastmod: 'today' },
  { url: '/errors', lastmod: 'today' },
  { url: '/reference', lastmod: 'today' },
  { url: '/concepts', lastmod: 'today' },
  { url: '/tag', lastmod: 'today' },
  { url: '/news', lastmod: 'today' },
  { url: '/newsletter', lastmod: 'today' },
  { url: '/announcements', lastmod: 'today' },
  { url: '/interview-prep/drill', lastmod: '2026-12-24' }, // SSG enriched Batch B
  { url: '/interview-prep/snowflake', lastmod: 'today' },
  { url: '/interview-prep/dbt', lastmod: 'today' },
  { url: '/interview-prep/sql', lastmod: 'today' },
  { url: '/interview-prep/airflow', lastmod: 'today' },
  { url: '/interview-prep/python', lastmod: 'today' },
  { url: '/interview-prep/modelling-dq', lastmod: 'today' },
  { url: '/interview-prep/aws', lastmod: 'today' },
  { url: '/interview-prep/spark-kafka', lastmod: 'today' },
  { url: '/interview-prep/system-design', lastmod: 'today' },
  { url: '/interview-prep/behavioural', lastmod: 'today' },
  { url: '/interview-prep/india', lastmod: 'today' },
  // Cheat-sheet category archives are listing pages. Omit them from the
  // AdSense-facing sitemap while the quality gate is on.
  ...(!ADSENSE_REVIEW_MODE ? [
    { url: '/cheatsheets/category/sql', lastmod: 'today' },
    { url: '/cheatsheets/category/orchestration', lastmod: 'today' },
    { url: '/cheatsheets/category/cloud', lastmod: 'today' },
    { url: '/cheatsheets/category/programming', lastmod: 'today' },
    { url: '/cheatsheets/category/architecture', lastmod: 'today' },
    { url: '/cheatsheets/category/interview', lastmod: 'today' },
    { url: '/cheatsheets/category/bestpractices', lastmod: 'today' },
  ] : []),
];

/** Decode HTML entities that WordPress REST API returns pre-encoded
 *  (e.g. &amp; for &, &#8217; for right single quote).
 *  Decoding first prevents escapeXml() from double-encoding them. */
function decodeHtmlEntities(str) {
  if (!str) return '';
  let decoded = String(str);
  let prev;
  // Loop to resolve any level of nested/double encoding (e.g. &amp;#8217; -> &#8217; -> ’)
  do {
    prev = decoded;
    decoded = decoded
      .replace(/&amp;/g, '&')
      .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(dec))
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
      .replace(/&nbsp;/g, ' ')
      .replace(/\u00A0/g, ' ')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&middot;/g, '·')
      .replace(/&bull;/g, '•')
      .replace(/&ndash;/g, '–')
      .replace(/&mdash;/g, '—')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  } while (decoded !== prev);
  return decoded;
}

// Format date to W3C format (YYYY-MM-DD)
function formatDate(dateString) {
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
      return new Date().toISOString().split('T')[0];
    }
    return date.toISOString().split('T')[0];
  } catch (error) {
    return new Date().toISOString().split('T')[0];
  }
}

// Fetch all posts with proper error handling
async function fetchAllPosts() {
  try {
    console.log('📡 Fetching posts from WordPress...');

    let allPosts = [];
    let page = 1;
    let hasMore = true;
    let incomplete = false;

    while (hasMore && page <= 20) {
      const url = `${WORDPRESS_API_URL}/posts?page=${page}&per_page=100&_embed&_fields=slug,title,content,modified,date,categories,tags,_links,_embedded`;
      let posts = null;
      let lastErr = null;

      // Retry up to 3 times with exponential backoff
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const response = await fetch(url, {
            headers: {
              'Accept': 'application/json',
              'User-Agent': 'DataEngineerHub-Sitemap-Generator'
            }
          });

          if (!response.ok) {
            if (response.status === 400) {
              hasMore = false;
              break;
            }
            throw new Error(`HTTP ${response.status}`);
          }

          posts = await response.json();
          break; // success
        } catch (err) {
          lastErr = err;
          if (attempt < 3) {
            const delay = 500 * Math.pow(2, attempt - 1);
            console.warn(`⚠️  Page ${page} attempt ${attempt} failed (${err.message}) — retrying in ${delay}ms`);
            await new Promise(r => setTimeout(r, delay));
          }
        }
      }

      if (!hasMore) break;

      if (posts === null) {
        console.error(`❌ Page ${page} failed after 3 attempts: ${lastErr?.message}`);
        incomplete = true; // partial fetch — seed fallback below, never a shrunken sitemap
        break;
      }

      if (!Array.isArray(posts) || posts.length === 0) {
        hasMore = false;
        break;
      }

      allPosts = allPosts.concat(posts);
      console.log(`✅ Fetched page ${page} (${posts.length} posts)`);
      page++;

      await new Promise(resolve => setTimeout(resolve, 100));
    }

    console.log(`✅ Total posts fetched: ${allPosts.length}`);
    if (incomplete || allPosts.length === 0) {
      const seed = loadSeedPostsAll();
      if (seed.length) {
        console.warn(`⚠️  WordPress posts fetch ${incomplete ? 'incomplete' : 'empty'} — falling back to committed seed snapshot (${seed.length} posts)`);
        return seed;
      }
    }
    return mergeSeedOnlyPosts(allPosts);
  } catch (error) {
    console.error('❌ Error fetching posts:', error.message);
    const seed = loadSeedPostsAll();
    if (seed.length) {
      console.warn(`⚠️  Falling back to committed seed snapshot (${seed.length} posts)`);
      return seed;
    }
    return mergeSeedOnlyPosts([]);
  }
}

// Fetch all terms (categories/tags) with retries; on failure or an
// incomplete page sequence, fall back to the committed seed snapshot
// (candidate-filtered) rather than dropping every archive.
async function fetchAllTerms(endpoint, label, seedName, field) {
  try {
    console.log(`📡 Fetching ${label} from WordPress...`);

    let terms = [];
    let incomplete = false;
    for (let page = 1; page <= 20; page++) {
      let batch = null;
      let lastErr = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const response = await fetch(
            `${WORDPRESS_API_URL}/${endpoint}?per_page=100&page=${page}&_fields=id,slug,count`,
            { headers: { 'Accept': 'application/json', 'User-Agent': 'DataEngineerHub-Sitemap-Generator' } }
          );
          if (!response.ok) {
            if (response.status === 400) { batch = []; break; } // past last page
            throw new Error(`HTTP ${response.status}`);
          }
          batch = await response.json();
          break;
        } catch (err) {
          lastErr = err;
          if (attempt < 3) await new Promise(r => setTimeout(r, 500 * Math.pow(2, attempt - 1)));
        }
      }
      if (batch === null) {
        console.error(`❌ ${label} page ${page} failed after 3 attempts: ${lastErr?.message}`);
        incomplete = true;
        break;
      }
      if (!Array.isArray(batch) || batch.length === 0) break;
      terms = terms.concat(batch);
      if (batch.length < 100) break;
    }

    if (incomplete || terms.length === 0) {
      const seed = loadSeedTerms(seedName, field);
      if (seed.length) {
        console.warn(`⚠️  WordPress ${label} fetch ${incomplete ? 'incomplete' : 'empty'} — falling back to committed seed snapshot (${seed.length} candidate terms)`);
        return seed;
      }
    }
    const active = terms.filter(term => term.count > 0);
    console.log(`✅ Total ${label} fetched: ${active.length}`);
    return active;
  } catch (error) {
    console.error(`❌ Error fetching ${label}:`, error.message);
    return loadSeedTerms(seedName, field);
  }
}

const fetchAllCategories = () => fetchAllTerms('categories', 'categories', 'categories', 'categories');
const fetchAllTags = () => fetchAllTerms('tags', 'tags', 'tags', 'tags');

// Generate XML sitemap with proper escaping
function generateSitemapXML(pages) {
  const escapeXml = (str) => {
    return str.replace(/[<>&'"]/g, (char) => {
      switch (char) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case "'": return '&apos;';
        case '"': return '&quot;';
        default: return char;
      }
    });
  };

  // Pages serves directory pages at the trailing-slash URL and 308s the bare
  // form, so the sitemap lists the slash form (matches each page's canonical).
  const toServedUrl = (url) => {
    if (/\.[a-z0-9]+$/i.test(url)) return url;
    return url.endsWith('/') ? url : `${url}/`;
  };

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map(page => `  <url>
    <loc>${escapeXml(toServedUrl(page.url))}</loc>${page.lastmod ? `
    <lastmod>${page.lastmod}</lastmod>` : ''}${page.image ? `
    <image:image>
      <image:loc>${escapeXml(page.image)}</image:loc>
      <image:title>${escapeXml(page.imageTitle || '')}</image:title>
    </image:image>` : ''}
  </url>`).join('\n')}
</urlset>`;

  return xml;
}

// Per-section child sitemaps (WS4 P0-1). First matching prefix wins.
const SITEMAP_SECTIONS = [
  ['sitemap-articles.xml', (p) => p === '/articles/' || p.startsWith('/articles/')],
  ['sitemap-interview.xml', (p) => p.startsWith('/interview-prep/')],
  ['sitemap-practice.xml', (p) => p.startsWith('/practice/')],
  ['sitemap-tools.xml', (p) => p.startsWith('/tools/')],
  ['sitemap-concepts-glossary.xml', (p) => p.startsWith('/concepts/') || p.startsWith('/glossary/')],
  ['sitemap-howto-compare-errors-reference-cheatsheets.xml', (p) =>
    ['/how-to/', '/compare/', '/errors/', '/reference/', '/cheatsheets/'].some((x) => p.startsWith(x))],
  ['sitemap-tags-categories.xml', (p) => p.startsWith('/tag/') || p.startsWith('/category/')],
  ['sitemap-core.xml', () => true],
];

function sectionFor(url) {
  const pathname = new URL(url).pathname.replace(/\/?$/, '/');
  return SITEMAP_SECTIONS.find(([, test]) => test(pathname))[0];
}

// Validate sitemap
function validateSitemap(entries) {
  const errors = [];

  entries.forEach((entry, index) => {
    if (!entry.url.startsWith('http')) {
      errors.push(`Line ${index + 1}: Invalid URL format - ${entry.url}`);
    }

    if (entry.lastmod != null && !/^\d{4}-\d{2}-\d{2}$/.test(entry.lastmod)) {
      errors.push(`Line ${index + 1}: Invalid date format - ${entry.lastmod}`);
    }
  });

  return errors;
}

function countPlainWords(...parts) {
  const text = parts
    .flat(Infinity)
    .filter((p) => p != null && p !== '')
    .map((p) => (typeof p === 'string' ? p : JSON.stringify(p)))
    .join(' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_`[\]()>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

function glossaryTermWordCount(item) {
  const faqText = (item.faqs || []).map((f) => `${f.question || ''} ${f.answer || ''}`);
  return countPlainWords(
    item.shortDefinition,
    item.fullDefinition,
    item.practitionerIntro,
    item.gotchas,
    item.keyPoints,
    faqText
  );
}

function comparisonWordCount(item) {
  const faqText = (item.faqs || []).map((f) => `${f.question || ''} ${f.answer || ''}`);
  return countPlainWords(
    item.intro,
    item.shortVerdict,
    item.finalVerdict,
    item.practitionerIntro,
    item.features,
    item.pros,
    item.cons,
    faqText
  );
}

// Load every public content section. Gate lifted 23 Dec 2026 (owner
// direction): no thin-content or section exclusion from the sitemap.
function loadPSEOData() {
  const entries = [];
  const sections = [
    ['glossary', 'glossary'],
    ['comparisons', 'compare'],
    ['howto', 'how-to'],
    ['errors', 'errors'],
    ['reference', 'reference'],
  ];
  for (const [dir, route] of sections) {
    const sectionDir = path.join(__dirname, '..', 'src', 'data', 'pseo', dir);
    if (!fs.existsSync(sectionDir)) continue;
    for (const file of fs.readdirSync(sectionDir).filter(f => f.endsWith('.json'))) {
      try {
        const filePath = path.join(sectionDir, file);
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        if (!Array.isArray(data)) continue;
        for (const item of data) {
          if (!item.slug) continue;
          // No per-item content date in source data; file mtime is the
          // CI checkout date, not a content change. Omit lastmod.
          entries.push({ url: `${SITE_URL}/${route}/${item.slug}` });
        }
      } catch (e) {
        console.warn(`  Warning: Could not parse ${file}: ${e.message}`);
      }
    }
  }

  // Concepts primers (the 101 atlas nodes link to their deepest page;
  // only primers are standalone /concepts/:slug pages).
  try {
    const concepts = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'concepts.json'), 'utf8'));
    for (const slug of (concepts.nodes || []).map((n) => n.slug)) {
      entries.push({ url: `${SITE_URL}/concepts/${slug}` });
    }
  } catch (e) { console.warn(`  Warning: concepts: ${e.message}`); }

  // Every tool route declared in App.jsx (120 tools).
  try {
    const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8');
    const toolRoutes = [...app.matchAll(/path="(tools\/[a-z0-9-]+)"/g)].map(m => m[1]);
    for (const route of new Set(toolRoutes)) {
      entries.push({ url: `${SITE_URL}/${route}` });
    }
  } catch (e) { console.warn(`  Warning: tools: ${e.message}`); }

  // Practice tracks, topics, questions and mock exams.
  try {
    const practiceDir = path.join(__dirname, '..', 'src', 'data', 'practice');
    for (const track of fs.readdirSync(practiceDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)) {
      entries.push({ url: `${SITE_URL}/practice/${track}` });
      // mock-exam shells are noindex app pages (WS4 P0-4): not in sitemap.
      const topics = JSON.parse(fs.readFileSync(path.join(practiceDir, track, 'topics.json'), 'utf8'));
      for (const topic of topics) {
        if (topic.slug) entries.push({ url: `${SITE_URL}/practice/${track}/topics/${topic.slug}` });
      }
      const questions = JSON.parse(fs.readFileSync(path.join(practiceDir, track, 'questions.json'), 'utf8'));
      for (const q of questions) {
        if (q.slug) entries.push({ url: `${SITE_URL}/practice/${track}/q/${q.slug}` });
      }
    }
  } catch (e) { console.warn(`  Warning: practice: ${e.message}`); }

  return entries;
}

// Keep sitemap inclusion aligned with the static page's robots directive.
function loadCheatsheetData() {
  const entries = [];

  for (const sheet of cheatsheets || []) {
    const wordCount = getCheatsheetIndexableWordCount(sheet);
    if (!sheet?.slug) continue;
    entries.push({
      url: `${SITE_URL}/cheatsheets/${sheet.slug}`,
      ...(sheet.lastUpdated ? { lastmod: sheet.lastUpdated } : {}),
    });
  }

  return entries;
}


// Main function
async function generateSitemap() {
  console.log('🚀 Starting sitemap generation...\n');

  try {
    // Fetch posts, categories, and tags in parallel
    const [posts, categories, tags] = await Promise.all([
      fetchAllPosts(),
      fetchAllCategories(),
      fetchAllTags(),
    ]);

    // Build sitemap entries
    const sitemapEntries = [];
    const today = formatDate(new Date());

    // Add static pages with proper lastmod
    console.log('\n📝 Adding static pages...');
    STATIC_PAGES.forEach(page => {
      if (isAdSenseNoindexPath(page.url)) {
        console.log(`   ⏭️  Skipping review-held-out page: ${page.url}`);
        return;
      }
      // 'today' in the static table meant "hub, changes often" — stamping
      // the deploy date on every hub is exactly the bulk-lastmod leak
      // (WS4 P0-2). Only explicit real dates are emitted.
      sitemapEntries.push({
        url: `${SITE_URL}${page.url}`,
        ...(page.lastmod && page.lastmod !== 'today' ? { lastmod: page.lastmod } : {}),
      });
    });

    // Add blog posts with priority differentiation and images
    console.log('📝 Adding blog posts...');
    let excludedCount = 0;
    posts.forEach(post => {
      // Use the same 400-word rule as article SSG so a noindexed article can
      // never be advertised as indexable by the sitemap.
      const articleWordCount = countArticleIndexableWords(post.content?.rendered || '', {
        title: post.title?.rendered,
      });
      if (EXCLUDED_ARTICLE_SLUGS.includes(post.slug)) {
        excludedCount++;
        console.log(`   ⏭️  Skipping noindex article: ${post.slug} (${articleWordCount} words)`);
        return;
      }

      const postDate = formatDate(post.modified || post.date || new Date());
      new Date(post.date);

      // Extract featured image URL from _embedded if available
      let imageUrl = null;
      if (post._embedded && post._embedded['wp:featuredmedia'] && post._embedded['wp:featuredmedia'][0]) {
        imageUrl = post._embedded['wp:featuredmedia'][0].source_url;
      }

      const entry = {
        url: `${SITE_URL}/articles/${post.slug}`,
        lastmod: postDate,
        image: imageUrl,
        imageTitle: decodeHtmlEntities(post.title?.rendered) || post.slug.replace(/-/g, ' '),
      };

      sitemapEntries.push(entry);
    });
    if (excludedCount > 0) {
      console.log(`   ⏭️  Excluded ${excludedCount} thin article(s) from sitemap`);
    }

    // Category/tag archives are only generated by the SSG when at least one
    // listable article belongs to them (generateStaticPagesIncremental.js
    // skips archives with 0 listable articles and deletes stale HTML).
    // WordPress `count` also counts 301-merged/excluded posts, so listing
    // archives by count alone put 404s in the sitemap (audit 23 Dec 2026:
    // /category/announcements/ and /tag/monitoring/, whose only posts are
    // not listable). Mirror the SSG rule here.
    const listablePosts = posts.filter(post => !EXCLUDED_ARTICLE_SLUGS.includes(post.slug));
    const listableCountById = (field) => {
      const counts = new Map();
      for (const post of listablePosts) {
        for (const id of post[field] || []) counts.set(id, (counts.get(id) || 0) + 1);
      }
      return counts;
    };
    const listableByCategory = listableCountById('categories');
    const listableByTag = listableCountById('tags');
    // If the posts fetch failed entirely, keep the old count-based listing
    // rather than dropping every archive from the sitemap on a WP outage.
    const hasListableData = listablePosts.length > 0;

    console.log('📝 Adding category pages...');
    categories.forEach(cat => {
      const slug = String(cat.slug || '').toLowerCase();
      if (!slug) return;
      // Sponsored announcements live on the dedicated /announcements/ page;
      // a /category/announcements/ archive would duplicate it (and 404s
      // while no announcement post is listable). _redirects 301s it there.
      if (slug === 'announcements') return;
      if (hasListableData && !listableByCategory.get(cat.id)) {
        console.log(`   ⏭️  Skipping category with no listable articles: ${slug}`);
        return;
      }
      sitemapEntries.push({ url: `${SITE_URL}/category/${slug}` });
    });

    let tagCount = 0;
    let pseoEntries = [];
    {
      console.log('📝 Adding tag pages (all tags with listable articles, gate lifted)...');
      tags.forEach(tag => {
        const slug = String(tag.slug || '').toLowerCase();
        if (!slug) return;
        if (hasListableData && !listableByTag.get(tag.id)) {
          console.log(`   ⏭️  Skipping tag with no listable articles: ${slug}`);
          return;
        }
        tagCount += 1;
        sitemapEntries.push({ url: `${SITE_URL}/tag/${tag.slug}` });
      });

      console.log('\n📝 Adding all content sections (pSEO, concepts, tools, practice)...');
      pseoEntries = loadPSEOData();
      pseoEntries.forEach(entry => sitemapEntries.push(entry));
      console.log(`   Added ${pseoEntries.length} pSEO pages to sitemap`);
    }

    console.log('📝 Adding cheatsheet pages...');
    const cheatsheetEntries = loadCheatsheetData();
    cheatsheetEntries.forEach(entry => sitemapEntries.push(entry));
    console.log(`   Added ${cheatsheetEntries.length} cheatsheet pages to sitemap`);

    // Dedupe by URL (static list overlaps generated section entries).
    const seenUrls = new Set();
    for (let i = sitemapEntries.length - 1; i >= 0; i--) {
      if (seenUrls.has(sitemapEntries[i].url)) sitemapEntries.splice(i, 1);
      else seenUrls.add(sitemapEntries[i].url);
    }

    // Validate sitemap entries
    console.log('\n🔍 Validating sitemap...');
    const validationErrors = validateSitemap(sitemapEntries);

    if (validationErrors.length > 0) {
      console.error('❌ Validation errors found:');
      validationErrors.forEach(error => console.error('  ' + error));
      throw new Error('Sitemap validation failed');
    }

    console.log('✅ Sitemap validation passed!');

    // Split by section (WS4 P0-1) and write children + index.
    // sitemap.xml is an alias copy of the index for one cycle so the
    // existing GSC submission keeps working; robots.txt points at
    // sitemap-index.xml. Submit only the index in GSC.
    const publicDir = path.join(__dirname, '..', 'public');
    if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });

    const bySection = new Map(SITEMAP_SECTIONS.map(([file]) => [file, []]));
    for (const entry of sitemapEntries) bySection.get(sectionFor(entry.url)).push(entry);

    // Floor guard: never overwrite a good sitemap with a shrunken one.
    // A blocked/incomplete WP fetch that also defeats the seed fallback
    // must fail the deploy loudly (previous live sitemap stays up)
    // instead of silently publishing e.g. articles=185/tags=1 as on
    // 24 Dec 2026. All 8 sections have floors (lib/sitemapFloors.js,
    // shared with the post-prune check): previously only articles and
    // tags-categories did, and an empty section was silently omitted
    // from the index below. Checked before any child/index write, so a
    // tripped floor leaves the previous sitemap untouched.
    for (const [file, floor] of Object.entries(SITEMAP_SECTION_FLOORS)) {
      const count = bySection.get(file)?.length ?? 0;
      if (count < floor) {
        throw new Error(`Refusing to write shrunken sitemap: ${file} has ${count} URLs (floor ${floor}) — WordPress fetch likely blocked and seed fallback unavailable, or a section data source moved`);
      }
    }

    const childSummaries = [];
    let childTotal = 0;
    for (const [file, entries] of bySection) {
      if (!entries.length) continue;
      fs.writeFileSync(path.join(publicDir, file), generateSitemapXML(entries), 'utf8');
      const lastmods = entries.map((e) => e.lastmod).filter(Boolean).sort();
      childSummaries.push({ file, count: entries.length, lastmod: lastmods[lastmods.length - 1] || null });
      childTotal += entries.length;
    }
    if (childTotal !== sitemapEntries.length) {
      throw new Error(`Sitemap split lost URLs: children ${childTotal} != total ${sitemapEntries.length}`);
    }

    const sitemapIndexXML = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${childSummaries.map((c) => `  <sitemap>
    <loc>${SITE_URL}/${c.file}</loc>${c.lastmod ? `
    <lastmod>${c.lastmod}</lastmod>` : ''}
  </sitemap>`).join('\n')}
</sitemapindex>`;
    fs.writeFileSync(path.join(publicDir, 'sitemap-index.xml'), sitemapIndexXML, 'utf8');
    fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapIndexXML, 'utf8');

    // lastmod honesty report (WS4 P0-2 acceptance): distribution, not a stamp.
    const lastmodCounts = {};
    for (const e of sitemapEntries) if (e.lastmod) lastmodCounts[e.lastmod] = (lastmodCounts[e.lastmod] || 0) + 1;
    const topLastmod = Object.entries(lastmodCounts).sort((a, b) => b[1] - a[1])[0];
    console.log(`\n✅ Sitemaps generated: ${childTotal} URLs in ${childSummaries.length} children`);
    for (const c of childSummaries) console.log(`   ${c.file}: ${c.count}`);
    console.log(`   lastmod present on ${Object.values(lastmodCounts).reduce((a, b) => a + b, 0)}/${childTotal}; most-shared date ${topLastmod ? `${topLastmod[0]} x${topLastmod[1]}` : 'none'}`);

    return sitemapEntries;
  } catch (error) {
    console.error('\n❌ Error generating sitemap:', error.message);
    process.exit(1);
  }
}

// Run the generator
generateSitemap();
