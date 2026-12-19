// src/pages/CheatSheetCategoryPage.jsx
// Category-scoped cheat-sheet listing. One page per category in CHEATSHEET_CATEGORIES.
// Examples: /cheatsheets/category/sql, /cheatsheets/category/interview.
// A "Editorial Journal" hub treatment (hybrid design, 19 Dec 2026):
// presentation only — data, meta/noindex gate, schemas and internal links
// unchanged; the substantive category copy now sits below the list.
// Hero + dark newsletter block are inline (no dependency on the parallel
// src/components/hybrid/ build).
import { useMemo, useState } from 'react';
import { useParams, Link, Navigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { ArrowLeft, ChevronRight, FileText, Clock, ArrowRight, CheckCircle, Loader2 } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';
import { CHEATSHEET_CATEGORIES, getCheatSheetsByCategory } from '@/data/cheatsheetData';
import { SITE_CONFIG } from '@/lib/seoConfig';
import { isAdSenseNoindexPath } from '@/data/adsenseQualityGate';
// Newsletter (same hooks as src/components/Newsletter.jsx)
import { useNewsletter } from '@/hooks/useWordPress';
import { useFormSpamGuard } from '@/hooks/useFormSpamGuard';
import { trackNewsletterSignup } from '@/utils/analytics';

// Category descriptions — substantive, category-specific copy (no thin boilerplate).
const CATEGORY_INTRO = {
  sql: {
    heading: 'SQL & Database Cheat Sheets',
    lede:
      'Reference cards for Snowflake SQL, window functions, semi-structured data (VARIANT/OBJECT/ARRAY), and interview-grade SQL patterns. Use these as copy-paste starters for real queries.',
    seoDesc:
      'SQL cheat sheets for data engineers: Snowflake SQL, window functions, semi-structured data, interview SQL patterns. Copy-paste query recipes.',
    body: (
      <>
        <p className="mb-4">
          These SQL references are organized by difficulty and dialect. If you are new to Snowflake
          but strong in Postgres, start with the Snowflake SQL cheat sheet and note the differences:
          TIMESTAMP_NTZ as default timestamp type, QUALIFY clause for post-aggregation filtering,
          VARIANT for JSON, and ZERO_IFNULL / NULLIFZERO helpers.
        </p>
        <p className="mb-4">
          For analytics work, the Window Functions cheat sheet is the highest-leverage read — one
          page covers ROW_NUMBER, RANK, DENSE_RANK, LAG/LEAD, LAST_VALUE, and frame clauses
          (ROWS BETWEEN ... ). Most SQL interview failures happen on window-function edge cases.
        </p>
      </>
    ),
  },
  orchestration: {
    heading: 'Orchestration & Tools Cheat Sheets',
    lede:
      'dbt, Airflow, Databricks — the core tools in every modern data engineering stack. These cheat sheets skip the marketing copy and focus on what you actually run in production.',
    seoDesc:
      'Orchestration cheat sheets: dbt commands, Airflow essentials, Databricks fundamentals. Production-ready references.',
    body: (
      <>
        <p className="mb-4">
          Orchestration is where pipelines break. The Airflow Essentials cheat sheet covers the
          specific operators, XCom patterns, and SLA/pool configurations that prevent 2 AM pages.
          The dbt Commands sheet is a CLI reference — every command, every flag, selector syntax,
          and the diff between <code>dbt build</code>, <code>dbt run</code>, and <code>dbt test</code>.
        </p>
        <p className="mb-4">
          If you are choosing tooling: dbt + Airflow is the default stack; Databricks is the pick
          when you need Spark (streaming, ML, heavy Python). Snowflake + dbt + Airflow scales to
          most analytics shops. Try the{' '}
          <Link to="/tools/dbt-cloud-cost-calculator" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500">
            dbt Cloud Cost Calculator
          </Link>{' '}
          to estimate whether managed dbt Cloud is cheaper than self-hosted.
        </p>
      </>
    ),
  },
  cloud: {
    heading: 'Cloud Platform Cheat Sheets',
    lede:
      'Snowflake, Databricks, and cloud infrastructure references. Cost levers, feature comparisons, and real-world sizing guidance.',
    seoDesc:
      'Cloud data platform cheat sheets: Snowflake, Databricks. Architecture, cost, performance tuning references.',
    body: (
      <>
        <p className="mb-4">
          Cloud data platforms are priced on consumption, so understanding exactly what consumes
          credits / DBUs is the difference between a $5k and $50k invoice. The Snowflake cost
          optimization reference covers warehouse sizing, auto-suspend, query pruning, result cache,
          clustering, and materialized views — the top 12 levers.
        </p>
        <p className="mb-4">
          For multi-cloud decisions, pair these cheat sheets with the{' '}
          <Link to="/tools/snowflake-cost-calculator" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500">
            Snowflake Cost Calculator
          </Link>
          {' '}and the{' '}
          <Link to="/tools/databricks-cost-calculator" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500">
            Databricks Cost Calculator
          </Link>
          {' '}to run apples-to-apples comparisons for your workload.
        </p>
      </>
    ),
  },
  programming: {
    heading: 'Programming Cheat Sheets',
    lede:
      'Python, PySpark, and language-specific references for data engineers. Syntax is the easy part — these focus on the idioms and gotchas that come up in real pipelines.',
    seoDesc:
      'Programming cheat sheets for data engineers: Python, PySpark. Real-world idioms and gotchas.',
    body: (
      <>
        <p className="mb-4">
          The Python for Data Engineers reference is opinionated: it favors pathlib over os.path,
          type hints over docstring contracts, dataclasses over dict for structured records, and
          pytest over unittest. For PySpark, the cheat sheet covers DataFrame operations, UDFs
          vs built-in functions, partition tuning, and the most common performance antipatterns.
        </p>
        <p className="mb-4">
          Pair with the{' '}
          <Link to="/cheatsheets/sql-window-functions" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500">
            SQL Window Functions
          </Link>
          {' '}sheet — in modern data engineering, you will use both SQL and Python, and the
          decision of where to do a transformation (warehouse SQL vs Python in orchestrator)
          is a recurring design call.
        </p>
      </>
    ),
  },
  architecture: {
    heading: 'Architecture Cheat Sheets',
    lede:
      'Data modeling, warehouse design, and architectural decisions. The patterns here outlast any specific vendor or SDK.',
    seoDesc:
      'Data architecture cheat sheets: modeling, dimensional design, warehouse architecture. Vendor-agnostic fundamentals.',
    body: (
      <>
        <p className="mb-4">
          Architecture decisions compound. A good dimensional model saves you from three years of
          ad-hoc joins; a bad one costs you two rewrites. The Data Modeling cheat sheet covers
          star/snowflake schemas, slowly-changing dimensions (Type 0-6), bridge tables, and
          junk-dimension patterns — with concrete Snowflake DDL.
        </p>
        <p className="mb-4">
          For production reliability, the architectural-grade Snowflake references also belong here:
          streams, tasks, and materialized views. The Cost Optimization reference doubles as an
          architecture guide because most cost issues are really architecture issues in disguise.
        </p>
      </>
    ),
  },
  interview: {
    heading: 'Interview Prep Cheat Sheets',
    lede:
      'Focused, role-specific interview references. Each sheet is structured around the actual question patterns that come up — not trivia.',
    seoDesc:
      'Data engineering interview cheat sheets: Snowflake, SQL, dbt, data modeling. Real interview question patterns.',
    body: (
      <>
        <p className="mb-4">
          Data engineering interviews have become more systems-oriented and less LeetCode. Expect
          to be asked about warehouse sizing trade-offs, partitioning/clustering choices,
          incremental model design, and cost optimization — in addition to SQL fluency. These
          cheat sheets are organized around those question types.
        </p>
        <p className="mb-4">
          The core 4-sheet interview bundle: Snowflake Interview Questions, SQL Interview Questions,
          Data Engineering Interview Questions, and the Snowflake-specific deep dives (Cost,
          Performance, Governance, Semi-Structured). Use the{' '}
          <Link to="/interview-prep" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500">
            Interview Prep Hub
          </Link>
          {' '}for a structured 2-week study plan.
        </p>
      </>
    ),
  },
  bestpractices: {
    heading: 'Best Practices Cheat Sheets',
    lede:
      'Conventions, guidelines, and code-review rubrics. What "good" looks like in a mature data engineering shop.',
    seoDesc:
      'Data engineering best practices: Snowflake, dbt, code review rubrics. What good looks like.',
    body: (
      <>
        <p className="mb-4">
          Best practices are contextual — a pre-Series-A startup and a FAANG-scale org should make
          different trade-offs on the same decision. These cheat sheets surface the underlying
          decision framework so you can apply it to your own scale and team.
        </p>
        <p className="mb-4">
          Two high-leverage reads: dbt Best Practices (layered models, tests at every layer,
          documentation as contracts) and Snowflake Best Practices (security, cost, performance
          defaults). Combined, they form the basis of most modern data-platform style guides.
        </p>
      </>
    ),
  },
};

const DIFFICULTY_COLORS = {
  Beginner: 'bg-[#EAF2E4] text-[#3F6212]',
  Intermediate: 'bg-[#F8E4D9] text-[#9C3A1A]',
  Advanced: 'bg-[#1B1A17] text-[#FAF8F4]',
};

function DarkNewsletterBlock() {
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState(null);
  const { subscribe, loading, error, success, pending, reset } = useNewsletter();
  const { checkSpam, recordSuccess, cooldownSecs, honeypotProps } = useFormSpamGuard('newsletter');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || loading) return;
    const check = checkSpam({ email: email.trim().toLowerCase() });
    if (check.blocked) {
      if (check.reason === 'duplicate') setNotice("You're already subscribed with this email! Check your inbox.");
      else if (check.reason === 'rate_limit') setNotice(null);
      return; // honeypot / too_fast: silent drop, as in Newsletter.jsx
    }
    setNotice(null);
    const result = await subscribe(email);
    if (result.success) {
      trackNewsletterSignup('cheatsheet_category');
      recordSuccess({ email: email.trim().toLowerCase() });
      setEmail('');
      setTimeout(() => reset(), 5000);
    }
  };

  const isBlocked = cooldownSecs > 0;

  return (
    <section className="rounded-[20px] bg-[#1B1A17] px-6 py-9 text-[#FAF8F4] sm:px-10 sm:py-11">
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#E2A487]">
        Data Stack Weekly
      </p>
      <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight">
        One sharp data engineering brief, every Friday.
      </h2>
      <p className="mt-3 max-w-xl leading-relaxed text-[#CFC7B8]">
        8–9 production write-ups reviewed, numbers included, vendor hype filtered out.
        Free, unsubscribe anytime.
      </p>
      {success ? (
        <p className="mt-6 inline-flex items-center gap-2 font-medium text-[#A7D7A0]">
          <CheckCircle className="h-5 w-5 shrink-0" />
          {pending
            ? 'Almost there: check your inbox (and spam folder) for a confirmation link.'
            : "You're subscribed. New articles will arrive by email."}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 flex max-w-xl flex-col gap-3 sm:flex-row" noValidate>
          <input {...honeypotProps} />
          <label htmlFor="cheatsheet-category-newsletter-email" className="sr-only">Email address</label>
          <input
            id="cheatsheet-category-newsletter-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            disabled={loading || isBlocked}
            className="flex-1 rounded-xl border border-[#45403A] bg-[#2A2721] px-4 py-3.5 text-[15px] text-[#FAF8F4] placeholder-[#8A8274] focus:border-[#B4441F] focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || isBlocked}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#B4441F] px-6 py-3.5 text-[15px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#9C3A1A] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Subscribing…</>
            ) : cooldownSecs > 0 ? (
              <>Wait {cooldownSecs}s</>
            ) : (
              'Subscribe free'
            )}
          </button>
        </form>
      )}
      {notice && <p className="mt-3 text-sm text-[#E8C98A]">{notice}</p>}
      {error && !success && <p className="mt-3 text-sm text-[#E8A08A]">{error}</p>}
      <p className="mt-4 text-sm text-[#8A8274]">
        Prefer to read first?{' '}
        <Link to="/weekly" className="font-semibold text-[#E2A487] underline underline-offset-2 hover:text-[#F0C6B2]">
          Browse Data Stack Weekly
        </Link>
      </p>
    </section>
  );
}

export default function CheatSheetCategoryPage() {
  const { categoryId } = useParams();

  const category = CHEATSHEET_CATEGORIES.find((c) => c.id === categoryId);
  const intro = CATEGORY_INTRO[categoryId];

  const sheets = useMemo(
    () => (category ? getCheatSheetsByCategory(categoryId) : []),
    [categoryId, category]
  );

  if (!category || !intro) {
    return <Navigate to="/cheatsheets" replace />;
  }

  const canonicalUrl = `${SITE_CONFIG.url}/cheatsheets/category/${categoryId}`;
  const hubUrl = `${SITE_CONFIG.url}/cheatsheets`;

  const itemListSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: intro.heading,
    itemListElement: sheets.map((s, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      url: `${SITE_CONFIG.url}/cheatsheets/${s.slug}`,
      name: s.title,
    })),
  };
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_CONFIG.url },
      { '@type': 'ListItem', position: 2, name: 'Cheat Sheets', item: hubUrl },
      { '@type': 'ListItem', position: 3, name: category.name, item: canonicalUrl },
    ],
  };
  const collectionPageSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: intro.heading,
    description: intro.seoDesc,
    url: canonicalUrl,
    isPartOf: { '@type': 'WebSite', url: SITE_CONFIG.url, name: SITE_CONFIG.name },
  };

  // Cross-links to sibling categories to spread link equity and aid discovery.
  const siblings = CHEATSHEET_CATEGORIES.filter((c) => c.id !== categoryId);

  const sheetMeta = (sheet) => (
    <span className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${DIFFICULTY_COLORS[sheet.difficulty] || DIFFICULTY_COLORS.Intermediate}`}>
        {sheet.difficulty}
      </span>
      <span className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-[0.1em] text-ink-faint">
        <FileText className="h-3.5 w-3.5" /> {sheet.sections?.length || 0} sections
      </span>
      <span className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-[0.1em] text-ink-faint">
        <Clock className="h-3.5 w-3.5" /> {sheet.lastUpdated}
      </span>
    </span>
  );

  return (
    <>
      <MetaTags
        title={`${intro.heading} — ${sheets.length} Free References`}
        description={intro.seoDesc}
        keywords={`${category.name} cheat sheet, data engineering ${category.name}, ${category.name} reference, ${category.name} interview`}
        url={`/cheatsheets/category/${categoryId}`}
        type="website"
        noindex={isAdSenseNoindexPath(`/cheatsheets/category/${categoryId}`)}
      />
      <Helmet>

        <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(itemListSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(collectionPageSchema)}</script>
      </Helmet>

      <div className="min-h-screen bg-paper text-ink">
        {/* Breadcrumb */}
        <div className="border-b border-paper-500">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3 text-sm sm:px-6">
            <Link to="/" className="text-ink-muted transition-colors hover:text-rust-600">Home</Link>
            <ChevronRight className="h-4 w-4 text-ink-faint" />
            <Link to="/cheatsheets" className="text-ink-muted transition-colors hover:text-rust-600">Cheat Sheets</Link>
            <ChevronRight className="h-4 w-4 text-ink-faint" />
            <span className="font-medium text-rust-600">{category.name}</span>
            <Link
              to="/cheatsheets"
              className="ml-auto inline-flex items-center gap-1 font-semibold text-rust-600 underline-offset-2 hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              All Cheat Sheets
            </Link>
          </div>
        </div>

        {/* Editorial hero */}
        <header className="mx-auto max-w-6xl px-4 pb-10 pt-12 text-center sm:px-6 sm:pt-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">
              Cheat Sheets · {category.name} · {sheets.length} {sheets.length === 1 ? 'sheet' : 'sheets'}
            </p>
            <h1 className="mx-auto mt-5 max-w-3xl font-serif text-[42px] font-semibold leading-[1.05] sm:text-6xl">
              {intro.heading}
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">
              {intro.lede}
            </p>

            {/* Sibling category chips with counts */}
            <nav className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-2" aria-label="Cheat sheet categories">
              <Link
                to="/cheatsheets"
                className="rounded-full border border-paper-500 bg-paper-50 px-4 py-2 text-sm font-semibold text-ink-body transition-colors hover:border-rust-400 hover:text-rust-600"
              >
                All cheat sheets
              </Link>
              {CHEATSHEET_CATEGORIES.map((c) =>
                c.id === categoryId ? (
                  <span
                    key={c.id}
                    aria-current="page"
                    className="rounded-full border border-ink bg-ink px-4 py-2 text-sm font-semibold text-paper"
                  >
                    {c.name} · {sheets.length}
                  </span>
                ) : (
                  <Link
                    key={c.id}
                    to={`/cheatsheets/category/${c.id}`}
                    className="rounded-full border border-paper-500 bg-paper-50 px-4 py-2 text-sm font-semibold text-ink-body transition-colors hover:border-rust-400 hover:text-rust-600"
                  >
                    {c.name} · {getCheatSheetsByCategory(c.id).length}
                  </Link>
                )
              )}
            </nav>
          </motion.div>
        </header>

        {/* Sheets — stacked editorial cards, first sheet featured */}
        <main className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b-2 border-ink pb-3">
            <h2 className="font-serif text-[28px] font-semibold leading-tight">
              All {category.name} cheat sheets
            </h2>
            <span className="font-mono text-xs uppercase tracking-[0.12em] text-ink-faint">
              {sheets.length} {sheets.length === 1 ? 'sheet' : 'sheets'}
            </span>
          </div>

          {sheets.length === 0 ? (
            <p className="py-12 text-center text-ink-muted">No cheat sheets in this category yet.</p>
          ) : (
            <>
              <Link
                to={`/cheatsheets/${sheets[0].slug}`}
                className="group mt-6 block rounded-2xl border border-paper-500 bg-paper-50 p-7 transition-colors hover:border-rust-400 sm:p-9"
              >
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-500">
                  Start here · First on the shelf
                </p>
                <h3 className="mt-3 font-serif text-4xl font-semibold leading-tight group-hover:text-rust-600">
                  {sheets[0].title}
                </h3>
                <p className="mt-3 max-w-3xl text-[17px] leading-relaxed text-ink-body">
                  {sheets[0].shortDescription}
                </p>
                {sheetMeta(sheets[0])}
                <span className="mt-5 inline-flex items-center gap-1.5 font-bold text-rust-600">
                  Open the cheat sheet
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>

              {sheets.length > 1 && (
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {sheets.slice(1).map((sheet) => (
                    <Link
                      key={sheet.slug}
                      to={`/cheatsheets/${sheet.slug}`}
                      className="group flex items-start justify-between gap-4 rounded-2xl border border-paper-500 bg-paper-50 p-6 transition-colors hover:border-rust-400"
                    >
                      <span>
                        <span className="font-serif text-xl font-semibold leading-snug group-hover:text-rust-600">
                          {sheet.title}
                        </span>
                        <span className="mt-1.5 line-clamp-3 block text-sm leading-relaxed text-ink-muted">
                          {sheet.shortDescription}
                        </span>
                        {sheetMeta(sheet)}
                      </span>
                      <ArrowRight className="mt-1.5 h-5 w-5 shrink-0 text-ink-faint transition-all group-hover:translate-x-1 group-hover:text-rust-500" />
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}
        </main>

        {/* Substantive category copy — kept, moved below the usable list */}
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <div className="max-w-3xl">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">
              How to use these references
            </p>
            <h2 className="mt-3 font-serif text-3xl font-semibold">
              Reading the {category.name} shelf
            </h2>
            <div className="mt-4 leading-relaxed text-ink-body [&_code]:rounded-md [&_code]:bg-paper-300 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.92em]">
              {intro.body}
            </div>
            <p className="mt-2 leading-relaxed text-ink-body">
              Need the hands-on side? Our free calculators complement these cheat sheets —
              plug real numbers in and see the answers for your workload.{' '}
              <Link to="/tools" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500">
                Browse all tools
              </Link>
            </p>
          </div>
        </section>

        {/* Explore other categories */}
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6" aria-label="Explore other categories">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b-2 border-ink pb-3">
            <h2 className="font-serif text-[28px] font-semibold leading-tight">Explore other categories</h2>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {siblings.map((c) => (
              <Link
                key={c.id}
                to={`/cheatsheets/category/${c.id}`}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-paper-500 bg-paper-50 px-6 py-5 transition-colors hover:border-rust-400"
              >
                <span>
                  <span className="block font-serif text-xl font-semibold leading-snug group-hover:text-rust-600">
                    {c.name}
                  </span>
                  <span className="mt-1 block font-mono text-xs uppercase tracking-[0.1em] text-ink-faint">
                    {getCheatSheetsByCategory(c.id).length} sheets
                  </span>
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-ink-faint transition-all group-hover:translate-x-1 group-hover:text-rust-500" />
              </Link>
            ))}
          </div>
        </section>

        {/* Dark newsletter block */}
        <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <DarkNewsletterBlock />
        </div>
      </div>
    </>
  );
}
