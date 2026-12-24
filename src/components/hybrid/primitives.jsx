/**
 * Hybrid design system — shared primitives (surface 1/6).
 *
 * Palette (existing tokens, tailwind.config.js + src/index.css):
 *   cream paper #FAF8F4  -> bg-paper / bg-paper-50 (card) / bg-paper-300 (tint)
 *   ink         #1B1A17  -> text-ink / text-ink-soft / text-ink-muted / text-ink-faint
 *   rust        #B4441F  -> rust-500 (accent), rust-600 (hover), rust-50 (tint)
 *   hairline             -> border-paper-500
 *
 * WARNING — inverted legacy palette: `text-white` resolves to ink and
 * `bg-white` to ink in this codebase, and paper/ink swap in dark mode.
 * Dark blocks (newsletter, verdict) must use fixed hex arbitrary values
 * (bg-[#1B1A17], text-[#FAF8F4]) so they stay dark in both themes.
 * Never use text-white / bg-white / bg-black in hybrid components.
 *
 * Exports:
 *   HybridLink   — internal paths use react-router <Link>; http(s)/#anchors/
 *                  file URLs (.xml, .pdf, …) use a plain <a>.
 *                  Props: href (required), className, children, ...rest
 *   Kicker       — mono small-caps rust label. Props: children, className, as
 *   Chip         — pill; renders <a>/<Link> when href, <button> when onClick,
 *                  else <span>. Props: label|children, count, href, onClick,
 *                  active, className, ariaLabel
 *   FilterChips  — chip row from data. Props: items [{id|value, label, count,
 *                  href}], activeId, onSelect(id), className, ariaLabel.
 *                  With onSelect, chips are buttons; with item.href, links.
 *   HubSearchInput — search-first input w/ icon + optional shortcut hint.
 *                  Props: value, onChange(value), placeholder, label (a11y),
 *                  shortcut (e.g. '⌘K'), autoFocus, className, id, name
 *   Breadcrumbs  — Props: items [{label, href}] (last item = current page,
 *                  rendered as text with aria-current), className. Also
 *                  accepts the site-wide SEO shape — `breadcrumbs` prop
 *                  and/or {name, url} items (generateBreadcrumbs output) —
 *                  normalized via normalizeBreadcrumbItems.
 *   TldrCallout  — rust-tint TL;DR card for detail pages.
 *                  Props: label='TL;DR', children, className
 *   PickCard     — editorial featured/stacked pick card for hubs.
 *                  Props: kicker, title, href, description, featured (larger
 *                  serif + padding), ctaLabel, className
 */
import { Link } from 'react-router-dom';
import { normalizeBreadcrumbItems } from '@/lib/breadcrumbs.js';
import { ArrowRight, Search } from 'lucide-react';

const isExternalHref = (href) =>
  !href ||
  href.startsWith('#') ||
  href.startsWith('http://') ||
  href.startsWith('https://') ||
  href.startsWith('mailto:') ||
  /\.(xml|pdf|txt|json|rss)(\?|#|$)/.test(href);

export const HybridLink = ({ href, className, children, ...rest }) => {
  if (isExternalHref(href)) {
    return (
      <a href={href} className={className} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link to={href} className={className} {...rest}>
      {children}
    </Link>
  );
};

export const Kicker = ({ children, className = '', as: Tag = 'p' }) => (
  <Tag className={`kicker ${className}`}>{children}</Tag>
);

const chipClass = (active) =>
  `inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rust-500 ${
    active
      ? 'border-[#1B1A17] bg-[#1B1A17] text-[#FAF8F4]'
      : 'border-paper-500 bg-paper-50 text-ink-soft hover:border-rust-300 hover:text-rust-600'
  }`;

export const Chip = ({ label, children, count, href, onClick, active = false, className = '', ariaLabel }) => {
  const content = (
    <>
      {children ?? label}
      {count !== undefined && count !== null && (
        <span className={`font-mono text-xs ${active ? 'text-[#CFC7B8]' : 'text-ink-faint'}`}>{count}</span>
      )}
    </>
  );
  const classes = `${chipClass(active)} ${className}`;
  if (href) {
    return (
      <HybridLink href={href} className={classes} aria-label={ariaLabel} aria-current={active ? 'page' : undefined}>
        {content}
      </HybridLink>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={classes} aria-label={ariaLabel} aria-pressed={active}>
        {content}
      </button>
    );
  }
  return <span className={classes}>{content}</span>;
};

export const FilterChips = ({ items = [], activeId, onSelect, className = '', ariaLabel = 'Filter' }) => {
  if (!items.length) return null;
  return (
    <div className={`flex flex-wrap gap-2 ${className}`} role="group" aria-label={ariaLabel}>
      {items.map((item) => {
        const id = item.id ?? item.value ?? item.label;
        return (
          <Chip
            key={id}
            label={item.label}
            count={item.count}
            href={onSelect ? undefined : item.href}
            onClick={onSelect ? () => onSelect(id) : undefined}
            active={activeId !== undefined && String(activeId) === String(id)}
          />
        );
      })}
    </div>
  );
};

export const HubSearchInput = ({
  value,
  onChange,
  placeholder = 'Search…',
  label = 'Search',
  shortcut,
  autoFocus = false,
  className = '',
  id,
  name,
}) => (
  <div
    className={`flex items-center gap-3 rounded-2xl border border-paper-500 bg-paper-50 px-5 py-1 shadow-[0_10px_30px_rgba(80,55,20,0.08)] transition-colors focus-within:border-rust-400 ${className}`}
  >
    <Search className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden="true" />
    <label className="sr-only" htmlFor={id}>
      {label}
    </label>
    <input
      id={id}
      name={name}
      type="search"
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      placeholder={placeholder}
      autoFocus={autoFocus}
      autoComplete="off"
      className="min-h-11 w-full min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-faint focus:outline-none"
    />
    {shortcut && (
      <kbd className="hidden shrink-0 rounded border border-paper-500 bg-paper-300 px-1.5 py-0.5 font-mono text-[11px] text-ink-faint sm:inline">
        {shortcut}
      </kbd>
    )}
  </div>
);

export const Breadcrumbs = ({ items, breadcrumbs, className = '' }) => {
  const crumbs = normalizeBreadcrumbItems(items ?? breadcrumbs);
  if (!crumbs.length) return null;
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="-my-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
        {crumbs.map((item, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-2">
              {index > 0 && <span aria-hidden="true" className="text-ink-faint">/</span>}
              {isLast || !item.href ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className={`inline-flex min-h-11 items-center ${isLast ? 'font-medium text-rust-600 dark:text-[#E8936F]' : ''}`}
                >
                  {item.label}
                </span>
              ) : (
                <HybridLink
                  href={item.href}
                  className="inline-flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline"
                >
                  {item.label}
                </HybridLink>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export const TldrCallout = ({ label = 'TL;DR', children, className = '' }) => (
  <aside className={`rounded-2xl border border-rust-100 bg-rust-50 p-5 sm:p-6 ${className}`}>
    <Kicker>{label}</Kicker>
    <div className="mt-2 text-[17px] leading-relaxed text-ink-body">{children}</div>
  </aside>
);

export const PickCard = ({
  kicker,
  title,
  href,
  description,
  featured = false,
  ctaLabel,
  className = '',
}) => (
  <article
    className={`group rounded-2xl border border-paper-500 bg-paper-50 transition-colors hover:border-rust-300 ${
      featured ? 'p-7 sm:p-9' : 'p-5 sm:p-6'
    } ${className}`}
  >
    {kicker && <Kicker>{kicker}</Kicker>}
    <h3 className={`mt-2 font-serif font-semibold leading-tight text-ink ${featured ? 'text-3xl sm:text-4xl' : 'text-[21px]'}`}>
      {href ? (
        <HybridLink href={href} className="underline-offset-4 hover:text-rust-600 hover:underline">
          {title}
        </HybridLink>
      ) : (
        title
      )}
    </h3>
    {description && (
      <p className={`mt-3 leading-relaxed text-ink-muted ${featured ? 'text-[17px]' : 'text-sm'}`}>{description}</p>
    )}
    {href && ctaLabel && (
      <HybridLink
        href={href}
        className="mt-4 inline-flex min-h-11 items-center gap-1.5 font-medium text-rust-600 underline-offset-4 hover:underline"
      >
        {ctaLabel}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </HybridLink>
    )}
  </article>
);
