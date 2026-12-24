#!/usr/bin/env node
/**
 * Inventory-discipline audit (Beat DataLane, 24 Dec 2026).
 * Read-only. Owner rule: every public page indexable except admin/internal —
 * this audit NEVER recommends bulk noindex; it reports cannibalisation
 * clusters and thin/duplicate surfaces for owner-gated consolidation, and
 * hard-fails only on objective defects (duplicate sitemap URLs, missing
 * trailing slash, admin/internal in sitemap, priority/changefreq noise,
 * sitemap-index children missing on disk, llms.txt total != sitemap total).
 * Usage: node scripts/auditInventory.mjs [--json]
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = (f) => readFileSync(join(root, 'public', f), 'utf8');
const locsOf = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

const indexXml = pub('sitemap-index.xml');
const children = locsOf(indexXml).map((u) => u.split('/').pop());
const errors = [];
const sections = {};
const all = [];
for (const child of children) {
  if (!existsSync(join(root, 'public', child))) { errors.push(`sitemap-index child missing: ${child}`); continue; }
  const xml = pub(child);
  const locs = locsOf(xml);
  const lastmods = [...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
  const bulk = Object.entries(lastmods.reduce((a, d) => ((a[d] = (a[d] || 0) + 1), a), {}))
    .sort((a, b) => b[1] - a[1])[0];
  sections[child] = { urls: locs.length, withLastmod: lastmods.length, topLastmod: bulk || null };
  if (/<priority>|<changefreq>/.test(xml)) errors.push(`${child}: priority/changefreq present (ignored by Google, pure noise)`);
  all.push(...locs);
}
const seen = new Set(); const dups = [];
for (const u of all) { if (seen.has(u)) dups.push(u); seen.add(u); }
if (dups.length) errors.push(`duplicate sitemap URLs: ${dups.slice(0, 10).join(', ')}`);
const noSlash = all.filter((u) => !u.endsWith('/'));
if (noSlash.length) errors.push(`non-trailing-slash sitemap URLs: ${noSlash.slice(0, 10).join(', ')}`);
const internal = all.filter((u) => /\/(admin|debug|api|sponsors\/dashboard)(\/|$)/.test(new URL(u).pathname));
if (internal.length) errors.push(`admin/internal URLs in sitemap: ${internal.join(', ')}`);

const llms = pub('llms.txt');
const llmsTotal = Number((llms.match(/\(([\d,]+) indexable pages total/) || [])[1]?.replace(/,/g, ''));
if (llmsTotal && llmsTotal !== all.length) errors.push(`llms.txt total ${llmsTotal} != sitemap total ${all.length}`);

// Cannibalisation signal 1: identical final slug in >=2 sections.
const bySlug = {};
for (const u of all) {
  const parts = new URL(u).pathname.split('/').filter(Boolean);
  if (parts.length >= 2) (bySlug[parts.at(-1)] ||= []).push(new URL(u).pathname);
}
const sameSlug = Object.entries(bySlug).filter(([, v]) => v.length > 1);

// Cannibalisation signal 2: known tag synonym pairs both live (owner-gated merge, never auto-redirect).
const tagSet = new Set(all.map((u) => new URL(u).pathname).filter((p) => p.startsWith('/tag/')));
const SYNONYMS = [['agent', 'agents'], ['cdc', 'change-data-capture'], ['cortex', 'cortex-ai'],
  ['data-engineering', 'data-engineering-2'], ['elt', 'etl'], ['lineage', 'column-lineage'],
  ['cost-optimisation', 'optimization'], ['soda', 'sodacl']];
const liveSynonyms = SYNONYMS.filter(([a, b]) => tagSet.has(`/tag/${a}/`) && tagSet.has(`/tag/${b}/`));

// Search-index coverage (classified gap, not an error: tags/categories/core are not search docs).
let search = null;
try {
  const idx = JSON.parse(readFileSync(join(root, 'src/data/siteSearchIndex.json'), 'utf8'));
  search = { docs: idx.docs.length, counts: idx.counts };
} catch { /* optional */ }

const report = {
  totalSitemapUrls: all.length, sections, llmsTotal: llmsTotal || null,
  sameSlugClusters: sameSlug.length, sameSlugSample: sameSlug.slice(0, 15),
  liveTagSynonymPairs: liveSynonyms, search, errors,
};
if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`Sitemap URLs: ${all.length} across ${children.length} children`);
  for (const [k, v] of Object.entries(sections)) console.log(`  ${k}: ${v.urls} (lastmod ${v.withLastmod}${v.topLastmod ? `, top ${v.topLastmod[0]} x${v.topLastmod[1]}` : ''})`);
  console.log(`llms.txt total: ${llmsTotal} ${llmsTotal === all.length ? '✓ matches' : '✗ MISMATCH'}`);
  console.log(`Same-slug cross-section clusters: ${sameSlug.length} (review, do not auto-merge)`);
  console.log(`Live tag synonym pairs: ${liveSynonyms.map((p) => p.join(' / ')).join('; ') || 'none'}`);
  if (search) console.log(`Search docs: ${search.docs} (gap vs sitemap = tags/categories/core minus mock-exam shells, by design)`);
  console.log(errors.length ? `ERRORS:\n- ${errors.join('\n- ')}` : 'No objective inventory defects.');
}
process.exit(errors.length ? 1 : 0);
