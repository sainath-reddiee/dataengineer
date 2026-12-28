// Defect batch guardrails (26 Dec 2026): reading-list SSG shell,
// practice answers behind <details>, single Keep-going per dist page,
// calculator switch names, fixed mobile-menu overlay + scroll restore.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAV_DESTINATIONS, getNavGroups } from '../src/data/navDestinations.js';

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
// Nav parity (28 Dec 2026, header Sections A + footer C): one destination
// contract (src/data/navDestinations.js) drives desktop, mobile, footer
// and both SSG surfaces. Desktop/SSG nav = 21 (Learn 9/Practice 5/Read 3/Site 4),
// mobile Menu A = 19 tiles + Weekly strip (unchanged),
// footer = 26 (10/6/3/7); the 5 extra are footer-only.
const surfaceIds = (surface) => getNavGroups(surface).flatMap((g) => g.items.map((i) => i.id));
const groupCounts = (surface) => getNavGroups(surface).map((g) => g.items.length).join('/');
for (const surface of ['desktop', 'ssgNav']) {
  const ids = surfaceIds(surface);
  check(ids.length === 21 && new Set(ids).size === 21 && groupCounts(surface) === '9/5/3/4',
    `${surface} nav = 21 unique destinations grouped 9/5/3/4 (got ${ids.length}, ${groupCounts(surface)})`);
}
for (const surface of ['footer', 'ssgFooter']) {
  const ids = surfaceIds(surface);
  check(ids.length === 26 && new Set(ids).size === 26 && groupCounts(surface) === '10/6/3/7',
    `${surface} nav = 26 unique destinations grouped 10/6/3/7 (got ${ids.length}, ${groupCounts(surface)})`);
}
check(surfaceIds('mobile').length === 19 && groupCounts('mobile') === '9/4/2/4',
  `mobile Menu A unchanged: 19 grouped tiles 9/4/2/4 + Weekly strip (got ${surfaceIds('mobile').length}, ${groupCounts('mobile')})`);
check(surfaceIds('desktop').filter((id) => !surfaceIds('mobile').includes(id)).sort().join(',')
  === 'data-stack-weekly,de-agent-skills',
  'mobile differs from desktop only by Weekly strip + DE Agent Skills');
check(JSON.stringify(surfaceIds('ssgNav')) === JSON.stringify(surfaceIds('desktop')),
  'SSG crawler nav matches the header destinations');
check(JSON.stringify(surfaceIds('ssgFooter')) === JSON.stringify(surfaceIds('footer')),
  'SSG crawler footer matches the React footer destinations');
check(NAV_DESTINATIONS.length === 26
  && new Set(NAV_DESTINATIONS.map((d) => d.id)).size === 26
  && new Set(NAV_DESTINATIONS.map((d) => d.path)).size === 26,
  '26 destinations, unique ids and paths (no duplicate Interview Prep/Weekly)');
const footerOnly = NAV_DESTINATIONS.filter((d) => d.surfaces.footer && !d.surfaces.desktop).map((d) => d.id).sort();
check(JSON.stringify(footerOnly) === JSON.stringify(
  ['article-tags', 'certification-prep', 'editorial-standards', 'how-to-cite', 'sponsored-announcements']),
  `footer-only destinations are exactly the approved five (got ${footerOnly.join(',')})`);
for (const surface of ['desktop', 'mobile', 'footer', 'ssgFooter', 'ssgNav']) {
  check(getNavGroups(surface)[0].items[0].label === 'Articles',
    `${surface} nav leads with Articles (owner priority)`);
}
const labels = NAV_DESTINATIONS.map((d) => d.label);
check(['Compare', 'Cheatsheets', 'Tools', 'Roadmaps', 'Write for us'].every((l) => labels.includes(l))
  && !labels.some((l) => ['Cheat Sheets', 'Comparisons', 'Free tools', 'Write for Us'].includes(l)),
  'destination labels are Compare/Cheatsheets/Tools/Roadmaps/Write for us (no legacy variants)');
check(/navDestinations/.test(header) && /(getNavGroups|NAV_DESTINATIONS|NAV_GROUPS)/.test(header)
  && !/const (MENU_GROUPS|MEGA_SECTIONS|SECTIONS) = \[/.test(header),
  'Header derives destinations from navDestinations.js (no local MENU_GROUPS/MEGA_SECTIONS/SECTIONS list)');
const footer = read('src/components/Footer.jsx');
check(/navDestinations/.test(footer) && footer.includes("getNavGroups('footer')"),
  "Footer renders getNavGroups('footer') from navDestinations.js");
const ssgNav = read('scripts/generateStaticPagesIncremental.js');
check(ssgNav.includes("from '../src/data/navDestinations.js'")
  && ssgNav.includes("getNavGroups('ssgNav')") && ssgNav.includes("getNavGroups('ssgFooter')"),
  'SSG nav/footer derive from navDestinations.js (ssgNav/ssgFooter surfaces)');
const ssgFooterFn = ssgNav.slice(ssgNav.indexOf('function getSiteFooterHTML()'));
check(ssgFooterFn.indexOf('site-footer-groups') < ssgFooterFn.indexOf('Privacy Policy'),
  'SSG footer grouped destinations (Articles first) render before legal links');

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
    const foot = html.slice(html.indexOf('<footer class="site-footer">'));
    check(foot.includes('>Roadmaps</a>') && foot.includes('>Write for us</a>')
      && foot.indexOf('>Articles</a>') > -1
      && foot.indexOf('>Articles</a>') < foot.indexOf('>Privacy Policy</a>'),
      'dist SSG footer contains Roadmaps + Write for us, Articles before legal');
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
