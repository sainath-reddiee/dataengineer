// Guardrail for the header dark/light toggle (24 Dec 2026, owner request):
// visible beside search on desktop + mobile (never only in the menu),
// stored choice persists, first visit follows the OS, bootstrap runs
// pre-paint in index.html and every SSG shell, accessible label/pressed.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
let failures = 0;
function assert(condition, message) {
  if (!condition) {
    console.error(`❌ ${message}`);
    failures += 1;
  }
}

const header = read('src/components/Header.jsx');
const toggle = read('src/components/ThemeToggle.jsx');
const useTheme = read('src/hooks/useTheme.js');
const indexHtml = read('index.html');
const ssg = read('scripts/generateStaticPagesIncremental.js');

// React header: toggle in the mobile bar (lg:hidden) beside search, and on
// desktop beside the search pill; not inside the mobile menu.
assert(header.includes('<ThemeToggle className="lg:hidden" />'),
  'Mobile bar must carry the theme toggle beside search');
const mobileSearch = header.indexOf('aria-label="Search articles"');
const mobileToggle = header.indexOf('<ThemeToggle className="lg:hidden" />');
const menuButton = header.indexOf('ref={menuButtonRef}');
assert(mobileSearch > -1 && mobileSearch < mobileToggle && mobileToggle < menuButton,
  'Mobile toggle must sit between search and the menu button');
assert((header.match(/<ThemeToggle/g) || []).length === 2,
  'Header must have exactly two toggles (mobile bar + desktop), none buried in the menu');
assert(header.indexOf('title="Search (Ctrl+K)"') < header.lastIndexOf('<ThemeToggle'),
  'Desktop toggle must sit beside the search pill');

// Accessible + synced + persistent.
assert(toggle.includes('aria-pressed={dark}'), 'Toggle must expose aria-pressed');
assert(toggle.includes("'Switch to light mode'") && toggle.includes("'Switch to dark mode'"),
  'Toggle must have a mode-specific accessible label');
assert(toggle.includes("addEventListener('deh-theme'"),
  'Toggle instances must stay in sync via the deh-theme event');
assert(useTheme.includes("localStorage.setItem(STORAGE_KEY, theme)"),
  'Toggle choice must persist to localStorage');
assert(useTheme.includes("matchMedia('(prefers-color-scheme: dark)')"),
  'First visit must respect the OS colour scheme');
assert(useTheme.includes("stored === 'dark' || stored === 'light'"),
  'Stored choice must win over the OS preference');

// Eclipse animation must never break the toggle (24 Dec 2026 phone bug:
// ambient.js reduced() called getSettings(), which was only re-exported,
// never imported — ReferenceError on tap, theme never applied).
const ambientJs = read('src/motion/ambient.js');
assert(ambientJs.includes('const reduced=()=>motionOff();'),
  'ambient reduced() must call the imported motionOff(), not unbound getSettings()');
assert(!ambientJs.includes('()=>getSettings()'),
  'ambient.js must not call getSettings() without importing it');
// Fallback may do cleanup first (e.g. reset the busy token) before run();
// assert the catch block invokes run(), not one exact literal spelling.
assert(/catch\s*(?:\([^)]*\)\s*)?\{[^}]*\brun\(\)/.test(ambientJs),
  'eclipseToggle must fall back to applying the theme if animation throws');
// Runtime (not just string) check: eclipseToggle must actually invoke
// apply() exactly once — instant path and View-Transition path.
{
  const { eclipseToggle } = await import('../src/motion/ambient.js');
  let applied = 0;
  eclipseToggle(null, () => { applied += 1; });
  assert(applied === 1, `eclipseToggle instant path must apply once, got ${applied}`);
  globalThis.document = {
    startViewTransition: (fn) => { fn(); return { finished: Promise.resolve() }; },
    documentElement: { style: { setProperty() {} }, classList: { add() {}, remove() {} } },
  };
  applied = 0;
  eclipseToggle({ getBoundingClientRect: () => ({ left: 0, top: 0, width: 44, height: 44 }) },
    () => { applied += 1; });
  assert(applied === 1, `eclipseToggle VT path must apply once, got ${applied}`);
  delete globalThis.document;
}

// Pre-paint bootstrap: index.html head + SSG shells, system-aware.
for (const [name, src] of [['index.html', indexHtml], ['SSG generator', ssg]]) {
  assert(src.includes("prefers-color-scheme: dark"),
    `${name} bootstrap must fall back to the OS preference`);
  assert(src.includes('[data-deh-theme-toggle]'),
    `${name} must wire the static toggle button`);
  assert(src.includes('aria-pressed'),
    `${name} static toggle must expose aria-pressed`);
}
assert(indexHtml.indexOf('deh-theme') < indexHtml.indexOf('</head>'),
  'index.html theme bootstrap must run in <head>, before paint');
assert(ssg.includes('THEME_BOOTSTRAP_HTML') && ssg.includes('THEME_TOGGLE_HTML'),
  'SSG shells must emit the theme bootstrap and static toggle');
assert((ssg.match(/\$\{THEME_TOGGLE_HTML\}/g) || []).length === 1
  && (ssg.match(/getSiteNavHTML\(\)/g) || []).length >= 10,
  'Static toggle lives once in getSiteNavHTML (28 Dec 2026 nav dedup), used by every shell');
assert(!ssg.includes("localStorage.getItem('deh-theme')==='dark'"),
  'Old stored-only SSG bootstrap must be gone (system default now)');

// UX7 subset A (24 Dec 2026): dark legacy/accent/status vars, consent dark
// contrast + footer reserve, mobile-only Weekly/Sections shell nav.
const tailwind = read('tailwind.config.js');
const indexCss = read('src/index.css');
assert(tailwind.includes("varRamp('legacy')") && tailwind.includes("varRamp('accent')")
  && tailwind.includes('varRamp(`status-${name}`)'),
  'Legacy, accent and status ramps must be CSS-variable-driven');
assert(tailwind.includes('rgb(var(--deh-${prefix}-${shade}) / <alpha-value>)'),
  'Var ramps must keep <alpha-value> so /opacity classes still generate');
// Light values unchanged (inverted editorial), dark values restored:
// legacy-900 cream in light, dark panel in dark; accent-600 pale tint in
// light, rust fill in dark. Triplets: #F6F2EB / #1E1B16 / #F0C6B2 / #9C3A1A.
for (const [name, src] of [['index.css', indexCss], ['index.html', indexHtml], ['SSG generator', ssg]]) {
  for (const v of ['--deh-legacy-900: 246 242 235', '--deh-legacy-900: 30 27 22',
    '--deh-legacy-300: 216 209 196', '--deh-accent-600: 240 198 178',
    '--deh-accent-600: 156 58 26', '--deh-accent-400: 232 147 111',
    '--deh-status-amber-300:']) {
    assert(src.includes(v), `${name} must mirror theme var ${v}`);
  }
  assert(/html\.deh-need-consent body \{ padding-bottom: (?:60px|var\(--deh-consent-h, 60px\)); \}/.test(src),
    `${name} must reserve banner height so footer legal clears it`);
}
for (const [name, src] of [['index.html', indexHtml], ['SSG generator', ssg]]) {
  assert(src.includes('html.dark #deh-cookie-banner p { color: #F1EBE2; }'),
    `${name} consent text needs a dark override`);
  assert(src.includes('html.dark #deh-cookie-banner a { color: #E8936F; }'),
    `${name} consent link needs a dark override`);
  assert(src.includes('[data-consent="decline"] { color: #F1EBE2; border-color: #5A5348; }'),
    `${name} consent Decline needs dark colour + border`);
  assert(src.includes('[data-consent="accept"] { background: #F6F1E8; border-color: #F6F1E8; color: #161411; }'),
    `${name} consent Accept must invert in dark`);
  assert(src.includes('@media (min-width: 1024px) { .deh-mobile-nav { display: none; } }'),
    `${name} mobile shell nav must hide at desktop widths`);
  assert(src.includes('deh-mobile-weekly') && src.includes('/#sections'),
    `${name} static nav needs mobile Weekly + Sections links`);
}
assert(indexHtml.includes('#deh-cookie-banner button { min-height: 44px;'),
  'Consent buttons must be 44px tap targets');
// Residuals A: React fallback banner (SSG shells have no static banner) must
// match the static shell — rust-600 link is 2.66:1 on dark paper, #E8936F
// is 7.73:1; buttons 44px like the static banner.
const cookieConsent = read('src/components/CookieConsent.jsx');
assert(cookieConsent.includes('dark:text-[#E8936F]'),
  'React consent Privacy Policy link needs the dark rust override (rust-600 is 2.66:1 on dark paper)');
assert((cookieConsent.match(/min-h-11 rounded/g) || []).length === 2,
  'React consent buttons must be 44px tap targets like the static banner');
assert((ssg.match(/\$\{MOBILE_NAV_HTML\}/g) || []).length === 1,
  'Mobile Weekly/Sections links live once in getSiteNavHTML (28 Dec 2026 nav dedup)');
assert((ssg.match(/\$\{THEME_VARS_CSS\}\$\{SHELL_UX_CSS\}/g) || []).length === 2
  && ssg.includes('return THEME_VARS_CSS + SHELL_UX_CSS'),
  'All three SSG shell templates must emit theme vars + shell UX CSS exactly once');
assert(Number((ssg.match(/PSEO_TEMPLATE_VERSION = (\d+)/) || [])[1]) >= 29,
  'SSG template version must bump so shells regenerate with the new CSS/nav');

if (failures) {
  console.error(`❌ Theme toggle guardrail: ${failures} failure(s)`);
  process.exit(1);
}
console.log('✅ Header dark/light toggle: mobile + desktop beside search, persistent, system-default, pre-paint bootstrap, SSG parity');
