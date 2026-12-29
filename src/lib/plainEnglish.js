// plainEnglish.js — shared normaliser for the Technical Dictionary.
// Canonical term schema (content source: technical-dictionary-terms.json, synced
// into src/data/plainEnglish.json by scripts/syncPlainEnglish.js):
//   { slug, title, shelf, tldr, analogy, howItWorks, deExample,
//     confusion, goDeeper }
// Legacy sample fields (term/category/oneLiner/inRealLife/notThis/
// crosslinks/tryIt) are accepted so the section never breaks mid-sync.
// Pure functions only: imported by React, the SSG generator and the
// sitemap/search/llms generators alike.

export const TECHNICAL_DICTIONARY_SHELVES = [
  { id: 'ai-agents', name: 'AI & agents', blurb: 'The words AI tools throw at you, translated.' },
  { id: 'web-apis', name: 'Web & APIs', blurb: 'How software talks to other software.' },
  { id: 'code-craft', name: 'Code & craft', blurb: 'How programmers think about the work itself.' },
  { id: 'git-shipping', name: 'Git & shipping', blurb: 'Saving work, sharing it, and putting it live.' },
  { id: 'cloud-infra', name: 'Cloud & computers', blurb: 'Where programs actually live and run.' },
  { id: 'data-formats', name: 'Data & files', blurb: 'Shapes data takes, and keeping it safe.' },
  { id: 'pipelines-ingestion', name: 'Pipelines & ingestion', blurb: 'Getting data in, reliably, again and again.' },
  { id: 'warehouse-modeling', name: 'Warehouse & modeling', blurb: 'Where data lives and how tables are shaped.' },
  { id: 'sql-query', name: 'SQL & querying', blurb: 'Asking tables questions, precisely.' },
  { id: 'streaming-spark-dbt', name: 'Streaming, Spark & dbt', blurb: 'Live events, big compute, and transforms as code.' },
  { id: 'quality-governance-orchestration', name: 'Quality, governance & orchestration', blurb: 'Trusting data, controlling it, and running it on time.' },
  { id: 'snowflake-dbt-airflow', name: 'Snowflake, dbt & Airflow', blurb: 'The named tools, in plain words.' },
  { id: 'aws-bi', name: 'AWS & BI', blurb: 'Cloud services and the numbers businesses watch.' },
  { id: 'llm-apps-evals-mlops', name: 'LLM apps, evals & MLOps', blurb: 'Building with models, proving they work, keeping them honest.' },
  { id: 'work-meetings', name: 'Work & meetings', blurb: 'The words meetings and change reviews throw at you, translated.' },
];

// Cream-cute card pastels (design A), cycled by position on the shelf.
export const TECHNICAL_DICTIONARY_PASTELS = ['#ffe3c2', '#d9efe8', '#fde8d7', '#e6def7', '#dcecfb', '#ffe9ec'];

// A-real hero (WebP) + editorial diagram slots. A term may override either
// via `illustration` / `diagram`; explicit `diagram: null` means NO diagram
// (11 principle/property terms dropped theirs 28 Dec 2026 — hero+copy carry
// the page) and must not resurrect the default SVG.
const artFor = (slug) => (slug ? {
  illustration: `/technical-dictionary/${slug}-hero-real-v1-1200.webp`,
  diagram: `/technical-dictionary/${slug}-diagram.svg`,
} : {});

const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
// Body fields may arrive as a string or an array of paragraphs/bullets.
const body = (v) => {
  if (Array.isArray(v)) {
    const items = v.map(text).filter(Boolean);
    return items.length ? items : null;
  }
  return text(v);
};

function normaliseGoDeeper(raw) {
  const out = [];
  const push = (label, href, kind) => {
    if (href) out.push({ label: label || 'Go deeper', href, kind: kind || 'link' });
  };
  const fromSlug = (kind, slug, label) => {
    if (!slug) return;
    const base = { glossary: '/glossary/', concept: '/concepts/', concepts: '/concepts/', article: '/articles/', tool: '/tools/' }[kind];
    push(label || ({ glossary: 'Precise definition in the Glossary', concept: 'The production decision in Concepts', concepts: 'The production decision in Concepts', guide: 'Step-by-step how-to guide', tool: 'Try the free tool on Stackpile', skill: 'Run it with your agent (skill)' }[kind] || 'Go deeper'),
      slug.startsWith('/') || /^https?:/.test(slug) ? slug : (base ? base + slug : slug), kind);
  };
  const gd = raw.goDeeper ?? raw.crosslinks;
  if (typeof gd === 'string') push('Go deeper', gd);
  else if (Array.isArray(gd)) {
    for (const item of gd) {
      if (typeof item === 'string') push('Go deeper', item);
      else if (item && typeof item === 'object') {
        if (item.href || item.url) push(item.label || item.title, item.href || item.url, item.kind);
        else if (item.slug) fromSlug(item.kind || 'glossary', item.slug, item.label || item.title);
      }
    }
  } else if (gd && typeof gd === 'object') {
    for (const [kind, slug] of Object.entries(gd)) {
      if (typeof slug === 'string') fromSlug(kind, slug);
    }
  }
  return out;
}


// Phase 2 perf (28 Dec 2026): v2 ladder — 400w hub thumb + proportionally
// re-encoded 640/960w; 1200w stays v1 (og:image + retina hero). Derived here
// (single source React+SSG) so stored JSON srcset cannot drift.
function illustrationSrcSetFor(illustration, stored) {
  const m = illustration && illustration.match(/^(\/technical-dictionary\/[a-z0-9-]+-hero-real-)v1-1200(\.webp)$/);
  if (!m) return stored;
  return `${m[1]}v2-400${m[2]} 400w, ${m[1]}v2-640${m[2]} 640w, ${m[1]}v2-960${m[2]} 960w, ${m[1]}v1-1200${m[2]} 1200w`;
}

export function normaliseTechnicalDictionaryTerm(raw = {}) {
  const slug = text(raw.slug) || '';
  const tldr = body(raw.tldr ?? raw.oneLiner);
  const analogy = body(raw.analogy);
  const hasContent = Boolean(tldr && analogy);
  const status = text(raw.status) || (hasContent ? 'published' : 'planned');
  const art = artFor(slug);
  return {
    slug,
    title: text(raw.title ?? raw.term) || slug,
    shelf: text(raw.shelf ?? raw.category) || 'code-craft',
    status,
    live: (status === 'published' || status === 'sample') && hasContent,
    aliases: Array.isArray(raw.aliases) ? raw.aliases.filter(Boolean) : [],
    fullForm: text(raw.fullForm ?? raw.expansion),
    pronunciation: text(raw.pronunciation ?? raw.sayIt),
    tldr,
    analogy,
    howItWorks: body(raw.howItWorks),
    deExample: body(raw.deExample ?? raw.inRealLife),
    confusion: body(raw.confusion ?? raw.notThis),
    tryIt: body(raw.tryIt),
    goDeeper: normaliseGoDeeper(raw),
    related: Array.isArray(raw.related) ? raw.related.filter(Boolean) : [],
    illustration: text(raw.illustration ?? raw.heroImage) || art.illustration || null,
    illustrationSrcSet: illustrationSrcSetFor(text(raw.illustration ?? raw.heroImage) || art.illustration || null, text(raw.illustrationSrcSet)),
    illustrationAlt: text(raw.illustrationAlt),
    illustrativeScenario: raw.illustrativeScenario === true,
    diagram: ('diagram' in raw || 'diagramImage' in raw)
      ? text(raw.diagram ?? raw.diagramImage)
      : (art.diagram || null),
    diagramCaption: text(raw.diagramCaption),
  };
}

/** Accepts { shelves, terms }, { terms } or a bare term array. */
export function normaliseTechnicalDictionaryData(raw = {}) {
  const rawTerms = Array.isArray(raw) ? raw : (raw.terms || []);
  const shelves = (!Array.isArray(raw) && Array.isArray(raw.shelves) && raw.shelves.length)
    ? raw.shelves : TECHNICAL_DICTIONARY_SHELVES;
  const terms = rawTerms.map(normaliseTechnicalDictionaryTerm).filter((t) => t.slug);
  return { shelves, terms, liveTerms: terms.filter((t) => t.live) };
}

export const technicalDictionaryShelfName = (shelves, id) =>
  shelves.find((s) => s.id === id)?.name || id;

/** Flatten a body field (string | string[]) to plain text for meta/search. */
export const technicalDictionaryText = (v) =>
  Array.isArray(v) ? v.join(' ') : (v || '');

// Per-term social card image (og:image / twitter:image). Only the verified
// A-real hero set qualifies: <slug>-hero-real-v1-{640,960,1200}.webp, all
// 1200x800 at the 1200w size (rollout census, 28 Dec 2026). Anything else
// (the default <slug>-hero.svg slot, a missing/custom illustration) returns
// null so callers fall back to the generic site og-image instead of
// pointing scrapers at an SVG or an image of unknown dimensions.
// Returns a site-absolute path; callers prefix their origin
// (SITE_CONFIG.url in React, SITE_ORIGIN in the SSG generator).
export function technicalDictionaryOgImage(term) {
  if (!term) return null;
  const src = text(term.illustration);
  const m = src && src.match(/^(\/technical-dictionary\/[a-z0-9-]+-hero-real-v1-)(?:640|960|1200)(\.webp)$/);
  if (!m) return null;
  return {
    path: `${m[1]}1200${m[2]}`,
    width: 1200,
    height: 800,
    alt: text(term.illustrationAlt) || `Illustration for ${term.title || term.slug}`,
  };
}

// Hub social card: the Pipeline hero. Pipeline is the dictionary's flagship
// data-engineering word (batch-0 QA'd), its water-treatment flow reads
// left-to-right and survives the 1.91:1 card crop, and it is not tied to a
// vendor/tool shelf. Resolved through the term list so the alt text stays
// single-sourced from plainEnglish.json; null (generic fallback) if the
// term or its hero ever disappears.
export const TECHNICAL_DICTIONARY_HUB_OG_SLUG = 'pipeline';
export function technicalDictionaryHubOgImage(terms = []) {
  return technicalDictionaryOgImage(
    terms.find((t) => t.slug === TECHNICAL_DICTIONARY_HUB_OG_SLUG));
}
