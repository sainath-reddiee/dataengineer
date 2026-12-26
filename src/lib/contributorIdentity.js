import { isSpamGuestUrl } from '../utils/guestLinkPolicy.js';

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
export const OWNER_ROLE = 'Data engineer · Founder, DataEngineer Hub';
export const OWNER_PROFILE_PATH = '/about/';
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

// ── Author card (clean card, strip removed owner 23 Dec) single source ──────────────────
// React AuthorBioCard and the SSG static block both render from this model
// with the .author-card* classes in src/index.css, so the two surfaces can
// never drift into different boxes again.
export const OWNER_CARD_ROLE_LINE = 'Founder & Data Engineer';

export function ownerCardBio(year = new Date().getFullYear()) {
  const yoe = Math.max(5, year - 2021);
  return `${yoe}+ years on Snowflake, dbt and Airflow in production. Guides written up from real pipelines, incidents and cost surprises.`;
}

function safeCardUrl(value) {
  if (typeof value !== 'string') return null;
  const url = value.trim();
  return /^https?:\/\/[^\s]+$/i.test(url) ? url : null;
}

// Normalised author-card model. Owner links are fixed (About / Weekly /
// All articles — no GitHub, removed sitewide); guests get only their own
// links, never the owner's photo, About or LinkedIn.
export function authorCardModel(author = {}) {
  if (!author || !author.name) return null;
  const isOwner = isBlogOwner(author);
  const displayName = isOwner ? OWNER_DISPLAY_NAME : author.name;
  const nameParts = displayName.split(' ').filter(Boolean);
  const initials = (nameParts[0][0] + (nameParts.length > 1 ? nameParts[nameParts.length - 1][0] : '')).toUpperCase();

  if (isOwner) {
    return {
      isOwner,
      displayName,
      initials,
      avatarUrl: author.avatarUrl || OWNER_AVATAR_URL,
      roleLine: OWNER_CARD_ROLE_LINE,
      bio: ownerCardBio(),
      links: [
        { label: 'About Sainath', href: OWNER_PROFILE_PATH, arrow: true },
        { label: 'Data Stack Weekly', href: '/weekly' },
        { label: 'All articles', href: '/articles' },
      ],
    };
  }

  const role = (author.role || '').trim();
  const roleLine = role && !/^guest (author|contributor)$/i.test(role)
    ? `Guest author · ${role}`
    : 'Guest author';
  const twitterRaw = (author.twitter || '').trim();
  const twitterUrl = /^@?[A-Za-z0-9_]{1,30}$/.test(twitterRaw)
    ? `https://twitter.com/${twitterRaw.replace('@', '')}`
    : safeCardUrl(twitterRaw);
  const links = [];
  if (author.slug) links.push({ label: 'All contributors', href: '/contributors/' });
  // Guest outbound links: spam destinations are stripped entirely
  // (guestLinkPolicy); survivors render nofollow in both surfaces.
  const websiteUrl = safeCardUrl(author.website);
  if (websiteUrl && !isSpamGuestUrl(websiteUrl)) links.push({ label: 'Website', href: websiteUrl, external: true });
  const linkedinUrl = safeCardUrl(author.linkedin);
  if (linkedinUrl && !isSpamGuestUrl(linkedinUrl)) links.push({ label: 'LinkedIn', href: linkedinUrl, external: true });
  const githubUrl = safeCardUrl(author.github);
  if (githubUrl && !isSpamGuestUrl(githubUrl)) links.push({ label: 'GitHub', href: githubUrl, external: true });
  if (twitterUrl && !isSpamGuestUrl(twitterUrl)) links.push({ label: 'X', href: twitterUrl, external: true });
  links.push({ label: 'Get in touch', href: '/contact' });

  return {
    isOwner,
    displayName,
    initials,
    avatarUrl: author.avatarUrl || '',
    roleLine,
    bio: (author.bio || '').trim(),
    links,
  };
}
