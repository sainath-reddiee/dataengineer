// Mark every outbound link in sponsored content as rel="sponsored nofollow"
// so paid announcements and co-authored guides never pass ranking signals
// (Google's link-spam policy) whatever the submitted HTML contained.
const SITE_HOSTS = ['dataengineerhub.blog', 'www.dataengineerhub.blog', 'app.dataengineerhub.blog'];

function isOutbound(href) {
  if (!href || href.startsWith('#') || href.startsWith('/') || href.startsWith('mailto:')) return false;
  try {
    return !SITE_HOSTS.includes(new URL(href).hostname);
  } catch {
    return false;
  }
}

export function markSponsoredLinks(html) {
  return String(html || '').replace(/<a\b([^>]*)>/gi, (tag, attrs) => {
    const href = (attrs.match(/\bhref\s*=\s*["']([^"']+)["']/i) || [])[1];
    if (!isOutbound(href)) return tag;
    const cleaned = attrs.replace(/\s+rel\s*=\s*(["'])[^"']*\1/i, '');
    return `<a${cleaned} rel="sponsored nofollow noopener" target="_blank">`.replace(/\s+target\s*=\s*(["'])[^"']*\1(?=.*target=)/i, '');
  });
}

// A bare URL pasted as link text is hard to read and looks like spam. Show the
// destination host instead; the href is unchanged.
export function tidyBareUrlLinkText(html) {
  return String(html || '').replace(/(<a\b[^>]*>)\s*(https?:\/\/[^<\s]+)\s*(<\/a>)/gi, (m, open, text, close) => {
    try {
      return `${open}${new URL(text.replace(/&amp;/g, '&')).hostname.replace(/^www\./, '')}${close}`;
    } catch {
      return m;
    }
  });
}

// The first outbound link in the body, used for the call-to-action button.
export function firstOutboundLink(html) {
  const re = /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = re.exec(String(html || '')))) {
    const href = m[1].replace(/&amp;/g, '&');
    if (isOutbound(href)) return href;
  }
  return '';
}

// Affiliate links carry a tracking parameter such as aff= or ref=. Those posts
// are partner promotions that may earn a commission, not paid press releases.
export function hasAffiliateLink(html) {
  const href = firstOutboundLink(html);
  if (!href) return false;
  try {
    const params = new URL(href).searchParams;
    return ['aff', 'affiliate', 'ref', 'refcode', 'partner'].some((k) => params.has(k));
  } catch {
    return false;
  }
}

export function linkHostname(href) {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
