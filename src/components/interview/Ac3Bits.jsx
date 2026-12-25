/* eslint-disable react-refresh/only-export-components -- exports helpers alongside components on purpose */
// Shared AC3 signature pieces (ink cover masthead, stats strip, segmented
// checkpoint ticks). Markup mirrors the SSG shell in
// scripts/lib/communityPages.js; styling is the .ac-* system in index.css.
export const pad2 = (n) => String(n).padStart(2, '0');

/** One tick per entry; each entry is a 0..1 completion fraction. No rings, no %. */
export function Segs({ fractions }) {
  return (
    <div className="ac-segs" aria-hidden="true">
      {fractions.map((f, i) => {
        const frac = Math.min(1, Math.max(0, f));
        return (
          <i key={i}>
            <b
              className="story-seg-fill"
              style={{ width: '100%', transform: `scaleX(${frac})`, '--seg-f': frac, '--story-i': i }}
            />
          </i>
        );
      })}
    </div>
  );
}

export function Mast({ left, right }) {
  return (
    <div className="ac-mast">
      <span>{left}</span>
      <span>{right}</span>
    </div>
  );
}

export function Stats({ items }) {
  return (
    <div className="ac-stats">
      {items.map((s) => (
        <div key={s.label}><b>{s.value}</b><span>{s.label}</span></div>
      ))}
    </div>
  );
}

export function stateLine(done, total, noun = 'done') {
  if (total === 0) return 'Not started';
  if (done === 0) return 'Not started';
  if (done >= total) return `${done} of ${total} ${noun} · cleared`;
  return `${done} of ${total} ${noun}`;
}
