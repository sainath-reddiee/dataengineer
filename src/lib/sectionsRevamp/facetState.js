// src/lib/sectionsRevamp/facetState.js
// URL facet-state helpers for Filter Rail batch4 (Weekly / Interview /
// Practice / Roadmaps), reconciled onto the Batch 2 shared rail
// (src/components/hybrid/FilterRail.jsx). The rail component itself is
// shared; only these batch4 facet helpers live here. parseList/withValue/
// withList+toggleValue match Batch 2 facetTags paramList/withParam/
// toggleParam semantics exactly — consolidate there only if facetTags
// moves out of src/lib/pseo/.
// Multi-select groups are comma-joined in one query param, e.g.
// ?stack=snowflake,sql&level=Advanced — shareable and back-button safe.
// Single-value legacy params (?stack=snowflake) parse identically.

export function parseList(params, key) {
  return (params.get(key) || '').split(',').map((s) => s.trim()).filter(Boolean);
}

export function toggleValue(list, value) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export function withList(params, key, list) {
  const next = new URLSearchParams(params);
  if (list.length) next.set(key, list.join(','));
  else next.delete(key);
  return next;
}

export function withValue(params, key, value) {
  const next = new URLSearchParams(params);
  if (value) next.set(key, value);
  else next.delete(key);
  return next;
}

const LABEL_OVERRIDES = {
  dbt: 'dbt', sql: 'SQL', aws: 'AWS', gcp: 'GCP', ai: 'AI',
  'act-now': 'Act now', 'skill-drill': 'Skill drill',
  certification: 'Certification', 'full-mock': 'Full mock length',
  '30-60': '30–60 minutes', 'under-30': 'Under 30 minutes',
  'starting-out': 'Starting out',
  'working-de-levelling-up': 'Working DE levelling up',
  'senior-platform': 'Senior / platform',
  'a-few-months': 'A few months', ongoing: 'Ongoing', weeks: 'Weeks',
  'trade-off': 'Trade-off', 'system-design': 'System design',
  'coding-sql': 'Coding / SQL', due: 'Due for review',
  new: 'New', learning: 'Learning', todo: 'To do', done: 'Done',
};

export function labelize(value) {
  if (LABEL_OVERRIDES[value]) return LABEL_OVERRIDES[value];
  return String(value).replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Chips for every selected value across groups: [{key,label,onRemove}]. */
export function chipsFor(groups, selections, onToggle) {
  const chips = [];
  for (const group of groups) {
    for (const value of selections[group.id] || []) {
      const option = group.options.find((o) => o.value === value);
      chips.push({
        key: `${group.id}:${value}`,
        label: `${group.label}: ${option ? option.label : labelize(value)}`,
        onRemove: () => onToggle(group.id, value),
      });
    }
  }
  return chips;
}

/**
 * Adapt batch4 facet groups ({id,label,options} + selections map +
 * onToggle(groupId, value)) to the Batch 2 shared-rail API
 * ({key,heading,options,selected,onToggle(value)}). Groups with no options
 * are dropped: the shared rail renders a heading for every group it is
 * given, where the batch4 rail hid empty groups.
 */
export function railGroups(groups, selections, onToggle) {
  return groups
    .filter((group) => group.options.length > 0)
    .map((group) => ({
      key: group.id,
      heading: group.label,
      options: group.options,
      selected: selections[group.id] || [],
      onToggle: (value) => onToggle(group.id, value),
    }));
}

/**
 * Search field classes for rail children. The Batch 2 rail has no search
 * prop, so consumers render the input as a child; it carries aria-label
 * instead of an id because the rail renders children in both the mobile
 * disclosure and the desktop aside.
 */
export const railSearchLabelClass =
  'block text-xs font-semibold uppercase tracking-wider text-ink-muted';
export const railSearchInputClass =
  'w-full min-h-11 rounded-lg border border-paper-500 bg-paper-50 px-3 py-2 text-sm font-normal normal-case tracking-normal text-ink ' +
  'placeholder:text-ink-faint focus:outline-none focus-visible:ring-2 focus-visible:ring-rust-500';
