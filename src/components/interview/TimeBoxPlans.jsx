// Start-here order + 30/60-minute time-boxed plans for wedge tracks.
// Progress is derived from the track's existing browser-local state
// (unit ticks + drill SRS via useInterviewProgress) — the plan stores
// nothing of its own, so it can never claim progress the ledger doesn't.
// First paint is the neutral Start state, matching the SSG shell.
import { Link } from 'react-router-dom';
import { buildTimeBoxPlans } from '@/lib/interview/wedgePlans';
import { Segs, pad2 } from '@/components/interview/Ac3Bits';

export default function TimeBoxPlans({ track, progress }) {
  const { order, plans } = buildTimeBoxPlans(track, track.meta?.practice || []);
  const startHere = order.slice(0, 8);
  const byId = new Map(order.map((u) => [u.id, u]));
  const doneOf = (unitIds) => unitIds.filter((id) => progress.isDone(id)).length;
  const startDone = doneOf(startHere.map((u) => u.id));

  return (
    <section id="timebox" className="ac-route ac-timebox" aria-label={`${track.title} start-here order and time-boxed plans`}>
      <div className="ac-route-head">
        <div>
          <p className="ac-kicker">Start here · Time-boxed</p>
          <h2>Only have 30 or 60 minutes?</h2>
        </div>
        <p className="ac-sub">
          Breadth-first order: the most-asked unit from every checkpoint before any block repeats.<br />
          Triage, not coverage — the full track is below.
        </p>
      </div>

      <ol className="ac-starthere">
        {startHere.map((u, i) => (
          <li key={u.id} className={progress.isDone(u.id) ? 'ac-done' : undefined}>
            <span className="ac-sn">{pad2(i + 1)}</span>
            <span className="ac-sbody">
              <a href={`#${u.id}`}>{u.concept}</a>
              <span className="ac-smeta">
                {u.blockTitle}{u.frequency ? ` · ${u.frequency}` : ''}{progress.isDone(u.id) ? ' · Done in this browser' : ''}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <p className="ac-tb-state">
        {startDone > 0
          ? <><b>{startDone} of {startHere.length} start-here units done</b> in this browser (ticked or drilled).</>
          : 'Not started in this browser — ticks and drill ratings will show here.'}
      </p>

      <div className="ac-tb-plans">
        {plans.map((plan) => (
          <div key={plan.minutes} className="ac-tb-plan">
            <h3>{plan.label}</h3>
            <p className="ac-tb-promise">{plan.promise}</p>
            <ol className="ac-tb-segs">
              {plan.segments.map((seg) => {
                const done = doneOf(seg.unitIds);
                return (
                  <li key={`${seg.from}-${seg.title}`}>
                    <span className="ac-tb-min">{seg.from}–{seg.to} min</span>
                    <span className="ac-tb-body">
                      <span className="ac-tb-title">{seg.title}</span>
                      <span className="ac-tb-detail">{seg.detail}</span>
                      {seg.unitIds.length > 0 && (
                        <span className="ac-tb-units">
                          {seg.unitIds.map((id) => (
                            <a key={id} href={`#${id}`} className={progress.isDone(id) ? 'ac-done' : undefined}>
                              {byId.get(id)?.concept || id}
                            </a>
                          ))}
                        </span>
                      )}
                      {seg.links.length > 0 && (
                        <span className="ac-tb-links">
                          {seg.links.map((l) => <Link key={l.href} to={l.href}>{l.label}</Link>)}
                        </span>
                      )}
                      {seg.unitIds.length > 0 && (
                        <span className="ac-tb-prog">
                          <Segs fractions={seg.unitIds.map((id) => (progress.isDone(id) ? 1 : 0))} />
                          <span>{done > 0 ? `${done} of ${seg.unitIds.length} done in this browser` : `${seg.unitIds.length} units · not started`}</span>
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
      <p className="ac-tb-foot">
        Longer runway? The 7-day and 30-day plans at the foot of this track sequence the whole thing.
        Progress stays in your browser — no account, nothing uploaded.
      </p>
    </section>
  );
}
