// U2 T2 (24 Dec 2026) — shared compare/how-to presentation derivations.
// Pure functions over existing structured data; used identically by the
// React pages and the SSG generator so first paint and hydration agree.
// Nothing here invents content: verdicts, choose-lists, contract cells and
// code placement are all derived from fields already in the corpus.

const cleanMd = (text) =>
  String(text || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

/** First complete sentence (never an ellipsis-trimmed fragment). */
export function firstSentence(text) {
  const clean = cleanMd(text);
  const match = clean.match(/^.*?[.!?](?=\s|$)/);
  return match ? match[0].trim() : clean;
}

/**
 * Parse "Choose X if:" bullet lists out of finalVerdict markdown.
 * Returns [{ tool, items }] only when at least one list has items;
 * pages whose verdict is prose-only return [] and keep the prose form.
 */
export function parseChooseLists(finalVerdict) {
  const text = String(finalVerdict || '');
  const lists = [];
  const re = /(?:^|\n)\s*(?:\*\*)?Choose\s+([^\n*:]{1,60}?)(?:\*\*)?\s+if\s*:\s*(?:\*\*)?\s*\n([\s\S]*?)(?=\n\s*(?:\*\*)?Choose\s+[^\n*:]{1,60}?(?:\*\*)?\s+if\s*:|\n#{1,6}\s|$)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const items = m[2]
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => /^[-*•]\s+/.test(line))
      .map((line) => cleanMd(line.replace(/^[-*•]\s+/, '')))
      .filter(Boolean);
    if (items.length) lists.push({ tool: cleanMd(m[1]), items });
  }
  return lists;
}

const STOP = new Set(
  ('the a an and or of to in on for with when you your it is are be as at by from ' +
    'this that then than into over under before after not no yes if so do does ' +
    'how what which who will can should would use using used via per each one two')
    .split(' ')
);
const tokens = (text) =>
  new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9_ ]+/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2 && !STOP.has(t))
  );

/**
 * Assign each code example to the step it belongs to, by token overlap
 * between the example (title weighted) and each step (title weighted).
 * Assignments are forced non-decreasing so code order is preserved, and
 * every example lands in exactly one step — no detached code section.
 * Returns an array parallel to steps: [[example, ...], ...].
 */
export function assignCodeToSteps(steps, codeExamples) {
  const stepList = Array.isArray(steps) ? steps : [];
  const examples = Array.isArray(codeExamples) ? codeExamples : [];
  const byStep = stepList.map(() => []);
  if (!stepList.length) return byStep;
  const stepTitle = stepList.map((s) => tokens(s.title));
  const stepBody = stepList.map((s) => tokens(s.body));
  let floor = 0;
  examples.forEach((ex, exIndex) => {
    const titleToks = tokens(ex.title);
    const bodyToks = tokens(`${ex.explanation || ''} ${ex.language || ''}`);
    let best = floor;
    let bestScore = -1;
    for (let i = floor; i < stepList.length; i += 1) {
      let score = 0;
      titleToks.forEach((t) => {
        if (stepTitle[i].has(t)) score += 3;
        else if (stepBody[i].has(t)) score += 1;
      });
      bodyToks.forEach((t) => {
        if (stepTitle[i].has(t)) score += 2;
        else if (stepBody[i].has(t)) score += 0.5;
      });
      // Slight pull toward the proportional position so a lone example
      // with weak overlap still lands mid-guide, not in step one.
      const ideal = Math.round(((exIndex + 1) / (examples.length + 1)) * (stepList.length - 1));
      score -= Math.abs(i - ideal) * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    }
    byStep[best].push(ex);
    floor = best;
  });
  return byStep;
}

/**
 * Result/prerequisites contract for a how-to guide, derived only from
 * existing fields: the short answer is the result (rendered as the
 * standfirst), prerequisites name the platform and the first check the
 * guide itself asks for, decide-first is the intro's opening sentence,
 * and "where you land" is the final step. No invented requirements.
 */
export function howtoContract(guide, platformLabel) {
  const steps = Array.isArray(guide?.steps) ? guide.steps : [];
  // Result = the short answer's closing sentence (the outcome/check),
  // so the contract does not repeat the standfirst's opening sentence.
  const sentences = cleanMd(guide?.shortAnswer).split(/(?<=[.!?])\s+/).filter(Boolean);
  return {
    result: sentences.length > 1 ? sentences[sentences.length - 1] : firstSentence(guide?.shortAnswer),
    prerequisites: steps.length
      ? `${platformLabel || guide.platform} access, and a first check: ${cleanMd(steps[0].title).replace(/\.$/, '').toLowerCase()}`
      : `${platformLabel || guide?.platform} access`,
    decideFirst: firstSentence(guide?.intro),
    landing: steps.length ? cleanMd(steps[steps.length - 1].title) : '',
  };
}

const LADDER_FALLBACKS = {
  articles: { href: '/articles', title: 'Articles — the deep dives', why: 'The reasoning behind the steps, in full.' },
  'how-to': { href: '/how-to', title: 'How-to guides', why: 'The same task, worked end to end.' },
  comparisons: { href: '/compare', title: 'Comparisons', why: 'Decide between the tools before you commit.' },
  tools: { href: '/tools', title: 'Tools', why: 'Try it in the browser, nothing to install.' },
};
const LADDER_KIND = {
  articles: 'Read · Article',
  'how-to': 'Do · How-to',
  comparisons: 'Decide · Compare',
  interview: 'Practise · Interview prep',
  tools: 'Try · Tool',
};
const LADDER_WHY = {
  articles: 'The deep dive behind this page.',
  'how-to': 'Work it through step by step.',
  comparisons: 'The verdict, side by side.',
  tools: 'Run it in the browser.',
};

/**
 * Next-step ladder rungs in learning order. `links` is the resolved
 * related graph ([{ cluster, title, href }]); the first real link per
 * cluster wins, section fronts are the fallback so the ladder is never
 * a dead end. Interview prep is a fixed rung (no per-page link data).
 */
export function ladderRungs(kind, links) {
  // Reference/errors share the compare order: read the deep dive, work
  // the how-to, practise saying it, try the tool. How-to pages instead
  // point at comparisons (they already are the worked task).
  const clusters =
    kind === 'compare' || kind === 'reference' || kind === 'errors'
      ? ['articles', 'how-to', 'interview', 'tools']
      : ['articles', 'comparisons', 'interview', 'tools'];
  return clusters.map((cluster) => {
    if (cluster === 'interview') {
      return {
        cluster,
        kind: LADDER_KIND.interview,
        href: '/interview-prep',
        title: 'Interview prep tracks',
        why: 'Say it out loud, the way an interviewer asks it.',
      };
    }
    const hit = (links || []).find((l) => l.cluster === cluster && l.href);
    if (hit) {
      return {
        cluster,
        kind: LADDER_KIND[cluster],
        href: String(hit.href).replace(/\/$/, '') || '/',
        title: hit.title,
        why: LADDER_WHY[cluster],
      };
    }
    return { cluster, kind: LADDER_KIND[cluster], ...LADDER_FALLBACKS[cluster] };
  });
}
