// src/pages/GlossaryPage.jsx
/**
 * Individual Glossary Term Page
 * Renders a single term with:
 * - Full definition content
 * - FAQ section with schema
 * - Related terms (internal linking)
 * - Related tools
 * - SEO optimized metadata
 *
 * Detail v3 content-first presentation: ONE breadcrumb, title +
 * inline byline + TL;DR immediately, no left rail / sibling pills /
 * metadata table / scroll hint / floating elements. Desktop: slim
 * plain-text right rail (TOC, Articles first, siblings, other
 * clusters), static. Mobile: rail stacks after the content with a
 * collapsed "More in X (N)" disclosure, then the one dark Weekly
 * block at the very end. Data, meta, schema, noindex and
 * resolver-link logic are unchanged; no content is trimmed.
 */

import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
    BookOpen,
    ChevronDown,
    Tag,
    ExternalLink,
    Lightbulb,
    HelpCircle,
    Wrench,
} from 'lucide-react';
import { isAdSenseNoindexPath } from '@/data/adsenseQualityGate';

// Data
import { getGlossaryTerm, getCategoryById } from '@/lib/pseo/glossaryLoader';

// PSEO utilities
import {
    generateGlossaryMeta,
    generateGlossaryBreadcrumbs,
    generateGlossaryCanonical,
} from '@/lib/pseo/metadataFactory';

import { getResolvedRelated } from '@/lib/pseo/corpusLoader';
import { DarkNewsletterBlock } from '@/components/hybrid';
import conceptWiring from '@/data/conceptWiring.json';
import { buildTechArticleSchema } from '@/lib/pseo/pageMeta';
import { SITE_CONFIG } from '@/lib/seoConfig';

import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { getParkedSsgContent } from '@/utils/ssgArticle';
import { U2Ladder, U2CanonicalTable } from '@/components/U2Ladder.jsx';
import { useStoryLite } from '@/hooks/useStoryLite.js';
import { dedupeFaqs, stripContainedParagraphs } from '@/lib/u2CompareHowto';

// ── Detail v3 shell (inline; shared DocsShell owned by another agent) ──


const KICKER = 'text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500';

const PROSE =
    'prose max-w-none text-[17px] leading-[1.85] text-ink-body ' +
    '[&_h2]:font-serif [&_h2]:text-[28px] [&_h2]:leading-tight [&_h2]:text-ink [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:scroll-mt-24 ' +
    '[&_h3]:font-serif [&_h3]:text-xl [&_h3]:text-ink [&_h3]:mt-8 [&_h3]:mb-2 [&_h3]:scroll-mt-24 ' +
    '[&_p]:my-4 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1.5 ' +
    '[&_a]:text-rust-500 [&_a]:underline [&_a]:underline-offset-2 [&_strong]:text-ink ' +
    '[&_code]:font-mono [&_code]:text-[0.88em] [&_code]:bg-paper-300 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded-md [&_code]:[overflow-wrap:anywhere] ' +
    // Code scrolls horizontally inside its own box — never silently clipped or widening the page.
    '[&_pre]:bg-[#201D19] [&_pre]:rounded-xl [&_pre]:p-5 [&_pre]:overflow-x-auto [&_pre]:font-mono [&_pre]:text-[13px] [&_pre]:leading-relaxed [&_pre]:my-6 ' +
    '[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-[#F1EBE2] ' +
    '[&_blockquote]:border-l-2 [&_blockquote]:border-rust-500 [&_blockquote]:pl-4 [&_blockquote]:italic ' +
    '[&_th]:[overflow-wrap:anywhere] [&_td]:[overflow-wrap:anywhere]';

function TocRail({ items }) {
    if (!items.length) return null;
    return (
        <nav aria-label="On this page" className="hidden lg:block" data-story="rise">
            <p className={KICKER}>On this page</p>
            <ul className="mt-3 space-y-1" data-story="stagger">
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
    concepts: 'Related concept primers',
    tools: 'Related tools',
};
const RELATED_ORDER = ['glossary', 'concepts', 'comparisons', 'how-to', 'errors', 'reference', 'cheatsheets', 'tools'];

function relatedHref(link) {
    return String(link.href || '').replace(/\/$/, '');
}

function ArticlesFirst({ links }) {
    const articles = (links || []).filter((l) => l.cluster === 'articles');
    return (
        <nav aria-label="Read next, articles" data-story="rise">
            <p className={KICKER}>Read next — Articles</p>
            {articles.length > 0 ? (
                <ul className="mt-3 space-y-3" data-story="stagger">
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
        <nav aria-label={`More in ${label}`} data-story="rise">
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
            <ul data-story="stagger" className={`mt-3 space-y-2 ${open ? 'block' : 'hidden'} lg:block`}>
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
                <nav key={group.cluster} aria-label={RELATED_LABELS[group.cluster]} data-story="rise">
                    <p className={KICKER}>{RELATED_LABELS[group.cluster]}</p>
                    <ul className="mt-3 space-y-2" data-story="stagger">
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

const slugifyHeading = (text) =>
    String(text).replace(/<[^>]*>/g, '').toLowerCase().trim()
        .replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-');

// Configure marked with custom renderer
const renderer = new marked.Renderer();

// Custom Heading Renderer: serif docs headings with anchor ids for the TOC rail.
renderer.heading = ({ text, depth }) => {
    const secureLevel = typeof text === 'object' ? text.depth : depth;
    const secureText = typeof text === 'object' ? text.text : text;
    const id = slugifyHeading(secureText);
    if (secureLevel === 2) {
        return `<h2 id="${id}" class="scroll-mt-24 font-serif text-[28px] font-semibold leading-tight text-ink mt-10 mb-3">${secureText}</h2>`;
    }
    return `<h${secureLevel} id="${id}" class="scroll-mt-24 font-serif font-semibold text-ink mt-8 mb-2">${secureText}</h${secureLevel}>`;
};


// Markdown tables: own horizontal scroll box with edge fade only
// (no scroll-hint text), cells wrap in full — never clipped.
renderer.table = function (token) {
    const cell = (c, tag) =>
        `<${tag} class="px-4 py-3 text-left align-top [overflow-wrap:anywhere]">${this.parser.parseInline(c.tokens)}</${tag}>`;
    const head = token.header.map((c) => cell(c, 'th')).join('');
    const body = token.rows
        .map((row) => `<tr class="border-t border-paper-500/60">${row.map((c) => cell(c, 'td')).join('')}</tr>`)
        .join('');
    return `<div class="my-6 overflow-x-auto rounded-xl border border-paper-500 [mask-image:linear-gradient(to_right,black_calc(100%_-_24px),transparent)] lg:[mask-image:none]"><table class="w-full min-w-[560px] border-collapse text-sm"><thead class="bg-paper-300"><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
};

const renderMarkdown = (content) => {
    if (!content) return null;
    const html = marked.parse(content, {
        renderer,
        gfm: true,
        breaks: true
    });
    const sanitizedHtml = DOMPurify.sanitize(html);
    return (
        <div
            className={PROSE}
            dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
        />
    );
};


export function GlossaryPage() {
    const { term: termSlug } = useParams();
    const navigate = useNavigate();
    const [term, setTerm] = useState(null);
    const [derivedData, setDerivedData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    // IMPORTANT: must be declared before any early return so hook order is stable across renders (React error #310).
    const [openFaqs, setOpenFaqs] = useState({});
    const toggleFaq = (idx) => setOpenFaqs(prev => ({ ...prev, [idx]: !prev[idx] }));
    // Tier 1 story-lite: reveal [data-story] containers; deps rescan
    // after the async term + related links render.
    const storyRef = useRef(null);
    useStoryLite(storyRef, [termSlug, term?.slug, derivedData?.relatedLinks]);

    useEffect(() => {
        let cancelled = false;

        const loadData = async () => {
            try {
                setLoading(true);

                // Phase A — blocking: load the term + synchronous metadata.
                // Paint the article as soon as this resolves.
                const data = await getGlossaryTerm(termSlug);

                if (cancelled) return;

                if (!data) {
                    navigate('/glossary', { replace: true });
                    return;
                }

                const meta = generateGlossaryMeta(data);
                const breadcrumbs = generateGlossaryBreadcrumbs(data);
                const canonical = generateGlossaryCanonical(data.slug);
                const category = getCategoryById(data.category);

                setTerm(data);
                setDerivedData({ meta, breadcrumbs, canonical, category, relatedLinks: null });
                setLoading(false);

                // Phase B — non-blocking: fetch corpus + compute related terms.
                // Memoized + parallel after the first visit, so subsequent pages
                // get this instantly.
                const relatedLinks = await getResolvedRelated('glossary', data.slug);
                if (cancelled) return;
                setDerivedData(prev => prev ? { ...prev, relatedLinks } : prev);

            } catch (err) {
                if (cancelled) return;
                console.error("Failed to load glossary term:", err);
                setError(err.message);
                setLoading(false);
            }
        };

        if (termSlug) loadData();

        return () => { cancelled = true; };
    }, [termSlug, navigate]);

    const parkedSsgHtml = getParkedSsgContent(`/glossary/${termSlug}`);
    if (((loading || !term || !derivedData) || error) && parkedSsgHtml) {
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
                    <h2 className="text-ink text-xl font-bold mb-2">Error Loading Page</h2>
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

    if (loading || !term || !derivedData) {
        return (
            <div className="min-h-screen bg-paper flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-rust-500"></div>
            </div>
        );
    }

    const { meta, breadcrumbs, canonical, category, relatedLinks } = derivedData;

    // Calculate word count for read time and thin content detection
    const wordCount = term.fullDefinition ? term.fullDefinition.split(/\s+/).length : 0;
    const readTimeMin = Math.max(1, Math.ceil(wordCount / 200));
    // De-duplication guards: drop field-story paragraphs already inside
    // the full definition and FAQ answers that restate the definition.
    const practitionerIntro = stripContainedParagraphs(term.practitionerIntro, term.fullDefinition);
    const visibleFaqs = dedupeFaqs(term.faqs, [term.shortDefinition, term.fullDefinition].filter(Boolean).join(' '));

    // Build BreadcrumbList + FAQPage JSON-LD (previously missing — now emits rich snippets)
    const breadcrumbSchema = Array.isArray(breadcrumbs) && breadcrumbs.length > 0 ? {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((b, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: b.name,
            item: b.url,
        })),
    } : null;

    const faqSchema = visibleFaqs.length > 0 ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: visibleFaqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
    } : null;

    // DefinedTerm schema — direct signal for glossary rich results
    const definedTermSchema = {
        '@context': 'https://schema.org',
        '@type': 'DefinedTerm',
        name: term.term,
        description: term.shortDefinition,
        url: canonical,
        inDefinedTermSet: {
            '@type': 'DefinedTermSet',
            name: 'Data Engineering Glossary',
            url: `${SITE_CONFIG.url}/glossary`,
        },
    };

    const articleSchema = buildTechArticleSchema({
        title: meta.title,
        description: meta.description,
        pathname: `/glossary/${term.slug}`,
        dateModified: term.lastUpdated,
        section: 'Glossary',
        keywords: term.keywords,
    });
    const ogImage = SITE_CONFIG.ogImage.url;
    const noindex = isAdSenseNoindexPath(`/glossary/${termSlug}`);

    // Right-rail TOC: fixed sections + the definition's own ## headings.
    const definitionHeadings = [...String(term.fullDefinition || '').matchAll(/^##\s+(.+)$/gm)]
        .map((m) => m[1].replace(/[*_`]/g, '').trim())
        .filter(Boolean)
        .map((label) => ({ id: slugifyHeading(label), label }));
    const tocItems = [
        { id: 'tldr', label: 'Definition' },
        ...(term.keyPoints?.length > 0 ? [{ id: 'key-takeaways', label: 'Key Takeaways' }] : []),
        ...(practitionerIntro ? [{ id: 'from-the-field', label: 'From the field' }] : []),
        ...(term.gotchas ? [{ id: 'gotchas', label: "Gotchas & what I'd actually do" }] : []),
        ...definitionHeadings,
        ...(visibleFaqs.length > 0 ? [{ id: 'faq', label: 'FAQ' }] : []),
    ];

    return (
        <>
            <Helmet>
                <title>{meta.title}</title>
                <meta name="description" content={meta.description} />
                <meta name="keywords" content={meta.keywords} />
                <link rel="canonical" href={canonical} />
                <meta name="robots" content={noindex ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large'} />

                {/* Open Graph */}
                <meta property="og:type" content="article" />
                <meta property="og:title" content={meta.title} />
                <meta property="og:description" content={meta.description} />
                <meta property="og:url" content={canonical} />
                <meta property="og:image" content={ogImage} />
                <meta property="og:image:width" content={String(SITE_CONFIG.ogImage.width)} />
                <meta property="og:image:height" content={String(SITE_CONFIG.ogImage.height)} />
                <meta property="og:image:alt" content={`What is ${term.term}?`} />
                <meta property="og:site_name" content={SITE_CONFIG.name} />
                <meta property="og:locale" content="en_US" />

                {/* Twitter */}
                {/* Structured data */}
                {!noindex && breadcrumbSchema && <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>}
                {!noindex && faqSchema && <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>}
                {!noindex && <script type="application/ld+json">{JSON.stringify(definedTermSchema)}</script>}
                {!noindex && <script type="application/ld+json">{JSON.stringify(articleSchema)}</script>}
            </Helmet>

            <div ref={storyRef} className="min-h-screen bg-paper text-ink-body">
                <div className="mx-auto w-full deh-frame deh-frame--1280 px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 gap-x-10 gap-y-0 pb-20 pt-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-x-14 lg:gap-y-10 lg:pb-8">

                        {/* Main Content */}
                        <main className="order-1 min-w-0 lg:col-start-1 lg:row-start-1">
                                {/* Detail v3: one breadcrumb, title immediately */}
                                <nav aria-label="Breadcrumb" className="text-sm font-semibold text-rust-500">
                                    <Link to="/glossary" className="hover:underline">← Glossary</Link>
                                    {category && <span> · {category.name}</span>}
                                </nav>
                                <header>

                                    <h1 className="mt-3 break-words font-serif text-4xl font-semibold leading-[1.1] text-ink md:text-5xl">
                                        What is {term.term}?
                                    </h1>

                                    <p className="mt-2.5 border-b border-paper-500/70 pb-5 text-sm text-ink-muted">
                                        By <Link to="/about" className="underline decoration-paper-600 underline-offset-2 hover:text-rust-600">{SITE_CONFIG.author.name}</Link> · Updated {term.lastUpdated ? new Date(`${term.lastUpdated}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''} · {readTimeMin} min read
                                    </p>

                                    {/* TL;DR above the fold */}
                                    <div id="tldr" className="u2-pullquote mt-6 scroll-mt-24" data-story="rise">
                                        <p className="u2-kicker">Definition — what it is</p>
                                        <p className="u2-pullquote-text">{term.shortDefinition}</p>
                                    </div>
                                    <U2CanonicalTable here="glossary" links={{ concept: conceptWiring.glossaryToConcept[term.slug] ? `/concepts/${conceptWiring.glossaryToConcept[term.slug]}/` : undefined }} />
                                </header>

                                {/* Key Points */}
                                {term.keyPoints?.length > 0 && (
                                    <section id="key-takeaways" className="mt-8 scroll-mt-24 rounded-2xl border border-paper-500 bg-paper-50 p-6" data-story="rise">
                                        <h2 className="flex items-center gap-2 font-serif text-[22px] font-semibold text-ink">
                                            <Lightbulb className="w-5 h-5 text-rust-500" />
                                            Key Takeaways
                                        </h2>
                                        <ul className="mt-4 space-y-3" data-story="stagger">
                                            {term.keyPoints.map((point, idx) => (
                                                <li key={idx} className="flex items-start gap-3">
                                                    <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-rust-500/10 text-sm font-bold text-rust-500">
                                                        {idx + 1}
                                                    </span>
                                                    <span className="leading-relaxed">{point}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </section>
                                )}

                                {/* Practitioner Intro — field-story framing */}
                                {practitionerIntro && (
                                    <section id="from-the-field" className="mt-8 scroll-mt-24 rounded-2xl border border-paper-500 bg-paper-50 p-6" data-story="rise">
                                        <h2 className="flex items-center gap-2 font-serif text-[22px] font-semibold text-ink">
                                            <BookOpen className="w-5 h-5 text-rust-500" />
                                            From the field
                                        </h2>
                                        <article className="mt-2">
                                            {renderMarkdown(practitionerIntro)}
                                        </article>
                                    </section>
                                )}

                                {/* Gotchas / Practical Notes */}
                                {term.gotchas && (
                                    <section id="gotchas" className="u2-gotchas mt-8 scroll-mt-24" data-story="rise">
                                        <h2 className="flex items-center gap-2 font-serif text-[22px] font-semibold text-ink">
                                            <span className="text-2xl text-amber-500">⚠</span>
                                            Gotchas &amp; what I'd actually do
                                        </h2>
                                        <article className="mt-2">
                                            {renderMarkdown(term.gotchas)}
                                        </article>
                                    </section>
                                )}

                                {/* Full Definition */}
                                <article className="mt-2">
                                    {renderMarkdown(term.fullDefinition)}
                                </article>


                                {/* FAQs — Collapsible Accordion */}
                                {visibleFaqs.length > 0 && (
                                    <section id="faq" className="mt-12 scroll-mt-24" data-story="rise">
                                        <h2 className="flex items-center gap-2 font-serif text-[28px] font-semibold text-ink">
                                            <HelpCircle className="w-6 h-6 text-rust-500" />
                                            Frequently Asked Questions
                                        </h2>
                                        <div className="mt-5 space-y-3">
                                            {visibleFaqs.map((faq, idx) => (
                                                <div
                                                    key={idx}
                                                    data-story="rise"
                                                    className="overflow-hidden rounded-xl border border-paper-500 bg-paper-50"
                                                >
                                                    <button
                                                        onClick={() => toggleFaq(idx)}
                                                        aria-expanded={!!openFaqs[idx]}
                                                        className="flex w-full items-center justify-between p-5 text-left transition-colors hover:bg-paper-300"
                                                    >
                                                        <h3 className="pr-4 text-[17px] font-semibold text-ink">
                                                            {faq.question}
                                                        </h3>
                                                        <ChevronDown className={`h-5 w-5 flex-shrink-0 text-ink-muted transition-transform duration-200 ${openFaqs[idx] ? 'rotate-180' : ''}`} />
                                                    </button>
                                                    {openFaqs[idx] && (
                                                        <div className="px-5 pb-5">
                                                            <p className="leading-relaxed">{faq.answer}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </section>
                                )}

                                {/* Related Tools */}
                                {term.relatedTools?.length > 0 && (
                                    <section className="mt-12" data-story="rise">
                                        <h2 className="flex items-center gap-2 font-serif text-[28px] font-semibold text-ink">
                                            <Wrench className="w-6 h-6 text-rust-500" />
                                            Related Tools
                                        </h2>
                                        <p className="mt-3 leading-relaxed">
                                            {term.relatedTools.join(' · ')}
                                        </p>
                                    </section>
                                )}

                                {/* External Links */}
                                {term.externalLinks?.length > 0 && (
                                    <section className="mt-12" data-story="rise">
                                        <h2 className="flex items-center gap-2 font-serif text-[28px] font-semibold text-ink">
                                            <ExternalLink className="w-6 h-6 text-rust-500" />
                                            Learn More
                                        </h2>
                                        <div className="mt-4 space-y-2">
                                            {term.externalLinks.map((link, idx) => (
                                                <a
                                                    key={idx}
                                                    data-story="rise"
                                                    href={link.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="group flex items-center gap-3 py-1 text-ink-body transition-colors hover:text-rust-500"
                                                >
                                                    <ExternalLink className="h-4 w-4 flex-shrink-0 text-ink-faint group-hover:text-rust-500" />
                                                    <span className="group-hover:underline">{link.title}</span>
                                                </a>
                                            ))}
                                        </div>
                                    </section>
                                )}

                                {/* Keywords */}
                                {term.keywords?.length > 0 && (
                                    <div className="mt-12 border-t border-paper-500/70 pt-6" data-story="fade">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Tag className="h-4 w-4 text-ink-faint" />
                                            {term.keywords.map((keyword, idx) => (
                                                <span key={idx} className="text-sm text-ink-muted">
                                                    {keyword}
                                                    {idx < term.keywords.length - 1 && ','}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                        </main>

                        <div className="order-2 min-w-0 lg:col-span-2 lg:row-start-2">
                                <U2Ladder rungs={[
                                    ...(conceptWiring.glossaryToConcept[term.slug] ? [{ kind: 'Decision', title: `${term.term} in production — the concept`, href: `/concepts/${conceptWiring.glossaryToConcept[term.slug]}/`, why: 'Where it bites and the call it forces.' }] : []),
                                    ...((relatedLinks || []).filter((l) => l.cluster === 'articles').slice(0, 2).map((l) => ({ kind: 'Article', title: l.title, href: relatedHref(l), why: 'The full mechanism, worked end to end.' }))),
                                    ...((relatedLinks || []).filter((l) => ['cheatsheets','reference','tools'].includes(l.cluster)).slice(0, 1).map((l) => ({ kind: l.cluster === 'tools' ? 'Tool' : l.cluster === 'reference' ? 'Reference' : 'Cheat sheet', title: l.title, href: relatedHref(l) }))),
                                ]} />
                        </div>

                        {/* Detail v3 rail: TOC, Articles first, siblings
                            disclosure (mobile), other clusters. Static;
                            stacks after content on mobile. */}
                        <aside className="order-3 mt-10 min-w-0 lg:col-start-2 lg:row-start-1 lg:mt-0">
                            <div className="space-y-8">
                                <TocRail items={tocItems} />
                                {conceptWiring.glossaryToConcept[term.slug] && (
                                    <nav aria-label="Concept atlas" data-story="rise">
                                        <p className={KICKER}>Production atlas</p>
                                        <p className="mt-3">
                                            <Link to={`/concepts/${conceptWiring.glossaryToConcept[term.slug]}`} className="font-serif text-[17px] font-semibold leading-snug text-ink hover:text-rust-500">
                                                {term.term} in the Concepts atlas →
                                            </Link>
                                        </p>
                                    </nav>
                                )}
                                <ArticlesFirst links={relatedLinks} />
                                <MoreInDisclosure
                                    label={category ? category.name : 'Glossary'}
                                    links={(relatedLinks || []).filter((l) => l.cluster === 'glossary')}
                                    hubTo="/glossary"
                                    hubLabel="glossary terms"
                                />
                                <OtherRelated links={relatedLinks} ownCluster="glossary" />
                            </div>
                        </aside>

                        {/* The one dark Weekly block — very end, after related */}
                        <div className="order-4 mt-10 min-w-0 lg:col-span-2 lg:row-start-3 lg:mt-0" data-story="rise">
                            <DarkNewsletterBlock source="glossary_detail" />
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

export default GlossaryPage;
