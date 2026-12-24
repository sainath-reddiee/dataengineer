// src/lib/pseo/pageMeta.js
/**
 * Single source of truth for pSEO page title / meta description / canonical /
 * Article-TechArticle schema, shared by React pages and the SSG script so
 * the static HTML crawlers see and the hydrated page cannot diverge
 * (19 Dec 2026 quality review: SSG/React title/meta/canonical/schema drift,
 * meta descriptions raw-sliced at 300 chars, template titles >60 chars).
 *
 * Pure module (no imports, no @ alias) so node SSG can import it directly.
 */

export const SITE_URL = 'https://dataengineerhub.blog';
export const SITE_NAME = 'DataEngineer Hub';
export const AUTHOR = {
  name: 'Sainath Reddy',
  url: `${SITE_URL}/about`,
};
export const OG_IMAGE = `${SITE_URL}/og-image.jpg`;

/** Canonical URL: trailing-slash form Cloudflare Pages actually serves. */
export function canonicalFor(pathname) {
  const clean = `/${String(pathname || '').replace(/^\/+|\/+$/g, '')}`;
  return clean === '/' ? `${SITE_URL}/` : `${SITE_URL}${clean}/`;
}

/**
 * Meta description: plain text, <=155 chars, truncated at a word boundary
 * (never raw-sliced mid-word). Ellipsis only when actually truncated and
 * counted inside the limit.
 */
export function truncateMetaDescription(text, limit = 155) {
  const clean = String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/[#*_`>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= limit) return clean;
  const slice = clean.slice(0, limit - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > limit * 0.5 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[\s,;:.\-–—]+$/, '')}…`;
}

/**
 * Template-controlled titles: pick the longest variant that fits <=60
 * chars; if even the shortest variant is too long (very long term/tool
 * names in data), use it as-is rather than cutting mid-phrase — Google
 * shortens for display, and a hard cut desyncs title from H1.
 */
export function fitTitle(variants, limit = 60) {
  const list = (Array.isArray(variants) ? variants : [variants])
    .map((v) => String(v || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return list.find((v) => v.length <= limit) || list[list.length - 1] || SITE_NAME;
}

export function glossaryTitle(term) {
  const name = typeof term === 'string' ? term : term?.term || '';
  return fitTitle([
    `What is ${name}? Definition & Guide`,
    `What is ${name}?`,
    name,
  ]);
}

export function comparisonTitle(comparison) {
  const a = comparison?.toolA || '';
  const b = comparison?.toolB || '';
  return fitTitle([
    `${a} vs ${b}: Key Differences & Winner (2026)`,
    `${a} vs ${b} (2026)`,
    `${a} vs ${b}`,
  ]);
}

export function cheatsheetTitle(sheet) {
  const title = sheet?.title || '';
  return fitTitle([
    `${title} — Free Reference Guide`,
    title,
    // Long data titles: drop the suffix segment rather than cutting mid-phrase.
    title.split(' — ')[0],
    title.split(': ')[0],
  ]);
}

export function glossaryHubTitle(count) {
  return fitTitle([
    'Data Engineering Glossary: Terms Explained Properly',
    'Data Engineering Glossary',
  ]);
}

export function comparisonHubTitle(count) {
  return fitTitle([
    `Data Tool Comparisons: ${count} Head-to-Head Guides`,
    'Data Engineering Tool Comparisons',
  ]);
}

export function cheatsheetHubTitle(count) {
  return fitTitle([
    'Data Engineering Cheat Sheets: Quick References',
    'Data Engineering Cheat Sheets',
  ]);
}

/**
 * Concept depth-page title: the template suffix ("in Production: Failure
 * Modes & Decision Rules", 47 chars) pushed 80/102 concept titles past
 * 70 chars in the 24 Dec 2026 crawl. Fit at 70 by shedding suffix
 * segments, never the concept name; no brand suffix (removed site-wide,
 * concepts were the leftover). H1/headline keep the full form.
 */
export function conceptTitle(name) {
  return fitTitle([
    `${name} in Production: Failure Modes & Decision Rules`,
    `${name} in Production: Failure Modes`,
    `${name} in Production`,
    name,
  ], 70);
}

/** Interview track title: same suffix-shedding fit at 70 chars. */
export function interviewTrackTitle(trackTitle) {
  return fitTitle([
    `${trackTitle} Interview Prep Track — Say-As-Is Answers, Traps & Drills`,
    `${trackTitle} Interview Prep — Say-As-Is Answers & Drills`,
    `${trackTitle} Interview Prep Track`,
  ], 70);
}

export function guideHubTitle(kind) {
  return kind === 'how-to'
    ? 'Data Engineering How-To Guides'
    : kind === 'reference'
      ? 'Data Engineering Reference'
      : 'Data Engineering Error Fixes';
}

export function guideHubDescription(kind) {
  return truncateMetaDescription(
    kind === 'how-to'
      ? 'Step-by-step data engineering task guides for Snowflake, dbt, BigQuery, Databricks, Airflow, DuckDB, Spark and Trino, with real code and pitfalls.'
      : kind === 'reference'
        ? 'SQL function, dbt and Airflow command, and warehouse cost-model reference pages with examples and pitfalls.'
        : 'Causes and fixes for common Snowflake, dbt, Airflow, BigQuery, Spark and Kafka errors, with code.'
  );
}

function toIsoDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/**
 * TechArticle schema with author + honest per-page date (lastUpdated from
 * data; omitted entirely when the data has no date — never fabricated).
 * Callers must suppress schema on noindex pages.
 */
export function buildTechArticleSchema({
  title,
  description,
  pathname,
  dateModified,
  section,
  keywords,
  type = 'TechArticle',
}) {
  const url = canonicalFor(pathname);
  const iso = toIsoDate(dateModified);
  return {
    '@context': 'https://schema.org',
    '@type': type,
    headline: title,
    description: truncateMetaDescription(description),
    url,
    image: OG_IMAGE,
    author: { '@type': 'Person', name: AUTHOR.name, url: AUTHOR.url },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png` },
    },
    ...(iso ? { datePublished: iso, dateModified: iso } : {}),
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    ...(section ? { articleSection: section } : {}),
    ...(keywords?.length ? { keywords: keywords.join(', ') } : {}),
  };
}

export function buildFaqSchema(faqs) {
  if (!faqs?.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
}

export function buildBreadcrumbSchema(items) {
  // items: [{ name, pathname? }] — last item carries no URL per Google spec.
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      ...(i < items.length - 1 && item.pathname
        ? { item: canonicalFor(item.pathname) }
        : {}),
    })),
  };
}

/**
 * Normalize comparison `sources` (strings or {title|name|label, url|href})
 * into [{ title, url }] with http(s) URLs only. Used by React + SSG.
 */
export function normalizeSources(sources) {
  if (!Array.isArray(sources)) return [];
  return sources
    .map((s) => {
      if (typeof s === 'string') {
        return /^https?:\/\//i.test(s) ? { title: s, url: s } : { title: s, url: null };
      }
      if (s && typeof s === 'object') {
        const url = s.url || s.href || null;
        return {
          title: s.title || s.name || s.label || url || '',
          url: url && /^https?:\/\//i.test(url) ? url : null,
        };
      }
      return null;
    })
    .filter((s) => s && s.title);
}

/** Shorten a per-use-case winner string for hub badges. */
export function winnerBadgeText(winner, limit = 48) {
  const clean = String(winner || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean === 'It Depends' || clean === 'Tie') return clean;
  if (clean.length <= limit) return clean;
  const slice = clean.slice(0, limit - 1);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > limit * 0.5 ? slice.slice(0, lastSpace) : slice).replace(/[\s,;:.\-–—]+$/, '')}…`;
}
