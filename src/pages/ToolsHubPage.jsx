// src/pages/ToolsHubPage.jsx
/**
 * Tools Hub Page
 * Lists all free data-engineering calculators and tools
 * Covers Snowflake, Databricks, BigQuery, dbt Cloud, SQL, and general utilities
 * Hub-and-spoke model for SEO (like Cheat Sheets and Glossary hubs)
 */

import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import {
  ChevronRight,
  Sparkles,
  Wrench,
  BookOpen,
  ExternalLink,
} from 'lucide-react';

import { SITE_CONFIG } from '@/lib/seoConfig';
import SponsorPlacement from '@/components/SponsorPlacement';
import { TOOLS, TOOL_CATEGORIES, TOOL_STAGES, TOOL_FLOW, filterTools } from '@/data/toolsCatalog';
import { TOOL_ICONS } from '@/data/toolIcons';
import { ADSENSE_REVIEW_MODE, isReviewAllowlistedTool } from '@/data/adsenseQualityGate';

const FAQS = [
  {
    q: 'Are these tools free?',
    a: 'Yes. Every tool on this page is free and needs no login. Calculations run in your browser, so the values you type are not sent to our servers.',
  },
  {
    q: 'How accurate are the cost estimates?',
    a: 'Each calculator uses published list prices (Snowflake credit rates, BigQuery on-demand and slot pricing, Databricks DBU rates, dbt Cloud plans, Amazon S3 us-east-1 storage classes). List prices change and real invoices depend on your contract, region, discounts and actual usage, so treat results as planning numbers and check them against your provider billing page. Where a tool lets you edit unit prices, the defaults are shown so you can override them.',
  },
  {
    q: 'How accurate are the sizing tools?',
    a: 'The Kafka partition, Spark executor and Parquet size tools apply well-known rules of thumb, not measurements of your data. The Parquet estimator in particular is a planning range of roughly plus or minus 30 percent. Measure a small real sample (for example with kafka-producer-perf-test, a Spark UI run, or a 100,000 row Parquet write) before committing hardware or budget.',
  },
  {
    q: 'Which platforms and technologies do these tools cover?',
    a: 'Cost tools cover Snowflake, Databricks, BigQuery, dbt Cloud and Amazon S3, with a cross-platform warehouse comparison. Sizing tools cover Kafka, Apache Spark and Parquet. Utilities cover SQL formatting and a browser SQL playground, cron expressions, regular expressions, Unix timestamps, JSON, CSV and Avro conversion, and dbt schema generation.',
  },
  {
    q: 'Can I share a configured estimate with my team?',
    a: 'Many of the cost calculators (Snowflake, BigQuery, Databricks, dbt Cloud, credit converter, query cost and warehouse estimator) keep their inputs in the page URL, so you can copy the address bar to share a scenario. The S3 Storage Cost Calculator accepts a gb parameter, which the Parquet Storage Size Estimator fills in for you. Other tools do not store inputs in the URL.',
  },
  {
    q: 'How do the tools connect to each other?',
    a: 'They follow the path data takes through a stack: ingest (Kafka, parsing), store (Parquet, S3), transform (SQL, dbt), warehouse (Snowflake, Databricks, BigQuery) and serve. Every tool page shows what usually comes before it and what uses its output. For example, estimate a table size in the Parquet tool, carry it into the S3 cost calculator, then price compute in the Databricks or Snowflake calculators.',
  },
  {
    q: 'Which tool should I use first?',
    a: 'Start from your question. Planning Snowflake spend: Snowflake Cost Calculator. Comparing platforms: Cloud Warehouse Cost Comparison. Sizing a data lake: Parquet Storage Size Estimator, then S3 Storage Cost Calculator. Designing streaming: Kafka Partition Calculator. Tuning Spark: Spark Executor Sizing Calculator. Everyday utilities: SQL Playground, Regex Tester, Cron Expression Builder.',
  },
];

export default function ToolsHubPage() {
  const [params, setParams] = useSearchParams();
  const category = TOOL_CATEGORIES.some((item) => item.id === params.get('cat'))
    ? params.get('cat')
    : 'all';
  const stage = TOOL_STAGES.some((item) => item.id === params.get('stack'))
    ? params.get('stack')
    : '';
  const baseTools = useMemo(
    () => (ADSENSE_REVIEW_MODE ? TOOLS.filter((t) => isReviewAllowlistedTool(t.slug)) : TOOLS),
    []
  );
  const visibleTools = useMemo(
    () =>
      filterTools({ category, stage }).filter(
        (t) => !ADSENSE_REVIEW_MODE || isReviewAllowlistedTool(t.slug)
      ),
    [category, stage]
  );
  const activeStage = TOOL_STAGES.find((item) => item.id === stage);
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
          content="snowflake cost calculator, databricks cost calculator, bigquery pricing calculator, s3 cost calculator, parquet size estimator, kafka partition calculator, spark executor calculator, dbt cloud cost estimator, cloud data warehouse comparison, sql playground, regex tester, cron expression builder, free data engineering tools"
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

      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900">
        {/* Breadcrumb */}
        <div className="bg-slate-800/80 border-b border-slate-700/50">
          <div className="max-w-6xl mx-auto px-4 py-3">
            <nav className="flex items-center gap-2 text-sm" aria-label="Breadcrumb">
              <Link to="/" className="text-gray-300 hover:text-white transition-colors">
                Home
              </Link>
              <ChevronRight className="w-4 h-4 text-gray-500" />
              <span className="text-blue-400 font-medium">Tools</span>
            </nav>
          </div>
        </div>

        {/* Hero */}
        <div className="bg-gradient-to-b from-slate-900/0 to-slate-900/50 py-8 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500/20 border border-blue-500/30 rounded-full text-blue-300 text-sm mb-6">
                <Wrench className="w-4 h-4" />
                <span>{baseTools.length} Free Tools</span>
              </div>

              <h1 className="text-2xl sm:text-4xl md:text-5xl font-bold text-white mb-4">
                Free Data Engineering Calculators &amp; Tools
              </h1>

              <p className="text-base sm:text-xl text-gray-300 max-w-2xl mx-auto">
                Estimate cloud costs, size Kafka, Spark and Parquet workloads, and run everyday
                SQL, regex and cron utilities. Every tool runs in your browser with no login.
              </p>
            </motion.div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4">
          {/* Every paid Tools Hub listing shows here, each labeled. */}
          <SponsorPlacement
            placementFilter="directory"
            showAll
            category="tools"
            slug="tools"
            className="mt-0 mb-8"
          />
        </div>

        {/* Tool cards grid */}
        <div className="max-w-6xl mx-auto px-4 pb-12">
          {/* Enhanced Filter Section (Non-sticky: scrolls naturally with page) */}
          <div className="mb-8 rounded-2xl border border-white/10 bg-slate-900/60 p-4 sm:p-5 shadow-xl shadow-slate-950/30 backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Filter by Category
              </span>
              {(category !== 'all' || stage) && (
                <button
                  type="button"
                  onClick={() => {
                    setCategory('all');
                    setStage('');
                  }}
                  className="text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors"
                >
                  Clear all filters ×
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {TOOL_CATEGORIES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id)}
                  className={`compact-control rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    category === item.id
                      ? 'border border-blue-400/60 bg-blue-600 text-white shadow-md shadow-blue-600/30'
                      : 'border border-white/10 bg-slate-800/80 text-slate-300 hover:border-white/20 hover:bg-slate-700/80 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="mt-4 pt-3.5 border-t border-white/10 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-400 mr-1 shrink-0">
                Data Stack Stage:
              </span>
              {TOOL_STAGES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStage(item.id)}
                  className={`compact-control rounded-full px-3 py-1 text-xs font-medium transition-all ${
                    stage === item.id
                      ? 'bg-purple-600/30 text-purple-200 border border-purple-400/50 shadow-sm shadow-purple-900/30'
                      : 'border border-white/5 bg-slate-800/40 text-slate-400 hover:border-white/15 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {activeStage && (
              <div className="mt-3 flex items-center justify-between rounded-lg border border-purple-500/20 bg-purple-500/10 px-3 py-2 text-xs text-purple-200">
                <span>
                  Filtering by <strong>{activeStage.label}</strong> stage: {activeStage.hint}
                </span>
                <button
                  type="button"
                  onClick={() => setStage('')}
                  className="ml-2 font-bold text-purple-300 hover:text-white"
                  title="Remove stage filter"
                >
                  ×
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            {visibleTools.map((tool, idx) => {
              const Icon = TOOL_ICONS[tool.icon] || Wrench;
              const cardInner = (
                <div className="flex items-start gap-4">
                  <div className="shrink-0 w-12 h-12 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center">
                    <Icon className="w-6 h-6 text-blue-300" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-xl font-semibold text-white group-hover:text-blue-400 transition-colors flex items-center gap-2">
                      {tool.title}
                      {tool.external && (
                        <ExternalLink
                          className="w-4 h-4 text-blue-300/70"
                          aria-label="Opens in a new tab"
                        />
                      )}
                    </h2>
                    <p className="text-sm text-blue-300/80 mt-1">{tool.tagline}</p>
                    <p className="hidden text-gray-300 text-sm mt-3 sm:block">{tool.description}</p>
                    <p className="text-xs text-gray-400 mt-2 sm:mt-3">
                      <span className="font-semibold text-gray-300">Best for:</span>{' '}
                      {tool.primaryFor}
                    </p>
                    <div className="mt-4 inline-flex items-center gap-1 text-blue-400 text-sm font-medium group-hover:gap-2 transition-all">
                      {tool.external ? 'Launch tool' : 'Open tool'}{' '}
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                </div>
              );

              const cardClass =
                'card-3d group block bg-slate-800/60 hover:bg-slate-800/90 border border-slate-700/80 hover:border-blue-400/50 rounded-2xl p-5 sm:p-6 h-full shadow-lg shadow-slate-950/20 hover:shadow-2xl hover:shadow-blue-950/30 transition-all duration-200';

              return (
                <motion.div
                  key={tool.slug}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: idx * 0.05 }}
                >
                  {tool.external ? (
                    <a
                      href={tool.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cardClass}
                    >
                      {cardInner}
                    </a>
                  ) : (
                    <Link to={`/tools/${tool.slug}`} className={cardClass}>
                      {cardInner}
                    </Link>
                  )}
                </motion.div>
              );
            })}
          </div>
          {visibleTools.length === 0 && (
            <p className="mt-6 text-center text-sm text-slate-400">
              No tools in this filter.{' '}
              <button type="button" onClick={() => { setCategory('all'); setStage(''); }} className="text-blue-400 hover:underline">
                Show all
              </button>
            </p>
          )}
        </div>

        {/* Pipeline lineage: how the tools connect along the data path */}
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="bg-slate-800/40 border border-slate-700/50 rounded-2xl p-6 md:p-8">
            <h2 className="text-2xl font-bold text-white mb-2">How the tools connect</h2>
            <p className="text-gray-300 mb-6 max-w-3xl">
              Tools are grouped by the stage of the data path they help with. Each tool page also
              lists what usually comes before it and what uses its output, so one estimate can feed
              the next.
            </p>
            <ol className="grid grid-cols-1 gap-3 list-none p-0 m-0 md:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
              {stageGroups.map(({ st, inStage }, i) => {
                return (
                  <li key={st.id} className="rounded-xl border border-slate-700/60 bg-slate-900/40 p-4">
                    <div className="text-xs font-mono text-blue-300">{i + 1}. {st.label}</div>
                    <div className="text-[11px] text-slate-400 mb-2">{st.hint}</div>
                    <ul className="space-y-1.5 text-sm list-none p-0 m-0">
                      {inStage.map((t) => (
                        <li key={t.slug}>
                          <Link to={`/tools/${t.slug}`} className="text-gray-200 hover:text-blue-300 hover:underline">
                            {t.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ol>
            {lineageExamples.length > 0 && (
              <div className="mt-6">
                <h3 className="text-sm font-semibold text-white mb-2">Common hand-offs</h3>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5 text-sm text-gray-300 list-none p-0 m-0">
                  {lineageExamples.map(([from, to, why]) => (
                    <li key={`${from.slug}-${to.slug}`}>
                      <Link to={`/tools/${from.slug}`} className="text-blue-400 hover:underline">{from.title}</Link>
                      {' \u2192 '}
                      <Link to={`/tools/${to.slug}`} className="text-blue-400 hover:underline">{to.title}</Link>
                      <span className="text-gray-400">: {why}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* How to choose */}
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="bg-slate-800/40 border border-slate-700/50 rounded-2xl p-6 md:p-8">
            <h2 className="text-2xl font-bold text-white mb-3">Which tool should I use?</h2>
            <ul className="text-gray-300 space-y-2 list-disc pl-5">
              <li>
                <strong className="text-white">Planning a new Snowflake workload?</strong> Use the{' '}
                <Link to="/tools/snowflake-cost-calculator" className="text-blue-400 hover:underline">
                  Snowflake Cost Calculator
                </Link>{' '}
                to model warehouse size, auto-suspend, storage, and serverless credit spend.
              </li>
              <li>
                <strong className="text-white">Comparing cloud data warehouses?</strong> Use the{' '}
                <Link to="/tools/cloud-data-warehouse-cost-comparison" className="text-blue-400 hover:underline">
                  Cloud Warehouse Cost Comparison
                </Link>{' '}
                for side-by-side Snowflake vs BigQuery vs Databricks pricing on the same workload profile.
              </li>
              <li>
                <strong className="text-white">Budgeting for Databricks or BigQuery?</strong> The{' '}
                <Link to="/tools/databricks-cost-calculator" className="text-blue-400 hover:underline">
                  Databricks Cost Calculator
                </Link>{' '}
                and{' '}
                <Link to="/tools/bigquery-cost-calculator" className="text-blue-400 hover:underline">
                  BigQuery Cost Calculator
                </Link>{' '}
                estimate monthly spend with platform-specific DBU, slot, and on-demand TB models.
              </li>
              <li>
                <strong className="text-white">Practicing or validating SQL queries?</strong> The{' '}
                <Link to="/tools/sql-playground" className="text-blue-400 hover:underline">
                  SQL Playground
                </Link>{' '}
                runs window functions, CTEs, and QUALIFY directly in your browser on DuckDB-WASM.
              </li>
              {!ADSENSE_REVIEW_MODE && (
                <>
                  <li>
                    <strong className="text-white">Sizing a data lake?</strong> Estimate file size with the{' '}
                    <Link to="/tools/parquet-storage-estimator" className="text-blue-400 hover:underline">
                      Parquet Storage Size Estimator
                    </Link>
                    , then price it with the{' '}
                    <Link to="/tools/s3-storage-cost-calculator" className="text-blue-400 hover:underline">
                      S3 Storage Cost Calculator
                    </Link>
                    .
                  </li>
                  <li>
                    <strong className="text-white">Designing streaming or Spark jobs?</strong> Use the{' '}
                    <Link to="/tools/kafka-partition-calculator" className="text-blue-400 hover:underline">
                      Kafka Partition Calculator
                    </Link>{' '}
                    and the{' '}
                    <Link to="/tools/spark-executor-sizing-calculator" className="text-blue-400 hover:underline">
                      Spark Executor Sizing Calculator
                    </Link>
                    .
                  </li>
                </>
              )}
            </ul>
          </div>
        </div>

        {/* Related Cheat Sheets — cross-link to reference material */}
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="flex items-center gap-2 mb-6">
            <BookOpen className="w-6 h-6 text-blue-400" />
            <h2 className="text-2xl font-bold text-white">Related cheat sheets</h2>
          </div>
          <p className="text-gray-400 mb-6 max-w-3xl">
            Tools turn concepts into numbers, but you still need the concepts. Pair each calculator
            with the matching reference cheat sheet — all free, all indexed for fast lookup.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
                className="group bg-slate-800/40 border border-slate-700/50 hover:border-blue-500/60 rounded-xl p-5 transition-all"
              >
                <div className="flex items-start justify-between mb-2">
                  <h3 className="text-white font-semibold group-hover:text-blue-300">
                    {sheet.title}
                  </h3>
                  <ChevronRight className="w-4 h-4 text-gray-500 group-hover:text-blue-400 shrink-0 mt-1" />
                </div>
                <p className="text-xs text-gray-500">
                  Pairs with: <span className="text-gray-400">{sheet.pair}</span>
                </p>
              </Link>
            ))}
          </div>
          <div className="mt-6 text-center">
            <Link
              to="/cheatsheets"
              className="inline-flex items-center gap-1 text-sm text-blue-400 hover:text-blue-300 font-medium"
            >
              Browse all cheat sheets <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* FAQ */}
        <div className="max-w-6xl mx-auto px-4 py-8">
          <h2 className="text-2xl font-bold text-white mb-6">Frequently asked questions</h2>
          <div className="space-y-4">
            {FAQS.map((f, i) => (
              <div
                key={i}
                className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-5"
              >
                <h3 className="text-white font-semibold mb-2">{f.q}</h3>
                <p className="text-gray-300 text-sm leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="max-w-6xl mx-auto px-4 pb-16">
          <div className="bg-gradient-to-r from-blue-500/20 to-purple-500/20 border border-blue-500/30 rounded-2xl p-8 text-center">
            <Sparkles className="w-10 h-10 text-blue-400 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">
              Want deeper data engineering guidance?
            </h2>
            <p className="text-gray-300 mb-6 max-w-xl mx-auto">
              Read our in-depth articles on Snowflake, Databricks, BigQuery, dbt, and data
              engineering best practices — built for engineers shipping to production.
            </p>
            <Link
              to="/articles"
              className="inline-flex items-center gap-2 px-6 py-3 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-xl transition-colors"
            >
              Browse All Articles
              <ChevronRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
