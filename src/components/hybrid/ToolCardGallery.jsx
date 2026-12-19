/**
 * ToolCard / ToolCardGallery — direction D task-first tool cards.
 *
 * ToolCard props:
 *   title       string  card heading + link text (real tool title)
 *   href        string
 *   description node    one-line outcome copy
 *   kicker      node    category eyebrow (category accepted as alias)
 *   icon        node    lucide icon element, e.g. <Calculator className="h-7 w-7" />
 *   badge       string  small rust pill next to the kicker (e.g. 'New')
 *   meta        node    footer-left text (e.g. 'Free · No signup')
 *   ctaLabel    string  default 'Open tool'
 *   className   string
 *
 * ToolCardGallery props:
 *   tools     array of ToolCard props, OR children = <ToolCard/> elements
 *   columns   2|3|4  desktop columns, default 3 (1 col mobile, 2 col sm)
 *   className string
 */
import { ArrowRight } from 'lucide-react';
import { HybridLink, Kicker } from './primitives.jsx';

export const ToolCard = ({
  title,
  href,
  description,
  kicker,
  category,
  icon,
  badge,
  meta,
  ctaLabel = 'Open tool',
  className = '',
}) => (
  <article
    className={`group flex flex-col rounded-2xl border border-paper-500 bg-paper-50 p-6 transition-all hover:-translate-y-0.5 hover:border-rust-300 hover:shadow-[0_12px_32px_rgba(80,55,20,0.10)] sm:p-7 ${className}`}
  >
    <div className="flex items-start justify-between gap-3">
      {icon && <div className="text-rust-500">{icon}</div>}
      {badge && (
        <span className="rounded-full bg-rust-50 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-rust-600">
          {badge}
        </span>
      )}
    </div>
    {(kicker ?? category) && <Kicker className="mt-4">{kicker ?? category}</Kicker>}
    <h3 className="mt-1.5 font-serif text-[23px] font-semibold leading-tight text-ink">
      {href ? (
        <HybridLink href={href} className="underline-offset-4 hover:text-rust-600 hover:underline">
          {title}
        </HybridLink>
      ) : (
        title
      )}
    </h3>
    {description && <p className="mt-2 flex-1 leading-relaxed text-ink-muted">{description}</p>}
    <div className="mt-5 flex items-center justify-between gap-3">
      {href && (
        <HybridLink
          href={href}
          className="inline-flex min-h-11 items-center gap-1.5 font-medium text-rust-600 underline-offset-4 hover:underline"
        >
          {ctaLabel}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </HybridLink>
      )}
      {meta && <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-faint">{meta}</span>}
    </div>
  </article>
);

const COLUMN_CLASSES = {
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
  4: 'sm:grid-cols-2 xl:grid-cols-4',
};

export const ToolCardGallery = ({ tools, columns = 3, children, className = '' }) => (
  <div className={`grid gap-5 ${COLUMN_CLASSES[columns] ?? COLUMN_CLASSES[3]} ${className}`}>
    {tools ? tools.map((tool) => <ToolCard key={tool.href ?? tool.title} {...tool} />) : children}
  </div>
);

export default ToolCardGallery;
