// Interview track page (/interview-prep/<track>/): AC3 Balanced signature —
// ink cover + masthead, checkpoint route, numbered block ledger with gutter
// spine, pull-quote say-first, per-block progressive disclosure (first
// checkpoint opens with expanded units; the rest are collapsed ledger rows,
// full text in the DOM). Progress is browser-local; first paint is the
// neutral Start state matching the SSG shell. India renders sections;
// system-design renders worked scenarios.
import { useEffect } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import Newsletter from '@/components/Newsletter';
import UnitCard from '@/components/interview/UnitCard';
import PlanChecklist from '@/components/interview/PlanChecklist';
import TimeBoxPlans from '@/components/interview/TimeBoxPlans';
import { isWedgeTrack } from '@/lib/interview/wedgePlans';
import { TRACKS_DATA, trackById, unitCount } from '@/data/interview/tracks';
import { cheatsheets } from '@/data/cheatsheetData';
import { getCanonicalUrl } from '@/lib/seoConfig';
import { interviewTrackTitle } from '@/lib/pseo/pageMeta';
import { useInterviewProgress, trackProgress } from '@/hooks/useInterviewProgress';
import { Mast, Segs, Stats, pad2, stateLine } from '@/components/interview/Ac3Bits';
import InlineBold from '@/components/practice/InlineBold';

const sheetTitle = (slug) => (cheatsheets.find((c) => c.slug === slug) || {}).title || slug;
const NUM_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];

function ScenarioBody({ scenario }) {
  return (
    <>
      {scenario.sayFirst && (
        <blockquote className="ac-pull">
          <span className="ac-kicker">Say this first</span>
          <p>“<InlineBold text={scenario.sayFirst} />”</p>
        </blockquote>
      )}
      {scenario.formatNote && <p className="ac-proof-note"><InlineBold text={scenario.formatNote} /></p>}
      <blockquote className="ac-pull">
        <span className="ac-kicker">The prompt</span>
        <p>“{scenario.prompt}”</p>
      </blockquote>
      {(scenario.clarify || []).length > 0 && (
        <div className="ac-sec">
          <span className="ac-lab">Clarify before designing</span>
          <ul>
            {scenario.clarify.map((c, i) => <li key={i}>{c}</li>)}
          </ul>
        </div>
      )}
      <div className="ac-sec">
        <span className="ac-lab">The design, out loud</span>
        {String(scenario.design || '').split(/\n\n+/).map((p, i) => (
          <p key={i} className="ac-body"><InlineBold text={p} /></p>
        ))}
      </div>
      {(scenario.traps || []).length > 0 && (
        <div className="ac-aside">
          <div className="ac-wrong">
            <span className="ac-kicker">Traps</span>
            <p>{scenario.traps.join(' ')}</p>
          </div>
        </div>
      )}
      {(scenario.followUps || []).length > 0 && (
        <details data-story-details className="ac-fu">
          <summary>
            Follow-ups interviewers chain next
            <span className="ac-plus" aria-hidden="true">+</span>
          </summary>
          <div className="ac-fu-body">
            {scenario.followUps.map((f, i) => (
              <div key={i}>
                <p className="ac-fu-q">{f.q}</p>
                <p className="ac-fu-a"><InlineBold text={f.a} /></p>
              </div>
            ))}
          </div>
        </details>
      )}
      {(scenario.links || []).length > 0 && (
        <div className="ac-unit-foot">
          <span className="ac-read">
            <span>Read:</span>
            {scenario.links.map((l) => <Link key={l.href + l.label} to={l.href}>{l.label}</Link>)}
          </span>
        </div>
      )}
    </>
  );
}

export default function InterviewTrackPage() {
  const { trackSlug } = useParams();
  const { hash } = useLocation();
  const track = trackById(trackSlug);
  const progress = useInterviewProgress();

  // Deep links into collapsed ledger rows open the row before scrolling.
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!el) return;
    if (el.tagName === 'DETAILS') el.open = true;
    const parent = el.closest('details');
    if (parent) parent.open = true;
    el.scrollIntoView({ block: 'start' });
  }, [hash, trackSlug]);

  if (!track) return <Navigate to="/interview-prep" replace />;
  const meta = track.meta || {};
  const count = unitCount(track);
  const prog = trackProgress(track, progress.isDone);
  const isScenarios = (track.scenarios || []).length > 0;
  const isSections = (track.sections || []).length > 0;
  const hasBlocks = (track.blocks || []).length > 0;
  const noun = isSections ? 'sections' : hasBlocks && isScenarios ? 'units + scenarios' : isScenarios ? 'scenarios' : 'core units';
  const checkpointCount = isSections ? 1 : (track.blocks || []).length + (isScenarios ? 1 : 0);
  const started = prog.done > 0 && prog.done < prog.total;
  const crumbs = [
    { name: 'Home', url: getCanonicalUrl('/') },
    { name: 'Interview Prep', url: getCanonicalUrl('/interview-prep') },
    { name: track.title, url: getCanonicalUrl(`/interview-prep/${track.track}`) },
  ];
  const faqSchema = (track.blocks || []).flatMap((b) => b.units).slice(0, 12).length ? {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: (track.blocks || []).flatMap((b) => b.units).slice(0, 12).map((u) => ({
      '@type': 'Question', name: u.question,
      acceptedAnswer: { '@type': 'Answer', text: `${u.sayFirst} ${u.sixty}` },
    })),
  } : undefined;

  const unitState = (id) => {
    if (progress.isDone(id)) return 'done';
    if (prog.current && prog.current.id === id) return 'now';
    return 'todo';
  };

  let globalIndex = 0;
  const blockSections = (track.blocks || []).map((block, bi) => {
    const group = prog.groups[bi];
    const expandedCount = bi === 0 ? Math.min(3, block.units.length) : 0;
    const expanded = block.units.slice(0, expandedCount);
    const rest = block.units.slice(expandedCount);
    const startIndex = globalIndex;
    globalIndex += block.units.length;
    return { block, bi, group, expanded, rest, startIndex };
  });

  return (
    <>
      <MetaTags
        title={interviewTrackTitle(track.title)}
        description={track.tagline}
        url={`/interview-prep/${track.track}`}
        breadcrumbs={crumbs}
        faqSchema={faqSchema}
      />
      <div className="px-4 pb-16 pt-6 sm:px-6 lg:px-0">
        <div className="mx-auto deh-frame">
          <Breadcrumbs breadcrumbs={crumbs} />
          <div className="ac-page">
            <section className="ac-hero">
              <Mast
                left={`Interview track · ${meta.group || 'Interview prep'}`}
                right={`${prog.total} ${noun} · ${checkpointCount} checkpoint${checkpointCount === 1 ? '' : 's'}`}
              />
              <div className="ac-hero-main">
                <h1>{track.title}, <em>say-as-is</em></h1>
                <p className="ac-stand">{track.tagline}</p>
                {track.voice && track.voice !== 'production' && (
                  <p className="ac-voice">
                    <strong>Honest framing:</strong> this track is {track.voice === 'lab-labelled'
                      ? 'lab-labelled — built from hands-on labs and JD patterns, not claimed as production war stories'
                      : 'decision-level — enough to reason out loud and not fail a screen, not a claim of production ownership'}.
                  </p>
                )}
                {track.checked && <p className="ac-checked">{track.checked}</p>}
                {(track.jdLines || []).length > 0 && (
                  <div className="ac-jd" aria-label="JD lines this track answers">
                    {track.jdLines.map((j) => <span key={j} className="ac-chip">{j}</span>)}
                  </div>
                )}
                <div className="ac-ctas">
                  {prog.current && (
                    <a href={`#${prog.current.id}`} className="ac-btn ac-btn-primary">
                      {started
                        ? `Continue: ${isSections ? 'Section' : 'Unit'} ${pad2(prog.current.index + 1)} →`
                        : `Start: ${isSections ? 'Section' : 'Unit'} 01 →`}
                    </a>
                  )}
                  {count > 0 && (
                    <>
                      {isWedgeTrack(track.track) && (
                        <a href="#timebox" className="ac-btn ac-btn-plain">30 / 60-min plan ↓</a>
                      )}
                      <Link to={`/interview-prep/drill?stack=${track.track}`} className="ac-btn ac-btn-plain">Drill this track</Link>
                      <Link to={`/interview-prep/questions?stack=${track.track}`} className="ac-btn ac-btn-plain">Question bank: {track.title}</Link>
                    </>
                  )}
                  {(meta.practice || []).map((p) => (
                    <Link key={p.slug} to={`/practice/${p.slug}`} className="ac-btn ac-btn-plain">{p.label}</Link>
                  ))}
                </div>
              </div>
              <Stats items={[
                { value: prog.total, label: noun },
                { value: checkpointCount, label: checkpointCount === 1 ? 'checkpoint' : 'blocks / checkpoints' },
                {
                  value: prog.done > 0 ? `${prog.done} / ${prog.total}` : 'Start',
                  label: prog.done > 0 ? 'done in this browser' : 'not started in this browser',
                },
                { value: isWedgeTrack(track.track) ? '30 / 60' : '7 / 30', label: isWedgeTrack(track.track) ? 'minute plans + 7/30-day' : 'day plans' },
              ]} />
            </section>

            {(track.blocks || []).length > 0 && (
              <section className="ac-route" aria-label={`${track.title} checkpoints`}>
                <div className="ac-route-head">
                  <div>
                    <p className="ac-kicker">Contents · Your route</p>
                    <h2>{NUM_WORDS[checkpointCount] || checkpointCount} checkpoints, in order</h2>
                  </div>
                  <p className="ac-sub">
                    Finish a block, drill it closed-book, then move on.<br />
                    Progress is browser-local — no account.
                  </p>
                </div>
                <div
                  className="ac-nodes"
                  style={{ gridTemplateColumns: `repeat(${Math.min(checkpointCount, 6)}, minmax(0, 1fr))` }}
                >
                  {prog.groups.map((g, i) => {
                    const isNow = prog.current && g.items.some((it) => it.id === prog.current.id);
                    return (
                      <div key={g.id} className={`ac-node${g.done >= g.total && g.total > 0 ? ' ac-done' : isNow && prog.done > 0 ? ' ac-now' : ''}`}>
                        <div className="ac-nn">{pad2(i + 1)}</div>
                        <h3><a href={g.id === 'scenarios' ? '#scenarios' : `#block-${g.id}`}>{g.title}</a></h3>
                        <Segs fractions={g.items.map((it) => (progress.isDone(it.id) ? 1 : 0))} />
                        <p>
                          {g.done > 0 ? <><b>{g.done} of {g.total} done</b>{g.done < g.total ? ' · in progress' : ' · cleared'} · </> : 'Not started · '}
                          {g.total} units
                        </p>
                      </div>
                    );
                  })}
                </div>
                <nav className="ac-alltracks" aria-label="All interview tracks">
                  <span className="ac-kicker">All tracks</span>
                  {TRACKS_DATA.map((t) => (
                    <Link
                      key={t.track}
                      to={`/interview-prep/${t.track}/`}
                      className={t.track === track.track ? 'ac-current' : undefined}
                      aria-current={t.track === track.track ? 'page' : undefined}
                    >
                      {t.title}
                    </Link>
                  ))}
                </nav>
              </section>
            )}

            {isWedgeTrack(track.track) && count > 0 && (
              <TimeBoxPlans track={track} progress={progress} />
            )}

            <main className="ac-col">
              {blockSections.map(({ block, bi, group, expanded, rest, startIndex }) => (
                <section key={block.id} id={`block-${block.id}`} className="ac-block">
                  <div className="ac-block-head">
                    <div className="ac-bn">{pad2(bi + 1)}</div>
                    <div>
                      <p className="ac-kicker">Block {pad2(bi + 1)} of {pad2(checkpointCount)} · Checkpoint</p>
                      <h2>{block.title}</h2>
                      {block.intro && <p className="ac-intro">{block.intro}</p>}
                    </div>
                    <div className="ac-checkpoint">
                      <p className="ac-kicker">Checkpoint {pad2(bi + 1)}</p>
                      <Segs fractions={group.items.map((it) => (progress.isDone(it.id) ? 1 : 0))} />
                      <p>
                        {group.done > 0 ? <><b>{stateLine(group.done, group.total)}</b><br /></> : <>Not started<br /></>}
                        {group.total} units · drill closed-book to clear it
                      </p>
                    </div>
                  </div>

                  {expanded.map((u, i) => (
                    <UnitCard
                      key={u.id}
                      unit={u}
                      index={startIndex + i}
                      drill={u.drill}
                      state={unitState(u.id)}
                      done={progress.isDone(u.id)}
                      ticked={progress.isTicked(u.id)}
                      drilled={progress.isDrilled(u.id)}
                      onToggle={progress.toggle}
                      last={i === expanded.length - 1 && rest.length === 0}
                    />
                  ))}

                  {rest.length > 0 && (
                    <div className="ac-index">
                      <h3>{expanded.length ? 'Rest of this checkpoint' : 'Units in this checkpoint'}</h3>
                      <p className="ac-hint">
                        Units {pad2(startIndex + expanded.length + 1)}–{pad2(startIndex + block.units.length)} — tap to expand the full answer in place.
                      </p>
                      {rest.map((u, i) => (
                        <UnitCard
                          key={u.id}
                          unit={u}
                          index={startIndex + expanded.length + i}
                          drill={u.drill}
                          variant="index"
                          done={progress.isDone(u.id)}
                          ticked={progress.isTicked(u.id)}
                          drilled={progress.isDrilled(u.id)}
                          onToggle={progress.toggle}
                        />
                      ))}
                    </div>
                  )}
                </section>
              ))}

              {isScenarios && (
                <section id="scenarios" className="ac-block">
                  <div className="ac-block-head">
                    <div className="ac-bn">01</div>
                    <div>
                      <p className="ac-kicker">Worked scenarios · Checkpoint</p>
                      <h2>Worked scenarios</h2>
                      <p className="ac-intro">
                        Clarify first, then grain and contracts, ingestion, modelling, quality gates,
                        serving, cost, and failure/replay — in that order, out loud.
                      </p>
                    </div>
                    <div className="ac-checkpoint">
                      <p className="ac-kicker">Checkpoint 01</p>
                      <Segs fractions={prog.groups[0].items.map((it) => (progress.isDone(it.id) ? 1 : 0))} />
                      <p>
                        {prog.done > 0 ? <><b>{stateLine(prog.done, prog.total)}</b><br /></> : <>Not started<br /></>}
                        {prog.total} scenarios
                      </p>
                    </div>
                  </div>
                  {track.scenarios.slice(0, 1).map((s, i) => (
                    <article key={s.id} id={s.id} className="ac-unit ac-last ac-scenario">
                      <div className="ac-gutter">
                        <button
                          type="button"
                          className={`ac-dot${progress.isDone(s.id) ? ' ac-done' : prog.current?.id === s.id ? ' ac-now' : ''}`}
                          aria-pressed={progress.isTicked(s.id)}
                          aria-label={progress.isTicked(s.id) ? `Scenario ${i + 1} done — undo` : `Mark scenario ${i + 1} done`}
                          onClick={() => progress.toggle(s.id)}
                        >
                          {progress.isDone(s.id) ? '✓' : ''}
                        </button>
                        <div className="ac-gn">{pad2(i + 1)}</div>
                        <div className="ac-gst">{progress.isDone(s.id) ? 'Done' : prog.current?.id === s.id ? 'You are here' : 'To do'}</div>
                      </div>
                      <div className="ac-unit-body">
                        <div className="ac-unit-top">
                          <span className="ac-kicker">Scenario {pad2(i + 1)}</span>
                        </div>
                        <h3>{s.title}</h3>
                        <ScenarioBody scenario={s} />
                        <div className="ac-unit-foot">
                          <button
                            type="button"
                            className={`ac-done-btn${progress.isDone(s.id) ? ' ac-is-done' : ''}`}
                            aria-pressed={progress.isTicked(s.id)}
                            onClick={() => progress.toggle(s.id)}
                          >
                            {progress.isTicked(s.id) ? 'Done ✓ — undo' : 'Mark done'}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                  {track.scenarios.length > 1 && (
                    <div className="ac-index">
                      <h3>Rest of the scenarios</h3>
                      <p className="ac-hint">Scenarios 02–{pad2(track.scenarios.length)} — tap to expand the full design in place.</p>
                      {track.scenarios.slice(1).map((s, i) => (
                        <details data-story-details key={s.id} id={s.id}>
                          <summary>
                            <span className="ac-inum">{pad2(i + 2)}</span>
                            <span className="ac-iq">
                              {s.title}
                              <span className="ac-ic">Worked scenario{progress.isDone(s.id) ? ' · Done' : ''}</span>
                            </span>
                            <span className="ac-open" aria-hidden="true">
                              <span className="ac-open-label">Expand +</span>
                              <span className="ac-close-label">Close −</span>
                            </span>
                          </summary>
                          <div className="ac-in ac-scenario">
                            <ScenarioBody scenario={s} />
                            <div className="ac-unit-foot">
                              <button
                                type="button"
                                className={`ac-done-btn${progress.isDone(s.id) ? ' ac-is-done' : ''}`}
                                aria-pressed={progress.isTicked(s.id)}
                                onClick={() => progress.toggle(s.id)}
                              >
                                {progress.isTicked(s.id) ? 'Done ✓ — undo' : 'Mark done'}
                              </button>
                            </div>
                          </div>
                        </details>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {isSections && (track.sections || []).map((s, i) => (
                <section key={s.id} id={s.id} className="ac-block">
                  <div className="ac-block-head">
                    <div className="ac-bn">{pad2(i + 1)}</div>
                    <div>
                      <p className="ac-kicker">Section {pad2(i + 1)} of {pad2(track.sections.length)}</p>
                      <h2>{s.title}</h2>
                    </div>
                    <div className="ac-checkpoint">
                      <p className="ac-kicker">{progress.isDone(s.id) ? 'Done' : 'To do'}</p>
                      <Segs fractions={[progress.isDone(s.id) ? 1 : 0]} />
                      <p>
                        <button
                          type="button"
                          className={`ac-done-btn${progress.isDone(s.id) ? ' ac-is-done' : ''}`}
                          aria-pressed={progress.isTicked(s.id)}
                          onClick={() => progress.toggle(s.id)}
                        >
                          {progress.isTicked(s.id) ? 'Done ✓ — undo' : 'Mark done'}
                        </button>
                      </p>
                    </div>
                  </div>
                  <div className="ac-sec ac-section-body">
                    {String(s.body || '').split(/\n\n+/).map((p, j) => (
                      <p key={j} className="ac-body"><InlineBold text={p} /></p>
                    ))}
                    {(s.links || []).length > 0 && (
                      <div className="ac-unit-foot">
                        <span className="ac-read">
                          <span>Read:</span>
                          {s.links.map((l) => <Link key={l.href + l.label} to={l.href}>{l.label}</Link>)}
                        </span>
                      </div>
                    )}
                  </div>
                </section>
              ))}

              {count > 0 && (
                <section id="plans" className="ac-block">
                  <div className="ac-group-head">
                    <h2>Plans that sequence this track</h2>
                    <p>
                      Navigation, not new content: blocks, drills and scenarios in the order that
                      works when a date is on the calendar. Ticks stay in your browser.
                    </p>
                  </div>
                  <div className="ac-plans-wrap">
                    <PlanChecklist track={track} />
                  </div>
                </section>
              )}

              {(meta.sheets || []).length > 0 && (
                <section className="ac-group">
                  <div className="ac-group-head">
                    <h2>Answer sheets for this track</h2>
                    <p>The track is the prep system; cheat sheets are the scan-ready answer sheets underneath it.</p>
                  </div>
                  <ul className="ac-sheetlist">
                    {meta.sheets.map((slug) => (
                      <li key={slug}>
                        <Link to={`/cheatsheets/${slug}/`}>
                          <span>{sheetTitle(slug)}</span>
                          <span className="ac-arrow" aria-hidden="true">→</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {(meta.related || []).length > 0 && (
                <section className="ac-group">
                  <div className="ac-group-head">
                    <h2>Keep going</h2>
                  </div>
                  {meta.related.map((id, i) => {
                    const t = trackById(id);
                    if (!t) return null;
                    const rp = trackProgress(t, progress.isDone);
                    return (
                      <article key={id} className="ac-row">
                        <div className="ac-num">{pad2(i + 1)}</div>
                        <div>
                          <h3><Link to={`/interview-prep/${id}/`}>{t.title} track</Link></h3>
                          <p className="ac-tag">{t.tagline}</p>
                          <p className="ac-blocks">{t.meta.group}</p>
                        </div>
                        <div className="ac-meta">
                          <p className="ac-count">{rp.total} <span>{t.sections?.length ? 'sections' : t.blocks?.length && t.scenarios?.length ? 'units + scenarios' : t.scenarios?.length ? 'scenarios' : 'core units'}</span></p>
                          <Segs fractions={rp.groups.map((g) => (g.total ? g.done / g.total : 0))} />
                          <p className="ac-state">{rp.done > 0 ? <b>{stateLine(rp.done, rp.total)}</b> : 'Not started'}</p>
                          <Link to={`/interview-prep/${id}/`} className="ac-go">Open track →</Link>
                        </div>
                      </article>
                    );
                  })}
                </section>
              )}
            </main>
          </div>

          <div className="mt-16"><Newsletter /></div>
        </div>
      </div>
    </>
  );
}
