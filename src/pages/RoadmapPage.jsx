// src/pages/RoadmapPage.jsx
// One role roadmap: ordered stages of skills, each linking to content on this
// site, with tick-off progress stored in the browser. Filter Rail adds
// status / resource-type filters, skill search and a stage jump nav, all in
// the URL; progress and resume behaviour are unchanged.
import { useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import Newsletter from '@/components/Newsletter';
import ProgressMeter from '@/components/roadmaps/ProgressMeter';
import RoadmapStage from '@/components/roadmaps/RoadmapStage';
import FilterRail, { ActiveFilterChips } from '@/components/hybrid/FilterRail';
import { chipsFor, labelize, parseList, railGroups, railSearchInputClass, railSearchLabelClass, toggleValue, withList, withValue } from '@/lib/sectionsRevamp/facetState';
import { getRoadmap, ROADMAPS as ALL_ROADMAPS } from '@/data/roadmaps';
import { ROADMAP_FACETS } from '@/data/sectionsRevamp/batch4Facets';
import { useRoadmapProgress } from '@/hooks/useRoadmapProgress';
import { getCanonicalUrl } from '@/lib/seoConfig';

const NEXT_STEP = {
  'data-engineer': { interview: 'stack=pipelines', practice: 'snowpro-core' },
  'analytics-engineer': { interview: 'stack=sql', practice: 'dbt-analytics-engineer' },
  'data-platform-engineer': { interview: 'stack=cloud', practice: 'aws-de-associate' },
};

const RoadmapPage = () => {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const roadmap = getRoadmap(slug);
  const progress = useRoadmapProgress(roadmap || { slug, stages: [] });
  const [confirmReset, setConfirmReset] = useState(false);

  const selections = {
    status: parseList(params, 'status'),
    resource: parseList(params, 'resource'),
  };
  const query = params.get('q') || '';

  const groups = useMemo(() => {
    const resourceTypes = [...new Set(
      (roadmap?.stages || []).flatMap((s) => (s.skills || []).flatMap((k) => (k.resources || []).map((r) => r.type))),
    )].sort();
    return [
      { id: 'status', label: 'Status', options: [
        { value: 'todo', label: 'To do' },
        { value: 'done', label: 'Done' },
      ] },
      { id: 'resource', label: 'Resource type', options: resourceTypes.map((v) => ({ value: v, label: labelize(v) })) },
    ];
  }, [roadmap]);

  const visibleStages = useMemo(() => {
    if (!roadmap) return [];
    const needle = query.trim().toLowerCase();
    return roadmap.stages.map((stage) => ({
      stage,
      skills: (stage.skills || []).filter((skill) => {
        if (selections.status.length) {
          const status = progress.isDone(skill.id) ? 'done' : 'todo';
          if (!selections.status.includes(status)) return false;
        }
        if (selections.resource.length
          && !(skill.resources || []).some((r) => selections.resource.includes(r.type))) return false;
        if (needle && !skill.title.toLowerCase().includes(needle)) return false;
        return true;
      }),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roadmap, params, progress.done]);

  if (!roadmap) return <Navigate to="/roadmaps" replace />;

  const facet = ROADMAP_FACETS[roadmap.slug] || {};
  const crumbs = [
    { name: 'Home', url: getCanonicalUrl('/') },
    { name: 'Roadmaps', url: getCanonicalUrl('/roadmaps') },
    { name: roadmap.title, url: getCanonicalUrl(`/roadmaps/${slug}`) },
  ];
  const resume = () => {
    const el = document.getElementById(`skill-${progress.resumeSkillId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const onToggle = (groupId, value) =>
    setParams(withList(params, groupId, toggleValue(selections[groupId], value)), { replace: true });
  const clearAll = () => setParams(new URLSearchParams(), { replace: true });
  const chips = chipsFor(groups, selections, onToggle);
  const anyVisible = visibleStages.some(({ skills }) => skills.length > 0);

  return (
    <>
      <MetaTags title={roadmap.title} description={roadmap.tagline} url={`/roadmaps/${slug}`} breadcrumbs={crumbs} />
      <div className="px-4 pb-16 pt-10 sm:px-6 lg:px-0">
        <div className="mx-auto deh-frame">
          <Breadcrumbs breadcrumbs={crumbs} />
          <header className="mt-4 mb-8">
            <p className="kicker mb-3">
              {['Roadmap', facet.level && labelize(facet.level), facet.time && labelize(facet.time)].filter(Boolean).join(' · ')}
            </p>
            <h1 className="font-serif text-[34px] font-semibold leading-tight text-ink sm:text-[44px]">{roadmap.title}</h1>
            <p className="mt-2 max-w-3xl text-[17px] leading-relaxed text-ink-muted">{roadmap.tagline}</p>
            {facet.outcome && <p className="mt-2 text-[16px] text-ink-body">{facet.outcome}.</p>}
            {roadmap.intro && <p className="mt-4 max-w-3xl leading-relaxed text-ink-body">{roadmap.intro}</p>}
          </header>

          <div className="lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
            <FilterRail
              groups={railGroups(groups, selections, onToggle)}
              activeChips={chips}
              onClearAll={clearAll}
            >
              <label className={railSearchLabelClass}>
                Search skills
                <input type="search" value={query} onChange={(e) => setParams(withValue(params, 'q', e.target.value), { replace: true })} placeholder="Search skills…" aria-label="Search skills" className={`${railSearchInputClass} mt-2`} />
              </label>
              <nav aria-label="Stages">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Stages</p>
                <ul className="mt-2 space-y-1">
                  {roadmap.stages.map((stage, i) => (
                    <li key={stage.id}>
                      <a href={`#stage-${stage.id}`} className="flex min-h-11 items-center rounded-lg px-2 text-sm text-ink-body hover:bg-paper-100">
                        <span className="mr-2 font-mono text-ink-faint">{i + 1}.</span>{stage.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </FilterRail>
            <div>
              <ActiveFilterChips chips={chips} onClearAll={clearAll} />
              <div className="sticky top-16 z-10 mb-8 border-y border-paper-500 bg-paper-50/95 px-4 py-3 backdrop-blur">
                <ProgressMeter done={progress.done} total={progress.total} percent={progress.percent} label={roadmap.title} />
                <div className="mt-2 flex min-h-8 flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                  {progress.resumeSkillId && (
                    <button type="button" onClick={resume} className="min-h-11 text-rust-600 underline">
                      {progress.done === 0 ? 'Start at the first skill' : 'Resume where you left off'}
                    </button>
                  )}
                  {progress.done > 0 && !confirmReset && (
                    <button type="button" onClick={() => setConfirmReset(true)} className="min-h-11 text-ink-muted underline">
                      Reset progress
                    </button>
                  )}
                  {confirmReset && (
                    <span className="flex items-center gap-3">
                      <span className="text-ink-body">Clear all ticks?</span>
                      <button type="button" onClick={() => { progress.reset(); setConfirmReset(false); }} className="min-h-11 text-rust-600 underline">Yes, reset</button>
                      <button type="button" onClick={() => setConfirmReset(false)} className="min-h-11 text-ink-muted underline">Cancel</button>
                    </span>
                  )}
                </div>
              </div>

              {visibleStages.map(({ stage, skills }, i) => (
                <RoadmapStage
                  key={stage.id}
                  stage={stage}
                  index={i}
                  skills={skills}
                  resourceTypes={selections.resource}
                  isDone={progress.isDone}
                  onToggle={progress.toggle}
                />
              ))}
              {!anyVisible && (
                <p className="text-ink-muted">
                  No skills match these filters.{' '}
                  <button type="button" onClick={clearAll} className="text-rust-600 underline">Clear filters</button>
                  {' '}to see the full path.
                </p>
              )}

              <section aria-label="Next steps" className="mt-10 rounded-lg border border-paper-500 bg-paper-50 p-5">
                <h2 className="font-serif text-xl font-semibold text-ink">Next steps</h2>
                <ul className="mt-3 space-y-2 text-sm">
                  {NEXT_STEP[roadmap.slug] && (
                    <>
                      <li><Link to={`/interview-prep/questions?${NEXT_STEP[roadmap.slug].interview}`} className="text-rust-600 underline">Drill interview questions for this role</Link></li>
                      <li><Link to={`/practice/${NEXT_STEP[roadmap.slug].practice}`} className="text-rust-600 underline">Practice test</Link>{' · '}<Link to={`/practice/${NEXT_STEP[roadmap.slug].practice}/mock-exam/`} className="text-rust-600 underline">timed mock exam</Link></li>
                    </>
                  )}
                  {ALL_ROADMAPS.filter((r) => r.slug !== roadmap.slug).map((r) => (
                    <li key={r.slug}>Adjacent path: <Link to={`/roadmaps/${r.slug}`} className="text-rust-600 underline">{r.title}</Link></li>
                  ))}
                </ul>
              </section>

              <p className="mt-10 text-sm text-ink-muted">
                Progress is saved in this browser only. See all <Link to="/roadmaps" className="text-rust-600 underline">role roadmaps</Link>.
              </p>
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

export default RoadmapPage;
