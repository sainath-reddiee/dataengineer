// Static HTML entries for the community features (mock exams, roadmaps,
// interview bank, cost estimator v2). Each entry has the ESSENTIAL_PAGES shape
// {path, title, description, content, noindex}. The H1 matches the React H1
// so the static shell and the hydrated page agree.
//
// All of these are held out during AdSense review (isAdSenseNoindexPath);
// mock exams carry noindex permanently because they are app state, not prose.
// Owner-approved exception (24 Dec 2026) to index-everything-except-admin:
// the 15 mock-exam shells stay noindex,follow and out of the sitemap;
// guard: scripts/verifyMockExam.js (test:community, in build:verify).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getMockLengths, getMockPlan } from '../../src/lib/practice/mockExam.js';
import { resourceHref, resourceTypeLabel } from '../../src/lib/roadmaps/resourceHref.js';
import { cheatsheets } from '../../src/data/cheatsheetData.js';
import { buildBank, STACKS, difficultyClass, answerTimeLabel } from '../../src/lib/interview/bank.js';
import { buildTimeBoxPlans, isWedgeTrack } from '../../src/lib/interview/wedgePlans.js';
import relatedBySheet from '../../src/data/interview/relatedBySheet.json' with { type: 'json' };
import { relatedLinkList, topicRelated } from '../../src/lib/relatedLinks.js';
import { ROADMAP_FACETS } from '../../src/data/sectionsRevamp/batch4Facets.js';
import { labelize } from '../../src/lib/sectionsRevamp/facetState.js';
import { practiceQuestionTitle, humanizeQuestionSlug } from '../../src/lib/practice/questionTitle.js';
import { questionNeighbours } from '../../src/lib/practice/relatedQuestions.js';
import {
  GLOSSARY_COLLISION_SLUGS,
  questionPosition,
  questionContextLine,
  questionMetaDescription,
  explanationSegments,
  referenceLabel,
  questionBreadcrumbTrail,
  questionSchema,
  breadcrumbListSchema,
} from '../../src/lib/practice/questionPageData.js';
import { WAREHOUSE_PRICING } from '../../src/data/warehousePricing.js';
import { estimateAll } from '../../src/lib/estimator/warehouseEstimate.js';
import { truncateMetaDescription, interviewTrackTitle } from '../../src/lib/pseo/pageMeta.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// Every bank gets a mock exam page, matching the verifier and the lazy route.
const PRACTICE_SLUGS = fs
  .readdirSync(path.join(root, 'src', 'data', 'practice'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(root, 'src', 'data', 'practice', d.name, 'questions.json')))
  .map((d) => d.name)
  .sort();

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const readJson = (...parts) => JSON.parse(fs.readFileSync(path.join(root, ...parts), 'utf8'));

export function buildMockExamPages() {
  return PRACTICE_SLUGS.map((slug) => {
    const meta = readJson('src', 'data', 'practice', slug, 'metadata.json');
    const topics = readJson('src', 'data', 'practice', slug, 'topics.json');
    const pool = readJson('src', 'data', 'practice', slug, 'questions.json').length;
    const isSkill = meta.kind === 'skill-drill';
    const bankSmaller = !isSkill && pool < meta.totalOfficialQuestions;
    const rows = getMockLengths(meta, pool).map((len) => {
      const plan = getMockPlan(meta, pool, len.id);
      return `        <tr><td>${escapeHtml(len.label)}</td><td>${plan.count}</td><td>${Math.round(plan.timeLimitSec / 60)} minutes</td></tr>`;
    }).join('\n');
    const domains = topics
      .map((t) => `        <li>${escapeHtml(t.name)}${isSkill ? '' : `: ${t.weight}%`}</li>`)
      .join('\n');
    const title = isSkill ? `${meta.shortTitle} Timed Drill` : `${meta.shortTitle} Timed Mock Exam`;
    const description = isSkill
      ? `Timed ${meta.shortTitle} skill drill at a suggested pace, with a full answer review. No vendor exam behind this track.`
      : bankSmaller
        ? `Timed ${meta.shortTitle} whole-bank mock at exam pace — our bank is smaller than the ${meta.totalOfficialQuestions}-question exam. Domain-weighted, with a full answer review.`
        : `Timed ${meta.shortTitle} mock exam at exam pace, with domain-weighted questions, a pass mark and a full answer review.`;
    const intro = isSkill
      ? 'Questions are drawn across the topics in this bank and timed at a suggested pace. There is no vendor exam behind this track. No answers are shown until you submit.'
      : bankSmaller
        ? `Questions are drawn in proportion to the exam domains and timed at exam pace. The exam is ${meta.totalOfficialQuestions} questions in ${meta.durationMinutes} minutes; our bank is smaller, so this mock is the whole bank and runs shorter. No answers are shown until you submit.`
        : `Questions are drawn in proportion to the exam domains and timed at exam pace (${meta.durationMinutes} minutes for ${meta.totalOfficialQuestions} questions on the exam). No answers are shown until you submit.`;
    const passBullet = isSkill
      ? 'There is no pass/fail line — the score is a study signal, and the review shows every explanation.'
      : meta.passingScoreKind === 'study-guide'
        ? `The ${meta.passingScore}% line shown is our study guide, not a vendor pass mark (${slug === 'fabric-de' ? 'Microsoft scores scaled 700/1000' : 'Google publishes no numeric pass'}).`
        : `The pass mark shown is ${meta.passingScore}%. Real exams use scaled scoring, so treat it as a guide.`;
    const affiliation = isSkill
      ? 'This is an original skill drill, not a vendor certification.'
      : `DataEngineer Hub is not affiliated with ${escapeHtml(meta.provider)}.`;
    return {
      path: `/practice/${slug}/mock-exam`,
      title,
      description,
      // App shell, not prose: noindex,follow + out of sitemap (approved
      // exception, 24 Dec 2026 — see header comment).
      noindex: true,
      content: `
      <h1>${escapeHtml(meta.shortTitle)} ${isSkill ? 'timed drill' : 'timed mock exam'}</h1>
      <p>${escapeHtml(intro)} The ${isSkill ? 'drill' : 'exam'} runs in your browser and needs JavaScript.</p>
      <h2>Lengths</h2>
      <table>
        <thead><tr><th>Length</th><th>Questions</th><th>Time</th></tr></thead>
        <tbody>
${rows}
        </tbody>
      </table>
      <h2>${isSkill ? 'Topics' : 'Domain weights'}</h2>
      <ul>
${domains}
      </ul>
      <h2>How it works</h2>
      <ul>
        <li>Move freely between questions and flag any you want to revisit.</li>
        <li>The ${isSkill ? 'drill' : 'exam'} submits itself when the clock reaches zero. Unanswered questions count as wrong.</li>
        <li>Progress is saved in this browser, so a refresh does not lose your answers.</li>
        <li>${escapeHtml(passBullet)}</li>
      </ul>
      <p>Prefer instant feedback? Use the <a href="/practice/${slug}">${escapeHtml(meta.shortTitle)} practice modes</a>. ${affiliation}</p>
    `,
    };
  });
}

// Hub order matches the React registry (src/data/roadmaps/index.js ALL),
// not readdir order, so the static hub and the hydrated hub agree.
const ROADMAP_ORDER = ['data-engineer', 'analytics-engineer', 'data-platform-engineer'];

export function loadRoadmaps() {
  const dir = path.join(root, 'src', 'data', 'roadmaps');
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))
    .filter((r) => r.published)
    .sort((a, b) => {
      const rank = (r) => {
        const i = ROADMAP_ORDER.indexOf(r.slug);
        return i === -1 ? ROADMAP_ORDER.length : i;
      };
      return rank(a) - rank(b) || a.slug.localeCompare(b.slug);
    });
}

export const ROADMAPS_HUB = {
  title: 'Role roadmaps',
  intro: 'Step-by-step learning paths for data roles. Each skill links to a tutorial, cheat sheet, tool or practice test on this site. Tick skills off as you go; progress stays in your browser.',
};

export function buildRoadmapPages() {
  const roadmaps = loadRoadmaps();
  const hub = {
    path: '/roadmaps',
    title: 'Data Engineering Role Roadmaps',
    description: 'Learning roadmaps for data engineers, analytics engineers and data platform engineers, built from tutorials, cheat sheets, tools and practice tests.',
    content: `
      <h1>${ROADMAPS_HUB.title}</h1>
      <p>${ROADMAPS_HUB.intro}</p>
      <ul>
${roadmaps.map((r) => {
        // Same level/time/outcome + stage-path labels as the React hub cards
        // (ROADMAP_FACETS proposals; owner-confirm note in batch4Facets.js).
        const facet = ROADMAP_FACETS[r.slug] || {};
        const meta = [facet.level && labelize(facet.level), facet.time && labelize(facet.time)]
          .filter(Boolean).join(' · ');
        const stages = (r.stages || []).map((s) => s.title).join(' → ');
        return `        <li><a href="/roadmaps/${r.slug}"><strong>${escapeHtml(r.title)}</strong></a>: ${escapeHtml(r.tagline)}${meta ? ` (${escapeHtml(meta)})` : ''}${facet.outcome ? ` ${escapeHtml(facet.outcome)}.` : ''}${stages ? `<br>Stages: ${escapeHtml(stages)}` : ''}</li>`;
      }).join('\n')}
      </ul>
    `,
  };
  const pages = roadmaps.map((r) => {
    const stages = r.stages.map((stage, i) => {
      const skills = stage.skills.map((skill) => {
        // Dedupe by type+ref, matching SkillItem's render-time dedupe.
        const seen = new Set();
        const links = skill.resources
          .filter((res) => {
            const key = `${res.type}:${res.ref}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          })
          .map((res) => `<li>${escapeHtml(resourceTypeLabel(res))}: <a href="${resourceHref(res)}">${escapeHtml(res.label)}</a></li>`)
          .join('');
        return `        <li id="skill-${escapeHtml(skill.id)}"><strong>${escapeHtml(skill.title)}</strong>${skill.note ? ` ${escapeHtml(skill.note)}` : ''}<ul>${links}</ul></li>`;
      }).join('\n');
      return `      <h2>${i + 1}. ${escapeHtml(stage.title)}</h2>\n      <ul>\n${skills}\n      </ul>`;
    }).join('\n');
    return {
      path: `/roadmaps/${r.slug}`,
      title: r.title,
      description: r.tagline,
      content: `
      <h1>${escapeHtml(r.title)}</h1>
      <p>${escapeHtml(r.tagline)}</p>
${r.intro ? `      <p>${escapeHtml(r.intro)}</p>\n` : ''}${stages}
      <h2>Next steps</h2>
      <ul>
        <li><a href="/interview-prep/questions">Drill interview questions</a></li>
        <li><a href="/practice/">Practice tests and timed mock exams</a></li>
${roadmaps.filter((x) => x.slug !== r.slug).map((x) => `        <li>Adjacent path: <a href="/roadmaps/${x.slug}">${escapeHtml(x.title)}</a></li>`).join('\n')}
      </ul>
      <p>See all <a href="/roadmaps">role roadmaps</a>.</p>
    `,
    };
  });
  return [hub, ...pages];
}

export function loadInterviewTracks() {
  const dir = path.join(root, 'src/data/interview/tracks');
  try {
    return fs.readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))
      .sort((a, b) => (TRACK_META[a.track]?.order || 99) - (TRACK_META[b.track]?.order || 99));
  } catch { return []; }
}

export function loadInterviewBank() {
  return buildBank(cheatsheets, readJson('src', 'data', 'interview', 'questions.json'), loadInterviewTracks());
}

const paras = (text) => String(text || '').split(/\n\n+/).map((x) => `      <p>${escapeHtml(x)}</p>`).join('\n');
const linkList = (links) => (links || []).length
  ? `      <p>${links.map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`).join(' · ')}</p>`
  : '';

// ── AC3 Balanced signature shell (owner pick 24 Dec 2026) ─────────────────
// Static interview pages render the identical .ac-* markup as React
// (src/pages/Interview*.jsx); the shared CSS lives in src/index.css and the
// production bundle is linked on SSG pages, so first paint matches the
// hydrated page instead of the old beige slab. Shell state is always the
// neutral Start state: hollow ticks, "Not started", Start CTAs — progress
// is browser-local and only React can know it. Full unit text stays in the
// DOM inside <details> (crawlable, anchors preserved). Batch B (24 Dec
// 2026, WS4 P0-6) put each bank question's say-first answer in a closed
// <details> in the shell too — hidden until opened, present for crawlers;
// full answers stay on the track and cheat-sheet pages it links to.

// Registry order/group/practice/sheets/related mirror
// src/data/interview/tracks/index.js TRACK_META (that module imports JSON
// the Vite way, so node cannot import it here). Keep the two in sync.
const TRACK_META = {
  snowflake: { order: 1, group: 'Wedge — own these', practice: [{ slug: 'snowpro-core', label: 'SnowPro Core practice' }, { slug: 'snowpro-genai', label: 'SnowPro GenAI practice' }], sheets: ['snowflake-interview-questions', 'snowflake-cost-optimization-interview', 'snowflake-performance-deep-dive-interview', 'snowflake-streams-tasks-interview', 'snowflake-dynamic-tables-interview', 'snowflake-governance-interview', 'snowflake-cortex-ai-interview', 'snowflake-iceberg-tables-interview'], related: ['dbt', 'sql', 'system-design'] },
  dbt: { order: 2, group: 'Wedge — own these', practice: [{ slug: 'dbt-analytics-engineer', label: 'dbt Analytics Engineering practice' }], sheets: ['dbt-interview-questions', 'dbt-commands', 'dbt-best-practices'], related: ['snowflake', 'sql', 'airflow'] },
  sql: { order: 3, group: 'Wedge — own these', practice: [{ slug: 'sql-de', label: 'SQL for data engineers practice' }], sheets: ['sql-interview-questions', 'sql-window-functions', 'snowflake-sql'], related: ['snowflake', 'dbt', 'modelling-dq'] },
  airflow: { order: 4, group: 'Core stack', practice: [{ slug: 'airflow-fundamentals', label: 'Airflow practice' }], sheets: ['airflow-essentials', 'airflow-best-practices'], related: ['dbt', 'python', 'system-design'] },
  python: { order: 5, group: 'Core stack', practice: [{ slug: 'python-de', label: 'Python for DE practice' }], sheets: ['python-for-data-engineers'], related: ['airflow', 'aws', 'spark-kafka'] },
  'modelling-dq': { order: 6, group: 'Core stack', practice: [{ slug: 'dimensional-modeling', label: 'Dimensional modeling practice' }], sheets: ['data-modeling', 'data-engineering-interview-questions'], related: ['sql', 'dbt', 'system-design'] },
  aws: { order: 7, group: 'Adjacent — JD depth', practice: [{ slug: 'aws-de-associate', label: 'AWS Data Engineer practice' }], sheets: ['aws-for-data-engineers', 'azure-for-data-engineers'], related: ['snowflake', 'python', 'spark-kafka'] },
  'spark-kafka': { order: 8, group: 'Adjacent — JD depth', practice: [{ slug: 'pyspark-de', label: 'PySpark practice' }, { slug: 'kafka-fundamentals', label: 'Kafka practice' }, { slug: 'databricks-de', label: 'Databricks practice' }], sheets: ['pyspark', 'databricks', 'snowflake-snowpipe-streaming-interview'], related: ['system-design', 'aws', 'snowflake'] },
  'system-design': { order: 9, group: 'Rounds that decide seniority', practice: [{ slug: 'system-design-decisions', label: 'System design decisions practice' }], sheets: ['data-engineering-interview-questions', 'data-modeling'], related: ['snowflake', 'modelling-dq', 'behavioural'] },
  behavioural: { order: 10, group: 'Rounds that decide seniority', practice: [{ slug: 'behavioural-situational', label: 'Behavioural situational practice' }], sheets: ['data-engineering-interview-questions'], related: ['system-design', 'india'] },
  india: { order: 11, group: 'Rounds that decide seniority', practice: [], sheets: [], related: ['behavioural', 'snowflake'] },
};
const GROUP_BLURBS = {
  'Wedge — own these': 'The stack your target JD names first. Own these before anything adjacent.',
  'Core stack': 'The pipelines around the warehouse — orchestration, ingestion, modelling, trust.',
  'Adjacent — JD depth': 'Enough to reason out loud and not fail a screen. Labelled honestly, never dressed up as ownership.',
  'Rounds that decide seniority': 'Where lead-level loops are actually won or lost.',
};
const pad2 = (n) => String(n).padStart(2, '0');
const NUM_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
const metaOf = (track) => TRACK_META[track.track] || {};
const trackTotal = (track) => (track.blocks || []).reduce((n, b) => n + b.units.length, 0)
  + (track.scenarios || []).length + (track.sections || []).length;
const trackNoun = (track) => ((track.sections || []).length ? 'sections'
  : (track.blocks || []).length && (track.scenarios || []).length ? 'units + scenarios'
  : (track.scenarios || []).length ? 'scenarios' : 'core units');
const segs = (count) => `<div class="ac-segs" aria-hidden="true">${'<i><b style="width:0%"></b></i>'.repeat(Math.max(1, count))}</div>`;
const mast = (left, right) => `<div class="ac-mast"><span>${escapeHtml(left)}</span><span>${escapeHtml(right)}</span></div>`;
const stats = (items) => `<div class="ac-stats">${items.map((s) => `<div><b>${escapeHtml(s[0])}</b><span>${escapeHtml(s[1])}</span></div>`).join('')}</div>`;
const depthLabelOf = (t) => (t.voice === 'lab-labelled' ? 'Lab-labelled'
  : t.voice === 'decision-level' ? 'Decision-level'
    : (t.scenarios || []).length && !(t.blocks || []).length ? 'Worked scenarios' : 'Production');
const sheetTitleOf = (slug) => (cheatsheets.find((c) => c.slug === slug) || {}).title || slug;

const HUB_FAQ = [
  ['How do I use these interview tracks?', 'Pick the stack your target JD names. Each track is scoped the way interviewers actually ask: a say-first line, a 60-second expansion ending in a number, config or failure mode, worked proof, the wrong answer, and the follow-ups that get chained next. Work the blocks aloud, then drill the same questions closed-book.'],
  ['What is the difference between tracks, cheat sheets, the question bank and drills?', 'Track = the prep system for one stack. Cheat sheet = the scan-ready answer sheet underneath it. Question bank = every stem in one filterable place with hidden answers. Drill = spaced repetition, one question at a time, scheduled by how honestly you rate yourself. Articles go deepest on single topics.'],
  ['I have an interview in a week. Where do I start?', 'SQL track first — every loop has a SQL round — then your warehouse track (Snowflake for most roles here), then the 7-day plan on each track page. Finish with two system-design scenarios and your STAR stories out loud, and skim the India hiring layer before any offer conversation.'],
  ['Are the Python, AWS and Spark/Kafka tracks production claims?', 'No, and they say so on the page. Snowflake, dbt, SQL, Airflow and data-quality tracks are written from production work. Python API ingestion and AWS are lab-labelled; Spark, Kafka and Databricks are decision-level — enough to reason out loud and not fail a screen, never dressed up as ownership.'],
  ['How should I handle offers and notice periods in India?', 'Compare guaranteed monthly in-hand, not CTC: fixed vs variable payout cycle and prorating, benefits, joining-bonus clawback, notice buyout. The India hiring layer walks the component maths with clearly hypothetical numbers, GCC vs services vs product role shapes, and why you never resign on a verbal.'],
];

export function buildInterviewHubPage(tracks = loadInterviewTracks()) {
  const ordered = [...tracks].sort((a, b) => (metaOf(a).order || 99) - (metaOf(b).order || 99));
  const coreUnits = ordered.reduce((n, t) => n + (t.blocks || []).reduce((m, b) => m + b.units.length, 0), 0);
  const scenarios = ordered.reduce((n, t) => n + (t.scenarios || []).length, 0);
  const resume = ordered.slice(0, 3).map((t, i) => `
                  <a class="ac-rrow" href="/interview-prep/${t.track}/">
                    <span class="ac-rn">${pad2(i + 1)}</span>
                    <span><span class="ac-rt">${escapeHtml(t.title)}</span>
                    <span class="ac-rs">${trackTotal(t)} ${trackNoun(t)} · Not started</span>
                    <span class="ac-bar" aria-hidden="true"><i style="width:0%"></i></span></span>
                    <span class="ac-rgo">Open →</span></a>`).join('');
  const groups = Object.keys(GROUP_BLURBS).map((group) => {
    const rows = ordered.filter((t) => metaOf(t).group === group).map((t) => {
      const index = ordered.indexOf(t);
      const blocksLine = (t.blocks || []).length
        ? `<p class="ac-blocks">${escapeHtml(t.blocks.map((b) => b.title).join(' · '))}</p>`
        : (t.scenarios || []).length
          ? `<p class="ac-blocks">${t.scenarios.length} worked scenarios, clarify → grain → cost → failure</p>`
          : `<p class="ac-blocks">${escapeHtml((t.sections || []).map((s) => s.title).join(' · '))}</p>`;
      const practice = (metaOf(t).practice || []).slice(0, 1)
        .map((p) => `<a href="/practice/${p.slug}">${escapeHtml(p.label)}</a>`).join('');
      const drill = unitCountOf(t) > 0 ? `<a href="/interview-prep/drill?stack=${t.track}">Drill</a>` : '';
      const timebox = isWedgeTrack(t.track) ? `<a href="/interview-prep/${t.track}/#timebox">30 / 60-min plan</a>` : '';
      return `
                      <article class="ac-row">
                        <div class="ac-num">${pad2(index + 1)}</div>
                        <div>
                          <h3><a href="/interview-prep/${t.track}/">${escapeHtml(t.title)} track</a></h3>
                          <p class="ac-tag">${escapeHtml(t.tagline || '')}</p>
                          ${blocksLine}
                          <div class="ac-rowlinks">${timebox}${drill}${practice}</div>
                        </div>
                        <div class="ac-meta">
                          <p class="ac-count">${trackTotal(t)} <span>${trackNoun(t)}</span></p>
                          ${segs((t.blocks || []).length || 1)}
                          <p class="ac-state">Not started</p>
                          <a class="ac-go" href="/interview-prep/${t.track}/">Open track →</a>
                        </div>
                      </article>`;
    }).join('');
    return `
                <section class="ac-group">
                  <div class="ac-group-head"><h2>${escapeHtml(group)}</h2><p>${escapeHtml(GROUP_BLURBS[group])}</p></div>
                  ${rows}
                </section>`;
  }).join('');
  const compareRows = ordered.map((t) => {
    const practice = (metaOf(t).practice || [])
      .map((pr) => `<a href="/practice/${pr.slug}">${escapeHtml(pr.label)}</a>`).join(' ');
    const drill = unitCountOf(t) > 0 ? `<a href="/interview-prep/drill?stack=${t.track}">Drill →</a>` : '—';
    return `<tr><td><a href="/interview-prep/${t.track}/">${escapeHtml(t.title)}</a></td><td class="ac-depth">${depthLabelOf(t)}</td><td>${drill}</td><td>${practice || '—'}</td><td>7 / 30 day</td></tr>`;
  }).join('\n                        ');
  const compareSection = `
              <section class="ac-compare" aria-label="Compare interview tracks">
                <h2>Compare tracks, pick your order</h2>
                <p class="ac-compare-sub">Every track in one table: how deep it honestly goes and where it wires into drill and practice. Depth is labelled the way the track itself is written — production, lab-labelled, or decision-level — never dressed up.</p>
                <div class="ac-compare-scroll">
                  <table>
                    <thead><tr><th scope="col">Track</th><th scope="col">Honest depth</th><th scope="col">Drill</th><th scope="col">Practice</th><th scope="col">Plan</th></tr></thead>
                    <tbody>
                        ${compareRows}
                    </tbody>
                  </table>
                </div>
                <p class="ac-note">Short on time? SQL first, then your warehouse track, then system design and behavioural — the combined loop below sequences it.</p>
              </section>
              <section class="ac-weekly-strip" aria-label="Data Stack Weekly">
                <div>
                  <p class="ac-kicker">Stay current while you prep</p>
                  <h2>Data Stack Weekly, every Friday</h2>
                  <p>The stack changes interviewers ask about — releases, pricing moves and breakages — curated with a practitioner take. Free, unsubscribe in one click.</p>
                </div>
                <a class="ac-btn ac-btn-primary" href="/weekly/">Read the latest issue →</a>
              </section>`;
  return {
    path: '/interview-prep',
    title: 'Data Engineering Interview Prep — Snowflake, dbt, SQL & More',
    description: 'Interview prep tracks scoped the way JDs actually ask: say-as-is answers, traps, worked proof and drills across Snowflake, dbt, SQL, Airflow, Python, modelling, AWS, Spark/Kafka, system design, behavioural and India hiring.',
    content: `
      <div class="ac-page">
        <section class="ac-hero">
          ${mast('Interview prep system', `${ordered.length} tracks · one ledger`)}
          <div class="ac-hero-grid">
            <div>
              <h1>Data engineering interview prep, <em>track by track</em></h1>
              <p class="ac-stand">Not a question dump. Each track is built from what working data-engineer JDs actually ask: the line you say first, the 60-second expansion that ends in a number or a failure mode, worked proof, the wrong answer that sinks people, and the follow-ups chained next — wired to drills so the answers survive a live round.</p>
              <div class="ac-ctas">
                <a class="ac-btn ac-btn-primary" href="/interview-prep/questions/">Question bank →</a>
                <a class="ac-btn ac-btn-plain" href="/interview-prep/drill/">Drill with spaced repetition</a>
                <a class="ac-btn ac-btn-plain" href="/practice/">Practice tests</a>
              </div>
            </div>
            <aside class="ac-resume" aria-label="Start here">
              <div class="ac-rh"><p class="ac-kicker">Start here</p><span class="ac-ex">Your browser only</span></div>
              ${resume}
              <p class="ac-rfoot">Your ticks stay in your browser — no account. A first visit shows every track as “Not started”.</p>
            </aside>
          </div>
          ${stats([[ordered.length, 'tracks, in JD order'], [coreUnits, 'core units, say-as-is'], [scenarios, 'worked scenarios'], ['7 / 30', 'day plans per track']])}
        </section>
        <main class="ac-col">
          ${groups}
          ${compareSection}
          <p class="ac-note">One tick per checkpoint. Ticks read your browser-local progress only — mark units done on a track, or rate them in drill mode.</p>
          <section class="ac-essay">
            <div>
              <h2>The combined loop, in order</h2>
              <p>Most Snowflake + dbt + Airflow loops run SQL first, then stack depth, then system design, then behavioural. Sequence it the same way: <a href="/interview-prep/sql/">SQL patterns</a>, <a href="/interview-prep/dbt/">dbt production questions</a>, <a href="/interview-prep/snowflake/">Snowflake cost, CDC and governance blocks</a>, <a href="/interview-prep/system-design/">two worked scenarios</a>, <a href="/interview-prep/behavioural/">STAR stories with numbers</a>. Each track page carries a 7-day and a 30-day plan that sequences its own blocks and drills.</p>
            </div>
            <div>
              <h2>Honest depth, labelled</h2>
              <p>Snowflake, dbt, SQL, Airflow and data-quality answers come from production pipelines. Python API ingestion and AWS are lab-labelled; Spark, Kafka and Databricks are decision-level. Counts on this page are the real core units in each track — no padded question counts, and every answer names a failure mode, a config, or a number.</p>
              <p>Underneath the tracks: <a href="/cheatsheets/category/interview/">interview cheat sheets</a> for scan-ready revision, <a href="/articles/">articles</a> for deep dives, the <a href="/concepts/">concepts atlas — production decisions, not definitions</a>, and <a href="/tools/">tools</a> you can run during prep. Long-form starting points: <a href="/articles/snowflake-interview-questions-answers-2026/">Snowflake Interview Questions and Answers</a> and <a href="/articles/snowflake-expert-interview-questions/">Snowflake Expert Interview Questions</a>.</p>
            </div>
          </section>
          <section class="ac-faq">
            <h2>Questions about this system</h2>
            ${HUB_FAQ.map(([q, a]) => `<details><summary>${escapeHtml(q)}<span aria-hidden="true">+</span></summary><p>${escapeHtml(a)}</p></details>`).join('\n            ')}
          </section>
        </main>
      </div>
    `,
  };
}

const unitCountOf = (track) => (track.blocks || []).reduce((n, b) => n + b.units.length, 0) + (track.scenarios || []).length;

function unitBodyHtml(u, { showQuestion = true } = {}) {
  const followUps = (u.followUps || []).length ? `
        <details class="ac-fu">
          <summary>Follow-ups interviewers chain next<span class="ac-plus" aria-hidden="true">+</span></summary>
          <div class="ac-fu-body">${u.followUps.map((f) => `
            <div><p class="ac-fu-q">${escapeHtml(f.q)}</p><p class="ac-fu-a">${escapeHtml(f.a)}</p></div>`).join('')}
          </div>
        </details>` : '';
  const read = (u.links || []).length
    ? `<span class="ac-read"><span>Read:</span>${u.links.map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`).join('')}</span>` : '';
  return `
        ${showQuestion ? `<h3>${escapeHtml(u.question)}</h3>` : ''}
        ${u.voiceTag ? `<p class="ac-voice-tag">${escapeHtml(u.voiceTag)}</p>` : ''}
        <blockquote class="ac-pull"><span class="ac-kicker">Say this first</span><p>“${escapeHtml(u.sayFirst)}”</p></blockquote>
        <div class="ac-sec"><span class="ac-lab">The 60-second expansion</span><p class="ac-body">${escapeHtml(u.sixty)}</p></div>
        ${u.proof && (u.proof.code || u.proof.note) ? `<div class="ac-sec"><span class="ac-lab">Proof — ${escapeHtml(u.proof.label || '')}${u.proofKind ? ` · ${escapeHtml(u.proofKind)}` : ''}</span>${u.proof.code ? `<pre class="ac-code"><code>${escapeHtml(u.proof.code)}</code></pre>` : ''}${u.proof.note ? `<p class="ac-proof-note">${escapeHtml(u.proof.note)}</p>` : ''}</div>` : ''}
        ${(u.wrongAnswer || u.trap) ? `<div class="ac-aside">${u.wrongAnswer ? `<div class="ac-wrong"><span class="ac-kicker">Wrong answer that sinks people</span><p>${escapeHtml(u.wrongAnswer)}</p></div>` : ''}${u.trap ? `<div><span class="ac-kicker">Trap follow-up</span><p>${escapeHtml(u.trap)}</p>${u.trapAnswer ? `<p><strong>Trap answer:</strong> ${escapeHtml(u.trapAnswer)}</p>` : ''}</div>` : ''}</div>` : ''}
        ${u.example ? `<div class="ac-sec"><span class="ac-lab">Filled example</span><p class="ac-body">${escapeHtml(u.example)}</p></div>` : ''}
        ${u.proveIt ? `<p class="ac-proof-note">${escapeHtml(u.proveIt)}</p>` : ''}
        ${followUps}
        <div class="ac-unit-foot">
          ${u.drill ? `<a class="ac-btn ac-btn-primary" href="${escapeHtml(u.drill.href)}">${u.drill.relevance === 'related' ? 'Related drill →' : 'Drill this →'}</a>` : ''}
          ${read}
          ${u.drill ? `<span class="ac-read"><span>${escapeHtml(u.drill.label)}</span></span>` : ''}
        </div>`;
}

function scenarioBodyHtml(sc) {
  const followUps = (sc.followUps || []).length ? `
        <details class="ac-fu">
          <summary>Follow-ups interviewers chain next<span class="ac-plus" aria-hidden="true">+</span></summary>
          <div class="ac-fu-body">${sc.followUps.map((f) => `
            <div><p class="ac-fu-q">${escapeHtml(f.q)}</p><p class="ac-fu-a">${escapeHtml(f.a)}</p></div>`).join('')}
          </div>
        </details>` : '';
  return `
        ${sc.sayFirst ? `<blockquote class="ac-pull"><span class="ac-kicker">Say this first</span><p>“${escapeHtml(sc.sayFirst)}”</p></blockquote>` : ''}
        ${sc.formatNote ? `<p class="ac-proof-note">${escapeHtml(sc.formatNote)}</p>` : ''}
        <blockquote class="ac-pull"><span class="ac-kicker">The prompt</span><p>“${escapeHtml(sc.prompt)}”</p></blockquote>
        ${(sc.clarify || []).length ? `<div class="ac-sec"><span class="ac-lab">Clarify before designing</span><ul>${sc.clarify.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul></div>` : ''}
        <div class="ac-sec"><span class="ac-lab">The design, out loud</span>${String(sc.design || '').split(/\n\n+/).map((p) => `<p class="ac-body">${escapeHtml(p)}</p>`).join('')}</div>
        ${(sc.traps || []).length ? `<div class="ac-aside"><div class="ac-wrong"><span class="ac-kicker">Traps</span><p>${escapeHtml(sc.traps.join(' '))}</p></div></div>` : ''}
        ${followUps}
        ${(sc.links || []).length ? `<div class="ac-unit-foot"><span class="ac-read"><span>Read:</span>${sc.links.map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`).join('')}</span></div>` : ''}`;
}


// Time-boxed wedge plans (30/60-min + start-here order), SSG twin of
// src/components/interview/TimeBoxPlans.jsx. Neutral Start state only:
// progress is browser-local and React derives it from unit ticks / drill
// SRS, so the shell never claims a done count.
function timeBoxHtml(track, meta) {
  if (!isWedgeTrack(track.track) || !(track.blocks || []).length) return '';
  const { order, plans } = buildTimeBoxPlans(track, meta.practice || []);
  const startHere = order.slice(0, 8);
  const byId = new Map(order.map((u) => [u.id, u]));
  const unitLinks = (ids) => ids.map((id) =>
    `<a href="#${escapeHtml(id)}">${escapeHtml(byId.get(id)?.concept || id)}</a>`).join('');
  return `
            <section id="timebox" class="ac-route ac-timebox" aria-label="${escapeHtml(track.title)} start-here order and time-boxed plans">
              <div class="ac-route-head">
                <div><p class="ac-kicker">Start here · Time-boxed</p>
                <h2>Only have 30 or 60 minutes?</h2></div>
                <p class="ac-sub">Breadth-first order: the most-asked unit from every checkpoint before any block repeats.<br>Triage, not coverage — the full track is below.</p>
              </div>
              <ol class="ac-starthere">
                ${startHere.map((u, i) => `<li><span class="ac-sn">${pad2(i + 1)}</span><span class="ac-sbody"><a href="#${escapeHtml(u.id)}">${escapeHtml(u.concept)}</a><span class="ac-smeta">${escapeHtml(u.blockTitle)}${u.frequency ? ` · ${escapeHtml(u.frequency)}` : ''}</span></span></li>`).join('\n                ')}
              </ol>
              <p class="ac-tb-state">Not started in this browser — ticks and drill ratings will show here.</p>
              <div class="ac-tb-plans">
                ${plans.map((plan) => `<div class="ac-tb-plan">
                  <h3>${escapeHtml(plan.label)}</h3>
                  <p class="ac-tb-promise">${escapeHtml(plan.promise)}</p>
                  <ol class="ac-tb-segs">
                    ${plan.segments.map((seg) => `<li>
                      <span class="ac-tb-min">${seg.from}–${seg.to} min</span>
                      <span class="ac-tb-body">
                        <span class="ac-tb-title">${escapeHtml(seg.title)}</span>
                        <span class="ac-tb-detail">${escapeHtml(seg.detail)}</span>
                        ${seg.unitIds.length ? `<span class="ac-tb-units">${unitLinks(seg.unitIds)}</span>` : ''}
                        ${seg.links.length ? `<span class="ac-tb-links">${seg.links.map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`).join('')}</span>` : ''}
                        ${seg.unitIds.length ? `<span class="ac-tb-prog">${segs(seg.unitIds.length)}<span>${seg.unitIds.length} units · not started</span></span>` : ''}
                      </span>
                    </li>`).join('\n                    ')}
                  </ol>
                </div>`).join('\n                ')}
              </div>
              <p class="ac-tb-foot">Longer runway? The 7-day and 30-day plans at the foot of this track sequence the whole thing. Progress stays in your browser — no account, nothing uploaded.</p>
            </section>`;
}

/** Static track pages: AC3 markup, full unit text crawlable, neutral Start. */
export function buildInterviewTrackPages(tracks = loadInterviewTracks()) {
  const ordered = [...tracks].sort((a, b) => (metaOf(a).order || 99) - (metaOf(b).order || 99));
  return ordered.map((track) => {
    const meta = metaOf(track);
    const total = trackTotal(track);
    const noun = trackNoun(track);
    const count = unitCountOf(track);
    const checkpointCount = ((track.blocks || []).length + ((track.scenarios || []).length ? 1 : 0)) || 1;
    const voice = track.voice && track.voice !== 'production'
      ? `<p class="ac-voice"><strong>Honest framing:</strong> this track is ${track.voice === 'lab-labelled'
        ? 'lab-labelled — built from hands-on labs and JD patterns, not claimed as production war stories'
        : 'decision-level — enough to reason out loud and not fail a screen, not a claim of production ownership'}.</p>` : '';
    const jd = (track.jdLines || []).length
      ? `<div class="ac-jd" aria-label="JD lines this track answers">${track.jdLines.map((j) => `<span class="ac-chip">${escapeHtml(j)}</span>`).join('')}</div>` : '';
    const firstItem = (track.blocks || [])[0]?.units[0] || (track.scenarios || [])[0] || (track.sections || [])[0];
    const startLabel = (track.blocks || []).length ? 'Unit' : (track.scenarios || []).length ? 'Scenario' : (track.sections || []).length ? 'Section' : 'Unit';
    const ctas = `
              <div class="ac-ctas">
                ${firstItem ? `<a class="ac-btn ac-btn-primary" href="#${escapeHtml(firstItem.id)}">Start: ${startLabel} 01 →</a>` : ''}
                ${count > 0 ? `${isWedgeTrack(track.track) ? '<a class="ac-btn ac-btn-plain" href="#timebox">30 / 60-min plan ↓</a>' : ''}<a class="ac-btn ac-btn-plain" href="/interview-prep/drill?stack=${track.track}">Drill this track</a>
                <a class="ac-btn ac-btn-plain" href="/interview-prep/questions?stack=${track.track}">Question bank: ${escapeHtml(track.title)}</a>` : ''}
                ${(meta.practice || []).map((p) => `<a class="ac-btn ac-btn-plain" href="/practice/${p.slug}">${escapeHtml(p.label)}</a>`).join('\n                ')}
              </div>`;

    const route = (track.blocks || []).length ? `
            <section class="ac-route" aria-label="${escapeHtml(track.title)} checkpoints">
              <div class="ac-route-head">
                <div><p class="ac-kicker">Contents · Your route</p>
                <h2>${NUM_WORDS[checkpointCount] || checkpointCount} checkpoints, in order</h2></div>
                <p class="ac-sub">Finish a block, drill it closed-book, then move on.<br>Progress is browser-local — no account.</p>
              </div>
              <div class="ac-nodes" style="grid-template-columns:repeat(${Math.min(checkpointCount, 6)},minmax(0,1fr))">
                ${track.blocks.map((b, i) => `
                <div class="ac-node">
                  <div class="ac-nn">${pad2(i + 1)}</div>
                  <h3><a href="#block-${escapeHtml(b.id)}">${escapeHtml(b.title)}</a></h3>
                  ${segs(b.units.length)}
                  <p>Not started · ${b.units.length} units</p>
                </div>`).join('')}
                ${(track.scenarios || []).length ? `
                <div class="ac-node">
                  <div class="ac-nn">${pad2(track.blocks.length + 1)}</div>
                  <h3><a href="#scenarios">Worked scenarios</a></h3>
                  ${segs(track.scenarios.length)}
                  <p>Not started · ${track.scenarios.length} scenarios</p>
                </div>` : ''}
              </div>
              <nav class="ac-alltracks" aria-label="All interview tracks">
                <span class="ac-kicker">All tracks</span>
                ${ordered.map((t) => `<a href="/interview-prep/${t.track}/"${t.track === track.track ? ' class="ac-current" aria-current="page"' : ''}>${escapeHtml(t.title)}</a>`).join('\n                ')}
              </nav>
            </section>` : '';

    let globalIndex = 0;
    const blocks = (track.blocks || []).map((block, bi) => {
      const expandedCount = bi === 0 ? Math.min(3, block.units.length) : 0;
      const expanded = block.units.slice(0, expandedCount);
      const rest = block.units.slice(expandedCount);
      const startIndex = globalIndex;
      globalIndex += block.units.length;
      const expandedHtml = expanded.map((u, i) => `
                  <article id="${escapeHtml(u.id)}" class="ac-unit${i === expanded.length - 1 && !rest.length ? ' ac-last' : ''}">
                    <div class="ac-gutter">
                      <div class="ac-dot${i === 0 ? ' ac-now' : ''}" aria-hidden="true"></div>
                      <div class="ac-gn">${pad2(startIndex + i + 1)}</div>
                      <div class="ac-gst">${i === 0 ? 'You are here' : 'To do'}</div>
                    </div>
                    <div class="ac-unit-body">
                      <div class="ac-unit-top">
                        <span class="ac-kicker">Unit ${pad2(startIndex + i + 1)} · ${escapeHtml(u.concept || '')}</span>
                        ${u.difficulty ? `<span class="ac-chip">${escapeHtml(u.difficulty)}</span>` : ''}
                        ${u.frequency ? `<span class="ac-chip${/constantly|very common|asked/i.test(u.frequency) ? ' ac-chip-hot' : ''}">${escapeHtml(u.frequency)}</span>` : ''}
                        ${u.provenance === 'ai-muse-pending-review' ? '<span class="ac-chip">AI-assisted · pending human review</span>' : ''}
                      </div>
                      ${unitBodyHtml(u)}
                    </div>
                  </article>`).join('');
      const restHtml = rest.length ? `
                  <div class="ac-index">
                    <h3>${expanded.length ? 'Rest of this checkpoint' : 'Units in this checkpoint'}</h3>
                    <p class="ac-hint">Units ${pad2(startIndex + expanded.length + 1)}–${pad2(startIndex + block.units.length)} — tap to expand the full answer in place.</p>
                    ${rest.map((u, i) => `
                    <details id="${escapeHtml(u.id)}">
                      <summary>
                        <span class="ac-inum">${pad2(startIndex + expanded.length + i + 1)}</span>
                        <span class="ac-iq">${escapeHtml(u.question)}<span class="ac-ic">${escapeHtml([u.concept, u.difficulty, u.frequency, u.provenance === 'ai-muse-pending-review' ? 'AI-assisted · pending human review' : null].filter(Boolean).join(' · '))}</span></span>
                        <span class="ac-open" aria-hidden="true"><span class="ac-open-label">Expand +</span><span class="ac-close-label">Close −</span></span>
                      </summary>
                      <div class="ac-in">${unitBodyHtml(u, { showQuestion: false })}
                      </div>
                    </details>`).join('')}
                  </div>` : '';
      return `
              <section id="block-${escapeHtml(block.id)}" class="ac-block">
                <div class="ac-block-head">
                  <div class="ac-bn">${pad2(bi + 1)}</div>
                  <div>
                    <p class="ac-kicker">Block ${pad2(bi + 1)} of ${pad2(checkpointCount)} · Checkpoint</p>
                    <h2>${escapeHtml(block.title)}</h2>
                    ${block.intro ? `<p class="ac-intro">${escapeHtml(block.intro)}</p>` : ''}
                  </div>
                  <div class="ac-checkpoint">
                    <p class="ac-kicker">Checkpoint ${pad2(bi + 1)}</p>
                    ${segs(block.units.length)}
                    <p>Not started<br>${block.units.length} units · drill closed-book to clear it</p>
                  </div>
                </div>
                ${expandedHtml}
                ${restHtml}
              </section>`;
    }).join('');

    const scenarios = (track.scenarios || []).length ? `
              <section id="scenarios" class="ac-block">
                <div class="ac-block-head">
                  <div class="ac-bn">01</div>
                  <div>
                    <p class="ac-kicker">Worked scenarios · Checkpoint</p>
                    <h2>Worked scenarios</h2>
                    <p class="ac-intro">Clarify first, then grain and contracts, ingestion, modelling, quality gates, serving, cost, and failure/replay — in that order, out loud.</p>
                  </div>
                  <div class="ac-checkpoint">
                    <p class="ac-kicker">Checkpoint 01</p>
                    ${segs(track.scenarios.length)}
                    <p>Not started<br>${track.scenarios.length} scenarios</p>
                  </div>
                </div>
                ${track.scenarios.slice(0, 1).map((sc, i) => `
                <article id="${escapeHtml(sc.id)}" class="ac-unit ac-last ac-scenario">
                  <div class="ac-gutter">
                    <div class="ac-dot ac-now" aria-hidden="true"></div>
                    <div class="ac-gn">${pad2(i + 1)}</div>
                    <div class="ac-gst">You are here</div>
                  </div>
                  <div class="ac-unit-body">
                    <div class="ac-unit-top"><span class="ac-kicker">Scenario ${pad2(i + 1)}</span></div>
                    <h3>${escapeHtml(sc.title)}</h3>
                    ${scenarioBodyHtml(sc)}
                  </div>
                </article>`).join('')}
                ${track.scenarios.length > 1 ? `
                <div class="ac-index">
                  <h3>Rest of the scenarios</h3>
                  <p class="ac-hint">Scenarios 02–${pad2(track.scenarios.length)} — tap to expand the full design in place.</p>
                  ${track.scenarios.slice(1).map((sc, i) => `
                  <details id="${escapeHtml(sc.id)}">
                    <summary>
                      <span class="ac-inum">${pad2(i + 2)}</span>
                      <span class="ac-iq">${escapeHtml(sc.title)}<span class="ac-ic">Worked scenario</span></span>
                      <span class="ac-open" aria-hidden="true"><span class="ac-open-label">Expand +</span><span class="ac-close-label">Close −</span></span>
                    </summary>
                    <div class="ac-in ac-scenario">${scenarioBodyHtml(sc)}
                    </div>
                  </details>`).join('')}
                </div>` : ''}
              </section>` : '';

    const sections = (track.sections || []).map((sec, i) => `
              <section id="${escapeHtml(sec.id)}" class="ac-block">
                <div class="ac-block-head">
                  <div class="ac-bn">${pad2(i + 1)}</div>
                  <div>
                    <p class="ac-kicker">Section ${pad2(i + 1)} of ${pad2(track.sections.length)}</p>
                    <h2>${escapeHtml(sec.title)}</h2>
                  </div>
                  <div class="ac-checkpoint">
                    <p class="ac-kicker">To do</p>
                    ${segs(1)}
                    <p>Not started</p>
                  </div>
                </div>
                <div class="ac-sec ac-section-body">
                  ${String(sec.body || '').split(/\n\n+/).map((p) => `<p class="ac-body">${escapeHtml(p)}</p>`).join('')}
                  ${(sec.links || []).length ? `<div class="ac-unit-foot"><span class="ac-read"><span>Read:</span>${sec.links.map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`).join('')}</span></div>` : ''}
                </div>
              </section>`).join('');

    const plans = count > 0 ? `
              <section id="plans" class="ac-block">
                <div class="ac-group-head">
                  <h2>Plans that sequence this track</h2>
                  <p>Navigation, not new content: blocks, drills and scenarios in the order that works when a date is on the calendar. Ticks stay in your browser.</p>
                </div>
                <div class="ac-plans-wrap"><div class="ac-plans">
                  <div class="ac-plan"><h3>7-day plan — interview in a week (~90 min/day)</h3>
                    <ul>
                      <li><span class="ac-plan-day">Day 1 — Say-first lines, first blocks.</span></li>
                      <li><span class="ac-plan-day">Day 2 — Middle blocks, aloud.</span></li>
                      <li><span class="ac-plan-day">Day 3 — Remaining blocks + traps.</span></li>
                      <li><span class="ac-plan-day">Day 4 — Timed drills, closed book.</span> <span class="ac-plan-links"><a href="/interview-prep/drill?stack=${track.track}">Drill this track</a> · <a href="/interview-prep/questions?stack=${track.track}">Question bank, this stack</a></span></li>
                      <li><span class="ac-plan-day">Day 5 — Scenarios + wrong answers review.</span> <span class="ac-plan-links"><a href="/interview-prep/system-design/">System-design scenarios</a> · <a href="/interview-prep/behavioural/">Behavioural / STAR</a></span></li>
                      <li><span class="ac-plan-day">Day 6 — Mock: 10 questions aloud, record, fix weakest block.</span> <span class="ac-plan-links"><a href="/interview-prep/drill?stack=${track.track}">Drill mode</a></span></li>
                      <li><span class="ac-plan-day">Day 7 — Light: say-first lines only + offer maths.</span> <span class="ac-plan-links"><a href="/interview-prep/india/">India hiring layer</a></span></li>
                    </ul>
                  </div>
                  <div class="ac-plan"><h3>30-day plan — building the base (~45–60 min/day)</h3>
                    <ul>
                      <li><span class="ac-plan-day">Week 1 — Core blocks untimed, one block per sitting.</span></li>
                      <li><span class="ac-plan-day">Week 2 — Question-bank depth + cheat-sheet deep dives.</span> <span class="ac-plan-links"><a href="/interview-prep/questions?stack=${track.track}">Question bank</a> · <a href="/cheatsheets/category/interview/">Interview cheat sheets</a></span></li>
                      <li><span class="ac-plan-day">Week 3 — Scenarios + STAR stories from your own projects.</span> <span class="ac-plan-links"><a href="/interview-prep/system-design/">System-design scenarios</a> · <a href="/interview-prep/behavioural/">Behavioural / STAR</a></span></li>
                      <li><span class="ac-plan-day">Week 4 — Timed mocks, weak-block repair, negotiation prep.</span> <span class="ac-plan-links"><a href="/interview-prep/drill?stack=${track.track}">Drill mode</a> · <a href="/interview-prep/india/">India hiring layer</a></span></li>
                    </ul>
                  </div>
                </div></div>
              </section>` : '';

    const sheets = (meta.sheets || []).length ? `
              <section class="ac-group">
                <div class="ac-group-head">
                  <h2>Answer sheets for this track</h2>
                  <p>The track is the prep system; cheat sheets are the scan-ready answer sheets underneath it.</p>
                </div>
                <ul class="ac-sheetlist">
                  ${meta.sheets.map((slug) => `<li><a href="/cheatsheets/${slug}/"><span>${escapeHtml(sheetTitleOf(slug))}</span><span class="ac-arrow" aria-hidden="true">→</span></a></li>`).join('\n                  ')}
                </ul>
              </section>` : '';

    const related = (meta.related || []).length ? `
              <section class="ac-group">
                <div class="ac-group-head"><h2>Keep going</h2></div>
                ${meta.related.map((id, i) => {
                  const t = ordered.find((x) => x.track === id);
                  if (!t) return '';
                  return `
                <article class="ac-row">
                  <div class="ac-num">${pad2(i + 1)}</div>
                  <div>
                    <h3><a href="/interview-prep/${id}/">${escapeHtml(t.title)} track</a></h3>
                    <p class="ac-tag">${escapeHtml(t.tagline || '')}</p>
                    <p class="ac-blocks">${escapeHtml(metaOf(t).group || '')}</p>
                  </div>
                  <div class="ac-meta">
                    <p class="ac-count">${trackTotal(t)} <span>${trackNoun(t)}</span></p>
                    ${segs((t.blocks || []).length || 1)}
                    <p class="ac-state">Not started</p>
                    <a class="ac-go" href="/interview-prep/${id}/">Open track →</a>
                  </div>
                </article>`;
                }).join('')}
              </section>` : '';

    return {
      path: `/interview-prep/${track.track}`,
      title: interviewTrackTitle(track.title),
      description: truncateMetaDescription(track.tagline || ''),
      content: `
      <div class="ac-page">
        <section class="ac-hero">
          ${mast(`Interview track · ${meta.group || 'Interview prep'}`, `${total} ${noun} · ${checkpointCount} checkpoint${checkpointCount === 1 ? '' : 's'}`)}
          <div class="ac-hero-main">
            <h1>${escapeHtml(track.title)}, <em>say-as-is</em></h1>
            <p class="ac-stand">${escapeHtml(track.tagline || '')}</p>
            ${voice}
            ${track.checked ? `<p class="ac-checked">${escapeHtml(track.checked)}</p>` : ''}
            ${jd}
            ${ctas}
          </div>
          ${stats([[total, noun], [checkpointCount, checkpointCount === 1 ? 'checkpoint' : 'blocks / checkpoints'], ['Start', 'not started in this browser'], isWedgeTrack(track.track) ? ['30 / 60', 'minute plans + 7/30-day'] : ['7 / 30', 'day plans']])}
        </section>
        ${route}
        ${timeBoxHtml(track, meta)}
        <main class="ac-col">
          ${blocks}
          ${scenarios}
          ${sections}
          ${plans}
          ${sheets}
          ${related}
          <p class="ac-note">Drill these questions closed-book in <a href="/interview-prep/drill?stack=${track.track}">drill mode</a>, browse the <a href="/interview-prep/questions?stack=${track.track}">question bank for this stack</a>, or go back to the <a href="/interview-prep/">interview prep hub</a> for every track.</p>
        </main>
      </div>
    `,
    };
  });
}

export function buildInterviewPages(bank = loadInterviewBank()) {
  // AC3 shell + Batch B enrichment (integrated 24 Dec 2026): AC3 ledger
  // markup/hero, with Batch B's crawlable say-first <details> per bank
  // question (WS4 P0-6), Keep-going collapsed to once per stack, and the
  // enriched drill landing (scheduling prose, worked sample, per-track
  // entries) inside the AC3 drill shell.
  const tracks = loadInterviewTracks();
  const sayFirst = (q) => {
    const first = String(q.answer || '').split(/\n\n+/)[0].replace(/\s+/g, ' ').trim();
    return first.length > 420 ? `${first.slice(0, 417).trim()}…` : first;
  };
  let n = 0;
  const groups = STACKS.map((stack) => {
    const items = bank.filter((q) => q.stack === stack.id);
    if (!items.length) return '';
    const rows = items.map((q) => {
      n += 1;
      return `
                    <li id="${escapeHtml(q.id)}" class="ac-bankrow">
                      <div class="ac-bank-static">
                        <span class="ac-bnum">${pad2(n)}</span>
                        <span>
                          <span class="ac-bq">${escapeHtml(q.question)}</span>
                          <span class="ac-bmeta">
                            <span class="ac-chip ac-chip-diff ${difficultyClass(q.difficulty)}">${escapeHtml(q.difficulty || 'Intermediate')}</span>
                            <span class="ac-chip">${escapeHtml(stack.label)}</span>
                            ${answerTimeLabel(q.answer) ? `<span class="ac-chip ac-chip-time">${escapeHtml(answerTimeLabel(q.answer))}</span>` : ''}
                            ${q.sheetTitle ? `<span class="ac-bsheet">from ${escapeHtml(q.sheetTitle)}</span>` : ''}
                          </span>
                          ${q.source ? `<span class="ac-bfoot"><span>Answer in <a href="${escapeHtml(q.source)}">${escapeHtml(q.sheetTitle)}</a></span></span>` : ''}
                          <details class="ac-sayfirst"><summary>Say this first</summary><p>${escapeHtml(sayFirst(q))}</p></details>
                        </span>
                        <span class="ac-bside"><span class="ac-bstatus">New</span></span>
                      </div>
                    </li>`;
    }).join('');
    // One Keep-going block per stack (Batch B: was repeated per question).
    const sheetSlugs = [...new Set(items.map((q) => q.sheetSlug).filter(Boolean))];
    const keepGoing = sheetSlugs.map((slug) => relatedListHtml(relatedBySheet[slug])).find(Boolean)
      || relatedListHtml({ track: { slug: stack.id, title: `${stack.label} interview track` } });
    return `
              <section class="ac-group">
                <div class="ac-group-head"><h2>${escapeHtml(stack.label)}</h2><p>${items.length} questions · say-first answer under each question</p></div>
                ${keepGoing}
                <ol class="ac-banklist">${rows}
                </ol>
              </section>`;
  }).filter(Boolean).join('\n');

  // Drill landing enrichment (Batch B, WS4 P0-4: enrich, keep indexable),
  // rendered as AC3 sections inside the drill shell below.
  const sampleUnit = tracks.find((t) => t.track === 'snowflake')?.blocks?.[0]?.units?.[0];
  const trackEntries = tracks
    .map((t) => {
      const units = (t.blocks || []).reduce((a, b) => a + (b.units || []).length, 0);
      const label = units ? `${t.title} (${units} units)` : t.title;
      return `                  <li><a href="/interview-prep/drill/?stack=${escapeHtml(t.track)}"><span>Drill ${escapeHtml(label)}</span><span class="ac-arrow" aria-hidden="true">→</span></a></li>`;
    })
    .join('\n');
  const drillEnrichment = `
          <section class="ac-group">
            <div class="ac-group-head"><h2>How the drill schedules reviews</h2></div>
            <p class="ac-body">Each question you miss comes back sooner; each one you rate as known waits longer before it reappears. That spacing is the point: cramming ${bank.length} questions the night before an interview feels productive and retains almost nothing, while short daily sessions over two or three weeks move the answers into recall you can actually use when an interviewer changes the wording. Progress is stored in your browser only — no account, nothing uploaded — so use the same browser for a study run, and treat a cleared browser profile as a fresh start rather than lost work.</p>
            <p class="ac-body">Work one stack at a time. The drill draws from the same bank as the tracks: core units from the interview tracks plus the published cheat-sheet Q&amp;A, so a question you miss here has a full answer — say-first line, 60-second expansion, worked proof and the trap follow-up — one click away on its track page. Rate honestly: marking a half-remembered answer as known is how it disappears from your queue until the interview finds it.</p>
          </section>
          ${sampleUnit ? `<section class="ac-group">
            <div class="ac-group-head"><h2>A sample drill question</h2></div>
            <p class="ac-body"><strong>${escapeHtml(sampleUnit.question)}</strong></p>
            <details class="ac-sayfirst"><summary>Reveal the say-first answer</summary><p>${escapeHtml(sampleUnit.sayFirst)}</p><p>${escapeHtml(sampleUnit.sixty || '')}</p></details>
            <p class="ac-body">That is the shape of every card: question, say-first answer, 60-second expansion, then your honest rating decides when it returns.</p>
          </section>` : ''}
          <section class="ac-group">
            <div class="ac-group-head"><h2>Drill by track</h2><p>Every track also reads end to end from the <a href="/interview-prep/">interview prep hub</a>.</p></div>
            <ul class="ac-sheetlist">
${trackEntries}
            </ul>
            <p class="ac-body">Preparing for a certification instead? The <a href="/practice/">practice tests</a> are timed multiple-choice with explained answers — a different skill from saying an answer out loud. Every drill question is also listed, with its say-first answer, in the <a href="/interview-prep/questions/">question bank</a>.</p>
          </section>`;

  return [
    {
      path: '/interview-prep/questions',
      title: `${bank.length} Data Engineering Interview Questions by Stack`,
      description: `Filter ${bank.length} data engineering interview questions by stack, topic and level, reveal the say-first answer for each, and drill the ones you miss with spaced repetition.`,
      content: `
      <div class="ac-page">
        <section class="ac-hero">
          ${mast('Interview prep · Question bank', `${STACKS.length} stacks · one ledger`)}
          <div class="ac-hero-main">
            <h1>Interview question bank, <em>answers hidden</em></h1>
            <p class="ac-stand">${bank.length} core questions from every interview track plus the interview cheat sheets. The bank is the index: open the say-first answer under each question, then follow the link to the track or cheat sheet for the full answer with proof and traps. Drill mode schedules the ones you miss for review.</p>
            <div class="ac-ctas">
              <a class="ac-btn ac-btn-primary" href="/interview-prep/drill/">Drill these →</a>
              <a class="ac-btn ac-btn-plain" href="/interview-prep/">All tracks</a>
            </div>
          </div>
          ${stats([[bank.length, 'questions in the bank'], [STACKS.length, 'stacks'], [bank.length, 'matching your filters'], ['SM-2', 'spaced repetition']])}
        </section>
        <main class="ac-col">
          <div class="ac-bank-legend" aria-label="How to read each question card">
            <span><b>Difficulty first</b> — green Beginner, amber Intermediate, rust Advanced.</span>
            <span><b>≈ time</b> = spoken length of the hidden answer.</span>
            <span><b>Right pill</b> = your spaced-repetition status once you drill.</span>
            <span class="ac-legend-note">No company tags: we do not claim a question was asked at a company we cannot verify. Difficulty, type and answer length are things we can stand behind.</span>
          </div>
          ${groups}
          <section class="ac-weekly-strip" aria-label="Data Stack Weekly">
            <div>
              <p class="ac-kicker">Stay current while you prep</p>
              <h2>Data Stack Weekly, every Friday</h2>
              <p>The stack changes interviewers ask about — releases, pricing moves and breakages — curated with a practitioner take. Free, unsubscribe in one click.</p>
            </div>
            <a class="ac-btn ac-btn-primary" href="/weekly/">Read the latest issue →</a>
          </section>
          <p class="ac-note">Back to <a href="/interview-prep/">interview prep</a>.</p>
        </main>
      </div>
    `,
    },
    {
      path: '/interview-prep/drill',
      title: 'Data Engineering Interview Drill — Spaced Repetition by Track',
      description: 'Drill data engineering interview questions one at a time with self-rating and spaced repetition, by stack: Snowflake, dbt, SQL, Airflow and more.',
      content: `
      <div class="ac-page">
        <section class="ac-hero">
          ${mast('Interview prep · Drill', 'Spaced repetition · SM-2')}
          <div class="ac-hero-main">
            <h1>Interview drill, <em>closed-book</em></h1>
            <p class="ac-stand">Answer in your head (or out loud), reveal, then rate yourself honestly. Due reviews come first, then new questions. Drill mode runs in your browser and needs JavaScript; the questions are listed in the question bank.</p>
            <div class="ac-ctas">
              <a class="ac-btn ac-btn-primary" href="/interview-prep/questions/">← Question bank</a>
              <a class="ac-btn ac-btn-plain" href="/interview-prep/">All tracks</a>
            </div>
          </div>
          ${stats([[bank.length, 'questions in this set'], ['Due', 'reviews first'], ['1 / 2 / 3', 'knew · partly · missed'], ['Local', 'schedule in your browser']])}
        </section>
        <main class="ac-col">
          <section class="ac-group">
            <div class="ac-group-head"><h2>How drill works</h2><p>One question at a time, scheduled by how honestly you rate yourself.</p></div>
            <article class="ac-row">
              <div class="ac-num">01</div>
              <div><h3>Answer closed-book</h3><p class="ac-tag">Say the answer out loud before revealing it — the say-first line, then the 60-second expansion.</p></div>
              <div class="ac-meta"><p class="ac-state">Space reveals</p></div>
            </article>
            <article class="ac-row">
              <div class="ac-num">02</div>
              <div><h3>Rate honestly</h3><p class="ac-tag">Knew it, partly, or missed it. Missed questions come back tomorrow; the ones you knew come back later and later.</p></div>
              <div class="ac-meta"><p class="ac-state">Keys 1 / 2 / 3</p></div>
            </article>
            <article class="ac-row">
              <div class="ac-num">03</div>
              <div><h3>Reviews come due</h3><p class="ac-tag">Your schedule stays in this browser — no account. Due reviews are served before new questions.</p></div>
              <div class="ac-meta"><p class="ac-state">Browser-local</p><a class="ac-go" href="/interview-prep/questions/">Browse the bank →</a></div>
            </article>
          </section>
          ${drillEnrichment}
        </main>
      </div>
    `,
    },
  ];
}

export function buildEstimatorPages() {
  const rows = [
    ['snowflake', 'Credit', (p) => `$${p.creditPrice} per credit`],
    ['snowflake', 'Storage', (p) => `$${p.storagePerGB} per GB-month`],
    ['databricks', 'DBU (SQL Pro)', (p) => `$${p.dbuPrice} per DBU`],
    ['databricks', 'Storage', (p) => `$${p.storagePerGB} per GB-month`],
    ['bigquery', 'On-demand', (p) => `$${p.onDemandPerTB} per TB scanned`],
    ['bigquery', 'Editions (Enterprise)', (p) => `$${p.editionsPerSlotHour} per slot-hour`],
    ['bigquery', 'Storage (active)', (p) => `$${p.storagePerGB} per GB-month`],
    ['redshift', 'Serverless compute', (p) => `$${p.rpuHourPrice} per RPU-hour`],
    ['redshift', 'Managed storage', (p) => `$${p.storagePerGB} per GB-month`],
  ].map(([id, item, fmt]) => {
    const p = WAREHOUSE_PRICING[id];
    return `        <tr><td>${escapeHtml(p.label)}</td><td>${escapeHtml(item)}</td><td>${escapeHtml(fmt(p))}</td><td><a href="${p.source.url}" rel="noopener noreferrer">${escapeHtml(p.source.title)}</a>, ${p.verifiedOn}</td></tr>`;
  }).join('\n');
  const { results, lowestId } = estimateAll({});
  const example = results.map((r) => `        <li>${escapeHtml(r.label)}: about $${Math.round(r.total).toLocaleString('en-US')} per month (${escapeHtml(r.units)})</li>`).join('\n');
  return [{
    path: '/tools/warehouse-cost-estimator',
    title: 'Warehouse Cost Estimator: Snowflake, Databricks, BigQuery, Redshift',
    description: "Estimate one workload's monthly list-price cost on Snowflake, Databricks, BigQuery and Redshift Serverless, with every unit price, source and formula shown.",
    content: `
      <h1>Warehouse cost estimator</h1>
      <p>Describe one monthly workload and compare list-price estimates for Snowflake, Databricks, BigQuery and Redshift Serverless. Every unit and price is shown with its source and the date it was checked. Contract discounts, egress and reserved capacity are not included. The interactive estimator on this page needs JavaScript.</p>
      <h2>Price assumptions</h2>
      <table>
        <thead><tr><th>Platform</th><th>Item</th><th>List price</th><th>Source, checked</th></tr></thead>
        <tbody>
${rows}
        </tbody>
      </table>
      <h2>Example: 50 TB scanned, 160 compute hours, 500 GB, mixed workload</h2>
      <ul>
${example}
      </ul>
      <p>Lowest list-price estimate for these inputs: ${escapeHtml(results.find((r) => r.id === lowestId).label)}. Equal hours on different engines do not do equal work, so validate with your own queries.</p>
    `,
  }];
}

const relatedListHtml = (related) => {
  const links = relatedLinkList(related);
  if (!links.length) return '';
  return `<p>Keep going: ${links.map((l) => `${escapeHtml(l.typeLabel)}: <a href="${l.href}">${escapeHtml(l.title)}</a>`).join(' · ')}</p>`;
};

// --- Practice question sole-home helpers (28 Dec 2026 indexing fix) ---
// The question page is the only carrier of its answer/explanation/
// references; topic/track pages link to it and never republish them.

const boldHtml = (text) => escapeHtml(text).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

const explanationHtml = (explanation) => explanationSegments(explanation)
  .map((segment, i) => `${segment.heading
    ? `<h3>${escapeHtml(segment.heading)}</h3>`
    : (i === 0 ? '<h2>Explanation</h2>' : '')}${segment.paragraphs.map((p) => `<p>${boldHtml(p)}</p>`).join('\n      ')}`)
  .join('\n      ');

const referencesHtml = (question) => {
  const refs = question.references || [];
  if (!refs.length) return '';
  const items = refs.map((r) => {
    const { label, internal, href } = referenceLabel(r, humanizeQuestionSlug);
    return `        <li><a href="${escapeHtml(href)}"${internal ? '' : ' target="_blank" rel="noopener noreferrer"'}>${escapeHtml(label)}</a></li>`;
  }).join('\n');
  return `
      <h2>References</h2>
      <ul>
${items}
      </ul>`;
};

const studyRailHtml = (topic) => {
  const links = relatedLinkList(topicRelated(topic));
  if (!links.length) return '';
  return `
      <h2>Study this topic</h2>
      <ul>
${links.map((l) => `        <li>${escapeHtml(l.typeLabel)}: <a href="${l.href}">${escapeHtml(l.title)}</a></li>`).join('\n')}
      </ul>`;
};

const questionLinkLabel = (q) => `${humanizeQuestionSlug(q.slug)}${q.difficulty ? ` (${q.difficulty})` : ''}`;

const neighboursHtml = (slug, topicQuestions, question) => {
  const { prev, next, related } = questionNeighbours(topicQuestions, question);
  if (!related.length && !prev && !next) return '';
  const relatedItems = related
    .map((q) => `        <li><a href="/practice/${slug}/q/${escapeHtml(q.slug)}/">${escapeHtml(questionLinkLabel(q))}</a></li>`)
    .join('\n');
  const prevNext = [
    prev ? `Previous: <a href="/practice/${slug}/q/${escapeHtml(prev.slug)}/">${escapeHtml(questionLinkLabel(prev))}</a>` : '',
    next ? `Next: <a href="/practice/${slug}/q/${escapeHtml(next.slug)}/">${escapeHtml(questionLinkLabel(next))}</a>` : '',
  ].filter(Boolean).join(' · ');
  return `
      <h2>Related practice questions</h2>
      <ul>
${relatedItems}
      </ul>
      ${prevNext ? `<p>${prevNext}</p>` : ''}`;
};

const aiLabelHtml = (q) => (q.source?.startsWith('ai-') && !q.reviewedAt
  ? '<p><strong>AI-assisted · pending human review</strong> — validator-checked against official docs; report errors via Contact.</p>'
  : (q.reviewedAt ? `<p>Human-reviewed ${escapeHtml(String(q.reviewedAt).slice(0, 10))}.</p>` : ''));

/** Static topic pages: 73 indexable link hubs. Stems + difficulty + link
 *  only — answers/explanations live solely on each question page so the
 *  topic page no longer cannibalises its own questions (28 Dec 2026). */
export function buildPracticeTopicPages() {
  const pages = [];
  for (const slug of PRACTICE_SLUGS) {
    const meta = readJson('src', 'data', 'practice', slug, 'metadata.json');
    const topics = readJson('src', 'data', 'practice', slug, 'topics.json');
    const questions = readJson('src', 'data', 'practice', slug, 'questions.json');
    for (const topic of topics) {
      const items = questions.filter((q) => q.topicSlug === topic.slug);
      const difficultyMix = ['easy', 'medium', 'hard']
        .map((d) => [d, items.filter((q) => q.difficulty === d).length])
        .filter(([, n]) => n > 0)
        .map(([d, n]) => `${n} ${d}`)
        .join(', ');
      const list = items.map((q) => `        <li id="q-${escapeHtml(q.slug)}"><a href="/practice/${slug}/q/${escapeHtml(q.slug)}/">${escapeHtml(q.stem)}</a>${q.difficulty ? ` <em>(${escapeHtml(q.difficulty)})</em>` : ''}${q.source?.startsWith('ai-') && !q.reviewedAt ? ' <em>AI-assisted · pending human review</em>' : ''}</li>`).join('\n');
      pages.push({
        path: `/practice/${slug}/topics/${topic.slug}`,
        title: `${topic.name} - ${meta.shortTitle} Study Guide`,
        description: `${truncateMetaDescription(topic.description || topic.name, 155 - ` — ${items.length} practice questions with answers and explanations for the ${meta.title}.`.length)} — ${items.length} practice questions with answers and explanations for the ${meta.title}.`,
        breadcrumbs: [
          { name: 'Home', url: 'https://dataengineerhub.blog/' },
          { name: 'Practice Tests', url: 'https://dataengineerhub.blog/practice/' },
          { name: meta.shortTitle, url: `https://dataengineerhub.blog/practice/${slug}/` },
          { name: topic.name, url: `https://dataengineerhub.blog/practice/${slug}/topics/${topic.slug}/` },
        ],
        content: `
      <h1>${escapeHtml(topic.name)}</h1>
      <p>${escapeHtml(topic.description || '')}</p>
      <p>Part of the <a href="/practice/${slug}/">${escapeHtml(meta.shortTitle)} practice test</a>${topic.weight ? ` · topic weight ${topic.weight}% of ${meta.kind === 'skill-drill' ? 'this drill' : 'the exam blueprint'}` : ''} · ${items.length} questions${difficultyMix ? ` (${difficultyMix})` : ''}. Attempt these in the interactive quiz for scoring, or open a question for its answer, explanation and references.</p>
${studyRailHtml(topic)}
      <h2>Questions in this topic</h2>
      <ol>
${list}
      </ol>
    `,
      });
    }
  }
  return pages;
}

/** Generated link block appended to every static practice track page, so
 *  the 9 hand-written zero-link tracks match the linked ones (F-PRAC-4)
 *  and every topic gets a crawlable inlink (F-PRAC-1 static). */
export function buildPracticeTrackLinks(slug) {
  let meta; let topics;
  try {
    meta = readJson('src', 'data', 'practice', slug, 'metadata.json');
    topics = readJson('src', 'data', 'practice', slug, 'topics.json');
  } catch { return ''; }
  const topicLinks = topics
    .map((t) => `        <li><a href="/practice/${slug}/topics/${t.slug}">${escapeHtml(t.name)}</a></li>`)
    .join('\n');
  const firstRelated = topics.map((t) => topicRelated(t)).find((r) => relatedLinkList(r).length);
  return `
      <h2>Study by topic</h2>
      <ul>
${topicLinks}
      </ul>
      <p>Timed version: <a href="/practice/${slug}/mock-exam">${escapeHtml(meta.shortTitle)} mock exam</a>. Interview angle: <a href="/interview-prep/">interview prep hub</a> · <a href="/roadmaps/">role roadmaps</a>.</p>
${relatedListHtml(firstRelated)}
    `;
}


/** Static question pages: every practice question, indexable (gate lifted).
 *  Sole home of answer/explanation/references (28 Dec 2026): stem H1,
 *  lettered options, answer+explanation always in DOM in a closed
 *  <details>, visible references, context strip, study rail, related
 *  questions + prev/next. React renders identical content. */
export function buildPracticeQuestionPages() {
  const pages = [];
  for (const slug of PRACTICE_SLUGS) {
    const meta = readJson('src', 'data', 'practice', slug, 'metadata.json');
    const topics = readJson('src', 'data', 'practice', slug, 'topics.json');
    const questions = readJson('src', 'data', 'practice', slug, 'questions.json');
    for (const q of questions) {
      if (!q.slug) continue;
      const topic = topics.find((t) => t.slug === q.topicSlug) || null;
      const topicQuestions = questions.filter((x) => x.topicSlug === q.topicSlug);
      const title = practiceQuestionTitle(meta, q);
      const description = questionMetaDescription(meta, topic, q);
      const options = (q.options || []).map((o) => {
        const text = typeof o === 'string' ? o : (o.text || o.label || '');
        const letter = typeof o === 'string' ? '' : (o.id || '').toUpperCase();
        return `        <li>${letter ? `<strong>${escapeHtml(letter)}.</strong> ` : ''}${escapeHtml(text)}</li>`;
      }).join('\n');
      const answer = (q.options || [])
        .filter((o) => (q.correctIds || []).includes(typeof o === 'string' ? '' : (o.id || '')))
        .map((o) => `${(o.id || '').toUpperCase()}. ${typeof o === 'string' ? o : (o.text || o.label || '')}`).filter(Boolean).join('; ');
      const breadcrumbs = questionBreadcrumbTrail(meta, topic, q, humanizeQuestionSlug(q.slug));
      pages.push({
        path: `/practice/${slug}/q/${q.slug}`,
        // Unique per question (slug-derived); the old topic-only title was
        // shared by up to 35 pages (494 duplicate-title URLs, 23 Dec audit).
        title,
        description,
        breadcrumbs,
        schema: [
          questionSchema(meta, topic, q, title, description),
          breadcrumbListSchema(breadcrumbs),
        ],
        content: `
      <p>${escapeHtml(questionContextLine(meta, topic, q, questionPosition(topicQuestions, q)))}</p>
      <h1>${escapeHtml(q.stem || '')}</h1>
      ${aiLabelHtml(q)}
      ${q.type === 'multi' ? '<p>Select every option that applies.</p>' : ''}
      <ol>
${options}
      </ol>
      <details><summary>Reveal answer &amp; explanation</summary>
      ${answer ? `<p><strong>Answer: ${escapeHtml(answer)}</strong></p>` : ''}
      ${explanationHtml(q.explanation)}
      </details>
${referencesHtml(q)}
${GLOSSARY_COLLISION_SLUGS.has(q.slug) ? `      <p>Definition: <a href="/glossary/${escapeHtml(q.slug)}/">${escapeHtml(humanizeQuestionSlug(q.slug))} (glossary)</a> — what the term means, versus this question testing it.</p>` : ''}
${studyRailHtml(topic)}
${neighboursHtml(slug, topicQuestions, q)}
      <p>Topic: <a href="/practice/${slug}/topics/${q.topicSlug}/">${escapeHtml(topic?.name || q.topicSlug)}</a> · <a href="/practice/${slug}/">${escapeHtml(meta.shortTitle)} practice test</a> · <a href="/practice/${slug}/mock-exam/">timed mock exam</a></p>
    `,
      });
    }
  }
  return pages;
}

export function buildCommunityPages() {
  return [...buildMockExamPages(), ...buildPracticeTopicPages(), ...buildPracticeQuestionPages(), ...buildRoadmapPages(), buildInterviewHubPage(), ...buildInterviewPages(), ...buildInterviewTrackPages(), ...buildEstimatorPages()];
}
