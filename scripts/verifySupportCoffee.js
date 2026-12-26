// Support/coffee vs Advertise separation (24 Dec 2026).
import fs from 'fs';
const read = (p) => fs.readFileSync(p, 'utf8');
let fails = 0;
const check = (ok, msg) => { console.log(`${ok ? '✓' : '✗'} ${msg}`); if (!ok) fails++; };

const header = read('src/components/Header.jsx');
check((header.match(/to="\/support"/g) || []).length >= 2 && header.includes("path: '/support'") && header.includes('variant="menuCta"'), 'header coffee (desktop+mobile links, menu Support tile + coffee modal)');
check(header.includes('CoffeeIcon') && header.includes('aria-label="Buy me a coffee'), 'animated coffee icon with aria-label in header');
check(header.includes('>Advertise<') || header.includes("name: 'Advertise', path: '/advertise'"), 'advertise nav remains its own destination');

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
check((ssg.match(/COFFEE_LINK_HTML/g) || []).length >= 4, 'SSG shells carry coffee link beside toggle');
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
