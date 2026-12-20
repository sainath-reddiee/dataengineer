// "Keep going" cross-links for tool detail pages (20 Dec 2026 audit):
// related tools, the paired cheat sheet, the go-deeper article, and a
// deep reference (glossary / how-to / compare / errors / reference).
// Data: src/data/toolCrossLinks.js (audit map, phase-filtered by the
// AdSense gate). The SSG generator renders the same block into static
// HTML, so crawlers and no-JS visitors get identical anchors.
import { Link } from 'react-router-dom';
import { toolCrossLinks } from '@/data/toolCrossLinks';
import { articlesForTool } from '@/data/toolArticleLinks';

const GROUPS = [
  ['related', 'Related tools'],
  ['cheatsheet', 'Cheat sheet'],
  ['article', 'Go deeper'],
  ['deep', 'Reference'],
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
      aria-label="Keep going"
      className={`rounded-2xl border border-paper-500 bg-paper-50 p-6 ${className}`}
    >
      <h2 className="font-serif text-[22px] font-semibold text-ink">Keep going</h2>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        {groups.map((group) => (
          <nav key={group.key} aria-label={group.label}>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-rust-500">
              {group.label}
            </p>
            <ul className="mt-2 space-y-1.5 text-[15px]">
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
        ))}
      </div>
    </section>
  );
}
