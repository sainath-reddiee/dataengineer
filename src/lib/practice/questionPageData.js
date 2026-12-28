// Shared question-page data helpers for the static generator
// (scripts/lib/communityPages.js, plain Node — no @/ alias) and React
// (src/pages/PracticeQuestionPage.jsx). One source for the context strip,
// meta description, explanation structure, reference labels and schema so
// the SSG shell and the rendered page carry identical content
// (28 Dec 2026 practice indexing fix: the question page is the sole home
// of its answer/explanation/references; topic/track pages link, never
// republish).

export const SITE_URL = 'https://dataengineerhub.blog';

// The 4 question slugs that exactly equal a glossary term slug: link the
// definition with an intent label so test-intent and define-intent pages
// differentiate instead of cannibalising. No tag-based auto-linking.
export const GLOSSARY_COLLISION_SLUGS = new Set([
  'zero-copy-clone',
  'query-acceleration-service',
  'row-access-policy',
  'search-optimization-service',
]);

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** "Question 3 of 22 in this topic" position within the topic bank order. */
export function questionPosition(topicQuestions, question) {
  const list = (topicQuestions || []).filter((q) => q && q.slug);
  const i = list.findIndex((q) => q.slug === question?.slug);
  return i === -1 ? null : { index: i + 1, total: list.length };
}

/**
 * One-line context strip from existing data only (~30 words):
 * track (+ exam code) · topic + description · difficulty · position ·
 * topic weight. Certification tracks weight against the exam blueprint;
 * skill drills against the drill.
 */
export function questionContextLine(meta, topic, question, position) {
  const parts = [
    // Skill-drill examCode is the literal placeholder "PRACTICE" — only
    // certification tracks carry a real exam code worth showing.
    `${meta.title}${meta.kind === 'certification' && meta.examCode ? ` (${meta.examCode})` : ''}`,
    topic?.name ? `${topic.name}${topic.description ? ` — ${topic.description.replace(/\.$/, '')}` : ''}` : null,
    question.difficulty ? `${cap(question.difficulty)} difficulty` : null,
    position ? `Question ${position.index} of ${position.total} in this topic` : null,
    topic?.weight
      ? `Topic weight ${topic.weight}% of ${meta.kind === 'skill-drill' ? 'this drill' : 'the exam blueprint'}`
      : null,
  ].filter(Boolean);
  return parts.join(' · ');
}

/**
 * Meta description: topic · difficulty · stem excerpt + what the page
 * holds. Unique via the stem, no answer spoiler, suffix varies with real
 * data (references present or not) instead of identical boilerplate.
 */
export function questionMetaDescription(meta, topic, question) {
  const tail = `Answer, explanation${question.references?.length ? ' + official references' : ''} inside.`;
  let head = [topic?.name, question.difficulty ? `${cap(question.difficulty)} ${meta.shortTitle} practice question` : `${meta.shortTitle} practice question`]
    .filter(Boolean)
    .join(' · ');
  // Keep the whole description inside the SSG 155-char truncation with a
  // stem excerpt long enough to stay unique (27 duplicate descriptions
  // when long topic names starved the excerpt, 28 Dec 2026 build).
  if (155 - head.length - tail.length - 4 < 55) {
    head = question.difficulty ? `${cap(question.difficulty)} ${meta.shortTitle} practice question` : `${meta.shortTitle} practice question`;
  }
  const budget = 155 - head.length - tail.length - 4;
  let stem = String(question.stem || '').replace(/\s+/g, ' ').trim();
  if (stem.length > budget) stem = `${stem.slice(0, Math.max(0, budget - 1)).trimEnd()}…`;
  return `${head}: ${stem} ${tail}`;
}

/**
 * Split an explanation into renderable segments, preserving the structure
 * authors already wrote: paragraphs, and "**Why this is right.**" /
 * "**Why “…” is wrong:**" lead-ins become subheads. Returns
 * [{ heading: string|null, paragraphs: [string] }]. The first segment has
 * heading null when no marker opens the explanation (caller labels it
 * "Explanation"). No per-distractor text is invented for questions
 * without markers.
 */
export function explanationSegments(explanation) {
  const paragraphs = String(explanation || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const segments = [];
  let current = { heading: null, paragraphs: [] };
  for (const paragraph of paragraphs) {
    const marker = paragraph.match(/^\*\*(Why[^*]{0,120}?)(?:\.|:)?\*\*\s*/);
    if (marker) {
      if (current.paragraphs.length || current.heading) segments.push(current);
      const raw = marker[1].trim();
      const heading = /^why this is (right|correct)$/i.test(raw)
        ? 'Why this is right'
        : /is wrong$/i.test(raw)
          ? 'Why the others are wrong'
          : cap(raw);
      current = { heading, paragraphs: [] };
      const rest = paragraph.slice(marker[0].length).trim();
      if (rest) current.paragraphs.push(rest);
    } else {
      current.paragraphs.push(paragraph);
    }
  }
  if (current.paragraphs.length || current.heading) segments.push(current);
  return segments;
}

/**
 * Label a stored reference URL for display. Internal references become
 * "On this site: Article — {slug title}" and link same-tab; external
 * references are the official docs the bank was validated against.
 */
export function referenceLabel(url, humanize) {
  try {
    const u = new URL(url);
    if (u.hostname === 'dataengineerhub.blog' || u.hostname === 'www.dataengineerhub.blog') {
      const parts = u.pathname.split('/').filter(Boolean);
      const section = { articles: 'Article', concepts: 'Concept', glossary: 'Glossary', 'how-to': 'How-to', tools: 'Tool', compare: 'Comparison', errors: 'Error guide', reference: 'Reference' }[parts[0]]
        || cap((parts[0] || 'page').replace(/-/g, ' '));
      const name = humanize ? humanize(parts[parts.length - 1] || '') : (parts[parts.length - 1] || '').replace(/-/g, ' ');
      return { label: `On this site: ${section} — ${name}`, internal: true, href: u.pathname.endsWith('/') ? u.pathname : `${u.pathname}/` };
    }
    return { label: `Official docs: ${u.hostname.replace(/^www\./, '')}`, internal: false, href: url };
  } catch {
    return { label: String(url), internal: false, href: String(url) };
  }
}

/** 5-level breadcrumb trail matching the visible breadcrumb. */
export function questionBreadcrumbTrail(meta, topic, question, questionName) {
  return [
    { name: 'Home', url: `${SITE_URL}/` },
    { name: 'Practice Tests', url: `${SITE_URL}/practice/` },
    { name: meta.shortTitle, url: `${SITE_URL}/practice/${meta.slug}/` },
    ...(topic ? [{ name: topic.name, url: `${SITE_URL}/practice/${meta.slug}/topics/${topic.slug}/` }] : []),
    { name: questionName, url: `${SITE_URL}/practice/${meta.slug}/q/${question.slug}/` },
  ];
}

/**
 * Honest schema for a question page: LearningResource + BreadcrumbList,
 * matching visible content only. No Question/QAPage (Google requires
 * user-submitted answers), no Quiz/Flashcard (these are MCQs), no FAQPage.
 */
export function questionSchema(meta, topic, question, title, description) {
  return {
    '@context': 'https://schema.org',
    '@type': 'LearningResource',
    name: title,
    description,
    url: `${SITE_URL}/practice/${meta.slug}/q/${question.slug}/`,
    inLanguage: 'en',
    isAccessibleForFree: true,
    learningResourceType: 'Practice question',
    educationalLevel: question.difficulty,
    ...(topic ? { about: { '@type': 'Thing', name: topic.name } } : {}),
    isPartOf: {
      '@type': 'Quiz',
      name: meta.title,
      url: `${SITE_URL}/practice/${meta.slug}/`,
    },
    provider: {
      '@type': 'Organization',
      name: 'DataEngineer Hub',
      url: SITE_URL,
    },
  };
}

export function breadcrumbListSchema(trail) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((crumb, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };
}
