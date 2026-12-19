// src/pages/ToolsHubPage.jsx
/**
 * Tools Hub v2 — task-first, catalog-driven (Tools Design V2, 19 Dec 2026).
 *
 * Two-column hero (search + popular tasks + stats | most-used rail),
 * sticky domain filter bar with counts + sort + Cards/Index toggle, dark
 * flagship card, domain-grouped sections with View-all, New-on-the-shelf
 * rail, dense Index table, Stackpile cross-link band, coffee strip and
 * the dark Data Stack Weekly block.
 *
 * Scaling contract: everything renders from src/data/toolsCatalog.js.
 * Adding a tool = one catalog entry (see CONTRACT.md); counts, chips,
 * sections, search, most-used and new-rail all derive from it. Built to
 * stay usable from 25 tools today to 50 after T1 and 120 at end of T4:
 * sections cap at 6 cards with View-all, the Index paginates, empty
 * domains (Quality, Lineage until T1) render no chip and no section.
 *
 * Gate behaviour unchanged: every routed tool is listed and linked here;
 * indexing is controlled per tool page, not on this hub. The external
 * certification entry is no longer listed as a tool card (Catalog Plan
 * §1: practice is its own surface) — it stays in search/header/footer.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle,
  ChevronRight,
  LayoutGrid,
  List,
  Loader2,
  Search,
  Star,
  Wrench,
  X,
} from 'lucide-react';

import { SITE_CONFIG } from '@/lib/seoConfig';
import SponsorPlacement from '@/components/SponsorPlacement';
import SupportButton from '@/components/Support/SupportButton';
import { useNewsletter } from '@/hooks/useWordPress';
import { useFormSpamGuard } from '@/hooks/useFormSpamGuard';
import { trackNewsletterSignup } from '@/utils/analytics';
import {
  TOOLS,
  TOOL_CATEGORIES,
  TOOL_DOMAINS,
  TOOL_STAGES,
  TOOL_FLOW,
  LEGACY_CATEGORY_TO_DOMAIN,
  POPULAR_TASKS,
  STACKPILE_LINK,
  filterTools,
  getDomainLabel,
  getToolsHubFaqs,
  routedTools,
  toolHref,
} from '@/data/toolsCatalog';
import { TOOL_ICONS } from '@/data/toolIcons';

const SECTION_CARD_LIMIT = 6;
const INDEX_PAGE_SIZE = 12;
const INDEX_PREVIEW_ROWS = 8;
const NEW_TOOL_WINDOW_DAYS = 60;

const CARD_CLASS =
  'group flex h-full flex-col rounded-[18px] border border-paper-500 bg-paper-50 p-6 shadow-[0_1px_2px_rgba(80,55,20,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-rust-300 hover:shadow-[0_14px_34px_rgba(80,55,20,0.10)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500';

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

function formatToolDay(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date
    .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    .toUpperCase();
}

const SORTERS = {
  popular: (a, b) =>
    (a.popularityRank ?? 999) - (b.popularityRank ?? 999) ||
    Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
    a.title.localeCompare(b.title),
  newest: (a, b) =>
    String(b.addedAt || '').localeCompare(String(a.addedAt || '')) ||
    a.title.localeCompare(b.title),
  az: (a, b) => a.title.localeCompare(b.title),
};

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
        Popular
      </span>
    );
  }
  return null;
}

function ToolCard({ tool }) {
  const Icon = TOOL_ICONS[tool.icon] || Wrench;
  return (
    <Link to={toolHref(tool)} className={CARD_CLASS}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <span className="flex h-[42px] w-[42px] items-center justify-center rounded-[11px] border border-rust-100 bg-rust-50">
          <Icon className="h-[21px] w-[21px] text-rust-500" aria-hidden="true" />
        </span>
        <ToolBadge tool={tool} />
      </div>
      <h3 className="font-serif text-[1.3rem] font-semibold leading-snug text-ink transition-colors group-hover:text-rust-600">
        {tool.title}
      </h3>
      <p className="mt-1.5 text-sm font-medium text-rust-600">{tool.tagline}</p>
      <p className="mt-2 hidden text-sm leading-relaxed text-ink-muted sm:block">
        {tool.description}
      </p>
      <div className="mt-auto pt-5">
        <div className="flex items-center gap-2 border-t border-paper-400 pt-4 text-[12.5px] text-ink-faint">
        <span>{getDomainLabel(tool)}</span>
        <span className="ml-auto inline-flex items-center gap-1 text-sm font-bold text-rust-600 transition-all group-hover:gap-2">
          Open tool
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </span>
        </div>
      </div>
    </Link>
  );
}

/** Dark flagship card with a live-feel worked example from the catalog. */
function FlagshipCard({ tool }) {
  const example = tool.heroExample;
  return (
    <article className="grid gap-8 rounded-[20px] bg-[#1B1A17] p-7 text-[#FAF8F4] sm:p-8 lg:grid-cols-[1.15fr_1fr]">
      <div className="flex flex-col">
        <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.13em] text-rust-300">
          <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          Flagship · {getDomainLabel(tool)}
        </p>
        <h3 className="mt-3 font-serif text-3xl font-semibold leading-tight">{tool.title}</h3>
        <p className="mt-2.5 leading-relaxed text-[#CFC7B8]">{tool.description}</p>
        <Link
          to={toolHref(tool)}
          className="mt-6 inline-flex items-center gap-2 self-start rounded-xl bg-rust-500 px-5 py-3 text-[15px] font-bold text-[#FFFFFF] transition-colors hover:bg-rust-600"
        >
          Open tool <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-7 text-[12.5px] text-[#9A927F]">
          <span>
            <span className="font-bold text-rust-300">★</span> Most used
          </span>
          {tool.updatedAt && <span>Updated {formatToolDate(tool.updatedAt)}</span>}
          <span>~1 min</span>
          <span>Free · no signup</span>
        </p>
      </div>
      {example && (
        <div className="self-center rounded-2xl border border-[#3D382F] bg-[#26231E] p-5 sm:p-6" aria-label="Worked example">
          {(example.rows || []).map((row) => (
            <div
              key={row.label}
              className="flex items-baseline justify-between gap-4 border-b border-dashed border-[#3D382F] py-2 text-[13px] text-[#B8B0A0]"
            >
              <span>{row.label}</span>
              <b className="whitespace-nowrap text-right font-semibold text-[#FAF8F4]">{row.value}</b>
            </div>
          ))}
          <div className="pt-4">
            <span className="text-xs font-extrabold uppercase tracking-[0.1em] text-rust-300">
              {example.totalLabel}
            </span>
            <b className="mt-1 block font-serif text-4xl font-semibold">{example.total}</b>
            {example.totalNote && <small className="text-[13px] text-[#B8B0A0]">{example.totalNote}</small>}
          </div>
        </div>
      )}
    </article>
  );
}

function IndexTable({ tools, limit, onLoadAll, total }) {
  const rows = limit ? tools.slice(0, limit) : tools;
  return (
    <div className="overflow-hidden rounded-[18px] border border-paper-500 bg-paper-50">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-paper-500 bg-paper-300 text-left">
            <th scope="col" className="px-5 py-3.5 text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-ink-faint">
              Tool
            </th>
            <th scope="col" className="hidden px-5 py-3.5 text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-ink-faint md:table-cell">
              Category
            </th>
            <th scope="col" className="hidden px-5 py-3.5 text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-ink-faint md:table-cell">
              Updated
            </th>
            <th scope="col" className="px-5 py-3.5">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((tool) => (
            <tr key={tool.slug} className="border-b border-paper-400 last:border-b-0 hover:bg-paper-100">
              <td className="px-5 py-4 align-top">
                <Link to={toolHref(tool)} className="font-serif text-base font-semibold text-ink hover:text-rust-600">
                  {tool.title}
                </Link>
                <span className="mt-0.5 block text-[13.5px] leading-relaxed text-ink-muted">
                  {tool.tagline}
                </span>
              </td>
              <td className="hidden whitespace-nowrap px-5 py-4 align-top text-[13.5px] font-semibold text-ink-body md:table-cell">
                {getDomainLabel(tool)}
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
          ))}
        </tbody>
      </table>
      {total > rows.length && (
        <div className="flex flex-wrap items-center gap-4 border-t border-paper-500 bg-paper-300 px-5 py-4 text-[13.5px] text-ink-muted">
          <span>
            Showing{' '}
            <b className="text-ink">
              {rows.length} of {total}
            </b>{' '}
            · filter by category above, or search with{' '}
            <kbd className="rounded border border-paper-600 bg-paper-50 px-1.5 py-0.5 font-mono text-[11px]">⌘K</kbd>
          </span>
          <button
            type="button"
            onClick={onLoadAll}
            className="ml-auto rounded-[11px] bg-[#1B1A17] px-5 py-2.5 text-sm font-bold text-[#FAF8F4] transition-opacity hover:opacity-85"
          >
            Load all {total}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Dark Weekly block. Same subscribe path as components/Newsletter.jsx —
 * useNewsletter + spam guard + analytics — presentation local to this page.
 */
function ToolsNewsletterBlock() {
  const [email, setEmail] = useState('');
  const [spamBlock, setSpamBlock] = useState(null);
  const { subscribe, loading, error, success, pending, reset } = useNewsletter();
  const { checkSpam, recordSuccess, cooldownSecs, honeypotProps } = useFormSpamGuard('newsletter');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || loading) return;
    const check = checkSpam({ email: email.trim().toLowerCase() });
    if (check.blocked) {
      if (check.reason === 'duplicate') {
        setSpamBlock("You're already subscribed with this email! Check your inbox.");
      } else if (check.reason === 'rate_limit') {
        setSpamBlock('rate_limit');
      }
      return;
    }
    setSpamBlock(null);
    const result = await subscribe(email);
    if (result.success) {
      trackNewsletterSignup('tools_hub');
      recordSuccess({ email: email.trim().toLowerCase() });
      setEmail('');
      setTimeout(() => reset(), 5000);
    }
  };

  return (
    <div className="grid items-center gap-8 rounded-[22px] bg-[#1B1A17] px-6 py-10 text-[#FAF8F4] sm:px-10 lg:grid-cols-[1.3fr_1fr] lg:gap-11">
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-300">
          Data Stack Weekly
        </p>
        <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight sm:text-4xl">
          One sharp data engineering brief, <em className="text-rust-300">every Friday.</em>
        </h2>
        <p className="mt-3 leading-relaxed text-[#CFC7B8]">
          8–9 production write-ups reviewed each week — what changed, who should care, and what it
          costs or breaks. Read in five minutes, use all week.
        </p>
      </div>
      <div>
        {success ? (
          <p className="inline-flex items-center gap-2 font-medium" role="status">
            <CheckCircle className="h-5 w-5 text-rust-300" aria-hidden="true" />
            {pending
              ? 'Almost there — click the confirmation link in your inbox to finish subscribing.'
              : "You're subscribed. See you on Friday."}
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row" noValidate>
            <input {...honeypotProps} />
            <label htmlFor="tools-newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="tools-newsletter-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              autoComplete="email"
              className="flex-1 rounded-[13px] border border-[#45403A] bg-[#2A2721] px-4 py-3.5 text-[15px] text-[#FAF8F4] placeholder:text-[#8A8274] focus:border-rust-400 focus:outline-none focus:ring-2 focus:ring-rust-500/40"
            />
            <button
              type="submit"
              disabled={loading || cooldownSecs > 0}
              className="inline-flex items-center justify-center gap-2 rounded-[13px] bg-rust-500 px-6 py-3.5 text-[15px] font-bold text-[#FFFFFF] transition-colors hover:bg-rust-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Subscribe free
            </button>
          </form>
        )}
        {spamBlock === 'rate_limit' && cooldownSecs > 0 && (
          <p className="mt-3 text-sm text-rust-200" role="status">
            Too many attempts — please wait {cooldownSecs}s before trying again.
          </p>
        )}
        {spamBlock && spamBlock !== 'rate_limit' && (
          <p className="mt-3 inline-flex items-center gap-2 text-sm text-rust-200" role="status">
            <CheckCircle className="h-4 w-4 shrink-0" aria-hidden="true" /> {spamBlock}
          </p>
        )}
        {error && (
          <p className="mt-3 text-sm text-rust-200" role="alert">
            {error}
          </p>
        )}
        <small className="mt-3 block text-[13px] text-[#9A927F]">
          Free forever · No spam · Unsubscribe anytime ·{' '}
          <Link to="/weekly" className="text-[#CFC7B8] underline underline-offset-2 hover:text-rust-200">
            Read past issues
          </Link>
        </small>
      </div>
    </div>
  );
}

export default function ToolsHubPage() {
  const FAQS = getToolsHubFaqs();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('popular');
  const [view, setView] = useState('cards');
  const [indexLimit, setIndexLimit] = useState(INDEX_PAGE_SIZE);
  const searchRef = useRef(null);

  const baseTools = useMemo(() => routedTools(), []);
  const bySlug = useMemo(() => new Map(TOOLS.map((t) => [t.slug, t])), []);

  // ?cat= carries a v2 domain id; legacy category ids map across.
  const rawCat = params.get('cat');
  const domain = TOOL_DOMAINS.some((d) => d.id === rawCat)
    ? rawCat
    : TOOL_CATEGORIES.some((c) => c.id === rawCat)
      ? LEGACY_CATEGORY_TO_DOMAIN[rawCat] || 'all'
      : 'all';
  const stage = TOOL_STAGES.some((item) => item.id === params.get('stack'))
    ? params.get('stack')
    : '';

  // ⌘K / Ctrl-K focuses hub search (design: task-first hero).
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const domainCounts = useMemo(() => {
    const counts = new Map();
    baseTools.forEach((tool) => counts.set(tool.domain, (counts.get(tool.domain) || 0) + 1));
    return counts;
  }, [baseTools]);
  const liveDomains = TOOL_DOMAINS.filter((d) => domainCounts.get(d.id) > 0);

  const filteredTools = useMemo(
    () => filterTools({ domain, stage }).filter((tool) => !tool.external),
    [domain, stage]
  );
  const visibleTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = !q
      ? filteredTools
      : filteredTools.filter((tool) =>
          [
            tool.title,
            tool.tagline,
            tool.description,
            tool.primaryFor,
            getDomainLabel(tool),
            ...(tool.keywords || []),
            ...(tool.taskKeywords || []),
          ]
            .join(' ')
            .toLowerCase()
            .includes(q)
        );
    return [...matched].sort(SORTERS[sort]);
  }, [filteredTools, query, sort]);

  const isDefaultView = domain === 'all' && !stage && !query.trim();
  const activeDomain = TOOL_DOMAINS.find((d) => d.id === domain);
  const activeStage = TOOL_STAGES.find((item) => item.id === stage);

  const mostUsed = useMemo(
    () =>
      baseTools
        .filter((tool) => tool.popularityRank)
        .sort((a, b) => a.popularityRank - b.popularityRank)
        .slice(0, 5),
    [baseTools]
  );
  const flagship = baseTools.find((tool) => tool.flagship) || mostUsed[0];
  const featuredSide = mostUsed.filter((tool) => tool.slug !== flagship?.slug).slice(0, 2);
  const newTools = useMemo(
    () =>
      baseTools
        .filter((tool) => isNewTool(tool))
        .sort((a, b) => String(b.addedAt).localeCompare(String(a.addedAt)))
        .slice(0, 4),
    [baseTools]
  );
  const popularTasks = POPULAR_TASKS.filter((task) => bySlug.has(task.slug));

  const sections = useMemo(() => {
    if (!isDefaultView) return [];
    return liveDomains
      .map((d) => ({ domain: d, tools: visibleTools.filter((t) => t.domain === d.id) }))
      .filter((group) => group.tools.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDefaultView, visibleTools]);

  const stageGroups = useMemo(
    () =>
      TOOL_STAGES.map((st) => ({
        st,
        inStage: baseTools.filter((t) => (t.stages || []).includes(st.id)),
      })).filter((group) => group.inStage.length > 0),
    [baseTools]
  );
  const lineageExamples = useMemo(
    () =>
      TOOL_FLOW.filter(([a, b]) => bySlug.has(a) && bySlug.has(b))
        .slice(0, 8)
        .map(([a, b, why]) => [bySlug.get(a), bySlug.get(b), why]),
    [bySlug]
  );

  const setDomain = (id) => {
    const next = new URLSearchParams(params);
    if (!id || id === 'all') next.delete('cat');
    else next.set('cat', id);
    setParams(next, { replace: true });
    setIndexLimit(INDEX_PAGE_SIZE);
  };
  const setStage = (id) => {
    const next = new URLSearchParams(params);
    if (!id || next.get('stack') === id) next.delete('stack');
    else next.set('stack', id);
    setParams(next, { replace: true });
  };
  const clearFilters = () => {
    setQuery('');
    setParams(new URLSearchParams(), { replace: true });
  };

  const pageTitle = 'Free Data Engineering Calculators & Tools 2026';
  const pageDescription =
    'Free calculators and utilities for data engineers: Snowflake, Databricks, BigQuery and S3 cost, Kafka, Spark and Parquet sizing, SQL playground, regex, cron and format tools. No login, runs in your browser.';
  const canonicalUrl = `${SITE_CONFIG.url}/tools`;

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

  const sortLabel = { popular: 'popularity', newest: 'newest first', az: 'A–Z' }[sort];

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

      <div className="min-h-screen bg-paper text-ink">
        {/* Breadcrumb */}
        <div className="border-b border-paper-500">
          <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
            <nav className="flex items-center gap-2 text-sm" aria-label="Breadcrumb">
              <Link to="/" className="text-ink-muted transition-colors hover:text-ink">
                Home
              </Link>
              <ChevronRight className="h-4 w-4 text-ink-faint" aria-hidden="true" />
              <span className="font-semibold text-rust-600">Tools</span>
            </nav>
          </div>
        </div>

        {/* Hero: task-first search left, most-used rail right.
            py-8 sm:py-16 keeps the hero short on phones. */}
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-16">
          <div className="grid items-start gap-10 lg:grid-cols-[1.55fr_1fr] lg:gap-14">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">
                Tools · {baseTools.length} free · No signup
              </p>
              <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.05] text-ink sm:text-5xl lg:text-[3.75rem]">
                Small tools for <em className="text-rust-500">expensive problems.</em>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
                Calculators and utilities for working data engineers — estimate cloud costs, size
                Kafka, Spark and Parquet workloads, and run everyday SQL, dbt, cron and format
                jobs. Every tool runs in your browser; nothing is uploaded.
              </p>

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
                  className="w-full rounded-2xl border-[1.5px] border-paper-600 bg-paper-50 py-4 pl-12 pr-11 sm:pr-20 text-base text-ink shadow-[0_14px_34px_rgba(80,55,20,0.10)] placeholder:text-ink-faint focus:border-rust-400 focus:outline-none focus:ring-2 focus:ring-rust-500/30"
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
                ) : (
                  <kbd className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 rounded-md border border-paper-600 border-b-2 bg-paper-50 px-2 py-0.5 font-mono text-xs text-ink-muted sm:block">
                    ⌘K
                  </kbd>
                )}
              </div>

              {popularTasks.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2 text-[13.5px] text-ink-muted">
                  <span>Popular tasks:</span>
                  {popularTasks.map((task) => (
                    <Link
                      key={task.slug}
                      to={`/tools/${task.slug}`}
                      className="rounded-full border border-paper-600 bg-paper-50 px-3.5 py-1.5 font-semibold text-ink-body transition-colors hover:border-rust-500 hover:text-rust-600"
                    >
                      {task.label}
                    </Link>
                  ))}
                </div>
              )}

              <dl className="mt-9 grid max-w-xl grid-cols-4 gap-3 border-t border-paper-500 pt-6 sm:gap-9">
                {[
                  [String(baseTools.length), 'free tools'],
                  [String(liveDomains.length), 'categories'],
                  ['0', 'signups, ever'],
                  ['100%', 'runs in your browser'],
                ].map(([value, label]) => (
                  <div key={label}>
                    <dt className="sr-only">{label}</dt>
                    <dd className="font-serif text-[22px] font-semibold leading-none text-ink sm:text-[26px]">{value}</dd>
                    <dd className="mt-1 text-[12.5px] tracking-wide text-ink-muted">{label}</dd>
                  </div>
                ))}
              </dl>
            </motion.div>

            {/* Most-used rail (editorial popularityRank in the catalog) */}
            <aside className="rounded-[18px] border border-paper-500 bg-paper-50 p-6 shadow-[0_10px_30px_rgba(80,55,20,0.06)]" aria-label="Most used tools">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">
                Most used this week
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
                        <b className="block text-[15px] font-semibold text-ink group-hover:text-rust-600">
                          {tool.title}
                        </b>
                        <span className="block text-[13px] leading-relaxed text-ink-muted">
                          {tool.tagline}
                        </span>
                      </span>
                      <ArrowRight className="ml-auto h-4 w-4 shrink-0 self-center text-rust-500 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ol>
              <p className="mt-3 border-t border-paper-500 pt-3.5 text-[13px] text-ink-muted">
                New tools land weekly.{' '}
                <button
                  type="button"
                  onClick={() => setSort('newest')}
                  className="font-bold text-rust-600 hover:underline"
                >
                  See what’s new ↓
                </button>
              </p>
            </aside>
          </div>
        </div>

        {/* Every paid Tools Hub listing shows here, each labeled. */}
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SponsorPlacement placementFilter="directory" showAll category="tools" slug="tools" className="mb-10 mt-0" />
        </div>

        {/* Sticky filter bar: domain chips with counts + sort + view toggle.
            Mobile: chips become a horizontal scroll rail, toggles hidden. */}
        <div className="sticky top-16 z-30 border-y border-paper-500 bg-paper/95 backdrop-blur">
          <div className="mx-auto max-w-6xl px-4 py-3.5 sm:px-6">
            <div
              className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden"
              role="group"
              aria-label="Tool categories"
            >
              <button
                type="button"
                onClick={() => setDomain('all')}
                aria-pressed={domain === 'all'}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors ${
                  domain === 'all'
                    ? 'border border-[#1B1A17] bg-[#1B1A17] text-[#FAF8F4]'
                    : 'border border-paper-600 bg-paper-50 text-ink-body hover:border-ink-faint'
                }`}
              >
                All tools
                <i className={`text-xs font-bold not-italic ${domain === 'all' ? 'text-rust-300' : 'text-rust-500'}`}>
                  {baseTools.length}
                </i>
              </button>
              {liveDomains.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDomain(d.id)}
                  aria-pressed={domain === d.id}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors ${
                    domain === d.id
                      ? 'border border-[#1B1A17] bg-[#1B1A17] text-[#FAF8F4]'
                      : 'border border-paper-600 bg-paper-50 text-ink-body hover:border-ink-faint'
                  }`}
                >
                  {d.shortLabel}
                  <i className={`text-xs font-bold not-italic ${domain === d.id ? 'text-rust-300' : 'text-rust-500'}`}>
                    {domainCounts.get(d.id)}
                  </i>
                </button>
              ))}
            </div>

            <div className="mt-2 flex items-center gap-3 text-[13px] text-ink-muted">
              <p aria-live="polite">
                Showing <b className="text-ink">{visibleTools.length} {visibleTools.length === 1 ? 'tool' : 'tools'}</b>
                {activeDomain ? ` in ${activeDomain.shortLabel}` : ' · grouped by category'}
                <span className="hidden sm:inline">, sorted by {sortLabel}</span>
                {query.trim() && (
                  <>
                    {' '}matching “{query.trim()}”
                  </>
                )}
              </p>
              {!isDefaultView && (
                <button type="button" onClick={clearFilters} className="shrink-0 font-semibold text-rust-600 hover:text-rust-700">
                  Clear ×
                </button>
              )}
              <div className="ml-auto hidden items-center gap-2.5 md:flex">
                <div className="flex rounded-full border border-paper-500 bg-paper-300 p-[3px] text-[13px] font-semibold text-ink-muted" role="group" aria-label="Sort tools">
                  {[
                    ['popular', 'Popular'],
                    ['newest', 'Newest'],
                    ['az', 'A–Z'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSort(id)}
                      aria-pressed={sort === id}
                      className={`rounded-full px-3.5 py-1.5 transition-colors ${sort === id ? 'bg-paper-50 text-ink shadow-[0_1px_4px_rgba(80,55,20,0.14)]' : 'hover:text-ink'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex rounded-full border border-paper-500 bg-paper-300 p-[3px] text-[13px] font-semibold text-ink-muted" role="group" aria-label="View mode">
                  <button
                    type="button"
                    onClick={() => setView('cards')}
                    aria-pressed={view === 'cards'}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors ${view === 'cards' ? 'bg-paper-50 text-ink shadow-[0_1px_4px_rgba(80,55,20,0.14)]' : 'hover:text-ink'}`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" /> Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('index')}
                    aria-pressed={view === 'index'}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors ${view === 'index' ? 'bg-paper-50 text-ink shadow-[0_1px_4px_rgba(80,55,20,0.14)]' : 'hover:text-ink'}`}
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" /> Index
                  </button>
                </div>
              </div>
            </div>

            {/* Pipeline-stage filter (secondary; ?stack= deep links keep working) */}
            <div className="mt-2.5 hidden flex-wrap items-center gap-1.5 md:flex">
              <span className="mr-1 text-xs font-medium text-ink-faint">Data stack stage:</span>
              {TOOL_STAGES.filter((item) => baseTools.some((t) => (t.stages || []).includes(item.id))).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStage(item.id)}
                  aria-pressed={stage === item.id}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    stage === item.id
                      ? 'border border-rust-500 bg-rust-50 text-rust-700'
                      : 'border border-paper-500 bg-paper-50 text-ink-muted hover:border-paper-600 hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              {activeStage && (
                <span className="ml-2 text-xs text-rust-700">
                  {activeStage.label}: {activeStage.hint}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          {/* Featured: dark flagship + two standard cards (default view) */}
          {isDefaultView && view === 'cards' && flagship && (
            <section className="pt-11" aria-label="Featured tools">
              <div className="mb-5 flex flex-wrap items-end gap-4">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">Featured</p>
                  <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">Free tools, no signup</h2>
                  <p className="mt-1.5 max-w-xl text-[15px] text-ink-muted">
                    The tools engineers open first — calculators and a SQL playground that run
                    entirely in your browser.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('index')}
                  className="ml-auto pb-1 text-sm font-bold text-rust-600 hover:underline"
                >
                  All {baseTools.length} tools →
                </button>
              </div>
              <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
                <FlagshipCard tool={flagship} />
                <div className="grid gap-5">
                  {featuredSide.map((tool) => (
                    <ToolCard key={tool.slug} tool={tool} />
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Listing: grouped sections (default) or flat results */}
          {view === 'index' ? (
            <section className="pt-11" aria-label="Tool index">
              <div className="mb-5">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">Index view</p>
                <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">
                  {visibleTools.length} tools, one list
                </h2>
              </div>
              <IndexTable
                tools={visibleTools}
                limit={indexLimit}
                total={visibleTools.length}
                onLoadAll={() => setIndexLimit(visibleTools.length)}
              />
            </section>
          ) : isDefaultView ? (
            sections.map(({ domain: d, tools }) => (
              <section key={d.id} className="pt-11" aria-label={`${d.label} tools`}>
                <div className="mb-5 flex flex-wrap items-end gap-4">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">
                      Category · {tools.length} {tools.length === 1 ? 'tool' : 'tools'}
                    </p>
                    <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">{d.shortLabel}</h2>
                    <p className="mt-1.5 max-w-xl text-[15px] text-ink-muted">{d.blurb}</p>
                  </div>
                  {tools.length > SECTION_CARD_LIMIT && (
                    <button
                      type="button"
                      onClick={() => setDomain(d.id)}
                      className="ml-auto pb-1 text-sm font-bold text-rust-600 hover:underline"
                    >
                      View all {tools.length} →
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {tools.slice(0, SECTION_CARD_LIMIT).map((tool) => (
                    <ToolCard key={tool.slug} tool={tool} />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <section className="pt-11" aria-label="Matching tools">
              {visibleTools.length > 0 ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleTools.map((tool) => (
                    <ToolCard key={tool.slug} tool={tool} />
                  ))}
                </div>
              ) : (
                <p className="py-10 text-center text-sm text-ink-muted">
                  No tools match this filter.{' '}
                  <button type="button" onClick={clearFilters} className="font-semibold text-rust-600 hover:underline">
                    Show all tools
                  </button>
                </p>
              )}
            </section>
          )}

          {/* New on the shelf */}
          {isDefaultView && newTools.length > 0 && (
            <section className="pt-12" aria-label="Recently added tools">
              <div className="mb-5 flex flex-wrap items-end gap-4">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">Recently added</p>
                  <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">New on the shelf</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSort('newest')}
                  className="ml-auto pb-1 text-sm font-bold text-rust-600 hover:underline"
                >
                  Sort by newest ↑
                </button>
              </div>
              <div className="grid overflow-hidden rounded-[18px] border border-paper-500 bg-paper-50 sm:grid-cols-2 lg:grid-cols-4">
                {newTools.map((tool) => (
                  <Link
                    key={tool.slug}
                    to={toolHref(tool)}
                    className="group border-b border-paper-400 p-5 last:border-b-0 sm:border-r lg:border-b-0 lg:last:border-r-0"
                  >
                    <time className="text-xs tracking-wide text-ink-faint">{formatToolDay(tool.addedAt)}</time>
                    <h3 className="mt-2 font-serif text-[17.5px] font-semibold leading-snug text-ink group-hover:text-rust-600">
                      {tool.title}
                    </h3>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-ink-muted">{tool.tagline}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Dense index preview (full table behind the Index toggle) */}
          {isDefaultView && view === 'cards' && (
            <section className="pt-12" aria-label="All tools index preview">
              <div className="mb-5 flex flex-wrap items-end gap-4">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">Index view</p>
                  <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">
                    All {baseTools.length} tools, one list
                  </h2>
                  <p className="mt-1.5 max-w-xl text-[15px] text-ink-muted">
                    Prefer scanning to browsing? The index toggle flattens every category into one
                    filterable table.
                  </p>
                </div>
              </div>
              <IndexTable
                tools={visibleTools}
                limit={INDEX_PREVIEW_ROWS}
                total={visibleTools.length}
                onLoadAll={() => {
                  setView('index');
                  setIndexLimit(visibleTools.length);
                }}
              />
            </section>
          )}

          {/* How the tools connect (pipeline stages + hand-offs) */}
          <section className="pt-12" aria-label="How the tools connect">
            <div className="rounded-2xl border border-paper-500 bg-paper-50 p-6 sm:p-8">
              <h2 className="font-serif text-2xl font-semibold text-ink">How the tools connect</h2>
              <p className="mb-6 mt-2 max-w-3xl leading-relaxed text-ink-muted">
                Tools follow the path data takes through a stack. Each tool page also lists what
                usually comes before it and what uses its output, so one estimate can feed the next.
              </p>
              <ol className="grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
                {stageGroups.map(({ st, inStage }, i) => (
                  <li key={st.id} className="rounded-xl border border-paper-500 bg-paper p-4">
                    <div className="font-mono text-xs font-semibold text-rust-600">
                      {i + 1}. {st.label}
                    </div>
                    <div className="mb-2 text-[11px] text-ink-faint">{st.hint}</div>
                    <ul className="list-none space-y-1.5 p-0 text-sm">
                      {inStage.slice(0, 8).map((tool) => (
                        <li key={tool.slug}>
                          <Link to={toolHref(tool)} className="text-ink-body hover:text-rust-600 hover:underline">
                            {tool.title}
                          </Link>
                        </li>
                      ))}
                      {inStage.length > 8 && (
                        <li className="text-xs text-ink-faint">+{inStage.length - 8} more in the index</li>
                      )}
                    </ul>
                  </li>
                ))}
              </ol>
              {lineageExamples.length > 0 && (
                <div className="mt-6">
                  <h3 className="mb-2 text-sm font-semibold text-ink">Common hand-offs</h3>
                  <ul className="grid list-none grid-cols-1 gap-x-6 gap-y-1.5 p-0 text-sm text-ink-muted md:grid-cols-2">
                    {lineageExamples.map(([from, to, why]) => (
                      <li key={`${from.slug}-${to.slug}`}>
                        <Link to={toolHref(from)} className="font-medium text-rust-600 hover:underline">
                          {from.title}
                        </Link>
                        {' → '}
                        <Link to={toolHref(to)} className="font-medium text-rust-600 hover:underline">
                          {to.title}
                        </Link>
                        <span className="text-ink-faint">: {why}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          {/* Stackpile cross-link band (dashed, distinct from tool cards) */}
          <section
            className="mt-12 flex flex-col gap-5 rounded-[20px] border-[1.5px] border-dashed border-[#D8C9AE] bg-[#FDFBF7] p-7 sm:p-8 lg:flex-row lg:items-center lg:gap-8"
            aria-label="Stackpile"
          >
            <div className="font-serif text-2xl font-bold text-ink">
              Stack<span className="text-rust-500">pile</span>
            </div>
            <div>
              <h2 className="font-serif text-[23px] font-semibold text-ink">{STACKPILE_LINK.heading}</h2>
              <p className="mt-1.5 max-w-xl text-[14.5px] leading-relaxed text-ink-muted">
                PDF, image, CSV, JSON and 1,000+ other free on-device tools — files never leave
                your device. {STACKPILE_LINK.attribution}
              </p>
            </div>
            <a
              href={STACKPILE_LINK.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border-[1.5px] border-[#1B1A17] bg-paper-50 px-5 py-3 text-[15px] font-bold text-ink transition-colors hover:border-rust-500 hover:text-rust-600 lg:ml-auto lg:self-center"
            >
              {STACKPILE_LINK.cta}
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </section>

          {/* Coffee / support strip */}
          <div className="flex flex-wrap items-center gap-4 px-1 pt-7 text-[14.5px] text-ink-body">
            <p>
              <b className="font-serif text-[17px] text-ink">Free forever, no signup.</b>{' '}
              If a tool saved you a spreadsheet, that’s the review that matters.
            </p>
            <span className="sm:ml-auto">
              <SupportButton variant="rustPill" source="tools_hub" />
            </span>
          </div>

          {/* Related cheat sheets */}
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
              {[
                { slug: 'snowflake-sql', title: 'Snowflake SQL Reference', pair: 'SQL Playground + Cost Calculator' },
                { slug: 'dbt-commands', title: 'dbt Commands Reference', pair: 'Warehouse Comparison + SQL Playground' },
                { slug: 'airflow-essentials', title: 'Airflow Essentials', pair: 'Cron Expression Builder' },
                { slug: 'databricks', title: 'Databricks Fundamentals', pair: 'Databricks Cost Calculator' },
                { slug: 'sql-window-functions', title: 'SQL Window Functions', pair: 'Browser SQL Playground' },
                { slug: 'python-for-data-engineers', title: 'Python for Data Engineers', pair: 'JWT Decoder + CSV → SQL' },
              ].map((sheet) => (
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
              ))}
            </div>
            <div className="mt-6 text-center">
              <Link to="/cheatsheets" className="inline-flex items-center gap-1 text-sm font-semibold text-rust-600 hover:text-rust-700">
                Browse all cheat sheets <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </section>

          {/* FAQ */}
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

          {/* Dark Weekly block */}
          <div className="pb-16">
            <ToolsNewsletterBlock />
          </div>
        </div>
      </div>
    </>
  );
}
