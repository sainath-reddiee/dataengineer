/**
 * Legacy in-body newsletter blocks (`hybrid-newsletter`) must never
 * coexist with the canonical DarkNewsletterBlock (React) / the SSG
 * hybridNewsletterHTML() slot: exactly one newsletter block per page.
 *
 * Some authored bodies carry a legacy `<aside class="hybrid-newsletter">`
 * CTA (no form, link only). The SSG generator dedupe-guarded its own
 * slot against that, but ArticlePage rendered DarkNewsletterBlock
 * unconditionally, so such articles shipped two blocks once React
 * mounted (parity-ext 30 Dec 2026: /articles/dbt-projects-snowflake-
 * structure/, 6/6 viewport/theme combos).
 *
 * Fix shape: strip the legacy block from the article body in BOTH
 * pipelines (shared util, same string in, same string out), then each
 * pipeline emits its one canonical block in its canonical slot —
 * React: DarkNewsletterBlock source="article_detail" (real subscribe
 * form, native newsletter v0.1.6); SSG/no-JS: hybridNewsletterHTML().
 *
 * Do NOT apply this to the parked SSG document as a whole: there the
 * hybrid aside is the page's sole newsletter block (loading/error
 * fallback) and stripping it would leave zero.
 *
 * Escaped mentions in code samples (`&lt;aside class="hybrid-…`) do
 * not match: the pattern requires a literal tag open. The legacy
 * aside contains only <p>/<a> children (see hybridNewsletterHTML),
 * so a non-greedy match to the first same-tag close is exact for
 * every block this site has emitted/authored in that shape.
 */

const LEGACY_NEWSLETTER_RE =
  /<(aside|section|div)\b[^>]*\bclass\s*=\s*(?:"[^"]*(?<![\w-])hybrid-newsletter(?![\w-])[^"]*"|'[^']*(?<![\w-])hybrid-newsletter(?![\w-])[^']*')[^>]*>[\s\S]*?<\/\1\s*>/gi;

export function hasLegacyNewsletterBlock(html) {
  if (!html || typeof html !== 'string') return false;
  LEGACY_NEWSLETTER_RE.lastIndex = 0;
  return LEGACY_NEWSLETTER_RE.test(html);
}

export function stripLegacyNewsletterBlocks(html) {
  if (!html || typeof html !== 'string') return html || '';
  if (!html.includes('hybrid-newsletter')) return html;
  LEGACY_NEWSLETTER_RE.lastIndex = 0;
  return html.replace(LEGACY_NEWSLETTER_RE, '');
}
