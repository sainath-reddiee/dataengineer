import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EDITORIAL_BRIEFS } from '../src/data/editorialBriefs.js';
import { NAV_DESTINATIONS } from '../src/data/navDestinations.js';

// Read the JSON directly: ESLint 8's parser cannot parse `with { type: 'json' }` import attributes.
const advertiseConfig = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/data/advertiseConfig.json'), 'utf8')
);

const advertisePage = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../src/pages/AdvertisePage.jsx'),
  'utf8'
);

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ ${message}`);
    process.exit(1);
  }
}

const prices = advertiseConfig.opportunities.flatMap((opp) =>
  opp.durations.map((d) => `${opp.packageKey}:${d.key}:${d.price}`)
);

assert(!prices.some((row) => row.includes(':15') || row.includes(':25') || row.includes(':30')), 'cheap weekly/mention SKUs should be gone');
assert(
  advertiseConfig.opportunities.find((o) => o.packageKey === 'content')?.durations[0].price >= 150,
  'integration guide should be priced as real writing, not a $99 brochure'
);
assert(
  advertiseConfig.opportunities.every((o) => !o.bullets.some((b) => /across .*glossary|inside .*glossary/i.test(b))),
  'packages must not sell glossary placements'
);
assert(EDITORIAL_BRIEFS.length >= 4, 'need specific guest briefs, not generic topics');
assert(
  EDITORIAL_BRIEFS.every((brief) => brief.ask && brief.title),
  'each brief needs a title and a concrete ask'
);

assert(!/Most booked|Most popular/i.test(advertisePage), 'no popularity badge without real bookings');
assert(
  advertiseConfig.opportunities.every((o) => !o.popular),
  'packages must not be flagged popular without real bookings'
);
assert(advertisePage.includes('useFormSpamGuard'), 'inquiry form must keep the spam guard');
assert(!advertisePage.includes('newsletter/stats') && !advertisePage.includes('newsletter subscribers'),
  'advertise hero must not display a bare subscriber count or fetch newsletter stats (29 Dec 2026)');
assert(advertisePage.includes("Reach data engineers while they're solving the problem your product fixes."),
  'advertise hero H1 must stay the approved Option A headline');
assert((advertisePage.match(/<DarkNewsletterBlock/g) || []).length === 0,
  'advertise page must carry no newsletter block: the inquiry form is its one email form (31 Dec 2026)');
assert((advertisePage.match(/type="email"/g) || []).length === 1,
  'advertise page must carry exactly one email input (the inquiry form)');

const header = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../src/components/Header.jsx'),
  'utf8'
);
const footer = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../src/components/Footer.jsx'),
  'utf8'
);
// Advertise is a Site destination in the shared contract (28 Dec 2026):
// desktop + mobile header, footer and both SSG surfaces.
const advertiseDest = NAV_DESTINATIONS.find((d) => d.id === 'advertise');
assert(advertiseDest && advertiseDest.path === '/advertise' && advertiseDest.group === 'site'
  && ['desktop', 'mobile', 'footer', 'ssgNav', 'ssgFooter'].every((s) => advertiseDest.surfaces[s])
  && /navDestinations/.test(header),
  'Header must keep the Advertise destination (desktop + mobile) via navDestinations.js');
assert(
  !/REVIEW_HIDDEN_MAIN = new Set\(\[\s*['"]\/advertise['"]/.test(header),
  'AdSense review mode must not hide Advertise from the main nav'
);
assert(footer.includes("getNavGroups('footer')") && /navDestinations/.test(footer),
  "Footer must keep Advertise via getNavGroups('footer')");

// Prices are shown before tax; Dodo adds tax at checkout and may charge in the
// buyer's currency, so the page must not promise a flat all-in total.
assert(!JSON.stringify(advertiseConfig).includes('No extra fees'), 'advertise copy must not promise "No extra fees"');
assert(advertisePage.includes('applicable tax'), 'advertise page must say prices are plus applicable tax');

// The WordPress checkout keeps its own USD list prices for order emails; they
// must match what the site shows.
const php = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../functions.php'), 'utf8');
const catalog = php.slice(php.indexOf('function dehub_checkout_catalog()'), php.indexOf('function dehub_orders_table()'));
for (const opp of advertiseConfig.opportunities) {
  for (const d of opp.durations) {
    assert(
      new RegExp(`'${opp.packageKey}'[^\\n]*'${d.key}' => ${d.price}\\b`).test(catalog),
      `functions.php list price for ${opp.packageKey}:${d.key} must be ${d.price}`
    );
  }
}


assert(!/sitemap/i.test(advertisePage), 'advertise public copy must not mention sitemap (owner 29 Dec 2026)');
for (const href of ['/articles/','/practice/','/tools/','/technical-dictionary/','/concepts/','https://stackpile.dev/skills','/weekly/']) {
  assert(advertisePage.includes(href), `advertise linked tile/line missing ${href}`);
}
assert(advertisePage.includes('316') && advertisePage.includes('Counts verified Dec 2026')
  && advertisePage.includes('locked for 12 months'), 'advertise revision copy/counts missing');
const ssg = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'generateStaticPagesIncremental.js'), 'utf8');
const advSsg = ssg.slice(ssg.indexOf("path: '/advertise'"), ssg.indexOf("path: '/support'"));
assert(!/pages in the sitemap/i.test(advSsg), 'advertise SSG must not mention sitemap pages');
for (const href of ['/articles/','/practice/','/tools/','/technical-dictionary/','/concepts/','https://stackpile.dev/skills','/weekly/']) {
  assert(advSsg.includes(`href="${href}"`), `advertise SSG linked tile missing ${href}`);
}

// Exact linked stat tiles (30 Dec 2026 discrepancy): assert every value+label+href
// in BOTH surfaces, not just 316/hrefs, and forbid superseded tile copy so a
// stale set (e.g. 25/50/60+/1/11) can never pass CI silently.
const EXPECTED_TILES = [
  ['316', 'in-depth guides', '', '/articles/'],
  ['1,995', 'practice questions', '15 tracks', '/practice/'],
  ['120', 'free DE tools', '12 categories', '/tools/'],
  ['311', 'Technical Dictionary terms', '', '/technical-dictionary/'],
  ['101', 'production-depth concepts', '', '/concepts/'],
  ['60', 'DE agent skills', 'on Stackpile', 'https://stackpile.dev/skills'],
];
for (const tile of EXPECTED_TILES) {
  assert(advertisePage.includes(`['${tile.join("', '")}']`),
    `advertise React tile drifted: ${tile.join(' / ')}`);
}
for (const frag of [
  '<strong>316</strong> in-depth guides',
  '<strong>1,995</strong> practice questions across 15 tracks',
  '<strong>120</strong> free DE tools in 12 categories',
  '<strong>311</strong> Technical Dictionary terms',
  '<strong>101</strong> production-depth concepts',
  '<strong>60</strong> DE agent skills on Stackpile',
]) {
  assert(advSsg.includes(frag), `advertise SSG tile drifted: ${frag}`);
}
for (const stale of ['60+', 'author, who reads every sponsor request', 'pages in the sitemap']) {
  assert(!advertisePage.includes(stale) && !advSsg.includes(stale),
    `advertise stale tile copy resurfaced: ${stale}`);
}
// Dead stale counts must not return (nothing reads advertiseConfig.inventory).
assert(!('inventory' in advertiseConfig),
  'advertiseConfig.inventory is dead stale config — remove it, tiles are asserted above');

console.log('✅ Advertise packages no longer look like a cheap link shop');
console.log('✅ Guest briefs ask for production incidents');
console.log('✅ Advertise page claims only what is real (no popularity badge, live counts, spam guard)');
