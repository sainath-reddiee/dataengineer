// Shared identity for the blog owner vs guest contributors.
// Sainath Reddy is WordPress user 1; job_title is often empty on that profile,
// so the directory must not fall back to "Guest Contributor".

const OWNER_NAMES = new Set([
  'sainath reddy',
  'sainath',
  'sainath reddy pogaku',
  'dataengineer hub',
  'data engineer hub',
]);

const OWNER_SLUGS = new Set([
  'psainath123gmail-com',
  'sainath-reddy',
  'sainath',
  'dataengineerhub',
]);

export const OWNER_DISPLAY_NAME = 'Sainath Reddy';
export const OWNER_BADGE_LABEL = 'Founder & Data Engineer';
export const OWNER_ROLE = 'Data Engineer at Anblicks';
export const OWNER_PROFILE_PATH = '/about';
// Canonical owner photo — same Gravatar asset as /about/. Seed/WP author
// embeds carry empty avatar_urls, so article bylines must fall back to this
// for the owner only (never for guests). Full SHA-256 hash; the SSG bio
// block previously used a truncated 32-char hash that did not resolve to
// his photo.
export const OWNER_AVATAR_URL =
  'https://secure.gravatar.com/avatar/344a01fa4bf69414fd1de0aee6e1fce9d00a2400bdf76d73f895120142dbd47a?s=256&d=mm&r=g';

function normalizeName(value = '') {
  return String(value).toLowerCase().replace(/\s+/g, ' ').trim();
}

export function isBlogOwner(person = {}) {
  const id = person.id;
  if (id === 1 || id === '1') return true;

  const name = normalizeName(person.name);
  if (OWNER_NAMES.has(name)) return true;
  if (name.includes('sainath') && name.includes('reddy')) return true;

  const slug = normalizeName(person.slug);
  if (OWNER_SLUGS.has(slug)) return true;

  return false;
}

export function contributorRole(person = {}, fallback = 'Guest Contributor') {
  if (isBlogOwner(person)) return OWNER_ROLE;
  const titled = person.role
    || person.meta?.job_title
    || person.job_title
    || '';
  return titled.trim() || fallback;
}
