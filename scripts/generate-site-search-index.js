/**
 * Site search index generator (⌘K).
 *
 * Builds ONE compact, prebuilt index covering every human-visible section:
 * articles (+ Weekly issues), practice (hub, tracks, mock exams, topics and
 * all 1995 questions = 2099), glossary, compare, how-to, errors, reference,
 * cheatsheets and routed tools. No backend, no WordPress API call at search
 * time: the modal lazy-loads this file as its own chunk on first open.
 *
 * Output: src/data/siteSearchIndex.json
 * Shape:  { v: 1, counts: {section: n, ...}, docs: [tuple, ...] }
 * Tuple:  [section, href, title, excerpt, headings, keywords, bodyTokens]
 *   - headings / keywords are space-joined strings (scoring fields)
 *   - bodyTokens is a space-joined bag of the doc's most distinctive body
 *     terms (tf-idf, stopwords removed, terms already in title/headings/
 *     keywords excluded). It is a scoring field only, never displayed.
 *
 * Deterministic: no timestamps, stable sort orders, so rebuilds only diff
 * when content changes. Run via `npm run search:index` (wired into prebuild).
 *
 * NOTE: src/data/searchIndex.json is a different file (glossary/compare hub
 * pages + pseo loaders read it). Do not merge or delete it here.
 */

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath, pathToFileURL } from 'url';
import { loadPracticeCatalog } from './lib/siteCatalog.js';
import { EXCLUDED_ARTICLE_SLUGS } from '../src/data/excludedSlugs.js';
import { normaliseTechnicalDictionaryData, technicalDictionaryText } from '../src/lib/plainEnglish.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'src', 'data');
const OUTPUT = path.join(DATA, 'siteSearchIndex.json');

// Size budget: the index is lazy-loaded on first ⌘K open, never on the
// critical path. Keep the gzipped payload under this ceiling; the generator
// fails loudly instead of silently shipping a heavier chunk.
const GZIP_BUDGET_KB = 330; // tranche 1 CAPS trimmed instead of raising (24 Dec 2026)

const normalizeField = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9+#]+/g, ' ')
    .trim();

const SECTION_BASE = {
  article: '/articles',
  weekly: '/articles',
  concept: '/concepts',
  glossary: '/glossary',
  technicaldictionary: '/technical-dictionary',
  compare: '/compare',
  howto: '/how-to',
  errors: '/errors',
  reference: '/reference',
  cheatsheet: '/cheatsheets',
  tool: '/tools',
  practice: '/practice',
  interview: '/interview-prep',
};

// Trimmed 24 Dec 2026 (excerpt 104->96, headings 132->120, keywords
// 80->72, bodyTokens 24->20) plus excluded-slug skip below: the index
// sat at ~327/330 KB gzip with the budget check absent from CI, so the
// next content tranche would have breached or silently staled ⌘K.
// verifySiteSearch.js now runs in build:verify; keep real headroom
// instead of raising the budget.
// Wave 4+5 (24 Dec 2026): 284 more practice questions; practice tuples
// trimmed 28/28/24/3 -> 24/24/20/2 instead of raising the budget.
// Wave 3 (24 Dec 2026): 662 more practice questions took the index to
// 354.5 KB gzip. Tuples trimmed again instead of raising the budget:
// global caps below, practice-question tuples 48/48/40/4 -> 28/28/24/3.
// Wave 2 dbt (27 Dec 2026): 49 new pSEO pages took headroom to 8.5 KB;
// caps trimmed again (excerpt 76->72, headings 92->88, bodyTokens 14->12)
// instead of raising the budget. Keywords cap kept: error codes live there.
// Wave 4 SQL (27 Dec 2026): 50 new pSEO pages took headroom to 7.7 KB;
// caps trimmed again (excerpt 72->68, headings 88->82, bodyTokens 12->10)
// instead of raising the budget. Keywords cap kept: error codes live there.
// Technical Dictionary dictionary (28 Dec 2026): 102 new docs took headroom to
// 8.4 KB; caps trimmed again (excerpt 68->64, headings 82->78).
// Technical Dictionary +150 (28 Dec 2026): 150 more docs took headroom to
// 1.6 KB; caps trimmed again (excerpt 64->56, headings 78->70).
// Dictionary Wave1 Batch1 (29 Dec 2026): 30 more docs took headroom to
// 8.1 KB; caps trimmed again (excerpt 56->52, headings 70->66).
const CAPS = {
  excerpt: 52,
  headings: 66,
  keywords: 56,
  bodyTokens: 10,
};

const STOPWORDS = new Set(
  (
    'the a an and or of to in for on with is are was were be been being it its this that these those ' +
    'you your we our they their he she as at by from into over under than then so such if when while ' +
    'how what why which who whom can could should would will shall may might must do does did done ' +
    'have has had having not no yes but about after before between through during each other more most ' +
    'much many any all one two first second use using used uses way ways thing things get gets got make ' +
    'makes made like just also only even still back well really actually often usually typically example ' +
    'examples note notes see read keep keeps need needs want wants let lets say says said go goes going ' +
    'come comes take takes put puts set sets run runs running work works working build builds building ' +
    'per via within without across around against toward towards upon among along behind beyond plus ' +
    'however therefore instead otherwise meanwhile finally next last new same different own another ' +
    'every either neither both few several own once here there where why how'
  ).split(' ')
);

const KEEP_SHORT = new Set(['sql', 'dbt', 'aws', 'gcp', 'cdc', 'etl', 'elt', 'api', 's3', 'ai', 'ml', 'bi', 'qa', 'io', 'os', 'id', 'pk', 'fk', 'ui', 'ux']);

export function stripHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&#x0*27;|&apos;|&#8217;|&#x2019;|&rsquo;/gi, "'")
    .replace(/&#8211;|&#8212;|&#x2013;|&#x2014;|&ndash;|&mdash;/gi, ' - ')
    .replace(/&#(?:\d+|x[0-9a-f]+);/gi, ' ')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function cap(text, max) {
  const t = stripHtml(text);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim();
}

export function tokenize(text) {
  return stripHtml(text)
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .map((t) => t.replace(/^[+#]+|[+#]+$/g, ''))
    .filter((t) => t && (t.length >= 3 || KEEP_SHORT.has(t)) && !STOPWORDS.has(t) && !/^\d+$/.test(t));
}

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(DATA, rel), 'utf-8'));
}

function readPseoDir(dir) {
  const abs = path.join(DATA, 'pseo', dir);
  const out = [];
  for (const file of fs.readdirSync(abs).filter((f) => f.endsWith('.json')).sort()) {
    out.push(...JSON.parse(fs.readFileSync(path.join(abs, file), 'utf-8')));
  }
  return out;
}

const joinText = (parts) => parts.filter(Boolean).join(' ');
/** Flatten strings out of nested arrays/objects (pros/cons, gotchas, …). */
const stringsDeep = (value) => {
  if (!value) return [];
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(stringsDeep);
  if (typeof value === 'object') return Object.values(value).flatMap(stringsDeep);
  return [];
};
const faqQuestions = (faqs, n = 2) => (faqs || []).slice(0, n).map((f) => f.question).filter(Boolean);

// SEO refresh tranche 1 (24 Dec 2026): secondary terms for refreshed
// pages, keywords field only (wsD search budget: <=60 chars/page).
const REFRESH_KEYWORDS = {
  // Flagship scrolly: homepage strip phrases land on the article.
  'grain-and-join-fanout-sql-duplicate-rows-metrics': 'interactive chapters scroll the join',
  'open-semantic-interchange-snowflake-ai-problem-solved': 'apache ossie ossie yaml osi snowflake semantic view import',
  'airflow-vs-prefect': 'airflow vs prefect pricing prefect cloud pricing migration airflow 3',
  'dbt-projects-snowflake-structure': 'dbt project structure dbt project layout dbt on snowflake',
  'snowflake-cortex-cost-comparison': 'snowflake ai pricing cortex ai pricing per token ai credits',
  'build-snowflake-cortex-ai-agent-guide': 'cortex agents create agent data_agent_run cortex analyst search',
  'snowflake-cost-optimization-techniques-2026': 'snowflake pricing guide snowflake credit cost',
  'dbt-mcp-server-snowflake-semantic-layer': 'dbt mcp server metricflow lineage model health',
  'dbr-fusion-engine-migration-guide': 'dbt v2 fusion migration dbt fusion engine',
  'snowflake-cortex-sense-context-runtime': 'cortex sense context layer snowflake preview',
  'sodacl-data-quality-checks-snowflake-dbt': 'sodacl soda v4 data contracts checks snowflake',
  'airflow-asset-data-aware-scheduling-data-quality-gates': 'airflow asset scheduling batch_asset_events 3.4',
  'iceberg-catalog-choice-polaris-glue-unity-catalog': 'iceberg catalog polaris horizon unity catalog federation',
};

async function collectDocs() {
  const docs = [];
  const push = (section, href, title, excerpt, headings, keywords, body, tokenCap) =>
    docs.push({ section, href, title: stripHtml(title), excerpt, headings, keywords, body, tokenCap });

  // --- Articles + Weekly issues (wp-seed is the build-time source of truth;
  // pseo/articles.json carries the curated keywords/categories per slug).
  const catalog = new Map(readJson('pseo/articles.json').map((a) => [a.slug, a]));
  const tags = readJson('wp-seed/tags.json');
  const weeklyTag = (tags.tags || tags).find((t) => t.slug === 'data-stack-weekly');
  const posts = [];
  for (let i = 1; ; i += 1) {
    const rel = `wp-seed/posts-${i}.json`;
    if (!fs.existsSync(path.join(DATA, rel))) break;
    posts.push(...readJson(rel).posts);
  }
  const announcementCategoryIds = new Set(
    (readJson('wp-seed/categories.json').categories || [])
      .filter((c) => String(c.slug || '').toLowerCase() === 'announcements')
      .map((c) => c.id)
  );
  for (const post of posts) {
    // 301-merged legacy slugs are not pages: indexing them put
    // redirecting duplicates in ⌘K results (7 of them, audit 24 Dec).
    if (EXCLUDED_ARTICLE_SLUGS.includes(post.slug)) continue;
    // Paid announcements live under /announcements/, out of article search.
    if ((post.categories || []).some((id) => announcementCategoryIds.has(id))) continue;
    const meta = catalog.get(post.slug) || {};
    const isWeekly = weeklyTag && (post.tags || []).includes(weeklyTag.id);
    const headings = [...String(post.content?.rendered || '').matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)]
      .map((m) => stripHtml(m[1]))
      .filter(Boolean)
      .slice(0, 8);
    push(
      isWeekly ? 'weekly' : 'article',
      `/articles/${post.slug}`,
      post.title?.rendered || meta.title || post.slug,
      cap(post.excerpt?.rendered || '', CAPS.excerpt),
      cap(headings.join(' · '), CAPS.headings),
      cap(joinText([REFRESH_KEYWORDS[post.slug] || '', ...(meta.keywords || []), ...(meta.categories || [])]), CAPS.keywords),
      stripHtml(post.content?.rendered || '')
    );
  }
  // Weekly hub itself, so "weekly" / "newsletter" lands somewhere sensible.
  push(
    'weekly',
    '/weekly',
    'Data Stack Weekly',
    'The Friday data engineering digest: the write-ups and stack changes worth your time, with a practitioner take on each.',
    'Past issues · Every Friday · One sharp brief',
    'newsletter digest weekly friday data stack weekly',
    'Data Stack Weekly newsletter digest Friday curated pipelines lakehouses streaming data quality platforms AI practitioner take'
  );

  // --- Interview system: hub, tracks, bank, drill (synonyms: interview
  // questions / prep / track / say-as-is; cheatsheets keep answer intent).
  push('interview', '/interview-prep', 'Data Engineering Interview Prep — Tracks by Stack',
    cap('Interview tracks scoped the way JDs ask: say-as-is answers, traps, worked proof and drills.', CAPS.excerpt),
    cap('Snowflake · dbt · SQL · Airflow · Python · Modelling · AWS · Spark Kafka · System design · Behavioural · India', CAPS.headings),
    cap('interview questions interview prep data engineer interview track say as is', CAPS.keywords),
    'data engineering interview prep tracks snowflake dbt sql airflow python modelling aws spark kafka system design behavioural india hiring question bank drill');
  try {
    const trackDir = path.join(DATA, 'interview', 'tracks');
    for (const file of fs.readdirSync(trackDir).filter((f) => f.endsWith('.json')).sort()) {
      const t = JSON.parse(fs.readFileSync(path.join(trackDir, file), 'utf-8'));
      const blocks = (t.blocks || []).map((b) => b.title).join(' · ');
      const concepts = (t.blocks || []).flatMap((b) => b.units.map((u) => u.concept)).join(' ');
      push('interview', `/interview-prep/${t.track}`, `${t.title} Interview Prep Track`,
        cap(t.tagline || '', CAPS.excerpt), cap(blocks, CAPS.headings),
        cap(`${t.title} interview questions ${t.title} interview prep track traps drills`, CAPS.keywords),
        `${t.tagline || ''} ${blocks} ${concepts}`);
    }
  } catch { /* tracks not built yet */ }
  push('interview', '/interview-prep/questions', 'Interview Question Bank',
    cap('Every interview stem in one filterable bank with hidden answers.', CAPS.excerpt),
    cap('Filter by stack topic level', CAPS.headings), cap('interview question bank questions answers', CAPS.keywords),
    'interview question bank filter stack topic level hidden answers drill');
  push('interview', '/interview-prep/drill', 'Interview Drill — Spaced Repetition',
    cap('One question at a time, reveal, rate yourself, reviews scheduled.', CAPS.excerpt),
    cap('Spaced repetition drill', CAPS.headings), cap('interview drill mock practice spaced repetition', CAPS.keywords),
    'interview drill spaced repetition mock questions rate yourself due reviews');

  // --- Concepts hub + primers
  const concepts = readJson('concepts.json');
  let conceptDepth = {};
  try { conceptDepth = readJson('conceptDepth.json'); } catch { conceptDepth = {}; }
  push('concept', '/concepts', 'Data Engineering Concepts: A Learning Path',
    cap('101 data engineering concepts as one production learning path.', CAPS.excerpt),
    cap(concepts.groups.join(' · '), CAPS.headings), 'concepts learning path map 101', concepts.nodes.map((n) => n.name).join(' '));
  for (const node of concepts.nodes) {
    const primer = concepts.primers[node.slug];
    const depth = conceptDepth[node.slug];
    push('concept', `/concepts/${node.slug}`,
      primer ? primer.title : depth ? `${node.name} in Production` : `${node.name} — Data Engineering Concept`,
      primer ? cap(node.note || '', CAPS.excerpt) : '', // depth hook omitted: gzip budget
      cap(node.group || '', 48), 'concept',
      primer ? primer.html : '');
  }

  // --- Glossary
  for (const g of readPseoDir('glossary')) {
    push(
      'glossary',
      `/glossary/${g.slug}`,
      g.term,
      cap(g.shortDefinition, CAPS.excerpt),
      cap(faqQuestions(g.faqs).join(' · '), CAPS.headings),
      cap(joinText([...(g.keywords || []), g.category]), CAPS.keywords),
      joinText([g.fullDefinition, g.practitionerIntro, ...stringsDeep(g.keyPoints), ...stringsDeep(g.gotchas)])
    );
  }

  // --- Technical Dictionary (analogy-first dictionary; live terms only, planned stay out)
  const technicalDictionary = normaliseTechnicalDictionaryData(readJson('plainEnglish.json'));
  push('technicaldictionary', '/technical-dictionary', 'Technical Dictionary Tech Dictionary',
    cap('Tech words explained like a friend would: analogy first, jargon last.', CAPS.excerpt),
    cap(technicalDictionary.shelves.map((s) => s.name).join(' \u00b7 '), CAPS.headings),
    'technical dictionary analogy eli5 beginner terms', technicalDictionary.liveTerms.map((t) => t.title).join(' '));
  for (const t of technicalDictionary.liveTerms) {
    push('technicaldictionary', `/technical-dictionary/${t.slug}`, `${t.title} in Technical Dictionary`,
      cap(technicalDictionaryText(t.tldr), CAPS.excerpt), cap('In one breath \u00b7 Picture it like this \u00b7 How it actually works', CAPS.headings),
      cap(joinText([...t.aliases, t.shelf, 'technical dictionary analogy']), CAPS.keywords),
      joinText([technicalDictionaryText(t.analogy), technicalDictionaryText(t.howItWorks), technicalDictionaryText(t.deExample), technicalDictionaryText(t.confusion)]));
  }

  // --- Compare (no `title` field in source data: construct it)
  for (const c of readPseoDir('comparisons')) {
    const toolA = c.toolA || c.tool1?.name || '';
    const toolB = c.toolB || c.tool2?.name || '';
    push(
      'compare',
      `/compare/${c.slug}`,
      c.title || `${toolA} vs ${toolB}`,
      cap(c.shortVerdict || c.verdict || '', CAPS.excerpt),
      cap(joinText([...(c.features || []).map((f) => f.name), ...faqQuestions(c.faqs)]).replace(/\s+/g, ' '), CAPS.headings),
      cap(joinText([toolA, toolB, c.category, 'vs versus comparison']), CAPS.keywords),
      joinText([
        c.intro,
        c.finalVerdict,
        ...(c.features || []).flatMap((f) => [f.toolAValue, f.toolBValue]),
        ...stringsDeep(c.pros),
        ...stringsDeep(c.cons),
      ])
    );
  }

  // --- How-to / Reference / Errors share the guide shape
  const guide = (section, base, items, extra) => {
    for (const item of items) {
      push(
        section,
        `${base}/${item.slug}`,
        item.title,
        cap(item.shortAnswer, CAPS.excerpt),
        cap(
          joinText([
            ...(item.steps || []).map((s) => s.title),
            ...(item.causes || []).map((s) => s.title),
            ...(item.fixes || []).map((s) => s.title),
            ...faqQuestions(item.faqs),
          ]),
          CAPS.headings
        ),
        cap(joinText([...(item.keywords || []), item.platform, item.task, extra ? extra(item) : '']), CAPS.keywords),
        joinText([
          item.intro,
          ...(item.steps || []).map((s) => s.body),
          ...(item.causes || []).map((s) => s.body),
          ...(item.fixes || []).map((s) => s.body),
          ...stringsDeep(item.pitfalls),
          item.prevention,
        ])
      );
    }
  };
  guide('howto', '/how-to', readPseoDir('howto'));
  guide('reference', '/reference', readPseoDir('reference'));
  // The exact error string is what people paste into search: index it.
  guide('errors', '/errors', readPseoDir('errors'), (item) => cap(item.errorMessage, 90));

  // --- Cheatsheets (JS module, not JSON)
  const { cheatsheets } = await import(pathToFileURL(path.join(DATA, 'cheatsheetData.js')).href);
  for (const sheet of cheatsheets) {
    push(
      'cheatsheet',
      `/cheatsheets/${sheet.slug}`,
      sheet.title,
      cap(sheet.shortDescription, CAPS.excerpt),
      cap((sheet.sections || []).map((s) => s.title).join(' · '), CAPS.headings),
      cap(joinText([sheet.category, sheet.difficulty, 'cheat sheet cheatsheet']), CAPS.keywords),
      joinText([
        sheet.intro,
        ...(sheet.sections || []).flatMap((s) => (s.items || []).flat().filter((x) => typeof x === 'string')),
      ])
    );
  }

  // --- Tools (routed only; the external certification entry is not a page)
  const { TOOLS, toolHref, getDomainLabel } = await import(
    pathToFileURL(path.join(DATA, 'toolsCatalog.js')).href
  );
  for (const tool of TOOLS.filter((t) => !t.external)) {
    push(
      'tool',
      toolHref(tool),
      tool.title,
      cap(tool.tagline, CAPS.excerpt),
      cap(joinText(tool.taskKeywords || []), CAPS.headings),
      cap(
        joinText([...(tool.keywords || []), tool.category, tool.domain, getDomainLabel(tool), tool.kind]),
        CAPS.keywords
      ),
      joinText([tool.description, tool.primaryFor])
    );
  }

  // --- Practice: hub + 15 tracks + 15 mock exams + 73 topics + 1995
  // questions = 2099, the site's largest section (was absent from search).
  // Question entries stay compact (short excerpt, fewer body tokens) so
  // 1995 of them do not blow the lazy-loaded index budget.
  for (const entry of loadPracticeCatalog()) {
    const q = entry.question;
    push(
      'practice',
      entry.path,
      entry.title,
      cap(entry.summary, q ? 24 : CAPS.excerpt),
      cap(joinText([entry.topicName, entry.meta?.shortTitle, entry.kind === 'mock-exam' ? 'timed mock exam' : 'practice test']), q ? 24 : CAPS.headings),
      cap(joinText(['practice', entry.meta?.shortTitle, entry.meta?.provider, entry.topicName, ...(q?.tags || [])]), q ? 20 : CAPS.keywords),
      q ? joinText([q.stem, q.explanation]) : entry.summary,
      q ? 2 : undefined
    );
  }

  return docs;
}

/** Replace each doc's raw body with its most distinctive terms (tf-idf). */
function distillBodies(docs) {
  const perDoc = docs.map((doc) => {
    const counts = new Map();
    for (const token of tokenize(doc.body.slice(0, 24000))) counts.set(token, (counts.get(token) || 0) + 1);
    return counts;
  });
  const df = new Map();
  for (const counts of perDoc) for (const token of counts.keys()) df.set(token, (df.get(token) || 0) + 1);
  const maxDf = docs.length * 0.35;

  docs.forEach((doc, i) => {
    // Excerpt included: a body token repeating an excerpt word only
    // earned the diminishing-returns fraction of the body weight, so
    // the slot is better spent on the next distinctive term.
    const alreadyIndexed = new Set(tokenize(`${doc.title} ${doc.headings} ${doc.keywords} ${doc.excerpt}`));
    const scored = [...perDoc[i].entries()]
      .filter(([token]) => !alreadyIndexed.has(token) && df.get(token) <= maxDf)
      .map(([token, tf]) => [token, Math.sqrt(tf) * Math.log(1 + docs.length / df.get(token))])
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, doc.tokenCap || CAPS.bodyTokens)
      .map(([token]) => token);
    doc.bodyTokens = scored.join(' ');
    delete doc.body;
  });
}

async function main() {
  const docs = await collectDocs();

  // Guardrails: a silently dropped/duplicated section is a production bug.
  const seen = new Set();
  for (const doc of docs) {
    if (!doc.href || !doc.title) throw new Error(`Search doc missing href/title: ${JSON.stringify(doc).slice(0, 160)}`);
    if (seen.has(doc.href)) throw new Error(`Duplicate search href: ${doc.href}`);
    seen.add(doc.href);
  }
  const counts = {};
  for (const doc of docs) counts[doc.section] = (counts[doc.section] || 0) + 1;
  for (const section of ['article', 'glossary', 'compare', 'howto', 'errors', 'reference', 'cheatsheet', 'tool', 'weekly', 'practice', 'interview']) {
    if (!counts[section]) throw new Error(`Search index has zero ${section} docs — data source moved?`);
  }
  const practiceQuestions = docs.filter((d) => d.section === 'practice' && d.href.includes('/q/')).length;
  // Floors at final question coverage (24 Dec 2026): growth ok, shrinkage fails.
  if (counts.practice < 2099 || practiceQuestions < 1995) {
    throw new Error(`Practice search coverage shrank: ${counts.practice} practice docs, ${practiceQuestions} questions (floors 2099/1995)`);
  }

  distillBodies(docs);

  const payload = {
    v: 1,
    counts,
    // hrefs are stored slug-only (section base re-added by the engine);
    // a leading '/' marks a full path (the /weekly hub).
    // headings/keywords/bodyTokens are scoring-only: emit them normalized
    // (lowercase, punctuation as spaces) so the client skips re-normalizing.
    docs: docs.map((d) => [
      d.section,
      d.href.startsWith(SECTION_BASE[d.section] + '/') ? d.href.slice(SECTION_BASE[d.section].length + 1) : d.href,
      d.title,
      d.excerpt,
      normalizeField(d.headings),
      normalizeField(d.keywords),
      d.bodyTokens,
    ]),
  };
  const json = JSON.stringify(payload);
  const gzKb = zlib.gzipSync(json, { level: 9 }).length / 1024;

  console.log(`Site search index: ${docs.length} docs ${JSON.stringify(counts)}`);
  console.log(`  raw ${(json.length / 1024).toFixed(1)} KB · gzip ${gzKb.toFixed(1)} KB (budget ${GZIP_BUDGET_KB} KB, headroom ${(GZIP_BUDGET_KB - gzKb).toFixed(1)} KB)`);
  // Fail BEFORE writing: an over-budget index must never replace the
  // committed one and ship because the exit code was missed.
  if (gzKb > GZIP_BUDGET_KB) {
    console.error(`✗ Search index exceeds gzip budget (${gzKb.toFixed(1)} > ${GZIP_BUDGET_KB} KB). Trim CAPS; existing index left untouched.`);
    process.exit(1);
  }
  fs.writeFileSync(OUTPUT, json, 'utf-8');
  console.log(`  -> ${path.relative(ROOT, OUTPUT)}`);
}

main().catch((error) => {
  console.error('Failed to generate site search index:', error);
  process.exit(1);
});
