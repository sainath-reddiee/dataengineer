// src/data/scrolly/index.js — Phase 3 scrollytelling registry (metadata ONLY).
//
// Owner non-blocking contract (24 Dec 2026): storytelling is opt-in per
// article. This registry is the opt-in list and the kill switch. It must
// stay metadata-only (slug, title, anchor heading, chapter count) so that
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
  },
];

export function getScrollyMeta(slug) {
  if (!SCROLLY_ENABLED || !slug) return null;
  return SCROLLY_STORIES.find((story) => story.slug === slug) || null;
}

export default SCROLLY_STORIES;
