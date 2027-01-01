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
import { normaliseTechnicalDictionaryData } from '../src/lib/plainEnglish.js';
import {
  ADSENSE_REVIEW_MODE,
  getCheatsheetIndexableWordCount,
  isAdSenseNoindexPath,
} from '../src/data/adsenseQualityGate.js';
import { countArticleIndexableWords } from '../src/utils/articleIndexableWords.js';
import { cheatsheets } from '../src/data/cheatsheetData.js';
import { mergeSeedOnlyPosts, isSeedCanonical, loadSeedTerms } from './lib/seedOnlyPosts.js';
import { warnSeedFallback } from './lib/seedFreshness.js';
import { isMergedAwayTagSlug, tagSlugsForCanonical } from '../src/data/tagMerges.js';
import { SITEMAP_SECTION_FLOORS, TOTAL_FLOOR } from './lib/sitemapFloors.js';
const WP_SEED_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'wp-seed');
// Phase 2: media-host ORIGINALS for feed/sitemap (never Photon/app uploads).
const toMediaOriginal = (u) => !u ? u : u
  .replace(/^https?:\/\/i[0-9]\.wp\.com\/app\.dataengineerhub\.blog\/(wp-content\/uploads\/[^?\s"<>]+)(?:\?[^\s"<>]*)?$/i, 'https://media.dataengineerhub.blog/$1')
  .replace(/^https?:\/\/app\.dataengineerhub\.blog\/(wp-content\/uploads\/[^?\s"<>]+)(?:\?[^\s"<>]*)?$/i, 'https://media.dataengineerhub.blog/$1');


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WORDPRESS_API_URL = 'https://app.dataengineerhub.blog/wp-json/wp/v2';
const CONTENT_PATCH_DATES = (() => {
  try {
    const store = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'contentPatches.json'), 'utf8'));
    return Object.fromEntries(Object.entries(store).map(([slug, e]) => [slug, e.updatedAt || '']));
  } catch { return {}; }
})();
const SITE_URL = 'https://dataengineerhub.blog';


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
  { url: '/support', lastmod: '2026-12-24' },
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
  { url: '/technical-dictionary', lastmod: 'today' },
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

// Real source dates only (Agent D P2): a lastmod is emitted only when the
// source record carries a calendar-valid, non-future date. Missing or
// malformed dates yield null and the entry omits <lastmod> — never a
// build-date/today stamp, which Google treats as inaccurate and ignores.
function realDate(value) {
  if (value == null || value === '') return null;
  const str = String(value).trim();
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  let ymd;
  if (m) {
    ymd = `${m[1]}-${m[2]}-${m[3]}`;
    const d = new Date(`${ymd}T00:00:00Z`);
    // Round-trip rejects 2026-02-30 etc. (JS would roll it into March).
    if (isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== ymd) return null;
  } else {
    const d = new Date(str);
    if (isNaN(d.getTime())) return null;
    ymd = d.toISOString().slice(0, 10);
  }
  // One day of timezone grace; anything beyond is a future stamp, not real.
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  return ymd > tomorrow ? null : ymd;
}

function formatDate(dateString) {
  return realDate(dateString);
}

// Fetch all posts with proper error handling
async function fetchAllPosts() {
  if (isSeedCanonical()) return mergeSeedOnlyPosts([]);
  try {
    console.log('📡 Fetching posts from WordPress...');

    let allPosts = [];
    let page = 1;
    let hasMore = true;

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
        throw new Error(`WP fetch incomplete at page ${page}: seed fallback, never partial-keep`);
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
    return mergeSeedOnlyPosts(allPosts);
  } catch (error) {
    console.error('❌ Error fetching posts:', error.message);
    return mergeSeedOnlyPosts([]);
  }
}

// Fetch all categories
async function fetchAllCategories() {
  if (isSeedCanonical()) return loadSeedTerms('categories');
  try {
    console.log('📡 Fetching categories from WordPress...');

    let categories = [];
    for (let page = 1; page <= 20; page++) {
      const response = await fetch(
        `${WORDPRESS_API_URL}/categories?per_page=100&page=${page}&_fields=id,slug,count`,
        { headers: { 'Accept': 'application/json', 'User-Agent': 'DataEngineerHub-Sitemap-Generator' } }
      );
      if (!response.ok) throw new Error(`HTTP ${response.status} categories: seed fallback`);
      const batch = await response.json();
      if (!Array.isArray(batch) || batch.length === 0) break;
      categories = categories.concat(batch);
      if (batch.length < 100) break;
    }
    const activeCategories = categories.filter(cat => cat.count > 0);
    if (!activeCategories.length) return loadSeedTerms('categories');

    console.log(`✅ Total categories fetched: ${activeCategories.length}`);
    return activeCategories;
  } catch (error) {
    console.error('❌ Error fetching categories:', error.message);
    return loadSeedTerms('categories');
  }
}

// ✅ NEW: Fetch all tags
async function fetchAllTags() {
  if (isSeedCanonical()) return loadSeedTerms('tags');
  try {
    console.log('🏷️  Fetching tags from WordPress...');

    let tags = [];
    for (let page = 1; page <= 20; page++) {
      const response = await fetch(
        `${WORDPRESS_API_URL}/tags?per_page=100&page=${page}&_fields=id,slug,count`,
        { headers: { 'Accept': 'application/json', 'User-Agent': 'DataEngineerHub-Sitemap-Generator' } }
      );
      if (!response.ok) throw new Error(`HTTP ${response.status} tags: seed fallback`);
      const batch = await response.json();
      if (!Array.isArray(batch) || batch.length === 0) break;
      tags = tags.concat(batch);
      if (batch.length < 100) break;
    }
    const activeTags = tags.filter(tag => tag.count > 0);
    if (!activeTags.length) return loadSeedTerms('tags');

    console.log(`✅ Total tags fetched: ${activeTags.length}`);
    return activeTags;
  } catch (error) {
    console.error('❌ Error fetching tags:', error.message);
    return loadSeedTerms('tags');
  }
}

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
  ['sitemap-concepts-glossary.xml', (p) => p.startsWith('/concepts/') || p.startsWith('/glossary/') || p.startsWith('/technical-dictionary/')],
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

    if (entry.lastmod != null && realDate(entry.lastmod) !== entry.lastmod) {
      errors.push(`Line ${index + 1}: Invalid/future lastmod - ${entry.lastmod}`);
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
          // Per-item lastUpdated is the real source date where present;
          // file mtime is the CI checkout date, never a content change.
          const lastmod = realDate(item.lastUpdated || item.updated || item.modified);
          entries.push({ url: `${SITE_URL}/${route}/${item.slug}`, ...(lastmod ? { lastmod } : {}) });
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

  // Technical Dictionary dictionary: hub is core (above); only written terms enter
  // the sitemap — planned terms have no page content yet (no thin pages).
  try {
    const pe = normaliseTechnicalDictionaryData(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'plainEnglish.json'), 'utf8')));
    for (const t of pe.liveTerms) {
      entries.push({ url: `${SITE_URL}/technical-dictionary/${t.slug}` });
    }
  } catch (e) { console.warn(`  Warning: technical-dictionary: ${e.message}`); }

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
      const topics = JSON.parse(fs.readFileSync(path.join(practiceDir, track, 'topics.json'), 'utf8'));
      const questions = JSON.parse(fs.readFileSync(path.join(practiceDir, track, 'questions.json'), 'utf8'));
      // reviewedAt is the real per-question source date where present;
      // topic/track lastmod = newest reviewed question they contain.
      const qDate = (q) => realDate(q.reviewedAt);
      const maxOf = (list) => list.map(qDate).filter(Boolean).sort().pop() || null;
      const trackLastmod = maxOf(questions);
      entries.push({ url: `${SITE_URL}/practice/${track}`, ...(trackLastmod ? { lastmod: trackLastmod } : {}) });
      // Mock-exam shells: owner-approved exception (24 Dec 2026) to index-everything
      // — noindex,follow app shells, out of sitemap; track page carries intent.
      for (const topic of topics) {
        if (!topic.slug) continue;
        const topicLastmod = maxOf(questions.filter((q) => q.topicSlug === topic.slug));
        entries.push({ url: `${SITE_URL}/practice/${track}/topics/${topic.slug}`, ...(topicLastmod ? { lastmod: topicLastmod } : {}) });
      }
      for (const q of questions) {
        if (!q.slug) continue;
        const lastmod = qDate(q);
        entries.push({ url: `${SITE_URL}/practice/${track}/q/${q.slug}`, ...(lastmod ? { lastmod } : {}) });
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
      ...(realDate(sheet.lastUpdated) ? { lastmod: realDate(sheet.lastUpdated) } : {}),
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
    if (!posts.length || !categories.length || !tags.length) {
      warnSeedFallback(`sitemap posts=${posts.length} categories=${categories.length} tags=${tags.length}`);
    }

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
        ...(page.lastmod && page.lastmod !== 'today' && realDate(page.lastmod) ? { lastmod: realDate(page.lastmod) } : {}),
      });
    });

    // Sponsored announcements (paid press releases) canonicalise under
    // /announcements/<slug>/ — SSG-prerendered there since 24 Dec 2026 —
    // never as duplicate /articles/<slug>/ entries. Category id resolved
    // by slug from the live fetch, unioned with the committed seed so a
    // candidate-filtered seed fallback cannot misroute them.
    const announcementCategoryIds = new Set(
      categories.filter(c => String(c.slug || '').toLowerCase() === 'announcements').map(c => c.id)
    );
    try {
      const seedCats = JSON.parse(fs.readFileSync(path.join(WP_SEED_DIR, 'categories.json'), 'utf8'))?.categories || [];
      seedCats.forEach(c => { if (String(c.slug || '').toLowerCase() === 'announcements') announcementCategoryIds.add(c.id); });
    } catch { /* live categories above are authoritative */ }
    const isAnnouncementPost = (post) => (post.categories || []).some(id => announcementCategoryIds.has(id));

    // Add blog posts with priority differentiation and images
    console.log('📝 Adding blog posts...');
    let excludedCount = 0;
    let announcementCount = 0;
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

      // Content patches are real content changes: lastmod is the later of
      // the WordPress modified date and the patch store's updatedAt.
      // Honest dates only: no today-stamp fallback (formatDate -> null).
      const patchDate = CONTENT_PATCH_DATES[post.slug];
      const postDate = formatDate(
        patchDate && patchDate > String(post.modified || '')
          ? patchDate
          : (post.modified || post.date)
      );

      // Extract featured image URL from _embedded if available
      let imageUrl = null;
      if (post._embedded && post._embedded['wp:featuredmedia'] && post._embedded['wp:featuredmedia'][0]) {
        imageUrl = toMediaOriginal(post._embedded['wp:featuredmedia'][0].source_url);
      }

      if (isAnnouncementPost(post)) announcementCount++;
      const entry = {
        url: isAnnouncementPost(post) ? `${SITE_URL}/announcements/${post.slug}` : `${SITE_URL}/articles/${post.slug}`,
        ...(postDate ? { lastmod: postDate } : {}),
        image: imageUrl,
        imageTitle: decodeHtmlEntities(post.title?.rendered) || post.slug.replace(/-/g, ' '),
      };

      sitemapEntries.push(entry);
    });
    if (excludedCount > 0) {
      console.log(`   ⏭️  Excluded ${excludedCount} thin article(s) from sitemap`);
    }
    if (announcementCount > 0) {
      console.log(`   📣 ${announcementCount} sponsored announcement(s) listed under /announcements/ (sitemap-core)`);
    }

    // Category/tag archives are only generated by the SSG when at least one
    // listable article belongs to them (generateStaticPagesIncremental.js
    // skips archives with 0 listable articles and deletes stale HTML).
    // WordPress `count` also counts 301-merged/excluded posts, so listing
    // archives by count alone put 404s in the sitemap (audit 23 Dec 2026:
    // /category/announcements/ and /tag/monitoring/, whose only posts are
    // not listable). Mirror the SSG rule here.
    const listablePosts = posts.filter(post => !isAnnouncementPost(post) && !EXCLUDED_ARTICLE_SLUGS.includes(post.slug));
    const listableCountById = (field) => {
      const counts = new Map();
      for (const post of listablePosts) {
        for (const id of post[field] || []) counts.set(id, (counts.get(id) || 0) + 1);
      }
      return counts;
    };
    const listableByCategory = listableCountById('categories');
    const listableByTag = listableCountById('tags');
    const newestById = (field) => {
      const newest = new Map();
      for (const post of listablePosts) {
        const d = formatDate(post.modified || post.date);
        if (!d) continue;
        for (const id of post[field] || []) {
          if (!newest.has(id) || d > newest.get(id)) newest.set(id, d);
        }
      }
      return newest;
    };
    const newestByCategory = newestById('categories');
    const newestByTag = newestById('tags');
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
      const catLastmod = newestByCategory.get(cat.id);
      sitemapEntries.push({ url: `${SITE_URL}/category/${slug}`, ...(catLastmod ? { lastmod: catLastmod } : {}) });
    });

    let tagCount = 0;
    let pseoEntries = [];
    {
      console.log('📝 Adding tag pages (all tags with listable articles, gate lifted)...');
      const tagIdBySlug = new Map(tags.map((t) => [String(t.slug || '').toLowerCase(), t.id]));
      tags.forEach(tag => {
        const slug = String(tag.slug || '').toLowerCase();
        if (!slug) return;
        // Tag merges (24 Dec 2026): merged-away archives 301 to canonical.
        if (isMergedAwayTagSlug(slug)) return;
        const memberIds = tagSlugsForCanonical(slug).map((s) => tagIdBySlug.get(s)).filter(Boolean);
        if (hasListableData && !memberIds.some((id) => listableByTag.get(id))) {
          console.log(`   ⏭️  Skipping tag with no listable articles: ${slug}`);
          return;
        }
        tagCount += 1;
        const tagLastmod = newestByTag.get(tag.id);
        sitemapEntries.push({ url: `${SITE_URL}/tag/${tag.slug}`, ...(tagLastmod ? { lastmod: tagLastmod } : {}) });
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

    // Listing/hub pages without their own source date inherit the newest
    // real lastmod among the entries under their path (the listing changed
    // when its newest child did). No dated children -> stays omitted.
    let hubFilled = 0;
    for (const entry of sitemapEntries) {
      if (entry.lastmod) continue;
      const prefix = entry.url.endsWith('/') ? entry.url : `${entry.url}/`;
      let newest = null;
      for (const other of sitemapEntries) {
        if (other !== entry && other.lastmod && other.url.startsWith(prefix)) {
          if (!newest || other.lastmod > newest) newest = other.lastmod;
        }
      }
      if (newest) { entry.lastmod = newest; hubFilled += 1; }
    }
    // Cheatsheet category archives list sheets by category, not by URL
    // prefix — derive from the newest sheet in that category.
    for (const entry of sitemapEntries) {
      if (entry.lastmod) continue;
      const m = entry.url.match(/\/cheatsheets\/category\/([a-z]+)$/);
      if (!m) continue;
      const dates = (cheatsheets || [])
        .filter((sheet) => sheet.category === m[1])
        .map((sheet) => realDate(sheet.lastUpdated))
        .filter(Boolean)
        .sort();
      if (dates.length) { entry.lastmod = dates[dates.length - 1]; hubFilled += 1; }
    }
    if (hubFilled) console.log(`   Hub lastmod derived from newest child on ${hubFilled} listing page(s)`);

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

    // Exact floors gate BEFORE any write: empty/shrunken section fails,
    // public/ untouched (Hostinger-exit Phase 1).
    for (const [file, entries] of bySection) {
      const floor = SITEMAP_SECTION_FLOORS[file];
      if (!entries.length) throw new Error(`Sitemap section empty: ${file}`);
      if (floor && entries.length < floor) throw new Error(`Sitemap floor ${file}: ${entries.length} < ${floor} — refusing to write shrunken sitemap`);
    }
    if (sitemapEntries.length < TOTAL_FLOOR) throw new Error(`Sitemap total floor: ${sitemapEntries.length} < ${TOTAL_FLOOR}`);
    const childSummaries = [];
    let childTotal = 0;
    for (const [file, entries] of bySection) {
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
    for (const c of childSummaries) {
      const dated = bySection.get(c.file).filter((e) => e.lastmod).length;
      console.log(`   ${c.file}: ${c.count} URLs, lastmod ${dated}/${c.count}${c.lastmod ? `, newest ${c.lastmod}` : ''}`);
    }
    console.log(`   lastmod present on ${Object.values(lastmodCounts).reduce((a, b) => a + b, 0)}/${childTotal}; most-shared date ${topLastmod ? `${topLastmod[0]} x${topLastmod[1]}` : 'none'}`);

    return sitemapEntries;
  } catch (error) {
    console.error('\n❌ Error generating sitemap:', error.message);
    process.exit(1);
  }
}

// Run the generator
generateSitemap();
