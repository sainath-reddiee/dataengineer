/**
 * Last-resort homepage and archive listing when WordPress is loading, down,
 * or returns no featured/trending posts. No live API required.
 *
 * Source is the generated homeCounts front-page seed (20 newest posts,
 * scripts/generate-home-counts.mjs), not the full article catalog:
 * importing articlesCatalog pulled pseo/articles.json (~20 KB gzip)
 * into the shared index chunk via useWordPress, although callers only
 * ever slice the first ~18 entries (limit <= 12, offset <= 6). The
 * seed is also date-ordered, so the fallback shows the newest pieces
 * instead of catalog order. homeCounts is already in the eager graph
 * (useWordPress reads its article count), so this adds nothing.
 */
import homeCounts from './homeCounts.json';
import { isExcludedArticleSlug } from './excludedSlugs.js';

export function getFallbackArticles(limit = 6, offset = 0) {
  const start = Math.max(0, offset);
  const valid = (homeCounts.frontPagePosts || []).filter(
    (article) => article?.slug && article?.title && !isExcludedArticleSlug(article.slug)
  );
  return valid.slice(start, start + Math.max(0, limit)).map((article) => ({
    id: article.slug,
    slug: article.slug,
    title: article.title,
    category: article.category || 'Articles',
    readTime: '8 min read',
    excerpt: article.excerpt || '',
    date: article.date || null,
  }));
}
