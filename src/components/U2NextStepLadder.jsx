// U2 T2 next-step ladder (compare/how-to detail). Rungs come from
// src/lib/u2CompareHowto.js so the SSG shell renders the identical ladder.
import { Link } from 'react-router-dom';
import { ladderRungs } from '@/lib/u2CompareHowto';

export default function U2NextStepLadder({ kind, links }) {
  const rungs = ladderRungs(kind, links);
  return (
    <nav className="u2t2-ladder" aria-label="Next step, in order">
      <p className="u2t2-kicker">Keep learning</p>
      <h2>Next step, in order</h2>
      <ol>
        {rungs.map((rung) => (
          <li key={rung.cluster}>
            <Link to={rung.href}>
              <span>
                <span className="u2t2-rung-title">{rung.title}</span>
                <span className="u2t2-rung-why">{rung.why}</span>
              </span>
              <span className="u2t2-chip">{rung.kind}</span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
