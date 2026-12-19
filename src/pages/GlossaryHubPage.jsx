// src/pages/GlossaryHubPage.jsx
/**
 * Glossary Hub Page — A "Editorial Journal" hub (hybrid design, 19 Dec 2026)
 * Lists all glossary terms organized by category.
 * Acts as the "hub" in hub-and-spoke internal linking model.
 *
 * Presentation only: data source (searchIndex), search/filter logic,
 * meta/Helmet, noindex gate and every internal link are unchanged.
 * Hero + dark newsletter block are implemented inline (Tailwind + the real
 * newsletter hooks) so this page has no dependency on the parallel
 * src/components/hybrid/ build; swap in EditorialHubHero /
 * DarkNewsletterBlock later if their API lands as expected.
 */

import { useState, useMemo, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { Search, ChevronRight, X, ArrowRight, CheckCircle, Loader2 } from 'lucide-react';

// Data - Use searchIndex for efficient search
import searchIndex from '@/data/searchIndex.json';
import categories from '@/data/pseo/categories.json';
import { isAdSenseNoindexPath } from '@/data/adsenseQualityGate';

// Newsletter (same hooks as src/components/Newsletter.jsx)
import { useNewsletter } from '@/hooks/useWordPress';
import { useFormSpamGuard } from '@/hooks/useFormSpamGuard';
import { trackNewsletterSignup } from '@/utils/analytics';

// Make GLOSSARY_CATEGORIES available from the JSON
const GLOSSARY_CATEGORIES = categories;

// PSEO utilities
import { generateGlossaryHubMeta, generateGlossaryCanonical } from '@/lib/pseo/metadataFactory';
import { SITE_CONFIG } from '@/lib/seoConfig';

// Curated entry points, resolved against the live data below (any slug that
// disappears from searchIndex simply drops out and is backfilled). Labelled
// as editor's picks — no "term of the week" claim is made.
const EDITOR_PICK_SLUGS = ['micro-partition', 'exactly-once', 'data-contracts', 'clustering-key'];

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
            trackNewsletterSignup('glossary_hub');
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
                    <label htmlFor="glossary-newsletter-email" className="sr-only">Email address</label>
                    <input
                        id="glossary-newsletter-email"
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

export function GlossaryHubPage() {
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

    // Use lightweight searchIndex instead of full glossaryData
    const allTerms = searchIndex.glossary;

    // Category counts for the chips (derived from the same data).
    const categoryCounts = useMemo(() => {
        const counts = {};
        allTerms.forEach((term) => {
            counts[term.category] = (counts[term.category] || 0) + 1;
        });
        return counts;
    }, [allTerms]);

    // Editor's picks: curated slugs resolved from data, backfilled with the
    // first remaining terms so the block never renders empty slots.
    const editorPicks = useMemo(() => {
        const bySlug = new Map(allTerms.map((term) => [term.slug, term]));
        const picks = EDITOR_PICK_SLUGS.map((slug) => bySlug.get(slug)).filter(Boolean);
        if (picks.length < 4) {
            for (const term of allTerms) {
                if (picks.length >= 4) break;
                if (!picks.includes(term)) picks.push(term);
            }
        }
        return picks.slice(0, 4);
    }, [allTerms]);

    // Filter terms based on search and category
    const filteredTerms = useMemo(() => {
        let terms = allTerms;

        if (selectedCategory) {
            terms = terms.filter((term) => term.category === selectedCategory);
        }

        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            terms = terms.filter(
                (term) =>
                    term.term.toLowerCase().includes(query) ||
                    term.shortDefinition.toLowerCase().includes(query)
            );
        }

        return terms;
    }, [allTerms, searchQuery, selectedCategory]);

    // Group terms by category for display
    const termsByCategory = useMemo(() => {
        if (selectedCategory) {
            return { [selectedCategory]: filteredTerms };
        }

        const grouped = {};
        filteredTerms.forEach((term) => {
            if (!grouped[term.category]) {
                grouped[term.category] = [];
            }
            grouped[term.category].push(term);
        });
        return grouped;
    }, [filteredTerms, selectedCategory]);

    const isFiltering = Boolean(searchQuery.trim() || selectedCategory);
    const categoryName = (id) => GLOSSARY_CATEGORIES.find((c) => c.id === id)?.name || id;

    // Generate SEO data
    const meta = generateGlossaryHubMeta(allTerms.length);
    const canonical = generateGlossaryCanonical();
    const noindex = isAdSenseNoindexPath('/glossary');

    const breadcrumbSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_CONFIG.url },
            { '@type': 'ListItem', position: 2, name: 'Glossary', item: canonical },
        ],
    };

    return (
        <>
            <Helmet>
                <title>{meta.title}</title>
                <meta name="description" content={meta.description} />
                <meta name="keywords" content={meta.keywords} />
                <link rel="canonical" href={canonical} />
                <meta name="robots" content={noindex ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large'} />

                {/* Open Graph */}
                <meta property="og:type" content="website" />
                <meta property="og:title" content={meta.title} />
                <meta property="og:description" content={meta.description} />
                <meta property="og:url" content={canonical} />
                <meta property="og:image" content={SITE_CONFIG.ogImage.url} />
                <meta property="og:image:width" content={String(SITE_CONFIG.ogImage.width)} />
                <meta property="og:image:height" content={String(SITE_CONFIG.ogImage.height)} />
                <meta property="og:image:alt" content={meta.title} />
                <meta property="og:site_name" content={SITE_CONFIG.name} />
                <meta property="og:locale" content="en_US" />

                {/* Twitter */}
                {!noindex && <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>}
            </Helmet>

            <div className="min-h-screen bg-paper text-ink">
                {/* Breadcrumb */}
                <div className="border-b border-paper-500">
                    <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
                        <nav className="flex items-center gap-2 text-sm" aria-label="Breadcrumb">
                            <Link to="/" className="text-ink-muted transition-colors hover:text-rust-600">
                                Home
                            </Link>
                            <ChevronRight className="h-4 w-4 text-ink-faint" />
                            <span className="font-medium text-rust-600">Glossary</span>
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
                            The Reference Shelf · {allTerms.length} terms
                        </p>
                        <h1 className="mx-auto mt-5 max-w-3xl font-serif text-[42px] font-semibold leading-[1.05] sm:text-6xl">
                            Data engineering glossary,{' '}
                            <em className="text-rust-500">defined properly.</em>
                        </h1>
                        <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">
                            Every term explained the way it behaves in production — trade-offs,
                            failure modes, and the numbers that matter.
                        </p>

                        {/* Prominent search */}
                        <div className="relative mx-auto mt-8 max-w-2xl text-left">
                            <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" />
                            <label htmlFor="glossary-search" className="sr-only">Search glossary terms</label>
                            <input
                                id="glossary-search"
                                ref={searchInputRef}
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={`Search ${allTerms.length} terms — Snowflake, dbt, ETL…`}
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
                                All · {allTerms.length}
                            </button>
                            {GLOSSARY_CATEGORIES.map((category) => (
                                <button
                                    key={category.id}
                                    onClick={() =>
                                        setSelectedCategory(selectedCategory === category.id ? null : category.id)
                                    }
                                    aria-pressed={selectedCategory === category.id}
                                    className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${selectedCategory === category.id
                                        ? 'border-ink bg-ink text-paper'
                                        : 'border-paper-500 bg-paper-50 text-ink-body hover:border-rust-400 hover:text-rust-600'
                                        }`}
                                >
                                    {category.name} · {categoryCounts[category.id] || 0}
                                </button>
                            ))}
                        </div>

                        {isFiltering && (
                            <p className="mt-5 text-sm text-ink-muted" role="status">
                                {filteredTerms.length} {filteredTerms.length === 1 ? 'term' : 'terms'}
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
                                to={`/glossary/${editorPicks[0].slug}`}
                                className="group rounded-2xl border border-paper-500 bg-paper-50 p-7 transition-colors hover:border-rust-400 sm:p-9"
                            >
                                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-500">
                                    Start here · Editor&rsquo;s pick
                                </p>
                                <h2 className="mt-3 font-serif text-4xl font-semibold leading-tight group-hover:text-rust-600">
                                    {editorPicks[0].term}
                                </h2>
                                <p className="mt-3 text-[17px] leading-relaxed text-ink-body">
                                    {editorPicks[0].shortDefinition}
                                </p>
                                <span className="mt-5 inline-flex items-center gap-1.5 font-bold text-rust-600">
                                    Read the full entry
                                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                                </span>
                            </Link>
                            <div className="grid gap-4">
                                {editorPicks.slice(1).map((term) => (
                                    <Link
                                        key={term.slug}
                                        to={`/glossary/${term.slug}`}
                                        className="group rounded-2xl border border-paper-500 bg-paper-50 px-6 py-5 transition-colors hover:border-rust-400"
                                    >
                                        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-500">
                                            {categoryName(term.category)}
                                        </p>
                                        <h3 className="mt-1.5 font-serif text-[21px] font-semibold leading-snug group-hover:text-rust-600">
                                            {term.term}
                                        </h3>
                                        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-muted">
                                            {term.shortDefinition}
                                        </p>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                {/* Terms by category — stacked editorial list */}
                <main className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
                    {Object.keys(termsByCategory).length === 0 || filteredTerms.length === 0 ? (
                        <div className="py-16 text-center">
                            <Search className="mx-auto mb-4 h-12 w-12 text-ink-faint" />
                            <p className="font-serif text-2xl">No terms found matching “{searchQuery}”</p>
                            <button
                                onClick={() => {
                                    setSearchQuery('');
                                    setSelectedCategory(null);
                                }}
                                className="mt-4 font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500"
                            >
                                Clear filters
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-14">
                            {GLOSSARY_CATEGORIES.filter((cat) => termsByCategory[cat.id]?.length > 0).map(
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
                                                {termsByCategory[category.id]?.length || 0} terms
                                            </span>
                                            {!selectedCategory && (
                                                <button
                                                    onClick={() => setSelectedCategory(category.id)}
                                                    className="ml-auto text-sm font-semibold text-rust-600 underline-offset-2 hover:underline"
                                                >
                                                    View only this shelf →
                                                </button>
                                            )}
                                        </div>

                                        <div className="grid gap-x-10 md:grid-cols-2">
                                            {termsByCategory[category.id]?.map((term) => (
                                                <Link
                                                    key={term.slug}
                                                    to={`/glossary/${term.slug}`}
                                                    className="group flex items-start justify-between gap-4 border-b border-paper-500 py-5"
                                                >
                                                    <span>
                                                        <span className="font-serif text-xl font-semibold leading-snug group-hover:text-rust-600">
                                                            {term.term}
                                                        </span>
                                                        <span className="mt-1 line-clamp-2 block text-sm leading-relaxed text-ink-muted">
                                                            {term.shortDefinition}
                                                        </span>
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
                            About this glossary
                        </p>
                        <h2 className="mt-3 font-serif text-3xl font-semibold">Want to go deeper?</h2>
                        <p className="mt-3 leading-relaxed text-ink-body">
                            This glossary covers the terminology behind modern data stacks — from
                            Snowflake and Kafka to dbt and data contracts — with each entry written
                            around how the concept behaves in production. Pair it with our{' '}
                            <Link to="/articles" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500">
                                in-depth articles
                            </Link>{' '}
                            and{' '}
                            <Link to="/cheatsheets" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500">
                                cheat sheets
                            </Link>{' '}
                            when you need the full picture, not just the definition.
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

export default GlossaryHubPage;
