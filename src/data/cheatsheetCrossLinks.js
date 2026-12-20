// GENERATED from the 20 Dec 2026 internal-linking audit map
// (tools-cheatsheets.json, 1,122 proposals). Do not hand-edit entries;
// regenerate with the audit map. Each entry is [href, anchor, phase]
// where phase is 'now' or 'gate-open' — see src/lib/crossLinks.js for
// how phase + the AdSense gate decide what renders. Shipping the full
// map changes no robots meta and no sitemap entry.
import { visibleCrossLinks } from '../lib/crossLinks.js';

export const CHEATSHEET_CROSS_LINKS = {
 "airflow-best-practices": {
  "article": [],
  "tools": [
   [
    "/tools/sql-anti-pattern-linter/",
    "SQL Anti-Pattern Linter — try it in the browser",
    "gate-open",
    "Slow or silently wrong? Flag it"
   ],
   [
    "/tools/data-quality-rule-sql-generator/",
    "Data Quality Rule to SQL Generator — try it in the browser",
    "gate-open",
    "Failing-rows SQL + dbt/Soda export"
   ],
   [
    "/tools/sodacl-checks-generator/",
    "SodaCL Checks Generator — try it in the browser",
    "gate-open",
    "Freshness, schema, row-count YAML"
   ]
  ]
 },
 "airflow-essentials": {
  "article": [],
  "tools": [
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator — try it in the browser",
    "gate-open",
    "TaskFlow + classic, Airflow 2.x / 3.x"
   ],
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder — try it in the browser",
    "gate-open",
    "Visual cron + next-run preview"
   ],
   [
    "/tools/airflow-backfill-planner/",
    "Airflow Backfill Planner — try it in the browser",
    "gate-open",
    "Run count, wall-clock and CLI before you backfill"
   ]
  ]
 },
 "airflow-interview-questions": {
  "article": [],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator — try it in the browser",
    "gate-open",
    "schema.yml generic + singular SQL tests"
   ]
  ]
 },
 "airflow-operators": {
  "article": [],
  "tools": [
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator — try it in the browser",
    "gate-open",
    "TaskFlow + classic, Airflow 2.x / 3.x"
   ],
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder — try it in the browser",
    "gate-open",
    "Visual cron + next-run preview"
   ],
   [
    "/tools/airflow-backfill-planner/",
    "Airflow Backfill Planner — try it in the browser",
    "gate-open",
    "Run count, wall-clock and CLI before you backfill"
   ]
  ]
 },
 "apache-flink-streaming": {
  "article": [],
  "tools": [
   [
    "/tools/streaming-window-watermark-calculator/",
    "Streaming Window & Watermark Calculator — try it in the browser",
    "gate-open",
    "Assignment, firing, late-data cutoff"
   ],
   [
    "/tools/star-schema-generator/",
    "Star Schema Generator — try it in the browser",
    "gate-open",
    "Grain-first fact/dim DDL + dbt YAML"
   ],
   [
    "/tools/erd-generator/",
    "ERD Generator from DDL — try it in the browser",
    "gate-open",
    "CREATE TABLE → diagram + Mermaid/DBML"
   ]
  ]
 },
 "apache-hudi": {
  "article": [
   [
    "/articles/delta-lake-vs-iceberg-vs-hudi-table-format-choice/",
    "Delta Lake vs Apache Iceberg vs Apache Hudi: Choosing an Open Table Format",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/star-schema-generator/",
    "Star Schema Generator — try it in the browser",
    "gate-open",
    "Grain-first fact/dim DDL + dbt YAML"
   ],
   [
    "/tools/erd-generator/",
    "ERD Generator from DDL — try it in the browser",
    "gate-open",
    "CREATE TABLE → diagram + Mermaid/DBML"
   ],
   [
    "/tools/snowflake-warehouse-sizing/",
    "Warehouse Sizing Estimator — try it in the browser",
    "gate-open",
    "Pick XS → 6XL by workload"
   ]
  ]
 },
 "apache-iceberg": {
  "article": [],
  "tools": [
   [
    "/tools/date-format-code-converter/",
    "Date Format Code Converter — try it in the browser",
    "gate-open",
    "strftime ↔ Snowflake ↔ BigQuery ↔ Postgres, live example"
   ],
   [
    "/tools/iceberg-delta-metadata-inspector/",
    "Iceberg / Delta Metadata Inspector — try it in the browser",
    "gate-open",
    "Snapshots, schema evolution, partition spec"
   ],
   [
    "/tools/dynamic-table-generator/",
    "Dynamic Table DDL + Target-Lag Estimator — try it in the browser",
    "gate-open",
    "TARGET_LAG priced, not guessed"
   ]
  ]
 },
 "apache-nifi": {
  "article": [
   [
    "/articles/snowflake-dbt-projects-airflow-orchestration/",
    "Orchestrating Snowflake dbt Projects with Airflow: An End-to-End Pipeline",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator — try it in the browser",
    "gate-open",
    "TaskFlow + classic, Airflow 2.x / 3.x"
   ],
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder — try it in the browser",
    "gate-open",
    "Visual cron + next-run preview"
   ],
   [
    "/tools/airflow-backfill-planner/",
    "Airflow Backfill Planner — try it in the browser",
    "gate-open",
    "Run count, wall-clock and CLI before you backfill"
   ]
  ]
 },
 "apache-paimon": {
  "article": [
   [
    "/articles/bigquery-vs-snowflake-cost-architecture-analytics-workloads/",
    "BigQuery vs Snowflake: Cost Architecture for Analytics Workloads",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/star-schema-generator/",
    "Star Schema Generator — try it in the browser",
    "gate-open",
    "Grain-first fact/dim DDL + dbt YAML"
   ],
   [
    "/tools/erd-generator/",
    "ERD Generator from DDL — try it in the browser",
    "gate-open",
    "CREATE TABLE → diagram + Mermaid/DBML"
   ],
   [
    "/tools/snowflake-warehouse-sizing/",
    "Warehouse Sizing Estimator — try it in the browser",
    "gate-open",
    "Pick XS → 6XL by workload"
   ]
  ]
 },
 "aws-for-data-engineers": {
  "article": [
   [
    "/articles/aws-data-pipeline-cost-optimization-strategies/",
    "AWS Data Pipeline Cost Optimization Strategies",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/cloud-data-warehouse-cost-comparison/",
    "Cloud Warehouse Cost Comparison — try it in the browser",
    "now",
    "Snowflake vs BigQuery vs Databricks"
   ],
   [
    "/tools/cloud-egress-cost-calculator/",
    "Cloud Egress & Cross-Region Transfer Calculator — try it in the browser",
    "gate-open",
    "Replicate, federate, or pay transfer"
   ],
   [
    "/tools/dbt-cloud-cost-calculator/",
    "dbt Cloud Cost Calculator — try it in the browser",
    "gate-open",
    "Seat + run-based pricing"
   ]
  ]
 },
 "azure-for-data-engineers": {
  "article": [
   [
    "/articles/build-data-lakehouse-on-azure/",
    "Azure Data Lakehouse: ADLS Gen2 and Databricks Build Guide",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/azure-fabric-capacity-calculator/",
    "Azure Fabric / Synapse Capacity Calculator — try it in the browser",
    "gate-open",
    "CU cost and pause savings"
   ],
   [
    "/tools/cloud-data-warehouse-cost-comparison/",
    "Cloud Warehouse Cost Comparison — try it in the browser",
    "now",
    "Snowflake vs BigQuery vs Databricks"
   ],
   [
    "/tools/cloud-egress-cost-calculator/",
    "Cloud Egress & Cross-Region Transfer Calculator — try it in the browser",
    "gate-open",
    "Replicate, federate, or pay transfer"
   ]
  ]
 },
 "bigquery-for-data-engineers": {
  "article": [],
  "tools": [
   [
    "/tools/partitioning-clustering-ddl-generator/",
    "Partitioning / Clustering DDL Generator — try it in the browser",
    "gate-open",
    "Platform DDL + anti-pattern warnings"
   ],
   [
    "/tools/cloud-data-warehouse-cost-comparison/",
    "Cloud Warehouse Cost Comparison — try it in the browser",
    "now",
    "Snowflake vs BigQuery vs Databricks"
   ],
   [
    "/tools/cloud-egress-cost-calculator/",
    "Cloud Egress & Cross-Region Transfer Calculator — try it in the browser",
    "gate-open",
    "Replicate, federate, or pay transfer"
   ]
  ]
 },
 "bigquery-ml": {
  "article": [],
  "tools": [
   [
    "/tools/cloud-data-warehouse-cost-comparison/",
    "Cloud Warehouse Cost Comparison — try it in the browser",
    "now",
    "Snowflake vs BigQuery vs Databricks"
   ],
   [
    "/tools/cloud-egress-cost-calculator/",
    "Cloud Egress & Cross-Region Transfer Calculator — try it in the browser",
    "gate-open",
    "Replicate, federate, or pay transfer"
   ],
   [
    "/tools/dbt-cloud-cost-calculator/",
    "dbt Cloud Cost Calculator — try it in the browser",
    "gate-open",
    "Seat + run-based pricing"
   ]
  ]
 },
 "cdc-debezium": {
  "article": [],
  "tools": [
   [
    "/tools/debezium-cdc-config-generator/",
    "Debezium CDC Config Generator — try it in the browser",
    "gate-open",
    "Snapshot mode, unwrap, prerequisites"
   ],
   [
    "/tools/star-schema-generator/",
    "Star Schema Generator — try it in the browser",
    "gate-open",
    "Grain-first fact/dim DDL + dbt YAML"
   ],
   [
    "/tools/erd-generator/",
    "ERD Generator from DDL — try it in the browser",
    "gate-open",
    "CREATE TABLE → diagram + Mermaid/DBML"
   ]
  ]
 },
 "clickhouse-for-data-engineers": {
  "article": [
   [
    "/articles/ai-generated-sql-review-workflow-data-teams/",
    "Reviewing AI-Generated SQL: A Workflow Data Teams Can Actually Run",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/sql-formatter/",
    "SQL Formatter — try it in the browser",
    "gate-open",
    "Beautify + standardize SQL"
   ],
   [
    "/tools/window-function-builder/",
    "Window Function Builder — try it in the browser",
    "gate-open",
    "ROW_NUMBER/RANK/LAG with result rows"
   ]
  ]
 },
 "dagster-essentials": {
  "article": [
   [
    "/articles/snowflake-dbt-projects-airflow-orchestration/",
    "Orchestrating Snowflake dbt Projects with Airflow: An End-to-End Pipeline",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator — try it in the browser",
    "gate-open",
    "TaskFlow + classic, Airflow 2.x / 3.x"
   ],
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder — try it in the browser",
    "gate-open",
    "Visual cron + next-run preview"
   ],
   [
    "/tools/airflow-backfill-planner/",
    "Airflow Backfill Planner — try it in the browser",
    "gate-open",
    "Run count, wall-clock and CLI before you backfill"
   ]
  ]
 },
 "data-contracts": {
  "article": [],
  "tools": [
   [
    "/tools/sql-anti-pattern-linter/",
    "SQL Anti-Pattern Linter — try it in the browser",
    "gate-open",
    "Slow or silently wrong? Flag it"
   ],
   [
    "/tools/data-quality-rule-sql-generator/",
    "Data Quality Rule to SQL Generator — try it in the browser",
    "gate-open",
    "Failing-rows SQL + dbt/Soda export"
   ],
   [
    "/tools/sodacl-checks-generator/",
    "SodaCL Checks Generator — try it in the browser",
    "gate-open",
    "Freshness, schema, row-count YAML"
   ]
  ]
 },
 "data-engineering-interview-questions": {
  "article": [
   [
    "/articles/snowflake-interview-questions-answers-2026/",
    "Snowflake Interview Questions and Answers 2026",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator — try it in the browser",
    "gate-open",
    "schema.yml generic + singular SQL tests"
   ]
  ]
 },
 "data-modeling": {
  "article": [],
  "tools": [
   [
    "/tools/scd-type-2-merge-generator/",
    "SCD Type 2 MERGE Generator — try it in the browser",
    "gate-open",
    "Expire-then-insert dimension history"
   ],
   [
    "/tools/dbt-snapshot-scd2-generator/",
    "dbt Snapshot (SCD2) Generator — try it in the browser",
    "gate-open",
    "SCD Type 2 history, timestamp or check"
   ],
   [
    "/tools/star-schema-generator/",
    "Star Schema Generator — try it in the browser",
    "gate-open",
    "Grain-first fact/dim DDL + dbt YAML"
   ]
  ]
 },
 "data-quality-testing": {
  "article": [],
  "tools": [
   [
    "/tools/great-expectations-suite-generator/",
    "Great Expectations Suite Generator — try it in the browser",
    "gate-open",
    "Suite JSON + checkpoint + SodaCL"
   ],
   [
    "/tools/sodacl-checks-generator/",
    "SodaCL Checks Generator — try it in the browser",
    "gate-open",
    "Freshness, schema, row-count YAML"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator — try it in the browser",
    "gate-open",
    "schema.yml generic + singular SQL tests"
   ]
  ]
 },
 "databricks": {
  "article": [
   [
    "/articles/governing-ai-agents-snowflake-coco-mcp-security/",
    "Governing AI Agents: Securing Snowflake CoCo and MCP Workflows in Production",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/cloud-data-warehouse-cost-comparison/",
    "Cloud Warehouse Cost Comparison — try it in the browser",
    "now",
    "Snowflake vs BigQuery vs Databricks"
   ],
   [
    "/tools/cloud-egress-cost-calculator/",
    "Cloud Egress & Cross-Region Transfer Calculator — try it in the browser",
    "gate-open",
    "Replicate, federate, or pay transfer"
   ],
   [
    "/tools/dbt-cloud-cost-calculator/",
    "dbt Cloud Cost Calculator — try it in the browser",
    "gate-open",
    "Seat + run-based pricing"
   ]
  ]
 },
 "dbt-best-practices": {
  "article": [],
  "tools": [
   [
    "/tools/sql-anti-pattern-linter/",
    "SQL Anti-Pattern Linter — try it in the browser",
    "gate-open",
    "Slow or silently wrong? Flag it"
   ],
   [
    "/tools/data-quality-rule-sql-generator/",
    "Data Quality Rule to SQL Generator — try it in the browser",
    "gate-open",
    "Failing-rows SQL + dbt/Soda export"
   ],
   [
    "/tools/sodacl-checks-generator/",
    "SodaCL Checks Generator — try it in the browser",
    "gate-open",
    "Freshness, schema, row-count YAML"
   ]
  ]
 },
 "dbt-commands": {
  "article": [],
  "tools": [
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator — try it in the browser",
    "gate-open",
    "TaskFlow + classic, Airflow 2.x / 3.x"
   ],
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder — try it in the browser",
    "gate-open",
    "Visual cron + next-run preview"
   ],
   [
    "/tools/airflow-backfill-planner/",
    "Airflow Backfill Planner — try it in the browser",
    "gate-open",
    "Run count, wall-clock and CLI before you backfill"
   ]
  ]
 },
 "dbt-interview-questions": {
  "article": [],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator — try it in the browser",
    "gate-open",
    "schema.yml generic + singular SQL tests"
   ]
  ]
 },
 "dbt-macros": {
  "article": [],
  "tools": [
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator — try it in the browser",
    "gate-open",
    "TaskFlow + classic, Airflow 2.x / 3.x"
   ],
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder — try it in the browser",
    "gate-open",
    "Visual cron + next-run preview"
   ],
   [
    "/tools/airflow-backfill-planner/",
    "Airflow Backfill Planner — try it in the browser",
    "gate-open",
    "Run count, wall-clock and CLI before you backfill"
   ]
  ]
 },
 "dbt-tests": {
  "article": [],
  "tools": [
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator — try it in the browser",
    "gate-open",
    "schema.yml generic + singular SQL tests"
   ],
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator — try it in the browser",
    "gate-open",
    "TaskFlow + classic, Airflow 2.x / 3.x"
   ],
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder — try it in the browser",
    "gate-open",
    "Visual cron + next-run preview"
   ]
  ]
 },
 "delta-lake": {
  "article": [
   [
    "/articles/delta-lake-vs-iceberg-vs-hudi-table-format-choice/",
    "Delta Lake vs Apache Iceberg vs Apache Hudi: Choosing an Open Table Format",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/grok-log-pattern-builder/",
    "Grok / Log Pattern Builder — try it in the browser",
    "gate-open",
    "Log line in, Grok + regex + SQL out"
   ],
   [
    "/tools/iceberg-delta-metadata-inspector/",
    "Iceberg / Delta Metadata Inspector — try it in the browser",
    "gate-open",
    "Snapshots, schema evolution, partition spec"
   ],
   [
    "/tools/star-schema-generator/",
    "Star Schema Generator — try it in the browser",
    "gate-open",
    "Grain-first fact/dim DDL + dbt YAML"
   ]
  ]
 },
 "delta-lake-commands": {
  "article": [],
  "tools": [
   [
    "/tools/dbt-selection-syntax-builder/",
    "dbt Selection Syntax Builder — try it in the browser",
    "gate-open",
    "--select with graph operators, read back in English"
   ],
   [
    "/tools/iceberg-delta-metadata-inspector/",
    "Iceberg / Delta Metadata Inspector — try it in the browser",
    "gate-open",
    "Snapshots, schema evolution, partition spec"
   ],
   [
    "/tools/scd-type-2-merge-generator/",
    "SCD Type 2 MERGE Generator — try it in the browser",
    "gate-open",
    "Expire-then-insert dimension history"
   ]
  ]
 },
 "docker-for-data-engineers": {
  "article": [
   [
    "/articles/101-data-engineering-concepts-production-edition/",
    "101 Data Engineering Concepts, Production Edition: A Learning Path Through 1,014 Guides",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/kubernetes-pod-operator-calculator/",
    "KubernetesPodOperator Resource Calculator — try it in the browser",
    "gate-open",
    "Requests, limits, pods per node, snippet"
   ],
   [
    "/tools/yaml-validator-converter/",
    "YAML Validator & Config Converter — try it in the browser",
    "gate-open",
    "Tabs, duplicate keys, anchors — resolved"
   ],
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder — try it in the browser",
    "gate-open",
    "Visual cron + next-run preview"
   ]
  ]
 },
 "duckdb-for-data-engineers": {
  "article": [],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/sql-formatter/",
    "SQL Formatter — try it in the browser",
    "gate-open",
    "Beautify + standardize SQL"
   ],
   [
    "/tools/window-function-builder/",
    "Window Function Builder — try it in the browser",
    "gate-open",
    "ROW_NUMBER/RANK/LAG with result rows"
   ]
  ]
 },
 "file-formats-parquet-avro": {
  "article": [],
  "tools": [
   [
    "/tools/json-parquet-avro-converter/",
    "JSON / Parquet / Avro Converter — try it in the browser",
    "gate-open",
    "Convert between data formats"
   ],
   [
    "/tools/avro-schema-compatibility-checker/",
    "Avro Schema Compatibility Checker — try it in the browser",
    "gate-open",
    "Old vs new schema → BACKWARD / FORWARD / FULL verdict"
   ],
   [
    "/tools/csv-json-data-profiler/",
    "CSV/JSON Data Profiler — try it in the browser",
    "gate-open",
    "Nulls, distinct, types — no upload"
   ]
  ]
 },
 "git-for-data-engineers": {
  "article": [],
  "tools": [
   [
    "/tools/sql-anti-pattern-linter/",
    "SQL Anti-Pattern Linter — try it in the browser",
    "gate-open",
    "Slow or silently wrong? Flag it"
   ],
   [
    "/tools/data-quality-rule-sql-generator/",
    "Data Quality Rule to SQL Generator — try it in the browser",
    "gate-open",
    "Failing-rows SQL + dbt/Soda export"
   ],
   [
    "/tools/sodacl-checks-generator/",
    "SodaCL Checks Generator — try it in the browser",
    "gate-open",
    "Freshness, schema, row-count YAML"
   ]
  ]
 },
 "great-expectations": {
  "article": [],
  "tools": [
   [
    "/tools/great-expectations-suite-generator/",
    "Great Expectations Suite Generator — try it in the browser",
    "gate-open",
    "Suite JSON + checkpoint + SodaCL"
   ],
   [
    "/tools/sql-anti-pattern-linter/",
    "SQL Anti-Pattern Linter — try it in the browser",
    "gate-open",
    "Slow or silently wrong? Flag it"
   ],
   [
    "/tools/data-quality-rule-sql-generator/",
    "Data Quality Rule to SQL Generator — try it in the browser",
    "gate-open",
    "Failing-rows SQL + dbt/Soda export"
   ]
  ]
 },
 "iceberg-table-maintenance": {
  "article": [],
  "tools": [
   [
    "/tools/iceberg-delta-metadata-inspector/",
    "Iceberg / Delta Metadata Inspector — try it in the browser",
    "gate-open",
    "Snapshots, schema evolution, partition spec"
   ],
   [
    "/tools/dynamic-table-generator/",
    "Dynamic Table DDL + Target-Lag Estimator — try it in the browser",
    "gate-open",
    "TARGET_LAG priced, not guessed"
   ],
   [
    "/tools/star-schema-generator/",
    "Star Schema Generator — try it in the browser",
    "gate-open",
    "Grain-first fact/dim DDL + dbt YAML"
   ]
  ]
 },
 "kafka-commands": {
  "article": [
   [
    "/articles/bigquery-vs-snowflake-cost-architecture-analytics-workloads/",
    "BigQuery vs Snowflake: Cost Architecture for Analytics Workloads",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/kafka-connect-config-generator/",
    "Kafka Connect Config Generator — try it in the browser",
    "gate-open",
    "JDBC, S3, Elasticsearch + SMTs + DLQ"
   ],
   [
    "/tools/kafka-consumer-lag-calculator/",
    "Kafka Consumer Lag & Catch-Up Calculator — try it in the browser",
    "gate-open",
    "Lag, drain rate, partition ceiling"
   ],
   [
    "/tools/kafka-partition-calculator/",
    "Kafka Partition Calculator — try it in the browser",
    "gate-open",
    "Partitions and retention disk"
   ]
  ]
 },
 "kafka-for-data-engineers": {
  "article": [
   [
    "/articles/bigquery-vs-snowflake-cost-architecture-analytics-workloads/",
    "BigQuery vs Snowflake: Cost Architecture for Analytics Workloads",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/kafka-connect-config-generator/",
    "Kafka Connect Config Generator — try it in the browser",
    "gate-open",
    "JDBC, S3, Elasticsearch + SMTs + DLQ"
   ],
   [
    "/tools/kafka-consumer-lag-calculator/",
    "Kafka Consumer Lag & Catch-Up Calculator — try it in the browser",
    "gate-open",
    "Lag, drain rate, partition ceiling"
   ],
   [
    "/tools/kafka-partition-calculator/",
    "Kafka Partition Calculator — try it in the browser",
    "gate-open",
    "Partitions and retention disk"
   ]
  ]
 },
 "kubernetes-for-data-engineers": {
  "article": [
   [
    "/articles/compute-storage-separation-cloud-warehouse-architecture-cost/",
    "Compute-Storage Separation in Cloud Warehouses: Architecture and Cost, Without the Hype",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/kubernetes-pod-operator-calculator/",
    "KubernetesPodOperator Resource Calculator — try it in the browser",
    "gate-open",
    "Requests, limits, pods per node, snippet"
   ],
   [
    "/tools/cloud-data-warehouse-cost-comparison/",
    "Cloud Warehouse Cost Comparison — try it in the browser",
    "now",
    "Snowflake vs BigQuery vs Databricks"
   ],
   [
    "/tools/cloud-egress-cost-calculator/",
    "Cloud Egress & Cross-Region Transfer Calculator — try it in the browser",
    "gate-open",
    "Replicate, federate, or pay transfer"
   ]
  ]
 },
 "linux-shell-for-data-engineers": {
  "article": [
   [
    "/articles/101-data-engineering-concepts-production-edition/",
    "101 Data Engineering Concepts, Production Edition: A Learning Path Through 1,014 Guides",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/regex-tester/",
    "Regex Tester — try it in the browser",
    "gate-open",
    "Logs, timestamps, S3 paths"
   ],
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder — try it in the browser",
    "gate-open",
    "Visual cron + next-run preview"
   ],
   [
    "/tools/file-checksum-verifier/",
    "File Checksum Verifier — try it in the browser",
    "gate-open",
    "Hash locally, verify the whole drop"
   ]
  ]
 },
 "openlineage": {
  "article": [],
  "tools": [
   [
    "/tools/openlineage-event-generator/",
    "OpenLineage Event Generator & Validator — try it in the browser",
    "gate-open",
    "Valid RunEvent JSON, facets included"
   ],
   [
    "/tools/star-schema-generator/",
    "Star Schema Generator — try it in the browser",
    "gate-open",
    "Grain-first fact/dim DDL + dbt YAML"
   ],
   [
    "/tools/erd-generator/",
    "ERD Generator from DDL — try it in the browser",
    "gate-open",
    "CREATE TABLE → diagram + Mermaid/DBML"
   ]
  ]
 },
 "pandas-polars-for-data-engineers": {
  "article": [],
  "tools": [
   [
    "/tools/sql-to-pandas-polars-pyspark-converter/",
    "SQL to pandas / Polars / PySpark Converter — try it in the browser",
    "gate-open",
    "Eight SQL patterns, three DataFrame engines"
   ],
   [
    "/tools/pandas-to-sql-ddl-generator/",
    "pandas DataFrame to SQL DDL Generator — try it in the browser",
    "gate-open",
    "df.dtypes in, CREATE TABLE out"
   ],
   [
    "/tools/api-ingestion-code-generator/",
    "API Ingestion Code Generator — try it in the browser",
    "gate-open",
    "Python requests pipeline, production-shaped"
   ]
  ]
 },
 "postgres-for-data-engineers": {
  "article": [
   [
    "/articles/debezium-cdc-postgres-to-snowflake-kafka-connect/",
    "Debezium CDC from Postgres to Snowflake: Snapshot, WAL Streaming, Deletes and Replay",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/sql-formatter/",
    "SQL Formatter — try it in the browser",
    "gate-open",
    "Beautify + standardize SQL"
   ],
   [
    "/tools/window-function-builder/",
    "Window Function Builder — try it in the browser",
    "gate-open",
    "ROW_NUMBER/RANK/LAG with result rows"
   ]
  ]
 },
 "prefect-essentials": {
  "article": [],
  "tools": [
   [
    "/tools/airflow-dag-generator/",
    "Airflow DAG Generator — try it in the browser",
    "gate-open",
    "TaskFlow + classic, Airflow 2.x / 3.x"
   ],
   [
    "/tools/cron-expression-builder/",
    "Cron Expression Builder — try it in the browser",
    "gate-open",
    "Visual cron + next-run preview"
   ],
   [
    "/tools/airflow-backfill-planner/",
    "Airflow Backfill Planner — try it in the browser",
    "gate-open",
    "Run count, wall-clock and CLI before you backfill"
   ]
  ]
 },
 "pyspark": {
  "article": [
   [
    "/articles/pyspark-joins-shuffle-skew-broadcast-salt/",
    "PySpark Joins Explained: Shuffle, Skew, Broadcast and Salting",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/sql-to-pandas-polars-pyspark-converter/",
    "SQL to pandas / Polars / PySpark Converter — try it in the browser",
    "gate-open",
    "Eight SQL patterns, three DataFrame engines"
   ],
   [
    "/tools/pyspark-snippet-generator/",
    "PySpark Snippet Generator — try it in the browser",
    "gate-open",
    "Operation picker → PySpark + Spark SQL equivalent"
   ],
   [
    "/tools/spark-executor-sizing-calculator/",
    "Spark Executor Sizing Calculator — try it in the browser",
    "gate-open",
    "Cores, memory, shuffle partitions"
   ]
  ]
 },
 "python-api-ingestion": {
  "article": [],
  "tools": [
   [
    "/tools/api-ingestion-code-generator/",
    "API Ingestion Code Generator — try it in the browser",
    "gate-open",
    "Python requests pipeline, production-shaped"
   ],
   [
    "/tools/api-response-profiler/",
    "API Response Profiler — try it in the browser",
    "gate-open",
    "Pagination shape + field inventory from one JSON page"
   ],
   [
    "/tools/ingestion-tool-cost-estimator/",
    "Ingestion Tool Cost Estimator — Managed vs DIY — try it in the browser",
    "gate-open",
    "MAR pricing vs engineer hours"
   ]
  ]
 },
 "python-for-data-engineers": {
  "article": [],
  "tools": [
   [
    "/tools/curl-to-python-converter/",
    "curl to Python requests Converter — try it in the browser",
    "gate-open",
    "curl in, requests out, secrets redacted"
   ],
   [
    "/tools/snowpark-dbt-python-model-generator/",
    "Snowpark / dbt Python Model Generator — try it in the browser",
    "gate-open",
    "One operation, Snowpark or dbt Python out"
   ],
   [
    "/tools/api-ingestion-code-generator/",
    "API Ingestion Code Generator — try it in the browser",
    "gate-open",
    "Python requests pipeline, production-shaped"
   ]
  ]
 },
 "redshift-for-data-engineers": {
  "article": [
   [
    "/articles/compute-storage-separation-cloud-warehouse-architecture-cost/",
    "Compute-Storage Separation in Cloud Warehouses: Architecture and Cost, Without the Hype",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/redshift-cost-calculator/",
    "Amazon Redshift Cost Calculator — try it in the browser",
    "gate-open",
    "Serverless RPU + RA3 estimate"
   ],
   [
    "/tools/cloud-data-warehouse-cost-comparison/",
    "Cloud Warehouse Cost Comparison — try it in the browser",
    "now",
    "Snowflake vs BigQuery vs Databricks"
   ],
   [
    "/tools/cloud-egress-cost-calculator/",
    "Cloud Egress & Cross-Region Transfer Calculator — try it in the browser",
    "gate-open",
    "Replicate, federate, or pay transfer"
   ]
  ]
 },
 "regex-for-data-engineers": {
  "article": [],
  "tools": [
   [
    "/tools/grok-log-pattern-builder/",
    "Grok / Log Pattern Builder — try it in the browser",
    "gate-open",
    "Log line in, Grok + regex + SQL out"
   ],
   [
    "/tools/regex-tester/",
    "Regex Tester — try it in the browser",
    "gate-open",
    "Logs, timestamps, S3 paths"
   ],
   [
    "/tools/sql-formatter/",
    "SQL Formatter — try it in the browser",
    "gate-open",
    "Beautify + standardize SQL"
   ]
  ]
 },
 "slowly-changing-dimensions": {
  "article": [],
  "tools": [
   [
    "/tools/dbt-snapshot-scd2-generator/",
    "dbt Snapshot (SCD2) Generator — try it in the browser",
    "gate-open",
    "SCD Type 2 history, timestamp or check"
   ],
   [
    "/tools/scd-type-2-merge-generator/",
    "SCD Type 2 MERGE Generator — try it in the browser",
    "gate-open",
    "Expire-then-insert dimension history"
   ],
   [
    "/tools/star-schema-generator/",
    "Star Schema Generator — try it in the browser",
    "gate-open",
    "Grain-first fact/dim DDL + dbt YAML"
   ]
  ]
 },
 "snowflake-best-practices": {
  "article": [],
  "tools": [
   [
    "/tools/sql-anti-pattern-linter/",
    "SQL Anti-Pattern Linter — try it in the browser",
    "gate-open",
    "Slow or silently wrong? Flag it"
   ],
   [
    "/tools/data-quality-rule-sql-generator/",
    "Data Quality Rule to SQL Generator — try it in the browser",
    "gate-open",
    "Failing-rows SQL + dbt/Soda export"
   ],
   [
    "/tools/sodacl-checks-generator/",
    "SodaCL Checks Generator — try it in the browser",
    "gate-open",
    "Freshness, schema, row-count YAML"
   ]
  ]
 },
 "snowflake-cortex-ai-interview": {
  "article": [],
  "tools": [
   [
    "/tools/snowflake-cortex-ai-cost-calculator/",
    "Snowflake Cortex AI Cost Calculator — try it in the browser",
    "gate-open",
    "Rows × tokens × rate, before finance asks"
   ],
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ]
  ]
 },
 "snowflake-cortex-functions": {
  "article": [],
  "tools": [
   [
    "/tools/snowflake-cortex-ai-cost-calculator/",
    "Snowflake Cortex AI Cost Calculator — try it in the browser",
    "gate-open",
    "Rows × tokens × rate, before finance asks"
   ],
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/sql-formatter/",
    "SQL Formatter — try it in the browser",
    "gate-open",
    "Beautify + standardize SQL"
   ]
  ]
 },
 "snowflake-cost-optimization-interview": {
  "article": [],
  "tools": [
   [
    "/tools/snowflake-cortex-ai-cost-calculator/",
    "Snowflake Cortex AI Cost Calculator — try it in the browser",
    "gate-open",
    "Rows × tokens × rate, before finance asks"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ],
   [
    "/tools/snowflake-credit-cost/",
    "Credit → USD Converter — try it in the browser",
    "gate-open",
    "Instant credit price lookup"
   ]
  ]
 },
 "snowflake-data-sharing-interview": {
  "article": [],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator — try it in the browser",
    "gate-open",
    "schema.yml generic + singular SQL tests"
   ]
  ]
 },
 "snowflake-dynamic-tables-interview": {
  "article": [],
  "tools": [
   [
    "/tools/dynamic-table-generator/",
    "Dynamic Table DDL + Target-Lag Estimator — try it in the browser",
    "gate-open",
    "TARGET_LAG priced, not guessed"
   ],
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ]
  ]
 },
 "snowflake-external-integrations-interview": {
  "article": [
   [
    "/articles/snowflake-cortex-cost-comparison/",
    "Snowflake Cortex Cost 2026: The Definitive Expert’s Guide",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator — try it in the browser",
    "gate-open",
    "schema.yml generic + singular SQL tests"
   ]
  ]
 },
 "snowflake-governance-interview": {
  "article": [
   [
    "/articles/snowflake-dynamic-data-masking-row-access-policies/",
    "Snowflake Dynamic Data Masking & Row Access Policies: A Production Guide",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/data-masking-sql-generator/",
    "Data Masking SQL Generator — try it in the browser",
    "gate-open",
    "Column + strategy → masking SQL + Snowflake policy DDL"
   ],
   [
    "/tools/pii-scanner/",
    "PII Scanner (CSV/JSON/SQL) — try it in the browser",
    "gate-open",
    "Checksum-validated PII detection, in-browser"
   ],
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ]
  ]
 },
 "snowflake-iceberg-tables-interview": {
  "article": [
   [
    "/articles/native-tables-to-dynamic-iceberg-v3-snowflake/",
    "The 2026 Migration Trap: Moving from Native Tables to Dynamic Apache Iceberg v3 in Snowflake",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/iceberg-delta-metadata-inspector/",
    "Iceberg / Delta Metadata Inspector — try it in the browser",
    "gate-open",
    "Snapshots, schema evolution, partition spec"
   ],
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ]
  ]
 },
 "snowflake-interview-questions": {
  "article": [],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator — try it in the browser",
    "gate-open",
    "schema.yml generic + singular SQL tests"
   ]
  ]
 },
 "snowflake-performance-deep-dive-interview": {
  "article": [],
  "tools": [
   [
    "/tools/snowflake-query-cost-estimator/",
    "Query Cost Estimator — try it in the browser",
    "gate-open",
    "Price per query, daily, monthly"
   ],
   [
    "/tools/bi-dashboard-query-cost-calculator/",
    "BI Dashboard Query-Cost Calculator — try it in the browser",
    "gate-open",
    "Cache hit rate vs warehouse bill"
   ],
   [
    "/tools/query-pruning-estimator/",
    "Query Pruning / Partition Estimator — try it in the browser",
    "gate-open",
    "Pruning % → clustering verdict"
   ]
  ]
 },
 "snowflake-replication-failover-interview": {
  "article": [
   [
    "/articles/snowflake-cortex-cost-comparison/",
    "Snowflake Cortex Cost 2026: The Definitive Expert’s Guide",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator — try it in the browser",
    "gate-open",
    "schema.yml generic + singular SQL tests"
   ]
  ]
 },
 "snowflake-semi-structured-interview": {
  "article": [],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator — try it in the browser",
    "gate-open",
    "schema.yml generic + singular SQL tests"
   ]
  ]
 },
 "snowflake-snowpark-interview": {
  "article": [],
  "tools": [
   [
    "/tools/snowpark-dbt-python-model-generator/",
    "Snowpark / dbt Python Model Generator — try it in the browser",
    "gate-open",
    "One operation, Snowpark or dbt Python out"
   ],
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ]
  ]
 },
 "snowflake-snowpipe-streaming-interview": {
  "article": [],
  "tools": [
   [
    "/tools/snowpipe-cost-calculator/",
    "Snowpipe File-Sizing & Cost Calculator — try it in the browser",
    "gate-open",
    "File shape is a pricing decision"
   ],
   [
    "/tools/streaming-window-watermark-calculator/",
    "Streaming Window & Watermark Calculator — try it in the browser",
    "gate-open",
    "Assignment, firing, late-data cutoff"
   ],
   [
    "/tools/kafka-connect-config-generator/",
    "Kafka Connect Config Generator — try it in the browser",
    "gate-open",
    "JDBC, S3, Elasticsearch + SMTs + DLQ"
   ]
  ]
 },
 "snowflake-sql": {
  "article": [],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/sql-formatter/",
    "SQL Formatter — try it in the browser",
    "gate-open",
    "Beautify + standardize SQL"
   ],
   [
    "/tools/window-function-builder/",
    "Window Function Builder — try it in the browser",
    "gate-open",
    "ROW_NUMBER/RANK/LAG with result rows"
   ]
  ]
 },
 "snowflake-stored-procedures-interview": {
  "article": [
   [
    "/articles/snowflake-cortex-cost-comparison/",
    "Snowflake Cortex Cost 2026: The Definitive Expert’s Guide",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator — try it in the browser",
    "gate-open",
    "schema.yml generic + singular SQL tests"
   ]
  ]
 },
 "snowflake-streams-tasks-interview": {
  "article": [],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator — try it in the browser",
    "gate-open",
    "schema.yml generic + singular SQL tests"
   ]
  ]
 },
 "soda-data-quality": {
  "article": [],
  "tools": [
   [
    "/tools/sodacl-checks-generator/",
    "SodaCL Checks Generator — try it in the browser",
    "gate-open",
    "Freshness, schema, row-count YAML"
   ],
   [
    "/tools/data-quality-rule-sql-generator/",
    "Data Quality Rule to SQL Generator — try it in the browser",
    "gate-open",
    "Failing-rows SQL + dbt/Soda export"
   ],
   [
    "/tools/sql-anti-pattern-linter/",
    "SQL Anti-Pattern Linter — try it in the browser",
    "gate-open",
    "Slow or silently wrong? Flag it"
   ]
  ]
 },
 "spark-sql-functions": {
  "article": [],
  "tools": [
   [
    "/tools/spark-executor-sizing-calculator/",
    "Spark Executor Sizing Calculator — try it in the browser",
    "gate-open",
    "Cores, memory, shuffle partitions"
   ],
   [
    "/tools/spark-skew-shuffle-estimator/",
    "Spark Skew & Shuffle Estimator — try it in the browser",
    "gate-open",
    "Straggler factor, partitions, salting"
   ],
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ]
  ]
 },
 "spark-structured-streaming": {
  "article": [],
  "tools": [
   [
    "/tools/streaming-window-watermark-calculator/",
    "Streaming Window & Watermark Calculator — try it in the browser",
    "gate-open",
    "Assignment, firing, late-data cutoff"
   ],
   [
    "/tools/spark-executor-sizing-calculator/",
    "Spark Executor Sizing Calculator — try it in the browser",
    "gate-open",
    "Cores, memory, shuffle partitions"
   ],
   [
    "/tools/spark-skew-shuffle-estimator/",
    "Spark Skew & Shuffle Estimator — try it in the browser",
    "gate-open",
    "Straggler factor, partitions, salting"
   ]
  ]
 },
 "sql-interview-questions": {
  "article": [],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/snowflake-cost-calculator/",
    "Snowflake Cost Calculator — try it in the browser",
    "now",
    "Full monthly spend estimator"
   ],
   [
    "/tools/dbt-tests-generator/",
    "dbt Tests Generator — try it in the browser",
    "gate-open",
    "schema.yml generic + singular SQL tests"
   ]
  ]
 },
 "sql-joins": {
  "article": [],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/sql-formatter/",
    "SQL Formatter — try it in the browser",
    "gate-open",
    "Beautify + standardize SQL"
   ],
   [
    "/tools/window-function-builder/",
    "Window Function Builder — try it in the browser",
    "gate-open",
    "ROW_NUMBER/RANK/LAG with result rows"
   ]
  ]
 },
 "sql-window-functions": {
  "article": [
   [
    "/articles/snowflake-interview-sql-patterns-window-qualify-merge/",
    "Snowflake Interview SQL Patterns: QUALIFY, Window Functions, MERGE and Semi-Structured Data",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/streaming-window-watermark-calculator/",
    "Streaming Window & Watermark Calculator — try it in the browser",
    "gate-open",
    "Assignment, firing, late-data cutoff"
   ],
   [
    "/tools/window-function-builder/",
    "Window Function Builder — try it in the browser",
    "gate-open",
    "ROW_NUMBER/RANK/LAG with result rows"
   ],
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ]
  ]
 },
 "terraform-for-data-engineers": {
  "article": [],
  "tools": [
   [
    "/tools/cloud-data-warehouse-cost-comparison/",
    "Cloud Warehouse Cost Comparison — try it in the browser",
    "now",
    "Snowflake vs BigQuery vs Databricks"
   ],
   [
    "/tools/cloud-egress-cost-calculator/",
    "Cloud Egress & Cross-Region Transfer Calculator — try it in the browser",
    "gate-open",
    "Replicate, federate, or pay transfer"
   ],
   [
    "/tools/dbt-cloud-cost-calculator/",
    "dbt Cloud Cost Calculator — try it in the browser",
    "gate-open",
    "Seat + run-based pricing"
   ]
  ]
 },
 "trino-sql": {
  "article": [
   [
    "/articles/ai-generated-sql-review-workflow-data-teams/",
    "Reviewing AI-Generated SQL: A Workflow Data Teams Can Actually Run",
    "now"
   ]
  ],
  "tools": [
   [
    "/tools/sql-playground/",
    "SQL Playground — try it in the browser",
    "now",
    "Run SQL in your browser"
   ],
   [
    "/tools/sql-formatter/",
    "SQL Formatter — try it in the browser",
    "gate-open",
    "Beautify + standardize SQL"
   ],
   [
    "/tools/window-function-builder/",
    "Window Function Builder — try it in the browser",
    "gate-open",
    "ROW_NUMBER/RANK/LAG with result rows"
   ]
  ]
 },
 "unity-catalog-grants": {
  "article": [],
  "tools": [
   [
    "/tools/cloud-data-warehouse-cost-comparison/",
    "Cloud Warehouse Cost Comparison — try it in the browser",
    "now",
    "Snowflake vs BigQuery vs Databricks"
   ],
   [
    "/tools/cloud-egress-cost-calculator/",
    "Cloud Egress & Cross-Region Transfer Calculator — try it in the browser",
    "gate-open",
    "Replicate, federate, or pay transfer"
   ],
   [
    "/tools/dbt-cloud-cost-calculator/",
    "dbt Cloud Cost Calculator — try it in the browser",
    "gate-open",
    "Seat + run-based pricing"
   ]
  ]
 }
};

const EMPTY = { tools: [], article: [] };

/** Visible cross-links for one cheat sheet: paired tools + article. */
export function cheatsheetCrossLinks(slug) {
  const rec = CHEATSHEET_CROSS_LINKS[slug] || EMPTY;
  return {
    tools: visibleCrossLinks(rec.tools),
    article: visibleCrossLinks(rec.article),
  };
}
