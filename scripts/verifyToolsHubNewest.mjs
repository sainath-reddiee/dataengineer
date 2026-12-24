// Flat-newest guard (24 Dec 2026): "See what's new" (sort=newest)
// must render ONE complete newest-first list across all domains —
// not domain sections sorted within themselves. Root cause was
// isDefaultView ignoring sort. Behaviour is proven at the pure
// logic layer (filterState sorters/predicate + real catalog);
// rendered proof is the on-screen check. SSG hub stays the grouped
// complete index by design (query params are client state).
// Exit 1 on any failure.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { isGroupedDefaultView, sortToolsBy } from '../src/lib/filterState.js';
import { routedTools } from '../src/data/toolsCatalog.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf-8');
let pass = 0, fail = 0;
const check = (name, ok) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); };

const noFacets = { domain: [], platform: [], purpose: [], in: [], out: [], stage: [] };

// Predicate: only the true default is grouped
check('default useful grouped', isGroupedDefaultView({ selected: noFacets, query: '', sort: 'useful' }));
check('newest alone flat', !isGroupedDefaultView({ selected: noFacets, query: '', sort: 'newest' }));
check('az alone flat', !isGroupedDefaultView({ selected: noFacets, query: '', sort: 'az' }));
check('newest+stage flat', !isGroupedDefaultView({ selected: { ...noFacets, stage: ['ingest'] }, query: '', sort: 'newest' }));
check('newest+search flat', !isGroupedDefaultView({ selected: noFacets, query: 'cron', sort: 'newest' }));
check('useful+facet flat', !isGroupedDefaultView({ selected: { ...noFacets, domain: ['sql'] }, query: '', sort: 'useful' }));

// Real catalog: complete, descending, undated last, interleaved domains
const tools = routedTools();
const newest = sortToolsBy(tools, 'newest');
check('newest complete (no cap/exclusion)', newest.length === tools.length &&
  new Set(newest.map((t) => t.slug)).size === tools.length);
let descending = true, undatedLast = true, seenUndated = false;
for (let i = 0; i < newest.length; i++) {
  if (!newest[i].addedAt) seenUndated = true;
  else if (seenUndated) undatedLast = false;
  if (i > 0) {
    const prev = newest[i - 1], cur = newest[i];
    if (String(prev.addedAt || '') < String(cur.addedAt || '')) descending = false;
    if (prev.addedAt && prev.addedAt === cur.addedAt && prev.title.localeCompare(cur.title) > 0) descending = false;
  }
}
check('newest dates descending, title tie-break', descending);
check('undated tools last', undatedLast);
const domainSeq = newest.map((t) => t.domain);
check('domains interleaved (not grouped)',
  domainSeq.some((d, i) => i > 0 && d !== domainSeq[i - 1] && domainSeq.slice(0, i).includes(d)));

// Synthetic fixture: exact order across domains, undated last
const fixture = [
  { slug: 'b-old', title: 'Beta old', domain: 'sql', addedAt: '2026-12-19' },
  { slug: 'a-new', title: 'Alpha new', domain: 'cost', addedAt: '2026-12-20' },
  { slug: 'c-undated', title: 'Gamma core', domain: 'sql' },
  { slug: 'd-new', title: 'Delta new', domain: 'sql', addedAt: '2026-12-20' },
];
check('fixture order exact',
  sortToolsBy(fixture, 'newest').map((t) => t.slug).join(',') === 'a-new,d-new,b-old,c-undated');

// Source wiring: hub uses predicate + pure sorters, flat branch uncapped
const hub = read('src/pages/ToolsHubPage.jsx');
check('hub grouped predicate wired', hub.includes('isGroupedDefaultView({ selected, query, sort })'));
check('hub sorters from filterState', hub.includes('TOOL_SORTERS') && hub.includes("from '@/lib/filterState'"));
check('flat branch maps visibleTools uncapped',
  /aria-label=\{sort === 'newest'/.test(hub) && !hub.includes('visibleTools.slice(0, SECTION_CARD_LIMIT)'));
check('newest heading present', hub.includes('Newest first'));
check('added date on newest cards', hub.includes('showAddedDate') && hub.includes('Added {formatToolDayDate(tool.addedAt)}'));
check('see whats new href intact', hub.includes('to="/tools/?sort=newest#tools-results"'));

console.log(`\nverifyToolsHubNewest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
