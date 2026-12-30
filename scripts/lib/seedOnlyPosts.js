// Seed-only articles: published from the repo seed before WordPress backfill.
// Posts in src/data/wp-seed/posts-*.json flagged `seed_only: true` are merged
// into every article listing; a WordPress post with the same slug always wins,
// so backfilling the article in WP automatically retires the seed copy.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const seedDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'data', 'wp-seed');

export function loadSeedOnlyPosts() {
  const posts = [];
  if (!fs.existsSync(seedDir)) return posts;
  for (const f of fs.readdirSync(seedDir).filter((x) => /^posts-\d+\.json$/.test(x)).sort()) {
    try {
      const part = JSON.parse(fs.readFileSync(path.join(seedDir, f), 'utf8'));
      for (const post of part.posts || []) if (post.seed_only) posts.push(post);
    } catch { /* seed chunk unreadable — WP data still builds */ }
  }
  return posts;
}

// Seed-canonical mode (Hostinger exit Phase 1, 30 Dec 2026): the committed
// seed (323 records = 187 seed-only + 136 WP-origin) is the source of truth.
// DEHUB_SEED_CANONICAL=1 makes every generator skip WordPress entirely;
// a total WP fetch failure falls back to the full seed, never seed-only.
export function isSeedCanonical() {
  return process.env.DEHUB_SEED_CANONICAL === '1';
}

export function loadAllSeedPosts() {
  const posts = [];
  if (!fs.existsSync(seedDir)) return posts;
  for (const f of fs.readdirSync(seedDir).filter((x) => /^posts-\d+\.json$/.test(x)).sort()) {
    try {
      const part = JSON.parse(fs.readFileSync(path.join(seedDir, f), 'utf8'));
      posts.push(...(part.posts || []));
    } catch { /* unreadable chunk surfaces as inventory-guard floor failure */ }
  }
  return posts.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

export function loadSeedTerms(kind) {
  // Archive taxonomy freeze (profile current-4340, struck 30 Dec 2026):
  // only the 74 tag + 13 category archives in today's sitemap may generate.
  // The other seed tags stay metadata-only, never archive-generating.
  try {
    const terms = JSON.parse(fs.readFileSync(path.join(seedDir, `${kind}.json`), 'utf8'))?.[kind] || [];
    const freeze = JSON.parse(fs.readFileSync(path.join(seedDir, '..', 'archiveTaxonomy.json'), 'utf8'));
    const allow = new Set(kind === 'tags' ? freeze.tagArchives : freeze.categoryArchives);
    return terms.filter((x) => allow.has(String(x.slug || '').toLowerCase()));
  } catch { return []; }
}

export function mergeSeedOnlyPosts(wpPosts) {
  const list = Array.isArray(wpPosts) ? [...wpPosts] : [];
  if (isSeedCanonical() || list.length === 0) {
    const all = loadAllSeedPosts();
    if (all.length) {
      console.log(`🌱 Seed-canonical: ${all.length} seed records (WordPress ${isSeedCanonical() ? 'skipped' : 'unavailable'})`);
      return all;
    }
  }
  const have = new Set(list.map((p) => p.slug));
  const added = loadSeedOnlyPosts().filter((p) => !have.has(p.slug));
  if (added.length) console.log(`🌱 Seed-merge: +${added.length} seed-only article(s) not yet in WordPress`);
  return [...list, ...added].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}
