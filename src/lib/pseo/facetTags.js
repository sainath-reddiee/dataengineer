// src/lib/pseo/facetTags.js — Batch 2 (Compare / Errors / Reference)
// Facet tags from sections-revamp/data (auto first pass, human review
// pending — see reviewStatus in each JSON). Stripped copies live in
// src/data/pseo/facets/ (slug + facets only; signals/confidence dropped).
// Loaded lazily per section so a hub never bundles another section's tags.
export const FACET_LABELS = {
  // compare
  analytics: 'Analytics', 'cloud-platforms': 'Cloud Platforms',
  'data-integration': 'Data Integration', 'data-orchestration': 'Data Orchestration',
  'data-quality': 'Data Quality', 'data-transformation': 'Data Transformation',
  'data-warehousing': 'Data Warehousing', streaming: 'Streaming',
  'small-team-no-platform-engineer': 'Small team / no platform engineer',
  'enterprise-governance': 'Enterprise governance',
  'real-time-streaming': 'Real-time & streaming', 'ml-notebooks': 'ML & notebooks',
  'sql-first-analytics': 'SQL-first analytics', 'cost-sensitive': 'Cost-sensitive',
  'open-formats-avoid-lock-in': 'Open formats / avoid lock-in',
  'managed-vs-self-host': 'Managed vs self-host',
  'clear-winner': 'Clear winner', 'depends-on-workload': 'Depends on workload',
  'complements-not-rivals': 'Complements, not rivals', 'migration-path': 'Migration path',
  // errors
  airflow: 'Airflow', bigquery: 'BigQuery', databricks: 'Databricks', dbt: 'dbt',
  'delta-lake': 'Delta Lake', duckdb: 'DuckDB', kafka: 'Kafka', postgres: 'Postgres',
  python: 'Python', snowflake: 'Snowflake', spark: 'Spark', 'spark-sql': 'Spark SQL',
  trino: 'Trino',
  'permissions-access': 'Permissions & access', 'not-found': 'Not found',
  'syntax-compilation': 'Syntax & compilation', 'schema-types': 'Schema & types',
  'concurrency-locking': 'Concurrency & locking', 'quota-limits': 'Quota & limits',
  'connectivity-config': 'Connectivity & config', 'resource-oom': 'Resource / OOM',
  'streaming-offsets': 'Streaming & offsets', 'data-quality-tests': 'Data quality / tests',
  'already-exists-conflict': 'Already exists / conflict',
  'scheduling-state': 'Scheduling & state', 'version-compatibility': 'Version compatibility',
  'data-integrity': 'Data integrity',
  'blocks-pipeline': 'Blocks pipeline', degrades: 'Degrades', warning: 'Warning',
  minutes: 'Minutes', 'under-an-hour': 'Under an hour', 'half-day-plus': 'Half-day+',
  // reference
  'function-family': 'Function family', 'command-cli': 'Command & CLI',
  'syntax-concepts': 'Syntax & concepts', 'cost-models': 'Cost models',
  'string-functions': 'String functions', 'numeric-functions': 'Numeric functions',
  'date-time-functions': 'Date & time functions',
  'conditional-functions': 'Conditional functions', 'regexp-functions': 'Regexp functions',
  'window-functions': 'Window functions', 'aggregate-functions': 'Aggregate functions',
  'json-functions': 'JSON functions', 'array-map-functions': 'Array & map functions',
  'ddl-dml-commands': 'DDL / DML commands', 'admin-cli': 'Admin & CLI',
  'query-syntax': 'Query syntax', 'pricing-cost': 'Pricing & cost',
};
export const facetLabel = (v) =>
  FACET_LABELS[v] || String(v || '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const LOADERS = {
  compare: () => import('@/data/pseo/facets/compare-facet-tags.json'),
  errors: () => import('@/data/pseo/facets/errors-facet-tags.json'),
  reference: () => import('@/data/pseo/facets/reference-facet-tags.json'),
};

/** slug -> facets map for one section ('compare' | 'errors' | 'reference'). */
export async function loadFacetMap(section) {
  const mod = await LOADERS[section]();
  const data = mod.default || mod;
  return new Map(data.records.map((r) => [r.slug, r.facets]));
}

/** Options present in the visible records only (zero-record values, e.g.
 *  compare 'clear-winner', never render). No counts — owner rule. */
export function facetOptions(records, getValues) {
  const seen = new Set();
  records.forEach((r) => (getValues(r) || []).forEach((v) => v && seen.add(v)));
  return [...seen].sort((a, b) => facetLabel(a).localeCompare(facetLabel(b)))
    .map((value) => ({ value, label: facetLabel(value) }));
}

/** Tokenised AND search: every token must appear somewhere in the corpus.
 *  Lets a pasted log fragment ("42P01", "CommitFailedException",
 *  "error_on_column_count_mismatch=false") land on its page. */
export function matchesQuery(corpus, query) {
  const tokens = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const hay = String(corpus || '').toLowerCase();
  return tokens.every((t) => hay.includes(t));
}

/** URL multi-value param helpers (comma-joined, shareable, back-safe). */
export const paramList = (params, key) =>
  (params.get(key) || '').split(',').map((s) => s.trim()).filter(Boolean);
export function withParam(params, key, value) {
  const next = new URLSearchParams(params);
  if (value) next.set(key, value); else next.delete(key);
  return next;
}
export const toggleParam = (params, key, value) => {
  const list = paramList(params, key);
  return withParam(params, key,
    (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]).join(','));
};
/** OR within a facet: empty selection passes, else any overlap passes. */
export const passesFacet = (selected, values) =>
  !selected.length || (values || []).some((v) => selected.includes(v));

export const FIX_TIME_ORDER = { minutes: 0, 'under-an-hour': 1, 'half-day-plus': 2 };
