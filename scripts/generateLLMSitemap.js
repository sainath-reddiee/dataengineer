// scripts/generateLLMSitemap.js
// Generates llm-sitemap.json — machine-readable catalog for AI systems.
// Covers EVERY public section (2,254 pages at 23 Dec 2026) from repo data
// via scripts/lib/siteCatalog.js; before 23 Dec it listed only the ~304
// WordPress articles. Excluded/redirect article slugs never appear (the
// catalog drops them), matching the sitemap.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadSiteCatalog, catalogCounts } from './lib/siteCatalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_URL = 'https://dataengineerhub.blog';

function main() {
  const entries = loadSiteCatalog().filter((e) => !e.path.endsWith('/mock-exam')); // noindex app shells (WS4 P0-4)
  const counts = catalogCounts(entries);
  const llmSitemap = {
    site: 'dataengineerhub.blog',
    description: 'Expert tutorials, practice tests, tools and reference guides on Snowflake, dbt, Airflow, data engineering, and analytics engineering',
    audience: 'Data Engineers, Analytics Engineers, Data Architects, Data Scientists',
    topics: ['Snowflake', 'dbt', 'Airflow', 'Data Engineering', 'Analytics Engineering', 'Data Warehousing', 'ETL/ELT'],
    lastUpdated: new Date().toISOString().split('T')[0],
    totalPages: entries.length,
    // Kept for consumers of the old articles-only shape.
    totalArticles: counts.articles ? counts.articles - 1 : 0,
    countsBySection: counts,
    pages: entries.map((e) => ({
      url: `${SITE_URL}${e.path === '/' ? '/' : `${e.path}/`}`,
      section: e.section,
      title: e.title,
      summary: e.summary,
      author: 'Sainath Reddy',
    })),
  };

  const llmSitemapPath = path.join(__dirname, '..', 'public', 'llm-sitemap.json');
  fs.writeFileSync(llmSitemapPath, JSON.stringify(llmSitemap, null, 2), 'utf8');
  console.log(`LLM sitemap generated: ${entries.length} pages ${JSON.stringify(counts)}`);
  console.log(`Access at: ${SITE_URL}/llm-sitemap.json`);
}

main();
