const STORAGE_KEY = 'deh-theme';

// Theme resolution (24 Dec 2026, owner request): an explicit stored choice
// always wins; on first visit (nothing stored) the OS preference decides.
// The same rule runs pre-paint in the <head> bootstrap of index.html and of
// every SSG shell (scripts/generateStaticPagesIncremental.js) and in the
// static public/404.html (direct unknown URLs never reach the SPA shell) so
// there is no light/dark flash — keep all four in sync.
// The explicit user choice only (null = follow the OS). Listeners
// need the distinction: OS changes apply only while this is null.
export function getExplicitTheme() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    /* private mode */
  }
  return null;
}

export function getStoredTheme() {
  const explicit = getExplicitTheme();
  if (explicit) return explicit;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  return 'light';
}

export function applyTheme(theme) {
  if (typeof document === 'undefined') return;
  const dark = theme === 'dark';
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#161411' : '#EFEAE1');
  // Keep any static SSG-shell toggle in sync with the React one.
  document.querySelectorAll('[data-deh-theme-toggle]').forEach((btn) => {
    btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    btn.title = dark ? 'Light mode' : 'Dark mode';
  });
  window.dispatchEvent(new CustomEvent('deh-theme', { detail: theme }));
}

export function setStoredTheme(theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    /* private mode */
  }
  applyTheme(theme);
}
