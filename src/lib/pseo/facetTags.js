// src/lib/pseo/facetTags.js — Batch 2 (Compare / Errors / Reference)
// + Batch 1 (Articles / Glossary / Concepts)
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
  // batch 1 shared pillar / platform / level
  'dbt-modeling': 'dbt & Modeling', 'airflow-pipelines': 'Airflow & Pipelines',
  'data-quality-observability': 'Data Quality & Observability',
  'architecture-lakehouse': 'Architecture & Lakehouse', 'ai-cortex': 'AI & Cortex',
  'career-practice': 'Career & Practice',
  aws: 'AWS', 'azure-fabric': 'Azure / Fabric', 'gcp-bigquery': 'GCP / BigQuery',
  sql: 'SQL', sodacl: 'SodaCL', salesforce: 'Salesforce',
  foundations: 'Foundations', production: 'Production', advanced: 'Advanced',
  // articles topic / format / reading time
  'cdc-ingestion': 'CDC & ingestion', 'incremental-backfill': 'Incremental & backfill',
  'cost-finops': 'Cost & FinOps', 'semantic-layer': 'Semantic layer',
  'governance-security': 'Governance & security', 'data-modeling': 'Data modeling',
  orchestration: 'Orchestration', performance: 'Performance',
  'ai-agents': 'AI & agents', 'career-interviews': 'Career & interviews',
  architecture: 'Architecture', 'sql-patterns': 'SQL patterns',
  'deep-dive': 'Deep-dive', 'tutorial-build': 'Tutorial / build',
  'field-note': 'Field note', 'comparison-decision': 'Comparison / decision',
  'weekly-digest': 'Weekly digest',
  'under-5-min': 'Under 5 min', '5-10-min': '5–10 min', 'over-10-min': 'Over 10 min',
  // glossary category / term type ('etl-elt' label fix per vocab)
  'etl-elt': 'ETL / ELT', 'data-governance': 'Data Governance',
  'data-observability': 'Data Observability',
  concept: 'Concept', 'tool-product': 'Tool / product',
  'pattern-practice': 'Pattern / practice',
  // concepts chapter / destination
  'storage-warehousing': 'Storage & Warehousing',
  'open-table-file-formats': 'Open Table & File Formats',
  'architectures-stacks': 'Architectures & Stacks',
  'ingestion-movement-cdc': 'Ingestion, Movement & CDC',
  'transformation-orchestration': 'Transformation & Orchestration',
  'management-governance': 'Management & Governance',
  'semantic-layer-olap-bi': 'Semantic Layer, OLAP & BI',
  'performance-engine-internals': 'Performance & Engine Internals',
  'practice-role-career': 'Practice, Role & Career',
  article: 'Article', primer: 'Primer', glossary: 'Glossary entry',
};
export const facetLabel = (v) =>
  FACET_LABELS[v] || String(v || '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const LOADERS = {
  compare: () => import('@/data/pseo/facets/compare-facet-tags.json'),
  errors: () => import('@/data/pseo/facets/errors-facet-tags.json'),
  reference: () => import('@/data/pseo/facets/reference-facet-tags.json'),
  articles: () => import('@/data/pseo/facets/articles-facet-tags.json'),
  glossary: () => import('@/data/pseo/facets/glossary-facet-tags.json'),
  concepts: () => import('@/data/pseo/facets/concepts-facet-tags.json'),
};

/** Full records for one section (articles records carry the hub corpus:
 *  title/excerpt/image/date/reading time alongside facets). */
export async function loadFacetRecords(section) {
  const mod = await LOADERS[section]();
  const data = mod.default || mod;
  return data.records || [];
}

/** slug -> facets map for one section. */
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
