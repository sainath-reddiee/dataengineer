// Runtime static JSON (Hostinger exit Phase 1, workstream 10/12).
// Build-generated from the canonical seed (never live WP) into
// public/data/runtime/. Records keep the WordPress REST shape so
// wordpressApi.transformPost and every caller keep working unchanged;
// only the transport changes (same-origin static files vs wp-json).
// Guards fail the build loudly; floors import from sitemapFloors.js.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GUIDES_FLOOR } from './lib/sitemapFloors.js';
import { EXCLUDED_ARTICLE_SLUGS } from '../src/data/excludedSlugs.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const seedDir = path.join(root, 'src/data/wp-seed');
const outDir = path.join(root, 'public/data/runtime');
const tmpDir = path.join(root, '.runtime-data.tmp');
const bakDir = path.join(root, '.runtime-data.bak');

const fail = (msg) => { throw new Error(`runtime-data: ${msg}`); };
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

// --- Load seed -------------------------------------------------------------
const chunks = fs.readdirSync(seedDir).filter((f) => /^posts-\d+\.json$/.test(f))
  .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
if (!chunks.length) fail('no seed chunks found');
const seedPosts = chunks.flatMap((f) => readJson(path.join(seedDir, f)).posts || []);
const categories = readJson(path.join(seedDir, 'categories.json')).categories || [];
const tags = readJson(path.join(seedDir, 'tags.json')).tags || [];
const freeze = readJson(path.join(root, 'src/data/archiveTaxonomy.json'));
const archiveCats = new Set(freeze.categoryArchives);
const archiveTags = new Set(freeze.tagArchives);
if (archiveCats.size !== 13 || archiveTags.size !== 74) {
  fail(`archive freeze drifted: ${archiveCats.size} categories / ${archiveTags.size} tags (expected 13/74)`);
}

const excluded = new Set(EXCLUDED_ARTICLE_SLUGS);
const posts = seedPosts.filter((p) => p.status === 'publish' && !excluded.has(p.slug));
if (posts.length !== GUIDES_FLOOR) {
  fail(`guide count ${posts.length} != floor ${GUIDES_FLOOR} (seed ${seedPosts.length}, excluded present ${seedPosts.length - posts.length})`);
}

// --- Guards ----------------------------------------------------------------
const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const seenSlugs = new Set();
const seenIds = new Set();
for (const p of posts) {
  if (!slugRe.test(p.slug || '')) fail(`unsafe slug: ${p.slug}`);
  const lower = p.slug.toLowerCase();
  if (seenSlugs.has(lower)) fail(`duplicate slug: ${p.slug}`);
  seenSlugs.add(lower);
  if (seenIds.has(String(p.id))) fail(`duplicate id: ${p.id}`);
  seenIds.add(String(p.id));
  if (!p.title?.rendered) fail(`missing title: ${p.slug}`);
  if (!p.date) fail(`missing date: ${p.slug}`);
  if (!p.content?.rendered || p.content.rendered.length < 500) fail(`thin/missing content: ${p.slug}`);
}
const catById = new Map(categories.map((c) => [Number(c.id), c]));
const tagById = new Map(tags.map((t) => [Number(t.id), t]));
if (categories.length !== 16) fail(`category terms ${categories.length} != 16`);
for (const p of posts) {
  for (const id of p.categories || []) if (!catById.has(Number(id))) fail(`unknown category id ${id} on ${p.slug}`);
  for (const id of p.tags || []) if (!tagById.has(Number(id))) fail(`unknown tag id ${id} on ${p.slug}`);
}

// Deep PII scan over everything emitted: no email-shaped keys or values.
const emailRe = /[^\s@]+@[^\s@]+\.[^\s@]+/;
function assertNoPii(value, where) {
  if (Array.isArray(value)) return value.forEach((v, i) => assertNoPii(v, `${where}[${i}]`));
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (/email/i.test(k)) fail(`PII key ${k} at ${where}`);
      assertNoPii(v, `${where}.${k}`);
    }
  } else if (typeof value === 'string' && emailRe.test(value) && !value.includes('mailto:')) {
    // Article bodies may legitimately contain contact emails in prose;
    // only structured contributor/author records are scanned (callers).
    fail(`PII value at ${where}`);
  }
}

// --- Records ---------------------------------------------------------------
const OWNER = { id: 1, name: 'Sainath Reddy', slug: 'sainath-reddy', description: '', avatar_urls: {} };
const sorted = [...posts].sort((a, b) =>
  String(b.date).localeCompare(String(a.date)) || a.slug.localeCompare(b.slug));

function embeddedTerms(p) {
  const cats = (p.categories || []).map((id) => catById.get(Number(id)))
    .filter(Boolean).map((c) => ({ id: c.id, name: c.name, slug: c.slug, taxonomy: 'category' }));
  const tgs = (p.tags || []).map((id) => tagById.get(Number(id)))
    .filter(Boolean).map((t) => ({ id: t.id, name: t.name, slug: t.slug, taxonomy: 'post_tag' }));
  return [cats, tgs];
}
function authorEmbed(p) {
  const a = p._embedded?.author?.[0];
  if (a?.name) return a;
  if (p.guest_author_details?.name) {
    return { id: p.guest_author_details.id, name: p.guest_author_details.name, slug: p.guest_author_details.slug || '', description: p.guest_author_details.description || '', avatar_urls: {} };
  }
  return OWNER;
}
function record(p, { full }) {
  const [cats, tgs] = embeddedTerms(p);
  const rec = {
    id: p.id, slug: p.slug, date: p.date, modified: p.modified || p.date,
    status: 'publish', type: 'post',
    link: p.link || `https://dataengineerhub.blog/articles/${p.slug}/`,
    title: p.title, excerpt: p.excerpt || { rendered: '' },
    author: p.author ?? 1,
    categories: p.categories || [], tags: p.tags || [],
    featured_media: p.featured_media || 0,
    featured_image_url: p.featured_image_url || '',
    ...(p.guest_author_details ? { guest_author_details: p.guest_author_details } : {}),
    ...(p.meta ? { meta: p.meta } : {}),
    _embedded: {
      author: [authorEmbed(p)],
      'wp:term': [cats, tgs],
      ...(p._embedded?.['wp:featuredmedia']?.[0]?.source_url ? {
        'wp:featuredmedia': [{
          source_url: p._embedded['wp:featuredmedia'][0].source_url,
          media_details: p._embedded['wp:featuredmedia'][0].media_details || {},
        }],
      } : {}),
    },
  };
  if (full) rec.content = p.content;
  return rec;
}

// Related: shared tags x2 + shared category, recency then slug tiebreak.
function relatedSlugs(p) {
  const pTags = new Set((p.tags || []).map(Number));
  const pCats = new Set((p.categories || []).map(Number));
  return sorted
    .filter((q) => q.slug !== p.slug)
    .map((q) => ({
      slug: q.slug, date: q.date,
      score: (q.tags || []).filter((t) => pTags.has(Number(t))).length * 2
        + (q.categories || []).filter((c) => pCats.has(Number(c))).length,
    }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || String(b.date).localeCompare(String(a.date)) || a.slug.localeCompare(b.slug))
    .slice(0, 6).map((r) => r.slug);
}

const index = sorted.map((p) => ({ ...record(p, { full: false }), related: relatedSlugs(p) }));
const fullBySlug = new Map(sorted.map((p) => [p.slug, { ...record(p, { full: true }), related: relatedSlugs(p) }]));

// Taxonomy: archives only in categories/tags files, counts from the 316.
// Full term dictionary rides along for slug->id resolution of metadata tags.
function termFile(terms, archiveSet, key) {
  const counts = new Map();
  for (const p of posts) for (const id of p[key] || []) counts.set(Number(id), (counts.get(Number(id)) || 0) + 1);
  const all = terms.map((t) => ({
    id: t.id, name: t.name, slug: t.slug, description: t.description || '',
    count: counts.get(Number(t.id)) || 0, archive: archiveSet.has(String(t.slug).toLowerCase()),
  }));
  return { archives: all.filter((t) => t.archive), all };
}
const catFile = termFile(categories, archiveCats, 'categories');
const tagFile = termFile(tags, archiveTags, 'tags');
if (catFile.archives.length !== 13) fail(`category archives ${catFile.archives.length} != 13`);
if (tagFile.archives.length !== 74) fail(`tag archives ${tagFile.archives.length} != 74`);

// Contributors: owner + seed guest authors, allowlist projection only.
// Live WP directory has more guests (export owed, B2) — pages keep WP
// until that export lands; this file serves adapter getUsers fallback.
const guests = new Map();
for (const p of posts) {
  const g = p.guest_author_details;
  if (g?.slug && !guests.has(g.slug)) {
    guests.set(g.slug, {
      id: g.id || `guest_${g.slug}`, name: g.name, slug: g.slug,
      description: g.description || '', url: g.url || '',
      avatar_urls: { 24: '', 48: '', 96: '' },
      meta: { linkedin_url: g.linkedin || '', twitter_url: g.twitter || '', github_url: g.github || '', job_title: g.job_title || 'Guest Author', author_avatar_url: '' },
      is_guest: true,
    });
  }
}
const contributors = [
  { ...OWNER, url: 'https://dataengineerhub.blog', avatar_urls: { 24: '', 48: '', 96: '' },
    meta: { linkedin_url: '', twitter_url: '', github_url: '', job_title: 'Data Engineer', author_avatar_url: '' }, is_wp_user: true },
  ...guests.values(),
];
assertNoPii(contributors, 'contributors');
assertNoPii(index.map((r) => r._embedded.author), 'authors');

const contentHash = crypto.createHash('sha256')
  .update(JSON.stringify([...fullBySlug.values()])).digest('hex');
const manifest = {
  schemaVersion: 1, contentHash,
  counts: { posts: posts.length, categoryArchives: 13, tagArchives: 74, contributors: contributors.length },
};

// --- Atomic emit (tmp outside public/, backup swap) ------------------------
fs.rmSync(tmpDir, { recursive: true, force: true });
fs.mkdirSync(path.join(tmpDir, 'posts'), { recursive: true });
const write = (rel, data) => fs.writeFileSync(path.join(tmpDir, rel), JSON.stringify(data));
write('manifest.json', manifest);
write('posts-index.json', index);
write('categories.json', catFile);
write('tags.json', tagFile);
write('contributors.json', contributors);
for (const [slug, rec] of fullBySlug) write(`posts/${slug}.json`, rec);

fs.rmSync(bakDir, { recursive: true, force: true });
if (fs.existsSync(outDir)) fs.renameSync(outDir, bakDir);
try {
  fs.mkdirSync(path.dirname(outDir), { recursive: true });
  fs.renameSync(tmpDir, outDir);
} catch (err) {
  if (fs.existsSync(bakDir) && !fs.existsSync(outDir)) fs.renameSync(bakDir, outDir);
  throw err;
}
fs.rmSync(bakDir, { recursive: true, force: true });
console.log(`✅ runtime-data: ${posts.length} posts, 13 category + 74 tag archives, ${contributors.length} contributors, hash ${contentHash.slice(0, 12)}`);
