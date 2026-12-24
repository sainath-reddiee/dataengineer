// Per-section sitemap floors (audit 24 Dec 2026). Shared by
// generateSitemap.js (refuse to write a shrunken sitemap) and
// pruneSitemapNoindex.js (refuse to prune a section below its floor).
// Floors sit well below current inventory so normal publishing churn
// never trips them, but a data-source move, catalog bug or mass-noindex
// regression fails the deploy loudly instead of silently shrinking or
// dropping a whole section (empty sections were previously omitted
// from the index without any error).
// Current counts (24 Dec 2026): articles 314, interview 14, practice 585,
// tools 121, concepts-glossary 303,
// howto-compare-errors-reference-cheatsheets 826, tags-categories 92,
// core 21. Raise a floor when its section grows durably past ~1.5x it.
export const SITEMAP_SECTION_FLOORS = {
  'sitemap-articles.xml': 250,
  'sitemap-interview.xml': 10,
  'sitemap-practice.xml': 400,
  'sitemap-tools.xml': 90,
  'sitemap-concepts-glossary.xml': 200,
  'sitemap-howto-compare-errors-reference-cheatsheets.xml': 600,
  'sitemap-tags-categories.xml': 50,
  'sitemap-core.xml': 15,
};
