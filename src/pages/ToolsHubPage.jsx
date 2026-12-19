// src/pages/ToolsHubPage.jsx
/**
 * Tools Hub Page — D "Card Gallery" hybrid surface.
 * Task-first search hero (editorial serif), category chips, 3-column premium
 * tool cards, featured row, dark newsletter block; 1 column on mobile.
 * Presentation only: tool links, catalog data, meta/schema and the
 * allowlist/gate behaviour are unchanged — every catalog tool stays listed
 * and linked here; indexing is controlled per tool page, not on this hub.
 */

import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CheckCircle,
  ChevronRight,
  ExternalLink,
  Loader2,
  Search,
  Wrench,
  X,
} from 'lucide-react';

import { SITE_CONFIG } from '@/lib/seoConfig';
import SponsorPlacement from '@/components/SponsorPlacement';
import FeaturedToolsRail from '@/components/FeaturedToolsRail';
import { useNewsletter } from '@/hooks/useWordPress';
import { useFormSpamGuard } from '@/hooks/useFormSpamGuard';
import { trackNewsletterSignup } from '@/utils/analytics';
import { TOOLS, TOOL_CATEGORIES, TOOL_STAGES, TOOL_FLOW, filterTools, getToolLineage, getToolsHubFaqs } from '@/data/toolsCatalog';
import { TOOL_ICONS } from '@/data/toolIcons';

const CARD_CLASS =
  'group flex h-full flex-col rounded-2xl border border-paper-500 bg-paper-50 p-6 shadow-[0_1px_2px_rgba(80,55,20,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-rust-300 hover:shadow-[0_14px_34px_rgba(80,55,20,0.10)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500';

function ToolCard({ tool, visibleSlugs }) {
  const Icon = TOOL_ICONS[tool.icon] || Wrench;
  const { upstream, downstream } = getToolLineage(tool.slug);
  // Only name neighbours the visitor can actually open.
  const pairs = [...upstream, ...downstream]
    .filter((x) => visibleSlugs.has(x.tool.slug))
    .slice(0, 3);
  const categoryLabel = TOOL_CATEGORIES.find((c) => c.id === tool.category)?.label;
  const stageLabels = (tool.stages || [])
    .map((id) => TOOL_STAGES.find((s) => s.id === id)?.label)
    .filter(Boolean);
  const tags = [categoryLabel, ...stageLabels].filter(Boolean);

  const inner = (
    <>
      <div className="mb-4 flex items-start justify-between gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-rust-100 bg-rust-50">
          <Icon className="h-6 w-6 text-rust-500" aria-hidden="true" />
        </span>
        {tool.external && (
          <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-ink-faint" aria-label="Opens in a new tab" />
        )}
      </div>
      <h3 className="font-serif text-[1.35rem] font-semibold leading-snug text-ink transition-colors group-hover:text-rust-600">
        {tool.title}
      </h3>
      {/* One-line job */}
      <p className="mt-1.5 text-sm font-medium text-rust-600">{tool.tagline}</p>
      <p className="mt-2.5 hidden text-sm leading-relaxed text-ink-muted sm:block">{tool.description}</p>
      <p className="mt-3 text-xs leading-relaxed text-ink-faint">
        <span className="font-semibold text-ink-muted">Best for:</span> {tool.primaryFor}
      </p>
      {tags.length > 0 && (
        <p className="mt-4 flex flex-wrap gap-1.5">
          {tags.map((label) => (
            <span
              key={label}
              className="rounded-full border border-paper-500 bg-paper-300 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted"
            >
              {label}
            </span>
          ))}
        </p>
      )}
      <span className="mt-auto inline-flex items-center gap-1 pt-5 text-sm font-semibold text-rust-600 transition-all group-hover:gap-2">
        {tool.external ? 'Launch tool' : 'Open tool'}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </span>
    </>
  );

  return (
    <div className="flex h-full flex-col">
      {tool.external ? (
        <a href={tool.url} target="_blank" rel="noopener noreferrer" className={CARD_CLASS}>{inner}</a>
      ) : (
        <Link to={`/tools/${tool.slug}`} className={CARD_CLASS}>{inner}</Link>
      )}
      {pairs.length > 0 && (
        <p className="mt-2 px-1 text-xs text-ink-faint">
          Pairs with:{' '}
          {pairs.map((x, i) => (
            <span key={x.tool.slug}>
              {i > 0 && ', '}
              <Link to={`/tools/${x.tool.slug}`} className="font-medium text-rust-600 hover:underline">{x.tool.title}</Link>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/**
 * Dark newsletter block (mock: ink panel, serif headline, rust button).
 * Same subscribe path as components/Newsletter.jsx — useNewsletter +
 * spam guard + analytics — only the presentation is local to this page.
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
      // honeypot / too_fast — silent drop, same as the shared component.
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
    <div className="rounded-[20px] bg-[#1B1A17] px-6 py-9 text-[#FAF8F4] sm:px-10 sm:py-11">
      <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-300">
        Data Stack Weekly
      </p>
      <h2 className="mt-3 max-w-xl font-serif text-3xl font-semibold leading-tight">
        One sharp data engineering brief, every Friday.
      </h2>
      <p className="mt-3 max-w-xl leading-relaxed text-[#CFC7B8]">
        Production write-ups on Snowflake, Databricks, BigQuery and dbt — numbers
        included, vendor hype filtered out. Want deeper guidance first?{' '}
        <Link to="/articles" className="font-semibold text-[#FAF8F4] underline decoration-rust-400 underline-offset-4 hover:text-rust-200">
          Browse all articles
        </Link>
        .
      </p>

      {success ? (
        <p className="mt-6 inline-flex items-center gap-2 font-medium text-[#FAF8F4]" role="status">
          <CheckCircle className="h-5 w-5 text-rust-300" aria-hidden="true" />
          {pending
            ? 'Almost there — click the confirmation link in your inbox to finish subscribing.'
            : "You're subscribed. See you on Friday."}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 flex max-w-xl flex-col gap-3 sm:flex-row" noValidate>
          {/* Honeypot — hidden from humans, filled by bots */}
          <input {...honeypotProps} />
          <label htmlFor="tools-newsletter-email" className="sr-only">Email address</label>
          <input
            id="tools-newsletter-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            autoComplete="email"
            className="flex-1 rounded-xl border border-[#45403A] bg-[#2A2721] px-4 py-3 text-[15px] text-[#FAF8F4] placeholder:text-[#8A8274] focus:border-rust-400 focus:outline-none focus:ring-2 focus:ring-rust-500/40"
          />
          <button
            type="submit"
            disabled={loading || cooldownSecs > 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-rust-500 px-6 py-3 text-[15px] font-bold text-white transition-colors hover:bg-rust-600 disabled:cursor-not-allowed disabled:opacity-60"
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
        <p className="mt-3 text-sm text-rust-200" role="alert">{error}</p>
      )}
    </div>
  );
}

export default function ToolsHubPage() {
  const FAQS = getToolsHubFaqs();
  const [params, setParams] = useSearchParams();
  // Task-first search: local state only — no URL param, so canonical,
  // indexing and gate behaviour are exactly as before.
  const [query, setQuery] = useState('');
  const category = TOOL_CATEGORIES.some((item) => item.id === params.get('cat'))
    ? params.get('cat')
    : 'all';
  const stage = TOOL_STAGES.some((item) => item.id === params.get('stack'))
    ? params.get('stack')
    : '';
  // Every catalog tool is listed and linked here. Indexing is controlled per page
  // (robots meta and headers), not by hiding tools from visitors.
  const baseTools = TOOLS;
  const filteredTools = useMemo(() => filterTools({ category, stage }), [category, stage]);
  const visibleTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return filteredTools;
    return filteredTools.filter((tool) =>
      [tool.title, tool.tagline, tool.description, tool.primaryFor, tool.category, ...(tool.keywords || [])]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [filteredTools, query]);
  const isDefaultView = category === 'all' && !stage && !query.trim();
  const activeStage = TOOL_STAGES.find((item) => item.id === stage);
  const visibleSlugs = useMemo(() => new Set(baseTools.map((t) => t.slug)), [baseTools]);
  // Unfiltered view groups tools by category; any filter/search shows one flat list.
  const sections = useMemo(() => {
    if (isDefaultView) {
      return TOOL_CATEGORIES.filter((c) => c.id !== 'all')
        .map((c) => ({ c, tools: visibleTools.filter((t) => t.category === c.id) }))
        .filter((g) => g.tools.length > 0);
    }
    return [{ c: null, tools: visibleTools }];
  }, [isDefaultView, visibleTools]);
  // Only stages that have a visible tool, so review mode does not show empty columns.
  const stageGroups = useMemo(
    () =>
      TOOL_STAGES.map((st) => ({
        st,
        inStage: baseTools.filter((t) => (t.stages || []).includes(st.id) && !t.external),
      })).filter((g) => g.inStage.length > 0),
    [baseTools]
  );
  const lineageExamples = useMemo(() => {
    const by = new Map(baseTools.map((t) => [t.slug, t]));
    return TOOL_FLOW
      .filter(([a, b]) => by.has(a) && by.has(b))
      .map(([a, b, why]) => [by.get(a), by.get(b), why]);
  }, [baseTools]);

  const setCategory = (id) => {
    const next = new URLSearchParams(params);
    if (!id || id === 'all') next.delete('cat');
    else next.set('cat', id);
    setParams(next, { replace: true });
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
      url: tool.external ? tool.url : `${SITE_CONFIG.url}/tools/${tool.slug}`,
      description: tool.description,
    })),
  };

  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Data Engineering Tools & Calculators',
    description: pageDescription,
    url: canonicalUrl,
    publisher: {
      '@type': 'Organization',
      name: SITE_CONFIG.name,
      url: SITE_CONFIG.url,
    },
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
        {/* PSEO/AI-assisted section — held out of the index until further editorial work. */}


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
              <span className="font-medium text-rust-600">Tools</span>
            </nav>
          </div>
        </div>

        {/* Task-first search hero */}
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-12 text-center sm:px-6 sm:pt-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">
              Tools · {baseTools.filter((t) => !t.external).length} free · No signup
            </p>
            <h1 className="mx-auto mt-4 max-w-3xl font-serif text-4xl font-semibold leading-[1.08] text-ink sm:text-5xl lg:text-[3.4rem]">
              Small tools for <em className="text-rust-500">expensive problems.</em>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
              Free data engineering calculators &amp; tools: estimate cloud costs, size Kafka,
              Spark and Parquet workloads, and run everyday SQL, regex, cron and format
              utilities. Every tool runs in your browser with no login.
            </p>

            <div className="relative mx-auto mt-8 max-w-xl text-left">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint"
                aria-hidden="true"
              />
              <label htmlFor="tools-search" className="sr-only">
                Search tools by task
              </label>
              <input
                id="tools-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="What are you trying to calculate?"
                autoComplete="off"
                className="w-full rounded-[14px] border border-paper-600 bg-paper-50 py-4 pl-12 pr-11 text-base text-ink shadow-[0_10px_30px_rgba(80,55,20,0.08)] placeholder:text-ink-faint focus:border-rust-400 focus:outline-none focus:ring-2 focus:ring-rust-500/30"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-paper-300 hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <p className="mt-3 text-sm text-ink-faint" aria-live="polite">
              {query.trim()
                ? `${visibleTools.length} ${visibleTools.length === 1 ? 'tool' : 'tools'} matching “${query.trim()}”`
                : 'Try “snowflake cost”, “kafka partitions” or “cron”.'}
            </p>
          </motion.div>
        </div>

        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          {/* Every paid Tools Hub listing shows here, each labeled. */}
          <SponsorPlacement
            placementFilter="directory"
            showAll
            category="tools"
            slug="tools"
            className="mb-10 mt-0"
          />
        </div>

        {/* Featured tools row — existing gate-aware rail, default view only */}
        {isDefaultView && (
          <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
            <p className="mb-3 text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">
              Featured tools
            </p>
            <FeaturedToolsRail />
          </div>
        )}

        {/* Category chips + tool cards grid */}
        <div className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
          <div className="mb-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink-faint">
                Filter by category
              </span>
              {!isDefaultView && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-semibold text-rust-600 transition-colors hover:text-rust-700"
                >
                  Clear all filters ×
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2" role="group" aria-label="Tool categories">
              {TOOL_CATEGORIES.filter((item) => item.id === 'all' || baseTools.some((t) => t.category === item.id)).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id)}
                  aria-pressed={category === item.id}
                  className={`compact-control rounded-full px-4 py-2 text-[13px] font-semibold transition-colors ${
                    category === item.id
                      ? 'border border-ink bg-ink text-paper'
                      : 'border border-paper-600 bg-paper-50 text-ink-body hover:border-ink-faint hover:text-ink'
                  }`}
                >
                  {item.id === 'all' ? 'All tools' : item.label}
                </button>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="mr-1 shrink-0 text-xs font-medium text-ink-faint">
                Data stack stage:
              </span>
              {TOOL_STAGES.filter((item) => baseTools.some((t) => (t.stages || []).includes(item.id))).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStage(item.id)}
                  aria-pressed={stage === item.id}
                  className={`compact-control rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    stage === item.id
                      ? 'border border-rust-500 bg-rust-50 text-rust-700'
                      : 'border border-paper-500 bg-paper-50 text-ink-muted hover:border-paper-600 hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {activeStage && (
              <div className="mt-3 flex items-center justify-between rounded-xl border border-rust-200 bg-rust-50 px-3.5 py-2.5 text-xs text-rust-700">
                <span>
                  Filtering by <strong>{activeStage.label}</strong> stage: {activeStage.hint}
                </span>
                <button
                  type="button"
                  onClick={() => setStage('')}
                  className="ml-2 font-bold text-rust-600 hover:text-rust-700"
                  title="Remove stage filter"
                  aria-label="Remove stage filter"
                >
                  ×
                </button>
              </div>
            )}
          </div>

          <div className="space-y-12">
            {sections.map(({ c, tools }) => (
              <section key={c ? c.id : 'filtered'} aria-label={c ? `${c.label} tools` : 'Matching tools'}>
                {c && (
                  <div className="mb-5 border-t-2 border-ink pt-4">
                    <h2 className="font-serif text-2xl font-semibold text-ink">{c.label} tools</h2>
                    {c.blurb && <p className="mt-1 text-sm text-ink-muted">{c.blurb}</p>}
                  </div>
                )}
                {/* 1 col mobile · 2 col small · 3 col gallery */}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {tools.map((tool, idx) => (
                    <motion.div
                      key={tool.slug}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: Math.min(idx, 6) * 0.05 }}
                      className="h-full"
                    >
                      <ToolCard tool={tool} visibleSlugs={visibleSlugs} />
                    </motion.div>
                  ))}
                </div>
              </section>
            ))}
          </div>
          {visibleTools.length === 0 && (
            <p className="mt-6 text-center text-sm text-ink-muted">
              No tools match this filter.{' '}
              <button type="button" onClick={clearFilters} className="font-semibold text-rust-600 hover:underline">
                Show all tools
              </button>
            </p>
          )}
        </div>

        {/* Pipeline lineage: how the tools connect along the data path */}
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="rounded-2xl border border-paper-500 bg-paper-50 p-6 sm:p-8">
            <h2 className="mb-2 font-serif text-2xl font-semibold text-ink">How the tools connect</h2>
            <p className="mb-6 max-w-3xl leading-relaxed text-ink-muted">
              Tools are grouped by the stage of the data path they help with. Each tool page also
              lists what usually comes before it and what uses its output, so one estimate can feed
              the next.
            </p>
            <ol className="m-0 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
              {stageGroups.map(({ st, inStage }, i) => (
                <li key={st.id} className="rounded-xl border border-paper-500 bg-paper p-4">
                  <div className="font-mono text-xs font-semibold text-rust-600">{i + 1}. {st.label}</div>
                  <div className="mb-2 text-[11px] text-ink-faint">{st.hint}</div>
                  <ul className="m-0 list-none space-y-1.5 p-0 text-sm">
                    {inStage.map((t) => (
                      <li key={t.slug}>
                        <Link to={`/tools/${t.slug}`} className="text-ink-body hover:text-rust-600 hover:underline">
                          {t.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
            {lineageExamples.length > 0 && (
              <div className="mt-6">
                <h3 className="mb-2 text-sm font-semibold text-ink">Common hand-offs</h3>
                <ul className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-1.5 p-0 text-sm text-ink-muted md:grid-cols-2">
                  {lineageExamples.map(([from, to, why]) => (
                    <li key={`${from.slug}-${to.slug}`}>
                      <Link to={`/tools/${from.slug}`} className="font-medium text-rust-600 hover:underline">{from.title}</Link>
                      {' \u2192 '}
                      <Link to={`/tools/${to.slug}`} className="font-medium text-rust-600 hover:underline">{to.title}</Link>
                      <span className="text-ink-faint">: {why}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* How to choose */}
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="rounded-2xl border border-paper-500 bg-paper-50 p-6 sm:p-8">
            <h2 className="mb-3 font-serif text-2xl font-semibold text-ink">Which tool should I use?</h2>
            <ul className="list-disc space-y-2 pl-5 leading-relaxed text-ink-muted">
              <li>
                <strong className="text-ink">Planning a new Snowflake workload?</strong> Use the{' '}
                <Link to="/tools/snowflake-cost-calculator" className="font-medium text-rust-600 hover:underline">
                  Snowflake Cost Calculator
                </Link>{' '}
                to model warehouse size, auto-suspend, storage, and serverless credit spend.
              </li>
              <li>
                <strong className="text-ink">Comparing cloud data warehouses?</strong> Use the{' '}
                <Link to="/tools/cloud-data-warehouse-cost-comparison" className="font-medium text-rust-600 hover:underline">
                  Cloud Warehouse Cost Comparison
                </Link>{' '}
                for side-by-side Snowflake vs BigQuery vs Databricks pricing on the same workload profile.
              </li>
              <li>
                <strong className="text-ink">Budgeting for Databricks or BigQuery?</strong> The{' '}
                <Link to="/tools/databricks-cost-calculator" className="font-medium text-rust-600 hover:underline">
                  Databricks Cost Calculator
                </Link>{' '}
                and{' '}
                <Link to="/tools/bigquery-cost-calculator" className="font-medium text-rust-600 hover:underline">
                  BigQuery Cost Calculator
                </Link>{' '}
                estimate monthly spend with platform-specific DBU, slot, and on-demand TB models.
              </li>
              <li>
                <strong className="text-ink">Practicing or validating SQL queries?</strong> The{' '}
                <Link to="/tools/sql-playground" className="font-medium text-rust-600 hover:underline">
                  SQL Playground
                </Link>{' '}
                runs window functions, CTEs, and QUALIFY directly in your browser on DuckDB-WASM.
              </li>
              <li>
                <strong className="text-ink">Sizing a data lake?</strong> Estimate file size with the{' '}
                <Link to="/tools/parquet-storage-estimator" className="font-medium text-rust-600 hover:underline">
                  Parquet Storage Size Estimator
                </Link>
                , then price it with the{' '}
                <Link to="/tools/s3-storage-cost-calculator" className="font-medium text-rust-600 hover:underline">
                  S3 Storage Cost Calculator
                </Link>
                .
              </li>
              <li>
                <strong className="text-ink">Designing streaming or Spark jobs?</strong> Use the{' '}
                <Link to="/tools/kafka-partition-calculator" className="font-medium text-rust-600 hover:underline">
                  Kafka Partition Calculator
                </Link>{' '}
                and the{' '}
                <Link to="/tools/spark-executor-sizing-calculator" className="font-medium text-rust-600 hover:underline">
                  Spark Executor Sizing Calculator
                </Link>
                .
              </li>
            </ul>
          </div>
        </div>

        {/* Related Cheat Sheets — cross-link to reference material */}
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="mb-4 flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-rust-500" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-semibold text-ink">Related cheat sheets</h2>
          </div>
          <p className="mb-6 max-w-3xl leading-relaxed text-ink-muted">
            Tools turn concepts into numbers, but you still need the concepts. Pair each calculator
            with the matching reference cheat sheet — all free, all indexed for fast lookup.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                slug: 'snowflake-best-practices',
                title: 'Snowflake Best Practices',
                pair: 'Snowflake Cost Calculator',
              },
              {
                slug: 'snowflake-sql',
                title: 'Snowflake SQL Reference',
                pair: 'SQL Playground + Cost Calculator',
              },
              {
                slug: 'dbt-commands',
                title: 'dbt Commands Reference',
                pair: 'Warehouse Comparison + SQL Playground',
              },
              {
                slug: 'airflow-essentials',
                title: 'Airflow Essentials',
                pair: 'Pipeline Orchestration Reference',
              },
              {
                slug: 'databricks',
                title: 'Databricks Fundamentals',
                pair: 'Databricks Cost Calculator',
              },
              {
                slug: 'sql-window-functions',
                title: 'SQL Window Functions',
                pair: 'Browser SQL Playground',
              },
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
            <Link
              to="/cheatsheets"
              className="inline-flex items-center gap-1 text-sm font-semibold text-rust-600 hover:text-rust-700"
            >
              Browse all cheat sheets <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* FAQ */}
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <h2 className="mb-6 font-serif text-2xl font-semibold text-ink">Frequently asked questions</h2>
          <div className="space-y-4">
            {FAQS.map((f, i) => (
              <div
                key={i}
                className="rounded-2xl border border-paper-500 bg-paper-50 p-5 sm:p-6"
              >
                <h3 className="mb-2 font-serif text-lg font-semibold text-ink">{f.q}</h3>
                <p className="text-sm leading-relaxed text-ink-muted">{f.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Dark newsletter block */}
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6">
          <ToolsNewsletterBlock />
        </div>
      </div>
    </>
  );
}
