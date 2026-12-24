// src/lib/interview/bank.js
// Interview question bank built from the Q&A already published in the cheat
// sheets (referenced, never copied), plus owner-written questions from
// src/data/interview/questions.json once they are marked approved.
// Pure functions: the pages, the drill hook and scripts/verifyInterviewBank.js
// all use them.

// Stacks mirror the interview tracks (/interview-prep/<id>/). Legacy ids
// (pipelines/modeling/spark/cloud) stay as filter aliases so old shared
// bank/drill URLs keep working.
export const STACKS = [
  { id: 'snowflake', label: 'Snowflake' },
  { id: 'dbt', label: 'dbt' },
  { id: 'sql', label: 'SQL' },
  { id: 'airflow', label: 'Airflow' },
  { id: 'python', label: 'Python' },
  { id: 'modelling-dq', label: 'Modelling & DQ' },
  { id: 'aws', label: 'AWS & cloud' },
  { id: 'spark-kafka', label: 'Spark, Kafka & Databricks' },
  { id: 'system-design', label: 'System design' },
  { id: 'behavioural', label: 'Behavioural' },
];

export const STACK_ALIASES = {
  pipelines: 'system-design',
  modeling: 'modelling-dq',
  modelling: 'modelling-dq',
  spark: 'spark-kafka',
  kafka: 'spark-kafka',
  databricks: 'spark-kafka',
  cloud: 'aws',
  behavioral: 'behavioural',
};

const SHEET_STACK = {
  'sql-interview-questions': 'sql',
  'sql-window-functions': 'sql',
  'data-engineering-interview-questions': 'system-design',
  'data-modeling': 'modelling-dq',
  pyspark: 'spark-kafka',
  databricks: 'spark-kafka',
  'aws-for-data-engineers': 'aws',
  'azure-for-data-engineers': 'aws',
  'dbt-interview-questions': 'dbt',
  'dbt-commands': 'dbt',
  'dbt-best-practices': 'dbt',
  'airflow-essentials': 'airflow',
  'airflow-best-practices': 'airflow',
  'airflow-interview-questions': 'airflow',
  'python-for-data-engineers': 'python',
};

export function stackForSheet(slug) {
  if (!slug || typeof slug !== 'string') return null;
  if (SHEET_STACK[slug]) return SHEET_STACK[slug];
  return slug.startsWith('snowflake-') ? 'snowflake' : null;
}

const slugify = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Stable id from the sheet and the question text, so reordering keeps progress. */
export function questionId(sheetSlug, question) {
  return `${sheetSlug}--${slugify(question).slice(0, 72)}`;
}

const DIFFICULTY_MAP = { Core: 'Beginner', Intermediate: 'Intermediate', Advanced: 'Advanced' };

/**
 * @param {Array} cheatsheets             cheatsheetData entries
 * @param {{questions?: Array, exclude?: string[]}} owner  questions.json
 * @param {Array} tracks                  interview track data (src/data/interview/tracks)
 *   Each core unit becomes a bank item: answer = say-first + 60-second
 *   expansion, source = the track page anchor with proof/trap/follow-ups.
 */
export function buildBank(cheatsheets, owner = {}, tracks = []) {
  const exclude = new Set(owner.exclude || []);
  const bank = [];
  for (const sheet of cheatsheets || []) {
    if (!sheet || !sheet.slug) continue;
    const stack = stackForSheet(sheet.slug);
    if (!stack) continue;
    for (const section of sheet.sections || []) {
      if (section.type !== 'qna') continue;
      for (const item of section.items || []) {
        if (!item.question || !item.answer) continue;
        const id = questionId(sheet.slug, item.question);
        if (exclude.has(id)) continue;
        bank.push({
          id,
          stack,
          sheetSlug: sheet.slug,
          sheetTitle: sheet.title,
          section: section.title,
          difficulty: sheet.difficulty || 'Intermediate',
          question: item.question,
          answer: item.answer,
          tip: item.tip || null,
          source: `/cheatsheets/${sheet.slug}/`,
        });
      }
    }
  }
  for (const q of owner.questions || []) {
    if (q.status !== 'approved' || exclude.has(q.id)) continue;
    bank.push({ ...q, stack: STACK_ALIASES[q.stack] || q.stack, sheetSlug: null, sheetTitle: 'Interview notes', section: q.topic, tip: q.tip || null, source: null });
  }
  for (const track of tracks || []) {
    for (const block of track.blocks || []) {
      for (const unit of block.units || []) {
        if (!unit.id || !unit.question || exclude.has(unit.id)) continue;
        bank.push({
          id: unit.id,
          stack: track.track,
          sheetSlug: null,
          sheetTitle: `${track.title} track`,
          section: block.title,
          difficulty: DIFFICULTY_MAP[unit.difficulty] || 'Intermediate',
          question: unit.question,
          answer: [unit.sayFirst, unit.sixty].filter(Boolean).join('\n\n'),
          tip: unit.trap ? `Trap: ${unit.trap}` : null,
          source: `/interview-prep/${track.track}/#${unit.id}`,
          drillPattern: unit.drillPattern || null,
          provenance: unit.provenance || null,
          trackUnit: true,
        });
      }
    }
    for (const scenario of track.scenarios || []) {
      if (!scenario.id || exclude.has(scenario.id)) continue;
      bank.push({
        id: scenario.id,
        stack: track.track,
        sheetSlug: null,
        sheetTitle: `${track.title} track`,
        section: 'Worked scenarios',
        difficulty: 'Advanced',
        question: scenario.prompt || scenario.title,
        answer: scenario.design || '',
        tip: (scenario.traps || [])[0] ? `Trap: ${scenario.traps[0]}` : null,
        source: `/interview-prep/${track.track}/#${scenario.id}`,
        trackUnit: true,
      });
    }
  }
  return bank;
}

/** Problems with owner-written questions (empty array when valid). */
export function validateOwnerQuestions(owner) {
  const problems = [];
  const stacks = new Set(STACKS.map((s) => s.id));
  const ids = new Set();
  for (const q of owner.questions || []) {
    if (!q.id || ids.has(q.id)) problems.push(`duplicate or missing id: ${q.id}`);
    ids.add(q.id);
    if (!stacks.has(q.stack) && !STACK_ALIASES[q.stack]) problems.push(`${q.id}: unknown stack ${q.stack}`);
    if (!['draft', 'approved'].includes(q.status)) problems.push(`${q.id}: status must be draft or approved`);
    if (!q.question || !q.answer) problems.push(`${q.id}: needs question and answer`);
    if (!['Intermediate', 'Advanced', 'Beginner'].includes(q.difficulty)) problems.push(`${q.id}: unknown difficulty ${q.difficulty}`);
  }
  return problems;
}

const asList = (value) => {
  if (!value) return [];
  return (Array.isArray(value) ? value : String(value).split(','))
    .map((v) => String(v).trim()).filter(Boolean);
};

const LEVEL_ORDER = { Beginner: 0, Intermediate: 1, Advanced: 2 };

/**
 * Multi-select bank filter (Filter Rail batch4). Each facet accepts a
 * single value, a comma-joined string (legacy + URL form) or an array;
 * OR within a group, AND across groups. Search is question-only unless
 * f.answers === '1', so a search hit cannot leak answer keywords before
 * reveal. Sort: 'recommended' (bank order, default) | 'az' | 'difficulty'.
 * @param {{stack?, sheet?, level?, type?, q?: string, answers?: string, sort?: string}} f
 */
export function filterBank(bank, f = {}) {
  const stacks = asList(f.stack).map((s) => STACK_ALIASES[s] || s);
  const sheets = asList(f.sheet);
  const levels = asList(f.level);
  const types = asList(f.type);
  const needle = (f.q || '').trim().toLowerCase();
  const matched = bank.filter((item) =>
    (!stacks.length || stacks.includes(item.stack))
    && (!sheets.length || sheets.includes(item.sheetSlug))
    && (!levels.length || levels.includes(item.difficulty))
    && (!types.length || types.includes(item.questionType))
    && (!needle
      || item.question.toLowerCase().includes(needle)
      || (f.answers === '1' && item.answer.toLowerCase().includes(needle))));
  if (f.sort === 'az') return [...matched].sort((a, b) => a.question.localeCompare(b.question));
  if (f.sort === 'difficulty') {
    return [...matched].sort((a, b) =>
      (LEVEL_ORDER[a.difficulty] ?? 1) - (LEVEL_ORDER[b.difficulty] ?? 1)
      || a.question.localeCompare(b.question));
  }
  return matched;
}

/** 'new' (never rated), 'due' (review date reached) or 'learning'. */
export function srsStatus(state, now = Date.now()) {
  if (!state?.dueAt) return 'new';
  return Date.parse(state.dueAt) <= now ? 'due' : 'learning';
}

/**
 * Drill order: due reviews first (most overdue first), then questions never
 * seen, then (only when `includeLearning`) the rest by due date.
 */
export function buildDrillQueue(items, srs = {}, { now = Date.now(), includeLearning = false, preserveOrder = false } = {}) {
  // Exact-set entry (time-boxed plan): keep the caller's order verbatim;
  // SRS state must not silently reshuffle a promised start-here order.
  if (preserveOrder) return [...items];
  const due = [];
  const fresh = [];
  const learning = [];
  for (const item of items) {
    const status = srsStatus(srs[item.id], now);
    if (status === 'due') due.push(item);
    else if (status === 'new') fresh.push(item);
    else learning.push(item);
  }
  const byDue = (a, b) => Date.parse(srs[a.id].dueAt) - Date.parse(srs[b.id].dueAt);
  return [...due.sort(byDue), ...fresh, ...(includeLearning ? learning.sort(byDue) : [])];
}

/** Self-rating to SM-2 grade. */
export const RATINGS = [
  { id: 'knew', key: '1', label: 'Knew it', grade: 4 },
  { id: 'partial', key: '2', label: 'Partly', grade: 3 },
  { id: 'missed', key: '3', label: 'Missed it', grade: 1 },
];

// ── Question-card scanability (shared React + SSG) ──────────────────────
// Difficulty class for the colour-coded first chip; unknown levels fall
// back to intermediate styling but keep their own label.
export function difficultyClass(difficulty = '') {
  const d = String(difficulty).toLowerCase();
  if (d.startsWith('begin')) return 'ac-diff-beginner';
  if (d.startsWith('adv')) return 'ac-diff-advanced';
  return 'ac-diff-intermediate';
}

// Spoken-answer length derived from the answer text itself (~150 wpm
// speaking pace), so the chip can never claim more than the answer holds.
export function answerTimeLabel(answer = '') {
  const words = String(answer).trim().split(/\s+/).filter(Boolean).length;
  if (!words) return null;
  const seconds = Math.max(15, Math.round((words / 150) * 60 / 15) * 15);
  if (seconds < 60) return `≈${seconds} sec answer`;
  const minutes = Math.round((seconds / 60) * 2) / 2;
  return `≈${Number.isInteger(minutes) ? minutes : minutes.toFixed(1)} min answer`;
}
