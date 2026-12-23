// scripts/generateSitemap.js - Full sitemap generation with categories, tags, pSEO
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WORDPRESS_API_URL = 'https://app.dataengineerhub.blog/wp-json/wp/v2';
const SITE_URL = 'https://dataengineerhub.blog';

// Derive a realistic changefreq from how old a lastmod date is. Google largely
// ignores changefreq today, but a value that obviously contradicts lastmod
// (e.g. "daily" on a page that hasn't changed in a year) is a small trust
// signal against the sitemap. Mapping:
//   <= 14 days:  weekly
//   <= 90 days:  monthly
//   <= 365 days: yearly
//   > 365 days:  yearly
function changefreqFromAge(lastmodDate) {
  if (!(lastmodDate instanceof Date) || isNaN(lastmodDate)) return 'monthly';
  const ageDays = (Date.now() - lastmodDate.getTime()) / (1000 * 60 * 60 * 24);
  if (ageDays <= 14) return 'weekly';
  if (ageDays <= 90) return 'monthly';
  return 'yearly';
}

// Static pages with realistic lastmod dates (not "today")
// Only include pages that:
// 1. Have a real public route in App.jsx
// 2. Are NOT noindexed by their React component
// 3. Have pre-rendered HTML or are meaningful indexable pages
// Excluded: /newsletter (noindexed), /news (noindexed until WP has dated posts),
//           /tags (noindexed), /explore (no route), /checklist (admin-only)
const STATIC_PAGES = [
  { url: '/', changefreq: 'daily', priority: 1.0, lastmod: 'today' },
  { url: '/articles', changefreq: 'daily', priority: 0.9, lastmod: 'today' },
  { url: '/weekly', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  { url: '/about', changefreq: 'monthly', priority: 0.7, lastmod: '2026-03-01' },
  { url: '/contact', changefreq: 'monthly', priority: 0.4, lastmod: '2026-03-01' },
  { url: '/privacy-policy', changefreq: 'yearly', priority: 0.3, lastmod: '2026-10-17' },
  { url: '/terms-of-service', changefreq: 'yearly', priority: 0.3, lastmod: '2026-10-17' },
  { url: '/disclaimer', changefreq: 'yearly', priority: 0.3, lastmod: '2025-12-01' },
  { url: '/refund-policy', changefreq: 'yearly', priority: 0.3, lastmod: '2026-10-17' },
  { url: '/editorial-standards', changefreq: 'yearly', priority: 0.5, lastmod: '2026-08-31' },
  { url: '/contribute', changefreq: 'monthly', priority: 0.5, lastmod: '2026-03-01' },
  // /news is noindexed until the WP news category has dated posts
  { url: '/practice', changefreq: 'weekly', priority: 0.8, lastmod: 'today' },
  // Role roadmaps: held out by the AdSense gate (filtered here) until approval.
  { url: '/roadmaps', changefreq: 'monthly', priority: 0.7, lastmod: '2026-10-17' },
  { url: '/interview-prep/questions', changefreq: 'weekly', priority: 0.6, lastmod: '2026-10-17' },
  { url: '/roadmaps/data-engineer', changefreq: 'monthly', priority: 0.6, lastmod: '2026-10-17' },
  { url: '/roadmaps/analytics-engineer', changefreq: 'monthly', priority: 0.6, lastmod: '2026-10-17' },
  { url: '/roadmaps/data-platform-engineer', changefreq: 'monthly', priority: 0.6, lastmod: '2026-10-17' },
  { url: '/practice/snowpro-core', changefreq: 'weekly', priority: 0.75, lastmod: 'today' },
  { url: '/practice/snowpro-genai', changefreq: 'weekly', priority: 0.75, lastmod: 'today' },
  { url: '/practice/databricks-de', changefreq: 'weekly', priority: 0.75, lastmod: 'today' },
  { url: '/practice/aws-de-associate', changefreq: 'weekly', priority: 0.75, lastmod: 'today' },
  { url: '/advertise', changefreq: 'monthly', priority: 0.4, lastmod: 'today' },
  { url: '/contributors', changefreq: 'monthly', priority: 0.5, lastmod: 'today' },
  { url: '/cheatsheets', changefreq: 'weekly', priority: 0.8, lastmod: 'today' },
  { url: '/certification', changefreq: 'monthly', priority: 0.85, lastmod: 'today' },
  { url: '/tools', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  { url: '/tools/snowflake-cost-calculator', changefreq: 'monthly', priority: 0.9, lastmod: 'today' },
  { url: '/tools/snowflake-credit-cost', changefreq: 'monthly', priority: 0.85, lastmod: 'today' },
  { url: '/tools/snowflake-query-cost-estimator', changefreq: 'monthly', priority: 0.85, lastmod: 'today' },
  { url: '/tools/snowflake-warehouse-sizing', changefreq: 'monthly', priority: 0.85, lastmod: 'today' },
  { url: '/tools/databricks-cost-calculator', changefreq: 'monthly', priority: 0.85, lastmod: 'today' },
  { url: '/tools/dbt-cloud-cost-calculator', changefreq: 'monthly', priority: 0.85, lastmod: 'today' },
  { url: '/tools/sql-formatter', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/cron-expression-builder', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/json-to-sql-ddl', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/csv-to-sql', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/dbt-schema-generator', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/unix-timestamp-converter', changefreq: 'monthly', priority: 0.9, lastmod: 'today' },
  { url: '/tools/bigquery-cost-calculator', changefreq: 'monthly', priority: 0.9, lastmod: 'today' },
  { url: '/tools/cloud-data-warehouse-cost-comparison', changefreq: 'monthly', priority: 0.9, lastmod: 'today' },
  { url: '/tools/sql-playground',   changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/json-parquet-avro-converter', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/kafka-partition-calculator', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/spark-executor-sizing-calculator', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/regex-tester', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/parquet-storage-estimator', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/s3-storage-cost-calculator', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/cron-schedule-converter', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/sql-dialect-translator', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/tools/jwt-base64-decoder', changefreq: 'monthly', priority: 0.8, lastmod: 'today' },
  { url: '/interview-prep', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  // Gate lifted 23 Dec 2026: every public hub is indexable and in the sitemap.
  { url: '/glossary', changefreq: 'weekly', priority: 0.8, lastmod: 'today' },
  { url: '/compare', changefreq: 'weekly', priority: 0.8, lastmod: 'today' },
  { url: '/how-to', changefreq: 'weekly', priority: 0.8, lastmod: 'today' },
  { url: '/errors', changefreq: 'weekly', priority: 0.8, lastmod: 'today' },
  { url: '/reference', changefreq: 'weekly', priority: 0.8, lastmod: 'today' },
  { url: '/concepts', changefreq: 'weekly', priority: 0.8, lastmod: 'today' },
  { url: '/tag', changefreq: 'monthly', priority: 0.5, lastmod: 'today' },
  { url: '/news', changefreq: 'weekly', priority: 0.6, lastmod: 'today' },
  { url: '/newsletter', changefreq: 'monthly', priority: 0.6, lastmod: 'today' },
  { url: '/announcements', changefreq: 'monthly', priority: 0.4, lastmod: 'today' },
  { url: '/interview-prep/drill', changefreq: 'monthly', priority: 0.6, lastmod: 'today' },
  { url: '/interview-prep/snowflake', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  { url: '/interview-prep/dbt', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  { url: '/interview-prep/sql', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  { url: '/interview-prep/airflow', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  { url: '/interview-prep/python', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  { url: '/interview-prep/modelling-dq', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  { url: '/interview-prep/aws', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  { url: '/interview-prep/spark-kafka', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  { url: '/interview-prep/system-design', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  { url: '/interview-prep/behavioural', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  { url: '/interview-prep/india', changefreq: 'weekly', priority: 0.85, lastmod: 'today' },
  // Cheat-sheet category archives are listing pages. Omit them from the
  // AdSense-facing sitemap while the quality gate is on.
  ...(!ADSENSE_REVIEW_MODE ? [
    { url: '/cheatsheets/category/sql', changefreq: 'weekly', priority: 0.75, lastmod: 'today' },
    { url: '/cheatsheets/category/orchestration', changefreq: 'weekly', priority: 0.75, lastmod: 'today' },
    { url: '/cheatsheets/category/cloud', changefreq: 'weekly', priority: 0.75, lastmod: 'today' },
    { url: '/cheatsheets/category/programming', changefreq: 'weekly', priority: 0.75, lastmod: 'today' },
    { url: '/cheatsheets/category/architecture', changefreq: 'weekly', priority: 0.75, lastmod: 'today' },
    { url: '/cheatsheets/category/interview', changefreq: 'weekly', priority: 0.8, lastmod: 'today' },
    { url: '/cheatsheets/category/bestpractices', changefreq: 'weekly', priority: 0.75, lastmod: 'today' },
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
        break; // Keep what we fetched so far rather than aborting completely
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
  try {
    console.log('📡 Fetching categories from WordPress...');

    let categories = [];
    for (let page = 1; page <= 20; page++) {
      const response = await fetch(
        `${WORDPRESS_API_URL}/categories?per_page=100&page=${page}&_fields=id,slug,count`,
        { headers: { 'Accept': 'application/json', 'User-Agent': 'DataEngineerHub-Sitemap-Generator' } }
      );
      if (!response.ok) break;
      const batch = await response.json();
      if (!Array.isArray(batch) || batch.length === 0) break;
      categories = categories.concat(batch);
      if (batch.length < 100) break;
    }
    const activeCategories = categories.filter(cat => cat.count > 0);

    console.log(`✅ Total categories fetched: ${activeCategories.length}`);
    return activeCategories;
  } catch (error) {
    console.error('❌ Error fetching categories:', error.message);
    return [];
  }
}

// ✅ NEW: Fetch all tags
async function fetchAllTags() {
  try {
    console.log('🏷️  Fetching tags from WordPress...');

    let tags = [];
    for (let page = 1; page <= 20; page++) {
      const response = await fetch(
        `${WORDPRESS_API_URL}/tags?per_page=100&page=${page}&_fields=id,slug,count`,
        { headers: { 'Accept': 'application/json', 'User-Agent': 'DataEngineerHub-Sitemap-Generator' } }
      );
      if (!response.ok) break;
      const batch = await response.json();
      if (!Array.isArray(batch) || batch.length === 0) break;
      tags = tags.concat(batch);
      if (batch.length < 100) break;
    }
    const activeTags = tags.filter(tag => tag.count > 0);

    console.log(`✅ Total tags fetched: ${activeTags.length}`);
    return activeTags;
  } catch (error) {
    console.error('❌ Error fetching tags:', error.message);
    return [];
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
    <loc>${escapeXml(toServedUrl(page.url))}</loc>
    <lastmod>${page.lastmod}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>${page.image ? `
    <image:image>
      <image:loc>${escapeXml(page.image)}</image:loc>
      <image:title>${escapeXml(page.imageTitle || '')}</image:title>
    </image:image>` : ''}
  </url>`).join('\n')}
</urlset>`;

  return xml;
}

// Validate sitemap
function validateSitemap(entries) {
  const errors = [];

  entries.forEach((entry, index) => {
    if (!entry.url.startsWith('http')) {
      errors.push(`Line ${index + 1}: Invalid URL format - ${entry.url}`);
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(entry.lastmod)) {
      errors.push(`Line ${index + 1}: Invalid date format - ${entry.lastmod}`);
    }

    if (entry.priority < 0 || entry.priority > 1) {
      errors.push(`Line ${index + 1}: Invalid priority - ${entry.priority}`);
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
  const today = formatDate(new Date());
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
        const fileMod = fs.statSync(filePath).mtime.toISOString().split('T')[0];
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        if (!Array.isArray(data)) continue;
        for (const item of data) {
          if (!item.slug) continue;
          entries.push({
            url: `${SITE_URL}/${route}/${item.slug}`,
            changefreq: changefreqFromAge(new Date(fileMod)),
            priority: 0.7,
            lastmod: fileMod,
          });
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
      entries.push({ url: `${SITE_URL}/concepts/${slug}`, changefreq: 'monthly', priority: 0.7, lastmod: today });
    }
  } catch (e) { console.warn(`  Warning: concepts: ${e.message}`); }

  // Every tool route declared in App.jsx (120 tools).
  try {
    const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8');
    const toolRoutes = [...app.matchAll(/path="(tools\/[a-z0-9-]+)"/g)].map(m => m[1]);
    for (const route of new Set(toolRoutes)) {
      entries.push({ url: `${SITE_URL}/${route}`, changefreq: 'monthly', priority: 0.8, lastmod: today });
    }
  } catch (e) { console.warn(`  Warning: tools: ${e.message}`); }

  // Practice tracks, topics, questions and mock exams.
  try {
    const practiceDir = path.join(__dirname, '..', 'src', 'data', 'practice');
    for (const track of fs.readdirSync(practiceDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)) {
      entries.push({ url: `${SITE_URL}/practice/${track}`, changefreq: 'weekly', priority: 0.75, lastmod: today });
      entries.push({ url: `${SITE_URL}/practice/${track}/mock-exam`, changefreq: 'monthly', priority: 0.6, lastmod: today });
      const topics = JSON.parse(fs.readFileSync(path.join(practiceDir, track, 'topics.json'), 'utf8'));
      for (const topic of topics) {
        if (topic.slug) entries.push({ url: `${SITE_URL}/practice/${track}/topics/${topic.slug}`, changefreq: 'monthly', priority: 0.6, lastmod: today });
      }
      const questions = JSON.parse(fs.readFileSync(path.join(practiceDir, track, 'questions.json'), 'utf8'));
      for (const q of questions) {
        if (q.slug) entries.push({ url: `${SITE_URL}/practice/${track}/q/${q.slug}`, changefreq: 'monthly', priority: 0.55, lastmod: today });
      }
    }
  } catch (e) { console.warn(`  Warning: practice: ${e.message}`); }

  return entries;
}

// Keep sitemap inclusion aligned with the static page's robots directive.
function loadCheatsheetData() {
  const entries = [];
  const today = formatDate(new Date());

  for (const sheet of cheatsheets || []) {
    const wordCount = getCheatsheetIndexableWordCount(sheet);
    if (!sheet?.slug) continue;
    entries.push({
      url: `${SITE_URL}/cheatsheets/${sheet.slug}`,
      changefreq: 'monthly',
      priority: 0.7,
      lastmod: sheet.lastUpdated || today,
    });
  }

  return entries;
}

// Determine blog post priority based on recency
function getPostPriority(post) {
  const now = Date.now();
  const publishDate = new Date(post.date).getTime();
  const daysSincePublish = (now - publishDate) / (1000 * 60 * 60 * 24);

  if (daysSincePublish <= 7) return 0.9;   // Last week: highest
  if (daysSincePublish <= 30) return 0.8;   // Last month: high
  if (daysSincePublish <= 90) return 0.7;   // Last quarter: normal
  return 0.6;                                // Older: lower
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
      const lastmodStr = page.lastmod === 'today' ? today : page.lastmod;
      // Only override the hardcoded changefreq when it would obviously
      // contradict the lastmod age (e.g. 'daily' on a page that hasn't been
      // touched in a year). Keep the declared value if it's already realistic.
      const parsedDate = new Date(lastmodStr);
      const ageBased = changefreqFromAge(parsedDate);
      const declaredOrder = { daily: 1, weekly: 2, monthly: 3, yearly: 4 };
      const finalChangefreq =
        (declaredOrder[page.changefreq] || 3) < (declaredOrder[ageBased] || 3)
          ? ageBased
          : page.changefreq;
      sitemapEntries.push({
        url: `${SITE_URL}${page.url}`,
        lastmod: lastmodStr,
        changefreq: finalChangefreq,
        priority: page.priority,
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
        // Derive realistic changefreq from the actual post mtime so stale
        // articles do not advertise "weekly" updates. Freshly-published or
        // recently-modified posts still land in the "weekly" bucket.
        changefreq: changefreqFromAge(new Date(post.modified || post.date)),
        priority: getPostPriority(post),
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
      sitemapEntries.push({
        url: `${SITE_URL}/category/${slug}`,
        lastmod: today,
        changefreq: 'weekly',
        priority: 0.7,
      });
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
        sitemapEntries.push({
          url: `${SITE_URL}/tag/${tag.slug}`,
          lastmod: today,
          changefreq: 'weekly',
          priority: 0.55,
        });
      });

      console.log('\n📝 Adding all content sections (pSEO, concepts, tools, practice)...');
      pseoEntries = loadPSEOData();
      pseoEntries.forEach(entry => {
        if (!entry.lastmod) entry.lastmod = today;
        sitemapEntries.push(entry);
      });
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

    // Generate main sitemap XML
    const sitemapXML = generateSitemapXML(sitemapEntries);

    // Write to file
    const publicDir = path.join(__dirname, '..', 'public');
    const sitemapPath = path.join(publicDir, 'sitemap.xml');

    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true });
    }

    fs.writeFileSync(sitemapPath, sitemapXML, 'utf8');

    // Update sitemap-index.xml
    const sitemapIndexXML = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>https://dataengineerhub.blog/sitemap.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
</sitemapindex>`;
    const sitemapIndexPath = path.join(publicDir, 'sitemap-index.xml');
    fs.writeFileSync(sitemapIndexPath, sitemapIndexXML, 'utf8');

    console.log(`\n✅ Sitemap generated successfully!`);
    console.log(`📍 Main sitemap: ${sitemapPath}`);
    console.log(`📍 Sitemap index: ${sitemapIndexPath}`);
    console.log(`📊 Main sitemap URLs: ${sitemapEntries.length}`);
    console.log(`   - Static pages: ${STATIC_PAGES.length}`);
    console.log(`   - Blog posts: ${posts.length}`);
    console.log(`   - Categories: ${categories.length}`);
    console.log(`   - Tags: ${tagCount}`);
    console.log(`   - pSEO pages: ${pseoEntries.length}`);
    console.log(`   - Cheatsheets: ${cheatsheetEntries.length}`);

    return sitemapEntries;
  } catch (error) {
    console.error('\n❌ Error generating sitemap:', error.message);
    process.exit(1);
  }
}

// Run the generator
generateSitemap();
