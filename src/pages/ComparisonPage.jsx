// src/pages/ComparisonPage.jsx
/**
 * Detail v3 content-first presentation: ONE breadcrumb, title +
 * inline byline immediately, compact verdict (existing shortVerdict +
 * finalVerdict "Choose X if…" copy, tally counted from existing
 * features[].winner values) as the TL;DR — no dark hero, metadata
 * table, sibling pills, scroll hint or floating elements. Desktop:
 * slim plain-text right rail (TOC, Articles first, siblings, other
 * clusters), static. Mobile: rail stacks after the content with a
 * collapsed "More in X (N)" disclosure, then the one dark Weekly
 * block at the very end. Data, meta, schema, noindex and
 * resolver-link logic are unchanged; no content is trimmed.
 */
import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import {
    CheckCircle,
    XCircle,
    Scale,
    AlertCircle,
    ThumbsUp,
    ThumbsDown,
    ChevronRight,
    ChevronDown,
    HelpCircle
} from 'lucide-react';

// Data
import { getComparison } from '../lib/pseo/comparisonLoader';


// SEO Factories
import { generateComparisonMeta, generateComparisonCanonical } from '@/lib/pseo/metadataFactory';
import { SITE_CONFIG } from '@/lib/seoConfig';


import { getResolvedRelated } from '@/lib/pseo/corpusLoader';
import { DarkNewsletterBlock } from '@/components/hybrid';
import SkillGuideCard from '@/components/SkillGuideCard';
import { buildTechArticleSchema, normalizeSources } from '@/lib/pseo/pageMeta';
import { getParkedSsgContent } from '@/utils/ssgArticle';
import { isAdSenseNoindexPath } from '@/data/adsenseQualityGate';
import { parseChooseLists, stripChooseLists } from '@/lib/u2CompareHowto';
import U2NextStepLadder from '@/components/U2NextStepLadder';
import { useStoryLite, useCountUp } from '@/hooks/useStoryLite';

// ── Detail v3 shell (inline; shared DocsShell owned by another agent) ──


const KICKER = 'text-[11px] font-semibold uppercase tracking-[0.18em] text-rust-500';

// Tier 1 story-lite (src/hooks/useStoryLite.js + story-lite.css):
// useStoryLite(ref, deps) arms [data-story] descendants and reveals them
// on intersection; variants rise|pop|fade, stagger for a container's
// children. Markup is final-state-first: no-JS, SSG and reduced-motion
// readers see the complete verdict, tally and table. The optional index
// adds a capped transition delay so the verdict group sequences in view.
const storyProps = (kind, i = 0) => ({
    'data-story': kind,
    ...(i ? { style: { transitionDelay: `${Math.min(i, 7) * 70}ms` } } : {}),
});

// One tally row: count-up to the derived count (true value kept for
// assistive tech, animated digits aria-hidden) + seg-fill bar whose
// scaleX is the row's share of all classified dimensions.
function TallyRow({ row, total, index }) {
    const rowRef = useRef(null);
    const shown = useCountUp(row.count, 900, rowRef);
    const frac = total ? row.count / total : 0;
    return (
        <li ref={rowRef}>
            <div className="flex items-baseline justify-between gap-4">
                <span className="min-w-0 font-semibold text-ink [overflow-wrap:anywhere]">{row.label}</span>
                <span className="shrink-0 text-ink">
                    <span className="sr-only">{row.count} {row.verb}</span>
                    <span aria-hidden="true">
                        <span className="story-score font-serif text-[22px] font-semibold">{shown}</span>{' '}
                        <span className="text-sm text-ink-muted">{row.verb}</span>
                    </span>
                </span>
            </div>
            <span className="mt-1.5 block h-[6px] overflow-hidden rounded bg-rust-500/15" role="img"
                aria-label={`${row.label}: ${row.count} of ${total} dimensions ${row.verb}`}>
                <span className="story-seg-fill block h-full w-full rounded"
                    style={{ transform: `scaleX(${frac})`, '--seg-f': frac, '--story-i': index,
                             background: row.fill || 'linear-gradient(90deg, #B4441F, #E8936F)' }} />
            </span>
        </li>
    );
}

// No legacy .prose class here: its unlayered rules beat these
// arbitrary variants (heading margins/weight, code chip, pre bg).
// Prose measure comes from .deh-reading on <div> (index.css);
// pre/table below break out to the full column.
const PROSE =
    'max-w-none text-[17px] leading-[1.75] text-ink-body ' +
    '[&_h2]:font-serif [&_h2]:text-[28px] [&_h2]:font-semibold [&_h2]:leading-tight [&_h2]:text-ink [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:scroll-mt-24 ' +
    '[&_h3]:font-serif [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-ink [&_h3]:mt-8 [&_h3]:mb-2 [&_h3]:scroll-mt-24 ' +
    '[&_h4]:font-serif [&_h4]:text-lg [&_h4]:font-semibold [&_h4]:text-ink [&_h4]:mt-6 [&_h4]:mb-2 ' +
    '[&_p]:my-4 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1.5 ' +
    '[&_a]:text-rust-500 [&_a]:underline [&_a]:underline-offset-2 [&_strong]:font-semibold [&_strong]:text-ink ' +
    '[&_code]:font-mono [&_code]:text-[0.88em] [&_code]:bg-paper-300 [&_code]:px-[0.3em] [&_code]:py-[0.08em] [&_code]:rounded [&_code]:[overflow-wrap:anywhere] ' +
    '[&_table]:my-6 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_table]:border-collapse [&_table]:text-[15px] ' +
    '[&_th]:border-b-2 [&_th]:border-paper-600 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_th]:text-ink ' +
    '[&_td]:border-b [&_td]:border-paper-500 [&_td]:px-3 [&_td]:py-2 ' +
    // Code scrolls inside its own box (never wraps/clips) — same as articles.
    '[&_pre]:bg-[#201D19] [&_pre]:rounded-xl [&_pre]:p-5 [&_pre]:overflow-x-auto [&_pre]:font-mono [&_pre]:text-[13px] [&_pre]:leading-relaxed [&_pre]:my-6 ' +
    '[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-[#F1EBE2] ' +
    '[&_blockquote]:border-l-2 [&_blockquote]:border-rust-500 [&_blockquote]:pl-4 [&_blockquote]:italic ' +
    '[&_th]:[overflow-wrap:break-word] [&_td]:[overflow-wrap:break-word] [&_th]:[word-break:normal] [&_td]:[word-break:normal]';

function TocRail({ items }) {
    if (!items.length) return null;
    return (
        <nav aria-label="On this page" className="hidden lg:block">
            <p className={KICKER}>On this page</p>
            <ul className="mt-3 space-y-1">
                {items.map((item) => (
                    <li key={item.id}>
                        <a
                            href={`#${item.id}`}
                            className="block py-1 text-sm leading-snug text-ink-muted transition-colors [overflow-wrap:anywhere] hover:text-rust-500"
                        >
                            {item.label}
                        </a>
                    </li>
                ))}
            </ul>
        </nav>
    );
}


// Detail v3 related rail: Articles first, then own-section siblings,
// then other clusters — plain text links only, no pills/cards. On mobile
// the rail stacks after the content (single DOM, no duplicated anchors)
// with siblings behind a collapsed "More in X (N)" disclosure; on desktop
// it is the slim right rail. N = resolved sibling count actually shown.
const RELATED_LABELS = {
    glossary: 'Related concepts',
    comparisons: 'Related comparisons',
    'how-to': 'Related how-to guides',
    errors: 'Related error fixes',
    reference: 'Related reference',
    cheatsheets: 'Related cheat sheets',
    tools: 'Try it \u2014 Tools',
};
const RELATED_ORDER = ['tools', 'glossary', 'comparisons', 'how-to', 'errors', 'reference', 'cheatsheets'];

function relatedHref(link) {
    return String(link.href || '').replace(/\/$/, '');
}

function ArticlesFirst({ links }) {
    const articles = (links || []).filter((l) => l.cluster === 'articles');
    return (
        <nav aria-label="Read next, articles">
            <p className={KICKER}>Read next — Articles</p>
            {articles.length > 0 ? (
                <ul className="mt-3 space-y-3">
                    {articles.map((link) => (
                        <li key={link.href}>
                            <Link to={relatedHref(link)} className="font-serif text-[17px] font-semibold leading-snug text-ink [overflow-wrap:anywhere] hover:text-rust-500">
                                {link.title}
                            </Link>
                        </li>
                    ))}
                </ul>
            ) : (
                <Link to="/articles" className="mt-3 block font-serif text-[17px] font-semibold leading-snug text-ink hover:text-rust-500">
                    Articles →
                    <span className="mt-0.5 block font-sans text-sm font-normal text-ink-muted">In-depth deep dives</span>
                </Link>
            )}
        </nav>
    );
}

function MoreInDisclosure({ label, links, hubTo, hubLabel }) {
    const [open, setOpen] = useState(false);
    if (!links.length) return null;
    return (
        <nav aria-label={`More in ${label}`}>
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-paper-500 bg-paper-50 px-4 py-3.5 text-left font-semibold text-ink lg:hidden"
            >
                <span>More in {label}</span>
                <ChevronDown className={`h-5 w-5 shrink-0 text-rust-500 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
            </button>
            <p className={`${KICKER} hidden lg:block`}>More in {label}</p>
            <ul className={`mt-3 space-y-2 ${open ? 'block' : 'hidden'} lg:block`}>
                {links.map((link) => (
                    <li key={link.href}>
                        <Link to={relatedHref(link)} className="text-sm font-medium leading-snug text-ink [overflow-wrap:anywhere] hover:text-rust-500 hover:underline">
                            {link.title}
                        </Link>
                    </li>
                ))}
                <li>
                    <Link to={hubTo} className="text-sm font-semibold text-rust-500 hover:underline">
                        All {hubLabel} →
                    </Link>
                </li>
            </ul>
        </nav>
    );
}

function OtherRelated({ links, ownCluster }) {
    const groups = RELATED_ORDER
        .filter((cluster) => cluster !== ownCluster)
        .map((cluster) => ({ cluster, links: (links || []).filter((l) => l.cluster === cluster) }))
        .filter((g) => g.links.length > 0);
    if (!groups.length) return null;
    return (
        <>
            {groups.map((group) => (
                <nav key={group.cluster} aria-label={RELATED_LABELS[group.cluster]}>
                    <p className={KICKER}>{RELATED_LABELS[group.cluster]}</p>
                    <ul className="mt-3 space-y-2">
                        {group.links.map((link) => (
                            <li key={link.href}>
                                <Link to={relatedHref(link)} className="text-sm font-medium leading-snug text-ink [overflow-wrap:anywhere] hover:text-rust-500 hover:underline">
                                    {link.title}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>
            ))}
        </>
    );
}

const renderer = new marked.Renderer();

// Markdown tables: own horizontal scroll box, sticky first column so the
// row label survives sideways scrolling on mobile, cells wrap at word
// boundaries (break-word only for a single over-long token) — never
// clipped, no permanent right-edge mask fading a table that fits.
renderer.table = function (token) {
    const cell = (c, tag) =>
        `<${tag} class="min-w-[150px] px-4 py-3 text-left align-top [overflow-wrap:break-word] [word-break:normal]">${this.parser.parseInline(c.tokens)}</${tag}>`;
    const head = token.header.map((c) => cell(c, 'th')).join('');
    const body = token.rows
        .map((row) => `<tr class="border-t border-paper-500/60">${row.map((c) => cell(c, 'td')).join('')}</tr>`)
        .join('');
    return `<div tabindex="0" role="region" aria-label="Table, scrollable horizontally" class="my-6 overflow-x-auto rounded-xl border border-paper-500 bg-paper-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500 [&_th:first-child]:sticky [&_th:first-child]:left-0 [&_th:first-child]:z-10 [&_th:first-child]:min-w-[132px] [&_th:first-child]:bg-paper-300 [&_td:first-child]:sticky [&_td:first-child]:left-0 [&_td:first-child]:z-10 [&_td:first-child]:min-w-[132px] [&_td:first-child]:bg-paper-50 [&_td:first-child]:font-semibold [&_td:first-child]:text-ink [&_td:first-child]:shadow-[12px_0_12px_-12px_rgba(27,26,23,0.35)]"><table class="w-full min-w-[600px] border-collapse text-sm text-ink-body"><thead class="bg-paper-300 text-ink"><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
};

// Decision table with scroll-edge affordances that exist only while the
// table can actually scroll that way: the old static mask faded the
// right edge permanently on viewports where the table already fit.
// First column sticks on mobile; cells wrap at word boundaries.
function DecisionTable({ features, toolA, toolB }) {
    const scrollRef = useRef(null);
    const [edges, setEdges] = useState({ left: false, right: false });
    const measure = () => {
        const el = scrollRef.current;
        if (!el) return;
        const max = el.scrollWidth - el.clientWidth;
        const next = { left: el.scrollLeft > 4, right: max > 4 && el.scrollLeft < max - 4 };
        setEdges((prev) => (prev.left === next.left && prev.right === next.right ? prev : next));
    };
    useEffect(() => {
        measure();
        const el = scrollRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return undefined;
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        if (el.firstElementChild) ro.observe(el.firstElementChild);
        return () => ro.disconnect();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [features, toolA, toolB]);
    const headCell = 'px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] [overflow-wrap:break-word] [word-break:normal]';
    const bodyCell = 'px-5 py-4 leading-relaxed text-ink-body [overflow-wrap:break-word] [word-break:normal]';
    return (
        <div className="relative mt-5 overflow-hidden rounded-2xl border border-paper-500 bg-paper-50">
            <div ref={scrollRef} onScroll={measure} tabIndex={0} role="region"
                aria-label="Feature comparison table, scrollable horizontally"
                className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rust-500">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm tabular-nums">
                    <thead>
                        <tr className="bg-paper-300">
                            <th scope="col" className={`${headCell} sticky left-0 z-20 min-w-[148px] bg-paper-300 text-ink-muted shadow-[12px_0_12px_-12px_rgba(27,26,23,0.35)]`}>Feature</th>
                            <th scope="col" className={`${headCell} min-w-[190px] text-ink`}>{toolA}</th>
                            <th scope="col" className={`${headCell} min-w-[190px] text-ink`}>{toolB}</th>
                            {/* rust-500 on dark paper-300 is ~2.9:1; lift in dark */}
                            <th scope="col" className={`${headCell} min-w-[128px] text-rust-600 dark:text-[#E8936F]`}>Winner</th>
                        </tr>
                    </thead>
                    <tbody data-story="stagger">
                        {features.map((feature, i) => (
                            <tr key={i} className="group border-t border-paper-500/60 align-top transition-colors hover:bg-paper-300/60">
                                <td className={`${bodyCell} sticky left-0 z-10 min-w-[148px] bg-paper-50 font-semibold text-ink shadow-[12px_0_12px_-12px_rgba(27,26,23,0.35)] group-hover:bg-paper-300`}>{feature.name}</td>
                                <td className={`${bodyCell} min-w-[190px]`}>{feature.toolAValue}</td>
                                <td className={`${bodyCell} min-w-[190px]`}>{feature.toolBValue}</td>
                                <td className={`${bodyCell} min-w-[128px] leading-snug`}>
                                    <span className="u2t2-winner-chip [overflow-wrap:break-word]">{feature.winner}</span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {edges.left && (
                <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-paper-50 to-transparent" />
            )}
            {edges.right && (
                <>
                    <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-r from-transparent to-paper-50" />
                    <span aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-paper-500 bg-paper-50 text-ink-muted shadow-md">
                        <ChevronRight className="h-4 w-4" />
                    </span>
                </>
            )}
        </div>
    );
}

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
    const storyRef = useRef(null);
    // loading in deps: comparison resolves while the parked SSG shell is
    // still shown (storyRef null), so without it the effect never re-runs
    // once <div> mounts and the reveal silently never arms.
    useStoryLite(storyRef, [slug, comparison?.slug, loading]);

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
                    <h2 className="text-ink text-xl font-semibold mb-2">Error Loading Comparison</h2>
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

    // Dimension tally counted from the existing feature winners
    // (presentation only — a count of dimensions won, not a score).
    const features = Array.isArray(comparison.features) ? comparison.features : [];
    const tally = { a: 0, b: 0, ties: 0 };
    features.forEach((feature) => {
        const winner = String(feature.winner || '').trim();
        if (winner === comparison.toolA) tally.a += 1;
        else if (winner === comparison.toolB) tally.b += 1;
        else if (/^tie$/i.test(winner)) tally.ties += 1;
    });
    const tallyTotal = tally.a + tally.b + tally.ties;
    const tallyRows = [
        { label: comparison.toolA, count: tally.a, verb: 'won' },
        { label: comparison.toolB, count: tally.b, verb: 'won',
          fill: 'linear-gradient(90deg, #B7791F, #E3B341)' },
        { label: 'Ties', count: tally.ties, verb: 'tied', fill: '#A39C8E' },
    ];

    const chooseLists = parseChooseLists(comparison.finalVerdict);
    // Choose-lists already render as verdict cards; Recommendation keeps
    // only the remaining prose (dropped entirely if nothing remains).
    const recommendationProse = stripChooseLists(comparison.finalVerdict);
    const tocItems = [
        { id: 'verdict', label: 'The verdict' },
        { id: 'feature-comparison', label: 'Feature comparison' },
        { id: 'pros-cons', label: 'Pros & cons' },
        ...(recommendationProse ? [{ id: 'recommendation', label: 'Recommendation' }] : []),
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
                <div className="mx-auto w-full deh-frame deh-frame--1280 px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 gap-x-10 gap-y-0 pb-20 pt-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-x-14 lg:gap-y-10 lg:pb-8">
                        <div ref={storyRef} data-story-root="" className="deh-reading order-1 min-w-0 lg:col-start-1 lg:row-start-1">
                            {/* Detail v3: one breadcrumb, title immediately */}
                            <nav aria-label="Breadcrumb" className="text-sm font-semibold text-rust-600 dark:text-[#E8936F]">
                                <Link to="/compare" className="hover:underline">← Compare</Link>
                                {comparison.category && <><span aria-hidden="true" className="mx-2 font-normal text-ink-faint">/</span><Link to={`/compare?cat=${comparison.category}`} className="hover:underline">{comparison.category.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</Link></>}
                            </nav>
                            <header>
                                <h1 className="mt-3 break-words font-serif text-4xl font-semibold leading-[1.1] text-ink md:text-5xl">
                                    {comparison.toolA} <span className="text-rust-500">vs</span> {comparison.toolB}
                                </h1>
                                <p className="mt-2.5 border-b border-paper-500/70 pb-5 text-sm text-ink-muted">
                                    By <Link to="/about" className="underline decoration-paper-600 underline-offset-2 hover:text-rust-600">{SITE_CONFIG.author.name}</Link>
                                    {comparison.lastUpdated ? ` · Updated ${comparison.lastUpdated}` : ''}
                                </p>
                            </header>

                            {/* U2 T2 verdict: sentence-case serif pull-quote +
                                choose cards, decision table immediately after */}
                            <section id="verdict" className="u2t2-verdict scroll-mt-24">
                                <h2 {...storyProps('rise', 0)} className="u2t2-kicker">The verdict</h2>
                                <p {...storyProps('rise', 1)} className="u2t2-verdict-line">
                                    <strong>{comparison.toolA} vs {comparison.toolB}:</strong>{' '}
                                    {comparison.winner}
                                </p>
                                <p {...storyProps('rise', 2)} className="u2t2-verdict-sub">{comparison.shortVerdict}</p>
                                {chooseLists.length > 0 && (
                                    <div className="u2t2-choose">
                                        {chooseLists.map((list, i) => (
                                            <div key={list.tool} {...storyProps('rise', 3 + i)} className="u2t2-choose-card">
                                                <h3>Choose {list.tool} if</h3>
                                                <ul>
                                                    {list.items.map((item, i) => <li key={i}>{item}</li>)}
                                                </ul>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                {tallyTotal > 0 && (
                                    <div {...storyProps('rise', 3 + chooseLists.length)}
                                        className="mt-6 rounded-2xl border border-paper-500 bg-paper-50 p-5">
                                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                                            <p className={KICKER}>Dimensions won</p>
                                            <p className="text-[13px] text-ink-muted">
                                                {tallyTotal} dimensions · ties shown separately
                                            </p>
                                        </div>
                                        <ul className="mt-4 space-y-4">
                                            {tallyRows.map((row, i) => (
                                                <TallyRow key={row.label} row={row} total={tallyTotal} index={i} />
                                            ))}
                                        </ul>
                                        <p className="mt-4 text-[13px] leading-relaxed text-ink-muted">
                                            Counted from each dimension&rsquo;s stated winner in the
                                            feature table below — a tally of dimensions, not a quality score.
                                        </p>
                                    </div>
                                )}
                            </section>

                            {/* Decision table — first-class, scrolls horizontally on mobile */}
                            <section id="feature-comparison" className="mt-12 scroll-mt-24">
                                <h2 className="flex items-center gap-2.5 font-serif text-[28px] font-semibold text-ink">
                                    <Scale className="h-6 w-6 text-rust-500" />
                                    Feature Comparison
                                </h2>
                                <DecisionTable features={features} toolA={comparison.toolA} toolB={comparison.toolB} />
                            </section>

                            {/* Pros / cons */}
                            <section id="pros-cons" className="mt-12 scroll-mt-24">
                                <h2 className="font-serif text-[28px] font-semibold text-ink">Pros &amp; Cons</h2>
                                <div className="mt-5 grid gap-5 md:grid-cols-2">
                                    {prosConsCard(comparison.toolA, comparison.pros.toolA, comparison.cons.toolA)}
                                    {prosConsCard(comparison.toolB, comparison.pros.toolB, comparison.cons.toolB)}
                                </div>
                            </section>

                            {/* Recommendation: final-verdict prose minus the
                                choose-lists already shown as verdict cards */}
                            {recommendationProse && (
                                <section id="recommendation" className="mt-12 scroll-mt-24">
                                    <h2 className="font-serif text-[28px] font-semibold text-ink">Recommendation</h2>
                                    {renderMarkdown(recommendationProse)}
                                </section>
                            )}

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
                                                className="deh-measure group rounded-xl border border-paper-500 bg-paper-50 p-5 open:border-rust-500/40"
                                            >
                                                <summary className="flex min-h-[44px] cursor-pointer items-center items-start justify-between gap-4 font-semibold text-ink">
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
                                <section id="how-reviewed" className="deh-measure mt-12 scroll-mt-24 rounded-2xl border border-paper-500 bg-paper-50 p-6">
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
                            <div className="deh-measure mt-10 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                                <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-500" />
                                <p className="text-sm leading-relaxed">
                                    <strong className="text-ink">Note:</strong> Comparison data is based on features available as of {comparison.lastUpdated}.
                                    Both tools evolve rapidly. We recommend trying both for your specific use case.
                                </p>
                            </div>

                        </div>

                        {/* Full-frame close: ladder spans the frame below the grid */}
                        <div className="order-2 min-w-0 lg:col-span-2 lg:row-start-2">
                            <U2NextStepLadder kind="compare" links={derivedData.relatedLinks} />
                        </div>

                        {/* Detail v3 rail: TOC, Articles first, siblings
                            disclosure (mobile), other clusters. Static;
                            stacks after content on mobile. */}
                        <aside className="order-3 mt-10 min-w-0 lg:col-start-2 lg:row-start-1 lg:mt-0">
                            <div className="space-y-8">
                                <TocRail items={tocItems} />
                                <ArticlesFirst links={derivedData.relatedLinks} />
                                <MoreInDisclosure
                                    label={comparison.category || 'Compare'}
                                    links={(derivedData.relatedLinks || []).filter((l) => l.cluster === 'comparisons')}
                                    hubTo="/compare"
                                    hubLabel="comparisons"
                                />
                                <OtherRelated links={derivedData.relatedLinks} ownCluster="comparisons" />
                            </div>
                        </aside>

                        {/* Skill card (verified pairs only), then the one
                            dark Weekly block — very end, after related */}
                        <div className="order-4 mt-10 min-w-0 lg:col-span-2 lg:row-start-3 lg:mt-0">
                            <SkillGuideCard path={`/compare/${slug}/`} className="mb-10" />
                            <div>
                                <DarkNewsletterBlock source="comparison_detail" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default ComparisonPage;
