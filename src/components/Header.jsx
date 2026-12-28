import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { AlertTriangle, ArrowRight, BookOpen, Bookmark, CheckCircle2, ChevronDown, ChevronRight, Heart, Info, Lightbulb, List, Mail, Map, Megaphone, Menu, MessagesSquare, Newspaper, PenLine, Scale, Search, Wrench, X, Zap } from 'lucide-react';
import CoffeeIcon from '@/components/Support/CoffeeIcon';
const SearchModal = lazy(() => import('@/components/SearchModal'));
// Warm the palette on intent (hover/focus of a search button): the lazy
// modal chunk and the search index both start downloading before the
// click, so first open renders results instead of a skeleton. The
// dynamic import keeps siteSearch out of the header chunk; both loaders
// cache their promise, so repeat calls are free.
let searchPrefetched = false;
const prefetchSearch = () => {
  // Touch tap synthesizes mouseenter/focus: don't download the 1.1MB search
  // index in the tap path on mobile (26 Dec lag audit). Desktop hover only;
  // search itself still loads on open.
  if (typeof window !== 'undefined' && !window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
  if (searchPrefetched) return;
  searchPrefetched = true;
  // On failure (dropped connection, stale chunk after a deploy) clear
  // the flag so the next hover/focus retries instead of never again.
  const retry = () => {
    searchPrefetched = false;
  };
  import('@/components/SearchModal').catch(retry);
  import('@/lib/siteSearch')
    .then((mod) => mod.prefetchSiteSearchIndex())
    .catch(retry);
};
import { useReadingList } from '@/hooks/useReadingList';
import { ADSENSE_REVIEW_MODE } from '@/data/adsenseQualityGate';
import ThemeToggle from '@/components/ThemeToggle';
import SupportButton from '@/components/Support/SupportButton';

// Header B — reference tiles / mega-menu (19 Dec 2026, owner add-ons same
// evening) + smart sticky reveal (20 Dec 2026, owner request): the bar
// hides while scrolling down and reappears immediately on scroll up, so
// navigation is always one upward flick away. No chip rail anywhere.
// Mobile bar =
// logo + solid rust Weekly + search + theme toggle + menu (toggle beside
// search, visible without opening the menu — owner request 24 Dec 2026);
// animated coffee link sits beside the toggle (Weekly pill yields
// below 480px so the 390px bar fits; Weekly stays in the menu card). Articles is first and prominent in both the
// mobile tile menu and the desktop Sections mega-panel.
//
// Section tiles/mega-panel intentionally list every section during AdSense
// review, matching the owner-approved visible footer section links
// (visibility != indexation; gated sections stay noindex). The Learn/site
// rows below still honour the review gate via REVIEW_HIDDEN_LEARN.
const REVIEW_HIDDEN_MAIN = new Set([
  // Commercial placements stay in the main nav. AdsBot still noindexes that URL.
]);
const REVIEW_HIDDEN_LEARN = new Set([
  '/roadmaps',
  '/glossary',
  '/compare',
  '/interview-prep',
  '/practice',
  '/contribute',
  '/reading-list',
]);

// No inventory counts in nav (U2 no-counts rule, 24 Dec 2026):
// labels say what the section is for, not how big it is. Articles
// first (owner priority), Weekly last in tiles — the bar button and
// dark card already carry it.
const SECTIONS = [
  { name: 'Articles', path: '/articles', descriptor: 'Production notes from real incidents', count: '', countLabel: 'READ FIRST' },
  { name: 'Concepts', path: '/concepts', descriptor: 'One path, in production order', count: '', countLabel: 'ONE PATH' },
  { name: 'Glossary', path: '/glossary', descriptor: 'Terms, plainly defined', count: '', countLabel: 'PLAINLY DEFINED' },
  { name: 'Technical Dictionary', path: '/technical-dictionary', descriptor: 'Tech words, like a friend would', count: '', countLabel: 'ANALOGY FIRST' },
  { name: 'Compare', path: '/compare', descriptor: 'X vs Y, decided', count: '', countLabel: 'WITH A VERDICT' },
  { name: 'How-to', path: '/how-to', descriptor: 'Step-by-step guides', count: '', countLabel: 'STEP BY STEP' },
  { name: 'Errors', path: '/errors', descriptor: 'Errors & fixes', count: '', countLabel: 'FIX FIRST' },
  { name: 'Reference', path: '/reference', descriptor: 'Syntax & limits', count: '', countLabel: 'CHECK IN SECONDS' },
  { name: 'Cheatsheets', path: '/cheatsheets', descriptor: 'One-page refs', count: '', countLabel: 'KEEP OPEN' },
  { name: 'Tools', path: '/tools', descriptor: 'Free, on-device', count: '', countLabel: 'ON-DEVICE' },
  { name: 'Interview Prep', path: '/interview-prep', descriptor: 'Tracks, traps & drills', count: '', countLabel: 'TRACKS' },
  { name: 'Weekly', path: '/weekly', descriptor: 'The Friday digest', count: 'FRI', countLabel: 'FRIDAYS' },
];
// Desktop mega-panel grid: Weekly gets the dark column instead of a cell.
const MEGA_SECTIONS = SECTIONS.filter((item) => item.path !== '/weekly');


// Concept A compact grouped index (owner pick, 26 Dec 2026): every
// destination exactly once — Weekly only in the strip above the groups,
// Interview Prep only under Practice & tools (the old tile + site-row
// duplicate is gone). Icons are decorative; labels carry the meaning.
const MENU_GROUPS = [
  {
    title: 'Learn',
    items: [
      { name: 'Articles', path: '/articles', Icon: Newspaper },
      { name: 'Concepts', path: '/concepts', Icon: Lightbulb },
      { name: 'Glossary', path: '/glossary', Icon: BookOpen },
      { name: 'Technical Dictionary', path: '/technical-dictionary', Icon: MessagesSquare },
      { name: 'Compare', path: '/compare', Icon: Scale },
      { name: 'How-to', path: '/how-to', Icon: ArrowRight },
      { name: 'Errors', path: '/errors', Icon: AlertTriangle },
      { name: 'Reference', path: '/reference', Icon: List },
      { name: 'Cheatsheets', path: '/cheatsheets', Icon: Zap },
    ],
  },
  {
    title: 'Practice & tools',
    items: [
      { name: 'Tools', path: '/tools', Icon: Wrench },
      { name: 'Interview Prep', path: '/interview-prep', Icon: MessagesSquare },
      { name: 'Roadmaps', path: '/roadmaps', Icon: Map },
      { name: 'Practice Tests', path: '/practice', Icon: CheckCircle2 },
    ],
  },
  {
    title: 'Read & write',
    items: [
      { name: 'Write for us', path: '/contribute', Icon: PenLine },
      { name: 'Reading list', path: '/reading-list', Icon: Bookmark },
    ],
  },
  {
    title: 'Site',
    items: [
      { name: 'About', path: '/about', Icon: Info },
      { name: 'Advertise', path: '/advertise', Icon: Megaphone },
      { name: 'Support', path: '/support', Icon: Heart },
      { name: 'Contact', path: '/contact', Icon: Mail },
    ],
  },
];

// Editorial nav: plain text links; the current page gets a rust underline.
const navLinkClass = (active) =>
  `relative inline-flex min-h-11 items-center rounded px-2.5 text-[15px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-rust-500 ${
    active
      ? 'font-medium text-ink after:absolute after:inset-x-2.5 after:bottom-1.5 after:h-0.5 after:bg-rust-500'
      : 'text-ink-muted hover:bg-paper-300/60 hover:text-ink'
  }`;

const iconButtonClass =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded text-ink-muted transition-colors hover:bg-paper-300/60 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500';

const isPathActive = (pathname, path) => {
  if (path === '/') return pathname === '/';
  if (path === '/articles') {
    return (
      pathname.startsWith('/articles') ||
      pathname.startsWith('/category/') ||
      pathname.startsWith('/tag/')
    );
  }
  return pathname === path || pathname.startsWith(`${path}/`);
};

const Header = () => {
  const location = useLocation();
  const currentPath = location.pathname;
  const { count: readingListCount } = useReadingList();

  const [isMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSectionsOpen, setSectionsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  // Smart sticky state: hidden while scrolling down, revealed on scroll
  // up; elevated = shadow once past the top of the page.
  const [headerHidden, setHeaderHidden] = useState(false);
  const [headerElevated, setHeaderElevated] = useState(false);
  // Single source of truth for header visibility (shaking fix,
  // 25 Dec 2026): every flip is published synchronously — before the
  // React commit that starts the 180ms slide — as
  // <html data-header-hidden> + --deh-header-h (bar height, 56/66px)
  // + a 'deh-header-visibility' event. The sticky story sheet and the
  // reading run-bar derive their top from that published state, never
  // by sampling the header's class/rect on scroll (which read one
  // flip behind and jumped them 56px the wrong way). A settle
  // re-publish after the transition (timer + transitionend) lets
  // consumers re-sync idempotently once the slide finishes.
  const headerHiddenRef = useRef(false);
  const headerLastFlipAtRef = useRef(0);
  const headerSettleTimerRef = useRef(null);
  const publishHeaderState = useCallback((hidden) => {
    const root = document.documentElement;
    const height = window.innerWidth >= 1024 ? 66 : 56;
    root.dataset.headerHidden = hidden ? 'true' : 'false';
    root.style.setProperty('--deh-header-h', `${height}px`);
    document.dispatchEvent(new CustomEvent('deh-header-visibility', {
      detail: { hidden, height },
    }));
  }, []);
  // Returns true when the flip was applied. Scroll-driven flips are
  // dwell-gated (300ms minimum between flips, so a direction reversal
  // cannot flip-flop); forced reveals (near top, menu/modal lock,
  // keyboard focus, route change) always apply immediately.
  const applyHeaderHidden = useCallback((next, { force = false } = {}) => {
    if (headerHiddenRef.current === next) return false;
    const now = performance.now();
    if (!force && now - headerLastFlipAtRef.current < 300) return false;
    headerHiddenRef.current = next;
    headerLastFlipAtRef.current = now;
    publishHeaderState(next);
    setHeaderHidden(next);
    if (headerSettleTimerRef.current) clearTimeout(headerSettleTimerRef.current);
    headerSettleTimerRef.current = setTimeout(() => {
      headerSettleTimerRef.current = null;
      publishHeaderState(headerHiddenRef.current);
    }, 200);
    return true;
  }, [publishHeaderState]);
  const headerLockedRef = useRef(false);
  headerLockedRef.current =
    isMenuOpen || isSectionsOpen || isSearchOpen;

  const sectionsRef = useRef(null);
  const sectionsTimeout = useRef(null);
  // Search-open mirror for the document Esc handler (registered once),
  // plus a hover-suppression latch: closing search restores focus to
  // the opener and the overlay vanishing under a stationary pointer
  // can re-fire mouseenter on the Sections button — that must not
  // reopen the panel over the page. Cleared when the pointer leaves
  // the button, or on an explicit click.
  const searchOpenRef = useRef(false);
  const sectionsSuppressRef = useRef(false);
  const menuButtonRef = useRef(null);
  const menuPanelRef = useRef(null);
  const menuCloseRef = useRef(null);
  const sectionsButtonRef = useRef(null);

  const isSectionActive = SECTIONS.some(
    (item) => item.path !== '/articles' && item.path !== '/tools' && item.path !== '/weekly' && isPathActive(currentPath, item.path)
  );

  useEffect(() => {
    return () => {
      if (sectionsTimeout.current) clearTimeout(sectionsTimeout.current);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      const target = event.target;
      const editable =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
      if (editable) return; // Ctrl-K belongs to the field/editor
      event.preventDefault();
      setIsSearchOpen(true);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (sectionsRef.current && !sectionsRef.current.contains(event.target)) {
        setSectionsOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key !== 'Escape') return;
      // The search palette owns Esc while open; closing menus or
      // stealing focus underneath it is what resurfaced the panel.
      if (searchOpenRef.current) return;
      // Panel unmounts on close: if focus was inside it, land back on
      // the Sections button instead of dropping to <body>. Esc pressed
      // elsewhere must not steal focus.
      const panel = document.getElementById('sections-panel');
      if (panel?.contains(document.activeElement)) {
        sectionsButtonRef.current?.focus();
      }
      setSectionsOpen(false);
      setMobileMenuOpen((open) => {
        if (open) menuButtonRef.current?.focus();
        return false;
      });
    };

    document.addEventListener('click', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    setSectionsOpen(false);
    setMobileMenuOpen(false);
    setIsSearchOpen(false);
    applyHeaderHidden(false, { force: true });
    if (sectionsTimeout.current) clearTimeout(sectionsTimeout.current);
  }, [currentPath, applyHeaderHidden]);

  // Opening search closes the Sections panel + mobile menu outright
  // (Ctrl+K over a hover-open panel left it mounted behind the
  // palette, covering the page again on Esc) and latches hover
  // suppression so focus return / pointer re-entry cannot reopen it.
  useEffect(() => {
    searchOpenRef.current = isSearchOpen;
    if (!isSearchOpen) {
      // The overlay-vanish mouseenter fires immediately on close;
      // after that window, hover must work normally again.
      if (!sectionsSuppressRef.current) return undefined;
      const timer = setTimeout(() => {
        sectionsSuppressRef.current = false;
      }, 400);
      return () => clearTimeout(timer);
    }
    sectionsSuppressRef.current = true;
    if (sectionsTimeout.current) clearTimeout(sectionsTimeout.current);
    sectionsTimeout.current = null;
    setSectionsOpen(false);
    setMobileMenuOpen(false);
  }, [isSearchOpen]);

  // Mobile menu locks background scroll (search already does) and
  // closing returns to the exact scroll place it was opened from —
  // the fixed overlay never grows the document, so nothing shifts;
  // the restore only corrects drift (e.g. iOS rubber-banding), and
  // only when the route did not change under it (link tap navigates).
  const menuScrollRef = useRef(null);
  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const y = window.scrollY;
    menuScrollRef.current = { y, path: currentPath };
    // iOS Safari ignores body overflow:hidden for background scroll:
    // pin the body at the current offset (fixed + negative top) so
    // the page behind cannot move, then restore the exact place.
    const body = document.body;
    const root = document.documentElement;
    const prev = {
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      rootOverflow: root.style.overflow,
      rootOverscroll: root.style.overscrollBehavior,
    };
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${y}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    root.style.overflow = 'hidden';
    root.style.overscrollBehavior = 'none';
    return () => {
      body.style.overflow = prev.bodyOverflow;
      body.style.position = prev.bodyPosition;
      body.style.top = prev.bodyTop;
      body.style.left = prev.bodyLeft;
      body.style.right = prev.bodyRight;
      body.style.width = prev.bodyWidth;
      root.style.overflow = prev.rootOverflow;
      root.style.overscrollBehavior = prev.rootOverscroll;
      const saved = menuScrollRef.current;
      menuScrollRef.current = null;
      if (saved && saved.path === window.location.pathname) {
        window.scrollTo(0, saved.y);
      }
    };
  }, [isMenuOpen, currentPath]);

  // Menu dialog behaviour: initial focus on Close, Tab trapped inside
  // the panel, resize across the desktop breakpoint closes (overlay is
  // lg:hidden — otherwise body stays scroll-locked with no visible menu).
  useEffect(() => {
    if (!isMenuOpen) return undefined;
    menuCloseRef.current?.focus({ preventScroll: true });
    const onResize = () => { if (window.innerWidth >= 1024) setMobileMenuOpen(false); };
    const onTab = (event) => {
      if (event.key !== 'Tab' || !menuPanelRef.current) return;
      const focusables = menuPanelRef.current.querySelectorAll(
        'a[href], button:not([disabled])'
      );
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('keydown', onTab);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('keydown', onTab);
    };
  }, [isMenuOpen]);

  // Reveal whenever a menu/modal locks the header open.
  useEffect(() => {
    if (headerLockedRef.current) applyHeaderHidden(false, { force: true });
  }, [isMenuOpen, isSectionsOpen, isSearchOpen, applyHeaderHidden]);

  // Publish the initial state (and re-publish the bar height when a
  // resize crosses the 1024px breakpoint) so sheet/run-bar consumers
  // never have to guess. Unmount removes the published state rather
  // than leaving a stale hidden flag behind.
  useEffect(() => {
    publishHeaderState(headerHiddenRef.current);
    const onResize = () => publishHeaderState(headerHiddenRef.current);
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      if (headerSettleTimerRef.current) clearTimeout(headerSettleTimerRef.current);
      delete document.documentElement.dataset.headerHidden;
      document.documentElement.style.removeProperty('--deh-header-h');
    };
  }, [publishHeaderState]);

  // Hide on scroll down, reveal on scroll up. Always visible near the
  // top (<80px); rAF-throttled passive listener. Hysteresis (shaking
  // fix): accumulated delta must exceed +24px to hide and -16px to
  // reveal (was +8/-4, so a ~9px reversal flip-flopped the bar), plus
  // the 300ms dwell in applyHeaderHidden. A dwell-blocked flip keeps
  // its accumulated delta, so continued scrolling in that direction
  // still flips once the dwell expires; stopping leaves the bar as-is
  // instead of shaking. Reveal-on-scroll-up feel is preserved: a
  // genuine upward flick accumulates past -16px immediately.
  useEffect(() => {
    let lastY = Math.max(0, window.scrollY);
    let accumulated = 0;
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = Math.max(0, window.scrollY);
      const delta = y - lastY;
      lastY = y;
      setHeaderElevated((prev) => (prev === (y > 80) ? prev : y > 80));
      const focusInside =
        sectionsRef.current?.contains(document.activeElement) &&
        document.activeElement !== document.body;
      if (y < 80 || headerLockedRef.current || focusInside) {
        accumulated = 0;
        applyHeaderHidden(false, { force: true });
        return;
      }
      if ((delta > 0 && accumulated < 0) || (delta < 0 && accumulated > 0)) {
        accumulated = 0;
      }
      accumulated += delta;
      if (y > 120 && accumulated > 24) {
        if (headerHiddenRef.current || applyHeaderHidden(true)) accumulated = 0;
      } else if (accumulated < -16) {
        if (!headerHiddenRef.current || applyHeaderHidden(false)) accumulated = 0;
      }
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [applyHeaderHidden]);

  const openSections = () => {
    if (sectionsSuppressRef.current || searchOpenRef.current) return;
    if (sectionsTimeout.current) clearTimeout(sectionsTimeout.current);
    sectionsTimeout.current = setTimeout(() => {
      sectionsTimeout.current = null;
      setSectionsOpen(true);
    }, 80);
  };

  const closeSections = () => {
    if (sectionsTimeout.current) clearTimeout(sectionsTimeout.current);
    sectionsTimeout.current = setTimeout(() => {
      sectionsTimeout.current = null;
      const panel = document.getElementById('sections-panel');
      if (panel?.contains(document.activeElement)) return;
      setSectionsOpen(false);
    }, 140);
  };

  const closeMenu = () => setMobileMenuOpen(false);
  const closeMenuAndRefocus = () => {
    setMobileMenuOpen(false);
    requestAnimationFrame(() => menuButtonRef.current?.focus({ preventScroll: true }));
  };

  return (
    // Smart sticky header: in normal flow (no CLS, no spacer), sticks to
    // the top, slides away on scroll down and back on scroll up. The
    // mega-panel and mobile menu anchor to it and lock it visible.
    // Keyboard focus inside always reveals it.
    <header
      ref={sectionsRef}
      onFocus={() => applyHeaderHidden(false, { force: true })}
      onTransitionEnd={(event) => {
        // Slide settled: re-publish so sheet/run-bar re-sync to the
        // same source of truth after the transition (idempotent).
        if (event.propertyName === 'transform') {
          publishHeaderState(headerHiddenRef.current);
        }
      }}
      style={{ borderColor: 'var(--deh-header-border)' }}
      className={`sticky top-0 z-40 border-b bg-paper transition-transform duration-[180ms] ease-out motion-reduce:transition-none ${
        headerHidden && !isMenuOpen ? 'pointer-events-none -translate-y-full' : 'translate-y-0'
      } ${
        headerElevated && !headerHidden
          ? 'shadow-[0_8px_24px_rgba(27,26,23,0.10)]'
          : ''
      }`}
    >
      <nav
        className="mx-auto flex h-14 deh-frame items-center gap-1 pl-3 pr-1 sm:pl-6 sm:pr-2 lg:h-[66px] lg:gap-2 lg:px-6"
        aria-label="Primary"
      >
        <Link
          to="/"
          className="mr-auto flex min-h-11 shrink-0 items-center rounded lg:mr-4"
          aria-label="DataEngineer Hub home"
          aria-current={currentPath === '/' ? 'page' : undefined}
        >
          <span className="whitespace-nowrap font-serif text-[17px] font-semibold leading-none tracking-tight text-ink min-[380px]:text-[19.5px] lg:text-[23px]">
            DataEngineer <span className="text-rust-500">Hub</span>
          </span>
        </Link>

        {/* Mobile bar: logo · solid rust Weekly · search · theme toggle ·
            menu. 360px budget: pl-3 12 + logo ~140 (17px) + gaps 4x4 +
            Weekly ~70 (px-2.5, 13.5px) + search 44 + toggle 44 + menu 44
            + pr-1 4 ≈ 342px — fits with slack, no collision. */}
        <Link
          to="/weekly"
          className="hidden min-h-11 shrink-0 items-center whitespace-nowrap rounded-md bg-rust-500 px-2.5 text-[13.5px] sm:px-3 font-semibold text-[#FAF8F4] transition-colors hover:bg-rust-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rust-500 min-[480px]:inline-flex lg:hidden"
          aria-label="Data Stack Weekly digest"
          aria-current={isPathActive(currentPath, '/weekly') ? 'page' : undefined}
          title="Data Stack Weekly"
        >
          Weekly
        </Link>
        <button
          type="button"
          onClick={() => setIsSearchOpen(true)}
          onMouseEnter={prefetchSearch}
          onFocus={prefetchSearch}
          className={`${iconButtonClass} lg:hidden`}
          aria-label="Search articles"
          data-deh-search-trigger
          title="Search"
        >
          <Search className="h-5 w-5" />
        </button>
        <ThemeToggle className="lg:hidden" />
        <Link
          to="/support"
          className={`${iconButtonClass} deh-coffee-link text-rust-500 hover:text-rust-600 dark:text-rust-300 lg:hidden`}
          title="Support DataEngineer Hub"
          aria-label="Buy me a coffee — support DataEngineer Hub"
          aria-current={isPathActive(currentPath, '/support') ? 'page' : undefined}
        >
          <CoffeeIcon className="h-5 w-5" />
        </Link>
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMobileMenuOpen((open) => !open)}
          className={`${iconButtonClass} text-ink lg:hidden`}
          aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={isMenuOpen}
          aria-controls="mobile-menu"
        >
          {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>

        {/* Desktop nav (Header B): Articles / Tools / Weekly prominent /
            Sections mega-panel / Advertise / About. */}
        <div className="hidden flex-1 items-center gap-1 lg:flex">
          <Link
            to="/articles"
            aria-current={isPathActive(currentPath, '/articles') ? 'page' : undefined}
            className={navLinkClass(isPathActive(currentPath, '/articles'))}
          >
            Articles
          </Link>
          <Link
            to="/tools"
            onMouseEnter={() => import('@/pages/ToolsHubPage')}
            aria-current={isPathActive(currentPath, '/tools') ? 'page' : undefined}
            className={navLinkClass(isPathActive(currentPath, '/tools'))}
          >
            Tools
          </Link>
          <Link
            to="/weekly"
            aria-current={isPathActive(currentPath, '/weekly') ? 'page' : undefined}
            className={`relative inline-flex min-h-11 items-center rounded px-2.5 text-[15px] font-semibold text-rust-600 transition-colors hover:bg-rust-50 hover:text-rust-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500 dark:text-rust-300 dark:hover:bg-paper-300/60 ${
              isPathActive(currentPath, '/weekly')
                ? 'after:absolute after:inset-x-2.5 after:bottom-1.5 after:h-0.5 after:bg-rust-500'
                : ''
            }`}
          >
            Weekly
          </Link>

          <div
            onMouseEnter={openSections}
            onMouseLeave={() => {
              sectionsSuppressRef.current = false;
              closeSections();
            }}
          >
            <button
              ref={sectionsButtonRef}
              type="button"
              aria-expanded={isSectionsOpen}
              aria-haspopup="true"
              aria-controls="sections-panel"
              onClick={() => {
                sectionsSuppressRef.current = false;
                setSectionsOpen((open) => !open);
              }}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-md border px-3.5 text-[15px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rust-500 ${
                isSectionsOpen || isSectionActive
                  ? 'border-ink bg-rust-50 text-ink dark:bg-paper-300'
                  : 'border-ink bg-paper text-ink hover:bg-rust-50 dark:hover:bg-paper-300'
              }`}
            >
              Sections
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${isSectionsOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {!REVIEW_HIDDEN_MAIN.has('/advertise') && (
            <Link
              to="/advertise"
              aria-current={isPathActive(currentPath, '/advertise') ? 'page' : undefined}
              className={navLinkClass(isPathActive(currentPath, '/advertise'))}
            >
              Advertise
            </Link>
          )}
          <Link
            to="/about"
            aria-current={isPathActive(currentPath, '/about') ? 'page' : undefined}
            className={navLinkClass(isPathActive(currentPath, '/about'))}
          >
            About
          </Link>
        </div>

        <div className="hidden items-center gap-1 lg:flex">
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            onMouseEnter={prefetchSearch}
            onFocus={prefetchSearch}
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-paper-500 bg-paper-50 px-3.5 text-sm text-ink-muted transition-colors hover:border-rust-300 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500"
            data-deh-search-trigger
            title="Search (Ctrl+K)"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Search</span>
            <kbd className="hidden rounded border border-paper-500 px-1.5 py-0.5 font-mono text-[10px] text-ink-faint xl:inline">
              Ctrl K
            </kbd>
          </button>
          <ThemeToggle className="border border-paper-500 bg-paper-50 hover:border-rust-300 hover:bg-paper-50" />
          <Link
            to="/support"
            className={`${iconButtonClass} deh-coffee-link text-rust-500 hover:text-rust-600 dark:text-rust-300`}
            title="Support DataEngineer Hub"
            aria-label="Buy me a coffee — support DataEngineer Hub"
            aria-current={isPathActive(currentPath, '/support') ? 'page' : undefined}
          >
            <CoffeeIcon className="h-5 w-5" />
          </Link>
        </div>
      </nav>

      {/* Desktop Sections mega-panel: dark Weekly column + 3-col section
          grid, Articles first and double-width. Hover or click opens,
          Esc / click-outside / route change closes. Anchored to the
          sticky header; opening it locks the bar visible. */}
      {isSectionsOpen && (
        <div
          id="sections-panel"
          className="absolute inset-x-0 top-full z-50 hidden max-h-[calc(100dvh_-_66px_-_var(--deh-consent-h,0px))] overflow-y-auto overscroll-contain lg:block"
          onMouseEnter={openSections}
          onMouseLeave={closeSections}
        >
          <div className="mx-auto deh-frame px-6">
            <div className="grid grid-cols-[320px_1fr] border border-paper-500 border-t-0 bg-paper-50 shadow-[0_24px_48px_rgba(27,26,23,0.10)]">
              <div className="bg-[#161411] p-7 text-[#F6F1E8]">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-rust-300">
                  Data Stack Weekly · Fridays
                </p>
                <p className="mt-3 font-serif text-[26px] font-semibold leading-snug">
                  What changed in the data stack this week.
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-[#D8D1C4]">
                  What changed, who should care, what it costs or breaks. No spam.
                </p>
                <Link
                  to="/weekly"
                  className="mt-5 inline-flex min-h-11 items-center rounded-md bg-rust-500 px-5 text-[14.5px] font-semibold text-[#FAF8F4] transition-colors hover:bg-rust-600"
                >
                  Subscribe free
                </Link>
                <Link
                  to="/weekly"
                  className="mt-3.5 block text-[13.5px] text-[#F6F1E8] underline underline-offset-[3px] hover:text-rust-300"
                >
                  Read the latest issue →
                </Link>
              </div>

              <div className="grid grid-cols-3 px-2.5 py-3">
                {MEGA_SECTIONS.map((item, index) => {
                  const active = isPathActive(currentPath, item.path);
                  const featured = index === 0; // Articles, double-width
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      aria-current={active ? 'page' : undefined}
                      className={`group border-b border-paper-500 px-5 py-4 transition-colors hover:bg-rust-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-rust-500 dark:hover:bg-paper-300 ${
                        featured ? 'col-span-2' : ''
                      } ${index >= MEGA_SECTIONS.length - 3 ? 'border-b-0' : ''} ${
                        active ? 'bg-rust-50 dark:bg-paper-300' : ''
                      }`}
                    >
                      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-rust-600 dark:text-rust-300">
                        {item.countLabel}
                        {active && <span className="ml-2">● You are here</span>}
                      </span>
                      <span
                        className={`mt-1 block font-serif font-semibold tracking-tight text-ink group-hover:text-rust-600 dark:group-hover:text-rust-300 ${
                          featured ? 'text-[26px]' : 'text-[20px]'
                        }`}
                      >
                        {item.name}
                      </span>
                      <span className="mt-1 block text-[13px] leading-relaxed text-ink-muted">
                        {item.descriptor}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile menu: FIXED viewport overlay directly under the bar,
          portalled to <body> (the header's slide transform would
          otherwise become its containing block). Visible instantly at
          any scroll position — never document-anchored, never pushes
          content, no scroll-to-top needed. The panel scrolls itself;
          closing restores the exact scroll place (effect above).
          Search first, dark Weekly card, Articles featured tile, then
          the 2-column section tiles, site rows, coffee at the end. */}
      {isMenuOpen && createPortal(
        <div className="fixed inset-0 z-[90] lg:hidden">
          <button
            type="button"
            aria-hidden="true"
            tabIndex={-1}
            onClick={closeMenuAndRefocus}
            className="absolute inset-0 h-full w-full cursor-default bg-[rgba(27,26,23,0.45)]"
          />
          <div
            ref={menuPanelRef}
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="absolute inset-x-0 bottom-[var(--deh-consent-h,0px)] top-0 overflow-y-auto overscroll-contain bg-paper shadow-[0_24px_48px_rgba(27,26,23,0.18)] [touch-action:pan-y] [-webkit-overflow-scrolling:touch]"
          >
          <div className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-paper-500 bg-paper px-4 pt-[env(safe-area-inset-top,0px)] sm:px-6">
            <span className="font-serif text-[17px] font-semibold text-ink">Menu</span>
            <button
              ref={menuCloseRef}
              type="button"
              onClick={closeMenuAndRefocus}
              aria-label="Close menu"
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-md px-3 text-[15px] font-semibold text-ink transition-colors hover:text-rust-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500"
            >
              <X className="h-6 w-6" aria-hidden="true" />
              Close
            </button>
          </div>
          <div className="mx-auto deh-frame px-3.5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-2.5 sm:px-6">
            <button
              type="button"
              onMouseEnter={prefetchSearch}
              onFocus={prefetchSearch}
              onClick={(event) => {
                // Focus first: the menu unmounts on open, and the
                // palette restores focus to whatever was focused —
                // without this it would fall back to <body>.
                event.currentTarget.focus();
                closeMenu();
                setIsSearchOpen(true);
              }}
              className="flex min-h-12 w-full items-center gap-2.5 rounded-lg border border-paper-500 bg-paper-50 px-4 text-left text-[15px] text-ink-muted transition-colors hover:border-rust-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500"
            >
              <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="flex-1">Search articles, glossary, tools…</span>
            </button>

            {/* Weekly exactly once: compact dark strip (Concept A). */}
            <Link
              to="/weekly"
              onClick={closeMenu}
              aria-current={isPathActive(currentPath, '/weekly') ? 'page' : undefined}
              className="mt-2 flex min-h-11 items-center gap-3 rounded-xl bg-[#161411] px-3.5 py-2.5 text-[#F6F1E8] transition-colors hover:bg-[#241f19] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rust-500"
            >
              <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-rust-300">
                Weekly
              </span>
              <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">
                Data Stack Weekly
              </span>
              <span className="hidden font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#D8D1C4] min-[380px]:inline">
                Free · Fridays
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>

            {MENU_GROUPS.map((group) => {
              const items = group.items.filter(
                (item) => !ADSENSE_REVIEW_MODE || !REVIEW_HIDDEN_LEARN.has(item.path)
              );
              if (!items.length) return null;
              return (
                <section key={group.title} className="mt-3.5" aria-label={group.title}>
                  <h2 className="px-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                    {group.title}
                  </h2>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {items.map((item) => (
                      <CompactMenuTile
                        key={item.path}
                        item={item}
                        active={isPathActive(currentPath, item.path)}
                        onClick={closeMenu}
                        trailing={
                          item.path === '/reading-list' && readingListCount > 0 ? (
                            <span className="rounded-full bg-rust-100 px-1.5 py-0.5 text-[10px] font-bold text-rust-700">
                              {readingListCount}
                            </span>
                          ) : undefined
                        }
                      />
                    ))}
                  </div>
                </section>
              );
            })}

            {/* Coffee at the end of the menu (not pinned/sticky). The theme
                toggle lives in the bar beside search, not in here. */}
            <div className="mt-3.5 flex gap-2.5">
              <SupportButton
                variant="menuCta"
                label="Buy me a coffee"
                source="mobile_menu"
                onBeforeOpen={closeMenu}
              />
            </div>
          </div>
          </div>
        </div>,
        document.body
      )}

      {isSearchOpen && (
        <Suspense fallback={null}>
          <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
        </Suspense>
      )}
    </header>
  );
};

// Compact grouped-index tile (Concept A, owner pick 26 Dec 2026):
// one-line label + icon + chevron, 44px target, active state inverts.
// No descriptors — the group heading carries the context.
const CompactMenuTile = ({ item, active, onClick, trailing }) => {
  const { Icon } = item;
  return (
    <Link
      to={item.path}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      aria-label={item.path === '/tools' ? 'Free tools' : undefined}
      data-menu-dest={item.path}
      className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-[14.5px] font-semibold tracking-tight transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rust-500 ${
        active
          ? 'border-ink bg-ink text-paper'
          : 'border-paper-500 bg-paper-50 text-ink hover:border-rust-300 active:bg-paper-300'
      }`}
    >
      <Icon
        className={`h-[17px] w-[17px] shrink-0 ${active ? 'text-rust-300 dark:text-rust-600' : 'text-rust-600 dark:text-rust-300'}`}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1 truncate">{item.name}</span>
      {trailing || (
        <ChevronRight
          className={`h-4 w-4 shrink-0 ${active ? 'opacity-70' : 'text-ink-faint'}`}
          aria-hidden="true"
        />
      )}
    </Link>
  );
};

export default Header;
