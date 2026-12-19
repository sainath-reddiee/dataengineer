import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Search, X } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import { generateBreadcrumbs, SITE_CONFIG } from '@/lib/seoConfig';
import { getResolvedRelated } from '@/lib/pseo/corpusLoader';
import RelatedLinks from '@/components/RelatedLinks';
import { truncateMetaDescription, guideHubTitle, guideHubDescription, canonicalFor } from '@/lib/pseo/pageMeta';

// How-to task matrix + error-fix guides (pSEO Batch 1, 19 Dec 2026).
// Held noindex behind the AdSense gate (see adsenseQualityGate.js) until approval.
//
// Hybrid design (surface 4/6), presentation only — data loading, meta,
// noindex (via MetaTags/gate), links and related-resolution are unchanged:
//   hub    = A editorial hero + C dense index, grouped by platform,
//            filterable by platform chip + search (client-side, as data allows)
//   detail = B docs shell (sibling rail / content / TOC + related),
//            TL;DR callout, dark code panels, dark newsletter block
// Shared hybrid components did not exist yet when this was built, so these
// are implemented inline with Tailwind semantic tokens (paper/ink/rust).
const HOWTO_FILES = ['snowflake', 'dbt', 'bigquery', 'databricks', 'airflow', 'duckdb', 'spark', 'trino', 'kafka', 'postgres', 'duckdb-batch4', 'spark-batch4', 'trino-batch4'];

async function loadGuides(kind) {
  if (kind === 'errors' || kind === 'reference') {
    const chunks = await Promise.all(
      [kind, 'batch4'].map((f) => import(`@/data/pseo/${kind}/${f}.json`).then((m) => m.default).catch(() => []))
    );
    return chunks.flat();
  }
  const chunks = await Promise.all(
    HOWTO_FILES.map((p) => import(`@/data/pseo/howto/${p}.json`).then((m) => m.default).catch(() => []))
  );
  return chunks.flat();
}

const KIND_LABEL = { 'how-to': 'How-to', errors: 'Error fix', reference: 'Reference' };

// Display/grouping-only platform normalisation: the corpora mix casings and
// vendor prefixes ("Google BigQuery" vs "bigquery", "Apache Kafka" vs
// "Kafka"). Grouping by the raw value would split one platform into two
// index sections. Guide data itself is never rewritten.
const PLATFORM_ALIASES = {
  'google bigquery': 'bigquery',
  'apache spark': 'spark',
  'apache kafka': 'kafka',
  postgresql: 'postgres',
};
const PLATFORM_LABELS = {
  snowflake: 'Snowflake', dbt: 'dbt', bigquery: 'BigQuery', databricks: 'Databricks',
  airflow: 'Airflow', duckdb: 'DuckDB', spark: 'Spark', 'spark-sql': 'Spark SQL',
  trino: 'Trino', kafka: 'Kafka', postgres: 'Postgres', python: 'Python',
  'delta lake / databricks': 'Delta Lake / Databricks',
  'databricks / spark': 'Databricks / Spark',
};
const platformKey = (platform) => {
  const raw = String(platform || 'Other').trim().toLowerCase();
  return PLATFORM_ALIASES[raw] || raw;
};
const platformLabel = (platform) =>
  PLATFORM_LABELS[platformKey(platform)] || String(platform || 'Other');

const slugifyId = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ---------------------------------- shared bits ---------------------------------- */

const NewsletterBlock = () => (
  <section className="rounded-3xl bg-[#1B1A17] px-6 py-9 text-[#FAF8F4] sm:px-10">
    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#E2A487]">Data Stack Weekly</p>
    <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
      <div className="max-w-xl">
        <h2 className="font-serif text-[28px] font-semibold leading-tight sm:text-[32px]">
          One sharp data engineering brief, every Friday.
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-[#CFC7B8]">
          8–9 production write-ups reviewed, numbers included, vendor hype filtered out.
        </p>
      </div>
      {/* Links to /weekly, where the real subscribe form lives — no fake form here. */}
      <Link
        to="/weekly"
        className="inline-flex items-center gap-2 rounded-xl bg-[#B4441F] px-5 py-3 text-[15px] font-bold text-[#FAF8F4] transition-colors hover:bg-[#9C3A1A]"
      >
        Subscribe free <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  </section>
);

const CodeBlock = ({ example }) => (
  <figure className="my-6 overflow-hidden rounded-2xl border border-[#3A352E] bg-[#201D19]">
    {(example.title || example.language) && (
      <figcaption className="flex items-center justify-between gap-4 border-b border-[#3A352E] px-4 py-2.5">
        <span className="min-w-0 truncate text-[13px] font-medium text-[#F1EBE2]">{example.title}</span>
        {example.language && (
          <span className="shrink-0 font-mono text-[11px] uppercase tracking-wide text-[#C98A6B]">{example.language}</span>
        )}
      </figcaption>
    )}
    <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-[#F1EBE2]">
      <code>{example.code}</code>
    </pre>
    {example.explanation && (
      <p className="border-t border-[#3A352E] px-4 py-3 text-[14px] leading-relaxed text-[#CFC7B8]">{example.explanation}</p>
    )}
  </figure>
);

const SectionList = ({ heading, items, numbered = false }) =>
  items?.length ? (
    <section id={slugifyId(heading)} className="mt-12 scroll-mt-24">
      <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">{heading}</h2>
      {items.map((item, i) =>
        typeof item === 'string' ? (
          <p key={i} className="mt-3 text-[16px] leading-relaxed text-ink-body">{item}</p>
        ) : (
          <div key={i} className="mt-7 flex gap-4">
            {numbered && (
              <span aria-hidden="true" className="mt-0.5 shrink-0 font-mono text-[13px] font-bold text-rust-600">
                {String(i + 1).padStart(2, '0')}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="font-serif text-[20px] font-semibold leading-snug text-ink">{item.title}</h3>
              <p className="mt-2 whitespace-pre-line text-[16px] leading-relaxed text-ink-body">{item.body}</p>
              {item.code && <CodeBlock example={{ code: item.code }} />}
            </div>
          </div>
        )
      )}
    </section>
  ) : null;

const BulletSection = ({ heading, items }) =>
  items?.length ? (
    <section id={slugifyId(heading)} className="mt-12 scroll-mt-24">
      <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">{heading}</h2>
      <ul className="mt-4 space-y-2.5">
        {items.map((p, i) => (
          <li key={i} className="flex gap-3 text-[16px] leading-relaxed text-ink-body">
            <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-rust-500" />
            <span>{p}</span>
          </li>
        ))}
      </ul>
    </section>
  ) : null;

/* ------------------------------------- hub ------------------------------------- */

export const PseoGuideHubPage = ({ kind }) => {
  const [guides, setGuides] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState(null);
  useEffect(() => {
    setLoaded(false);
    loadGuides(kind).then((all) => { setGuides(all); setLoaded(true); });
  }, [kind]);
  const title = guideHubTitle(kind);
  const breadcrumbs = generateBreadcrumbs(`/${kind}`, title);

  const platforms = useMemo(() => {
    const counts = new Map();
    guides.forEach((g) => {
      const key = platformKey(g.platform);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return [...counts.entries()]
      .map(([key, count]) => ({ key, count, label: PLATFORM_LABELS[key] || key }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [guides]);

  const filtered = useMemo(() => {
    let out = guides;
    if (selectedPlatform) out = out.filter((g) => platformKey(g.platform) === selectedPlatform);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      out = out.filter((g) =>
        g.title.toLowerCase().includes(q) ||
        (g.shortAnswer && g.shortAnswer.toLowerCase().includes(q)) ||
        platformLabel(g.platform).toLowerCase().includes(q)
      );
    }
    return out;
  }, [guides, searchQuery, selectedPlatform]);

  // Dense index grouped by platform, largest group first.
  const groups = useMemo(() => {
    const byKey = new Map();
    filtered.forEach((g) => {
      const key = platformKey(g.platform);
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push(g);
    });
    return [...byKey.entries()]
      .map(([key, items]) => ({ key, label: PLATFORM_LABELS[key] || key, items }))
      .sort((a, b) => b.items.length - a.items.length || a.label.localeCompare(b.label));
  }, [filtered]);

  const chipClass = (active) =>
    `inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
      active
        ? 'border-ink bg-ink text-paper'
        : 'border-paper-500 bg-paper-50 text-ink-body hover:border-ink-faint hover:text-ink'
    }`;

  return (
    <>
      <MetaTags title={title} description={guideHubDescription(kind)}
        type="website" url={canonicalFor(`/${kind}`)} breadcrumbs={breadcrumbs} />
      <div className="bg-paper px-4 pb-16 pt-6 text-ink sm:px-6">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs breadcrumbs={breadcrumbs} />

          {/* A — Editorial hero */}
          <header className="mx-auto max-w-3xl pb-10 pt-8 text-center sm:pt-12">
            <p className="kicker">
              {KIND_LABEL[kind] || kind}{loaded ? ` · ${guides.length} guides` : ''}
            </p>
            <h1 className="mt-4 font-serif text-[38px] font-semibold leading-[1.08] tracking-tight text-ink sm:text-[52px]">{title}</h1>
            <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-ink-muted">
              {loaded ? `${guides.length} guides. ` : ''}Written from production practice — what breaks, what I check first, and the code I actually run.
            </p>
            <div className="relative mx-auto mt-8 max-w-xl text-left">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Filter ${KIND_LABEL[kind]?.toLowerCase() || kind} guides…`}
                aria-label={`Search ${title}`}
                className="w-full rounded-2xl border border-paper-500 bg-paper-50 py-3.5 pl-12 pr-11 text-[16px] text-ink shadow-[0_10px_30px_rgba(80,55,20,0.08)] placeholder:text-ink-faint focus:border-rust-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-faint transition-colors hover:text-ink"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>
          </header>

          {/* Platform filter chips with counts */}
          {loaded && platforms.length > 1 && (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by platform">
              <button onClick={() => setSelectedPlatform(null)} className={chipClass(!selectedPlatform)} aria-pressed={!selectedPlatform}>
                All <span className={!selectedPlatform ? 'text-paper/70' : 'text-ink-faint'}>{guides.length}</span>
              </button>
              {platforms.map((p) => (
                <button
                  key={p.key}
                  onClick={() => setSelectedPlatform(selectedPlatform === p.key ? null : p.key)}
                  className={chipClass(selectedPlatform === p.key)}
                  aria-pressed={selectedPlatform === p.key}
                >
                  {p.label}
                  <span className={selectedPlatform === p.key ? 'text-paper/70' : 'text-ink-faint'}>{p.count}</span>
                </button>
              ))}
            </div>
          )}

          {loaded && (
            <p className="mt-5 font-mono text-[12px] uppercase tracking-wide text-ink-faint" aria-live="polite">
              Showing {filtered.length} of {guides.length}
              {selectedPlatform ? ` · ${PLATFORM_LABELS[selectedPlatform] || selectedPlatform}` : ''}
              {searchQuery.trim() ? ` · “${searchQuery.trim()}”` : ''}
            </p>
          )}

          {/* C — Dense grouped index (rows stack on mobile) */}
          {!loaded ? (
            <div className="mt-3 overflow-hidden rounded-2xl border border-paper-500 bg-paper-50" aria-busy="true">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="border-b border-paper-500/70 px-5 py-4 last:border-b-0">
                  <div className="h-4 w-2/5 animate-pulse rounded bg-paper-400" />
                  <div className="mt-2 h-3.5 w-4/5 animate-pulse rounded bg-paper-300" />
                </div>
              ))}
              <span className="sr-only">Loading guides…</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="mt-3 rounded-2xl border border-paper-500 bg-paper-50 px-6 py-14 text-center">
              <Search className="mx-auto mb-4 h-10 w-10 text-ink-faint" aria-hidden="true" />
              <p className="text-[17px] text-ink-muted">No guides found matching "{searchQuery}"</p>
              <button
                onClick={() => { setSearchQuery(''); setSelectedPlatform(null); }}
                className="mt-4 font-semibold text-rust-600 underline-offset-2 hover:underline"
              >
                Clear filters
              </button>
            </div>
          ) : (
            groups.map((group) => (
              <section key={group.key} className="mt-8 first:mt-3" aria-label={`${group.label} guides`}>
                <div className="flex items-baseline justify-between gap-4 pb-2">
                  <h2 className="font-serif text-[22px] font-semibold text-ink">{group.label}</h2>
                  <span className="font-mono text-[12px] uppercase tracking-wide text-ink-faint">
                    {group.items.length} {group.items.length === 1 ? 'guide' : 'guides'}
                  </span>
                </div>
                <div className="overflow-hidden rounded-2xl border border-paper-500 bg-paper-50">
                  <ul className="divide-y divide-paper-500/70">
                    {group.items.map((g) => (
                      <li key={g.slug}>
                        <Link
                          to={`/${kind}/${g.slug}`}
                          className="group grid grid-cols-[minmax(0,1fr)_28px] items-start gap-x-4 gap-y-1 px-4 py-3.5 transition-colors hover:bg-rust-50 focus-visible:bg-rust-50 sm:px-5 md:grid-cols-[minmax(240px,1fr)_minmax(0,1.6fr)_28px] md:items-center"
                        >
                          <span className="min-w-0 font-serif text-[16px] font-semibold leading-snug text-ink group-hover:text-rust-700">
                            {g.title}
                          </span>
                          <span className="col-span-2 line-clamp-2 min-w-0 text-[14px] leading-relaxed text-ink-muted md:col-span-1 md:line-clamp-1">
                            {g.shortAnswer}
                          </span>
                          <ArrowRight
                            className="row-start-1 mt-1 h-4 w-4 shrink-0 text-ink-faint transition-all group-hover:translate-x-0.5 group-hover:text-rust-600 md:row-auto md:mt-0"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            ))
          )}

          <div className="mt-12">
            <NewsletterBlock />
          </div>
        </div>
      </div>
    </>
  );
};

/* ----------------------------------- detail ----------------------------------- */

export const PseoGuidePage = ({ kind }) => {
  const { slug } = useParams();
  const [guide, setGuide] = useState(null);
  const [siblings, setSiblings] = useState([]);
  const [relatedLinks, setRelatedLinks] = useState(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    loadGuides(kind).then((all) => {
      const found = all.find((g) => g.slug === slug);
      if (found) {
        setGuide(found);
        // B-shell left rail: same-platform siblings from the corpus already
        // loaded for this page (no extra fetch), current page highlighted.
        setSiblings(all.filter((g) => platformKey(g.platform) === platformKey(found.platform)));
        getResolvedRelated(kind, slug).then(setRelatedLinks).catch(() => setRelatedLinks([]));
      } else setMissing(true);
    });
  }, [kind, slug]);

  if (missing) {
    return (
      <div className="bg-paper px-4 py-16 text-ink sm:px-6"><div className="mx-auto max-w-3xl">
        <h1 className="font-serif text-3xl font-semibold text-ink">Guide not found</h1>
        <p className="mt-3 text-ink-muted">Browse the <Link className="font-medium text-rust-600 underline underline-offset-2" to={`/${kind}`}>full list</Link>.</p>
      </div></div>
    );
  }
  if (!guide) return <div className="bg-paper px-4 py-16 text-ink-muted sm:px-6">Loading…</div>;

  const breadcrumbs = generateBreadcrumbs(`/${kind}/${slug}`, guide.title);
  const faqSchema = guide.faqs?.length ? {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: guide.faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  } : null;

  const toc = [
    guide.causes?.length && 'Causes',
    guide.steps?.length && 'Steps',
    guide.fixes?.length && 'Fixes',
    guide.codeExamples?.length && 'Code examples',
    guide.pitfalls?.length && 'What breaks',
    guide.prevention?.length && 'Prevention',
    guide.faqs?.length && 'Frequently asked questions',
  ].filter(Boolean);

  const RAIL_LIMIT = 14;
  const railSiblings = siblings.slice(0, RAIL_LIMIT);
  const railHiddenCount = siblings.length - railSiblings.length;

  return (
    <>
      <MetaTags title={guide.title} description={truncateMetaDescription(guide.shortAnswer)}
        keywords={(guide.keywords || []).join(', ')}
        type="article" url={canonicalFor(`/${kind}/${slug}`)}
        author={SITE_CONFIG.author.name}
        publishedTime={guide.lastUpdated} modifiedTime={guide.lastUpdated}
        category={guide.platform} tags={guide.keywords || []}
        optimizeDescription={false}
        breadcrumbs={breadcrumbs} faqSchema={faqSchema} />
      <div className="bg-paper px-4 pb-16 pt-6 text-ink sm:px-6">
        {/* B — Docs shell: rail / content / TOC+related. Single column on
            mobile: rail becomes a horizontal chip row, TOC hides, related
            stacks below the article. */}
        <div className="mx-auto grid max-w-7xl gap-x-10 lg:grid-cols-[220px_minmax(0,1fr)_260px] xl:gap-x-12">
          {/* Left rail — section + same-platform siblings */}
          <aside className="min-w-0 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:border-r lg:border-paper-500/70 lg:pr-6">
            <p className="kicker">{platformLabel(guide.platform)} · {KIND_LABEL[kind] || kind}</p>
            <nav aria-label={`${platformLabel(guide.platform)} guides`} className="mt-4">
              <Link
                to={`/${kind}`}
                className="block rounded-lg px-3 py-2 text-[14px] font-semibold text-ink-body transition-colors hover:bg-paper-300 hover:text-ink"
              >
                ← All {guideHubTitle(kind).replace(/^Data Engineering /, '').toLowerCase()}
              </Link>
              <ul className="mt-2 flex gap-2 overflow-x-auto pb-2 lg:block lg:space-y-0.5 lg:overflow-visible lg:pb-0">
                {railSiblings.map((g) => {
                  const current = g.slug === slug;
                  return (
                    <li key={g.slug} className="shrink-0 lg:shrink">
                      <Link
                        to={`/${kind}/${g.slug}`}
                        aria-current={current ? 'page' : undefined}
                        className={`block whitespace-nowrap rounded-full border px-3 py-1.5 text-[13px] transition-colors lg:whitespace-normal lg:rounded-lg lg:border-0 lg:px-3 lg:py-2 lg:text-[14px] lg:leading-snug ${
                          current
                            ? 'border-rust-300 bg-rust-50 font-bold text-rust-700'
                            : 'border-paper-500 text-ink-body hover:bg-paper-300 hover:text-ink'
                        }`}
                      >
                        {g.title}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {railHiddenCount > 0 && (
                <Link to={`/${kind}`} className="mt-2 hidden px-3 text-[13px] font-medium text-rust-600 underline-offset-2 hover:underline lg:block">
                  + {railHiddenCount} more in the index
                </Link>
              )}
            </nav>
            {/* At-a-glance table from real guide fields (corpus has no
                in-body tables; this keeps tables first-class honestly). */}
            <table className="mt-8 hidden w-full border-collapse overflow-hidden rounded-xl text-[13px] lg:table">
              <caption className="sr-only">Guide details</caption>
              <tbody className="[&_td]:border [&_td]:border-paper-500/70 [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:border-paper-500/70 [&_th]:bg-paper-300 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-mono [&_th]:text-[11px] [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-ink-muted">
                <tr><th scope="row">Platform</th><td className="text-ink-body">{platformLabel(guide.platform)}</td></tr>
                <tr><th scope="row">Section</th><td className="text-ink-body">{KIND_LABEL[kind] || kind}</td></tr>
                {guide.lastUpdated && (
                  <tr><th scope="row">Updated</th><td className="text-ink-body">{guide.lastUpdated}</td></tr>
                )}
              </tbody>
            </table>
          </aside>

          {/* Content */}
          <article className="min-w-0 pt-6 lg:pt-0">
            <Breadcrumbs breadcrumbs={breadcrumbs} />
            <p className="kicker mt-5">{platformLabel(guide.platform)} · {KIND_LABEL[kind] || kind}</p>
            <h1 className="mt-2 font-serif text-[34px] font-semibold leading-[1.12] tracking-tight text-ink sm:text-[42px]">{guide.title}</h1>
            <p className="mt-3 text-sm text-ink-muted">
              By {SITE_CONFIG.author.name}
              {guide.lastUpdated ? ` · Updated ${guide.lastUpdated}` : ''}
            </p>

            {/* TL;DR callout */}
            <div className="mt-6 rounded-2xl border border-rust-200 bg-rust-50 px-5 py-4">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-600">TL;DR</p>
              <p className="mt-2 text-[16px] leading-relaxed text-ink-body">{guide.shortAnswer}</p>
            </div>

            {guide.errorMessage && (
              <figure className="mt-6 overflow-hidden rounded-2xl border border-[#3A352E] bg-[#201D19]">
                <figcaption className="border-b border-[#3A352E] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wide text-[#C98A6B]">
                  The error
                </figcaption>
                <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-[#F1EBE2]"><code>{guide.errorMessage}</code></pre>
              </figure>
            )}
            <p className="mt-7 whitespace-pre-line text-[17px] leading-[1.75] text-ink-body">{guide.intro}</p>

            <SectionList heading="Causes" items={guide.causes} />
            <SectionList heading="Steps" items={guide.steps} numbered />
            <SectionList heading="Fixes" items={guide.fixes} numbered />

            {guide.codeExamples?.length > 0 && (
              <section id="code-examples" className="mt-12 scroll-mt-24">
                <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">Code examples</h2>
                {guide.codeExamples.map((ex, i) => <CodeBlock key={i} example={ex} />)}
              </section>
            )}

            <BulletSection heading="What breaks" items={guide.pitfalls} />
            <BulletSection heading="Prevention" items={guide.prevention} />

            {guide.faqs?.length > 0 && (
              <section id="frequently-asked-questions" className="mt-12 scroll-mt-24">
                <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">Frequently asked questions</h2>
                {guide.faqs.map((f, i) => (
                  <div key={i} className="mt-6">
                    <h3 className="font-serif text-[19px] font-semibold leading-snug text-ink">{f.question}</h3>
                    <p className="mt-1.5 text-[16px] leading-relaxed text-ink-body">{f.answer}</p>
                  </div>
                ))}
              </section>
            )}

            <div className="mt-14">
              <NewsletterBlock />
            </div>
          </article>

          {/* Right rail — TOC + related */}
          <aside className="min-w-0 pt-10 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:pt-0">
            {toc.length > 0 && (
              <nav aria-label="On this page" className="hidden lg:block">
                <p className="kicker">On this page</p>
                <ul className="mt-3 space-y-1 border-l border-paper-500">
                  {toc.map((heading) => (
                    <li key={heading}>
                      <a
                        href={`#${slugifyId(heading)}`}
                        className="-ml-px block border-l-2 border-transparent py-1 pl-3 text-[13.5px] text-ink-muted transition-colors hover:border-rust-500 hover:text-rust-700"
                      >
                        {heading}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            {relatedLinks?.length > 0 && (
              <div className="rounded-2xl border border-paper-500 bg-paper-50 px-5 pb-5 pt-1 lg:mt-8 [&_h2]:text-[18px] [&_section]:mt-5 [&_section]:border-t-0 [&_section]:pt-0">
                <RelatedLinks links={relatedLinks} className="text-rust-600 [&_a]:text-[14px] [&_a]:leading-snug [&_h2]:text-ink" />
              </div>
            )}
          </aside>
        </div>
      </div>
    </>
  );
};
