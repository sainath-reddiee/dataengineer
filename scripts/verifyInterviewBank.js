#!/usr/bin/env node
// Interview bank and drill: questions come from published cheat-sheet Q&A or
// approved owner entries, ids are unique and stable, links resolve, the drill
// queue orders reviews correctly, and the pages are wired and held out.
//
//   node scripts/verifyInterviewBank.js                 (part of test:community)
//   node scripts/verifyInterviewBank.js --min-approved=N   owner-written floor
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cheatsheets } from '../src/data/cheatsheetData.js';
import { buildBank, buildDrillQueue, filterBank, questionId, srsStatus, STACKS, validateOwnerQuestions } from '../src/lib/interview/bank.js';
import { loadKnownRoutes, resolveInternalHref } from './lib/knownRoutes.js';
import { buildInterviewHubPage, buildInterviewPages, buildInterviewTrackPages, loadInterviewTracks } from './lib/communityPages.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const owner = JSON.parse(fs.readFileSync(path.join(root, 'src/data/interview/questions.json'), 'utf8'));
let failed = 0;
const check = (ok, msg) => {
  if (!ok) {
    console.error(`❌ ${msg}`);
    failed += 1;
  }
};

for (const problem of validateOwnerQuestions(owner)) check(false, `questions.json: ${problem}`);

const tracks = loadInterviewTracks();
const bank = buildBank(cheatsheets, owner, tracks);
const ids = bank.map((q) => q.id);
check(bank.length >= 100, `bank has questions (${bank.length})`);
check(new Set(ids).size === ids.length, 'question ids are unique');
check(bank.every((q) => STACKS.some((s) => s.id === q.stack)), 'every question has a known stack');
check(bank.every((q) => q.question && q.answer), 'every question has an answer');
check(!bank.some((q) => owner.questions.some((o) => o.id === q.id && o.status !== 'approved')), 'draft owner questions stay out of the bank');

// Every cheat-sheet question in the bank still exists verbatim in its sheet.
const routes = loadKnownRoutes();
for (const q of bank.filter((x) => x.sheetSlug)) {
  const sheet = cheatsheets.find((s) => s.slug === q.sheetSlug);
  const exists = sheet?.sections?.some((sec) => sec.type === 'qna' && sec.items.some((it) => questionId(sheet.slug, it.question) === q.id));
  check(exists, `${q.id} resolves to a Q&A item in ${q.sheetSlug}`);
  const link = resolveInternalHref(q.source, routes);
  check(link.ok, `${q.id}: source ${q.source} (${link.reason})`);
}

// Filters and drill order.
check(filterBank(bank, { stack: 'sql' }).every((q) => q.stack === 'sql'), 'stack filter');
check(filterBank(bank, { q: 'micro-partition' }).length > 0, 'search finds matching questions');
const now = Date.parse('2026-10-17T12:00:00Z');
const [a, b, c, d] = bank;
const srs = {
  [a.id]: { dueAt: '2026-10-20T00:00:00Z' }, // learning
  [b.id]: { dueAt: '2026-10-15T00:00:00Z' }, // overdue
  [c.id]: { dueAt: '2026-10-16T00:00:00Z' }, // due
};
const queue = buildDrillQueue([a, b, c, d], srs, { now });
check(queue[0] === b && queue[1] === c && queue[2] === d && queue.length === 3, 'drill: most overdue first, then due, then new; learning held back');
check(buildDrillQueue([a, b, c, d], srs, { now, includeLearning: true }).at(-1) === a, 'drill all: learning questions come last');
check(srsStatus(undefined, now) === 'new' && srsStatus(srs[b.id], now) === 'due' && srsStatus(srs[a.id], now) === 'learning', 'review status chips');

// Wiring.
const app = fs.readFileSync(path.join(root, 'src/App.jsx'), 'utf8');
check(app.includes("lazy(() => import('./pages/InterviewQuestionBankPage'))") && app.includes("lazy(() => import('./pages/InterviewDrillPage'))"), 'bank and drill routes are lazy-loaded');
check(app.includes('path="interview-prep/questions"') && app.includes('path="interview-prep/drill"'), 'bank and drill routes are registered');
check(app.includes('path="interview-prep/:trackSlug"'), 'track route is registered');
const pages = buildInterviewPages(bank);
check(!pages.find((p) => p.path === '/interview-prep/drill')?.noindex, 'drill page is indexable (gate lifted 23 Dec 2026)');
// WS4 P0-6 (24 Dec 2026): say-first answers ARE in crawlable HTML now,
// one <details> per question; Keep-going collapsed to <=1 per stack.
check((pages[0].content.match(/<details[ >]/g) || []).length === bank.length,
  'static bank page carries a say-first answer per question');
check((pages[0].content.match(/Keep going:/g) || []).length <= 10,
  'static bank Keep-going blocks collapsed per stack');
check(pages[0].title.includes(String(bank.length)), 'bank title states the question count');
const drillWords = pages[1].content.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
check(drillWords > 300, `drill SSG is a real landing page (${drillWords} words, WS4 P0-4 enrich)`);
check(!fs.readFileSync(path.join(root, 'src/pages/InterviewDrillPage.jsx'), 'utf8').includes('noindex={true}'), 'drill page renders indexable');
check(!fs.readFileSync(path.join(root, 'src/hooks/useInterviewDrill.js'), 'utf8').includes('addAttempt('), 'drills never write practice attempts');

// Track system: every track has units/sections, unit links + drill links
// resolve, static track pages exist, hub links every track.
const trackPages = buildInterviewTrackPages(tracks);
check(tracks.length >= 3, `interview tracks present (${tracks.length})`);
check(trackPages.length === tracks.length, 'static page per track');
let unitLinks = 0;
for (const track of tracks) {
  const units = (track.blocks || []).flatMap((b) => b.units);
  check(units.length + (track.scenarios || []).length + (track.sections || []).length > 0, `${track.track} has content`);
  check(!!track.checked, `${track.track} freshness/checked line in crawlable text`);
  for (const sc of track.scenarios || []) check(!!sc.sayFirst, `${sc.id} scenario say-first`);
  for (const u of units) {
    check(!!(u.sayFirst && u.sixty && u.wrongAnswer && u.trap && (u.followUps || []).length >= 2), `${u.id} unit complete (say-first/60s/wrong/trap/follow-ups)`);
    check(!!u.trapAnswer, `${u.id} trap follow-up answered`);
    check(!/Strong answer:/.test(u.trap), `${u.id} trap question carries no inline answer`);
    check(!!u.proofKind, `${u.id} proof labelled (${u.proofKind || 'missing'})`);
    if (track.voice && track.voice !== 'production') check(!!u.voiceTag, `${u.id} per-unit lab/decision tag`);
    if (u.drill) check(['on-topic', 'related'].includes(u.drill.relevance), `${u.id} drill relevance gated`);
    if (u.drill?.relevance === 'related') check(u.drill.label.startsWith('Related drill (different topic):'), `${u.id} related drill labelled honestly`);
    for (const l of [...(u.links || []), ...(u.drill ? [u.drill] : [])]) {
      unitLinks += 1;
      const link = resolveInternalHref(l.href, routes);
      check(link.ok, `${u.id} links ${l.href} (${link.reason})`);
    }
  }
  for (const sc of track.scenarios || []) for (const l of sc.links || []) {
    unitLinks += 1;
    const link = resolveInternalHref(l.href, routes);
    check(link.ok, `${sc.id} links ${l.href} (${link.reason})`);
  }
  for (const sec of track.sections || []) for (const l of sec.links || []) {
    unitLinks += 1;
    const link = resolveInternalHref(l.href, routes);
    check(link.ok, `india/${sec.id} links ${l.href} (${link.reason})`);
  }
}
const hub = fs.readFileSync(path.join(root, 'src/pages/InterviewPrepHubPage.jsx'), 'utf8');
check(hub.includes('TRACKS_DATA'), 'hub renders track chooser from registry');
const hubHrefs = new Set([...hub.matchAll(/\b(?:to|href)="(\/[^"]*)"/g)].map((m) => m[1]));
for (const href of hubHrefs) {
  const link = resolveInternalHref(href, routes);
  check(link.ok, `/interview-prep links ${href} (${link.reason})`);
}

// AC3 shell parity: identical .ac-* markup, neutral Start state, full text
// in <details>, no example progress or Continue claims in static HTML.
const shellPages = [buildInterviewHubPage(tracks), ...trackPages, ...pages];
for (const shell of shellPages) {
  check(shell.content.includes('ac-hero') && shell.content.includes('ac-mast'), `${shell.path} shell carries AC3 ink cover + masthead`);
  check(!/example progress|Continue track|Continue: Unit|of \d+ done/.test(shell.content), `${shell.path} shell shows neutral Start state, never example progress`);
  check(!/width:(?!0%)/.test(shell.content), `${shell.path} shell ticks are hollow`);
}
for (const track of tracks) {
  const shell = trackPages.find((x) => x.path === `/interview-prep/${track.track}`);
  const units = (track.blocks || []).flatMap((b) => b.units);
  for (const u of units) {
    check(shell.content.includes(`id="${u.id}"`), `${track.track} shell keeps unit anchor ${u.id}`);
    check(shell.content.includes('Say this first'), `${track.track} shell labels say-first`);
  }
  const details = (shell.content.match(/<details/g) || []).length;
  check(details >= Math.max(0, units.length - 3), `${track.track} shell disclosure rows (${details} details for ${units.length} units)`);
}
check(buildInterviewHubPage(tracks).content.includes('ac-resume'), 'hub shell carries Start ledger');

// Practice topic -> interview unit mapping (73 topics): every topic maps to
// >=1 real unit anchor; adjacent mappings (fabric/gcp, no dedicated track)
// must be labelled as such.
{
  const anchors = new Set();
  for (const track of tracks) {
    for (const u of (track.blocks || []).flatMap((b) => b.units)) anchors.add(`${track.track}#${u.id}`);
    for (const sc of track.scenarios || []) anchors.add(`${track.track}#${sc.id}`);
  }
  let topicCount = 0;
  const practiceDir = path.join(root, 'src/data/practice');
  for (const dir of fs.readdirSync(practiceDir)) {
    const topicsPath = path.join(practiceDir, dir, 'topics.json');
    if (!fs.existsSync(topicsPath)) continue;
    for (const t of JSON.parse(fs.readFileSync(topicsPath, 'utf8'))) {
      topicCount += 1;
      check((t.interviewUnits || []).length >= 1, `${dir}/${t.slug} maps to an interview unit`);
      for (const iu of t.interviewUnits || []) {
        check(anchors.has(`${iu.track}#${iu.unitAnchor}`), `${dir}/${t.slug} -> ${iu.track}#${iu.unitAnchor} resolves`);
        if (iu.adjacent) check(!!iu.note, `${dir}/${t.slug} adjacent mapping labelled`);
      }
    }
  }
  check(topicCount === 73, `practice topics counted (${topicCount}/73)`);
  const onTopic = tracks.flatMap((t) => (t.blocks || []).flatMap((b) => b.units)).filter((u) => u.drill?.relevance === 'on-topic').length;
  console.log(`ℹ️ Drill relevance: ${onTopic} on-topic of ${tracks.flatMap((t) => (t.blocks || []).flatMap((b) => b.units)).length} units (rest related-labelled or no drill by design)`);
}

const minApproved = Number((process.argv.find((x) => x.startsWith('--min-approved=')) || '').split('=')[1] || 0);
const approvedOwner = owner.questions.filter((q) => q.status === 'approved').length;
check(approvedOwner >= minApproved, `at least ${minApproved} approved owner-written questions (found ${approvedOwner})`);

if (failed) {
  console.error(`\n❌ ${failed} interview bank check(s) failed`);
  process.exit(1);
}
const perStack = STACKS.map((s) => `${s.label} ${bank.filter((q) => q.stack === s.id).length}`).join(', ');
console.log(`✅ Interview bank: ${bank.length} questions (${perStack}), ${tracks.length} tracks, ${unitLinks} unit links, drill order, wiring, ${hubHrefs.size} hub links`);
