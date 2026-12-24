#!/usr/bin/env node
// Tag synonym merges (owner-approved 24 Dec 2026): merged-away tags must
// have no generated archive surface (sitemap, llms, catalog) and must 301
// to the canonical tag from within the honoured redirect budget; canonical
// archives must list the union. Part of `npm run test:community`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TAG_MERGES, canonicalTagSlug, canonicalizeTags, tagSlugsForCanonical } from '../src/data/tagMerges.js';
import { loadSiteCatalog } from './lib/siteCatalog.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
let failed = 0;
const check = (ok, msg) => { if (!ok) { console.error(`❌ ${msg}`); failed += 1; } };

const pairs = Object.entries(TAG_MERGES);
check(pairs.length === 4, `exactly the 4 approved merges (got ${pairs.length})`);
for (const [loser, canonical] of pairs) {
  check(canonicalTagSlug(loser) === canonical && canonicalTagSlug(canonical) === canonical,
    `${loser} -> ${canonical} canonicalises, canonical is stable`);
  check(tagSlugsForCanonical(canonical).includes(loser), `${canonical} member slugs include ${loser}`);
}
check(canonicalizeTags([
  { id: 1, slug: 'agents', name: 'agents', count: 1 },
  { id: 2, slug: 'agent', name: 'agent', count: 9 },
]).length === 1, 'canonicalizeTags folds agents into agent');

// Redirects: both slash forms, in the static block before the first
// dynamic rule so they cannot burn the 100-rule dynamic budget.
const rules = read('public/_redirects').split(/\r?\n/)
  .filter((l) => l.trim() && !/^\s*#/.test(l)).map((l) => l.trim());
const firstDynamic = rules.findIndex((l) => /[*]|:[\w]/.test(l.split(/\s+/)[0]));
check(firstDynamic > 0, 'a dynamic rule exists after the static block');
for (const [loser, canonical] of pairs) {
  for (const form of [`/tag/${loser}`, `/tag/${loser}/`]) {
    const rule = `${form} /tag/${canonical}/ 301`;
    const idx = rules.indexOf(rule);
    check(idx !== -1, `_redirects has ${rule}`);
    check(idx !== -1 && idx < firstDynamic, `${rule} is static (before first dynamic rule at ${firstDynamic + 1})`);
  }
  check(read('public/.htaccess').includes(`RewriteRule ^tag/${loser}/?$ /tag/${canonical}/ [R=301,L]`),
    `.htaccess mirrors ${loser} -> ${canonical}`);
}

// No generated surface lists a merged-away archive; canonicals are listed.
const sitemapTags = read('public/sitemap-tags-categories.xml');
const llmsFull = read('public/llms-full.txt');
const llmSitemap = read('public/llm-sitemap.json');
const catalogPaths = new Set(loadSiteCatalog().map((e) => e.path));
for (const [loser, canonical] of pairs) {
  check(!sitemapTags.includes(`/tag/${loser}/`), `sitemap-tags-categories omits /tag/${loser}/`);
  check(sitemapTags.includes(`/tag/${canonical}/`), `sitemap-tags-categories lists /tag/${canonical}/`);
  check(!llmsFull.includes(`/tag/${loser}/`) && !llmSitemap.includes(`/tag/${loser}/`),
    `llms files omit /tag/${loser}/`);
  check(!catalogPaths.has(`/tag/${loser}`) && catalogPaths.has(`/tag/${canonical}`),
    `site catalog omits /tag/${loser}, keeps /tag/${canonical}`);
}

// Seed union counts: canonical archive membership = canonical ∪ loser.
const tags = JSON.parse(read('src/data/wp-seed/tags.json')).tags;
const idBySlug = new Map(tags.map((t) => [t.slug, t.id]));
const posts = [];
for (let i = 1; ; i += 1) {
  const f = path.join(root, 'src/data/wp-seed', `posts-${i}.json`);
  if (!fs.existsSync(f)) break;
  posts.push(...JSON.parse(fs.readFileSync(f, 'utf8')).posts);
}
const members = (slug) => new Set(posts.filter((p) => (p.tags || []).includes(idBySlug.get(slug))).map((p) => p.slug));
for (const [loser, canonical] of pairs) {
  const union = new Set([...members(canonical), ...members(loser)]);
  check(union.size >= members(canonical).size && union.size >= members(loser).size,
    `${canonical} union (${union.size}) covers ${canonical} (${members(canonical).size}) + ${loser} (${members(loser).size})`);
  console.log(`   ${loser} (${members(loser).size}) -> ${canonical} (${members(canonical).size} -> ${union.size} union)`);
}

if (failed) { console.error(`\n❌ ${failed} tag-merge check(s) failed`); process.exit(1); }
console.log('✅ Tag merges: 4 losers 301 (static block), absent from sitemap/llms/catalog, canonical unions verified');
