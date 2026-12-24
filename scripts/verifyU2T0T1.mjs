// U2 AC3-lite T0+T1 verifier (24 Dec 2026). Static checks that the
// token/component layer, SSG shell parity hooks, homepage no-counts
// rule, article ladder order and one-newsletter rule hold in source.
// Run: node scripts/verifyU2T0T1.mjs
import fs from 'node:fs';

let fail = 0;
const ok = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ` (${extra})` : ''}`);
  if (!cond) fail += 1;
};
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');

const css = read('src/index.css');
const ssg = read('scripts/generateStaticPagesIncremental.js');
const takeaways = read('src/components/KeyTakeaways.jsx');
const article = read('src/pages/ArticlePage.jsx');

// T0: tokens + components, dark token-swap, AC3 layer untouched.
for (const token of ['--u2-paper', '--u2-ink', '--u2-rust', '--u2-cover']) {
  ok(`token ${token}`, css.includes(token));
}
ok('dark token swap', /html\.dark \{[^}]*--u2-cover: #100E0C/.test(css));
for (const cls of ['.u2-cover', '.u2-head', '.u2-pullquote', '.u2-ladder',
  '.u2-hub-card', '.u2-ledger-body', '.u2-callout-pitfall',
  '.u2-callout-decision', '.u2-callout-sayfirst', '.u2-takeaways-grid']) {
  ok(`component ${cls}`, css.includes(cls));
}
ok('AC3 interview layer preserved', css.includes('.ac-page .ac-hero'));
ok('numbered H2 ledger counter', css.includes('counter(u2-h2, decimal-leading-zero)'));
ok('focus-visible 3px on u2 controls', css.includes('outline: 3px solid var(--u2-rust)'));

// T0: shell parity hooks — React and SSG emit the same u2 classes.
ok('React TL;DR pull-quote', takeaways.includes('article-tldr u2-pullquote'));
ok('SSG TL;DR pull-quote', ssg.includes('article-tldr u2-pullquote'));
ok('React takeaways 2x2 grid hook', takeaways.includes('u2-takeaways-grid'));
ok('SSG takeaways 2x2 grid hook', ssg.includes('u2-takeaways-grid'));
ok('React numbered ledger', article.includes('article-content u2-ledger-body'));
ok('SSG numbered ledger', ssg.includes('article-body${') && ssg.includes('u2-ledger-body'));
ok('101-concepts double-number guard (React)',
  article.includes("101-data-engineering-concepts-production-edition' ? 'article-content'"));
ok('101-concepts double-number guard (SSG)',
  ssg.includes("slug === '101-data-engineering-concepts-production-edition'"));
ok('SSG standfirst hook', ssg.includes('excerpt article-description u2-standfirst'));
ok('PSEO template version bumped for shell change',
  Number((ssg.match(/PSEO_TEMPLATE_VERSION = (\d+)/)||[])[1]) >= 17);

// T1: homepage ink cover + no counts + ladder; article standfirst + ladder.
const hero = read('src/components/Hero.jsx');
const home = read('src/pages/HomePage.jsx');
const shell = read('index.html');
const header = read('src/components/Header.jsx');
const ladder = read('src/components/NextStepLadder.jsx');
const ladderLib = read('src/lib/nextStepLadder.js');

ok('homepage ink cover (React)', hero.includes('className="u2-cover"'));
ok('homepage ink cover (static shell)', shell.includes('deh-home-hero') &&
  shell.includes('background: #1B1A17') && shell.includes('<em>production.</em>'));
ok('no counts: Browse all articles', home.includes('Browse all articles') &&
  !/Browse all \{/.test(home) && ssg.includes('Browse all articles</a>'));
ok('no counts: reference total gone', !home.includes('referenceTotal') &&
  !shell.includes('1,115') && !home.includes('section.count'));
ok('no counts: tools count gone', !home.includes('formatCount(homeCounts.tools)') &&
  !shell.includes('120 live tools'));
ok('no counts: header nav labels', !header.includes('ENTRIES') &&
  !header.includes('homeCounts'));
ok('homepage learn-next ladder', home.includes('Learn next, by path') &&
  home.indexOf("href: '/articles'") < home.indexOf("href: '/concepts'") &&
  home.indexOf("href: '/concepts'") < home.indexOf("href: '/interview-prep'") &&
  home.indexOf("href: '/practice'") < home.indexOf("href: '/tools'"));
ok('one newsletter block on homepage',
  (home.match(/DarkNewsletterBlock/g) || []).length >= 1 &&
  (home.match(/id="letter"/g) || []).length === 1);
ok('article standfirst', article.includes('u2-standfirst mt-5'));
ok('article ladder rendered + curated deduped',
  article.includes('<NextStepLadder') && article.includes('excludeHrefs={ladderHrefs}'));
ok('ladder order Article<Concept<Interview<Tool',
  ladderLib.indexOf("kind: 'Article'") < ladderLib.indexOf("kind: 'Concept'") &&
  ladderLib.indexOf("kind: 'Concept'") < ladderLib.indexOf("kind: 'Interview Prep'") &&
  ladderLib.indexOf("kind: 'Interview Prep'") < ladderLib.indexOf("kind: 'Tool'"));
ok('SSG ladder parity (shared lib)', ssg.includes('nextStepLadderHTML') &&
  ssg.includes("from '../src/lib/nextStepLadder.js'") &&
  ladder.includes("from '@/lib/nextStepLadder'"));
ok('author card untouched/clean', read('src/components/AuthorBioCard.jsx').length > 0 &&
  !/BRONZE|SILVER|GOLD|medallion/i.test(read('src/components/AuthorBioCard.jsx')));
ok('no floating header introduced', !/position:\s*fixed/.test(css.slice(css.indexOf('U2 AC3-lite'))));

console.log(fail ? `\n${fail} FAIL` : '\nAll U2 T0+T1 checks pass');
process.exit(fail ? 1 : 0);
