import { Link } from 'react-router-dom';
import { canonicalRows, topUpRungs } from '@/lib/u2t3.js';

/** Go-deeper ladder (U2 T3): Articles-first rungs, never a dead end. */
export function U2Ladder({ rungs, heading = 'Go deeper' }) {
  const clean = topUpRungs(rungs, 3);
  return (
    <nav className="u2-ladder" aria-label={heading} data-story="rise">
      <h2>{heading}</h2>
      <ol data-story="stagger">
        {clean.map((r) => (
          <li key={r.href}>
            <Link to={r.href}>
              <span>
                <span className="u2-rung-title">{r.title}</span>
                {r.why && <span className="u2-rung-why">{r.why}</span>}
              </span>
              <span className="u2-chip">{r.kind || 'Next'}</span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Definition-vs-decision verdict table with a you-are-here row. */
export function U2CanonicalTable({ here, links = {} }) {
  return (
    <div className="u2-table-frame u2-verdict" data-story="rise">
      <table>
        <caption className="u2-kicker">Definition vs decision — where to read what</caption>
        <tbody data-story="stagger">
          {canonicalRows(here, links).map((r) => (
            <tr key={r.kind} className={r.here ? 'u2-here' : undefined}>
              <th scope="row">{r.kind}</th>
              <td>{r.here
                ? <strong>{r.where} — you are here</strong>
                : <Link className="font-semibold text-rust-600 underline" to={r.href}>{r.where}</Link>}</td>
              <td>{r.what}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Mental-model reading strip from the page's real section headings. */
export function U2ModelStrip({ headings }) {
  const items = (headings || []).filter(Boolean).slice(0, 5);
  if (items.length < 2) return null;
  return (
    <nav className="u2-model" aria-label="How this page is sequenced" data-story="rise">
      <span className="u2-kicker">Mental model — read in this order</span>
      <ol data-story="stagger">{items.map((h) => <li key={h}>{h}</li>)}</ol>
    </nav>
  );
}
