// Shared catalog for every surface that should surface tools on a phone:
// header, home rail, tools hub filters, search, footer, and article widgets.

export const TOOL_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'cost', label: 'Cost' },
  { id: 'sql', label: 'SQL' },
  { id: 'convert', label: 'Convert' },
  { id: 'generate', label: 'Generate' },
  { id: 'practice', label: 'Practice' },
];

export const TOOL_STAGES = [
  { id: 'ingest', label: 'Ingest', hint: 'Python · Kafka' },
  { id: 'store', label: 'Store', hint: 'S3 · Parquet · Iceberg' },
  { id: 'transform', label: 'Transform', hint: 'dbt · Airflow' },
  { id: 'warehouse', label: 'Warehouse', hint: 'Snowflake · Databricks' },
  { id: 'serve', label: 'Serve', hint: 'SQL · BI' },
];

export const TOOLS = [
  {
    slug: 'snowflake-cost-calculator',
    title: 'Snowflake Cost Calculator',
    icon: 'Calculator',
    tagline: 'Full monthly spend estimator',
    description:
      'Model compute, storage, Snowpipe, Cortex AI, and serverless feature costs. Pick warehouse size, edition, region, and hours. Get a complete monthly projection.',
    primaryFor: 'Budget planning, capacity forecasting, vendor negotiations',
    category: 'cost',
    stages: ['warehouse'],
    keywords: ['snowflake', 'credit', 'bill', 'warehouse', 'cortex'],
    featured: true,
  },
  {
    slug: 'snowflake-credit-cost',
    title: 'Credit → USD Converter',
    icon: 'DollarSign',
    tagline: 'Instant credit price lookup',
    description:
      'Convert any number of Snowflake credits to US dollars instantly across all editions (Standard, Enterprise, Business Critical, VPS) and cloud regions.',
    primaryFor: 'Quick price checks, reviewing Account Usage bills, regional comparisons',
    category: 'cost',
    stages: ['warehouse'],
    keywords: ['snowflake', 'credits', 'usd', 'invoice'],
  },
  {
    slug: 'snowflake-query-cost-estimator',
    title: 'Query Cost Estimator',
    icon: 'Zap',
    tagline: 'Price per query, daily, monthly',
    description:
      'Enter bytes scanned and warehouse size to estimate cost per query, including the 60-second resume minimum. Scales to daily and monthly totals.',
    primaryFor: 'Query optimization ROI, dashboard cost analysis, chargeback',
    category: 'cost',
    stages: ['warehouse', 'serve'],
    keywords: ['snowflake', 'query', 'scan', 'bytes'],
  },
  {
    slug: 'snowflake-warehouse-sizing',
    title: 'Warehouse Sizing Estimator',
    icon: 'Gauge',
    tagline: 'Pick XS → 6XL by workload',
    description:
      'Recommends a starting warehouse size (XS to 6XL) from workload type, data volume, and concurrency. Shows one-size-up and one-size-down cost comparison.',
    primaryFor: 'Right-sizing, new workload setup, ETL vs BI tradeoffs',
    category: 'cost',
    stages: ['warehouse'],
    keywords: ['snowflake', 'sizing', 'xs', 'xl', 'concurrency'],
  },
  {
    slug: 'databricks-cost-calculator',
    title: 'Databricks Cost Calculator',
    icon: 'Cloud',
    tagline: 'DBU-based lakehouse pricing',
    description:
      'Model Databricks costs by cluster type (All-Purpose, Jobs, SQL Compute, Serverless SQL), DBU rate, instance type, and hours. Compare directly against Snowflake warehouse equivalents.',
    primaryFor: 'Lakehouse vs warehouse decisions, multi-cloud cost benchmarking, platform migrations',
    category: 'cost',
    stages: ['warehouse', 'transform'],
    keywords: ['databricks', 'dbu', 'cluster', 'photon'],
  },
  {
    slug: 'dbt-cloud-cost-calculator',
    title: 'dbt Cloud Cost Calculator',
    icon: 'Users',
    tagline: 'Seat + run-based pricing',
    description:
      'Estimate dbt Cloud cost across Developer, Team, and Enterprise tiers. Factor in developer seats, successful models built, IDE usage, and run frequency. Compare with dbt Core TCO.',
    primaryFor: 'dbt Cloud vs dbt Core ROI, team budgeting, upgrade planning',
    category: 'cost',
    stages: ['transform'],
    keywords: ['dbt', 'cloud', 'seats', 'models'],
  },
  {
    slug: 'sql-formatter',
    title: 'SQL Formatter',
    icon: 'Code2',
    tagline: 'Beautify + standardize SQL',
    description:
      'Paste any SQL — Snowflake, PostgreSQL, BigQuery, Redshift, or ANSI — and get consistent formatting with configurable indentation, keyword case, and line length. 100% client-side.',
    primaryFor: 'Code review cleanup, PR hygiene, pre-commit style enforcement',
    category: 'sql',
    stages: ['serve', 'transform'],
    keywords: ['sql', 'format', 'pretty', 'indent'],
    featured: true,
  },
  {
    slug: 'cron-expression-builder',
    title: 'Cron Expression Builder',
    icon: 'Clock',
    tagline: 'Visual cron + next-run preview',
    description:
      'Build and validate 5-field and 6-field cron expressions for Airflow, dbt, Snowflake TASK, and standard Unix cron. Shows next 5 run times and human-readable description.',
    primaryFor: 'Airflow DAGs, Snowflake TASKs, dbt Cloud jobs, data pipeline schedules',
    category: 'generate',
    stages: ['transform', 'ingest'],
    keywords: ['cron', 'airflow', 'schedule', 'task'],
    featured: true,
  },
  {
    slug: 'json-to-sql-ddl',
    title: 'JSON → SQL DDL Generator',
    icon: 'FileJson',
    tagline: 'Schema inference from sample',
    description:
      'Paste a JSON sample (or array of samples) and get a CREATE TABLE DDL with inferred types. Supports Snowflake VARIANT, PostgreSQL JSONB, and standard SQL types. Handles nested objects and arrays.',
    primaryFor: 'Ingestion pipeline bootstrapping, schema design, API → warehouse mapping',
    category: 'generate',
    stages: ['ingest', 'transform'],
    keywords: ['json', 'ddl', 'create table', 'schema'],
  },
  {
    slug: 'csv-to-sql',
    title: 'CSV → SQL Converter',
    icon: 'FileSpreadsheet',
    tagline: 'INSERT + CREATE TABLE from CSV',
    description:
      'Paste CSV, get both CREATE TABLE DDL and INSERT statements with inferred types. RFC 4180 parser handles quoted fields, embedded commas, and escaped quotes. Snowflake, Postgres, BigQuery, ANSI dialects.',
    primaryFor: 'Test data seeding, fixture generation, quick CSV-to-warehouse loads',
    category: 'convert',
    stages: ['ingest'],
    keywords: ['csv', 'insert', 'seed', 'fixture'],
  },
  {
    slug: 'dbt-schema-generator',
    title: 'dbt Schema.yml Generator',
    icon: 'FileCode2',
    tagline: 'CREATE TABLE → dbt scaffold',
    description:
      'Paste a CREATE TABLE statement, get a complete dbt scaffold: schema.yml with inferred unique/not_null tests, staging SQL model, and sources.yml with freshness checks. Zero warehouse connection required.',
    primaryFor: 'dbt onboarding, staging layer bootstrapping, schema.yml generation without codegen',
    category: 'generate',
    stages: ['transform'],
    keywords: ['dbt', 'schema.yml', 'sources', 'staging'],
  },
  {
    slug: 'unix-timestamp-converter',
    title: 'Unix Timestamp Converter',
    icon: 'Clock',
    tagline: 'Epoch ↔ date (sec/ms/μs/ns)',
    description:
      'Convert Unix epoch time to human-readable UTC, ISO 8601, and local datetime. Auto-detects seconds, milliseconds, microseconds, and nanoseconds. Includes SQL cheat sheet for Snowflake, Postgres, BigQuery, MySQL, Redshift, Databricks.',
    primaryFor: 'Debugging time-series data, SQL timestamp conversions, API integration',
    category: 'convert',
    stages: ['serve', 'ingest'],
    keywords: ['epoch', 'unix', 'timestamp', 'iso'],
  },
  {
    slug: 'bigquery-cost-calculator',
    title: 'BigQuery Cost Calculator',
    icon: 'Cloud',
    tagline: 'On-demand + Editions pricing',
    description:
      'Model Google BigQuery spend across on-demand ($6.25/TB scanned) and capacity Editions (Standard/Enterprise/Enterprise Plus slot-hours). Includes storage tiers, streaming ingest, and on-demand vs Editions break-even analysis.',
    primaryFor: 'BigQuery cost planning, on-demand vs Editions decisions, multi-cloud comparison',
    category: 'cost',
    stages: ['warehouse', 'serve'],
    keywords: ['bigquery', 'slots', 'tb', 'editions'],
  },
  {
    slug: 'sql-playground',
    title: 'SQL Playground',
    icon: 'Database',
    tagline: 'Run SQL in your browser',
    description:
      'In-browser SQL engine powered by DuckDB-WASM. Practice window functions, CTEs, QUALIFY, aggregations, and joins on preloaded sample datasets. No server, no signup, 100% client-side.',
    primaryFor: 'SQL practice, interview prep, learning window functions, quick prototyping',
    category: 'sql',
    stages: ['serve', 'transform'],
    keywords: ['sql', 'duckdb', 'playground', 'qualify', 'window'],
    featured: true,
  },
  {
    slug: 'json-parquet-avro-converter',
    title: 'JSON / Parquet / Avro Converter',
    icon: 'ArrowLeftRight',
    tagline: 'Convert between data formats',
    description:
      'Convert JSON, Apache Parquet, and Apache Avro files directly in your browser. Powered by DuckDB-WASM for Parquet and avsc for Avro. No upload, no server — 100% client-side.',
    primaryFor: 'Data lake format conversion, Kafka/Avro inspection, Parquet previewing, format migration',
    category: 'convert',
    stages: ['ingest', 'store', 'transform'],
    keywords: ['parquet', 'avro', 'json', 'kafka'],
  },
  {
    slug: 'cloud-data-warehouse-cost-comparison',
    title: 'Cloud Warehouse Cost Comparison',
    icon: 'Scale',
    tagline: 'Snowflake vs BigQuery vs Databricks',
    description:
      'Enter one workload profile — TB scanned, compute hours, storage — and get an apples-to-apples monthly cost estimate across Snowflake, BigQuery, and Databricks. Uses published list pricing (April 2026). Great for pre-RFP sizing and migration budget framing.',
    primaryFor: 'Platform selection, migration cost modeling, vendor negotiations, multi-cloud strategy',
    category: 'cost',
    stages: ['warehouse'],
    keywords: ['compare', 'snowflake', 'bigquery', 'databricks', 'rfp'],
    featured: true,
  },
  {
    slug: 'warehouse-cost-estimator',
    title: 'Warehouse Cost Estimator',
    icon: 'Scale',
    tagline: 'Snowflake, Databricks, BigQuery, Redshift',
    description:
      'One workload, four platforms: monthly list-price estimates with every unit, unit price, source and formula shown, including Redshift Serverless. Editable credits, DBUs, slots and RPUs.',
    primaryFor: 'Platform comparison with transparent assumptions, migration budgeting',
    category: 'cost',
    stages: ['warehouse'],
    keywords: ['compare', 'snowflake', 'bigquery', 'databricks', 'redshift', 'cost'],
    featured: false,
  },
  {
    slug: 'kafka-partition-calculator',
    title: 'Kafka Partition Calculator',
    icon: 'Database',
    tagline: 'Partitions and retention disk',
    description:
      'Size a Kafka topic: partitions from throughput and per-partition producer and consumer rates, plus disk needed for replication factor and retention.',
    primaryFor: 'Kafka topic design, capacity planning, replication and retention sizing',
    category: 'cost',
    stages: ['ingest'],
    keywords: ['kafka', 'partitions', 'throughput', 'retention', 'streaming'],
  },
  {
    slug: 'spark-executor-sizing-calculator',
    title: 'Spark Executor Sizing Calculator',
    icon: 'Gauge',
    tagline: 'Cores, memory, shuffle partitions',
    description:
      'Turn node count, cores and memory into executor count, executor cores, memory, memoryOverhead and shuffle partitions, as copy-ready spark-submit flags.',
    primaryFor: 'Spark tuning, EMR and YARN cluster sizing, spark-submit configuration',
    category: 'generate',
    stages: ['transform'],
    keywords: ['spark', 'executor', 'memory', 'shuffle', 'emr', 'yarn'],
  },
  {
    slug: 'regex-tester',
    title: 'Regex Tester',
    icon: 'Code2',
    tagline: 'Logs, timestamps, S3 paths',
    description:
      'Test regular expressions with live highlighting, capture and named groups, and replace preview. Presets for Nginx logs, ISO timestamps, S3 URIs, IPv4 and key=value.',
    primaryFor: 'Log parsing, REGEXP_EXTRACT prototyping, path and ID validation',
    category: 'sql',
    stages: ['ingest', 'transform'],
    keywords: ['regex', 'regexp', 'log', 'parsing', 'named groups'],
  },
  {
    slug: 'parquet-storage-estimator',
    title: 'Parquet Storage Size Estimator',
    icon: 'FileCode2',
    tagline: 'Parquet vs CSV vs JSON size',
    description:
      'Describe columns, cardinality and row count to estimate Parquet size under Snappy, Zstd or Gzip, compare with CSV and NDJSON, and get a file count and S3 cost handoff.',
    primaryFor: 'Data lake capacity planning, file format choice, codec comparison, file sizing',
    category: 'cost',
    stages: ['store'],
    keywords: ['parquet', 'csv', 'compression', 'snappy', 'zstd', 'file size'],
  },
  {
    slug: 's3-storage-cost-calculator',
    title: 'S3 Storage Cost Calculator',
    icon: 'Cloud',
    tagline: 'Storage classes, requests, egress',
    description:
      'Model a monthly Amazon S3 bill across Standard, IA and Glacier classes with tiered pricing, requests, retrieval and data transfer. Editable us-east-1 list prices.',
    primaryFor: 'Data lake budgeting, lifecycle policy savings, egress and request cost checks',
    category: 'cost',
    stages: ['store'],
    keywords: ['s3', 'aws', 'glacier', 'storage class', 'egress', 'data lake'],
  },
  {
    slug: 'snowflake-certification-practice',
    title: 'Snowflake Certification Practice',
    icon: 'Award',
    tagline: 'Interactive SnowPro exam prep',
    description:
      'Practice for SnowPro Core, SnowPro Advanced: Data Engineer, and SnowPro Specialty (Gen AI, Architect) exams. Interactive question bank with real-world scenarios, instant feedback, and topic-wise readiness tracking to help you pass on the first attempt.',
    primaryFor: 'SnowPro Core prep, Advanced Data Engineer certification, Specialty exam revision',
    category: 'practice',
    stages: ['serve'],
    keywords: ['snowpro', 'certification', 'exam'],
    external: true,
    url: 'https://dataengineerhub.blog/certification',
  },
];

export const FEATURED_TOOLS = TOOLS.filter((tool) => tool.featured);

// Lineage graph: [from, to, why]. "from" usually comes before "to" in a real
// pipeline, and the "why" says what is handed over. Upstream and downstream
// lists on every tool page are derived from these edges, so keep each edge
// something a data engineer would actually do in that order.
export const TOOL_FLOW = [
  ['regex-tester', 'csv-to-sql', 'Parse raw log or text lines into columns, then load them as a table'],
  ['regex-tester', 'json-to-sql-ddl', 'Extract fields from semi-structured text, then model them as DDL'],
  ['regex-tester', 'unix-timestamp-converter', 'Decode the epoch values your patterns extract'],
  ['kafka-partition-calculator', 'json-parquet-avro-converter', 'Inspect and convert the Avro or JSON payloads on the topic'],
  ['kafka-partition-calculator', 'spark-executor-sizing-calculator', 'Match consumer parallelism to the partition count'],
  ['kafka-partition-calculator', 's3-storage-cost-calculator', 'Cost the sink bucket that stores the topic data'],
  ['json-parquet-avro-converter', 'parquet-storage-estimator', 'Estimate the size of the Parquet files you just produced'],
  ['csv-to-sql', 'parquet-storage-estimator', 'Estimate the columnar size of the table you are loading'],
  ['csv-to-sql', 'dbt-schema-generator', 'Document the loaded table as dbt sources and models'],
  ['json-to-sql-ddl', 'dbt-schema-generator', 'Turn the generated DDL into schema.yml tests and docs'],
  ['json-to-sql-ddl', 'sql-formatter', 'Format the generated statements before committing'],
  ['parquet-storage-estimator', 's3-storage-cost-calculator', 'Carry the estimated size in as GB stored'],
  ['parquet-storage-estimator', 'spark-executor-sizing-calculator', 'Size the cluster that reads and writes those files'],
  ['parquet-storage-estimator', 'bigquery-cost-calculator', 'Use the data size as the on-demand scan and storage input'],
  ['s3-storage-cost-calculator', 'databricks-cost-calculator', 'Add compute cost on top of the lake storage bill'],
  ['s3-storage-cost-calculator', 'snowflake-cost-calculator', 'Compare external-stage storage with Snowflake storage and compute'],
  ['spark-executor-sizing-calculator', 'databricks-cost-calculator', 'Price the cluster shape you just sized'],
  ['dbt-schema-generator', 'dbt-cloud-cost-calculator', 'Estimate dbt Cloud seats and runs for the project you are building'],
  ['dbt-schema-generator', 'sql-playground', 'Try the model SQL on sample data in the browser'],
  ['sql-formatter', 'sql-playground', 'Run the formatted query on DuckDB in the browser'],
  ['sql-playground', 'snowflake-query-cost-estimator', 'Price the query once it does what you want'],
  ['unix-timestamp-converter', 'sql-formatter', 'Tidy the timestamp conversion SQL'],
  ['cron-expression-builder', 'snowflake-cost-calculator', 'Turn schedule frequency into warehouse hours and credits'],
  ['cron-expression-builder', 'databricks-cost-calculator', 'Turn job frequency into cluster hours and DBUs'],
  ['snowflake-query-cost-estimator', 'snowflake-warehouse-sizing', 'Check whether the warehouse size fits the query load'],
  ['snowflake-warehouse-sizing', 'snowflake-cost-calculator', 'Carry the chosen size into the full monthly model'],
  ['snowflake-cost-calculator', 'snowflake-credit-cost', 'Convert credits to dollars for another edition or region'],
  ['snowflake-cost-calculator', 'cloud-data-warehouse-cost-comparison', 'Compare the same workload against BigQuery and Databricks'],
  ['databricks-cost-calculator', 'cloud-data-warehouse-cost-comparison', 'Compare the same workload against Snowflake and BigQuery'],
  ['bigquery-cost-calculator', 'cloud-data-warehouse-cost-comparison', 'Compare the same workload against Snowflake and Databricks'],
  ['cloud-data-warehouse-cost-comparison', 'warehouse-cost-estimator', 'Inspect every unit, price and formula behind the comparison'],
];

export function getToolLineage(slug) {
  const bySlug = new Map(TOOLS.map((t) => [t.slug, t]));
  const downstream = TOOL_FLOW.filter(([from]) => from === slug)
    .map(([, to, why]) => ({ tool: bySlug.get(to), why }))
    .filter((x) => x.tool);
  const upstream = TOOL_FLOW.filter(([, to]) => to === slug)
    .map(([from, , why]) => ({ tool: bySlug.get(from), why }))
    .filter((x) => x.tool);
  return { upstream, downstream };
}

export function toolHref(tool) {
  return tool.external ? tool.url : `/tools/${tool.slug}`;
}

export function filterTools({ category = 'all', stage = '' } = {}) {
  return TOOLS.filter((tool) => {
    if (category && category !== 'all' && tool.category !== category) return false;
    if (stage && !(tool.stages || []).includes(stage)) return false;
    return true;
  });
}

export function searchTools(query) {
  const needle = String(query || '').trim().toLowerCase();
  if (needle.length < 2) return [];
  return TOOLS
    .map((tool) => {
      const hay = [tool.title, tool.tagline, tool.description, tool.primaryFor, ...(tool.keywords || [])]
        .join(' ')
        .toLowerCase();
      let score = 0;
      if (tool.title.toLowerCase() === needle) score = 100;
      else if (tool.title.toLowerCase().startsWith(needle)) score = 80;
      else if (tool.title.toLowerCase().includes(needle)) score = 70;
      else if ((tool.keywords || []).some((word) => word.includes(needle) || needle.includes(word))) score = 60;
      else if (hay.includes(needle)) score = 40;
      return { tool, score };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.tool);
}

export function toolsForSearchIndex() {
  return TOOLS.filter((tool) => !tool.external).map((tool) => ({
    type: 'tool',
    id: `tool-${tool.slug}`,
    title: tool.title,
    slug: tool.slug,
    href: toolHref(tool),
    category: tool.category,
    excerpt: tool.tagline,
  }));
}
