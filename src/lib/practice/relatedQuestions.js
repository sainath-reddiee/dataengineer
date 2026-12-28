// Related-question mesh for practice question pages, shared by the static
// generator (scripts/lib/communityPages.js) and React
// (src/pages/PracticeQuestionPage.jsx) so both render identical links.
//
// Design (28 Dec 2026 indexing fix): every question links to its prev/next
// neighbour in topic bank order plus 4 same-topic siblings chosen by fixed
// rotation offsets. Rotation makes indegree from this layer uniform — each
// question is exactly one page's prev, one page's next and one page's
// +7/+13/+21/+29 target (tiny topics fall back to the remaining offsets,
// which still covers every non-neighbour) — so no question is left with the
// single inbound link 50.8% of the bank had before. Same-topic siblings keep
// every link topically relevant; anchors are the questions' own titles.

const OFFSETS = [7, 13, 21, 29, 3, 5, 11, 17, 19, 23, 31, 37, 41, 43];

/**
 * topicQuestions: the topic's questions in bank order.
 * Returns { prev, next, related: [q, q, q, q] } (fewer only if the topic
 * itself has fewer than 7 questions; smallest live topic has 7).
 */
export function questionNeighbours(topicQuestions, question) {
  const list = (topicQuestions || []).filter((q) => q && q.slug);
  const i = list.findIndex((q) => q.slug === question?.slug);
  if (i === -1 || list.length < 2) return { prev: null, next: null, related: [] };
  const n = list.length;
  const prev = list[(i - 1 + n) % n];
  const next = list[(i + 1) % n];
  const taken = new Set([question.slug, prev.slug, next.slug]);
  const related = [];
  for (const offset of OFFSETS) {
    if (related.length >= 4) break;
    const candidate = list[(i + offset) % n];
    if (taken.has(candidate.slug)) continue;
    taken.add(candidate.slug);
    related.push(candidate);
  }
  // Tiny topics: any remaining non-neighbour, in bank order.
  for (const candidate of list) {
    if (related.length >= 4) break;
    if (taken.has(candidate.slug)) continue;
    taken.add(candidate.slug);
    related.push(candidate);
  }
  return { prev, next, related };
}
