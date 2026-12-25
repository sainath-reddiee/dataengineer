// src/data/scrolly/index.js — Phase 3 scrollytelling registry (metadata ONLY).
//
// Owner non-blocking contract (24 Dec 2026): storytelling is opt-in per
// article. This registry is the opt-in list and the kill switch. It must
// stay metadata-only (slug, title, anchor heading, chapter count, plus
// the homepage strip's kicker/standfirst/href) so that
// importing it from ArticlePage costs a few hundred bytes and never pulls
// story content or the engine into a non-flagship article. Story JSON is
// loaded lazily, only for the flagship route, only when the story is about
// to enter the viewport (see ScrollyGate in src/pages/ArticlePage.jsx).
// scripts/verifyScrolly.mjs hard-fails if story data creeps in here.
//
// Kill switch: SCROLLY_ENABLED = false reverts every flagship article to a
// plain article (SSG injects nothing, React loads nothing). No content is
// lost: the story is additive to the article prose, never a replacement.

export const SCROLLY_ENABLED = true;

export const SCROLLY_STORIES = [
  {
    slug: 'grain-and-join-fanout-sql-duplicate-rows-metrics',
    title: 'Three orders, six rows, one lying total',
    // The static story is inserted immediately after this heading in the
    // article HTML. If the heading is renamed/missing, SSG and React both
    // degrade to the plain article and the validator warns.
    anchorHeading: 'A worked example, with the arithmetic shown',
    chapterCount: 5,
    // Homepage story strip (React HomePage + SSG generateHomepageEnhancement
    // both read these; the strip hides when SCROLLY_ENABLED is false or
    // when this slug already occupies the lead/ledger). href deep-links
    // to the anchor heading the story sits under — id verified in the
    // built article HTML.
    kicker: 'Interactive story · SQL & data modeling',
    standfirst:
      'Three orders joined to shipments, step by step — watch SUM invent revenue that was never there, and check the arithmetic as you scroll.',
    href: '/articles/grain-and-join-fanout-sql-duplicate-rows-metrics/#a-worked-example-with-the-arithmetic-shown',
  },
];

export function getScrollyMeta(slug) {
  if (!SCROLLY_ENABLED || !slug) return null;
  return SCROLLY_STORIES.find((story) => story.slug === slug) || null;
}

// Homepage strip pick: first registered story carrying strip metadata
// whose slug is not already on the front page (lead/ledger), so a title
// never appears twice. Null when the kill switch is off.
export function selectHomepageStory(excludeSlugs = []) {
  if (!SCROLLY_ENABLED) return null;
  const excluded = new Set(excludeSlugs.filter(Boolean));
  return (
    SCROLLY_STORIES.find(
      (story) => story.kicker && story.standfirst && story.href && !excluded.has(story.slug)
    ) || null
  );
}

export default SCROLLY_STORIES;
