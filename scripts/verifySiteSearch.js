/**
 * Verify the ⌘K site search: index integrity, size budget, and ranking on
 * known queries. Run after `npm run search:index`:
 *   node scripts/verifySiteSearch.js
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { POPULAR, highlightSegments, searchIndex } from '../src/lib/siteSearch.js';
import { EXCLUDED_ARTICLE_SLUGS } from '../src/data/excludedSlugs.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const indexPath = path.join(ROOT, 'src', 'data', 'siteSearchIndex.json');

let failures = 0;
const check = (label, condition, detail = '') => {
  console.log(`${condition ? '✓' : '✗ FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!condition) failures += 1;
};

if (!fs.existsSync(indexPath)) {
  console.error('✗ src/data/siteSearchIndex.json missing — run npm run search:index');
  process.exit(1);
}
const raw = fs.readFileSync(indexPath);
const payload = JSON.parse(raw.toString('utf-8'));
const gzKb = zlib.gzipSync(raw, { level: 9 }).length / 1024;

console.log(`Index: ${payload.docs.length} docs, counts ${JSON.stringify(payload.counts)}`);
console.log(`Size: ${(raw.length / 1024).toFixed(1)} KB raw, ${gzKb.toFixed(1)} KB gzip\n`);

// Budget mirrors GZIP_BUDGET_KB in generate-site-search-index.js (the old
// 240 KB here was already exceeded by the pre-practice index at ~282 KB).
check('gzip size within 330 KB budget', gzKb <= 330, `${gzKb.toFixed(1)} KB`);
// Early warning, not the cliff: at 327/330 KB (24 Dec 2026) the next
// tranche would have breached mid-batch. Fail while there is still
// room to trim CAPS deliberately. This verifier runs in build:verify
// (package.json) so budget/freshness can no longer drift silently
// while deploy.yml builds with build:vite (prebuild never fires).
check('gzip headroom >= 10 KB (trim CAPS before the cliff)', gzKb <= 320, `${(330 - gzKb).toFixed(1)} KB headroom`);
// Freshness: ⌘K must not carry 301-merged legacy slugs, and the
// article tranche must match the wp-seed source minus exclusions —
// a stale committed index (new articles missing from search) fails.
const articleSlugs = payload.docs.filter(([s]) => s === 'article' || s === 'weekly').map(([, slug]) => slug);
const excludedPresent = EXCLUDED_ARTICLE_SLUGS.filter((slug) => articleSlugs.includes(slug));
check('no excluded/legacy article slugs in index', excludedPresent.length === 0, excludedPresent.join(','));
const seedSlugs = [];
for (let i = 1; ; i += 1) {
  const seedPath = path.join(ROOT, 'src', 'data', 'wp-seed', `posts-${i}.json`);
  if (!fs.existsSync(seedPath)) break;
  seedSlugs.push(...JSON.parse(fs.readFileSync(seedPath, 'utf-8')).posts.map((p) => p.slug));
}
const expectedArticles = seedSlugs.filter((slug) => !EXCLUDED_ARTICLE_SLUGS.includes(slug));
const missingArticles = expectedArticles.filter((slug) => !articleSlugs.includes(slug));
check(
  'article coverage matches wp-seed minus exclusions (regenerate: npm run search:index)',
  missingArticles.length === 0,
  missingArticles.length ? `missing ${missingArticles.join(',')}` : `${expectedArticles.length} articles`
);
check('total docs >= 2000', payload.docs.length >= 2000, String(payload.docs.length));
check('practice coverage >= 2099 pages', payload.counts.practice >= 2099, String(payload.counts.practice));
check(
  'practice coverage includes >= 1995 questions',
  payload.docs.filter(([section, slug]) => section === 'practice' && slug.includes('/q/')).length >= 1995
);
for (const [section, min] of Object.entries({
  article: 130, glossary: 195, compare: 145, howto: 350, errors: 135,
  reference: 85, cheatsheet: 70, tool: 48, weekly: 1, practice: 2099,
})) {
  check(`${section} count >= ${min}`, (payload.counts[section] || 0) >= min, String(payload.counts[section] || 0));
}

const hrefs = new Set();
let duplicates = 0;
for (const [section, slug, title] of payload.docs) {
  const href = slug.startsWith('/') ? slug : `${section}/${slug}`;
  if (hrefs.has(href)) duplicates += 1;
  hrefs.add(href);
  if (!title || !slug) check(`doc has title+slug (${section})`, false, JSON.stringify([section, slug, title]));
}
check('no duplicate hrefs', duplicates === 0, `${duplicates} duplicates`);
const ENTITY = /&(?:#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/i;
const entityDocs = payload.docs.filter(([, , title, excerpt, headings, keywords, body]) =>
  [title, excerpt, headings, keywords, body].some((v) => ENTITY.test(v || '')));
check('no HTML entities in any search field', entityDocs.length === 0, entityDocs.map((d) => d[1]).join(','));
const dpdp = payload.docs.find(([, slug]) => slug === 'india-dpdp-act-data-engineers-consent-purpose-erasure-design');
check('hex apostrophe decoded (DPDP excerpt)', Boolean(dpdp?.[3].startsWith("India's DPDP Act")), dpdp?.[3]);
check('no x27 body-token debris', !payload.docs.some((d) => /(?:^| )x27(?: |$)/.test(d[6] || '')));
for (const item of POPULAR) {
  const found = payload.docs.some(([section, slug]) =>
    (slug.startsWith('/') ? slug : `${{ article: '/articles', weekly: '/articles', concept: '/concepts', glossary: '/glossary', compare: '/compare', howto: '/how-to', errors: '/errors', reference: '/reference', cheatsheet: '/cheatsheets', tool: '/tools', practice: '/practice' }[section]}/${slug}`) === item.href
  );
  check(`popular shortcut exists: ${item.href}`, found);
}

const top = (query, options) => searchIndex(payload, query, options);
const flatHrefs = (result) => result.flat.map((d) => d.href);

// --- Known queries: top results must be sensible, Articles boosted ---
const pricing = top('snowflake pricing');
check('snowflake pricing: Articles group first', pricing.groups[0]?.section === 'article');
check(
  'snowflake pricing: top article is a Snowflake cost piece',
  /snowflake/i.test(pricing.flat[0].title) && /cost/i.test(pricing.flat[0].title),
  pricing.flat[0].title
);
check(
  'snowflake pricing: cost calculator is top-2 tool',
  flatHrefs(top('snowflake pricing', { section: 'tool' })).slice(0, 2).includes('/tools/snowflake-cost-calculator')
);

const snapshots = top('dbt snapshots');
check(
  'dbt snapshots: article leads (boost beats exact glossary term)',
  snapshots.flat[0].section === 'article' && /snapshot/i.test(snapshots.flat[0].title),
  snapshots.flat[0].href
);
check(
  'dbt snapshots: SCD Type 2 pitfalls article in top 3',
  flatHrefs(snapshots).slice(0, 3).includes('/articles/dbt-snapshots-scd-type-2-snowflake-pitfalls'),
  flatHrefs(snapshots).slice(0, 3).join(',')
);
check('dbt snapshots: glossary term still surfaced', snapshots.groups.some((g) => g.section === 'glossary'));

const flatten = top('flatten json');
check(
  'flatten json: how-to guide in top 3',
  flatten.flat.slice(0, 3).some((d) => d.section === 'howto' && /flatten json/i.test(d.title)),
  flatten.flat.slice(0, 3).map((d) => d.title).join(' | ')
);
check('flatten json: JSON Flattener tool surfaced', flatHrefs(flatten).includes('/tools/json-flattener'));

const lag = top('kafka lag');
check('kafka lag: lag calculator first', lag.flat[0].href === '/tools/kafka-consumer-lag-calculator', lag.flat[0].href);
check(
  'kafka lag: diagnose-lag how-to surfaced',
  lag.flat.some((d) => d.section === 'howto' && /consumer lag/i.test(d.title))
);

const sodacl = top('sodacl');
check('sodacl: SodaCL article first', sodacl.flat[0].section === 'article' && /sodacl/i.test(sodacl.flat[0].title), sodacl.flat[0].title);
check('sodacl: glossary SodaCL surfaced (synonym/stem)', flatHrefs(sodacl).includes('/glossary/soda-cl'));

const dynamic = top('dynamic tables');
check(
  'dynamic tables: article guide first',
  dynamic.flat[0].section === 'article' && /dynamic tables/i.test(dynamic.flat[0].title),
  dynamic.flat[0].title
);

const costPerModel = top('cost per model');
check(
  'cost per model: cost-per-model calculator first',
  costPerModel.flat[0].href === '/tools/pipeline-cost-per-run-calculator',
  costPerModel.flat[0].href
);
check(
  'cost per model: true-cost-per-model article in top 6',
  flatHrefs(costPerModel).slice(0, 6).includes('/articles/snowflake-true-cost-per-dbt-model')
);

const practiceQ = top('kinesis firehose exactly once', { section: 'practice' });
check(
  'practice question findable by its unique title terms',
  flatHrefs(practiceQ).includes('/practice/aws-de-associate/q/kinesis-firehose-vs-kds-exactly-once'),
  flatHrefs(practiceQ).slice(0, 3).join(',')
);
check(
  'practice section filter returns only practice',
  practiceQ.flat.every((d) => d.section === 'practice') && practiceQ.flat.length > 0
);

// --- Engine behaviour ---
check('nonsense query returns nothing', top('xyzzy nonexistent').total === 0);
check('empty query returns nothing', top('   ').total === 0);
check(
  'type-ahead prefix finds dbt snapshots article',
  flatHrefs(top('snapsh')).includes('/articles/dbt-snapshots-scd-type-2-snowflake-pitfalls')
);
const toolsOnly = top('snowflake', { section: 'tool' });
check('section filter returns only that section', toolsOnly.flat.every((d) => d.section === 'tool') && toolsOnly.flat.length > 0);
check(
  'chip counts cover every section with matches',
  Object.keys(top('snowflake').countsBySection).length >= 8,
  JSON.stringify(top('snowflake').countsBySection)
);

const synthetic = {
  v: 1,
  counts: {},
  docs: [
    ['glossary', 'body-only', 'Unrelated Term', 'nothing here', '', '', 'zebra quokka'],
    ['glossary', 'heading-hit', 'Another Term', 'nothing here', 'zebra quokka heading', '', ''],
    ['glossary', 'title-hit', 'Zebra Quokka Guide', 'nothing here', '', '', ''],
    ['article', 'article-hit', 'Zebra Quokka Guide', 'nothing here', '', '', ''],
  ],
};
const syntheticResult = searchIndex(synthetic, 'zebra quokka');
check(
  'ranking: title > headings > body',
  syntheticResult.flat.map((d) => d.href).join(',') ===
    '/articles/article-hit,/glossary/title-hit,/glossary/heading-hit,/glossary/body-only',
  syntheticResult.flat.map((d) => d.href).join(',')
);
check(
  'ranking: Articles boost wins identical titles',
  syntheticResult.flat[0].section === 'article'
);

const segments = highlightSegments('dbt Snapshots for SCD Type 2', 'dbt snapshots');
check(
  'highlight marks both query terms',
  segments.filter((s) => s.hit).map((s) => s.text.toLowerCase()).join(' ') === 'dbt snapshots',
  JSON.stringify(segments)
);

// --- Latency smoke (informational; CI machines vary) ---
const started = performance.now();
for (let i = 0; i < 50; i += 1) searchIndex(payload, 'snowflake pricing');
console.log(`\nLatency: ${((performance.now() - started) / 50).toFixed(2)} ms/query (this machine)`);

for (const query of ['snowflake pricing', 'dbt snapshots', 'flatten json', 'kafka lag', 'sodacl', 'dynamic tables', 'cost per model']) {
  const result = top(query);
  console.log(`\n"${query}" (${result.total} matches, groups: ${result.groups.map((g) => g.section).join(' > ')})`);
  result.flat.slice(0, 5).forEach((d, i) => console.log(`  ${i + 1}. [${d.section}] ${d.title} (${d.score.toFixed(1)})`));
}

if (failures) {
  console.error(`\n✗ ${failures} site-search check(s) failed`);
  process.exit(1);
}
console.log('\n✓ All site-search checks passed');
