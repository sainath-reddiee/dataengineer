// WS1 contributors repoint — pure runtime logic (offline pack, 30 Dec 2026).
// Integrator copies these functions into the clone post clone-approval:
//   - canonicalToRuntime / assertContributors  -> scripts/generateRuntimeData.mjs
//   - directoryRows / resolveContributor / postsForContributor / paginate
//     -> src/lib/contributorsRuntime.js (new), used by ContributorsPage +
//        ContributorProfilePage. No WP fetch, no WP fallback anywhere.
// Exported slugs are verbatim identity. Owner real slug is
// psainath123gmail-com (id 1); sainath-reddy/sainath are read aliases only.
export const CONTRIBUTORS_FLOOR = 12;
export const OWNER_ID = '1';
export const OWNER_SLUG_ALIASES = new Set(['psainath123gmail-com', 'sainath-reddy', 'sainath', 'dataengineerhub']);
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const isOwnerRow = (c) => String(c?.id) === OWNER_ID || c?.type === 'owner' || OWNER_SLUG_ALIASES.has(c?.slug);
export const isGuestRow = (c) => !isOwnerRow(c) && (c?.type === 'guest' || c?.is_guest === true || String(c?.id ?? '').startsWith('guest_'));

export function assertContributors(rows, { floor = CONTRIBUTORS_FLOOR, postsIndex = null } = {}) {
  const fail = (m) => { throw new Error(`contributors: ${m}`); };
  if (!Array.isArray(rows)) fail('not an array');
  if (rows.length < floor) fail(`SHRINK ${rows.length} < floor ${floor} — do not repoint`);
  const ids = new Set(), slugs = new Set();
  let owners = 0;
  for (const [i, c] of rows.entries()) {
    if (!c?.name?.trim()) fail(`row ${i}: missing name`);
    if (!SLUG.test(c.slug || '')) fail(`row ${i} (${c.name}): bad/missing slug — never derive from name`);
    if (slugs.has(c.slug)) fail(`duplicate slug ${c.slug}`); slugs.add(c.slug);
    const id = String(c.id ?? ''); if (!id) fail(`${c.slug}: missing id`);
    if (ids.has(id)) fail(`duplicate id ${id}`); ids.add(id);
    if (isOwnerRow(c)) owners += 1;
    const text = JSON.stringify(c);
    if (EMAIL.test(text)) fail(`${c.slug}: email-shaped value (PII)`);
    if (/gravatar\.com/i.test(text)) fail(`${c.slug}: Gravatar URL (email-hash PII) — local avatar or null`);
    if (/wp-json|dehub\/v1/.test(text)) fail(`${c.slug}: WP endpoint leak`);
  }
  if (owners !== 1) fail(`expected exactly 1 owner row, got ${owners}`);
  if (postsIndex) {
    const known = new Set(postsIndex.map((p) => p.slug));
    for (const c of rows) for (const s of c.articleSlugs ?? c.article_slugs ?? [])
      if (!known.has(s)) fail(`${c.slug}: dangling articleSlug ${s} not in posts-index`);
  }
  return rows;
}

// Canonical source (src/data/contributors-source.json, transform v3 output)
// -> WP-shaped runtime rows (existing UI contract, unchanged field access).
export function canonicalToRuntime(doc, { postsIndex = null } = {}) {
  const rows = Array.isArray(doc) ? doc : doc?.contributors;
  assertContributors(rows, { postsIndex });
  return rows.map((c, i) => ({
    id: /^\d+$/.test(String(c.id)) ? Number(c.id) : String(c.id),
    slug: c.slug, name: c.name, description: c.bio || '', url: c.url || '',
    avatar_urls: { 24: c.avatar || '', 48: c.avatar || '', 96: c.avatar || '' },
    meta: {
      linkedin_url: c.socials?.linkedin || '', twitter_url: c.socials?.twitter || '',
      github_url: c.socials?.github || '', job_title: c.jobTitle || '',
      author_avatar_url: c.avatar || '',
    },
    ...(isGuestRow(c) ? { is_guest: true } : { is_wp_user: true }),
    article_slugs: [...new Set(c.articleSlugs || [])],
    sort_order: Number.isInteger(c.sortOrder) ? c.sortOrder : i,
  }));
}

// Article linkage: explicit article_slugs first; else derive from posts-index.
// Guest: guest_author_details id OR slug match. Owner: author=1 rows WITHOUT
// guest_author_details (live WP double-counted guest posts under owner;
// runtime count is therefore lower — parity must state the delta, §0.3).
export function articleSlugsFor(row, postsIndex = []) {
  const explicit = row.article_slugs ?? row.articleSlugs;
  if (Array.isArray(explicit) && explicit.length) return [...new Set(explicit)];
  if (isOwnerRow(row))
    return postsIndex.filter((p) => String(p.author) === OWNER_ID && !p.guest_author_details).map((p) => p.slug);
  return postsIndex
    .filter((p) => p.guest_author_details && (String(p.guest_author_details.id) === String(row.id) || p.guest_author_details.slug === row.slug))
    .map((p) => p.slug);
}

// Directory: owner first, then stored sort_order (snapshot order) — NOT a
// recomputed count sort, which would silently reorder vs live (§0.3).
// postCount is display-only: derived unique article count.
export function directoryRows(runtimeRows, postsIndex = []) {
  assertContributors(runtimeRows, { postsIndex: postsIndex.length ? postsIndex : null });
  return runtimeRows
    .map((u) => ({ ...u, postCount: articleSlugsFor(u, postsIndex).length }))
    .sort((a, b) =>
      Number(isOwnerRow(b)) - Number(isOwnerRow(a)) ||
      (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
      b.postCount - a.postCount ||
      a.slug.localeCompare(b.slug));
}

// Profile resolve: exact exported slug; owner aliases resolve to owner row
// (canonical slug stays psainath123gmail-com). Unknown -> null (404 UI).
export function resolveContributor(runtimeRows, slug) {
  if (!slug) return null;
  const exact = runtimeRows.find((u) => u.slug === slug);
  if (exact) return exact;
  if (OWNER_SLUG_ALIASES.has(slug)) return runtimeRows.find(isOwnerRow) || null;
  return null;
}

// Profile posts from posts-index, in index order (date desc as generated),
// filtered to the contributor's article set. Client pagination replaces
// WP per_page/page + X-WP-Total headers.
export function postsForContributor(row, postsIndex = []) {
  const wanted = new Set(articleSlugsFor(row, postsIndex));
  return postsIndex.filter((p) => wanted.has(p.slug));
}
export function paginate(rows, page = 1, perPage = 12) {
  const totalPosts = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalPosts / perPage));
  const p = Math.min(Math.max(1, page), totalPages);
  return { posts: rows.slice((p - 1) * perPage, p * perPage), totalPosts, totalPages, page: p };
}

// Seed reconciliation (§0.1): join by id, then name, slug last. Exported slug
// wins; every mismatch is a required in-batch seed guest_author_details.slug
// (+ _embedded.author slug) update, listed — never silent.
export function reconcileSeed(exported, seedRows) {
  const report = [];
  for (const s of seedRows) {
    const hit = exported.find((e) => String(e.id) === String(s.id))
      || exported.find((e) => e.name?.toLowerCase() === s.name?.toLowerCase())
      || exported.find((e) => e.slug === s.slug);
    if (!hit) { report.push({ seedSlug: s.slug, status: 'MISSING-IN-EXPORT', action: 'STOP — owner data question' }); continue; }
    report.push(hit.slug === s.slug
      ? { seedSlug: s.slug, exportedSlug: hit.slug, status: 'match' }
      : { seedSlug: s.slug, exportedSlug: hit.slug, status: 'slug-mismatch', action: `update seed guest_author_details.slug + author embed ${s.slug} -> ${hit.slug} in same commit` });
  }
  const seedIds = new Set(seedRows.map((s) => String(s.id)));
  const fresh = exported.filter((e) => !seedIds.has(String(e.id)) && !seedRows.some((s) => s.name?.toLowerCase() === e.name?.toLowerCase()));
  return { report, newInExport: fresh.map((e) => e.slug) };
}
