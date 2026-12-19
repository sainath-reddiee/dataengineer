/**
 * DenseIndexTable — direction C verdict-row index for compare / how-to hubs.
 * One DOM tree: grid rows that stack on mobile (title, verdict, chip+meta)
 * and align into columns on md+. Title is the link (real-title anchor text);
 * the trailing arrow is a second link to the same href.
 *
 * Props:
 *   rows          [{id?, title, href, verdict|summary, category?, meta?,
 *                   badge?}]  meta = short right-aligned text ('12 min')
 *   filters       [{id, label, count}]  filter chips above the table, OR
 *   filterSlot    node  slot replacing `filters`
 *   activeFilter  id
 *   onFilterChange fn(id)  chips become buttons; without it, item.href links
 *   columnLabels  {title, verdict, category, meta}  header row labels
 *   emptyMessage  node  shown when rows is empty (e.g. no filter matches)
 *   caption       string  aria-label for the list
 *   className     string
 */
import { ArrowUpRight } from 'lucide-react';
import { FilterChips, HybridLink } from './primitives.jsx';

const ROW_GRID =
  'md:grid-cols-[minmax(0,1.15fr)_minmax(0,1.6fr)_auto_4.5rem_2rem] md:items-center md:gap-x-6';

const DenseIndexTable = ({
  rows = [],
  filters,
  filterSlot,
  activeFilter,
  onFilterChange,
  columnLabels = {},
  emptyMessage = 'Nothing matches that filter yet.',
  caption = 'Index',
  className = '',
}) => {
  const labels = {
    title: 'Comparison',
    verdict: 'Verdict in one line',
    category: 'Category',
    meta: 'Read',
    ...columnLabels,
  };

  return (
    <div className={className}>
      {(filterSlot || filters?.length > 0) && (
        <div className="mb-5">
          {filterSlot ?? (
            <FilterChips
              items={filters}
              activeId={activeFilter}
              onSelect={onFilterChange}
              ariaLabel="Filter index"
            />
          )}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-paper-500 bg-paper-50">
        <div
          aria-hidden="true"
          className={`hidden border-b border-paper-500 bg-paper-300 px-5 py-3 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted md:grid ${ROW_GRID}`}
        >
          <span>{labels.title}</span>
          <span>{labels.verdict}</span>
          <span>{labels.category}</span>
          <span className="text-right">{labels.meta}</span>
          <span />
        </div>

        {rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-ink-muted">{emptyMessage}</p>
        ) : (
          <ul aria-label={caption} className="divide-y divide-paper-400">
            {rows.map((row) => {
              const verdict = row.verdict ?? row.summary;
              return (
                <li
                  key={row.id ?? row.href ?? row.title}
                  className={`group grid gap-y-1.5 px-5 py-4 transition-colors hover:bg-paper-300/60 ${ROW_GRID}`}
                >
                  <p className="flex flex-wrap items-center gap-2">
                    <HybridLink
                      href={row.href}
                      className="font-serif text-[17px] font-semibold leading-snug text-ink underline-offset-4 hover:text-rust-600 hover:underline"
                    >
                      {row.title}
                    </HybridLink>
                    {row.badge && (
                      <span className="rounded-full bg-rust-50 px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.06em] text-rust-600">
                        {row.badge}
                      </span>
                    )}
                  </p>
                  {verdict && <p className="leading-relaxed text-ink-muted">{verdict}</p>}
                  <p>
                    {row.category && (
                      <span className="inline-flex items-center rounded-full border border-paper-500 px-3 py-1 text-[13px] font-medium text-ink-soft">
                        {row.category}
                      </span>
                    )}
                  </p>
                  <p className="font-mono text-[13px] text-ink-faint md:text-right">{row.meta}</p>
                  <HybridLink
                    href={row.href}
                    aria-label={`Read ${row.title}`}
                    className="hidden h-8 w-8 items-center justify-center justify-self-end rounded-full text-ink-faint transition-colors group-hover:text-rust-600 md:inline-flex"
                  >
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </HybridLink>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

export default DenseIndexTable;
