// src/data/practice/loadTrack.js
// Lazy per-track question-bank loader. Each track's topics.json +
// questions.json is its own hashed chunk (25–93 KB gzip vs ~1.07 MB for
// the whole bank), downloaded only when a page actually needs that track:
// quiz start, mock start/resume, topic list, or a single question page.
// Chunks are immutable-cached (/assets/* in public/_headers), so repeat
// visits and cross-page navigation within a track pay ~0 bank bytes.
//
// import.meta.glob with lazy loaders is what makes Vite emit one chunk
// per track file; do not replace with static imports.

import { getQuizMeta, isKnownQuiz } from './manifest';

const topicLoaders = import.meta.glob('./*/topics.json');
const questionLoaders = import.meta.glob('./*/questions.json');

const cache = new Map(); // slug -> Promise<quiz>

/**
 * Load one track: { meta, topics, questions } — same shape the old
 * synchronous registry returned. Resolves null for an unknown slug.
 * A failed chunk fetch evicts the cache entry so retry can succeed
 * (offline blip / stale deploy must not poison the session).
 */
export function loadQuiz(slug) {
  if (!isKnownQuiz(slug)) return Promise.resolve(null);
  if (!cache.has(slug)) {
    const loadTopics = topicLoaders[`./${slug}/topics.json`];
    const loadQuestions = questionLoaders[`./${slug}/questions.json`];
    const promise = Promise.all([loadTopics(), loadQuestions()]).then(
      ([topicsMod, questionsMod]) => ({
        meta: getQuizMeta(slug),
        topics: topicsMod.default || topicsMod,
        questions: questionsMod.default || questionsMod,
      }),
    );
    promise.catch(() => {
      if (cache.get(slug) === promise) cache.delete(slug);
    });
    cache.set(slug, promise);
  }
  return cache.get(slug);
}

/** Warm a track's chunk on hover/focus intent; never throws. */
export function prefetchQuiz(slug) {
  if (isKnownQuiz(slug)) loadQuiz(slug).catch(() => {});
}

/** Pure helpers over an already-loaded quiz (no fetching). */
export function findQuestion(quiz, questionSlug) {
  return quiz?.questions.find((q) => q.slug === questionSlug) || null;
}

export function findTopic(quiz, topicSlug) {
  return quiz?.topics.find((t) => t.slug === topicSlug) || null;
}

export function questionsForTopic(quiz, topicSlug) {
  return quiz ? quiz.questions.filter((q) => q.topicSlug === topicSlug) : [];
}
