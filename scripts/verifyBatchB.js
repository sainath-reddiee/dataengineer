// Batch B guardrails (WS3 §9 + WS4 P0, 24 Dec 2026): 49-row link table
// fully implemented (H8/H9 landed on AC3 integration); sitemap split + honest lastmod;
// llms.txt single-source counts equal sitemap total; drill/bank SSG
// enrichment; mock-exam shells noindex and desitemapped.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BATCH_B_LINKS, BATCH_B_HELD_ROWS } from '../src/data/batchBInboundLinks.js';
import { loadSiteCatalog } from './lib/siteCatalog.js';
import {
  buildInterviewPages, buildMockExamPages, buildPracticeTopicPages, buildPracticeQuestionPages,
} from './lib/communityPages.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const check = (cond, msg) => {
  if (!cond) { failures += 1; console.error(`❌ ${msg}`); }
};

// --- Link table ---
const catalogPaths = new Set(loadSiteCatalog().map((e) => (e.path === '/' ? '/' : `${e.path}/`)));
const rows = Object.entries(BATCH_B_LINKS).flatMap(([source, links]) =>
  links.map((l) => ({ source, ...l })));
check(rows.length === 162, `162 implemented rows = 49 Batch B + 39 SEO refresh + 12 trending tranche 2 + 2 striking wsF + 30 dictionary batch1 + 30 dictionary batch2 (got ${rows.length})`);
const seenPair = new Set();
for (const r of rows) { const k = r.source + '->' + r.href; check(!seenPair.has(k), `no duplicate source->target ${k}`); seenPair.add(k); }
check(BATCH_B_HELD_ROWS.length === 0, 'no rows held (H8/H9 landed)');
const GENERIC = new Set(['click here', 'read more', 'go deeper', 'articles', 'concepts', 'tools']);
for (const r of rows) {
  check(catalogPaths.has(r.source), `${r.row} source exists: ${r.source}`);
  check(catalogPaths.has(r.href), `${r.row} target exists: ${r.href}`);
  check(!GENERIC.has(r.anchor.toLowerCase()), `${r.row} anchor descriptive`);
}

// --- Sitemap split ---
const publicDir = path.join(root, 'public');
const index = fs.readFileSync(path.join(publicDir, 'sitemap-index.xml'), 'utf8');
const childFiles = [...index.matchAll(/<loc>https:\/\/dataengineerhub\.blog\/(sitemap-[a-z-]+\.xml)<\/loc>/g)]
  .map((m) => m[1]);
check(childFiles.length === 8, `8 sitemap children (got ${childFiles.length})`);
let sitemapTotal = 0;
const lastmodCounts = {};
for (const file of childFiles) {
  const xml = fs.readFileSync(path.join(publicDir, file), 'utf8');
  sitemapTotal += (xml.match(/<url>/g) || []).length;
  check(!/<priority>|<changefreq>/.test(xml), `${file}: no priority/changefreq`);
  check(!xml.includes('/mock-exam'), `${file}: no mock-exam shells`);
  for (const m of xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) {
    lastmodCounts[m[1]] = (lastmodCounts[m[1]] || 0) + 1;
  }
}
const [topDate, topCount] = Object.entries(lastmodCounts).sort((a, b) => b[1] - a[1])[0];
const topShare = topCount / sitemapTotal;
// Bulk-stamp guard targets faked freshness: a generation-day stamp on a
// large share. Honest lastmod (24 Dec 2026) surfaces the real 2026-12-19
// pSEO batch date on ~34% of URLs — historical and truthful, not a stamp.
const todayUtc = new Date().toISOString().slice(0, 10);
check(!(topDate === todayUtc && topShare >= 0.25) && topShare < 0.5,
  `no bulk lastmod stamp (top ${topDate} share ${(topShare * 100).toFixed(1)}%)`);
check(fs.readFileSync(path.join(publicDir, 'sitemap.xml'), 'utf8') === index,
  'sitemap.xml is the index alias for one cycle');

// --- llms.txt single source ---
const llms = fs.readFileSync(path.join(publicDir, 'llms.txt'), 'utf8');
check(llms.includes(`${sitemapTotal.toLocaleString('en-US')} indexable pages`),
  `llms.txt total == sitemap total (${sitemapTotal})`);
check(!/2,263|498 explained|production-ready|production-tested/.test(llms),
  'llms.txt has no stale counts or production overclaim');
check(!/dataengineerhub\.blog\/(category|compare|cheatsheets|about)[)\s]/.test(llms),
  'llms.txt URLs carry trailing slashes');

// --- Drill / bank / mock / topic SSG ---
const [bank, drill] = buildInterviewPages();
const drillWords = drill.content.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
check(drillWords > 300, `drill SSG enriched (${drillWords} words)`);
check((bank.content.match(/<details[ >]/g) || []).length >= 500, 'bank say-first answers in SSG');
check(buildMockExamPages().every((p) => p.noindex), 'mock shells noindex');
const topicQLinks = buildPracticeTopicPages()
  .reduce((a, t) => a + (t.content.match(/\/q\//g) || []).length, 0);
check(topicQLinks === 1995, `topic SSG links every question page (${topicQLinks}/1995)`);

// --- Practice sole-home (28 Dec 2026 indexing fix) ---
// Question page is the only carrier of answer/explanation/references;
// topic pages are link hubs. Guards the self-inflicted non-indexing
// causes: hidden explanation, superset duplication, single inbound,
// schema describing non-visible content.
const questionPages = buildPracticeQuestionPages();
check(questionPages.length === 1995, `practice SSG question pages (${questionPages.length}/1995)`);
check(new Set(questionPages.map((q) => q.title)).size === questionPages.length, 'practice question titles unique');
check(questionPages.every((q) => q.content.includes('<details><summary>Reveal answer')
  && q.content.includes('<strong>Answer:')
  && (q.content.includes('<h2>Explanation</h2>') || q.content.includes('<h3>Why'))),
  'every question SSG page carries answer+explanation in DOM details');
check(questionPages.every((q) => (q.content.match(/\/q\//g) || []).length >= 6),
  'every question SSG page links >=6 sibling questions (related + prev/next)');
check(questionPages.filter((q) => q.content.includes('<h2>References</h2>')).length === 1877,
  'references rendered on the 1,877 questions that store them');
check(questionPages.every((q) => Array.isArray(q.schema)
  && q.schema.map((x) => x['@type']).join(',') === 'LearningResource,BreadcrumbList'
  && q.breadcrumbs.length === 5),
  'question schema is LearningResource+BreadcrumbList only, 5-level trail');
const topicPages = buildPracticeTopicPages();
check(topicPages.every((t) => !t.content.includes('Reveal answer') && !t.content.includes('<strong>Answer:')),
  'topic SSG pages republish no answers/explanations (link hubs only)');
const reactQ = fs.readFileSync(path.join(root, 'src/pages/PracticeQuestionPage.jsx'), 'utf8');
check(reactQ.includes('<details') && !reactQ.includes('getFaqSchema') && !reactQ.includes('getQuestionSchema'),
  'React question page: details always in DOM, no Question/FAQ schema');
check(!/\{revealed && \(/.test(reactQ) && !reactQ.includes('{revealed && question.references'),
  'React question page never conditional-renders answer/explanation/references away');
const reactTopic = fs.readFileSync(path.join(root, 'src/pages/PracticeTopicPage.jsx'), 'utf8');
check(!reactTopic.includes('q.explanation') && !reactTopic.includes('getFaqSchema'),
  'React topic page republishes no explanations, no FAQ schema');

if (failures) {
  console.error(`\n❌ Batch B: ${failures} check(s) failed`);
  process.exit(1);
}
console.log(`✅ Batch B: 162/162 link rows (49 + 39 SEO refresh + 12 trending T2 + 2 striking wsF + 30 dictionary batch1 + 30 dictionary batch2), sitemap ${sitemapTotal} URLs in 8 children, llms total matches, drill ${drillWords} words, topic→q ${topicQLinks}/1995`);
