// Verify runtime static JSON parity (Hostinger exit Phase 1).
// Throws on any mismatch — no console.assert evidence.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GUIDES_FLOOR, TOTAL_FLOOR } from './lib/sitemapFloors.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rt = path.join(root, 'public/data/runtime');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
let checks = 0;
const ok = (cond, msg) => { checks += 1; if (!cond) throw new Error(`runtime-data verify: ${msg}`); };

const manifest = read(path.join(rt, 'manifest.json'));
const index = read(path.join(rt, 'posts-index.json'));
const cats = read(path.join(rt, 'categories.json'));
const tags = read(path.join(rt, 'tags.json'));
const contributors = read(path.join(rt, 'contributors.json'));

ok(manifest.counts.posts === GUIDES_FLOOR, `manifest posts ${manifest.counts.posts} != ${GUIDES_FLOOR}`);
ok(index.length === GUIDES_FLOOR, `index ${index.length} != ${GUIDES_FLOOR}`);
ok(cats.archives.length === 13, `category archives ${cats.archives.length} != 13`);
ok(tags.archives.length === 74, `tag archives ${tags.archives.length} != 74`);
ok(/^[a-f0-9]{64}$/.test(manifest.contentHash), 'contentHash shape');

const slugs = new Set(index.map((r) => r.slug));
ok(slugs.size === index.length, 'duplicate slugs in index');
const files = fs.readdirSync(path.join(rt, 'posts')).filter((f) => f.endsWith('.json'));
ok(files.length === GUIDES_FLOOR, `per-article files ${files.length} != ${GUIDES_FLOOR}`);
for (const f of files) ok(slugs.has(f.replace(/\.json$/, '')), `orphan file ${f}`);
for (const r of index) {
  for (const rel of r.related || []) ok(slugs.has(rel), `related ${rel} unresolved from ${r.slug}`);
  ok(!JSON.stringify(r).includes('wp-json'), `wp-json leak in index record ${r.slug}`);
}
const sample = read(path.join(rt, 'posts', `${index[0].slug}.json`));
ok(sample.content?.rendered?.length > 500, 'sample full content');
ok(!JSON.stringify(contributors).match(/"[^"]*email[^"]*"\s*:/i), 'contributor PII key');
ok(contributors.length >= 12, `contributors ${contributors.length} < 12`);
ok(manifest.counts.contributors === contributors.length, 'manifest contributors drift');
ok(new Set(contributors.map(c=>c.slug)).size === contributors.length, 'dup contributor slug');
ok(contributors.filter(c=>String(c.id)==='1').length === 1, 'exactly one owner');
for (const c of contributors) for (const s of c.article_slugs||[]) ok(slugs.has(s), `dangling ${c.slug} -> ${s}`);
ok(!/gravatar\.com|wp-json|dehub\/v1/.test(JSON.stringify(contributors)), 'contributor PII/WP leak');
ok(!/sainath-reddy/.test(JSON.stringify(contributors)), 'owner alias slug in contributors');

// Parity with articles.json + sitemap articles child.
const catalog = read(path.join(root, 'public/articles.json'));
const catalogSlugs = new Set((catalog.articles || []).map((a) =>
  String(a.url || a.canonical || '').split('/articles/')[1]?.replace(/\//g, '')).filter(Boolean));
if (catalogSlugs.size) {
  ok(catalogSlugs.size === GUIDES_FLOOR, `articles.json ${catalogSlugs.size} != ${GUIDES_FLOOR}`);
  for (const s of slugs) ok(catalogSlugs.has(s), `slug ${s} missing from articles.json`);
}
const sitemap = fs.readFileSync(path.join(root, 'public/sitemap-articles.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
ok(locs.length === GUIDES_FLOOR + 1, `sitemap articles ${locs.length} != ${GUIDES_FLOOR + 1}`);
console.log(`✅ runtime-data verify: ${checks} checks, ${GUIDES_FLOOR} guides, sitemap floor ${TOTAL_FLOOR}`);
