/**
 * DocsShell — direction B three-column reference shell for detail pages
 * (glossary / compare / how-to / errors / reference / cheatsheets).
 *
 * Layout:
 *   xl+        left section rail | content | right TOC+related+subscribe,
 *              both rails sticky under the fixed 64px header
 *   lg–xl      left rail | content (TOC collapses above content as <details>,
 *              related + subscribe move below content)
 *   <lg        single column; section rail becomes a horizontal chip row,
 *              TOC <details> above content, related + subscribe below
 * Note: TOC/related/subscribe render twice in the DOM (desktop rail +
 * collapsed/below-content copies, one always display:none) so each position
 * is correct without JS. Keep `headings`/`related` arrays stable.
 *
 * Props:
 *   sectionLabel  string  rail eyebrow, e.g. 'Glossary'
 *   railItems     [{label, href, active?, badge?}]  flat section nav, OR
 *   railGroups    [{label, items: [{label, href, active?, badge?}]}]
 *   rail          node    slot replacing railItems/railGroups entirely
 *   breadcrumb    [{label, href}]  rendered above the content column
 *   headings      TocRail headings array (see Rails.jsx)
 *   activeHeadingId string
 *   related       RelatedRail items array (real-title anchors)
 *   relatedTitle  string  default 'Related'
 *   subscribe     bool|node  true (default) = compact DarkNewsletterBlock;
 *                 node = custom slot; false = none
 *   subscribeSource string  analytics source for the compact block
 *   aside         node    extra desktop-rail content under subscribe
 *   children      node    page content (H1, TL;DR, body…)
 *   className / contentClassName  strings
 */
import DarkNewsletterBlock from './DarkNewsletterBlock.jsx';
import { RelatedRail, TocRail } from './Rails.jsx';
import { Breadcrumbs, Chip, HybridLink, Kicker } from './primitives.jsx';

const railLinkClass = (active) =>
  `flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 py-2 text-[15px] leading-snug transition-colors ${
    active
      ? 'bg-rust-50 font-semibold text-rust-600'
      : 'text-ink-soft hover:bg-paper-300 hover:text-ink'
  }`;

const RailItems = ({ items }) => (
  <ul className="space-y-0.5">
    {items.map((item) => (
      <li key={`${item.href}-${item.label}`}>
        <HybridLink
          href={item.href}
          className={railLinkClass(item.active)}
          aria-current={item.active ? 'page' : undefined}
        >
          <span>{item.label}</span>
          {item.badge !== undefined && item.badge !== null && (
            <span className="shrink-0 font-mono text-[11px] text-ink-faint">{item.badge}</span>
          )}
        </HybridLink>
      </li>
    ))}
  </ul>
);

export const SectionRail = ({ sectionLabel, railItems, railGroups, className = '' }) => (
  <nav aria-label={sectionLabel ? `${sectionLabel} sections` : 'Sections'} className={className}>
    {sectionLabel && <Kicker className="px-3">{sectionLabel}</Kicker>}
    {railGroups?.length > 0 ? (
      <div className="mt-4 space-y-6">
        {railGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-faint">
              {group.label}
            </p>
            <div className="mt-2">
              <RailItems items={group.items ?? []} />
            </div>
          </div>
        ))}
      </div>
    ) : (
      <div className="mt-4">
        <RailItems items={railItems ?? []} />
      </div>
    )}
  </nav>
);

const DocsShell = ({
  sectionLabel,
  railItems,
  railGroups,
  rail,
  breadcrumb,
  headings,
  activeHeadingId,
  related,
  relatedTitle = 'Related',
  subscribe = true,
  subscribeSource = 'docs_rail',
  aside,
  children,
  className = '',
  contentClassName = '',
}) => {
  const flatRailItems = railGroups?.length
    ? railGroups.flatMap((group) => group.items ?? [])
    : railItems ?? [];
  const hasRail = Boolean(rail) || flatRailItems.length > 0;
  const subscribeNode =
    subscribe === true ? (
      <DarkNewsletterBlock variant="compact" source={subscribeSource} />
    ) : subscribe ? (
      subscribe
    ) : null;
  const hasRightRail = Boolean(headings?.length || related?.length || subscribeNode || aside);

  return (
    <div className={`mx-auto w-full max-w-[1280px] px-4 sm:px-6 ${className}`}>
      <div
        className={`grid gap-x-10 ${
          hasRail && hasRightRail
            ? 'lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_250px]'
            : hasRail
              ? 'lg:grid-cols-[240px_minmax(0,1fr)]'
              : hasRightRail
                ? 'xl:grid-cols-[minmax(0,1fr)_250px]'
                : ''
        }`}
      >
        {/* Left section rail (desktop) */}
        {hasRail && (
          <aside className="hidden border-r border-paper-500 py-10 pr-6 lg:block">
            <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-4 pr-1">
              {rail ?? (
                <SectionRail sectionLabel={sectionLabel} railItems={railItems} railGroups={railGroups} />
              )}
            </div>
          </aside>
        )}

        {/* Content column */}
        <div className={`min-w-0 py-8 sm:py-10 lg:px-2 xl:px-4 ${contentClassName}`}>
          {breadcrumb?.length > 0 && <Breadcrumbs items={breadcrumb} className="mb-6" />}

          {/* Mobile section rail: horizontal chips */}
          {hasRail && flatRailItems.length > 0 && (
            <div
              className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:hidden"
              role="group"
              aria-label={sectionLabel ? `${sectionLabel} sections` : 'Sections'}
            >
              {flatRailItems.map((item) => (
                <Chip
                  key={`${item.href}-${item.label}`}
                  label={item.label}
                  count={item.badge}
                  href={item.href}
                  active={Boolean(item.active)}
                />
              ))}
            </div>
          )}

          {/* Collapsed TOC above content (< xl) */}
          {headings?.length > 0 && (
            <TocRail headings={headings} activeId={activeHeadingId} collapsible className="mb-8 xl:hidden" />
          )}

          {children}

          {/* Related + subscribe below content (< xl) */}
          {(related?.length > 0 || subscribeNode) && (
            <div className="mt-12 space-y-6 xl:hidden">
              {related?.length > 0 && <RelatedRail items={related} title={relatedTitle} />}
              {subscribeNode}
            </div>
          )}
        </div>

        {/* Right rail (desktop xl+) */}
        {hasRightRail && (
          <aside className="hidden py-10 xl:block">
            <div className="sticky top-24 max-h-[calc(100vh-7rem)] space-y-8 overflow-y-auto pb-4 pr-1">
              {headings?.length > 0 && <TocRail headings={headings} activeId={activeHeadingId} />}
              {related?.length > 0 && <RelatedRail items={related} title={relatedTitle} />}
              {subscribeNode}
              {aside}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};

export default DocsShell;
