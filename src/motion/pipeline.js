// Pipeline Flow enhancer for SSG shells / non-React surfaces.
// Destination: src/lib/pipeline.js (React surfaces use PipelineFlow.jsx,
// which mirrors this logic — keep timings in sync). No dependencies.
// Markup contract: <figure class="deh-pipe" data-deh-pipe> …final-state SVG…
// (edges drawn, nodes on, packet hidden). This module only rewinds +
// replays instances that start below the fold, so there is never a
// complete→rewound flash and never layout shift (transform/opacity/
// stroke-dashoffset only, via motion.css).
import { motionOff as reduced } from './haptics.js';

export function initPipeline(root = document) {
  const els = [...root.querySelectorAll('[data-deh-pipe]:not([data-deh-pipe-init])')];
  if (!els.length || reduced() || typeof IntersectionObserver === 'undefined') {
    els.forEach((el) => el.classList.add('is-done')); // instant final state
    return () => {};
  }
  const timers = new WeakMap();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const el = e.target;
      if (e.isIntersecting) {
        el.classList.remove('is-paused');
        if (el.classList.contains('is-armed') && !el.classList.contains('is-running')) {
          requestAnimationFrame(() => el.classList.add('is-running'));
          // Settle to final state after packet lands (2.4s + stagger).
          timers.set(el, setTimeout(() => {
            el.classList.remove('is-armed', 'is-running');
            el.classList.add('is-done'); io.unobserve(el);
          }, 3000));
        }
      } else if (el.classList.contains('is-running')) {
        el.classList.add('is-paused'); // packet freezes offscreen
      }
    }
  }, { threshold: 0.35 });

  for (const el of els) {
    el.dataset.dehPipeInit = '1';
    // Only rewind if safely below the fold; on-screen at load = final
    // state stays (SSG parity, no flash). Replay is a scroll-in reward.
    if (el.getBoundingClientRect().top > innerHeight * 0.85) el.classList.add('is-armed');
    else el.classList.add('is-done');
    io.observe(el);
  }
  const onVis = () => els.forEach((el) =>
    el.classList.toggle('is-paused', document.hidden && el.classList.contains('is-running')));
  document.addEventListener('visibilitychange', onVis);
  return () => { io.disconnect(); document.removeEventListener('visibilitychange', onVis); };
}

// Reading-progress ratio -> run-bar state. Pure: caller owns scroll/rAF.
// Returns label; NEVER vibrates (scroll is not a tap outcome).
export function runState(ratio) {
  const pct = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
  const stage = pct <= 0 ? 'queued' : pct >= 98 ? 'checkpoint ✓' : 'running';
  return { pct, stage, label: `Run: ${pct}% · ${stage}`,
           ticks: [0.25, 0.5, 0.75, 1].map((t) => ratio >= t - 0.005) };
}
export default initPipeline;
