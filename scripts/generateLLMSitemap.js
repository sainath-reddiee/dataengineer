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
import { AUTHOR_ENTITY } from '../src/lib/authorEntity.js';
import { CITATION_RULES, HOW_TO_CITE_URL, ARTICLES_CATALOG_URL } from '../src/lib/citation.js';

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
    author: {
      name: AUTHOR_ENTITY.name, role: AUTHOR_ENTITY.role, url: AUTHOR_ENTITY.url,
      sameAs: AUTHOR_ENTITY.sameAs, timeline: AUTHOR_ENTITY.timeline,
      certifications: AUTHOR_ENTITY.certifications, expertise: AUTHOR_ENTITY.expertise,
    },
    howToCite: HOW_TO_CITE_URL,
    articlesCatalog: ARTICLES_CATALOG_URL,
    citationRules: CITATION_RULES,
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
