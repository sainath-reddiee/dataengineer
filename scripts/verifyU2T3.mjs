// U2 T3 verifier: concepts/glossary/reference/errors/cheatsheets order,
// ladder/no-dead-end, no counts in new UI, SSG parity hooks present.
import fs from 'node:fs';
import { reorderConceptHtml, canonicalTableHTML, ladderHTML, topUpRungs, errorVerifyText, HUB_STANDFIRST } from '../src/lib/u2t3.js';

let pass = 0, fail = 0;
const check = (name, ok) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); };
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// Concept reorder on the real depth corpus: decision before mechanism,
// gotchas before body, TL;DR pull-quote, no content lost (word count).
const depth = JSON.parse(read('src/data/conceptDepth.json'));
let dec = 0, got = 0, lost = 0, total = 0;
const words = (h) => h.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
for (const v of Object.values(depth)) {
  total++;
  const r = reorderConceptHtml(v.html);
  const dIdx = r.html.indexOf('u2-callout-decision');
  const gIdx = r.html.indexOf('u2-gotchas');
  if (r.hasDecision && dIdx > -1 && dIdx < r.html.length / 2) dec++;
  if (r.hasGotchas && gIdx > dIdx) got++;
  if (words(r.html) < words(v.html) - 8) lost++; // minus TL;DR/verdict labels
  if (!r.html.includes('u2-pullquote')) lost++;
}
check(`concept decision early ${dec}/${total}`, dec >= 80);
check(`concept gotchas after decision ${got}`, got >= 70);
check(`concept no content lost (${lost} bad)`, lost === 0);

// Canonical table + ladder no-dead-end
check('canonical you-are-here', canonicalTableHTML('concept', {}).includes('you are here'));
check('ladder tops up to 3', topUpRungs([]).length === 3 && ladderHTML(topUpRungs([])).includes('u2-ladder'));
check('ladder dedupes', topUpRungs([{ href: '/articles/', title: 'A' }]).filter((r) => r.href === '/articles/').length === 1);
check('error verify uses prevention', errorVerifyText({ prevention: ['Add a unique test.'] }).includes('unique test'));
check('hub standfirsts all kinds', ['errors', 'reference', 'glossary', 'cheatsheets', 'concepts'].every((k) => HUB_STANDFIRST[k]));

// React wiring
const concepts = read('src/pages/ConceptsPage.jsx');
check('concepts reorder+canonical+ladder', concepts.includes('reorderConceptHtml') && concepts.includes('U2CanonicalTable') && concepts.includes('U2Ladder'));
const glossary = read('src/pages/GlossaryPage.jsx');
check('glossary definition+gotchas+ladder, no count disclosure',
  glossary.includes('Definition — what it is') && glossary.includes('u2-gotchas') &&
  glossary.includes('U2Ladder') && !glossary.includes('({links.length})'));
check('glossary gotchas before full definition',
  glossary.indexOf('u2-gotchas') < glossary.indexOf('{/* Full Definition */}'));
const pseo = read('src/pages/PseoGuidePage.jsx');
check('errors fix-first+verify', pseo.includes('u2-fixfirst') && pseo.includes('errorVerifyText'));
check('reference verdict+decision table', pseo.includes('Decision table') && pseo.includes('Verdict — syntax'));
check('errors order fixes before causes in JSX branch',
  pseo.indexOf("kind === 'errors' ? (<>") < pseo.indexOf('<SectionList heading="Fixes"') &&
  pseo.indexOf('<SectionList heading="Fixes"') < pseo.indexOf('<SectionList heading="Causes"'));
const sheet = read('src/pages/CheatSheetPage.jsx');
check('cheatsheet sticky toc+revision+print+ladder',
  sheet.includes('u2-sticky-toc') && sheet.includes('Revision mode') &&
  sheet.includes('window.print()') && sheet.includes('U2Ladder'));
check('cheatsheet sections before context details',
  sheet.indexOf('{sheet.sections.map((section, i) => (\n                  <SectionRenderer') <
  sheet.indexOf('Context — how to use this sheet'));
check('cheatsheet no count disclosure', !sheet.includes('({links.length})'));
const css = read('src/u2t3.css');
check('css dark+print+revision+390', css.includes('html.dark') && css.includes('@media print') &&
  css.includes('.u2-revision') && css.includes('max-width: 640px'));
check('one newsletter untouched (no new DarkNewsletterBlock)',
  (concepts.match(/DarkNewsletterBlock/g) || []).length <= 3 &&
  (sheet.match(/DarkNewsletterBlock/g) || []).length <= 2);

// SSG parity hooks
const ssg = read('scripts/generateStaticPagesIncremental.js');
check('ssg imports u2t3 lib + version bump', ssg.includes("from '../src/lib/u2t3.js'") && Number((ssg.match(/PSEO_TEMPLATE_VERSION = (\d+)/)||[])[1]) >= 18);
check('ssg guide order errors/reference', ssg.includes("kind === 'errors'") && ssg.includes('u2-fixfirst') && ssg.includes('decisionTableHTML'));
check('ssg glossary definition+gotchas+ladder', ssg.includes('Definition — what it is') && ssg.includes('canonicalTableHTML'));
check('ssg cheatsheet sticky+table-first+no section count',
  ssg.includes('u2-sticky-toc') && !ssg.includes("' sections')") && ssg.indexOf('html += sectionsHTML') < ssg.indexOf("'<details><summary>Context"));
check('ssg concepts reorder+model+ladder', ssg.includes('reorderConceptHtml(depth.html)') && ssg.includes('modelStripHTML'));
check('ssg glossary hub no generic welcome', !ssg.includes('Welcome to the DataEngineer Hub glossary'));
const meta = read('src/lib/pseo/pageMeta.js');
check('hub titles no counts', !meta.includes('${count} Quick References') && !meta.includes('${count} Terms Explained'));

console.log(`\n${pass}/${pass + fail} PASS`);
process.exit(fail ? 1 : 0);
