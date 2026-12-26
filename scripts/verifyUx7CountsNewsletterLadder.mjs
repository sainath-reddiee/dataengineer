// UX7 subset B verifier (24 Dec 2026): no public counts in Header /
// SearchModal, exactly one DarkNewsletterBlock on articles hub,
// article detail and practice detail (announcements 0, none via
// Layout/Footer), next-step ladder on reference/errors/how-to detail
// + PracticeQuizPage, SSG ladder + article-newsletter parity and the
// dist article/announcement newsletter census.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ladderRungs } from '../src/lib/u2CompareHowto.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0;
let fail = 0;
const check = (label, ok) => {
  if (ok) { pass += 1; } else { fail += 1; console.log(`FAIL ${label}`); }
};
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const count = (text, needle) => text.split(needle).length - 1;

// --- (4) no public counts ---
const header = read('src/components/Header.jsx');
check('Header: no 1,014 references line', !header.includes('1,014 references'));
check('Header: concepts descriptor has no number',
  header.includes("descriptor: 'One path, in production order'") &&
  !/descriptor: '\d/.test(header));

const search = read('src/components/SearchModal.jsx');
check('SearchModal: facet chips render label only (no visible count)',
  !search.includes('> {count}</span>'));
check('SearchModal: disabled logic kept', search.includes('disabled={count === 0}'));
check('SearchModal: aria-live announcement kept with total for screen readers',
  search.includes('aria-live="polite"') && search.includes('${result.total} result'));
check('SearchModal: empty-state total removed',
  search.includes('Search all sections') && !search.includes('Search all sections ({result.total})'));
check('SearchModal: footer total removed',
  !search.includes("? `${result.total} result${result.total === 1 ? '' : 's'}`\n                : 'Articles") &&
  search.includes('Results across the hub'));

// --- (5) exactly one newsletter, none via layout ---
const layout = read('src/components/Layout.jsx');
const footer = read('src/components/Footer.jsx');
check('Layout renders no newsletter block',
  !layout.includes('<DarkNewsletterBlock') && !layout.includes('EmailDigestBanner'));
check('Footer renders no newsletter block',
  !footer.includes('<DarkNewsletterBlock') && !footer.includes('EmailDigestBanner'));

const article = read('src/pages/ArticlePage.jsx');
check('Article detail: exactly one DarkNewsletterBlock, source article_detail, no light banner',
  count(article, '<DarkNewsletterBlock') === 1 &&
  article.includes('<DarkNewsletterBlock source="article_detail" />') &&
  !article.includes('EmailDigestBanner'));
const articleEnd = article.slice(article.indexOf('End of article stays short'));
const articleOrder = ['{!isAnnouncement && (', '<ArticleSeries',
  'mx-auto mt-10 max-w-2xl lg:max-w-[784px]', '<DarkNewsletterBlock source="article_detail" />',
  '<NextStepLadder'].map((needle) => articleEnd.indexOf(needle));
check('Article detail: announcement-gated, prose-width wrapper, series -> newsletter -> ladder',
  articleOrder.every((idx, i) => idx > -1 && (i === 0 || idx > articleOrder[i - 1])));

const articles = read('src/pages/AllArticlesPage.jsx');
check('Articles hub: exactly one DarkNewsletterBlock',
  count(articles, '<DarkNewsletterBlock') === 1);
check('Articles hub: newsletter after pagination',
  articles.indexOf('aria-label="Article pages"') > -1 &&
  articles.indexOf('<DarkNewsletterBlock') > articles.indexOf('aria-label="Article pages"'));

const quiz = read('src/pages/PracticeQuizPage.jsx');
check('Practice detail: exactly one DarkNewsletterBlock',
  count(quiz, '<DarkNewsletterBlock') === 1);
check('Practice detail: newsletter after complete/results section',
  quiz.indexOf("q.status === 'complete'") > -1 &&
  quiz.indexOf('<DarkNewsletterBlock') > quiz.indexOf("q.status === 'complete'"));

const topic = read('src/pages/PracticeTopicPage.jsx');
check('Practice topic: exactly one DarkNewsletterBlock',
  count(topic, '<DarkNewsletterBlock') === 1);

// --- (6) next-step ladder ---
for (const kind of ['how-to', 'reference', 'errors', 'compare']) {
  const rungs = ladderRungs(kind, []);
  check(`ladderRungs(${kind}): 4 rungs, articles first, interview third, no counts`,
    rungs.length === 4 && rungs[0].cluster === 'articles' &&
    rungs[2].cluster === 'interview' &&
    rungs.every((r) => r.href && r.title && !/\d/.test(r.title)));
}
const refRungs = ladderRungs('reference', [
  { cluster: 'how-to', title: 'Worked task', href: '/how-to/x/' },
  { cluster: 'articles', title: 'Deep dive', href: '/articles/y/' },
]);
check('ladderRungs(reference): real related links win over fallbacks',
  refRungs[0].href === '/articles/y' && refRungs[1].href === '/how-to/x');

const guide = read('src/pages/PseoGuidePage.jsx');
check('PseoGuidePage: one U2NextStepLadder for every kind',
  count(guide, '<U2NextStepLadder') === 1 &&
  guide.includes('<U2NextStepLadder kind={kind} links={mergedRelated} />'));
check('PseoGuidePage: no second go-deeper ladder stacked on detail',
  !guide.includes('<U2Ladder'));

check('PracticeQuizPage: Next step, in order ladder with u2t2 styles',
  quiz.includes('className="u2t2-ladder"') &&
  quiz.includes('aria-label="Next step, in order"') &&
  quiz.includes('<h2>Next step, in order</h2>'));
check('PracticeQuizPage: ladder uses topic->interview mapping + track link',
  quiz.includes('t.interviewUnits') && quiz.includes('TRACK_LINKS[slug]?.interview'));
check('PracticeQuizPage: ladder+newsletter hidden during quiz, shown landing/complete',
  quiz.includes("const showNextStep = !mode || q.status === 'complete';") &&
  quiz.includes("className={showNextStep ? undefined : 'hidden'}") &&
  quiz.indexOf('showNextStep ?') < quiz.indexOf('className="u2t2-ladder"') &&
  quiz.indexOf('showNextStep ?') < quiz.indexOf('<DarkNewsletterBlock'));
check('PracticeQuizPage: BatchB keep-going rail hidden during quiz via html flag + CSS',
  quiz.includes("classList.toggle('quiz-in-progress', !showNextStep)") &&
  read('src/index.css').includes('html.quiz-in-progress [data-batch-b-links] { display: none; }'));
check('PracticeQuizPage: ladder rungs concepts/cheatsheets/practice, no counts',
  quiz.includes("href: '/concepts'") && quiz.includes("href: '/cheatsheets'") &&
  quiz.includes("href: '/practice'"));

// --- SSG parity (generator) ---
const ssg = read('scripts/generateStaticPagesIncremental.js');
check('SSG: reference/errors ladder mirrors React (u2LadderHTML)',
  ssg.includes("if (kind === 'errors' || kind === 'reference') body += u2LadderHTML(kind, kind, guide.slug);"));
check('SSG: template version bumped to >= 63 for article newsletter rebuild',
  Number((ssg.match(/PSEO_TEMPLATE_VERSION = (\d+)/) || [])[1]) >= 63);
check('SSG article: announcement-gated, dedupe-guarded hybridNewsletterHTML',
  ssg.includes('const articleNewsletterHtml = isAnnouncement || /class="hybrid-newsletter"/.test(crawlerBody + articleFaqHtml)') &&
  ssg.includes(': hybridNewsletterHTML();'));
check('SSG article: newsletter inserted exactly once, before the ladder',
  count(ssg, '${articleNewsletterHtml}') === 1 &&
  ssg.indexOf('${articleNewsletterHtml}') > -1 &&
  ssg.indexOf('${articleNewsletterHtml}') < ssg.indexOf('const ladder = nextStepLadderHTML(slug)'));
check('SSG article: scoped hybrid-news CSS capped at prose width',
  ssg.includes('.deh-mag .hybrid-newsletter { max-width: 784px;') &&
  ssg.includes('.deh-mag .hybrid-news-cta {'));

// --- dist census: articles exactly one newsletter before the ladder,
// announcements 0, footer 0. The scoped-CSS marker distinguishes a
// post-63 build from a stale dist: no marker anywhere = pre-63 dist,
// census skipped (rebuild owed); marker on some but not all article
// pages = partial rebuild, which fails. Announcement/footer zero is
// an invariant in both cohorts, so it is always checked.
const distDetailPages = (section) => {
  const dir = path.join(root, 'dist', section);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(dir, entry.name, 'index.html'))
    .filter((file) => fs.existsSync(file))
    .map((file) => ({ file, html: fs.readFileSync(file, 'utf8') }));
};
const censusMarker = '.deh-mag .hybrid-newsletter { max-width: 784px;';
const distArticles = distDetailPages('articles');
const distAnnouncements = distDetailPages('announcements');
const footerSlice = (html) => {
  const idx = html.indexOf('<footer class="site-footer">');
  return idx === -1 ? '' : html.slice(idx);
};
if (!distArticles.length) {
  console.log('SKIP dist article newsletter census (not built)');
} else {
  check(`dist census: footer newsletter 0 on all ${distArticles.length} article pages`,
    distArticles.every(({ html }) => count(footerSlice(html), 'class="hybrid-newsletter"') === 0));
  const marked = distArticles.filter(({ html }) => html.includes(censusMarker));
  if (!marked.length) {
    console.log(`SKIP dist article newsletter census (${distArticles.length} pages, pre-63 stale dist — rebuild owed)`);
  } else {
    check(`dist census: post-63 marker on all ${distArticles.length} article pages (no partial rebuild)`,
      marked.length === distArticles.length);
    check(`dist census: exactly one newsletter on all ${distArticles.length} article pages`,
      distArticles.every(({ html }) => count(html, 'class="hybrid-newsletter"') === 1));
    check('dist census: newsletter before ladder on all article pages',
      distArticles.every(({ html }) =>
        html.indexOf('class="hybrid-newsletter"') > -1 &&
        html.indexOf('class="hybrid-newsletter"') < html.indexOf('class="u2-ladder"')));
  }
}
check(`dist census: newsletter 0 on all ${distAnnouncements.length} announcement pages`,
  distAnnouncements.every(({ html }) => count(html, 'class="hybrid-newsletter"') === 0 &&
    count(footerSlice(html), 'class="hybrid-newsletter"') === 0));

console.log(`verifyUx7CountsNewsletterLadder: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
