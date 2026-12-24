// scripts/validate-quiz-questions.mjs
// Validates question JSON files against the schema. Run before committing.
//
// Usage:
//   node scripts/validate-quiz-questions.mjs               # validates all quizzes
//   node scripts/validate-quiz-questions.mjs snowpro-core  # validates one quiz

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PRACTICE_DIR = path.join(ROOT, 'src', 'data', 'practice');

// Inline validator (duplicated from _schema.js so this runs plain Node with no transpile)
function validateQuestion(q, topics = []) {
  const errors = [];
  if (!q.id || typeof q.id !== 'string') errors.push('Missing/invalid id');
  if (!q.slug || typeof q.slug !== 'string') errors.push('Missing/invalid slug');
  if (!q.topicSlug) errors.push('Missing topicSlug');
  if (topics.length && !topics.find((t) => t.slug === q.topicSlug)) {
    errors.push(`topicSlug "${q.topicSlug}" not in topics.json`);
  }
  if (!['easy', 'medium', 'hard'].includes(q.difficulty)) {
    errors.push('difficulty must be easy|medium|hard');
  }
  if (!['single', 'multi', 'truefalse'].includes(q.type)) {
    errors.push('type must be single|multi|truefalse');
  }
  if (!q.stem || typeof q.stem !== 'string') errors.push('Missing/invalid stem');
  if (!Array.isArray(q.options) || q.options.length < 2) {
    errors.push('options must be an array of at least 2');
  } else {
    q.options.forEach((o, i) => {
      if (!o.id || !o.text) errors.push(`option[${i}] missing id or text`);
    });
  }
  if (!Array.isArray(q.correctIds) || q.correctIds.length === 0) {
    errors.push('correctIds must be a non-empty array');
  } else {
    const optionIds = new Set((q.options || []).map((o) => o.id));
    q.correctIds.forEach((cid) => {
      if (!optionIds.has(cid)) errors.push(`correctId "${cid}" not in options`);
    });
    if (q.type === 'single' && q.correctIds.length !== 1) {
      errors.push('single-type questions must have exactly 1 correctId');
    }
  }
  if (!q.explanation) errors.push('Missing explanation');
  return { valid: errors.length === 0, errors };
}

const W = (t) => t.trim().split(/\s+/).filter(Boolean).length;
// Letter references ("**b wrong:**", "**Why b is right.**") are meaningless
// once options shuffle. Explanations must quote the option instead.
const LETTER_REF = /\*\*[a-e](, [a-e])*( and [a-e])? wrong|\*\*Why [a-e] is right\.\*\*|\*\*[a-e]\*\*|\*\*[a-e] is (right|the intended answer|the closest option)\b|\boption [a-e]\b|\bchoice [a-e]\b/i;
// Second-pass sets (24 Dec 2026): rebalanced to character-length parity and
// locked at <=30% correct-is-strictly-longest (chance 25%). Character length
// is the recount metric — word count alone understated the cue (bank-wide
// 42.5% by characters vs 34.3% by words, ties included) because correct
// options carried longer words, not just more of them.
const CHAR_PARITY_SETS = new Set(['aws-de-associate', 'snowpro-genai', 'databricks-de', 'snowpro-core']);
// Interview units a practice topic links to must exist (anchor = unit id).
const interviewUnitIds = (() => {
  const dir = path.join(ROOT, 'src', 'data', 'interview', 'tracks');
  const ids = new Set();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const track = f.replace(/\.json$/, '');
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const b of j.blocks || []) for (const u of b.units || []) ids.add(`${track}#${u.id}`);
    for (const sc of j.scenarios || []) ids.add(`${track}#${sc.id}`);
    for (const sec of j.sections || []) ids.add(`${track}#${sec.id}`);
  }
  return ids;
})();
const totals = { single: 0, longest: 0, pickLongest: 0, charLongest: 0, charPick: 0, letterRefs: 0, topics: 0, topicsLinked: 0 };

function validateFile(quizSlug) {
  const dir = path.join(PRACTICE_DIR, quizSlug);
  const metaPath = path.join(dir, 'metadata.json');
  const topicsPath = path.join(dir, 'topics.json');
  const qPath = path.join(dir, 'questions.json');

  if (!fs.existsSync(qPath)) {
    console.error(`  [${quizSlug}] questions.json not found`);
    return false;
  }

  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const topics = JSON.parse(fs.readFileSync(topicsPath, 'utf8'));
  const questions = JSON.parse(fs.readFileSync(qPath, 'utf8'));

  let ok = true;
  const ids = new Set();
  const slugs = new Set();

  questions.forEach((q, i) => {
    const { valid, errors } = validateQuestion(q, topics);
    if (!valid) {
      console.error(`  [${quizSlug}] Q#${i} (${q.id || 'no-id'}): ${errors.join('; ')}`);
      ok = false;
    }
    if (ids.has(q.id)) {
      console.error(`  [${quizSlug}] Duplicate id: ${q.id}`);
      ok = false;
    }
    if (slugs.has(q.slug)) {
      console.error(`  [${quizSlug}] Duplicate slug: ${q.slug}`);
      ok = false;
    }
    ids.add(q.id);
    slugs.add(q.slug);
  });

  // --- Batch A honesty guardrails ---
  const single = questions.filter((q) => q.correctIds.length === 1);
  let longest = 0; let pick = 0; let aCount = 0; let letterRefs = 0;
  let charLongest = 0; let charPick = 0;
  for (const q of questions) {
    if (LETTER_REF.test(q.explanation)) {
      console.error(`  [${quizSlug}] ${q.id}: explanation references an option by letter (breaks under shuffle)`);
      letterRefs++; ok = false;
    }
    if (W(q.explanation) < 100) {
      console.error(`  [${quizSlug}] ${q.id}: explanation under 100 words (${W(q.explanation)})`);
      ok = false;
    }
  }
  for (const q of single) {
    const lens = q.options.map((o) => W(o.text));
    const c = q.options.findIndex((o) => o.id === q.correctIds[0]);
    const mx = Math.max(...lens);
    if (lens[c] >= mx) longest++;
    pick += lens[c] === mx ? 1 / lens.filter((x) => x === mx).length : 0;
    const clens = q.options.map((o) => o.text.length);
    const cmx = Math.max(...clens);
    if (clens[c] > Math.max(...clens.filter((_, i) => i !== c))) charLongest++;
    charPick += clens[c] === cmx ? 1 / clens.filter((x) => x === cmx).length : 0;
    if (q.correctIds[0] === 'a') aCount++;
  }
  totals.single += single.length; totals.longest += longest;
  totals.pickLongest += pick; totals.letterRefs += letterRefs;
  totals.charLongest += charLongest; totals.charPick += charPick;
  const charPct = single.length ? (100 * charLongest) / single.length : 0;
  if (CHAR_PARITY_SETS.has(quizSlug) && charPct > 30) {
    console.error(`  [${quizSlug}] correct answer is strictly longest by characters in ${charLongest}/${single.length} (${charPct.toFixed(1)}%) — above the 30% second-pass ceiling`);
    ok = false;
  }
  const longestPct = single.length ? (100 * longest) / single.length : 0;
  // Correct-is-longest must stay near chance (~25-35%). Fail large tracks
  // over 45%; small tracks warn (5/10 is one question from 40%).
  if (single.length >= 20 && longestPct > 45) {
    console.error(`  [${quizSlug}] correct answer is longest in ${longest}/${single.length} (${longestPct.toFixed(0)}%) — length cue`);
    ok = false;
  } else if (longestPct > 45) {
    console.warn(`  [${quizSlug}] ⚠ correct longest ${longest}/${single.length} (${longestPct.toFixed(0)}%, small track)`);
  }
  if (single.length && aCount / single.length > 0.4) {
    console.warn(`  [${quizSlug}] ⚠ stored correct position is A in ${aCount}/${single.length} (static shell exposure; app shuffles)`);
  }
  for (const t of topics) {
    totals.topics++;
    const units = t.interviewUnits || [];
    if (units.length) totals.topicsLinked++;
    else { console.error(`  [${quizSlug}] topic ${t.slug} has no interviewUnits link`); ok = false; }
    for (const u of units) {
      if (!interviewUnitIds.has(`${u.track}#${u.unit}`)) {
        console.error(`  [${quizSlug}] topic ${t.slug} interviewUnit ${u.track}#${u.unit} does not exist`);
        ok = false;
      }
    }
  }
  console.log(`  [${quizSlug}] ${ok ? '✅' : '❌'} ${questions.length} questions, ${topics.length} topics, meta "${meta.title}", correct-longest words ${longest}/${single.length} (${longestPct.toFixed(0)}%), chars ${charLongest}/${single.length} (${charPct.toFixed(1)}%)`);
  return ok;
}

const arg = process.argv[2];
const all = fs
  .readdirSync(PRACTICE_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);
const targets = arg ? [arg] : all;

console.log(`Validating ${targets.length} quiz${targets.length === 1 ? '' : 'zes'}...\n`);
let allOk = true;
for (const t of targets) {
  if (!validateFile(t)) allOk = false;
}
if (!arg) {
  const pct = (100 * totals.longest) / totals.single;
  const pickPct = (100 * totals.pickLongest) / totals.single;
  console.log(`\nLength cue (words, ties incl.): correct is longest in ${totals.longest}/${totals.single} single-answer (${pct.toFixed(1)}%); pick-longest scores ~${pickPct.toFixed(1)}% (chance 25%)`);
  const charPctAll = (100 * totals.charLongest) / totals.single;
  const charPickPct = (100 * totals.charPick) / totals.single;
  console.log(`Length cue (chars, strict): correct is longest in ${totals.charLongest}/${totals.single} single-answer (${charPctAll.toFixed(1)}%); pick-longest scores ~${charPickPct.toFixed(1)}% (chance 25%)`);
  console.log(`Letter references in explanations: ${totals.letterRefs}`);
  console.log(`Topics linked to interview units: ${totals.topicsLinked}/${totals.topics}`);
  if (pct > 40 || pickPct > 35) { console.error('❌ Length cue above threshold (longest >40% or pick-longest >35%)'); allOk = false; }
  if (charPctAll > 30) { console.error(`❌ Bank-wide character-length cue ${charPctAll.toFixed(1)}% — above the 30% ceiling`); allOk = false; }
}
console.log(`\n${allOk ? '✅ All valid' : '❌ Validation failed'}`);
process.exit(allOk ? 0 : 1);
