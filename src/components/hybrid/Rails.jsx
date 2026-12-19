/**
 * Right-rail components for DocsShell (direction B).
 *
 * TocRail — "On this page" from a headings array.
 *   Props:
 *     headings    [{id, label|title|text, level?}]  id = in-page anchor id
 *                 (page must render matching heading ids; index.css already
 *                 gives headings scroll-margin for the fixed header)
 *     activeId    string  currently-read heading id (rust + left rule)
 *     title       string  default 'On this page'
 *     collapsible bool    render as <details> (mobile, above content)
 *     defaultOpen bool    details open state, default false
 *     className   string
 *   Renders null when headings is empty.
 *
 * RelatedRail — resolver links with real-title anchor text (never "click
 * here"); pass the target page's actual title as `title`.
 *   Props:
 *     items     [{title, href, kicker|category, description?}]
 *     title     string  default 'Related'
 *     variant   'card'|'plain'  card = bordered paper card (mock B), plain =
 *               bare list for use inside another card / below content
 *     className string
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
    <ul className="mt-3 space-y-0.5 border-l border-paper-500">
      {items.map((heading) => {
        const active = activeId !== undefined && String(activeId) === String(heading.id);
        return (
          <li key={heading.id}>
            <a
              href={`#${heading.id}`}
              aria-current={active ? 'location' : undefined}
              className={`-ml-px block border-l-2 py-1.5 text-sm leading-snug transition-colors ${
                (heading.level ?? 2) >= 3 ? 'pl-7' : 'pl-4'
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
      <details
        open={defaultOpen}
        className={`group rounded-2xl border border-paper-500 bg-paper-50 px-5 py-4 ${className}`}
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden">
          <Kicker as="span">{title}</Kicker>
          <ChevronDown
            className="h-4 w-4 text-ink-faint transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        {list}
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

export const RelatedRail = ({ items = [], title = 'Related', variant = 'card', className = '' }) => {
  const links = items.filter((item) => item && item.href && (item.title ?? item.label));
  if (!links.length) return null;

  const list = (
    <ul className="mt-3 divide-y divide-paper-400">
      {links.map((item) => (
        <li key={item.href} className="py-2.5 first:pt-0 last:pb-0">
          {(item.kicker ?? item.category) && (
            <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-faint">
              {item.kicker ?? item.category}
            </p>
          )}
          <HybridLink
            href={item.href}
            className="mt-0.5 block text-[15px] font-medium leading-snug text-ink underline-offset-4 hover:text-rust-600 hover:underline"
          >
            {item.title ?? item.label}
          </HybridLink>
          {item.description && (
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">{item.description}</p>
          )}
        </li>
      ))}
    </ul>
  );

  if (variant === 'plain') {
    return (
      <nav aria-label={title} className={className}>
        <Kicker>{title}</Kicker>
        {list}
      </nav>
    );
  }

  return (
    <nav aria-label={title} className={`rounded-2xl border border-paper-500 bg-paper-50 p-5 ${className}`}>
      <Kicker>{title}</Kicker>
      {list}
    </nav>
  );
};
