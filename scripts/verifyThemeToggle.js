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
assert((ssg.match(/\$\{THEME_TOGGLE_HTML\}/g) || []).length === 3,
  'All three static navs (shared, article, essential) must carry the toggle');
assert(!ssg.includes("localStorage.getItem('deh-theme')==='dark'"),
  'Old stored-only SSG bootstrap must be gone (system default now)');

if (failures) {
  console.error(`❌ Theme toggle guardrail: ${failures} failure(s)`);
  process.exit(1);
}
console.log('✅ Header dark/light toggle: mobile + desktop beside search, persistent, system-default, pre-paint bootstrap, SSG parity');
