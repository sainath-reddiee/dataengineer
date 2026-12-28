// homeData.js — Homepage Option A (editorial front page) data wiring.
// Option A data wiring, 19 Dec 2026.
// Pure helpers only: no imports, no hard-coded counts. Counts come from
// (a) WordPress totalPosts at runtime (articles) and (b) the build-time
// generated manifest src/data/homeCounts.json (reference sections + tools),
// produced by scripts/generate-home-counts.mjs. See NOTES.md alongside.

export const WEEKLY_TAG_SLUG = 'data-stack-weekly';

// Reference-library sections in mock order. Counts are NOT stored here;
// they are merged in from the generated manifest by referenceSections().
export const REFERENCE_SECTION_META = [
  { id: 'concepts', name: 'Concepts', path: '/concepts',
    blurb: 'The production atlas: every concept in the order it bites, each opening its deepest page.' },
  { id: 'how-to', name: 'How-to guides', path: '/how-to',
    blurb: 'Step-by-step tasks with the exact syntax and the traps that follow it.' },
  { id: 'glossary', name: 'Glossary', path: '/glossary',
    blurb: 'Data engineering terms defined plainly, with where each one actually matters.' },
  { id: 'technical-dictionary', name: 'Technical Dictionary', path: '/technical-dictionary',
    blurb: 'Tech words explained like a friend would — analogy first, jargon last.' },
  { id: 'comparisons', name: 'Comparisons', path: '/compare',
    blurb: 'Tool against tool, pattern against pattern — with a verdict, not a feature dump.' },
  { id: 'errors', name: 'Error guides', path: '/errors',
    blurb: 'What an error message means, why it fired, and the fix that holds.' },
  { id: 'reference', name: 'Reference', path: '/reference',
    blurb: 'Syntax, limits and behaviour tables you can check in seconds.' },
  { id: 'cheatsheets', name: 'Cheatsheets', path: '/cheatsheets',
    blurb: 'One page per topic: the commands and patterns worth keeping open.' },
];

// The four tools shown on the front page (Option A mock). Curated slugs,
// resolved against the real catalog at manifest-generation time and
// backfilled from featured tools if a slug ever disappears — the homepage
// itself never imports the full toolsCatalog (bundle; see NOTES.md).
export const HOME_TOOL_SLUGS = [
  'sql-in-list-builder',
  'snowflake-copy-into-generator',
  'airflow-dag-generator',
  'dbt-tests-generator',
];

const fmt = new Intl.NumberFormat('en-US');
export const formatCount = (n) => fmt.format(Number(n) || 0);

/** Merge generated counts into section meta; total is derived, never stored. */
export function referenceSections(counts) {
  const sections = REFERENCE_SECTION_META.map((meta) => ({
    ...meta,
    count: Number(counts?.reference?.[meta.id]) || 0,
  }));
  const total = sections.reduce((sum, s) => sum + s.count, 0);
  return { sections, total };
}

/**
 * Article count for "Browse all N articles".
 * Live WordPress totalPosts (X-WP-Total, published posts) wins; before it
 * loads / on error, fall back to the generated catalog count — never a
 * hand-maintained stale constant.
 */
export function articleCount(totalPosts, counts) {
  const manifest = Number(counts?.articles) || 0;
  if (manifest > 0) return manifest;
  return Number(totalPosts) || 0;
}

export function isWeeklyPost(post) {
  if (!post?.slug) return false;
  if (post.slug.startsWith(`${WEEKLY_TAG_SLUG}-`)) return true;
  const tags = Array.isArray(post.tags) ? post.tags : [];
  return tags.some((t) => (typeof t === 'string' ? t : t?.slug) === WEEKLY_TAG_SLUG);
}

/** Issue number from title ("Data Stack Weekly #1: …"), else slug, else null. */
export function weeklyIssueNumber(post) {
  const fromTitle = /#(\d+)\b/.exec(post?.title || '');
  if (fromTitle) return Number(fromTitle[1]);
  const fromSlug = new RegExp(`^${WEEKLY_TAG_SLUG}-(\\d+)\\b`).exec(post?.slug || '');
  return fromSlug ? Number(fromSlug[1]) : null;
}

/**
 * Lead + ledger selection with hard dedupe.
 *
 * Input: latest posts, newest first (usePosts({ per_page: 10 }) — fetch 10,
 * not 4: wordpressApi.getPosts filters held-out thin/merged posts AFTER the
 * fetch, so a per_page=4 response can shrink below 4).
 * Weekly issues are removed from lead/ledger (the Weekly strip carries the
 * latest issue; it must not also appear as an article). Duplicates by slug
 * are dropped, first occurrence wins. Lead = first remaining post,
 * ledger = next `ledgerCount` (mock: 3). Every article appears once.
 */
const CAREER_RE = /salary|\bctc\b|in-hand|career|interview|\bgcc\b|job/i;
export function isCareerPost(post) {
  return CAREER_RE.test([post?.slug, post?.title, post?.category].filter(Boolean).join(' '));
}
export function selectFrontPage(posts, { ledgerCount = 3, pin = null, now = new Date() } = {}) {
  const seen = new Set();
  const eligible = [];
  for (const post of posts || []) {
    if (!post?.slug || seen.has(post.slug) || isWeeklyPost(post) || post.slug === '101-data-engineering-concepts-production-edition') continue;
    seen.add(post.slug);
    eligible.push(post);
  }
  const istToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
  const pinned = pin?.slug && pin.pinnedUntil >= istToday
    ? eligible.find((p) => p.slug === pin.slug) : null;
  const lead = pinned || eligible.find((p) => !isCareerPost(p)) || eligible[0] || null;
  const rest = eligible.filter((p) => p !== lead);
  const ledger = [];
  const usedCats = new Set([lead?.category].filter(Boolean));
  let careerUsed = 0;
  for (const pass of [0, 1]) {
    for (const post of rest) {
      if (ledger.length >= ledgerCount || ledger.includes(post)) continue;
      if (isCareerPost(post) && careerUsed >= 1) continue;
      if (pass === 0 && post.category && usedCats.has(post.category)) continue;
      ledger.push(post);
      if (post.category) usedCats.add(post.category);
      if (isCareerPost(post)) careerUsed += 1;
    }
  }
  return { lead, ledger };
}

/**
 * Latest Weekly issue from usePostsByTag('data-stack-weekly', { per_page: 1 }).
 * Returns null when nothing loaded — caller then hides the strip or uses
 * weeklyFromCatalog() on the bundled articles catalog as the seed.
 */
export function selectWeekly(posts, totalPosts) {
  const latest = (posts || []).find((p) => p?.slug) || null;
  if (!latest) return null;
  return {
    post: latest,
    issue: weeklyIssueNumber(latest) ?? (Number(totalPosts) || null),
    href: `/articles/${latest.slug}`,
  };
}

/** Seed/fallback: newest Weekly entry in src/data/pseo/articles.json order. */
export function weeklyFromCatalog(articles) {
  const entry = (articles || [])
    .filter((a) => isWeeklyPost(a))
    .sort((a, b) => (weeklyIssueNumber(b) ?? -1) - (weeklyIssueNumber(a) ?? -1))[0];
  if (!entry) return null;
  return {
    post: entry,
    issue: weeklyIssueNumber(entry),
    href: `/articles/${entry.slug}`,
  };
}

/**
 * Resolve the four home tools against a catalog array (build-time / tests).
 * Curated slugs first, in HOME_TOOL_SLUGS order; missing slugs backfill from
 * featured tools by popularityRank. External entries never qualify.
 */
export function pickHomeTools(catalog, slugs = HOME_TOOL_SLUGS, count = 4) {
  const routed = (catalog || []).filter((t) => t?.slug && !t.external);
  const bySlug = new Map(routed.map((t) => [t.slug, t]));
  const picks = [];
  const seen = new Set();
  for (const slug of slugs) {
    const tool = bySlug.get(slug);
    if (tool && !seen.has(tool.slug)) {
      seen.add(tool.slug);
      picks.push(tool);
    }
  }
  if (picks.length < count) {
    const backfill = routed
      .filter((t) => t.featured && !seen.has(t.slug))
      .sort((a, b) => (a.popularityRank ?? 999) - (b.popularityRank ?? 999));
    for (const tool of backfill) {
      if (picks.length >= count) break;
      seen.add(tool.slug);
      picks.push(tool);
    }
  }
  return picks.slice(0, count).map((tool) => ({
    slug: tool.slug,
    title: tool.title,
    tagline: tool.tagline,
    domain: tool.domain || tool.category || '',
    href: `/tools/${tool.slug}`,
  }));
}
