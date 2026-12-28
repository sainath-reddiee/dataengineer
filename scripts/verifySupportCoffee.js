// Support/coffee vs Advertise separation (24 Dec 2026).
import fs from 'fs';
import { NAV_DESTINATIONS } from '../src/data/navDestinations.js';
const read = (p) => fs.readFileSync(p, 'utf8');
let fails = 0;
const check = (ok, msg) => { console.log(`${ok ? '✓' : '✗'} ${msg}`); if (!ok) fails++; };

const header = read('src/components/Header.jsx');
const supportDest = NAV_DESTINATIONS.find((d) => d.id === 'support');
check(supportDest && supportDest.path === '/support'
  && ['desktop', 'mobile', 'footer', 'ssgNav', 'ssgFooter'].every((s) => supportDest.surfaces[s])
  && /navDestinations/.test(header) && header.includes('variant="menuCta"'),
  'Support destination on desktop+mobile+footer+SSG via navDestinations.js, coffee modal kept');
check(header.includes('CoffeeIcon') && header.includes('aria-label="Buy me a coffee'), 'animated coffee icon with aria-label in header');
const advertiseDest = NAV_DESTINATIONS.find((d) => d.id === 'advertise');
check(advertiseDest && advertiseDest.label === 'Advertise' && advertiseDest.path === '/advertise'
  && advertiseDest.surfaces.desktop && advertiseDest.surfaces.mobile,
  'advertise nav remains its own destination (separate from Support/coffee)');

const app = read('src/App.jsx');
check(app.includes('path="support"') && !app.includes('SupportPopup'), '/support route kept, auto support popup not mounted');

const page = read('src/pages/SupportPage.jsx');
check(page.includes('SupportPanel') && page.includes('/advertise'), 'support page uses UPI/PayPal panel, cross-links advertise as separate');
check(!/buymeacoffee\.com/.test(page), 'no BMC checkout link on support page');

const popup = read('src/components/Support/SupportPopup.jsx');
check(popup.includes('const SupportPopup = () => null') && !popup.includes('Did this help') && !popup.includes('deh_support_prompt'), 'auto support popup removed/inert');
const modal = read('src/components/Support/SupportModal.jsx');
check(!modal.includes('backdrop-blur'), 'user-opened support dialog has no backdrop blur');

const home = read('src/pages/HomePage.jsx');
check(!home.includes('only money'), 'homepage money claim no longer erases reader support');

const ssg = read('scripts/generateStaticPagesIncremental.js');
check((ssg.match(/COFFEE_LINK_HTML/g) || []).length === 2
  && (ssg.match(/getSiteNavHTML\(\)/g) || []).length >= 10,
  'SSG coffee link defined once in getSiteNavHTML, used by every shell');
check(ssg.includes("path: '/support'"), 'SSG /support essential page');
check(!ssg.includes('only money'), 'SSG homepage money claim fixed');

const idx = read('index.html');
check(idx.includes('deh-coffee-shell') && idx.includes('href="/support/"'), 'index.html shell coffee beside toggle');

const css = read('src/index.css');
check(css.includes('deh-coffee-steam') && css.includes('prefers-reduced-motion'), 'coffee animation + reduced motion');

const all = [header, app, page, popup, home, ssg, idx].join('\n');
check(!/buymeacoffee\.com/.test(all), 'no buymeacoffee.com anywhere in touched surfaces');

if (fails) { console.error(`\n${fails} support/coffee checks failed`); process.exit(1); }
console.log('\n✅ Support/coffee separation verified');
