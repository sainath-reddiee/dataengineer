import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Coffee,
  FileText,
  GitCompare,
  GraduationCap,
  Home,
  Info,
  Library,
  Megaphone,
  Newspaper,
  Menu,
  Milestone,
  PenLine,
  Search,
  Target,
  Wrench,
  X,
} from 'lucide-react';
const SearchModal = lazy(() => import('@/components/SearchModal'));
const SupportModal = lazy(() => import('@/components/Support/SupportModal'));
import { useReadingList } from '@/hooks/useReadingList';
import { ADSENSE_REVIEW_MODE, isReviewAllowlistedTool } from '@/data/adsenseQualityGate';
import { FEATURED_TOOLS_NAV } from '@/data/featuredToolsNav';
import ThemeToggle from '@/components/ThemeToggle';
import SupportButton from '@/components/Support/SupportButton';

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

const MAIN_LINKS = [
  { name: 'Home', path: '/', icon: Home },
  { name: 'Articles', path: '/articles', icon: BookOpen },
  { name: 'Tools', path: '/tools', icon: Wrench },
  { name: 'Weekly', path: '/weekly', icon: Newspaper },
  { name: 'Advertise', path: '/advertise', icon: Megaphone },
  { name: 'About', path: '/about', icon: Info },
];

const LEARN_LINKS = [
  { name: 'Roadmaps', path: '/roadmaps', icon: Milestone },
  { name: 'Interview Prep', path: '/interview-prep', icon: GraduationCap },
  { name: 'Practice Tests', path: '/practice', icon: Target },
  { name: 'Cheat Sheets', path: '/cheatsheets', icon: FileText },
  { name: 'Glossary', path: '/glossary', icon: Library },
  { name: 'Compare', path: '/compare', icon: GitCompare },
  { name: 'Write for us', path: '/contribute', icon: PenLine },
  { name: 'Reading list', path: '/reading-list', icon: Bookmark },
];

// Mobile chrome v2 (19 Dec 2026 design): the 8 reference sections as
// scrollable rail chips (closed bar) and 2-column tiles (open menu).
// Weekly is in the tiles but not the rail — the rust-tint pill in the bar
// already carries it.
const SECTIONS = [
  { name: 'Glossary', path: '/glossary', descriptor: 'Terms, plainly defined' },
  { name: 'Compare', path: '/compare', descriptor: 'X vs Y, decided' },
  { name: 'How-to', path: '/how-to', descriptor: 'Step-by-step guides' },
  { name: 'Errors', path: '/errors', descriptor: 'Errors & fixes' },
  { name: 'Reference', path: '/reference', descriptor: 'Syntax & limits' },
  { name: 'Cheatsheets', path: '/cheatsheets', descriptor: 'One-page refs' },
  { name: 'Tools', path: '/tools', descriptor: 'Free, on-device' },
  { name: 'Weekly', path: '/weekly', descriptor: 'The Friday digest' },
];
const RAIL_SECTIONS = SECTIONS.filter((item) => item.path !== '/weekly');

// Editorial nav: plain text links with comfortable padding; the current page gets a rust underline.
const pillClass = (active) =>
  `relative inline-flex items-center gap-1.5 min-h-11 rounded px-3 text-[15px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-rust-500 ${
    active
      ? 'font-medium text-ink after:absolute after:inset-x-3 after:bottom-1.5 after:h-0.5 after:bg-rust-500'
      : 'text-ink-muted hover:bg-paper-300/60 hover:text-ink'
  }`;

const iconButtonClass =
  'inline-flex h-11 w-11 items-center justify-center rounded text-ink-muted transition-colors hover:bg-paper-300/60 hover:text-ink';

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

const Header = ({ topOffset = 0 }) => {
  const location = useLocation();
  const currentPath = location.pathname;
  const { count: readingListCount } = useReadingList();

  const [isMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLearnOpen, setLearnOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [isRailHidden, setRailHidden] = useState(false);

  const learnRef = useRef(null);
  const learnTimeout = useRef(null);
  const visibleMainLinks = MAIN_LINKS.filter(
    (item) => !ADSENSE_REVIEW_MODE || !REVIEW_HIDDEN_MAIN.has(item.path)
  );
  const visibleLearnLinks = LEARN_LINKS.filter(
    (item) => !ADSENSE_REVIEW_MODE || !REVIEW_HIDDEN_LEARN.has(item.path)
  );
  const visibleFeaturedTools = ADSENSE_REVIEW_MODE
    ? FEATURED_TOOLS_NAV.filter((tool) => isReviewAllowlistedTool(tool.slug))
    : FEATURED_TOOLS_NAV;
  // Rail/tiles honour the same AdSense gate as the Learn menu: gated
  // sections stay out of the header while review mode is on (the footer
  // keeps its owner-approved visible section links).
  const visibleSections = SECTIONS.filter(
    (item) => !ADSENSE_REVIEW_MODE || !REVIEW_HIDDEN_LEARN.has(item.path)
  );
  const visibleRailSections = RAIL_SECTIONS.filter(
    (item) => !ADSENSE_REVIEW_MODE || !REVIEW_HIDDEN_LEARN.has(item.path)
  );
  const isLearnActive = visibleLearnLinks.some((item) => isPathActive(currentPath, item.path));

  useEffect(() => {
    return () => {
      if (learnTimeout.current) clearTimeout(learnTimeout.current);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
        event.preventDefault();
        setIsSearchOpen(true);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (learnRef.current && !learnRef.current.contains(event.target)) {
        setLearnOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setLearnOpen(false);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    setLearnOpen(false);
    setMobileMenuOpen(false);
    setRailHidden(false);
    if (learnTimeout.current) clearTimeout(learnTimeout.current);
  }, [currentPath]);

  // Section rail: hide on scroll down, return on scroll up, so articles
  // keep full height. The Layout spacer reserves the rail's height, so
  // hiding it never shifts page content.
  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        if (y > 160 && y > lastY + 4) setRailHidden(true);
        else if (y < lastY - 4 || y <= 160) setRailHidden(false);
        lastY = y;
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Open menu: sheet scrolls internally, page behind it stays put.
  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = previous;
    };
  }, [isMenuOpen]);

  const openLearn = () => {
    if (learnTimeout.current) clearTimeout(learnTimeout.current);
    learnTimeout.current = setTimeout(() => {
      learnTimeout.current = null;
      setLearnOpen(true);
    }, 80);
  };

  const closeLearn = () => {
    if (learnTimeout.current) clearTimeout(learnTimeout.current);
    learnTimeout.current = setTimeout(() => {
      learnTimeout.current = null;
      setLearnOpen(false);
    }, 120);
  };

  const prefetchLearn = () => {
    import('@/pages/PracticeHubPage');
    import('@/pages/InterviewPrepHubPage');
  };

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header
      className="fixed left-0 right-0 z-[9999] border-b border-ink bg-paper"
      style={{ top: topOffset }}
    >
      <nav className="mx-auto flex h-14 max-w-6xl items-center gap-1.5 px-4 sm:px-6 lg:h-16 lg:gap-8" aria-label="Primary">
        <Link to="/" className="z-10 mr-auto flex min-h-11 min-w-0 shrink-0 items-center gap-2 rounded lg:mr-0" aria-label="DataEngineer Hub home">
          <span className="whitespace-nowrap font-serif text-[19px] font-semibold leading-none tracking-tight text-ink sm:text-[21px] lg:text-[23px]">
            DataEngineer <span className="text-rust-500 lg:text-ink">Hub</span>
          </span>
        </Link>

        {/* Mobile bar: logo · Weekly rust-tint pill · search · burger.
            Theme toggle lives in the open menu (frees 44px, ends the
            Weekly/search collision). Pill: #7F2F15 on #F8E4D9 = 7.37:1. */}
        <Link
          to="/weekly"
          className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-rust-100 px-3.5 text-[13px] font-bold text-rust-700 transition-colors hover:bg-rust-200 lg:hidden"
          aria-label="Data Stack Weekly digest"
          title="Data Stack Weekly"
        >
          <span className="h-[7px] w-[7px] rounded-full bg-rust-500" aria-hidden="true" />
          Weekly
        </Link>
        <button
          type="button"
          onClick={() => setIsSearchOpen(true)}
          className={`${iconButtonClass} shrink-0 lg:hidden`}
          aria-label="Search articles"
          title="Search"
        >
          <Search className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((open) => !open)}
          className={`${iconButtonClass} shrink-0 text-ink lg:hidden`}
          aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={isMenuOpen}
          aria-controls="mobile-menu"
        >
          {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>

        <div className="hidden flex-1 items-center justify-end gap-2 lg:flex">
          {visibleMainLinks
            .filter((item) => item.path !== '/about')
            .map((item) => (
              <Link
                key={item.path}
                to={item.path}
                onMouseEnter={() => {
                  if (item.path === '/tools') import('@/pages/ToolsHubPage');
                }}
                className={pillClass(isPathActive(currentPath, item.path))}
              >
                {item.name}
              </Link>
            ))}

          <div
            ref={learnRef}
            className="relative"
            onMouseEnter={() => {
              prefetchLearn();
              openLearn();
            }}
            onMouseLeave={closeLearn}
          >
            <button
              type="button"
              aria-expanded={isLearnOpen}
              aria-haspopup="true"
              aria-controls="learn-menu"
              onClick={() => setLearnOpen((open) => !open)}
              className={pillClass(isLearnActive || isLearnOpen)}
            >
              Learn
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isLearnOpen ? 'rotate-180' : ''}`} />
            </button>

            {isLearnOpen && (
                <div
                  id="learn-menu"
                  role="menu"
                  className="absolute right-0 top-full z-50 w-64 pt-2"
                >
                  <div className="space-y-0.5 rounded-md border border-paper-500 bg-paper-50 p-2 shadow-lg">
                  {visibleLearnLinks.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        role="menuitem"
                        className={`flex min-h-11 items-center gap-3 rounded px-3 text-[15px] transition-colors ${
                          isPathActive(currentPath, item.path)
                            ? 'bg-rust-50 text-rust-600'
                            : 'text-ink-soft hover:bg-paper-300 hover:text-ink'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="flex-1">{item.name}</span>
                        {item.path === '/reading-list' && readingListCount > 0 && (
                          <span className="min-w-[1.15rem] rounded-full bg-rust-500 px-1 text-center font-mono text-[10px] text-[#FAF8F4]">
                            {readingListCount}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                  </div>
                </div>
            )}
          </div>

          {visibleMainLinks
            .filter((item) => item.path === '/about')
            .map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={pillClass(isPathActive(currentPath, item.path))}
              >
                {item.name}
              </Link>
            ))}
        </div>

        <div className="hidden items-center gap-1 border-l border-paper-500 pl-6 lg:flex">
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded px-3 text-[15px] text-ink-muted transition-colors hover:bg-paper-300/60 hover:text-ink"
            title="Search (Ctrl+K)"
          >
            <Search className="h-4 w-4" />
            <span>Search</span>
            <kbd className="hidden rounded border border-paper-500 px-1.5 py-0.5 font-mono text-[10px] text-ink-faint xl:inline">
              Ctrl K
            </kbd>
          </button>

          <ThemeToggle />
          <button
            type="button"
            onClick={() => setIsSupportOpen(true)}
            className={`${iconButtonClass} text-rust-500 hover:text-rust-600`}
            title="Support DataEngineer Hub"
            aria-label="Buy me a coffee"
          >
            <Coffee className="h-4 w-4" />
          </button>
        </div>
      </nav>

      {/* Mobile section rail — scrollable chips, ink-fill active state.
          Height is fixed (53px incl. border) and reserved by the Layout
          spacer: 56px bar + 53px rail = 109px + 1px ink rule. */}
      {!isMenuOpen && (
        <div
          className={`overflow-hidden border-t border-paper-500 bg-paper transition-[max-height,opacity] duration-200 lg:hidden ${
            isRailHidden ? 'max-h-0 border-t-0 opacity-0' : 'max-h-[53px] opacity-100'
          }`}
        >
          <nav
            aria-label="Sections"
            className="flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {visibleRailSections.map((item) => {
              const active = isPathActive(currentPath, item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.path === '/tools' ? 'Free tools' : undefined}
                  className={`inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'border-ink bg-ink text-paper'
                      : 'border-paper-500 bg-paper-50 text-ink-body hover:border-rust-300 hover:text-rust-600'
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>
      )}

      {isMenuOpen && (
          <div
            id="mobile-menu"
            className="border-t border-paper-500 bg-paper shadow-lg lg:hidden"
          >
            <div
              className="mx-auto flex max-w-6xl flex-col overflow-y-auto overscroll-contain"
              style={{ maxHeight: `calc(100dvh - ${topOffset}px - 3.5rem)` }}
            >
              <div className="px-4 pb-4 pt-3.5 sm:px-6">
                {/* Full-width search first — the menu's most-used action. */}
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    setIsSearchOpen(true);
                  }}
                  className="flex min-h-12 w-full items-center gap-2.5 rounded-xl border border-paper-500 bg-paper-50 px-3.5 text-left text-[15px] text-ink-faint transition-colors hover:border-rust-300"
                >
                  <Search className="h-[18px] w-[18px] shrink-0" />
                  <span className="flex-1">Search articles, glossary, tools…</span>
                  <kbd className="rounded border border-paper-500 px-1.5 py-0.5 font-mono text-[10px] text-ink-faint">
                    Ctrl K
                  </kbd>
                </button>

                {/* Dark Weekly feature card. Explicit hexes so the card
                    stays dark in both themes, like the footer band. */}
                <div className="mt-3 rounded-2xl bg-[#161411] p-4 text-[#F6F1E8]">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-rust-300">
                    Data Stack Weekly · Fridays
                  </p>
                  <p className="mt-1.5 font-serif text-xl font-semibold leading-snug">
                    8–9 production write-ups, read in five minutes.
                  </p>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-[#D8D1C4]">
                    What changed, who should care, what it costs or breaks. Free forever, no spam.
                  </p>
                  <div className="mt-3.5 flex gap-2.5">
                    <Link
                      to="/weekly"
                      onClick={closeMenu}
                      className="inline-flex min-h-11 items-center rounded-full bg-rust-500 px-5 text-sm font-bold text-[#FAF8F4] transition-colors hover:bg-rust-600"
                    >
                      Subscribe free
                    </Link>
                    <Link
                      to="/weekly"
                      onClick={closeMenu}
                      className="inline-flex min-h-11 items-center rounded-full border border-[#FAF8F4]/40 px-4 text-sm font-semibold text-[#F6F1E8] transition-colors hover:border-[#FAF8F4]/70"
                    >
                      Past issues
                    </Link>
                  </div>
                </div>

                <p className="kicker mb-2 mt-5">Sections</p>
                <div className="grid grid-cols-2 gap-2">
                  {visibleSections.map((item) => {
                    const active = isPathActive(currentPath, item.path);
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={closeMenu}
                        aria-current={active ? 'page' : undefined}
                        className={`relative rounded-xl border bg-paper-50 px-3.5 py-3 transition-colors active:bg-paper-300 ${
                          active
                            ? 'border-rust-500 bg-rust-50 shadow-[inset_3px_0_0_#B4441F]'
                            : 'border-paper-500 hover:border-rust-300'
                        }`}
                      >
                        {active && (
                          <Check className="absolute right-3 top-3 h-4 w-4 text-rust-500" aria-hidden="true" />
                        )}
                        <span className={`block text-[15px] font-semibold ${active ? 'text-rust-600' : 'text-ink'}`}>
                          {item.name}
                        </span>
                        <span className="mt-0.5 block text-xs text-ink-faint">{item.descriptor}</span>
                      </Link>
                    );
                  })}
                </div>

                {visibleFeaturedTools.length > 0 && (
                  <>
                    <p className="kicker mb-2 mt-5">Free tools</p>
                    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0">
                      {visibleFeaturedTools.map((tool) => (
                        <Link
                          key={tool.slug}
                          to={tool.href}
                          onClick={closeMenu}
                          className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border border-paper-500 bg-paper-50 px-4 text-sm text-ink-soft transition-colors hover:border-rust-300 hover:text-rust-600"
                        >
                          {tool.title}
                        </Link>
                      ))}
                    </div>
                  </>
                )}

                <p className="kicker mb-1 mt-5">Site</p>
                <div>
                  <MenuRow
                    item={{ name: 'Articles', path: '/articles' }}
                    active={isPathActive(currentPath, '/articles')}
                    onClick={closeMenu}
                  />
                  {!ADSENSE_REVIEW_MODE && (
                    <MenuRow
                      item={{ name: 'Reading list', path: '/reading-list' }}
                      active={isPathActive(currentPath, '/reading-list')}
                      onClick={closeMenu}
                      trailing={
                        readingListCount > 0 ? (
                          <span className="rounded-full bg-rust-100 px-2 py-0.5 text-[11px] font-bold text-rust-700">
                            {readingListCount} saved
                          </span>
                        ) : (
                          <ChevronRight className="h-4 w-4 text-ink-faint" aria-hidden="true" />
                        )
                      }
                    />
                  )}
                  {visibleLearnLinks
                    .filter(
                      (item) =>
                        !['/cheatsheets', '/glossary', '/compare', '/reading-list'].includes(item.path)
                    )
                    .map((item) => (
                      <MenuRow
                        key={item.path}
                        item={item}
                        active={isPathActive(currentPath, item.path)}
                        onClick={closeMenu}
                      />
                    ))}
                  <div className="flex min-h-12 items-center gap-1 border-b border-paper-400/60 px-1 text-[15px] font-medium text-ink-soft">
                    <Link to="/about" onClick={closeMenu} className="rounded px-1 py-2 hover:text-rust-600">About</Link>
                    <span aria-hidden="true" className="text-ink-faint">·</span>
                    <Link to="/advertise" onClick={closeMenu} className="rounded px-1 py-2 hover:text-rust-600">Advertise</Link>
                    <span aria-hidden="true" className="text-ink-faint">·</span>
                    <Link to="/contact" onClick={closeMenu} className="rounded px-1 py-2 hover:text-rust-600">Contact</Link>
                    <ChevronRight className="ml-auto h-4 w-4 text-ink-faint" aria-hidden="true" />
                  </div>
                </div>
              </div>

              {/* Pinned bottom: rust coffee + theme toggle. */}
              <div className="sticky bottom-0 mt-auto flex gap-2.5 border-t border-paper-500 bg-paper px-4 py-3.5 sm:px-6">
                <SupportButton
                  variant="menuCta"
                  label="Buy me a coffee"
                  source="mobile_menu"
                  onBeforeOpen={closeMenu}
                />
                <div className="flex w-[52px] shrink-0 items-center justify-center rounded-full border border-paper-500 bg-paper-50">
                  <ThemeToggle />
                </div>
              </div>
            </div>
          </div>
      )}

      {(isSearchOpen || isSupportOpen) && (
        <Suspense fallback={null}>
          {isSearchOpen && <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />}
          {isSupportOpen && <SupportModal isOpen={isSupportOpen} onClose={() => setIsSupportOpen(false)} />}
        </Suspense>
      )}
    </header>
  );
};

const MenuRow = ({ item, active, onClick, trailing }) => (
  <Link
    to={item.path}
    onClick={onClick}
    aria-current={active ? 'page' : undefined}
    className={`flex min-h-12 items-center gap-3 border-b border-paper-400/60 px-1 text-[15px] font-medium transition-colors ${
      active ? 'text-rust-600' : 'text-ink-soft hover:text-ink'
    }`}
  >
    <span className="flex-1">{item.name}</span>
    {trailing || <ChevronRight className="h-4 w-4 text-ink-faint" aria-hidden="true" />}
  </Link>
);

export default Header;
