// One enumeration of every public, indexable page on the site, built from
// the same repo data the pages render from (no WordPress fetch, so llms
// generation is deterministic and cannot silently shrink to articles-only
// when the WP API is down — the pre-23-Dec llms files covered only the
// ~304 articles of a 2,254-page site).
//
// Entry shape: { section, path, title, summary }
// Counts (23 Dec 2026 audit, live 200s): practice 584, how-to 360,
// articles 305, glossary 201, compare 151, errors 141, tools 121,
// concepts 102, reference 91, cheatsheets 83, tag 80, category 13,
// roadmaps 4, interview-prep 3, weekly 1, home 1, singles 14 = 2,254.
// Tag/category pages exist only for terms used by a live (non-seed-only,
// non-excluded) article: seed-only posts carry invented tags with no tag
// page, and /tag/monitoring + /category/announcements have no listable
// article (both 404'd in the audit while listed in the sitemap).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXCLUDED_ARTICLE_SLUGS } from '../../src/data/excludedSlugs.js';
import { practiceQuestionTitle } from '../../src/lib/practice/questionTitle.js';
import { cheatsheets } from '../../src/data/cheatsheetData.js';
import { TOOLS, toolHref } from '../../src/data/toolsCatalog.js';
import { canonicalTagName, isMergedAwayTagSlug, tagSlugsForCanonical } from '../../src/data/tagMerges.js';
import { normaliseTechnicalDictionaryData, technicalDictionaryText } from '../../src/lib/plainEnglish.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const dataDir = path.join(root, 'src', 'data');
const readJson = (...parts) => JSON.parse(fs.readFileSync(path.join(root, ...parts), 'utf8'));

export const stripText = (html) => String(html || '')
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&#8217;|&#x2019;|&rsquo;/gi, '’')
  .replace(/&#8211;|&#x2013;|&ndash;/gi, '–')
  .replace(/&#8212;|&#x2014;|&mdash;/gi, '—')
  .replace(/&quot;/g, '"')
  .replace(/&#0?39;|&#x0*27;|&apos;/gi, "'")
  .replace(/&#(?:\d+|x[0-9a-f]+);/gi, ' ')
  .replace(/\*\*([^*]+)\*\*/g, '$1')
  .replace(/`([^`]+)`/g, '$1')
  .replace(/\s+/g, ' ')
  .trim();

export const capText = (text, max = 220) => {
  const t = stripText(text);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
};

function pseoDir(dir) {
  const abs = path.join(dataDir, 'pseo', dir);
  return fs.readdirSync(abs).filter((f) => f.endsWith('.json')).sort()
    .flatMap((f) => JSON.parse(fs.readFileSync(path.join(abs, f), 'utf8')));
}

export function loadSeedPostsRaw() {
  const posts = [];
  for (let i = 1; ; i += 1) {
    const rel = path.join(dataDir, 'wp-seed', `posts-${i}.json`);
    if (!fs.existsSync(rel)) break;
    posts.push(...JSON.parse(fs.readFileSync(rel, 'utf8')).posts);
  }
  return posts;
}

export function loadSeedPosts() {
  const excluded = new Set(EXCLUDED_ARTICLE_SLUGS);
  return loadSeedPostsRaw().filter((p) => p.slug && !excluded.has(p.slug));
}

/** Practice entries: hub + tracks + mock exams + topics + questions = 584. */
export function loadPracticeCatalog() {
  const practiceDir = path.join(dataDir, 'practice');
  const tracks = fs.readdirSync(practiceDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(practiceDir, d.name, 'questions.json')))
    .map((d) => d.name)
    .sort();
  const entries = [{
    section: 'practice', path: '/practice', title: 'Data Engineering Practice Tests',
    summary: 'Free practice tests and timed mock exams for SnowPro, AWS, Databricks, Fabric, GCP and core data-engineering skills, with explained answers.',
    kind: 'hub',
  }];
  for (const slug of tracks) {
    const meta = readJson('src', 'data', 'practice', slug, 'metadata.json');
    const topics = readJson('src', 'data', 'practice', slug, 'topics.json');
    const questions = readJson('src', 'data', 'practice', slug, 'questions.json');
    const topicName = (ts) => (topics.find((t) => t.slug === ts) || {}).name || ts;
    entries.push({
      section: 'practice', path: `/practice/${slug}`, title: meta.title,
      summary: capText(meta.description), kind: 'track', track: slug, meta,
    });
    entries.push({
      section: 'practice', path: `/practice/${slug}/mock-exam`,
      title: `${meta.shortTitle} Timed Mock Exam`,
      summary: `Timed ${meta.shortTitle} mock exam at the official pace, with domain-weighted questions, a pass mark and a full answer review.`,
      kind: 'mock-exam', track: slug, meta,
    });
    for (const topic of topics) {
      entries.push({
        section: 'practice', path: `/practice/${slug}/topics/${topic.slug}`,
        title: `${topic.name} - ${meta.shortTitle} Study Guide`,
        summary: capText(topic.description || `${topic.name} practice questions with explanations for the ${meta.title}.`),
        kind: 'topic', track: slug, meta, topic,
      });
    }
    for (const q of questions) {
      if (!q.slug) continue;
      entries.push({
        section: 'practice', path: `/practice/${slug}/q/${q.slug}`,
        title: practiceQuestionTitle(meta, q),
        summary: capText(q.stem, 200),
        kind: 'question', track: slug, meta, topicName: topicName(q.topicSlug), question: q,
      });
    }
  }
  return entries;
}

const SINGLES = [
  ['/about', 'About DataEngineer Hub', 'Who writes DataEngineer Hub, editorial standards and contact details.'],
  ['/contact', 'Contact', 'Contact DataEngineer Hub.'],
  ['/privacy-policy', 'Privacy Policy', 'How DataEngineer Hub handles visitor data, cookies and advertising.'],
  ['/terms-of-service', 'Terms of Service', 'Terms for using DataEngineer Hub and its sponsorship packages.'],
  ['/disclaimer', 'Disclaimer', 'Accuracy and liability disclaimer for DataEngineer Hub content.'],
  ['/refund-policy', 'Refund Policy', 'Refund policy for paid sponsorship packages.'],
  ['/editorial-standards', 'Editorial Standards — How We Write', 'How DataEngineer Hub writes, reviews and updates tutorials.'],
  ['/how-to-cite', 'How to Cite DataEngineer Hub', 'Attribution, APA/Markdown/BibTeX formats, honesty labels and machine-readable catalogs for citing DataEngineer Hub.'],
  ['/contribute', 'Contribute / Write for Us', 'Guest-post and contributor guidelines for DataEngineer Hub.'],
  ['/advertise', 'Advertise & Sponsor', 'Sponsorship packages: sponsored cards, tools listings, guides and announcements.'],
  ['/support', 'Support DataEngineer Hub', 'Reader support: buy the author a coffee via UPI in India or PayPal internationally. Separate from sponsorship.'],
  ['/contributors', 'Contributors', 'The people who write for DataEngineer Hub.'],
  ['/certification', 'Data Engineering Certification Prep', 'Certification guides and practice for SnowPro, AWS, Databricks and more.'],
  ['/news', 'Data Engineering News', 'Dated write-ups of stack changes that affect production work.'],
  ['/newsletter', 'Data Stack Weekly Newsletter', 'Subscribe to the Friday data-engineering digest.'],
  ['/announcements', 'Announcements', 'Labeled sponsored announcements from data-engineering vendors.'],
];

const CHEATSHEET_CATEGORIES = ['sql', 'orchestration', 'cloud', 'programming', 'architecture', 'interview', 'bestpractices'];

export function loadSiteCatalog() {
  const entries = [];
  const push = (section, path_, title, summary) => entries.push({ section, path: path_, title: stripText(title), summary: capText(summary) });

  push('home', '/', 'DataEngineer Hub: Guides, Tools, Concepts & Practice for Data Engineers',
    'Guides, tools, concepts and practice across Snowflake, dbt, Airflow, Spark, Kafka, AWS and the modern data stack — explained the way they behave on a real pipeline, not in vendor documentation.');

  // Articles (seed is the build-time source of truth; excluded redirect
  // slugs dropped) + hub + Weekly hub.
  const posts = loadSeedPosts();
  push('articles', '/articles', 'All Articles', 'Every DataEngineer Hub article: Snowflake, dbt, SQL, Airflow and pipeline production write-ups.');
  for (const post of posts) {
    push('articles', `/articles/${post.slug}`, post.title?.rendered || post.slug,
      post.excerpt?.rendered || stripText(post.content?.rendered || '').slice(0, 220));
  }
  push('weekly', '/weekly', 'Data Stack Weekly',
    'The Friday data engineering digest: the write-ups and stack changes worth your time, with a practitioner take on each.');

  // Practice: all 584.
  for (const e of loadPracticeCatalog()) push(e.section, e.path, e.title, e.summary);

  // pSEO sections, hub first each.
  const guideSections = [
    ['how-to', 'howto', 'How-to Guides', 'Step-by-step data-engineering tasks with exact syntax and the traps that follow it.'],
    ['errors', 'errors', 'Error Guides', 'Exact error messages decoded: causes, fixes and prevention.'],
    ['reference', 'reference', 'Reference', 'Syntax, limits and behaviour tables for data-engineering tools and dialects.'],
  ];
  for (const [section, dir, hubTitle, hubSummary] of guideSections) {
    push(section, `/${section}`, hubTitle, hubSummary);
    for (const item of pseoDir(dir)) push(section, `/${section}/${item.slug}`, item.title, item.shortAnswer || item.intro);
  }
  push('glossary', '/glossary', 'Data Engineering Glossary', 'Data-engineering terms defined plainly, with where each one actually matters.');
  for (const g of pseoDir('glossary')) push('glossary', `/glossary/${g.slug}`, g.term, g.shortDefinition);
  // Technical Dictionary: analogy-first dictionary; live terms only.
  const technicalDictionary = normaliseTechnicalDictionaryData(readJson('src', 'data', 'plainEnglish.json'));
  push('technical-dictionary', '/technical-dictionary', 'Technical Dictionary Tech Dictionary',
    'Tech words explained like a friend would: analogy first, one real-life example, then the precise definition.');
  for (const t of technicalDictionary.liveTerms) {
    push('technical-dictionary', `/technical-dictionary/${t.slug}`, `${t.title} in Technical Dictionary`, technicalDictionaryText(t.tldr));
  }
  push('compare', '/compare', 'Data Engineering Comparisons', 'Tool against tool, pattern against pattern — with a verdict, not a feature dump.');
  for (const c of pseoDir('comparisons')) {
    push('compare', `/compare/${c.slug}`, c.title || `${c.toolA || c.tool1?.name || ''} vs ${c.toolB || c.tool2?.name || ''}`,
      c.shortVerdict || c.verdict || c.intro);
  }

  // Tools (routed only) + hub.
  push('tools', '/tools', 'Data Engineering Tools', 'Free in-browser tools for the small jobs that interrupt bigger ones.');
  for (const tool of TOOLS.filter((t) => !t.external)) push('tools', toolHref(tool), tool.title, tool.tagline || tool.description);

  // Concepts hub + 101 nodes.
  const concepts = readJson('src', 'data', 'concepts.json');
  push('concepts', '/concepts', 'Data Engineering Concepts: A Learning Path',
    '101 data engineering concepts as one production learning path.');
  for (const node of concepts.nodes) {
    const primer = concepts.primers[node.slug];
    push('concepts', `/concepts/${node.slug}`, primer?.title || node.name, node.note || node.group);
  }

  // Cheatsheets hub + category archives + sheets.
  push('cheatsheets', '/cheatsheets', 'Cheat Sheets', 'One page per topic: the commands and patterns worth keeping open.');
  for (const cat of CHEATSHEET_CATEGORIES) {
    push('cheatsheets', `/cheatsheets/category/${cat}`, `${cat.charAt(0).toUpperCase() + cat.slice(1)} Cheat Sheets`,
      `Cheat sheets in the ${cat} category.`);
  }
  for (const sheet of cheatsheets) push('cheatsheets', `/cheatsheets/${sheet.slug}`, sheet.title, sheet.shortDescription);

  // Roadmaps + interview prep.
  const roadmaps = fs.readdirSync(path.join(dataDir, 'roadmaps'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(dataDir, 'roadmaps', f), 'utf8')))
    .filter((r) => r.published)
    .sort((a, b) => a.slug.localeCompare(b.slug));
  push('roadmaps', '/roadmaps', 'Data Engineering Role Roadmaps',
    'Learning roadmaps for data engineers, analytics engineers and data platform engineers.');
  for (const r of roadmaps) push('roadmaps', `/roadmaps/${r.slug}`, r.title, r.tagline);
  push('interview-prep', '/interview-prep', 'Data Engineering Interview Prep', 'Interview tracks by stack: say-as-is answers, traps, worked proof and drills.');
  try {
    const trackDir = path.join(dataDir, 'interview', 'tracks');
    for (const f of fs.readdirSync(trackDir).filter((x) => x.endsWith('.json')).sort()) {
      const t = JSON.parse(fs.readFileSync(path.join(trackDir, f), 'utf8'));
      push('interview-prep', `/interview-prep/${t.track}`, `${t.title} Interview Prep Track`, t.tagline || '');
    }
  } catch { /* tracks not built yet */ }
  push('interview-prep', '/interview-prep/questions', 'Data Engineering Interview Question Bank',
    'Filter interview questions by stack, topic and level, with answers and spaced repetition.');
  push('interview-prep', '/interview-prep/drill', 'Interview Drill',
    'Drill interview questions one at a time with self-rating and spaced repetition.');

  // Category/tag archives that actually have a generated page. SSG builds
  // them from the WordPress term list (terms on live WP posts) and skips a
  // term with zero listable articles: /tag/monitoring (only on an excluded
  // article) and /category/announcements (no article at all) 404'd in the
  // audit. Seed-only posts' invented tags never become pages, but a seed
  // article can keep a WP tag alive (/tag/cortex-ai). /tag hub included;
  // there is no /category hub.
  const wpPosts = loadSeedPostsRaw().filter((p) => !p.seed_only);
  const candidateCats = new Set(wpPosts.flatMap((p) => p.categories || []));
  const usedCats = new Set(posts.flatMap((p) => p.categories || []));
  const categories = readJson('src', 'data', 'wp-seed', 'categories.json').categories;
  for (const cat of categories.filter((c) => candidateCats.has(c.id) && usedCats.has(c.id)).sort((a, b) => a.slug.localeCompare(b.slug))) {
    push('category', `/category/${cat.slug}`, `${cat.name} Articles`, cat.description || `Articles about ${cat.name} on DataEngineer Hub.`);
  }
  const candidateTags = new Set(wpPosts.flatMap((p) => p.tags || []));
  const usedTags = new Set(posts.flatMap((p) => p.tags || []));
  const tags = readJson('src', 'data', 'wp-seed', 'tags.json').tags;
  push('tag', '/tag', 'Tags', 'Browse DataEngineer Hub articles by tag.');
  const tagBySlug = new Map(tags.map((t) => [String(t.slug || '').toLowerCase(), t]));
  for (const tag of tags.filter((t) => !isMergedAwayTagSlug(t.slug)).sort((a, b) => a.slug.localeCompare(b.slug))) {
    // Tag merges (24 Dec 2026): canonical archive exists if any member
    // (canonical or merged-away) term is used by a listable article.
    const memberIds = tagSlugsForCanonical(tag.slug).map((s) => tagBySlug.get(s)?.id).filter(Boolean);
    if (!memberIds.some((id) => candidateTags.has(id) && usedTags.has(id))) continue;
    const name = canonicalTagName(tag.slug, tag.name);
    push('tag', `/tag/${tag.slug}`, `${name} Articles`, `Articles tagged ${name} on DataEngineer Hub.`);
  }

  for (const [p, title, summary] of SINGLES) push(p.slice(1), p, title, summary);

  // Guardrails: duplicates or blanks here become broken llms/search output.
  const seen = new Set();
  for (const e of entries) {
    if (!e.path || !e.title) throw new Error(`Catalog entry missing path/title: ${JSON.stringify(e).slice(0, 160)}`);
    if (seen.has(e.path)) throw new Error(`Duplicate catalog path: ${e.path}`);
    seen.add(e.path);
  }
  return entries;
}

export function catalogCounts(entries) {
  const counts = {};
  for (const e of entries) counts[e.section] = (counts[e.section] || 0) + 1;
  return counts;
}
