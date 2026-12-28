// Defect batch guardrails (26 Dec 2026): reading-list SSG shell,
// practice answers behind <details>, single Keep-going per dist page,
// calculator switch names, fixed mobile-menu overlay + scroll restore.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
let failures = 0;
const check = (cond, msg) => { if (!cond) { failures += 1; console.error(`❌ ${msg}`); } };
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

// Source-level switch / menu contracts (cheap, no browser).
check(/aria-labelledby=\{labelId\}/.test(read('src/components/calculator/ScenarioCompareToggle.jsx')),
  'ScenarioCompareToggle switch has aria-labelledby');
const cost = read('src/pages/CostCalculatorPage.jsx');
check(/role="switch"\s+aria-checked=\{checked\}\s+aria-label=\{label\}/.test(cost),
  'CostCalculatorPage Toggle is role=switch with aria-checked + label');
const header = read('src/components/Header.jsx');
check(/createPortal\(/.test(header) && /id="mobile-menu"[\s\S]{0,400}absolute inset-x-0/.test(header),
  'mobile menu is a fixed viewport overlay portalled to body');
check(/sticky top-0[\s\S]{0,600}min-h-11 min-w-11[\s\S]{0,300}Close/.test(header),
  'mobile menu has visible sticky 44px Close at top');
check(/body\.style\.position = 'fixed'/.test(header) && /overscroll-contain/.test(header),
  'mobile menu iOS body scroll lock + internal scroll');
check(/menuScrollRef/.test(header) && /window\.scrollTo\(0, saved\.y\)/.test(header),
  'mobile menu close restores opening scroll position');
// Concept A compact grouped index: each destination exactly once in
// MENU_GROUPS + Weekly strip; no duplicate Interview Prep/Weekly.
const menuPaths = [...header.matchAll(/\{ name: '[^']+', path: '([^']+)', Icon:/g)].map((m) => m[1]);
check(menuPaths.length === 19 && new Set(menuPaths).size === 19,
  `compact menu 19 grouped destinations unique (18 + Technical Dictionary, 28 Dec 2026) (got ${menuPaths.length}/${new Set(menuPaths).size})`);
check((header.match(/path: '\/interview-prep'/g) || []).length === 2,
  'Interview Prep once in menu groups (+ desktop SECTIONS)');
check(/MENU_GROUPS/.test(header) && /CompactMenuTile/.test(header) && !/SectionTile|MenuRow/.test(header),
  'compact grouped menu tiles replace bulky tiles/rows');
check(/Data Stack Weekly/.test(header) && (header.match(/to="\/weekly"/g) || []).length >= 1,
  'Weekly strip present');

if (!fs.existsSync(dist)) {
  console.log('verifyDefectBatch: dist absent, source checks only');
} else {
  const rl = path.join(dist, 'reading-list', 'index.html');
  check(fs.existsSync(rl), 'dist/reading-list/index.html exists');
  if (fs.existsSync(rl)) {
    const html = fs.readFileSync(rl, 'utf8');
    check(/<title>Reading List - DataEngineer Hub<\/title>/.test(html), 'reading-list title');
    check(/rel="canonical" href="https:\/\/dataengineerhub\.blog\/reading-list\/?"/.test(html),
      'reading-list canonical');
  }
  let pages = 0; let dupKeepGoing = 0; let spoil = 0; const examples = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.html')) {
        pages += 1;
        const html = fs.readFileSync(p, 'utf8');
        const kg = (html.match(/aria-label="Keep going"/g) || []).length;
        if (kg > 1) { dupKeepGoing += 1; if (examples.length < 5) examples.push(`${path.relative(dist, p)} kg=${kg}`); }
        // Test the dist-relative path: an absolute path can contain
        // "practice" in the checkout directory name and false-positive
        // every page (28 Dec 2026 local clone).
        if (/interview-practice|practice/.test(path.relative(dist, p))) {
          const outside = html.replace(/<details[\s\S]*?<\/details>/g, '');
          if (/\(correct\)|— correct|&mdash; correct/.test(outside)) {
            spoil += 1; if (examples.length < 5) examples.push(`${path.relative(dist, p)} spoil`);
          }
        }
      }
    }
  };
  walk(dist);
  check(dupKeepGoing === 0, `no dist page with >1 Keep going (got ${dupKeepGoing}/${pages}: ${examples.join('; ')})`);
  check(spoil === 0, `no practice correct-mark outside <details> (got ${spoil})`);
  console.log(`verifyDefectBatch: scanned ${pages} dist pages`);
}
if (failures) { console.error(`verifyDefectBatch: ${failures} failure(s)`); process.exit(1); }
console.log('verifyDefectBatch: OK');
