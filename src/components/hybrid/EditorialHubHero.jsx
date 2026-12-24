/**
 * EditorialHubHero — direction A hub hero (glossary / how-to / compare /
 * errors / reference / cheatsheets / tools hubs).
 *
 * Props:
 *   kicker      string|node   mono rust eyebrow, e.g. "The Reference Shelf · 200 terms"
 *   title       node          serif H1 content; wrap accent words in
 *                             <em className="text-rust-500"> for the mock look
 *   standfirst  node          one/two-sentence deck under the title
 *   search      node          slot — usually <HubSearchInput …/> from primitives
 *   categories  array         [{id, label, count, href}] rendered as chips, OR
 *   chips       node          slot that replaces `categories` when provided
 *   activeCategory  id        chip highlighted as active (matches item.id/label)
 *   onCategorySelect fn(id)   when set, category chips are filter buttons
 *                             instead of links
 *   stats       array         [{value, label}] hairline stats row under chips
 *   align       'center'|'left'  default 'center' (A/D mocks); 'left' for
 *                             dense-index hubs (C mock)
 *   children    node          extra content under the stats row
 *   className   string        wrapper classes
 *
 * The hero owns top spacing only; the page owns the container below it.
 */
import { FilterChips, Kicker } from './primitives.jsx';

const EditorialHubHero = ({
  kicker,
  title,
  standfirst,
  search,
  categories,
  chips,
  activeCategory,
  onCategorySelect,
  stats,
  align = 'center',
  children,
  className = '',
}) => {
  const centered = align !== 'left';
  return (
    <section className={`mx-auto w-full deh-frame px-4 pb-10 pt-12 sm:px-6 sm:pt-16 ${className}`}>
      <div className={centered ? 'text-center' : 'text-left'}>
        {kicker && <Kicker>{kicker}</Kicker>}
        <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[58px]">
          {title}
        </h1>
        {standfirst && (
          <p
            className={`mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted sm:text-[19px] ${
              centered ? 'mx-auto' : ''
            }`}
          >
            {standfirst}
          </p>
        )}
        {search && <div className={`mt-8 max-w-2xl ${centered ? 'mx-auto' : ''}`}>{search}</div>}
        {(chips || categories?.length > 0) && (
          <div className={`mt-6 ${centered ? 'flex justify-center' : ''}`}>
            {chips ?? (
              <FilterChips
                items={categories}
                activeId={activeCategory}
                onSelect={onCategorySelect}
                ariaLabel="Categories"
                className={centered ? 'justify-center' : ''}
              />
            )}
          </div>
        )}
        {stats?.length > 0 && (
          <dl
            className={`mt-10 flex flex-wrap gap-x-10 gap-y-4 border-t border-paper-500 pt-6 ${
              centered ? 'justify-center text-center' : ''
            }`}
          >
            {stats.map((stat) => (
              <div key={stat.label} className="flex flex-col">
                <dt className="order-2 mt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-faint">
                  {stat.label}
                </dt>
                <dd className="order-1 font-serif text-2xl font-semibold text-ink">{stat.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {children}
      </div>
    </section>
  );
};

export default EditorialHubHero;
