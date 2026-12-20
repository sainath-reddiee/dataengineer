// src/lib/interview/bank.js
// Interview question bank built from the Q&A already published in the cheat
// sheets (referenced, never copied), plus owner-written questions from
// src/data/interview/questions.json once they are marked approved.
// Pure functions: the pages, the drill hook and scripts/verifyInterviewBank.js
// all use them.

export const STACKS = [
  { id: 'snowflake', label: 'Snowflake' },
  { id: 'sql', label: 'SQL' },
  { id: 'pipelines', label: 'Pipeline design' },
  { id: 'modeling', label: 'Data modeling' },
  { id: 'spark', label: 'Spark' },
  { id: 'cloud', label: 'Cloud platforms' },
];

const SHEET_STACK = {
  'sql-interview-questions': 'sql',
  'data-engineering-interview-questions': 'pipelines',
  'data-modeling': 'modeling',
  pyspark: 'spark',
  'aws-for-data-engineers': 'cloud',
  'azure-for-data-engineers': 'cloud',
  databricks: 'cloud',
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

/**
 * @param {Array} cheatsheets             cheatsheetData entries
 * @param {{questions?: Array, exclude?: string[]}} owner  questions.json
 */
export function buildBank(cheatsheets, owner = {}) {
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
    bank.push({ ...q, sheetSlug: null, sheetTitle: 'Interview notes', section: q.topic, tip: q.tip || null, source: null });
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
    if (!stacks.has(q.stack)) problems.push(`${q.id}: unknown stack ${q.stack}`);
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
  const stacks = asList(f.stack);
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
export function buildDrillQueue(items, srs = {}, { now = Date.now(), includeLearning = false } = {}) {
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
