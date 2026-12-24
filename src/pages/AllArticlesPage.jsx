// src/pages/AllArticlesPage.jsx — Filter Rail Batch 1 (Hub A).
// Corpus = lazy facet records (title/excerpt/image/date/reading time +
// pillar/platform/topic/format/level/read-time facets), so filtering is
// instant and the static grouped index lists exactly the same articles.
// Regenerate tags on publish (batch1/generate_facets.py). URL state:
// ?q=&pillar=&platform=&topic=&format=&level=&read=&sort=&page=&view=
// (legacy ?search= honoured). OR within a facet, AND across facets.
// No tallies in UI; articles stay indexable, canonical is the bare hub.
import React, { useEffect, useMemo, useState, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Grid, List, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import PostCard from '@/components/PostCard';
import MetaTags from '@/components/SEO/MetaTags';
import { generateBreadcrumbs, SITE_CONFIG } from '@/lib/seoConfig';
import { ADSENSE_REVIEW_MODE } from '@/data/adsenseQualityGate';
import FilterRail, { ActiveFilterChips } from '@/components/hybrid/FilterRail';
import {
  loadFacetRecords, facetOptions, facetLabel, matchesQuery,
  paramList, withParam, toggleParam, passesFacet,
} from '@/lib/pseo/facetTags';
import { formatStoryDate } from '@/components/editorial/storyMeta';
import DarkNewsletterBlock from '@/components/hybrid/DarkNewsletterBlock';
import { useCategories } from '@/hooks/useWordPress';
import { ARTICLE_CATEGORIES } from '@/data/articleCategories';

const AdPlacement = React.lazy(() => import('@/components/AdPlacement'));
const PAGE_SIZE = 24;
const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'updated', label: 'Recently updated' },
  { value: 'az', label: 'A–Z' },
  { value: 'shortest', label: 'Shortest read' },
];
const FACETS = [
  { param: 'pillar', heading: 'Pillar', values: (f) => [f.pillar] },
  { param: 'platform', heading: 'Platform', values: (f) => f.platforms },
  { param: 'topic', heading: 'Topic', values: (f) => f.topics },
  { param: 'format', heading: 'Format', values: (f) => [f.format] },
  { param: 'level', heading: 'Level', values: (f) => [f.level] },
  { param: 'read', heading: 'Reading time', values: (f) => [f.readingTimeBand] },
];

const AllArticlesPage = () => {
  const [params, setParams] = useSearchParams();
  const [records, setRecords] = useState(null);
  const { categories } = useCategories();
  const liveCategories = categories
    .filter((c) => c.slug && c.slug !== 'announcements' && c.count > 0)
    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  // Fall back to the static list when the WP API is unreachable so the
  // browse chips match the SSG hub instead of rendering empty.
  const browseCategories = liveCategories.length ? liveCategories : ARTICLE_CATEGORIES;
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let live = true;
    loadFacetRecords('articles')
      .then((r) => { if (live) setRecords(r); })
      .catch(() => { if (live) setLoadError(true); });
    return () => { live = false; };
  }, []);

  const query = params.get('q') ?? params.get('search') ?? '';
  const sort = SORTS.some((s) => s.value === params.get('sort')) ? params.get('sort') : 'newest';
  const view = params.get('view') === 'grid' ? 'grid' : 'list';
  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
  const selected = Object.fromEntries(FACETS.map((f) => [f.param, paramList(params, f.param)]));

  const setParam = (key, value) => {
    let next = withParam(params, key, value);
    next = withParam(next, 'search', '');
    if (key !== 'page') next = withParam(next, 'page', '');
    setParams(next, { replace: true });
  };
  const toggle = (key, value) => {
    let next = toggleParam(params, key, value);
    next = withParam(next, 'page', '');
    setParams(next, { replace: true });
  };
  const clearAll = () => setParams(new URLSearchParams(), { replace: true });

  const filtered = useMemo(() => {
    if (!records) return [];
    let out = records.filter((r) =>
      FACETS.every((f) => passesFacet(selected[f.param], f.values(r.facets))));
    if (query.trim()) {
      out = out.filter((r) => matchesQuery(
        `${r.title} ${r.excerpt} ${(r.keywords || []).join(' ')} ` +
        FACETS.flatMap((f) => f.values(r.facets)).map(facetLabel).join(' '), query));
    }
    const by = {
      newest: (a, b) => String(b.date).localeCompare(String(a.date)) || a.title.localeCompare(b.title),
      updated: (a, b) => String(b.modified).localeCompare(String(a.modified)) || a.title.localeCompare(b.title),
      az: (a, b) => a.title.localeCompare(b.title),
      shortest: (a, b) => (a.readingTimeMinutes - b.readingTimeMinutes) || a.title.localeCompare(b.title),
    };
    return [...out].sort(by[sort]);
    // selected is rebuilt each render; params is the real dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [records, params, query, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const filtering = Boolean(query.trim()) || FACETS.some((f) => selected[f.param].length);

  const groups = records ? FACETS.map((f) => ({
    key: f.param, heading: f.heading, selected: selected[f.param],
    onToggle: (v) => toggle(f.param, v),
    options: facetOptions(records, (r) => f.values(r.facets)),
  })) : [];
  const chips = FACETS.flatMap((f) => selected[f.param].map((v) => ({
    key: `${f.param}:${v}`, label: facetLabel(v), onRemove: () => toggle(f.param, v),
  })));

  return (
    <>
      <MetaTags
        title="All Articles"
        description="Browse all articles and tutorials on DataEngineer Hub. Find content on data engineering, Snowflake, AWS, Azure, Databricks, Salesforce, SQL, Python, Airflow, dbt, and analytics."
        keywords="data engineering articles, tutorials, blog posts, Snowflake, AWS, Azure, Databricks, Salesforce, SQL, Python, lakehouse, delta lake, data cloud"
        breadcrumbs={generateBreadcrumbs('/articles', 'All Articles')}
        collectionPageSchema={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'All Articles - DataEngineer Hub',
          description: 'Browse all articles and tutorials on DataEngineer Hub covering data engineering, Snowflake, AWS, Azure, Databricks, Salesforce, SQL, Python, Airflow, dbt, and analytics.',
          url: `${SITE_CONFIG.url}/articles`,
          isPartOf: { '@type': 'WebSite', name: SITE_CONFIG.name, url: SITE_CONFIG.url },
        }}
      />
      <div className="pb-10 pt-1">
        <div className="container deh-host mx-auto px-6">
          <header className="mx-auto deh-frame border-b-2 border-ink pb-6 pt-8">
            <p className="kicker mb-3">The archive</p>
            <h1 className="font-serif text-[34px] font-semibold leading-tight text-ink sm:text-[42px]">
              {query.trim() ? `Results for "${query.trim()}"` : 'All articles'}
            </h1>
            <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-ink-body">
              {ADSENSE_REVIEW_MODE ? (
                'Long-form notes on Snowflake, dbt, Apache Airflow, AWS, Python and SQL, newest first.'
              ) : (
                <>
                  Long-form notes on{' '}
                  <Link to="/category/snowflake" className="text-rust-600 underline decoration-rust-200 underline-offset-2">Snowflake</Link>,{' '}
                  <Link to="/category/dbt" className="text-rust-600 underline decoration-rust-200 underline-offset-2">dbt</Link>,{' '}
                  <Link to="/category/airflow" className="text-rust-600 underline decoration-rust-200 underline-offset-2">Apache Airflow</Link>,{' '}
                  <Link to="/category/aws" className="text-rust-600 underline decoration-rust-200 underline-offset-2">AWS</Link>,{' '}
                  <Link to="/category/python" className="text-rust-600 underline decoration-rust-200 underline-offset-2">Python</Link> and{' '}
                  <Link to="/category/sql" className="text-rust-600 underline decoration-rust-200 underline-offset-2">SQL</Link>, newest first.
                </>
              )}
            </p>
            <form onSubmit={(e) => e.preventDefault()} className="mt-6 flex max-w-xl gap-2" role="search">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                <Input
                  type="search" placeholder="Search by tool, error or topic"
                  value={query} onChange={(e) => setParam('q', e.target.value)}
                  className="h-11 rounded border-paper-500 bg-paper-50 pl-10 text-ink placeholder:text-ink-faint focus:border-ink"
                  aria-label="Search articles"
                />
              </div>
              {query && (
                <Button type="button" variant="outline" onClick={() => setParam('q', '')}
                  className="h-11 rounded" aria-label="Clear search">
                  <X className="h-4 w-4" />
                </Button>
              )}
            </form>
          </header>

          <div className="mx-auto mt-8 grid deh-frame gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
            <FilterRail
              groups={groups} activeChips={chips} onClearAll={clearAll}
              sort={{ value: sort, options: SORTS, onChange: (v) => setParam('sort', v === 'newest' ? '' : v) }}
            />
            <div className="min-w-0">
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <ActiveFilterChips chips={chips} onClearAll={clearAll} />
                <span className="ml-auto flex items-center gap-2">
                  <button type="button" onClick={() => setParam('view', '')} aria-pressed={view === 'list'}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded border ${view === 'list' ? 'border-ink bg-ink text-paper' : 'border-paper-500 text-ink-muted hover:text-ink'}`}
                    aria-label="Switch to list view" title="List view">
                    <List className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => setParam('view', 'grid')} aria-pressed={view === 'grid'}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded border ${view === 'grid' ? 'border-ink bg-ink text-paper' : 'border-paper-500 text-ink-muted hover:text-ink'}`}
                    aria-label="Switch to grid view" title="Grid view">
                    <Grid className="h-4 w-4" />
                  </button>
                </span>
              </div>

              {!records && !loadError && (
                <div aria-label="Loading articles" className="space-y-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-24 animate-pulse rounded-2xl border border-paper-500 bg-paper-50" />
                  ))}
                </div>
              )}
              {loadError && (
                <div className="rounded-2xl border border-paper-500 bg-paper-50 p-8 text-center">
                  <p className="font-serif text-2xl font-semibold">The archive could not load.</p>
                  <Button type="button" onClick={() => window.location.reload()} className="mt-4">Try again</Button>
                </div>
              )}
              {records && filtered.length === 0 && (
                <div className="rounded-2xl border border-paper-500 bg-paper-50 p-8 text-center">
                  <p className="font-serif text-2xl font-semibold">No articles match those filters.</p>
                  <p className="mt-2 text-ink-muted">Try removing a filter, or search for a tool or topic instead.</p>
                  {filtering && <Button type="button" onClick={clearAll} className="mt-4">Clear all filters</Button>}
                </div>
              )}
              {records && filtered.length > 0 && (view === 'grid' ? (
                <div className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2">
                  {pageRows.map((r) => (
                    <PostCard key={r.slug} post={{
                      id: r.slug, slug: r.slug, title: r.title, excerpt: r.excerpt,
                      image: r.image, date: r.date, category: facetLabel(r.facets.pillar),
                    }} />
                  ))}
                </div>
              ) : (
                <ol className="divide-y divide-paper-500 border-y border-paper-500">
                  {pageRows.map((r) => (
                    <li key={r.slug} className="grid gap-1 py-5 sm:grid-cols-[9.5rem_minmax(0,1fr)_6.5rem] sm:gap-6">
                      <p className="min-w-0 self-start font-mono text-[11px] uppercase tracking-wide text-rust-600 sm:pt-1.5">
                        <span className="block break-words">{facetLabel(r.facets.pillar)}</span>
                        <span className="mt-1 block normal-case tracking-normal text-ink-faint">
                          {r.readingTimeMinutes} min read
                        </span>
                      </p>
                      <div className="min-w-0">
                        <Link to={`/articles/${r.slug}`} reloadDocument={ADSENSE_REVIEW_MODE}
                          className="font-serif text-xl font-semibold leading-snug text-ink hover:text-rust-600">
                          {r.title}
                        </Link>
                        {r.excerpt && (
                          <p className="mt-1.5 text-[15px] leading-relaxed text-ink-muted [overflow-wrap:anywhere]">{r.excerpt}</p>
                        )}
                        {r.facets.platforms.length > 0 && (
                          <p className="mt-2 flex flex-wrap gap-1.5">
                            {r.facets.platforms.slice(0, 2).map((p) => (
                              <button key={p} type="button" onClick={() => toggle('platform', p)}
                                className="rounded-full border border-paper-500 bg-paper-50 px-2.5 py-0.5 text-[12px] font-semibold text-ink-muted hover:border-rust-400 hover:text-rust-600">
                                {facetLabel(p)}
                              </button>
                            ))}
                          </p>
                        )}
                      </div>
                      <time dateTime={r.date} className="font-mono text-[11px] text-ink-faint sm:pt-1.5 sm:text-right">
                        {formatStoryDate(r.date)}
                      </time>
                    </li>
                  ))}
                </ol>
              ))}

              <Suspense fallback={null}><AdPlacement /></Suspense>

              {records && totalPages > 1 && (
                <nav aria-label="Article pages" className="mt-10 flex flex-wrap items-center justify-center gap-2">
                  <Button variant="outline" size="sm" disabled={safePage === 1}
                    onClick={() => setParam('page', safePage - 1 > 1 ? String(safePage - 1) : '')}
                    aria-label="Previous page">
                    <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                  </Button>
                  {Array.from({ length: totalPages }).map((_, i) => i + 1)
                    .filter((n) => n === 1 || n === totalPages || Math.abs(n - safePage) <= 2)
                    .map((n, i, arr) => (
                      <React.Fragment key={n}>
                        {i > 0 && arr[i - 1] < n - 1 && <span aria-hidden="true" className="px-1 text-ink-faint">…</span>}
                        <Button variant={n === safePage ? 'default' : 'outline'} size="sm"
                          onClick={() => setParam('page', n > 1 ? String(n) : '')}
                          aria-label={`Go to page ${n}`}
                          aria-current={n === safePage ? 'page' : undefined}>
                          {n}
                        </Button>
                      </React.Fragment>
                    ))}
                  <Button variant="outline" size="sm" disabled={safePage === totalPages}
                    onClick={() => setParam('page', String(safePage + 1))} aria-label="Next page">
                    Next <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </nav>
              )}
            </div>
          </div>

          {/* Browse by category/tag — parity with the SSG articles hub:
              every category archive is linked from here so none is a
              sitemap-only orphan. Articles stay first; no counts. */}
          <section id="browse-by-category" className="mx-auto mt-14 deh-frame border-t-2 border-ink pt-8">
            <h2 className="font-serif text-[26px] font-semibold leading-tight text-ink">Browse by category</h2>
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-muted">
              Prefer one platform or discipline at a time? Each category hub collects its tutorials newest first.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {browseCategories.map((c) => (
                <Link
                  key={c.slug}
                  to={`/category/${c.slug}`}
                  className="rounded-full border border-rust-300 bg-rust-50 px-3.5 py-1.5 text-sm font-medium text-rust-700 transition-colors hover:border-rust-500 hover:text-rust-600"
                >
                  {c.name}
                </Link>
              ))}
            </div>
            <p className="mt-4 text-[15px] leading-relaxed text-ink-muted">
              Looking for a narrower topic — Iceberg, Cortex, cost optimisation?{' '}
              <Link to="/tag" className="font-semibold text-rust-600 underline decoration-rust-200 underline-offset-2">
                Browse by tag
              </Link>{' '}
              instead.
            </p>
          </section>
          {/* The one newsletter block, after the list and pagination.
              Layout/Footer render none, so this is the page's only one. */}
          <div className="mx-auto mt-14 deh-frame">
            <DarkNewsletterBlock source="articles_hub" />
          </div>
        </div>
      </div>
    </>
  );
};

export default AllArticlesPage;
