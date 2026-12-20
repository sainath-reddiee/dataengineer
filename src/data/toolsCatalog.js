// Shared catalog for every surface that should surface tools on a phone:
// header, home rail, tools hub filters, search, footer, and article widgets.

export const TOOL_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'cost', label: 'Cost', blurb: 'Price a workload before you build it: warehouses, lakes, queries and pipelines.' },
  { id: 'sql', label: 'SQL', blurb: 'Write, format, translate and run SQL and regular expressions.' },
  { id: 'convert', label: 'Convert', blurb: 'Change data between formats, schedules and encodings.' },
  { id: 'generate', label: 'Generate', blurb: 'Produce configuration and code from a few inputs.' },
  { id: 'practice', label: 'Practice', blurb: 'Interactive exam preparation.' },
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
    domain: 'cost',
    kind: 'Calculator',
    popularityRank: 1,
    taskKeywords: ['estimate snowflake cost', 'snowflake bill', 'credits to rupees', 'warehouse cost'],
    stages: ['warehouse'],
    keywords: ['snowflake', 'credit', 'bill', 'warehouse', 'cortex'],
    featured: true,
    flagship: true,
    heroExample: {
      rows: [
        { label: 'Warehouse', value: 'Medium \u00b7 4 credits/hr' },
        { label: 'Runtime', value: '8 hrs/day \u00d7 22 days' },
        { label: 'Credits', value: '704 / month' },
      ],
      totalLabel: 'Estimated monthly cost',
      total: '\u20b91,83,040',
      totalNote: 'at \u20b9260 / credit \u00b7 \u20b98,320 per working day',
    },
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
    domain: 'snowflake',
    kind: 'Converter',
    taskKeywords: ['credit price', 'credits to dollars'],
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
    domain: 'snowflake',
    kind: 'Calculator',
    taskKeywords: ['cost per query', 'bytes scanned cost'],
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
    domain: 'snowflake',
    kind: 'Calculator',
    taskKeywords: ['warehouse size', 'xs xl sizing'],
    stages: ['warehouse'],
    keywords: ['snowflake', 'sizing', 'xs', 'xl', 'concurrency'],
  },
  {
    slug: 'databricks-cost-calculator',
    title: 'Databricks Cost Calculator',
    icon: 'Cloud',
    tagline: 'DBU-based lakehouse pricing',
    description:
      'Model Databricks cost by SKU (All-Purpose, Jobs, SQL, Delta Live Tables, Model Serving), tier, node type, node count and hours, with the underlying cloud VM cost shown separately from DBUs.',
    primaryFor: 'Lakehouse vs warehouse decisions, multi-cloud cost benchmarking, platform migrations',
    category: 'cost',
    domain: 'cost',
    kind: 'Calculator',
    popularityRank: 6,
    taskKeywords: ['databricks cost', 'dbu price'],
    stages: ['warehouse', 'transform'],
    keywords: ['databricks', 'dbu', 'cluster', 'photon'],
  },
  {
    slug: 'dbt-cloud-cost-calculator',
    title: 'dbt Cloud Cost Calculator',
    icon: 'Users',
    tagline: 'Seat + run-based pricing',
    description:
      'Estimate dbt Cloud cost across Developer, Team, and Enterprise tiers. Factor in developer seats, successful models built, IDE usage, and run frequency. Compare the all-in number with a self-managed dbt Core plus orchestrator stack.',
    primaryFor: 'dbt Cloud vs dbt Core ROI, team budgeting, upgrade planning',
    category: 'cost',
    domain: 'cost',
    kind: 'Calculator',
    taskKeywords: ['dbt cloud pricing', 'seats cost'],
    stages: ['transform'],
    keywords: ['dbt', 'cloud', 'seats', 'models'],
  },
  {
    slug: 'sql-formatter',
    title: 'SQL Formatter',
    icon: 'Code2',
    tagline: 'Beautify + standardize SQL',
    description:
      'Paste SQL for Snowflake, PostgreSQL, BigQuery, Redshift, Databricks SQL, MySQL, SQL Server or ANSI and get consistent formatting with configurable indentation and keyword case. 100% client-side.',
    primaryFor: 'Code review cleanup, PR hygiene, pre-commit style enforcement',
    category: 'sql',
    domain: 'sql',
    kind: 'Formatter',
    popularityRank: 7,
    taskKeywords: ['format sql', 'beautify sql', 'pretty print sql'],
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
      'Build and validate standard 5-field cron expressions for Airflow, dbt Cloud, Snowflake TASK, and Unix crontab. Shows the next 5 run times and a plain-English description. Seconds-based 6-field formats are not supported; use the Cron Schedule Converter for Quartz and Spring.',
    primaryFor: 'Airflow DAGs, Snowflake TASKs, dbt Cloud jobs, data pipeline schedules',
    category: 'generate',
    domain: 'airflow',
    kind: 'Builder',
    popularityRank: 4,
    taskKeywords: ['build a cron schedule', 'cron expression', 'next run time'],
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
    domain: 'schema',
    kind: 'Generator',
    taskKeywords: ['json to create table', 'infer schema'],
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
    domain: 'schema',
    kind: 'Converter',
    popularityRank: 8,
    taskKeywords: ['csv to sql', 'csv insert statements'],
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
    domain: 'dbt',
    kind: 'Generator',
    popularityRank: 9,
    taskKeywords: ['dbt schema yaml', 'schema.yml from ddl'],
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
    domain: 'regex-time',
    kind: 'Converter',
    taskKeywords: ['epoch converter', 'unix time'],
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
    domain: 'cost',
    kind: 'Calculator',
    popularityRank: 10,
    taskKeywords: ['bigquery cost', 'slots vs on demand'],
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
    domain: 'sql',
    kind: 'Playground',
    popularityRank: 2,
    taskKeywords: ['run sql online', 'practice window functions'],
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
    domain: 'formats',
    kind: 'Converter',
    taskKeywords: ['parquet to json', 'avro converter'],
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
    domain: 'cost',
    kind: 'Calculator',
    popularityRank: 5,
    taskKeywords: ['compare warehouse cost', 'snowflake vs bigquery cost'],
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
    domain: 'cost',
    kind: 'Calculator',
    taskKeywords: ['redshift cost', 'unit prices', 'compare platforms'],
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
    domain: 'streaming',
    kind: 'Calculator',
    popularityRank: 3,
    taskKeywords: ['size kafka partitions', 'kafka throughput', 'retention disk'],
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
    domain: 'streaming',
    kind: 'Calculator',
    taskKeywords: ['spark executor memory', 'spark submit flags'],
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
    domain: 'regex-time',
    kind: 'Tester',
    taskKeywords: ['test regex', 'log pattern', 'regexp extract'],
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
    domain: 'formats',
    kind: 'Calculator',
    taskKeywords: ['parquet file size', 'compression codec'],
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
    domain: 'cost',
    kind: 'Calculator',
    taskKeywords: ['s3 cost', 'glacier cost', 'storage classes'],
    stages: ['store'],
    keywords: ['s3', 'aws', 'glacier', 'storage class', 'egress', 'data lake'],
  },
  {
    slug: 'cron-schedule-converter',
    title: 'Cron Schedule Converter',
    icon: 'Clock',
    tagline: 'Cron to Airflow, Snowflake, EventBridge',
    description:
      'Paste a 5-field cron and get the exact syntax for Airflow, Snowflake TASK, AWS EventBridge, Kubernetes, GitHub Actions, Spring and Quartz, with time zone and day-of-week warnings.',
    primaryFor: 'Moving schedules between schedulers, EventBridge and Quartz syntax, time zone checks',
    category: 'convert',
    domain: 'airflow',
    kind: 'Converter',
    taskKeywords: ['cron to airflow', 'eventbridge cron', 'quartz cron'],
    stages: ['transform'],
    keywords: ['cron', 'airflow', 'eventbridge', 'quartz', 'kubernetes', 'github actions', 'schedule'],
  },
  {
    slug: 'sql-dialect-translator',
    title: 'SQL Dialect Translator',
    icon: 'Code2',
    tagline: 'Snowflake, BigQuery, Spark, PostgreSQL',
    description:
      'Look up equivalent functions and syntax across Snowflake, BigQuery, Spark SQL (Databricks) and PostgreSQL: dates, regex, JSON, arrays, QUALIFY and MERGE, with the gotcha for each.',
    primaryFor: 'Warehouse migrations, porting queries between engines, learning a second SQL dialect',
    category: 'sql',
    domain: 'sql',
    kind: 'Reference',
    taskKeywords: ['datediff snowflake bigquery', 'translate sql dialect'],
    stages: ['transform', 'warehouse'],
    keywords: ['sql', 'dialect', 'snowflake', 'bigquery', 'spark', 'postgres', 'migration', 'datediff'],
  },
  {
    slug: 'jwt-base64-decoder',
    title: 'JWT and Base64 Decoder',
    icon: 'FileJson',
    tagline: 'Decode tokens and Base64 in-browser',
    description:
      'Decode a JWT header and payload with exp, iat and nbf shown as UTC dates and an expired flag, or encode and decode Base64 and Base64URL. No upload and no signature verification.',
    primaryFor: 'Debugging API auth in ingestion jobs, inspecting webhook and Kafka payloads',
    category: 'convert',
    domain: 'python-apis',
    kind: 'Decoder',
    taskKeywords: ['decode jwt', 'base64 decode', 'token expiry'],
    stages: ['ingest'],
    keywords: ['jwt', 'base64', 'base64url', 'token', 'exp', 'auth'],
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
    domain: 'practice',
    kind: 'Practice',
    taskKeywords: ['snowpro practice'],
    stages: ['serve'],
    keywords: ['snowpro', 'certification', 'exam'],
    external: true,
    url: 'https://dataengineerhub.blog/certification',
  },
  // Batch T1 (19 Dec 2026): 25 tools, noindex behind AdSense gate.
  {
    "category": "sql",
    "description": "Paste a column of IDs and get a quoted, deduped IN or NOT IN predicate with dialect-correct escaping for Snowflake, BigQuery, PostgreSQL and MySQL, chunking for Oracle's 1,000 limit, and the NULL trap warning generic converters omit.",
    "icon": "Code2",
    "keywords": [
      "in clause",
      "in list",
      "not in",
      "null",
      "quote ids"
    ],
    "primaryFor": "Ad-hoc filters from spreadsheet/ticket ID lists, exclusion lists, reconciliation queries",
    "slug": "sql-in-list-builder",
    "stages": [
      "serve",
      "transform"
    ],
    "tagline": "List \u2192 quoted IN clause",
    "title": "SQL IN-List Builder",
    "domain": "sql",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "in clause",
      "in list",
      "not in",
      "null",
      "quote ids"
    ]
  },
  {
    "category": "sql",
    "description": "Build ROW_NUMBER, RANK, DENSE_RANK, LAG and LEAD with PARTITION BY and ORDER BY, see the worked result rows computed on sample data (ties, gaps, NULL edges), and copy the SQL plus the QUALIFY dedupe variant.",
    "icon": "Code2",
    "keywords": [
      "window",
      "row_number",
      "rank",
      "lag",
      "lead",
      "qualify",
      "partition by"
    ],
    "primaryFor": "Latest-row-per-group dedupe, ranking, change detection, learning window semantics",
    "slug": "window-function-builder",
    "stages": [
      "transform",
      "serve"
    ],
    "tagline": "ROW_NUMBER/RANK/LAG with result rows",
    "title": "Window Function Builder",
    "domain": "sql",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "window",
      "row_number",
      "rank",
      "lag",
      "lead",
      "qualify",
      "partition by"
    ]
  },
  {
    "category": "generate",
    "description": "Generate a MERGE upsert for Snowflake or BigQuery, or INSERT ON CONFLICT for PostgreSQL, from target, source, keys and columns. Includes source dedupe (latest wins), delete-not-matched per dialect, null-safe keys and a duplicate-source guardrail query.",
    "icon": "Database",
    "keywords": [
      "merge",
      "upsert",
      "on conflict",
      "snowflake",
      "bigquery",
      "postgres"
    ],
    "primaryFor": "Dimension upserts, CDC apply steps, incremental load design, snapshot syncs",
    "slug": "sql-merge-generator",
    "stages": [
      "transform",
      "warehouse"
    ],
    "tagline": "MERGE + ON CONFLICT, with guardrail",
    "title": "SQL MERGE / Upsert Generator",
    "domain": "sql",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "merge",
      "upsert",
      "on conflict",
      "snowflake",
      "bigquery",
      "postgres"
    ]
  },
  {
    "category": "generate",
    "description": "Generate a Snowflake COPY INTO statement from stage, path, file format, pattern and ON_ERROR settings, with LIST, VALIDATION_MODE dry-run, VALIDATE and COPY_HISTORY follow-up queries.",
    "icon": "Database",
    "keywords": [
      "copy into",
      "snowflake",
      "stage",
      "file format",
      "on_error",
      "snowpipe"
    ],
    "primaryFor": "Batch file loads, external stage ingestion, load error handling, backfills",
    "slug": "snowflake-copy-into-generator",
    "stages": [
      "ingest",
      "warehouse"
    ],
    "tagline": "Stage, format & error handling",
    "title": "Snowflake COPY INTO Generator",
    "domain": "snowflake",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "copy into",
      "snowflake",
      "stage",
      "file format",
      "on_error",
      "snowpipe"
    ]
  },
  {
    "category": "generate",
    "description": "Generate Snowflake CREATE TASK DDL with cron or interval schedule, AFTER task-graph dependencies and WHEN SYSTEM$STREAM_HAS_DATA, plus the correct resume order and TASK_HISTORY checks.",
    "icon": "Clock",
    "keywords": [
      "task",
      "snowflake",
      "schedule",
      "cron",
      "stream",
      "after"
    ],
    "primaryFor": "Snowflake-native scheduling, streams+tasks CDC pipelines, task graph operations",
    "slug": "snowflake-task-generator",
    "stages": [
      "transform",
      "warehouse"
    ],
    "tagline": "Schedule, AFTER graphs, stream WHEN",
    "title": "Snowflake TASK DDL Generator",
    "domain": "snowflake",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "task",
      "snowflake",
      "schedule",
      "cron",
      "stream",
      "after"
    ]
  },
  {
    "category": "cost",
    "description": "Enter partitions scanned and total from a Snowflake query profile to get pruning percentage, wasted-scan cost at editable credit rates, and a straight verdict on whether a clustering key will pay for itself.",
    "icon": "Gauge",
    "keywords": [
      "pruning",
      "partitions scanned",
      "micro-partition",
      "clustering",
      "query profile"
    ],
    "primaryFor": "Query profile triage, clustering decisions, scan-cost justification",
    "slug": "query-pruning-estimator",
    "stages": [
      "warehouse"
    ],
    "tagline": "Pruning % \u2192 clustering verdict",
    "title": "Query Pruning / Partition Estimator",
    "domain": "snowflake",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "pruning",
      "partitions scanned",
      "micro-partition",
      "clustering",
      "query profile"
    ]
  },
  {
    "category": "generate",
    "description": "Generate a dbt incremental model with merge, delete+insert or append strategy, unique_key, watermark filter, late-arriving-data lookback window and the is_incremental() guard. Optional dedupe-latest, partition_by, cluster_by and merge_update_columns.",
    "icon": "Code2",
    "keywords": [
      "dbt",
      "incremental",
      "merge",
      "unique_key",
      "is_incremental",
      "late arriving"
    ],
    "primaryFor": "Incremental fact tables, late-arriving updates, merge strategy setup",
    "slug": "dbt-incremental-model-generator",
    "stages": [
      "transform"
    ],
    "tagline": "merge / delete+insert / append + lookback",
    "title": "dbt Incremental Model Generator",
    "domain": "dbt",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "dbt",
      "incremental",
      "merge",
      "unique_key",
      "is_incremental",
      "late arriving"
    ]
  },
  {
    "category": "generate",
    "description": "Generate a dbt snapshot for SCD Type 2 history: timestamp or check strategy, check_cols, invalidate_hard_deletes, target schema, as YAML (dbt 1.9+) or the legacy SQL snapshot block.",
    "icon": "Database",
    "keywords": [
      "dbt",
      "snapshot",
      "scd",
      "scd2",
      "history",
      "dbt_valid_from"
    ],
    "primaryFor": "Dimension history, slowly changing dimensions, hard-delete handling",
    "slug": "dbt-snapshot-scd2-generator",
    "stages": [
      "transform"
    ],
    "tagline": "SCD Type 2 history, timestamp or check",
    "title": "dbt Snapshot (SCD2) Generator",
    "domain": "dbt",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "dbt",
      "snapshot",
      "scd",
      "scd2",
      "history",
      "dbt_valid_from"
    ]
  },
  {
    "category": "generate",
    "description": "Declare columns and rules and get dbt generic tests in schema.yml (unique, not_null, accepted_values, relationships, accepted_range) with per-test severity and store_failures, plus singular SQL tests for grain, negative amounts, future timestamps, orphan keys and volume drops.",
    "icon": "FileCode2",
    "keywords": [
      "dbt",
      "tests",
      "unique",
      "not_null",
      "relationships",
      "accepted_values",
      "data quality"
    ],
    "primaryFor": "Data quality contracts, grain tests, dbt test setup",
    "slug": "dbt-tests-generator",
    "stages": [
      "transform"
    ],
    "tagline": "schema.yml generic + singular SQL tests",
    "title": "dbt Tests Generator",
    "domain": "dbt",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "dbt",
      "tests",
      "unique",
      "not_null",
      "relationships",
      "accepted_values",
      "data quality"
    ]
  },
  {
    "category": "generate",
    "description": "Describe tasks and dependencies and generate a runnable Airflow DAG in TaskFlow or classic operator style, labelled for Airflow 2.x or 3.x imports, with schedule, catchup, retries, SLA and max_active_runs explained inline as comments. Dependency cycles are detected before generation.",
    "icon": "Code2",
    "keywords": [
      "airflow",
      "dag",
      "taskflow",
      "schedule",
      "catchup",
      "retries"
    ],
    "primaryFor": "First DAGs, TaskFlow migration, Airflow 3 upgrade checks",
    "slug": "airflow-dag-generator",
    "stages": [
      "transform",
      "ingest"
    ],
    "tagline": "TaskFlow + classic, Airflow 2.x / 3.x",
    "title": "Airflow DAG Generator",
    "domain": "airflow",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "airflow",
      "dag",
      "taskflow",
      "schedule",
      "catchup",
      "retries"
    ]
  },
  {
    "category": "generate",
    "description": "Enter a cron, preset or timedelta schedule with a time zone and see Airflow logical dates, data intervals, trigger times, next runs and the exact catchup run list, including 23/25-hour daylight-saving intervals.",
    "icon": "Clock",
    "keywords": [
      "airflow",
      "data interval",
      "logical date",
      "catchup",
      "schedule",
      "dst"
    ],
    "primaryFor": "Debugging schedules, catchup and backfill planning, DST checks",
    "slug": "airflow-data-interval-calculator",
    "stages": [
      "transform"
    ],
    "tagline": "Logical date, interval, catchup, DST",
    "title": "Airflow Data-Interval Calculator",
    "domain": "airflow",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "airflow",
      "data interval",
      "logical date",
      "catchup",
      "schedule",
      "dst"
    ]
  },
  {
    "category": "cost",
    "description": "Add compute, storage, orchestration and egress together, then divide by runs and by models for the true unit cost of a pipeline. Chargeback table with exact cent allocation and CSV export. Every rate editable.",
    "featured": true,
    "icon": "Calculator",
    "keywords": [
      "cost per model",
      "cost per run",
      "chargeback",
      "unit cost",
      "finops",
      "dbt cost"
    ],
    "primaryFor": "Cost governance, chargeback/showback, freshness and scope decisions, build-vs-buy",
    "slug": "pipeline-cost-per-run-calculator",
    "stages": [
      "transform",
      "warehouse"
    ],
    "tagline": "All-in unit cost + chargeback",
    "title": "Pipeline Cost-per-Run & Cost-per-Model Calculator",
    "domain": "cost",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "cost per model",
      "cost per run",
      "chargeback",
      "unit cost",
      "finops",
      "dbt cost"
    ]
  },
  {
    "category": "cost",
    "description": "Estimate monthly Redshift cost: Serverless base RPUs, concurrency scaling and managed storage at sourced list prices, or provisioned RA3 nodes with your region's node price. Every rate editable, with source and verification date shown.",
    "icon": "Cloud",
    "keywords": [
      "redshift",
      "serverless",
      "rpu",
      "ra3",
      "aws",
      "managed storage"
    ],
    "primaryFor": "Redshift budgeting, Serverless vs provisioned decisions, migration estimates",
    "slug": "redshift-cost-calculator",
    "stages": [
      "warehouse"
    ],
    "tagline": "Serverless RPU + RA3 estimate",
    "title": "Amazon Redshift Cost Calculator",
    "domain": "cost",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "redshift",
      "serverless",
      "rpu",
      "ra3",
      "aws",
      "managed storage"
    ]
  },
  {
    "category": "generate",
    "description": "Generate a ready-to-run SodaCL checks file from a form: row count, freshness, missing and duplicate counts, accepted values and schema contract, plus a configuration.yml skeleton. Presets for fact, staging and dimension tables.",
    "icon": "FileCode2",
    "keywords": [
      "soda",
      "sodacl",
      "soda core",
      "data quality",
      "freshness",
      "checks yaml"
    ],
    "primaryFor": "Soda Core onboarding, load guardrails, data quality gates in CI and Airflow",
    "slug": "sodacl-checks-generator",
    "stages": [
      "transform",
      "warehouse"
    ],
    "tagline": "Freshness, schema, row-count YAML",
    "title": "SodaCL Checks Generator",
    "domain": "quality",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "soda",
      "sodacl",
      "soda core",
      "data quality",
      "freshness",
      "checks yaml"
    ]
  },
  {
    "category": "generate",
    "description": "Turn a data quality rule (nulls, duplicates, accepted values, range, freshness, orphan keys, row count) into failing-rows SQL for Snowflake, BigQuery, Postgres, Redshift or DuckDB, with dbt test and SodaCL exports of the same rule.",
    "icon": "Database",
    "keywords": [
      "data quality",
      "failing rows",
      "duplicate check",
      "orphan keys",
      "dbt test",
      "sodacl"
    ],
    "primaryFor": "Quick quality gates, quarantine queries, dbt singular tests, orphan and duplicate hunts",
    "slug": "data-quality-rule-sql-generator",
    "stages": [
      "transform",
      "warehouse"
    ],
    "tagline": "Failing-rows SQL + dbt/Soda export",
    "title": "Data Quality Rule to SQL Generator",
    "domain": "quality",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "data quality",
      "failing rows",
      "duplicate check",
      "orphan keys",
      "dbt test",
      "sodacl"
    ]
  },
  {
    "category": "sql",
    "description": "Paste before/after CREATE TABLE DDL or JSON schemas and see added, removed and type-changed columns classified as breaking, warning or safe for downstream consumers, with the reason for each.",
    "icon": "ArrowLeftRight",
    "keywords": [
      "schema drift",
      "breaking change",
      "ddl diff",
      "json schema",
      "data contract"
    ],
    "primaryFor": "Migration review, data contract enforcement, source drift detection, API-to-warehouse contracts",
    "slug": "schema-drift-diff",
    "stages": [
      "ingest",
      "transform"
    ],
    "tagline": "Breaking-change verdict",
    "title": "Schema Drift Diff",
    "domain": "quality",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "schema drift",
      "breaking change",
      "ddl diff",
      "json schema",
      "data contract"
    ]
  },
  {
    "category": "generate",
    "description": "Paste CREATE TABLE DDL (Snowflake, PostgreSQL, BigQuery, Databricks) and get an entity-relationship diagram with Mermaid and DBML export. Relationships inferred from column naming are dashed and labelled, never passed off as declared foreign keys.",
    "icon": "Database",
    "keywords": [
      "erd",
      "ddl",
      "diagram",
      "mermaid",
      "dbml",
      "schema",
      "data modeling"
    ],
    "primaryFor": "Schema design reviews, documenting warehouse models, dbt project onboarding",
    "slug": "erd-generator",
    "stages": [
      "transform",
      "warehouse"
    ],
    "tagline": "CREATE TABLE \u2192 diagram + Mermaid/DBML",
    "title": "ERD Generator from DDL",
    "domain": "schema",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "erd",
      "ddl",
      "diagram",
      "mermaid",
      "dbml",
      "schema",
      "data modeling"
    ]
  },
  {
    "category": "convert",
    "description": "Convert CREATE TABLE between Snowflake, PostgreSQL, BigQuery and Databricks with per-column loss warnings: VARIANT and ARRAY/STRUCT typing, VARCHAR length enforcement, identity columns, clustering redesign and keys that stop being enforced.",
    "icon": "ArrowLeftRight",
    "keywords": [
      "ddl",
      "convert",
      "snowflake",
      "bigquery",
      "postgres",
      "databricks",
      "migration"
    ],
    "primaryFor": "Warehouse migrations, schema porting, multi-engine platform work",
    "slug": "ddl-dialect-converter",
    "stages": [
      "warehouse",
      "transform"
    ],
    "tagline": "Snowflake/Postgres/BigQuery/Databricks DDL + loss warnings",
    "title": "DDL Dialect Converter",
    "domain": "schema",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "ddl",
      "convert",
      "snowflake",
      "bigquery",
      "postgres",
      "databricks",
      "migration"
    ]
  },
  {
    "category": "convert",
    "description": "Flatten nested JSON into a flat preview, choose which arrays to explode, see the array-explosion row multiplier measured on your sample, and get Snowflake LATERAL FLATTEN and BigQuery UNNEST SQL. NDJSON supported.",
    "icon": "FileJson",
    "keywords": [
      "json",
      "flatten",
      "snowflake",
      "bigquery",
      "unnest",
      "variant",
      "nested"
    ],
    "primaryFor": "API/Kafka ingestion, VARIANT/JSON landing tables, semi-structured modelling",
    "slug": "json-flattener",
    "stages": [
      "ingest",
      "transform"
    ],
    "tagline": "Nested JSON \u2192 flat rows + FLATTEN/UNNEST SQL",
    "title": "JSON Flattener + FLATTEN SQL",
    "domain": "formats",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "json",
      "flatten",
      "snowflake",
      "bigquery",
      "unnest",
      "variant",
      "nested"
    ]
  },
  {
    "category": "convert",
    "description": "Drop a .parquet file to inspect its schema, row groups, codecs, encodings, sizes and min/max/null statistics from the footer, entirely in your browser. 64 MB cap; footer metadata only, no row decoding.",
    "icon": "FileSpreadsheet",
    "keywords": [
      "parquet",
      "inspect",
      "metadata",
      "schema",
      "row group",
      "statistics",
      "footer"
    ],
    "primaryFor": "Lake file debugging, pruning/statistics checks, writer-setting audits",
    "slug": "parquet-file-inspector",
    "stages": [
      "store",
      "ingest"
    ],
    "tagline": "Schema, row groups, codecs, min/max \u2014 no upload",
    "title": "Parquet File Inspector",
    "domain": "formats",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "parquet",
      "inspect",
      "metadata",
      "schema",
      "row group",
      "statistics",
      "footer"
    ]
  },
  {
    "category": "cost",
    "description": "Enter consumer lag, produce rate and per-consumer throughput to get catch-up time, the parallelism a deadline needs, and whether the partition count caps you first. Handles hot-partition skew.",
    "icon": "Gauge",
    "keywords": [
      "kafka",
      "consumer lag",
      "catch up",
      "scaling",
      "partitions"
    ],
    "primaryFor": "Lag incident triage, consumer scaling decisions, partition-count reviews",
    "slug": "kafka-consumer-lag-calculator",
    "stages": [
      "ingest"
    ],
    "tagline": "Lag, drain rate, partition ceiling",
    "title": "Kafka Consumer Lag & Catch-Up Calculator",
    "domain": "streaming",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "kafka",
      "consumer lag",
      "catch up",
      "scaling",
      "partitions"
    ]
  },
  {
    "category": "sql",
    "description": "Paste SQL and get source tables, column-level lineage, a Mermaid graph and JSON export. CTEs, joins, CREATE TABLE AS, INSERT SELECT and dbt ref() supported; unresolved items listed honestly. 100% client-side.",
    "icon": "Code2",
    "keywords": [
      "sql",
      "lineage",
      "column lineage",
      "mermaid",
      "dbt"
    ],
    "primaryFor": "Tracing a wrong number, documenting legacy SQL, impact analysis before a schema change",
    "slug": "sql-lineage-extractor",
    "stages": [
      "transform",
      "serve"
    ],
    "tagline": "Table + column lineage from pasted SQL",
    "title": "SQL Lineage Extractor",
    "domain": "lineage",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "sql",
      "lineage",
      "column lineage",
      "mermaid",
      "dbt"
    ]
  },
  {
    "category": "sql",
    "description": "Scan CSV, JSON or SQL for email, phone, Aadhaar (Verhoeff checksum), PAN, payment cards (Luhn) and IFSC. Per-column risk report plus masking SQL. Nothing leaves the browser.",
    "icon": "ShieldCheck",
    "keywords": [
      "pii",
      "aadhaar",
      "pan",
      "masking",
      "privacy",
      "governance"
    ],
    "primaryFor": "Pre-sharing extract checks, masking-policy design, data-minimisation reviews",
    "slug": "pii-scanner",
    "stages": [
      "transform",
      "warehouse"
    ],
    "tagline": "Checksum-validated PII detection, in-browser",
    "title": "PII Scanner (CSV/JSON/SQL)",
    "domain": "lineage",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "pii",
      "aadhaar",
      "pan",
      "masking",
      "privacy",
      "governance"
    ]
  },
  {
    "category": "generate",
    "description": "Describe endpoint, auth and pagination; get a Python ingestion script with cursor/page/offset/Link pagination, retry with backoff and Retry-After, incremental watermark state and env-var secrets.",
    "icon": "FileCode2",
    "keywords": [
      "python",
      "api ingestion",
      "pagination",
      "watermark",
      "requests"
    ],
    "primaryFor": "Bootstrapping REST API ingestion, Airflow Python tasks, incremental-load design",
    "slug": "api-ingestion-code-generator",
    "stages": [
      "ingest"
    ],
    "tagline": "Python requests pipeline, production-shaped",
    "title": "API Ingestion Code Generator",
    "domain": "python-apis",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "python",
      "api ingestion",
      "pagination",
      "watermark",
      "requests"
    ]
  },
  {
    "category": "generate",
    "description": "Schema plus seed to FK-consistent CSV or SQL inserts. Customers/orders, events, SCD2 history and late-arriving presets. Same seed, same rows \u2014 reproducible fixtures.",
    "icon": "FileSpreadsheet",
    "keywords": [
      "synthetic data",
      "test data",
      "fixtures",
      "seed",
      "scd2"
    ],
    "primaryFor": "dbt seeds and model tests, pipeline integration fixtures, SCD2 and late-arriving test cases",
    "slug": "synthetic-test-data-generator",
    "stages": [
      "ingest",
      "transform"
    ],
    "tagline": "Seeded, FK-consistent CSV/SQL fixtures",
    "title": "Synthetic Test Data Generator",
    "domain": "python-apis",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19",
    "taskKeywords": [
      "synthetic data",
      "test data",
      "fixtures",
      "seed",
      "scd2"
    ]
  },
  {
    "addedAt": "2026-12-19",
    "category": "generate",
    "description": "Generate the dbt sources.yml freshness block with warn_after and error_after derived from pipeline cadence and upstream lag instead of guessed round numbers, plus the dbt source freshness check command.",
    "domain": "dbt",
    "icon": "Timer",
    "keywords": [
      "dbt",
      "source freshness",
      "warn_after",
      "error_after",
      "loaded_at_field",
      "sla"
    ],
    "kind": "Generator",
    "primaryFor": "Freshness SLAs, stale-source alerting, sources.yml setup",
    "slug": "dbt-source-freshness-config-generator",
    "stages": [
      "transform"
    ],
    "tagline": "warn_after / error_after from cadence",
    "taskKeywords": [
      "dbt source freshness warn_after error_after",
      "loaded_at_field freshness config"
    ],
    "title": "dbt Source Freshness Config Generator",
    "updatedAt": "2026-12-19"
  },
  {
    "addedAt": "2026-12-19",
    "category": "generate",
    "description": "Build dbt build --select commands with graph operators (+model, model+, @model), tag/path/state selectors, union vs intersection, exclude and slim-CI --state/--defer, with a plain-English reading.",
    "domain": "dbt",
    "icon": "GitBranch",
    "keywords": [
      "dbt",
      "select",
      "state:modified",
      "graph operators",
      "slim ci",
      "defer"
    ],
    "kind": "Builder",
    "primaryFor": "Slim CI, blast-radius rebuilds, selection syntax",
    "slug": "dbt-selection-syntax-builder",
    "stages": [
      "transform"
    ],
    "tagline": "--select with graph operators, read back in English",
    "taskKeywords": [
      "dbt select state modified plus syntax",
      "dbt graph operators plus model"
    ],
    "title": "dbt Selection Syntax Builder",
    "updatedAt": "2026-12-19"
  },
  {
    "addedAt": "2026-12-19",
    "category": "generate",
    "description": "Enumerate backfill logical dates DST-correctly in the DAG timezone, estimate wall-clock from max_active_runs and pool limits, check a target window, and get the exact airflow dags backfill CLI.",
    "domain": "airflow",
    "icon": "CalendarClock",
    "keywords": [
      "airflow",
      "backfill",
      "logical date",
      "max_active_runs",
      "catchup",
      "dst"
    ],
    "kind": "Calculator",
    "primaryFor": "Backfill planning, catchup sizing, parallelism decisions",
    "slug": "airflow-backfill-planner",
    "stages": [
      "transform"
    ],
    "tagline": "Run count, wall-clock and CLI before you backfill",
    "taskKeywords": [
      "airflow backfill how many runs",
      "airflow dags backfill max_active_runs"
    ],
    "title": "Airflow Backfill Planner",
    "updatedAt": "2026-12-19"
  },
  {
    "addedAt": "2026-12-19",
    "category": "generate",
    "description": "Turn start time, upstream lag, p95 duration and buffer into an SLA deadline with alert times, latest safe start, checker cron and dbt freshness handoff. DST and business-hours aware.",
    "domain": "airflow",
    "icon": "Gauge",
    "keywords": [
      "sla",
      "freshness",
      "deadline",
      "alert",
      "cron",
      "dst",
      "business hours"
    ],
    "kind": "Calculator",
    "primaryFor": "Freshness SLAs, deadline negotiation, alert timing",
    "slug": "pipeline-sla-freshness-deadline-calculator",
    "stages": [
      "transform",
      "serve"
    ],
    "tagline": "Start + lag + duration + buffer = defensible deadline",
    "taskKeywords": [
      "data pipeline sla calculator",
      "freshness deadline alert times"
    ],
    "title": "Pipeline SLA / Freshness Deadline Calculator",
    "updatedAt": "2026-12-19"
  },
  {
    "addedAt": "2026-12-19",
    "category": "cost",
    "description": "Estimate Cortex AI function cost from rows, tokens per row and editable credit rates, with per-1k-rows cost, sensitivity table and batch-vs-row-wise warehouse comparison. Verify rates before budgeting.",
    "domain": "cost",
    "icon": "Zap",
    "keywords": [
      "snowflake",
      "cortex",
      "ai",
      "tokens",
      "credits",
      "cost"
    ],
    "kind": "Calculator",
    "primaryFor": "Cortex budgeting, per-row AI cost checks, batching decisions",
    "slug": "snowflake-cortex-ai-cost-calculator",
    "stages": [
      "warehouse"
    ],
    "tagline": "Rows × tokens × rate, before finance asks",
    "taskKeywords": [
      "snowflake cortex ai pricing per token",
      "cortex ai_complete cost per row"
    ],
    "title": "Snowflake Cortex AI Cost Calculator",
    "updatedAt": "2026-12-19"
  },
  {
    "category": "convert",
    "description": "Drop a CSV, JSON array or NDJSON file and profile it entirely in your browser: null %, distinct count, type guess with confidence, min/max, top values, and verdicts on PK candidates, constant columns and mixed types. Nothing uploaded; 50,000-row cap stated.",
    "icon": "FileSpreadsheet",
    "keywords": [
      "data profiler",
      "csv profile",
      "json profile",
      "null percentage",
      "distinct count",
      "no upload"
    ],
    "primaryFor": "Ingestion discovery, feed validation, grain checks before modelling",
    "slug": "csv-json-data-profiler",
    "domain": "quality",
    "kind": "Profiler",
    "taskKeywords": ["data profiler", "csv profile", "json profile", "null percentage", "distinct count", "no upload"],
    "stages": [
      "ingest",
      "transform"
    ],
    "tagline": "Nulls, distinct, types — no upload",
    "title": "CSV/JSON Data Profiler",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "category": "generate",
    "description": "Set warn/error freshness thresholds from cadence plus observed upstream lag percentiles instead of round numbers, with an alert-fatigue check (expected alerts per month) and dbt source-freshness + SodaCL config output.",
    "icon": "Clock",
    "keywords": [
      "freshness sla",
      "dbt source freshness",
      "warn_after",
      "error_after",
      "lag percentile",
      "sodacl freshness"
    ],
    "primaryFor": "Freshness SLAs, alert tuning, dbt source configuration",
    "slug": "freshness-sla-threshold-calculator",
    "domain": "quality",
    "kind": "Calculator",
    "taskKeywords": ["freshness sla", "dbt source freshness", "warn_after", "error_after", "lag percentile", "sodacl freshness"],
    "stages": [
      "ingest",
      "transform"
    ],
    "tagline": "Thresholds from observed lag",
    "title": "Freshness SLA Threshold Calculator",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "category": "sql",
    "description": "Paste CSV, pick the grain columns, and see duplicate groups, excess rows and NULL-key rows in the sample — plus keep-latest SQL per dialect: QUALIFY ROW_NUMBER for Snowflake/BigQuery/DuckDB, ranked subquery for PostgreSQL/Redshift.",
    "icon": "Database",
    "keywords": [
      "dedupe",
      "duplicate rows",
      "keep latest",
      "qualify row_number",
      "grain",
      "unique key"
    ],
    "primaryFor": "Grain debugging, staging dedupe, duplicate root-cause measurement",
    "slug": "dedupe-key-analyser",
    "domain": "quality",
    "kind": "Checker",
    "taskKeywords": ["dedupe", "duplicate rows", "keep latest", "qualify row_number", "grain", "unique key"],
    "stages": [
      "ingest",
      "transform"
    ],
    "tagline": "Duplicate groups + keep-latest SQL",
    "title": "Dedupe Key Analyser",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "category": "sql",
    "description": "Generate the expire-then-insert SCD Type 2 pattern for warehouse SQL: natural keys, tracked columns, NULL-safe IS DISTINCT FROM change detection or hash-diff, is_current bookkeeping and an idempotent re-run guard. Snowflake, BigQuery, PostgreSQL, Databricks.",
    "icon": "Database",
    "keywords": [
      "scd type 2",
      "slowly changing dimension",
      "merge",
      "effective dating",
      "hash diff",
      "is_current"
    ],
    "primaryFor": "Dimension history outside dbt, warehouse-native pipelines, migrations",
    "slug": "scd-type-2-merge-generator",
    "domain": "schema",
    "kind": "Generator",
    "taskKeywords": ["scd type 2", "slowly changing dimension", "merge", "effective dating", "hash diff", "is_current"],
    "stages": [
      "transform",
      "warehouse"
    ],
    "tagline": "Expire-then-insert dimension history",
    "title": "SCD Type 2 MERGE Generator",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "category": "sql",
    "description": "Table plus access pattern in, platform DDL out: BigQuery PARTITION BY + CLUSTER BY, Snowflake CLUSTER BY, Databricks liquid clustering, PostgreSQL declarative partitioning — with over-partitioning, tiny-partition and high-cardinality cluster-key warnings.",
    "icon": "Gauge",
    "keywords": [
      "partitioning",
      "clustering",
      "bigquery partition by",
      "snowflake cluster by",
      "liquid clustering",
      "partition pruning"
    ],
    "primaryFor": "Fact-table layout, scan-cost reduction, warehouse physical design",
    "slug": "partitioning-clustering-ddl-generator",
    "domain": "schema",
    "kind": "Generator",
    "taskKeywords": ["partitioning", "clustering", "bigquery partition by", "snowflake cluster by", "liquid clustering", "partition pruning"],
    "stages": [
      "warehouse"
    ],
    "tagline": "Platform DDL + anti-pattern warnings",
    "title": "Partitioning / Clustering DDL Generator",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "category": "generate",
    "description": "Paste CREATE TABLE DDL (Snowflake, PostgreSQL, BigQuery, Databricks) and get a data dictionary in three formats: Markdown with description slots, CSV for catalog import, and dbt schema.yml with not_null/unique tests derived from your constraints. COMMENTs become descriptions; gaps stay honest TODOs.",
    "icon": "FileCode2",
    "keywords": [
      "data dictionary",
      "ddl documentation",
      "dbt schema.yml",
      "column descriptions",
      "metadata"
    ],
    "primaryFor": "Schema documentation, dbt onboarding, catalog population",
    "slug": "data-dictionary-generator",
    "domain": "schema",
    "kind": "Generator",
    "taskKeywords": ["data dictionary", "ddl documentation", "dbt schema.yml", "column descriptions", "metadata"],
    "stages": [
      "transform",
      "warehouse"
    ],
    "tagline": "DDL → Markdown, CSV, dbt YAML",
    "title": "Data Dictionary Generator",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "slug": "avro-schema-compatibility-checker",
    "title": "Avro Schema Compatibility Checker",
    "icon": "Braces",
    "tagline": "Old vs new schema → BACKWARD / FORWARD / FULL verdict",
    "description": "Paste old and new Avro schemas and get the Schema Registry compatibility verdict with every breaking field, missing default and enum symbol named. Aliases, unions, promotions and recursive records handled, entirely in your browser.",
    "primaryFor": "Schema evolution reviews, pre-registration checks, debugging Schema Registry 409s",
    "category": "convert",
    "domain": "formats",
    "kind": "Checker",
    "stages": [
      "ingest",
      "transform"
    ],
    "keywords": [
      "avro",
      "schema compatibility",
      "backward",
      "forward",
      "schema registry",
      "schema evolution"
    ],
    "taskKeywords": [
      "avro schema compatibility backward forward",
      "schema registry 409 incompatible schema fix",
      "add field avro default backward compatible"
    ],
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "slug": "csv-delimiter-encoding-detector",
    "title": "CSV Delimiter / Encoding Detector & Repair",
    "icon": "FileSpreadsheet",
    "tagline": "Messy CSV → detected dialect + repaired download",
    "description": "Paste or drop a messy CSV to detect its real delimiter and encoding — Excel semicolons, BOM, decimal commas, mojibake, ragged rows, duplicate headers — and download a repaired file. Nothing is uploaded.",
    "primaryFor": "File ingestion debugging, Excel-export cleanup, loader file-format settings",
    "category": "convert",
    "domain": "formats",
    "kind": "Inspector",
    "stages": [
      "ingest"
    ],
    "keywords": [
      "csv",
      "delimiter detection",
      "encoding",
      "bom",
      "decimal comma",
      "ragged rows",
      "mojibake"
    ],
    "taskKeywords": [
      "csv delimiter detection broken file",
      "excel semicolon csv loads as one column",
      "csv bom first column name fix"
    ],
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "slug": "kafka-topic-config-generator",
    "title": "Kafka Topic Config Generator",
    "icon": "Workflow",
    "tagline": "Throughput + retention + durability → topic config",
    "description": "Turn throughput, retention and durability needs into a kafka-topics.sh command with retention.ms, segment.bytes and min.insync.replicas, matching producer acks, a storage estimate and durability-trap warnings.",
    "primaryFor": "New topic design, durability reviews, retention/storage sizing",
    "category": "generate",
    "domain": "streaming",
    "kind": "Generator",
    "stages": [
      "ingest",
      "store"
    ],
    "keywords": [
      "kafka",
      "topic config",
      "retention.ms",
      "min.insync.replicas",
      "acks",
      "replication"
    ],
    "taskKeywords": [
      "kafka topic config retention ms example",
      "acks all min insync replicas durability",
      "kafka-topics.sh create topic config"
    ],
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "slug": "pyspark-snippet-generator",
    "title": "PySpark Snippet Generator",
    "icon": "Code2",
    "tagline": "Operation picker → PySpark + Spark SQL equivalent",
    "description": "Pick read, partitioned write, dedupe-latest, window rank, aggregate, broadcast join or Delta MERGE and get runnable PySpark with your table, keys and path — plus the Spark SQL equivalent alongside.",
    "primaryFor": "Spark job bootstrapping, dedupe/upsert patterns, learning DataFrame vs SQL",
    "category": "generate",
    "domain": "streaming",
    "kind": "Generator",
    "stages": [
      "transform",
      "ingest"
    ],
    "keywords": [
      "pyspark",
      "spark sql",
      "dedupe",
      "row_number",
      "delta merge",
      "broadcast join"
    ],
    "taskKeywords": [
      "pyspark read parquet dedupe example code",
      "pyspark keep latest row per key",
      "delta merge pyspark upsert example"
    ],
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "slug": "data-masking-sql-generator",
    "title": "Data Masking SQL Generator",
    "icon": "ShieldCheck",
    "tagline": "Column + strategy → masking SQL + Snowflake policy DDL",
    "description": "List sensitive columns with a strategy each (hash, partial, redact, date-truncate, bucket) and get masking SQL for Snowflake, BigQuery, Postgres, DuckDB or Redshift — plus Snowflake CREATE MASKING POLICY DDL with role-conditional unmasking.",
    "primaryFor": "PII governance, masking-policy rollout, shareable extracts",
    "category": "generate",
    "domain": "lineage",
    "kind": "Generator",
    "stages": [
      "warehouse",
      "serve"
    ],
    "keywords": [
      "data masking",
      "snowflake masking policy",
      "pii",
      "hash",
      "dynamic masking",
      "governance"
    ],
    "taskKeywords": [
      "snowflake masking policy example",
      "mask email phone sql hash partial",
      "dynamic data masking role based"
    ],
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "category": "convert",
    "description": "Pick a common SQL pattern (filter, group-by, join, dedupe-latest, CASE WHEN, LAG, pivot, union + top-N) and get equivalent pandas, Polars and PySpark code side by side, with NULL, duplicate-key and tiebreaker traps called out. Pattern translation, honestly not a SQL parser.",
    "icon": "ArrowLeftRight",
    "keywords": [
      "sql to pandas",
      "sql to pyspark",
      "polars groupby",
      "pandas row_number dedupe",
      "dataframe equivalents"
    ],
    "primaryFor": "Moving warehouse logic into Python, pandas-to-Polars/PySpark migration, interview prep on DataFrame idioms",
    "slug": "sql-to-pandas-polars-pyspark-converter",
    "domain": "python-apis",
    "kind": "Converter",
    "taskKeywords": ["sql to pandas", "sql to pyspark", "polars groupby", "pandas row_number dedupe", "dataframe equivalents"],
    "stages": [
      "transform"
    ],
    "tagline": "Eight SQL patterns, three DataFrame engines",
    "title": "SQL to pandas / Polars / PySpark Converter",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "category": "convert",
    "description": "Paste a JSON API response (headers optional) to detect cursor/page/offset/next-URL/Link-header pagination, inventory every field path with types and null rates, and get a warehouse flatten plan. Client-side only, sensitive examples redacted.",
    "icon": "FileJson",
    "keywords": [
      "api response",
      "pagination detection",
      "cursor pagination",
      "json profile",
      "flatten json"
    ],
    "primaryFor": "Scoping a new API ingestion, debugging pagination loops, designing the raw-to-flattened landing shape",
    "slug": "api-response-profiler",
    "domain": "python-apis",
    "kind": "Profiler",
    "taskKeywords": ["api response", "pagination detection", "cursor pagination", "json profile", "flatten json"],
    "stages": [
      "ingest"
    ],
    "tagline": "Pagination shape + field inventory from one JSON page",
    "title": "API Response Profiler",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "category": "convert",
    "description": "Convert date/time format codes between Python strftime, Snowflake, BigQuery and Postgres token by token, with a live rendered example, the full mapping table, and warnings for the MM/MI trap, fractional seconds and missing equivalents.",
    "icon": "Clock",
    "keywords": [
      "strftime",
      "snowflake date format",
      "to_char",
      "bigquery format_date",
      "postgres date format",
      "hh24 mi"
    ],
    "primaryFor": "COPY INTO file formats, Python-to-warehouse partition paths, fixing silent timestamp parse bugs",
    "slug": "date-format-code-converter",
    "domain": "regex-time",
    "kind": "Converter",
    "taskKeywords": ["strftime", "snowflake date format", "to_char", "bigquery format_date", "postgres date format", "hh24 mi"],
    "stages": [
      "transform",
      "warehouse"
    ],
    "tagline": "strftime ↔ Snowflake ↔ BigQuery ↔ Postgres, live example",
    "title": "Date Format Code Converter",
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "slug": "sql-anti-pattern-linter",
    "title": "SQL Anti-Pattern Linter",
    "tagline": "Slow or silently wrong? Flag it",
    "description": "Paste SQL and get heuristic findings for SELECT *, NOT IN NULL traps, function-wrapped filter columns, OR joins and DISTINCT-masked fan-out, each with the rewrite and a guide link.",
    "primaryFor": "Query review, slow-query triage, pre-merge SQL checks",
    "category": "sql",
    "domain": "sql",
    "kind": "Checker",
    "stages": [
      "transform",
      "warehouse"
    ],
    "icon": "ScanSearch",
    "keywords": [
      "anti pattern",
      "linter",
      "not in",
      "select star",
      "slow query"
    ],
    "taskKeywords": [
      "why is my snowflake query slow",
      "sql anti pattern linter",
      "not in returns no rows"
    ],
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "slug": "join-visualiser",
    "title": "JOIN Visualiser & Type Picker",
    "tagline": "INNER/LEFT/FULL/ANTI/SEMI rows",
    "description": "Paste two sample tables and see exact result rows for every join type, including NULL-key and duplicate-key fan-out behaviour, with generated NOT EXISTS/EXISTS SQL for anti and semi joins.",
    "primaryFor": "Join semantics, anti-join dedupe, reconciliation design",
    "category": "sql",
    "domain": "sql",
    "kind": "Builder",
    "stages": [
      "transform",
      "serve"
    ],
    "icon": "Split",
    "keywords": [
      "join",
      "anti join",
      "semi join",
      "not exists",
      "fan out"
    ],
    "taskKeywords": [
      "left anti join vs not exists",
      "semi join exists example",
      "join duplicate rows fan out"
    ],
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "slug": "date-spine-generator",
    "title": "Date Spine / Calendar Generator",
    "tagline": "dim_date with fiscal columns",
    "description": "Generate a date dimension for Snowflake, BigQuery, Postgres or DuckDB with date_key, ISO day-of-week, weekend flag, fiscal year/quarter/month and holiday placeholder columns, plus a computed preview.",
    "primaryFor": "Date dimensions, fiscal calendars, gap-filled time series",
    "category": "generate",
    "domain": "sql",
    "kind": "Generator",
    "stages": [
      "warehouse",
      "transform"
    ],
    "icon": "CalendarClock",
    "keywords": [
      "date spine",
      "date dimension",
      "dim_date",
      "fiscal calendar",
      "generate_series"
    ],
    "taskKeywords": [
      "date dimension sql generator",
      "fiscal calendar table snowflake",
      "date spine generate_series"
    ],
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "slug": "dynamic-table-generator",
    "title": "Dynamic Table DDL + Target-Lag Estimator",
    "tagline": "TARGET_LAG priced, not guessed",
    "description": "Generate CREATE DYNAMIC TABLE DDL with target lag, refresh mode and clustering, plus a labelled refresh-cost range from editable assumptions and refresh-history checks.",
    "primaryFor": "Near-real-time aggregates, dynamic table vs dbt decisions",
    "category": "generate",
    "domain": "snowflake",
    "kind": "Generator",
    "stages": [
      "transform",
      "warehouse"
    ],
    "icon": "Repeat",
    "keywords": [
      "dynamic table",
      "target lag",
      "refresh cost",
      "downstream"
    ],
    "taskKeywords": [
      "dynamic table snowflake target lag example",
      "dynamic table refresh cost",
      "create dynamic table ddl"
    ],
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "slug": "snowflake-rbac-grant-generator",
    "title": "Snowflake RBAC Grant Generator",
    "tagline": "Reader/transformer/loader presets",
    "description": "Generate least-privilege Snowflake GRANT SQL from reader, transformer and loader presets, with future grants, role hierarchy, grant-option warnings and audit queries.",
    "primaryFor": "Access design, onboarding roles, access reviews",
    "category": "generate",
    "domain": "snowflake",
    "kind": "Generator",
    "stages": [
      "warehouse"
    ],
    "icon": "KeyRound",
    "keywords": [
      "rbac",
      "grant",
      "future grants",
      "least privilege",
      "roles"
    ],
    "taskKeywords": [
      "snowflake grant privileges script",
      "snowflake future grants example",
      "snowflake rbac role design"
    ],
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  {
    "slug": "snowpipe-cost-calculator",
    "title": "Snowpipe File-Sizing & Cost Calculator",
    "tagline": "File shape is a pricing decision",
    "description": "Estimate Snowpipe cost from files per day and average file size at editable rates, get small-file consolidation advice, and compare auto-ingest, REST, Streaming and scheduled COPY INTO.",
    "primaryFor": "Ingestion design, small-file cost, pipe vs COPY decisions",
    "category": "cost",
    "domain": "snowflake",
    "kind": "Calculator",
    "stages": [
      "ingest",
      "warehouse"
    ],
    "icon": "Gauge",
    "keywords": [
      "snowpipe",
      "file size",
      "ingestion cost",
      "copy into"
    ],
    "taskKeywords": [
      "snowpipe cost calculator",
      "snowpipe file size best practice",
      "snowpipe vs copy into cost"
    ],
    "addedAt": "2026-12-19",
    "updatedAt": "2026-12-19"
  },
  // Batch T3+T4 (20 Dec 2026): 45 tools, noindex behind AdSense gate.
{
  "category": "sql",
  "description": "Generate PIVOT and UNPIVOT SQL for Snowflake, BigQuery and Postgres from row keys, pivot column and values, plus the portable CASE-aggregation fallback and dbt_utils variant.",
  "icon": "Table",
  "keywords": [
    "pivot",
    "unpivot",
    "snowflake",
    "bigquery",
    "conditional aggregation"
  ],
  "primaryFor": "Quarterly/status reshaping, wide report tables, melting monthly columns",
  "slug": "sql-pivot-generator",
  "stages": [
    "transform",
    "serve"
  ],
  "tagline": "Rows \u2194 columns, three dialects",
  "title": "SQL Pivot / Unpivot Generator",
  "domain": "sql",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "pivot sql",
    "unpivot",
    "rows to columns"
  ]
},
{
  "category": "sql",
  "description": "Paste SQL for a plain-English clause breakdown with tables, CTEs, joins and subqueries inventoried and trap shapes flagged. A reading aid, explicitly not an execution plan.",
  "icon": "ScanSearch",
  "keywords": [
    "explain sql",
    "clause breakdown",
    "cte",
    "join",
    "subquery"
  ],
  "primaryFor": "Understanding inherited queries, code review, learning SQL structure",
  "slug": "sql-query-explainer",
  "stages": [
    "transform",
    "serve"
  ],
  "tagline": "Clause-by-clause breakdown",
  "title": "SQL Query Explainer",
  "domain": "sql",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "explain this sql",
    "understand query"
  ]
},
{
  "category": "sql",
  "description": "Turn condition \u2192 label rules into searched or simple CASE SQL with ELSE handling, heuristic numeric-band overlap/gap checks and evaluated test rows.",
  "icon": "Split",
  "keywords": [
    "case when",
    "bucketing",
    "bands",
    "tiers"
  ],
  "primaryFor": "Age bands, SLA tiers, status mappings, segmentation",
  "slug": "sql-case-when-generator",
  "stages": [
    "transform",
    "serve"
  ],
  "tagline": "Bucketing rules \u2192 SQL + tests",
  "title": "CASE WHEN Generator",
  "domain": "sql",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "case when generator",
    "bucket sql"
  ]
},
{
  "category": "sql",
  "description": "Generate recursive CTE SQL for org charts, BOMs and category trees with depth, path and cycle guard for Snowflake, Postgres, BigQuery and DuckDB, plus CONNECT BY comparison and orphan/cycle checks.",
  "icon": "GitBranch",
  "keywords": [
    "recursive cte",
    "hierarchy",
    "connect by",
    "org chart"
  ],
  "primaryFor": "Org charts, category trees, bill of materials",
  "slug": "recursive-cte-generator",
  "stages": [
    "transform"
  ],
  "tagline": "Hierarchy SQL with cycle guard",
  "title": "Recursive CTE Generator",
  "domain": "sql",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "recursive cte hierarchy",
    "flatten tree sql"
  ]
},
{
  "category": "cost",
  "description": "Heuristic clustering-key advice from table size, column cardinality and filter share: candidate key order, when not to cluster, and reclustering cost warnings.",
  "icon": "Layers",
  "keywords": [
    "clustering key",
    "micro-partition",
    "pruning",
    "reclustering"
  ],
  "primaryFor": "Pruning decisions on large Snowflake tables, key column choice",
  "slug": "snowflake-clustering-key-advisor",
  "stages": [
    "warehouse"
  ],
  "tagline": "Cluster or not \u2014 heuristic verdict",
  "title": "Snowflake Clustering Key Advisor",
  "domain": "snowflake",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "snowflake clustering key",
    "should i cluster"
  ]
},
{
  "category": "cost",
  "description": "Estimate Time Travel, Fail-safe and clone-divergence storage cost from table size, daily churn and retention days, with editable storage rates and a retention sweep.",
  "icon": "History",
  "keywords": [
    "time travel",
    "fail-safe",
    "retention",
    "clone",
    "storage cost"
  ],
  "primaryFor": "Retention policy decisions, storage budgeting, clone hygiene",
  "slug": "snowflake-time-travel-cost-calculator",
  "stages": [
    "warehouse",
    "store"
  ],
  "tagline": "Retained churn, priced",
  "title": "Time Travel & Fail-safe Cost Calculator",
  "domain": "snowflake",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "time travel cost",
    "retention days cost"
  ]
},
{
  "category": "cost",
  "description": "Compare AUTO_SUSPEND settings against the 60-second resume minimum: billed idle time, monthly credits and savings vs never suspending, with editable credit price.",
  "icon": "Timer",
  "keywords": [
    "auto_suspend",
    "idle",
    "resume minimum",
    "credits"
  ],
  "primaryFor": "BI/ETL warehouse idle-cost tuning",
  "slug": "snowflake-auto-suspend-calculator",
  "stages": [
    "warehouse"
  ],
  "tagline": "Idle gaps vs 60s resume minimum",
  "title": "Warehouse Auto-Suspend Savings Calculator",
  "domain": "snowflake",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "auto suspend best setting",
    "idle warehouse cost"
  ]
},
{
  "category": "generate",
  "description": "Declare the grain, measures and dimensions and generate fact/dimension DDL with surrogate keys, unknown-member rows, dbt schema YAML with grain/relationship tests and an example query.",
  "icon": "Star",
  "keywords": [
    "star schema",
    "dimensional model",
    "fact",
    "dimension",
    "grain"
  ],
  "primaryFor": "Dimensional modelling, new marts, dbt model scaffolding",
  "slug": "star-schema-generator",
  "stages": [
    "transform",
    "warehouse"
  ],
  "tagline": "Grain-first fact/dim DDL + dbt YAML",
  "title": "Star Schema Generator",
  "domain": "schema",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "star schema example",
    "fact dimension ddl"
  ]
},
{
  "category": "generate",
  "description": "Generate NULL-safe MD5/SHA-256 surrogate key expressions for Snowflake, BigQuery, Postgres, DuckDB and Spark, with separator/length-prefix options and the dbt_utils variant.",
  "icon": "KeyRound",
  "keywords": [
    "surrogate key",
    "hash key",
    "md5",
    "sha2",
    "dbt_utils"
  ],
  "primaryFor": "Deterministic dimension/fact keys, dedupe keys",
  "slug": "surrogate-hash-key-generator",
  "stages": [
    "transform",
    "warehouse"
  ],
  "tagline": "NULL-safe MD5/SHA2 key expressions",
  "title": "Surrogate / Hash Key Generator",
  "domain": "schema",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "surrogate key hash",
    "md5 key sql"
  ]
},
{
  "addedAt": "2026-12-20",
  "category": "generate",
  "description": "Paste a dbt schema.yml and lint it for missing grain tests, undocumented models and columns, sources without freshness, broken relationships tests, layer-prefix naming and tests/data_tests mixing. 100% in-browser.",
  "domain": "dbt",
  "icon": "ListChecks",
  "keywords": [
    "dbt",
    "schema.yml",
    "linter",
    "best practices",
    "grain tests",
    "freshness"
  ],
  "kind": "Linter",
  "primaryFor": "PR review of schema.yml, project health audits, onboarding to an inherited dbt project",
  "slug": "dbt-project-linter",
  "stages": [
    "transform"
  ],
  "tagline": "Grain tests, descriptions, freshness \u2014 checked",
  "taskKeywords": [
    "dbt schema.yml best practices check",
    "dbt project linter"
  ],
  "title": "dbt Project Linter (schema.yml)",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "convert",
  "description": "Paste target/manifest.json (no upload, 5 MB cap) to list the full dbt graph, find orphans and cycles, and get upstream/downstream impact for any model, source, test or exposure, with Mermaid export.",
  "domain": "dbt",
  "icon": "GitBranch",
  "keywords": [
    "dbt",
    "manifest.json",
    "lineage",
    "impact analysis",
    "downstream",
    "orphans"
  ],
  "kind": "Viewer",
  "primaryFor": "Blast-radius checks before changing a model, lineage without dbt Cloud or a docs server",
  "slug": "dbt-manifest-lineage-viewer",
  "stages": [
    "transform",
    "serve"
  ],
  "tagline": "Manifest graph + impact, no upload",
  "taskKeywords": [
    "dbt lineage without dbt cloud",
    "manifest.json downstream impact"
  ],
  "title": "dbt Manifest Lineage Viewer",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "generate",
  "description": "Generate exposures.yml with owner, maturity and depends_on wiring, plus a MetricFlow semantic model skeleton \u2014 entities, dimensions, measures and simple metrics \u2014 from one form.",
  "domain": "dbt",
  "icon": "Braces",
  "keywords": [
    "dbt",
    "exposures",
    "semantic model",
    "metricflow",
    "metrics",
    "yaml"
  ],
  "kind": "Generator",
  "primaryFor": "Declaring dashboard dependencies, starting a semantic layer, owner/maturity hygiene",
  "slug": "dbt-exposures-semantic-yaml-generator",
  "stages": [
    "transform",
    "serve"
  ],
  "tagline": "Exposures + semantic model YAML, wired",
  "taskKeywords": [
    "dbt exposures example yaml",
    "dbt semantic model yaml generator"
  ],
  "title": "dbt Exposures & Semantic Model YAML Generator",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "generate",
  "description": "Render dbt Jinja macros and model templates in the browser with a documented-subset engine: if/for/set/macro, named filters, and ref/source/config/var/env_var/is_incremental stubs. Unsupported constructs refused by name.",
  "domain": "dbt",
  "icon": "Code2",
  "keywords": [
    "dbt",
    "jinja",
    "macro",
    "playground",
    "render sql",
    "ref",
    "source"
  ],
  "kind": "Playground",
  "primaryFor": "Checking macro comma placement and incremental branches without a dbt project",
  "slug": "dbt-jinja-macro-playground",
  "stages": [
    "transform"
  ],
  "tagline": "Render macros with dbt stubs, honest subset",
  "taskKeywords": [
    "test dbt jinja macro online",
    "dbt macro render sql"
  ],
  "title": "dbt Jinja Macro Playground",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "generate",
  "description": "Enter retries, retry_delay, exponential backoff, task duration, execution_timeout and SLA to get the attempt-by-attempt timeline, worst-case runtime, success probability and a default_args snippet.",
  "domain": "airflow",
  "icon": "Timer",
  "keywords": [
    "airflow",
    "retries",
    "exponential backoff",
    "retry_delay",
    "execution_timeout",
    "sla"
  ],
  "kind": "Calculator",
  "primaryFor": "Retry config reviews, SLA feasibility, timeout sizing",
  "slug": "airflow-retry-timeout-calculator",
  "stages": [
    "transform"
  ],
  "tagline": "Attempt timeline, worst case vs SLA",
  "taskKeywords": [
    "airflow retries exponential backoff config",
    "airflow retry_delay worst case"
  ],
  "title": "Airflow Retry & Timeout Calculator",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "generate",
  "description": "Build Airflow connection URIs and AIRFLOW_CONN_ env vars for Postgres, MySQL, Snowflake, AWS, HTTP, Redis, Mongo and SSH. Password percent-encoded and masked by default; Extra JSON encoded into the query string.",
  "domain": "airflow",
  "icon": "KeyRound",
  "keywords": [
    "airflow",
    "connection uri",
    "AIRFLOW_CONN",
    "snowflake",
    "postgres",
    "secrets"
  ],
  "kind": "Builder",
  "primaryFor": "Connection setup, env-var deployment, debugging URI format without sharing passwords",
  "slug": "airflow-connection-uri-builder",
  "stages": [
    "ingest",
    "transform"
  ],
  "tagline": "Connection URI + env var, masked first",
  "taskKeywords": [
    "airflow connection uri format postgres snowflake",
    "AIRFLOW_CONN env var"
  ],
  "title": "Airflow Connection URI Builder",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "convert",
  "description": "Paste Airflow DAG Python to list tasks, dependencies, parallel layers, orphans and cycles with Mermaid export. Static text parse only \u2014 code is never executed, imported or uploaded.",
  "domain": "airflow",
  "icon": "Workflow",
  "keywords": [
    "airflow",
    "dag",
    "dependencies",
    "graph",
    "orphan tasks",
    "mermaid"
  ],
  "kind": "Visualiser",
  "primaryFor": "DAG code review, inheriting undocumented DAGs, PR graph diagrams",
  "slug": "dag-dependency-visualiser",
  "stages": [
    "transform"
  ],
  "tagline": "Task graph from code, never executed",
  "taskKeywords": [
    "visualise airflow dag dependencies",
    "airflow dag graph from code"
  ],
  "title": "DAG Dependency Visualiser",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "generate",
  "description": "Size KubernetesPodOperator CPU/memory requests and limits, total them across concurrent pods, check pods-per-node fit, and generate the operator snippet with a namespace/RBAC checklist.",
  "domain": "airflow",
  "icon": "Cloud",
  "keywords": [
    "kubernetes",
    "KubernetesPodOperator",
    "airflow",
    "requests",
    "limits",
    "resources"
  ],
  "kind": "Calculator",
  "primaryFor": "Pod sizing for dbt/Spark tasks, node capacity checks, RBAC setup",
  "slug": "kubernetes-pod-operator-calculator",
  "stages": [
    "transform"
  ],
  "tagline": "Requests, limits, pods per node, snippet",
  "taskKeywords": [
    "kubernetes pod operator resources example",
    "airflow container_resources requests limits"
  ],
  "title": "KubernetesPodOperator Resource Calculator",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "convert",
  "description": "Lint table, column and dbt model names for snake_case, stg_/int_/fct_/dim_ layer prefixes, reserved words per dialect (Snowflake/Postgres/BigQuery), length limits and boolean/timestamp suffixes, with a corrected list.",
  "domain": "schema",
  "icon": "ScanSearch",
  "keywords": [
    "naming conventions",
    "snake_case",
    "dbt",
    "reserved words",
    "fct",
    "dim",
    "stg"
  ],
  "kind": "Linter",
  "primaryFor": "Naming standards enforcement, schema reviews, pre-migration name audits",
  "slug": "naming-convention-linter",
  "domain": "quality",
  "stages": [
    "transform",
    "warehouse"
  ],
  "tagline": "snake_case, prefixes, reserved words",
  "taskKeywords": [
    "dbt naming conventions checker",
    "warehouse reserved words checker"
  ],
  "title": "Naming Convention Linter & Converter",
  "updatedAt": "2026-12-20"
},
{
  "slug": "cloud-egress-cost-calculator",
  "title": "Cloud Egress & Cross-Region Transfer Calculator",
  "icon": "ArrowLeftRight",
  "tagline": "Replicate, federate, or pay transfer",
  "description": "Price egress and cross-region transfer with editable rates, then compare paying per read against replicating data near its consumers, with the break-even volume.",
  "primaryFor": "Cross-region architecture reviews, partner-feed pricing, replication decisions",
  "category": "cost",
  "domain": "cost",
  "kind": "Calculator",
  "stages": [
    "store",
    "serve"
  ],
  "keywords": [
    "egress",
    "data transfer",
    "cross region",
    "replication"
  ],
  "taskKeywords": [
    "aws data transfer egress cost calculator",
    "cross region transfer cost"
  ],
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20"
},
{
  "slug": "azure-fabric-capacity-calculator",
  "title": "Azure Fabric / Synapse Capacity Calculator",
  "icon": "Gauge",
  "tagline": "CU cost and pause savings",
  "description": "Estimate Fabric or Synapse capacity cost from capacity units, active hours and an editable rate, with pause/resume savings and reserved-discount effect.",
  "primaryFor": "Fabric sizing, pause-schedule decisions, reserved-capacity business cases",
  "category": "cost",
  "domain": "cost",
  "kind": "Calculator",
  "stages": [
    "warehouse",
    "serve"
  ],
  "keywords": [
    "fabric",
    "synapse",
    "capacity units",
    "cu",
    "pause"
  ],
  "taskKeywords": [
    "fabric capacity pricing calculator f64",
    "synapse capacity cost"
  ],
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20"
},
{
  "slug": "ingestion-tool-cost-estimator",
  "title": "Ingestion Tool Cost Estimator \u2014 Managed vs DIY",
  "icon": "ArrowLeftRight",
  "tagline": "MAR pricing vs engineer hours",
  "description": "Compare managed ingestion pricing (monthly active rows plus connectors) against self-hosted/DIY pipeline cost including engineer hours, with break-even volume. Editable rates.",
  "primaryFor": "Build-vs-buy ingestion decisions, connector budget reviews",
  "category": "cost",
  "domain": "cost",
  "kind": "Calculator",
  "stages": [
    "ingest"
  ],
  "keywords": [
    "fivetran",
    "airbyte",
    "monthly active rows",
    "ingestion cost",
    "elt"
  ],
  "taskKeywords": [
    "fivetran pricing mar calculator",
    "ingestion tool cost comparison"
  ],
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20"
},
{
  "slug": "storage-lifecycle-savings-calculator",
  "title": "Storage Lifecycle & Tiering Savings Calculator",
  "icon": "Layers",
  "tagline": "Tier by age, mind retrieval",
  "description": "Model hot/warm/cold/archive tiering savings from your age distribution with editable rates and retrieval fees, plus an S3-style lifecycle policy skeleton.",
  "primaryFor": "Lake storage cost reviews, lifecycle policy design",
  "category": "cost",
  "domain": "cost",
  "kind": "Calculator",
  "stages": [
    "store"
  ],
  "keywords": [
    "s3 lifecycle",
    "tiering",
    "glacier",
    "archive",
    "storage cost"
  ],
  "taskKeywords": [
    "s3 lifecycle policy savings calculator",
    "storage tiering savings"
  ],
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20"
},
{
  "slug": "bi-dashboard-query-cost-calculator",
  "title": "BI Dashboard Query-Cost Calculator",
  "icon": "Calculator",
  "tagline": "Cache hit rate vs warehouse bill",
  "description": "Price dashboard query workloads with result-cache and BI-cache hit rates modelled separately, cache ROI, scan size and cost per dashboard. Editable rates.",
  "primaryFor": "BI cost reviews, cache/extract decisions, dashboard chargeback",
  "category": "cost",
  "domain": "cost",
  "kind": "Calculator",
  "stages": [
    "warehouse",
    "serve"
  ],
  "keywords": [
    "dashboard cost",
    "bi cache",
    "result cache",
    "query cost"
  ],
  "taskKeywords": [
    "dashboard query cost snowflake bigquery",
    "bi cache roi"
  ],
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20"
},
{
  "slug": "great-expectations-suite-generator",
  "title": "Great Expectations Suite Generator",
  "icon": "ShieldCheck",
  "tagline": "Suite JSON + checkpoint + SodaCL",
  "description": "Generate a Great Expectations expectation suite JSON from columns and rules, with a checkpoint skeleton and the SodaCL equivalent side by side.",
  "primaryFor": "Bootstrapping data-quality suites, GX vs Soda evaluations",
  "category": "generate",
  "domain": "quality",
  "kind": "Generator",
  "stages": [
    "transform",
    "warehouse"
  ],
  "keywords": [
    "great expectations",
    "expectation suite",
    "checkpoint",
    "data quality"
  ],
  "taskKeywords": [
    "great expectations suite example",
    "expectation suite json generator"
  ],
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20"
},
{
  "slug": "referential-integrity-checker",
  "title": "Referential Integrity Checker \u2014 Orphan Keys Both Ways",
  "icon": "Network",
  "tagline": "Orphans in both directions",
  "description": "Paste parent and child CSVs, pick key columns, and get orphan keys in both directions plus anti-join SQL and the dbt relationships equivalent. 100% client-side.",
  "primaryFor": "Pre-load integrity checks, join-mismatch triage, dimension completeness",
  "category": "sql",
  "domain": "quality",
  "kind": "Generator",
  "stages": [
    "transform",
    "warehouse"
  ],
  "keywords": [
    "referential integrity",
    "orphan keys",
    "foreign key",
    "anti join"
  ],
  "taskKeywords": [
    "orphan records foreign key check sql",
    "referential integrity checker csv"
  ],
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20"
},
{
  "slug": "data-contract-generator",
  "title": "Data Contract Generator \u2014 YAML + Enforcement Stubs",
  "icon": "FileCode2",
  "tagline": "Contract plus dbt/Soda stubs",
  "description": "Generate an ODCS-style data contract YAML from schema, owner, SLA and quality rules, plus dbt contract and Soda enforcement stubs.",
  "primaryFor": "Producer-consumer agreements, breaking-change prevention",
  "category": "generate",
  "domain": "quality",
  "kind": "Generator",
  "stages": [
    "transform",
    "serve"
  ],
  "keywords": [
    "data contract",
    "odcs",
    "dbt contract",
    "schema contract"
  ],
  "taskKeywords": [
    "data contract yaml example template",
    "data contract generator"
  ],
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20"
},
{
  "slug": "anomaly-threshold-calculator",
  "title": "Anomaly Threshold Calculator \u2014 Z-Score, IQR & MAD Bands",
  "icon": "Sigma",
  "tagline": "Bands from your own history",
  "description": "Paste a metric series and get mean/std, median/IQR and robust MAD alert bands with outlier detection and a false-positive note.",
  "primaryFor": "Volume/freshness alert tuning, data observability thresholds",
  "category": "generate",
  "domain": "quality",
  "kind": "Generator",
  "stages": [
    "transform",
    "serve"
  ],
  "keywords": [
    "anomaly detection",
    "z score",
    "iqr",
    "mad",
    "alert threshold"
  ],
  "taskKeywords": [
    "anomaly detection threshold z score data quality",
    "volume anomaly threshold"
  ],
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20"
},
{
  "category": "generate",
  "description": "Paste JSON samples (object, array or NDJSON) to infer a JSON Schema with required/optional fields from frequency, format detection and optional enums, then validate payloads against the inferred or your edited schema. 100% client-side.",
  "icon": "Braces",
  "keywords": [
    "json schema",
    "infer schema",
    "validate json",
    "contract"
  ],
  "primaryFor": "API/event contract drafting, ingestion validation, schema review",
  "slug": "json-schema-inference-validator",
  "stages": [
    "ingest",
    "transform"
  ],
  "tagline": "Infer from samples, validate payloads",
  "title": "JSON Schema Inference & Validator",
  "domain": "formats",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "json schema",
    "infer schema",
    "validate json",
    "contract"
  ]
},
{
  "category": "convert",
  "description": "Validate dbt/Airflow/Kubernetes YAML with line-numbered errors for tabs, duplicate keys and unquoted Jinja; resolve anchors/merge keys and convert to JSON, TOML or normalised YAML. Tolerant subset parser, no uploads.",
  "icon": "FileCode2",
  "keywords": [
    "yaml validator",
    "yaml to json",
    "dbt schema.yml",
    "anchors"
  ],
  "primaryFor": "dbt/Airflow/K8s config debugging, anchor resolution, format conversion",
  "slug": "yaml-validator-converter",
  "stages": [
    "transform",
    "ingest"
  ],
  "tagline": "Tabs, duplicate keys, anchors \u2014 resolved",
  "title": "YAML Validator & Config Converter",
  "domain": "formats",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "yaml validator",
    "yaml to json",
    "dbt schema.yml",
    "anchors"
  ]
},
{
  "category": "convert",
  "description": "Paste Iceberg table metadata JSON or Delta _delta_log lines to read current schema, schema evolution by field id, partition spec, snapshots/commits and small-file warnings. Paste-only, client-side.",
  "icon": "Layers",
  "keywords": [
    "iceberg metadata",
    "delta log",
    "snapshots",
    "schema evolution"
  ],
  "primaryFor": "Lake table debugging, snapshot retention checks, schema-change review",
  "slug": "iceberg-delta-metadata-inspector",
  "stages": [
    "store"
  ],
  "tagline": "Snapshots, schema evolution, partition spec",
  "title": "Iceberg / Delta Metadata Inspector",
  "domain": "formats",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "iceberg metadata",
    "delta log",
    "snapshots",
    "schema evolution"
  ]
},
{
  "category": "convert",
  "description": "Convert NDJSON to CSV or JSON array and back (plus CSV to NDJSON) with nested flattening, column type/null stats and a bad-line quarantine report with line numbers. 100% client-side.",
  "icon": "ArrowLeftRight",
  "keywords": [
    "ndjson",
    "json lines",
    "csv converter",
    "bad lines"
  ],
  "primaryFor": "Ingestion debugging, log/Kafka dump conversion, dead-letter triage",
  "slug": "ndjson-converter",
  "stages": [
    "ingest",
    "transform"
  ],
  "tagline": "Bad lines quarantined, never dropped",
  "title": "NDJSON \u2194 JSON / CSV Converter",
  "domain": "formats",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "ndjson",
    "json lines",
    "csv converter",
    "bad lines"
  ]
},
{
  "category": "cost",
  "description": "Enter shuffle size, key cardinality and hottest-key share for a skew verdict, recommended shuffle partitions, salting factor and AQE-first PySpark code. Heuristic, labelled.",
  "icon": "Gauge",
  "keywords": [
    "spark skew",
    "salting",
    "shuffle partitions",
    "aqe"
  ],
  "primaryFor": "Skewed join triage, shuffle partition sizing, AQE vs salting decisions",
  "slug": "spark-skew-shuffle-estimator",
  "stages": [
    "transform"
  ],
  "tagline": "Straggler factor, partitions, salting",
  "title": "Spark Skew & Shuffle Estimator",
  "domain": "streaming",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "spark skew",
    "salting",
    "shuffle partitions",
    "aqe"
  ]
},
{
  "category": "generate",
  "description": "Generate Debezium connector JSON for Postgres, MySQL, SQL Server or MongoDB with snapshot mode, converters, unwrap SMT and the per-database prerequisite checklist. Secrets stay placeholders.",
  "icon": "Radio",
  "keywords": [
    "debezium",
    "cdc",
    "kafka connect",
    "snapshot mode"
  ],
  "primaryFor": "CDC pipeline setup, snapshot planning, envelope/delete decisions",
  "slug": "debezium-cdc-config-generator",
  "stages": [
    "ingest"
  ],
  "tagline": "Snapshot mode, unwrap, prerequisites",
  "title": "Debezium CDC Config Generator",
  "domain": "streaming",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "debezium",
    "cdc",
    "kafka connect",
    "snapshot mode"
  ]
},
{
  "category": "generate",
  "description": "Generate Kafka Connect JSON for JDBC source/sink, S3 sink and Elasticsearch sink with converters, SMT chains, upsert keys and dead-letter queue wiring. Client-side.",
  "icon": "Plug",
  "keywords": [
    "kafka connect",
    "jdbc sink",
    "s3 sink",
    "smt",
    "dlq"
  ],
  "primaryFor": "Connector setup, upsert/delete semantics, SMT chain design",
  "slug": "kafka-connect-config-generator",
  "stages": [
    "ingest",
    "store"
  ],
  "tagline": "JDBC, S3, Elasticsearch + SMTs + DLQ",
  "title": "Kafka Connect Config Generator",
  "domain": "streaming",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "kafka connect",
    "jdbc sink",
    "s3 sink",
    "smt",
    "dlq"
  ]
},
{
  "category": "generate",
  "description": "Assign events to tumbling, sliding or session windows; see watermark, firing time, allowed-lateness cutoff and state retention with Flink, Spark and Kafka Streams code.",
  "icon": "Timer",
  "keywords": [
    "tumbling window",
    "sliding window",
    "watermark",
    "allowed lateness"
  ],
  "primaryFor": "Streaming design reviews, lateness tuning, window-type decisions",
  "slug": "streaming-window-watermark-calculator",
  "stages": [
    "transform",
    "ingest"
  ],
  "tagline": "Assignment, firing, late-data cutoff",
  "title": "Streaming Window & Watermark Calculator",
  "domain": "streaming",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "tumbling window",
    "sliding window",
    "watermark",
    "allowed lateness"
  ]
},
{
  "category": "generate",
  "description": "Generate retention purge SQL for Snowflake, BigQuery, Postgres, Delta/Databricks and DuckDB: dry-run count, optional archive, batched delete, verify, legal-hold exclusion.",
  "icon": "Trash2",
  "keywords": [
    "retention",
    "purge sql",
    "partition expiration",
    "vacuum"
  ],
  "primaryFor": "Retention policy implementation, erasure planning, storage reclamation",
  "slug": "retention-purge-sql-generator",
  "stages": [
    "store",
    "serve"
  ],
  "tagline": "Dry-run, archive, batched delete, verify",
  "title": "Retention & Purge SQL Generator",
  "domain": "lineage",
  "addedAt": "2026-12-20",
  "updatedAt": "2026-12-20",
  "taskKeywords": [
    "retention",
    "purge sql",
    "partition expiration",
    "vacuum"
  ]
},
{
  "addedAt": "2026-12-20",
  "category": "generate",
  "description": "Build a spec-valid OpenLineage RunEvent from a form (nominalTime, parent, errorMessage and schema facets included), validate a pasted event check by check, and get the Python snippet to POST it to Marquez or DataHub.",
  "domain": "lineage",
  "icon": "GitBranch",
  "keywords": [
    "openlineage",
    "lineage event",
    "run event",
    "marquez",
    "datahub"
  ],
  "primaryFor": "Emitting lineage from custom jobs, debugging empty lineage graphs, validating producer output",
  "slug": "openlineage-event-generator",
  "stages": [
    "transform"
  ],
  "tagline": "Valid RunEvent JSON, facets included",
  "taskKeywords": [
    "openlineage",
    "lineage event",
    "run event",
    "marquez",
    "datahub"
  ],
  "title": "OpenLineage Event Generator & Validator",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "generate",
  "description": "Paste a grants CSV or Snowflake SHOW GRANTS output and get over-privileged roles, ALL PRIVILEGES, GRANT OPTION and PUBLIC flags, ownership sprawl, unused grants (with usage data) and a commented REVOKE draft.",
  "domain": "lineage",
  "icon": "ShieldCheck",
  "keywords": [
    "access audit",
    "least privilege",
    "snowflake grants",
    "rbac review",
    "revoke"
  ],
  "primaryFor": "Quarterly access reviews, Snowflake grant audits, least-privilege cleanups",
  "slug": "access-matrix-auditor",
  "stages": [
    "warehouse"
  ],
  "tagline": "Grants CSV in, least-privilege findings out",
  "taskKeywords": [
    "access audit",
    "least privilege",
    "snowflake grants",
    "rbac review",
    "revoke"
  ],
  "title": "Access Matrix / Least-Privilege Auditor",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "convert",
  "description": "Convert a curl command to Python requests code with Authorization headers, cookies, passwords and API keys automatically replaced by environment-variable lookups. Reverse mode for literal requests calls included.",
  "domain": "python-apis",
  "icon": "ArrowLeftRight",
  "keywords": [
    "curl to python",
    "requests",
    "api key redaction",
    "convert curl"
  ],
  "primaryFor": "Turning vendor-doc curl examples into committable Python ingestion code",
  "slug": "curl-to-python-converter",
  "stages": [
    "ingest"
  ],
  "tagline": "curl in, requests out, secrets redacted",
  "taskKeywords": [
    "curl to python",
    "requests",
    "api key redaction",
    "convert curl"
  ],
  "title": "curl to Python requests Converter",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "convert",
  "description": "Paste df.info(), df.dtypes or a CSV head and get CREATE TABLE DDL for Snowflake, Postgres, BigQuery, DuckDB or MySQL, with dtype-loss warnings and an append-mode to_sql snippet.",
  "domain": "python-apis",
  "icon": "Table2",
  "keywords": [
    "pandas to sql",
    "dataframe ddl",
    "df.dtypes",
    "create table",
    "to_sql"
  ],
  "primaryFor": "Landing pandas output in a warehouse with reviewed types instead of to_sql guesses",
  "slug": "pandas-to-sql-ddl-generator",
  "stages": [
    "ingest",
    "warehouse"
  ],
  "tagline": "df.dtypes in, CREATE TABLE out",
  "taskKeywords": [
    "pandas to sql",
    "dataframe ddl",
    "df.dtypes",
    "create table",
    "to_sql"
  ],
  "title": "pandas DataFrame to SQL DDL Generator",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "generate",
  "description": "Pick an operation (filter, join, aggregate, dedupe, window rank) and get runnable Snowpark DataFrame code or a dbt Python model skeleton for Snowflake, incremental wiring included.",
  "domain": "python-apis",
  "icon": "FileCode2",
  "keywords": [
    "snowpark",
    "dbt python model",
    "dataframe",
    "dedupe",
    "incremental"
  ],
  "primaryFor": "Warehouse-native Python transforms in dbt or standalone Snowpark jobs",
  "slug": "snowpark-dbt-python-model-generator",
  "stages": [
    "transform"
  ],
  "tagline": "One operation, Snowpark or dbt Python out",
  "taskKeywords": [
    "snowpark",
    "dbt python model",
    "dataframe",
    "dedupe",
    "incremental"
  ],
  "title": "Snowpark / dbt Python Model Generator",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "convert",
  "description": "Paste a log line, pick a template or auto-detect fields, and get the Grok pattern, named-group regex and Snowflake REGEXP_EXTRACT SQL \u2014 tested against your sample line.",
  "domain": "regex-time",
  "icon": "ScanSearch",
  "keywords": [
    "grok pattern",
    "log parsing",
    "logstash",
    "regexp_extract",
    "access log"
  ],
  "primaryFor": "Parsing access/app/syslog lines at the collector or in the warehouse",
  "slug": "grok-log-pattern-builder",
  "stages": [
    "ingest"
  ],
  "tagline": "Log line in, Grok + regex + SQL out",
  "taskKeywords": [
    "grok pattern",
    "log parsing",
    "logstash",
    "regexp_extract",
    "access log"
  ],
  "title": "Grok / Log Pattern Builder",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "generate",
  "description": "Merge IP ranges into the fewest exact CIDRs and generate Snowflake CREATE NETWORK POLICY DDL plus AWS security-group rules, with broad-range and private-IP warnings.",
  "domain": "regex-time",
  "icon": "Network",
  "keywords": [
    "cidr calculator",
    "network policy",
    "allowlist",
    "snowflake security",
    "aws security group"
  ],
  "primaryFor": "Snowflake network policies and matching AWS allowlists from one range list",
  "slug": "cidr-network-policy-generator",
  "stages": [
    "warehouse"
  ],
  "tagline": "Merged CIDRs, policy DDL included",
  "taskKeywords": [
    "cidr calculator",
    "network policy",
    "allowlist",
    "snowflake security",
    "aws security group"
  ],
  "title": "CIDR / Network Policy Allowlist Generator",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "convert",
  "description": "Verify file checksums in your browser with WebCrypto: single-file SHA-256/384/512/SHA-1 checks, sha256sum manifest verification with missing/extra detection, and manifest generation. Nothing is uploaded.",
  "domain": "regex-time",
  "icon": "FileCheck2",
  "keywords": [
    "sha256 verify",
    "checksum",
    "manifest",
    "file integrity",
    "no upload"
  ],
  "primaryFor": "Verifying data drops before load and issuing manifests with deliveries",
  "slug": "file-checksum-verifier",
  "stages": [
    "ingest"
  ],
  "tagline": "Hash locally, verify the whole drop",
  "taskKeywords": [
    "sha256 verify",
    "checksum",
    "manifest",
    "file integrity",
    "no upload"
  ],
  "title": "File Checksum Verifier",
  "updatedAt": "2026-12-20"
},
{
  "addedAt": "2026-12-20",
  "category": "generate",
  "description": "Generate UUID v4, time-ordered UUID v7 or ULIDs with crypto-grade randomness, inspect any ID's version and embedded timestamp, and see per-warehouse SQL equivalents.",
  "domain": "regex-time",
  "icon": "KeyRound",
  "keywords": [
    "uuid v7",
    "ulid",
    "sortable id",
    "surrogate key",
    "uuid generator"
  ],
  "primaryFor": "Sortable warehouse keys that keep index and clustering locality",
  "slug": "uuid-ulid-generator",
  "domain": "regex-time",
  "stages": [
    "transform",
    "warehouse"
  ],
  "tagline": "Sortable IDs for warehouse keys",
  "taskKeywords": [
    "uuid v7",
    "ulid",
    "sortable id",
    "surrogate key",
    "uuid generator"
  ],
  "title": "UUID / ULID Generator",
  "updatedAt": "2026-12-20"
},
];


// ---------------------------------------------------------------------------
// Domain categories (Tools Catalog Plan A-L, 19 Dec 2026).
//
// `domain` is the hub v2 primary filter. It is ADDITIVE: the legacy
// `category` (cost/sql/convert/generate/practice) stays on every entry
// because the SSG hub prerender, search index and older deep links
// (?cat=cost) still read it. New tools set BOTH fields (see CONTRACT.md).
// 'practice' is not a hub domain: certification is its own surface, so the
// external practice entry is excluded from hub counts and sections.
// ---------------------------------------------------------------------------
export const TOOL_DOMAINS = [
  { id: 'sql', code: 'A', label: 'SQL & Query Engineering', shortLabel: 'SQL & query', blurb: 'Write, format, translate and run SQL that survives production.' },
  { id: 'snowflake', code: 'B', label: 'Snowflake', shortLabel: 'Snowflake', blurb: 'Credits, warehouses, COPY, TASKs and pruning \u2014 the Snowflake-specific jobs.' },
  { id: 'dbt', code: 'C', label: 'dbt & Transformation', shortLabel: 'dbt & modeling', blurb: 'Generate the YAML, check the grain, keep the DAG honest.' },
  { id: 'airflow', code: 'D', label: 'Airflow, Orchestration & Scheduling', shortLabel: 'Pipelines & cron', blurb: 'Schedules, data intervals and DAGs without the guesswork.' },
  { id: 'cost', code: 'E', label: 'Cost, Sizing & FinOps', shortLabel: 'Cost & sizing', blurb: 'Price the warehouse before the invoice does it for you.' },
  { id: 'quality', code: 'F', label: 'Data Quality, Testing & Observability', shortLabel: 'Quality & contracts', blurb: 'Checks, contracts and freshness thresholds that catch bad data early.' },
  { id: 'schema', code: 'G', label: 'Schema, DDL & Data Modeling', shortLabel: 'Schema & modeling', blurb: 'DDL, ERDs and dimensional models from the tables you already have.' },
  { id: 'formats', code: 'H', label: 'Formats & Files', shortLabel: 'Formats & files', blurb: 'JSON, CSV, Parquet and Avro \u2014 inspected and converted in your browser.' },
  { id: 'streaming', code: 'I', label: 'Streaming, Kafka & Spark', shortLabel: 'Streaming & Kafka', blurb: 'Partitions, lag, executors and shuffle math for streaming workloads.' },
  { id: 'lineage', code: 'J', label: 'Lineage, Governance & Catalog', shortLabel: 'Lineage & governance', blurb: 'Where data came from, who can see it, and what breaks if it changes.' },
  { id: 'python-apis', code: 'K', label: 'Python, APIs & Ingestion', shortLabel: 'Python & APIs', blurb: 'Ingestion code, tokens and test data for API-fed pipelines.' },
  { id: 'regex-time', code: 'L', label: 'Regex, Time & Encoding', shortLabel: 'Regex & time', blurb: 'Log patterns, epochs and encodings \u2014 the DE-flavoured utilities.' },
];

// Legacy ?cat= values from the pre-v2 hub, mapped to v2 domains so old
// deep links keep landing somewhere sensible.
export const LEGACY_CATEGORY_TO_DOMAIN = {
  cost: 'cost',
  sql: 'sql',
  convert: 'formats',
  generate: 'schema',
  practice: 'all',
};

export function getToolDomain(tool) {
  if (!tool) return null;
  return TOOL_DOMAINS.find((d) => d.id === tool.domain) || null;
}

export function getDomainLabel(tool) {
  return getToolDomain(tool)?.shortLabel || TOOL_CATEGORIES.find((c) => c.id === tool?.category)?.label || '';
}

/** Routed tools only (excludes the external certification entry). */
export function routedTools() {
  return TOOLS.filter((tool) => !tool.external);
}

/**
 * Popular-task chips in the hub hero. Each chip is a task phrase a working
 * DE would type, deep-linking straight to the tool that does that job.
 * Slugs must exist in TOOLS; the hub silently drops chips whose tool is
 * not in the catalog yet, so T1 chips can be added ahead of their tool.
 */
export const POPULAR_TASKS = [
  { label: 'Estimate Snowflake cost', slug: 'snowflake-cost-calculator' },
  { label: 'Size Kafka partitions', slug: 'kafka-partition-calculator' },
  { label: 'Build a cron schedule', slug: 'cron-expression-builder' },
  { label: 'CSV \u2192 SQL', slug: 'csv-to-sql' },
  { label: 'dbt schema YAML', slug: 'dbt-schema-generator' },
];

/**
 * Stackpile cross-link (Catalog Plan \u00a76). One restrained hub module +
 * contextual handoffs only. Attribution copy is verbatim from the plan;
 * do not add internal paths, repo pointers or audit language here.
 */
export const STACKPILE_LINK = {
  href: 'https://stackpile.dev',
  heading: 'Need generic file tools? That\u2019s Stackpile.',
  attribution:
    'Built by the maker of Stackpile. Generic file, PDF and image tools live there; data-engineering tools live here.',
  cta: 'Visit stackpile.dev',
};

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
  ['cron-expression-builder', 'cron-schedule-converter', 'Convert the previewed schedule to Airflow, Snowflake TASK or EventBridge syntax'],
  ['cron-schedule-converter', 'snowflake-cost-calculator', 'Turn the task schedule frequency into warehouse hours and credits'],
  ['regex-tester', 'sql-dialect-translator', 'Find the regex function name and syntax in each target engine'],
  ['sql-dialect-translator', 'sql-formatter', 'Format the translated query before committing it'],
  ['sql-dialect-translator', 'cloud-data-warehouse-cost-comparison', 'Migrating engines? Compare what the target platform will cost'],
  ['jwt-base64-decoder', 'unix-timestamp-converter', 'Convert exp, iat and nbf epoch claims to readable dates'],
  ['jwt-base64-decoder', 'json-to-sql-ddl', 'Model a decoded JSON payload as a table'],
  ["sql-in-list-builder", "sql-playground", "Run the predicate against sample data before pasting it into a real query"],
  ["sql-in-list-builder", "sql-formatter", "Format the full query once the IN list is pasted in"],
  ["window-function-builder", "sql-playground", "Run the window SQL in DuckDB on bigger sample tables"],
  ["csv-to-sql", "sql-merge-generator", "Seed a staging table from CSV, then merge it into the target"],
  ["sql-merge-generator", "snowflake-cost-calculator", "Price the warehouse time the merge workload will consume"],
  ["snowflake-copy-into-generator", "sql-merge-generator", "Load raw files with COPY INTO, then merge staging into the modelled table"],
  ["cron-expression-builder", "snowflake-task-generator", "Preview the schedule, then generate the TASK that runs on it"],
  ["snowflake-task-generator", "snowflake-cost-calculator", "Turn task frequency and warehouse size into monthly credits"],
  ["query-pruning-estimator", "snowflake-query-cost-estimator", "Price the improved query once pruning is fixed"],
  ["snowflake-query-cost-estimator", "query-pruning-estimator", "Expensive query? Check whether poor partition pruning is the cause"],
  ["dbt-schema-generator", "dbt-incremental-model-generator", "Scaffold the staging model, then make the fact table incremental"],
  ["dbt-incremental-model-generator", "dbt-tests-generator", "Pin the incremental model's grain with unique and not_null tests"],
  ["dbt-schema-generator", "dbt-tests-generator", "Add the full test contract to the generated schema.yml"],
  ["dbt-tests-generator", "dbt-cloud-cost-calculator", "Price the dbt project whose models you just tested"],
  ["dbt-snapshot-scd2-generator", "dbt-tests-generator", "Test that each key has exactly one current snapshot row"],
  ["dbt-incremental-model-generator", "dbt-snapshot-scd2-generator", "Latest-state facts here; full dimension history in a snapshot"],
  ["cron-expression-builder", "airflow-dag-generator", "Build the cron schedule, then generate the DAG around it"],
  ["airflow-dag-generator", "airflow-data-interval-calculator", "Verify the logical dates and catchup runs the schedule creates"],
  ["cron-expression-builder", "airflow-data-interval-calculator", "Preview fire times, then see the data intervals Airflow derives"],
  ["airflow-data-interval-calculator", "cron-schedule-converter", "Move the verified schedule to Snowflake TASK or EventBridge syntax"],
  ["dbt-incremental-model-generator", "airflow-dag-generator", "Orchestrate the dbt build on a schedule with Airflow"],
  ["snowflake-cost-calculator", "pipeline-cost-per-run-calculator", "Carry the monthly compute total in and divide it by runs and models"],
  ["redshift-cost-calculator", "pipeline-cost-per-run-calculator", "Turn the Redshift monthly total into cost per run and per model"],
  ["pipeline-cost-per-run-calculator", "cloud-data-warehouse-cost-comparison", "Compare the same workload on another platform before allocating"],
  ["warehouse-cost-estimator", "redshift-cost-calculator", "Zoom from the four-platform comparison into Redshift concurrency and RA3"],
  ["dbt-schema-generator", "sodacl-checks-generator", "Guard the scaffolded table with freshness, grain and schema checks"],
  ["sodacl-checks-generator", "data-quality-rule-sql-generator", "Get the failing-rows SQL behind any single check"],
  ["data-quality-rule-sql-generator", "sodacl-checks-generator", "Promote one-off rule queries into a scheduled Soda scan"],
  ["json-to-sql-ddl", "schema-drift-diff", "Diff the generated DDL against the next version of the payload"],
  ["schema-drift-diff", "sodacl-checks-generator", "Turn the agreed contract into a runtime schema check"],
  ["csv-to-sql", "data-quality-rule-sql-generator", "Check the loaded table for duplicates, nulls and orphans"],
  ["kafka-partition-calculator", "kafka-consumer-lag-calculator", "Partitions sized? Now check how fast a lagging group drains against that ceiling"],
  ["kafka-consumer-lag-calculator", "kafka-partition-calculator", "Deadline needs more consumers than partitions? Revisit the partition count"],
  ["sql-lineage-extractor", "pii-scanner", "Found the source tables? Scan the risky columns before sharing"],
  ["pii-scanner", "sql-lineage-extractor", "Found PII? Trace where that column flows downstream"],
  ["api-ingestion-code-generator", "synthetic-test-data-generator", "Generate API-shaped records to test the pipeline against"],
  ["synthetic-test-data-generator", "csv-to-sql", "Turn generated CSV into DDL plus inserts"],
  ["synthetic-test-data-generator", "pii-scanner", "Prove test fixtures carry no real identifiers"],
  ["dbt-schema-generator", "dbt-source-freshness-config-generator", "Scaffold sources.yml, then set freshness thresholds from cadence"],
  ["dbt-source-freshness-config-generator", "pipeline-sla-freshness-deadline-calculator", "Turn freshness thresholds into a consumer-facing deadline"],
  ["pipeline-sla-freshness-deadline-calculator", "dbt-source-freshness-config-generator", "Hand warn/error ages back into the dbt freshness block"],
  ["dbt-tests-generator", "dbt-selection-syntax-builder", "Select exactly the changed models and their tests in CI"],
  ["dbt-incremental-model-generator", "dbt-selection-syntax-builder", "Rebuild the incremental model plus its blast radius"],
  ["airflow-dag-generator", "airflow-backfill-planner", "Generate the DAG, then plan its first backfill"],
  ["airflow-data-interval-calculator", "airflow-backfill-planner", "Verify logical dates, then count the backfill runs they create"],
  ["airflow-backfill-planner", "cron-schedule-converter", "Move the verified schedule to another scheduler's syntax"],
  ["cron-expression-builder", "pipeline-sla-freshness-deadline-calculator", "Build the schedule, then derive the SLA deadline it must meet"],
  ["snowflake-cortex-ai-cost-calculator", "snowflake-cost-calculator", "Add the Cortex line to the full Snowflake monthly estimate"],
  ["pipeline-cost-per-run-calculator", "snowflake-cortex-ai-cost-calculator", "Break the AI-function line out of all-in pipeline cost"],
  ["csv-to-sql", "csv-json-data-profiler", "Profile the file before you load it — nulls, types, grain"],
  ["csv-json-data-profiler", "dedupe-key-analyser", "A non-unique ID verdict? Measure the duplicate groups and get the fix SQL"],
  ["csv-json-data-profiler", "sodacl-checks-generator", "Turn profile verdicts into scheduled SodaCL guardrails"],
  ["csv-json-data-profiler", "data-dictionary-generator", "Document the table you are about to create from this file"],
  ["freshness-sla-threshold-calculator", "sodacl-checks-generator", "Put the derived threshold into a full SodaCL checks file"],
  ["freshness-sla-threshold-calculator", "data-quality-rule-sql-generator", "Get the same freshness rule as failing-rows SQL or a dbt test"],
  ["dedupe-key-analyser", "data-quality-rule-sql-generator", "Add a unique/not-null gate so duplicates fail loudly next time"],
  ["dedupe-key-analyser", "scd-type-2-merge-generator", "Deduped staging is the precondition for clean SCD2 history"],
  ["window-function-builder", "dedupe-key-analyser", "Apply the ranking pattern to a real grain problem"],
  ["scd-type-2-merge-generator", "dbt-snapshot-scd2-generator", "Same history pattern, dbt-managed instead of hand-written SQL"],
  ["sql-merge-generator", "scd-type-2-merge-generator", "When an upsert needs to keep history, not overwrite it"],
  ["partitioning-clustering-ddl-generator", "query-pruning-estimator", "Estimate the scan savings this layout should deliver"],
  ["query-pruning-estimator", "partitioning-clustering-ddl-generator", "Turn the pruning estimate into platform DDL"],
  ["erd-generator", "data-dictionary-generator", "Same DDL, documented: dictionary, CSV and dbt schema.yml"],
  ["data-dictionary-generator", "dbt-schema-generator", "Scaffold dbt models around the documented tables"],
  ["ddl-dialect-converter", "data-dictionary-generator", "Document the converted schema in its new home"],
  ["json-parquet-avro-converter", "avro-schema-compatibility-checker", "Converted to Avro? Check the schema change is compatible before registering it"],
  ["avro-schema-compatibility-checker", "kafka-topic-config-generator", "Schema contract settled? Size the topic it will flow through"],
  ["kafka-topic-config-generator", "kafka-partition-calculator", "Revisit partition count against consumer parallelism"],
  ["kafka-partition-calculator", "kafka-topic-config-generator", "Partitions chosen? Generate the full topic config around them"],
  ["kafka-topic-config-generator", "kafka-consumer-lag-calculator", "Topic live and lagging? Work out the catch-up time"],
  ["csv-delimiter-encoding-detector", "csv-to-sql", "Clean CSV in hand? Turn it into DDL plus inserts"],
  ["csv-to-sql", "csv-delimiter-encoding-detector", "Load failed or one giant column? Diagnose the dialect first"],
  ["csv-delimiter-encoding-detector", "pii-scanner", "Repaired the file? Scan it for PII before sharing"],
  ["pyspark-snippet-generator", "spark-executor-sizing-calculator", "Snippet written? Size the executors it will run on"],
  ["spark-executor-sizing-calculator", "pyspark-snippet-generator", "Cluster sized? Generate the job code to run on it"],
  ["pii-scanner", "data-masking-sql-generator", "Found PII columns? Generate the masking policy for them"],
  ["data-masking-sql-generator", "sql-lineage-extractor", "Masked the column? Trace everywhere it flows downstream"],
  ["data-masking-sql-generator", "pii-scanner", "Verify the masked output carries no detectable identifiers"],
  ["api-response-profiler", "api-ingestion-code-generator", "Profiled the pagination shape? Generate the ingestion pipeline for it"],
  ["api-ingestion-code-generator", "api-response-profiler", "New endpoint? Profile one response page before trusting the config"],
  ["api-response-profiler", "json-to-sql-ddl", "Flatten plan decided? Generate DDL for the landed shape"],
  ["sql-playground", "sql-to-pandas-polars-pyspark-converter", "Query works in SQL? See the same pattern in pandas, Polars and PySpark"],
  ["sql-to-pandas-polars-pyspark-converter", "spark-executor-sizing-calculator", "Taking the PySpark column to production? Size the executors"],
  ["sql-dialect-translator", "date-format-code-converter", "Dialect converted but the TO_CHAR format still differs? Convert the format codes"],
  ["date-format-code-converter", "unix-timestamp-converter", "Format sorted? Check epoch seconds/millis against human time"],
  ["unix-timestamp-converter", "date-format-code-converter", "Need that timestamp formatted in Snowflake/BigQuery/Postgres syntax?"],
  ["sql-anti-pattern-linter", "query-pruning-estimator", "Function-wrapped filter? Price the pruning waste"],
  ["sql-anti-pattern-linter", "join-visualiser", "Join fan-out or OR join flagged? See the result rows"],
  ["join-visualiser", "sql-playground", "Run the generated join on bigger sample tables"],
  ["window-function-builder", "join-visualiser", "Dedupe to latest row per key, then check join grain"],
  ["date-spine-generator", "sql-merge-generator", "Build dim_date, then merge facts against the spine"],
  ["dynamic-table-generator", "snowflake-cost-calculator", "Roll refresh credits into the whole-account estimate"],
  ["dbt-incremental-model-generator", "dynamic-table-generator", "Compare dbt incremental with a dynamic table for the same mart"],
  ["snowflake-rbac-grant-generator", "snowflake-copy-into-generator", "Grant the loader role, then generate its COPY INTO"],
  ["snowpipe-cost-calculator", "snowflake-copy-into-generator", "Hour-plus latency? Generate the scheduled COPY alternative"],
  ["snowflake-copy-into-generator", "snowpipe-cost-calculator", "Batch load outgrowing its window? Price a pipe"],
  ["snowpipe-cost-calculator", "snowflake-cost-calculator", "Roll pipe credits into the whole-account estimate"],
  ["s3-storage-cost-calculator", "cloud-egress-cost-calculator", "Storage priced? Now price moving it out"],
  ["cloud-egress-cost-calculator", "storage-lifecycle-savings-calculator", "Transfer understood? Tier what stays behind"],
  ["storage-lifecycle-savings-calculator", "parquet-storage-estimator", "Tiering planned? Shrink files before they age"],
  ["cloud-data-warehouse-cost-comparison", "azure-fabric-capacity-calculator", "Comparing warehouses? Price Fabric capacity hours honestly"],
  ["azure-fabric-capacity-calculator", "bi-dashboard-query-cost-calculator", "Capacity sized? Check what dashboards do to it"],
  ["api-ingestion-code-generator", "ingestion-tool-cost-estimator", "DIY ingestion generated? Price it against managed"],
  ["ingestion-tool-cost-estimator", "pipeline-cost-per-run-calculator", "Ingestion priced? Fold it into cost per run"],
  ["snowflake-query-cost-estimator", "bi-dashboard-query-cost-calculator", "One query priced? Scale it to every dashboard refresh"],
  ["sodacl-checks-generator", "great-expectations-suite-generator", "Soda checks written? See the Great Expectations equivalent"],
  ["great-expectations-suite-generator", "data-contract-generator", "Suite generated? Contract the schema it guards"],
  ["data-contract-generator", "schema-drift-diff", "Contract published? Diff schemas to catch breakage"],
  ["join-visualiser", "referential-integrity-checker", "Joins visualised? Find the orphans they drop"],
  ["referential-integrity-checker", "dbt-tests-generator", "Orphans found? Encode the relationships test"],
  ["freshness-sla-threshold-calculator", "anomaly-threshold-calculator", "Freshness threshold set? Band the volume metric too"],
  ["anomaly-threshold-calculator", "data-quality-rule-sql-generator", "Band breached? Generate the failing-rows SQL"],
  ["json-schema-inference-validator", "json-to-sql-ddl", "Schema reviewed? Turn the shape into warehouse DDL"],
  ["api-response-profiler", "json-schema-inference-validator", "Profiled the response? Infer its contract schema"],
  ["yaml-validator-converter", "dbt-schema-generator", "YAML clean? Generate the next schema.yml block"],
  ["iceberg-delta-metadata-inspector", "parquet-file-inspector", "Table metadata read? Inspect a data file footer"],
  ["ndjson-converter", "csv-json-data-profiler", "Converted? Profile types and nulls before loading"],
  ["spark-skew-shuffle-estimator", "spark-executor-sizing-calculator", "Skew fixed? Size executors for the balanced stage"],
  ["debezium-cdc-config-generator", "kafka-connect-config-generator", "CDC captured? Land it with a sink connector"],
  ["kafka-connect-config-generator", "kafka-consumer-lag-calculator", "Connector live? Check whether the sink keeps up"],
  ["streaming-window-watermark-calculator", "kafka-consumer-lag-calculator", "Windows firing late? Check consumer lag first"],
  ["retention-purge-sql-generator", "s3-storage-cost-calculator", "Archiving purged rows? Price the cold tier"],
  ["sql-lineage-extractor", "openlineage-event-generator", "Derived the inputs/outputs from SQL? Emit them as OpenLineage events"],
  ["openlineage-event-generator", "sql-lineage-extractor", "No producer yet? Extract lineage from the SQL you already run"],
  ["snowflake-rbac-grant-generator", "access-matrix-auditor", "Grants generated? Audit the full matrix for over-privilege"],
  ["access-matrix-auditor", "snowflake-rbac-grant-generator", "Findings to fix? Generate the replacement grants cleanly"],
  ["api-response-profiler", "curl-to-python-converter", "Profiled the response? Convert the docs' curl call to Python"],
  ["curl-to-python-converter", "api-ingestion-code-generator", "One call converted? Scaffold retries and incremental load"],
  ["csv-json-data-profiler", "pandas-to-sql-ddl-generator", "Profiled the file? Turn its shape into warehouse DDL"],
  ["pandas-to-sql-ddl-generator", "ddl-dialect-converter", "DDL written? Port it to another warehouse dialect"],
  ["dbt-incremental-model-generator", "snowpark-dbt-python-model-generator", "SQL incremental not enough? Generate the Python model version"],
  ["snowpark-dbt-python-model-generator", "pyspark-snippet-generator", "Same operation on Spark instead of Snowflake?"],
  ["grok-log-pattern-builder", "regex-tester", "Pattern built? Test it against more log lines"],
  ["cidr-network-policy-generator", "access-matrix-auditor", "Network allowlisted? Now audit who can log in from it"],
  ["file-checksum-verifier", "parquet-file-inspector", "Drop verified? Inspect the Parquet before loading"],
  ["uuid-ulid-generator", "synthetic-test-data-generator", "Sortable keys chosen? Use them in FK-consistent test fixtures"],
];

// Tools shown in the footer, in order. Keep this short; the hub lists everything.
export const FOOTER_TOOL_SLUGS = [
  'sql-playground',
  'snowflake-cost-calculator',
  'cloud-data-warehouse-cost-comparison',
  'databricks-cost-calculator',
  'bigquery-cost-calculator',
  's3-storage-cost-calculator',
  'parquet-storage-estimator',
  'kafka-partition-calculator',
  'spark-executor-sizing-calculator',
  'sql-dialect-translator',
  'cron-schedule-converter',
  'regex-tester',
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

export function filterTools({ category = 'all', domain = 'all', stage = '' } = {}) {
  return TOOLS.filter((tool) => {
    if (category && category !== 'all' && tool.category !== category) return false;
    if (domain && domain !== 'all' && tool.domain !== domain) return false;
    if (stage && !(tool.stages || []).includes(stage)) return false;
    return true;
  });
}

export function searchTools(query) {
  const needle = String(query || '').trim().toLowerCase();
  if (needle.length < 2) return [];
  return TOOLS
    .map((tool) => {
      const hay = [tool.title, tool.tagline, tool.description, tool.primaryFor, getDomainLabel(tool), ...(tool.keywords || []), ...(tool.taskKeywords || [])]
        .join(' ')
        .toLowerCase();
      let score = 0;
      if (tool.title.toLowerCase() === needle) score = 100;
      else if ((tool.taskKeywords || []).some((task) => task === needle)) score = 95;
      else if (tool.title.toLowerCase().startsWith(needle)) score = 80;
      else if (tool.title.toLowerCase().includes(needle)) score = 70;
      else if ([...(tool.keywords || []), ...(tool.taskKeywords || [])].some((word) => word.includes(needle) || needle.includes(word))) score = 60;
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

// Shared by the React hub page and the static prerender so both say the same thing.
const FULL_HUB_FAQS = [
  {
    q: 'Are these tools free?',
    a: 'Yes. Every tool on this page is free and needs no login. Calculations run in your browser, so the values you type are not sent to our servers.',
  },
  {
    q: 'How accurate are the cost estimates?',
    a: 'Each calculator uses published list prices (Snowflake credit rates, BigQuery on-demand and slot pricing, Databricks DBU rates, dbt Cloud plans, Amazon S3 us-east-1 storage classes). List prices change and real invoices depend on your contract, region, discounts and actual usage, so treat results as planning numbers and check them against your provider billing page. Where a tool lets you edit unit prices, the defaults are shown so you can override them.',
  },
  {
    q: 'How accurate are the sizing tools?',
    a: 'The Kafka partition, Spark executor and Parquet size tools apply well-known rules of thumb, not measurements of your data. The Parquet estimator in particular is a planning range of roughly plus or minus 30 percent. Measure a small real sample (for example with kafka-producer-perf-test, a Spark UI run, or a 100,000 row Parquet write) before committing hardware or budget.',
  },
  {
    q: 'Which platforms and technologies do these tools cover?',
    a: 'Snowflake, dbt, Airflow, Databricks, BigQuery, Kafka, Spark, Postgres, Redshift and AWS, among others. Beyond cost calculators and sizing tools there are data-quality and contract checkers, schema and DDL generators, lineage and governance utilities, format converters for JSON, CSV, Parquet and Avro, and everyday SQL, cron, regex and timestamp tools. Filter the hub by platform, purpose, or input and output type to narrow it down.',
  },
  {
    q: 'Can I share a configured estimate with my team?',
    a: 'Many of the cost calculators (Snowflake, BigQuery, Databricks, dbt Cloud, credit converter, query cost and warehouse estimator) keep their inputs in the page URL, so you can copy the address bar to share a scenario. The S3 Storage Cost Calculator accepts a gb parameter, which the Parquet Storage Size Estimator fills in for you. Filtered views of this hub are shareable the same way. Other tools do not store inputs in the URL, so share a screenshot or the numbers themselves.',
  },
  {
    q: 'How do the tools connect to each other?',
    a: 'They follow the path data takes through a stack: ingest (Kafka, parsing), store (Parquet, S3), transform (SQL, dbt), warehouse (Snowflake, Databricks, BigQuery) and serve. Every tool page shows what usually comes before it and what uses its output. For example, estimate a table size in the Parquet tool, carry it into the S3 cost calculator, then price compute in the Databricks or Snowflake calculators.',
  },
  {
    q: 'Which tool should I use first?',
    a: 'Start from your question. Planning Snowflake spend: Snowflake Cost Calculator. Comparing platforms: Cloud Warehouse Cost Comparison. Sizing a data lake: Parquet Storage Size Estimator, then S3 Storage Cost Calculator. Designing streaming: Kafka Partition Calculator. Tuning Spark: Spark Executor Sizing Calculator. Everyday utilities: SQL Playground, Regex Tester, Cron Expression Builder.',
  },
];

export function getToolsHubFaqs() {
  return FULL_HUB_FAQS;
}
