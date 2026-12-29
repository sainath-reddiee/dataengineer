// Seam between Design A practice hub and question-bank loading.
// Bank split landed 29 Dec 2026: getAllQuizMeta reads the meta manifest;
// hub renders from track metas only and must not depend on the full bank.
export { getAllQuizMeta } from '@/data/practice/manifest';
// Census-verified 28 Dec 2026 (15 tracks / 73 topics / 1,995 questions).
// Guard in scripts/verifyHubsDesignA.mjs asserts these against the JSON bank.
export const PRACTICE_TOTALS = { tracks: 15, topics: 73, questions: 1995 };
