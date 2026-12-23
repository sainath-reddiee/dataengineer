// One core interview unit: question as asked, say-first line, 60-second
// expansion, worked proof, wrong answer, trap + follow-ups, drill + links.
// Cream/rust editorial system; details/summary keeps the page scannable and
// the full text crawlable in the static shell.
import { Link } from 'react-router-dom';

const CHIP = 'rounded-full border border-paper-500 px-2 py-0.5 text-xs text-ink-muted';

export default function UnitCard({ unit, index, drill }) {
  return (
    <article id={unit.id} className="scroll-mt-28 rounded-xl border border-paper-500 bg-paper-50 p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="kicker mr-1">{String(index + 1).padStart(2, '0')} · {unit.concept}</span>
        {unit.difficulty && <span className={CHIP}>{unit.difficulty}</span>}
        {unit.frequency && <span className={CHIP}>{unit.frequency}</span>}
      </div>
      <h3 className="mt-3 font-serif text-[21px] font-semibold leading-snug text-ink">{unit.question}</h3>

      <div className="mt-4 border-l-[3px] border-rust-500 bg-paper-100 px-4 py-3">
        <p className="kicker mb-1">Say this first</p>
        <p className="text-[16px] font-medium leading-relaxed text-ink">“{unit.sayFirst}”</p>
      </div>

      <p className="mt-4 leading-relaxed text-ink-body">
        <span className="font-semibold text-ink">60 seconds: </span>{unit.sixty}
      </p>

      {unit.proof && (unit.proof.code || unit.proof.note) && (
        <div className="mt-4">
          <p className="kicker mb-2">Prove it — {unit.proof.label}</p>
          {unit.proof.code && (
            <pre className="overflow-x-auto rounded-lg bg-ink p-4 text-[13px] leading-relaxed text-paper-50"><code>{unit.proof.code}</code></pre>
          )}
          {unit.proof.note && <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{unit.proof.note}</p>}
        </div>
      )}

      {unit.wrongAnswer && (
        <p className="mt-4 leading-relaxed text-ink-body">
          <span className="font-semibold text-rust-600">Wrong answer that sinks people: </span>{unit.wrongAnswer}
        </p>
      )}
      {unit.trap && (
        <p className="mt-2 leading-relaxed text-ink-body">
          <span className="font-semibold text-ink">Trap follow-up: </span>{unit.trap}
        </p>
      )}

      {(unit.followUps || []).length > 0 && (
        <details className="group mt-4 rounded-lg border border-paper-500 bg-paper-100">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-2 text-sm font-medium text-ink">
            Follow-ups interviewers chain next
            <span aria-hidden="true" className="text-rust-600 group-open:rotate-45 transition-transform">+</span>
          </summary>
          <div className="space-y-4 border-t border-paper-500 px-4 py-4">
            {unit.followUps.map((f, i) => (
              <div key={i}>
                <p className="font-medium text-ink">{f.q}</p>
                <p className="mt-1 leading-relaxed text-ink-body">{f.a}</p>
              </div>
            ))}
          </div>
        </details>
      )}

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {drill && (
          <Link to={drill.href} className="font-medium text-rust-600 underline">
            Drill: {drill.label} →
          </Link>
        )}
        {(unit.links || []).map((l) => (
          <Link key={l.href + l.label} to={l.href} className="text-rust-600 underline">{l.label}</Link>
        ))}
      </div>
    </article>
  );
}
