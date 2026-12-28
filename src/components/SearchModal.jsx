// src/components/SearchModal.jsx
//
// ⌘K site search across every section (articles, tools, how-to, glossary,
// compare, cheatsheets, reference, errors, weekly). The index is prebuilt
// at build time (scripts/generate-site-search-index.js) and lazy-loaded as
// its own chunk on first open — no backend, no WordPress API call, instant
// ranked results as you type. Ranking/grouping lives in @/lib/siteSearch.
//
// Cream/rust editorial system via the semantic paper/ink/rust tokens, so
// light and dark themes both hold. Full-screen on mobile, centred panel on
// desktop. Combobox/listbox ARIA pattern with a focus trap; ↑ ↓ Enter Esc.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { delayedSkeleton } from '@/motion/ambient';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Clock,
  FileText,
  GitCompare,
  GraduationCap,
  Library,
  ListChecks,
  MessagesSquare,
  Newspaper,
  ScrollText,
  Search,
  TrendingUp,
  Wrench,
  X,
} from 'lucide-react';
import {
  POPULAR,
  POPULAR_QUERIES,
  SECTIONS,
  SECTION_BASE,
  SECTION_LABEL,
  highlightSegments,
  loadSiteSearchIndex,
  searchIndex,
} from '@/lib/siteSearch';

const RECENT_KEY = 'deh-search-recent';
const MAX_RECENT = 5;

const SECTION_ICON = {
  article: FileText,
  tool: Wrench,
  howto: ListChecks,
  glossary: Library,
  technicaldictionary: MessagesSquare,
  compare: GitCompare,
  cheatsheet: BookOpen,
  reference: ScrollText,
  errors: AlertTriangle,
  concept: GraduationCap,
  practice: ClipboardCheck,
  interview: MessagesSquare,
  weekly: Newspaper,
};

const loadRecent = () => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((item) => item?.href && item?.title).slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
};

const persistRecent = (entry) => {
  const next = [entry, ...loadRecent().filter((item) => item.href !== entry.href)].slice(0, MAX_RECENT);
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* private mode */
  }
  return next;
};

const Highlight = ({ text, query }) => (
  <>
    {highlightSegments(text, query).map((segment, i) =>
      segment.hit ? (
        <mark key={i} className="rounded-[2px] bg-rust-400/30 px-px font-semibold text-inherit">
          {segment.text}
        </mark>
      ) : (
        <span key={i}>{segment.text}</span>
      )
    )}
  </>
);

// Pipeline-row skeleton: reserved height, visible only after 150ms of
// real async (delayedSkeleton) so fast searches never flash it.
const SearchSkeleton = () => {
  const ref = useRef(null);
  useEffect(() => delayedSkeleton(ref.current), []);
  return (
    <div ref={ref} className="deh-skel px-4 py-4" style={{ '--deh-skel-h': '220px' }} role="status" aria-label="Loading search index">
      {[72, 88, 64, 80, 56].map((w) => (
        <span key={w} className="deh-skel-row" style={{ '--w': `${w}%` }} />
      ))}
    </div>
  );
};

const SearchModal = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [section, setSection] = useState('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [recent, setRecent] = useState([]);
  const [indexState, setIndexState] = useState({ status: 'idle', payload: null });
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  const listRef = useRef(null);
  const chipRowRef = useRef(null);
  const [chipFade, setChipFade] = useState({ left: false, right: false });
  const previouslyFocused = useRef(null);
  const portalRef = useRef(null);
  const navigate = useNavigate();

  const ensureIndex = useCallback(() => {
    setIndexState((prev) => (prev.status === 'ready' ? prev : { status: 'loading', payload: null }));
    loadSiteSearchIndex()
      .then((payload) => setIndexState({ status: 'ready', payload }))
      .catch(() => setIndexState({ status: 'error', payload: null }));
  }, []);

  // Row stagger runs once per open (idle list), never per keystroke:
  // once the user starts searching, rows render plain.
  const [staggerRows, setStaggerRows] = useState(true);

  useEffect(() => {
    if (!isOpen) return undefined;
    // Capture the return target only if it is a real, still-connected
    // element outside the panel; <body> (Ctrl-K from nowhere) or an
    // element the open itself unmounts (mobile menu) must not strand
    // focus — the cleanup falls back to the header search button.
    const active = document.activeElement;
    previouslyFocused.current =
      active && active !== document.body && active.isConnected ? active : null;
    setStaggerRows(true);
    setQuery('');
    setSection('all');
    setActiveIndex(0);
    setRecent(loadRecent());
    ensureIndex();
    // aria-modal must be real: everything outside the portal goes
    // inert so Tab/AT cannot reach the page behind the palette.
    // (Captured above, before inert blurs the opener.)
    const inerted = [];
    for (const el of document.body.children) {
      if (el === portalRef.current || el.inert) continue;
      el.inert = true;
      inerted.push(el);
    }
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 30);
    const { body, documentElement } = document;
    const previousBody = body.style.overflow;
    const previousHtml = documentElement.style.overflow;
    body.style.overflow = 'hidden';
    documentElement.style.overflow = 'hidden';
    return () => {
      clearTimeout(focusTimer);
      for (const el of inerted) el.inert = false;
      body.style.overflow = previousBody;
      documentElement.style.overflow = previousHtml;
      const target = previouslyFocused.current;
      // Never return focus into the Sections panel / mobile menu:
      // both close when search opens, and refocusing inside them
      // (or a hover re-entry on the Sections button) resurfaced the
      // panel over the page after Esc. Fall through to the visible
      // header search trigger instead.
      const inClosedMenu = target?.closest?.('#sections-panel, #mobile-menu');
      if (target?.isConnected && !inClosedMenu) {
        target.focus?.();
      } else {
        // Opener gone (route change, menu unmounted) or never focused:
        // land on the visible header search button instead of <body>.
        [...document.querySelectorAll('[data-deh-search-trigger]')]
          .find((el) => el.offsetParent !== null)
          ?.focus?.();
      }
      previouslyFocused.current = null;
    };
  }, [isOpen, ensureIndex]);

  // ⌘K / Ctrl+K toggles closed. (Header's listener, registered first, sets
  // open=true; this one then closes — same net effect as the previous modal.)
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // Refocus guard: if focus somehow lands outside the panel while
  // open (element added after the inert pass, browser chrome return),
  // pull it back to the input instead of stranding it behind the veil.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onFocusIn = (event) => {
      const panel = panelRef.current;
      if (!panel || panel.contains(event.target)) return;
      inputRef.current?.focus();
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, [isOpen]);

  const searching = query.trim().length >= 2;

  const result = useMemo(() => {
    if (!searching || indexState.status !== 'ready') return null;
    return searchIndex(indexState.payload, query, { section });
  }, [searching, indexState, query, section]);

  const popularItems = useMemo(() => {
    if (indexState.status !== 'ready') {
      return POPULAR.map((item) => ({ ...item, section: 'tool', title: item.label, excerpt: '' }));
    }
    const byHref = new Map();
    for (const [sec, slug, title, excerpt] of indexState.payload.docs) {
      byHref.set(slug.startsWith('/') ? slug : `${SECTION_BASE[sec]}/${slug}`, {
        section: sec,
        title,
        excerpt,
      });
    }
    return POPULAR.map((item) => ({
      href: item.href,
      title: byHref.get(item.href)?.title || item.label,
      section: byHref.get(item.href)?.section || 'article',
      excerpt: byHref.get(item.href)?.excerpt || '',
    })).filter((item) => !recent.some((r) => r.href === item.href));
  }, [indexState, recent]);

  const idleItems = useMemo(
    () => [
      ...recent.map((item) => ({
        href: item.href,
        title: item.title,
        section: item.type || 'article',
        excerpt: item.excerpt || '',
        recent: true,
      })),
      ...popularItems,
    ],
    [recent, popularItems]
  );

  const flatItems = searching ? result?.flat || [] : idleItems;
  // Clamp: results can shrink under a stale index (recent cleared,
  // index landing) — aria-activedescendant must never name a row
  // that is not rendered.
  const clampedIndex = flatItems.length
    ? Math.min(activeIndex, flatItems.length - 1)
    : 0;
  const activeItem = flatItems[clampedIndex];

  useEffect(() => {
    if (activeIndex > clampedIndex) setActiveIndex(clampedIndex);
  }, [activeIndex, clampedIndex]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, section]);

  useEffect(() => {
    if (searching) setStaggerRows(false);
  }, [searching]);

  useEffect(() => {
    listRef.current
      ?.querySelector('[data-active="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [clampedIndex, flatItems.length]);

  const go = useCallback(
    (item) => {
      if (!item?.href) return;
      setRecent(
        persistRecent({
          id: item.href,
          type: item.section,
          title: item.title,
          href: item.href,
          excerpt: item.excerpt || '',
        })
      );
      onClose();
      navigate(item.href);
    },
    [navigate, onClose]
  );

  const onInputKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex(Math.min(clampedIndex + 1, Math.max(flatItems.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex(Math.max(clampedIndex - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      // One typed character is not a search yet: Enter must not open
      // a recent/popular row the user never asked for.
      if (query.trim().length === 1) return;
      if (activeItem) go(activeItem);
    }
    // Escape lives in onPanelKeyDown so it closes from anywhere in the
    // panel (chips, clear, close button), not just the input.
  };

  // Escape closes from anywhere in the panel; Tab cycles inside it
  // (focus trap over input, chips, buttons).
  const onPanelKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab' || !panelRef.current) return;
    const focusables = [
      ...panelRef.current.querySelectorAll(
        'input, button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      ),
    ].filter((el) => el.getClientRects().length > 0);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const inside = panelRef.current.contains(document.activeElement);
    if (event.shiftKey && (!inside || document.activeElement === first)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
      event.preventDefault();
      first.focus();
    }
  };

  // Chip-row scroll affordance: edge fades only while more chips are
  // actually hidden that way (scrollbar is suppressed by design).
  const updateChipFade = useCallback(() => {
    const el = chipRowRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setChipFade((prev) => {
      const next = { left: el.scrollLeft > 4, right: max - el.scrollLeft > 4 };
      return prev.left === next.left && prev.right === next.right ? prev : next;
    });
  }, []);

  useEffect(() => {
    updateChipFade();
    window.addEventListener('resize', updateChipFade);
    return () => window.removeEventListener('resize', updateChipFade);
  }, [updateChipFade, searching, result?.total, section]);

  const clearRecent = () => {
    try {
      window.localStorage.removeItem(RECENT_KEY);
    } catch {
      /* ignore */
    }
    setRecent([]);
  };

  if (!isOpen || typeof document === 'undefined') return null;

  // The listbox only exists in the searching-with-results and idle
  // branches — aria-activedescendant/aria-expanded must not point at
  // it while loading, errored, or showing the empty state.
  const listboxRendered =
    (!searching && indexState.status !== 'error') ||
    (searching && !!result && result.flat.length > 0);
  const showLoading = searching && indexState.status === 'loading';
  const showError = indexState.status === 'error';
  const showEmpty = searching && indexState.status === 'ready' && result && result.flat.length === 0;
  const liveMessage = !searching
    ? query.trim().length === 1
      ? 'Type one more character to search'
      : ''
    : showLoading
      ? 'Loading search index'
      : showEmpty
        ? `No results for ${query}`
        : result
          ? `${result.total} result${result.total === 1 ? '' : 's'} for ${query}`
          : '';

  const renderRow = (item, index) => {
    const Icon = SECTION_ICON[item.section] || FileText;
    const active = index === clampedIndex;
    return (
      <div
        key={`${item.href}-${index}`}
        id={`deh-search-option-${index}`}
        role="option"
        aria-selected={active}
        data-active={active}
        onMouseEnter={() => setActiveIndex(index)}
        onMouseDown={(event) => {
          if (event.button !== 0) return; // right/middle click is not a pick
          event.preventDefault();
          go(item);
        }}
        className={`flex min-h-11 cursor-pointer items-start gap-3 border-l-2 px-3 py-2.5 sm:px-4 ${
          active ? 'border-rust-500 bg-paper-300' : 'border-transparent'
        }${staggerRows && !searching && index < 8 ? ' qm-row qm-row--fast' : ''}`}
        style={staggerRows && !searching && index < 8 ? { '--qm-i': index } : undefined}
      >
        <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-rust-500" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="break-words text-[15px] font-medium leading-snug text-ink">
            <Highlight text={item.title} query={searching ? query : ''} />
          </p>
          {item.excerpt && (
            <p className="mt-0.5 line-clamp-2 break-words text-[13px] leading-snug text-ink-muted">
              <Highlight text={item.excerpt} query={searching ? query : ''} />
            </p>
          )}
        </div>
        <span className="mt-0.5 shrink-0 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
          {item.recent ? 'Recent' : SECTION_LABEL[item.section] || item.section}
        </span>
        <ArrowRight
          className={`mt-1 h-4 w-4 shrink-0 text-rust-500 transition-opacity ${active ? 'opacity-100' : 'opacity-0'}`}
          aria-hidden="true"
        />
      </div>
    );
  };

  let flatCursor = -1;

  return createPortal(
    <div ref={portalRef} className="fixed inset-0 z-[10000]">
      <style>{`@keyframes deh-search-in{from{opacity:0;transform:translateY(10px) scale(0.99)}to{opacity:1;transform:none}}@keyframes deh-veil-in{from{opacity:0}to{opacity:1}}`}</style>
      <div
        className="absolute inset-0 bg-[rgba(27,26,23,0.55)] backdrop-blur-[2px] motion-safe:animate-[deh-veil-in_260ms_ease-out]"
        onClick={onClose}
        aria-hidden="true"
      />
      {/* This centering layer covers the backdrop, so outside-panel
          clicks land here, not on the veil — close on self-click. */}
      <div
        className="absolute inset-0 flex items-start justify-center sm:px-4 sm:pt-[9vh]"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Search DataEngineer Hub"
          onKeyDown={onPanelKeyDown}
          className="flex h-dvh w-full flex-col overflow-hidden bg-paper-50 shadow-2xl motion-safe:animate-[deh-search-in_260ms_cubic-bezier(0.22,1,0.36,1)] sm:h-auto sm:max-h-[min(80dvh,44rem)] sm:max-w-2xl sm:rounded-2xl sm:border sm:border-paper-500"
        >

          <div className="flex shrink-0 items-center gap-3 border-b border-paper-500 px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-4 sm:py-3">
            <Search className="h-5 w-5 shrink-0 text-rust-500" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              role="combobox"
              aria-expanded={listboxRendered}
              aria-controls={listboxRendered ? 'deh-search-listbox' : undefined}
              aria-autocomplete="list"
              aria-activedescendant={
                listboxRendered && activeItem ? `deh-search-option-${clampedIndex}` : undefined
              }
              aria-label="Search articles, tools, glossary and more"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder="Search articles, tools, glossary…"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck="false"
              enterKeyHint="search"
              className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-faint sm:text-lg [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="inline-flex min-h-11 shrink-0 items-center rounded px-2 py-2 text-xs font-medium text-ink-muted hover:text-rust-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500"
              >
                Clear
              </button>
            )}
            <kbd className="hidden shrink-0 rounded border border-paper-500 bg-paper-300 px-1.5 py-0.5 font-mono text-[10px] text-ink-faint sm:inline">
              ESC
            </kbd>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close search"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-paper-300 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {searching && indexState.status === 'ready' && result && (
            <div className="relative shrink-0 border-b border-paper-500">
            <div
              ref={chipRowRef}
              onScroll={updateChipFade}
              className="flex gap-1.5 overflow-x-auto px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:px-4"
              role="group"
              aria-label="Filter by section"
            >
              {SECTIONS.map(({ id, label }) => {
                const count = id === 'all' ? result.total : result.countsBySection[id] || 0;
                const selected = section === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={count === 0}
                    aria-pressed={selected}
                    onClick={() => {
                      setSection(id);
                      inputRef.current?.focus();
                    }}
                    className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500 disabled:cursor-not-allowed disabled:opacity-40 ${
                      selected
                        ? 'border-rust-500 bg-rust-500 text-[#FFF8F2]'
                        : 'border-paper-500 bg-paper-100 text-ink-muted hover:border-rust-400 hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 left-0 w-10 transition-opacity ${chipFade.left ? 'opacity-100' : 'opacity-0'}`}
              style={{ background: 'linear-gradient(to right, var(--deh-paper-50), transparent)' }}
            />
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 right-0 w-10 transition-opacity ${chipFade.right ? 'opacity-100' : 'opacity-0'}`}
              style={{ background: 'linear-gradient(to left, var(--deh-paper-50), transparent)' }}
            />
            </div>
          )}

          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
            <p className="sr-only" role="status" aria-live="polite">
              {liveMessage}
            </p>

            {showError && (
              <div className="px-4 py-10 text-center">
                <p className="text-[15px] font-medium text-ink">Search couldn’t load</p>
                <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
                  The search index didn’t download — usually a dropped connection. Your place on the page is untouched.
                </p>
                <button
                  type="button"
                  onClick={ensureIndex}
                  className="mt-4 rounded-full bg-rust-500 px-4 py-2 text-sm font-medium text-[#FFF8F2] hover:bg-rust-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rust-500"
                >
                  Try again
                </button>
              </div>
            )}

            {showLoading && <SearchSkeleton />}

            {showEmpty && (
              <div className="px-4 py-10 text-center">
                <p className="text-[15px] font-medium text-ink">
                  No results for “{query.trim()}”
                  {section !== 'all' ? ` in ${SECTION_LABEL[section]}` : ''}
                </p>
                <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
                  Try fewer words, a stack name, or the exact error message.
                </p>
                {section !== 'all' && result.total > 0 && (
                  <button
                    type="button"
                    onClick={() => setSection('all')}
                    className="mt-4 rounded-full border border-rust-500 px-4 py-2 text-sm font-medium text-rust-600 hover:bg-paper-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500"
                  >
                    Search all sections
                  </button>
                )}
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {POPULAR_QUERIES.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setSection('all');
                        setQuery(chip);
                        inputRef.current?.focus();
                      }}
                      className="inline-flex min-h-11 items-center rounded-full border border-paper-500 bg-paper-100 px-3 py-2 text-xs font-medium text-ink-muted hover:border-rust-400 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {searching && result && result.flat.length > 0 && (
              <div key={`${result.total}-${result.flat[0]?.href || ''}`} id="deh-search-listbox" role="listbox" aria-label="Search results" className="py-1.5">
                {result.groups.map((group) => (
                  <div key={group.section} role="group" aria-label={SECTION_LABEL[group.section]}>
                    {section === 'all' && (
                      <p aria-hidden="true" className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-rust-500 sm:px-4">
                        {SECTION_LABEL[group.section]}
                      </p>
                    )}
                    {group.items.map((item) => {
                      flatCursor += 1;
                      return renderRow(item, flatCursor);
                    })}
                  </div>
                ))}
              </div>
            )}

            {!searching && !showError && (
              <div className="py-1.5">
                {/* Recent header + Clear sit OUTSIDE the listbox: a
                    button inside role=listbox is invalid and unreachable
                    in the combobox pattern. Visuals unchanged. */}
                {recent.length > 0 && (
                  <div className="flex items-center justify-between px-3 pb-1 pt-3 sm:px-4">
                    <p aria-hidden="true" className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-rust-500">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Recent
                    </p>
                    <button
                      type="button"
                      onClick={clearRecent}
                      className="inline-flex min-h-11 items-center rounded px-2 py-2 text-[11px] font-medium text-ink-faint hover:text-rust-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500"
                    >
                      Clear
                    </button>
                  </div>
                )}
                <div id="deh-search-listbox" role="listbox" aria-label="Recent and popular">
                  {recent.length > 0 && (
                    <div role="group" aria-label="Recent">
                      {idleItems.slice(0, recent.length).map((item, i) => renderRow(item, i))}
                    </div>
                  )}
                  <div role="group" aria-label="Popular">
                    <p aria-hidden="true" className="flex items-center gap-1.5 px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-rust-500 sm:px-4">
                      <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> Popular
                    </p>
                    {idleItems.slice(recent.length).map((item, i) => renderRow(item, recent.length + i))}
                  </div>
                </div>
                <div className="px-3 pb-4 pt-4 sm:px-4">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                    Try searching
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {POPULAR_QUERIES.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setQuery(chip);
                          inputRef.current?.focus();
                        }}
                        className="inline-flex min-h-11 items-center rounded-full border border-paper-500 bg-paper-100 px-3 py-2 text-xs font-medium text-ink-muted hover:border-rust-400 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="hidden shrink-0 items-center justify-between border-t border-paper-500 px-4 py-2 text-xs text-ink-faint sm:flex">
            <span>
              {searching && result
                ? 'Results across the hub'
                : 'Articles, tools, glossary, how-to and more'}
            </span>
            <span className="flex items-center gap-3">
              <span>
                <kbd className="rounded border border-paper-500 bg-paper-300 px-1 font-mono text-[10px]">↑↓</kbd> navigate
              </span>
              <span>
                <kbd className="rounded border border-paper-500 bg-paper-300 px-1 font-mono text-[10px]">↵</kbd> open
              </span>
              <span>
                <kbd className="rounded border border-paper-500 bg-paper-300 px-1 font-mono text-[10px]">esc</kbd> close
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default SearchModal;
