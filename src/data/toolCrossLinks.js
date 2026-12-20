// GENERATED from the 20 Dec 2026 internal-linking audit map
// (tools-cheatsheets.json, 1,122 proposals). Do not hand-edit entries;
// regenerate with the audit map. Each entry is [href, anchor, phase]
// where phase is 'now' or 'gate-open' — see src/lib/crossLinks.js for
// how phase + the AdSense gate decide what renders. Shipping the full
// map changes no robots meta and no sitemap entry.
import { visibleCrossLinks } from '../lib/crossLinks.js';

export const TOOL_CROSS_LINKS = {
 "access-matrix-auditor": {
  "article": [
   [
    "/articles/snowflake-rbac-least-privilege-small-data-team-audit/",
    "Snowflake RBAC and Least Privilege: Roles a Small Data Team Can Audit",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/unity-catalog-grants/",
    "Unity Catalog Grants & Permissions Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/role-based-access-control/",
    "Role-Based Access Control (RBAC) An access model where permissions are granted to roles re",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/cidr-network-policy-generator/",
    "CIDR / Network Policy Allowlist Generator",
    "now"
   ],
   [
    "/tools/snowflake-rbac-grant-generator/",
    "Snowflake RBAC Grant Generator",
    "now"
   ],
   [
    "/tools/openlineage-event-generator/",
    "OpenLineage Event Generator & Validator",
    "now"
   ]
  ]
 },
 "airflow-backfill-planner": {
  "article": [
   [
    "/articles/cdc-backfill-idempotency-runbook-snowflake-dbt-airflow/",
    "CDC, Backfill and Idempotency: A Snowflake, dbt and Airflow Runbook",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/airflow-best-practices/",
    "Apache Airflow Best Practices for Production",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-control-catchup-and-backfill-behaviour-in-airflow/",
    "How to Control Catchup and Backfill Behaviour in Airflow",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator",
    "now"
   ],
   [
    "/tools/airflow-data-interval-calculator/",
    "Airflow Data-Interval Calculator",
    "now"
   ],
   [
    "/tools/cron-schedule-converter/",
    "Cron Schedule Converter",
    "now"
   ]
  ]
 },
 "airflow-connection-uri-builder": {
  "article": [
   [
    "/articles/debezium-cdc-postgres-to-snowflake-kafka-connect/",
    "Debezium CDC from Postgres to Snowflake: Snapshot, WAL Streaming, Deletes and Replay",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/postgres-for-data-engineers/",
    "PostgreSQL for Data Engineers Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-manage-connections-and-secrets-backends-in-airflow/",
    "How to Manage Connections and Secrets Backends in Airflow",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/airflow-retry-timeout-calculator/",
    "Airflow Retry & Timeout Calculator",
    "now"
   ],
   [
    "/tools/airflow-backfill-planner/",
    "Airflow Backfill Planner",
    "now"
   ],
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator",
    "now"
   ]
  ]
 },
 "airflow-dag-generator": {
  "article": [
   [
    "/articles/airflow-interview-scenarios-backfills-sensors-failures/",
    "Airflow Interview Scenarios: Backfills, Sensors, Retries and the 2 A.M. Failure",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/airflow-best-practices/",
    "Apache Airflow Best Practices for Production",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-control-catchup-and-backfill-behaviour-in-airflow/",
    "How to Control Catchup and Backfill Behaviour in Airflow",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/airflow-data-interval-calculator/",
    "Airflow Data-Interval Calculator",
    "now"
   ],
   [
    "/tools/airflow-backfill-planner/",
    "Airflow Backfill Planner",
    "now"
   ],
   [
    "/tools/dbt-incremental-model-generator/",
    "dbt Incremental Model Generator",
    "now"
   ]
  ]
 },
 "airflow-data-interval-calculator": {
  "article": [
   [
    "/articles/airflow-dynamic-task-mapping-patterns-limits/",
    "Airflow Dynamic Task Mapping: Fan-Out Patterns, Limits and Failure Modes",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/airflow-best-practices/",
    "Apache Airflow Best Practices for Production",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-control-catchup-and-backfill-behaviour-in-airflow/",
    "How to Control Catchup and Backfill Behaviour in Airflow",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator",
    "now"
   ],
   [
    "/tools/cron-schedule-converter/",
    "Cron Schedule Converter",
    "now"
   ],
   [
    "/tools/airflow-backfill-planner/",
    "Airflow Backfill Planner",
    "now"
   ]
  ]
 },
 "airflow-retry-timeout-calculator": {
  "article": [
   [
    "/articles/data-freshness-sla-alert-design/",
    "Data Freshness SLAs That People Trust: Thresholds, Alert Fatigue and Ownership",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/airflow-best-practices/",
    "Apache Airflow Best Practices for Production",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-configure-retries-and-backoff-in-airflow/",
    "How to Configure Retries and Backoff in Airflow",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/airflow-connection-uri-builder/",
    "Airflow Connection URI Builder",
    "now"
   ],
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator",
    "now"
   ],
   [
    "/tools/airflow-data-interval-calculator/",
    "Airflow Data-Interval Calculator",
    "now"
   ]
  ]
 },
 "anomaly-threshold-calculator": {
  "article": [
   [
    "/articles/snowflake-cost-anomaly-detection-account-usage-alerts/",
    "Snowflake Cost Anomaly Detection With ACCOUNT_USAGE: Catching the Runaway Query Early",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-quality-testing/",
    "Data Quality Testing: dbt Tests, SodaCL & Great Expectations",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/anomaly-detection/",
    "Anomaly Detection Anomaly detection in data platforms applies statistical models to metric",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/freshness-sla-threshold-calculator/",
    "Freshness SLA Threshold Calculator",
    "now"
   ],
   [
    "/tools/data-quality-rule-sql-generator/",
    "Data Quality Rule to SQL Generator",
    "now"
   ],
   [
    "/tools/great-expectations-suite-generator/",
    "Great Expectations Suite Generator",
    "now"
   ]
  ]
 },
 "api-ingestion-code-generator": {
  "article": [
   [
    "/articles/python-api-ingestion-snowflake-pagination-retries-idempotent-loads/",
    "Python API Ingestion into Snowflake: Pagination, Retries, Idempotent Loads",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/python-api-ingestion/",
    "Python API Ingestion for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/cube-vs-dbt-semantic-layer/",
    "Cube vs dbt Semantic Layer Cube is the API-first semantic layer",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/api-response-profiler/",
    "API Response Profiler",
    "now"
   ],
   [
    "/tools/curl-to-python-converter/",
    "curl to Python requests Converter",
    "now"
   ],
   [
    "/tools/synthetic-test-data-generator/",
    "Synthetic Test Data Generator",
    "now"
   ]
  ]
 },
 "api-response-profiler": {
  "article": [
   [
    "/articles/python-api-ingestion-snowflake-pagination-retries-idempotent-loads/",
    "Python API Ingestion into Snowflake: Pagination, Retries, Idempotent Loads",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/python-api-ingestion/",
    "Python API Ingestion for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/cube-vs-dbt-semantic-layer/",
    "Cube vs dbt Semantic Layer Cube is the API-first semantic layer",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/api-ingestion-code-generator/",
    "API Ingestion Code Generator",
    "now"
   ],
   [
    "/tools/json-schema-inference-validator/",
    "JSON Schema Inference & Validator",
    "now"
   ],
   [
    "/tools/curl-to-python-converter/",
    "curl to Python requests Converter",
    "now"
   ]
  ]
 },
 "avro-schema-compatibility-checker": {
  "article": [
   [
    "/articles/kafka-schema-registry-avro-schema-evolution-compatibility/",
    "Kafka Schema Registry and Avro Evolution: Compatibility Without Breaking Consumers",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/avro/",
    "Apache Avro Apache Avro is a row-based binary serialisation format with schema evolution s",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/json-parquet-avro-converter/",
    "JSON / Parquet / Avro Converter",
    "now"
   ],
   [
    "/tools/kafka-topic-config-generator/",
    "Kafka Topic Config Generator",
    "now"
   ],
   [
    "/tools/parquet-file-inspector/",
    "Parquet File Inspector",
    "now"
   ]
  ]
 },
 "azure-fabric-capacity-calculator": {
  "article": [
   [
    "/articles/synapse-to-fabric-migration-adx-eventhouse-guide/",
    "Synapse to Fabric: Your ADX Migration Guide 2025",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/azure-for-data-engineers/",
    "Azure for Data Engineers Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/synapse-vs-fabric/",
    "Azure Synapse Analytics vs Microsoft Fabric Fabric is Microsoft's strategic successor: one",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/bi-dashboard-query-cost-calculator/",
    "BI Dashboard Query-Cost Calculator",
    "now"
   ],
   [
    "/tools/cloud-data-warehouse-cost-comparison/",
    "Cloud Warehouse Cost Comparison",
    "now"
   ],
   [
    "/tools/bigquery-cost-calculator/",
    "BigQuery Cost Calculator",
    "now"
   ]
  ]
 },
 "bi-dashboard-query-cost-calculator": {
  "article": [
   [
    "/articles/dashboard-cost-optimisation-snowflake-bi-query-governance/",
    "Dashboard Cost Optimisation: BI Concurrency, Caching and Warehouse Choice on Snowflake",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-cost-optimization-interview/",
    "Snowflake Cost Optimization — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/result-cache/",
    "Result Cache A result cache stores the output of a query so identical subsequent queries r",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/azure-fabric-capacity-calculator/",
    "Azure Fabric / Synapse Capacity Calculator",
    "now"
   ],
   [
    "/tools/snowflake-query-cost-estimator/",
    "Query Cost Estimator",
    "now"
   ],
   [
    "/tools/databricks-cost-calculator/",
    "Databricks Cost Calculator",
    "now"
   ]
  ]
 },
 "bigquery-cost-calculator": {
  "article": [
   [
    "/articles/bigquery-vs-snowflake-cost-architecture-analytics-workloads/",
    "BigQuery vs Snowflake: Cost Architecture for Analytics Workloads",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/bigquery-for-data-engineers/",
    "BigQuery for Data Engineers: Costs, Slots & Partitioning",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/bigquery-slots-vs-on-demand-pricing-explained/",
    "BigQuery Slots vs On-Demand Pricing Explained: Capacity Editions and Bytes-Processed Billi",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/parquet-storage-estimator/",
    "Parquet Storage Size Estimator",
    "now"
   ],
   [
    "/tools/dbt-cloud-cost-calculator/",
    "dbt Cloud Cost Calculator",
    "now"
   ],
   [
    "/tools/warehouse-cost-estimator/",
    "Warehouse Cost Estimator",
    "now"
   ]
  ]
 },
 "cidr-network-policy-generator": {
  "article": [
   [
    "/articles/snowflake-rbac-least-privilege-small-data-team-audit/",
    "Snowflake RBAC and Least Privilege: Roles a Small Data Team Can Audit",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/regex-for-data-engineers/",
    "Regex Cheat Sheet for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/errors/snowflake-network-policy-ip-not-allowed-error/",
    "Snowflake Incoming Request IP Is Not Allowed to Access Snowflake: Cause and Fix",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/access-matrix-auditor/",
    "Access Matrix / Least-Privilege Auditor",
    "now"
   ],
   [
    "/tools/grok-log-pattern-builder/",
    "Grok / Log Pattern Builder",
    "now"
   ],
   [
    "/tools/date-format-code-converter/",
    "Date Format Code Converter",
    "now"
   ]
  ]
 },
 "cloud-data-warehouse-cost-comparison": {
  "article": [
   [
    "/articles/databricks-vs-snowflake-warehouse-lakehouse-cost-decision/",
    "Databricks vs Snowflake: Warehouse, Lakehouse and Cost Decision",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-cost-optimization-interview/",
    "Snowflake Cost Optimization — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/snowflake-credits-cost-model-explained/",
    "Snowflake Credits Explained: How Warehouse Compute, Cloud Services and Storage Billing Wor",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/pipeline-cost-per-run-calculator/",
    "Pipeline Cost-per-Run & Cost-per-Model Calculator",
    "now"
   ],
   [
    "/tools/azure-fabric-capacity-calculator/",
    "Azure Fabric / Synapse Capacity Calculator",
    "now"
   ],
   [
    "/tools/warehouse-cost-estimator/",
    "Warehouse Cost Estimator",
    "now"
   ]
  ]
 },
 "cloud-egress-cost-calculator": {
  "article": [
   [
    "/articles/compute-storage-separation-cloud-warehouse-architecture-cost/",
    "Compute-Storage Separation in Cloud Warehouses: Architecture and Cost, Without the Hype",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-replication-failover-interview/",
    "Snowflake Replication & Failover — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/storage-lifecycle-savings-calculator/",
    "Storage Lifecycle & Tiering Savings Calculator",
    "now"
   ],
   [
    "/tools/s3-storage-cost-calculator/",
    "S3 Storage Cost Calculator",
    "now"
   ],
   [
    "/tools/dbt-cloud-cost-calculator/",
    "dbt Cloud Cost Calculator",
    "now"
   ]
  ]
 },
 "cron-expression-builder": {
  "article": [
   [
    "/articles/airflow-dynamic-task-mapping-patterns-limits/",
    "Airflow Dynamic Task Mapping: Fan-Out Patterns, Limits and Failure Modes",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/airflow-interview-questions/",
    "Apache Airflow Interview Questions, Answered Plainly",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/cron-schedule-converter/",
    "Cron Schedule Converter",
    "now"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator",
    "now"
   ],
   [
    "/tools/databricks-cost-calculator/",
    "Databricks Cost Calculator",
    "now"
   ],
   [
    "/tools/dag-dependency-visualiser/",
    "DAG Dependency Visualiser",
    "now"
   ]
  ]
 },
 "cron-schedule-converter": {
  "article": [
   [
    "/articles/airflow-3-event-driven-scheduling-vs-sensors/",
    "Airflow 3 Event-Driven Scheduling vs Sensors: A Decision Guide",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/kubernetes-for-data-engineers/",
    "Kubernetes Cheat Sheet for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/github-actions-vs-airflow/",
    "GitHub Actions vs Apache Airflow Actions schedules scripts near your repo",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder",
    "now"
   ],
   [
    "/tools/airflow-data-interval-calculator/",
    "Airflow Data-Interval Calculator",
    "now"
   ],
   [
    "/tools/airflow-backfill-planner/",
    "Airflow Backfill Planner",
    "now"
   ],
   [
    "/tools/kubernetes-pod-operator-calculator/",
    "KubernetesPodOperator Resource Calculator",
    "now"
   ]
  ]
 },
 "csv-delimiter-encoding-detector": {
  "article": [
   [
    "/articles/dbt-snapshot-scd2-failure-modes-diagnosis-recovery/",
    "dbt Snapshot SCD2 Failure Modes: Diagnose Corrupt History Before You Repair It",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/csv-to-sql/",
    "CSV → SQL Converter",
    "now"
   ],
   [
    "/tools/pii-scanner/",
    "PII Scanner (CSV/JSON/SQL)",
    "now"
   ],
   [
    "/tools/ndjson-converter/",
    "NDJSON ↔ JSON / CSV Converter",
    "now"
   ]
  ]
 },
 "csv-json-data-profiler": {
  "article": [
   [
    "/articles/snowflake-query-profile-spilling-exploding-joins/",
    "Reading a Snowflake Query Profile: Spilling, Exploding Joins and Pruning Failures",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/snowflake-aggregate-functions-reference/",
    "Snowflake Aggregate Functions Reference: LISTAGG, APPROX_COUNT_DISTINCT, MEDIAN and Condit",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/dedupe-key-analyser/",
    "Dedupe Key Analyser",
    "now"
   ],
   [
    "/tools/ndjson-converter/",
    "NDJSON ↔ JSON / CSV Converter",
    "now"
   ],
   [
    "/tools/pandas-to-sql-ddl-generator/",
    "pandas DataFrame to SQL DDL Generator",
    "now"
   ]
  ]
 },
 "csv-to-sql": {
  "article": [
   [
    "/articles/snowflake-ingestion-decision-tree-copy-snowpipe-streaming-openflow/",
    "Snowflake Ingestion Decision Tree: COPY INTO, Snowpipe, Snowpipe Streaming or Openflow",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/dbt-seed-command-reference/",
    "dbt seed Command Reference: CSV Loading, Column Types and Full Refresh",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/parquet-storage-estimator/",
    "Parquet Storage Size Estimator",
    "now"
   ],
   [
    "/tools/sql-merge-generator/",
    "SQL MERGE / Upsert Generator",
    "now"
   ],
   [
    "/tools/data-quality-rule-sql-generator/",
    "Data Quality Rule to SQL Generator",
    "now"
   ],
   [
    "/tools/naming-convention-linter/",
    "Naming Convention Linter & Converter",
    "now"
   ]
  ]
 },
 "curl-to-python-converter": {
  "article": [
   [
    "/articles/semantic-sql-analytics-api-metrics-layer-consumers/",
    "Semantic SQL and Analytics APIs: How Metrics Layer Consumers Actually Query",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/python-api-ingestion/",
    "Python API Ingestion for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/cube-vs-dbt-semantic-layer/",
    "Cube vs dbt Semantic Layer Cube is the API-first semantic layer",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/api-response-profiler/",
    "API Response Profiler",
    "now"
   ],
   [
    "/tools/api-ingestion-code-generator/",
    "API Ingestion Code Generator",
    "now"
   ],
   [
    "/tools/snowpark-dbt-python-model-generator/",
    "Snowpark / dbt Python Model Generator",
    "now"
   ]
  ]
 },
 "dag-dependency-visualiser": {
  "article": [
   [
    "/articles/airflow-llm-cost-tracking-reasoning-tokens-compaction/",
    "Why an Airflow Enrichment DAG’s LLM Bill Can Run 3.9x the Dashboard: Reasoning Tokens and an Invisible Compaction Pass",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-streams-tasks-interview/",
    "Snowflake Streams & Tasks — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/dag/",
    "DAG A DAG — directed acyclic graph — models pipeline tasks as nodes connected by dependenc",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator",
    "now"
   ],
   [
    "/tools/kubernetes-pod-operator-calculator/",
    "KubernetesPodOperator Resource Calculator",
    "now"
   ],
   [
    "/tools/airflow-connection-uri-builder/",
    "Airflow Connection URI Builder",
    "now"
   ]
  ]
 },
 "data-contract-generator": {
  "article": [
   [
    "/articles/spec-first-ai-dbt-development-workflow/",
    "Spec-First AI dbt Development: Write the Contract Before the Code",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-quality-testing/",
    "Data Quality Testing: dbt Tests, SodaCL & Great Expectations",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/soda-cl/",
    "SodaCL SodaCL is the YAML-based checks language of Soda v3, declaring data quality expecta",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/great-expectations-suite-generator/",
    "Great Expectations Suite Generator",
    "now"
   ],
   [
    "/tools/schema-drift-diff/",
    "Schema Drift Diff",
    "now"
   ],
   [
    "/tools/freshness-sla-threshold-calculator/",
    "Freshness SLA Threshold Calculator",
    "now"
   ]
  ]
 },
 "data-dictionary-generator": {
  "article": [
   [
    "/articles/data-contracts-schema-brekage-guide/",
    "Someone renamed a column.Your Pipeline Died.Here’s the fix",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/kestra-vs-airflow/",
    "Kestra vs Apache Airflow Kestra is the declarative, YAML-first orchestrator that feels mod",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/csv-json-data-profiler/",
    "CSV/JSON Data Profiler",
    "now"
   ],
   [
    "/tools/erd-generator/",
    "ERD Generator from DDL",
    "now"
   ],
   [
    "/tools/ddl-dialect-converter/",
    "DDL Dialect Converter",
    "now"
   ]
  ]
 },
 "data-masking-sql-generator": {
  "article": [
   [
    "/articles/snowflake-pii-masking-row-access-policies-design/",
    "PII Masking and Row Access Policies in Snowflake: A Design That Holds",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-governance-interview/",
    "Snowflake Governance & Masking — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/data-classification/",
    "Data Classification Categorising data by sensitivity and type — such as PII, financial or ",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/sql-lineage-extractor/",
    "SQL Lineage Extractor",
    "now"
   ],
   [
    "/tools/pii-scanner/",
    "PII Scanner (CSV/JSON/SQL)",
    "now"
   ],
   [
    "/tools/retention-purge-sql-generator/",
    "Retention & Purge SQL Generator",
    "now"
   ]
  ]
 },
 "data-quality-rule-sql-generator": {
  "article": [
   [
    "/articles/sodacl-data-quality-checks-snowflake-dbt/",
    "SodaCL Data Quality Checks on Snowflake and dbt: A Production Setup",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-quality-testing/",
    "Data Quality Testing: dbt Tests, SodaCL & Great Expectations",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/soda-cl/",
    "SodaCL SodaCL is the YAML-based checks language of Soda v3, declaring data quality expecta",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/sodacl-checks-generator/",
    "SodaCL Checks Generator",
    "now"
   ],
   [
    "/tools/anomaly-threshold-calculator/",
    "Anomaly Threshold Calculator — Z-Score, IQR & MAD Bands",
    "now"
   ],
   [
    "/tools/freshness-sla-threshold-calculator/",
    "Freshness SLA Threshold Calculator",
    "now"
   ]
  ]
 },
 "databricks-cost-calculator": {
  "article": [
   [
    "/articles/databricks-vs-snowflake-warehouse-lakehouse-cost-decision/",
    "Databricks vs Snowflake: Warehouse, Lakehouse and Cost Decision",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-cost-optimization-interview/",
    "Snowflake Cost Optimization — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/databricks-dbu-pricing-model-explained/",
    "Databricks DBU Pricing Model Explained: Workload Types, Photon and Cloud Infrastructure Co",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/spark-executor-sizing-calculator/",
    "Spark Executor Sizing Calculator",
    "now"
   ],
   [
    "/tools/s3-storage-cost-calculator/",
    "S3 Storage Cost Calculator",
    "now"
   ],
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder",
    "now"
   ]
  ]
 },
 "date-format-code-converter": {
  "article": [
   [
    "/articles/snowflake-cortex-code-dbt-optimization-guide/",
    "2026 Guide: Cut dbt Build Time 48% with Snowflake Cortex Code",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/regex-for-data-engineers/",
    "Regex Cheat Sheet for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/duckdb-date-time-functions-reference/",
    "DuckDB Date and Time Functions Reference: date_trunc, strftime, intervals and epoch",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/sql-dialect-translator/",
    "SQL Dialect Translator",
    "now"
   ],
   [
    "/tools/unix-timestamp-converter/",
    "Unix Timestamp Converter",
    "now"
   ],
   [
    "/tools/cidr-network-policy-generator/",
    "CIDR / Network Policy Allowlist Generator",
    "now"
   ]
  ]
 },
 "date-spine-generator": {
  "article": [
   [
    "/articles/notice-period-negotiation-india-data-engineer-buyout-joining-date/",
    "Notice Period Negotiation in India: A Data Engineer's Decision Ledger",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/databricks/",
    "Databricks SQL & Workflows Cheat Sheet",
    "now"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/sql-merge-generator/",
    "SQL MERGE / Upsert Generator",
    "now"
   ],
   [
    "/tools/recursive-cte-generator/",
    "Recursive CTE Generator",
    "now"
   ],
   [
    "/tools/join-visualiser/",
    "JOIN Visualiser & Type Picker",
    "now"
   ]
  ]
 },
 "dbt-cloud-cost-calculator": {
  "article": [
   [
    "/articles/snowflake-true-cost-per-dbt-model/",
    "The True Cost of a Snowflake Model: Idle Time, Storage and Cloud Services",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-cost-optimization-interview/",
    "Snowflake Cost Optimization — Expert Interview Questions",
    "gate-open"
   ],
   [
    "/cheatsheets/dbt-macros/",
    "dbt Macros Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/dbt-schema-generator/",
    "dbt Schema.yml Generator",
    "now"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator",
    "now"
   ],
   [
    "/tools/cloud-data-warehouse-cost-comparison/",
    "Cloud Warehouse Cost Comparison",
    "now"
   ]
  ]
 },
 "dbt-exposures-semantic-yaml-generator": {
  "article": [
   [
    "/articles/dbt-exposures-metrics-semantic-layer-governance/",
    "dbt Exposures, Metrics and the Semantic Layer: Governing Who Consumes What",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-quality-testing/",
    "Data Quality Testing: dbt Tests, SodaCL & Great Expectations",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/metricflow/",
    "MetricFlow MetricFlow is the semantic modelling framework behind the dbt Semantic Layer, d",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/dbt-project-linter/",
    "dbt Project Linter (schema.yml)",
    "now"
   ],
   [
    "/tools/dbt-schema-generator/",
    "dbt Schema.yml Generator",
    "now"
   ],
   [
    "/tools/dbt-incremental-model-generator/",
    "dbt Incremental Model Generator",
    "now"
   ]
  ]
 },
 "dbt-incremental-model-generator": {
  "article": [
   [
    "/articles/dbt-incremental-models-late-arriving-data-snowflake/",
    "dbt Incremental Models and Late-Arriving Data: What Breaks in Production",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/delta-lake-commands/",
    "Delta Lake Commands: MERGE, OPTIMIZE, VACUUM Syntax",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/errors/dbt-incremental-unique-key-duplicate-error/",
    "dbt incremental model duplicate unique_key error: Cause and Fix",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/dbt-snapshot-scd2-generator/",
    "dbt Snapshot (SCD2) Generator",
    "now"
   ],
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator",
    "now"
   ],
   [
    "/tools/dbt-selection-syntax-builder/",
    "dbt Selection Syntax Builder",
    "now"
   ]
  ]
 },
 "dbt-jinja-macro-playground": {
  "article": [
   [
    "/articles/dbt-python-models-snowpark-when-sql-not-enough/",
    "dbt Python Models with Snowpark: When SQL Is Not Enough",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/databricks/",
    "Databricks SQL & Workflows Cheat Sheet",
    "now"
   ]
  ],
  "deep": [
   [
    "/errors/dbt-compilation-error-ref-not-found/",
    "dbt compilation error: ref not found: Cause and Fix",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/dbt-manifest-lineage-viewer/",
    "dbt Manifest Lineage Viewer",
    "now"
   ],
   [
    "/tools/dbt-source-freshness-config-generator/",
    "dbt Source Freshness Config Generator",
    "now"
   ],
   [
    "/tools/dbt-snapshot-scd2-generator/",
    "dbt Snapshot (SCD2) Generator",
    "now"
   ]
  ]
 },
 "dbt-manifest-lineage-viewer": {
  "article": [
   [
    "/articles/dbt-column-lineage-browser-select-star-limits/",
    "Building a dbt Column Lineage Browser in the Browser: What select * Breaks",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/dbt-selection-syntax-builder/",
    "dbt Selection Syntax Builder",
    "now"
   ],
   [
    "/tools/dbt-project-linter/",
    "dbt Project Linter (schema.yml)",
    "now"
   ],
   [
    "/tools/dbt-jinja-macro-playground/",
    "dbt Jinja Macro Playground",
    "now"
   ]
  ]
 },
 "dbt-project-linter": {
  "article": [
   [
    "/articles/dbt-state-snowflake-configuration/",
    "How to setup DBT state in Your Snowflake project (step-by-step Config Guide)",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-quality-testing/",
    "Data Quality Testing: dbt Tests, SodaCL & Great Expectations",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/dbt-tests-vs-soda/",
    "dbt Tests vs Soda dbt tests validate models inside the transformation project, close to th",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/dbt-schema-generator/",
    "dbt Schema.yml Generator",
    "now"
   ],
   [
    "/tools/dbt-exposures-semantic-yaml-generator/",
    "dbt Exposures & Semantic Model YAML Generator",
    "now"
   ],
   [
    "/tools/dbt-jinja-macro-playground/",
    "dbt Jinja Macro Playground",
    "now"
   ]
  ]
 },
 "dbt-schema-generator": {
  "article": [
   [
    "/articles/entity-centric-modeling-ecm-vs-star-schema-dbt/",
    "Entity-Centric Modeling (ECM) vs Star Schema with dbt",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/kestra-vs-airflow/",
    "Kestra vs Apache Airflow Kestra is the declarative, YAML-first orchestrator that feels mod",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/dbt-project-linter/",
    "dbt Project Linter (schema.yml)",
    "now"
   ],
   [
    "/tools/dbt-exposures-semantic-yaml-generator/",
    "dbt Exposures & Semantic Model YAML Generator",
    "now"
   ],
   [
    "/tools/dbt-incremental-model-generator/",
    "dbt Incremental Model Generator",
    "now"
   ]
  ]
 },
 "dbt-selection-syntax-builder": {
  "article": [
   [
    "/articles/dbt-slim-ci-snowflake-credit-maths/",
    "dbt Slim CI on Snowflake: The Credit Maths of state:modified+, Defer and Warehouse Sizing",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/airflow-operators/",
    "Apache Airflow Operators Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-implement-slim-ci-with-state-selection-in-dbt/",
    "How to Implement Slim CI with State Selection in dbt",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator",
    "now"
   ],
   [
    "/tools/dbt-incremental-model-generator/",
    "dbt Incremental Model Generator",
    "now"
   ],
   [
    "/tools/dbt-source-freshness-config-generator/",
    "dbt Source Freshness Config Generator",
    "now"
   ]
  ]
 },
 "dbt-snapshot-scd2-generator": {
  "article": [
   [
    "/articles/dbt-snapshot-scd2-failure-modes-diagnosis-recovery/",
    "dbt Snapshot SCD2 Failure Modes: Diagnose Corrupt History Before You Repair It",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-modeling/",
    "Data Modeling Cheat Sheet — Dimensional, SCD, Data Vault",
    "now"
   ]
  ],
  "deep": [
   [
    "/reference/dbt-snapshot-command-reference/",
    "dbt snapshot Command Reference: SCD Type 2 Strategies, check_cols and Invalidation",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator",
    "now"
   ],
   [
    "/tools/dbt-incremental-model-generator/",
    "dbt Incremental Model Generator",
    "now"
   ],
   [
    "/tools/scd-type-2-merge-generator/",
    "SCD Type 2 MERGE Generator",
    "now"
   ]
  ]
 },
 "dbt-source-freshness-config-generator": {
  "article": [
   [
    "/articles/data-freshness-sla-alert-design/",
    "Data Freshness SLAs That People Trust: Thresholds, Alert Fatigue and Ownership",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-quality-testing/",
    "Data Quality Testing: dbt Tests, SodaCL & Great Expectations",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/dbt-source-freshness-command-reference/",
    "dbt source freshness Command Reference: loaded_at_field, Thresholds and Selection",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/pipeline-sla-freshness-deadline-calculator/",
    "Pipeline SLA / Freshness Deadline Calculator",
    "now"
   ],
   [
    "/tools/dbt-schema-generator/",
    "dbt Schema.yml Generator",
    "now"
   ],
   [
    "/tools/dbt-manifest-lineage-viewer/",
    "dbt Manifest Lineage Viewer",
    "now"
   ]
  ]
 },
 "dbt-tests-generator": {
  "article": [
   [
    "/articles/airflow-asset-data-aware-scheduling-data-quality-gates/",
    "Airflow Asset Scheduling With Data Quality Gates: Run Downstream on Trusted Data, Not the Clock",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-quality-testing/",
    "Data Quality Testing: dbt Tests, SodaCL & Great Expectations",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/errors/dbt-test-failure-unique-and-not-null/",
    "dbt test failure: unique and not_null: Cause and Fix",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/referential-integrity-checker/",
    "Referential Integrity Checker — Orphan Keys Both Ways",
    "now"
   ],
   [
    "/tools/dbt-schema-generator/",
    "dbt Schema.yml Generator",
    "now"
   ],
   [
    "/tools/dbt-cloud-cost-calculator/",
    "dbt Cloud Cost Calculator",
    "now"
   ]
  ]
 },
 "ddl-dialect-converter": {
  "article": [
   [
    "/articles/native-tables-to-dynamic-iceberg-v3-snowflake/",
    "The 2026 Migration Trap: Moving from Native Tables to Dynamic Apache Iceberg v3 in Snowflake",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/postgres-for-data-engineers/",
    "PostgreSQL for Data Engineers Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/pandas-to-sql-ddl-generator/",
    "pandas DataFrame to SQL DDL Generator",
    "now"
   ],
   [
    "/tools/data-dictionary-generator/",
    "Data Dictionary Generator",
    "now"
   ],
   [
    "/tools/erd-generator/",
    "ERD Generator from DDL",
    "now"
   ]
  ]
 },
 "debezium-cdc-config-generator": {
  "article": [
   [
    "/articles/debezium-cdc-postgres-to-snowflake-kafka-connect/",
    "Debezium CDC from Postgres to Snowflake: Snapshot, WAL Streaming, Deletes and Replay",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/cdc-debezium/",
    "Change Data Capture & Debezium: A Practical Reference",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/debezium-vs-airbyte/",
    "Debezium vs Airbyte Debezium is log-based CDC infrastructure you run on Kafka; Airbyte is ",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/kafka-connect-config-generator/",
    "Kafka Connect Config Generator",
    "now"
   ],
   [
    "/tools/kafka-topic-config-generator/",
    "Kafka Topic Config Generator",
    "now"
   ],
   [
    "/tools/spark-skew-shuffle-estimator/",
    "Spark Skew & Shuffle Estimator",
    "now"
   ]
  ]
 },
 "dedupe-key-analyser": {
  "article": [
   [
    "/articles/grain-and-join-fanout-sql-duplicate-rows-metrics/",
    "Grain and Join Fanout in SQL: How Duplicate Rows Corrupt Metrics",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-quality-testing/",
    "Data Quality Testing: dbt Tests, SodaCL & Great Expectations",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/snowflake-window-functions-reference/",
    "Snowflake Window Functions Reference: ROW_NUMBER, RANK, LAG, LEAD and QUALIFY",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/csv-json-data-profiler/",
    "CSV/JSON Data Profiler",
    "now"
   ],
   [
    "/tools/window-function-builder/",
    "Window Function Builder",
    "now"
   ],
   [
    "/tools/data-quality-rule-sql-generator/",
    "Data Quality Rule to SQL Generator",
    "now"
   ]
  ]
 },
 "dynamic-table-generator": {
  "article": [
   [
    "/articles/materialized-views-vs-dynamic-tables-vs-dbt-incremental-snowflake/",
    "Materialized Views vs Dynamic Tables vs dbt Incremental in Snowflake: Which Refresh Do You Actually Own?",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-dynamic-tables-interview/",
    "Snowflake Dynamic Tables — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-tune-dynamic-table-target-lag-in-snowflake/",
    "How to Tune Dynamic Table Target Lag in Snowflake",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator",
    "now"
   ],
   [
    "/tools/dbt-incremental-model-generator/",
    "dbt Incremental Model Generator",
    "now"
   ],
   [
    "/tools/snowflake-task-generator/",
    "Snowflake TASK DDL Generator",
    "now"
   ]
  ]
 },
 "erd-generator": {
  "article": [
   [
    "/articles/modeling-levels-conceptual-logical-physical-data-warehouse-erd/",
    "Conceptual, Logical and Physical Data Modeling Levels for a Data Warehouse ERD",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-modeling/",
    "Data Modeling Cheat Sheet — Dimensional, SCD, Data Vault",
    "now"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/data-dictionary-generator/",
    "Data Dictionary Generator",
    "now"
   ],
   [
    "/tools/ddl-dialect-converter/",
    "DDL Dialect Converter",
    "now"
   ],
   [
    "/tools/partitioning-clustering-ddl-generator/",
    "Partitioning / Clustering DDL Generator",
    "now"
   ]
  ]
 },
 "file-checksum-verifier": {
  "article": [
   [
    "/articles/india-data-engineer-resume-portfolio-proof/",
    "India Data Engineer Resume and Portfolio: Proof a Hiring Manager Can Verify",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/regex-for-data-engineers/",
    "Regex Cheat Sheet for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/parquet-file-inspector/",
    "Parquet File Inspector",
    "now"
   ],
   [
    "/tools/grok-log-pattern-builder/",
    "Grok / Log Pattern Builder",
    "now"
   ],
   [
    "/tools/cidr-network-policy-generator/",
    "CIDR / Network Policy Allowlist Generator",
    "now"
   ]
  ]
 },
 "freshness-sla-threshold-calculator": {
  "article": [
   [
    "/articles/sodacl-data-quality-checks-snowflake-dbt/",
    "SodaCL Data Quality Checks on Snowflake and dbt: A Production Setup",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-quality-testing/",
    "Data Quality Testing: dbt Tests, SodaCL & Great Expectations",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/errors/dbt-source-freshness-failure/",
    "dbt Source Freshness Failure: Warn / Error Thresholds Explained",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/data-quality-rule-sql-generator/",
    "Data Quality Rule to SQL Generator",
    "now"
   ],
   [
    "/tools/anomaly-threshold-calculator/",
    "Anomaly Threshold Calculator — Z-Score, IQR & MAD Bands",
    "now"
   ],
   [
    "/tools/sodacl-checks-generator/",
    "SodaCL Checks Generator",
    "now"
   ]
  ]
 },
 "great-expectations-suite-generator": {
  "article": [
   [
    "/articles/great-expectations-vs-sodacl-data-quality-comparison/",
    "Great Expectations vs SodaCL: A Practitioner Data Quality Comparison",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-quality-testing/",
    "Data Quality Testing: dbt Tests, SodaCL & Great Expectations",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/dbt-tests-vs-great-expectations/",
    "dbt Tests vs Great Expectations dbt tests guard the models you build; Great Expectations v",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/data-contract-generator/",
    "Data Contract Generator — YAML + Enforcement Stubs",
    "now"
   ],
   [
    "/tools/sodacl-checks-generator/",
    "SodaCL Checks Generator",
    "now"
   ],
   [
    "/tools/schema-drift-diff/",
    "Schema Drift Diff",
    "now"
   ]
  ]
 },
 "grok-log-pattern-builder": {
  "article": [
   [
    "/articles/parquet-vs-orc-vs-avro-file-format-choice/",
    "Parquet vs ORC vs Avro: Choosing a File Format by Access Pattern",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/regex-for-data-engineers/",
    "Regex Cheat Sheet for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/bigquery-regexp-functions-reference/",
    "BigQuery REGEXP Functions: Contains, Extract, Replace",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/regex-tester/",
    "Regex Tester",
    "now"
   ],
   [
    "/tools/file-checksum-verifier/",
    "File Checksum Verifier",
    "now"
   ],
   [
    "/tools/uuid-ulid-generator/",
    "UUID / ULID Generator",
    "now"
   ]
  ]
 },
 "iceberg-delta-metadata-inspector": {
  "article": [
   [
    "/articles/apache-iceberg-production-compaction-snapshots-partition-evolution/",
    "Apache Iceberg in Production: Compaction, Snapshots and Partition Evolution",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/iceberg-vs-hudi/",
    "Apache Iceberg vs Apache Hudi Iceberg is the champion of engine-neutral table formats",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/parquet-file-inspector/",
    "Parquet File Inspector",
    "now"
   ],
   [
    "/tools/yaml-validator-converter/",
    "YAML Validator & Config Converter",
    "now"
   ],
   [
    "/tools/json-flattener/",
    "JSON Flattener + FLATTEN SQL",
    "now"
   ]
  ]
 },
 "ingestion-tool-cost-estimator": {
  "article": [
   [
    "/articles/all-in-monthly-cost-one-gold-table-snowflake/",
    "The All-In Monthly Cost of One Gold Table in Snowflake",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/python-api-ingestion/",
    "Python API Ingestion for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/fivetran-vs-hevo/",
    "Fivetran vs Hevo Data Fivetran is the premium, fully managed ELT standard with the deepest",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/api-ingestion-code-generator/",
    "API Ingestion Code Generator",
    "now"
   ],
   [
    "/tools/pipeline-cost-per-run-calculator/",
    "Pipeline Cost-per-Run & Cost-per-Model Calculator",
    "now"
   ],
   [
    "/tools/snowflake-cortex-ai-cost-calculator/",
    "Snowflake Cortex AI Cost Calculator",
    "now"
   ]
  ]
 },
 "join-visualiser": {
  "article": [
   [
    "/articles/sql-join-types-anti-semi-joins-explained/",
    "SQL Join Types Beyond Inner and Left: Anti Joins, Semi Joins and Cross Joins",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-semi-structured-interview/",
    "Snowflake Semi-Structured Data — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/referential-integrity-checker/",
    "Referential Integrity Checker — Orphan Keys Both Ways",
    "now"
   ],
   [
    "/tools/sql-anti-pattern-linter/",
    "SQL Anti-Pattern Linter",
    "now"
   ],
   [
    "/tools/window-function-builder/",
    "Window Function Builder",
    "now"
   ]
  ]
 },
 "json-flattener": {
  "article": [
   [
    "/articles/snowflake-cortex-ai-complete-guide-2026/",
    "Snowflake Cortex AI and AI_COMPLETE: SQL Tutorial",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-flatten-json-in-bigquery/",
    "How to Flatten JSON in BigQuery",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/json-schema-inference-validator/",
    "JSON Schema Inference & Validator",
    "now"
   ],
   [
    "/tools/ndjson-converter/",
    "NDJSON ↔ JSON / CSV Converter",
    "now"
   ],
   [
    "/tools/json-parquet-avro-converter/",
    "JSON / Parquet / Avro Converter",
    "now"
   ]
  ]
 },
 "json-parquet-avro-converter": {
  "article": [
   [
    "/articles/kafka-schema-registry-avro-schema-evolution-compatibility/",
    "Kafka Schema Registry and Avro Evolution: Compatibility Without Breaking Consumers",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-evolve-avro-schema-in-kafka/",
    "How to Evolve an Avro Schema in Kafka Safely",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/avro-schema-compatibility-checker/",
    "Avro Schema Compatibility Checker",
    "now"
   ],
   [
    "/tools/kafka-partition-calculator/",
    "Kafka Partition Calculator",
    "now"
   ],
   [
    "/tools/parquet-storage-estimator/",
    "Parquet Storage Size Estimator",
    "now"
   ],
   [
    "/tools/yaml-validator-converter/",
    "YAML Validator & Config Converter",
    "now"
   ]
  ]
 },
 "json-schema-inference-validator": {
  "article": [
   [
    "/articles/consumer-driven-data-contract-testing/",
    "Consumer-Driven Data Contract Testing: Let Downstream Teams Define 'Breaking'",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/api-response-profiler/",
    "API Response Profiler",
    "now"
   ],
   [
    "/tools/json-to-sql-ddl/",
    "JSON → SQL DDL Generator",
    "now"
   ],
   [
    "/tools/json-parquet-avro-converter/",
    "JSON / Parquet / Avro Converter",
    "now"
   ]
  ]
 },
 "json-to-sql-ddl": {
  "article": [
   [
    "/articles/sql-cte-vs-subquery-vs-temp-table-snowflake/",
    "SQL CTE vs Subquery vs Temp Table in Snowflake: Readability, Reuse and When Materialising Pays",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/regex-tester/",
    "Regex Tester",
    "now"
   ],
   [
    "/tools/sql-formatter/",
    "SQL Formatter",
    "now"
   ],
   [
    "/tools/jwt-base64-decoder/",
    "JWT and Base64 Decoder",
    "now"
   ],
   [
    "/tools/surrogate-hash-key-generator/",
    "Surrogate / Hash Key Generator",
    "now"
   ]
  ]
 },
 "jwt-base64-decoder": {
  "article": [
   [
    "/articles/semantic-sql-analytics-api-metrics-layer-consumers/",
    "Semantic SQL and Analytics APIs: How Metrics Layer Consumers Actually Query",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/python-api-ingestion/",
    "Python API Ingestion for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/unix-timestamp-converter/",
    "Unix Timestamp Converter",
    "now"
   ],
   [
    "/tools/json-to-sql-ddl/",
    "JSON → SQL DDL Generator",
    "now"
   ],
   [
    "/tools/api-ingestion-code-generator/",
    "API Ingestion Code Generator",
    "now"
   ]
  ]
 },
 "kafka-connect-config-generator": {
  "article": [
   [
    "/articles/debezium-cdc-postgres-to-snowflake-kafka-connect/",
    "Debezium CDC from Postgres to Snowflake: Snapshot, WAL Streaming, Deletes and Replay",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-snowpipe-streaming-interview/",
    "Snowpipe Streaming & Kafka — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-configure-kafka-connect-transforms-and-dlq/",
    "How to Configure Kafka Connect Transforms and a DLQ",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/debezium-cdc-config-generator/",
    "Debezium CDC Config Generator",
    "now"
   ],
   [
    "/tools/kafka-consumer-lag-calculator/",
    "Kafka Consumer Lag & Catch-Up Calculator",
    "now"
   ],
   [
    "/tools/kafka-topic-config-generator/",
    "Kafka Topic Config Generator",
    "now"
   ]
  ]
 },
 "kafka-consumer-lag-calculator": {
  "article": [
   [
    "/articles/debezium-cdc-postgres-to-snowflake-kafka-connect/",
    "Debezium CDC from Postgres to Snowflake: Snapshot, WAL Streaming, Deletes and Replay",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-snowpipe-streaming-interview/",
    "Snowpipe Streaming & Kafka — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-diagnose-consumer-lag-in-kafka/",
    "How to Diagnose Consumer Lag in Kafka",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/kafka-connect-config-generator/",
    "Kafka Connect Config Generator",
    "now"
   ],
   [
    "/tools/streaming-window-watermark-calculator/",
    "Streaming Window & Watermark Calculator",
    "now"
   ],
   [
    "/tools/kafka-topic-config-generator/",
    "Kafka Topic Config Generator",
    "now"
   ]
  ]
 },
 "kafka-partition-calculator": {
  "article": [
   [
    "/articles/snowflake-clustering-keys-micro-partitions-pruning-guide/",
    "Snowflake Clustering Keys and Micro-Partition Pruning: When Reclustering Actually Pays",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-snowpipe-streaming-interview/",
    "Snowpipe Streaming & Kafka — Expert Interview Questions",
    "gate-open"
   ],
   [
    "/cheatsheets/kafka-commands/",
    "Kafka CLI Commands Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/kafka-vs-rabbitmq/",
    "Apache Kafka vs RabbitMQ Kafka is a distributed event log built for high-throughput stream",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/json-parquet-avro-converter/",
    "JSON / Parquet / Avro Converter",
    "now"
   ],
   [
    "/tools/kafka-consumer-lag-calculator/",
    "Kafka Consumer Lag & Catch-Up Calculator",
    "now"
   ],
   [
    "/tools/kafka-topic-config-generator/",
    "Kafka Topic Config Generator",
    "now"
   ],
   [
    "/tools/streaming-window-watermark-calculator/",
    "Streaming Window & Watermark Calculator",
    "now"
   ]
  ]
 },
 "kafka-topic-config-generator": {
  "article": [
   [
    "/articles/debezium-cdc-postgres-to-snowflake-kafka-connect/",
    "Debezium CDC from Postgres to Snowflake: Snapshot, WAL Streaming, Deletes and Replay",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-snowpipe-streaming-interview/",
    "Snowpipe Streaming & Kafka — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/log-compaction/",
    "Log Compaction A Kafka retention mode that keeps the latest value for each key in a topic,",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/kafka-consumer-lag-calculator/",
    "Kafka Consumer Lag & Catch-Up Calculator",
    "now"
   ],
   [
    "/tools/avro-schema-compatibility-checker/",
    "Avro Schema Compatibility Checker",
    "now"
   ],
   [
    "/tools/kafka-partition-calculator/",
    "Kafka Partition Calculator",
    "now"
   ]
  ]
 },
 "kubernetes-pod-operator-calculator": {
  "article": [
   [
    "/articles/airflow-dynamic-task-mapping-patterns-limits/",
    "Airflow Dynamic Task Mapping: Fan-Out Patterns, Limits and Failure Modes",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/kubernetes-for-data-engineers/",
    "Kubernetes Cheat Sheet for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/errors/dbt-duplicate-resource-name-error/",
    "dbt Compilation Error: Two Resources With the Same Name",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/dag-dependency-visualiser/",
    "DAG Dependency Visualiser",
    "now"
   ],
   [
    "/tools/pipeline-sla-freshness-deadline-calculator/",
    "Pipeline SLA / Freshness Deadline Calculator",
    "now"
   ],
   [
    "/tools/airflow-retry-timeout-calculator/",
    "Airflow Retry & Timeout Calculator",
    "now"
   ]
  ]
 },
 "naming-convention-linter": {
  "article": [
   [
    "/articles/entity-centric-modeling-ecm-vs-star-schema-dbt/",
    "Entity-Centric Modeling (ECM) vs Star Schema with dbt",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/surrogate-hash-key-generator/",
    "Surrogate / Hash Key Generator",
    "now"
   ],
   [
    "/tools/star-schema-generator/",
    "Star Schema Generator",
    "now"
   ],
   [
    "/tools/data-dictionary-generator/",
    "Data Dictionary Generator",
    "now"
   ]
  ]
 },
 "ndjson-converter": {
  "article": [
   [
    "/articles/dbt-tests-pass-bad-data/",
    "The Problem with dbt Tests Nobody Talks About — They Pass and You Still Ship Bad Data",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/csv-json-data-profiler/",
    "CSV/JSON Data Profiler",
    "now"
   ],
   [
    "/tools/csv-delimiter-encoding-detector/",
    "CSV Delimiter / Encoding Detector & Repair",
    "now"
   ],
   [
    "/tools/json-flattener/",
    "JSON Flattener + FLATTEN SQL",
    "now"
   ]
  ]
 },
 "openlineage-event-generator": {
  "article": [
   [
    "/articles/data-lineage-openlineage-queryable-incident-tool/",
    "Data Lineage With OpenLineage: From Diagram to Incident Tool",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/openlineage/",
    "OpenLineage Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/openlineage/",
    "OpenLineage OpenLineage is an open standard and API for collecting data lineage events fro",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/sql-lineage-extractor/",
    "SQL Lineage Extractor",
    "now"
   ],
   [
    "/tools/access-matrix-auditor/",
    "Access Matrix / Least-Privilege Auditor",
    "now"
   ],
   [
    "/tools/data-masking-sql-generator/",
    "Data Masking SQL Generator",
    "now"
   ]
  ]
 },
 "pandas-to-sql-ddl-generator": {
  "article": [
   [
    "/articles/semantic-sql-analytics-api-metrics-layer-consumers/",
    "Semantic SQL and Analytics APIs: How Metrics Layer Consumers Actually Query",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/pandas-polars-for-data-engineers/",
    "pandas & Polars for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/snowpark-vs-spark/",
    "Snowpark vs Apache Spark Snowpark brings DataFrame-style Python into Snowflake's engine; S",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/csv-json-data-profiler/",
    "CSV/JSON Data Profiler",
    "now"
   ],
   [
    "/tools/ddl-dialect-converter/",
    "DDL Dialect Converter",
    "now"
   ],
   [
    "/tools/sql-to-pandas-polars-pyspark-converter/",
    "SQL to pandas / Polars / PySpark Converter",
    "now"
   ]
  ]
 },
 "parquet-file-inspector": {
  "article": [
   [
    "/articles/parquet-vs-orc-vs-avro-file-format-choice/",
    "Parquet vs ORC vs Avro: Choosing a File Format by Access Pattern",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/data-skipping/",
    "Data Skipping Data skipping uses stored statistics about file or block contents to avoid r",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/iceberg-delta-metadata-inspector/",
    "Iceberg / Delta Metadata Inspector",
    "now"
   ],
   [
    "/tools/file-checksum-verifier/",
    "File Checksum Verifier",
    "now"
   ],
   [
    "/tools/avro-schema-compatibility-checker/",
    "Avro Schema Compatibility Checker",
    "now"
   ]
  ]
 },
 "parquet-storage-estimator": {
  "article": [
   [
    "/articles/snowpipe-vs-copy-into-snowflake-cost-decision/",
    "Snowpipe vs COPY INTO in Snowflake: Latency, File Size and the Real Cost Drivers",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-read-parquet-and-csv-files-in-duckdb/",
    "How to Read Parquet and CSV Files in DuckDB",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/storage-lifecycle-savings-calculator/",
    "Storage Lifecycle & Tiering Savings Calculator",
    "now"
   ],
   [
    "/tools/json-parquet-avro-converter/",
    "JSON / Parquet / Avro Converter",
    "now"
   ],
   [
    "/tools/csv-to-sql/",
    "CSV → SQL Converter",
    "now"
   ],
   [
    "/tools/iceberg-delta-metadata-inspector/",
    "Iceberg / Delta Metadata Inspector",
    "now"
   ]
  ]
 },
 "partitioning-clustering-ddl-generator": {
  "article": [
   [
    "/articles/snowflake-clustering-keys-micro-partitions-pruning-guide/",
    "Snowflake Clustering Keys and Micro-Partition Pruning: When Reclustering Actually Pays",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/bigquery-for-data-engineers/",
    "BigQuery for Data Engineers: Costs, Slots & Partitioning",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/bigquery-create-table-command-reference/",
    "BigQuery CREATE TABLE: Partitioning and Clustering",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/query-pruning-estimator/",
    "Query Pruning / Partition Estimator",
    "now"
   ],
   [
    "/tools/erd-generator/",
    "ERD Generator from DDL",
    "now"
   ],
   [
    "/tools/ddl-dialect-converter/",
    "DDL Dialect Converter",
    "now"
   ]
  ]
 },
 "pii-scanner": {
  "article": [
   [
    "/articles/pii-tokenisation-vault-design-data-engineering/",
    "PII Tokenisation and Vault Design: Keep Identifiers Out of Your Analytics Tables",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-governance-interview/",
    "Snowflake Governance & Masking — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/data-classification/",
    "Data Classification Categorising data by sensitivity and type — such as PII, financial or ",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/sql-lineage-extractor/",
    "SQL Lineage Extractor",
    "now"
   ],
   [
    "/tools/synthetic-test-data-generator/",
    "Synthetic Test Data Generator",
    "now"
   ],
   [
    "/tools/csv-delimiter-encoding-detector/",
    "CSV Delimiter / Encoding Detector & Repair",
    "now"
   ]
  ]
 },
 "pipeline-cost-per-run-calculator": {
  "article": [
   [
    "/articles/snowflake-true-cost-per-dbt-model/",
    "The True Cost of a Snowflake Model: Idle Time, Storage and Cloud Services",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-cost-optimization-interview/",
    "Snowflake Cost Optimization — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/dbt-unit-tests/",
    "dbt Unit Tests dbt unit tests validate model SQL logic against small mocked input fixtures",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/snowflake-cortex-ai-cost-calculator/",
    "Snowflake Cortex AI Cost Calculator",
    "now"
   ],
   [
    "/tools/ingestion-tool-cost-estimator/",
    "Ingestion Tool Cost Estimator — Managed vs DIY",
    "now"
   ],
   [
    "/tools/redshift-cost-calculator/",
    "Amazon Redshift Cost Calculator",
    "now"
   ]
  ]
 },
 "pipeline-sla-freshness-deadline-calculator": {
  "article": [
   [
    "/articles/data-freshness-sla-alert-design/",
    "Data Freshness SLAs That People Trust: Thresholds, Alert Fatigue and Ownership",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/airflow-best-practices/",
    "Apache Airflow Best Practices for Production",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/freshness-sla/",
    "Freshness SLA A freshness SLA is an agreed maximum age for data in a table or dashboard, m",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/dbt-source-freshness-config-generator/",
    "dbt Source Freshness Config Generator",
    "now"
   ],
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder",
    "now"
   ],
   [
    "/tools/airflow-retry-timeout-calculator/",
    "Airflow Retry & Timeout Calculator",
    "now"
   ]
  ]
 },
 "pyspark-snippet-generator": {
  "article": [
   [
    "/articles/pyspark-joins-shuffle-skew-broadcast-salt/",
    "PySpark Joins Explained: Shuffle, Skew, Broadcast and Salting",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/pyspark/",
    "PySpark & Spark SQL Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/spark-sql-merge-into-command-reference/",
    "Spark SQL MERGE INTO Reference for Delta Tables",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/snowpark-dbt-python-model-generator/",
    "Snowpark / dbt Python Model Generator",
    "now"
   ],
   [
    "/tools/spark-executor-sizing-calculator/",
    "Spark Executor Sizing Calculator",
    "now"
   ],
   [
    "/tools/debezium-cdc-config-generator/",
    "Debezium CDC Config Generator",
    "now"
   ]
  ]
 },
 "query-pruning-estimator": {
  "article": [
   [
    "/articles/snowflake-clustering-keys-micro-partitions-pruning-guide/",
    "Snowflake Clustering Keys and Micro-Partition Pruning: When Reclustering Actually Pays",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-performance-deep-dive-interview/",
    "Snowflake Query Tuning — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/partition-pruning/",
    "Partition Pruning Partition pruning lets a query engine skip whole partitions or files who",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/partitioning-clustering-ddl-generator/",
    "Partitioning / Clustering DDL Generator",
    "now"
   ],
   [
    "/tools/sql-anti-pattern-linter/",
    "SQL Anti-Pattern Linter",
    "now"
   ],
   [
    "/tools/snowflake-clustering-key-advisor/",
    "Snowflake Clustering Key Advisor",
    "now"
   ]
  ]
 },
 "recursive-cte-generator": {
  "article": [
   [
    "/articles/sql-cte-vs-subquery-vs-temp-table-snowflake/",
    "SQL CTE vs Subquery vs Temp Table in Snowflake: Readability, Reuse and When Materialising Pays",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/databricks/",
    "Databricks SQL & Workflows Cheat Sheet",
    "now"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/join-visualiser/",
    "JOIN Visualiser & Type Picker",
    "now"
   ],
   [
    "/tools/date-spine-generator/",
    "Date Spine / Calendar Generator",
    "now"
   ],
   [
    "/tools/sql-case-when-generator/",
    "CASE WHEN Generator",
    "now"
   ]
  ]
 },
 "redshift-cost-calculator": {
  "article": [
   [
    "/articles/serverless-data-pipeline-aws/",
    "Building a Serverless Data Pipeline on AWS: A Step-by-Step Guide",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/redshift-for-data-engineers/",
    "Amazon Redshift Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/bigquery-vs-redshift/",
    "Google BigQuery vs Amazon Redshift BigQuery's serverless model is simpler to operate and s",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/pipeline-cost-per-run-calculator/",
    "Pipeline Cost-per-Run & Cost-per-Model Calculator",
    "now"
   ],
   [
    "/tools/warehouse-cost-estimator/",
    "Warehouse Cost Estimator",
    "now"
   ],
   [
    "/tools/ingestion-tool-cost-estimator/",
    "Ingestion Tool Cost Estimator — Managed vs DIY",
    "now"
   ]
  ]
 },
 "referential-integrity-checker": {
  "article": [
   [
    "/articles/sql-join-types-anti-semi-joins-explained/",
    "SQL Join Types Beyond Inner and Left: Anti Joins, Semi Joins and Cross Joins",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-quality-testing/",
    "Data Quality Testing: dbt Tests, SodaCL & Great Expectations",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/errors/postgres-foreign-key-violation-23503/",
    "Postgres foreign key violation (23503): fix",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/join-visualiser/",
    "JOIN Visualiser & Type Picker",
    "now"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator",
    "now"
   ],
   [
    "/tools/great-expectations-suite-generator/",
    "Great Expectations Suite Generator",
    "now"
   ]
  ]
 },
 "regex-tester": {
  "article": [
   [
    "/articles/dbr-fusion-engine-migration-guide/",
    "dbt Fusion: 30x Faster parsing(And why Migration matters)",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/regex-for-data-engineers/",
    "Regex Cheat Sheet for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/csv-to-sql/",
    "CSV → SQL Converter",
    "now"
   ],
   [
    "/tools/grok-log-pattern-builder/",
    "Grok / Log Pattern Builder",
    "now"
   ],
   [
    "/tools/json-to-sql-ddl/",
    "JSON → SQL DDL Generator",
    "now"
   ]
  ]
 },
 "retention-purge-sql-generator": {
  "article": [
   [
    "/articles/data-lineage-openlineage-queryable-incident-tool/",
    "Data Lineage With OpenLineage: From Diagram to Incident Tool",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/delta-lake-commands/",
    "Delta Lake Commands: MERGE, OPTIMIZE, VACUUM Syntax",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/errors/delta-vacuum-retention-period-check/",
    "Delta VACUUM retention period check error",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/s3-storage-cost-calculator/",
    "S3 Storage Cost Calculator",
    "now"
   ],
   [
    "/tools/data-masking-sql-generator/",
    "Data Masking SQL Generator",
    "now"
   ],
   [
    "/tools/sql-lineage-extractor/",
    "SQL Lineage Extractor",
    "now"
   ]
  ]
 },
 "s3-storage-cost-calculator": {
  "article": [
   [
    "/articles/s3-data-lake-partitioning-layout-file-sizing/",
    "S3 Data Lake Partitioning and File Sizing: Layout Decisions That Decide Query Cost",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/aws-for-data-engineers/",
    "AWS for Data Engineers Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/cloud-egress-cost-calculator/",
    "Cloud Egress & Cross-Region Transfer Calculator",
    "now"
   ],
   [
    "/tools/retention-purge-sql-generator/",
    "Retention & Purge SQL Generator",
    "now"
   ],
   [
    "/tools/kafka-partition-calculator/",
    "Kafka Partition Calculator",
    "now"
   ]
  ]
 },
 "scd-type-2-merge-generator": {
  "article": [
   [
    "/articles/dbt-snapshots-scd-type-2-snowflake-pitfalls/",
    "dbt Snapshots for SCD Type 2 on Snowflake: The Pitfalls That Corrupt History",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-modeling/",
    "Data Modeling Cheat Sheet — Dimensional, SCD, Data Vault",
    "now"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-build-scd-type-2-history-in-duckdb/",
    "How to Build SCD Type 2 History in DuckDB",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/dbt-snapshot-scd2-generator/",
    "dbt Snapshot (SCD2) Generator",
    "now"
   ],
   [
    "/tools/sql-merge-generator/",
    "SQL MERGE / Upsert Generator",
    "now"
   ],
   [
    "/tools/dedupe-key-analyser/",
    "Dedupe Key Analyser",
    "now"
   ]
  ]
 },
 "schema-drift-diff": {
  "article": [
   [
    "/articles/schema-change-playbook-snowflake-dbt-additive-breaking/",
    "The Schema-Change Playbook for Snowflake and dbt: Additive, Breaking, and the Ones That Lie",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/schema-drift/",
    "Schema Drift Schema drift is an unplanned change to the structure of incoming data — colum",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/data-contract-generator/",
    "Data Contract Generator — YAML + Enforcement Stubs",
    "now"
   ],
   [
    "/tools/sodacl-checks-generator/",
    "SodaCL Checks Generator",
    "now"
   ],
   [
    "/tools/json-to-sql-ddl/",
    "JSON → SQL DDL Generator",
    "now"
   ]
  ]
 },
 "snowflake-auto-suspend-calculator": {
  "article": [
   [
    "/articles/snowflake-true-cost-per-dbt-model/",
    "The True Cost of a Snowflake Model: Idle Time, Storage and Cloud Services",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-best-practices/",
    "Snowflake Best Practices for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/snowflake-warehouse-sizing-cost-explained/",
    "Snowflake Warehouse Sizing and Cost: Size Steps, Multi-Cluster Scaling and Auto-Suspend",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/snowflake-warehouse-sizing/",
    "Warehouse Sizing Estimator",
    "now"
   ],
   [
    "/tools/snowflake-copy-into-generator/",
    "Snowflake COPY INTO Generator",
    "now"
   ],
   [
    "/tools/snowflake-task-generator/",
    "Snowflake TASK DDL Generator",
    "now"
   ]
  ]
 },
 "snowflake-clustering-key-advisor": {
  "article": [
   [
    "/articles/snowflake-clustering-keys-micro-partitions-pruning-guide/",
    "Snowflake Clustering Keys and Micro-Partition Pruning: When Reclustering Actually Pays",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-best-practices/",
    "Snowflake Best Practices for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/micro-partition/",
    "Micro-Partition A micro-partition is Snowflake's immutable, compressed columnar storage un",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/snowflake-rbac-grant-generator/",
    "Snowflake RBAC Grant Generator",
    "now"
   ],
   [
    "/tools/snowflake-time-travel-cost-calculator/",
    "Time Travel & Fail-safe Cost Calculator",
    "now"
   ],
   [
    "/tools/snowflake-auto-suspend-calculator/",
    "Warehouse Auto-Suspend Savings Calculator",
    "now"
   ]
  ]
 },
 "snowflake-copy-into-generator": {
  "article": [
   [
    "/articles/snowpipe-vs-copy-into-snowflake-cost-decision/",
    "Snowpipe vs COPY INTO in Snowflake: Latency, File Size and the Real Cost Drivers",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-snowpipe-streaming-interview/",
    "Snowpipe Streaming & Kafka — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/errors/snowflake-copy-into-file-format-error/",
    "Snowflake COPY INTO file format error: Cause and Fix",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/snowflake-rbac-grant-generator/",
    "Snowflake RBAC Grant Generator",
    "now"
   ],
   [
    "/tools/snowpipe-cost-calculator/",
    "Snowpipe File-Sizing & Cost Calculator",
    "now"
   ],
   [
    "/tools/snowflake-credit-cost/",
    "Credit → USD Converter",
    "now"
   ]
  ]
 },
 "snowflake-cortex-ai-cost-calculator": {
  "article": [
   [
    "/articles/snowflake-cost-showback-chargeback-teams/",
    "Snowflake Cost Showback and Chargeback: Attributing Credits Teams Will Accept",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-cortex-ai-interview/",
    "Snowflake Cortex AI & ML — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/snowflake-credits-cost-model-explained/",
    "Snowflake Credits Explained: How Warehouse Compute, Cloud Services and Storage Billing Wor",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/pipeline-cost-per-run-calculator/",
    "Pipeline Cost-per-Run & Cost-per-Model Calculator",
    "now"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator",
    "now"
   ],
   [
    "/tools/databricks-cost-calculator/",
    "Databricks Cost Calculator",
    "now"
   ]
  ]
 },
 "snowflake-cost-calculator": {
  "article": [
   [
    "/articles/snowflake-cortex-code-cost-control-2026/",
    "Cortex Code Daily Credit Limits: Parameters and Setup",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-cortex-ai-interview/",
    "Snowflake Cortex AI & ML — Expert Interview Questions",
    "gate-open"
   ],
   [
    "/cheatsheets/clickhouse-for-data-engineers/",
    "ClickHouse Cheat Sheet for Data Engineers",
    "gate-open"
   ],
   [
    "/cheatsheets/apache-paimon/",
    "Apache Paimon Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/s3-storage-cost-calculator/",
    "S3 Storage Cost Calculator",
    "now"
   ],
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder",
    "now"
   ],
   [
    "/tools/snowflake-warehouse-sizing/",
    "Warehouse Sizing Estimator",
    "now"
   ]
  ]
 },
 "snowflake-credit-cost": {
  "article": [
   [
    "/articles/snowflake-cost-showback-chargeback-teams/",
    "Snowflake Cost Showback and Chargeback: Attributing Credits Teams Will Accept",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-cost-optimization-interview/",
    "Snowflake Cost Optimization — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/snowflake-credits-cost-model-explained/",
    "Snowflake Credits Explained: How Warehouse Compute, Cloud Services and Storage Billing Wor",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/snowflake-time-travel-cost-calculator/",
    "Time Travel & Fail-safe Cost Calculator",
    "now"
   ],
   [
    "/tools/snowpipe-cost-calculator/",
    "Snowpipe File-Sizing & Cost Calculator",
    "now"
   ],
   [
    "/tools/snowflake-copy-into-generator/",
    "Snowflake COPY INTO Generator",
    "now"
   ],
   [
    "/tools/dynamic-table-generator/",
    "Dynamic Table DDL + Target-Lag Estimator",
    "now"
   ]
  ]
 },
 "snowflake-query-cost-estimator": {
  "article": [
   [
    "/articles/dashboard-cost-optimisation-snowflake-bi-query-governance/",
    "Dashboard Cost Optimisation: BI Concurrency, Caching and Warehouse Choice on Snowflake",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-cost-optimization-interview/",
    "Snowflake Cost Optimization — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/sql-playground/",
    "SQL Playground",
    "now"
   ],
   [
    "/tools/query-pruning-estimator/",
    "Query Pruning / Partition Estimator",
    "now"
   ],
   [
    "/tools/bi-dashboard-query-cost-calculator/",
    "BI Dashboard Query-Cost Calculator",
    "now"
   ]
  ]
 },
 "snowflake-rbac-grant-generator": {
  "article": [
   [
    "/articles/snowflake-rbac-least-privilege-small-data-team-audit/",
    "Snowflake RBAC and Least Privilege: Roles a Small Data Team Can Audit",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/unity-catalog-grants/",
    "Unity Catalog Grants & Permissions Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/role-based-access-control/",
    "Role-Based Access Control (RBAC) An access model where permissions are granted to roles re",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/access-matrix-auditor/",
    "Access Matrix / Least-Privilege Auditor",
    "now"
   ],
   [
    "/tools/snowflake-copy-into-generator/",
    "Snowflake COPY INTO Generator",
    "now"
   ],
   [
    "/tools/snowflake-credit-cost/",
    "Credit → USD Converter",
    "now"
   ]
  ]
 },
 "snowflake-task-generator": {
  "article": [
   [
    "/articles/etlt-transform-during-load-vs-elt-snowflake-ingestion/",
    "ETLT vs ELT in Snowflake Ingestion: Transform During Load, or Land Raw and Transform After?",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/apache-flink-streaming/",
    "Apache Flink & Stream Processing: Watermarks to Windows",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator",
    "now"
   ],
   [
    "/tools/dynamic-table-generator/",
    "Dynamic Table DDL + Target-Lag Estimator",
    "now"
   ],
   [
    "/tools/snowflake-clustering-key-advisor/",
    "Snowflake Clustering Key Advisor",
    "now"
   ]
  ]
 },
 "snowflake-time-travel-cost-calculator": {
  "article": [
   [
    "/articles/snowflake-time-travel-fail-safe/",
    "Snowflake Time Travel vs. Fail-safe: What Gets Recovered and When",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-cost-optimization-interview/",
    "Snowflake Cost Optimization — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/errors/snowflake-time-travel-data-not-available-retention/",
    "Snowflake Time Travel Data Is Not Available for Table: Cause and Fix",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/snowflake-credit-cost/",
    "Credit → USD Converter",
    "now"
   ],
   [
    "/tools/snowflake-query-cost-estimator/",
    "Query Cost Estimator",
    "now"
   ],
   [
    "/tools/snowpipe-cost-calculator/",
    "Snowpipe File-Sizing & Cost Calculator",
    "now"
   ]
  ]
 },
 "snowflake-warehouse-sizing": {
  "article": [
   [
    "/articles/snowflake-warehouse-sizing-multi-cluster-concurrency/",
    "Snowflake Warehouse Sizing and Multi-Cluster: Size for Memory, Scale for Concurrency",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-best-practices/",
    "Snowflake Best Practices for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/snowflake-warehouse-sizing-cost-explained/",
    "Snowflake Warehouse Sizing and Cost: Size Steps, Multi-Cluster Scaling and Auto-Suspend",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/snowpipe-cost-calculator/",
    "Snowpipe File-Sizing & Cost Calculator",
    "now"
   ],
   [
    "/tools/snowflake-auto-suspend-calculator/",
    "Warehouse Auto-Suspend Savings Calculator",
    "now"
   ],
   [
    "/tools/snowflake-task-generator/",
    "Snowflake TASK DDL Generator",
    "now"
   ]
  ]
 },
 "snowpark-dbt-python-model-generator": {
  "article": [
   [
    "/articles/dbt-python-models-snowpark-when-sql-not-enough/",
    "dbt Python Models with Snowpark: When SQL Is Not Enough",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-snowpark-interview/",
    "Snowflake Snowpark — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/snowpark-vs-spark/",
    "Snowpark vs Apache Spark Snowpark brings DataFrame-style Python into Snowflake's engine; S",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/pyspark-snippet-generator/",
    "PySpark Snippet Generator",
    "now"
   ],
   [
    "/tools/dbt-incremental-model-generator/",
    "dbt Incremental Model Generator",
    "now"
   ],
   [
    "/tools/curl-to-python-converter/",
    "curl to Python requests Converter",
    "now"
   ]
  ]
 },
 "snowpipe-cost-calculator": {
  "article": [
   [
    "/articles/snowpipe-vs-copy-into-snowflake-cost-decision/",
    "Snowpipe vs COPY INTO in Snowflake: Latency, File Size and the Real Cost Drivers",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-snowpipe-streaming-interview/",
    "Snowpipe Streaming & Kafka — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/snowflake-warehouse-sizing-cost-explained/",
    "Snowflake Warehouse Sizing and Cost: Size Steps, Multi-Cluster Scaling and Auto-Suspend",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator",
    "now"
   ],
   [
    "/tools/snowflake-warehouse-sizing/",
    "Warehouse Sizing Estimator",
    "now"
   ],
   [
    "/tools/snowflake-query-cost-estimator/",
    "Query Cost Estimator",
    "now"
   ]
  ]
 },
 "sodacl-checks-generator": {
  "article": [
   [
    "/articles/sodacl-checks-library-design-reusable-data-quality/",
    "Designing a SodaCL Checks Library: Reusable Data Quality Without Copy-Paste Chaos",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-quality-testing/",
    "Data Quality Testing: dbt Tests, SodaCL & Great Expectations",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/soda-cl/",
    "SodaCL SodaCL is the YAML-based checks language of Soda v3, declaring data quality expecta",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/schema-drift-diff/",
    "Schema Drift Diff",
    "now"
   ],
   [
    "/tools/csv-json-data-profiler/",
    "CSV/JSON Data Profiler",
    "now"
   ],
   [
    "/tools/freshness-sla-threshold-calculator/",
    "Freshness SLA Threshold Calculator",
    "now"
   ]
  ]
 },
 "spark-executor-sizing-calculator": {
  "article": [
   [
    "/articles/snowflake-warehouse-sizing-multi-cluster-concurrency/",
    "Snowflake Warehouse Sizing and Multi-Cluster: Size for Memory, Scale for Concurrency",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/spark-structured-streaming/",
    "Spark Structured Streaming Cheat Sheet",
    "gate-open"
   ],
   [
    "/cheatsheets/spark-sql-functions/",
    "Spark SQL Functions Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/errors/spark-executor-lost-container-killed-memory/",
    "Spark ExecutorLostFailure: Container Killed for Exceeding Memory",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/pyspark-snippet-generator/",
    "PySpark Snippet Generator",
    "now"
   ],
   [
    "/tools/sql-to-pandas-polars-pyspark-converter/",
    "SQL to pandas / Polars / PySpark Converter",
    "now"
   ],
   [
    "/tools/spark-skew-shuffle-estimator/",
    "Spark Skew & Shuffle Estimator",
    "now"
   ]
  ]
 },
 "spark-skew-shuffle-estimator": {
  "article": [
   [
    "/articles/pyspark-joins-shuffle-skew-broadcast-salt/",
    "PySpark Joins Explained: Shuffle, Skew, Broadcast and Salting",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/spark-structured-streaming/",
    "Spark Structured Streaming Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/adaptive-query-execution/",
    "Adaptive Query Execution (AQE) Spark's runtime re-optimisation that adjusts join strategie",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/spark-executor-sizing-calculator/",
    "Spark Executor Sizing Calculator",
    "now"
   ],
   [
    "/tools/pyspark-snippet-generator/",
    "PySpark Snippet Generator",
    "now"
   ],
   [
    "/tools/debezium-cdc-config-generator/",
    "Debezium CDC Config Generator",
    "now"
   ]
  ]
 },
 "sql-anti-pattern-linter": {
  "article": [
   [
    "/articles/dbt-column-lineage-browser-select-star-limits/",
    "Building a dbt Column Lineage Browser in the Browser: What select * Breaks",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-performance-deep-dive-interview/",
    "Snowflake Query Tuning — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/sql-case-when-generator/",
    "CASE WHEN Generator",
    "now"
   ],
   [
    "/tools/sql-query-explainer/",
    "SQL Query Explainer",
    "now"
   ],
   [
    "/tools/sql-in-list-builder/",
    "SQL IN-List Builder",
    "now"
   ]
  ]
 },
 "sql-case-when-generator": {
  "article": [
   [
    "/articles/dbt-python-models-snowpark-when-sql-not-enough/",
    "dbt Python Models with Snowpark: When SQL Is Not Enough",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/databricks/",
    "Databricks SQL & Workflows Cheat Sheet",
    "now"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/sql-pivot-generator/",
    "SQL Pivot / Unpivot Generator",
    "now"
   ],
   [
    "/tools/sql-query-explainer/",
    "SQL Query Explainer",
    "now"
   ],
   [
    "/tools/sql-formatter/",
    "SQL Formatter",
    "now"
   ]
  ]
 },
 "sql-dialect-translator": {
  "article": [
   [
    "/articles/native-tables-to-dynamic-iceberg-v3-snowflake/",
    "The 2026 Migration Trap: Moving from Native Tables to Dynamic Apache Iceberg v3 in Snowflake",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/pyspark/",
    "PySpark & Spark SQL Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/spark-sql-date-time-functions-reference/",
    "Spark SQL Date Functions: date_trunc, datediff",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/sql-formatter/",
    "SQL Formatter",
    "now"
   ],
   [
    "/tools/date-format-code-converter/",
    "Date Format Code Converter",
    "now"
   ],
   [
    "/tools/regex-tester/",
    "Regex Tester",
    "now"
   ]
  ]
 },
 "sql-formatter": {
  "article": [
   [
    "/articles/sql-cte-vs-subquery-vs-temp-table-snowflake/",
    "SQL CTE vs Subquery vs Temp Table in Snowflake: Readability, Reuse and When Materialising Pays",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/apache-iceberg/",
    "Apache Iceberg Cheat Sheet: The Table Format, Explained",
    "gate-open"
   ],
   [
    "/cheatsheets/trino-sql/",
    "Trino SQL Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/json-to-sql-ddl/",
    "JSON → SQL DDL Generator",
    "now"
   ],
   [
    "/tools/unix-timestamp-converter/",
    "Unix Timestamp Converter",
    "now"
   ],
   [
    "/tools/sql-dialect-translator/",
    "SQL Dialect Translator",
    "now"
   ],
   [
    "/tools/recursive-cte-generator/",
    "Recursive CTE Generator",
    "now"
   ]
  ]
 },
 "sql-in-list-builder": {
  "article": [
   [
    "/articles/sql-null-three-valued-logic-unknown-comparisons/",
    "NULL and Three-Valued Logic in SQL: Why = NULL Never Works",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/databricks/",
    "Databricks SQL & Workflows Cheat Sheet",
    "now"
   ]
  ],
  "deep": [
   [
    "/errors/duckdb-binder-error-referenced-column-not-found/",
    "DuckDB Binder Error: Referenced Column Not Found in FROM Clause: Cause and Fix",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/sql-anti-pattern-linter/",
    "SQL Anti-Pattern Linter",
    "now"
   ],
   [
    "/tools/sql-pivot-generator/",
    "SQL Pivot / Unpivot Generator",
    "now"
   ],
   [
    "/tools/sql-query-explainer/",
    "SQL Query Explainer",
    "now"
   ]
  ]
 },
 "sql-lineage-extractor": {
  "article": [
   [
    "/articles/dbt-column-lineage-browser-select-star-limits/",
    "Building a dbt Column Lineage Browser in the Browser: What select * Breaks",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/databricks/",
    "Databricks SQL & Workflows Cheat Sheet",
    "now"
   ]
  ],
  "deep": [
   [
    "/glossary/column-lineage/",
    "Column-Level Lineage Column-level lineage traces how each output column is derived from in",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/pii-scanner/",
    "PII Scanner (CSV/JSON/SQL)",
    "now"
   ],
   [
    "/tools/data-masking-sql-generator/",
    "Data Masking SQL Generator",
    "now"
   ],
   [
    "/tools/openlineage-event-generator/",
    "OpenLineage Event Generator & Validator",
    "now"
   ]
  ]
 },
 "sql-merge-generator": {
  "article": [
   [
    "/articles/snowflake-interview-sql-patterns-window-qualify-merge/",
    "Snowflake Interview SQL Patterns: QUALIFY, Window Functions, MERGE and Semi-Structured Data",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-sql/",
    "Snowflake SQL Cheat Sheet",
    "now"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-upsert-with-on-conflict-in-postgres/",
    "How to Upsert With ON CONFLICT in Postgres",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/scd-type-2-merge-generator/",
    "SCD Type 2 MERGE Generator",
    "now"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator",
    "now"
   ],
   [
    "/tools/date-spine-generator/",
    "Date Spine / Calendar Generator",
    "now"
   ]
  ]
 },
 "sql-pivot-generator": {
  "article": [
   [
    "/articles/snowflake-unique-aggregations-hidden-functions/",
    "Snowflake’s Unique Aggregation Functions You Need to Know",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-sql/",
    "Snowflake SQL Cheat Sheet",
    "now"
   ]
  ],
  "deep": [
   [
    "/how-to/how-to-pivot-and-unpivot-data-in-bigquery/",
    "How to Pivot and Unpivot Data in BigQuery",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/sql-case-when-generator/",
    "CASE WHEN Generator",
    "now"
   ],
   [
    "/tools/sql-formatter/",
    "SQL Formatter",
    "now"
   ],
   [
    "/tools/sql-playground/",
    "SQL Playground",
    "now"
   ]
  ]
 },
 "sql-playground": {
  "article": [
   [
    "/articles/snowflake-interview-sql-patterns-window-qualify-merge/",
    "Snowflake Interview SQL Patterns: QUALIFY, Window Functions, MERGE and Semi-Structured Data",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/duckdb-for-data-engineers/",
    "DuckDB for Data Engineers: Local Analytics Superpowers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/duckdb-window-functions-reference/",
    "DuckDB Window Functions: QUALIFY and Frames",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/snowflake-query-cost-estimator/",
    "Query Cost Estimator",
    "now"
   ],
   [
    "/tools/sql-in-list-builder/",
    "SQL IN-List Builder",
    "now"
   ],
   [
    "/tools/window-function-builder/",
    "Window Function Builder",
    "now"
   ]
  ]
 },
 "sql-query-explainer": {
  "article": [
   [
    "/articles/sql-cte-vs-subquery-vs-temp-table-snowflake/",
    "SQL CTE vs Subquery vs Temp Table in Snowflake: Readability, Reuse and When Materialising Pays",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-performance-deep-dive-interview/",
    "Snowflake Query Tuning — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/sql-pivot-generator/",
    "SQL Pivot / Unpivot Generator",
    "now"
   ],
   [
    "/tools/sql-dialect-translator/",
    "SQL Dialect Translator",
    "now"
   ],
   [
    "/tools/sql-in-list-builder/",
    "SQL IN-List Builder",
    "now"
   ]
  ]
 },
 "sql-to-pandas-polars-pyspark-converter": {
  "article": [
   [
    "/articles/pandas-vs-polars-vs-duckdb-data-engineering-python/",
    "Pandas vs Polars vs DuckDB for Data Engineering: Choosing the Local Engine",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/pandas-polars-for-data-engineers/",
    "pandas & Polars for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/polars-vs-spark/",
    "Polars vs Apache Spark Polars is a blazing-fast single-node DataFrame library that replace",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/sql-playground/",
    "SQL Playground",
    "now"
   ],
   [
    "/tools/spark-executor-sizing-calculator/",
    "Spark Executor Sizing Calculator",
    "now"
   ],
   [
    "/tools/pandas-to-sql-ddl-generator/",
    "pandas DataFrame to SQL DDL Generator",
    "now"
   ]
  ]
 },
 "star-schema-generator": {
  "article": [
   [
    "/articles/dimensional-modeling-kimball-fact-dimension-bus-matrix/",
    "Dimensional Modeling with Kimball: Fact, Dimension, Bus Matrix in Practice",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-modeling/",
    "Data Modeling Cheat Sheet — Dimensional, SCD, Data Vault",
    "now"
   ]
  ],
  "deep": [
   [
    "/glossary/star-schema/",
    "Star Schema A data warehouse modeling technique that organizes data into a central fact ta",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/partitioning-clustering-ddl-generator/",
    "Partitioning / Clustering DDL Generator",
    "now"
   ],
   [
    "/tools/erd-generator/",
    "ERD Generator from DDL",
    "now"
   ],
   [
    "/tools/ddl-dialect-converter/",
    "DDL Dialect Converter",
    "now"
   ]
  ]
 },
 "storage-lifecycle-savings-calculator": {
  "article": [
   [
    "/articles/s3-data-lake-partitioning-layout-file-sizing/",
    "S3 Data Lake Partitioning and File Sizing: Layout Decisions That Decide Query Cost",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/snowflake-cost-optimization-interview/",
    "Snowflake Cost Optimization — Expert Interview Questions",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/cloud-egress-cost-calculator/",
    "Cloud Egress & Cross-Region Transfer Calculator",
    "now"
   ],
   [
    "/tools/parquet-storage-estimator/",
    "Parquet Storage Size Estimator",
    "now"
   ],
   [
    "/tools/s3-storage-cost-calculator/",
    "S3 Storage Cost Calculator",
    "now"
   ]
  ]
 },
 "streaming-window-watermark-calculator": {
  "article": [
   [
    "/articles/cdc-snapshot-to-binlog-handoff-watermark-architecture/",
    "Lock-Free CDC Snapshot-to-Binlog Handoff: Architecture & Python Guide",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/sql-window-functions/",
    "SQL Window Functions Cheat Sheet",
    "now"
   ]
  ],
  "deep": [
   [
    "/glossary/watermark/",
    "Watermark A watermark is a streaming system's estimate of event-time progress, declaring t",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/kafka-consumer-lag-calculator/",
    "Kafka Consumer Lag & Catch-Up Calculator",
    "now"
   ],
   [
    "/tools/pyspark-snippet-generator/",
    "PySpark Snippet Generator",
    "now"
   ],
   [
    "/tools/spark-skew-shuffle-estimator/",
    "Spark Skew & Shuffle Estimator",
    "now"
   ]
  ]
 },
 "surrogate-hash-key-generator": {
  "article": [
   [
    "/articles/star-schema-vs-snowflake-schema-comparison/",
    "Star Schema vs Snowflake Schema:Key Differences & Use Cases",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/surrogate-key/",
    "Surrogate Key A surrogate key is a system-generated identifier, usually an integer or hash",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/star-schema-generator/",
    "Star Schema Generator",
    "now"
   ],
   [
    "/tools/naming-convention-linter/",
    "Naming Convention Linter & Converter",
    "now"
   ],
   [
    "/tools/scd-type-2-merge-generator/",
    "SCD Type 2 MERGE Generator",
    "now"
   ]
  ]
 },
 "synthetic-test-data-generator": {
  "article": [
   [
    "/articles/dbt-snapshot-scd2-failure-modes-diagnosis-recovery/",
    "dbt Snapshot SCD2 Failure Modes: Diagnose Corrupt History Before You Repair It",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/data-modeling/",
    "Data Modeling Cheat Sheet — Dimensional, SCD, Data Vault",
    "now"
   ]
  ],
  "deep": [
   [
    "/glossary/dbt-snapshots/",
    "dbt Snapshots dbt's built-in mechanism for capturing slowly changing dimension history, tr",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/uuid-ulid-generator/",
    "UUID / ULID Generator",
    "now"
   ],
   [
    "/tools/api-ingestion-code-generator/",
    "API Ingestion Code Generator",
    "now"
   ],
   [
    "/tools/pii-scanner/",
    "PII Scanner (CSV/JSON/SQL)",
    "now"
   ]
  ]
 },
 "unix-timestamp-converter": {
  "article": [
   [
    "/articles/point-in-time-correctness-feature-leakage-ml-data-engineering/",
    "Point-in-Time Correctness: How Feature Leakage Quietly Ruins ML Models",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/regex-for-data-engineers/",
    "Regex Cheat Sheet for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/reference/duckdb-date-time-functions-reference/",
    "DuckDB Date and Time Functions Reference: date_trunc, strftime, intervals and epoch",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/date-format-code-converter/",
    "Date Format Code Converter",
    "now"
   ],
   [
    "/tools/regex-tester/",
    "Regex Tester",
    "now"
   ],
   [
    "/tools/jwt-base64-decoder/",
    "JWT and Base64 Decoder",
    "now"
   ]
  ]
 },
 "uuid-ulid-generator": {
  "article": [
   [
    "/articles/star-schema-vs-snowflake-schema-comparison/",
    "Star Schema vs Snowflake Schema:Key Differences & Use Cases",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/regex-for-data-engineers/",
    "Regex Cheat Sheet for Data Engineers",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/glossary/surrogate-key/",
    "Surrogate Key A surrogate key is a system-generated identifier, usually an integer or hash",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/synthetic-test-data-generator/",
    "Synthetic Test Data Generator",
    "now"
   ],
   [
    "/tools/file-checksum-verifier/",
    "File Checksum Verifier",
    "now"
   ],
   [
    "/tools/unix-timestamp-converter/",
    "Unix Timestamp Converter",
    "now"
   ]
  ]
 },
 "warehouse-cost-estimator": {
  "article": [
   [
    "/articles/databricks-vs-snowflake-warehouse-lakehouse-cost-decision/",
    "Databricks vs Snowflake: Warehouse, Lakehouse and Cost Decision",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/redshift-for-data-engineers/",
    "Amazon Redshift Cheat Sheet",
    "gate-open"
   ]
  ],
  "deep": [],
  "related": [
   [
    "/tools/redshift-cost-calculator/",
    "Amazon Redshift Cost Calculator",
    "now"
   ],
   [
    "/tools/cloud-data-warehouse-cost-comparison/",
    "Cloud Warehouse Cost Comparison",
    "now"
   ],
   [
    "/tools/bigquery-cost-calculator/",
    "BigQuery Cost Calculator",
    "now"
   ]
  ]
 },
 "window-function-builder": {
  "article": [
   [
    "/articles/snowflake-interview-sql-patterns-window-qualify-merge/",
    "Snowflake Interview SQL Patterns: QUALIFY, Window Functions, MERGE and Semi-Structured Data",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/sql-window-functions/",
    "SQL Window Functions Cheat Sheet",
    "now"
   ]
  ],
  "deep": [
   [
    "/reference/snowflake-window-functions-reference/",
    "Snowflake Window Functions Reference: ROW_NUMBER, RANK, LAG, LEAD and QUALIFY",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/dedupe-key-analyser/",
    "Dedupe Key Analyser",
    "now"
   ],
   [
    "/tools/join-visualiser/",
    "JOIN Visualiser & Type Picker",
    "now"
   ],
   [
    "/tools/date-spine-generator/",
    "Date Spine / Calendar Generator",
    "now"
   ]
  ]
 },
 "yaml-validator-converter": {
  "article": [
   [
    "/articles/dbt-state-snowflake-configuration/",
    "How to setup DBT state in Your Snowflake project (step-by-step Config Guide)",
    "now"
   ]
  ],
  "cheatsheet": [
   [
    "/cheatsheets/file-formats-parquet-avro/",
    "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
    "gate-open"
   ]
  ],
  "deep": [
   [
    "/compare/kestra-vs-airflow/",
    "Kestra vs Apache Airflow Kestra is the declarative, YAML-first orchestrator that feels mod",
    "gate-open"
   ]
  ],
  "related": [
   [
    "/tools/dbt-schema-generator/",
    "dbt Schema.yml Generator",
    "now"
   ],
   [
    "/tools/json-schema-inference-validator/",
    "JSON Schema Inference & Validator",
    "now"
   ],
   [
    "/tools/json-flattener/",
    "JSON Flattener + FLATTEN SQL",
    "now"
   ]
  ]
 }
};

const EMPTY = { related: [], cheatsheet: [], article: [], deep: [] };

/** Visible cross-links for one tool page, grouped for rendering. */
export function toolCrossLinks(slug) {
  const rec = TOOL_CROSS_LINKS[slug] || EMPTY;
  return {
    related: visibleCrossLinks(rec.related),
    cheatsheet: visibleCrossLinks(rec.cheatsheet),
    article: visibleCrossLinks(rec.article),
    deep: visibleCrossLinks(rec.deep),
  };
}
