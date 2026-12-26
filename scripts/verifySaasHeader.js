// Guardrail for the editorial site chrome: header, masthead, homepage.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ ${message}`);
    process.exit(1);
  }
}

const header = readFileSync(join(root, 'src/components/Header.jsx'), 'utf8');
const hero = readFileSync(join(root, 'src/components/Hero.jsx'), 'utf8');
const home = readFileSync(join(root, 'src/pages/HomePage.jsx'), 'utf8');
const css = readFileSync(join(root, 'src/index.css'), 'utf8');
const tailwind = readFileSync(join(root, 'tailwind.config.js'), 'utf8');

// Every route stays reachable from the header.
const requiredRoutes = [
  '/', '/articles', '/tools', '/advertise', '/about', '/interview-prep', '/practice',
  '/cheatsheets', '/glossary', '/compare', '/contribute', '/reading-list',
];
for (const route of requiredRoutes) {
  assert(header.includes(`'${route}'`) || header.includes(`"${route}"`), `Header must still reach ${route}`);
}
// AC3 header: desktop Sections mega-panel, mobile menu = Weekly card +
// Sections tiles (Articles first) + site rows. No Learn/Main grouping.
assert(header.includes('Sections') && header.includes('MEGA_SECTIONS'), 'Header should collapse section links into the Sections mega-panel');
assert(header.includes('<p className="kicker">Sections</p>'), 'Mobile nav should group section tiles under Sections');
assert(header.includes('SITE_LINKS') && header.includes('visibleSiteLinks'), 'Mobile nav should keep the site rows');
assert(header.includes('h-14') && header.includes('lg:h-[66px]'), 'Header bar should stay 56px mobile / 66px desktop');
assert(header.includes('SearchModal'), 'Search modal must remain wired');
assert(header.includes('aria-label="Search articles"'), 'Mobile header should keep search outside the hamburger');
assert(header.includes('SupportButton') && header.includes('deh-coffee-link'), 'Coffee / support must remain wired in the header');
assert(header.includes('ThemeToggle'), 'Header must keep a light/dark mode toggle');
assert(!header.includes('controlHeader') && !header.includes('setIsVisible'), 'Header must stay visible while scrolling');

// Editorial look: serif wordmark, no gradients, glass or glow in the chrome.
assert(header.includes('font-serif'), 'Header wordmark should be set in the serif');
for (const [token, label] of [
  ['bg-gradient', 'gradient fills'],
  ['bg-clip-text', 'gradient text'],
  ['backdrop-blur', 'frosted glass'],
  ['textShadow', 'glowing text'],
]) {
  assert(!header.includes(token), `Header should not use ${label} (${token})`);
  assert(!hero.includes(token), `Masthead should not use ${label} (${token})`);
}

// Masthead: states what the site covers and who writes it.
assert(hero.includes('<h1'), 'Homepage masthead must keep the page h1');
assert(hero.includes('Sainath Reddy') && hero.includes('to="/about"'), 'Masthead should credit the author and link About');
assert(hero.includes('Start with the articles'), 'Masthead primary action should lead with Articles (owner priority)');

// Homepage (crisp SaaS A): lead first, chip directory, what's-free.
assert(home.includes('id="sections"') && home.includes('Find your way in'), 'Homepage should carry the chip directory');
assert(home.includes('title="Lead article"'), 'Homepage should surface the lead article');
assert(home.includes('id="whats-free"'), 'Homepage should keep the what\'s-free section');
assert(!home.includes('FeaturedToolsRail') && !home.includes('FeaturedPosts') && !home.includes('TrendingPosts'), 'Homepage stays a masthead, a lead, and one ledger');

// Design tokens exist and fonts are self-hosted.
for (const token of ['paper', 'ink', 'rust']) {
  assert(tailwind.includes(`const ${token} =`), `Tailwind theme must define the ${token} palette`);
}
for (const font of ['source-serif-4-400.woff2', 'plex-sans-400.woff2', 'plex-mono-400.woff2']) {
  assert(css.includes(font), `index.css must self-host ${font}`);
}
assert(css.includes('prefers-reduced-motion'), 'Motion must respect reduced-motion preferences');

console.log('✅ Header keeps every route in the editorial chrome');
console.log('✅ Masthead and homepage lead with the writing, not the tools');
