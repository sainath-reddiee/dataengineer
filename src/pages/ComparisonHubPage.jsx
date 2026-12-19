// src/pages/ComparisonHubPage.jsx
// Hybrid design (surface 4/6): A editorial hero + C dense index table.
// Presentation only — data, meta, noindex, links and search/filter logic
// are unchanged. Shared hybrid components did not exist yet when this was
// built, so the hero/chips/newsletter block are implemented inline with
// Tailwind semantic tokens (paper/ink/rust) rather than imported.
import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { ChevronRight, ArrowRight, ArrowUpRight, Search, X } from 'lucide-react';

// Data - Use searchIndex for all comparisons (includes pSEO additions)
import searchIndex from '@/data/searchIndex.json';

// SEO Factories
import { generateComparisonHubMeta, generateComparisonCanonical } from '@/lib/pseo/metadataFactory';
import { SITE_CONFIG } from '@/lib/seoConfig';
import { isAdSenseNoindexPath } from '@/data/adsenseQualityGate';
import { winnerBadgeText } from '@/lib/pseo/pageMeta';

// Display-only label for the raw category slug (filter values stay raw).
const categoryLabel = (cat) =>
    cat.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export function ComparisonHubPage() {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState(null);

    // Use searchIndex comparisons (has all 7 including pSEO additions)
    const allComparisons = searchIndex.comparisons.map(comp => ({
        id: comp.slug,
        slug: comp.slug,
        toolA: comp.toolA,
        toolB: comp.toolB,
        category: comp.category || 'Data Engineering',
        shortVerdict: comp.shortVerdict,
        winner: comp.winner || 'It Depends'
    }));

    // Extract unique categories for filter pills
    const categories = useMemo(() => {
        const cats = [...new Set(allComparisons.map(c => c.category))];
        return cats.sort();
    }, [allComparisons]);

    const categoryCounts = useMemo(() => {
        const counts = {};
        allComparisons.forEach(c => { counts[c.category] = (counts[c.category] || 0) + 1; });
        return counts;
    }, [allComparisons]);

    // Filter comparisons based on search and category
    const comparisons = useMemo(() => {
        let filtered = allComparisons;

        if (selectedCategory) {
            filtered = filtered.filter(c => c.category === selectedCategory);
        }

        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(c =>
                c.toolA.toLowerCase().includes(query) ||
                c.toolB.toLowerCase().includes(query) ||
                (c.shortVerdict && c.shortVerdict.toLowerCase().includes(query)) ||
                c.category.toLowerCase().includes(query)
            );
        }

        return filtered;
    }, [allComparisons, searchQuery, selectedCategory]);

    const meta = generateComparisonHubMeta(allComparisons.length);
    const canonical = generateComparisonCanonical();
    const noindex = isAdSenseNoindexPath('/compare');

    const breadcrumbSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_CONFIG.url },
            { '@type': 'ListItem', position: 2, name: 'Comparisons', item: canonical },
        ],
    };

    const chipClass = (active) =>
        `inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
            active
                ? 'border-ink bg-ink text-paper'
                : 'border-paper-500 bg-paper-50 text-ink-body hover:border-ink-faint hover:text-ink'
        }`;

    return (
        <>
            <Helmet>
                <title>{meta.title}</title>
                <meta name="description" content={meta.description} />
                <meta name="keywords" content={meta.keywords} />
                <link rel="canonical" href={canonical} />
                <meta name="robots" content={noindex ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large'} />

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

                {!noindex && <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>}
            </Helmet>

            <div className="min-h-screen bg-paper text-ink">
                <div className="mx-auto max-w-6xl px-4 sm:px-6">
                    {/* Breadcrumb */}
                    <nav aria-label="Breadcrumb" className="flex items-center gap-2 pt-6 font-mono text-[12px] text-ink-faint">
                        <Link to="/" className="text-ink-muted underline-offset-2 transition-colors hover:text-rust-600 hover:underline">Home</Link>
                        <ChevronRight className="h-3.5 w-3.5 text-paper-600" aria-hidden="true" />
                        <span aria-current="page" className="text-ink-muted">Comparisons</span>
                    </nav>

                    {/* A — Editorial hero */}
                    <header className="mx-auto max-w-3xl pb-10 pt-10 text-center sm:pt-14">
                        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
                            <p className="kicker">Compare · {allComparisons.length} head-to-heads</p>
                            <h1 className="mt-4 font-serif text-[40px] font-semibold leading-[1.05] tracking-tight text-ink sm:text-[56px]">
                                Decisions, not feature lists.
                            </h1>
                            <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-ink-muted sm:text-lg">
                                Unbiased, in-depth comparisons of the top data engineering tools.
                                We break down features, pricing, and use cases so you don't have to.
                            </p>
                            <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-ink-muted">
                                Each head-to-head covers architecture, pricing models, ecosystem maturity,
                                and the workloads each platform is built for — so you can pick the right
                                warehouse, lakehouse, or orchestrator for your team without wading through
                                vendor marketing. Pair these side-by-sides with our{' '}
                                <Link to="/cheatsheets" className="font-medium text-rust-600 underline decoration-dotted underline-offset-2 hover:text-rust-700">
                                    cheat sheets
                                </Link>{' '}
                                for syntax reference, our{' '}
                                <Link to="/glossary" className="font-medium text-rust-600 underline decoration-dotted underline-offset-2 hover:text-rust-700">
                                    glossary
                                </Link>{' '}
                                for concept lookups, or dive into deep dives in the{' '}
                                <Link to="/articles" className="font-medium text-rust-600 underline decoration-dotted underline-offset-2 hover:text-rust-700">
                                    articles library
                                </Link>.
                            </p>
                        </motion.div>

                        {/* Search */}
                        <div className="relative mx-auto mt-8 max-w-xl text-left">
                            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Filter comparisons (e.g., Snowflake, dbt, Kafka...)"
                                aria-label="Search comparisons"
                                className="w-full rounded-2xl border border-paper-500 bg-paper-50 py-3.5 pl-12 pr-11 text-[16px] text-ink shadow-[0_10px_30px_rgba(80,55,20,0.08)] placeholder:text-ink-faint focus:border-rust-500 focus:outline-none"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery('')}
                                    aria-label="Clear search"
                                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-faint transition-colors hover:text-ink"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            )}
                        </div>
                    </header>

                    {/* Filter chips with counts */}
                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
                        <button onClick={() => setSelectedCategory(null)} className={chipClass(!selectedCategory)} aria-pressed={!selectedCategory}>
                            All <span className={!selectedCategory ? 'text-paper/70' : 'text-ink-faint'}>{allComparisons.length}</span>
                        </button>
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
                                className={chipClass(selectedCategory === cat)}
                                aria-pressed={selectedCategory === cat}
                            >
                                {categoryLabel(cat)}
                                <span className={selectedCategory === cat ? 'text-paper/70' : 'text-ink-faint'}>{categoryCounts[cat]}</span>
                            </button>
                        ))}
                    </div>

                    <p className="mt-5 font-mono text-[12px] uppercase tracking-wide text-ink-faint" aria-live="polite">
                        Showing {comparisons.length} of {allComparisons.length}
                        {selectedCategory ? ` · ${categoryLabel(selectedCategory)}` : ''}
                        {searchQuery.trim() ? ` · “${searchQuery.trim()}”` : ''}
                    </p>

                    {/* C — Dense index table (rows stack on mobile) */}
                    <main className="pb-4 pt-3">
                        {comparisons.length === 0 ? (
                            <div className="rounded-2xl border border-paper-500 bg-paper-50 px-6 py-14 text-center">
                                <Search className="mx-auto mb-4 h-10 w-10 text-ink-faint" aria-hidden="true" />
                                <p className="text-[17px] text-ink-muted">No comparisons found matching "{searchQuery}"</p>
                                <button
                                    onClick={() => { setSearchQuery(''); setSelectedCategory(null); }}
                                    className="mt-4 font-semibold text-rust-600 underline-offset-2 hover:underline"
                                >
                                    Clear filters
                                </button>
                            </div>
                        ) : (
                            <div className="overflow-hidden rounded-2xl border border-paper-500 bg-paper-50">
                                {/* Column header — desktop only */}
                                <div
                                    aria-hidden="true"
                                    className="hidden grid-cols-[minmax(200px,1.05fr)_minmax(0,1.9fr)_150px_minmax(140px,0.8fr)_28px] gap-4 border-b border-paper-500 bg-paper-300 px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted md:grid"
                                >
                                    <span>Comparison</span>
                                    <span>Verdict in one line</span>
                                    <span>Category</span>
                                    <span>Winner</span>
                                    <span />
                                </div>
                                <ul className="divide-y divide-paper-500/70">
                                    {comparisons.map((comparison) => (
                                        <li key={comparison.id}>
                                            <Link
                                                to={`/compare/${comparison.slug}`}
                                                className="group grid grid-cols-[minmax(0,1fr)_28px] items-start gap-x-4 gap-y-1.5 px-4 py-4 transition-colors hover:bg-rust-50 focus-visible:bg-rust-50 sm:px-5 md:grid-cols-[minmax(200px,1.05fr)_minmax(0,1.9fr)_150px_minmax(140px,0.8fr)_28px] md:items-center md:py-3.5"
                                            >
                                                <span className="min-w-0">
                                                    <span className="block font-serif text-[17px] font-semibold leading-snug text-ink group-hover:text-rust-700 md:text-[16px]">
                                                        {comparison.toolA}{' '}
                                                        <span className="font-sans text-[13px] font-medium text-ink-faint">vs</span>{' '}
                                                        {comparison.toolB}
                                                    </span>
                                                    {/* Category + winner inline on mobile */}
                                                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-muted md:hidden">
                                                        <span className="font-mono uppercase tracking-wide text-rust-600">{categoryLabel(comparison.category)}</span>
                                                        <span aria-hidden="true" className="text-paper-600">·</span>
                                                        <span>
                                                            Winner:{' '}
                                                            <span title={comparison.winner} className="font-semibold text-ink-body">
                                                                {winnerBadgeText(comparison.winner)}
                                                            </span>
                                                        </span>
                                                    </span>
                                                </span>
                                                <span className="col-span-2 line-clamp-2 min-w-0 text-[14px] leading-relaxed text-ink-muted md:col-span-1 md:line-clamp-1">
                                                    {comparison.shortVerdict}
                                                </span>
                                                <span className="hidden md:block">
                                                    <span className="inline-block rounded-full border border-paper-500 bg-paper px-2.5 py-1 text-[12px] font-semibold text-ink-body">
                                                        {categoryLabel(comparison.category)}
                                                    </span>
                                                </span>
                                                <span
                                                    title={comparison.winner}
                                                    className={`hidden min-w-0 truncate text-[13px] font-semibold md:block ${
                                                        /^(It Depends|Depends|Tie)$/i.test(comparison.winner) ? 'text-ink-muted' : 'text-ink-body'
                                                    }`}
                                                >
                                                    {winnerBadgeText(comparison.winner)}
                                                </span>
                                                <ArrowRight
                                                    className="row-start-1 mt-1 h-4 w-4 shrink-0 text-ink-faint transition-all group-hover:translate-x-0.5 group-hover:text-rust-600 md:row-auto md:mt-0"
                                                    aria-hidden="true"
                                                />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <p className="mt-8 text-center text-[15px] text-ink-muted">
                            Looking for a specific comparison?{' '}
                            <Link to="/contact" className="font-medium text-rust-600 underline-offset-2 hover:underline">Request it here</Link>.
                        </p>
                    </main>

                    {/* Dark newsletter block (links to /weekly, where the real subscribe form lives) */}
                    <section className="mb-16 mt-10 rounded-3xl bg-[#1B1A17] px-6 py-9 text-[#FAF8F4] sm:px-10">
                        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#E2A487]">Data Stack Weekly</p>
                        <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
                            <div className="max-w-xl">
                                <h2 className="font-serif text-[28px] font-semibold leading-tight sm:text-[32px]">
                                    One sharp data engineering brief, every Friday.
                                </h2>
                                <p className="mt-2 text-[15px] leading-relaxed text-[#CFC7B8]">
                                    8–9 production write-ups reviewed, numbers included, vendor hype filtered out.
                                </p>
                            </div>
                            <Link
                                to="/weekly"
                                className="inline-flex items-center gap-2 rounded-xl bg-[#B4441F] px-5 py-3 text-[15px] font-bold text-[#FAF8F4] transition-colors hover:bg-[#9C3A1A]"
                            >
                                Subscribe free <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        </div>
                    </section>
                </div>
            </div>
        </>
    );
}

export default ComparisonHubPage;
