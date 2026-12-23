// Static HTML entries for the community features (mock exams, roadmaps,
// interview bank, cost estimator v2). Each entry has the ESSENTIAL_PAGES shape
// {path, title, description, content, noindex}. The H1 matches the React H1
// so the static shell and the hydrated page agree.
//
// All of these are held out during AdSense review (isAdSenseNoindexPath);
// mock exams carry noindex permanently because they are app state, not prose.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getMockLengths, getMockPlan } from '../../src/lib/practice/mockExam.js';
import { resourceHref, resourceTypeLabel } from '../../src/lib/roadmaps/resourceHref.js';
import { cheatsheets } from '../../src/data/cheatsheetData.js';
import { buildBank, STACKS } from '../../src/lib/interview/bank.js';
import relatedBySheet from '../../src/data/interview/relatedBySheet.json' with { type: 'json' };
import { relatedLinkList, topicRelated } from '../../src/lib/relatedLinks.js';
import { ROADMAP_FACETS } from '../../src/data/sectionsRevamp/batch4Facets.js';
import { labelize } from '../../src/lib/sectionsRevamp/facetState.js';
import { practiceQuestionTitle } from '../../src/lib/practice/questionTitle.js';
import { WAREHOUSE_PRICING } from '../../src/data/warehousePricing.js';
import { estimateAll } from '../../src/lib/estimator/warehouseEstimate.js';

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
      .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  } catch { return []; }
}

export function loadInterviewBank() {
  return buildBank(cheatsheets, readJson('src', 'data', 'interview', 'questions.json'), loadInterviewTracks());
}

const paras = (text) => String(text || '').split(/\n\n+/).map((x) => `      <p>${escapeHtml(x)}</p>`).join('\n');
const linkList = (links) => (links || []).length
  ? `      <p>${links.map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`).join(' · ')}</p>`
  : '';

/** Static track pages: full unit text crawlable, mirrors React track page. */
export function buildInterviewTrackPages(tracks = loadInterviewTracks()) {
  return tracks.map((track) => {
    const blocks = (track.blocks || []).map((block) => {
      const units = block.units.map((u) => `
      <article id="${escapeHtml(u.id)}">
        <h3>${escapeHtml(u.question)}</h3>
        <p><strong>Say this first:</strong> ${escapeHtml(u.sayFirst)}</p>
        <p><strong>60 seconds:</strong> ${escapeHtml(u.sixty)}</p>
        ${u.proof?.code ? `<pre><code>${escapeHtml(u.proof.code)}</code></pre>` : ''}
        ${u.proof?.note ? `<p>${escapeHtml(u.proof.note)}</p>` : ''}
        ${u.wrongAnswer ? `<p><strong>Wrong answer that sinks people:</strong> ${escapeHtml(u.wrongAnswer)}</p>` : ''}
        ${u.trap ? `<p><strong>Trap follow-up:</strong> ${escapeHtml(u.trap)}</p>` : ''}
        ${(u.followUps || []).map((f) => `<p><strong>${escapeHtml(f.q)}</strong> ${escapeHtml(f.a)}</p>`).join('\n')}
        ${u.drill ? `<p><a href="${escapeHtml(u.drill.href)}">Drill: ${escapeHtml(u.drill.label)}</a></p>` : ''}
        ${linkList(u.links)}
      </article>`).join('\n');
      return `      <h2 id="block-${escapeHtml(block.id)}">${escapeHtml(block.title)}</h2>\n${block.intro ? `      <p>${escapeHtml(block.intro)}</p>` : ''}\n${units}`;
    }).join('\n');
    const scenarios = (track.scenarios || []).map((sc) => `
      <article id="${escapeHtml(sc.id)}">
        <h3>${escapeHtml(sc.title)}</h3>
        <p><strong>The prompt:</strong> ${escapeHtml(sc.prompt)}</p>
        ${(sc.clarify || []).length ? `<p>Clarify before designing:</p><ul>${sc.clarify.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>` : ''}
${paras(sc.design)}
        ${(sc.traps || []).length ? `<p><strong>Traps:</strong> ${escapeHtml(sc.traps.join(' '))}</p>` : ''}
        ${(sc.followUps || []).map((f) => `<p><strong>${escapeHtml(f.q)}</strong> ${escapeHtml(f.a)}</p>`).join('\n')}
        ${linkList(sc.links)}
      </article>`).join('\n');
    const sections = (track.sections || []).map((sec) => `
      <h2 id="${escapeHtml(sec.id)}">${escapeHtml(sec.title)}</h2>
${paras(sec.body)}
      ${linkList(sec.links)}`).join('\n');
    const jd = (track.jdLines || []).length
      ? `      <h2>JD lines this track answers</h2>\n      <ul>${track.jdLines.map((j) => `<li>${escapeHtml(j)}</li>`).join('')}</ul>` : '';
    return {
      path: `/interview-prep/${track.track}`,
      title: `${track.title} Interview Prep Track — Say-As-Is Answers, Traps & Drills`,
      description: String(track.tagline || '').slice(0, 300),
      content: `
      <h1>${escapeHtml(track.title)} interview prep track</h1>
      <p>${escapeHtml(track.tagline || '')}</p>
${jd}
${blocks}
${scenarios ? `      <h2>Worked scenarios</h2>\n${scenarios}` : ''}
${sections}
      <p>Drill these questions closed-book in <a href="/interview-prep/drill?stack=${escapeHtml(track.track)}">drill mode</a>, browse the <a href="/interview-prep/questions?stack=${escapeHtml(track.track)}">question bank for this stack</a>, or go back to the <a href="/interview-prep">interview prep hub</a> for every track.</p>
    `,
    };
  });
}

export function buildInterviewPages(bank = loadInterviewBank()) {
  const groups = STACKS.map((stack) => {
    const items = bank.filter((q) => q.stack === stack.id);
    if (!items.length) return '';
    const list = items
      .map((q) => `        <li id="${escapeHtml(q.id)}">${escapeHtml(q.question)}${q.source ? ` <a href="${q.source}">(${escapeHtml(q.sheetTitle)})</a>` : ''}${relatedListHtml(relatedBySheet[q.sheetSlug])}</li>`)
      .join('\n');
    // No per-stack tally in the heading (owner no-tallies rule; the React
    // bank shows stack labels without counts).
    return `      <h2>${escapeHtml(stack.label)}</h2>\n      <ul>\n${list}\n      </ul>`;
  }).filter(Boolean).join('\n');
  return [
    {
      path: '/interview-prep/questions',
      title: 'Data Engineering Interview Question Bank',
      description: 'Filter data engineering interview questions by stack, topic and level, reveal answers when you are ready, and drill the ones you miss with spaced repetition.',
      content: `
      <h1>Interview question bank</h1>
      <p>Core questions from every interview track plus the interview cheat sheets. Answers stay hidden until you open them in the interactive bank, and drill mode schedules the ones you miss for review. Each question links to the cheat sheet with the full answer.</p>
${groups}
      <p>Back to <a href="/interview-prep">interview prep</a>.</p>
    `,
    },
    {
      path: '/interview-prep/drill',
      title: 'Interview Drill',
      description: 'Drill data engineering interview questions one at a time with self-rating and spaced repetition.',
      content: `
      <h1>Interview drill</h1>
      <p>Answer in your head (or out loud), reveal, then rate yourself honestly. Due reviews come first, then new questions. Drill mode runs in your browser and needs JavaScript; the questions are listed in the <a href="/interview-prep/questions">question bank</a>.</p>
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

/** Static topic pages: 59, indexable, question anchors + rail. */
export function buildPracticeTopicPages() {
  const pages = [];
  for (const slug of PRACTICE_SLUGS) {
    const meta = readJson('src', 'data', 'practice', slug, 'metadata.json');
    const topics = readJson('src', 'data', 'practice', slug, 'topics.json');
    const questions = readJson('src', 'data', 'practice', slug, 'questions.json');
    for (const topic of topics) {
      const items = questions.filter((q) => q.topicSlug === topic.slug);
      const list = items.map((q) => `        <li id="q-${escapeHtml(q.slug)}"><strong>${escapeHtml(q.stem)}</strong><br>${escapeHtml(String(q.explanation || '').replace(/\*\*/g, ''))}</li>`).join('\n');
      pages.push({
        path: `/practice/${slug}/topics/${topic.slug}`,
        title: `${topic.name} - ${meta.shortTitle} Study Guide`,
        description: `${topic.description || topic.name} — practice questions with explanations for the ${meta.title}.`,
          content: `
      <h1>${escapeHtml(topic.name)}</h1>
      <p>${escapeHtml(topic.description || '')}</p>
      <p>Part of the <a href="/practice/${slug}">${escapeHtml(meta.shortTitle)} practice test</a>. Attempt these in the interactive quiz for scoring; explanations are shown here for study.</p>
${relatedListHtml(topicRelated(topic))}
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


/** Static question pages: every practice question, indexable (gate lifted). */
export function buildPracticeQuestionPages() {
  const pages = [];
  for (const slug of PRACTICE_SLUGS) {
    const meta = readJson('src', 'data', 'practice', slug, 'metadata.json');
    const topics = readJson('src', 'data', 'practice', slug, 'topics.json');
    const questions = readJson('src', 'data', 'practice', slug, 'questions.json');
    const topicName = (ts) => (topics.find((t) => t.slug === ts) || {}).name || ts;
    for (const q of questions) {
      if (!q.slug) continue;
      const options = (q.options || []).map((o) => {
        const text = typeof o === 'string' ? o : (o.text || o.label || '');
        const id = typeof o === 'string' ? '' : (o.id || '');
        const correct = (q.correctIds || []).includes(id);
        return `        <li>${escapeHtml(text)}${correct ? ' <strong>(correct)</strong>' : ''}</li>`;
      }).join('\n');
      pages.push({
        path: `/practice/${slug}/q/${q.slug}`,
        // Unique per question (slug-derived); the old topic-only title was
        // shared by up to 35 pages (494 duplicate-title URLs, 23 Dec audit).
        title: practiceQuestionTitle(meta, q),
        description: `${String(q.stem || '').replace(/\s+/g, ' ').slice(0, 150)} — ${meta.shortTitle} practice question with answer and explanation.`,
        content: `
      <h1>${escapeHtml(practiceQuestionTitle(meta, q))}</h1>
      <p>${escapeHtml(q.stem || '')}</p>
      <ol>
${options}
      </ol>
      <h2>Explanation</h2>
      <p>${escapeHtml(String(q.explanation || '').replace(/\*\*/g, ''))}</p>
      <p>Topic: <a href="/practice/${slug}/topics/${q.topicSlug}">${escapeHtml(topicName(q.topicSlug))}</a> · <a href="/practice/${slug}">${escapeHtml(meta.shortTitle)} practice test</a> · <a href="/practice/${slug}/mock-exam">timed mock exam</a></p>
    `,
      });
    }
  }
  return pages;
}

export function buildCommunityPages() {
  return [...buildMockExamPages(), ...buildPracticeTopicPages(), ...buildPracticeQuestionPages(), ...buildRoadmapPages(), ...buildInterviewPages(), ...buildInterviewTrackPages(), ...buildEstimatorPages()];
}
