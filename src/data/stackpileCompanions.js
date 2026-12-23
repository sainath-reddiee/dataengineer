// Blog tool -> Stackpile companion tool (44 tools ported blog -> Stackpile,
// 23 Dec 2026). Canonical-home rule: each site self-canonicals; the blog
// page is the concept/guide home, Stackpile is the working accelerator.
// Reciprocal links render on both sides. Do not add paid/sponsored rels:
// this is a first-party companion link, dofollow by design.
export const STACKPILE_COMPANIONS = {
  'access-matrix-auditor': 'access-matrix-auditor',
  'airflow-connection-uri-builder': 'airflow-connection-uri-builder',
  'airflow-data-interval-calculator': 'airflow-data-interval-calculator',
  'airflow-retry-timeout-calculator': 'airflow-retry-timeout',
  'anomaly-threshold-calculator': 'anomaly-threshold-calculator',
  'azure-fabric-capacity-calculator': 'azure-fabric-capacity',
  'bi-dashboard-query-cost-calculator': 'bi-dashboard-query-cost',
  'bigquery-cost-calculator': 'bigquery-cost',
  'cidr-network-policy-generator': 'cidr-network-policy-generator',
  'cloud-egress-cost-calculator': 'cloud-egress',
  'csv-delimiter-encoding-detector': 'csv-delimiter-encoding-detector',
  'curl-to-python-converter': 'curl-to-python-converter',
  'dag-dependency-visualiser': 'dag-dependency-visualiser',
  'databricks-cost-calculator': 'databricks-cost',
  'date-format-code-converter': 'date-format-code-converter',
  'date-spine-generator': 'date-spine-generator',
  'dbt-cloud-cost-calculator': 'dbt-cloud-cost',
  'dbt-jinja-macro-playground': 'dbt-jinja-macro-playground',
  'file-checksum-verifier': 'file-checksum-verifier',
  'grok-log-pattern-builder': 'grok-log-pattern-builder',
  'ingestion-tool-cost-estimator': 'ingestion-tool-cost',
  'join-visualiser': 'join-visualiser',
  'kubernetes-pod-operator-calculator': 'kubernetes-pod-operator-calculator',
  'naming-convention-linter': 'naming-convention-linter',
  'ndjson-converter': 'ndjson-converter',
  'openlineage-event-generator': 'openlineage-event-generator',
  'pandas-to-sql-ddl-generator': 'pandas-to-sql-ddl-generator',
  'pipeline-cost-per-run-calculator': 'pipeline-cost-per-run',
  'pipeline-sla-freshness-deadline-calculator': 'pipeline-sla-freshness-deadline',
  'redshift-cost-calculator': 'redshift-cost',
  'referential-integrity-checker': 'referential-integrity-checker',
  'retention-purge-sql-generator': 'retention-purge-sql-generator',
  's3-storage-cost-calculator': 's3-storage-cost',
  'snowflake-auto-suspend-calculator': 'snowflake-auto-suspend',
  'snowflake-cortex-ai-cost-calculator': 'snowflake-cortex-ai-cost',
  'snowflake-credit-cost': 'snowflake-credit-cost',
  'snowflake-time-travel-cost-calculator': 'snowflake-time-travel-cost',
  'snowpipe-cost-calculator': 'snowpipe-cost',
  'spark-skew-shuffle-estimator': 'spark-skew-shuffle-estimator',
  'sql-anti-pattern-linter': 'sql-anti-pattern-linter',
  'sql-case-when-generator': 'sql-case-when-generator',
  'sql-in-list-builder': 'sql-in-list-builder',
  'sql-query-explainer': 'sql-query-explainer',
  'storage-lifecycle-savings-calculator': 'storage-lifecycle-savings',
};

export const stackpileCompanion = (slug) => {
  const id = STACKPILE_COMPANIONS[slug];
  return id
    ? {
        href: `https://stackpile.dev/tool/${id}`,
        label: 'Same tool on Stackpile',
        blurb:
          'This page is the guide home. The Stackpile version is the working accelerator — paste a real artifact and read the assumptions line.',
      }
    : null;
};
