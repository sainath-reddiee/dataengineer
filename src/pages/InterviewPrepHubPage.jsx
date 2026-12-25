// Interview Prep Hub — AC3 Balanced signature (owner pick 24 Dec 2026):
// ink cover + masthead rule, Continue/Start contents ledger, numbered
// track ledger with segmented checkpoint ticks. Progress is browser-local
// (manual ticks + drill SRS); first paint is the neutral Start state that
// matches the SSG shell, then hydrates to Continue. Counts are computed.
import { Link } from 'react-router-dom';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import Newsletter from '@/components/Newsletter';
import { TRACKS_DATA, unitCount, depthLabel } from '@/data/interview/tracks';
import { getCanonicalUrl } from '@/lib/seoConfig';
import { useInterviewProgress, trackProgress } from '@/hooks/useInterviewProgress';
import { Mast, Segs, Stats, pad2, stateLine } from '@/components/interview/Ac3Bits';
import { isWedgeTrack } from '@/lib/interview/wedgePlans';

const GROUPS = [
  { name: 'Wedge — own these', blurb: 'The stack your target JD names first. Own these before anything adjacent.' },
  { name: 'Core stack', blurb: 'The pipelines around the warehouse — orchestration, ingestion, modelling, trust.' },
  { name: 'Adjacent — JD depth', blurb: 'Enough to reason out loud and not fail a screen. Labelled honestly, never dressed up as ownership.' },
  { name: 'Rounds that decide seniority', blurb: 'Where lead-level loops are actually won or lost.' },
];

const FAQ = [
  {
    q: 'How do I use these interview tracks?',
    a: 'Pick the stack your target JD names. Each track is scoped the way interviewers actually ask: a say-first line, a 60-second expansion ending in a number, config or failure mode, worked proof, the wrong answer, and the follow-ups that get chained next. Work the blocks aloud, then drill the same questions closed-book.',
  },
  {
    q: 'What is the difference between tracks, cheat sheets, the question bank and drills?',
    a: 'Track = the prep system for one stack. Cheat sheet = the scan-ready answer sheet underneath it. Question bank = every stem in one filterable place with hidden answers. Drill = spaced repetition, one question at a time, scheduled by how honestly you rate yourself. Articles go deepest on single topics.',
  },
  {
    q: 'I have an interview in a week. Where do I start?',
    a: 'SQL track first — every loop has a SQL round — then your warehouse track (Snowflake for most roles here), then the 7-day plan on each track page. Finish with two system-design scenarios and your STAR stories out loud, and skim the India hiring layer before any offer conversation.',
  },
  {
    q: 'Are the Python, AWS and Spark/Kafka tracks production claims?',
    a: 'No, and they say so on the page. Snowflake, dbt, SQL, Airflow and data-quality tracks are written from production work. Python API ingestion and AWS are lab-labelled; Spark, Kafka and Databricks are decision-level — enough to reason out loud and not fail a screen, never dressed up as ownership.',
  },
  {
    q: 'How should I handle offers and notice periods in India?',
    a: 'Compare guaranteed monthly in-hand, not CTC: fixed vs variable payout cycle and prorating, benefits, joining-bonus clawback, notice buyout. The India hiring layer walks the component maths with clearly hypothetical numbers, GCC vs services vs product role shapes, and why you never resign on a verbal.',
  },
];

export default function InterviewPrepHubPage() {
  const progress = useInterviewProgress();
  const crumbs = [
    { name: 'Home', url: getCanonicalUrl('/') },
    { name: 'Interview Prep', url: getCanonicalUrl('/interview-prep') },
  ];
  const faqSchema = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
  const itemListSchema = {
    '@context': 'https://schema.org', '@type': 'ItemList', name: 'Data Engineering Interview Tracks',
    itemListElement: TRACKS_DATA.map((t, i) => ({
      '@type': 'ListItem', position: i + 1,
      url: getCanonicalUrl(`/interview-prep/${t.track}`), name: `${t.title} interview prep track`,
    })),
  };

  const rows = TRACKS_DATA.map((t, i) => ({ track: t, index: i, prog: trackProgress(t, progress.isDone) }));
  const coreUnits = TRACKS_DATA.reduce((n, t) => n + (t.blocks || []).reduce((m, b) => m + b.units.length, 0), 0);
  const scenarios = TRACKS_DATA.reduce((n, t) => n + (t.scenarios || []).length, 0);
  const inProgress = rows
    .filter((r) => r.prog.done > 0 && r.prog.done < r.prog.total)
    .sort((a, b) => progress.lastTouched(b.prog.ids) - progress.lastTouched(a.prog.ids))
    .slice(0, 3);
  const resumeRows = inProgress.length ? inProgress : rows.slice(0, 3);
  const resuming = inProgress.length > 0;

  return (
    <>
      <MetaTags
        title="Data Engineering Interview Prep — Snowflake, dbt, SQL & More"
        description="Interview prep tracks scoped the way JDs actually ask: say-as-is answers, traps, worked proof and drills across Snowflake, dbt, SQL, Airflow, Python, modelling, AWS, Spark/Kafka, system design, behavioural and India hiring."
        url="/interview-prep"
        breadcrumbs={crumbs}
        faqSchema={faqSchema}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }} />
      <div className="px-4 pb-16 pt-6 sm:px-6 lg:px-0">
        <div className="mx-auto deh-frame">
          <Breadcrumbs breadcrumbs={crumbs} />
          <div className="ac-page">
            <section className="ac-hero">
              <Mast left="Interview prep system" right={`${TRACKS_DATA.length} tracks · one ledger`} />
              <div className="ac-hero-grid">
                <div>
                  <h1>Data engineering interview prep, <em>track by track</em></h1>
                  <p className="ac-stand">
                    Not a question dump. Each track is built from what working data-engineer JDs actually ask:
                    the line you say first, the 60-second expansion that ends in a number or a failure mode,
                    worked proof, the wrong answer that sinks people, and the follow-ups chained next —
                    wired to drills so the answers survive a live round.
                  </p>
                  <div className="ac-ctas">
                    <Link to="/interview-prep/questions" className="ac-btn ac-btn-primary">Question bank →</Link>
                    <Link to="/interview-prep/drill" className="ac-btn ac-btn-plain">Drill with spaced repetition</Link>
                    <Link to="/practice" className="ac-btn ac-btn-plain">Practice tests</Link>
                  </div>
                </div>
                <aside className="ac-resume" aria-label={resuming ? 'Continue where you left off' : 'Start here'}>
                  <div className="ac-rh">
                    <p className="ac-kicker">{resuming ? 'Continue' : 'Start here'}</p>
                    <span className="ac-ex">Your browser only</span>
                  </div>
                  {resumeRows.map(({ track: t, index, prog }) => {
                    const started = prog.done > 0;
                    const href = started && prog.current
                      ? `/interview-prep/${t.track}/#${prog.current.id}`
                      : `/interview-prep/${t.track}/`;
                    const sub = started && prog.current
                      ? `${'Unit'} ${pad2(prog.current.index + 1)} · ${prog.current.title} · ${prog.done} of ${prog.total} done`
                      : `${prog.total} ${t.sections?.length ? 'sections' : t.blocks?.length && t.scenarios?.length ? 'units + scenarios' : t.scenarios?.length ? 'scenarios' : 'core units'} · Not started`;
                    return (
                      <Link key={t.track} to={href} className="ac-rrow">
                        <span className="ac-rn">{pad2(index + 1)}</span>
                        <span>
                          <span className="ac-rt">{t.title}</span>
                          <span className="ac-rs">{sub}</span>
                          <span className="ac-bar" aria-hidden="true">
                            <i style={{ width: prog.total ? `${Math.round((prog.done / prog.total) * 100)}%` : '0%' }} />
                          </span>
                        </span>
                        <span className="ac-rgo">{started ? 'Continue →' : 'Open →'}</span>
                      </Link>
                    );
                  })}
                  <p className="ac-rfoot">
                    Your ticks stay in your browser — no account. A first visit
                    shows every track as “Not started”.
                  </p>
                </aside>
              </div>
              <Stats items={[
                { value: TRACKS_DATA.length, label: 'tracks, in JD order' },
                { value: coreUnits, label: 'core units, say-as-is' },
                { value: scenarios, label: 'worked scenarios' },
                { value: '7 / 30', label: 'day plans per track' },
              ]} />
            </section>

            <main className="ac-col">
              {GROUPS.map((group) => (
                <section key={group.name} className="ac-group">
                  <div className="ac-group-head">
                    <h2>{group.name}</h2>
                    <p>{group.blurb}</p>
                  </div>
                  {rows.filter((r) => r.track.meta.group === group.name).map(({ track: t, index, prog }) => {
                    const count = unitCount(t);
                    const noun = t.sections?.length ? 'sections' : t.blocks?.length && t.scenarios?.length ? 'units + scenarios' : t.scenarios?.length ? 'scenarios' : 'core units';
                    const started = prog.done > 0 && prog.done < prog.total;
                    return (
                      <article key={t.track} className="ac-row">
                        <div className="ac-num">{pad2(index + 1)}</div>
                        <div>
                          <h3><Link to={`/interview-prep/${t.track}/`}>{t.title} track</Link></h3>
                          <p className="ac-tag">{t.tagline}</p>
                          {(t.blocks || []).length > 0 && (
                            <p className="ac-blocks">{t.blocks.map((b) => b.title).join(' · ')}</p>
                          )}
                          {(t.scenarios || []).length > 0 && (
                            <p className="ac-blocks">{t.scenarios.length} worked scenarios, clarify → grain → cost → failure</p>
                          )}
                          {(t.sections || []).length > 0 && (
                            <p className="ac-blocks">{t.sections.map((s) => s.title).join(' · ')}</p>
                          )}
                          <div className="ac-rowlinks">
                            {isWedgeTrack(t.track) && <Link to={`/interview-prep/${t.track}/#timebox`}>30 / 60-min plan</Link>}
                            {count > 0 && <Link to={`/interview-prep/drill?stack=${t.track}`}>Drill</Link>}
                            {(t.meta.practice || []).slice(0, 1).map((p) => (
                              <Link key={p.slug} to={`/practice/${p.slug}`}>{p.label}</Link>
                            ))}
                          </div>
                        </div>
                        <div className="ac-meta">
                          <p className="ac-count">{prog.total} <span>{noun}</span></p>
                          <Segs fractions={prog.groups.map((g) => (g.total ? g.done / g.total : 0))} />
                          <p className="ac-state">
                            {prog.done > 0
                              ? <><b>{stateLine(prog.done, prog.total)}</b></>
                              : 'Not started'}
                          </p>
                          <Link
                            to={started && prog.current ? `/interview-prep/${t.track}/#${prog.current.id}` : `/interview-prep/${t.track}/`}
                            className="ac-go"
                          >
                            {started ? 'Continue track →' : prog.done >= prog.total && prog.total > 0 ? 'Review track →' : 'Open track →'}
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </section>
              ))}

              <section className="ac-compare" aria-label="Compare interview tracks">
                <h2>Compare tracks, pick your order</h2>
                <p className="ac-compare-sub">
                  Every track in one table: how deep it honestly goes and where it
                  wires into drill and practice. Depth is labelled the way the track itself is written —
                  production, lab-labelled, or decision-level — never dressed up.
                </p>
                <p className="mt-3 text-sm lg:hidden" style={{ color: 'var(--ac-muted)' }}>
                  Swipe sideways to see depth, drill and practice for every track — the
                  Track column stays put while you scroll.
                </p>
                <div
                  className="ac-compare-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label="Track comparison table — scroll sideways for all columns"
                >
                  <table>
                    <thead>
                      <tr>
                        <th scope="col" className="sticky left-0 z-10" style={{ background: 'var(--ac-paper)', boxShadow: '1px 0 0 var(--ac-line2)' }}>Track</th>
                        <th scope="col">Honest depth</th>
                        <th scope="col">Drill</th>
                        <th scope="col">Practice</th>
                        <th scope="col">Plan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(({ track: t }) => {
                        return (
                          <tr key={t.track}>
                            <td className="sticky left-0 z-10" style={{ background: 'var(--ac-paper)', boxShadow: '1px 0 0 var(--ac-line2)' }}><Link to={`/interview-prep/${t.track}/`}>{t.title}</Link></td>
                            <td className="ac-depth">{depthLabel(t)}</td>
                            <td>{unitCount(t) > 0
                              ? <Link to={`/interview-prep/drill?stack=${t.track}`}>Drill →</Link>
                              : '—'}</td>
                            <td>{(t.meta.practice || []).length
                              ? (t.meta.practice || []).map((pr) => (
                                  <span key={pr.slug}><Link to={`/practice/${pr.slug}`}>{pr.label}</Link>{' '}</span>
                                ))
                              : '—'}</td>
                            <td>7 / 30 day</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="ac-note">
                  Short on time? SQL first, then your warehouse track, then system design and
                  behavioural — the combined loop below sequences it.
                </p>
              </section>

              <section className="ac-weekly-strip" aria-label="Data Stack Weekly">
                <div>
                  <p className="ac-kicker">Stay current while you prep</p>
                  <h2>Data Stack Weekly, every Friday</h2>
                  <p>
                    The stack changes interviewers ask about — releases, pricing moves and breakages —
                    curated with a practitioner take. Free, unsubscribe in one click.
                  </p>
                </div>
                <Link to="/weekly" className="ac-btn ac-btn-primary">Read the latest issue →</Link>
              </section>

              <p className="ac-note">
                One tick per checkpoint. Ticks read your browser-local progress only —
                mark units done on a track, or rate them in drill mode.
              </p>

              <section className="ac-essay">
                <div>
                  <h2>The combined loop, in order</h2>
                  <p>
                    Most Snowflake + dbt + Airflow loops run SQL first, then stack depth, then system design,
                    then behavioural. Sequence it the same way: <Link to="/interview-prep/sql/">SQL patterns</Link>,{' '}
                    <Link to="/interview-prep/dbt/">dbt production questions</Link>,{' '}
                    <Link to="/interview-prep/snowflake/">Snowflake cost, CDC and governance blocks</Link>,{' '}
                    <Link to="/interview-prep/system-design/">two worked scenarios</Link>,{' '}
                    <Link to="/interview-prep/behavioural/">STAR stories with numbers</Link>.
                    Each track page carries a 7-day and a 30-day plan that sequences its own blocks and drills.
                  </p>
                </div>
                <div>
                  <h2>Honest depth, labelled</h2>
                  <p>
                    Snowflake, dbt, SQL, Airflow and data-quality answers come from production pipelines.
                    Python API ingestion and AWS are lab-labelled; Spark, Kafka and Databricks are decision-level.
                    Counts on this page are the real core units in each track — no padded question counts,
                    and every answer names a failure mode, a config, or a number.
                  </p>
                  <p>
                    Underneath the tracks: <Link to="/cheatsheets/category/interview/">interview cheat sheets</Link> for
                    scan-ready revision, <Link to="/articles">articles</Link> for deep dives,{' '}
                    the <Link to="/concepts">concepts atlas — production decisions, not definitions</Link>, and{' '}
                    <Link to="/tools">tools</Link> you can run during prep.
                  </p>
                </div>
              </section>

              <section className="ac-faq">
                <h2>Questions about this system</h2>
                {FAQ.map((f) => (
                  <details data-story-details key={f.q}>
                    <summary>{f.q}<span className="ac-plus" aria-hidden="true">+</span></summary>
                    <p>{f.a}</p>
                  </details>
                ))}
              </section>
            </main>
          </div>

          <div className="mt-16"><Newsletter /></div>
        </div>
      </div>
    </>
  );
}
