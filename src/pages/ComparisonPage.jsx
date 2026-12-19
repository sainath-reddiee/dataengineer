// src/pages/ComparisonPage.jsx
/**
 * Hybrid "B docs detail" presentation with the "C index" dark verdict
 * hero: 3-column docs shell (left section rail / content / right TOC +
 * related), implemented inline with Tailwind semantic
 * tokens (paper = #FAF8F4 cream, ink = #1B1A17, rust = #B4441F in
 * light mode; tokens flip in dark mode, intentionally-dark blocks use
 * fixed hex). Rails stack below the content on smaller screens so no
 * links are lost. Section rules (19 Dec 2026): rails are static
 * (scroll away, never sticky/floating) with full titles; exactly one
 * dark Weekly block at the end of the article column — no rail
 * subscribe. Data, meta, schema, noindex and resolver-link logic
 * are unchanged; the per-use-case verdict is the existing
 * shortVerdict + finalVerdict ("Choose X if…") copy, and the dimension
 * tally is counted from the existing features[].winner values.
 */
import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import {
    ArrowLeft,
    CheckCircle,
    XCircle,
    Trophy,
    Scale,
    AlertCircle,
    ThumbsUp,
    ThumbsDown,
    ChevronRight,
    HelpCircle
} from 'lucide-react';

// Data
import { getComparison } from '../lib/pseo/comparisonLoader';


// SEO Factories
import { generateComparisonMeta, generateComparisonCanonical } from '@/lib/pseo/metadataFactory';
import { SITE_CONFIG } from '@/lib/seoConfig';


import { getResolvedRelated } from '@/lib/pseo/corpusLoader';
import RelatedLinks from '@/components/RelatedLinks';
import { DarkNewsletterBlock } from '@/components/hybrid';
import { buildTechArticleSchema, normalizeSources } from '@/lib/pseo/pageMeta';
import { getParkedSsgContent } from '@/utils/ssgArticle';
import { isAdSenseNoindexPath } from '@/data/adsenseQualityGate';

// ── Hybrid docs shell (inline; shared DocsShell not yet available) ──

const DOC_SECTIONS = [
    { label: 'Articles', to: '/articles', prominent: true },
    { label: 'Glossary', to: '/glossary' },
    { label: 'Compare', to: '/compare' },
    { label: 'Cheat Sheets', to: '/cheatsheets' },
    { label: 'How-to', to: '/how-to' },
    { label: 'Errors', to: '/errors' },
    { label: 'Reference', to: '/reference' },
];

const KICKER = 'text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500';

const PROSE =
    'prose max-w-none text-[17px] leading-[1.85] text-ink-body ' +
    '[&_h2]:font-serif [&_h2]:text-[28px] [&_h2]:leading-tight [&_h2]:text-ink [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:scroll-mt-24 ' +
    '[&_h3]:font-serif [&_h3]:text-xl [&_h3]:text-ink [&_h3]:mt-8 [&_h3]:mb-2 [&_h3]:scroll-mt-24 ' +
    '[&_p]:my-4 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1.5 ' +
    '[&_a]:text-rust-500 [&_a]:underline [&_a]:underline-offset-2 [&_strong]:text-ink ' +
    '[&_code]:font-mono [&_code]:text-[0.88em] [&_code]:bg-paper-300 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded-md [&_code]:[overflow-wrap:anywhere] ' +
    // Code wraps in full inside its own box — never silently clipped.
    '[&_pre]:bg-[#201D19] [&_pre]:rounded-xl [&_pre]:p-5 [&_pre]:whitespace-pre-wrap [&_pre]:[overflow-wrap:anywhere] [&_pre]:my-6 ' +
    '[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-[#F1EBE2] ' +
    '[&_blockquote]:border-l-2 [&_blockquote]:border-rust-500 [&_blockquote]:pl-4 [&_blockquote]:italic ' +
    '[&_th]:[overflow-wrap:anywhere] [&_td]:[overflow-wrap:anywhere]';

// Markdown inside the dark verdict hero (fixed hex so it stays dark in both modes).
const PROSE_DARK =
    'prose max-w-none text-[16px] leading-[1.75] text-[#EDE6DA] ' +
    '[&_h3]:text-[11px] [&_h3]:font-sans [&_h3]:font-bold [&_h3]:uppercase [&_h3]:tracking-[0.18em] [&_h3]:text-[#E2A487] [&_h3]:mt-0 [&_h3]:mb-3 ' +
    '[&_p]:my-3 [&_p]:text-[#EDE6DA] [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_li]:my-1.5 [&_li]:text-[#EDE6DA] [&_li::marker]:text-[#E2A487] ' +
    '[&_a]:text-[#E2A487] [&_a]:underline [&_a]:underline-offset-2 [&_strong]:text-[#FAF8F4] ' +
    '[&_code]:font-mono [&_code]:text-[0.88em] [&_code]:bg-[#2A2721] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded-md';

function SectionRail({ activeTo, currentLabel }) {
    return (
        <aside className="hidden lg:block">
            <nav aria-label="Documentation sections" className="border-r border-paper-500/70 pr-6">
                <p className={KICKER}>Docs</p>
                <ul className="mt-4 space-y-1">
                    {DOC_SECTIONS.map((s) => (
                        <li key={s.to}>
                            <Link
                                to={s.to}
                                aria-current={s.to === activeTo ? 'page' : undefined}
                                className={`block rounded-lg px-3 py-2 text-sm transition-colors [overflow-wrap:anywhere] ${
                                    s.prominent
                                        ? 'mb-2 border border-rust-500 bg-rust-500/[0.07] font-serif text-base font-semibold text-rust-600 hover:border-rust-600'
                                        : s.to === activeTo
                                            ? 'bg-rust-500/10 font-bold text-rust-500'
                                            : 'text-ink-body hover:bg-paper-300 hover:text-ink'
                                }`}
                            >
                                {s.label}
                            </Link>
                        </li>
                    ))}
                </ul>
                {currentLabel && (
                    <p className="mt-5 border-t border-paper-500/70 px-3 pt-4 text-sm font-semibold leading-snug text-ink">
                        {currentLabel}
                    </p>
                )}
            </nav>
        </aside>
    );
}

function TocRail({ items }) {
    if (!items.length) return null;
    return (
        <nav aria-label="On this page">
            <p className={KICKER}>On this page</p>
            <ul className="mt-3 border-l border-paper-500/70">
                {items.map((item) => (
                    <li key={item.id}>
                        <a
                            href={`#${item.id}`}
                            className="block py-1.5 pl-4 text-sm leading-snug text-ink-muted transition-colors [overflow-wrap:anywhere] hover:text-rust-500"
                        >
                            {item.label}
                        </a>
                    </li>
                ))}
            </ul>
        </nav>
    );
}


const renderer = new marked.Renderer();

// Markdown tables: own horizontal scroll box + visible hint on small
// screens, cells wrap in full — never clipped or ellipsised.
renderer.table = function (token) {
    const cell = (c, tag) =>
        `<${tag} class="px-4 py-3 text-left align-top [overflow-wrap:anywhere]">${this.parser.parseInline(c.tokens)}</${tag}>`;
    const head = token.header.map((c) => cell(c, 'th')).join('');
    const body = token.rows
        .map((row) => `<tr class="border-t border-paper-500/60">${row.map((c) => cell(c, 'td')).join('')}</tr>`)
        .join('');
    return `<div class="my-6"><div class="overflow-x-auto rounded-xl border border-paper-500"><table class="w-full min-w-[560px] border-collapse text-sm"><thead class="bg-paper-300"><tr>${head}</tr></thead><tbody>${body}</tbody></table></div><p class="mt-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-faint lg:hidden">Scroll sideways \u2192</p></div>`;
};

const renderMarkdown = (content, className = PROSE) => {
    if (!content) return null;
    const html = marked.parse(content, { breaks: true, gfm: true, renderer });
    return <div className={className} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />;
};

const ComparisonPage = () => {
    const { slug } = useParams();
    const navigate = useNavigate();
    const [comparison, setComparison] = useState(null);
    const [derivedData, setDerivedData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const loadData = async () => {
            try {
                setLoading(true);
                const data = await getComparison(slug);
                if (!data) {
                    navigate('/compare', { replace: true });
                    return;
                }

                // Calculate derived data SAFELY inside try-catch
                const meta = generateComparisonMeta(data);
                const canonical = generateComparisonCanonical(slug);

                setComparison(data);
                setDerivedData({ meta, canonical, relatedLinks: null });
                const relatedLinks = await getResolvedRelated('comparisons', slug);
                setDerivedData((prev) => (prev ? { ...prev, relatedLinks } : prev));

            } catch (err) {
                console.error("Error loading comparison:", err);
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        if (slug) loadData();
    }, [slug, navigate]);

    const parkedSsgHtml = getParkedSsgContent(`/compare/${slug}`);
    if (((loading || !comparison || !derivedData) || error) && parkedSsgHtml) {
        return (
            <div className="bg-paper pt-4 pb-12 text-ink-body">
                <div className="container mx-auto px-6 max-w-4xl">
                    <div
                        className="seo-content"
                        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(parkedSsgHtml) }}
                    />
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-paper flex items-center justify-center p-4">
                <Helmet>

                </Helmet>
                <div className="bg-red-500/10 border border-red-500/40 rounded-2xl p-6 max-w-md">
                    <h2 className="text-ink text-xl font-bold mb-2">Error Loading Comparison</h2>
                    <p className="text-ink-body">Something went wrong while loading the content.</p>
                    <p className="text-xs text-ink-muted mt-4 font-mono">{error}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="mt-6 px-4 py-2 bg-[#B4441F] text-[#FAF8F4] rounded-xl hover:bg-[#9C3A1A] transition font-semibold"
                    >
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    if (loading || !comparison || !derivedData) {
        return (
            <div className="min-h-screen bg-paper flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-rust-500"></div>
            </div>
        );
    }

    const { meta, canonical } = derivedData;

    // Build BreadcrumbList + FAQPage JSON-LD (was previously missing — losing rich snippets)
    const breadcrumbSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_CONFIG.url },
            { '@type': 'ListItem', position: 2, name: 'Comparisons', item: `${SITE_CONFIG.url}/compare` },
            { '@type': 'ListItem', position: 3, name: `${comparison.toolA} vs ${comparison.toolB}`, item: canonical },
        ],
    };

    const faqSchema = Array.isArray(comparison.faqs) && comparison.faqs.length > 0 ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: comparison.faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
    } : null;

    const articleSchema = buildTechArticleSchema({
        title: meta.title,
        description: meta.description,
        pathname: `/compare/${comparison.slug}`,
        dateModified: comparison.lastUpdated,
        section: 'Comparisons',
        keywords: [comparison.toolA, comparison.toolB],
    });
    const sources = normalizeSources(comparison.sources);
    const ogImage = SITE_CONFIG.ogImage.url;
    const noindex = isAdSenseNoindexPath(`/compare/${slug}`);

    // Dimension tally counted from the existing feature winners (presentation only).
    const features = Array.isArray(comparison.features) ? comparison.features : [];
    // Feature winners sometimes use short names ("Airflow" for "Apache Airflow").
    const winnerIs = (winner, tool) => {
        if (!winner || !tool) return false;
        const w = String(winner).toLowerCase();
        const t = String(tool).toLowerCase();
        return w === t || t.includes(w) || w.includes(t);
    };
    const winsA = features.filter((f) => winnerIs(f.winner, comparison.toolA)).length;
    const winsB = features.filter((f) => winnerIs(f.winner, comparison.toolB)).length;

    const tocItems = [
        { id: 'verdict', label: 'The verdict' },
        { id: 'feature-comparison', label: 'Feature comparison' },
        { id: 'pros-cons', label: 'Pros & cons' },
        { id: 'detailed-analysis', label: 'Detailed analysis' },
        ...(Array.isArray(comparison.faqs) && comparison.faqs.length > 0 ? [{ id: 'faq', label: 'FAQ' }] : []),
        ...((comparison.reviewNote || sources.length > 0) ? [{ id: 'how-reviewed', label: 'How this was reviewed' }] : []),
    ];

    const prosConsCard = (tool, pros, cons) => (
        <div className="h-full rounded-2xl border border-paper-500 bg-paper-50 p-6">
            <h3 className="border-b border-paper-500/70 pb-4 font-serif text-2xl font-semibold text-ink">
                {tool}
            </h3>
            <div className="mt-5">
                <h4 className="flex items-center gap-2 font-semibold text-ink">
                    <ThumbsUp className="h-5 w-5 text-rust-500" /> Pros
                </h4>
                <ul className="mt-3 space-y-2.5">
                    {pros.map((pro, i) => (
                        <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                            <CheckCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-rust-500/70" />
                            {pro}
                        </li>
                    ))}
                </ul>
            </div>
            <div className="mt-6">
                <h4 className="flex items-center gap-2 font-semibold text-ink">
                    <ThumbsDown className="h-5 w-5 text-ink-faint" /> Cons
                </h4>
                <ul className="mt-3 space-y-2.5">
                    {cons.map((con, i) => (
                        <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                            <XCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-ink-faint" />
                            {con}
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );

    return (
        <>
            <Helmet>
                <title>{meta.title}</title>
                <meta name="description" content={meta.description} />
                <meta name="keywords" content={meta.keywords} />
                <link rel="canonical" href={canonical} />
                <meta name="robots" content={noindex ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large'} />
                <meta property="og:title" content={meta.title} />
                <meta property="og:description" content={meta.description} />
                <meta property="og:type" content="article" />
                <meta property="og:url" content={canonical} />
                <meta property="og:image" content={ogImage} />
                <meta property="og:image:width" content={String(SITE_CONFIG.ogImage.width)} />
                <meta property="og:image:height" content={String(SITE_CONFIG.ogImage.height)} />
                <meta property="og:image:alt" content={`${comparison.toolA} vs ${comparison.toolB}`} />
                <meta property="og:site_name" content={SITE_CONFIG.name} />
                <meta property="og:locale" content="en_US" />
                {!noindex && <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>}
                {!noindex && faqSchema && <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>}
                {!noindex && <script type="application/ld+json">{JSON.stringify(articleSchema)}</script>}
            </Helmet>

            <div className="min-h-screen bg-paper text-ink-body">
                <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
                    {/* Breadcrumb */}
                    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 border-b border-paper-500/70 py-4 text-sm">
                        <Link to="/" className="text-ink-muted transition-colors hover:text-rust-500">Home</Link>
                        <ChevronRight className="h-4 w-4 text-ink-faint" />
                        <Link to="/compare" className="text-ink-muted transition-colors hover:text-rust-500">Comparisons</Link>
                        <ChevronRight className="h-4 w-4 text-ink-faint" />
                        <span aria-current="page" className="font-semibold text-rust-500 [overflow-wrap:anywhere]">{comparison.toolA} vs {comparison.toolB}</span>
                    </nav>

                    <div className="grid grid-cols-1 gap-10 pb-20 pt-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[240px_minmax(0,1fr)_264px] xl:gap-10">
                        <SectionRail activeTo="/compare" currentLabel={`${comparison.toolA} vs ${comparison.toolB}`} />

                        <main className="min-w-0">
                            <Link to="/compare" className="inline-flex items-center gap-2 text-sm font-semibold text-rust-500 transition-colors hover:text-rust-600">
                                <ArrowLeft className="h-4 w-4" />
                                Back to Hub
                            </Link>

                            {/* Header */}
                            <header className="mt-4">
                                <p className={KICKER}>
                                    Compare{comparison.category ? ` · ${comparison.category}` : ''}
                                </p>
                                <h1 className="mt-3 break-words font-serif text-4xl font-semibold leading-[1.1] text-ink md:text-5xl">
                                    {comparison.toolA} <span className="text-rust-500">vs</span> {comparison.toolB}
                                </h1>
                                <p className="mt-4 text-sm text-ink-muted">
                                    By {SITE_CONFIG.author.name}
                                    {comparison.lastUpdated ? ` · Updated ${comparison.lastUpdated}` : ''}
                                </p>
                            </header>

                            {/* Dark verdict hero: per-use-case verdict up front */}
                            <motion.section
                                id="verdict"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="mt-7 scroll-mt-24 rounded-2xl bg-[#1B1A17] p-6 text-[#FAF8F4] sm:p-8"
                            >
                                <p className="flex items-start gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#E2A487]">
                                    <Trophy className="mt-0.5 h-4 w-4 shrink-0" />
                                    <span className="[overflow-wrap:anywhere]">The verdict: {comparison.winner}</span>
                                </p>
                                <p className="mt-3 font-serif text-2xl font-semibold leading-snug sm:text-[28px]">
                                    {comparison.shortVerdict}
                                </p>
                                {features.length > 0 && (
                                    <div className="mt-5 flex flex-wrap gap-2 text-[13px] font-semibold">
                                        <span className="rounded-full border border-[#45403A] bg-[#2A2721] px-3 py-1.5">
                                            {comparison.toolA} wins {winsA} of {features.length} dimensions
                                        </span>
                                        <span className="rounded-full border border-[#45403A] bg-[#2A2721] px-3 py-1.5">
                                            {comparison.toolB} wins {winsB} of {features.length} dimensions
                                        </span>
                                    </div>
                                )}
                                {comparison.finalVerdict && (
                                    <div className="mt-6 border-t border-[#45403A] pt-6">
                                        {renderMarkdown(comparison.finalVerdict, PROSE_DARK)}
                                    </div>
                                )}
                            </motion.section>

                            {/* Decision table — first-class, scrolls horizontally on mobile */}
                            <section id="feature-comparison" className="mt-12 scroll-mt-24">
                                <h2 className="flex items-center gap-2.5 font-serif text-[28px] font-semibold text-ink">
                                    <Scale className="h-6 w-6 text-rust-500" />
                                    Feature Comparison
                                </h2>
                                <div className="mt-5 overflow-x-auto rounded-2xl border border-paper-500 bg-paper-50">
                                    <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                                        <thead>
                                            <tr className="bg-paper-300">
                                                <th scope="col" className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted">Feature</th>
                                                <th scope="col" className="w-1/3 px-5 py-3.5 text-[11px] font-bold uppercase tracking-[0.08em] text-ink">{comparison.toolA}</th>
                                                <th scope="col" className="w-1/3 px-5 py-3.5 text-[11px] font-bold uppercase tracking-[0.08em] text-ink">{comparison.toolB}</th>
                                                <th scope="col" className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-[0.08em] text-rust-500">Winner</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {features.map((feature, i) => (
                                                <tr key={i} className="border-t border-paper-500/60 align-top transition-colors hover:bg-paper-300/60">
                                                    <td className="px-5 py-4 font-semibold text-ink [overflow-wrap:anywhere]">{feature.name}</td>
                                                    <td className="px-5 py-4 leading-relaxed [overflow-wrap:anywhere]">{feature.toolAValue}</td>
                                                    <td className="px-5 py-4 leading-relaxed [overflow-wrap:anywhere]">{feature.toolBValue}</td>
                                                    <td className="px-5 py-4">
                                                        <span className={`inline-block rounded-full px-3 py-1 text-left text-xs font-bold leading-snug [overflow-wrap:anywhere] ${
                                                            winnerIs(feature.winner, comparison.toolA)
                                                                ? 'bg-rust-500/10 text-rust-500'
                                                                : winnerIs(feature.winner, comparison.toolB)
                                                                    ? 'bg-paper-400 text-ink'
                                                                    : 'bg-paper-300 text-ink-muted'
                                                        }`}>
                                                            {feature.winner}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-faint lg:hidden">
                                    Scroll sideways →
                                </p>
                            </section>

                            {/* Pros / cons */}
                            <section id="pros-cons" className="mt-12 scroll-mt-24">
                                <h2 className="font-serif text-[28px] font-semibold text-ink">Pros &amp; Cons</h2>
                                <div className="mt-5 grid gap-5 md:grid-cols-2">
                                    {prosConsCard(comparison.toolA, comparison.pros.toolA, comparison.cons.toolA)}
                                    {prosConsCard(comparison.toolB, comparison.pros.toolB, comparison.cons.toolB)}
                                </div>
                            </section>

                            {/* Detailed Analysis / Intro */}
                            <article id="detailed-analysis" className="mt-12 scroll-mt-24">
                                <h2 className="font-serif text-[28px] font-semibold text-ink">Detailed Analysis</h2>
                                <div className="mt-2">
                                    {renderMarkdown(comparison.intro)}
                                </div>
                            </article>

                            {/* FAQs */}
                            {Array.isArray(comparison.faqs) && comparison.faqs.length > 0 && (
                                <section id="faq" className="mt-12 scroll-mt-24">
                                    <h2 className="flex items-center gap-2 font-serif text-[28px] font-semibold text-ink">
                                        <HelpCircle className="h-6 w-6 text-rust-500" />
                                        Frequently Asked Questions
                                    </h2>
                                    <div className="mt-5 space-y-3">
                                        {comparison.faqs.map((faq, i) => (
                                            <details
                                                key={i}
                                                className="group rounded-xl border border-paper-500 bg-paper-50 p-5 open:border-rust-500/40"
                                            >
                                                <summary className="flex cursor-pointer items-start justify-between gap-4 font-semibold text-ink">
                                                    <span className="flex-1">{faq.question}</span>
                                                    <ChevronRight className="h-5 w-5 flex-shrink-0 text-rust-500 transition-transform group-open:rotate-90" />
                                                </summary>
                                                <p className="mt-3 leading-relaxed">{faq.answer}</p>
                                            </details>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {(comparison.reviewNote || sources.length > 0) && (
                                <section id="how-reviewed" className="mt-12 scroll-mt-24 rounded-2xl border border-paper-500 bg-paper-50 p-6">
                                    <h2 className="font-serif text-[22px] font-semibold text-ink">How this comparison was reviewed</h2>
                                    {comparison.reviewNote && (
                                        <p className="mt-3 leading-relaxed">{comparison.reviewNote}</p>
                                    )}
                                    {sources.length > 0 && (
                                        <>
                                            <h3 className="mt-5 font-semibold text-ink">Sources</h3>
                                            <ul className="mt-2 space-y-2">
                                                {sources.map((source, i) => (
                                                    <li key={i}>
                                                        {source.url ? (
                                                            <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-rust-500 underline underline-offset-2 [overflow-wrap:anywhere] hover:text-rust-600">
                                                                {source.title}
                                                            </a>
                                                        ) : (
                                                            <span>{source.title}</span>
                                                        )}
                                                    </li>
                                                ))}
                                            </ul>
                                        </>
                                    )}
                                </section>
                            )}

                            {/* Disclaimer */}
                            <div className="mt-10 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                                <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-500" />
                                <p className="text-sm leading-relaxed">
                                    <strong className="text-ink">Note:</strong> Comparison data is based on features available as of {comparison.lastUpdated}.
                                    Both tools evolve rapidly. We recommend trying both for your specific use case.
                                </p>
                            </div>

                            {/* The one dark Weekly block — end of article column */}
                            <div className="mt-14">
                                <DarkNewsletterBlock source="comparison_detail" />
                            </div>
                        </main>

                        {/* Right rail: Articles + TOC + resolver related links.
                            Static (scrolls away); stacks below content under xl. */}
                        <aside className="min-w-0 lg:col-start-2 xl:col-start-auto">
                            <div className="space-y-8">
                                <Link
                                    to="/articles"
                                    className="block rounded-xl border border-rust-500 bg-rust-500/[0.07] px-4 py-3 font-serif text-lg font-semibold text-rust-600 transition-colors hover:border-rust-600"
                                >
                                    Articles →
                                    <span className="mt-0.5 block font-sans text-sm font-normal text-ink-muted">
                                        In-depth deep dives
                                    </span>
                                </Link>
                                <TocRail items={tocItems} />
                                <RelatedLinks
                                    links={derivedData.relatedLinks}
                                    className="space-y-8 [&_section]:mt-0 [&_section]:border-t-0 [&_section]:pt-0 [&_h2]:font-sans [&_h2]:text-[11px] [&_h2]:font-bold [&_h2]:uppercase [&_h2]:tracking-[0.18em] [&_h2]:text-rust-500 [&_ul]:mt-3 [&_a]:text-sm [&_a]:font-medium [&_a]:leading-snug [&_a]:text-ink [&_a]:no-underline [&_a]:[overflow-wrap:anywhere] [&_a:hover]:text-rust-500 [&_a:hover]:underline"
                                />
                            </div>
                        </aside>
                    </div>
                </div>
            </div>
        </>
    );
};

export default ComparisonPage;
