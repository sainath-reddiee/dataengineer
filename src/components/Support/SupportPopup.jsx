import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import CoffeeIcon from '@/components/Support/CoffeeIcon';
import { trackEvent } from '@/utils/analytics';

// Support prompt, Stackpile-adapted (24 Dec 2026): value-moment only,
// never on load, never blocking. Detail pages: >=55% scroll AND >=40s
// visible, or a copy after >=20s visible. One claim per session, long
// cooldowns, permanent "Don't ask again", max 4 shows/year. Suppressed
// while consent undecided / dialog open / tab hidden; deferral never
// burns the session claim. CTA goes to /support only.
const SESSION_KEY = 'deh_support_prompt_session_v1';
const STORE_KEY = 'deh_support_prompt_v1';
const DAY = 24 * 60 * 60 * 1000;
const HUBS = new Set([
  '/', '/articles', '/tools', '/concepts', '/glossary', '/compare',
  '/how-to', '/errors', '/reference', '/cheatsheets', '/interview-prep',
  '/practice', '/weekly', '/newsletter', '/advertise', '/support',
  '/about', '/contact', '/contribute', '/announcements', '/news',
  '/roadmaps', '/reading-list', '/certification', '/tag',
]);
const eligible = (path) =>
  !HUBS.has(path) &&
  !path.startsWith('/admin') &&
  !path.startsWith('/advertise') &&
  !path.startsWith('/announcements') &&
  !path.startsWith('/category/') &&
  !path.startsWith('/tag/');

function readStore() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch { return {}; }
}
function writeStore(patch) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify({ ...readStore(), ...patch })); } catch { /* private mode */ }
}
function blockedByStore() {
  const s = readStore();
  if (s.never) return true;
  if (s.until && Date.now() < s.until) return true;
  const yearAgo = Date.now() - 365 * DAY;
  return (s.shows || []).filter((t) => t > yearAgo).length >= 4;
}
function suppressedNow() {
  if (document.hidden) return true;
  try { if (!localStorage.getItem('cookie_consent')) return true; } catch { /* ignore */ }
  return Boolean(document.querySelector('[role="dialog"]:not([hidden])'));
}

const SupportPopup = () => {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  useEffect(() => {
    const check = () => setDialogOpen(Boolean(document.querySelector('[role="dialog"]:not([hidden])')));
    check();
    const mo = new MutationObserver(check);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  const shownRef = useRef(false);

  useEffect(() => {
    setVisible(false);
    shownRef.current = false;
    if (!eligible(pathname) || blockedByStore()) return undefined;
    try { if (sessionStorage.getItem(SESSION_KEY)) return undefined; } catch { /* ignore */ }
    let visibleMs = 0;
    let lastTick = Date.now();
    let copied = false;
    let timer = null;
    const scrollDepth = () => {
      const doc = document.documentElement;
      return doc.scrollTop / Math.max(1, doc.scrollHeight - doc.clientHeight);
    };
    const tryShow = () => {
      if (shownRef.current) return;
      const valueMoment =
        (scrollDepth() >= 0.55 && visibleMs >= 40000) ||
        (copied && visibleMs >= 20000);
      if (!valueMoment) return;
      if (suppressedNow() || blockedByStore()) {
        timer = window.setTimeout(tryShow, 5000);
        return;
      }
      shownRef.current = true;
      try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* ignore */ }
      const s = readStore();
      writeStore({ until: Date.now() + 30 * DAY, shows: [...(s.shows || []), Date.now()] });
      setVisible(true);
      trackEvent({ action: 'support_prompt_show', category: 'monetization', label: pathname });
    };
    const tick = () => {
      const now = Date.now();
      if (!document.hidden) visibleMs += now - lastTick;
      lastTick = now;
      tryShow();
    };
    const onCopy = () => { copied = true; tick(); };
    const interval = window.setInterval(tick, 2000);
    window.addEventListener('scroll', tick, { passive: true });
    document.addEventListener('copy', onCopy);
    return () => {
      window.clearInterval(interval);
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('scroll', tick);
      document.removeEventListener('copy', onCopy);
    };
  }, [pathname]);

  if (!visible || dialogOpen || typeof document === 'undefined') return null;

  const dismiss = (kind) => {
    setVisible(false);
    const s = readStore();
    if (kind === 'never') writeStore({ never: true });
    else if (kind === 'cta') writeStore({ until: Date.now() + 180 * DAY });
    else {
      const dismissals = (s.dismissals || 0) + 1;
      writeStore({ dismissals, until: Date.now() + (dismissals >= 2 ? 180 : 60) * DAY });
    }
    trackEvent({ action: `support_prompt_${kind}`, category: 'monetization', label: pathname });
  };

  return createPortal(
    <div
      role="complementary"
      aria-label="Support DataEngineer Hub"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[400] sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-[21rem]"
    >
      <div className="relative rounded-xl border border-paper-500 bg-paper-50 p-4 shadow-[0_16px_40px_rgba(27,26,23,0.18)]">
        <button
          type="button"
          onClick={() => dismiss('dismiss')}
          aria-label="Dismiss support prompt"
          className="absolute right-1 top-1 inline-flex h-11 w-11 items-center justify-center rounded text-ink-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="flex items-start gap-3 pr-10">
          <span className="deh-coffee-link shrink-0 text-rust-500">
            <CoffeeIcon className="h-6 w-6" />
          </span>
          <div>
            <p className="font-serif text-[17px] font-semibold text-ink">Did this help?</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              DataEngineer Hub stays free either way. If it saved you time,
              a coffee helps keep it that way.
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Link
            to="/support"
            onClick={() => dismiss('cta')}
            className="inline-flex min-h-11 items-center rounded-full bg-rust-500 px-4 text-sm font-semibold text-[#FAF8F4] transition-colors hover:bg-rust-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rust-500"
          >
            Buy me a coffee
          </Link>
          <button
            type="button"
            onClick={() => dismiss('dismiss')}
            className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-ink-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={() => dismiss('never')}
            className="inline-flex min-h-11 items-center rounded-full px-3 text-sm text-ink-faint hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500"
          >
            Don’t ask again
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default SupportPopup;
