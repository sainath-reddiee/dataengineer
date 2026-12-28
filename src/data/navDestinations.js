// Shared navigation destinations — single source for the desktop Sections
// panel, mobile Menu A, footer (Footer C) and SSG shell nav/footer.
// Approved 28 Dec 2026 (Sections menu A + footer C).
//
// 26 destinations = 21 header (desktop) + 5 footer-only (Article tags,
// Certification prep, Editorial Standards, How to cite, Sponsored
// announcements). Mobile Menu A is unchanged: 19 grouped tiles; Data Stack
// Weekly stays only in the strip above the groups and DE Agent Skills is
// desktop/footer only, so both have surfaces.mobile = false.
// ssgFooter mirrors footer (same set; desktop-order fallback yields the
// same within-group sequence). ssgNav mirrors the desktop destination set (21). Paths verified against Header.jsx / Footer.jsx / SSG generator.
// DE Agent Skills is external and first-party: follow (no nofollow).
export const NAV_GROUPS = [
  { id: 'learn', label: 'Learn' },
  { id: 'practice', label: 'Practice & tools' },
  { id: 'read', label: 'Read & write' },
  { id: 'site', label: 'Site' },
];

export const NAV_DESTINATIONS = [
  { id: 'articles', label: 'Articles', path: '/articles', group: 'learn', descriptor: 'Production notes from real incidents', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 1, mobile: 1, footer: 1 } },
  { id: 'concepts', label: 'Concepts', path: '/concepts', group: 'learn', descriptor: 'One path, in production order', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 2, mobile: 2, footer: 2 } },
  { id: 'glossary', label: 'Glossary', path: '/glossary', group: 'learn', descriptor: 'Terms, plainly defined', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 3, mobile: 3, footer: 3 } },
  { id: 'technical-dictionary', label: 'Technical Dictionary', path: '/technical-dictionary', group: 'learn', descriptor: 'Tech words, like a friend would', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 4, mobile: 4, footer: 4 } },
  { id: 'compare', label: 'Compare', path: '/compare', group: 'learn', descriptor: 'X vs Y, decided', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 5, mobile: 5, footer: 5 } },
  { id: 'how-to', label: 'How-to', path: '/how-to', group: 'learn', descriptor: 'Step-by-step guides', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 6, mobile: 6, footer: 6 } },
  { id: 'errors', label: 'Errors', path: '/errors', group: 'learn', descriptor: 'Errors & fixes', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 7, mobile: 7, footer: 7 } },
  { id: 'reference', label: 'Reference', path: '/reference', group: 'learn', descriptor: 'Syntax & limits', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 8, mobile: 8, footer: 8 } },
  { id: 'cheatsheets', label: 'Cheatsheets', path: '/cheatsheets', group: 'learn', descriptor: 'One-page refs', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 9, mobile: 9, footer: 9 } },
  { id: 'article-tags', label: 'Article tags', path: '/tag', group: 'learn', descriptor: 'Browse articles by tag', surfaces: { desktop: false, mobile: false, footer: true, ssgFooter: true, ssgNav: false }, order: { desktop: 22, mobile: 22, footer: 10 } },
  { id: 'interview-prep', label: 'Interview Prep', path: '/interview-prep', group: 'practice', descriptor: 'Tracks, traps & drills', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 10, mobile: 11, footer: 11 } },
  { id: 'practice-tests', label: 'Practice Tests', path: '/practice', group: 'practice', descriptor: 'Timed drills, explained answers', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 11, mobile: 13, footer: 12 } },
  { id: 'roadmaps', label: 'Roadmaps', path: '/roadmaps', group: 'practice', descriptor: 'What to learn, in order', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 12, mobile: 12, footer: 13 } },
  { id: 'tools', label: 'Tools', path: '/tools', group: 'practice', descriptor: 'Free, on-device', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 13, mobile: 10, footer: 14 } },
  { id: 'de-agent-skills', label: 'DE Agent Skills', path: 'https://stackpile.dev/skills', group: 'practice', descriptor: 'Installable skills for your agent', external: true, surfaces: { desktop: true, mobile: false, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 14, mobile: 21, footer: 15 } },
  { id: 'certification-prep', label: 'Certification prep', path: '/certification', group: 'practice', descriptor: 'SnowPro, AWS & Databricks guides', surfaces: { desktop: false, mobile: false, footer: true, ssgFooter: true, ssgNav: false }, order: { desktop: 23, mobile: 23, footer: 16 } },
  { id: 'data-stack-weekly', label: 'Data Stack Weekly', path: '/weekly', group: 'read', descriptor: 'The Friday digest', surfaces: { desktop: true, mobile: false, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 15, mobile: 20, footer: 17 } },
  { id: 'reading-list', label: 'Reading list', path: '/reading-list', group: 'read', descriptor: 'Saved for later', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 16, mobile: 15, footer: 18 } },
  { id: 'write-for-us', label: 'Write for us', path: '/contribute', group: 'read', descriptor: 'Pitch a production story', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 17, mobile: 14, footer: 19 } },
  { id: 'about', label: 'About', path: '/about', group: 'site', descriptor: 'Who writes this, and why', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 18, mobile: 16, footer: 20 } },
  { id: 'advertise', label: 'Advertise', path: '/advertise', group: 'site', descriptor: 'Reach data engineers', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 19, mobile: 17, footer: 21 } },
  { id: 'support', label: 'Support', path: '/support', group: 'site', descriptor: 'Keep it independent', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 20, mobile: 18, footer: 22 } },
  { id: 'contact', label: 'Contact', path: '/contact', group: 'site', descriptor: 'Corrections & questions', surfaces: { desktop: true, mobile: true, footer: true, ssgFooter: true, ssgNav: true }, order: { desktop: 21, mobile: 19, footer: 23 } },
  { id: 'editorial-standards', label: 'Editorial Standards', path: '/editorial-standards', group: 'site', descriptor: 'How we write and correct', surfaces: { desktop: false, mobile: false, footer: true, ssgFooter: true, ssgNav: false }, order: { desktop: 24, mobile: 24, footer: 24 } },
  { id: 'how-to-cite', label: 'How to cite', path: '/how-to-cite', group: 'site', descriptor: 'Attribution formats', surfaces: { desktop: false, mobile: false, footer: true, ssgFooter: true, ssgNav: false }, order: { desktop: 25, mobile: 25, footer: 25 } },
  { id: 'sponsored-announcements', label: 'Sponsored announcements', path: '/announcements', group: 'site', descriptor: 'Labelled, disclosed placements', surfaces: { desktop: false, mobile: false, footer: true, ssgFooter: true, ssgNav: false }, order: { desktop: 26, mobile: 26, footer: 26 } },
];

// Groups for one surface ('desktop' | 'mobile' | 'footer' | 'ssgFooter' |
// 'ssgNav'): [{ id, label, items }] with items filtered to that surface and
// sorted by order[surface] (falling back to order.desktop). Empty groups
// are kept so callers can rely on the four-group shape.
export const getNavGroups = (surface) =>
  NAV_GROUPS.map((group) => ({
    ...group,
    items: NAV_DESTINATIONS.filter(
      (item) => item.group === group.id && item.surfaces[surface],
    ).sort(
      (a, b) =>
        (a.order[surface] ?? a.order.desktop) -
        (b.order[surface] ?? b.order.desktop),
    ),
  }));
