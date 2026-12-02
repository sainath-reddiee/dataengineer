export const ALLOWED_PLACEMENTS = new Set(['directory', 'resource_reference', 'content']);

export function parseCampaignDate(value, endOfDay = false) {
  if (!value) return null;
  const suffix = endOfDay ? 'T23:59:59' : 'T00:00:00';
  const parsed = Date.parse(`${value}${suffix}`);
  return Number.isNaN(parsed) ? null : parsed;
}

export function getCampaignStatus(sponsor, now = Date.now()) {
  if (!sponsor) return { key: 'unknown', label: 'Unknown' };
  const start = parseCampaignDate(sponsor.startDate, false);
  const end = parseCampaignDate(sponsor.endDate, true);
  // Expired wins over paused so the admin table does not hide a finished term.
  if (end && now > end) return { key: 'expired', label: 'Expired' };
  if (!sponsor.active) return { key: 'paused', label: 'Paused' };
  if (start && now < start) return { key: 'scheduled', label: 'Scheduled' };
  return { key: 'live', label: 'Live' };
}

export function isCampaignLive(sponsor, now = Date.now()) {
  return getCampaignStatus(sponsor, now).key === 'live';
}

export function findSponsorByToken(token, catalog = []) {
  const cleaned = String(token || '').trim();
  if (!cleaned) return null;
  const list = Array.isArray(catalog) ? catalog : [];
  return list.find((item) => item?.token === cleaned) || null;
}

export function getLiveSponsors(catalog = [], now = Date.now()) {
  const list = Array.isArray(catalog) ? catalog : [];
  return list.filter((item) => isCampaignLive(item, now));
}

export function matchesPlacementFilter(sponsor, placementFilter) {
  if (!placementFilter) return true;
  const allowed = Array.isArray(placementFilter) ? placementFilter : [placementFilter];
  return allowed.includes(sponsor?.placement);
}

// Every live sponsor for a placement, e.g. all paid Tools Hub listings. A
// directory listing is bought for the hub itself, so targeting is ignored.
export function pickAllSponsors(catalog, { placementFilter, now } = {}) {
  return getLiveSponsors(catalog, now).filter((item) => matchesPlacementFilter(item, placementFilter));
}

export function pickSponsor(catalog, {
  category,
  tags = [],
  slug,
  placementFilter,
  now,
  relaxTargeting = false,
} = {}) {
  const normalizedTags = Array.isArray(tags)
    ? tags.map((t) => (typeof t === 'string' ? t : t?.name || '')).filter(Boolean)
    : [];

  const activeCandidates = getLiveSponsors(catalog, now).filter((item) =>
    matchesPlacementFilter(item, placementFilter)
  );

  const targetedMatch = activeCandidates.find((s) => {
    if (!s.targeting) return false;
    const {
      categories = [], tags: sponsorTags = [], slugs = [], excludeSlugs = [], sitewide = false,
    } = s.targeting;

    // excludeSlugs always wins; sitewide shows on every page that renders a
    // placement (articles, category and tag pages, cheat sheets, tools).
    if (slug && excludeSlugs.includes(slug)) return false;
    if (sitewide) return true;

    if (slugs && slug && slugs.includes(slug)) return true;

    if (categories && category && typeof category === 'string') {
      const catMatch = categories.some(
        (c) => typeof c === 'string' && c.toLowerCase() === category.toLowerCase()
      );
      if (catMatch) return true;
    }

    if (sponsorTags && normalizedTags.length > 0) {
      return normalizedTags.some((t) =>
        sponsorTags.some((st) => typeof st === 'string' && st.toLowerCase() === t.toLowerCase())
      );
    }

    return false;
  });

  if (targetedMatch) return targetedMatch;
  // Tools Hub showcase cards are purchased for the directory itself, so a
  // category-targeted campaign still belongs on /tools.
  if (relaxTargeting) return activeCandidates[0] || null;
  return activeCandidates.find((s) => !s.targeting) || null;
}

export function campaignDestination(sponsor) {
  return String(sponsor?.url || sponsor?.destinationUrl || '').trim();
}

export function buildTrackedDestination(sponsor, context = 'run-of-site') {
  const raw = campaignDestination(sponsor);
  if (!raw) return '';
  // Affiliate links carry the partner's own tracking parameters, so they are
  // passed through untouched.
  if (sponsor?.preserveUrl) return raw;
  try {
    const url = new URL(raw);
    if (!url.searchParams.has('utm_source')) url.searchParams.set('utm_source', 'dataengineerhub');
    if (!url.searchParams.has('utm_medium')) url.searchParams.set('utm_medium', 'sponsorship');
    if (!url.searchParams.has('utm_campaign')) {
      url.searchParams.set('utm_campaign', sponsor.token || sponsor.company || 'campaign');
    }
    if (!url.searchParams.has('utm_content')) {
      url.searchParams.set('utm_content', `${sponsor.placement || 'placement'}:${context}`);
    }
    return url.toString();
  } catch {
    return raw;
  }
}

export function placementLabel(placement) {
  if (placement === 'directory') return 'Ecosystem Showcase';
  if (placement === 'resource_reference') return 'Developer Resource Reference';
  if (placement === 'content') return 'Technical Integration Guide';
  return String(placement || 'Placement').replace(/_/g, ' ');
}

// The dashboard needs an HMAC key derived from DEHUB_SPONSOR_SECRET, which
// only WordPress and the owner's machine know, never the browser bundle.
export function partnerDashboardPath(campaign, key) {
  const cleaned = String(campaign || '').trim();
  if (!cleaned || !key) return '/sponsors/dashboard';
  return `/sponsors/dashboard?campaign=${encodeURIComponent(cleaned)}&key=${encodeURIComponent(key)}`;
}

export function dashboardLinkCommand(campaign) {
  return `DEHUB_SPONSOR_SECRET=<secret> node scripts/sponsorDashboardLink.js ${String(campaign || '').trim()}`;
}
