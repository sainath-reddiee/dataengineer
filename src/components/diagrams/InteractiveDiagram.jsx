import { useState } from 'react';

// Accessible step-through diagram: nodes are real buttons (hover, tap and
// keyboard focus all select), detail panel below, no floating elements.
export default function InteractiveDiagram({ spec }) {
  const [active, setActive] = useState(0);
  if (!spec?.nodes?.length) return null;
  const node = spec.nodes[Math.min(active, spec.nodes.length - 1)];
  return (
    <figure className="my-8 rounded-lg border border-[#e3d9c8] bg-[#fffdf8] p-5" aria-label={spec.title}>
      <figcaption className="mb-4 font-serif text-lg font-semibold text-[#1b1a17]">{spec.title}</figcaption>
      <div className="flex flex-wrap items-stretch gap-2" role="tablist" aria-label={spec.title}>
        {spec.nodes.map((n, i) => (
          <span key={n.id} className="flex items-center gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              className={i === active
                ? 'rounded-full bg-[#b4441f] px-4 py-2 text-sm font-semibold text-[#faf8f4]'
                : 'rounded-full border border-[#d8cbb4] bg-[#faf8f4] px-4 py-2 text-sm font-medium text-[#1b1a17]'}
            >
              {n.label}
            </button>
            {i < spec.nodes.length - 1 ? <span aria-hidden="true" className="text-[#b4441f]">→</span> : null}
          </span>
        ))}
      </div>
      <p className="mt-4 leading-relaxed text-[#3d382f]" aria-live="polite">{node.detail}</p>
    </figure>
  );
}
