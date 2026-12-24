// "Keep going" learning ladder for tool detail pages (U2 T4, 24 Dec
// 2026; links from the 20 Dec 2026 audit): sequenced rungs — read the
// article, keep the cheat sheet, check the reference, then run the next
// tool. Every audit link still renders; only the presentation changed
// from a plain grouped list to a numbered path.
// Data: src/data/toolCrossLinks.js (audit map, phase-filtered by the
// AdSense gate). The SSG generator renders the same block into static
// HTML, so crawlers and no-JS visitors get identical anchors.
import { Link } from 'react-router-dom';
import { toolCrossLinks } from '@/data/toolCrossLinks';
import { articlesForTool } from '@/data/toolArticleLinks';

const GROUPS = [
  ['article', 'Read — go deeper'],
  ['cheatsheet', 'Keep — cheat sheet'],
  ['deep', 'Check — reference'],
  ['related', 'Run — next tool'],
];

export default function ToolCrossLinks({ slug, className = '' }) {
  const links = toolCrossLinks(slug);
  // The rail already lists registry articles; don't repeat one here.
  const railHrefs = new Set(articlesForTool(slug).map((a) => `${a.href}/`));
  links.article = links.article.filter((l) => !railHrefs.has(l.href));

  const groups = GROUPS.map(([key, label]) => ({ key, label, items: links[key] })).filter(
    (g) => g.items.length > 0
  );
  if (!groups.length) return null;

  return (
    <section
      id="keep-going"
      aria-label="Keep going"
      className={`scroll-mt-24 rounded-2xl border border-paper-500 bg-paper-50 p-6 ${className}`}
    >
      <h2 className="font-serif text-[22px] font-semibold text-ink">
        <span className="mr-2 italic text-rust-500" aria-hidden="true">4</span>
        Keep going
      </h2>
      <ol className="u2-tool-ladder">
        {groups.map((group) => (
          <li key={group.key}>
            <nav aria-label={group.label}>
              <span className="u2-tool-rung-k">{group.label}</span>
              <ul className="space-y-1.5 text-[15px]">
              {group.items.map((item) => (
                <li key={item.href}>
                  <Link
                    to={item.href.replace(/\/$/, '')}
                    className="font-medium text-ink-body underline decoration-paper-600 underline-offset-2 hover:text-rust-600"
                  >
                    {item.anchor}
                  </Link>
                </li>
              ))}
              </ul>
            </nav>
          </li>
        ))}
      </ol>
    </section>
  );
}
