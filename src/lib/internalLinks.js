// src/lib/internalLinks.js
/**
 * Curated cross-section internal links (2026-12-20 glossary / concepts /
 * articles audit). Data lives in src/data/internalLinks.json, generated
 * from the audit fix map with low-confidence picks excluded. This module
 * is pure so React and the SSG script render the exact same blocks.
 *
 * Shape: { v: 1, bySource: { '/articles/<slug>/': [[href, title, section]] } }
 */

export const CURATED_SECTION_ORDER = [
  'articles', 'glossary', 'concepts', 'how-to', 'compare',
  'errors', 'reference', 'cheatsheets', 'tools',
];

export const CURATED_SECTION_LABEL = {
  articles: 'Read next — Articles',
  glossary: 'Glossary',
  concepts: 'Concepts',
  'how-to': 'How-to guides',
  compare: 'Comparisons',
  errors: 'Error fixes',
  reference: 'Reference',
  cheatsheets: 'Cheat sheets',
  tools: 'Tools',
};

// Audit section name -> related-links cluster name (relatedLinks.js).
const SECTION_TO_CLUSTER = { compare: 'comparisons' };
const PRACTICAL_SECTIONS = new Set([
  'how-to', 'compare', 'errors', 'reference', 'cheatsheets', 'tools', 'concepts',
]);

function normalizeHref(href) {
  const h = String(href || '');
  return h.endsWith('/') ? h : `${h}/`;
}

/** Curated links for one source path: [{ href, title, section, cluster }] */
export function curatedLinksFor(data, sourcePath) {
  const rows = (data && data.bySource && data.bySource[normalizeHref(sourcePath)]) || [];
  return rows.map(([href, title, section]) => ({
    href: normalizeHref(href),
    title,
    section,
    cluster: SECTION_TO_CLUSTER[section] || section,
    slug: normalizeHref(href).split('/').filter(Boolean).pop() || '',
  }));
}

/** Group curated links by section, articles first. */
export function groupCuratedLinks(links = []) {
  return CURATED_SECTION_ORDER
    .map((section) => ({
      section,
      heading: CURATED_SECTION_LABEL[section],
      links: links.filter((l) => l.section === section),
    }))
    .filter((g) => g.links.length > 0);
}

/**
 * Merge curated links into a resolved related-links list (glossary rail).
 * Dedupes by href. When a curated practical link lands, the last
 * comparison link is dropped so the rail swaps a compare slot for the
 * practical one instead of growing (audit recommendation).
 */
export function mergeCuratedRelated(links = [], curated = []) {
  if (!curated.length) return links;
  const seen = new Set(links.map((l) => normalizeHref(l.href)));
  const fresh = curated.filter((l) => !seen.has(normalizeHref(l.href)));
  let base = links;
  if (fresh.some((l) => PRACTICAL_SECTIONS.has(l.section))) {
    const compareIdx = base
      .map((l, i) => (l.cluster === 'comparisons' ? i : -1))
      .filter((i) => i >= 0);
    if (compareIdx.length > 1) {
      base = base.filter((_, i) => i !== compareIdx[compareIdx.length - 1]);
    }
  }
  return [...base, ...fresh.map((l) => ({
    cluster: l.cluster,
    slug: l.slug,
    title: l.title,
    href: l.href,
    score: 0,
    curated: true,
  }))];
}
