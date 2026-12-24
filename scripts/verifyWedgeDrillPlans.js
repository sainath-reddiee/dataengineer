// Verifies the time-boxed wedge drill entry (30/60-min plans + start-here
// order on Snowflake/dbt/SQL/Airflow): minute maths sums exactly, every
// referenced unit exists, drill sets are exact and resolvable, practice
// slugs exist, and React + SSG + hub + drill page all carry the wiring.
// Run: node scripts/verifyWedgeDrillPlans.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WEDGE_TRACKS, buildTimeBoxPlans, isWedgeTrack } from '../src/lib/interview/wedgePlans.js';
import { buildInterviewHubPage, buildInterviewTrackPages, loadInterviewTracks } from './lib/communityPages.js';
import { buildDrillQueue } from '../src/lib/interview/bank.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
const problems = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); };

check(JSON.stringify(WEDGE_TRACKS) === JSON.stringify(['snowflake', 'dbt', 'sql', 'airflow']),
  `wedge set drifted: ${WEDGE_TRACKS}`);
check(!isWedgeTrack('python') && !isWedgeTrack('india'), 'non-wedge track claimed as wedge');

const tracks = loadInterviewTracks();
const practiceSlugs = new Set(fs.readdirSync(path.join(root, 'src/data/practice'), { withFileTypes: true })
  .filter((d) => d.isDirectory()).map((d) => d.name));

for (const id of WEDGE_TRACKS) {
  const track = tracks.find((t) => t.track === id);
  check(!!track, `${id}: track missing`);
  if (!track) continue;
  const unitIds = new Set((track.blocks || []).flatMap((b) => b.units.map((u) => u.id)));
  const registry = read('src/data/interview/tracks/index.js');
  const block = registry.split(`\n  ${id}: {`)[1]?.split('\n  },')[0] || '';
  const practice = [...block.matchAll(/slug: '([^']+)', label: '([^']+)'/g)]
    .map((m) => ({ slug: m[1], label: m[2] }));
  check(practice.length > 0, `${id}: no practice wired in TRACK_META`);
  const { order, plans } = buildTimeBoxPlans(track, practice);

  // Start-here: complete, unique, breadth-first (first N cover every block).
  check(order.length === unitIds.size, `${id}: order ${order.length} != units ${unitIds.size}`);
  check(new Set(order.map((u) => u.id)).size === order.length, `${id}: duplicate in order`);
  const firstBlocks = new Set(order.slice(0, track.blocks.length).map((u) => u.blockId));
  check(firstBlocks.size === track.blocks.length,
    `${id}: first ${track.blocks.length} start-here units cover ${firstBlocks.size}/${track.blocks.length} blocks`);

  check(plans.map((p) => p.minutes).join(',') === '30,60', `${id}: plan minutes ${plans.map((p) => p.minutes)}`);
  for (const plan of plans) {
    let cursor = 0;
    for (const seg of plan.segments) {
      check(seg.from === cursor && seg.to > seg.from,
        `${id} ${plan.minutes}min: segment "${seg.title}" ${seg.from}-${seg.to}, expected from ${cursor}`);
      cursor = seg.to;
      for (const uid of seg.unitIds) check(unitIds.has(uid), `${id}: plan references missing unit ${uid}`);
      check(new Set(seg.unitIds).size === seg.unitIds.length, `${id}: duplicate unit in "${seg.title}"`);
      for (const link of seg.links) {
        if (link.href.includes('/drill?')) {
          const units = new URLSearchParams(link.href.split('?')[1]).get('units')?.split(',') || [];
          check(units.length > 0 && units.every((u) => unitIds.has(u)),
            `${id}: drill set unresolvable: ${link.href}`);
          check(JSON.stringify(units) === JSON.stringify(seg.unitIds),
            `${id}: drill set != segment units in "${seg.title}"`);
        }
        if (link.href.startsWith('/practice/')) {
          check(practiceSlugs.has(link.href.replace('/practice/', '')),
            `${id}: practice slug missing: ${link.href}`);
        }
      }
    }
    check(cursor === plan.minutes, `${id} ${plan.minutes}min: segments sum to ${cursor}`);
  }
}

// SSG parity: wedge track pages carry the section + exact drill sets;
// non-wedge pages must not.
const pages = buildInterviewTrackPages(tracks);
for (const page of pages) {
  const id = page.path.replace('/interview-prep/', '');
  const has = page.content.includes('id="timebox"');
  check(has === isWedgeTrack(id), `SSG ${page.path}: timebox presence ${has}, wedge ${isWedgeTrack(id)}`);
  if (isWedgeTrack(id)) {
    check(page.content.includes('Only have 30 or 60 minutes?'), `SSG ${page.path}: heading missing`);
    check(page.content.includes('30-minute triage') && page.content.includes('60-minute working session'),
      `SSG ${page.path}: plan labels missing`);
    check(/drill\?stack=[^"]*(?:&|&amp;)units=[^"]*(?:&|&amp;)all=1/.test(page.content), `SSG ${page.path}: exact drill set missing`);
    check(page.content.includes('Not started in this browser'), `SSG ${page.path}: neutral state missing`);
    check(page.content.includes('Finish on practice questions'), `SSG ${page.path}: 60-min practice finish missing`);
    check(!/of 8 start-here units done/.test(page.content), `SSG ${page.path}: claims progress it cannot know`);
  }
}
const hub = buildInterviewHubPage(tracks);
for (const id of WEDGE_TRACKS) {
  check(hub.content.includes(`/interview-prep/${id}/#timebox`), `SSG hub: no 30/60 link for ${id}`);
}

// React + drill wiring (source-level, same style as other verifiers).
const trackPage = read('src/pages/InterviewTrackPage.jsx');
check(trackPage.includes('<TimeBoxPlans') && trackPage.includes('isWedgeTrack(track.track)'),
  'React track page: TimeBoxPlans not wired behind wedge gate');
const hubPage = read('src/pages/InterviewPrepHubPage.jsx');
check(hubPage.includes('#timebox') && hubPage.includes('isWedgeTrack'), 'React hub: 30/60 link missing');
const drillPage = read('src/pages/InterviewDrillPage.jsx');
check(drillPage.includes("params.get('units')") && drillPage.includes("params.get('limit')"),
  'Drill page: units/limit params not handled');
check(drillPage.includes('preserveOrder: !!exactSet') && drillPage.includes('units: exactSet'),
  'Drill page: exact set must preserve order and survive drill-all');
// Behaviour: preserveOrder keeps promised order despite SRS state.
const fake = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
const srs = { a: { reps: 2, dueAt: '2999-01-01' }, b: { reps: 1, dueAt: '2000-01-01' } };
check(buildDrillQueue(fake, srs, { preserveOrder: true, includeLearning: true }).map((i) => i.id).join() === 'a,b,c',
  'buildDrillQueue preserveOrder reshuffled exact set');
const component = read('src/components/interview/TimeBoxPlans.jsx');
check(component.includes('progress.isDone') && !component.includes('localStorage'),
  'TimeBoxPlans must derive progress, not store its own');

if (problems.length) {
  console.error(`verifyWedgeDrillPlans: ${problems.length} problem(s)`);
  for (const p of problems) console.error(` - ${p}`);
  process.exit(1);
}
console.log('verifyWedgeDrillPlans: OK — 4 wedge tracks, 30/60 sums exact, drill sets resolvable, React+SSG+hub wired');
