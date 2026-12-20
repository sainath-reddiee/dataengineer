// src/components/roadmaps/ProgressMeter.jsx
// Fixed-height progress row: the same size before and after progress loads,
// so the page never shifts. State, not tallies: no "X of Y" in the UI
// (the percentage stays available to assistive tech via the progressbar).
const ProgressMeter = ({ done, total, percent, label = 'Progress' }) => (
  <div className="h-12" aria-label={`${label}: ${done === 0 ? 'not started' : done === total ? 'complete' : 'in progress'}`}>
    <div className="flex items-baseline justify-between text-sm text-ink-muted mb-1.5">
      <span>{done === 0 ? 'Not started' : done === total ? 'Complete — review any time' : 'In progress'}</span>
    </div>
    <div className="h-2 rounded-full bg-paper-200 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label}>
      <div className="h-full bg-rust-500 transition-[width] duration-300" style={{ width: `${percent}%` }} />
    </div>
  </div>
);

export default ProgressMeter;
