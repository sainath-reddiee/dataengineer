// One core interview unit in the AC3 ledger: gutter spine (done/current/
// hollow), pull-quote say-first, labelled 60s/proof/wrong/trap, follow-ups
// in <details>, drill + read links, browser-local done tick. The index
// variant is the collapsed ledger row — full text stays in the DOM.
// Markup mirrors the SSG shell (scripts/lib/communityPages.js).
import { Link } from 'react-router-dom';
import { pad2 } from './Ac3Bits';
import InlineBold from '@/components/practice/InlineBold';

const HOT = /constantly|very common|asked/i;

function UnitBody({ unit, drill, done, ticked, drilled, onToggle, showQuestion = true }) {
  return (
    <>
      {showQuestion && <h3>{unit.question}</h3>}
      {unit.voiceTag && <p className="ac-voice-tag">{unit.voiceTag}</p>}
      <blockquote className="ac-pull">
        <span className="ac-kicker">Say this first</span>
        <p>“<InlineBold text={unit.sayFirst} />”</p>
      </blockquote>
      <div className="ac-sec">
        <span className="ac-lab">The 60-second expansion</span>
        <p className="ac-body"><InlineBold text={unit.sixty} /></p>
      </div>
      {unit.proof && (unit.proof.code || unit.proof.note) && (
        <div className="ac-sec">
          <span className="ac-lab">Proof — {unit.proof.label}{unit.proofKind ? ` · ${unit.proofKind}` : ''}</span>
          {unit.proof.code && <pre className="ac-code"><code>{unit.proof.code}</code></pre>}
          {unit.proof.note && <p className="ac-proof-note"><InlineBold text={unit.proof.note} /></p>}
        </div>
      )}
      {(unit.wrongAnswer || unit.trap) && (
        <div className="ac-aside">
          {unit.wrongAnswer && (
            <div className="ac-wrong">
              <span className="ac-kicker">Wrong answer that sinks people</span>
              <p><InlineBold text={unit.wrongAnswer} /></p>
            </div>
          )}
          {unit.trap && (
            <div>
              <span className="ac-kicker">Trap follow-up</span>
              <p><InlineBold text={unit.trap} /></p>
              {unit.trapAnswer && <p><strong>Trap answer:</strong> <InlineBold text={unit.trapAnswer} /></p>}
            </div>
          )}
        </div>
      )}
      {unit.example && (
        <div className="ac-sec">
          <span className="ac-lab">Filled example</span>
          <p className="ac-body"><InlineBold text={unit.example} /></p>
        </div>
      )}
      {unit.proveIt && <p className="ac-proof-note"><InlineBold text={unit.proveIt} /></p>}
      {(unit.followUps || []).length > 0 && (
        <details data-story-details className="ac-fu">
          <summary>
            Follow-ups interviewers chain next
            <span className="ac-plus" aria-hidden="true">+</span>
          </summary>
          <div className="ac-fu-body">
            {unit.followUps.map((f, i) => (
              <div key={i}>
                <p className="ac-fu-q">{f.q}</p>
                <p className="ac-fu-a"><InlineBold text={f.a} /></p>
              </div>
            ))}
          </div>
        </details>
      )}
      <div className="ac-unit-foot">
        {drill && (
          <Link to={drill.href} className="ac-btn ac-btn-primary">{drill.relevance === 'related' ? 'Related drill →' : 'Drill this →'}</Link>
        )}
        {onToggle && (ticked || !drilled ? (
          <button
            type="button"
            className={`ac-done-btn${done ? ' ac-is-done' : ''}`}
            aria-pressed={!!ticked}
            onClick={() => onToggle(unit.id)}
          >
            {ticked ? 'Done ✓ — undo' : 'Mark done'}
          </button>
        ) : (
          <span className="ac-done-btn ac-is-done" title="Rated in drill mode; drill it again to reschedule">
            Done ✓ via drill
          </span>
        ))}
        {(unit.links || []).length > 0 && (
          <span className="ac-read">
            <span>Read:</span>
            {unit.links.map((l) => (
              <Link key={l.href + l.label} to={l.href}>{l.label}</Link>
            ))}
          </span>
        )}
        {drill && <span className="ac-read"><span>{drill.label}</span></span>}
      </div>
    </>
  );
}

export default function UnitCard({
  unit, index, drill, state = 'todo', done = false, ticked = false,
  drilled = false, onToggle, variant = 'expanded', last = false,
}) {
  const caption = [unit.concept, unit.difficulty, unit.frequency, unit.provenance === 'ai-muse-pending-review' ? 'AI-assisted · pending human review' : null, done ? 'Done' : null]
    .filter(Boolean).join(' · ');
  if (variant === 'index') {
    return (
      <details data-story-details id={unit.id}>
        <summary>
          <span className="ac-inum">{pad2(index + 1)}</span>
          <span className="ac-iq">
            {unit.question}
            <span className="ac-ic">{caption}</span>
          </span>
          <span className="ac-open" aria-hidden="true">
            <span className="ac-open-label">Expand +</span>
            <span className="ac-close-label">Close −</span>
          </span>
        </summary>
        <div className="ac-in">
          <UnitBody unit={unit} drill={drill} done={done} ticked={ticked} drilled={drilled} onToggle={onToggle} showQuestion={false} />
        </div>
      </details>
    );
  }
  return (
    <article id={unit.id} className={`ac-unit${last ? ' ac-last' : ''}`}>
      <div className="ac-gutter">
        {onToggle && (ticked || !drilled) ? (
          <button
            type="button"
            className={`ac-dot${state === 'done' ? ' ac-done' : state === 'now' ? ' ac-now' : ''}`}
            aria-pressed={!!ticked}
            aria-label={ticked ? `Unit ${index + 1} done — undo` : `Mark unit ${index + 1} done`}
            onClick={() => onToggle(unit.id)}
          >
            {state === 'done' ? '✓' : ''}
          </button>
        ) : (
          <div className={`ac-dot${state === 'done' ? ' ac-done' : state === 'now' ? ' ac-now' : ''}`} aria-hidden="true">
            {state === 'done' ? '✓' : ''}
          </div>
        )}
        <div className="ac-gn">{pad2(index + 1)}</div>
        <div className="ac-gst">{state === 'done' ? 'Done' : state === 'now' ? 'You are here' : 'To do'}</div>
      </div>
      <div className="ac-unit-body">
        <div className="ac-unit-top">
          <span className="ac-kicker">Unit {pad2(index + 1)} · {unit.concept}</span>
          {unit.difficulty && <span className="ac-chip">{unit.difficulty}</span>}
          {unit.frequency && (
            <span className={`ac-chip${HOT.test(unit.frequency) ? ' ac-chip-hot' : ''}`}>{unit.frequency}</span>
          )}
        </div>
        <UnitBody unit={unit} drill={drill} done={done} ticked={ticked} drilled={drilled} onToggle={onToggle} />
      </div>
    </article>
  );
}
