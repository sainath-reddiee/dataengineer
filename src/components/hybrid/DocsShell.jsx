/**
 * DocsShell — detail v3 content-first shell (19 Dec 2026) for detail pages
 * (glossary / compare / how-to / errors / reference / cheatsheets / tools).
 *
 * V3 pattern:
 *   1. ONE breadcrumb line above the content (kicker merged into it, e.g.
 *      `← How-to · Airflow`) — pass it via `breadcrumb`; never repeat a
 *      kicker/breadcrumb inside `children`. Title + byline come first in
 *      `children`, then TL;DR / the tool itself, above the fold.
 *   2. No sibling pills before content, no metadata table, no floating or
 *      sticky elements, no rail newsletter. The page's one dark Weekly
 *      block goes at the end of `children`, rendered by the page itself.
 *   3. Desktop (xl+): slim plain-text right rail in normal flow — TOC,
 *      Articles first ("Read next — Articles"), related, then up to 3
 *      siblings + an "All N →" text link. Not sticky, not floating.
 *   4. Mobile (<xl): single column. Related (Articles first) sits below
 *      the content; siblings collapse into a plain-text disclosure AFTER
 *      the content ("More in Airflow how-to (48 guides)"). The TOC rail
 *      is desktop-only so nothing pushes the title/TL;DR below the fold.
 *
 * Note: related renders twice in the DOM (desktop rail capped copy +
 * below-content full copy, one always display:none) so each position is
 * correct without JS. Keep `headings`/`related` arrays stable.
 *
 * Props:
 *   sectionLabel  string  section name, e.g. 'How-to' (rail/disclosure labels)
 *   siblings      [{label|title, href, active?, badge?}]  section siblings
 *   siblingsTitle string  desktop rail heading, default sectionLabel/'More'
 *   siblingsAllHref / siblingsAllLabel  "All N →" target/label (desktop rail);
 *                 href falls back to the last linked breadcrumb item
 *   moreLabel     string  mobile disclosure label; default
 *                 `More in ${sectionLabel} (${siblings.length})`
 *   railItems / railGroups  legacy aliases for `siblings` (flat / grouped);
 *                 groups flatten in order, Articles first
 *   rail          node    slot replacing the sibling list in the desktop rail
 *   breadcrumb    [{label, href}]  the one breadcrumb line above content;
 *                 alias `breadcrumbs` and SEO {name, url} items accepted
 *                 too (site-wide shape) — normalized, never silently empty
 *   headings      TocRail headings array (see Rails.jsx)
 *   activeHeadingId string
 *   related       RelatedRail items array (real-title anchors, Articles first)
 *   relatedTitle  string  heading for non-article related, default 'Related'
 *   aside         node    extra desktop-rail content under siblings
 *   children      node    page content (H1, byline, TL;DR/tool, body…)
 *   className / contentClassName  strings
 */
import { ChevronDown } from 'lucide-react';
import { RelatedRail, TocRail } from './Rails.jsx';
import { Breadcrumbs, HybridLink, Kicker } from './primitives.jsx';
import { normalizeBreadcrumbItems } from '@/lib/breadcrumbs.js';

const itemLabel = (item) => item.label ?? item.title;

const isArticlesItem = (item) =>
  /article/i.test(itemLabel(item) ?? '') || /^\/(articles|blog)\/?$/.test(item.href ?? '');

/** Articles first, stable within each group (owner rule, 19 Dec 2026). */
const articlesFirst = (items) => [
  ...items.filter(isArticlesItem),
  ...items.filter((item) => !isArticlesItem(item)),
];

const SiblingLinks = ({ items }) => (
  <ul className="mt-2 space-y-1.5">
    {items.map((item) => (
      <li key={`${item.href}-${itemLabel(item)}`}>
        <HybridLink
          href={item.href}
          aria-current={item.active ? 'page' : undefined}
          className={`text-[15px] leading-snug underline-offset-4 hover:text-rust-600 hover:underline ${
            item.active ? 'font-semibold text-rust-600' : 'text-ink-soft'
          }`}
        >
          {itemLabel(item)}
          {item.badge !== undefined && item.badge !== null && (
            <span className="ml-1.5 font-mono text-[11px] text-ink-faint">{item.badge}</span>
          )}
        </HybridLink>
      </li>
    ))}
  </ul>
);

/**
 * Slim plain-text section/sibling list (desktop rail). Caps at `limit`
 * (default 3) with an "All N →" text link when there are more.
 */
export const SectionRail = ({
  sectionLabel,
  railItems,
  railGroups,
  items,
  limit = 3,
  allHref,
  allLabel,
  className = '',
}) => {
  const flat = articlesFirst(
    items ??
      (railGroups?.length ? railGroups.flatMap((group) => group.items ?? []) : railItems ?? [])
  );
  if (!flat.length) return null;
  const shown = limit ? flat.slice(0, limit) : flat;
  const hasMore = flat.length > shown.length;
  return (
    <nav aria-label={sectionLabel ? `${sectionLabel} sections` : 'Sections'} className={className}>
      {sectionLabel && <Kicker>{sectionLabel}</Kicker>}
      <SiblingLinks items={shown} />
      {hasMore && allHref && (
        <HybridLink
          href={allHref}
          className="mt-2.5 inline-block text-sm font-medium text-rust-600 underline-offset-4 hover:underline"
        >
          {allLabel ?? `All ${flat.length} →`}
        </HybridLink>
      )}
    </nav>
  );
};

/** Mobile sibling disclosure: collapsed, plain text, after the content. */
const MoreSiblings = ({ label, items }) => {
  if (!items.length) return null;
  return (
    <details className="group border-y border-paper-500 py-2">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-[15px] font-medium text-ink [&::-webkit-details-marker]:hidden">
        <span>{label}</span>
        <ChevronDown
          className="h-4 w-4 shrink-0 text-ink-faint transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="pb-3">
        <SiblingLinks items={items} />
      </div>
    </details>
  );
};

const DocsShell = ({
  sectionLabel,
  siblings,
  siblingsTitle,
  siblingsAllHref,
  siblingsAllLabel,
  moreLabel,
  railItems,
  railGroups,
  rail,
  breadcrumb,
  breadcrumbs,
  headings,
  activeHeadingId,
  related,
  relatedTitle = 'Related',
  aside,
  children,
  className = '',
  contentClassName = '',
}) => {
  const siblingItems = articlesFirst(
    siblings ??
      (railGroups?.length ? railGroups.flatMap((group) => group.items ?? []) : railItems ?? [])
  );
  const hasSiblings = siblingItems.length > 0;
  const hasRail = Boolean(headings?.length || related?.length || rail || hasSiblings || aside);
  const crumbs = normalizeBreadcrumbItems(breadcrumb ?? breadcrumbs);
  const allHref =
    siblingsAllHref ?? [...crumbs].reverse().find((item) => item.href)?.href;
  const disclosureLabel =
    moreLabel ??
    (sectionLabel
      ? `More in ${sectionLabel} (${siblingItems.length})`
      : `More (${siblingItems.length})`);

  return (
    <div className={`mx-auto w-full max-w-[1120px] px-4 sm:px-6 ${className}`}>
      <div
        className={`grid gap-x-12 ${
          hasRail ? 'xl:grid-cols-[minmax(0,1fr)_240px]' : ''
        }`}
      >
        {/* Content column: breadcrumb, then title/TL;DR immediately. */}
        <div className={`min-w-0 py-6 sm:py-8 ${contentClassName}`}>
          {crumbs.length > 0 && <Breadcrumbs items={crumbs} className="mb-4" />}

          {children}

          {/* Below content (< xl): related Articles-first, then siblings. */}
          {(related?.length > 0 || hasSiblings) && (
            <div className="mt-12 space-y-8 xl:hidden">
              {related?.length > 0 && <RelatedRail items={related} title={relatedTitle} />}
              {hasSiblings && <MoreSiblings label={disclosureLabel} items={siblingItems} />}
            </div>
          )}
        </div>

        {/* Slim plain-text right rail (desktop xl+), static in flow. */}
        {hasRail && (
          <aside className="hidden py-8 xl:block">
            <div className="space-y-8">
              {headings?.length > 0 && <TocRail headings={headings} activeId={activeHeadingId} />}
              {related?.length > 0 && (
                <RelatedRail
                  items={related}
                  title={relatedTitle}
                  articleLimit={3}
                  limit={3}
                />
              )}
              {rail ??
                (hasSiblings && (
                  <SectionRail
                    sectionLabel={siblingsTitle ?? sectionLabel ?? 'More'}
                    items={siblingItems}
                    limit={3}
                    allHref={allHref}
                    allLabel={siblingsAllLabel}
                  />
                ))}
              {aside}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};

export default DocsShell;
