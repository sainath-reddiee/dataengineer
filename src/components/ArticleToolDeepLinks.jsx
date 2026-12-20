// "Try it in the tool" — article -> tool deep links with the article's
// worked example prefilled (?ex=<id>&from=<article-slug>). Driven by the
// same registry the tool pages use in reverse (toolArticleLinks), so a
// tool and its articles can never drift apart. The 20 Dec 2026 audit
// added the 51 tools that registry never covered plus article ->
// cheat-sheet links (src/data/articleCrossLinks.js, phase-filtered by
// the AdSense gate); those tools have no curated preset yet, so they
// link plain with ?from= attribution only. Renders nothing when the
// article has neither.
import { Link } from 'react-router-dom';
import { toolsForArticle } from '@/data/toolArticleLinks';
import { articleCrossLinks } from '@/data/articleCrossLinks';
import { TOOLS } from '@/data/toolsCatalog';

const toolTitle = (slug) => TOOLS.find((t) => t.slug === slug)?.title || slug;

export default function ArticleToolDeepLinks({ slug }) {
  const items = toolsForArticle(slug);
  const cross = articleCrossLinks(slug);
  const covered = new Set(items.map((item) => item.toolSlug));
  const extraTools = cross.tools.filter(
    (t) => !covered.has(t.href.replace(/^\/tools\//, '').replace(/\/$/, ''))
  );
  if (!items.length && !extraTools.length && !cross.cheatsheets.length) return null;
  return (
    <>
      {(items.length > 0 || extraTools.length > 0) && (
        <section
          aria-label="Try it in the tool"
          className="mt-10 border-t border-paper-400 pt-8"
        >
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-rust-500">
            Try it in the tool
          </p>
          <ul className="mt-4 space-y-4">
            {items.map((item) => (
              <li key={item.toolSlug}>
                <Link
                  to={item.href}
                  className="font-serif text-lg font-semibold leading-snug text-ink hover:text-rust-600"
                >
                  {toolTitle(item.toolSlug)}
                  {item.label ? <> — {item.label}</> : null}
                </Link>
                {item.blurb && (
                  <span className="block text-sm leading-relaxed text-ink-muted">
                    {item.blurb} Opens prefilled, free, in your browser.
                  </span>
                )}
              </li>
            ))}
            {extraTools.map((item) => (
              <li key={item.href}>
                <Link
                  to={`${item.href.replace(/\/$/, '')}?from=${slug}`}
                  className="font-serif text-lg font-semibold leading-snug text-ink hover:text-rust-600"
                >
                  {item.anchor}
                </Link>
                <span className="block text-sm leading-relaxed text-ink-muted">
                  Free, in your browser — nothing uploaded.
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {cross.cheatsheets.length > 0 && (
        <section
          aria-label="Keep the reference open"
          className="mt-10 border-t border-paper-400 pt-8"
        >
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-rust-500">
            Keep the reference open
          </p>
          <ul className="mt-4 space-y-4">
            {cross.cheatsheets.map((item) => (
              <li key={item.href}>
                <Link
                  to={item.href.replace(/\/$/, '')}
                  className="font-serif text-lg font-semibold leading-snug text-ink hover:text-rust-600"
                >
                  {item.anchor}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
