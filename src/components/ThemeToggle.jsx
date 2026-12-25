import { useEffect, useRef, useState } from 'react';
import { eclipseToggle } from '@/motion/ambient';
import { Moon, Sun } from 'lucide-react';
import { applyTheme, getExplicitTheme, getStoredTheme, setStoredTheme } from '@/hooks/useTheme';

// Header dark/light toggle (24 Dec 2026, owner request): sits beside the
// search control on desktop AND in the mobile bar — never buried in the
// menu. Initial state reads the class the pre-paint bootstrap already put
// on <html> (stored choice, else OS preference), so the icon is correct on
// first render with no flash. Every instance (mobile bar + desktop) stays
// in sync via the 'deh-theme' event applyTheme dispatches.
// Shared across instances: the theme a click has committed to but
// whose eclipse callback may not have applied yet. Rapid double-click
// toggles from this, not from stale render state.
let pendingTheme = null;

const ThemeToggle = ({ className = '' }) => {
  const [theme, setTheme] = useState(() =>
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('dark')
      ? 'dark'
      : 'light',
  );

  useEffect(() => {
    // Reconcile with storage/system in case the bootstrap did not run
    // (e.g. a shell without it), then follow toggles from any instance —
    // including the static SSG-shell button, which dispatches the same event.
    const next = getStoredTheme();
    setTheme(next);
    if (document.documentElement.classList.contains('dark') !== (next === 'dark')) {
      applyTheme(next);
    }
    const onTheme = (event) => {
      if (event.detail === 'dark' || event.detail === 'light') {
        pendingTheme = event.detail;
        setTheme(event.detail);
      }
    };
    window.addEventListener('deh-theme', onTheme);
    // Cross-tab: another tab's explicit choice (or clearing it, which
    // hands control back to the OS) applies here too. applyTheme is
    // guarded so the two toggle instances don't echo each other.
    const applyIfChanged = (next) => {
      if (document.documentElement.classList.contains('dark') !== (next === 'dark')) {
        applyTheme(next);
      } else {
        pendingTheme = next;
        setTheme(next);
      }
    };
    const onStorage = (event) => {
      if (event.key !== null && event.key !== 'deh-theme') return;
      applyIfChanged(
        event.newValue === 'dark' || event.newValue === 'light'
          ? event.newValue
          : getStoredTheme(),
      );
    };
    window.addEventListener('storage', onStorage);
    // OS flip applies only while the user has made no explicit choice.
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onOsChange = (event) => {
      if (getExplicitTheme()) return;
      applyIfChanged(event.matches ? 'dark' : 'light');
    };
    media.addEventListener?.('change', onOsChange);
    return () => {
      window.removeEventListener('deh-theme', onTheme);
      window.removeEventListener('storage', onStorage);
      media.removeEventListener?.('change', onOsChange);
    };
  }, []);

  const btnRef = useRef(null);
  const dark = theme === 'dark';

  return (
    <button
      ref={btnRef}
      type="button"
      data-deh-theme-toggle-react=""
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-paper-300/60 hover:text-rust-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rust-500 dark:hover:text-rust-300 ${className}`}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={dark}
      title={dark ? 'Light mode' : 'Dark mode'}
      onClick={() => {
        const next = (pendingTheme ?? theme) === 'dark' ? 'light' : 'dark';
        pendingTheme = next;
        // Eclipse circle-expand + theme haptic (10ms); instant under
        // reduced/manual-off or no View Transitions support.
        eclipseToggle(btnRef.current, () => { setTheme(next); setStoredTheme(next); });
      }}
    >
      {dark ? (
        <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
      ) : (
        <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
      )}
    </button>
  );
};

export default ThemeToggle;
