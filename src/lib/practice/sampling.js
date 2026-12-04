// src/lib/practice/sampling.js
// Pure sampling helpers shared by the quiz hook, mock exams and the Node
// verifiers (no React import, so scripts can load this file directly).

/**
 * Fisher-Yates unbiased shuffle. Returns a new array; does not mutate input.
 * Replaces `arr.sort(() => Math.random() - 0.5)` which is biased and unstable.
 */
export function shuffle(input) {
  const arr = [...(input || [])];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Domain-weighted sample of questions for exam mode v2.
 * Given a pool of questions, an array of topics with `weight` (percent), and a
 * target total count, returns a shuffled list whose per-topic counts mirror the
 * official domain weights. Falls back to uniform sampling for any shortfall.
 *
 * @param {Array} pool           Full question pool.
 * @param {Array} topics         topics.json entries with `slug` and `weight`.
 * @param {number} total         Target number of questions.
 * @returns {Array}              Sampled, shuffled questions.
 */
export function sampleDomainWeighted(pool, topics, total) {
  if (!pool?.length || !total) return [];
  const weightSum = (topics || []).reduce((s, t) => s + (t.weight || 0), 0) || 100;
  const byTopic = {};
  for (const q of pool) {
    (byTopic[q.topicSlug] ||= []).push(q);
  }
  const picked = [];
  const used = new Set();
  // Quotas follow the weights, but every weighted domain that has questions
  // gets at least one when the exam is long enough, so small exams never skip a
  // domain through rounding. Overflow is taken back from the largest quotas.
  const quotas = (topics || []).map((t) => Math.round(((t.weight || 0) / weightSum) * total));
  const covered = (topics || []).map((t, i) => (t.weight > 0 && (byTopic[t.slug] || []).length > 0 ? i : -1)).filter((i) => i >= 0);
  if (total >= covered.length) {
    for (const i of covered) quotas[i] = Math.max(quotas[i], 1);
    let excess = quotas.reduce((a, b) => a + b, 0) - total;
    while (excess > 0) {
      let max = 0;
      for (let i = 1; i < quotas.length; i += 1) if (quotas[i] > quotas[max]) max = i;
      if (quotas[max] <= 1) break;
      quotas[max] -= 1;
      excess -= 1;
    }
  }
  for (const [i, t] of (topics || []).entries()) {
    const bucket = shuffle(byTopic[t.slug] || []);
    const quota = quotas[i];
    for (const q of bucket.slice(0, quota)) {
      picked.push(q);
      used.add(q.id);
    }
  }
  // Backfill shortfall from the full pool (e.g. when rounding leaves a gap).
  if (picked.length < total) {
    const rest = shuffle(pool.filter((q) => !used.has(q.id)));
    for (const q of rest) {
      if (picked.length >= total) break;
      picked.push(q);
    }
  }
  return shuffle(picked).slice(0, total);
}
