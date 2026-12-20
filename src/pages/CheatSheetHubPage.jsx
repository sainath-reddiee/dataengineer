// src/pages/CheatSheetHubPage.jsx
/**
 * Cheat Sheet Hub v2 — Filter Rail (Unified Filter System batch 3).
 *
 * Hub A, threshold-gated: while the AdSense gate leaves only the
 * allowlisted sheets visible (7), the hub renders search + platform chips
 * — a full rail for seven cards is chrome without payoff. When the
 * visible set grows past 24 (gate open: 75), the same facet config drives
 * the left FilterRail (platform / topic / level, printable once a sheet
 * is print-QA'd). Facet options always derive from the visible set, so
 * gated sheets never leak into filter chrome or copy.
 *
 * Search is command-level: title + description + section titles + table
 * terms (QUALIFY, MERGE), not title-only substring. Full URL state
 * (?q=&platform=&topic=&level=&print=1&sort=), canonical stays
 * /cheatsheets. Editor's Picks render only gate-open and are excluded
 * from the grouped list below, so no sheet appears twice. No debug
 * tallies; while gated the hero carries no count at all.
 *
 * Gate untouched: baseSheets is still the review-allowlist filter.
 */

import React, { useMemo, useRef, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { Search, ChevronRight, X, ArrowRight } from 'lucide-react';

import { cheatsheets, CHEATSHEET_CATEGORIES } from '@/data/cheatsheetData';
import {
  getCheatsheetFacets,
  CHEATSHEET_FACET_VOCAB,
  cheatsheetFacetLabel,
} from '@/data/cheatsheetFacets';
import { SITE_CONFIG } from '@/lib/seoConfig';
import { ADSENSE_REVIEW_MODE, isReviewAllowlistedCheatsheet } from '@/data/adsenseQualityGate';
import { cheatsheetHubTitle, truncateMetaDescription, canonicalFor } from '@/lib/pseo/pageMeta';
import {
  parseListParam,
  toggleValue,
  matchesFacets,
  hasActiveFilters,
  buildFilterParams,
  visibleOptions,
  searchItems,
  excludeSlugs,
} from '@/lib/filterState';
import FilterRail, { ActiveFilterChips } from '@/components/hybrid/FilterRail';
import { DarkNewsletterBlock } from '@/components/hybrid';
import { hubCrossLinks } from '@/data/hubCrossLinks';

const RAIL_THRESHOLD = 24;
const FACET_IDS = ['platform', 'topic', 'level'];

const DIFFICULTY_COLORS = {
  Beginner: 'bg-[#EAF2E4] text-[#3F6212]',
  Intermediate: 'bg-[#F8E4D9] text-[#9C3A1A]',
  Advanced: 'bg-[#1B1A17] text-[#FAF8F4]',
};

// Curated entry points, resolved against the visible data. Rendered only
// when the visible set is large enough that picks are curation, not padding.
const EDITOR_PICK_SLUGS = ['snowflake-sql', 'sql-window-functions', 'dbt-commands', 'python-for-data-engineers'];

const FACET_GETTERS = {
  platform: (sheet) => getCheatsheetFacets(sheet).platforms,
  topic: (sheet) => getCheatsheetFacets(sheet).topics,
  level: (sheet) => [getCheatsheetFacets(sheet).level].filter(Boolean),
};

function searchFields(sheet) {
  const facets = getCheatsheetFacets(sheet);
  const corpus = [
    sheet.title,
    sheet.shortDescription,
    ...(sheet.tags || []),
    ...facets.platforms.map(cheatsheetFacetLabel),
    ...facets.topics.map(cheatsheetFacetLabel),
    ...facets.searchTerms,
  ]
    .join(' ')
    .toLowerCase();
  return { title: sheet.title, phrases: facets.searchTerms, corpus };
}

const SORTERS = {
  // Data order is the editorial order until a rank field exists.
  useful: () => 0,
  az: (a, b) => a.title.localeCompare(b.title),
  shortest: (a, b) =>
    (a.sections?.length || 0) - (b.sections?.length || 0) ||
    a.title.localeCompare(b.title),
};

export default function CheatSheetHubPage() {
  const [params, setParams] = useSearchParams();
  const searchInputRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const baseSheets = useMemo(
    () =>
      ADSENSE_REVIEW_MODE
        ? cheatsheets.filter((s) => isReviewAllowlistedCheatsheet(s.slug))
        : cheatsheets,
    []
  );
  const showRail = baseSheets.length > RAIL_THRESHOLD;
  const anyPrintable = baseSheets.some((s) => getCheatsheetFacets(s).printable === true);

  const facets = useMemo(() => {
    const config = [
      {
        id: 'platform',
        label: 'Platform',
        options: visibleOptions(CHEATSHEET_FACET_VOCAB.platform, baseSheets, FACET_GETTERS.platform),
      },
      {
        id: 'topic',
        label: 'Topic',
        options: visibleOptions(CHEATSHEET_FACET_VOCAB.topic, baseSheets, FACET_GETTERS.topic),
      },
      {
        id: 'level',
        label: 'Level',
        // A level with no visible sheet (Beginner while gated) never renders.
        options: visibleOptions(CHEATSHEET_FACET_VOCAB.level, baseSheets, FACET_GETTERS.level),
      },
    ];
    return config.filter((facet) => facet.options.length > 1);
  }, [baseSheets]);

  const selected = useMemo(() => {
    const allowed = Object.fromEntries(
      facets.map((f) => [f.id, new Set(f.options.map((o) => o.value))])
    );
    return Object.fromEntries(
      FACET_IDS.map((id) => [id, parseListParam(params, id, allowed[id] || new Set())])
    );
  }, [params, facets]);

  const query = params.get('q') || '';
  const printOnly = anyPrintable && params.get('print') === '1';
  const sort = SORTERS[params.get('sort')] ? params.get('sort') : 'useful';
  const isFiltering = hasActiveFilters(selected, query) || printOnly;

  const updateParams = (nextSelected, extra = {}) => {
    const next = buildFilterParams(params, nextSelected, {
      q: query,
      print: printOnly ? '1' : '',
      sort: sort === 'useful' ? '' : sort,
      ...extra,
    });
    setParams(next, { replace: true });
  };
  const onToggle = (facetId, value) =>
    updateParams({ ...selected, [facetId]: toggleValue(selected[facetId], value) });
  const clearFilters = () => setParams(new URLSearchParams(), { replace: true });

  // Shared-rail adapter (Batch 2 FilterRail API — the one rail every hub
  // uses): facet config -> groups, selection -> prebuilt active chips.
  // Empty facets never render; every group is collapsible and Pipeline
  // stage (defaultOpen: false in the facet config) starts collapsed.
  // Sort stays in the toolbar segmented control, so no `sort` prop.
  const railGroups = facets
    .filter((facet) => facet.options.length > 0)
    .map((facet) => ({
      key: facet.id,
      heading: facet.label,
      options: facet.options,
      selected: selected[facet.id] || [],
      onToggle: (value) => onToggle(facet.id, value),
      defaultOpen: facet.defaultOpen ?? true,
    }));
  const railChips = facets.flatMap((facet) =>
    (selected[facet.id] || []).map((value) => ({
      key: `${facet.id}-${value}`,
      label: facet.options.find((o) => o.value === value)?.label || value,
      onRemove: () => onToggle(facet.id, value),
    }))
  );

  const filteredSheets = useMemo(() => {
    let sheets = baseSheets.filter((sheet) => matchesFacets(sheet, selected, FACET_GETTERS));
    if (printOnly) {
      sheets = sheets.filter((sheet) => getCheatsheetFacets(sheet).printable === true);
    }
    if (query.trim()) {
      const ranked = searchItems(sheets, query, searchFields);
      return sort === 'useful' ? ranked : [...ranked].sort(SORTERS[sort]);
    }
    return sort === 'useful' ? sheets : [...sheets].sort(SORTERS[sort]);
  }, [baseSheets, selected, printOnly, query, sort]);

  // Editor's picks: gate-open only, excluded from the grouped list in the
  // default view so nothing renders twice.
  const editorPicks = useMemo(() => {
    if (!showRail) return [];
    const bySlug = new Map(baseSheets.map((sheet) => [sheet.slug, sheet]));
    return EDITOR_PICK_SLUGS.map((slug) => bySlug.get(slug)).filter(Boolean);
  }, [baseSheets, showRail]);
  const pickSlugs = useMemo(() => new Set(editorPicks.map((s) => s.slug)), [editorPicks]);

  const groupedSheets = useMemo(() => {
    const source = isFiltering ? filteredSheets : excludeSlugs(filteredSheets, pickSlugs);
    return CHEATSHEET_CATEGORIES.map((category) => ({
      category,
      sheets: source.filter((sheet) => sheet.category === category.id),
    })).filter((group) => group.sheets.length > 0);
  }, [filteredSheets, isFiltering, pickSlugs]);

  const categoryName = (id) => CHEATSHEET_CATEGORIES.find((c) => c.id === id)?.name || id;
  const platformFacet = facets.find((f) => f.id === 'platform');

  // SEO (unchanged from v1; count lives in title/meta only, not UI copy).
  const pageTitle = cheatsheetHubTitle(baseSheets.length);
  const pageDescription = truncateMetaDescription(`${baseSheets.length} data engineering cheat sheets: Snowflake SQL, dbt, Airflow, window functions and interview prep. Quick reference guides for data engineers.`);
  const canonicalUrl = canonicalFor('/cheatsheets');

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_CONFIG.url },
      { '@type': 'ListItem', position: 2, name: 'Cheat Sheets', item: canonicalUrl },
    ],
  };
  const itemListSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Data Engineering Cheat Sheets',
    description: pageDescription,
    url: canonicalUrl,
    numberOfItems: baseSheets.length,
    itemListElement: baseSheets.map((sheet, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: sheet.title,
      url: canonicalFor(`/cheatsheets/${sheet.slug}`),
      description: sheet.shortDescription,
    })),
  };
  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Data Engineering Cheat Sheets',
    description: pageDescription,
    url: canonicalUrl,
    publisher: {
      '@type': 'Organization',
      name: SITE_CONFIG.name,
      url: SITE_CONFIG.url,
    },
  };

  const sheetMeta = (sheet) => {
    const facetsForSheet = getCheatsheetFacets(sheet);
    return (
      <span className="mt-3 flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            DIFFICULTY_COLORS[sheet.difficulty] || DIFFICULTY_COLORS.Intermediate
          }`}
        >
          {sheet.difficulty}
        </span>
        {facetsForSheet.platforms.slice(0, 2).map((platform) => (
          <span
            key={platform}
            className="rounded-full border border-paper-500 bg-paper-300 px-2 py-0.5 text-[11.5px] font-semibold text-ink-muted"
          >
            {cheatsheetFacetLabel(platform)}
          </span>
        ))}
        {facetsForSheet.printable === true && (
          <span className="rounded-full border border-paper-500 bg-paper-300 px-2 py-0.5 text-[11.5px] font-semibold text-ink-muted">
            Printable
          </span>
        )}
        <span className="text-xs text-ink-faint">{sheet.sections.length} sections</span>
      </span>
    );
  };

  const sheetCard = (sheet) => (
    <Link
      key={sheet.slug}
      to={`/cheatsheets/${sheet.slug}`}
      className="group flex items-start justify-between gap-4 rounded-2xl border border-paper-500 bg-paper-50 p-6 transition-colors hover:border-rust-400"
    >
      <span>
        <span className="font-serif text-xl font-semibold leading-snug group-hover:text-rust-600">
          {sheet.title}
        </span>
        <span className="mt-1.5 block text-sm leading-relaxed text-ink-muted [overflow-wrap:anywhere]">
          {sheet.shortDescription}
        </span>
        {sheetMeta(sheet)}
      </span>
      <ArrowRight className="mt-1.5 h-5 w-5 shrink-0 text-ink-faint transition-all group-hover:translate-x-1 group-hover:text-rust-500" />
    </Link>
  );

  const toolbar = (
    <div className="flex flex-wrap items-center gap-3">
      <ActiveFilterChips chips={railChips} onClearAll={clearFilters} />
      {anyPrintable && (
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink-body">
          <input
            type="checkbox"
            checked={printOnly}
            onChange={(e) => updateParams(selected, { print: e.target.checked ? '1' : '' })}
            className="h-4 w-4 accent-[#B4441F]"
          />
          Print-friendly
        </label>
      )}
      <div
        className="ml-auto flex rounded-full border border-paper-500 bg-paper-300 p-[3px] text-[13px] font-semibold text-ink-muted"
        role="group"
        aria-label="Sort cheat sheets"
      >
        {[
          ['useful', 'Most useful'],
          ['az', 'A–Z'],
          ['shortest', 'Shortest'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => updateParams(selected, { sort: id === 'useful' ? '' : id })}
            aria-pressed={sort === id}
            className={`rounded-full px-3.5 py-1.5 transition-colors ${
              sort === id ? 'bg-paper-50 text-ink shadow-[0_1px_4px_rgba(80,55,20,0.14)]' : 'hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );

  const listing =
    filteredSheets.length === 0 ? (
      <div className="py-16 text-center">
        <Search className="mx-auto mb-4 h-12 w-12 text-ink-faint" />
        <p className="font-serif text-2xl">No cheat sheets match this combination</p>
        <button
          onClick={clearFilters}
          className="mt-4 font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500"
        >
          Clear filters
        </button>
      </div>
    ) : isFiltering ? (
      <div className="grid gap-4 pt-6 md:grid-cols-2">{filteredSheets.map(sheetCard)}</div>
    ) : (
      <div className="space-y-14 pt-6">
        {groupedSheets.map(({ category, sheets }) => (
          <motion.section
            key={category.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            aria-label={category.name}
          >
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b-2 border-ink pb-3">
              <h2 className="font-serif text-[28px] font-semibold leading-tight">{category.name}</h2>
              {!ADSENSE_REVIEW_MODE && (
                <Link
                  to={`/cheatsheets/category/${category.id}`}
                  className="ml-auto text-sm font-semibold text-rust-600 underline-offset-2 hover:underline"
                >
                  Category page →
                </Link>
              )}
            </div>
            <div className="grid gap-4 pt-6 md:grid-cols-2">{sheets.map(sheetCard)}</div>
          </motion.section>
        ))}
      </div>
    );

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <meta name="keywords" content="data engineering cheat sheet, snowflake sql cheat sheet, dbt cheat sheet, airflow cheat sheet, sql window functions, data engineering reference" />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:image" content={SITE_CONFIG.ogImage.url} />
        <meta property="og:image:width" content={String(SITE_CONFIG.ogImage.width)} />
        <meta property="og:image:height" content={String(SITE_CONFIG.ogImage.height)} />
        <meta property="og:image:alt" content={pageTitle} />
        <meta property="og:site_name" content={SITE_CONFIG.name} />
        <meta property="og:locale" content="en_US" />
        <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(itemListSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(collectionSchema)}</script>
      </Helmet>

      <div className="min-h-screen bg-paper text-ink">
        <div className="border-b border-paper-500">
          <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
            <nav className="flex flex-wrap items-center gap-2 text-sm" aria-label="Breadcrumb">
              <Link to="/" className="text-ink-muted transition-colors hover:text-rust-600">Home</Link>
              <ChevronRight className="h-4 w-4 text-ink-faint" />
              <span className="font-medium text-rust-600">Cheat Sheets</span>
            </nav>
          </div>
        </div>

        <header className="mx-auto max-w-6xl px-4 pb-10 pt-12 text-center sm:px-6 sm:pt-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">
              The Reference Shelf
            </p>
            <h1 className="mx-auto mt-5 max-w-3xl font-serif text-[42px] font-semibold leading-[1.05] sm:text-6xl">
              Data engineering cheat sheets,{' '}
              <em className="text-rust-500">kept within reach.</em>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">
              Quick-reference guides for Snowflake, dbt, Airflow, SQL and more — the
              commands and patterns you reach for daily, on one page each.
            </p>

            <div className="relative mx-auto mt-8 max-w-2xl text-left">
              <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" />
              <label htmlFor="cheatsheet-search" className="sr-only">Search cheat sheets by command or topic</label>
              <input
                id="cheatsheet-search"
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => updateParams(selected, { q: e.target.value })}
                placeholder="Search commands — try QUALIFY or MERGE"
                autoComplete="off"
                className="w-full rounded-2xl border border-paper-500 bg-paper-50 py-4 pr-20 text-base text-ink shadow-[0_10px_30px_rgba(80,55,20,0.08)] placeholder:text-ink-faint focus:border-rust-500 focus:outline-none"
                style={{ paddingLeft: '3.25rem' }}
              />
              {query ? (
                <button
                  onClick={() => updateParams(selected, { q: '' })}
                  aria-label="Clear search"
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-faint transition-colors hover:text-rust-600"
                >
                  <X className="h-5 w-5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 rounded-md bg-paper-300 px-2 py-1 font-mono text-xs text-ink-muted sm:block">
                  ⌘K
                </kbd>
              )}
            </div>

            {/* Gated/small set: Articles first + platform chips (multi-select).
                Gate-open: chips retire, the rail below takes over. */}
            {!showRail && (
              <div className="mx-auto mt-6 flex max-w-3xl flex-wrap justify-center gap-2">
                <Link
                  to="/articles"
                  className="inline-flex min-h-11 items-center rounded-full border border-rust-500 bg-rust-500/10 px-4 py-2 text-sm font-bold text-rust-600 transition-colors hover:bg-rust-500 hover:text-paper"
                >
                  Articles →
                </Link>
                {(platformFacet?.options || []).map((option) => {
                  const active = selected.platform.includes(option.value);
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => onToggle('platform', option.value)}
                      aria-pressed={active}
                      className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                        active
                          ? 'border-ink bg-ink text-paper'
                          : 'border-paper-500 bg-paper-50 text-ink-body hover:border-rust-400 hover:text-rust-600'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            )}
          </motion.div>
        </header>

        {/* Editor's picks — gate-open only; excluded from the list below. */}
        {!isFiltering && editorPicks.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6" aria-label="Editor's picks">
            <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
              <Link
                to={`/cheatsheets/${editorPicks[0].slug}`}
                className="group rounded-2xl border border-paper-500 bg-paper-50 p-7 transition-colors hover:border-rust-400 sm:p-9"
              >
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-500">
                  Start here · Editor&rsquo;s pick
                </p>
                <h2 className="mt-3 font-serif text-4xl font-semibold leading-tight group-hover:text-rust-600">
                  {editorPicks[0].title}
                </h2>
                <p className="mt-3 text-[17px] leading-relaxed text-ink-body">
                  {editorPicks[0].shortDescription}
                </p>
                {sheetMeta(editorPicks[0])}
                <span className="mt-5 inline-flex items-center gap-1.5 font-bold text-rust-600">
                  Open the cheat sheet
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
              <div className="grid gap-4">
                {editorPicks.slice(1).map((sheet) => (
                  <Link
                    key={sheet.slug}
                    to={`/cheatsheets/${sheet.slug}`}
                    className="group rounded-2xl border border-paper-500 bg-paper-50 px-6 py-5 transition-colors hover:border-rust-400"
                  >
                    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-500">
                      {categoryName(sheet.category)}
                    </p>
                    <h3 className="mt-1.5 font-serif text-[21px] font-semibold leading-snug group-hover:text-rust-600">
                      {sheet.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted [overflow-wrap:anywhere]">
                      {sheet.shortDescription}
                    </p>
                    {sheetMeta(sheet)}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        <main className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
          {showRail ? (
            <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
              <div>
                <Link
                  to="/articles"
                  className="mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-rust-500 bg-rust-500 px-4 py-2 text-[13.5px] font-bold text-[#FFFFFF] transition-colors hover:bg-rust-600"
                >
                  Articles
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <FilterRail
                  groups={railGroups}
                  activeChips={railChips}
                  onClearAll={clearFilters}
                  scrollable
                />
              </div>
              <div className="min-w-0">
                {toolbar}
                {listing}
              </div>
            </div>
          ) : (
            <>
              {toolbar}
              {listing}
            </>
          )}
        </main>

        <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
          <div className="max-w-3xl">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">
              About these cheat sheets
            </p>
            <h2 className="mt-3 font-serif text-3xl font-semibold">Want deeper tutorials?</h2>
            <p className="mt-3 leading-relaxed text-ink-body">
              These cheat sheets are the quick reference: Snowflake SQL, dbt, Airflow,
              window functions and interview patterns, each condensed to the commands and
              trade-offs you actually use. Our{' '}
              <Link to="/articles" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500">
                in-depth articles
              </Link>{' '}
              give you the full picture with real-world examples and production patterns,
              and the{' '}
              <Link to="/glossary" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500">
                glossary
              </Link>{' '}
              defines the terms behind them.
            </p>
          </div>
        </section>

        {/* Paired tools from the audit map (phase-filtered: only
            allowlisted tools while the gate holds). */}
        {hubCrossLinks().cheatsheetsHub.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6" aria-label="Paired tools">
            <div className="max-w-3xl">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">
                Hands-on
              </p>
              <h2 className="mt-3 font-serif text-3xl font-semibold">Pair a sheet with a tool</h2>
              <ul className="mt-4 space-y-2.5">
                {hubCrossLinks().cheatsheetsHub.map((tool) => (
                  <li key={tool.href}>
                    <Link
                      to={tool.href.replace(/\/$/, '')}
                      className="font-serif text-lg font-semibold text-ink hover:text-rust-600"
                    >
                      {tool.anchor}
                    </Link>
                    {tool.tagline && (
                      <span className="block text-sm text-ink-muted">{tool.tagline}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <DarkNewsletterBlock source="cheatsheet_hub" />
        </div>
      </div>
    </>
  );
}
