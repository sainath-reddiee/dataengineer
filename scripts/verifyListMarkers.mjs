// Native-marker leak guard (24 Dec 2026): component lists (next-step
// ladders, related-link lists, tool ladder/steps) must reset
// list-style on the li itself — prose rules set list-style-type on
// .article-content li, which beats a parent-only list-style:none and
// resurrects native 1./disc markers beside custom counters (clipped
// at the mobile edge in parked-SSG article HTML). Also guards the
// tools-hub stage/newest controls landing on #tools-results.
// Source checks only; exit 1 on any failure.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf-8');
let pass = 0, fail = 0;
const check = (name, ok) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); };

const css = read('src/index.css');
const u2t3 = read('src/u2t3.css');
const ssg = read('scripts/generateStaticPagesIncremental.js');
const hub = read('src/pages/ToolsHubPage.jsx');

// li-level resets in bundle CSS (covers React + SSG + parked fallback)
for (const sel of ['.u2-ladder li', '.u2t2-ladder li', '.hybrid-related-list li',
  '.u2-tool-ladder li', '.u2-tool-steps li', '.u2-model ol li',
  '.article-content .u2-ladder li', '.article-content .hybrid-related-list li']) {
  check(`index.css li reset ${sel}`, css.includes(sel));
}
check('index.css marker guard sets list-style none',
  /Native-marker leak guard[\s\S]{0,1800}list-style: none;/.test(css));
check('hybrid-related-list padding reset', css.includes('.article-content ul.hybrid-related-list'));
check('u2t3 ladder li reset', u2t3.includes('.u2-ladder li { border-bottom: 1px solid var(--u2-line); list-style: none;'));
// Body prose markers preserved (no global reset)
check('prose ul markers kept', css.includes('.article-content ul li {\n  list-style-type: disc;'));
check('prose ol markers kept', css.includes('.article-content ol li {\n  list-style-type: decimal;'));

// SSG parity: no inline indent resurrecting dots, related lists classed
check('SSG no inline hybrid padding-left', !ssg.includes('hybrid-related-list" style="padding-left'));
check('SSG hybrid li reset', ssg.includes('.hybrid-related-list li { list-style: none;'));
check('SSG ladder li reset', ssg.includes('.u2-ladder li, .u2t2-ladder li, .u2-tool-ladder li, .u2-tool-steps li { list-style: none;'));
check('SSG More Articles classed', ssg.includes('<ul class="hybrid-related-list">\n              ${relatedArticles.map'));

// React related lists do not rely on preflight alone
for (const f of ['src/components/CuratedRelatedLinks.jsx', 'src/components/BatchBRelatedLinks.jsx',
  'src/components/RelatedLinks.jsx', 'src/components/editorial/ArticleLedger.jsx']) {
  check(`${f} list-none`, read(f).includes('list-none'));
}

for (const sel of ['.article-toc li', '.deh-tool-deep-links li', '.deh-cheatsheet-links li',
  '.deh-related-compare-reference li', '.deh-related-batch-b li']) {
  check(`index.css in-body li reset ${sel}`, css.includes(sel));
}
check('SSG template version >= 36', /PSEO_TEMPLATE_VERSION = (3[6-9]|[4-9]\d|\d{3,})/.test(ssg));

// Tools hub dead controls: real hrefs + scroll to results anchor
check('tools results anchor', hub.includes('id="tools-results"'));
check('browse stage href+hash', hub.includes('to={`/tools/?stage=${stage.id}#tools-results`}'));
check('see whats new href+hash', hub.includes('to="/tools/?sort=newest#tools-results"'));
check('scrollToResults wired', (hub.match(/scrollToResults/g) || []).length >= 4);
check('SSG stage links hash', ssg.includes("#tools-results"));

console.log(`\nverifyListMarkers: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
