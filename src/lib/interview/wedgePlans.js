// Time-boxed entry plans for the wedge interview tracks
// (Snowflake / dbt / SQL / Airflow). Pure functions shared by the React
// track page, the SSG shell (scripts/lib/communityPages.js) and
// scripts/verifyWedgeDrillPlans.js, so all three agree on the order,
// the minute maths and the drill sets.
//
// Honesty rules: a 30/60-minute plan is triage, not coverage — it says so.
// The start-here order is breadth-first (round-robin across blocks, most
// frequently asked first inside each block) so a short session touches
// every checkpoint instead of finishing block one and missing the rest.
// Progress is never stored by the plan itself; the UI derives it from the
// same browser-local unit ticks / drill SRS as the rest of the track.

export const WEDGE_TRACKS = ['snowflake', 'dbt', 'sql', 'airflow'];
export const isWedgeTrack = (id) => WEDGE_TRACKS.includes(id);

const FREQ_SCORE = { 'Asked constantly': 3, Common: 2, 'Senior differentiator': 1 };
const DIFF_BONUS = { Core: 0.3, Intermediate: 0.2, Advanced: 0.1 };

const unitScore = (u) => (FREQ_SCORE[u.frequency] || 0) + (DIFF_BONUS[u.difficulty] || 0);

/**
 * Breadth-first start-here order over a track's units: cycle the blocks,
 * taking the highest-scored remaining unit from each, until exhausted.
 * Returns [{ id, concept, question, blockId, blockTitle, frequency,
 * difficulty }] in suggested order.
 */
export function startHereOrder(track) {
  const queues = (track.blocks || []).map((block) => ({
    block,
    units: [...block.units].sort((a, b) => unitScore(b) - unitScore(a)),
  }));
  const out = [];
  let remaining = queues.reduce((n, q) => n + q.units.length, 0);
  while (remaining > 0) {
    for (const q of queues) {
      const u = q.units.shift();
      if (!u) continue;
      remaining -= 1;
      out.push({
        id: u.id,
        concept: u.concept || u.question,
        question: u.question,
        blockId: q.block.id,
        blockTitle: q.block.title,
        frequency: u.frequency || '',
        difficulty: u.difficulty || '',
      });
    }
  }
  return out;
}

/** Exact-set drill URL: the drill page honours ?units=id,id (in order). */
export const drillSetHref = (trackId, unitIds) =>
  `/interview-prep/drill?stack=${trackId}&units=${unitIds.join(',')}&all=1`;

/**
 * 30- and 60-minute plans. Segments are contiguous and sum exactly to the
 * box; every segment links to real unit anchors, an exact drill set, or
 * the track's first practice set. `practice` is [{slug,label}] from
 * TRACK_META (may be empty).
 */
export function buildTimeBoxPlans(track, practice = []) {
  const order = startHereOrder(track);
  const ids = (n, from = 0) => order.slice(from, from + n).map((u) => u.id);
  const firstPractice = (practice || [])[0];

  const thirty = {
    minutes: 30,
    label: '30-minute triage',
    promise: 'The most-asked unit from every checkpoint, said out loud once, then drilled closed-book. Triage before a screen — not the whole track.',
    segments: [
      {
        from: 0, to: 8, title: 'Scan the say-first lines',
        detail: 'One minute each, out loud. If a line does not sound like you, that unit is your repair list.',
        unitIds: ids(8), links: [],
      },
      {
        from: 8, to: 20, title: 'Work the top four in full',
        detail: 'Say-first, the 60-second expansion, proof, wrong answer, trap. Three minutes each, no reading ahead.',
        unitIds: ids(4), links: [],
      },
      {
        from: 20, to: 27, title: 'Drill the eight, closed-book',
        detail: 'Exact set, in start-here order. Rate honestly — missed and partly answers schedule their own return.',
        unitIds: ids(8),
        links: [{ label: 'Drill these 8 →', href: drillSetHref(track.track, ids(8)) }],
      },
      {
        from: 27, to: 30, title: 'Close on the traps',
        detail: 'Re-read only the wrong-answer and trap lines of the top four. That is what separates a pass from a maybe.',
        unitIds: ids(4), links: [],
      },
    ],
  };

  const sixty = {
    minutes: 60,
    label: '60-minute working session',
    promise: 'Twelve units across every checkpoint: scanned, worked, then drilled as one exact set, with a practice set to finish.',
    segments: [
      {
        from: 0, to: 10, title: 'Scan twelve say-first lines',
        detail: 'Breadth first — every checkpoint appears before any block repeats. Mark the lines you cannot yet say.',
        unitIds: ids(12), links: [],
      },
      {
        from: 10, to: 28, title: 'Work the top six in full',
        detail: 'Say-first, 60-second expansion, proof, wrong answer, trap and follow-ups. Three minutes each.',
        unitIds: ids(6), links: [],
      },
      {
        from: 28, to: 40, title: 'Work the next six at 60-second depth',
        detail: 'Expansion and trap only, two minutes each. Depth on the second tier beats re-reading the first.',
        unitIds: ids(6, 6), links: [],
      },
      {
        from: 40, to: 52, title: 'Drill the twelve, closed-book',
        detail: 'Exact set in start-here order. Anything rated missed comes back tomorrow — that is the system working.',
        unitIds: ids(12),
        links: [{ label: 'Drill these 12 →', href: drillSetHref(track.track, ids(12)) }],
      },
      {
        from: 52, to: 60, title: firstPractice ? 'Finish on practice questions' : 'Re-drill what you missed',
        detail: firstPractice
          ? 'Switch format: timed practice questions on the same stack, then stop. Note the weakest checkpoint for next time.'
          : 'Run the exact set again and spend the time only on what you rated missed or partly.',
        unitIds: [],
        links: firstPractice
          ? [{ label: `${firstPractice.label} →`, href: `/practice/${firstPractice.slug}` }]
          : [{ label: 'Drill the 12 again →', href: drillSetHref(track.track, ids(12)) }],
      },
    ],
  };

  return { order, plans: [thirty, sixty] };
}
