// Guest-article outbound-link policy (owner, 26 Dec 2026): on guest
// articles, spam links are stripped entirely and every surviving
// external link is nofollow — except first-party stackpile.dev links
// (owner's own tools, exempted 26 Dec 2026, stay follow). Guest
// editorial is unpaid, so links are
// NOT labelled sponsored unless they were already sponsored in the
// source or point at the guest author's own site (commercial
// self-promotion, matching the guest-disclosure chip copy).
// Owner articles and paid announcements are untouched by this module:
// callers gate on the guest flag. Pure functions, no dependencies —
// React (ArticlePage), the SSG generator and the author-card model
// all call this so every surface renders identical links.

const SITE_HOSTS = new Set([
  'dataengineerhub.blog',
  'www.dataengineerhub.blog',
  'app.dataengineerhub.blog',
]);

// First-party hosts exempt from guest nofollow (owner, 26 Dec 2026):
// stackpile.dev companion-tool links on guest articles stay follow.
// Exact host only — guestLinkHost strips www., so www.stackpile.dev
// is covered but subdomains (api.stackpile.dev) and lookalikes
// (stackpile.dev.evil.com) are not. Spam/hidden stripping still
// applies before this exemption is consulted.
const FIRST_PARTY_FOLLOW_HOSTS = new Set(['stackpile.dev']);

/** True when a guest-article outbound link is first-party follow. */
export function isFirstPartyFollowHref(href) {
  return FIRST_PARTY_FOLLOW_HOSTS.has(guestLinkHost(href));
}

// Hosts confirmed as spam on a guest article and stripped on sight.
// proaccess.me: grey-market reseller of discounted/EDU premium
// subscriptions (Gemini/LinkedIn/Adobe/Figma "EDU" accounts), set as a
// guest author's "Website" — unrelated commercial, no data-engineering
// relevance. Verified live 26 Dec 2026.
export const BLOCKED_GUEST_HOSTS = ['proaccess.me'];

// Link shorteners hide the real destination — never allowed in guest
// content (link-farm / undisclosed-affiliate vector).
const SHORTENER_HOSTS = new Set([
  'bit.ly', 'tinyurl.com', 'rb.gy', 'cutt.ly', 'is.gd', 'v.gd',
  'ow.ly', 'shorturl.at', 'rebrand.ly', 'bl.ink', 'trib.al',
]);

// Spam categories refused sitewide (see /advertise/): casino/gambling,
// CBD, crypto-gambling, payday loans, adult, exam dumps. Matched on
// host + path only, never anchor text or prose, so a technical article
// discussing e.g. mysqldump or a "casino" dataset is not stripped.
const SPAM_URL_PATTERNS = [
  /casino|gambling|betting|poker|slots|roulette|blackjack/i,
  /viagra|cialis|porn|xxx|escort|adult[-_]?dating/i,
  /payday[-_]?loan|quick[-_]?loan|cash[-_]?advance/i,
  /exam[-_]?dumps?|braindumps?|dumps?[-_]?exam/i,
  /(^|[.\-_\/])cbd([.\-_\/]|$)|kratom|thc[-_]?gummies/i,
];

function parseUrl(href) {
  try {
    return new URL(String(href || '').replace(/&amp;/gi, '&'));
  } catch {
    return null;
  }
}

export function guestLinkHost(href) {
  const url = parseUrl(href);
  return url ? url.hostname.replace(/^www\./i, '').toLowerCase() : '';
}

export function isExternalGuestHref(href) {
  const url = parseUrl(href);
  if (!url || !/^https?:$/i.test(url.protocol)) return false;
  return !SITE_HOSTS.has(url.hostname.toLowerCase());
}

/** True when a guest-article outbound URL is spam and must be stripped. */
export function isSpamGuestUrl(href) {
  const url = parseUrl(href);
  if (!url) return false;
  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  if (BLOCKED_GUEST_HOSTS.some((b) => host === b || host.endsWith(`.${b}`))) return true;
  if (SHORTENER_HOSTS.has(host)) return true;
  const hostAndPath = `${host}${url.pathname}`;
  return SPAM_URL_PATTERNS.some((re) => re.test(hostAndPath));
}

/**
 * Clean guest-article body HTML:
 *  - spam anchors are unwrapped (href removed; readable anchor text
 *    kept so the sentence still reads, bare-URL anchor text dropped);
 *  - every surviving external anchor gets rel with nofollow + noopener
 *    (existing rel tokens preserved; sponsored added only for links to
 *    the author's own host, which are commercial self-promotion),
 *    except first-party stackpile.dev links, which stay follow
 *    (nofollow/sponsored/ugc tokens removed, noopener kept);
 *  - internal links are returned byte-identical.
 */
export function cleanGuestArticleLinks(html, { authorHost = '' } = {}) {
  const ownHost = String(authorHost || '').replace(/^www\./i, '').toLowerCase();
  return String(html || '').replace(
    /<a\b([^>]*)>([\s\S]*?)<\/a>/gi,
    (match, attrs, inner) => {
      const href = (attrs.match(/\bhref\s*=\s*(["'])([^"']*)\1/i) || [])[2];
      if (!href || !isExternalGuestHref(href)) return match;
      // Empty-anchor external links are hidden insertions (e.g. heading
      // permalink artifacts imported from a guest's own draft) — strip.
      if (!inner.replace(/<[^>]+>/g, '').trim() && !/<img\b/i.test(inner)) return '';
      if (isSpamGuestUrl(href)) {
        const text = inner.replace(/<[^>]+>/g, '').trim();
        // Bare URL / host as anchor text is a pure promo insertion.
        if (!text || /^https?:\/\//i.test(text) || text.toLowerCase() === guestLinkHost(href)) {
          return '';
        }
        return inner;
      }
      const relMatch = attrs.match(/\srel\s*=\s*(["'])([^"']*)\1/i);
      const tokens = new Set(
        (relMatch ? relMatch[2] : '').split(/\s+/).filter(Boolean).map((t) => t.toLowerCase())
      );
      if (isFirstPartyFollowHref(href)) {
        tokens.delete('nofollow');
        tokens.delete('sponsored');
        tokens.delete('ugc');
      } else {
        tokens.add('nofollow');
        if (ownHost && guestLinkHost(href) === ownHost) tokens.add('sponsored');
      }
      tokens.add('noopener');
      const rel = ` rel="${[...tokens].join(' ')}"`;
      const cleanedAttrs = relMatch ? attrs.replace(relMatch[0], '') : attrs;
      return `<a${cleanedAttrs}${rel}>${inner}</a>`;
    }
  );
}

/** Author-profile URL safe to publish for a guest: '' when spam. */
export function cleanGuestAuthorUrl(url) {
  const value = String(url || '').trim();
  return value && isSpamGuestUrl(value) ? '' : value;
}
