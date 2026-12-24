// U2 next-step ladder (24 Dec 2026): one ordered ladder at the end
// of every article — Article -> Concept -> Interview/Practice ->
// Tool. Rungs from src/lib/nextStepLadder.js (shared with SSG).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { curatedLinksFor } from '@/lib/internalLinks';
import { ladderRungs } from '@/lib/nextStepLadder';

export default function NextStepLadder({ slug, onRungs }) {
  const [curated, setCurated] = useState(null);

  useEffect(() => {
    let live = true;
    import('@/data/internalLinks.json')
      .then((mod) => {
        if (live) setCurated(curatedLinksFor(mod.default, `/articles/${slug}/`));
      })
      .catch(() => { if (live) setCurated([]); });
    return () => { live = false; };
  }, [slug]);

  const rungs = ladderRungs(slug, curated || []);

  useEffect(() => {
    if (curated && onRungs) onRungs(rungs.map((r) => r.href.split('?')[0]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curated, slug]);

  return (
    <section aria-label="Next step, in order" className="u2-ladder mx-auto max-w-2xl lg:max-w-none">
      <p className="u2-kicker">Keep learning</p>
      <h2>Next step, in order</h2>
      <ol>
        {rungs.map((rung) => (
          <li key={rung.kind}>
            <Link to={rung.href}>
              <span>
                <span className="u2-rung-title">{rung.title}</span>
                <span className="u2-rung-why">{rung.why}</span>
              </span>
              <span className="u2-chip">{rung.kind}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
