// src/lib/filterState.js
/**
 * Shared Filter Rail state helpers (Unified Filter System, Hub A).
 *
 * Pure functions, no React: URL parsing/serialising, facet matching and
 * search scoring. Batch 3 (Tools + Cheatsheets) ships this; other section
 * batches should import it rather than fork it.
 *
 * Semantics everywhere: multi-select WITHIN a facet (OR), AND across
 * facets. URL params are comma lists (`?platform=snowflake,dbt`), canonical
 * stays the bare hub URL, params are never indexed.
 */

/** Parse a comma-list param, keeping only values in `allowed` (a Set). */
export function parseListParam(params, key, allowed) {
  const raw = params.get(key);
  if (!raw) return [];
  const values = raw.split(',').map((v) => v.trim()).filter(Boolean);
  return allowed ? values.filter((v) => allowed.has(v)) : values;
}

/** Toggle one value in a selection array (returns a new array). */
export function toggleValue(selected, value) {
  return selected.includes(value)
    ? selected.filter((v) => v !== value)
    : [...selected, value];
}

/**
 * Does `item` satisfy every facet in `selected`?
 * `getters` maps facet id -> (item) => array of values the item carries.
 * An empty selection for a facet matches everything.
 */
export function matchesFacets(item, selected, getters) {
  for (const [facetId, values] of Object.entries(selected)) {
    if (!values || values.length === 0) continue;
    const carried = getters[facetId] ? getters[facetId](item) : [];
    if (!values.some((v) => carried.includes(v))) return false;
  }
  return true;
}

export function hasActiveFilters(selected, query = '') {
  return Boolean(query.trim()) ||
    Object.values(selected).some((values) => values && values.length > 0);
}

/** Flat [{facetId, value}] list for active-filter chips. */
export function activeFilterList(selected) {
  return Object.entries(selected).flatMap(([facetId, values]) =>
    (values || []).map((value) => ({ facetId, value }))
  );
}

/**
 * Write selections + scalar params back into a URLSearchParams copy.
 * Empty selections delete their param, so the default view is the bare URL.
 * `extra` maps param name -> value ('' / null deletes).
 */
export function buildFilterParams(params, selected, extra = {}) {
  const next = new URLSearchParams(params);
  for (const [facetId, values] of Object.entries(selected)) {
    if (values && values.length > 0) next.set(facetId, values.join(','));
    else next.delete(facetId);
  }
  for (const [key, value] of Object.entries(extra)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return next;
}

/**
 * Facet options that actually occur in the visible set, in vocab order.
 * Facets derive from what is visible (gate-aware): an option with no
 * visible item never renders, so gated inventory cannot leak into chrome.
 */
export function visibleOptions(vocabOptions, items, getter) {
  const present = new Set();
  items.forEach((item) => getter(item).forEach((v) => present.add(v)));
  return vocabOptions.filter((option) => present.has(option.value));
}

/**
 * Search score for relevance ordering: exact title > title prefix >
 * title substring > keyword/task phrase > corpus substring. `fields` is
 * { title, phrases: [], corpus: string } — corpus is the joined haystack.
 */
export function searchScore(query, { title = '', phrases = [], corpus = '' }) {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const t = title.toLowerCase();
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.includes(q)) return 70;
  if (phrases.some((p) => p.toLowerCase().includes(q))) return 60;
  // Multi-word queries: every word present somewhere still matches, ranked
  // below a contiguous phrase hit ("qualify snowflake").
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length > 1 && words.every((w) => corpus.includes(w))) return 50;
  if (corpus.includes(q)) return 40;
  return 0;
}

/** Items matching `query` (score > 0), best first; ties keep input order. */
export function searchItems(items, query, fieldsFor) {
  if (!query.trim()) return items;
  return items
    .map((item, index) => ({ item, index, score: searchScore(query, fieldsFor(item)) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((row) => row.item);
}

/**
 * De-duplication guard for featured surfaces: the default (unfiltered)
 * listing excludes slugs already shown in the one featured surface, so no
 * item renders twice on the hub. Filtered/search results never exclude —
 * completeness beats tidiness once the user asked for something.
 */
export function excludeSlugs(items, slugs) {
  if (!slugs || slugs.size === 0) return items;
  return items.filter((item) => !slugs.has(item.slug));
}
