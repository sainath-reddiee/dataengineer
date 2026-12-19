// src/pages/CheatSheetPage.jsx
/**
 * Individual Cheat Sheet Detail Page
 * Renders sections (tables, code, tips) with SEO schema
 * Spoke page in the hub-and-spoke PSEO pattern
 *
 * Hybrid "B docs detail" presentation: 3-column docs shell
 * (left section rail / content / right TOC + related), implemented
 * inline with Tailwind semantic tokens (paper = #FAF8F4 cream,
 * ink = #1B1A17, rust = #B4441F). Section rules (19 Dec 2026): rails
 * are static (scroll away, never sticky/floating over content) with
 * full titles; code/tables scroll inside their own box with a hint;
 * exactly one dark Weekly block at the end of the article column —
 * no rail subscribe. Rails stack below the content on smaller
 * screens so no links are lost. Presentation only: data, meta,
 * schema, AdSense gate/noindex and resolver-link logic are unchanged.
 */

import React, { useState, useMemo, useEffect } from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import {
  ChevronRight,
  BookOpen,
  Clock,
  ArrowLeft,
  Lightbulb,
  Table2,
  Code2,
  Share2,
  FileText,
  HelpCircle,
  CheckSquare,
  AlertTriangle,
  Info,
  Zap,
  ChevronDown,
  Calculator,
  Wrench,
  Check,
  X,
} from 'lucide-react';

import {
  getCheatSheetBySlug,
  CHEATSHEET_CATEGORIES,
} from '@/data/cheatsheetData';
import { getResolvedRelated } from '@/lib/pseo/corpusLoader';
import RelatedLinks from '@/components/RelatedLinks';
import { DarkNewsletterBlock } from '@/components/hybrid';
import { cheatsheetTitle, truncateMetaDescription, canonicalFor } from '@/lib/pseo/pageMeta';
import { SITE_CONFIG } from '@/lib/seoConfig';
import {
  ADSENSE_REVIEW_MODE,
  getCheatsheetIndexableWordCount,
  isAdSenseNoindexPath,
  isReviewAllowlistedTool,
} from '@/data/adsenseQualityGate';
import { MIN_INDEXABLE_WORD_COUNT } from '@/data/thinTags';
import SponsorPlacement from '@/components/SponsorPlacement';

// Map cheatsheet category -> relevant interactive tools for the sidebar widget.
// Each entry: { slug, title, tagline }. Keep lists small (3 max) to preserve focus.
const CATEGORY_TOOLS = {
  sql: [
    { slug: 'sql-formatter', title: 'SQL Formatter', tagline: 'Clean up messy queries' },
    { slug: 'snowflake-query-cost-estimator', title: 'Query Cost Estimator', tagline: 'Forecast spend per query' },
    { slug: 'json-to-sql-ddl', title: 'JSON → SQL DDL', tagline: 'Generate CREATE TABLE from JSON' },
  ],
  orchestration: [
    { slug: 'cron-expression-builder', title: 'Cron Expression Builder', tagline: 'Build & test schedules' },
    { slug: 'dbt-cloud-cost-calculator', title: 'dbt Cloud Cost Calculator', tagline: 'Estimate seat + run costs' },
  ],
  cloud: [
    { slug: 'snowflake-cost-calculator', title: 'Snowflake Cost Calculator', tagline: 'Monthly warehouse spend' },
    { slug: 'databricks-cost-calculator', title: 'Databricks Cost Calculator', tagline: 'DBU-based pricing' },
    { slug: 'snowflake-warehouse-sizing', title: 'Warehouse Sizing Tool', tagline: 'Right-size your workload' },
  ],
  programming: [
    { slug: 'json-to-sql-ddl', title: 'JSON → SQL DDL', tagline: 'Schema inference from JSON' },
    { slug: 'sql-formatter', title: 'SQL Formatter', tagline: 'Standardize SQL style' },
  ],
  architecture: [
    { slug: 'snowflake-warehouse-sizing', title: 'Warehouse Sizing Tool', tagline: 'Capacity planning' },
    { slug: 'snowflake-cost-calculator', title: 'Snowflake Cost Calculator', tagline: 'TCO modeling' },
    { slug: 'databricks-cost-calculator', title: 'Databricks Cost Calculator', tagline: 'Compare lakehouse costs' },
  ],
  interview: [
    { slug: 'snowflake-query-cost-estimator', title: 'Query Cost Estimator', tagline: 'Practice cost questions' },
    { slug: 'snowflake-warehouse-sizing', title: 'Warehouse Sizing Tool', tagline: 'Sizing scenarios' },
  ],
  bestpractices: [
    { slug: 'snowflake-cost-calculator', title: 'Snowflake Cost Calculator', tagline: 'Model optimizations' },
    { slug: 'sql-formatter', title: 'SQL Formatter', tagline: 'Enforce SQL standards' },
  ],
};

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


// ── Section Renderers ──────────────────────────────────────────────

function TableSection({ section }) {
  return (
    <>
    <div className="overflow-x-auto rounded-xl border border-paper-500">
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
            <tr key={i} className="border-t border-paper-500/60 align-top transition-colors hover:bg-paper-300/60">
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
    <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-faint lg:hidden">
      Scroll sideways →
    </p>
    </>
  );
}

function CodeSection({ section }) {
  return (
    <div className="overflow-hidden rounded-xl bg-[#201D19]">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[#45403A] bg-[#2A2721] px-4 py-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#CFC7B8] [overflow-wrap:anywhere]">{section.language}</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#8A8274]">Scroll →</span>
          <button
            onClick={() => navigator.clipboard?.writeText(section.code)}
            className="rounded px-2 py-1 text-xs font-medium text-[#CFC7B8] transition-colors hover:bg-[#45403A] hover:text-[#FAF8F4]"
          >
            Copy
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
        <div key={i} className="flex items-start gap-3 rounded-xl border border-paper-500 bg-paper p-4">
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
        <div key={i} className="overflow-hidden rounded-xl border border-paper-500 bg-paper">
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
          <div key={i} className="flex items-start gap-3 rounded-xl border border-paper-500 bg-paper p-4">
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
          <div key={i} className={`rounded-xl border p-5 ${style.bg}`}>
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
    <motion.section
      id={`section-${index}`}
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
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
    </motion.section>
  );
}

// ── Main Page ──────────────────────────────────────────────────────

export default function CheatSheetPage() {
  const { slug } = useParams();
  const sheet = getCheatSheetBySlug(slug);

  const [relatedLinks, setRelatedLinks] = useState(null);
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
  const isThin = wordCount < MIN_INDEXABLE_WORD_COUNT
    || isAdSenseNoindexPath(`/cheatsheets/${sheet?.slug}`);

  if (!sheet) {
    return <Navigate to="/cheatsheets" replace />;
  }

  const category = CHEATSHEET_CATEGORIES.find((c) => c.id === sheet.category);
  const rawTools = CATEGORY_TOOLS[sheet.category] || [];
  const filteredCategoryTools = ADSENSE_REVIEW_MODE
    ? rawTools.filter((t) => isReviewAllowlistedTool(t.slug))
    : rawTools;
  const relatedTools =
    filteredCategoryTools.length > 0
      ? filteredCategoryTools
      : [
          { slug: 'sql-playground', title: 'SQL Playground', tagline: 'Run queries in your browser' },
          { slug: 'snowflake-cost-calculator', title: 'Snowflake Cost Calculator', tagline: 'Monthly warehouse spend' },
        ];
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

      <div className="min-h-screen bg-paper text-ink-body">
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 border-b border-paper-500/70 py-4 text-sm">
            <Link to="/" className="text-ink-muted transition-colors hover:text-rust-500">Home</Link>
            <ChevronRight className="h-4 w-4 text-ink-faint" />
            <Link to="/cheatsheets" className="text-ink-muted transition-colors hover:text-rust-500">Cheat Sheets</Link>
            <ChevronRight className="h-4 w-4 text-ink-faint" />
            <span aria-current="page" className="font-semibold text-rust-500 [overflow-wrap:anywhere]">{sheet.title}</span>
          </nav>

          <div className="grid grid-cols-1 gap-10 pb-20 pt-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[240px_minmax(0,1fr)_264px] xl:gap-10">
            <SectionRail activeTo="/cheatsheets" currentLabel={sheet.title} />

            {/* Main column */}
            <main className="min-w-0">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <Link
                  to="/cheatsheets"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-rust-500 transition-colors hover:text-rust-600"
                >
                  <ArrowLeft className="h-4 w-4" />
                  All Cheat Sheets
                </Link>

                <header className="mt-4">
                  <p className={KICKER}>
                    Cheat Sheet{category ? ` · ${category.icon} ${category.name}` : ''}
                  </p>
                  <h1 className="mt-3 break-words font-serif text-4xl font-semibold leading-[1.1] text-ink md:text-5xl">
                    {sheet.title}
                  </h1>

                  {/* Dominant TL;DR callout */}
                  <div className="mt-7 rounded-2xl border border-rust-500/30 bg-rust-500/[0.07] p-6">
                    <p className={KICKER}>TL;DR</p>
                    <p className="mt-2 text-lg leading-relaxed text-ink">
                      {sheet.shortDescription}
                    </p>
                  </div>

                  <SponsorPlacement category={sheet.category} tags={sheet.tags} slug={sheet.slug} className="mt-6" />

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {category && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-paper-500 bg-paper-50 px-3 py-1.5 text-sm font-medium text-ink">
                        <span>{category.icon}</span>
                        {category.name}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-paper-500 bg-paper-50 px-3 py-1.5 text-sm font-medium text-ink">
                      <span className="h-1.5 w-1.5 rounded-full bg-rust-500" />
                      {sheet.difficulty}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-sm text-ink-muted">
                      <Clock className="h-4 w-4" />
                      By {SITE_CONFIG.author.name} · Updated {sheet.lastUpdated}
                    </span>
                    <button
                      onClick={handleShare}
                      className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-rust-500"
                    >
                      <Share2 className="h-4 w-4" />
                      Share
                    </button>
                  </div>
                </header>
              </motion.div>

              <div className="mt-10 space-y-6">
                {/* Intro — long-form practitioner context (Phase 2 pSEO depth) */}
                {sheet.intro && (
                  <motion.section
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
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
                  </motion.section>
                )}

                {/* When To Use — decision-aid callout (Phase 2 pSEO depth) */}
                {sheet.whenToUse && (sheet.whenToUse.use?.length > 0 || sheet.whenToUse.avoid?.length > 0) && (
                  <motion.section
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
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
                          <ul className="space-y-2">
                            {sheet.whenToUse.use.map((item, i) => (
                              <li key={i} className="flex gap-2 text-sm leading-relaxed">
                                <span className="shrink-0 text-rust-500">•</span>
                                <span>{item}</span>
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
                          <ul className="space-y-2">
                            {sheet.whenToUse.avoid.map((item, i) => (
                              <li key={i} className="flex gap-2 text-sm leading-relaxed">
                                <span className="shrink-0 text-amber-500">•</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </motion.section>
                )}

                {sheet.sections.map((section, i) => (
                  <SectionRenderer key={i} section={section} index={i} />
                ))}

                {/* Prose cross-link block — contextual internal linking for SEO + UX */}
                {(relatedSheets.length > 0 || relatedTools.length > 0) && (
                  <motion.section
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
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
                          {relatedTools.slice(0, 2).map((t, idx, arr) => (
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
                  </motion.section>
                )}

                {/* FAQ */}
                {sheet.faqs?.length > 0 && (
                  <motion.section
                    id="faqs"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="scroll-mt-24 overflow-hidden rounded-2xl border border-paper-500 bg-paper-50"
                  >
                    <div className="flex items-center gap-2.5 border-b border-paper-500/70 px-5 py-4 sm:px-6">
                      <span className="text-rust-500"><BookOpen className="h-5 w-5" /></span>
                      <h2 className="font-serif text-[22px] font-semibold text-ink">Frequently Asked Questions</h2>
                    </div>
                    <div className="divide-y divide-paper-500/60">
                      {sheet.faqs.map((faq, i) => (
                        <div key={i} className="p-5 sm:p-6">
                          <h3 className="mb-2 font-semibold text-ink">{faq.question}</h3>
                          <p className="text-sm leading-relaxed">{faq.answer}</p>
                        </div>
                      ))}
                    </div>
                  </motion.section>
                )}
              </div>

              {/* The one dark Weekly block — end of article column */}
              <div className="mt-14">
                <DarkNewsletterBlock source="cheatsheet_detail" />
              </div>
            </main>

            {/* Right rail: Articles + TOC + related. Static (scrolls
                away); stacks below content under xl. */}
            <aside className="min-w-0 lg:col-start-2 xl:col-start-auto">
              <div className="space-y-8">
                <Link
                  to="/articles"
                  className="block rounded-xl border border-rust-500 bg-rust-500/[0.07] px-4 py-3 font-serif text-lg font-semibold text-rust-600 transition-colors hover:border-rust-600"
                >
                  Articles →
                  <span className="mt-0.5 block font-sans text-sm font-normal text-ink-muted">
                    Want the full deep-dive? Browse Articles
                  </span>
                </Link>
                {/* Table of Contents */}
                <nav aria-label="On this page">
                  <p className={KICKER}>On this page</p>
                  <ul className="mt-3 border-l border-paper-500/70">
                    {sheet.sections.map((section, i) => (
                      <li key={i}>
                        <a
                          href={`#section-${i}`}
                          className="block py-1.5 pl-4 text-sm leading-snug text-ink-muted transition-colors [overflow-wrap:anywhere] hover:text-rust-500"
                        >
                          {section.title}
                        </a>
                      </li>
                    ))}
                    {sheet.faqs?.length > 0 && (
                      <li>
                        <a href="#faqs" className="block py-1.5 pl-4 text-sm leading-snug text-ink-muted transition-colors hover:text-rust-500">
                          FAQs
                        </a>
                      </li>
                    )}
                  </ul>
                </nav>

                {/* Resolver related links (anchors/in-degree preserved) */}
                <RelatedLinks
                  links={relatedLinks}
                  className="space-y-8 [&_section]:mt-0 [&_section]:border-t-0 [&_section]:pt-0 [&_h2]:font-sans [&_h2]:text-[11px] [&_h2]:font-bold [&_h2]:uppercase [&_h2]:tracking-[0.18em] [&_h2]:text-rust-500 [&_ul]:mt-3 [&_a]:text-sm [&_a]:font-medium [&_a]:leading-snug [&_a]:text-ink [&_a]:no-underline [&_a]:[overflow-wrap:anywhere] [&_a:hover]:text-rust-500 [&_a:hover]:underline"
                />

                {/* Related Cheat Sheets */}
                {relatedSheets.length > 0 && (
                  <div>
                    <p className={KICKER}>Related Cheat Sheets</p>
                    <div className="mt-3 space-y-1">
                      {relatedSheets.slice(0, 4).map((related) => (
                        <Link
                          key={related.slug}
                          to={`/cheatsheets/${related.slug}`}
                          className="flex items-start gap-2 py-1 text-sm font-medium leading-snug text-ink transition-colors hover:text-rust-500"
                        >
                          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-rust-500" />
                          <span className="[overflow-wrap:anywhere]">{related.title}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Related Tools — hands-on calculators/utilities mapped from category */}
                {relatedTools.length > 0 && (
                  <div>
                    <p className={`${KICKER} flex items-center gap-1.5`}>
                      <Wrench className="h-3.5 w-3.5" /> Related Tools
                    </p>
                    <div className="mt-3 space-y-3">
                      {relatedTools.map((tool) => (
                        <Link
                          key={tool.slug}
                          to={`/tools/${tool.slug}`}
                          className="group block"
                        >
                          <div className="flex items-start gap-2">
                            <Calculator className="mt-0.5 h-4 w-4 shrink-0 text-rust-500" />
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-ink transition-colors group-hover:text-rust-500">
                                {tool.title}
                              </div>
                              <div className="text-xs text-ink-muted">{tool.tagline}</div>
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            </aside>
          </div>
        </div>
      </div>
    </>
  );
}
