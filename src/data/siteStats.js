/**
 * Floor for public article / category counts when WordPress is slow or
 * the X-WP-Total header is missing. Article floor comes from the
 * build-time generated manifest (scripts/generate-home-counts.mjs), so it
 * tracks the real catalog instead of a hand-bumped constant.
 */
import homeCounts from './homeCounts.json';

export const FALLBACK_ARTICLE_COUNT = homeCounts.articles;
export const FALLBACK_CATEGORY_COUNT = 15;
