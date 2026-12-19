// src/pages/CheatSheetHubPage.jsx
/**
 * Cheat Sheet Hub Page — A "Editorial Journal" hub (hybrid design, 19 Dec 2026)
 * Lists all cheat sheets organized by category.
 * Hub-and-spoke model for SEO (like Glossary and Comparisons).
 *
 * Presentation only: data source, AdSense review-mode filter, search/filter
 * logic, meta/Helmet, schemas and every internal link are unchanged.
 * Hero + dark newsletter block are implemented inline (Tailwind + the real
 * newsletter hooks) so this page has no dependency on the parallel
 * src/components/hybrid/ build; swap in EditorialHubHero /
 * DarkNewsletterBlock later if their API lands as expected.
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { Search, ChevronRight, X, ArrowRight, CheckCircle, Loader2 } from 'lucide-react';

import { cheatsheets, CHEATSHEET_CATEGORIES } from '@/data/cheatsheetData';
import { SITE_CONFIG } from '@/lib/seoConfig';
import { ADSENSE_REVIEW_MODE, isReviewAllowlistedCheatsheet } from '@/data/adsenseQualityGate';
import { cheatsheetHubTitle, truncateMetaDescription, canonicalFor } from '@/lib/pseo/pageMeta';

// Newsletter (same hooks as src/components/Newsletter.jsx)
import { useNewsletter } from '@/hooks/useWordPress';
import { useFormSpamGuard } from '@/hooks/useFormSpamGuard';
import { trackNewsletterSignup } from '@/utils/analytics';

const DIFFICULTY_COLORS = {
  Beginner: 'bg-[#EAF2E4] text-[#3F6212]',
  Intermediate: 'bg-[#F8E4D9] text-[#9C3A1A]',
  Advanced: 'bg-[#1B1A17] text-[#FAF8F4]',
};

// Curated entry points, resolved against the (possibly review-filtered) data
// below and backfilled from it, so picks never link to a held-back sheet.
const EDITOR_PICK_SLUGS = ['snowflake-sql', 'sql-window-functions', 'dbt-commands', 'python-for-data-engineers'];

function DarkNewsletterBlock() {
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState(null);
  const { subscribe, loading, error, success, pending, reset } = useNewsletter();
  const { checkSpam, recordSuccess, cooldownSecs, honeypotProps } = useFormSpamGuard('newsletter');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || loading) return;
    const check = checkSpam({ email: email.trim().toLowerCase() });
    if (check.blocked) {
      if (check.reason === 'duplicate') setNotice("You're already subscribed with this email! Check your inbox.");
      else if (check.reason === 'rate_limit') setNotice(null);
      return; // honeypot / too_fast: silent drop, as in Newsletter.jsx
    }
    setNotice(null);
    const result = await subscribe(email);
    if (result.success) {
      trackNewsletterSignup('cheatsheet_hub');
      recordSuccess({ email: email.trim().toLowerCase() });
      setEmail('');
      setTimeout(() => reset(), 5000);
    }
  };

  const isBlocked = cooldownSecs > 0;

  return (
    <section className="rounded-[20px] bg-[#1B1A17] px-6 py-9 text-[#FAF8F4] sm:px-10 sm:py-11">
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#E2A487]">
        Data Stack Weekly
      </p>
      <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight">
        One sharp data engineering brief, every Friday.
      </h2>
      <p className="mt-3 max-w-xl leading-relaxed text-[#CFC7B8]">
        8–9 production write-ups reviewed, numbers included, vendor hype filtered out.
        Free, unsubscribe anytime.
      </p>
      {success ? (
        <p className="mt-6 inline-flex items-center gap-2 font-medium text-[#A7D7A0]">
          <CheckCircle className="h-5 w-5 shrink-0" />
          {pending
            ? 'Almost there: check your inbox (and spam folder) for a confirmation link.'
            : "You're subscribed. New articles will arrive by email."}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 flex max-w-xl flex-col gap-3 sm:flex-row" noValidate>
          <input {...honeypotProps} />
          <label htmlFor="cheatsheet-newsletter-email" className="sr-only">Email address</label>
          <input
            id="cheatsheet-newsletter-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            disabled={loading || isBlocked}
            className="flex-1 rounded-xl border border-[#45403A] bg-[#2A2721] px-4 py-3.5 text-[15px] text-[#FAF8F4] placeholder-[#8A8274] focus:border-[#B4441F] focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || isBlocked}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#B4441F] px-6 py-3.5 text-[15px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#9C3A1A] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Subscribing…</>
            ) : cooldownSecs > 0 ? (
              <>Wait {cooldownSecs}s</>
            ) : (
              'Subscribe free'
            )}
          </button>
        </form>
      )}
      {notice && <p className="mt-3 text-sm text-[#E8C98A]">{notice}</p>}
      {error && !success && <p className="mt-3 text-sm text-[#E8A08A]">{error}</p>}
      <p className="mt-4 text-sm text-[#8A8274]">
        Prefer to read first?{' '}
        <Link to="/weekly" className="font-semibold text-[#E2A487] underline underline-offset-2 hover:text-[#F0C6B2]">
          Browse Data Stack Weekly
        </Link>
      </p>
    </section>
  );
}

export default function CheatSheetHubPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const searchInputRef = useRef(null);

  // ⌘K / Ctrl+K focuses the hub search (the shortcut shown in the field).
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

  // Category counts for the chips (derived from the same filtered data).
  const categoryCounts = useMemo(() => {
    const counts = {};
    baseSheets.forEach((sheet) => {
      counts[sheet.category] = (counts[sheet.category] || 0) + 1;
    });
    return counts;
  }, [baseSheets]);

  // Editor's picks: curated slugs resolved from baseSheets, backfilled with
  // the first remaining sheets so the block never renders empty slots.
  const editorPicks = useMemo(() => {
    const bySlug = new Map(baseSheets.map((sheet) => [sheet.slug, sheet]));
    const picks = EDITOR_PICK_SLUGS.map((slug) => bySlug.get(slug)).filter(Boolean);
    if (picks.length < 4) {
      for (const sheet of baseSheets) {
        if (picks.length >= 4) break;
        if (!picks.includes(sheet)) picks.push(sheet);
      }
    }
    return picks.slice(0, 4);
  }, [baseSheets]);

  // Filter cheat sheets based on search and category
  const filteredSheets = useMemo(() => {
    let sheets = baseSheets;

    if (selectedCategory) {
      sheets = sheets.filter((s) => s.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      sheets = sheets.filter(
        (s) =>
          s.title.toLowerCase().includes(query) ||
          s.shortDescription.toLowerCase().includes(query)
      );
    }

    return sheets;
  }, [baseSheets, searchQuery, selectedCategory]);

  // Group by category for display
  const sheetsByCategory = useMemo(() => {
    if (selectedCategory) {
      return { [selectedCategory]: filteredSheets };
    }
    const grouped = {};
    filteredSheets.forEach((sheet) => {
      if (!grouped[sheet.category]) {
        grouped[sheet.category] = [];
      }
      grouped[sheet.category].push(sheet);
    });
    return grouped;
  }, [filteredSheets, selectedCategory]);

  const isFiltering = Boolean(searchQuery.trim() || selectedCategory);
  const categoryName = (id) => CHEATSHEET_CATEGORIES.find((c) => c.id === id)?.name || id;

  // SEO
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

  const sheetMeta = (sheet) => (
    <span className="mt-3 flex flex-wrap items-center gap-2">
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${DIFFICULTY_COLORS[sheet.difficulty] || DIFFICULTY_COLORS.Intermediate}`}>
        {sheet.difficulty}
      </span>
      <span className="font-mono text-xs uppercase tracking-[0.1em] text-ink-faint">
        {sheet.sections.length} sections
      </span>
    </span>
  );

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <meta name="keywords" content="data engineering cheat sheet, snowflake sql cheat sheet, dbt cheat sheet, airflow cheat sheet, sql window functions, data engineering reference" />
        <link rel="canonical" href={canonicalUrl} />
        {/* PSEO/AI-assisted section — held out of the index until further editorial work. */}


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
        {/* Breadcrumb */}
        <div className="border-b border-paper-500">
          <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
            <nav className="flex items-center gap-2 text-sm" aria-label="Breadcrumb">
              <Link to="/" className="text-ink-muted transition-colors hover:text-rust-600">Home</Link>
              <ChevronRight className="h-4 w-4 text-ink-faint" />
              <span className="font-medium text-rust-600">Cheat Sheets</span>
            </nav>
          </div>
        </div>

        {/* Editorial hero */}
        <header className="mx-auto max-w-6xl px-4 pb-10 pt-12 text-center sm:px-6 sm:pt-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">
              The Reference Shelf · {baseSheets.length} cheat sheets
            </p>
            <h1 className="mx-auto mt-5 max-w-3xl font-serif text-[42px] font-semibold leading-[1.05] sm:text-6xl">
              Data engineering cheat sheets,{' '}
              <em className="text-rust-500">kept within reach.</em>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">
              Quick-reference guides for Snowflake, dbt, Airflow, SQL and more — the
              commands and patterns you reach for daily, on one page each.
            </p>

            {/* Prominent search */}
            <div className="relative mx-auto mt-8 max-w-2xl text-left">
              <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" />
              <label htmlFor="cheatsheet-search" className="sr-only">Search cheat sheets</label>
              <input
                id="cheatsheet-search"
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${baseSheets.length} cheat sheets — Snowflake, dbt, window functions…`}
                className="w-full rounded-2xl border border-paper-500 bg-paper-50 py-4 pr-20 text-base text-ink shadow-[0_10px_30px_rgba(80,55,20,0.08)] placeholder:text-ink-faint focus:border-rust-500 focus:outline-none"
                style={{ paddingLeft: '3.25rem' }}
              />
              {searchQuery ? (
                <button
                  onClick={() => setSearchQuery('')}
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

            {/* Category chips with counts */}
            <div className="mx-auto mt-6 flex max-w-3xl flex-wrap justify-center gap-2">
              <button
                onClick={() => setSelectedCategory(null)}
                aria-pressed={!selectedCategory}
                className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${!selectedCategory
                  ? 'border-ink bg-ink text-paper'
                  : 'border-paper-500 bg-paper-50 text-ink-body hover:border-rust-400 hover:text-rust-600'
                  }`}
              >
                All · {baseSheets.length}
              </button>
              {CHEATSHEET_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() =>
                    setSelectedCategory(selectedCategory === cat.id ? null : cat.id)
                  }
                  aria-pressed={selectedCategory === cat.id}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${selectedCategory === cat.id
                    ? 'border-ink bg-ink text-paper'
                    : 'border-paper-500 bg-paper-50 text-ink-body hover:border-rust-400 hover:text-rust-600'
                    }`}
                >
                  {cat.name} · {categoryCounts[cat.id] || 0}
                </button>
              ))}
            </div>

            {!ADSENSE_REVIEW_MODE && (
              <p className="mt-5 text-sm text-ink-muted">
                Prefer a dedicated page per category?{' '}
                {CHEATSHEET_CATEGORIES.map((cat, idx) => (
                  <React.Fragment key={cat.id}>
                    <Link
                      to={`/cheatsheets/category/${cat.id}`}
                      className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500"
                    >
                      {cat.name}
                    </Link>
                    {idx < CHEATSHEET_CATEGORIES.length - 1 ? ' · ' : ''}
                  </React.Fragment>
                ))}
              </p>
            )}

            {isFiltering && (
              <p className="mt-5 text-sm text-ink-muted" role="status">
                {filteredSheets.length} {filteredSheets.length === 1 ? 'cheat sheet' : 'cheat sheets'}
                {selectedCategory ? ` in ${categoryName(selectedCategory)}` : ''}
                {searchQuery.trim() ? <> matching “{searchQuery.trim()}”</> : ''}
                {' · '}
                <button
                  onClick={() => { setSearchQuery(''); setSelectedCategory(null); }}
                  className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500"
                >
                  Clear filters
                </button>
              </p>
            )}
          </motion.div>
        </header>

        {/* Editor's picks — curated entry points, hidden while filtering */}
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
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-muted">
                      {sheet.shortDescription}
                    </p>
                    {sheetMeta(sheet)}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Cheat sheets by category — stacked editorial cards */}
        <main className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
          {filteredSheets.length === 0 ? (
            <div className="py-16 text-center">
              <Search className="mx-auto mb-4 h-12 w-12 text-ink-faint" />
              <p className="font-serif text-2xl">No cheat sheets found matching “{searchQuery}”</p>
              <button
                onClick={() => { setSearchQuery(''); setSelectedCategory(null); }}
                className="mt-4 font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="space-y-14">
              {CHEATSHEET_CATEGORIES.filter((cat) => sheetsByCategory[cat.id]?.length > 0).map(
                (category) => (
                  <motion.section
                    key={category.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    aria-label={category.name}
                  >
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b-2 border-ink pb-3">
                      <h2 className="font-serif text-[28px] font-semibold leading-tight">
                        {category.name}
                      </h2>
                      <span className="font-mono text-xs uppercase tracking-[0.12em] text-ink-faint">
                        {sheetsByCategory[category.id]?.length || 0} sheets
                      </span>
                      {!selectedCategory && !ADSENSE_REVIEW_MODE && (
                        <Link
                          to={`/cheatsheets/category/${category.id}`}
                          className="ml-auto text-sm font-semibold text-rust-600 underline-offset-2 hover:underline"
                        >
                          Category page →
                        </Link>
                      )}
                    </div>

                    <div className="grid gap-4 pt-6 md:grid-cols-2">
                      {sheetsByCategory[category.id]?.map((sheet) => (
                        <Link
                          key={sheet.slug}
                          to={`/cheatsheets/${sheet.slug}`}
                          className="group flex items-start justify-between gap-4 rounded-2xl border border-paper-500 bg-paper-50 p-6 transition-colors hover:border-rust-400"
                        >
                          <span>
                            <span className="font-serif text-xl font-semibold leading-snug group-hover:text-rust-600">
                              {sheet.title}
                            </span>
                            <span className="mt-1.5 line-clamp-2 block text-sm leading-relaxed text-ink-muted">
                              {sheet.shortDescription}
                            </span>
                            {sheetMeta(sheet)}
                          </span>
                          <ArrowRight className="mt-1.5 h-5 w-5 shrink-0 text-ink-faint transition-all group-hover:translate-x-1 group-hover:text-rust-500" />
                        </Link>
                      ))}
                    </div>
                  </motion.section>
                )
              )}
            </div>
          )}
        </main>

        {/* About / SEO text — kept lower on the page, below the usable hub */}
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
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

        {/* Dark newsletter block */}
        <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <DarkNewsletterBlock />
        </div>
      </div>
    </>
  );
}
