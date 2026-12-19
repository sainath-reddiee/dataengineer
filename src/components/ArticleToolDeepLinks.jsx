// "Try it in the tool" — article -> tool deep links with the article's
// worked example prefilled (?ex=<id>&from=<article-slug>). Driven by the
// same registry the tool pages use in reverse (toolArticleLinks), so a
// tool and its articles can never drift apart. Renders nothing for
// articles with no mapped tool.
import { Link } from 'react-router-dom';
import { toolsForArticle } from '@/data/toolArticleLinks';
import { TOOLS } from '@/data/toolsCatalog';

const toolTitle = (slug) => TOOLS.find((t) => t.slug === slug)?.title || slug;

export default function ArticleToolDeepLinks({ slug }) {
  const items = toolsForArticle(slug);
  if (!items.length) return null;
  return (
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
      </ul>
    </section>
  );
}
