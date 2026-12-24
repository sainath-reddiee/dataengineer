// One mapping from a related-link entry to its URL + label, shared by the
// interview bank/drill, practice topic/question pages and (via the same
// shapes in JSON) the static generator. Entries: {slug, title?} per type.
export const RELATED_TYPES = {
  interviewUnit: { label: 'Say it in the interview', href: (slug) => slug },
  article: { label: 'Article', href: (slug) => `/articles/${slug}/` },
  glossary: { label: 'Glossary', href: (slug) => `/glossary/${slug}/` },
  howto: { label: 'How-to', href: (slug) => `/how-to/${slug}/` },
  tool: { label: 'Tool', href: (slug) => `/tools/${slug}/` },
  practice: { label: 'Practice', href: (slug) => `/practice/${slug}/` },
  track: { label: 'Interview track', href: (slug) => `/interview-prep/${slug}/` },
};

const titleize = (slug) => String(slug).replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** related: {article?, glossary?, howto?, tool?, practice?} -> link list. */
export function relatedLinkList(related) {
  if (!related) return [];
  return Object.keys(RELATED_TYPES)
    .filter((type) => related[type]?.slug)
    .map((type) => ({
      type,
      typeLabel: RELATED_TYPES[type].label,
      href: RELATED_TYPES[type].href(related[type].slug),
      title: related[type].title || titleize(related[type].slug),
    }));
}

/** Practice topic -> related object (relatedArticles[0] + related{...}). */
export function topicRelated(topic) {
  if (!topic) return null;
  const related = { ...(topic.related || {}) };
  const unit = (topic.interviewUnits || [])[0];
  if (unit) {
    related.interviewUnit = {
      slug: `/interview-prep/${unit.track}/#${unit.unitAnchor}`,
      title: unit.adjacent ? `${unit.title} (nearest unit — no dedicated track)` : unit.title,
    };
  }
  const first = (topic.relatedArticles || [])[0];
  if (first && !related.article) {
    related.article = typeof first === 'string' ? { slug: first } : first;
  }
  return related;
}
