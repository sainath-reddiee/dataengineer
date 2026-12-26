// scripts/lib/wpSeedMock.mjs — offline WordPress API mock for the
// headless interaction harnesses. Without prerendered HTML (e.g. the
// vite prerenderer cannot launch in this sandbox: libXtst) the SPA
// shell fetches the article from app.dataengineerhub.blog/wp-json,
// which the harnesses block for determinism. Answer those requests
// from the committed seed snapshot (src/data/wp-seed) instead, so the
// exact production article payload renders client-side, offline.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const seedDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'data', 'wp-seed',
);
let cache = null;
function loadSeed() {
  if (cache) return cache;
  const posts = [];
  for (const file of fs.readdirSync(seedDir).sort()) {
    if (!/^posts-\d+\.json$/.test(file)) continue;
    const data = JSON.parse(fs.readFileSync(path.join(seedDir, file), 'utf8'));
    posts.push(...(Array.isArray(data) ? data : data.posts || []));
  }
  const read = (name) => {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(seedDir, name), 'utf8'));
      return Array.isArray(data) ? data : data.categories || data.tags || data.items || [];
    } catch { return []; }
  };
  cache = { posts, categories: read('categories.json'), tags: read('tags.json') };
  return cache;
}

// Returns true when the request was answered (wp-json), false otherwise.
export function answerWpRequest(req) {
  const url = req.url();
  if (!url.includes('/wp-json/')) return false;
  const { posts, categories, tags } = loadSeed();
  const u = new URL(url);
  let body = [];
  if (/\/posts\/\d+\/related/.test(u.pathname)) {
    body = [];
  } else if (/\/posts\/?$/.test(u.pathname)) {
    const slug = u.searchParams.get('slug');
    if (slug) body = posts.filter((p) => p.slug === slug);
    else {
      const perPage = Math.min(Number(u.searchParams.get('per_page') || 10), 100);
      const page = Math.max(Number(u.searchParams.get('page') || 1), 1);
      body = posts.slice((page - 1) * perPage, page * perPage);
    }
  } else if (/\/categories\/?$/.test(u.pathname)) body = categories;
  else if (/\/tags\/?$/.test(u.pathname)) body = tags;
  else if (/\/media\//.test(u.pathname)) body = {};
  else body = [];
  if (req.method() === 'OPTIONS') {
    // Mirror dehub_send_cors_headers() in functions.php (methods,
    // allowed/exposed headers, max-age) so a preflight that passes
    // here would also pass against production — e.g. the newsletter
    // POST with Content-Type: application/json. The one deliberate
    // divergence is Allow-Origin: production echoes an allowlisted
    // origin, while the harness serves from 127.0.0.1 on a random
    // port (never allowlisted), so the offline mock answers '*'.
    req.respond({
      status: 204,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, POST, OPTIONS, PUT, PATCH, DELETE',
        'access-control-allow-headers': 'Authorization, Content-Type, X-WP-Nonce, X-Requested-With, Cache-Control, Pragma',
        'access-control-max-age': '86400',
        'access-control-expose-headers': 'X-WP-Total, X-WP-TotalPages',
      },
      body: '',
    }).catch(() => {});
    return true;
  }
  req.respond({
    status: 200,
    contentType: 'application/json',
    headers: {
      'access-control-allow-origin': '*',
      'access-control-expose-headers': 'x-wp-total, x-wp-totalpages',
      'x-wp-total': String(posts.length),
      'x-wp-totalpages': '1',
    },
    body: JSON.stringify(body),
  }).catch(() => {});
  return true;
}
