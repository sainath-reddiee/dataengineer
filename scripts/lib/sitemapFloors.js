// Sitemap inventory floors — SINGLE SOURCE OF TRUTH (Hostinger-exit Phase 1).
// Census 30 Dec 2026 committed public/sitemap-*.xml: total 4,340 URLs,
// 316 guides (articles child 317 incl. hub). Floors are census-EXACT:
// max silent loss = 0. Intentional removal lowers floor in same commit
// ("floor: <scope> <old> -> <new> (<reason>)"); growth ratchets up same PR.
export const SITEMAP_SECTION_FLOORS = {
  'sitemap-articles.xml': 318,
  'sitemap-interview.xml': 14,
  'sitemap-practice.xml': 2084,
  'sitemap-tools.xml': 121,
  'sitemap-concepts-glossary.xml': 653,
  'sitemap-howto-compare-errors-reference-cheatsheets.xml': 1041,
  'sitemap-tags-categories.xml': 88,
  'sitemap-core.xml': 22,
};
export const CHILD_FLOORS = SITEMAP_SECTION_FLOORS;
export const CHILDREN = Object.keys(CHILD_FLOORS);
export const TOTAL_FLOOR = 4341;
export const GUIDES_FLOOR = 317;
export const INDEX_CHILD_COUNT = 8;
export const DELTA_LIMITS = { totalRemoved: 10, perChildRemoved: 5 };
export const REQUIRED_HUB_PATHS = ['/','/articles/','/tools/','/practice/','/how-to/','/errors/','/compare/','/reference/','/cheatsheets/','/interview-prep/','/concepts/','/glossary/','/technical-dictionary/'];
const sum = CHILDREN.reduce((n,c)=>n+CHILD_FLOORS[c],0);
if (sum !== TOTAL_FLOOR) throw new Error(`sitemapFloors sum ${sum} != ${TOTAL_FLOOR}`);
if (CHILDREN.length !== INDEX_CHILD_COUNT) throw new Error('sitemapFloors child count');
