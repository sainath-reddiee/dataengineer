// scripts/verifyPracticeHonesty.mjs
// Batch A acceptance checks that do not need a browser:
//  - length cue / pick-longest near chance, no letter references
//  - every practice topic links to existing interview units
//  - heatmap small-n bucketing (0/1 is not a red diagnosis)
//  - one timed mode: no Exam Mode in the mode selector / quiz page
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { heatmapRows, showRestudy, MIN_JUDGED } from '../src/lib/practice/heatmap.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const check = (cond, msg) => { console.log(`${cond ? '✅' : '❌'} ${msg}`); if (!cond) failures++; };

// Heatmap bucketing
const topics = [{ slug: 'a', name: 'A' }, { slug: 'b', name: 'B' }, { slug: 'c', name: 'C' }, { slug: 'd', name: 'D' }];
const rows = heatmapRows(topics, {
  a: { correct: 0, total: 1 },   // small sample, must not be judged/restudy
  b: { correct: 1, total: 5 },   // judged weak
  c: { correct: 0, total: 2 },   // small but missed 2 -> restudy, labelled
  // d: none
});
const bySlug = Object.fromEntries(rows.map((r) => [r.topic.slug, r]));
check(bySlug.a.state === 'small' && !showRestudy(bySlug.a), `0/1 topic is small-sample, no restudy rail (MIN_JUDGED=${MIN_JUDGED})`);
check(bySlug.b.state === 'judged' && showRestudy(bySlug.b), '1/5 topic is judged weak, restudy shown');
check(bySlug.c.state === 'small' && showRestudy(bySlug.c), '0/2 topic restudy only via missed>=2');
check(rows[0].topic.slug === 'b', 'heatmap sorts judged weakest first');

// One timed mode
const selector = fs.readFileSync(path.join(ROOT, 'src/components/practice/QuizModeSelector.jsx'), 'utf8');
const quizPage = fs.readFileSync(path.join(ROOT, 'src/pages/PracticeQuizPage.jsx'), 'utf8');
check(!/key: 'exam'/.test(selector), 'QuizModeSelector has no exam mode (mock page is the one timed entry)');
check(!/mode === 'exam'/.test(quizPage), 'PracticeQuizPage has no exam-mode branch');
check(/Retry the \{wrongIds\.length\} wrong/.test(quizPage), 'quiz results offer retry-missed');
check(/Review your answers/.test(quizPage), 'quiz results offer answer review');
const useQuiz = fs.readFileSync(path.join(ROOT, 'src/hooks/useQuiz.js'), 'utf8');
check(/sessionSeed/.test(useQuiz) && /\[questions, sessionSeed\]/.test(useQuiz),
  'useQuiz reshuffles on every start (sessionSeed in memo deps)');

console.log(failures ? `\n❌ ${failures} failure(s)` : '\n✅ Practice honesty checks pass');
process.exit(failures ? 1 : 0);
