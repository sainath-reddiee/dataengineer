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

export function mergeSeedOnlyPosts(wpPosts) {
  const list = Array.isArray(wpPosts) ? [...wpPosts] : [];
  const have = new Set(list.map((p) => p.slug));
  const added = loadSeedOnlyPosts().filter((p) => !have.has(p.slug));
  if (added.length) console.log(`🌱 Seed-merge: +${added.length} seed-only article(s) not yet in WordPress`);
  return [...list, ...added].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}
