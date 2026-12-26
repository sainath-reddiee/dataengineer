// src/data/scrolly/index.js — scrollytelling registry (metadata ONLY).
// Opt-in list + kill switch (owner non-blocking contract, 24 Dec 2026).
// Tiers (docs/storytelling-system.md): 'flagship' = Tier 3, 4+ chapters,
// homepage strip + article signpost; 'mini' = Tier 2, 2-3 chapters,
// in-article only. Tier 1 is automatic ambient motion, never registered.
// Metadata only: this file is statically imported by ArticlePage, so every
// byte ships on every article (motion budget). Story data loads lazily via
// ScrollyGate, only near the viewport. verifyScrolly hard-fails if story
// data creeps in here. SCROLLY_ENABLED=false reverts all stories to plain
// articles; stories are additive to the prose, never a replacement.

export const SCROLLY_ENABLED = true;

export const SCROLLY_STORIES = [
  {
    slug: 'grain-and-join-fanout-sql-duplicate-rows-metrics',
    tier: 'flagship',
    title: 'Three orders, six rows, one lying total',
    // Inserted after this exact heading; renamed/missing = plain article.
    anchorHeading: 'A worked example, with the arithmetic shown',
    chapterCount: 5,
    // Homepage strip fields (flagship only; mini entries omit them).
    kicker: 'Interactive chapters · SQL & data modeling',
    standfirst:
      'Three orders joined to shipments, step by step — watch SUM invent revenue that was never there, and check the arithmetic as you scroll.',
    href: '/articles/grain-and-join-fanout-sql-duplicate-rows-metrics/#a-worked-example-with-the-arithmetic-shown',
  },
  {
    slug: 'sql-window-frames-rows-range-groups-exclude',
    tier: 'mini',
    title: 'Same four orders, two running totals',
    anchorHeading: 'A worked example with ties',
    chapterCount: 3,
  },
];

export function getScrollyMeta(slug) {
  if (!SCROLLY_ENABLED || !slug) return null;
  const meta = SCROLLY_STORIES.find((story) => story.slug === slug) || null;
  if (!meta) return null;
  // Tier contract, enforced by degradation: a mini outside 2-3 chapters
  // is an authoring error and publishes as a plain article, never blocks.
  if (meta.tier === 'mini' && (meta.chapterCount < 2 || meta.chapterCount > 3)) return null;
  return meta;
}

// Homepage strip: flagship only, never a mini, never a slug already on
// the front page (lead/ledger). Null when the kill switch is off.
export function selectHomepageStory(excludeSlugs = []) {
  if (!SCROLLY_ENABLED) return null;
  const excluded = new Set(excludeSlugs.filter(Boolean));
  return (
    SCROLLY_STORIES.find(
      (story) =>
        story.tier !== 'mini' &&
        story.kicker && story.standfirst && story.href && !excluded.has(story.slug)
    ) || null
  );
}

export default SCROLLY_STORIES;
