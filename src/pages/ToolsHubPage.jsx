// src/pages/ToolsHubPage.jsx
/**
 * Tools Hub v3 — Filter Rail (Unified Filter System batch 3, 20 Dec 2026).
 *
 * Hub A: hero search (⌘K) + ONE featured surface (the most-used rail),
 * left FilterRail with multi-select facets — domain, platform, purpose,
 * input, output, pipeline stage — sort (Most useful / Newest / A–Z,
 * relevance auto while searching), Cards/Index toggle, active-filter
 * chips + Clear all, full URL state (?q=&domain=&platform=&purpose=
 * &in=&out=&stage=&sort=&view=; legacy ?cat= / ?stack= still honoured).
 *
 * Featured de-duplication: the old page could show one tool four times
 * (popular-task chip, most-used rail, Featured flagship block, domain
 * section — plus New rail and Index preview). Now: popular tasks link to
 * filtered views, the Featured/New/Index-preview blocks are gone, and the
 * default domain sections exclude the most-used slugs. Filtered, searched
 * or explicitly sorted (Newest / A–Z) results are always one complete
 * flat list — only the true default view is grouped by domain. No debug
 * tallies or inventory counts in UI (U2 T4).
 *
 * Gate unchanged: every routed tool is listed and linked; indexing is
 * controlled per tool page, not on this hub.
 */

import { useEffect, useMemo, useRef } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  LayoutGrid,
  List,
  Search,
  Wrench,
  X,
} from 'lucide-react';

import { SITE_CONFIG } from '@/lib/seoConfig';
import SponsorPlacement from '@/components/SponsorPlacement';
import SupportButton from '@/components/Support/SupportButton';
import DarkNewsletterBlock from '@/components/hybrid/DarkNewsletterBlock';
import FilterRail, { ActiveFilterChips } from '@/components/hybrid/FilterRail';
import {
  parseListParam,
  toggleValue,
  matchesFacets,
  buildFilterParams,
  visibleOptions,
  searchItems,
  excludeSlugs,
  TOOL_SORTERS,
  isGroupedDefaultView,
} from '@/lib/filterState';
import {
  TOOL_CATEGORIES,
  TOOL_DOMAINS,
  TOOL_STAGES,
  LEGACY_CATEGORY_TO_DOMAIN,
  STACKPILE_LINK,
  getDomainLabel,
  getToolsHubFaqs,
  routedTools,
  toolHref,
} from '@/data/toolsCatalog';
import { getToolFacets, TOOL_FACET_VOCAB, toolFacetLabel } from '@/data/toolFacets';
import { TOOL_ICONS } from '@/data/toolIcons';
import { hubCrossLinks } from '@/data/hubCrossLinks';
import { examplesForTool } from '@/data/toolArticleLinks';
import { hubVisual } from '@/lib/hubVisuals';

// Pairing sublabels for the audit-mapped cheat-sheet cards below
// (all 7 allowlisted sheets; titles/hrefs come from the audit map).
const TOOL_PAIRINGS = {
  '/cheatsheets/snowflake-sql/': 'SQL Playground + Cost Calculator',
  '/cheatsheets/sql-window-functions/': 'Browser SQL Playground',
  '/cheatsheets/dbt-commands/': 'Warehouse Comparison + SQL Playground',
  '/cheatsheets/airflow-essentials/': 'Cron Expression Builder',
  '/cheatsheets/databricks/': 'Databricks Cost Calculator',
  '/cheatsheets/python-for-data-engineers/': 'JWT Decoder + CSV → SQL',
  '/cheatsheets/data-modeling/': 'Star Schema + SCD Type 2 Generators',
};

const SECTION_CARD_LIMIT = 6;
const INDEX_PAGE_SIZE = 25;
const NEW_TOOL_WINDOW_DAYS = 60;
const FACET_IDS = ['domain', 'platform', 'purpose', 'in', 'out', 'stage'];

// Popular tasks link to filtered hub views, not to individual tools —
// the most-used rail is the only surface that names featured tools.
const POPULAR_TASKS = [
  { label: 'Estimate Snowflake cost', params: { platform: 'snowflake', purpose: 'estimate-cost' } },
  { label: 'Size Kafka partitions', params: { platform: 'kafka', purpose: 'size-plan' } },
  { label: 'Build a cron schedule', params: { q: 'cron' } },
  { label: 'CSV → SQL', params: { in: 'paste-csv', out: 'sql' } },
  { label: 'dbt schema YAML', params: { platform: 'dbt', out: 'yaml-config' } },
];

const CARD_CLASS = 'hub-card group';

function isNewTool(tool, now = Date.now()) {
  if (!tool.addedAt) return false;
  const added = Date.parse(tool.addedAt);
  return Number.isFinite(added) && now - added <= NEW_TOOL_WINDOW_DAYS * 86400000 && added <= now;
}

function formatToolDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}

// Day-level date for newest-mode cards: month-year alone cannot show
// the ordering when a whole batch landed in the same month.
function formatToolDayDate(value) {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Sorters live in filterState (pure) so the build guard can prove
// newest ordering without rendering. See verifyToolsHubNewest.mjs.
const SORTERS = TOOL_SORTERS;

const FACET_GETTERS = {
  domain: (tool) => [getToolFacets(tool).domain].filter(Boolean),
  platform: (tool) => getToolFacets(tool).platforms,
  purpose: (tool) => [getToolFacets(tool).purpose].filter(Boolean),
  in: (tool) => getToolFacets(tool).inputTypes,
  out: (tool) => getToolFacets(tool).outputTypes,
  stage: (tool) => tool.stages || [],
};

function searchFields(tool) {
  const facets = getToolFacets(tool);
  const corpus = [
    tool.title,
    tool.tagline,
    tool.description,
    tool.primaryFor,
    getDomainLabel(tool),
    ...(tool.keywords || []),
    ...(tool.taskKeywords || []),
    ...facets.platforms.map(toolFacetLabel),
    toolFacetLabel(facets.purpose),
    ...facets.inputTypes.map(toolFacetLabel),
    ...facets.outputTypes.map(toolFacetLabel),
  ]
    .join(' ')
    .toLowerCase();
  return {
    title: tool.title,
    phrases: [...(tool.taskKeywords || []), ...(tool.keywords || [])],
    corpus,
  };
}

function ToolBadge({ tool }) {
  if (isNewTool(tool)) {
    return (
      <span className="rounded-full border border-rust-500 bg-rust-500 px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-[#FFFFFF]">
        New
      </span>
    );
  }
  if (tool.popularityRank && tool.popularityRank <= 5) {
    return (
      <span className="rounded-full border border-rust-100 bg-rust-50 px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-rust-600">
        Most useful
      </span>
    );
  }
  return null;
}

function inputOutputLine(tool) {
  const facets = getToolFacets(tool);
  const inputs = facets.inputTypes.map(toolFacetLabel).join(' / ');
  const outputs = facets.outputTypes.map(toolFacetLabel).join(' / ');
  return inputs && outputs ? `${inputs} → ${outputs}` : '';
}

function ToolCard({ tool, showAddedDate = false }) {
  const Icon = TOOL_ICONS[tool.icon] || Wrench;
  const facets = getToolFacets(tool);
  const platformChips = facets.platforms.slice(0, 2);
  const extraPlatforms = facets.platforms.length - platformChips.length;
  const io = inputOutputLine(tool);
  // U2 T4 preview strip: top tools (editorial popularityRank) show the
  // real worked example that is prefilled when the tool opens.
  const preview = tool.popularityRank ? examplesForTool(tool.slug)[0] : null;
  return (
    <Link to={toolHref(tool)} className={CARD_CLASS} data-magnetic>
      <div className="hub-tile" style={{ '--hub-accent': hubVisual('tool', facets.domain).accent, '--hub-tint': hubVisual('tool', facets.domain).tint }} aria-hidden="true">
        <Icon aria-hidden="true" />
        <span className="hub-bars"><i /><i /><i /></span>
        <span className="absolute right-3 top-3"><ToolBadge tool={tool} /></span>
      </div>
      <h3 className="font-serif text-[1.3rem] font-semibold leading-snug text-ink transition-colors [overflow-wrap:anywhere] group-hover:text-rust-600 lg:text-[23px]">
        {tool.title}
      </h3>
      <p className="mt-1.5 text-sm font-medium text-rust-600 [overflow-wrap:anywhere]">{tool.tagline}</p>
      {io && (
        <p className="u2-tool-io mt-2.5">
          <span className="u2-tool-io-k">I have</span>
          <b>{facets.inputTypes.map(toolFacetLabel).join(' / ')}</b>
          <span className="u2-tool-io-arrow" aria-hidden="true">→</span>
          <span className="u2-tool-io-k">I want</span>
          <b>{facets.outputTypes.map(toolFacetLabel).join(' / ')}</b>
        </p>
      )}
      <p className="hub-card-desc mt-2 text-sm leading-relaxed text-ink-muted [overflow-wrap:anywhere] lg:text-[16px]">
        {tool.description}
      </p>
      {preview && (
        <p className="u2-tool-preview mt-3">
          <span className="u2-tool-preview-k">Worked example inside</span>
          {preview.label}
          {preview.blurb && <span className="u2-tool-preview-io"> — {preview.blurb}</span>}
        </p>
      )}
      {tool.primaryFor && (
        <p className="mt-2 text-[13px] leading-relaxed text-ink-faint [overflow-wrap:anywhere]">
          Best for: {tool.primaryFor}
        </p>
      )}
      <div className="mt-auto pt-5">
        <div className="border-t border-paper-400 pt-4">
          <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-ink-faint">
            <span className="font-semibold text-ink-body">{getDomainLabel(tool)}</span>
            {showAddedDate && tool.addedAt && (
              <span className="whitespace-nowrap">Added {formatToolDayDate(tool.addedAt)}</span>
            )}
            {platformChips.map((platform) => (
              <span
                key={platform}
                className="rounded-full border border-paper-500 bg-paper-300 px-2 py-0.5 text-[11.5px] font-semibold text-ink-muted"
              >
                {toolFacetLabel(platform)}
              </span>
            ))}
            {extraPlatforms > 0 && <span>+{extraPlatforms}</span>}
            {facets.fileDrop && (
              <span className="rounded-full border border-paper-500 bg-paper-300 px-2 py-0.5 text-[11.5px] font-semibold text-ink-muted">
                File drop
              </span>
            )}
            <ArrowRight
              className="ml-auto h-4 w-4 text-rust-600 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
    </Link>
  );
}

function IndexTable({ tools, limit, onLoadAll }) {
  const rows = limit ? tools.slice(0, limit) : tools;
  return (
    <div className="overflow-hidden rounded-[18px] border border-paper-500 bg-paper-50">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-paper-500 bg-paper-300 text-left">
            {['Tool', 'Domain', 'Platform', 'Input → Output', 'Updated'].map((heading) => (
              <th
                key={heading}
                scope="col"
                className={`px-5 py-3.5 text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-ink-faint ${
                  heading === 'Tool' ? '' : 'hidden md:table-cell'
                }`}
              >
                {heading}
              </th>
            ))}
            <th scope="col" className="px-5 py-3.5">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((tool) => {
            const facets = getToolFacets(tool);
            return (
              <tr key={tool.slug} className="border-b border-paper-400 last:border-b-0 hover:bg-paper-100">
                <td className="px-5 py-4 align-top">
                  <Link to={toolHref(tool)} className="font-serif text-base font-semibold text-ink [overflow-wrap:anywhere] hover:text-rust-600">
                    {tool.title}
                  </Link>
                  <span className="mt-0.5 block text-[13.5px] leading-relaxed text-ink-muted [overflow-wrap:anywhere]">
                    {tool.tagline}
                  </span>
                  <span className="mt-1 block text-[12.5px] text-ink-faint md:hidden">
                    {getDomainLabel(tool)} · {inputOutputLine(tool)}
                  </span>
                </td>
                <td className="hidden px-5 py-4 align-top text-[13.5px] font-semibold text-ink-body [overflow-wrap:anywhere] md:table-cell">
                  {getDomainLabel(tool)}
                </td>
                <td className="hidden px-5 py-4 align-top text-[13.5px] text-ink-muted [overflow-wrap:anywhere] md:table-cell">
                  {facets.platforms.map(toolFacetLabel).join(', ')}
                </td>
                <td className="hidden px-5 py-4 align-top text-[13.5px] text-ink-muted [overflow-wrap:anywhere] md:table-cell">
                  {inputOutputLine(tool)}
                </td>
                <td className="hidden whitespace-nowrap px-5 py-4 align-top text-[13px] text-ink-faint md:table-cell">
                  {formatToolDate(tool.updatedAt || tool.addedAt)}
                </td>
                <td className="whitespace-nowrap px-5 py-4 text-right align-top">
                  <Link to={toolHref(tool)} className="text-sm font-bold text-rust-600 hover:underline">
                    Open →
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {tools.length > rows.length && (
        <div className="flex flex-wrap items-center gap-4 border-t border-paper-500 bg-paper-300 px-5 py-4 text-[13.5px] text-ink-muted">
          <span>More tools match — narrow with the filters, or load the rest.</span>
          <button
            type="button"
            onClick={onLoadAll}
            className="ml-auto rounded-[11px] bg-[#1B1A17] px-5 py-2.5 text-sm font-bold text-[#FAF8F4] transition-opacity hover:opacity-85"
          >
            Load all
          </button>
        </div>
      )}
    </div>
  );
}

export default function ToolsHubPage() {
  const FAQS = getToolsHubFaqs();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const searchRef = useRef(null);
  const resultsRef = useRef(null);

  // Stage tiles / "See what's new" must visibly land on the results:
  // changing only the query string left the filtered list below the
  // fold, so the controls read as dead (owner report 24 Dec 2026).
  const scrollToResults = () => {
    const el = resultsRef.current;
    if (!el) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };
  // Direct/shared load of /tools/?stage=…#tools-results lands on results.
  useEffect(() => {
    if (location.hash === '#tools-results') {
      const id = requestAnimationFrame(() => scrollToResults());
      return () => cancelAnimationFrame(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.hash]);

  const baseTools = useMemo(() => routedTools(), []);

  // Facet config derives from the visible set (all routed tools here).
  const facets = useMemo(
    () => [
      {
        id: 'domain',
        label: 'Domain',
        options: visibleOptions(
          TOOL_DOMAINS.map((d) => ({ value: d.id, label: d.shortLabel })),
          baseTools,
          FACET_GETTERS.domain
        ),
      },
      {
        id: 'platform',
        label: 'Platform',
        options: visibleOptions(TOOL_FACET_VOCAB.platform, baseTools, FACET_GETTERS.platform),
      },
      {
        id: 'purpose',
        label: 'I want to…',
        options: visibleOptions(TOOL_FACET_VOCAB.purpose, baseTools, FACET_GETTERS.purpose),
      },
      {
        id: 'in',
        label: 'I have…',
        options: visibleOptions(TOOL_FACET_VOCAB.input, baseTools, FACET_GETTERS.in),
      },
      {
        id: 'out',
        label: 'I want…',
        options: visibleOptions(TOOL_FACET_VOCAB.output, baseTools, FACET_GETTERS.out),
      },
      {
        id: 'stage',
        label: 'Pipeline stage',
        defaultOpen: false,
        options: visibleOptions(
          TOOL_STAGES.map((s) => ({ value: s.id, label: s.label })),
          baseTools,
          FACET_GETTERS.stage
        ),
      },
    ],
    [baseTools]
  );

  // URL state. Legacy ?cat= (domain or old category) and ?stack= (stage)
  // are read once and rewritten to the new params on the next change.
  const selected = useMemo(() => {
    const allowed = Object.fromEntries(
      facets.map((f) => [f.id, new Set(f.options.map((o) => o.value))])
    );
    const next = Object.fromEntries(
      FACET_IDS.map((id) => [id, parseListParam(params, id, allowed[id])])
    );
    if (next.domain.length === 0 && params.get('cat')) {
      const rawCat = params.get('cat');
      const domain = TOOL_DOMAINS.some((d) => d.id === rawCat)
        ? rawCat
        : TOOL_CATEGORIES.some((c) => c.id === rawCat)
          ? LEGACY_CATEGORY_TO_DOMAIN[rawCat]
          : '';
      if (domain && domain !== 'all') next.domain = [domain];
    }
    if (next.stage.length === 0 && params.get('stack')) {
      next.stage = parseListParam(params, 'stack', allowed.stage);
    }
    return next;
  }, [params, facets]);

  const query = params.get('q') || '';
  const sort = SORTERS[params.get('sort')] ? params.get('sort') : 'useful';
  const view = params.get('view') === 'index' ? 'index' : 'cards';
  const indexLimit = params.get('all') === '1' ? null : INDEX_PAGE_SIZE;

  const updateParams = (nextSelected, extra = {}) => {
    const next = buildFilterParams(params, nextSelected, {
      q: query,
      sort: sort === 'useful' ? '' : sort,
      view: view === 'cards' ? '' : view,
      ...extra,
    });
    next.delete('cat');
    next.delete('stack');
    setParams(next, { replace: true });
  };
  const onToggle = (facetId, value) =>
    updateParams(
      { ...selected, [facetId]: toggleValue(selected[facetId], value) },
      { all: '' }
    );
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
  // Chip labels carry their facet ("Input: SQL" vs "Output: SQL") — the
  // same value label exists under several facets, so bare labels read as
  // duplicate chips and removing one was a guess.
  const CHIP_FACET_PREFIX = {
    domain: 'Domain', platform: 'Platform', purpose: 'Purpose',
    in: 'Input', out: 'Output', stage: 'Stage',
  };
  const railChips = facets.flatMap((facet) =>
    (selected[facet.id] || []).map((value) => ({
      key: `${facet.id}-${value}`,
      label: `${CHIP_FACET_PREFIX[facet.id] || facet.label}: ${
        facet.options.find((o) => o.value === value)?.label || value
      }`,
      onRemove: () => onToggle(facet.id, value),
    }))
  );
  const setQuery = (value) => updateParams(selected, { q: value, all: '' });
  const setSort = (value) =>
    updateParams(selected, { sort: value === 'useful' ? '' : value, all: '' });
  const setView = (value) =>
    updateParams(selected, { view: value === 'cards' ? '' : value, all: '' });
  const setDomainOnly = (domainId) =>
    updateParams({ ...selected, domain: [domainId] }, { all: '' });

  // No local ⌘K / Ctrl-K handler: the global search palette (Header)
  // owns that chord everywhere, including this hub.

  // Grouped domain sections are only the true default view. An
  // explicit sort (Newest / A–Z) renders one complete flat list in
  // that order across all domains (owner, 24 Dec 2026).
  const isDefaultView = isGroupedDefaultView({ selected, query, sort });

  const visibleTools = useMemo(() => {
    const matched = baseTools.filter((tool) => matchesFacets(tool, selected, FACET_GETTERS));
    if (query.trim()) {
      // Relevance order while searching; explicit A–Z/Newest still wins.
      const ranked = searchItems(matched, query, searchFields);
      return sort === 'useful' ? ranked : [...ranked].sort(SORTERS[sort]);
    }
    return [...matched].sort(SORTERS[sort]);
  }, [baseTools, selected, query, sort]);

  // The one featured surface.
  const mostUsed = useMemo(
    () =>
      baseTools
        .filter((tool) => tool.popularityRank)
        .sort((a, b) => a.popularityRank - b.popularityRank)
        .slice(0, 5),
    [baseTools]
  );
  const mostUsedSlugs = useMemo(() => new Set(mostUsed.map((t) => t.slug)), [mostUsed]);
  // While searching (or when nothing matches) the most-used rail is noise
  // competing with the results the user asked for — hide it and let the
  // hero search take the full width.
  const showMostUsed = !query.trim() && visibleTools.length > 0;

  // Default view: domain sections, most-used tools excluded (they are in
  // the rail above), capped with a View-all that sets the domain facet.
  const sections = useMemo(() => {
    if (!isDefaultView) return [];
    const rest = excludeSlugs(visibleTools, mostUsedSlugs);
    return TOOL_DOMAINS.map((domain) => ({
      domain,
      tools: rest.filter((tool) => getToolFacets(tool).domain === domain.id),
    })).filter((group) => group.tools.length > 0);
  }, [isDefaultView, visibleTools, mostUsedSlugs]);

  const pageTitle = 'Free Data Engineering Calculators & Tools 2026';
  const pageDescription =
    'Free calculators and utilities for data engineers: Snowflake, Databricks, BigQuery and S3 cost, Kafka, Spark and Parquet sizing, SQL playground, regex, cron and format tools. No login, runs in your browser.';
  // Canonical is always the bare hub (slash form, matching the SSG shell):
  // ?cat= / ?stack= filter variants keep working for users but canonicalise
  // here, so parameter URLs never compete as duplicate indexable pages.
  const canonicalUrl = `${SITE_CONFIG.url}/tools/`;

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_CONFIG.url },
      { '@type': 'ListItem', position: 2, name: 'Tools', item: canonicalUrl },
    ],
  };
  const itemListSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Free Data Engineering Tools and Calculators',
    description: pageDescription,
    url: canonicalUrl,
    numberOfItems: baseTools.length,
    itemListElement: baseTools.map((tool, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: tool.title,
      url: `${SITE_CONFIG.url}/tools/${tool.slug}`,
      description: tool.description,
    })),
  };
  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Data Engineering Tools & Calculators',
    description: pageDescription,
    url: canonicalUrl,
    publisher: { '@type': 'Organization', name: SITE_CONFIG.name, url: SITE_CONFIG.url },
  };
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <meta
          name="keywords"
          content="snowflake cost calculator, databricks cost calculator, bigquery pricing calculator, s3 cost calculator, parquet size estimator, kafka partition calculator, spark executor calculator, dbt cloud cost estimator, cloud data warehouse comparison, sql playground, regex tester, cron expression builder, cron converter, sql dialect translator, jwt decoder, free data engineering tools"
        />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(itemListSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(collectionSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>

      <div className="hub-cream min-h-screen">
        <div className="border-b border-paper-500">
          <div className="mx-auto deh-frame px-4 py-3 sm:px-6">
            <nav className="flex items-center gap-2 text-sm" aria-label="Breadcrumb">
              <Link to="/" className="text-ink-muted transition-colors hover:text-ink">
                Home
              </Link>
              <ChevronRight className="h-4 w-4 text-ink-faint" aria-hidden="true" />
              <span className="font-semibold text-rust-600">Tools</span>
            </nav>
          </div>
        </div>

        {/* Hero: task-first search left, the one featured surface (most-used
            rail) right. No inventory counts (U2 T4). */}
        <div className="mx-auto deh-frame px-4 py-8 sm:px-6 sm:py-14">
          <div className={`grid items-start gap-10 lg:gap-14 ${showMostUsed ? 'lg:grid-cols-[1.55fr_1fr]' : 'lg:grid-cols-1'}`}>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">
                Tools · Free · No signup
              </p>
              <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.05] text-ink sm:text-5xl lg:text-[3.75rem]">
                Small tools for <em className="text-rust-500">expensive problems.</em>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
                Calculators and utilities for working data engineers — estimate cloud costs, size
                Kafka, Spark and Parquet workloads, and run everyday SQL, dbt, cron and format
                jobs. Every tool runs in your browser; nothing is uploaded.
              </p>

              <div className="hub-stats" aria-label="Tools at a glance">
                <div className="hub-stat"><b>{baseTools.length}</b><span>tools</span></div>
                <div className="hub-stat"><b>{TOOL_DOMAINS.length}</b><span>shelves</span></div>
                <div className="hub-stat"><b>0</b><span>signups required</span></div>
              </div>
              <div className="hub-chips" role="group" aria-label="Tool shelves">
                <button type="button" className="hub-shelf-chip" aria-pressed={!selected.domain?.length} onClick={clearFilters}>All tools · {baseTools.length}</button>
                {TOOL_DOMAINS.map((d) => (
                  <button key={d.id} type="button" className="hub-shelf-chip" aria-pressed={selected.domain?.includes(d.id)} onClick={() => setDomainOnly(d.id)}>
                    <span aria-hidden="true">{hubVisual('tool', d.id).glyph}</span> {d.shortLabel || d.label}
                  </button>
                ))}
              </div>
              <div className="relative mt-8 max-w-xl">
                <Search
                  className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-rust-500"
                  aria-hidden="true"
                />
                <label htmlFor="tools-search" className="sr-only">
                  Search tools by task
                </label>
                <input
                  ref={searchRef}
                  id="tools-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="What are you trying to calculate?"
                  autoComplete="off"
                  className="w-full rounded-2xl border-[1.5px] border-paper-600 bg-paper-50 py-4 pl-12 pr-11 text-base text-ink shadow-[0_14px_34px_rgba(80,55,20,0.10)] placeholder:text-ink-faint focus:border-rust-400 focus:outline-none focus:ring-2 focus:ring-rust-500/30 sm:pr-20 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-paper-300 hover:text-ink"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 text-[13.5px] text-ink-muted">
                <span>Popular tasks:</span>
                {POPULAR_TASKS.map((task) => (
                  <Link
                    key={task.label}
                    to={`/tools/?${new URLSearchParams(task.params).toString()}#tools-results`}
                    onClick={(e) => {
                      e.preventDefault();
                      setParams(new URLSearchParams(task.params), { replace: false });
                      requestAnimationFrame(scrollToResults);
                    }}
                    className="inline-flex min-h-11 items-center rounded-full border border-paper-600 bg-paper-50 px-3.5 py-1.5 font-semibold text-ink-body transition-colors hover:border-rust-500 hover:text-rust-600"
                  >
                    {task.label}
                  </Link>
                ))}
              </div>

              <p className="mt-8 max-w-xl border-t border-paper-500 pt-5 text-sm leading-relaxed text-ink-muted">
                Filter by domain, platform, purpose, or what you have and what you need —
                paste CSV in, get SQL out. 100% in your browser, no signups, ever.
                New to a concept behind a tool? Start from the{' '}
                <Link to="/concepts" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-700">
                  Concepts atlas
                </Link>{' '}
                and come back with the mechanism clear.
              </p>
            </motion.div>

            {showMostUsed && (
            <aside
              className="rounded-[18px] border border-paper-500 bg-paper-50 p-6 shadow-[0_10px_30px_rgba(80,55,20,0.06)]"
              aria-label="Most used tools"
            >
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">
                Most used
              </p>
              <h2 className="mt-2 font-serif text-xl font-semibold text-ink">
                Start where everyone else did
              </h2>
              <ol className="mt-2">
                {mostUsed.map((tool, idx) => (
                  <li key={tool.slug} className="border-b border-paper-400 last:border-b-0">
                    <Link to={toolHref(tool)} className="group flex items-baseline gap-3.5 py-3.5">
                      <span className="w-5 shrink-0 font-serif text-[17px] italic text-rust-500">
                        {idx + 1}
                      </span>
                      <span className="min-w-0">
                        <b className="block text-[15px] font-semibold text-ink [overflow-wrap:anywhere] group-hover:text-rust-600">
                          {tool.title}
                        </b>
                        <span className="block text-[13px] leading-relaxed text-ink-muted [overflow-wrap:anywhere]">
                          {tool.tagline}
                        </span>
                        <span className="mt-0.5 block text-[12.5px] font-semibold text-rust-600 [overflow-wrap:anywhere]">
                          {inputOutputLine(tool)}
                        </span>
                        {examplesForTool(tool.slug)[0] && (
                          <span className="mt-0.5 block text-[12.5px] text-ink-faint [overflow-wrap:anywhere]">
                            Example inside: {examplesForTool(tool.slug)[0].label}
                          </span>
                        )}
                      </span>
                      <ArrowRight
                        className="ml-auto h-4 w-4 shrink-0 self-center text-rust-500 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ol>
              <p className="mt-3 border-t border-paper-500 pt-3.5 text-[13px] text-ink-muted">
                New tools land weekly.{' '}
                <Link
                  to="/tools/?sort=newest#tools-results"
                  onClick={(e) => {
                    e.preventDefault();
                    setParams(new URLSearchParams({ sort: 'newest' }), { replace: false });
                    requestAnimationFrame(scrollToResults);
                  }}
                  className="inline-flex min-h-11 items-center font-bold text-rust-600 hover:underline"
                >
                  See what’s new ↓
                </Link>
              </p>
            </aside>
            )}
          </div>
        </div>

        {/* Pipeline spine promoted under the hero (U2 T4): where a tool
            sits in the stack, before the catalogue wall. */}
        {!query.trim() && (
        <div className="mx-auto deh-frame px-4 sm:px-6">
          {/* How the tools connect: stage tiles link to filtered views
              instead of re-listing tool names. */}
          <section className="pb-12" aria-label="How the tools connect">
            <div className="rounded-2xl border border-paper-500 bg-paper-50 p-6 sm:p-8">
              <h2 className="font-serif text-2xl font-semibold text-ink">How the tools connect</h2>
              <p className="mb-6 mt-2 max-w-3xl leading-relaxed text-ink-muted">
                Tools follow the path data takes through a stack. Each tool page also lists what
                usually comes before it and what uses its output, so one estimate can feed the next.
              </p>
              <ol className="grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-5">
                {TOOL_STAGES.map((stage, i) => (
                  <li key={stage.id}>
                    <Link
                      to={`/tools/?stage=${stage.id}#tools-results`}
                      onClick={(e) => {
                        e.preventDefault();
                        setParams(new URLSearchParams({ stage: stage.id }), { replace: false });
                        requestAnimationFrame(scrollToResults);
                      }}
                      aria-label={`Browse ${stage.label} stage tools`}
                      className="group block h-full min-h-11 rounded-xl border border-paper-500 bg-paper p-4 transition-colors hover:border-rust-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500"
                    >
                      <span className="font-mono text-xs font-semibold text-rust-600">
                        {i + 1}. {stage.label}
                      </span>
                      <span className="mt-1 block text-[12.5px] text-ink-faint">{stage.hint}</span>
                      <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-rust-600">
                        Browse stage
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          </section>

        </div>

        )}
        {/* Filter rail + results. Articles stays first above the rail. */}
        <div id="tools-results" ref={resultsRef} className="mx-auto deh-frame scroll-mt-24 px-4 sm:px-6">
          <div className="grid gap-6">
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
                variant="panel"
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <ActiveFilterChips chips={railChips} onClearAll={clearFilters} />
                <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:ml-auto sm:w-auto sm:flex-nowrap sm:gap-2.5">
                  <div
                    className="flex min-w-0 flex-1 basis-[240px] rounded-full border border-paper-500 bg-paper-300 p-[3px] text-[13px] font-semibold text-ink-muted sm:flex-none sm:basis-auto"
                    role="group"
                    aria-label="Sort tools"
                  >
                    {[
                      ['useful', 'Most useful'],
                      ['newest', 'Newest'],
                      ['az', 'A–Z'],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSort(id)}
                        aria-pressed={sort === id}
                        className={`min-w-0 flex-1 whitespace-nowrap rounded-full px-2.5 py-1.5 transition-colors sm:flex-none sm:px-3.5 ${
                          sort === id
                            ? 'bg-paper-50 text-ink shadow-[0_1px_4px_rgba(80,55,20,0.14)]'
                            : 'hover:text-ink'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div
                    className="ml-auto flex shrink-0 rounded-full border border-paper-500 bg-paper-300 p-[3px] text-[13px] font-semibold text-ink-muted sm:ml-0"
                    role="group"
                    aria-label="View mode"
                  >
                    <button
                      type="button"
                      onClick={() => setView('cards')}
                      aria-pressed={view === 'cards'}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 transition-colors sm:px-3.5 ${
                        view === 'cards'
                          ? 'bg-paper-50 text-ink shadow-[0_1px_4px_rgba(80,55,20,0.14)]'
                          : 'hover:text-ink'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" /> Cards
                    </button>
                    <button
                      type="button"
                      onClick={() => setView('index')}
                      aria-pressed={view === 'index'}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 transition-colors sm:px-3.5 ${
                        view === 'index'
                          ? 'bg-paper-50 text-ink shadow-[0_1px_4px_rgba(80,55,20,0.14)]'
                          : 'hover:text-ink'
                      }`}
                    >
                      <List className="h-3.5 w-3.5" aria-hidden="true" /> Index
                    </button>
                  </div>
                </div>
              </div>

              {!isDefaultView && (
                <p className="pt-4 text-sm font-medium text-ink-muted" role="status" aria-live="polite">
                  {visibleTools.length === 0
                    ? 'No tools match'
                    : `${visibleTools.length} tool${visibleTools.length === 1 ? '' : 's'} match${visibleTools.length === 1 ? 'es' : ''}`}
                  {query.trim() ? <> for “{query.trim()}”</> : null}
                  {railChips.length > 0 ? ' — remove a filter chip above to widen the list.' : ''}
                </p>
              )}

              {view === 'index' ? (
                <section className="pt-6" aria-label="Tool index">
                  {visibleTools.length > 0 ? (
                    <IndexTable
                      tools={visibleTools}
                      limit={indexLimit}
                      onLoadAll={() => updateParams(selected, { all: '1' })}
                    />
                  ) : (
                    <EmptyState onClear={clearFilters} />
                  )}
                </section>
              ) : isDefaultView ? (
                sections.map(({ domain, tools }) => (
                  <section key={domain.id} className="pt-10 first:pt-6" aria-label={`${domain.label} tools`}>
                    <div className="mb-5 flex flex-wrap items-end gap-4">
                      <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">
                          Domain
                        </p>
                        <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">
                          {domain.shortLabel}
                        </h2>
                        <p className="mt-1.5 max-w-xl text-[15px] text-ink-muted">{domain.blurb}</p>
                      </div>
                      {tools.length > SECTION_CARD_LIMIT && (
                        <button
                          type="button"
                          onClick={() => {
                            setDomainOnly(domain.id);
                            requestAnimationFrame(scrollToResults);
                          }}
                          aria-label={`Show all ${domain.shortLabel} tools (filters the list to this domain; undo with the Domain filter chip)`}
                          className="ml-auto min-h-11 pb-1 text-left text-sm font-bold text-rust-600 hover:underline sm:text-right"
                        >
                          Show all {domain.shortLabel} tools →
                          <span className="block text-[12.5px] font-medium text-ink-faint">
                            Filters to this domain — undo via the Domain chip
                          </span>
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 xl:gap-6">
                      {tools.slice(0, SECTION_CARD_LIMIT).map((tool) => (
                        <ToolCard key={tool.slug} tool={tool} />
                      ))}
                    </div>
                  </section>
                ))
              ) : (
                <section
                  className="pt-6"
                  aria-label={sort === 'newest' ? 'Newest tools first' : 'Matching tools'}
                >
                  {sort !== 'useful' && visibleTools.length > 0 && (
                    <div className="mb-5">
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">
                        Sort
                      </p>
                      <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">
                        {sort === 'newest' ? 'Newest first' : 'A–Z'}
                      </h2>
                      {sort === 'newest' && (
                        <p className="mt-1.5 max-w-xl text-[15px] text-ink-muted">
                          Every tool in one list, most recently added first — across all domains.
                        </p>
                      )}
                    </div>
                  )}
                  {visibleTools.length > 0 ? (
                    sort === 'newest' &&
                    visibleTools.some((tool) => tool.addedAt) &&
                    visibleTools.some((tool) => !tool.addedAt) ? (
                      <>
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 xl:gap-6">
                          {visibleTools
                            .filter((tool) => tool.addedAt)
                            .map((tool) => (
                              <ToolCard key={tool.slug} tool={tool} showAddedDate />
                            ))}
                        </div>
                        {/* Undated originals sort last honestly — no
                            invented dates; label the tail instead. */}
                        <h3 className="mb-5 mt-12 font-serif text-2xl font-semibold text-ink">
                          Earlier tools
                        </h3>
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 xl:gap-6">
                          {visibleTools
                            .filter((tool) => !tool.addedAt)
                            .map((tool) => (
                              <ToolCard key={tool.slug} tool={tool} showAddedDate />
                            ))}
                        </div>
                      </>
                    ) : (
                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 xl:gap-6">
                        {visibleTools.map((tool) => (
                          <ToolCard key={tool.slug} tool={tool} showAddedDate={sort === 'newest'} />
                        ))}
                      </div>
                    )
                  ) : (
                    <EmptyState onClear={clearFilters} />
                  )}
                </section>
              )}
            </div>
          </div>

          {/* Paid Tools Hub listings, labelled — below the listing so
              filtering is reachable before any sponsor surface. */}
          <SponsorPlacement
            placementFilter="directory"
            showAll
            category="tools"
            slug="tools"
            className="mb-0 mt-14"
          />

          {/* DE agent skills cross-link (W3, 27 Dec 2026): sits directly
              above the existing generic Stackpile card so the two read as
              one family — skills for agents first, generic file tools
              second. Same dashed-card language, rust border to tell them
              apart. Honest copy: SKILL.md files to copy into an agent;
              no tested-install claim for any specific agent. */}
          <section
            className="mt-12 flex flex-col gap-5 rounded-[20px] border-[1.5px] border-dashed border-rust-300 bg-paper-50 p-7 sm:p-8 lg:flex-row lg:items-center lg:gap-8"
            aria-label="DE agent skills on Stackpile"
          >
            <div className="font-serif text-2xl font-bold text-ink">
              Stack<span className="text-rust-500">pile</span>
              <span className="mt-1 block font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-rust-500">Agent skills</span>
            </div>
            <div>
              <h2 className="font-serif text-[23px] font-semibold text-ink">Prefer your agent to run it? 60 DE skills</h2>
              <p className="mt-1.5 max-w-xl text-[14.5px] leading-relaxed text-ink-muted">
                Data-engineering workflows as installable SKILL.md files — copy one into
                your agent instead of running each step by hand.
              </p>
            </div>
            <a
              href="https://stackpile.dev/skills"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-xl border-[1.5px] border-ink bg-paper-50 px-5 py-3 text-[15px] font-bold text-ink transition-colors hover:border-rust-500 hover:text-rust-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500 lg:ml-auto lg:self-center"
            >
              Browse DE agent skills
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </section>

          <section
            className="mt-12 flex flex-col gap-5 rounded-[20px] border-[1.5px] border-dashed border-paper-600 bg-paper-50 p-7 sm:p-8 lg:flex-row lg:items-center lg:gap-8"
            aria-label="Stackpile"
          >
            <div className="font-serif text-2xl font-bold text-ink">
              Stack<span className="text-rust-500">pile</span>
            </div>
            <div>
              <h2 className="font-serif text-[23px] font-semibold text-ink">{STACKPILE_LINK.heading}</h2>
              <p className="mt-1.5 max-w-xl text-[14.5px] leading-relaxed text-ink-muted">
                PDF, image, CSV, JSON and other free on-device tools — files never leave
                your device. {STACKPILE_LINK.attribution}
              </p>
            </div>
            <a
              href={STACKPILE_LINK.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border-[1.5px] border-ink bg-paper-50 px-5 py-3 text-[15px] font-bold text-ink transition-colors hover:border-rust-500 hover:text-rust-600 lg:ml-auto lg:self-center"
            >
              {STACKPILE_LINK.cta}
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </section>

          <div className="flex flex-wrap items-center gap-4 px-1 pt-7 text-[14.5px] text-ink-body">
            <p>
              <b className="font-serif text-[17px] text-ink">Free forever, no signup.</b>{' '}
              If a tool saved you a spreadsheet, that’s the review that matters.
            </p>
            <span className="sm:ml-auto">
              <SupportButton variant="rustPill" source="tools_hub" />
            </span>
          </div>

          <section className="pt-12" aria-label="Related cheat sheets">
            <div className="mb-4 flex items-center gap-2">
              <BookOpen className="h-6 w-6 text-rust-500" aria-hidden="true" />
              <h2 className="font-serif text-2xl font-semibold text-ink">Related cheat sheets</h2>
            </div>
            <p className="mb-6 max-w-3xl leading-relaxed text-ink-muted">
              Tools turn concepts into numbers, but you still need the concepts. Pair each
              calculator with the matching reference cheat sheet — all free.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {hubCrossLinks().toolsHub.map((link) => {
                const sheet = {
                  slug: link.href.replace(/^\/cheatsheets\//, '').replace(/\/$/, ''),
                  title: link.anchor,
                  pair: TOOL_PAIRINGS[link.href] || 'Free tools',
                };
                return (
                <Link
                  key={sheet.slug}
                  to={`/cheatsheets/${sheet.slug}`}
                  className="group rounded-2xl border border-paper-500 bg-paper-50 p-5 transition-all hover:-translate-y-0.5 hover:border-rust-300 hover:shadow-[0_14px_34px_rgba(80,55,20,0.10)]"
                >
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <h3 className="font-serif text-lg font-semibold text-ink group-hover:text-rust-600">
                      {sheet.title}
                    </h3>
                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-ink-faint group-hover:text-rust-500" aria-hidden="true" />
                  </div>
                  <p className="text-xs text-ink-faint">
                    Pairs with: <span className="text-ink-muted">{sheet.pair}</span>
                  </p>
                </Link>
                );
              })}
            </div>
            <div className="mt-6 text-center">
              <Link to="/cheatsheets" className="inline-flex items-center gap-1 text-sm font-semibold text-rust-600 hover:text-rust-700">
                Browse all cheat sheets <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </section>

          <section className="py-12" aria-label="Frequently asked questions">
            <h2 className="mb-6 font-serif text-2xl font-semibold text-ink">Frequently asked questions</h2>
            <div className="space-y-4">
              {FAQS.map((f) => (
                <div key={f.q} className="rounded-2xl border border-paper-500 bg-paper-50 p-5 sm:p-6">
                  <h3 className="mb-2 font-serif text-lg font-semibold text-ink">{f.q}</h3>
                  <p className="text-sm leading-relaxed text-ink-muted">{f.a}</p>
                </div>
              ))}
            </div>
          </section>

          <div className="pb-16">
            <DarkNewsletterBlock
              source="tools_hub"
              title={
                <>
                  One sharp data engineering brief,{' '}
                  <em className="text-rust-300">every Friday.</em>
                </>
              }
              description="8–9 production write-ups reviewed each week — what changed, who should care, and what it costs or breaks. Read in five minutes, use all week."
            />
          </div>
        </div>
      </div>
    </>
  );
}

function EmptyState({ onClear }) {
  return (
    <p className="py-10 text-center text-sm text-ink-muted">
      No tools match this combination.{' '}
      <button type="button" onClick={onClear} className="font-semibold text-rust-600 hover:underline">
        Clear filters
      </button>
    </p>
  );
}
