import { useEffect, useMemo, useRef } from 'react';
import { useStoryLite } from '@/hooks/useStoryLite';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, Clock3, ListChecks, ShieldCheck } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import { generateBreadcrumbs } from '@/lib/seoConfig';
import Newsletter from '@/components/Newsletter';
import PostCard from '@/components/PostCard';
import PostCardSkeleton from '@/components/PostCardSkeleton';
import FilterRail, { ActiveFilterChips } from '@/components/hybrid/FilterRail';
import { chipsFor, labelize, parseList, railGroups, railSearchInputClass, railSearchLabelClass, toggleValue, withList, withValue } from '@/lib/sectionsRevamp/facetState';
import { WEEKLY_ISSUES } from '@/data/sectionsRevamp/batch4Facets';
import { usePostsByTag } from '@/hooks/useWordPress';

const PERKS = [
  {
    icon: CalendarDays,
    title: 'Every Friday',
    text: 'One issue a week. No daily noise, no rewritten press releases.',
  },
  {
    icon: ListChecks,
    title: 'The items that matter',
    text: 'Pipelines, lakehouses, streaming, data quality, platforms and AI — the write-ups and releases worth a data engineer\'s time.',
  },
  {
    icon: Clock3,
    title: 'One sharp brief',
    text: 'What changed, who should care, and what I would actually do about it.',
  },
  {
    icon: ShieldCheck,
    title: 'Practitioner take',
    text: 'Written from production experience, with sources linked and honest cost and breakage notes.',
  },
];

// Archive search/filter: bring the results into view after a change
// settles (debounced, so typing is not interrupted mid-word). Skips the
// first render (shared ?q= links keep their landing position), skips
// while a filter checkbox has focus (toggling inside the mobile panel
// must not yank the panel away), and no-ops when results are already
// in view. Results containers carry scroll-mt-24 for the sticky header.
function useScrollResultsIntoView(ref, signature) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    const t = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      if (document.activeElement?.type === 'checkbox') return;
      const r = el.getBoundingClientRect();
      if (r.top >= 0 && r.top < window.innerHeight * 0.6) return;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }, 500);
    return () => clearTimeout(t);
  }, [ref, signature]);
}

// Archive search + platform/topic/action facets over structured issue items
// (WEEKLY_ISSUES). Issues without item metadata still appear unfiltered and
// in search/sort; a facet selection only matches issues whose items carry
// that value, so new issues must register items[] at publish time.
const WeeklyPage = () => {
  const [params, setParams] = useSearchParams();
  const { posts, loading, error, hasMore, loadMore } = usePostsByTag('data-stack-weekly', {
    per_page: 24,
  });
  const breadcrumbs = generateBreadcrumbs('/weekly', 'Data Stack Weekly');

  const selections = {
    platform: parseList(params, 'platform'),
    topic: parseList(params, 'topic'),
    action: parseList(params, 'action'),
  };
  const query = params.get('q') || '';
  const sort = params.get('sort') || 'newest';
  const filtering = Boolean(query || selections.platform.length || selections.topic.length || selections.action.length);

  const enriched = useMemo(
    () => (posts || []).map((post) => ({ post, facet: WEEKLY_ISSUES[post.slug] || null })),
    [posts],
  );

  const groups = useMemo(() => {
    const values = { platform: new Set(), topic: new Set(), action: new Set() };
    for (const { facet } of enriched) {
      for (const item of facet?.items || []) {
        values.platform.add(item.platform);
        values.topic.add(item.topic);
        values.action.add(item.action);
      }
    }
    // Hide a facet group until the archive uses at least two of its values.
    return ['platform', 'topic', 'action']
      .filter((id) => values[id].size >= 2)
      .map((id) => ({
        id,
        label: labelize(id),
        options: [...values[id]].sort().map((value) => ({ value, label: labelize(value) })),
      }));
  }, [enriched]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matched = enriched.filter(({ post, facet }) => {
      const items = facet?.items || [];
      for (const id of ['platform', 'topic', 'action']) {
        if (selections[id].length && !items.some((item) => selections[id].includes(item[id]))) return false;
      }
      if (!needle) return true;
      const haystack = [post.title, post.excerpt, facet?.topAction, ...items.map((i) => i.heading)]
        .filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(needle);
    });
    return sort === 'oldest' ? [...matched].reverse() : matched;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enriched, query, sort, params]);

  const onToggle = (groupId, value) =>
    setParams(withList(params, groupId, toggleValue(selections[groupId], value)), { replace: true });
  const clearAll = () => setParams(new URLSearchParams(sort !== 'newest' ? { sort } : {}), { replace: true });
  const chips = chipsFor(groups, selections, onToggle);
  const [latest, ...archive] = visible;
  const resultsRef = useRef(null);
  useScrollResultsIntoView(resultsRef, params.toString());
  const storyRef = useRef(null);
  // Rescan as issues load / filters change; revealed cards stay revealed.
  useStoryLite(storyRef, [visible.length, filtering, loading]);

  return (
    <>
      <MetaTags
        title="Data Stack Weekly: The Data Engineering Newsletter"
        description="Data Stack Weekly is a free Friday data engineering newsletter: the best engineering write-ups and stack changes across pipelines, lakehouses, streaming, data quality, platforms and AI — curated, with a practitioner take on each."
        keywords="data engineering weekly, data engineering newsletter, data pipelines, lakehouse, streaming, data quality, data platform, data stack digest"
        type="website"
        breadcrumbs={breadcrumbs}
      />
      <div className="px-4 pb-16 pt-10 sm:px-6 lg:px-0">
        <div ref={storyRef} className="mx-auto deh-frame">
          <Breadcrumbs breadcrumbs={breadcrumbs} />

          <header className="mt-4">
            <p className="kicker mb-3">The weekly digest</p>
            <h1 className="font-serif text-[34px] font-semibold leading-tight text-ink sm:text-[44px]">
              Data Stack Weekly
            </h1>
            <p className="mt-2 max-w-3xl text-[17px] leading-relaxed text-ink-muted">
              The best data engineering write-ups and stack changes, every Friday —
              curated for working data engineers. No hype, sources linked, my take on every item.
            </p>
          </header>

          <div className="mt-10 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
            {/* [&_.bottom-0]:static — FilterRail's mobile sticky footer
                otherwise sticks to the viewport bottom and covers the
                active-filter chips/results scrolling beneath it. */}
            <div className="min-w-0 [&_.bottom-0]:static [&>*]:h-full">
            <FilterRail
              groups={railGroups(groups, selections, onToggle)}
              activeChips={chips}
              onClearAll={clearAll}
              sort={{
                value: sort,
                onChange: (v) => setParams(withValue(params, 'sort', v === 'newest' ? '' : v), { replace: true }),
                options: [
                  { value: 'newest', label: 'Newest first' },
                  { value: 'oldest', label: 'Oldest first' },
                ],
              }}
            >
              <label className={railSearchLabelClass}>
                Search the archive
                <input type="search" value={query} onChange={(e) => setParams(withValue(params, 'q', e.target.value), { replace: true })} placeholder="Search issues and items…" aria-label="Search the archive" className={`${railSearchInputClass} mt-2`} />
              </label>
            </FilterRail>
            </div>
            <div ref={resultsRef} className="scroll-mt-24">
              <ActiveFilterChips chips={chips} onClearAll={clearAll} />
              <section>
                <h2 className="font-serif text-[28px] font-semibold text-ink">
                  {filtering ? 'Matching issues' : 'Latest issue'}
                </h2>

                {loading && !latest && (
                  <div className="mt-6 grid gap-8 md:grid-cols-2">
                    <PostCardSkeleton />
                    <PostCardSkeleton />
                  </div>
                )}

                {!loading && error && !latest && (
                  <p className="mt-6 text-[16px] text-ink-muted">
                    Issues could not load just now. Start with{' '}
                    <Link to="/articles/data-stack-weekly-2-inventory-is-not-authority" className="text-rust-600 underline">
                      Issue #2: Inventory is not authority
                    </Link>
                    .
                  </p>
                )}

                {!loading && !error && filtering && visible.length === 0 && (
                  <p className="mt-6 text-[16px] text-ink-muted">
                    No issues match these filters.{' '}
                    <button type="button" onClick={clearAll} className="text-rust-600 underline">Clear filters</button>
                    {' '}to browse the full archive.
                  </p>
                )}

                {latest && !filtering && (
                  <div data-story="stagger" className="mt-6 grid gap-8 md:grid-cols-2">
                    <PostCard post={latest.post} />
                    <div className="flex flex-col justify-center border-y border-paper-500 py-6">
                      <p className="kicker mb-2">Start here</p>
                      {latest.facet?.topAction && (
                        <p className="mb-3 text-[17px] leading-relaxed text-ink-body">
                          <span className="font-semibold text-ink">Top action:</span> {latest.facet.topAction}.
                        </p>
                      )}
                      <p className="text-[17px] leading-relaxed text-ink-body">
                        New here? Read the latest issue first, then subscribe below so the next
                        one lands in your inbox on Friday. Every issue links into the deeper{' '}
                        <Link to="/articles" className="text-rust-600 underline">articles</Link>,{' '}
                        <Link to="/concepts" className="text-rust-600 underline">concepts</Link>,{' '}
                        <Link to="/cheatsheets" className="text-rust-600 underline">cheat sheets</Link>{' '}
                        and <Link to="/tools" className="text-rust-600 underline">tools</Link> on this site.
                      </p>
                    </div>
                  </div>
                )}

                {filtering && visible.length > 0 && (
                  <div data-story="stagger" className="mt-6 grid gap-8 sm:grid-cols-2">
                    {visible.map(({ post, facet }) => (
                      <div key={post.id || post.slug}>
                        <PostCard post={post} />
                        {facet?.items?.length > 0 && (
                          <p className="mt-2 text-sm text-ink-muted">
                            {[...new Set(facet.items.map((i) => labelize(i.platform)))].join(' · ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {!filtering && archive.length > 0 && (
                <section className="mt-12">
                  <h2 className="font-serif text-[28px] font-semibold text-ink">Past issues</h2>
                  <div data-story="stagger" className="mt-6 grid gap-8 sm:grid-cols-2">
                    {archive.map(({ post }) => (
                      <PostCard key={post.id || post.slug} post={post} />
                    ))}
                  </div>
                </section>
              )}

              {hasMore && (
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loading}
                  className="mt-10 min-h-11 rounded-lg border border-rust-500 px-5 text-sm font-medium text-rust-600 hover:bg-paper-100 disabled:opacity-50"
                >
                  {loading ? 'Loading…' : 'Load older issues'}
                </button>
              )}
            </div>
          </div>

          <div className="mt-16">
            <Newsletter />
            <p className="mt-3 text-center text-sm text-ink-muted">
              Free. One email a week. Unsubscribe in one click.
            </p>
          </div>

          <section data-story="stagger" className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PERKS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="border-t-2 border-rust-500 pt-4">
                <Icon className="h-5 w-5 text-rust-600" aria-hidden="true" />
                <h2 className="mt-2 font-serif text-lg font-semibold text-ink">{title}</h2>
                <p className="mt-1 text-[15px] leading-relaxed text-ink-muted">{text}</p>
              </div>
            ))}
          </section>

          <section className="mx-auto mt-16 max-w-3xl">
            <h2 className="font-serif text-[24px] font-semibold text-ink">Inside an issue</h2>
            <ol className="mt-4 space-y-3">
              {[
                ['Top action', 'the one change to act on this week, named first.'],
                ['What changed', 'each item distils the main idea with its real numbers and links the original source.'],
                ['Who should care', 'which pipelines, warehouses or bills it actually touches.'],
                ['My take', 'what I would do about it — including when the take is wait.'],
                ['Go deeper', 'every item links into the articles, concepts, cheat sheets and tools on this site.'],
              ].map(([title, text], i) => (
                <li key={title} className="flex gap-4 border-b border-paper-500 pb-3">
                  <span className="font-serif text-lg italic text-rust-600">{i + 1}</span>
                  <p className="text-[16px] leading-relaxed text-ink-body">
                    <strong className="text-ink">{title}:</strong> {text}
                  </p>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-[16px] leading-relaxed text-ink-body">
              Preparing for interviews? The <Link to="/interview-prep" className="text-rust-600 underline">interview tracks</Link>{' '}
              and <Link to="/interview-prep/questions" className="text-rust-600 underline">question bank</Link> pair
              with the Weekly: tracks for depth, the digest for what changed since.
            </p>
          </section>

          <section className="mx-auto mt-16 max-w-3xl border-y border-paper-500 py-8">
            <h2 className="font-serif text-[24px] font-semibold text-ink">How issues are written</h2>
            <p className="mt-3 text-[16px] leading-relaxed text-ink-body">
              Each week I review 15+ engineering write-ups, release notes and advisories
              across the data stack — ingestion, storage, orchestration, batch and
              streaming, table formats, query engines, modelling, quality, governance
              and the AI systems now consuming enterprise data — then keep only the
              handful worth your time. Each item distils the main idea with its real
              numbers, links the original, and adds my take: what it changes, who
              should care, and what I would do. If a working data engineer cannot
              connect it to the systems they build and operate, it does not make the issue.
            </p>
            <p className="mt-3 text-[16px] leading-relaxed text-ink-body">
              Written by <Link to="/about" className="text-rust-600 underline">Sainath Reddy</Link>, a data engineer at Anblicks working in Snowflake, dbt, SQL, Airflow and SodaCL in production — SnowPro Core earned Sep 2024, SnowPro Specialty: Generative AI earned 2026. More about the site on the{' '}
              <Link to="/about" className="text-rust-600 underline">About page</Link>.
            </p>
          </section>
        </div>
      </div>
    </>
  );
};

export default WeeklyPage;
