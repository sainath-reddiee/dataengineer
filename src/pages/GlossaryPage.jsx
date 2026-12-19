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
 * Hybrid "B docs detail" presentation: 3-column docs shell
 * (left section rail / content / right TOC + related), implemented
 * inline with Tailwind semantic tokens (paper = #FAF8F4 cream,
 * ink = #1B1A17, rust = #B4441F). Section rules (19 Dec 2026): rails
 * are static (scroll away, never sticky/floating over content) with
 * full titles; exactly one dark Weekly block, at the end of the
 * article column — no rail subscribe. Rails stack below the content
 * on smaller screens so no links are lost.
 * Data, meta, schema, noindex and resolver-link logic are unchanged.
 */

import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import {
    BookOpen,
    ChevronRight,
    ChevronDown,
    Tag,
    ExternalLink,
    ArrowLeft,
    Calendar,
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
import RelatedLinks from '@/components/RelatedLinks';
import { DarkNewsletterBlock } from '@/components/hybrid';
import { buildTechArticleSchema } from '@/lib/pseo/pageMeta';
import { SITE_CONFIG } from '@/lib/seoConfig';

import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { getParkedSsgContent } from '@/utils/ssgArticle';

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

    const faqSchema = Array.isArray(term.faqs) && term.faqs.length > 0 ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: term.faqs.map((f) => ({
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
        { id: 'tldr', label: 'TL;DR' },
        ...(term.keyPoints?.length > 0 ? [{ id: 'key-takeaways', label: 'Key Takeaways' }] : []),
        ...(term.practitionerIntro ? [{ id: 'from-the-field', label: 'From the field' }] : []),
        ...definitionHeadings,
        ...(term.gotchas ? [{ id: 'gotchas', label: "Gotchas & what I'd actually do" }] : []),
        ...(term.faqs?.length > 0 ? [{ id: 'faq', label: 'FAQ' }] : []),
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

            <div className="min-h-screen bg-paper text-ink-body">
                <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
                    {/* Breadcrumb */}
                    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 border-b border-paper-500/70 py-4 text-sm">
                        <Link to="/" className="text-ink-muted transition-colors hover:text-rust-500">
                            Home
                        </Link>
                        <ChevronRight className="w-4 h-4 text-ink-faint" />
                        <Link to="/glossary" className="text-ink-muted transition-colors hover:text-rust-500">
                            Glossary
                        </Link>
                        {category && (
                            <>
                                <ChevronRight className="w-4 h-4 text-ink-faint" />
                                <span className="text-ink-muted">{category.name}</span>
                            </>
                        )}
                        <ChevronRight className="w-4 h-4 text-ink-faint" />
                        <span aria-current="page" className="font-semibold text-rust-500 [overflow-wrap:anywhere]">{term.term}</span>
                    </nav>

                    <div className="grid grid-cols-1 gap-10 pb-20 pt-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[240px_minmax(0,1fr)_264px] xl:gap-10">
                        <SectionRail activeTo="/glossary" currentLabel={term.term} />

                        {/* Main Content */}
                        <main className="min-w-0">
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.5 }}
                            >
                                {/* Back Link */}
                                <Link
                                    to="/glossary"
                                    className="inline-flex items-center gap-2 text-sm font-semibold text-rust-500 transition-colors hover:text-rust-600"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    Back to Glossary
                                </Link>

                                {/* Header */}
                                <header className="mt-4">
                                    {category && (
                                        <p className={KICKER}>
                                            Glossary · {category.icon} {category.name}
                                        </p>
                                    )}

                                    <h1 className="mt-3 break-words font-serif text-4xl font-semibold leading-[1.1] text-ink md:text-5xl">
                                        What is {term.term}?
                                    </h1>

                                    {/* Meta Info */}
                                    <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-muted">
                                        <span className="inline-flex items-center gap-1.5">
                                            <Calendar className="w-4 h-4" />
                                            By {SITE_CONFIG.author.name} · Updated {term.lastUpdated}
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <BookOpen className="w-4 h-4" />
                                            {readTimeMin} min read
                                        </span>
                                    </div>

                                    {/* Dominant TL;DR callout */}
                                    <div id="tldr" className="mt-7 scroll-mt-24 rounded-2xl border border-rust-500/30 bg-rust-500/[0.07] p-6">
                                        <p className={KICKER}>TL;DR</p>
                                        <p className="mt-2 text-lg leading-relaxed text-ink">
                                            {term.shortDefinition}
                                        </p>
                                    </div>
                                </header>

                                {/* Key Points */}
                                {term.keyPoints?.length > 0 && (
                                    <section id="key-takeaways" className="mt-8 scroll-mt-24 rounded-2xl border border-paper-500 bg-paper-50 p-6">
                                        <h2 className="flex items-center gap-2 font-serif text-[22px] font-semibold text-ink">
                                            <Lightbulb className="w-5 h-5 text-rust-500" />
                                            Key Takeaways
                                        </h2>
                                        <ul className="mt-4 space-y-3">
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
                                {term.practitionerIntro && (
                                    <section id="from-the-field" className="mt-8 scroll-mt-24 rounded-2xl border border-paper-500 bg-paper-50 p-6">
                                        <h2 className="flex items-center gap-2 font-serif text-[22px] font-semibold text-ink">
                                            <BookOpen className="w-5 h-5 text-rust-500" />
                                            From the field
                                        </h2>
                                        <article className="mt-2">
                                            {renderMarkdown(term.practitionerIntro)}
                                        </article>
                                    </section>
                                )}

                                {/* Full Definition */}
                                <article className="mt-2">
                                    {renderMarkdown(term.fullDefinition)}
                                </article>

                                {/* Gotchas / Practical Notes */}
                                {term.gotchas && (
                                    <section id="gotchas" className="mt-10 scroll-mt-24 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-6">
                                        <h2 className="flex items-center gap-2 font-serif text-[22px] font-semibold text-ink">
                                            <span className="text-2xl text-amber-500">⚠</span>
                                            Gotchas &amp; what I'd actually do
                                        </h2>
                                        <article className="mt-2">
                                            {renderMarkdown(term.gotchas)}
                                        </article>
                                    </section>
                                )}

                                {/* FAQs — Collapsible Accordion */}
                                {term.faqs?.length > 0 && (
                                    <section id="faq" className="mt-12 scroll-mt-24">
                                        <h2 className="flex items-center gap-2 font-serif text-[28px] font-semibold text-ink">
                                            <HelpCircle className="w-6 h-6 text-rust-500" />
                                            Frequently Asked Questions
                                        </h2>
                                        <div className="mt-5 space-y-3">
                                            {term.faqs.map((faq, idx) => (
                                                <div
                                                    key={idx}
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
                                    <section className="mt-12">
                                        <h2 className="flex items-center gap-2 font-serif text-[28px] font-semibold text-ink">
                                            <Wrench className="w-6 h-6 text-rust-500" />
                                            Related Tools
                                        </h2>
                                        <div className="mt-4 flex flex-wrap gap-2">
                                            {term.relatedTools.map((tool, idx) => (
                                                <span
                                                    key={idx}
                                                    className="rounded-full border border-paper-500 bg-paper-50 px-4 py-2 text-sm font-medium text-ink"
                                                >
                                                    {tool}
                                                </span>
                                            ))}
                                        </div>
                                    </section>
                                )}

                                {/* External Links */}
                                {term.externalLinks?.length > 0 && (
                                    <section className="mt-12">
                                        <h2 className="flex items-center gap-2 font-serif text-[28px] font-semibold text-ink">
                                            <ExternalLink className="w-6 h-6 text-rust-500" />
                                            Learn More
                                        </h2>
                                        <div className="mt-4 space-y-2">
                                            {term.externalLinks.map((link, idx) => (
                                                <a
                                                    key={idx}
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
                                    <div className="mt-12 border-t border-paper-500/70 pt-6">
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

                                {/* The one dark Weekly block — end of article column */}
                                <div className="mt-14">
                                    <DarkNewsletterBlock source="glossary_detail" />
                                </div>
                            </motion.div>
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
                                    links={relatedLinks}
                                    className="space-y-8 [&_section]:mt-0 [&_section]:border-t-0 [&_section]:pt-0 [&_h2]:font-sans [&_h2]:text-[11px] [&_h2]:font-bold [&_h2]:uppercase [&_h2]:tracking-[0.18em] [&_h2]:text-rust-500 [&_ul]:mt-3 [&_a]:text-sm [&_a]:font-medium [&_a]:leading-snug [&_a]:text-ink [&_a]:no-underline [&_a]:[overflow-wrap:anywhere] [&_a:hover]:text-rust-500 [&_a:hover]:underline"
                                />
                            </div>
                        </aside>
                    </div>
                </div>
            </div>
        </>
    );
}

export default GlossaryPage;
