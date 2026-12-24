// src/pages/RoadmapsHubPage.jsx
// Role roadmaps hub with Filter Rail: search across role, stage and skill
// titles; level / time / your-status facets; URL state. Level, time and
// outcome come from ROADMAP_FACETS (editorial proposals, owner to confirm).
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import MetaTags from '@/components/SEO/MetaTags';
import Newsletter from '@/components/Newsletter';
import ProgressMeter from '@/components/roadmaps/ProgressMeter';
import FilterRail, { ActiveFilterChips } from '@/components/hybrid/FilterRail';
import { chipsFor, labelize, parseList, railGroups, railSearchInputClass, railSearchLabelClass, toggleValue, withList, withValue } from '@/lib/sectionsRevamp/facetState';
import { ROADMAPS } from '@/data/roadmaps';
import { ROADMAP_FACETS } from '@/data/sectionsRevamp/batch4Facets';
import { useAllRoadmapProgress } from '@/hooks/useRoadmapProgress';

const HUB_INTRO =
  'Step-by-step learning paths for data roles. Each skill links to a tutorial, cheat sheet, tool or practice test on this site. Tick skills off as you go; progress stays in your browser.';

const TIME_ORDER = { weeks: 0, 'a-few-months': 1, ongoing: 2 };

const RoadmapsHubPage = () => {
  const progress = useAllRoadmapProgress(ROADMAPS);
  const [params, setParams] = useSearchParams();
  const selections = {
    level: parseList(params, 'level'),
    time: parseList(params, 'time'),
    status: parseList(params, 'status'),
  };
  const query = params.get('q') || '';
  const sort = params.get('sort') || 'recommended';

  const groups = useMemo(() => {
    const levels = [...new Set(ROADMAPS.map((r) => ROADMAP_FACETS[r.slug]?.level).filter(Boolean))];
    const times = [...new Set(ROADMAPS.map((r) => ROADMAP_FACETS[r.slug]?.time).filter(Boolean))];
    return [
      { id: 'level', label: 'Level', options: levels.map((v) => ({ value: v, label: labelize(v) })) },
      { id: 'time', label: 'Time', options: times.map((v) => ({ value: v, label: labelize(v) })) },
      { id: 'status', label: 'Your status', options: [
        { value: 'not-started', label: 'Not started' },
        { value: 'in-progress', label: 'In progress' },
        { value: 'complete', label: 'Complete' },
      ] },
    ];
  }, []);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matched = ROADMAPS.filter((r) => {
      const facet = ROADMAP_FACETS[r.slug] || {};
      if (selections.level.length && !selections.level.includes(facet.level)) return false;
      if (selections.time.length && !selections.time.includes(facet.time)) return false;
      if (selections.status.length) {
        const p = progress[r.slug];
        const status = p.done === 0 ? 'not-started' : p.done === p.total ? 'complete' : 'in-progress';
        if (!selections.status.includes(status)) return false;
      }
      if (!needle) return true;
      const haystack = [
        r.title, r.tagline, facet.outcome,
        ...(r.stages || []).flatMap((s) => [s.title, ...(s.skills || []).map((k) => k.title)]),
      ].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(needle);
    });
    if (sort === 'az') return [...matched].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'shortest') {
      return [...matched].sort((a, b) =>
        (TIME_ORDER[ROADMAP_FACETS[a.slug]?.time] ?? 9) - (TIME_ORDER[ROADMAP_FACETS[b.slug]?.time] ?? 9));
    }
    return matched;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, progress]);

  const onToggle = (groupId, value) =>
    setParams(withList(params, groupId, toggleValue(selections[groupId], value)), { replace: true });
  const clearAll = () => setParams(new URLSearchParams(), { replace: true });
  const chips = chipsFor(groups, selections, onToggle);

  return (
    <>
      <MetaTags
        title="Data Engineering Role Roadmaps"
        description="Learning roadmaps for data engineers, analytics engineers and data platform engineers, built from tutorials, cheat sheets, tools and practice tests."
        url="/roadmaps"
      />
      <div className="px-4 pb-16 pt-10 sm:px-6 lg:px-0">
        <div className="mx-auto deh-frame">
          <header className="mb-10">
            <p className="kicker mb-3">Learning paths</p>
            <h1 className="font-serif text-[34px] font-semibold leading-tight text-ink sm:text-[44px]">Role roadmaps</h1>
            <p className="mt-2 max-w-3xl text-[17px] leading-relaxed text-ink-muted">{HUB_INTRO}</p>
          </header>

          <div className="lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
            <FilterRail
              groups={railGroups(groups, selections, onToggle)}
              activeChips={chips}
              onClearAll={clearAll}
              sort={{
                value: sort,
                onChange: (v) => setParams(withValue(params, 'sort', v === 'recommended' ? '' : v), { replace: true }),
                options: [
                  { value: 'recommended', label: 'Recommended' },
                  { value: 'az', label: 'A–Z' },
                  { value: 'shortest', label: 'Shortest path' },
                ],
              }}
            >
              <label className={railSearchLabelClass}>
                Search roadmaps
                <input type="search" value={query} onChange={(e) => setParams(withValue(params, 'q', e.target.value), { replace: true })} placeholder="Search roles and skills…" aria-label="Search roadmaps" className={`${railSearchInputClass} mt-2`} />
              </label>
            </FilterRail>
            <div>
              <ActiveFilterChips chips={chips} onClearAll={clearAll} />
              {visible.length === 0 && (
                <p className="text-ink-muted">
                  No roadmaps match these filters.{' '}
                  <button type="button" onClick={clearAll} className="text-rust-600 underline">Clear filters</button>
                  {' '}to see every role.
                </p>
              )}
              <ul className="grid gap-5">
                {visible.map((r) => {
                  const p = progress[r.slug];
                  const facet = ROADMAP_FACETS[r.slug] || {};
                  return (
                    <li key={r.slug} className="rounded-xl border border-paper-500 bg-paper-50 p-6">
                      <p className="kicker mb-2">
                        {[facet.level && labelize(facet.level), facet.time && labelize(facet.time)].filter(Boolean).join(' · ')}
                      </p>
                      <h2 className="font-serif text-xl font-semibold text-ink">
                        <Link to={`/roadmaps/${r.slug}`} className="hover:text-rust-600">{r.title}</Link>
                      </h2>
                      <p className="mt-1 text-ink-muted">{r.tagline}</p>
                      {facet.outcome && <p className="mt-2 text-sm text-ink-body">{facet.outcome}.</p>}
                      {(r.stages || []).length > 0 && (
                        <p className="mt-3 text-sm text-ink-faint">
                          {(r.stages || []).map((s) => s.title).join(' → ')}
                        </p>
                      )}
                      <div className="mt-4">
                        <ProgressMeter done={p.done} total={p.total} percent={p.percent} label={r.title} />
                      </div>
                      <Link
                        to={`/roadmaps/${r.slug}`}
                        className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-rust-600 px-5 text-sm font-medium text-paper-50 hover:bg-rust-500"
                      >
                        {p.done === 0 ? 'Start' : p.done === p.total ? 'Review' : 'Resume'} &rarr;
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="mt-16">
            <Newsletter />
          </div>
        </div>
      </div>
    </>
  );
};

export default RoadmapsHubPage;
