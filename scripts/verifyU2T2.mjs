// U2 T2 verifier: compare verdict/table-first + how-to contract/steps.
// Corpus-wide derivation checks, React/SSG source parity, one-newsletter
// and no-counts guards, AC3 untouched, and (when dist exists) sample-page
// order checks on the generated shell.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  firstSentence, parseChooseLists, assignCodeToSteps, howtoContract, ladderRungs,
  stripChooseLists, stripFirstSentence, dedupeFaqs, stripContainedParagraphs,
} from '../src/lib/u2CompareHowto.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0;
let fail = 0;
const check = (label, ok) => {
  if (ok) { pass += 1; } else { fail += 1; console.log(`FAIL ${label}`); }
};
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const loadDir = (rel) =>
  fs.readdirSync(path.join(root, rel))
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => {
      const data = JSON.parse(read(path.join(rel, f)));
      return Array.isArray(data) ? data : [];
    });

// --- corpus derivations ---
const comparisons = loadDir('src/data/pseo/comparisons').filter((c) => c.slug);
const guides = loadDir('src/data/pseo/howto').filter((g) => g.slug);
check(`compare corpus present (${comparisons.length})`, comparisons.length > 100);
check(`how-to corpus present (${guides.length})`, guides.length > 300);

let choosePages = 0;
for (const c of comparisons) {
  const lists = parseChooseLists(c.finalVerdict);
  if (lists.length) {
    choosePages += 1;
    check(`choose items non-empty ${c.slug}`, lists.every((l) => l.tool && l.items.length));
  }
  check(`verdict present ${c.slug}`, Boolean(c.winner && c.shortVerdict));
  check(`firstSentence ends sentence ${c.slug}`, /[.!?]$/.test(firstSentence(c.shortVerdict)));
}
check(`choose cards on majority of compare pages (${choosePages}/${comparisons.length})`,
  choosePages > comparisons.length / 2);

for (const g of guides) {
  const byStep = assignCodeToSteps(g.steps, g.codeExamples);
  const assigned = byStep.flat();
  check(`all code in-step ${g.slug}`, assigned.length === (g.codeExamples || []).length);
  check(`code order preserved ${g.slug}`,
    assigned.every((ex, i) => ex === g.codeExamples[i]));
  const contract = howtoContract(g, g.platform);
  check(`contract complete ${g.slug}`,
    Boolean(contract.result && contract.prerequisites && contract.decideFirst && contract.landing));
}
const scd = guides.find((g) => g.slug === 'how-to-scd-type-2-in-dbt');
const scdAssign = assignCodeToSteps(scd.steps, scd.codeExamples);
check('SCD2 snapshot code in step 2', scdAssign[1].some((e) => /snapshot/i.test(e.title)));
check('SCD2 overlap code in final step',
  scdAssign[scd.steps.length - 1].some((e) => /overlap/i.test(e.title)));

for (const kind of ['compare', 'how-to']) {
  const rungs = ladderRungs(kind, []);
  check(`ladder ${kind} has 4 rungs, articles first, interview third`,
    rungs.length === 4 && rungs[0].cluster === 'articles' && rungs[2].cluster === 'interview');
}

// --- source parity / order ---
const comparePage = read('src/pages/ComparisonPage.jsx');
const compareHub = read('src/pages/ComparisonHubPage.jsx');
const guidePage = read('src/pages/PseoGuidePage.jsx');
const ssg = read('scripts/generateStaticPagesIncremental.js');
const css = read('src/index.css');

const order = (text, needles) => {
  const idx = needles.map((n) => text.indexOf(n));
  return idx.every((v) => v >= 0) && idx.every((v, i) => i === 0 || v > idx[i - 1]);
};
check('React compare: verdict -> table -> pros/cons -> recommendation -> intro -> ladder',
  order(comparePage, ['className="u2t2-verdict', 'id="feature-comparison"', 'id="pros-cons"', 'id="recommendation"', 'id="detailed-analysis"', '<U2NextStepLadder']));
check('React compare: no caps-mono verdict wall', !comparePage.includes('TL;DR — The verdict:'));
check('React compare hub: ink cover + first-sentence rows + Pick',
  compareHub.includes('u2t2-cover') && compareHub.includes('firstSentence(c.shortVerdict)') && compareHub.includes('Pick:'));
check('React how-to: contract -> steps -> why -> pitfalls -> ladder',
  order(guidePage, ['className="u2t2-contract"', 'className="u2t2-steps"', 'id="why-this-approach"', 'className="u2t2-pitfalls"', '<U2NextStepLadder']));
check('React how-to: code rendered inside step', guidePage.includes('codeByStep[i]'));
check('React how-to hub: ink cover, no stray code line, no steps-count pill',
  guidePage.includes('u2t2-cover') && !guidePage.includes('codeExamples?.[0]?.code') &&
  !guidePage.includes('steps`'));
check('SSG compare: verdict -> table -> recommendation -> intro -> ladder',
  order(ssg, ['verdictHTML2', "html += '        ' + featureTableHTML", 'comparison-recommendation', 'comparison-intro', "u2LadderHTML('compare'"]));
check('SSG how-to: contract -> steps -> why -> pitfalls -> ladder',
  order(ssg, ['u2t2-contract', 'u2t2-steps', 'Why this approach', 'u2t2-pitfalls', "u2LadderHTML('how-to'"]));
check('SSG hubs: ink covers', (ssg.match(/u2t2-cover/g) || []).length >= 2);
check('PSEO template version bumped to >=18', Number((ssg.match(/PSEO_TEMPLATE_VERSION = (\d+)/)||[])[1]) >= 18);
check('CSS: T2 layer + dark + 390 rules',
  css.includes('.u2t2-cover') && css.includes('html.dark .u2t2-kicker') && css.includes('@media (max-width: 640px)'));
check('AC3 layer preserved in CSS', css.includes('.ac-page .ac-hero'));

// one newsletter per surface (React component / SSG helper, detail via shell close)
check('React compare detail one newsletter', (comparePage.match(/DarkNewsletterBlock/g) || []).length === 2); // import + use
check('React compare hub one newsletter', (compareHub.match(/<DarkNewsletterBlock/g) || []).length === 1);
check('React guide page one newsletter per kind render', (guidePage.match(/<DarkNewsletterBlock/g) || []).length === 2); // hub + detail
check('SSG detail shell one newsletter', (ssg.match(/function hybridShellCloseHTML\(\) \{\n {2}return '<\/div>' \+ hybridTocRailHTML\(\) \+ '<\/div>' \+ hybridNewsletterHTML\(\);/) || []).length === 1);
check('no More-in count in React compare', !comparePage.includes('More in {label} ({'));

// --- dist sample order (when built) ---
const distSample = (rel, needles, label) => {
  const file = path.join(root, 'dist', rel);
  if (!fs.existsSync(file)) { console.log(`SKIP dist ${label} (not built)`); return; }
  const html = fs.readFileSync(file, 'utf8');
  check(`dist ${label} order`, order(html, needles));
  check(`dist ${label} one newsletter`, (html.match(/class="hybrid-newsletter"/g) || []).length === 1);
};
distSample('compare/dbt-vs-dataform/index.html',
  ['u2t2-verdict', 'Feature Comparison', 'Recommendation', 'Detailed Analysis', 'u2t2-ladder'], 'compare detail');
distSample('how-to/how-to-scd-type-2-in-dbt/index.html',
  ['u2t2-contract', 'u2t2-steps', 'Timestamp-strategy snapshot', 'Why this approach', 'What breaks', 'u2t2-ladder'], 'how-to detail');
distSample('compare/index.html', ['u2t2-cover', 'Pick:'], 'compare hub');
distSample('how-to/index.html', ['u2t2-cover'], 'how-to hub');

// --- duplication guards (cannibalisation workstream) ---
check('stripChooseLists keeps prose, drops lists',
  stripChooseLists('Intro.\n\n**Choose A if:**\n- fast\n\nClosing.') === 'Intro.\n\nClosing.');
check('stripChooseLists empties list-only verdict',
  stripChooseLists('**Choose A if:**\n- fast') === '');
check('stripHeadingOnly via stripChooseLists',
  stripChooseLists('Prose.\n\n## Empty\n\n## Next\n\nBody.') === 'Prose.\n\n## Next\n\nBody.');
check('stripFirstSentence drops decide-first repeat',
  stripFirstSentence('Decide this. Then that.', 'Decide this.') === 'Then that.');
check('dedupeFaqs drops restating answer',
  dedupeFaqs([{ question: 'q', answer: 'A columnar store keeps one column together on disk. More.' }],
    'A columnar store keeps one column together on disk and skips the rest.').length === 0);
check('stripContainedParagraphs drops contained field story',
  stripContainedParagraphs('A field paragraph long enough to pass the containment guard here.',
    'A field paragraph long enough to pass the containment guard here. Rest.') === '');
// corpus: no compare page renders a choose item twice in verdict+recommendation
let dupFree = true;
for (const c of comparisons) {
  const prose = stripChooseLists(c.finalVerdict);
  for (const list of parseChooseLists(c.finalVerdict)) {
    for (const item of list.items) if (item.length > 30 && prose.includes(item)) dupFree = false;
  }
}
check('corpus: choose items appear once (cards only)', dupFree);
check('React+SSG use stripChooseLists', comparePage.includes('stripChooseLists') && ssg.includes('stripChooseLists'));
check('React+SSG use stripFirstSentence', guidePage.includes('stripFirstSentence') && ssg.includes('stripFirstSentence'));

console.log(`verifyU2T2: ${pass} pass, ${fail} fail (choose cards ${choosePages}/${comparisons.length} compare pages)`);
process.exit(fail ? 1 : 0);
