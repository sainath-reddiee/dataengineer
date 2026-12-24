// src/lib/practice/heatmap.js
// Small-sample honesty for per-topic results: fewer than MIN_JUDGED answered
// questions in a topic is not a diagnosis, however red 0/1 looks.
export const MIN_JUDGED = 4;

export function heatmapRows(topics, breakdown) {
  const rows = topics.map((t) => {
    const b = breakdown[t.slug];
    if (!b || b.total === 0) return { topic: t, state: 'none', correct: 0, total: 0, pct: null, missed: 0 };
    const pct = Math.round((b.correct / b.total) * 100);
    return {
      topic: t,
      state: b.total >= MIN_JUDGED ? 'judged' : 'small',
      correct: b.correct,
      total: b.total,
      pct,
      missed: b.total - b.correct,
    };
  });
  const rank = { judged: 0, small: 1, none: 2 };
  return rows.sort((a, b) =>
    rank[a.state] - rank[b.state] ||
    (a.pct ?? 101) - (b.pct ?? 101) ||
    b.total - a.total);
}

export function showRestudy(row) {
  return (row.state === 'judged' && row.pct < 70) || row.missed >= 2;
}
