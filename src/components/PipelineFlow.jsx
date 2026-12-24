// src/components/PipelineFlow.jsx — Agent A Pipeline Flow DAG.
// SSG final-state-first: server/prerender + first paint = completed pipeline
// (edges drawn, nodes on, packet hidden). On mount, ONLY below-fold
// instances are rewound (.is-armed) and replayed once on scroll-in via
// IntersectionObserver; on-screen instances stay final (no flash, CLS 0).
// Reduced motion: never armed. Pauses packet offscreen / tab hidden.
// Decorative by default (aria-hidden + caption carries meaning); pass
// `label` to expose as an image with that description instead.
import { useEffect, useRef } from 'react';
import { motionOff } from '@/motion/haptics';

const NODES = [
  { x: 70, glyph: '◉', name: 'Source' },
  { x: 240, glyph: 'ƒ', name: 'Transform' },
  { x: 410, glyph: '▦', name: 'Warehouse' },
  { x: 570, glyph: '✓', name: 'Checkpoint' },
];
const EDGES = ['M92 44 H218', 'M262 44 H388', 'M432 44 H548'];

export default function PipelineFlow({
  nodes = NODES, caption = 'Source → Transform → Warehouse → Checkpoint',
  label, className = '', onComplete,
}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    if (motionOff()) return undefined; // OS reduce or manual deh-motion-off
    if (el.getBoundingClientRect().top <= window.innerHeight * 0.85) return undefined; // stay final
    el.classList.add('is-armed');
    let timer;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        el.classList.remove('is-paused');
        if (!el.classList.contains('is-running')) {
          requestAnimationFrame(() => el.classList.add('is-running'));
          timer = setTimeout(() => {
            el.classList.remove('is-armed', 'is-running');
            el.classList.add('is-done');
            io.disconnect();
            onComplete?.(); // caller may haptic('complete', el) — tap-originated flows only
          }, 3000);
        }
      } else if (el.classList.contains('is-running')) {
        el.classList.add('is-paused');
      }
    }, { threshold: 0.35 });
    io.observe(el);
    const onVis = () => el.classList.toggle(
      'is-paused', document.hidden && el.classList.contains('is-running'));
    document.addEventListener('visibilitychange', onVis);
    return () => { io.disconnect(); clearTimeout(timer); document.removeEventListener('visibilitychange', onVis); };
  }, [onComplete]);

  return (
    <figure ref={ref} data-deh-pipe="" className={`deh-pipe ${className}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' })}>
      <svg viewBox="0 0 640 96" focusable="false">
        {EDGES.map((d, i) => (
          <g key={d}>
            <path className="deh-pipe-edge" d={d} />
            <path className="deh-pipe-edge-fill" d={d} pathLength="100"
              style={{ '--d': i * 600 }} />
          </g>
        ))}
        <circle className="deh-pipe-halo" cx="0" cy="44" r="13" />
        <circle className="deh-pipe-packet" cx="0" cy="44" r="7" />
        {nodes.map((n, i) => (
          <g key={n.name} className="deh-pipe-node" style={{ '--d': 500 + i * 600 }}>
            <rect x={n.x - 22} y="22" width="44" height="44" rx="12" />
            <text className="deh-pipe-glyph" x={n.x} y="52">{n.glyph}</text>
            <text x={n.x} y="86">{n.name}</text>
          </g>
        ))}
      </svg>
      {caption ? <figcaption className="deh-pipe-caption">{caption}</figcaption> : null}
    </figure>
  );
}
