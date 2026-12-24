// Tag synonym merges (owner-approved 24 Dec 2026, decisions workstream §1).
//
// WordPress still carries both terms; this map is the single source of truth
// that makes the site behave as if they were merged, everywhere a tag can
// surface: SSG tag archives + tag index, sitemap, llms/catalog, article
// "Filed under" links, the React tag archive/list, and post-by-tag queries
// (canonical + merged-away ids are queried together, so the canonical
// archive lists the union). Merged-away archives are not generated and
// their URLs 301 to the canonical tag (public/_redirects static block +
// public/.htaccess). If the terms are ever merged in WordPress itself,
// delete the pair here and the 301s become harmless no-ops.
//
// Kept separate on purpose (not synonyms): cortex/cortex-ai, elt/etl,
// lineage/column-lineage; soda/sodacl deferred to GSC evidence.
export const TAG_MERGES = {
  agents: 'agent',
  'change-data-capture': 'cdc',
  'data-engineering-2': 'data-engineering',
  optimization: 'cost-optimisation',
};

// Display name for the canonical archive. cdc keeps the spelled-out form
// for the long-tail query; data-engineering's WP name is the raw slug.
export const CANONICAL_TAG_NAMES = {
  agent: 'agent',
  cdc: 'CDC (Change Data Capture)',
  'data-engineering': 'Data Engineering',
  'cost-optimisation': 'Cost Optimisation',
};

const norm = (slug) => String(slug || '').trim().toLowerCase();

export function canonicalTagSlug(slug) {
  const s = norm(slug);
  return TAG_MERGES[s] || s;
}

export function isMergedAwayTagSlug(slug) {
  return Object.hasOwn(TAG_MERGES, norm(slug));
}

// Every slug whose articles belong on the canonical archive (canonical first).
export function tagSlugsForCanonical(slug) {
  const canonical = canonicalTagSlug(slug);
  return [canonical, ...Object.keys(TAG_MERGES).filter((loser) => TAG_MERGES[loser] === canonical)];
}

export function canonicalTagName(slug, fallback = '') {
  return CANONICAL_TAG_NAMES[canonicalTagSlug(slug)] || fallback;
}

// Collapse a [{id, name, slug, count?}] list onto canonical tags: merged-away
// entries fold into their canonical (counts summed), duplicates removed.
// A canonical entry keeps its own id; a loser-only entry is re-slugged.
export function canonicalizeTags(tags) {
  const bySlug = new Map();
  for (const tag of tags || []) {
    if (!tag?.slug) continue;
    const slug = canonicalTagSlug(tag.slug);
    const existing = bySlug.get(slug);
    if (!existing) {
      bySlug.set(slug, {
        ...tag,
        slug,
        name: canonicalTagName(slug, tag.name),
      });
    } else {
      if (norm(tag.slug) === slug) existing.id = tag.id;
      if (typeof existing.count === 'number' || typeof tag.count === 'number') {
        existing.count = (existing.count || 0) + (tag.count || 0);
      }
    }
  }
  return [...bySlug.values()];
}
