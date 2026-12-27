// src/pages/CheatSheetPage.jsx
/**
 * Individual Cheat Sheet Detail Page
 * Renders sections (tables, code, tips) with SEO schema
 * Spoke page in the hub-and-spoke PSEO pattern
 *
 * Detail v3 content-first presentation: ONE breadcrumb, title +
 * inline byline + TL;DR immediately, no left rail / sibling pills /
 * metadata table / scroll hint / floating elements. Desktop: slim
 * plain-text right rail (TOC, Articles first, siblings, other
 * clusters, tools), static. Mobile: rail stacks after the content
 * with a collapsed "More in X (N)" disclosure, then the one dark
 * Weekly block at the very end. Presentation only: data, meta,
 * schema, AdSense gate/noindex and resolver-link logic are
 * unchanged; no content is trimmed (sponsor placement moves below
 * the content so the TL;DR stays above the fold).
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  BookOpen,
  Lightbulb,
  Table2,
  Code2,
  Share2,
  HelpCircle,
  CheckSquare,
  AlertTriangle,
  Info,
  Zap,
  ChevronDown,
  Check,
  X,
} from 'lucide-react';
import { copyText } from '@/utils/copyText';

import {
  getCheatSheetBySlug,
  CHEATSHEET_CATEGORIES,
} from '@/data/cheatsheetData';
import { getResolvedRelated } from '@/lib/pseo/corpusLoader';
import { DarkNewsletterBlock } from '@/components/hybrid';
import SkillGuideCard from '@/components/SkillGuideCard';
import relatedBySheet from '@/data/interview/relatedBySheet.json';
import { ADSENSE_REVIEW_MODE, isReviewAllowlistedCheatsheet } from '@/data/adsenseQualityGate';
import { cheatsheetTitle, truncateMetaDescription, canonicalFor } from '@/lib/pseo/pageMeta';
import { SITE_CONFIG } from '@/lib/seoConfig';
import {
  getCheatsheetIndexableWordCount,
  isAdSenseNoindexPath,
} from '@/data/adsenseQualityGate';
import { MIN_INDEXABLE_WORD_COUNT } from '@/data/thinTags';
import SponsorPlacement from '@/components/SponsorPlacement';
import { cheatsheetCrossLinks } from '@/data/cheatsheetCrossLinks';
import { batchBLinksFor } from '@/data/batchBInboundLinks';
import { U2Ladder } from '@/components/U2Ladder.jsx';
import { useStoryLite } from '@/hooks/useStoryLite.js';
import { copyFeedback } from '@/motion/feedback';

// Paired tools come from the per-sheet audit map
// (src/data/cheatsheetCrossLinks.js); see relatedTools below.

// ── Detail v3 shell (inline; shared DocsShell owned by another agent) ──


const KICKER = 'text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500';

// whenToUse items may carry one markdown-style internal link
// ([label](/cheatsheets/slug/)); render it as a real anchor so
// "look elsewhere" next steps are clickable (SSG parity in
// generateStaticPagesIncremental.js renders the same syntax).
function renderInlineLinks(text) {
    const parts = String(text || '').split(/(\[[^\]]+\]\(\/[^)\s]+\))/g);
    return parts.map((part, i) => {
        const m = part.match(/^\[([^\]]+)\]\((\/[^)\s]+)\)$/);
        if (!m) return <React.Fragment key={i}>{part}</React.Fragment>;
        return (
            <Link key={i} to={m[2].replace(/\/$/, '')} className="font-medium text-rust-500 underline underline-offset-2 hover:text-rust-600">
                {m[1]}
            </Link>
        );
    });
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
};
const RELATED_ORDER = ['glossary', 'comparisons', 'how-to', 'errors', 'reference', 'cheatsheets'];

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


// ── Section Renderers ──────────────────────────────────────────────

function TableSection({ section }) {
  return (
    <>
    <div className="overflow-x-auto rounded-xl border border-paper-500 [mask-image:linear-gradient(to_right,black_calc(100%_-_24px),transparent)] lg:[mask-image:none]">
      <table className="w-full min-w-[560px] border-collapse text-left text-sm">
        <thead>
          <tr className="bg-paper-300">
            {section.columns.map((col) => (
              <th key={col} scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted [overflow-wrap:anywhere]">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {section.items.map((row, i) => (
            <tr key={i} data-story="rise" className="border-t border-paper-500/60 align-top transition-colors hover:bg-paper-300/60">
              {row.map((cell, j) => (
                <td key={j} className={`px-4 py-3 leading-relaxed [overflow-wrap:anywhere] ${j === 0 ? 'font-semibold text-ink' : 'text-ink-body'}`}>
                  <code className={j === 1 || j === 2 ? 'rounded-md bg-paper-300 px-1.5 py-0.5 font-mono text-xs [overflow-wrap:anywhere]' : ''}>
                    {cell}
                  </code>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}

function CodeSection({ section }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="overflow-hidden rounded-xl bg-[#201D19]" data-story="rise">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[#45403A] bg-[#2A2721] px-4 py-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#CFC7B8] [overflow-wrap:anywhere]">{section.language}</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <button
            type="button"
            aria-label="Copy code"
            onClick={async (e) => { const btn = e.currentTarget; if (await copyText(section.code)) { setCopied(true); copyFeedback(btn); setTimeout(() => setCopied(false), 1600); } }}
            className={`inline-flex min-h-[44px] items-center rounded px-2 py-1 text-xs font-medium text-[#CFC7B8] transition-colors hover:bg-[#45403A] hover:text-[#FAF8F4] qm-copy-btn${copied ? ' is-copied' : ''}`}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </span>
      </div>
      <pre className="overflow-x-auto p-5">
        <code className="font-mono text-[13px] leading-relaxed text-[#F1EBE2]">{section.code}</code>
      </pre>
    </div>
  );
}

function TipsSection({ section }) {
  return (
    <div className="grid gap-3">
      {section.items.map((tip, i) => (
        <div key={i} data-story="rise" className="flex items-start gap-3 rounded-xl border border-paper-500 bg-paper p-4">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rust-500/10 text-sm font-bold text-rust-500">
            {i + 1}
          </span>
          <p className="text-sm leading-relaxed">{tip}</p>
        </div>
      ))}
    </div>
  );
}

function QnASection({ section }) {
  const [openIndex, setOpenIndex] = useState(null);
  return (
    <div className="space-y-3">
      {section.items.map((item, i) => (
        <div key={i} data-story="rise" className="overflow-hidden rounded-xl border border-paper-500 bg-paper">
          <button
            onClick={() => setOpenIndex(openIndex === i ? null : i)}
            aria-expanded={openIndex === i}
            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-paper-300"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rust-500/10 text-sm font-bold text-rust-500">
                Q{i + 1}
              </span>
              <span className="text-sm font-semibold text-ink">{item.question}</span>
            </span>
            <ChevronDown className={`h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200 ${openIndex === i ? 'rotate-180' : ''}`} />
          </button>
          {openIndex === i && (
            <div className="px-5 pb-4">
              <div className="ml-[2px] border-l-2 border-rust-500/40 pl-10">
                <p className="text-sm leading-relaxed">{item.answer}</p>
                {item.tip && (
                  <p className="mt-2 flex items-center gap-1 text-xs font-medium text-rust-500">
                    <Zap className="h-3 w-3" /> {item.tip}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function ChecklistSection({ section }) {
  return (
    <div className="space-y-3">
      {section.items.map((item, i) => {
        const isObj = typeof item === 'object' && item !== null;
        const label = isObj ? item.label : item;
        const detail = isObj ? item.detail : null;
        const isUnchecked = isObj && item.checked === false;

        return (
          <div key={i} data-story="rise" className="flex items-start gap-3 rounded-xl border border-paper-500 bg-paper p-4">
            <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded ${isUnchecked ? 'bg-red-500/15 text-red-500' : 'bg-rust-500/10 text-rust-500'}`}>
              {isUnchecked ? <X className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                {label}
              </p>
              {detail && (
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{detail}</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const CALLOUT_STYLES = {
  warning: { bg: 'bg-amber-500/10 border-amber-500/40', icon: <AlertTriangle className="h-5 w-5 text-amber-500" />, label: 'Warning' },
  info: { bg: 'bg-rust-500/[0.07] border-rust-500/30', icon: <Info className="h-5 w-5 text-rust-500" />, label: 'Info' },
  tip: { bg: 'bg-emerald-500/10 border-emerald-500/40', icon: <Zap className="h-5 w-5 text-emerald-500" />, label: 'Pro Tip' },
};

function CalloutSection({ section }) {
  return (
    <div className="space-y-4">
      {section.items.map((item, i) => {
        const style = CALLOUT_STYLES[item.variant] || CALLOUT_STYLES.info;
        return (
          <div key={i} data-story="rise" className={`rounded-xl border p-5 ${style.bg}`}>
            <div className="mb-2 flex items-center gap-2">
              {style.icon}
              <span className="text-sm font-semibold text-ink">{item.title || style.label}</span>
            </div>
            <p className="text-sm leading-relaxed">{item.body}</p>
          </div>
        );
      })}
    </div>
  );
}

const SECTION_ICONS = {
  table: <Table2 className="h-5 w-5" />,
  code: <Code2 className="h-5 w-5" />,
  tips: <Lightbulb className="h-5 w-5" />,
  qna: <HelpCircle className="h-5 w-5" />,
  checklist: <CheckSquare className="h-5 w-5" />,
  callout: <AlertTriangle className="h-5 w-5" />,
};

function SectionRenderer({ section, index }) {
  const icon = SECTION_ICONS[section.type] || <Lightbulb className="h-5 w-5" />;
  return (
    <section
      id={`section-${index}`}
      data-story="rise"
      className="scroll-mt-24 overflow-hidden rounded-2xl border border-paper-500 bg-paper-50"
    >
      <div className="flex items-center gap-2.5 border-b border-paper-500/70 px-5 py-4 sm:px-6">
        <span className="text-rust-500">{icon}</span>
        <h2 className="font-serif text-[22px] font-semibold leading-snug text-ink">{section.title}</h2>
      </div>
      <div className="p-5 sm:p-6">
        {section.type === 'table' && <TableSection section={section} />}
        {section.type === 'code'  && <CodeSection section={section} />}
        {section.type === 'tips'  && <TipsSection section={section} />}
        {section.type === 'qna'   && <QnASection section={section} />}
        {section.type === 'checklist' && <ChecklistSection section={section} />}
        {section.type === 'callout'   && <CalloutSection section={section} />}
      </div>
    </section>
  );
}

// ── Main Page ──────────────────────────────────────────────────────

export default function CheatSheetPage() {
  const { slug } = useParams();
  const sheet = getCheatSheetBySlug(slug);

  const [relatedLinks, setRelatedLinks] = useState(null);
  const [revision, setRevision] = useState(false);
  useEffect(() => {
    let cancelled = false;
    if (sheet) {
      getResolvedRelated('cheatsheets', slug)
        .then((links) => { if (!cancelled) setRelatedLinks(links); })
        .catch(() => { if (!cancelled) setRelatedLinks([]); });
    }
    return () => { cancelled = true; };
  }, [slug, sheet]);
  // Sidebar/prose blocks use the resolved cheatsheet links (real titles,
  // relevance-matched, curated relatedSlugs honoured by the resolver).
  const relatedSheets = (relatedLinks || [])
    .filter((l) => l.cluster === 'cheatsheets')
    .map((l) => ({ slug: l.slug, title: l.title }));

  const wordCount = useMemo(
    () => getCheatsheetIndexableWordCount(sheet),
    [sheet]
  );
  const isThin = isAdSenseNoindexPath(`/cheatsheets/${sheet?.slug}`); // gate lifted 23 Dec 2026: no thin-content noindex
  // Tier 1 story-lite: reveal [data-story] containers (replaces the
  // old framer-motion mount fade); deps rescan per sheet + related.
  const storyRef = useRef(null);
  useStoryLite(storyRef, [slug, relatedLinks]);

  if (!sheet) {
    return <Navigate to="/cheatsheets" replace />;
  }

  const category = CHEATSHEET_CATEGORIES.find((c) => c.id === sheet.category);
  // Per-sheet paired tools from the audit map (phase-filtered by the
  // gate) — replaces the old per-category map whose allowlist filter
  // collapsed nearly every sheet to the same SQL Playground + Cost
  // Calculator pair. No filler fallback: a sheet with no visible
  // paired tool yet simply shows none until the gate opens.
  const crossLinks = cheatsheetCrossLinks(sheet.slug);
  const relatedTools = crossLinks.tools.map((t) => ({
    slug: t.href.replace(/^\/tools\//, '').replace(/\/$/, ''),
    title: t.anchor,
    tagline: t.tagline,
  }));
  // Sheets the related graph left without an article get the audit's
  // mapped article merged into the Articles-first rail.
  const railLinks = [
    ...(relatedLinks || []),
    ...crossLinks.article
      .filter((a) => !(relatedLinks || []).some((l) => l.href === a.href))
      .map((a) => ({ cluster: 'articles', href: a.href, title: a.anchor })),
  ];
  // Batch B rows as an extra rung of the Keep-going block below
  // (Layout-level block suppressed on cheatsheet detail), deduped.
  const batchBHrefs = new Set([
    ...relatedSheets.map((rs) => `/cheatsheets/${rs.slug}/`),
    ...relatedTools.map((rt) => `/tools/${rt.slug}/`),
    ...crossLinks.article.map((a) => a.href),
  ]);
  const batchBLinks = batchBLinksFor(`/cheatsheets/${sheet.slug}/`)
    .filter((l) => !l.inPlace && !batchBHrefs.has(l.href));
  const canonicalUrl = canonicalFor(`/cheatsheets/${sheet.slug}`);
  const hubUrl = canonicalFor('/cheatsheets');
  const pageTitle = cheatsheetTitle(sheet);
  const metaDescription = truncateMetaDescription(sheet.shortDescription);

  // SEO Schemas
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_CONFIG.url },
      { '@type': 'ListItem', position: 2, name: 'Cheat Sheets', item: hubUrl },
      { '@type': 'ListItem', position: 3, name: sheet.title, item: canonicalUrl },
    ],
  };

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: pageTitle,
    description: metaDescription,
    url: canonicalUrl,
    dateModified: sheet.lastUpdated,
    datePublished: sheet.lastUpdated,
    image: {
      '@type': 'ImageObject',
      url: SITE_CONFIG.ogImage.url,
      width: SITE_CONFIG.ogImage.width,
      height: SITE_CONFIG.ogImage.height,
    },
    author: {
      '@type': 'Person',
      '@id': `${SITE_CONFIG.url}/#author`,
      name: SITE_CONFIG.author.name,
      url: SITE_CONFIG.author.url,
      sameAs: SITE_CONFIG.author.sameAs,
    },
    publisher: {
      '@type': 'Organization',
      name: SITE_CONFIG.name,
      url: SITE_CONFIG.url,
      logo: {
        '@type': 'ImageObject',
        url: SITE_CONFIG.logo.url,
        width: SITE_CONFIG.logo.width,
        height: SITE_CONFIG.logo.height,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
  };

  const faqSchema = sheet.faqs?.length > 0 ? {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: sheet.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  } : null;

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: sheet.title,
          text: sheet.shortDescription,
          url: window.location.href,
        });
      } catch {
        // user cancelled
      }
    } else {
      navigator.clipboard?.writeText(window.location.href);
    }
  };

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={metaDescription} />
        <link rel="canonical" href={canonicalUrl} />
        <meta name="robots" content={isThin ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large'} />

        <meta property="og:type" content="article" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:image" content={SITE_CONFIG.ogImage.url} />
        <meta property="og:image:width" content={String(SITE_CONFIG.ogImage.width)} />
        <meta property="og:image:height" content={String(SITE_CONFIG.ogImage.height)} />
        <meta property="og:image:alt" content={sheet.title} />
        <meta property="og:site_name" content={SITE_CONFIG.name} />
        <meta property="og:locale" content="en_US" />

        {!isThin && <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>}
        {!isThin && <script type="application/ld+json">{JSON.stringify(articleSchema)}</script>}
        {!isThin && faqSchema && <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>}
      </Helmet>

      <div ref={storyRef} className={`u2-sheet-page min-h-screen bg-paper text-ink-body ${revision ? 'u2-revision' : ''}`}>
        <div className="mx-auto w-full deh-frame deh-frame--1280 px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-x-10 gap-y-0 pb-20 pt-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-x-14 lg:gap-y-10 lg:pb-8">
            {/* Mobile order content -> ladder -> sponsor -> aside ->
                newsletter: main is display:contents below lg so the
                sponsor (last in main on desktop) can order after the
                full-frame ladder; lg:block restores the desktop cell. */}
            <div className="contents min-w-0 lg:block lg:col-start-1 lg:row-start-1">
              <div className="order-1 min-w-0">
                {/* Detail v3: one breadcrumb, title immediately */}
                <nav aria-label="Breadcrumb" className="text-sm font-semibold text-rust-500">
                  <Link to="/cheatsheets" className="hover:underline">← Cheat Sheets</Link>
                  {category && <span> · {category.name}</span>}
                </nav>
                <header>
                  <h1 className="mt-3 break-words font-serif text-4xl font-semibold leading-[1.1] text-ink md:text-5xl">
                    {sheet.title}
                  </h1>

                  <p className="mt-2.5 flex flex-wrap items-center gap-x-2 border-b border-paper-500/70 pb-5 text-sm text-ink-muted">
                    <span>
                      By <Link to="/about" className="underline decoration-paper-600 underline-offset-2 hover:text-rust-600">{SITE_CONFIG.author.name}</Link> · Updated {sheet.lastUpdated}
                      {sheet.difficulty ? ` · ${sheet.difficulty}` : ''}
                    </span>
                    <button
                      onClick={handleShare}
                      className="ml-auto inline-flex items-center gap-1.5 font-medium transition-colors hover:text-rust-500"
                    >
                      <Share2 className="h-4 w-4" />
                      Share
                    </button>
                  </p>

                  {/* TL;DR above the fold */}
                  <div className="u2-pullquote mt-6" data-story="rise">
                    <p className="u2-kicker">TL;DR</p>
                    <p className="u2-pullquote-text">{sheet.tldr || sheet.shortDescription}</p>
                  </div>
                  <nav className="u2-sticky-toc" aria-label="Cheat sheet contents">
                    {sheet.sections.map((section, i) => (
                      <a key={i} href={`#section-${i}`}>{section.title}</a>
                    ))}
                    {sheet.faqs?.length > 0 && <a href="#faqs">FAQs</a>}
                  </nav>
                  <div className="u2-sheet-tools">
                    <button type="button" aria-pressed={revision} onClick={() => setRevision((v) => !v)}>
                      {revision ? 'Revision on — syntax hidden, hover to reveal' : 'Revision mode — hide syntax'}
                    </button>
                    <button type="button" onClick={() => window.print()}>Print / save PDF</button>
                  </div>
                </header>

              <div className="mt-6 space-y-6">
                {sheet.sections.map((section, i) => (
                  <SectionRenderer key={i} section={section} index={i} />
                ))}

                {(sheet.intro || sheet.whenToUse) && (
                  <details className="rounded-2xl border border-paper-500 bg-paper-50 p-6" data-story="rise" data-story-details>
                    <summary className="cursor-pointer font-serif text-[20px] font-semibold text-ink">Context — how to use this sheet, when to reach for it</summary>
                    <div className="mt-5 space-y-6">
                {/* Intro — long-form practitioner context (Phase 2 pSEO depth) */}
                {sheet.intro && (
                  <section
                    data-story
                    className="rounded-2xl border border-paper-500 bg-paper-50 p-6"
                  >
                    <div className="text-[16px] leading-[1.8]">
                      {sheet.intro.split('\n\n').map((para, i) => {
                        // Support ### headings inside intro
                        if (para.startsWith('### ')) {
                          return (
                            <h3 key={i} className="mb-2 mt-5 font-serif text-xl font-semibold text-ink first:mt-0">
                              {para.replace(/^###\s+/, '')}
                            </h3>
                          );
                        }
                        // Render **bold** segments
                        const parts = para.split(/(\*\*[^*]+\*\*)/g);
                        return (
                          <p key={i} className="mb-3 last:mb-0">
                            {parts.map((part, j) =>
                              part.startsWith('**') && part.endsWith('**') ? (
                                <strong key={j} className="font-semibold text-ink">
                                  {part.slice(2, -2)}
                                </strong>
                              ) : (
                                <React.Fragment key={j}>{part}</React.Fragment>
                              )
                            )}
                          </p>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* When To Use — decision-aid callout (Phase 2 pSEO depth) */}
                {sheet.whenToUse && (sheet.whenToUse.use?.length > 0 || sheet.whenToUse.avoid?.length > 0) && (
                  <section
                    data-story
                    className="overflow-hidden rounded-2xl border border-paper-500 bg-paper-50"
                  >
                    <div className="flex items-center gap-2.5 border-b border-paper-500/70 px-5 py-4 sm:px-6">
                      <span className="text-rust-500"><CheckSquare className="h-5 w-5" /></span>
                      <h2 className="font-serif text-[22px] font-semibold text-ink">When to Use This Cheat Sheet</h2>
                    </div>
                    <div className="grid gap-6 p-5 sm:p-6 md:grid-cols-2">
                      {sheet.whenToUse.use?.length > 0 && (
                        <div>
                          <h3 className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-rust-500">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-rust-500/10 text-xs">✓</span>
                            Reach for this when
                          </h3>
                          <ul className="space-y-2" data-story="stagger">
                            {sheet.whenToUse.use.map((item, i) => (
                              <li key={i} className="flex gap-2 text-sm leading-relaxed">
                                <span className="shrink-0 text-rust-500">•</span>
                                <span>{renderInlineLinks(item)}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {sheet.whenToUse.avoid?.length > 0 && (
                        <div>
                          <h3 className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-500">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-amber-500/15 text-xs">!</span>
                            Look elsewhere when
                          </h3>
                          <ul className="space-y-2" data-story="stagger">
                            {sheet.whenToUse.avoid.map((item, i) => (
                              <li key={i} className="flex gap-2 text-sm leading-relaxed">
                                <span className="shrink-0 text-amber-500">•</span>
                                <span>{renderInlineLinks(item)}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </section>
                )}

                    </div>
                  </details>
                )}

                {/* Prose cross-link block — contextual internal linking for SEO + UX */}
                {(relatedSheets.length > 0 || relatedTools.length > 0 || batchBLinks.length > 0) && (
                  <section
                    data-story
                    className="rounded-2xl border border-paper-500 bg-paper-50 p-6"
                  >
                    <h2 className="flex items-center gap-2 font-serif text-[22px] font-semibold text-ink">
                      <Zap className="h-5 w-5 text-rust-500" />
                      Keep going
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed">
                      This cheat sheet pairs well with{' '}
                      {relatedSheets.slice(0, 3).map((rs, idx, arr) => (
                        <React.Fragment key={rs.slug}>
                          <Link
                            to={`/cheatsheets/${rs.slug}`}
                            className="font-medium text-rust-500 underline underline-offset-2 hover:text-rust-600"
                          >
                            {rs.title}
                          </Link>
                          {idx < arr.length - 2 ? ', ' : idx === arr.length - 2 ? ', and ' : ''}
                        </React.Fragment>
                      ))}
                      {relatedSheets.length > 0 && '.'}
                      {relatedTools.length > 0 && (
                        <>
                          {' '}If you prefer hands-on exploration, try our{' '}
                          {relatedTools.map((t, idx, arr) => (
                            <React.Fragment key={t.slug}>
                              <Link
                                to={`/tools/${t.slug}`}
                                className="font-medium text-rust-500 underline underline-offset-2 hover:text-rust-600"
                              >
                                {t.title}
                              </Link>
                              {idx < arr.length - 2 ? ', ' : idx === arr.length - 2 ? ' or ' : ''}
                            </React.Fragment>
                          ))}
                          {' '}to turn the concepts above into concrete numbers.
                        </>
                      )}
                    </p>
                    {batchBLinks.length > 0 && (
                      <div className="mt-4" data-batch-b-links>
                        <h3 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-rust-500">Also — related reading</h3>
                        <ul className="mt-2 space-y-1.5 text-[15px]">
                          {batchBLinks.map((l) => (
                            <li key={l.row || l.href}>
                              <Link to={l.href.replace(/\/$/, '')} className="font-medium text-ink-body underline decoration-paper-600 underline-offset-2 hover:text-rust-600">
                                {l.anchor}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </section>
                )}

                {/* Reverse link to this sheet's bank questions. Skipped for
                    allowlisted sheets while the gate is on (indexable ->
                    gated walk-in); they join post-gate automatically. */}
                {relatedBySheet[sheet.slug] && (!ADSENSE_REVIEW_MODE || !isReviewAllowlistedCheatsheet(sheet.slug)) && (
                  <p className="text-sm leading-relaxed" data-story="fade">
                    Test yourself on this sheet:{' '}
                    <Link to={`/interview-prep/questions?sheet=${sheet.slug}`} className="font-medium text-rust-500 underline underline-offset-2 hover:text-rust-600">
                      interview questions from {sheet.title}
                    </Link>{' '}
                    with hidden answers and spaced-repetition drill.
                  </p>
                )}

                {/* FAQ */}
                {sheet.faqs?.length > 0 && (
                  <section
                    id="faqs"
                    data-story
                    className="scroll-mt-24 overflow-hidden rounded-2xl border border-paper-500 bg-paper-50"
                  >
                    <div className="flex items-center gap-2.5 border-b border-paper-500/70 px-5 py-4 sm:px-6">
                      <span className="text-rust-500"><BookOpen className="h-5 w-5" /></span>
                      <h2 className="font-serif text-[22px] font-semibold text-ink">Frequently Asked Questions</h2>
                    </div>
                    <div className="divide-y divide-paper-500/60">
                      {sheet.faqs.map((faq, i) => (
                        <div key={i} data-story="rise" className="p-5 sm:p-6">
                          <h3 className="mb-2 font-semibold text-ink">{faq.question}</h3>
                          <p className="text-sm leading-relaxed">{faq.answer}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              </div>
              <SponsorPlacement category={sheet.category} tags={sheet.tags} slug={sheet.slug} className="order-3 mt-10" />
            </div>

            <div className="order-2 min-w-0 lg:col-span-2 lg:row-start-2">
              <U2Ladder rungs={[
                ...railLinks.filter((l) => l.cluster === 'articles').slice(0, 2).map((l) => ({ kind: 'Article', title: l.title, href: relatedHref(l), why: 'The deep dive behind this sheet.' })),
                ...relatedTools.slice(0, 1).map((t) => ({ kind: 'Tool', title: t.title, href: `/tools/${t.slug}`, why: t.tagline })),
                ...(relatedBySheet[sheet.slug] ? [{ kind: 'Practice', title: `Interview questions from ${sheet.title}`, href: `/interview-prep/questions?sheet=${sheet.slug}`, why: 'Recall it under interview conditions.' }] : []),
              ]} />
            </div>

            {/* Detail v3 rail: TOC, Articles first, siblings disclosure
                (mobile), other clusters, tools. Static; stacks after
                content on mobile. */}
            <aside className="order-4 mt-10 min-w-0 lg:col-start-2 lg:row-start-1 lg:mt-0">
              <div className="space-y-8">
                <nav aria-label="On this page" className="hidden lg:block" data-story="rise">
                  <p className={KICKER}>On this page</p>
                  <ul className="mt-3 space-y-1" data-story="stagger">
                    {sheet.sections.map((section, i) => (
                      <li key={i}>
                        <a
                          href={`#section-${i}`}
                          className="block py-1 text-sm leading-snug text-ink-muted transition-colors [overflow-wrap:anywhere] hover:text-rust-500"
                        >
                          {section.title}
                        </a>
                      </li>
                    ))}
                    {sheet.faqs?.length > 0 && (
                      <li>
                        <a href="#faqs" className="block py-1 text-sm leading-snug text-ink-muted transition-colors hover:text-rust-500">
                          FAQs
                        </a>
                      </li>
                    )}
                  </ul>
                </nav>
                <ArticlesFirst links={railLinks} />
                <MoreInDisclosure
                  label={category ? category.name : 'Cheat Sheets'}
                  links={(relatedLinks || []).filter((l) => l.cluster === 'cheatsheets')}
                  hubTo="/cheatsheets"
                  hubLabel="cheat sheets"
                />
                <OtherRelated links={relatedLinks} ownCluster="cheatsheets" />
                {relatedTools.length > 0 && (
                  <nav aria-label="Related tools" data-story="rise">
                    <p className={KICKER}>Related Tools</p>
                    <ul className="mt-3 space-y-3" data-story="stagger">
                      {relatedTools.map((tool) => (
                        <li key={tool.slug}>
                          <Link to={`/tools/${tool.slug}`} className="group block">
                            <span className="text-sm font-medium text-ink transition-colors group-hover:text-rust-500">{tool.title}</span>
                            <span className="block text-xs text-ink-muted">{tool.tagline}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </nav>
                )}
              </div>
            </aside>

            {/* Skill card (verified pairs only), then the one dark
                Weekly block — very end, after related */}
            <div className="order-5 mt-10 min-w-0 lg:col-span-2 lg:row-start-3 lg:mt-0" data-story="rise">
              <SkillGuideCard path={`/cheatsheets/${sheet.slug}/`} className="mb-10" />
              <div>
                <DarkNewsletterBlock source="cheatsheet_detail" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
