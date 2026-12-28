// Unique per-question practice titles, shared by the static page generator
// (scripts/lib/communityPages.js), the React question page, site search and
// the llms catalog so every surface names a question the same way.
//
// The slug is the one identifier guaranteed unique per question (498/498
// globally unique, checked 23 Dec 2026), and slugs here are descriptive
// ("kinesis-firehose-vs-kds-exactly-once"), so humanising the slug gives a
// readable, unique title where the old topic-only title was shared by up
// to 35 pages ("AWS DE Associate Practice Question: Data Ingestion &
// Transformation" x35 in the 23 Dec audit).

const ACRONYMS = new Map(Object.entries({
  '3nf': '3NF', ai: 'AI', api: 'API', autoloader: 'AutoLoader', aws: 'AWS',
  azure: 'Azure', bi: 'BI', cdc: 'CDC', cdk: 'CDK', ci: 'CI', cd: 'CD',
  cli: 'CLI', cortex: 'Cortex', csv: 'CSV', dag: 'DAG', dags: 'DAGs',
  databricks: 'Databricks', db: 'DB', dbt: 'dbt', ddl: 'DDL', dlt: 'DLT',
  dml: 'DML', elt: 'ELT', emr: 'EMR', etl: 'ETL', fabric: 'Fabric',
  gcp: 'GCP', glue: 'Glue', htap: 'HTAP', iceberg: 'Iceberg', id: 'ID',
  ids: 'IDs', io: 'I/O', jdbc: 'JDBC', json: 'JSON', kafka: 'Kafka',
  kds: 'KDS', kql: 'KQL', kinesis: 'Kinesis', lakehouse: 'Lakehouse',
  llm: 'LLM', llms: 'LLMs', lookml: 'LookML', mapinarrow: 'MapInArrow',
  mapinpandas: 'MapInPandas', applyinpandas: 'ApplyInPandas', ml: 'ML', msk: 'MSK',
  null: 'NULL', nulls: 'NULLs', parquet: 'Parquet', pk: 'PK',
  pyspark: 'PySpark', python: 'Python', rag: 'RAG', redshift: 'Redshift',
  scd: 'SCD', scd1: 'SCD1', scd2: 'SCD2', sdk: 'SDK', sla: 'SLA',
  snowflake: 'Snowflake', spark: 'Spark', sql: 'SQL', ttl: 'TTL',
  udf: 'UDF', udfs: 'UDFs', ui: 'UI', versus: 'vs', vs: 'vs',
  xml: 'XML', yaml: 'YAML', zeroifnull: 'ZeroIfNull',
}));

const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'into', 'not', 'of', 'on', 'or', 'per', 'the', 'to', 'with', 'without']);

export function humanizeQuestionSlug(slug) {
  const words = String(slug || '').split('-').filter(Boolean);
  const out = [];
  words.forEach((word, i) => {
    const lower = word.toLowerCase();
    // Apostrophe artefact: "manager-s-roadmap" -> "Manager's Roadmap".
    if (lower === 's' && out.length && i < words.length - 1) {
      out[out.length - 1] += "'s";
      return;
    }
    if (ACRONYMS.has(lower)) { out.push(ACRONYMS.get(lower)); return; }
    if (i > 0 && SMALL_WORDS.has(lower)) { out.push(lower); return; }
    out.push(lower.charAt(0).toUpperCase() + lower.slice(1));
  });
  return out.join(' ');
}

/** e.g. "Kinesis Firehose vs KDS Exactly Once — AWS DE Associate Practice Question" */
export function practiceQuestionTitle(meta, question) {
  const name = humanizeQuestionSlug(question?.slug);
  const track = meta?.shortTitle || 'Data Engineering';
  if (!name) return `${track} Practice Question`;
  // Fit <=70 by shedding suffix words, never the question name or the
  // track identity first (11 titles ran 71-84 chars, 24 Dec 2026).
  // "Question" carries the search intent (28 Dec 2026 indexing fix).
  const variants = [
    `${name} — ${track} Practice Question`,
    `${name} — ${track} Practice`,
    `${name} — ${track}`,
    ...(meta?.provider ? [`${name} — ${meta.provider} Practice`] : []),
    `${name} — Practice`,
    name,
  ];
  return variants.find((v) => v.length <= 70) || name;
}
