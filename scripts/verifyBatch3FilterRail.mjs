#!/usr/bin/env node
/**
 * verifyBatch3FilterRail.mjs — Filter Rail batch 3 reconciled (Tools +
 * Cheatsheets on the shared Batch 2 rail).
 *
 * Run after applying batch3, from the repo root:
 *   node scripts/verifyBatch3FilterRail.mjs
 * Also runs standalone inside sections-revamp/batch3/files (catalog parity
 * checks skip with a warning when the catalogs are not adjacent).
 *
 * Asserts: facet coverage (120 tools / 75 sheets), every facet value is in
 * its vocabulary, AND-across/OR-within matching, input→output lookup,
 * command-level cheatsheet search, printable facet stays unclaimed,
 * featured de-duplication helpers, and no debug tallies / duplicate
 * featured surfaces left in the hub pages.
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const imp = (rel) => import(pathToFileURL(join(root, rel)).href);

let failures = 0;
const check = (label, condition) => {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${label}`);
  if (!condition) failures += 1;
};

const { TOOL_FACETS, TOOL_FACET_VOCAB } = await imp('src/data/toolFacets.js');
const { CHEATSHEET_FACETS, CHEATSHEET_FACET_VOCAB } = await imp('src/data/cheatsheetFacets.js');
const {
  parseListParam, matchesFacets, searchItems, excludeSlugs, visibleOptions,
} = await imp('src/lib/filterState.js');

const toolSlugs = Object.keys(TOOL_FACETS);
const sheetSlugs = Object.keys(CHEATSHEET_FACETS);
check(`tools facet coverage = 120 (got ${toolSlugs.length})`, toolSlugs.length === 120);
check(`cheatsheets facet coverage = 75 (got ${sheetSlugs.length})`, sheetSlugs.length === 75);

const vocabValues = (vocab) => new Set(vocab.map((o) => o.value));
const toolPlatforms = vocabValues(TOOL_FACET_VOCAB.platform);
const toolPurposes = vocabValues(TOOL_FACET_VOCAB.purpose);
const toolInputs = vocabValues(TOOL_FACET_VOCAB.input);
const toolOutputs = vocabValues(TOOL_FACET_VOCAB.output);
check('every tool has domain+platform+purpose+input+output in vocab', toolSlugs.every((slug) => {
  const f = TOOL_FACETS[slug];
  return f.domain && f.platforms.length > 0 && f.platforms.every((v) => toolPlatforms.has(v)) &&
    toolPurposes.has(f.purpose) &&
    f.inputTypes.length > 0 && f.inputTypes.every((v) => toolInputs.has(v)) &&
    f.outputTypes.length > 0 && f.outputTypes.every((v) => toolOutputs.has(v));
}));
check('blank-domain tools resolved (quality / regex-time)',
  TOOL_FACETS['naming-convention-linter']?.domain === 'quality' &&
  TOOL_FACETS['uuid-ulid-generator']?.domain === 'regex-time');

const sheetPlatforms = vocabValues(CHEATSHEET_FACET_VOCAB.platform);
const sheetTopics = vocabValues(CHEATSHEET_FACET_VOCAB.topic);
check('every sheet has platform+topic+level+searchTerms in vocab', sheetSlugs.every((slug) => {
  const f = CHEATSHEET_FACETS[slug];
  return f.platforms.length > 0 && f.platforms.every((v) => sheetPlatforms.has(v)) &&
    f.topics.length > 0 && f.topics.every((v) => sheetTopics.has(v)) &&
    ['Beginner', 'Intermediate', 'Advanced'].includes(f.level) &&
    f.searchTerms.length > 0;
}));
check('printable claimed by nobody until print-CSS QA (facet stays hidden)',
  sheetSlugs.every((slug) => CHEATSHEET_FACETS[slug].printable !== true));

// Matching semantics on synthetic items shaped like the hub getters.
const getters = {
  platform: (t) => TOOL_FACETS[t.slug].platforms,
  purpose: (t) => [TOOL_FACETS[t.slug].purpose],
  in: (t) => TOOL_FACETS[t.slug].inputTypes,
  out: (t) => TOOL_FACETS[t.slug].outputTypes,
  domain: (t) => [TOOL_FACETS[t.slug].domain],
};
const items = toolSlugs.map((slug) => ({ slug }));
const snowflakeCost = items.filter((t) =>
  matchesFacets(t, { platform: ['snowflake'], purpose: ['estimate-cost'] }, getters));
check(`platform=snowflake AND purpose=estimate-cost matches (${snowflakeCost.length})`,
  snowflakeCost.length > 0 &&
  snowflakeCost.every((t) => TOOL_FACETS[t.slug].platforms.includes('snowflake')));
const orWithin = items.filter((t) =>
  matchesFacets(t, { platform: ['snowflake', 'dbt'] }, getters));
const snowOnly = items.filter((t) => matchesFacets(t, { platform: ['snowflake'] }, getters));
check('OR within a facet widens results', orWithin.length > snowOnly.length);
const csvToSql = items.filter((t) =>
  matchesFacets(t, { in: ['paste-csv'], out: ['sql'] }, getters));
check(`input=paste-csv AND output=sql finds csv-to-sql (${csvToSql.map((t) => t.slug).join(',')})`,
  csvToSql.some((t) => t.slug === 'csv-to-sql'));

// Command-level cheatsheet search: QUALIFY / MERGE must find Snowflake SQL.
const sheetItems = sheetSlugs.map((slug) => ({ slug, title: slug }));
const sheetFields = (s) => ({
  title: s.title,
  phrases: CHEATSHEET_FACETS[s.slug].searchTerms,
  corpus: CHEATSHEET_FACETS[s.slug].searchTerms.join(' ').toLowerCase(),
});
for (const term of ['QUALIFY', 'MERGE']) {
  const hits = searchItems(sheetItems, term, sheetFields);
  check(`search "${term}" finds snowflake-sql`, hits.some((s) => s.slug === 'snowflake-sql'));
}

// URL parsing drops unknown values; visible options derive from the set.
check('parseListParam drops unknown values',
  parseListParam(new URLSearchParams('platform=snowflake,bogus'), 'platform', toolPlatforms)
    .join(',') === 'snowflake');
const gatedVisible = ['snowflake-sql', 'sql-window-functions', 'dbt-commands',
  'airflow-essentials', 'python-for-data-engineers', 'databricks', 'data-modeling'];
const gatedPlatformOptions = visibleOptions(
  CHEATSHEET_FACET_VOCAB.platform,
  gatedVisible.map((slug) => ({ slug })),
  (s) => CHEATSHEET_FACETS[s.slug].platforms
);
check(`gated platform options derive from visible set only (${gatedPlatformOptions.map((o) => o.value).join(',')})`,
  gatedPlatformOptions.every((o) =>
    gatedVisible.some((slug) => CHEATSHEET_FACETS[slug].platforms.includes(o.value))));

// De-duplication helper.
check('excludeSlugs removes featured slugs from default listing',
  excludeSlugs(items, new Set(['snowflake-cost-calculator'])).length === items.length - 1);

// Hub page source guards: duplicate surfaces and debug tallies stay dead.
const toolsPage = readFileSync(join(root, 'src/pages/ToolsHubPage.jsx'), 'utf8');
const sheetsPage = readFileSync(join(root, 'src/pages/CheatSheetHubPage.jsx'), 'utf8');
for (const [name, source, banned] of [
  ['ToolsHubPage', toolsPage, ['FlagshipCard', 'New on the shelf', 'domainCounts', 'Showing', 'Load all {']],
  ['CheatSheetHubPage', sheetsPage, ['categoryCounts', 'sheetsByCategory', 'cheat sheets across']],
]) {
  for (const needle of banned) {
    check(`${name} has no "${needle}"`, !source.includes(needle));
  }
}
check('ToolsHubPage excludes most-used from default sections',
  toolsPage.includes('excludeSlugs(visibleTools, mostUsedSlugs)'));
check('CheatSheetHubPage picks are threshold-gated + excluded from list',
  sheetsPage.includes('RAIL_THRESHOLD') && sheetsPage.includes('excludeSlugs(filteredSheets, pickSlugs)'));
// Reconciliation guards: hubs use the shared Batch 2 rail API, not the
// Batch 3 fork (facets/selected/ActiveChips). The shared rail must keep
// the Batch 1/2 exports and the opt-in collapsible/scrollable extension.
for (const [name, source] of [['ToolsHubPage', toolsPage], ['CheatSheetHubPage', sheetsPage]]) {
  check(`${name} uses shared rail API (groups/activeChips/ActiveFilterChips)`,
    source.includes('groups={railGroups}') && source.includes('activeChips={railChips}') &&
    source.includes('ActiveFilterChips') && !source.includes('ActiveChips'));
}
const railPath = join(root, 'src/components/hybrid/FilterRail.jsx');
if (existsSync(railPath)) {
  const rail = readFileSync(railPath, 'utf8');
  check('shared FilterRail keeps Batch 1/2 API (groups/activeChips/sort/children/ActiveFilterChips)',
    rail.includes('export function ActiveFilterChips') && rail.includes('activeChips') &&
    rail.includes('sort') && rail.includes('children'));
  check('shared FilterRail has opt-in defaultOpen + scrollable (Batch 3 needs)',
    rail.includes('defaultOpen') && rail.includes('scrollable'));
  const barrelPath = join(root, 'src/components/hybrid/index.jsx');
  if (existsSync(barrelPath)) {
    const barrel = readFileSync(barrelPath, 'utf8');
    check('hybrid barrel exports FilterRail exactly once (no duplicate export)',
      (barrel.match(/as FilterRail/g) || []).length === 1 && !barrel.includes('ActiveChips'));
  }
  const ssgPath = join(root, 'scripts/generateStaticPagesIncremental.js');
  if (existsSync(ssgPath)) {
    const ssg = readFileSync(ssgPath, 'utf8');
    const version = Number((ssg.match(/PSEO_TEMPLATE_VERSION = (\d+)/) || [])[1]);
    check(`PSEO_TEMPLATE_VERSION bumped past Batch 2's 8 (got ${version})`, version > 8);
    check('static tools/cheatsheets parity present (facet anchors + labels)',
      ssg.includes('/tools/?domain=') && ssg.includes('CHEATSHEET_FACETS'));
  }
} else {
  console.log('SKIP  shared-rail guards (run inside repo after applying batch3-reconciled)');
}

check('exactly one DarkNewsletterBlock per hub',
  (toolsPage.match(/<DarkNewsletterBlock/g) || []).length === 1 &&
  (sheetsPage.match(/<DarkNewsletterBlock/g) || []).length === 1);

// Catalog parity when run inside the repo.
const catalogPath = join(root, 'src/data/toolsCatalog.js');
if (existsSync(catalogPath)) {
  const { routedTools } = await imp('src/data/toolsCatalog.js');
  const routed = routedTools().map((t) => t.slug);
  check(`facet slugs == routed catalog slugs (${routed.length})`,
    routed.length === toolSlugs.length && routed.every((slug) => TOOL_FACETS[slug]));
  const { cheatsheets } = await imp('src/data/cheatsheetData.js');
  check(`facet slugs == cheatsheet data slugs (${cheatsheets.length})`,
    cheatsheets.length === sheetSlugs.length &&
    cheatsheets.every((s) => CHEATSHEET_FACETS[s.slug]));
} else {
  console.log('SKIP  catalog parity (run inside repo after applying batch3)');
}

console.log(failures === 0 ? '\nAll batch3 checks passed.' : `\n${failures} check(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
