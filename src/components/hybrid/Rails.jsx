/**
 * Right-rail components for DocsShell — detail v3 (19 Dec 2026).
 *
 * Slim plain-text rail: no pills, no cards, nothing sticky/floating, and
 * no newsletter/subscribe block ever (the page's one dark Weekly block
 * lives at the end of the content column, rendered by the page itself).
 *
 * TocRail — "On this page" from a headings array.
 *   Props:
 *     headings    [{id, label|title|text, level?}]  id = in-page anchor id
 *                 (page must render matching heading ids)
 *     activeId    string  currently-read heading id (rust + left rule)
 *     title       string  default 'On this page'
 *     collapsible bool    render as a plain <details> disclosure
 *     defaultOpen bool    details open state, default false
 *     className   string
 *   Renders null when headings is empty.
 *
 * RelatedRail — resolver links with real-title anchor text (never "click
 * here"); pass the target page's actual title as `title`.
 *   Props:
 *     items        [{title, href, kicker|category, description?}]
 *     title        string  heading for the non-article group, default 'Related'
 *     articleTitle string  default 'Read next — Articles'
 *     articleLimit number  cap on article links shown (rail copy)
 *     limit        number  cap on non-article links shown (rail copy)
 *     variant      accepted for back-compat ('card'|'plain'); v3 always
 *                  renders the same slim plain-text list
 *     className    string
 *   Articles always come first (owner rule): items whose kicker/category
 *   mentions "article" or whose href is under /articles/ form the first
 *   group; everything else follows under `title`.
 *   Renders null when items is empty.
 */
import { ChevronDown } from 'lucide-react';
import { HybridLink, Kicker } from './primitives.jsx';

const headingLabel = (heading) => heading.label ?? heading.title ?? heading.text ?? heading.id;

export const TocRail = ({
  headings,
  items: itemsProp, // alias for headings (inline page shells used `items`)
  activeId,
  title = 'On this page',
  collapsible = false,
  defaultOpen = false,
  className = '',
}) => {
  const items = (headings ?? itemsProp ?? []).filter(
    (heading) => heading && heading.id && headingLabel(heading)
  );
  if (!items.length) return null;

  const list = (
    <ul className="mt-2 space-y-0.5 border-l border-paper-500">
      {items.map((heading) => {
        const active = activeId !== undefined && String(activeId) === String(heading.id);
        return (
          <li key={heading.id}>
            <a
              href={`#${heading.id}`}
              aria-current={active ? 'location' : undefined}
              className={`-ml-px block border-l-2 py-1 text-sm leading-snug transition-colors ${
                (heading.level ?? 2) >= 3 ? 'pl-6' : 'pl-3'
              } ${
                active
                  ? 'border-rust-500 font-medium text-rust-600'
                  : 'border-transparent text-ink-muted hover:border-rust-300 hover:text-ink'
              }`}
            >
              {headingLabel(heading)}
            </a>
          </li>
        );
      })}
    </ul>
  );

  if (collapsible) {
    return (
      <details open={defaultOpen} className={`group border-y border-paper-500 py-2 ${className}`}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden">
          <Kicker as="span">{title}</Kicker>
          <ChevronDown
            className="h-4 w-4 text-ink-faint transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="pb-2">{list}</div>
      </details>
    );
  }

  return (
    <nav aria-label={title} className={className}>
      <Kicker>{title}</Kicker>
      {list}
    </nav>
  );
};

const isArticleItem = (item) =>
  /article/i.test(item.kicker ?? item.category ?? '') ||
  /^\/(articles|blog)\//.test(item.href ?? '');

const RelatedGroup = ({ heading, items }) => {
  if (!items.length) return null;
  return (
    <nav aria-label={heading}>
      <Kicker>{heading}</Kicker>
      <ul className="mt-2 space-y-2.5">
        {items.map((item) => (
          <li key={item.href}>
            {(item.kicker ?? item.category) && !isArticleItem(item) && (
              <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-faint">
                {item.kicker ?? item.category}
              </p>
            )}
            <HybridLink
              href={item.href}
              className="block text-[15px] font-medium leading-snug text-ink underline-offset-4 hover:text-rust-600 hover:underline"
            >
              {item.title ?? item.label}
            </HybridLink>
            {item.description && (
              <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{item.description}</p>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
};

export const RelatedRail = ({
  items = [],
  title = 'Related',
  articleTitle = 'Read next — Articles',
  articleLimit,
  limit,
  variant: _variant, // v3: plain text only, card variant retired
  className = '',
}) => {
  const links = items.filter((item) => item && item.href && (item.title ?? item.label));
  if (!links.length) return null;

  const articles = links.filter(isArticleItem);
  const rest = links.filter((item) => !isArticleItem(item));
  const shownArticles = articleLimit ? articles.slice(0, articleLimit) : articles;
  const shownRest = limit ? rest.slice(0, limit) : rest;

  return (
    <div className={`space-y-7 ${className}`}>
      <RelatedGroup heading={articleTitle} items={shownArticles} />
      <RelatedGroup heading={title} items={shownRest} />
    </div>
  );
};
