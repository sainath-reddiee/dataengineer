// src/data/practice/index.js
// Practice registry entry point. Synchronous manifest only (metadata +
// generated stats); the question bank lazy-loads per track through
// ./loadTrack.js. Importing this file must never download questions —
// that was the pre-29-Dec behaviour that put all 1,995 questions
// (~1.07 MB gzip) on every practice page, hub included.

export {
  QUIZ_SLUGS,
  isKnownQuiz,
  getQuizMeta,
  getTrackStats,
  getAllQuizMeta,
} from './manifest';
