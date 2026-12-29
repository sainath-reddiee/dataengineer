// src/components/hybrid/FilterRail.jsx — Hub A filter rail (Batch 2).
// One rail for every hub; per-section facet config only. Desktop: sticky
// left rail. Mobile: "Filters" disclosure above results (never a chip wall
// pushing results down). No counts/tallies anywhere (owner rule) — active
// chips + Clear all carry the state. State lives in the URL (callers own
// useSearchParams); this component is presentational + callbacks.
//
// Props:
//   groups: [{ key, heading, options: [{value,label}], selected: [value],
//              onToggle(value), defaultOpen? }]
//   activeChips: [{ key, label, onRemove() }]  (search/sort excluded)
//   onClearAll()
//   sort: { value, options: [{value,label}], onChange(value) } | null
//   scrollable?: cap the desktop rail at viewport height and scroll it
//     internally (long facet lists, e.g. Tools: ~70 options). Default off.
//   children: extra rail content rendered first (e.g. Compare tool picker)
//
// Batch 3 reconciliation (Tools/Cheatsheets): `defaultOpen` and
// `scrollable` are additive and opt-in. A group WITHOUT `defaultOpen`
// renders exactly as Batch 1/2 shipped (static heading, always expanded);
// passing `defaultOpen: true|false` makes that group collapsible with that
// initial state (Tools' Pipeline stage starts collapsed). No Batch 1/2
// consumer needs any change.
import { useState } from 'react';
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';

const chipClass =
  'inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-ink bg-ink px-3 py-1 text-[13px] font-semibold text-paper [overflow-wrap:anywhere]';

export function ActiveFilterChips({ chips, onClearAll }) {
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((chip) => (
        <button key={chip.key} type="button" onClick={chip.onRemove} className={chipClass}
          aria-label={`Remove filter ${chip.label}`}>
          {chip.label}
          <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </button>
      ))}
      <button type="button" onClick={onClearAll}
        className="min-h-[36px] px-2 text-[13px] font-semibold text-rust-700 underline-offset-2 hover:underline">
        Clear all
      </button>
    </div>
  );
}

function RailGroup({ group, mobile = false }) {
  // Collapsible only when the caller opts in via defaultOpen; otherwise
  // the group is always expanded with a static heading (Batch 1/2 form).
  const collapsible = mobile || group.defaultOpen !== undefined;
  const [open, setOpen] = useState(mobile ? group.selected.length > 0 : group.defaultOpen !== false);
  const headingClass =
    'font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-600';
  return (
    <fieldset>
      {collapsible ? (
        <>
          <legend className="sr-only">{group.heading}</legend>
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
            className={`flex w-full items-center justify-between gap-2 text-left ${headingClass}`}>
            {group.heading}
            <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </>
      ) : (
        <legend className={headingClass}>
          {group.heading}
        </legend>
      )}
      {open && (
      <ul className="mt-2.5 space-y-1">
        {group.options.map((option) => {
          const checked = group.selected.includes(option.value);
          return (
            <li key={option.value}>
              <label className={`flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-[14px] leading-snug [overflow-wrap:anywhere] hover:bg-rust-50 lg:text-[15px] ${checked ? 'font-semibold text-ink' : 'text-ink-body'}`}>
                <input type="checkbox" checked={checked}
                  onChange={() => group.onToggle(option.value)}
                  className="h-4 w-4 shrink-0 accent-[#9C3A1A]" />
                {option.label}
              </label>
            </li>
          );
        })}
      </ul>
      )}
    </fieldset>
  );
}

function RailBody({ groups, children, mobile = false }) {
  return (
    <div className="space-y-6">
      {children}
      {groups.map((group) => <RailGroup key={group.key} group={group} mobile={mobile} />)}
    </div>
  );
}

export default function FilterRail({ groups, activeChips = [], onClearAll, sort = null, scrollable = false, variant = 'rail', children }) {
  const [open, setOpen] = useState(false);
  const sortSelect = sort && (
    <label className="flex items-center gap-2 text-[13px] font-semibold text-ink-body">
      Sort
      <select aria-label="Sort results" value={sort.value}
        onChange={(e) => sort.onChange(e.target.value)}
        className="min-h-[44px] rounded-full border border-paper-500 bg-paper-50 px-3 text-[14px] text-ink">
        {sort.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
  // Caller places this as first child of lg:grid-cols-[260px_minmax(0,1fr)];
  // on mobile it stacks full-width above the results.
  return (
    <div className="min-w-0">
      {/* Mobile: disclosure + sort row */}
      <div className={`flex flex-wrap items-center gap-3 ${variant === 'panel' ? '' : 'lg:hidden'}`}>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-paper-500 bg-paper-50 px-4 text-[14px] font-semibold text-ink">
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Filters{activeChips.length ? ` (${activeChips.length} active)` : ''}
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        <span className="ml-auto">{sortSelect}</span>
      </div>
      {open && (
        <div className={`mt-4 rounded-2xl border border-paper-500 bg-paper-50 p-5 pb-3 ${variant === 'panel' ? '' : 'lg:hidden'}`}>
          <RailBody groups={groups} mobile>{children}</RailBody>
          <div className="sticky bottom-0 -mx-5 mt-5 flex items-center gap-3 border-t border-paper-500 bg-paper-50 px-5 py-3">
            {activeChips.length > 0 && (
              <button type="button" onClick={onClearAll}
                className="min-h-[44px] px-2 text-[14px] font-semibold text-rust-700 underline-offset-2 hover:underline">
                Clear all
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)}
              className="ml-auto inline-flex min-h-[44px] items-center rounded-full bg-ink px-5 text-[14px] font-bold text-paper">
              View results
            </button>
          </div>
        </div>
      )}
      {/* Desktop rail (rendered by caller inside the grid's first column;
          this block is the sticky card itself) */}
      {variant !== 'panel' && (<aside className={`sticky top-24 hidden self-start rounded-2xl border border-paper-500 bg-paper-50 p-5 lg:block${scrollable ? ' max-h-[calc(100vh-7rem)] overflow-y-auto' : ''}`}
        aria-label="Filters">
        {sort && <div className="mb-6">{sortSelect}</div>}
        <RailBody groups={groups}>{children}</RailBody>
      </aside>)}
    </div>
  );
}
