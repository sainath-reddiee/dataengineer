#!/usr/bin/env node
/**
 * verifyConceptsAtlas — guards the Production Atlas public-UI rules.
 *
 * Fails when:
 *  - a node resolves to the hub itself, a non-slash-terminated href, or a
 *    kind outside article / primer / glossary / essay / tool;
 *  - two nodes share a primary destination (the shared production essay
 *    fallback is reported as a warning, not a failure);
 *  - a node has no hook, or a group has no chapter meta/diagram;
 *  - component sources contain visible counts/tallies, dates or status
 *    labels (the essay slug itself is the one allowed exception).
 *
 * Usage (from repo root):  node scripts/verifyConceptsAtlas.mjs
 * Override data path:      CONCEPTS_JSON=/path/concepts.json node scripts/verifyConceptsAtlas.mjs
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ESSAY_URL, GROUP_META, HOOKS, resolveNode,
} from '../src/components/concepts/atlasData.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataPath = process.env.CONCEPTS_JSON || join(root, 'src/data/concepts.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));

const errors = [];
const warnings = [];
const KINDS = new Set(['article', 'primer', 'glossary', 'essay', 'tool']);
const primaries = new Map();

for (const group of data.groups) {
  if (!GROUP_META[group]) errors.push(`group has no chapter meta: ${group}`);
  else if (!GROUP_META[group].diagram) errors.push(`group has no diagram: ${group}`);
}

for (const node of data.nodes) {
  if (!HOOKS[node.slug]) errors.push(`node has no hook: ${node.slug}`);
  const { primary, secondary } = resolveNode(node, data.primers);
  if (primary.url === '/concepts/') errors.push(`node links to the hub itself: ${node.slug}`);
  if (!primary.url.startsWith('/') || !primary.url.endsWith('/')) {
    errors.push(`node href is not a clean path: ${node.slug} -> ${primary.url}`);
  }
  if (!KINDS.has(primary.kind)) errors.push(`node kind not allowed: ${node.slug} -> ${primary.kind}`);
  for (const s of secondary) {
    if (s.url === primary.url) errors.push(`secondary duplicates primary: ${node.slug}`);
    if (!s.url.endsWith('/')) errors.push(`secondary href not clean: ${node.slug} -> ${s.url}`);
  }
  if (!primaries.has(primary.url)) primaries.set(primary.url, []);
  primaries.get(primary.url).push(node.slug);
}

for (const [url, slugs] of primaries) {
  if (slugs.length < 2) continue;
  const msg = `shared primary ${url}: ${slugs.join(', ')}`;
  if (url === ESSAY_URL) warnings.push(`${msg} (essay fallback — flip when dedicated articles land)`);
  else errors.push(msg);
}

/* Visible-copy scan: strip comments and the essay slug, then ban tallies. */
const BANNED = [
  [/\barticles?\s+live\b/i, 'status label "article live"'],
  [/\bprimer\s+live\b/i, 'status label "primer live"'],
  [/\bglossary\s+only\b/i, 'status label "glossary only"'],
  [/\bcoming\b/i, 'coming/status copy'],
  [/\bcoverage\b/i, 'coverage tally'],
  [/(^|[\s>“"'])\d+\s*\/\s*\d+\b/, 'fraction tally (e.g. n/n; Tailwind opacity like rust-500/10 excluded)'],
  [/\b\d+\s+(concepts|articles|groups|stages|nodes|primers)\b/i, 'count tally'],
  [/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}\b/, 'visible date'],
  [/\bupdated\s+\d/i, 'visible updated date'],
];
const SOURCES = [
  'src/components/concepts/ProductionAtlas.jsx',
  'src/components/concepts/AtlasDiagrams.jsx',
  'src/components/concepts/atlasData.js',
  'src/pages/ConceptsPage.jsx',
];
for (const rel of SOURCES) {
  const file = join(root, rel);
  if (!existsSync(file)) { errors.push(`missing source: ${rel}`); continue; }
  const src = readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .split(ESSAY_URL).join('/articles/production-essay/');
  for (const [pattern, label] of BANNED) {
    const hit = src.match(pattern);
    if (hit) errors.push(`${rel}: banned ${label} — "${hit[0]}"`);
  }
}

/* Rendered-card parity: featured card must replace, not duplicate, its
   grid card (102-cards-for-101 defect, 30 Dec 2026). */
const atlasSrc = readFileSync(join(root, 'src/components/concepts/ProductionAtlas.jsx'), 'utf8');
if (!/gridRows[\s\S]{0,200}n\.slug !== featured\.slug/.test(atlasSrc)) {
  errors.push('ProductionAtlas: featured concept not excluded from grid (duplicate card)');
}
if (!atlasSrc.includes('{gridRows.map((n) =>')) {
  errors.push('ProductionAtlas: grid does not render gridRows (duplicate card risk)');
}
const slugs = new Set(data.nodes.map((n) => n.slug));
if (slugs.size !== data.nodes.length) errors.push('concepts.json: duplicate node slug');

for (const w of warnings) console.warn(`WARN  ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`FAIL  ${e}`);
  console.error(`\n${errors.length} error(s).`);
  process.exit(1);
}
console.log(`OK    every node resolves cleanly; no counts, dates or status labels in Atlas UI sources.`);
