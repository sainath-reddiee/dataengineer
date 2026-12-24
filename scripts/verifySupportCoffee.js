// Support/coffee vs Advertise separation (24 Dec 2026).
import fs from 'fs';
const read = (p) => fs.readFileSync(p, 'utf8');
let fails = 0;
const check = (ok, msg) => { console.log(`${ok ? '✓' : '✗'} ${msg}`); if (!ok) fails++; };

const header = read('src/components/Header.jsx');
check((header.match(/to="\/support"/g) || []).length >= 3, 'header coffee (desktop+mobile+menu) links /support');
check(header.includes('CoffeeIcon') && header.includes('aria-label="Buy me a coffee'), 'animated coffee icon with aria-label in header');
check(!header.includes('to="/advertise"') || header.includes('>Advertise<'), 'advertise nav remains its own destination');

const app = read('src/App.jsx');
check(app.includes('path="support"') && app.includes('SupportPopup'), '/support route + support prompt mounted');

const page = read('src/pages/SupportPage.jsx');
check(page.includes('SupportPanel') && page.includes('/advertise'), 'support page uses UPI/PayPal panel, cross-links advertise as separate');
check(!/buymeacoffee\.com/.test(page), 'no BMC checkout link on support page');

const popup = read('src/components/Support/SupportPopup.jsx');
check(popup.includes('deh_support_prompt_v1') && popup.includes('Don’t ask again'), 'prompt long cooldown + permanent opt-out');
check(popup.includes('to="/support"') && !popup.includes('to="/advertise"'), 'prompt CTA links /support only');
check(popup.includes('0.55') && popup.includes('40000'), 'prompt value-moment trigger, not on load');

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
