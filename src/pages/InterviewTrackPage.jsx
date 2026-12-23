// Interview track page (/interview-prep/<track>/): JD map, say-as-is core
// units by block, drills, 7/30-day plans, cheat sheets, sibling tracks.
// India track renders sections; system-design renders worked scenarios.
import { Link, Navigate, useParams } from 'react-router-dom';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import Newsletter from '@/components/Newsletter';
import UnitCard from '@/components/interview/UnitCard';
import PlanChecklist from '@/components/interview/PlanChecklist';
import { TRACKS_DATA, trackById, unitCount } from '@/data/interview/tracks';
import { cheatsheets } from '@/data/cheatsheetData';
import { getCanonicalUrl } from '@/lib/seoConfig';

const sheetTitle = (slug) => (cheatsheets.find((c) => c.slug === slug) || {}).title || slug;

function ScenarioCard({ scenario, index }) {
  return (
    <article id={scenario.id} className="scroll-mt-28 rounded-xl border border-paper-500 bg-paper-50 p-5 sm:p-6">
      <p className="kicker">Scenario {String(index + 1).padStart(2, '0')}</p>
      <h3 className="mt-2 font-serif text-[22px] font-semibold leading-snug text-ink">{scenario.title}</h3>
      <div className="mt-4 border-l-[3px] border-rust-500 bg-paper-100 px-4 py-3">
        <p className="kicker mb-1">The prompt</p>
        <p className="text-[16px] font-medium leading-relaxed text-ink">“{scenario.prompt}”</p>
      </div>
      {(scenario.clarify || []).length > 0 && (
        <div className="mt-4">
          <p className="kicker mb-2">Clarify before designing</p>
          <ul className="list-disc space-y-1 pl-5 leading-relaxed text-ink-body">
            {scenario.clarify.map((c, i) => <li key={i}>{c}</li>)}
          </ul>
        </div>
      )}
      <div className="mt-4 space-y-3 leading-relaxed text-ink-body">
        {String(scenario.design || '').split(/\n\n+/).map((p, i) => <p key={i}>{p}</p>)}
      </div>
      {(scenario.traps || []).length > 0 && (
        <p className="mt-4 leading-relaxed text-ink-body">
          <span className="font-semibold text-rust-600">Traps: </span>{scenario.traps.join(' ')}
        </p>
      )}
      {(scenario.followUps || []).length > 0 && (
        <details className="group mt-4 rounded-lg border border-paper-500 bg-paper-100">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-2 text-sm font-medium text-ink">
            Follow-ups interviewers chain next
            <span aria-hidden="true" className="text-rust-600 transition-transform group-open:rotate-45">+</span>
          </summary>
          <div className="space-y-4 border-t border-paper-500 px-4 py-4">
            {scenario.followUps.map((f, i) => (
              <div key={i}><p className="font-medium text-ink">{f.q}</p><p className="mt-1 leading-relaxed text-ink-body">{f.a}</p></div>
            ))}
          </div>
        </details>
      )}
      {(scenario.links || []).length > 0 && (
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {scenario.links.map((l) => <Link key={l.href + l.label} to={l.href} className="text-rust-600 underline">{l.label}</Link>)}
        </div>
      )}
    </article>
  );
}

export default function InterviewTrackPage() {
  const { trackSlug } = useParams();
  const track = trackById(trackSlug);
  if (!track) return <Navigate to="/interview-prep" replace />;
  const meta = track.meta || {};
  const count = unitCount(track);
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

  return (
    <>
      <MetaTags
        title={`${track.title} Interview Prep Track — Say-As-Is Answers, Traps & Drills`}
        description={track.tagline}
        url={`/interview-prep/${track.track}`}
        breadcrumbs={crumbs}
        faqSchema={faqSchema}
      />
      <div className="px-4 pb-16 pt-10 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs breadcrumbs={crumbs} />
          <header className="mt-4 max-w-3xl">
            <p className="kicker mb-3">Interview track · {meta.group || 'Interview prep'}</p>
            <h1 className="font-serif text-[34px] font-semibold leading-tight text-ink sm:text-[44px]">{track.title} interview prep track</h1>
            <p className="mt-3 text-[17px] leading-relaxed text-ink-muted">{track.tagline}</p>
            {track.voice && track.voice !== 'production' && (
              <p className="mt-3 rounded-lg border border-paper-500 bg-paper-100 px-4 py-3 text-[15px] leading-relaxed text-ink-body">
                Honest framing: this track is {track.voice === 'lab-labelled' ? 'lab-labelled — built from hands-on labs and JD patterns, not claimed as production war stories' : 'decision-level — enough to reason out loud and not fail a screen, not a claim of production ownership'}.
              </p>
            )}
            {(track.jdLines || []).length > 0 && (
              <div className="mt-5">
                <p className="kicker mb-2">JD lines this track answers</p>
                <ul className="list-disc space-y-1 pl-5 leading-relaxed text-ink-body">
                  {track.jdLines.map((j, i) => <li key={i}>{j}</li>)}
                </ul>
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              {count > 0 && (
                <>
                  <Link to={`/interview-prep/drill?stack=${track.track}`} className="inline-flex min-h-11 items-center rounded-lg bg-rust-600 px-5 text-sm font-medium text-paper-50 hover:bg-rust-500">Drill this track →</Link>
                  <Link to={`/interview-prep/questions?stack=${track.track}`} className="inline-flex min-h-11 items-center rounded-lg border border-rust-500 px-5 text-sm font-medium text-rust-600 hover:bg-paper-100">Question bank: {track.title}</Link>
                </>
              )}
              {(meta.practice || []).map((p) => (
                <Link key={p.slug} to={`/practice/${p.slug}`} className="inline-flex min-h-11 items-center rounded-lg border border-paper-500 px-5 text-sm font-medium text-ink hover:bg-paper-100">{p.label}</Link>
              ))}
            </div>
          </header>

          <div className="mt-10 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
            <aside className="mb-10 lg:mb-0">
              <div className="lg:sticky lg:top-24">
                <p className="kicker mb-3">On this track</p>
                <nav aria-label={`${track.title} blocks`} className="space-y-1">
                  {(track.blocks || []).map((b) => (
                    <a key={b.id} href={`#block-${b.id}`} className="block rounded-lg px-3 py-2 text-[15px] text-ink-body hover:bg-paper-100 hover:text-rust-600">{b.title}</a>
                  ))}
                  {(track.scenarios || []).length > 0 && <a href="#scenarios" className="block rounded-lg px-3 py-2 text-[15px] text-ink-body hover:bg-paper-100 hover:text-rust-600">Worked scenarios</a>}
                  {(track.sections || []).map((s) => (
                    <a key={s.id} href={`#${s.id}`} className="block rounded-lg px-3 py-2 text-[15px] text-ink-body hover:bg-paper-100 hover:text-rust-600">{s.title}</a>
                  ))}
                  {count > 0 && <a href="#plans" className="block rounded-lg px-3 py-2 text-[15px] text-ink-body hover:bg-paper-100 hover:text-rust-600">7-day & 30-day plans</a>}
                </nav>
                <p className="kicker mb-3 mt-8">All tracks</p>
                <nav aria-label="All interview tracks" className="space-y-1">
                  {TRACKS_DATA.map((t) => (
                    <Link key={t.track} to={`/interview-prep/${t.track}/`} className={`block rounded-lg px-3 py-2 text-[15px] hover:bg-paper-100 ${t.track === track.track ? 'font-semibold text-rust-600' : 'text-ink-body'}`}>{t.title}</Link>
                  ))}
                </nav>
              </div>
            </aside>

            <div className="min-w-0">
              {(track.blocks || []).map((block) => (
                <section key={block.id} id={`block-${block.id}`} className="mb-14 scroll-mt-28">
                  <h2 className="font-serif text-[28px] font-semibold text-ink">{block.title}</h2>
                  {block.intro && <p className="mt-2 max-w-3xl leading-relaxed text-ink-muted">{block.intro}</p>}
                  <div className="mt-6 space-y-6">
                    {block.units.map((u, i) => <UnitCard key={u.id} unit={u} index={i} drill={u.drill} />)}
                  </div>
                </section>
              ))}

              {(track.scenarios || []).length > 0 && (
                <section id="scenarios" className="mb-14 scroll-mt-28">
                  <h2 className="font-serif text-[28px] font-semibold text-ink">Worked scenarios</h2>
                  <p className="mt-2 max-w-3xl leading-relaxed text-ink-muted">Clarify first, then grain and contracts, ingestion, modelling, quality gates, serving, cost, and failure/replay — in that order, out loud.</p>
                  <div className="mt-6 space-y-6">
                    {track.scenarios.map((s, i) => <ScenarioCard key={s.id} scenario={s} index={i} />)}
                  </div>
                </section>
              )}

              {(track.sections || []).map((s) => (
                <section key={s.id} id={s.id} className="mb-12 scroll-mt-28">
                  <h2 className="font-serif text-[28px] font-semibold text-ink">{s.title}</h2>
                  <div className="mt-3 space-y-3 leading-relaxed text-ink-body">
                    {String(s.body || '').split(/\n\n+/).map((p, i) => <p key={i}>{p}</p>)}
                  </div>
                  {(s.links || []).length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                      {s.links.map((l) => <Link key={l.href + l.label} to={l.href} className="text-rust-600 underline">{l.label}</Link>)}
                    </div>
                  )}
                </section>
              ))}

              {count > 0 && (
                <section id="plans" className="mb-14 scroll-mt-28">
                  <h2 className="font-serif text-[28px] font-semibold text-ink">Plans that sequence this track</h2>
                  <p className="mt-2 max-w-3xl leading-relaxed text-ink-muted">Navigation, not new content: blocks, drills and scenarios in the order that works when a date is on the calendar. Ticks stay in your browser.</p>
                  <div className="mt-6"><PlanChecklist track={track} /></div>
                </section>
              )}

              {(meta.sheets || []).length > 0 && (
                <section className="mb-14 border-t-2 border-rust-500 pt-6">
                  <h2 className="font-serif text-[24px] font-semibold text-ink">Answer sheets for this track</h2>
                  <p className="mt-2 leading-relaxed text-ink-muted">The track is the prep system; cheat sheets are the scan-ready answer sheets underneath it.</p>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {meta.sheets.map((slug) => (
                      <li key={slug}><Link to={`/cheatsheets/${slug}/`} className="block rounded-lg border border-paper-500 bg-paper-50 px-4 py-3 font-medium text-ink hover:border-rust-500">{sheetTitle(slug)} →</Link></li>
                    ))}
                  </ul>
                </section>
              )}

              {(meta.related || []).length > 0 && (
                <section className="mb-4">
                  <h2 className="font-serif text-[24px] font-semibold text-ink">Keep going</h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    {meta.related.map((id) => {
                      const t = trackById(id);
                      if (!t) return null;
                      return (
                        <Link key={id} to={`/interview-prep/${id}/`} className="rounded-xl border border-paper-500 bg-paper-50 p-4 hover:border-rust-500">
                          <span className="kicker">{t.meta.group}</span>
                          <span className="mt-1 block font-serif text-lg font-semibold text-ink">{t.title} track →</span>
                          <span className="mt-1 block text-sm leading-relaxed text-ink-muted">{t.tagline}</span>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          </div>

          <div className="mt-16"><Newsletter /></div>
        </div>
      </div>
    </>
  );
}
