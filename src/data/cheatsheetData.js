/**
 * Cheat Sheet Data for PSEO
 * Structured data for data engineering cheat sheets
 * Each cheat sheet contains sections with tables, code blocks, tips, etc.
 */

export const CHEATSHEET_CATEGORIES = [
  { id: 'sql', name: 'SQL & Databases', icon: '🗄️' },
  { id: 'orchestration', name: 'Orchestration & Tools', icon: '⚙️' },
  { id: 'cloud', name: 'Cloud Platforms', icon: '☁️' },
  { id: 'programming', name: 'Programming', icon: '💻' },
  { id: 'architecture', name: 'Architecture', icon: '🏗️' },
  { id: 'interview', name: 'Interview Prep', icon: '🎯' },
  { id: 'bestpractices', name: 'Best Practices', icon: '✅' },
];

export const cheatsheets = [
  // ────────────────────────────────────────────
  // 1. Snowflake SQL Cheat Sheet
  // ────────────────────────────────────────────
  {
    slug: 'snowflake-sql',
    title: 'Snowflake SQL Cheat Sheet',
    shortDescription: 'Essential Snowflake SQL commands, functions, and syntax for data engineers. Covers DDL, DML, querying, and Snowflake-specific features.',
    tldr: 'Most Snowflake SQL is standard analytics SQL — the wins are the Snowflake-only primitives: QUALIFY instead of a ROW_NUMBER subquery, COPY INTO from a stage instead of row inserts, Time Travel + UNDROP instead of backup tables, and FLATTEN over VARIANT instead of pre-flattening JSON in ETL. Name your columns, filter on cluster/date keys, and set AUTO_SUSPEND before you tune anything else.',
    category: 'sql',
    difficulty: 'Intermediate',
    lastUpdated: '2026-12-24',
    intro: "Most Snowflake SQL reads like standard analytics SQL, but the **Snowflake-specific part is where the platform's real power — and its biggest gotchas — live**. This cheat sheet is the reference I keep open on my second monitor when working against Snowflake: DDL for databases/schemas/warehouses, the DML patterns Snowflake rewards (MERGE, COPY INTO, Streams), the semi-structured superpowers (FLATTEN, PARSE_JSON, LATERAL), and the Snowflake-only features that replace clunky patterns from other warehouses (QUALIFY, RESULT_SCAN, Time Travel, zero-copy cloning).\n\n### How to use this cheat sheet effectively\n\nIf you're migrating from Postgres, Redshift, or BigQuery, start by scanning the **Snowflake-Specific Features** section — those are the primitives that make Snowflake queries faster and simpler than your old dialect. The Time Travel + UNDROP combination turns the classic \"oh no, I dropped the wrong table\" incident into a one-line recovery, as long as you are inside the retention window. The FLATTEN + VARIANT combo lets you query JSON columns with native SQL performance, no ETL pre-processing needed. And QUALIFY replaces the ROW_NUMBER() + subquery pattern every other warehouse forces on you.\n\nFor daily engineering work, start with the **Table Operations** and **DML** sections — that is where most day-to-day Snowflake SQL lives. Key gotchas to internalize before writing production SQL: (1) Transient vs permanent tables have different Time Travel windows (1 day max for transient); (2) MERGE requires a unique matching key or you'll get ambiguous behavior; (3) COPY INTO is the preferred bulk-load path — INSERT SELECT from S3 external tables is an anti-pattern; (4) Warehouse sizing is a cost lever, not a substitute for query tuning: a bigger warehouse burns credits faster per second, so check the query profile (partitions scanned, spilling, pruning) before resizing — resizing helps when the profile shows spilling or queueing, not when the predicate scans everything.\n\nThe cheat sheet is intentionally syntax-first. Each command shows the minimal form plus a realistic example. For deeper patterns (clustering keys, micro-partition internals, cost optimization, governance), follow the links in the Related Cheat Sheets sidebar.",
    whenToUse: {
      use: [
        "You're writing ad-hoc Snowflake queries and need quick syntax reference for DDL, DML, or functions",
        "You're migrating from another warehouse (Postgres, Redshift, BigQuery) and need a translation guide for Snowflake-specific features",
        "You're onboarding to a Snowflake-based data team and want the canonical set of operations you'll use daily",
        "You're debugging a query and need to quickly look up Time Travel, FLATTEN, QUALIFY, or MERGE syntax",
        "You're preparing for a Snowflake interview and want a dense review of commonly-tested SQL constructs"
      ],
      avoid: [
        "You need deep Snowflake performance internals (micro-partitions, clustering, pruning) — see [Snowflake Query Tuning — Expert Interview Questions](/cheatsheets/snowflake-performance-deep-dive-interview/)",
        "You need cost optimization patterns — see [Snowflake Cost Optimization — Expert Interview Questions](/cheatsheets/snowflake-cost-optimization-interview/)",
        "You're looking for governance, RBAC, or security patterns — see [Snowflake Governance & Masking — Expert Interview Questions](/cheatsheets/snowflake-governance-interview/)",
        "You need streaming-specific SQL (Streams, Tasks, Dynamic Tables, Snowpipe) — see [Snowflake Streams & Tasks](/cheatsheets/snowflake-streams-tasks-interview/) or [Snowflake Dynamic Tables](/cheatsheets/snowflake-dynamic-tables-interview/)",
        "You need dbt-specific modeling patterns — see the [dbt Commands Cheat Sheet](/cheatsheets/dbt-commands/)"
      ]
    },
    sections: [
      {
        title: 'Database & Schema Operations',
        type: 'table',
        columns: ['Command', 'Syntax', 'Example'],
        items: [
          ['Create Database', 'CREATE DATABASE [IF NOT EXISTS] db_name;', 'CREATE DATABASE analytics_db;'],
          ['Create Schema', 'CREATE SCHEMA [IF NOT EXISTS] schema_name;', 'CREATE SCHEMA raw_data;'],
          ['Use Database', 'USE DATABASE db_name;', 'USE DATABASE analytics_db;'],
          ['Use Schema', 'USE SCHEMA schema_name;', 'USE SCHEMA raw_data;'],
          ['Show Databases', 'SHOW DATABASES;', 'SHOW DATABASES LIKE \'%analytics%\';'],
          ['Drop Database', 'DROP DATABASE [IF EXISTS] db_name;', 'DROP DATABASE old_db;'],
        ],
      },
      {
        title: 'Table Operations',
        type: 'table',
        columns: ['Command', 'Syntax', 'Example'],
        items: [
          ['Create Table', 'CREATE TABLE t (col TYPE, ...);', 'CREATE TABLE users (id INT, name VARCHAR, created_at TIMESTAMP_NTZ);'],
          ['Create Table As', 'CREATE TABLE t AS SELECT ...;', 'CREATE TABLE summary AS SELECT dept, COUNT(*) cnt FROM employees GROUP BY dept;'],
          ['Clone Table', 'CREATE TABLE t CLONE source;', 'CREATE TABLE users_backup CLONE users;'],
          ['Transient Table', 'CREATE TRANSIENT TABLE t (...);', 'CREATE TRANSIENT TABLE temp_staging (id INT, data VARIANT);'],
          ['Alter Table', 'ALTER TABLE t ADD COLUMN col TYPE;', 'ALTER TABLE users ADD COLUMN email VARCHAR;'],
          ['Drop Table', 'DROP TABLE [IF EXISTS] t;', 'DROP TABLE old_staging;'],
        ],
      },
      {
        title: 'Snowflake-Specific Features',
        type: 'table',
        columns: ['Feature', 'Syntax', 'Use Case'],
        items: [
          ['Time Travel', 'SELECT * FROM t AT(OFFSET => -60*5);', 'Query data as it was 5 minutes ago'],
          ['Time Travel (Timestamp)', 'SELECT * FROM t AT(TIMESTAMP => \'2026-01-01\'::TIMESTAMP);', 'Query data at a specific point in time'],
          ['Undrop', 'UNDROP TABLE t;', 'Recover a dropped table within retention period'],
          ['FLATTEN', 'SELECT f.value FROM t, LATERAL FLATTEN(input => t.json_col) f;', 'Expand semi-structured arrays into rows'],
          ['PARSE_JSON', 'SELECT PARSE_JSON(\'{"key":"val"}\');', 'Parse a JSON string into VARIANT'],
          ['OBJECT_CONSTRUCT', 'SELECT OBJECT_CONSTRUCT(\'k1\',v1,\'k2\',v2);', 'Build a JSON object from key-value pairs'],
          ['QUALIFY', 'SELECT * FROM t QUALIFY ROW_NUMBER() OVER(PARTITION BY id ORDER BY ts DESC) = 1;', 'Filter window function results without subquery'],
          ['RESULT_SCAN', 'SELECT * FROM TABLE(RESULT_SCAN(LAST_QUERY_ID()));', 'Query results of the last executed query'],
        ],
      },
      {
        title: 'Warehouse Management',
        type: 'table',
        columns: ['Command', 'Syntax', 'Notes'],
        items: [
          ['Create Warehouse', 'CREATE WAREHOUSE wh WITH WAREHOUSE_SIZE = \'XSMALL\' AUTO_SUSPEND = 60 AUTO_RESUME = TRUE;', 'Always set AUTO_SUSPEND to save credits'],
          ['Resize', 'ALTER WAREHOUSE wh SET WAREHOUSE_SIZE = \'MEDIUM\';', 'Takes effect on next query'],
          ['Suspend', 'ALTER WAREHOUSE wh SUSPEND;', 'Immediately stops credit consumption'],
          ['Resume', 'ALTER WAREHOUSE wh RESUME;', 'Manual resume if AUTO_RESUME is off'],
          ['Multi-cluster', 'ALTER WAREHOUSE wh SET MIN_CLUSTER_COUNT=1 MAX_CLUSTER_COUNT=3;', 'Enterprise edition feature for concurrency'],
          ['Query Tag', 'ALTER SESSION SET QUERY_TAG = \'etl_pipeline_v2\';', 'Tag queries for cost attribution'],
        ],
      },
      {
        title: 'Performance Tips',
        type: 'tips',
        items: [
          'Use CLUSTER BY for large tables (100M+ rows) queried with consistent filters',
          'Prefer QUALIFY over a subquery for window-function filtering — same result, one less nesting level to read and maintain (a readability win; do not expect a different execution plan)',
          'Set AUTO_SUSPEND = 60 (seconds) on warehouses to avoid idle credit burn',
          'Use TRANSIENT tables for staging/temp data to skip Fail-safe storage costs',
          'Use COPY INTO with file format options instead of INSERT for bulk loads',
          'Monitor with QUERY_HISTORY and WAREHOUSE_METERING_HISTORY views',
          'Use RESULT_SCAN(LAST_QUERY_ID()) to chain query results without temp tables',
          'Avoid SELECT * in production — naming columns lets Snowflake read only those columns from each micro-partition (column/projection pruning, since storage is columnar); micro-partition pruning itself comes from WHERE predicates on clustered/date keys, not from the select list',
        ],
      },
      {
        title: "DML: MERGE, COPY INTO & Stages",
        type: "table",
        columns: ["Operation", "Syntax", "Notes"],
        items: [
          ["MERGE (upsert)", "MERGE INTO t USING src s ON t.id = s.id WHEN MATCHED THEN UPDATE SET t.amt = s.amt WHEN NOT MATCHED THEN INSERT (id, amt) VALUES (s.id, s.amt);", "Source must be unique on the join key or Snowflake errors on duplicate matches"],
          ["COPY INTO (load)", "COPY INTO t FROM @my_stage/path/ FILE_FORMAT = (TYPE = PARQUET) ON_ERROR = ABORT_STATEMENT;", "Load history skips already-loaded files; FORCE = TRUE reloads and can duplicate"],
          ["COPY INTO (unload)", "COPY INTO @my_stage/export/ FROM (SELECT * FROM t) FILE_FORMAT = (TYPE = PARQUET) HEADER = TRUE;", "Unload a query result to a stage; SINGLE = TRUE for one file"],
          ["Create external stage", "CREATE STAGE my_stage URL = 's3://bucket/path/' STORAGE_INTEGRATION = my_int FILE_FORMAT = (TYPE = PARQUET);", "Prefer a storage integration over embedded cloud keys"],
          ["Create file format", "CREATE FILE FORMAT my_csv TYPE = CSV SKIP_HEADER = 1 FIELD_OPTIONALLY_ENCLOSED_BY = '\"';", "Reusable parsing config shared by COPY statements"],
          ["Validate before load", "COPY INTO t FROM @my_stage FILE_FORMAT = my_csv VALIDATION_MODE = RETURN_ERRORS;", "Dry-run: returns parse errors without loading rows"],
          ["Insert / update / delete", "INSERT INTO t SELECT ...; UPDATE t SET x = 1 WHERE id = 2; DELETE FROM t WHERE id = 3;", "Each statement is atomic; wrap multi-statement changes in BEGIN ... COMMIT"],
          ["Create stream", "CREATE STREAM t_stream ON TABLE t;", "CDC offset over t; consumed by DML, one stream per consumer"],
          ["Create task", "CREATE TASK load_t WAREHOUSE = etl_wh SCHEDULE = '5 MINUTE' WHEN SYSTEM$STREAM_HAS_DATA('t_stream') AS MERGE INTO dim USING t_stream ...;", "Tasks are created suspended: ALTER TASK load_t RESUME"],
        ],
      },
      {
        title: "Access Control, Dates & Aggregation",
        type: "table",
        columns: ["Operation", "Syntax", "Notes"],
        items: [
          ["Create role", "CREATE ROLE analyst; GRANT ROLE analyst TO USER alice;", "Privileges go to roles, roles go to users — never grant straight to users"],
          ["Grant usage chain", "GRANT USAGE ON DATABASE db TO ROLE analyst; GRANT USAGE ON SCHEMA db.public TO ROLE analyst;", "A role needs USAGE on database and schema before table privileges work"],
          ["Grant select (incl. future)", "GRANT SELECT ON ALL TABLES IN SCHEMA db.public TO ROLE analyst; GRANT SELECT ON FUTURE TABLES IN SCHEMA db.public TO ROLE analyst;", "Future grants stop new tables silently breaking dashboards"],
          ["DATEADD / DATEDIFF", "SELECT DATEADD(day, -30, CURRENT_DATE()), DATEDIFF(day, start_ts, end_ts);", "First argument is the date part, unquoted or quoted"],
          ["DATE_TRUNC", "SELECT DATE_TRUNC('month', order_ts) AS order_month, COUNT(*) FROM orders GROUP BY 1;", "The standard month-bucketing idiom"],
          ["LISTAGG", "SELECT customer_id, LISTAGG(sku, ', ') WITHIN GROUP (ORDER BY sku) FROM items GROUP BY 1;", "Ordered string aggregation; watch output size on wide groups"],
          ["PIVOT", "SELECT * FROM (SELECT month, status, amt FROM sales) PIVOT (SUM(amt) FOR status IN ('new', 'shipped'));", "Rotate rows to columns; pivot values must be listed explicitly"],
          ["APPROX_COUNT_DISTINCT", "SELECT APPROX_COUNT_DISTINCT(user_id) FROM events;", "HyperLogLog estimate — far cheaper than exact COUNT(DISTINCT) at scale"],
        ],
      },
      {
        title: "Production Snowflake SQL Checklist",
        type: "checklist",
        items: [
          { label: "Warehouse has AUTO_SUSPEND and a resource monitor", detail: "AUTO_SUSPEND = 60 plus a credit quota with NOTIFY/SUSPEND triggers, so one bad query cannot burn the budget.", checked: true },
          { label: "Bulk loads use COPY INTO from a stage", detail: "Not row-by-row INSERT; validate with VALIDATION_MODE first and keep ON_ERROR = ABORT_STATEMENT in production.", checked: true },
          { label: "MERGE source is deduplicated on the join key", detail: "Duplicate source matches error out or update nondeterministically; QUALIFY ROW_NUMBER() = 1 upstream.", checked: true },
          { label: "Roles, not users, hold privileges", detail: "Functional roles get access roles; future grants cover tables created tomorrow.", checked: true },
          { label: "Staging tables are TRANSIENT", detail: "Skips Fail-safe storage cost for data you can reload from source.", checked: true },
          { label: "Queries name columns and filter on cluster/date keys", detail: "SELECT * defeats column (projection) pruning — Snowflake reads every column; filtering on cluster/date keys is what prunes micro-partitions. Check partitions scanned vs total in the query profile.", checked: true },
        ],
      },
    ],
    faqs: [
      { question: 'What is the QUALIFY clause in Snowflake?', answer: 'QUALIFY is a Snowflake-specific clause that filters the results of window functions directly, eliminating the need for subqueries. For example, QUALIFY ROW_NUMBER() OVER(PARTITION BY id ORDER BY ts DESC) = 1 keeps only the latest row per id.' },
      { question: 'How does Time Travel work in Snowflake?', answer: 'Time Travel lets you query historical data using AT or BEFORE clauses. You can go back up to 90 days (Enterprise edition) or 1 day (Standard). Syntax: SELECT * FROM table AT(OFFSET => -300) queries data from 5 minutes ago.' },
      { question: 'What is the difference between VARIANT and VARCHAR in Snowflake?', answer: 'VARIANT is a semi-structured data type that can store JSON, Avro, ORC, Parquet, or XML data natively. VARCHAR stores plain text strings. Use VARIANT when working with nested/hierarchical data and VARCHAR for flat string values.' },
    ],
    relatedSlugs: ['sql-window-functions', 'snowflake-cost-optimization-interview', 'snowflake-semi-structured-interview', 'data-modeling', 'python-for-data-engineers'],
    relatedArticles: ['/articles/snowflake-query-optimization-guide-2026', '/articles/snowflake-streams-offset-how-they-work'],
  },

  // ────────────────────────────────────────────
  // 2. SQL Window Functions Cheat Sheet
  // ────────────────────────────────────────────
  {
    slug: 'sql-window-functions',
    title: 'SQL Window Functions Cheat Sheet',
    shortDescription: 'Master ROW_NUMBER, RANK, LEAD, LAG, running totals, and moving averages. Works across Snowflake, BigQuery, Postgres, and Redshift.',
    category: 'sql',
    difficulty: 'Intermediate',
    lastUpdated: '2026-12-19',
    intro: "Window functions are the single highest-leverage SQL feature most data engineers learn — and the single most commonly fumbled feature in interviews. They let you compute **per-row aggregates that respect grouping and ordering** without collapsing rows with GROUP BY. Running totals, rolling averages, row rankings, period-over-period deltas, session-ization, deduplication, top-N-per-group, first-value/last-value lookups — all of these become one-liners with window functions, versus the painful self-join + correlated-subquery gymnastics they'd otherwise require.\n\nThis cheat sheet covers the four primitive patterns every data engineer should have in muscle memory: (1) **Ranking** — ROW_NUMBER, RANK, DENSE_RANK, NTILE for ordering within partitions; (2) **Navigation** — LEAD, LAG, FIRST_VALUE, LAST_VALUE, NTH_VALUE for looking forward/backward in a window; (3) **Aggregation with frames** — SUM/AVG/COUNT/MIN/MAX OVER (...) with ROWS BETWEEN / RANGE BETWEEN for running totals and rolling windows; (4) **Analytic distributions** — PERCENT_RANK, CUME_DIST, PERCENTILE_CONT, PERCENTILE_DISC for percentile analysis.\n\n### The three things that trip engineers up\n\n**First**: the difference between RANK and DENSE_RANK and ROW_NUMBER. If two rows tie on the ORDER BY, RANK skips ranks (1, 1, 3), DENSE_RANK doesn't (1, 1, 2), ROW_NUMBER breaks the tie arbitrarily (1, 2, 3). Pick deliberately — the wrong choice silently produces wrong leaderboards. **Second**: the frame clause (ROWS BETWEEN ... AND ...). The default for most aggregate window functions is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` — cumulative from the start. For rolling 7-day windows, you need explicit `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`. Forgetting this is a top source of wrong numbers in dashboards. **Third**: PARTITION BY semantics. Each partition is independent; window functions don't cross partition boundaries. Mistake: partitioning by a column that varies within what you thought was one group, producing per-sub-partition ranks instead of per-group ranks.\n\nSnowflake specifically: **QUALIFY** clause lets you filter on window function results without a subquery — `SELECT * FROM t QUALIFY ROW_NUMBER() OVER (PARTITION BY id ORDER BY ts DESC) = 1` for deduplication-keep-latest. BigQuery, Databricks and DuckDB support QUALIFY too; Postgres does not, so there you still wrap the window in a subquery or CTE and filter outside.",
    whenToUse: {
      use: [
        "You need running totals, rolling averages, or cumulative sums across ordered data",
        "You need to rank rows within groups (top-N-per-category, leaderboards, per-user-latest)",
        "You're deduplicating rows and want to keep the latest/first per group (ROW_NUMBER + QUALIFY)",
        "You need period-over-period deltas (LEAD/LAG for month-over-month, year-over-year growth)",
        "You're computing percentiles, medians, or distribution metrics within partitions",
        "You're session-izing events (gap detection using LAG + conditional aggregation)"
      ],
      avoid: [
        "You just need plain GROUP BY aggregates — don't overcomplicate with unnecessary windows",
        "You need JOIN-based logic that windows can't express (windows don't cross partitions)",
        "You're on a warehouse that doesn't support QUALIFY — fall back to subquery/CTE wrapping",
        "Performance matters and data is huge — some window patterns force full partition materialization; benchmark on production scale",
        "You're new to SQL entirely — learn GROUP BY and JOIN fundamentals first, then tackle windows"
      ]
    },
    sections: [
      {
        title: 'Window Function Syntax',
        type: 'code',
        language: 'sql',
        code: `-- General syntax
SELECT
  column,
  FUNCTION() OVER (
    [PARTITION BY col1, col2]
    [ORDER BY col3 [ASC|DESC]]
    [ROWS|RANGE BETWEEN frame_start AND frame_end]
  ) AS alias
FROM table;

-- Frame options:
--   RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW  (default with ORDER BY: peers of the current row are included)
--   ROWS BETWEEN 3 PRECEDING AND 3 FOLLOWING
--   ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING`,
      },
      {
        title: 'Ranking Functions',
        type: 'table',
        columns: ['Function', 'Description', 'Example', 'Result for ties (1,1,3)'],
        items: [
          ['ROW_NUMBER()', 'Unique sequential number', 'ROW_NUMBER() OVER (ORDER BY salary DESC)', '1, 2, 3 (no ties)'],
          ['RANK()', 'Rank with gaps for ties', 'RANK() OVER (ORDER BY salary DESC)', '1, 1, 3 (skips 2)'],
          ['DENSE_RANK()', 'Rank without gaps', 'DENSE_RANK() OVER (ORDER BY salary DESC)', '1, 1, 2 (no gaps)'],
          ['NTILE(n)', 'Divide into n buckets', 'NTILE(4) OVER (ORDER BY salary)', 'Quartile assignment'],
          ['PERCENT_RANK()', 'Relative rank (0 to 1)', 'PERCENT_RANK() OVER (ORDER BY salary)', '0.0, 0.0, 0.5'],
        ],
      },
      {
        title: 'Value Functions',
        type: 'table',
        columns: ['Function', 'Description', 'Example'],
        items: [
          ['LAG(col, n, default)', 'Value from n rows before', 'LAG(revenue, 1, 0) OVER (ORDER BY month)'],
          ['LEAD(col, n, default)', 'Value from n rows after', 'LEAD(revenue, 1, 0) OVER (ORDER BY month)'],
          ['FIRST_VALUE(col)', 'First value in the window', 'FIRST_VALUE(price) OVER (PARTITION BY product ORDER BY date)'],
          ['LAST_VALUE(col)', 'Last value in the window', 'LAST_VALUE(price) OVER (PARTITION BY product ORDER BY date ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)'],
          ['NTH_VALUE(col, n)', 'Nth value in the window', 'NTH_VALUE(score, 2) OVER (ORDER BY score DESC)'],
        ],
      },
      {
        title: 'Aggregate Window Functions',
        type: 'table',
        columns: ['Pattern', 'SQL', 'Use Case'],
        items: [
          ['Running Total', 'SUM(amount) OVER (ORDER BY date)', 'Cumulative revenue over time'],
          ['Running Average', 'AVG(amount) OVER (ORDER BY date ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)', '7-day moving average'],
          ['Running Count', 'COUNT(*) OVER (ORDER BY date)', 'Cumulative event count'],
          ['Partition Total', 'SUM(amount) OVER (PARTITION BY dept)', 'Department-level total on every row'],
          ['Percent of Total', 'amount / SUM(amount) OVER () * 100', 'Each row as percentage of grand total'],
          ['Percent of Group', 'amount / SUM(amount) OVER (PARTITION BY dept) * 100', 'Each row as percentage of group total'],
        ],
      },
      {
        title: 'Common Patterns',
        type: 'code',
        language: 'sql',
        code: `-- Deduplicate: keep latest row per key
SELECT * FROM (
  SELECT *, ROW_NUMBER() OVER (
    PARTITION BY user_id ORDER BY updated_at DESC
  ) AS rn
  FROM raw_events
) WHERE rn = 1;

-- Snowflake shortcut using QUALIFY
SELECT * FROM raw_events
QUALIFY ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY updated_at DESC) = 1;

-- Gap detection: find missing dates
SELECT date,
  LAG(date) OVER (ORDER BY date) AS prev_date,
  DATEDIFF('day', LAG(date) OVER (ORDER BY date), date) AS gap_days
FROM daily_metrics
HAVING gap_days > 1;

-- Year-over-Year comparison
SELECT month, revenue,
  LAG(revenue, 12) OVER (ORDER BY month) AS revenue_last_year,
  ROUND((revenue - LAG(revenue, 12) OVER (ORDER BY month))
    / NULLIF(LAG(revenue, 12) OVER (ORDER BY month), 0) * 100, 1) AS yoy_pct
FROM monthly_revenue;`,
      },
      {
        title: 'Performance Tips',
        type: 'tips',
        items: [
          'Window functions run AFTER WHERE, GROUP BY, and HAVING — filter first to reduce work',
          'PARTITION BY creates independent windows — use it to scope calculations to groups',
          'ORDER BY in OVER() is required for ranking and value functions but optional for aggregates',
          'Use QUALIFY (Snowflake/BigQuery) instead of wrapping in a subquery — cleaner and often faster',
          'Be explicit about frame bounds with LAST_VALUE — the default frame may not include all rows',
          'Multiple window functions with the same OVER() clause share a single sort pass',
        ],
      },
      {
        title: "Frames, Distributions & Named Windows",
        type: "table",
        columns: ["Pattern", "SQL", "Notes"],
        items: [
          ["CUME_DIST", "CUME_DIST() OVER (ORDER BY score)", "Fraction of rows at or below the current row"],
          ["PERCENTILE_CONT", "PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY amount)", "Interpolated median; an aggregate, not a per-row window in most dialects"],
          ["Rolling 7 rows", "SUM(amount) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)", "ROWS counts physical rows — gaps in dates make this not 7 days"],
          ["Rolling 7 days", "SUM(amount) OVER (ORDER BY day RANGE BETWEEN INTERVAL '6' DAY PRECEDING AND CURRENT ROW)", "RANGE with an offset needs a single numeric/date ORDER BY; syntax varies by dialect"],
          ["Named WINDOW", "SELECT SUM(a) OVER w, AVG(a) OVER w FROM t WINDOW w AS (PARTITION BY dept ORDER BY day);", "Define the window once when several functions share it"],
          ["Share of partition", "amount * 1.0 / SUM(amount) OVER (PARTITION BY dept)", "Multiply by 1.0 first so integer division does not zero the result"],
          ["First vs latest per group", "ROW_NUMBER() OVER (PARTITION BY id ORDER BY ts DESC, seq DESC)", "Add a deterministic tiebreaker or reruns pick different rows"],
          ["Lag with default", "LAG(amount, 1, 0) OVER (PARTITION BY customer ORDER BY month)", "Default fills the first row of each partition instead of NULL"],
        ],
      },
      {
        title: "Sessionization: Gaps-and-Islands Pattern",
        type: "code",
        language: "sql",
        code: `-- New session when the gap since the previous event exceeds 30 minutes
WITH flagged AS (
  SELECT user_id, event_ts,
    CASE WHEN LAG(event_ts) OVER (PARTITION BY user_id ORDER BY event_ts) IS NULL
           OR event_ts - LAG(event_ts) OVER (PARTITION BY user_id ORDER BY event_ts)
              > INTERVAL '30' MINUTE
         THEN 1 ELSE 0 END AS is_new_session
  FROM events
)
SELECT user_id, event_ts,
  SUM(is_new_session) OVER (PARTITION BY user_id ORDER BY event_ts
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS session_id
FROM flagged;`,
      },
      {
        title: "Window Function Review Checklist",
        type: "checklist",
        items: [
          { label: "Tie handling is deliberate", detail: "ROW_NUMBER for one winner, RANK/DENSE_RANK when ties must share a rank — and a tiebreaker in ORDER BY for dedupe.", checked: true },
          { label: "Frame is explicit where it matters", detail: "LAST_VALUE and rolling aggregates need ROWS/RANGE bounds written out; the default frame surprises.", checked: true },
          { label: "ROWS vs RANGE matches the question", detail: "7 preceding rows is not 7 preceding days when dates have gaps.", checked: true },
          { label: "Partition keys are the real group", detail: "Partitioning by a column that varies inside the group silently splits the window.", checked: true },
          { label: "QUALIFY only where the dialect supports it", detail: "Snowflake/BigQuery/Databricks/DuckDB yes; Postgres needs a subquery or CTE filter.", checked: true },
          { label: "Filters run before the window", detail: "WHERE/GROUP BY/HAVING evaluate first, so pre-filter to shrink sorts.", checked: true },
        ],
      },
    ],
    faqs: [
      { question: 'What is the difference between ROW_NUMBER, RANK, and DENSE_RANK?', answer: 'ROW_NUMBER assigns unique sequential numbers (no ties). RANK assigns the same number to ties but skips subsequent numbers (1,1,3). DENSE_RANK assigns the same number to ties without skipping (1,1,2). Use ROW_NUMBER for deduplication, RANK for competition-style ranking, and DENSE_RANK for dense ranking reports.' },
      { question: 'When should I use LAG vs LEAD?', answer: 'Use LAG to access previous rows (e.g., last month\'s revenue for month-over-month comparison). Use LEAD to access future rows (e.g., next scheduled delivery date). Both accept an offset parameter: LAG(col, 2) looks 2 rows back.' },
      { question: 'What is a window frame in SQL?', answer: 'A window frame defines which rows within the partition are included in the calculation. ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW gives a running total. ROWS BETWEEN 3 PRECEDING AND 3 FOLLOWING gives a 7-row moving window. Frame bounds only apply to aggregate window functions.' },
    ],
    relatedSlugs: ['snowflake-sql'],
    relatedArticles: ['/articles/snowflake-query-optimization-guide-2026', '/articles/snowflake-interview-questions-answers-2026'],
  },

  // ────────────────────────────────────────────
  // 3. dbt Commands Cheat Sheet
  // ────────────────────────────────────────────
  {
  "slug": "dbt-commands",
  "title": "dbt Commands Cheat Sheet",
  "shortDescription": "dbt CLI commands, selection syntax and state/defer patterns for dbt v2, dbt OSS and dbt v1, including freshness, show, retry and clone.",
  "category": "orchestration",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-27",
  "intro": "dbt (**data build tool**) is the transformation layer that turned SQL engineers into software engineers. Instead of scheduling a pile of stored procedures and hoping dependencies run in the right order, you write **modular SELECT statements** as models, dbt figures out the DAG from `ref()` calls, runs them in topological order, tests them, versions them in git, and documents them — all from a handful of CLI commands you'll use hundreds of times a week once it clicks.\n\nThis cheat sheet is organized around the commands you actually run in daily practice, not a dump of every flag the docs list. The big four: **`dbt run`** (build models), **`dbt test`** (run assertions), **`dbt build`** (run + test + snapshot + seed in DAG order — the one you'll mostly use), and **`dbt compile`** (render Jinja to raw SQL without executing — critical for debugging). Then the selector syntax: `dbt build -s my_model+` (downstream), `+my_model` (upstream), `+my_model+` (both), `tag:finance`, `state:modified+` (Slim CI).\n\n### The commands that actually save the day\n\n**`dbt run --defer --state path/to/prod/manifest.json`** is how you run just the models you changed locally while *referring to* production versions of everything upstream — no need to build the whole warehouse for a one-model change. Combined with `state:modified+`, this is Slim CI, and it's the single biggest dbt productivity win after you graduate from `dbt run` on everything.\n\n**`dbt run-operation <macro_name> --args '{key: value}'`** runs any macro as a one-off — backfills, grants, cache clears, admin scripts. Write the logic as a macro, check it into git, run it on demand. Replaces 80% of the stored-procedures-for-ops pattern.\n\n**`dbt docs generate && dbt docs serve`** builds a fully-interactive lineage graph + column-level documentation site from your YAML descriptions. Share it with analysts and they stop asking you what `dim_customer.segment` means. **`dbt ls -s tag:finance --resource-type model`** lists all models matching a selector — invaluable for \"how many models touch X?\" questions.\n\nOne nuance that trips engineers new to dbt: **dbt is stateless between runs unless you tell it otherwise**. `--state` + `--defer` + `state:modified+` is the trio that makes dbt feel \"smart\" in CI. Without them, every CI run rebuilds everything from scratch. With them, CI rebuilds only what changed and its downstream, referring to prod for the rest.\n\n### Which dbt is this, exactly?\n\nNaming changed in September 2026 and older cheat sheets now mislead. The Rust-based engine developed under the codename **Fusion** reached general availability and is simply called **dbt**, versioned as **dbt v2** and recommended for most teams. **dbt OSS** is the Apache 2.0 open-source distribution of the same v2 foundation, packaged as `dbt-oss`. **dbt v1** is the original Python-based line, still maintained. The command surface in this sheet — build, test, compile, selection syntax, state and defer — is shared across all three, because both v2 distributions implement the same language specification. Differences concentrate in capability layers: v2 adds built-in SQL linting and formatting (`dbt lint`, `dbt format`), richer editor analysis, and commands such as `dbt freshness` covering models as well as sources, `dbt check`, and `dbt system`. Run `dbt --version` before trusting any environment, and pin versions in CI: from 2 February 2027 unpinned `dbt-core` installs resolve to dbt OSS and unpinned adapter packages resolve to dbt v2.",
  "whenToUse": {
    "use": [
      "You're authoring, testing, or debugging dbt models and need the CLI commands at your fingertips",
      "You're setting up Slim CI and need the --defer / --state / state:modified+ pattern",
      "You're writing macros and need run-operation, compile, and selector syntax",
      "You're debugging a failing DAG and need to isolate specific models with selectors (model+, +model, tag:x)",
      "You're new to dbt platform and need the CLI equivalents of the UI buttons",
      "You're running ops-like tasks (grants, backfills) and need run-operation patterns",
      "You're sorting out dbt v2 versus dbt OSS versus dbt v1 naming and which commands exist in each"
    ],
    "avoid": [
      "You need architectural guidance — use the dbt best practices cheat sheet instead",
      "You need Jinja deep-dives — macros/materializations warrant their own reference",
      "You're pinned to an old dbt v1 release — flag syntax may differ; check that version's docs",
      "You need Snowflake-specific dbt patterns (streams, dynamic tables, Snowpark) — see dbt-projects-on-snowflake guide",
      "You're deciding between dbt v2, dbt OSS and dbt platform — this is a reference, not a decision doc",
      "You need dbt Mesh governance design — public models, versions and contracts warrant their own reference"
    ]
  },
  "sections": [
    {
      "title": "Core CLI Commands",
      "type": "table",
      "columns": [
        "Command",
        "Description",
        "Common Flags"
      ],
      "items": [
        [
          "dbt run",
          "Execute all models",
          "--select model_name, --full-refresh, --target prod"
        ],
        [
          "dbt test",
          "Run all tests",
          "--select model_name, --store-failures"
        ],
        [
          "dbt build",
          "Run + test + snapshot + seed (recommended)",
          "--select +model_name+, --full-refresh"
        ],
        [
          "dbt compile",
          "Compile SQL without executing",
          "--select model_name"
        ],
        [
          "dbt seed",
          "Load CSV files from /seeds into warehouse",
          "--select seed_name, --full-refresh"
        ],
        [
          "dbt snapshot",
          "Execute snapshot models (SCD)",
          "--select snapshot_name"
        ],
        [
          "dbt docs generate",
          "Generate documentation site",
          "(no common flags)"
        ],
        [
          "dbt docs serve",
          "Serve docs on localhost:8080",
          "--port 8081"
        ],
        [
          "dbt freshness",
          "Check source and model freshness (dbt v2; dbt source freshness is the legacy sources-only form)",
          "--resource-type source|model, --select source:raw"
        ],
        [
          "dbt clean",
          "Delete clean-targets dirs (target/ and dbt_packages/ by default)",
          "(no flags)"
        ],
        [
          "dbt deps",
          "Install packages from packages.yml",
          "(no flags)"
        ],
        [
          "dbt debug",
          "Test connection and config",
          "(no flags)"
        ],
        [
          "dbt show",
          "Preview model output rows without materialising",
          "--select model_name, --limit 20"
        ],
        [
          "dbt retry",
          "Rerun failed and skipped nodes from the last invocation",
          "(reads target/run_results.json)"
        ],
        [
          "dbt clone",
          "Clone selected nodes from state into the target schema",
          "--state prod-artifacts/, --full-refresh"
        ],
        [
          "dbt ls",
          "List resources matching a selector",
          "--select state:modified+, --resource-type model"
        ]
      ]
    },
    {
      "title": "Node Selection Syntax",
      "type": "table",
      "columns": [
        "Selector",
        "Meaning",
        "Example"
      ],
      "items": [
        [
          "model_name",
          "Single model",
          "dbt run --select my_model"
        ],
        [
          "+model_name",
          "Model and all upstream deps",
          "dbt run --select +stg_orders"
        ],
        [
          "model_name+",
          "Model and all downstream deps",
          "dbt run --select stg_orders+"
        ],
        [
          "+model_name+",
          "Model + all upstream + downstream",
          "dbt build --select +dim_customers+"
        ],
        [
          "tag:tag_name",
          "All models with tag",
          "dbt run --select tag:daily"
        ],
        [
          "path:models/staging",
          "All models in directory",
          "dbt run --select path:models/staging"
        ],
        [
          "source:src_name",
          "A source and related models",
          "dbt freshness --select source:raw"
        ],
        [
          "@model_name",
          "Model + parents + children + children's parents",
          "dbt run --select @fct_orders"
        ],
        [
          "--exclude",
          "Exclude from selection",
          "dbt run --select staging --exclude stg_legacy"
        ]
      ]
    },
    {
      "title": "Jinja & Macros",
      "type": "code",
      "language": "sql",
      "code": "-- Reference another model\nSELECT * FROM {{ ref('stg_customers') }}\n\n-- Reference a source\nSELECT * FROM {{ source('raw', 'orders') }}\n\n-- Config block in model\n{{ config(\n    materialized='incremental',\n    unique_key='order_id',\n    on_schema_change='sync_all_columns'\n) }}\n\n-- Incremental filter\n{% if is_incremental() %}\n  WHERE updated_at > (SELECT MAX(updated_at) FROM {{ this }})\n{% endif %}\n\n-- Materialization by target: one config call, Jinja expression inside it\n-- (wrapping config() in {% if %} blocks is not reliable - config is parsed, not executed)\n{{ config(materialized='table' if target.name == 'prod' else 'view') }}\n\n-- Loop / dynamic SQL\n{% set payment_methods = ['credit_card', 'bank_transfer', 'gift_card'] %}\n{% for method in payment_methods %}\n  SUM(CASE WHEN payment_method = '{{ method }}' THEN amount END) AS {{ method }}_amount\n  {% if not loop.last %},{% endif %}\n{% endfor %}"
    },
    {
      "title": "Materializations",
      "type": "table",
      "columns": [
        "Type",
        "When to Use",
        "Rebuild Behavior"
      ],
      "items": [
        [
          "view",
          "Lightweight models, low compute, always fresh",
          "Recreated as a SQL view on every run"
        ],
        [
          "table",
          "Final/reporting models, heavy joins, need performance",
          "Full drop and rebuild on every run"
        ],
        [
          "incremental",
          "Large fact tables, append/merge new data only",
          "Only processes new rows (with is_incremental filter)"
        ],
        [
          "ephemeral",
          "DRY helper CTEs, no warehouse object needed",
          "Injected as CTE into downstream models"
        ],
        [
          "materialized_view",
          "Warehouse-managed materialized view (adapter-dependent)",
          "dbt owns the definition; the warehouse refreshes the data"
        ]
      ]
    },
    {
      "title": "Project Structure Best Practices",
      "type": "tips",
      "items": [
        "Organize models in layers: staging/ → intermediate/ → marts/ (facts + dimensions)",
        "Prefix staging models with stg_, intermediate with int_, facts with fct_, dimensions with dim_",
        "One staging model per source table — no joins, only renaming and casting",
        "Use sources (not hardcoded table names) for all raw data references",
        "Add schema.yml tests for every model: unique, not_null on primary keys minimum",
        "Use tags for orchestration grouping: tag:hourly, tag:daily, tag:weekly",
        "Keep incremental models simple — use unique_key for merge logic",
        "Set +materialized: view in dbt_project.yml for staging, table for marts"
      ]
    },
    {
      "title": "State, Result & Config Selectors",
      "type": "table",
      "columns": [
        "Selector",
        "Meaning",
        "Example"
      ],
      "items": [
        [
          "state:modified+",
          "Changed models plus downstream (Slim CI)",
          "dbt build --select state:modified+ --defer --state prod-artifacts/"
        ],
        [
          "state:new",
          "Models that did not exist in the previous manifest",
          "dbt ls --select state:new --state prod-artifacts/"
        ],
        [
          "result:error",
          "Nodes that errored in the last run",
          "dbt build --select result:error+"
        ],
        [
          "config.materialized:incremental",
          "All incremental models",
          "dbt run --select config.materialized:incremental"
        ],
        [
          "fqn:staging.*",
          "Fully-qualified name pattern",
          "dbt ls --select fqn:staging.*"
        ],
        [
          "Intersection (comma)",
          "Models matching both selectors",
          "dbt build --select tag:daily,path:models/marts"
        ],
        [
          "Union (space)",
          "Models matching either selector",
          "dbt build --select stg_orders stg_customers"
        ],
        [
          "--full-refresh",
          "Rebuild incremental models and seeds from scratch",
          "dbt build --select fct_orders --full-refresh"
        ]
      ]
    },
    {
      "title": "dbt Command Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "Default verb is dbt build",
          "detail": "Models, tests, seeds and snapshots in DAG order — not run now, test later.",
          "checked": true
        },
        {
          "label": "Slim CI compares against a saved prod manifest",
          "detail": "state:modified+ with --defer and --state, building into a CI schema, never prod.",
          "checked": true
        },
        {
          "label": "Snapshots are not a materialization",
          "detail": "Materializations are view/table/incremental/ephemeral (plus adapter materialized_view); snapshots are their own resource type run by dbt snapshot/build.",
          "checked": true
        },
        {
          "label": "dbt clean removes clean-targets",
          "detail": "target/ and dbt_packages/ in the starter config; re-run dbt deps afterwards.",
          "checked": true
        },
        {
          "label": "Tests live under data_tests: in current dbt",
          "detail": "The older tests: key still parses, but new YAML should use data_tests:.",
          "checked": true
        },
        {
          "label": "Compile before you run when debugging Jinja",
          "detail": "dbt compile shows the rendered SQL in target/compiled without touching the warehouse.",
          "checked": true
        }
      ]
    },
    {
      "title": "Command Habits That Prevent Incidents",
      "type": "tips",
      "items": [
        "dbt build --select state:modified+ in CI; dbt build with no selector is for local sandboxes, not shared targets",
        "Read target/compiled SQL when a macro surprises you — Jinja errors are obvious once rendered",
        "dbt retry reruns only failed and skipped nodes from the last run_results.json",
        "Use --target explicitly in scripts; a default profile target pointing at prod is an incident waiting for a tired engineer",
        "dbt ls with a selector before dbt run with it, whenever the selector is new",
        "Source freshness failures are data incidents, not dbt noise: alert on them separately from model failures"
      ]
    },
    {
      "title": "dbt v2, dbt OSS and dbt v1: Which CLI Is Installed",
      "type": "table",
      "columns": [
        "Distribution",
        "What it is",
        "Choose it when"
      ],
      "items": [
        [
          "dbt v2 (package: dbt)",
          "Rust-based engine formerly codenamed Fusion, GA September 2026; recommended, free to install and run locally, adapters bundled",
          "Default choice for new projects and migrations; adds SQL linting, editor analysis and platform-connected features"
        ],
        [
          "dbt OSS (package: dbt-oss)",
          "Apache 2.0 open-source distribution of the v2 foundation; standard command set, narrower capability surface",
          "Strict open-source licence requirement, or building custom tooling on the runtime"
        ],
        [
          "dbt v1 (package: dbt-core, pinned)",
          "Original Python-based line, still maintained; adapter packages installed separately",
          "Project not yet validated on v2, or adapter/package compatibility still pending"
        ],
        [
          "dbt --version",
          "Prints installed distribution and version",
          "First check in any environment behaving unexpectedly; script it in CI images"
        ],
        [
          "Pin versions everywhere",
          "Unpinned dbt-core resolves to dbt OSS and unpinned adapter packages to dbt v2 from 2 February 2027",
          "CI, Docker and orchestrator environments that must stay deterministic"
        ]
      ]
    },
    {
      "title": "Newer Commands Worth Knowing (v2 Era)",
      "type": "table",
      "columns": [
        "Command",
        "What it does",
        "Notes"
      ],
      "items": [
        [
          "dbt freshness",
          "Evaluates sources and models with freshness configured",
          "dbt v2; legacy dbt source freshness checks sources only; results in target/freshness.json"
        ],
        [
          "dbt show --select model_name",
          "Previews transformed rows without building the model",
          "Fast sanity check before a full build; supports inline queries"
        ],
        [
          "dbt retry",
          "Re-executes the last invocation from the point of failure",
          "Needs run_results.json from the failed run; failed plus skipped nodes only"
        ],
        [
          "dbt clone --state prod-artifacts/",
          "Copies selected production relations into the target schema",
          "Zero-copy where the warehouse supports it; use when deferral reads are not enough"
        ],
        [
          "dbt lint / dbt format",
          "SQL linting and formatting built into the engine",
          "dbt v2 only; format follows .sqlfluff layout rules, alias dbt fmt"
        ],
        [
          "dbt check",
          "Runs checks against the dbt Information Schema",
          "dbt v2 and later"
        ],
        [
          "dbt system",
          "Updates or uninstalls dbt v2, pre-installs ADBC adapter drivers",
          "dbt v2 only"
        ],
        [
          "dbt build -s state:modified+ --defer --state prod/",
          "Slim CI: build changed nodes and downstream, defer parents to production",
          "Add --defer-state to split comparison baseline from deferral source"
        ]
      ]
    }
  ],
  "faqs": [
    {
      "question": "What is the difference between dbt run and dbt build?",
      "answer": "dbt run only executes model SQL. dbt build runs models AND tests AND seeds AND snapshots in dependency order. Use dbt build as your default — it ensures tests run immediately after each model, catching issues early."
    },
    {
      "question": "How do incremental models work in dbt?",
      "answer": "Incremental models only process new or changed rows instead of rebuilding the entire table. Use the is_incremental() macro to add a WHERE filter that selects only rows newer than the latest data in the target table. Use --full-refresh to force a complete rebuild when schema changes."
    },
    {
      "question": "What does the + symbol mean in dbt select syntax?",
      "answer": "The + prefix means \"include all upstream dependencies\" (+model runs the model and everything it depends on). The + suffix means \"include all downstream dependents\" (model+ runs the model and everything that depends on it). Combine both for the full lineage: +model+."
    },
    {
      "question": "What is the difference between dbt v2, dbt OSS and dbt v1?",
      "answer": "dbt v2 is the current Rust-based generation, formerly codenamed Fusion, GA since September 2026 and recommended for most teams. dbt OSS is the Apache 2.0 open-source distribution of the same v2 foundation. dbt v1 is the original Python-based line, still maintained. Project logic and core commands carry across all three; licensing and capability layers differ."
    },
    {
      "question": "dbt freshness or dbt source freshness: which command should scripts call?",
      "answer": "On dbt v2, call dbt freshness: it evaluates sources and models with freshness configured and writes target/freshness.json, with --resource-type to split the two. dbt source freshness is the legacy sources-only form, kept for backward compatibility, and still the right spelling on dbt v1."
    }
  ],
  "relatedSlugs": [
    "dbt-best-practices",
    "dbt-macros",
    "dbt-tests",
    "snowflake-sql",
    "airflow-essentials"
  ],
  "relatedArticles": [
    "/articles/dbt-state-skip-unchanged-models",
    "/articles/dbt-slim-ci-snowflake-credit-maths",
    "/articles/dbt-projects-snowflake-structure"
  ]
},

  // ────────────────────────────────────────────
  // 4. Apache Airflow Cheat Sheet
  // ────────────────────────────────────────────
  {
    slug: 'airflow-essentials',
    title: 'Apache Airflow Cheat Sheet',
    shortDescription: 'Essential Airflow CLI commands, DAG patterns, operators, and best practices for orchestrating data pipelines.',
    category: 'orchestration',
    difficulty: 'Intermediate',
    lastUpdated: '2026-12-19',
    intro: "Apache Airflow is the **incumbent orchestrator** for data pipelines — originally Airbnb-built, now an Apache top-level project and the backbone of managed services like **AWS MWAA**, **Google Cloud Composer**, and **Astronomer**. It's the tool that turned cron-plus-bash-scripts-plus-hope into a real discipline: pipelines-as-Python-code, dependency DAGs, retries, backfills, and a UI that actually shows you what ran and why it failed.\n\nThis cheat sheet is structured around the things Airflow engineers actually *do*: author DAGs, pick the right operator, trigger/backfill/clear runs from the CLI, wire up connections and variables, and debug failing tasks. **Don't skip the TaskFlow API section** — the modern `@task` decorator syntax replaces XCom push/pull ceremony with plain Python function calls and is what you should be writing in 2026. This sheet targets **Airflow 3** (`schedule=`, `EmptyOperator`, `airflow db migrate`); Airflow 2 spellings such as `schedule_interval=` and `DummyOperator` were removed in 3.0 and are called out where they differ.\n\n### The Airflow concepts that matter in practice\n\n**DAG = Directed Acyclic Graph** — a Python file that defines a schedule, a set of tasks, and their dependencies. Airflow scans your `dags/` folder every few minutes and registers whatever DAGs it finds. **Operator** = a class that does one thing: `BashOperator` runs a shell command, `PythonOperator` calls a function, `SQLExecuteQueryOperator` runs SQL, `KubernetesPodOperator` spins up a pod. **Task** = an instance of an operator in a specific DAG. **Task Instance** = a specific run of a task for a specific logical date.\n\n**Three things every Airflow engineer gets wrong at least once**: (1) **the logical date is the start of the interval, not the end** — a daily DAG covering Feb 4 runs after that interval closes, with `logical_date = Feb 4 00:00`. Use `{{ data_interval_start }}` / `{{ data_interval_end }}` in templates; the old `execution_date` context variable was removed in Airflow 3. (2) **XCom is for small values only** — pushing a DataFrame through XCom is an antipattern; use S3/GCS/object storage and pass a URI. (3) **Task retries don't reset state** — if a Python task fails halfway through a list, the retry starts from the top, not where it left off. Make tasks idempotent.\n\nOn managed vs self-hosted: **MWAA** and **Composer** handle the scheduler/webserver/metadata DB for you; you just drop DAGs into an S3/GCS bucket. **Astronomer Cloud** adds CI/CD, better observability, and enterprise support. **Self-hosted on Kubernetes** (official Helm chart) gives you the most control but you own the operational burden.",
    whenToUse: {
      use: [
        "You're authoring or debugging Airflow DAGs and need syntax/patterns at your fingertips",
        "You're migrating from cron + bash and need to understand Airflow's core abstractions",
        "You're using managed Airflow (MWAA, Composer, Astronomer) and need the Python DAG API, not the infrastructure",
        "You need the TaskFlow API (@task decorator) patterns for modern Airflow 3 code",
        "You're debugging task failures and need CLI commands (airflow tasks test, clear, trigger) and XCom patterns",
        "You're wiring up Connections and Variables for databases, cloud services, and APIs"
      ],
      avoid: [
        "You need a modern orchestrator comparison (Dagster, Prefect, Argo, Mage) — this is Airflow-specific",
        "You're on Airflow 1.x or early 2.x — schedule_interval, DummyOperator and SLA spellings differ; upgrade or translate first",
        "You need deep Kubernetes/Helm operations knowledge — this covers the DAG layer, not the platform",
        "You need Snowflake-specific Airflow patterns (streams, tasks) — see Snowflake orchestration guides",
        "You're deciding between Airflow and dbt Cloud / Snowflake Tasks — this is a reference, not a decision doc"
      ]
    },
    sections: [
      {
        title: 'CLI Commands',
        type: 'table',
        columns: ['Command', 'Description', 'Example'],
        items: [
          ['airflow dags list', 'List all DAGs', 'airflow dags list -o table'],
          ['airflow dags trigger', 'Manually trigger a DAG', 'airflow dags trigger my_dag --conf \'{"key":"val"}\''],
          ['airflow dags pause', 'Pause a DAG', 'airflow dags pause my_dag'],
          ['airflow dags unpause', 'Unpause a DAG', 'airflow dags unpause my_dag'],
          ['airflow tasks test', 'Test a single task (no state)', 'airflow tasks test my_dag my_task 2026-01-01'],
          ['airflow tasks run', 'Run a task with state tracking', 'airflow tasks run my_dag my_task 2026-01-01'],
          ['airflow tasks list', 'List tasks in a DAG', 'airflow tasks list my_dag --tree'],
          ['airflow db migrate', 'Create/upgrade the metadata DB schema (replaces db init / db upgrade)', 'airflow db migrate'],
          ['airflow connections list', 'List all connections', 'airflow connections list -o table'],
          ['airflow variables get', 'Get a variable value', 'airflow variables get my_variable'],
          ['airflow info', 'Show Airflow config info', 'airflow info'],
        ],
      },
      {
        title: 'DAG Definition Pattern',
        type: 'code',
        language: 'python',
        code: `from airflow.sdk import DAG
from airflow.providers.standard.operators.python import PythonOperator
from airflow.providers.common.sql.operators.sql import SQLExecuteQueryOperator
from datetime import datetime, timedelta

default_args = {
    'owner': 'data-engineering',
    'depends_on_past': False,
    'email_on_failure': True,
    'email': ['team@company.com'],
    'retries': 2,
    'retry_delay': timedelta(minutes=5),
}

with DAG(
    dag_id='daily_etl_pipeline',
    default_args=default_args,
    description='Daily ETL from sources to warehouse',
    schedule='0 6 * * *',                # 6 AM daily (schedule_interval was removed in Airflow 3)
    start_date=datetime(2026, 1, 1),
    catchup=False,
    tags=['etl', 'daily', 'production'],
    max_active_runs=1,
) as dag:

    extract = PythonOperator(
        task_id='extract_data',
        python_callable=extract_from_api,
    )

    transform = SQLExecuteQueryOperator(
        task_id='transform_data',
        conn_id='snowflake_prod',
        sql='sql/transform.sql',
    )

    validate = PythonOperator(
        task_id='validate_output',
        python_callable=run_data_quality_checks,
    )

    extract >> transform >> validate`,
      },
      {
        title: 'Common Operators',
        type: 'table',
        columns: ['Operator', 'Use Case', 'Key Parameters'],
        items: [
          ['PythonOperator', 'Run Python functions', 'python_callable, op_args, op_kwargs'],
          ['BashOperator', 'Run shell commands', 'bash_command, env'],
          ['SQLExecuteQueryOperator', 'Execute SQL (Snowflake/Postgres/...)', 'conn_id, sql, parameters'],
          ['S3ToSnowflakeOperator', 'Load S3 files into Snowflake (snowflake provider)', 's3_keys, table, schema, file_format'],
          ['EmailOperator', 'Send email notifications', 'to, subject, html_content'],
          ['BranchPythonOperator', 'Conditional branching', 'python_callable (must return task_id)'],
          ['TriggerDagRunOperator', 'Trigger another DAG', 'trigger_dag_id, conf, wait_for_completion'],
          ['ShortCircuitOperator', 'Skip downstream if False', 'python_callable (returns True/False)'],
          ['EmptyOperator', 'No-op for DAG structure (DummyOperator was removed in Airflow 3)', 'task_id (used for join points)'],
          ['TaskGroup', 'Visual grouping of tasks', 'group_id, tooltip'],
        ],
      },
      {
        title: 'Schedule Quick Reference (schedule= in Airflow 3)',
        type: 'table',
        columns: ['Schedule', 'Cron Expression', 'Preset String'],
        items: [
          ['Every minute', '* * * * *', '(custom cron)'],
          ['Manual only', '(no schedule)', 'schedule=None (the Airflow 3 default)'],
          ['Once, at start_date', '(single run)', '@once'],
          ['Hourly', '0 * * * *', '@hourly'],
          ['Daily at midnight', '0 0 * * *', '@daily'],
          ['Weekly (Sunday)', '0 0 * * 0', '@weekly'],
          ['Monthly (1st)', '0 0 1 * *', '@monthly'],
          ['Yearly (Jan 1)', '0 0 1 1 *', '@yearly'],
          ['Weekdays 6 AM', '0 6 * * 1-5', '(custom cron)'],
          ['Every 15 min', '*/15 * * * *', '(custom cron)'],
        ],
      },
      {
        title: 'Best Practices',
        type: 'tips',
        items: [
          'Set catchup explicitly: Airflow 2 defaulted to True, Airflow 3 defaults to False — do not rely on either default',
          'Use max_active_runs=1 for ETL DAGs to prevent parallel run conflicts',
          'Store SQL in separate files (sql/ directory) instead of inline strings',
          'Use Airflow Variables and Connections — never hardcode credentials in DAGs',
          'Use TaskGroups to visually organize complex DAGs instead of SubDAGs (deprecated)',
          'Set meaningful retries and retry_delay — most transient failures resolve in 5 minutes',
          'Use depends_on_past=False unless tasks truly depend on their own previous run',
          'Tag DAGs (tags=[\'etl\',\'daily\']) for filtering in the Airflow UI',
        ],
      },
      {
        title: "TaskFlow API Pattern (Airflow 3)",
        type: "code",
        language: "python",
        code: `from airflow.sdk import dag, task
from pendulum import datetime

@dag(schedule="@daily", start_date=datetime(2026, 1, 1),
     catchup=False, tags=["etl", "daily"])
def daily_etl():
    @task
    def extract(ds=None):
        # ds is the logical date string, e.g. 2026-12-18
        return {"rows": 1200, "partition": ds}

    @task
    def load(stats: dict):
        print(f"Loading {stats['rows']} rows for {stats['partition']}")

    load(extract())   # return value flows through XCom automatically

daily_etl()`,
      },
      {
        title: "Airflow 3 Migration & Production Checklist",
        type: "checklist",
        items: [
          { label: "schedule= everywhere", detail: "schedule_interval= and timetable= were removed in 3.0; one unified schedule argument takes cron, presets, timedeltas, timetables or Assets.", checked: true },
          { label: "EmptyOperator, standard-provider imports", detail: "DummyOperator is gone; core operators live in airflow.providers.standard.*, DAG/task decorators in airflow.sdk.", checked: true },
          { label: "airflow db migrate for the metadata DB", detail: "db init / db upgrade spellings are gone; migrate creates and upgrades the schema.", checked: true },
          { label: "No sla= arguments", detail: "The SLA feature was removed in Airflow 3 (deadline alerts are its replacement); alert on task failure and freshness instead.", checked: true },
          { label: "catchup and schedule set explicitly", detail: "Defaults flipped in 3.0 (catchup False, schedule None); spell both out so upgrades do not change behaviour silently.", checked: true },
          { label: "Tasks are idempotent and XCom stays small", detail: "Retries restart the task from the top; pass URIs through XCom, data through object storage.", checked: true },
        ],
      },
      {
        title: "Airflow 3 Habits",
        type: "tips",
        items: [
          "Import DAG and decorators from airflow.sdk; core operators from airflow.providers.standard.*",
          "Bare cron strings in schedule= trigger at the tick in Airflow 3 (CronTriggerTimetable); pass a timetable explicitly if you need data-interval semantics",
          "Assets replaced Datasets for data-aware scheduling; list them in schedule= to run when upstream data lands",
          "airflow dags test runs a DAG locally without the scheduler — the fastest import-error check in CI",
          "Deadline alerts replace removed SLAs; until they are configured, alert on failure plus output freshness",
          "Pin provider package versions alongside Airflow itself; operator behaviour ships in providers, not core",
        ],
      },
    ],
    faqs: [
      { question: 'What replaced schedule_interval and timetable in Airflow 3?', answer: 'The unified schedule= argument. Pass a cron string or preset (@daily, @hourly), a timedelta, a timetable object for custom logic like business-days-only, or a list of Assets for data-aware scheduling. schedule_interval= and timetable= were removed in Airflow 3.0; DAGs still using them fail to parse.' },
      { question: 'Should I use catchup=True or catchup=False?', answer: 'Set it explicitly on every DAG. Airflow 2 defaulted catchup to True; Airflow 3 flipped the default to False, so the same DAG backfills on one version and not the other. catchup=False runs only the latest interval; catchup=True backfills every missed interval since start_date — a start_date months ago can trigger hundreds of runs.' },
      { question: 'How do I pass data between Airflow tasks?', answer: 'Use XComs (cross-communication) to pass small data between tasks. Tasks can push values with xcom_push() or return values (auto-pushed). Downstream tasks pull with xcom_pull(task_ids=\'upstream_task\'). For large data, write to a shared storage (S3, GCS) and pass the file path via XComs.' },
    ],
    relatedSlugs: ['dbt-commands', 'snowflake-sql'],
    relatedArticles: ['/articles/snowflake-dbt-projects-airflow-orchestration', '/articles/dynamic-airflow-dags-snowflake-metadata'],
  },

  // ────────────────────────────────────────────
  // 5. Snowflake Interview Questions
  // ────────────────────────────────────────────
  {
    slug: 'snowflake-interview-questions',
    title: '16 Snowflake Interview Questions & Answers',
    shortDescription: 'Prepare for your Snowflake data engineer interview with these commonly asked questions covering architecture, performance tuning, security, and cost optimization.',
    category: 'interview',
    difficulty: 'Intermediate',
    lastUpdated: '2026-12-19',
    intro: "Snowflake interview prep breaks down into five skill areas: **architecture** (three-layer storage/compute/services separation, micro-partitions, result cache), **performance** (clustering keys, search optimization, warehouse sizing, query profile reading), **security & governance** (RBAC, row access policies, masking policies, network policies), **cost optimization** (auto-suspend, resource monitors, credit accounting by service), and **data engineering features** (Streams, Tasks, Dynamic Tables, Snowpipe, Snowpark). Interviewers at Snowflake customers (Capital One, JPMorgan, EA, Instacart, etc.) and at Snowflake itself probe all five.\n\nThe questions in this sheet are the ones that actually come up — pulled from real interview feedback across FAANG, fintech, and mid-market data teams in 2025-2026. You'll get the what *and* the why.\n\n### What interviewers are really testing\n\n**For junior/mid-level roles**: can you explain the architecture in 60 seconds? Do you know why Snowflake separates storage from compute and what that means for concurrency? Can you write a basic clustering strategy? **For senior roles**: can you diagnose a slow query from a QUERY_PROFILE screenshot? Do you know when **Search Optimization Service** beats a clustering key? Can you architect a **zero-copy cloning** strategy for dev/test environments? **For staff/principal roles**: trade-offs between **Dynamic Tables vs Streams+Tasks vs dbt incremental models**, cost modeling across warehouses + serverless tasks + Snowpipe + Cortex, and governance at enterprise scale (policies, tags, data classification).\n\nThree recurring themes: **credits**, **partitions**, and **caches**. Expect questions like \"walk me through how a SELECT query uses result cache, warehouse cache, and remote storage\" and \"explain micro-partition pruning with a concrete example.\" Memorize the three caches (result, metadata, local disk/warehouse) and their TTLs.",
    whenToUse: {
      use: [
        "You have a Snowflake technical interview coming up",
        "You're a hiring manager drafting interview rubrics for Snowflake roles",
        "You're prepping for a Snowflake SnowPro certification",
        "You want to benchmark your Snowflake knowledge against market expectations",
        "You're transitioning from another warehouse (Redshift, BigQuery) and need a gap analysis"
      ],
      avoid: [
        "You need hands-on lab exercises — this is Q&A, not hands-on practice",
        "You need the absolute latest 2026 features (Cortex Agents, Openflow) — check the Snowflake deep-dive cheatsheets",
        "You're prepping for a non-Snowflake warehouse interview — use the SQL interview cheat sheet instead",
        "You want SQL syntax reference — use the Snowflake SQL cheat sheet instead"
      ]
    },
    sections: [
      {
        title: 'Architecture & Core Concepts',
        type: 'qna',
        items: [
          { question: 'Explain Snowflake\'s multi-cluster shared data architecture.', answer: 'Snowflake separates storage, compute, and cloud services into three independent layers. Storage holds data in compressed columnar micro-partitions on cloud object storage. Compute (virtual warehouses) provides independent, elastically scalable MPP clusters. Cloud services handle metadata, authentication, query parsing, and optimization. This separation means compute can scale without affecting storage costs, and multiple warehouses can query the same data concurrently without contention.', tip: 'Interviewers love follow-ups about micro-partitions — mention they are 50-500MB compressed, immutable, and self-describing.' },
          { question: 'What are micro-partitions and how does Snowflake use them?', answer: 'Micro-partitions are immutable, compressed columnar storage units (50-500MB). Snowflake automatically partitions data as it\'s ingested — there\'s no manual sharding. Each micro-partition stores column metadata (min/max values, distinct count, null count) that enables partition pruning. When a query has a WHERE clause, Snowflake skips micro-partitions whose metadata shows they can\'t contain matching rows.', tip: 'Explain how CLUSTER BY helps when natural ordering degrades — it reorganizes micro-partitions by the cluster key.' },
          { question: 'What is the difference between Snowflake Standard and Enterprise editions?', answer: 'Enterprise adds multi-cluster warehouses (auto-scaling for concurrency), 90-day Time Travel (vs 1 day), materialized views, column-level and row-level security, dynamic data masking, and search optimization. Standard edition is sufficient for development and small workloads, but production environments with concurrency or compliance needs typically require Enterprise.', tip: 'Business Critical adds private link, HIPAA/PCI compliance, and tri-secret secure encryption.' },
          { question: 'How does Snowflake handle concurrency?', answer: 'Snowflake uses multi-cluster warehouses (Enterprise edition) that automatically spin up additional clusters when queries queue. Each cluster is a full MPP compute engine. The scaling policy can be Standard (favor performance, scale up quickly) or Economy (favor cost, scale up only when load sustains). Combined with the shared data layer, multiple warehouses can also query the same data simultaneously without locks.', tip: 'Mention resource monitors to prevent runaway costs from aggressive auto-scaling.' },
          { question: 'Explain Snowflake\'s zero-copy cloning.', answer: 'CLONE creates metadata-only copies of databases, schemas, or tables instantly — no data is physically duplicated. The clone shares the underlying micro-partitions with the source. Only when data is modified (INSERT, UPDATE, DELETE) in either the source or clone does Snowflake write new micro-partitions, at which point the objects diverge. This is ideal for creating dev/test environments from production without doubling storage costs.' },
        ],
      },
      {
        title: 'Performance & Optimization',
        type: 'qna',
        items: [
          { question: 'What is partition pruning and how do you optimize for it?', answer: 'Partition pruning is Snowflake\'s primary query optimization: it skips micro-partitions that can\'t match the query\'s WHERE predicates based on stored min/max metadata. To optimize: (1) filter on columns that data is naturally ordered by (e.g., timestamps), (2) use CLUSTER BY on high-cardinality filter columns for large tables, (3) avoid functions on filter columns (WHERE DATE(ts) = ... prevents pruning; use WHERE ts BETWEEN ... instead).', tip: 'Check pruning with SELECT SYSTEM$CLUSTERING_INFORMATION(\'table\') or look at "Partitions scanned" vs "Partitions total" in query profile.' },
          { question: 'When should you use a materialized view vs a regular table?', answer: 'Materialized views auto-refresh when base data changes and are ideal for expensive aggregations queried frequently (e.g., dashboard rollups). Use regular tables (via dbt or ETL) when you need complex multi-table joins, incremental logic, or control over refresh timing. Materialized views have restrictions: single-table source, no UDFs, no HAVING, no nested views. They also incur background maintenance costs.' },
          { question: 'How do you troubleshoot a slow Snowflake query?', answer: 'Use the Query Profile in Snowflake UI: (1) Check if partitions scanned >> partitions total (add CLUSTER BY or fix WHERE clauses), (2) Look for large "Bytes spilled to local/remote storage" (warehouse too small for the data volume — scale up), (3) Check "Queued" time (concurrency issue — scale out with multi-cluster), (4) Look for exploding joins (bad join keys causing Cartesian products). Also check QUERY_HISTORY view for historical patterns.', tip: 'A common gotcha: SELECT * on wide tables with VARIANT columns forces full deserialization — always project only needed columns.' },
          { question: 'Explain the difference between scaling up and scaling out in Snowflake.', answer: 'Scaling up means increasing warehouse size (XSMALL → MEDIUM → XLARGE) which adds more compute nodes to a single cluster — this helps complex queries process faster. Scaling out means adding more clusters via multi-cluster warehouses — this helps when many concurrent queries are queuing. Scale up for slow individual queries, scale out for concurrency bottlenecks.' },
          { question: 'What is the Search Optimization Service?', answer: 'Search Optimization Service (Enterprise edition) creates auxiliary data structures that accelerate point-lookup queries (WHERE id = ?) and substring/regex searches (WHERE col LIKE \'%term%\'). It\'s useful for selective queries on high-cardinality columns where partition pruning alone isn\'t sufficient. It adds storage and compute cost for maintenance, so enable it only on tables with known selective query patterns.' },
        ],
      },
      {
        title: 'Data Loading & Stages',
        type: 'qna',
        items: [
          { question: 'What are the different types of stages in Snowflake?', answer: 'Snowflake has three stage types: (1) User stages (@~) — private to each user, automatic. (2) Table stages (@%table_name) — tied to a specific table, automatic. (3) Named stages (CREATE STAGE) — can be internal (Snowflake-managed storage) or external (S3, GCS, Azure Blob). For production pipelines, use named external stages pointing to your cloud storage with proper IAM roles.', tip: 'Named internal stages are great for one-off loads; external stages are better for automated pipelines with Snowpipe.' },
          { question: 'How does Snowpipe work and when would you use it?', answer: 'Snowpipe is Snowflake\'s continuous, serverless data ingestion service. It monitors a stage (via cloud event notifications like S3 SQS) and automatically loads new files within minutes. It uses a serverless compute model (you pay per-file, no warehouse needed). Use Snowpipe for near-real-time streaming ingestion from cloud storage. For batch loads on a schedule, COPY INTO with a warehouse is more cost-effective.' },
          { question: 'What is the difference between COPY INTO and INSERT INTO?', answer: 'COPY INTO is optimized for bulk loading from files (stages). It\'s parallelized, tracks loaded files to prevent duplicates, supports file formats (CSV, JSON, Parquet), and is the recommended method for any data loading. INSERT INTO is row-level SQL, useful for small data movements between tables. Never use INSERT INTO for bulk loading from files — it\'s orders of magnitude slower and doesn\'t support file tracking.' },
        ],
      },
      {
        title: 'Security & Governance',
        type: 'qna',
        items: [
          { question: 'Explain Snowflake\'s approach to data security.', answer: 'Snowflake provides security at multiple layers: (1) Network — IP allow/block lists, AWS PrivateLink / Azure Private Link. (2) Authentication — MFA, SSO/SAML, key-pair auth, OAuth. (3) Authorization — RBAC with roles (ACCOUNTADMIN, SYSADMIN, SECURITYADMIN, custom roles). (4) Encryption — AES-256 at rest, TLS 1.2+ in transit, tri-secret secure (Business Critical). (5) Data governance — column/row-level security, dynamic data masking, object tagging, access history.' },
          { question: 'What is the difference between role-based and column-level security?', answer: 'Role-based access control (RBAC) grants privileges on objects (databases, tables, views) to roles, which are granted to users. It controls who can access which objects. Column-level security (masking policies) controls what data users see within a table — different roles see different column values (e.g., full SSN vs masked SSN). Use RBAC for coarse access control and masking policies for fine-grained data protection within shared tables.' },
          { question: 'How does Time Travel differ from Fail-safe?', answer: 'Time Travel (configurable, 0-90 days) allows users to query, clone, or restore historical data using AT/BEFORE clauses. It\'s user-accessible and uses storage you control. Fail-safe is a non-configurable 7-day recovery period after Time Travel expires — it\'s only accessible by Snowflake support for disaster recovery. You cannot query Fail-safe data directly. Use TRANSIENT tables to skip Fail-safe and reduce storage costs for non-critical data.' },
        ],
      },
      {
        title: 'Interview Preparation Tips',
        type: 'callout',
        items: [
          { variant: 'tip', title: 'Know the Query Profile Inside Out', body: 'Almost every Snowflake interview includes a "how would you debug a slow query" question. Practice reading query profiles: look for partition pruning ratios, spilling indicators, and join explosion signs. Be ready to suggest concrete fixes for each.' },
          { variant: 'tip', title: 'Understand Cost Drivers', body: 'Snowflake billing revolves around compute (warehouse credits) and storage (per-TB/month). Be prepared to discuss cost optimization: AUTO_SUSPEND, right-sizing warehouses, TRANSIENT tables, and resource monitors. Mention Snowflake\'s credit system (1 credit = 1 XSMALL-hour).' },
          { variant: 'warning', title: 'Common Trap Questions', body: 'Interviewers often ask about Snowflake "indexes" — Snowflake does NOT have traditional B-tree indexes. It uses micro-partition pruning, cluster keys, and the Search Optimization Service instead. Another trap: Snowflake does NOT support UPDATE with JOIN syntax directly — use MERGE instead.' },
          { variant: 'info', title: 'Certification Edge', body: 'If you hold a SnowPro certification, mention it early. The SnowPro Core or Data Engineer specialty demonstrates validated knowledge and gives you an edge over candidates who only have hands-on experience.' },
        ],
      },
    ],
    faqs: [
      { question: 'How many questions are typically asked in a Snowflake interview?', answer: 'A typical Snowflake data engineer interview includes 8-12 technical questions over 45-60 minutes. Expect a mix of architecture (2-3), SQL/performance (3-4), data loading (2-3), and situational/design questions (2-3). Senior roles include more system design and cost optimization questions.' },
      { question: 'Do I need to know SQL for a Snowflake interview?', answer: 'Yes. Strong SQL is essential. Expect questions on window functions, CTEs, MERGE statements, and Snowflake-specific syntax like QUALIFY, FLATTEN, and VARIANT querying. Many interviews include a live SQL coding exercise.' },
      { question: 'Should I learn Snowflake for free before the interview?', answer: 'Snowflake offers a free 30-day trial with $400 in credits. Create an account, load sample data (SNOWFLAKE_SAMPLE_DATA database is pre-loaded), and practice queries. Focus on: Time Travel, cloning, warehouse management, and semi-structured data handling.' },
    ],
    relatedSlugs: ['snowflake-streams-tasks-interview', 'snowflake-dynamic-tables-interview', 'snowflake-snowpark-interview', 'snowflake-governance-interview', 'snowflake-performance-deep-dive-interview', 'snowflake-cost-optimization-interview'],
    relatedArticles: ['/articles/snowflake-interview-questions-answers-2026', '/articles/snowflake-query-optimization-guide-2026'],
  },

  // ────────────────────────────────────────────
  // 6. SQL Interview Questions
  // ────────────────────────────────────────────
  {
    slug: 'sql-interview-questions',
    title: '11 SQL Interview Questions for Data Engineers',
    shortDescription: 'Master the most frequently asked SQL interview questions with detailed answers. Covers joins, window functions, CTEs, query optimization, and real-world data scenarios.',
    category: 'interview',
    difficulty: 'Intermediate',
    lastUpdated: '2026-12-19',
    intro: "SQL interviews are where data engineering candidates are made or broken. Regardless of whether the role is nominally about Python, Spark, or a specific warehouse, the interviewer will hand you a schema and ask you to write queries. Your fluency with **joins, window functions, CTEs, aggregation, and subqueries** will tell them more in 30 minutes than any resume bullet.\n\nThis cheat sheet focuses on the question patterns that appear repeatedly: **second-highest salary** (window functions or self-joins), **consecutive logins** (LAG + island/gap detection), **top-N per group** (ROW_NUMBER + PARTITION BY), **cumulative metrics** (SUM OVER with frame clauses), **deduplication** (ROW_NUMBER + QUALIFY), and **hierarchical data** (recursive CTEs). If you can write these from memory, you'll pass 80% of SQL screens.\n\n### How to interview well, not just answer well\n\n**Think out loud**. Interviewers care about your approach more than a memorized answer. Start by restating the question, asking about edge cases (nulls? duplicates? ties?), sketching the schema, then writing the query. **Verify with sample data** — if the interviewer gives you 5 sample rows, trace your query through them before saying you're done. Off-by-one errors in window function frames are the #1 source of \"looks right but is wrong\" SQL answers.\n\n**Common traps**: (1) Using GROUP BY + HAVING when a window function is cleaner — both work but the window approach is faster in real Snowflake/BigQuery/Postgres; (2) Using COUNT(*) when the schema has NULLs — COUNT(col) ignores nulls, COUNT(*) doesn't; (3) Using LEFT JOIN + WHERE where the WHERE clause accidentally turns it into an INNER JOIN by filtering out nulls; (4) Forgetting DISTINCT on COUNT when duplicates exist in the joined data.\n\nThese questions are dialect-portable — they run on Snowflake, BigQuery, Postgres, Redshift, MySQL (mostly) with minor syntax tweaks. Where dialect matters (QUALIFY, LATERAL, date arithmetic), we call it out.",
    whenToUse: {
      use: [
        "You have a SQL-heavy interview (data engineer, analytics engineer, BI dev) coming up",
        "You're prepping for a live coding SQL screen on HackerRank, CoderPad, or StrataScratch",
        "You want a breadth review across joins, windows, CTEs, and aggregates",
        "You're hiring and need a question bank for SQL interviews",
        "You're transitioning into data engineering and need to benchmark SQL skill"
      ],
      avoid: [
        "You need Snowflake-specific architecture questions — see the Snowflake interview cheat sheet",
        "You want SQL syntax reference — use a dialect-specific cheat sheet",
        "You need NoSQL or MongoDB interview prep — this is strictly relational SQL",
        "You're looking for database internals / indexing deep dives — this is query-focused"
      ]
    },
    sections: [
      {
        title: 'Joins & Relationships',
        type: 'qna',
        items: [
          { question: 'Explain the difference between INNER JOIN, LEFT JOIN, RIGHT JOIN, and FULL OUTER JOIN.', answer: 'INNER JOIN returns only rows with matches in both tables. LEFT JOIN returns all rows from the left table plus matches from the right (NULLs where no match). RIGHT JOIN is the mirror of LEFT JOIN. FULL OUTER JOIN returns all rows from both tables, with NULLs where no match exists on either side. In practice, LEFT JOIN is used most often — RIGHT JOIN is rarely needed and can always be rewritten as a LEFT JOIN.', tip: 'Interviewers often follow up with: "What happens if the join key has NULLs?" Answer: NULLs never match each other in joins.' },
          { question: 'What is a CROSS JOIN and when would you use it?', answer: 'A CROSS JOIN produces the Cartesian product of two tables — every row paired with every row. It\'s rarely used in production but has valid use cases: generating date spines (CROSS JOIN a dates table with a dimensions table), creating all possible combinations for A/B test matrices, or expanding sparse data into dense grids. Always use with caution — a CROSS JOIN of two 10K-row tables produces 100M rows.' },
          { question: 'How do you find rows in table A that don\'t exist in table B?', answer: 'Three approaches: (1) LEFT JOIN + WHERE b.key IS NULL (most readable). (2) NOT EXISTS (SELECT 1 FROM b WHERE b.key = a.key) — often fastest with proper indexes. (3) NOT IN (SELECT key FROM b) — avoid this: it fails silently if b.key contains NULLs (returns no rows). Use LEFT JOIN or NOT EXISTS for correctness and performance.' },
          { question: 'What is a self-join? Give a practical example.', answer: 'A self-join joins a table to itself using different aliases. Example: finding employees and their managers from an employees table: SELECT e.name AS employee, m.name AS manager FROM employees e LEFT JOIN employees m ON e.manager_id = m.employee_id. Also used for: comparing consecutive events, finding duplicates, and hierarchical data traversal.' },
        ],
      },
      {
        title: 'Window Functions & Aggregations',
        type: 'qna',
        items: [
          { question: 'What is the difference between GROUP BY and window functions?', answer: 'GROUP BY collapses rows into summary rows (one row per group). Window functions compute values across a set of rows but preserve every individual row in the result. Example: GROUP BY department gives one salary-sum row per department. SUM(salary) OVER (PARTITION BY department) adds a department total column to every employee row. Use GROUP BY for aggregated reports, window functions when you need both detail and summary.', tip: 'Common follow-up: "Can you use WHERE to filter window function results?" No — use HAVING for GROUP BY, QUALIFY (Snowflake/BigQuery) or a subquery for window functions.' },
          { question: 'Write a query to find the second-highest salary in each department.', answer: 'SELECT department, employee, salary FROM (SELECT *, DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS rnk FROM employees) ranked WHERE rnk = 2. Use DENSE_RANK (not ROW_NUMBER) to correctly handle ties — if two people share the highest salary, DENSE_RANK still assigns rank 2 to the next salary level. In Snowflake: SELECT * FROM employees QUALIFY DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) = 2.' },
          { question: 'How do you calculate a running total in SQL?', answer: 'SUM(amount) OVER (ORDER BY date ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW). The ORDER BY defines the sequence, and the frame clause defines the window (all rows from start to current). You can also use the shorthand SUM(amount) OVER (ORDER BY date) since the default frame is UNBOUNDED PRECEDING to CURRENT ROW. Add PARTITION BY to reset the running total per group.' },
          { question: 'Explain the difference between RANK, DENSE_RANK, and ROW_NUMBER.', answer: 'All three assign sequential numbers based on ORDER BY. ROW_NUMBER: always unique, arbitrary for ties (1,2,3,4). RANK: same number for ties, skips next (1,1,3,4). DENSE_RANK: same number for ties, no gaps (1,1,2,3). Use ROW_NUMBER for deduplication (pick one row per key). Use DENSE_RANK for "top N values" queries. Use RANK for competition-style ranking (3rd place after two 1st-place ties is 3rd, not 2nd).' },
        ],
      },
      {
        title: 'CTEs, Subqueries & Query Design',
        type: 'qna',
        items: [
          { question: 'What is a CTE and how does it differ from a subquery?', answer: 'A CTE (Common Table Expression) is defined with WITH ... AS and creates a named temporary result set readable like a table. Compared to subqueries: CTEs are more readable (especially when nested), can be referenced multiple times in the same query, and support recursion. Performance is usually identical — most databases inline CTEs like subqueries. Use CTEs for readability; use subqueries for simple one-off filters.', tip: 'Snowflake materializes CTEs referenced more than once in a query, which can improve performance for expensive computations.' },
          { question: 'What is a recursive CTE? Give an example.', answer: 'A recursive CTE references itself to traverse hierarchical data. Structure: WITH RECURSIVE cte AS (base_case UNION ALL recursive_case). Example — organization hierarchy: WITH RECURSIVE org AS (SELECT id, name, manager_id, 1 AS level FROM employees WHERE manager_id IS NULL UNION ALL SELECT e.id, e.name, e.manager_id, o.level + 1 FROM employees e JOIN org o ON e.manager_id = o.id) SELECT * FROM org. Always include a termination condition to prevent infinite loops.' },
          { question: 'How do you remove duplicate rows from a table?', answer: 'Read-only (SELECT distinct rows): SELECT DISTINCT * FROM table, or use ROW_NUMBER() OVER (PARTITION BY duplicate_key ORDER BY tiebreaker) and keep rn = 1. Delete duplicates in-place: In Snowflake, use CREATE OR REPLACE TABLE t AS SELECT * FROM t QUALIFY ROW_NUMBER() OVER (PARTITION BY key ORDER BY updated_at DESC) = 1. In Postgres/MySQL, use DELETE with a CTE that identifies duplicate row IDs to remove.' },
        ],
      },
      {
        title: 'Must-Know SQL Patterns',
        type: 'checklist',
        items: [
          { label: 'Deduplication with ROW_NUMBER + QUALIFY', detail: 'The #1 most-asked SQL pattern. Know it by heart: QUALIFY ROW_NUMBER() OVER (PARTITION BY key ORDER BY ts DESC) = 1', checked: true },
          { label: 'Running totals with SUM() OVER (ORDER BY ...)', detail: 'Understand frame clauses: ROWS vs RANGE, UNBOUNDED PRECEDING, CURRENT ROW', checked: true },
          { label: 'Gap-and-island detection with LAG/LEAD', detail: 'Find gaps in sequences or group consecutive events using window function differences', checked: true },
          { label: 'MERGE for upserts (INSERT or UPDATE)', detail: 'MERGE INTO target USING source ON key WHEN MATCHED THEN UPDATE WHEN NOT MATCHED THEN INSERT', checked: true },
          { label: 'Pivot / unpivot data', detail: 'Use CASE WHEN + GROUP BY for manual pivoting, or PIVOT/UNPIVOT in Snowflake', checked: true },
          { label: 'Date spine generation', detail: 'Use a dates table or GENERATOR to create continuous date ranges for filling gaps in time-series data', checked: true },
        ],
      },
    ],
    faqs: [
      { question: 'What SQL topics are most important for data engineering interviews?', answer: 'Focus on: (1) Window functions (ROW_NUMBER, RANK, LAG/LEAD, running totals) — asked in nearly every interview. (2) Joins including self-joins and anti-joins. (3) CTEs and subquery optimization. (4) MERGE/upsert patterns. (5) Data deduplication techniques. (6) Date/time manipulation and gap filling.' },
      { question: 'Should I practice SQL on LeetCode or HackerRank?', answer: 'Both are good for practice. LeetCode has more realistic data engineering problems. HackerRank has a better SQL-specific track. Also practice with real Snowflake trial accounts — interviewers value experience with actual data warehouse SQL dialects over generic SQL practice.' },
    ],
    relatedSlugs: ['snowflake-sql', 'sql-window-functions', 'snowflake-interview-questions', 'data-engineering-interview-questions'],
    relatedArticles: ['/articles/snowflake-interview-questions-answers-2026'],
  },

  // ────────────────────────────────────────────
  // 7. Data Engineering Interview Questions
  // ────────────────────────────────────────────
  {
    slug: 'data-engineering-interview-questions',
    title: 'Data Engineering Interview Questions & Answers',
    shortDescription: 'Comprehensive guide to data engineering interview questions covering ETL pipelines, data modeling, orchestration, cloud platforms, and system design.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-04-09',
    intro: "Data engineering interviews span five distinct rounds at most companies: **SQL coding** (covered in the SQL cheat sheet), **Python/Spark coding**, **system design** (\"design a Twitter analytics pipeline\"), **data modeling** (star schemas, SCD, normalization tradeoffs), and **behavioral + ownership stories**. This cheat sheet focuses on the **conceptual/theoretical** side — the 50-odd questions that probe whether you actually understand the discipline.\n\nExpect questions like: \"**batch vs stream — when do you pick which?**\", \"**explain exactly-once semantics in Kafka**\", \"**what's the difference between a data lake, warehouse, and lakehouse?**\", \"**walk me through designing a near-real-time CDC pipeline from Postgres to Snowflake**\". These aren't gotchas — they're the vocabulary of the field and interviewers want to see that you can reason about tradeoffs.\n\n### How senior DE interviews actually go\n\n**The system design round is the decisive one for senior+ roles**. You'll be handed a whiteboard and asked to design a system — often: \"build an event analytics pipeline for 1M events/sec, powering both a real-time dashboard and daily batch reports\". Strong candidates: (1) clarify SLAs (freshness, accuracy, completeness) before drawing anything, (2) sketch the ingestion layer (Kafka? Kinesis? direct writes?), (3) split hot path (stream processor → real-time store) from cold path (object storage → warehouse), (4) explicitly discuss late-arriving data, reprocessing, and schema evolution, (5) name-drop specific tools (Flink, Spark Structured Streaming, Iceberg, Snowflake Dynamic Tables) only when they fit.\n\n**Behavioral rounds matter more than juniors expect**. \"Tell me about a time you handled a failed production pipeline\" is actually asking: can you write a clear post-mortem? Do you have opinions on observability? Did you fix the root cause or just the symptom? STAR format (Situation, Task, Action, Result) is still the gold standard — be specific about numbers (\"cut daily compute cost 38%\", not \"saved money\").",
    whenToUse: {
      use: [
        "You have a data engineering interview loop at a mid-to-large company",
        "You're prepping for system design or conceptual rounds",
        "You want to benchmark your breadth across ingestion, storage, processing, orchestration, governance",
        "You're hiring DEs and need a concept-based question bank",
        "You're a bootcamp grad or cross-functional transfer and need to sound like a DE"
      ],
      avoid: [
        "You need SQL coding drill practice — use the SQL interview cheat sheet",
        "You want tool-specific interview questions (dbt, Airflow, Snowflake) — see dedicated sheets",
        "You need ML / data science interview prep — different discipline",
        "You want behavioral-only prep — this skews technical-conceptual"
      ]
    },
    sections: [
      {
        title: 'ETL & Pipeline Design',
        type: 'qna',
        items: [
          { question: 'What is the difference between ETL and ELT?', answer: 'ETL (Extract, Transform, Load) transforms data before loading into the warehouse — common with on-prem systems where compute was limited. ELT (Extract, Load, Transform) loads raw data first, then transforms using warehouse compute (Snowflake, BigQuery). ELT is the modern standard because cloud warehouses offer cheap, elastic compute. ELT also preserves raw data for reprocessing and simplifies pipeline architecture.', tip: 'Mention that dbt is the de-facto ELT transformation layer — it\'s a major signal that you\'re up to date.' },
          { question: 'How do you handle schema evolution in a data pipeline?', answer: 'Strategies: (1) Schema-on-read with VARIANT/JSON columns (Snowflake handles this well). (2) dbt with on_schema_change=\'sync_all_columns\' for incremental models. (3) Schema registries (Confluent for Kafka) to enforce compatibility. (4) Landing raw data as-is, then applying schema validation in a staging layer. The key principle: never let a schema change break downstream consumers. Use additive changes (add columns) and avoid destructive changes (rename/drop columns).' },
          { question: 'Design a real-time data pipeline for an e-commerce platform.', answer: 'Architecture: (1) Event capture with Kafka/Kinesis from application events (clicks, orders, payments). (2) Stream processing with Flink or Kafka Streams for real-time transformations (dedup, enrichment, sessionization). (3) Dual sink: real-time layer (Redis/DynamoDB for live dashboards) + batch layer (S3/GCS → Snowpipe → Snowflake for analytics). (4) dbt for batch transformations on the warehouse side. (5) Orchestration with Airflow for batch ETL; event-driven for streaming. Key considerations: idempotency, exactly-once semantics, dead-letter queues for failures.' },
          { question: 'How do you ensure data quality in production pipelines?', answer: 'Multi-layered approach: (1) Schema validation at ingestion (reject malformed records). (2) dbt tests on every model: not_null, unique, accepted_values, relationships. (3) Great Expectations or dbt-expectations for statistical tests (row count anomalies, distribution shifts). (4) Freshness checks (dbt source freshness, Airflow sensors). (5) Alerting on failures via Slack/PagerDuty. (6) Data contracts between producers and consumers defining expected schemas and SLAs.' },
        ],
      },
      {
        title: 'Data Modeling',
        type: 'qna',
        items: [
          { question: 'Explain the difference between star schema and snowflake schema.', answer: 'Star schema: a central fact table (transactions, events) surrounded by denormalized dimension tables (customers, products, dates). Simple, fast for queries, easy to understand. Snowflake schema: dimensions are normalized into sub-dimensions (country → region → city). Saves storage but adds join complexity. Modern recommendation: use star schema for analytics warehouses. Storage is cheap; query performance and simplicity matter more.' },
          { question: 'What is a slowly changing dimension (SCD)? Explain Type 1 vs Type 2.', answer: 'SCD tracks how dimension attributes change over time. Type 1: overwrite the old value (no history). Simple but loses historical context. Type 2: insert a new row with effective dates (valid_from, valid_to) and a current flag. Preserves full history for auditing and point-in-time analysis. Type 3: add a "previous value" column — tracks one level of history. In practice, use Type 2 for important dimensions (customers, products) and Type 1 for non-critical attributes.', tip: 'dbt snapshots implement SCD Type 2 automatically — mention this in interviews to show practical knowledge.' },
          { question: 'What are the layers in a modern data warehouse (medallion architecture)?', answer: 'Bronze (raw/staging): raw data as-is from sources, minimal transformations. Silver (intermediate/cleaned): cleaned, deduplicated, typed data with business logic applied. Gold (marts/presentation): aggregated, business-ready models optimized for consumers (BI tools, ML features). This maps to the dbt convention: staging/ → intermediate/ → marts/. Benefits: reprocessable from raw data, clear data lineage, separation of concerns.' },
        ],
      },
      {
        title: 'System Design Essentials',
        type: 'checklist',
        items: [
          { label: 'Understand batch vs streaming tradeoffs', detail: 'Batch: higher throughput, simpler error handling, higher latency. Streaming: low latency, complex state management, exactly-once semantics challenges.', checked: true },
          { label: 'Know your storage formats', detail: 'Parquet (columnar, best for analytics), Avro (row-based, good for streaming/Kafka), ORC (Hive optimized), JSON (flexible but slow). Always prefer Parquet for warehouse loads.', checked: true },
          { label: 'Design for idempotency', detail: 'Every pipeline step should produce the same result when rerun. Use MERGE instead of INSERT, dedup on natural keys, and use deterministic processing timestamps.', checked: true },
          { label: 'Plan for failure recovery', detail: 'Dead-letter queues for bad records, checkpoint/savepoint mechanisms, retry with exponential backoff, alerting on SLA breaches.', checked: true },
          { label: 'Cost awareness in cloud architectures', detail: 'Compute (warehouse sizing, auto-suspend), storage (compression, lifecycle policies), data transfer (cross-region costs), and serverless vs provisioned trade-offs.', checked: true },
        ],
      },
      {
        title: 'Key Insights for Interviews',
        type: 'callout',
        items: [
          { variant: 'tip', title: 'Show End-to-End Thinking', body: 'When answering system design questions, cover the full pipeline: source → ingestion → transformation → serving → monitoring. Interviewers want to see you think beyond just the SQL layer.' },
          { variant: 'warning', title: 'Don\'t Over-Engineer', body: 'A common mistake is proposing Kafka + Flink + Spark for a problem that a simple Airflow + dbt + Snowflake stack solves. Start with the simplest architecture that meets requirements, then discuss when to add complexity.' },
          { variant: 'info', title: 'Talk About Trade-offs', body: 'Senior engineers are expected to discuss trade-offs, not just solutions. "We could use X which is simpler but has Y limitation, or Z which handles the edge case but adds operational complexity" shows maturity.' },
        ],
      },
    ],
    faqs: [
      { question: 'What tools should I know for a data engineering interview?', answer: 'Core stack: SQL (Snowflake/BigQuery/Redshift), Python, dbt, Airflow/Dagster, and one cloud platform (AWS/GCP/Azure). Nice to have: Kafka, Spark, Terraform, Docker. Know the "why" behind each tool — interviewers value architectural thinking over tool-name-dropping.' },
      { question: 'How should I prepare for a system design round?', answer: 'Practice designing: (1) a real-time analytics pipeline, (2) a batch ETL for a data warehouse, (3) a CDC pipeline, (4) a data quality monitoring system. Use the framework: Requirements → Data flow → Storage → Compute → Orchestration → Monitoring. Draw diagrams and discuss trade-offs at each decision point.' },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'sql-interview-questions', 'dbt-best-practices', 'python-for-data-engineers', 'pyspark', 'data-modeling'],
    relatedArticles: ['/articles/snowflake-dbt-projects-airflow-orchestration', '/articles/how-snowflake-stores-data-internally'],
  },

  // ────────────────────────────────────────────
  // 8. Snowflake Best Practices
  // ────────────────────────────────────────────
  {
    slug: 'snowflake-best-practices',
    title: 'Snowflake Best Practices for Data Engineers',
    shortDescription: 'Production-proven best practices for Snowflake covering warehouse management, query optimization, cost control, security, and data modeling.',
    category: 'bestpractices',
    difficulty: 'Advanced',
    lastUpdated: '2026-12-19',
    intro: "Snowflake best practices fall into four buckets that every production team eventually has to get right: **cost** (right-size warehouses, set auto-suspend, use resource monitors, avoid serverless where batch works), **performance** (clustering, SOS, QAS, materialized views, micro-partition hygiene), **security** (network policies, RBAC hierarchy, row access + masking, SSO, key pair auth over passwords), and **reliability** (Time Travel, Fail-safe, replication, failover groups, zero-copy cloning for dev/test).\n\nThis cheat sheet is a distillation of patterns seen across hundreds of Snowflake deployments — what works at scale, what fails silently, and what looks clever but costs you. Not feature documentation; it's the **opinionated field guide**.\n\n### The handful of choices that compound into 50% of your bill\n\n**(1) Auto-suspend at 60 seconds, not 10 minutes.** Every warehouse you leave running between queries burns credits. Default to `AUTO_SUSPEND=60`. The 1-2s warm-start penalty is almost always worth it.\n\n**(2) Right-size on average, not peak.** Sizing a warehouse for your one 4-hour monthly report is how people end up with XL warehouses running all day. Use MEDIUM or LARGE for interactive work, spin up XL only for the specific batch job that needs it, suspend immediately after.\n\n**(3) Separate warehouses by workload, not by team.** The right split is: ingestion (small, auto-scale), transformation (medium, multi-cluster), BI (medium, multi-cluster), ad-hoc analytics (small), data science (large, user-controlled). Splitting by team makes cost attribution easy but encourages oversizing.\n\n**(4) Use RESOURCE MONITORS religiously.** At account, warehouse, or user level — set a credit limit, alert at 75%, suspend at 100%. One misbehaving dbt run should not burn the month\'s budget.\n\n**(5) Clustering keys are not a silver bullet.** They cost credits to maintain. Add one only after proving pruning is the bottleneck from QUERY_PROFILE. For selective-predicate tables over 1TB, yes. For <100GB tables, almost never.",
    whenToUse: {
      use: [
        "You're standing up a new Snowflake account and want opinionated defaults",
        "You're reviewing an existing Snowflake setup for cost/performance/security issues",
        "You're establishing dev/test/prod conventions, RBAC hierarchy, and tagging strategy",
        "You're onboarding a team and need a \"here's how we use Snowflake\" doc",
        "You're prepping a platform-architecture interview and need to sound experienced"
      ],
      avoid: [
        "You need basic syntax reference — use the Snowflake SQL cheat sheet",
        "You need interview Q&A — use the Snowflake interview cheat sheet",
        "You need Iceberg / Cortex / Dynamic Tables deep-dives — see dedicated cheatsheets",
        "You need the absolute latest 2026 features — check Snowflake release notes"
      ]
    },
    sections: [
      {
        title: 'Warehouse Management',
        type: 'checklist',
        items: [
          { label: 'Set AUTO_SUSPEND = 60 on all warehouses', detail: 'Default is 600 seconds (10 min). Reducing to 60s saves significant credits. The 1-second resume time means users barely notice.', checked: true },
          { label: 'Use separate warehouses for ETL and BI queries', detail: 'Prevents long-running ETL from blocking dashboard queries. Name them clearly: WH_ETL_PROD, WH_BI_PROD, WH_DEV.', checked: true },
          { label: 'Right-size warehouses based on query profile data', detail: 'Start with XSMALL, check for "Bytes spilled to remote storage" in query profiles. Scale up only when spilling is consistent.', checked: true },
          { label: 'Enable multi-cluster for BI warehouses', detail: 'Use Standard scaling policy and MAX_CLUSTER_COUNT=3 for dashboards. Use Economy for cost-sensitive batch workloads.', checked: true },
          { label: 'Set up resource monitors', detail: 'CREATE RESOURCE MONITOR with credit quotas and NOTIFY + SUSPEND triggers. Prevents runaway costs from bad queries or misconfigured pipelines.', checked: true },
          { label: 'Never leave a warehouse running 24/7', detail: 'AUTO_RESUME = TRUE + AUTO_SUSPEND = 60 means warehouses spin up on demand and shut down when idle. Zero reason for always-on warehouses.', checked: false },
        ],
      },
      {
        title: 'Query Performance',
        type: 'checklist',
        items: [
          { label: 'Avoid SELECT * in production queries', detail: 'Snowflake stores data in columnar micro-partitions. SELECT * forces reading all columns. Specify only needed columns for better pruning and less I/O.', checked: true },
          { label: 'Use CLUSTER BY for large, frequently filtered tables', detail: 'Tables over 1TB with consistent WHERE clause patterns benefit from clustering. Choose 1-3 low-cardinality columns (e.g., date, region).', checked: true },
          { label: 'Filter before joining', detail: 'Apply WHERE clauses to reduce row counts before JOIN operations. CTE or subquery pre-filtering can dramatically reduce join work.', checked: true },
          { label: 'Use QUALIFY instead of subqueries for window filters', detail: 'Snowflake-native, cleaner syntax, and often more efficient: QUALIFY ROW_NUMBER() OVER (...) = 1 instead of a wrapper subquery.', checked: true },
          { label: 'Use MERGE for upserts instead of DELETE + INSERT', detail: 'MERGE is atomic and handles matched/unmatched rows in a single statement. Avoids race conditions and is more efficient.', checked: true },
          { label: 'Don\'t wrap filter columns in functions', detail: 'WHERE YEAR(created_at) = 2026 prevents partition pruning. Use WHERE created_at >= \'2026-01-01\' AND created_at < \'2027-01-01\' instead.', checked: false },
        ],
      },
      {
        title: 'Cost Optimization',
        type: 'callout',
        items: [
          { variant: 'tip', title: 'Use TRANSIENT Tables for Staging Data', body: 'Transient tables skip Fail-safe (7-day recovery period), reducing storage costs. Use them for staging, temp, and intermediate tables that can be easily recreated from source data.' },
          { variant: 'tip', title: 'Compress and Use Parquet for File Loads', body: 'Parquet files are columnar and compressed — Snowflake loads them fastest. Compared to CSV, Parquet loads are 3-5x faster and use 60-80% less storage. Always convert source files to Parquet before loading.' },
          { variant: 'warning', title: 'Watch Out for Serverless Feature Costs', body: 'Snowpipe, Search Optimization, and Materialized Views use serverless compute that runs outside your warehouse. These costs are easy to miss. Monitor them in SNOWFLAKE.ORGANIZATION_USAGE.METERING_DAILY_HISTORY.' },
          { variant: 'info', title: 'Use Query Tags for Cost Attribution', body: 'ALTER SESSION SET QUERY_TAG = \'pipeline:orders_etl\'; Tags show up in QUERY_HISTORY and WAREHOUSE_METERING_HISTORY, letting you attribute costs to specific teams, pipelines, or applications.' },
        ],
      },
      {
        title: 'Security Hardening',
        type: 'checklist',
        items: [
          { label: 'Use RBAC with least-privilege roles', detail: 'Never grant ACCOUNTADMIN to service accounts. Create functional roles (ANALYST, ETL_RUNNER, DATA_ADMIN) with minimal required privileges.', checked: true },
          { label: 'Enable MFA for all human users', detail: 'ALTER USER username SET EXT_AUTHN_DUO = TRUE. MFA is the single most effective security control against credential theft.', checked: true },
          { label: 'Use key-pair authentication for service accounts', detail: 'Service accounts should never use passwords. Generate RSA key pairs and assign public keys to the Snowflake user.', checked: true },
          { label: 'Apply dynamic data masking on sensitive columns', detail: 'Create masking policies that show full data to privileged roles and masked data to others. Works transparently without query changes.', checked: true },
          { label: 'Enable network policies to restrict IP access', detail: 'CREATE NETWORK POLICY with ALLOWED_IP_LIST. Restrict access to corporate VPN/office IPs. Use PrivateLink for production workloads.', checked: true },
        ],
      },
      {
        title: 'Data Loading Best Practices',
        type: 'tips',
        items: [
          'Use COPY INTO for batch loads — it tracks loaded files and prevents duplicates',
          'Split large files into 100-250MB compressed chunks for parallel loading',
          'Use Parquet or compressed CSV (GZIP) — never load uncompressed files',
          'Set ON_ERROR = CONTINUE for initial data exploration, ABORT_STATEMENT for production',
          'Use VALIDATION_MODE = RETURN_ERRORS to dry-run before loading into production tables',
          'For real-time ingestion, use Snowpipe with auto-ingest from S3/GCS event notifications',
          'Load into staging tables first, then INSERT INTO or MERGE into production tables',
          'Use FILE_FORMAT objects for reusable parsing configs across multiple COPY statements',
        ],
      },
      {
        title: "Production Defaults at a Glance",
        type: "table",
        columns: ["Area", "Default", "Why"],
        items: [
          ["Warehouse auto-suspend", "AUTO_SUSPEND = 60, AUTO_RESUME = TRUE", "Idle warehouses are the most common silent credit leak"],
          ["Resource monitors", "Quota per warehouse, NOTIFY at 75%, SUSPEND at 100%", "Caps blast radius of a runaway query or dbt run"],
          ["Staging tables", "TRANSIENT", "Skips Fail-safe storage cost on reloadable data"],
          ["Bulk loading", "COPY INTO from a stage, VALIDATION_MODE first", "Load history prevents duplicates; dry-run catches parse errors"],
          ["Clustering", "Only after query profile proves pruning is the bottleneck", "Clustering maintenance itself burns credits"],
          ["Service-user auth", "Key-pair, never passwords", "Passwords in config files end up in git history"],
          ["Cost attribution", "QUERY_TAG per pipeline/team", "QUERY_HISTORY becomes answerable by owner"],
          ["Dev/test", "Zero-copy clones, separate warehouses", "Clone storage is near-free; compute isolation is the point"],
        ],
      },
      {
        title: "Warehouse, Monitor & RBAC Starter SQL",
        type: "code",
        language: "sql",
        code: `CREATE WAREHOUSE etl_wh WAREHOUSE_SIZE = 'MEDIUM'
  AUTO_SUSPEND = 60 AUTO_RESUME = TRUE INITIALLY_SUSPENDED = TRUE;

CREATE RESOURCE MONITOR etl_monitor WITH CREDIT_QUOTA = 500
  FREQUENCY = MONTHLY START_TIMESTAMP = IMMEDIATELY
  TRIGGERS ON 75 PERCENT DO NOTIFY ON 100 PERCENT DO SUSPEND;
ALTER WAREHOUSE etl_wh SET RESOURCE_MONITOR = etl_monitor;

-- Access roles hold privileges; functional roles get access roles
CREATE ROLE analyst;
GRANT USAGE ON DATABASE analytics TO ROLE analyst;
GRANT USAGE ON SCHEMA analytics.public TO ROLE analyst;
GRANT SELECT ON ALL TABLES IN SCHEMA analytics.public TO ROLE analyst;
GRANT SELECT ON FUTURE TABLES IN SCHEMA analytics.public TO ROLE analyst;`,
      },
      {
        title: "Field Rules From Production Accounts",
        type: "tips",
        items: [
          "Separate warehouses by workload (ingest, transform, BI, ad-hoc), not by team — isolation beats attribution",
          "Right-size on average load and scale out for concurrency; an XL warehouse idling all day is a sizing confession",
          "Check bytes spilled and partitions scanned in the query profile before reaching for a clustering key",
          "Result cache is free but fragile: any DML on the table invalidates it, so do not design dashboards around it",
          "Clone for dev/test instead of copying; storage is near-free until the clone diverges",
          "Review ACCOUNT_USAGE monthly for the top warehouses, top queries and idle time — cost work is a habit, not a project",
        ],
      },
    ],
    faqs: [
      { question: 'What is the most important Snowflake optimization for cost?', answer: 'AUTO_SUSPEND on warehouses. The default 600-second (10-minute) timeout wastes credits on idle warehouses. Setting AUTO_SUSPEND = 60 (or even 30 for dev warehouses) with AUTO_RESUME = TRUE is the single highest-impact cost optimization for most organizations.' },
      { question: 'How do I monitor Snowflake costs?', answer: 'Use the SNOWFLAKE.ACCOUNT_USAGE schema: WAREHOUSE_METERING_HISTORY for compute costs, STORAGE_USAGE for storage costs, and QUERY_HISTORY for per-query cost analysis. Set up resource monitors with credit quotas and alerts. For organization-level views, use SNOWFLAKE.ORGANIZATION_USAGE.' },
      { question: 'Should I use Snowflake materialized views?', answer: 'Use them sparingly. Materialized views auto-refresh (adding serverless compute cost), only support single-table sources, and have syntax restrictions. They\'re best for expensive aggregations on large tables queried frequently by BI tools. For complex multi-table transformations, use dbt models materialized as tables on a schedule instead.' },
    ],
    relatedSlugs: ['snowflake-sql', 'snowflake-interview-questions', 'dbt-best-practices'],
    relatedArticles: ['/articles/snowflake-query-optimization-guide-2026', '/articles/snowflake-cost-optimization-techniques-2026'],
  },

  // ────────────────────────────────────────────
  // 9. dbt Best Practices
  // ────────────────────────────────────────────
  {
    slug: 'dbt-best-practices',
    title: 'dbt Best Practices for Production Projects',
    shortDescription: 'Battle-tested dbt best practices for project structure, model design, testing, performance, and CI/CD. Based on real-world production deployments.',
    category: 'bestpractices',
    difficulty: 'Intermediate',
    lastUpdated: '2026-12-24',
    intro: "TL;DR: layer the project (staging, intermediate, marts), declare sources once, test and document in YAML beside the models, and run Slim CI with state selection. These are opinionated defaults, not benchmarks — the full rationale is in the [dbt project structure guide](/articles/dbt-projects-snowflake-structure/). The patterns that scale: **medallion/layered project structure** (staging → intermediate → marts), **aggressive use of sources and refs** (never hardcode table names), **YAML descriptions and tests as non-negotiable** (a model without documentation is a liability), **Slim CI with state:modified+** (don't rebuild the warehouse on every PR), and **macros for repetition** (DRY your SQL).\n\nThis cheat sheet is the distilled version of the dbt Labs style guide plus lessons learned from large dbt deployments at Snowflake/BigQuery customers. Opinionated defaults, not feature docs.\n\n### The patterns that pay dividends as the project grows\n\n**(1) Enforce a three-layer folder structure: staging, intermediate, marts.** `staging/` has one model per source table (rename columns, cast types, light cleanup — nothing else). `intermediate/` has business logic that combines staging models but isn't yet consumer-facing. `marts/` has the final dimensional/fact models organized by business domain (finance, marketing, product). Models in higher layers never reference sources directly; always go through staging.\n\n**(2) Test generic tests aggressively, singular tests sparingly.** Every primary key gets `unique` + `not_null`. Every foreign key gets `relationships`. Status columns get `accepted_values`. Singular tests (custom SQL) are expensive to maintain — reach for them only when generic tests can't express the assertion.\n\n**(3) Materialize by access pattern, not by default.** Staging = view (cheap, always fresh). Intermediate = view or ephemeral. Marts = table or incremental (queried often, recomputing every run wastes credits). Incremental for anything over ~100GB where partition/cluster keys enable efficient merges.\n\n**(4) Slim CI is non-negotiable past 200 models.** `dbt build --select state:modified+ --defer --state path/to/prod-manifest.json` rebuilds only changed models and downstream, using prod for upstream dependencies. Without this, CI takes hours.\n\n**(5) One dbt project per logical business unit, not per team.** Don't create `finance-dbt`, `marketing-dbt` — they'll need to ref each other eventually and you'll end up with a fragile mesh. Use a monorepo with folder-level ownership.",
    whenToUse: {
      use: [
        "You're setting up a new dbt project and want opinionated defaults",
        "You're reviewing an existing dbt project for sprawl, naming drift, or test gaps",
        "Your CI rebuilds the whole project on every pull request and you need Slim CI patterns",
        "Your project has outgrown ad-hoc folders and naming",
        "You're preparing a \"why should we adopt dbt this way\" proposal"
      ],
      avoid: [
        "You need dbt CLI syntax reference — use the dbt commands cheat sheet",
        "You need dbt basics — start with the official dbt fundamentals course",
        "You need dbt-on-Snowflake specifics — see the [dbt project structure on Snowflake guide](/articles/dbt-projects-snowflake-structure/)",
        "You're evaluating dbt vs alternatives — this is pro-dbt; do your own eval"
      ]
    },
    sections: [
      {
        title: 'Project Structure',
        type: 'checklist',
        items: [
          { label: 'Use the staging → intermediate → marts layered architecture', detail: 'staging/ (1:1 source mapping, rename + cast only) → intermediate/ (business logic, joins) → marts/ (consumer-ready facts + dimensions). This is the dbt Labs recommended pattern.', checked: true },
          { label: 'One staging model per source table', detail: 'stg_stripe__payments.sql maps to one source table. No joins in staging — only SELECT, rename, cast, and basic type conversions.', checked: true },
          { label: 'Prefix models consistently', detail: 'stg_ for staging, int_ for intermediate, fct_ for facts, dim_ for dimensions. Makes model purpose instantly clear from the name.', checked: true },
          { label: 'Use sources for all raw table references', detail: 'Never hardcode database.schema.table in models. Define sources in schema.yml and use {{ source(\'name\', \'table\') }}. Enables lineage tracking and freshness checks.', checked: true },
          { label: 'Keep SQL DRY with Jinja macros and packages', detail: 'Extract repeated logic into macros/ directory. Use dbt-utils, dbt-expectations, and codegen packages instead of reinventing common patterns.', checked: true },
          { label: 'Don\'t use ephemeral materialization excessively', detail: 'Ephemeral models compile as CTEs which can\'t be queried directly, making debugging hard. Use views for lightweight models instead.', checked: false },
        ],
      },
      {
        title: 'Testing Strategy',
        type: 'checklist',
        items: [
          { label: 'Add unique + not_null tests on every primary key', detail: 'This is the absolute minimum. Every model\'s schema.yml should have these two tests on the primary key column. No exceptions.', checked: true },
          { label: 'Use accepted_values for enum columns', detail: 'Catch data drift early: if a status column suddenly has an unexpected value, your pipeline should fail, not silently propagate bad data.', checked: true },
          { label: 'Add relationship tests between fact and dimension keys', detail: 'relationships test ensures every foreign key in a fact table has a matching row in the dimension. Catches broken joins before BI users see missing data.', checked: true },
          { label: 'Use dbt-expectations for statistical tests', detail: 'expect_column_values_to_be_between, expect_table_row_count_to_be_between — catch anomalies like a suddenly empty table or extreme values.', checked: true },
          { label: 'Run tests with --store-failures', detail: 'Stores failing rows in a schema for post-mortem analysis. Much easier to debug than "5 rows failed not_null test."', checked: true },
          { label: 'Never skip tests in CI/CD', detail: 'Use dbt build (not dbt run) so tests execute immediately after each model. A model that passes run but fails test is not production-ready.', checked: false },
        ],
      },
      {
        title: 'Incremental Model Patterns',
        type: 'code',
        language: 'sql',
        code: `-- Standard incremental with merge
{{ config(
    materialized='incremental',
    unique_key='order_id',
    on_schema_change='sync_all_columns'
) }}

SELECT
    order_id,
    customer_id,
    order_total,
    updated_at
FROM {{ ref('stg_orders') }}

{% if is_incremental() %}
  WHERE updated_at > (SELECT MAX(updated_at) FROM {{ this }})
{% endif %}

-- Incremental with delete+insert (for partitioned data)
{{ config(
    materialized='incremental',
    incremental_strategy='delete+insert',
    unique_key='date_day'
) }}

SELECT
    date_day,
    SUM(revenue) AS total_revenue,
    COUNT(DISTINCT user_id) AS unique_users
FROM {{ ref('int_daily_events') }}
{% if is_incremental() %}
  WHERE date_day >= DATEADD('day', -3, CURRENT_DATE)
{% endif %}
GROUP BY date_day`,
      },
      {
        title: 'Performance & Deployment',
        type: 'callout',
        items: [
          { variant: 'tip', title: 'Use defer + state for Slim CI', body: 'dbt build --select state:modified+ --defer --state prod-manifest/ — only builds changed models and their downstream dependents, referencing production for unchanged upstream models. Builds only changed models and their downstream instead of the whole project.' },
          { variant: 'tip', title: 'Materialize Staging as Views, Marts as Tables', body: 'Set +materialized: view under models/staging/ in dbt_project.yml and +materialized: table under models/marts/. Views for staging are free; tables for marts give BI tools fast access.' },
          { variant: 'warning', title: 'Full Refresh Cautiously', body: '--full-refresh rebuilds the entire incremental table. This can be extremely expensive for large tables (billions of rows). Schedule full refreshes weekly or monthly, not on every deploy. Document which models are safe to full-refresh.' },
          { variant: 'info', title: 'Use Tags for Selective Runs', body: 'Tag models with {{ config(tags=[\'daily\', \'critical\']) }} and run subsets: dbt build --select tag:hourly. This enables tiered SLAs — critical models run every hour, others daily.' },
        ],
      },
      {
        title: "Layer Defaults That Scale",
        type: "table",
        columns: ["Layer", "Materialization", "Tests & rules"],
        items: [
          ["staging/", "view", "One model per source table; rename/cast only; unique + not_null on the key"],
          ["intermediate/", "view or ephemeral", "Business logic joins; no consumer-facing contracts yet"],
          ["marts/ (dim_)", "table", "SCD type decided per attribute; relationships tests to facts"],
          ["marts/ (fct_)", "table or incremental", "Incremental only with a unique_key and a late-arriving-data policy"],
          ["snapshots/", "snapshot resource (not a materialization)", "check_cols or timestamp strategy; hard deletes decided explicitly"],
          ["seeds/", "seed", "Small reference data only; anything operational belongs in a source"],
          ["CI", "Slim CI: state:modified+ with --defer", "Build into a per-PR schema against a saved prod manifest"],
          ["Docs", "YAML descriptions on every mart model/column", "A model without a description is not done"],
        ],
      },
      {
        title: "Slim CI and Key Tests, Concretely",
        type: "code",
        language: "yaml",
        code: `# .github/workflows/dbt-ci.yml (the dbt step)
# dbt build --select state:modified+ --defer --state prod-artifacts/ --target ci

# models/marts/_marts.yml
models:
  - name: fct_orders
    description: One row per order line.
    columns:
      - name: order_line_id
        data_tests: [unique, not_null]
      - name: customer_key
        data_tests:
          - relationships:
              to: ref('dim_customer')
              field: customer_key
      - name: status
        data_tests:
          - accepted_values:
              values: ['placed', 'shipped', 'cancelled']`,
      },
      {
        title: "Field Rules From Large dbt Projects",
        type: "tips",
        items: [
          "One dbt project per business domain, not per team — cross-project refs become a mesh nobody owns",
          "Ephemeral models are a debugging tax; prefer views unless the CTE is tiny and single-use",
          "Incremental models need a stated late-arriving-data policy: lookback window, unique_key, and a full-refresh escape hatch",
          "Tags drive orchestration (tag:hourly, tag:daily); folder structure drives ownership — do not conflate them",
          "A failing relationships test is upstream data breaking its contract; fix the source, do not relax the test",
          "Pin package versions in packages.yml and upgrade deliberately; dbt_utils changes have broken more builds than SQL has",
        ],
      },
    ],
    faqs: [
      { question: 'How should a dbt project be structured?', answer: 'Three layers: staging (one model per source table, rename and cast only, no joins), intermediate (joins and reusable logic), and marts (facts and dimensions by domain), with per-folder materialization and schema defaults in dbt_project.yml. Full guide: /articles/dbt-projects-snowflake-structure/' },
      { question: 'Should I use dbt Core or dbt Cloud?', answer: 'dbt Core is free, open-source, and gives you full control — ideal if you have engineering resources to manage CI/CD, scheduling, and infrastructure. dbt Cloud adds a managed IDE, job scheduler, documentation hosting, and built-in CI. Use dbt Cloud if you want faster onboarding and less infrastructure management. Many teams use Core in CI/CD pipelines and Cloud for development.' },
      { question: 'How do I handle late-arriving data in incremental models?', answer: 'Use a lookback window: WHERE updated_at > DATEADD(\'day\', -3, (SELECT MAX(updated_at) FROM {{ this }})). This reprocesses the last 3 days of data on every run, catching late arrivals. Combine with unique_key for proper merge behavior. The tradeoff is slightly higher compute cost for better data accuracy.' },
      { question: 'What is the difference between ref() and source()?', answer: 'ref() references another dbt model — dbt handles the database/schema resolution and builds a dependency graph. source() references a raw table defined in sources.yml — it doesn\'t create a dependency on another model, but enables lineage tracking and freshness monitoring. Rule: use source() for the first layer (staging), ref() everywhere else.' },
    ],
    relatedSlugs: ['dbt-commands', 'snowflake-best-practices', 'airflow-best-practices'],
    relatedArticles: ['/articles/dbt-projects-snowflake-structure', '/articles/snowflake-cortex-code-dbt-optimization-guide'],
  },

  // ────────────────────────────────────────────
  // 10. Airflow Best Practices
  // ────────────────────────────────────────────
  {
  "slug": "airflow-best-practices",
  "title": "Apache Airflow Best Practices for Production",
  "shortDescription": "Production Airflow 3 best practices: idempotent tasks, asset scheduling, deadline alerting, light DAG parsing, DagBag tests, and bounded backfills.",
  "category": "bestpractices",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-27",
  "intro": "Airflow at scale separates DAG authoring skill from distributed-scheduler operations. The DAGs that survive production share habits: **idempotent tasks** whose rerun produces the same partition, **externalised state** with XCom carrying URIs rather than data, **retry semantics** that distinguish transient failure from logic bugs, **light DAG files** the dag processor can parse continuously, and **asset scheduling** where data readiness, not padded cron, drives consumers.\n\nVersion framing is part of the practice now. Airflow 3.4.1 is current, authoring imports come from `airflow.sdk`, Datasets are Assets, SLAs were removed in favour of experimental Deadline Alerts, catchup defaults off, and backfills are scheduler-managed. Patterns copied from Airflow 2 tutorials, including `schedule_interval`, `sla=`, and Dataset imports, should be treated as migration debt.\n\n### Patterns that matter most\n\n**(1) Make every task idempotent.** Merge on keys or delete-then-insert the partition for the logical date, so retries, clears, and backfills converge instead of duplicating.\n\n**(2) Template from the interval, deliberately.** Airflow 3 cron uses trigger semantics by default; interval loads should choose a data-interval timetable and filter on `data_interval_start` and `data_interval_end`.\n\n**(3) Keep top-level DAG code light.** Heavy imports, API calls, and Variable lookups at module scope tax every parse. Defer them into task callables.\n\n**(4) Schedule consumers on assets.** Producer outlets and consumer asset expressions replace sensor waiting and cron offsets, paired with absence monitoring for silent producers.\n\n**(5) Alert on failure, lateness, and absence separately.** Failure callbacks, Deadline Alerts, and output freshness checks answer different questions and should not share one noisy channel.",
  "whenToUse": {
    "use": [
      "Setting production defaults for a new Airflow 3 deployment",
      "Reviewing DAGs for idempotency, parsing cost, and alerting gaps",
      "Migrating Airflow 2 patterns such as Datasets and SLAs to 3.x equivalents",
      "Debugging flaky tasks, stuck runs, and unsafe backfills"
    ],
    "avoid": [
      "CLI syntax lookup, which the Airflow essentials sheet covers",
      "Choosing between orchestrators, since this sheet assumes Airflow",
      "Deep Kubernetes or Helm operations beyond DAG-layer practice"
    ]
  },
  "sections": [
    {
      "title": "DAG Design Principles",
      "type": "checklist",
      "items": [
        {
          "label": "Keep DAG files lightweight",
          "detail": "The dag processor parses DAG files continuously. Heavy imports, database calls, and API calls at module scope slow parsing for every DAG; move them inside task callables.",
          "checked": true
        },
        {
          "label": "State schedule and catchup explicitly",
          "detail": "Airflow 3 defaults catchup off and cron to trigger semantics. Explicit schedule, start_date, and catchup values document intent across environments.",
          "checked": true
        },
        {
          "label": "Bound concurrency with max_active_runs and pools",
          "detail": "Overlapping runs and unbounded backfills corrupt partitions and saturate shared warehouse capacity. Bound both, then raise deliberately.",
          "checked": true
        },
        {
          "label": "Use TaskGroups; SubDAGs are removed",
          "detail": "SubDAG support was removed in Airflow 3. TaskGroups provide visual grouping without the old deadlock and scheduling problems.",
          "checked": true
        },
        {
          "label": "Make every task idempotent",
          "detail": "Merge on keys, delete-then-insert the partition, or overwrite deterministic paths so retries and backfills converge.",
          "checked": true
        },
        {
          "label": "Use trigger rules deliberately",
          "detail": "Rules such as all_done run tasks regardless of upstream outcome and can mask failures; reserve them for cleanup and notification.",
          "checked": false
        }
      ]
    },
    {
      "title": "Task Management",
      "type": "checklist",
      "items": [
        {
          "label": "Retry transient failures only",
          "detail": "Two or three retries with backoff suit API and warehouse transients. Logic bugs should fail fast and page, not retry into the same error.",
          "checked": true
        },
        {
          "label": "Connections and secret backends, never literals",
          "detail": "Reference credentials by connection id from a secrets backend. DAG code lives in git and must not carry secrets, including in asset URIs or conf.",
          "checked": true
        },
        {
          "label": "XCom carries URIs and small metadata",
          "detail": "XCom payloads pass through the metadata database. Store data in object storage or the warehouse and pass pointers.",
          "checked": true
        },
        {
          "label": "Template dates from logical date and interval",
          "detail": "Use logical_date and data interval fields for partitioning, never wall-clock now, and handle manually triggered runs that may carry no logical date.",
          "checked": true
        },
        {
          "label": "Keep SQL reviewable",
          "detail": "Store substantial SQL in versioned files or dbt models rather than inline strings, so changes diff and test cleanly.",
          "checked": true
        }
      ]
    },
    {
      "title": "Assets, Deadlines, and Alerting",
      "type": "callout",
      "items": [
        {
          "variant": "tip",
          "title": "Assets replaced Datasets",
          "body": "Data-aware scheduling arrived as Datasets in Airflow 2.4 and became Assets in Airflow 3. Producer outlets emit asset events; consumers schedule on asset expressions. Airflow 3.4 creates one consumer run per event by default, with batch_asset_events restoring coalescing."
        },
        {
          "variant": "warning",
          "title": "SLAs were removed; Deadline Alerts are experimental",
          "body": "The sla argument and sla_miss_callback do not exist in Airflow 3. Deadline Alerts, added in 3.1 and experimental through 3.4, fire AsyncCallback in the triggerer or SyncCallback through the executor when a run passes its deadline unfinished."
        },
        {
          "variant": "tip",
          "title": "Alert on absence as well as failure",
          "body": "A paused DAG or dead producer creates no run to fail. Pair failure callbacks and deadline alerts with freshness checks on output data."
        },
        {
          "variant": "info",
          "title": "Callback errors hide in dag processor logs",
          "body": "Manual UI state changes fire no callbacks, and callback exceptions surface in dag processor logs rather than task logs. Test alerting by genuinely failing a staging task."
        }
      ]
    },
    {
      "title": "Deployment and CI/CD",
      "type": "tips",
      "items": [
        "Deploy DAGs through git review, with DagBag parse tests asserting import_errors is empty on production Airflow and provider versions",
        "Test task logic as plain functions, render templates in tests, and run one logical date twice to prove idempotency",
        "Pin Airflow, provider, and Python versions; provider upgrades change operator behaviour silently",
        "Trigger from CI through REST API v2 with a scoped JWT, explicit logical_date, and run-state monitoring until terminal",
        "Preview backfill dates with a dry run, choose reprocessing behaviour, and bound concurrency before starting"
      ]
    },
    {
      "title": "Production Defaults at a Glance",
      "type": "table",
      "columns": [
        "Area",
        "Default",
        "Why"
      ],
      "items": [
        [
          "Schedule",
          "Explicit schedule and catchup",
          "Airflow 3 changed both defaults"
        ],
        [
          "Retries",
          "2-3 with exponential backoff",
          "Transients self-heal; logic bugs fail fast"
        ],
        [
          "Idempotency",
          "Partition overwrite or merge",
          "Retries and backfills must never double-load"
        ],
        [
          "XCom",
          "URIs and small metadata only",
          "Payloads live in the metadata DB"
        ],
        [
          "Parsing",
          "No heavy top-level code",
          "Dag processor parses continuously"
        ],
        [
          "Cross-DAG",
          "Assets over sensors or cron offsets",
          "Readiness beats guessed timing"
        ],
        [
          "Alerting",
          "Failure callback + deadline + freshness",
          "Catches failed, late, and absent runs"
        ],
        [
          "Backfill",
          "Dry run, behaviour, bounded runs",
          "History reprocessing is a capacity decision"
        ]
      ]
    },
    {
      "title": "A Production-Shaped TaskFlow DAG (Airflow 3)",
      "type": "code",
      "language": "python",
      "code": "import pendulum\nfrom datetime import timedelta\nfrom airflow.sdk import Asset, dag, task\n\norders = Asset(\"snowflake://analytics/orders\")\n\n@dag(schedule=\"@daily\", start_date=pendulum.datetime(2026, 12, 1),\n     catchup=False, max_active_runs=1, tags=[\"etl\"],\n     default_args={\"retries\": 3, \"retry_delay\": timedelta(minutes=5),\n                   \"retry_exponential_backoff\": True})\ndef orders_daily():\n    @task\n    def extract(data_interval_start=None):\n        return f\"s3://raw/orders/dt={data_interval_start.date()}/\"\n\n    @task(outlets=[orders])\n    def load(uri: str, data_interval_start=None):\n        ...  # MERGE into the interval partition; reruns converge\n\n    load(extract())\n\norders_daily()"
    },
    {
      "title": "Field Rules From Production Airflow",
      "type": "tips",
      "items": [
        "Top-level DAG code runs on every parse: no API calls, no Variable.get, no heavy imports at module scope",
        "Backfills are a feature of idempotent tasks; design the partition overwrite before the reprocessing range",
        "Sensor poke mode holds a worker slot; deferrable or reschedule mode exists for waits longer than a few minutes",
        "depends_on_past serialises history and turns one bad day into a queue; reserve it for true stateful loads",
        "Freshness alerting on output tables catches success with stale data, which task callbacks cannot see",
        "Metadata database growth is an operations task: schedule db clean with dry runs and retention that audit needs"
      ]
    },
    {
      "title": "Operations and Recovery",
      "type": "tips",
      "items": [
        "Clear and rerun failed tasks for the affected logical date instead of triggering a fresh run that loses interval identity",
        "Check pools and max_active_runs before blaming the scheduler for queued tasks that never start",
        "Monitor scheduler and triggerer heartbeat, dag processor parse time, and metadata database growth as platform signals",
        "Keep a runbook per paging alert with owner, first checks, and the safe rerun procedure for that DAG",
        "Review deadline and freshness alert quality quarterly, deleting alerts nobody acts on"
      ]
    }
  ],
  "faqs": [
    {
      "question": "Should Airflow or Dagster/Prefect be chosen?",
      "answer": "Airflow suits teams that value its provider ecosystem, installed base, and managed-service options. Dagster centres software-defined assets and Prefect centres Python-native flows. Existing skills, hiring, and warehouse integrations usually decide more than feature lists."
    },
    {
      "question": "How are cross-DAG dependencies handled in Airflow 3?",
      "answer": "Prefer asset scheduling: producer tasks declare outlets and consumer DAGs schedule on asset expressions. ExternalTaskSensor remains for cases assets cannot express, and TriggerDagRunOperator fits explicit imperative triggering. Datasets were the Airflow 2 name for assets."
    },
    {
      "question": "What replaced SLAs for lateness alerting?",
      "answer": "Deadline Alerts, added in Airflow 3.1 and experimental through 3.4. A reference plus interval defines the deadline and a callback fires while the run is still late. Pair them with output freshness checks for absent runs."
    },
    {
      "question": "How is a backfill run safely?",
      "answer": "Prove task idempotency for one logical date, dry-run the date range, choose reprocessing behaviour (none, failed, or completed), bound max_active_runs and pools, then verify early partitions before the full range proceeds."
    }
  ],
  "relatedSlugs": [
    "airflow-essentials",
    "airflow-stuck-task-triage",
    "dbt-best-practices"
  ],
  "relatedArticles": [
    "/articles/airflow-asset-data-aware-scheduling-data-quality-gates",
    "/articles/snowflake-dbt-projects-airflow-orchestration",
    "/articles/cosmos-dbt-airflow-production-pattern"
  ]
},

  // ════════════════════════════════════════════
  // EXPERT-LEVEL SNOWFLAKE INTERVIEW QUESTIONS
  // Feature-by-feature deep dives
  // ════════════════════════════════════════════

  // ────────────────────────────────────────────
  // 11. Snowflake Streams & Tasks Interview
  // ────────────────────────────────────────────
  {
    slug: 'snowflake-streams-tasks-interview',
    title: 'Snowflake Streams & Tasks — Expert Interview Questions',
    shortDescription: 'Expert-level interview questions on Snowflake Streams (CDC), Tasks, task graphs, and change data capture patterns. Covers offset tracking, CHANGES clause, and production DAG alternatives.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-12-19',
    intro: "Snowflake Streams + Tasks = the **change-data-capture + scheduler** pairing that powers near-real-time pipelines natively inside Snowflake, no external orchestrator required. A **Stream** tracks DML changes on a table (inserts/updates/deletes since last consumed), a **Task** is a scheduled SQL job, and together they produce a pull-based CDC pattern: Task wakes up every N minutes, Task reads the Stream's changes, Task merges them downstream, Task consumes the Stream offset.\n\nInterview questions in this area probe your understanding of three things: (1) **Stream offset semantics** (consuming a stream via `CREATE TABLE AS SELECT ... FROM stream` advances the offset atomically with the CTAS), (2) **Task dependencies** (Tasks can trigger other Tasks via `AFTER` clauses, building a DAG entirely in Snowflake), and (3) **Serverless vs warehouse Tasks** (serverless = Snowflake-managed compute billed per-second, warehouse = you pick the warehouse).\n\n### What interviewers really probe\n\n**The core question**: \"explain the Stream offset mechanic\". Good answer: a Stream is a pointer + metadata view over a source table. Reading from a Stream in a statement that modifies Snowflake (INSERT/MERGE/CREATE TABLE) advances the offset *atomically with the statement commit*. If the statement fails, the offset doesn't advance — you'll see the same changes on retry. This is the foundation of exactly-once-per-consumer CDC.\n\n**Trick question**: \"can two consumers read the same Stream?\" Answer: no — a Stream has one offset, shared by all readers. If you need two consumers, you need two Streams (pointing at the same source table). Each advances independently.\n\n**Design question**: \"Dynamic Tables vs Streams+Tasks — when would you pick which?\" Dynamic Tables = declarative, Snowflake figures out the refresh; good for ELT-style transforms. Streams+Tasks = imperative, you control the SQL and the schedule; better for complex CDC, multi-step pipelines, and when you need procedural logic (loops, conditionals via stored procedures).",
    whenToUse: {
      use: [
        "You're interviewing for a senior Snowflake / data engineering role",
        "You're designing a near-real-time pipeline and comparing Streams+Tasks to Dynamic Tables",
        "You're debugging Stream offset issues or Task schedule drift",
        "You're prepping SnowPro Advanced certification",
        "You're architecting multi-step SQL pipelines inside Snowflake"
      ],
      avoid: [
        "New to Snowflake? Ground yourself in warehouses, roles and credits before tuning anything",
        "You need Snowpipe (ingestion) interview questions — see the Snowpipe cheat sheet",
        "You need Dynamic Tables specifics — see that interview cheat sheet",
        "You need orchestration outside Snowflake — use Airflow/dbt cheatsheets"
      ]
    },
    sections: [
      {
        title: 'Streams — Change Data Capture',
        type: 'qna',
        items: [
          { question: 'How does a Snowflake stream track changes internally, and what happens if you query a stream without consuming it?', answer: 'A stream stores a pair of offsets pointing to the transaction log (micro-partition change journal). It records the position at which it was last consumed (DML committed in the same transaction) and the current table version. Querying a stream (SELECT) is non-destructive — it shows pending changes but does NOT advance the offset. Only a DML statement (INSERT INTO … SELECT FROM stream) inside a committed transaction advances the offset. If no DML consumes the stream, changes accumulate until the retention period expires, at which point the stream becomes stale and must be recreated.', tip: 'A stale stream throws an error — monitor stream lag with SYSTEM$STREAM_GET_TABLE_TIMESTAMP and alert before retention expires.' },
          { question: 'Explain the difference between standard, append-only, and insert-only streams. When would you choose each?', answer: 'Standard streams capture INSERTs, UPDATEs, and DELETEs with METADATA$ACTION and METADATA$ISUPDATE columns — use for full CDC on mutable tables. Append-only streams capture only INSERT operations and ignore UPDATEs/DELETEs — ideal for immutable event/log tables where you only care about new rows (more efficient, smaller change set). Insert-only streams are specifically for external tables — they track new files added to the external stage. Choose standard for SCD-2 patterns, append-only for event sourcing, insert-only for external table ingestion pipelines.' },
          { question: 'A stream on a 500M-row table shows 200M changes after a weekend. The downstream MERGE takes 45 minutes. How do you optimize this?', answer: 'Several approaches: (1) Increase task frequency — run every 5 min instead of hourly to keep change sets small. (2) Use a dedicated warehouse for the MERGE — right-size it (MEDIUM or LARGE) to avoid spilling. (3) Partition the MERGE by adding a WHERE clause on a date/region column so each run processes a subset. (4) If most changes are inserts, switch to an append-only stream + INSERT (skip MERGE overhead). (5) Check if the 200M changes include cascading updates from a single bulk operation — if so, consider a full table rebuild (CTAS) instead of MERGE when changes exceed ~30% of table size. (6) For the MERGE itself, ensure the join key is well-clustered on the target table.' },
          { question: 'How do you handle streams on tables with schema evolution (ALTER TABLE ADD COLUMN)?', answer: 'Streams survive ALTER TABLE ADD COLUMN — the stream automatically includes the new column in its output. However, if the downstream consumer (INSERT INTO target SELECT FROM stream) has a fixed column list, it will break. Best practice: use INSERT INTO target SELECT * or dynamically generate the column list. For DROP COLUMN, the stream reflects the removal. Critical gotcha: RECREATING a table (CREATE OR REPLACE TABLE) invalidates all streams on that table — they become stale. Use ALTER TABLE for schema changes, never CREATE OR REPLACE on tables with active streams.' },
          { question: 'Can you create a stream on a view? What about a stream on a shared table?', answer: 'Yes, you can create a stream on a secure view or regular view (called a "stream on view"), which tracks changes to the underlying base tables. This is powerful for multi-table CDC — create a view joining multiple tables and stream on it. For shared tables (via Snowflake Data Sharing): you CANNOT create a stream directly on a shared table in the consumer account. Workaround: create a task that copies new data from the share into a local table, then stream on the local table. Alternatively, use the CHANGES clause on the shared table if change tracking is enabled by the provider.' },
          { question: 'Explain the CHANGES clause and how it differs from streams.', answer: 'The CHANGES clause (SELECT * FROM table CHANGES(INFORMATION => DEFAULT) AT(OFFSET => -3600)) provides ad-hoc CDC without creating a stream object. It uses the same internal change tracking but doesn\'t maintain persistent offsets. Key differences: (1) CHANGES is stateless — you must manage offsets yourself (e.g., store last-processed timestamp). (2) Streams are stateful — they auto-track consumption position. (3) CHANGES requires change tracking enabled (ALTER TABLE SET CHANGE_TRACKING = TRUE). (4) Streams implicitly enable change tracking. Use CHANGES for one-off auditing; use streams for production CDC pipelines.' },
        ],
      },
      {
        title: 'Tasks & Task Graphs',
        type: 'qna',
        items: [
          { question: 'Design a task graph that processes three streams into a single target table with exactly-once guarantees.', answer: 'Create a root task with WHEN SYSTEM$STREAM_HAS_DATA(\'stream_a\') OR SYSTEM$STREAM_HAS_DATA(\'stream_b\') OR SYSTEM$STREAM_HAS_DATA(\'stream_c\'). The root task MERGEs stream_a into the target. Create two child tasks: child_1 AFTER root merges stream_b, child_2 AFTER child_1 merges stream_c. The key correction most candidates miss: a task graph is NOT one transaction — each task commits separately. Exactly-once per stream still holds, because each stream offset advances atomically with the MERGE that consumed it: if child_1 fails, stream_a stays consumed (its MERGE already committed) while stream_b and stream_c remain unconsumed for the retry. What you do not get is all-or-nothing across the three streams, so make each MERGE idempotent on the business key and design readers to tolerate the target being briefly part-updated.' },
          { question: 'What is the difference between a serverless task and a user-managed warehouse task? When do you choose each?', answer: 'User-managed tasks run on a specified warehouse (WAREHOUSE = wh_name) — you control size and pay per-second of warehouse uptime. Serverless tasks (no WAREHOUSE clause) use Snowflake-managed compute — Snowflake auto-sizes the compute, you pay per-second of actual execution time. Choose serverless for: lightweight/short tasks (< 1 min), variable workloads, simplicity. Choose user-managed for: heavy transformations, consistent workloads where a dedicated warehouse is already running, cost predictability. Serverless tasks have a minimum 1-minute billing increment and can be more expensive for frequent tiny tasks.' },
          { question: 'A task graph has 5 tasks forming a diamond dependency (A → B, A → C, B → D, C → D, D → E). Task C fails. What happens to D and E?', answer: 'When C fails, task D will NOT execute because D depends on both B and C (AFTER B, C). Even though B succeeded, D requires ALL predecessors to succeed. Task E also won\'t run since it depends on D. The task graph execution is marked as failed. On the next scheduled run, the entire graph starts fresh from task A — there\'s no "resume from failure" capability. To handle partial failures: (1) add SUSPEND_TASK_AFTER_NUM_FAILURES to auto-pause after repeated failures, (2) set ERROR_INTEGRATION for SNS/email alerts, (3) make tasks idempotent so restarts are safe.' },
          { question: 'How do you monitor and debug task failures in production?', answer: 'Multiple approaches: (1) TASK_HISTORY() table function — shows execution status, error messages, duration, scheduled vs actual time. Query: SELECT * FROM TABLE(INFORMATION_SCHEMA.TASK_HISTORY()) WHERE STATE = \'FAILED\' ORDER BY SCHEDULED_TIME DESC. (2) TASK_DEPENDENTS() — shows the task graph structure. (3) ERROR_INTEGRATION — sends failure notifications to an SNS topic or email. (4) QUERY_HISTORY filtered by QUERY_TAG (tasks auto-tag their queries). (5) Set up a monitoring task that queries TASK_HISTORY every hour and alerts on failures via external function. For debugging, check the error_message column in TASK_HISTORY and correlate with QUERY_HISTORY for the actual SQL error.' },
          { question: 'Can tasks call stored procedures? How do you pass parameters between tasks in a graph?', answer: 'Yes, a task\'s SQL can be CALL my_procedure(args). For passing data between tasks: Snowflake tasks do NOT have a native parameter-passing mechanism like Airflow XComs. Workarounds: (1) Write output to a control/metadata table — downstream tasks read from it. (2) Use session variables (SET/UNSET) within a stored procedure that orchestrates multiple steps. (3) Use stream-based patterns where task A writes to a table, task B reads the stream on that table. (4) For simple status passing, use a RESULT_SCAN pattern within a stored procedure. The lack of native inter-task data passing is a key reason many teams use Airflow/dbt for complex orchestration and reserve tasks for simple CDC patterns.' },
        ],
      },
      {
        title: 'Expert Tips for Streams & Tasks',
        type: 'callout',
        items: [
          { variant: 'warning', title: 'Stream Staleness is Silent Until It\'s Too Late', body: 'A stream becomes stale when the underlying table\'s change tracking retention expires (default 14 days, max equals Time Travel retention). Once stale, the stream is useless — you must DROP and recreate it, losing any unconsumed changes. Set up proactive monitoring: compare SYSTEM$STREAM_GET_TABLE_TIMESTAMP with current time and alert when lag exceeds 50% of retention.' },
          { variant: 'tip', title: 'Use WHEN Clause for Cost Savings', body: 'Always add WHEN SYSTEM$STREAM_HAS_DATA(\'stream_name\') to tasks that consume streams. Without it, the task runs on schedule even when there are no changes — wasting credits. With it, the task only triggers when the stream has pending data. This alone can cut task compute costs by 60-80% for sparse change streams.' },
          { variant: 'info', title: 'Task Graphs vs Airflow/dbt', body: 'Task graphs are ideal for simple CDC pipelines (stream → MERGE → downstream stream → MERGE). For anything with branching logic, complex error handling, cross-system dependencies, or human-in-the-loop steps, use Airflow or dbt. Many production architectures use both: tasks for real-time CDC, Airflow for batch orchestration.' },
        ],
      },
    ],
    faqs: [
      { question: 'What is the maximum number of tasks in a task graph?', answer: 'A task graph (DAG) can have up to 1,000 tasks. However, practical graphs rarely exceed 10-20 tasks. Each task can have multiple predecessors (up to 100 AFTER dependencies). The graph must be a DAG — no cycles allowed. Tip: if your graph exceeds ~15 tasks, consider whether Airflow or dbt would be a better orchestration choice.' },
      { question: 'Can I use streams and tasks for real-time data processing?', answer: 'Near-real-time, not truly real-time. Tasks have a minimum schedule interval of 1 minute. Combined with stream consumption and MERGE execution time, end-to-end latency is typically 2-5 minutes. For sub-second latency, use Snowpipe Streaming or Kafka directly. Streams + tasks are best for "micro-batch" CDC patterns where 1-5 minute latency is acceptable.' },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'snowflake-dynamic-tables-interview', 'snowflake-snowpipe-streaming-interview'],
    relatedArticles: ['/articles/snowflake-streams-offset-how-they-work'],
  },

  // ────────────────────────────────────────────
  // 12. Snowflake Dynamic Tables Interview
  // ────────────────────────────────────────────
  {
    slug: 'snowflake-dynamic-tables-interview',
    title: 'Snowflake Dynamic Tables — Expert Interview Questions',
    shortDescription: 'Expert-level interview questions on Snowflake Dynamic Tables, declarative pipelines, target lag, refresh modes, and how they compare to streams/tasks and dbt.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-12-19',
    intro: "**Dynamic Tables** (GA in 2024) are Snowflake's declarative answer to the \"incremental pipeline\" problem. Instead of writing Streams + Tasks + MERGE statements by hand, you write a SELECT query, declare a **target lag** (e.g., `LAG = '1 minute'`), and Snowflake figures out how to keep the target table fresh — incrementally when possible, full-refresh when not.\n\nThis is the pattern dbt built a whole product around (incremental materializations), but executed natively inside Snowflake with tighter scheduler integration. Dynamic Tables chain: one Dynamic Table can ref another (via the Automatic refresh DAG), and Snowflake's scheduler infers dependencies from the SQL.\n\n### Interview questions that actually come up\n\n**The definitional question**: \"explain Dynamic Tables and how they differ from regular tables + Streams+Tasks\". Good answer: Dynamic Tables are automatically-refreshed materializations with a declared target lag. Snowflake handles: detecting changes in upstream tables/Dynamic Tables, choosing incremental vs full refresh, scheduling refreshes to hit the target lag, and managing dependencies across a chain. Streams+Tasks are imperative (you write the DML); Dynamic Tables are declarative (you write the SELECT).\n\n**The gotcha question**: \"why might a Dynamic Table full-refresh instead of incremental?\" Answer: incremental isn't always possible. Unsupported patterns force full-refresh — e.g., non-deterministic functions (RANDOM, CURRENT_TIMESTAMP without deterministic binding), certain window functions, some UDFs, and OUTER JOINs in specific patterns. Check `DYNAMIC_TABLE_REFRESH_HISTORY` for the `REFRESH_ACTION` column.\n\n**The architectural question**: \"how would you build a medallion (bronze/silver/gold) architecture with Dynamic Tables?\" Answer: bronze = landing tables populated by Snowpipe or COPY INTO; silver = Dynamic Tables reading bronze with cleanup/conformance logic and TARGET_LAG ~5 min; gold = Dynamic Tables reading silver with business-level aggregations and TARGET_LAG ~15-60 min. Lag propagates downstream — a downstream DT's lag must be >= upstream DT's lag.",
    whenToUse: {
      use: [
        "You're interviewing for Snowflake roles and Dynamic Tables will come up",
        "You're comparing Dynamic Tables to dbt incremental models for architecture decisions",
        "You're debugging Dynamic Table refresh failures or unexpected full-refreshes",
        "You're prepping SnowPro Advanced certification",
        "You're architecting a medallion or CDC pipeline natively in Snowflake"
      ],
      avoid: [
        "You need Streams+Tasks details — see that interview cheat sheet",
        "You need dbt incremental model patterns — use the dbt best-practices cheat sheet",
        "Just starting with Snowflake — learn the architecture and cost model before optimising queries",
        "You need hands-on labs — see Snowflake's Dynamic Tables Quickstart"
      ]
    },
    sections: [
      {
        title: 'Core Concepts & Architecture',
        type: 'qna',
        items: [
          { question: 'What are Dynamic Tables and how do they fundamentally differ from materialized views and streams/tasks?', answer: 'Dynamic Tables are declaratively defined transformations: you write a SELECT query, set a TARGET_LAG (e.g., \'5 minutes\'), and Snowflake automatically manages refreshes to keep results within that lag. Unlike materialized views: DTs support complex queries (joins, aggregations, CTEs, multiple source tables), window functions, and chaining (DT reading from another DT). Unlike streams/tasks: you don\'t write imperative MERGE/INSERT logic — Snowflake figures out the incremental refresh strategy automatically. DTs use the same micro-partition-level change tracking as streams but abstract away the complexity. They\'re essentially "dbt models that auto-refresh themselves."' },
          { question: 'Explain TARGET_LAG semantics. What does "5 minutes" actually guarantee?', answer: 'TARGET_LAG = \'5 minutes\' is a freshness target Snowflake schedules refreshes to meet — not a hard guarantee. Actual lag can exceed the target when refreshes run long, overlap, or are skipped as not effective, which is why SHOW DYNAMIC TABLES exposes actual_lag_minutes separately. Snowflake\'s scheduler determines the optimal refresh frequency based on: (1) how fast source data changes, (2) the cost of refreshing, (3) the configured lag. If source data hasn\'t changed, no refresh runs. If source changes frequently, Snowflake may refresh more often than every 5 minutes. DOWNSTREAM means "inherit the lag from the farthest downstream consumer" — useful for chained DTs where only the final table has a business SLA. Important: TARGET_LAG is best-effort — under heavy system load, actual lag may temporarily exceed the target.' },
          { question: 'How does Snowflake determine whether to do a full refresh or incremental refresh on a Dynamic Table?', answer: 'Snowflake automatically analyzes the DT\'s query to determine if incremental refresh is possible. Incremental refresh works when: the query involves simple filters, joins, aggregations, UNION ALL, and projections that can be decomposed into delta operations. Full refresh is required when: the query uses non-deterministic functions (RANDOM(), CURRENT_TIMESTAMP), certain complex window functions, LIMIT/OFFSET, or recursive CTEs. You can check the refresh mode with: SELECT refresh_mode FROM INFORMATION_SCHEMA.DYNAMIC_TABLES. If a DT falls back to full refresh, it recomputes the entire result set — this is critical for cost planning on large tables.' },
          { question: 'You have a 3-layer DT pipeline: bronze_dt → silver_dt → gold_dt. How does lag propagate?', answer: 'If gold_dt has TARGET_LAG = \'10 minutes\', and silver_dt and bronze_dt both have TARGET_LAG = DOWNSTREAM, then Snowflake works backwards: gold needs data within 10 min, so silver must refresh often enough that gold can meet its SLA, and bronze must refresh often enough for silver. The system optimizes the entire chain holistically — it doesn\'t naively set each layer to 10/3 minutes. If you set explicit lags (bronze=2min, silver=5min, gold=10min), the actual end-to-end lag could be up to 17 minutes (sum of worst cases). For predictable end-to-end lag, use DOWNSTREAM on intermediate layers and set the target only on the final consumer-facing table.' },
          { question: 'What happens to a Dynamic Table when you ALTER TABLE ADD COLUMN on one of its source tables?', answer: 'Do not design around SELECT * auto-gaining columns: a dynamic table has a fixed output schema from its defining query, and source schema changes are a change-management event, not a free upgrade. With explicit column names a new source column is simply ignored until you alter the DT query to include it — the safe, reviewable path. If you used SELECT *, verify the behaviour in your account before relying on it, and expect downstream breakage either way when the shape changes. If you DROP a column that the DT references, the next refresh fails and the DT enters an error state. You can check DT health with SHOW DYNAMIC TABLES or DYNAMIC_TABLE_REFRESH_HISTORY(). To fix: ALTER the DT query to remove the dropped column reference. Critical: unlike regular tables, you cannot ALTER a DT\'s columns directly — you must change the underlying SELECT query using ALTER DYNAMIC TABLE ... SET QUERY = \'...\'.' },
        ],
      },
      {
        title: 'Production Patterns & Trade-offs',
        type: 'qna',
        items: [
          { question: 'When would you choose Dynamic Tables over dbt + Airflow? When would you NOT?', answer: 'Choose DTs when: (1) you need continuous/near-real-time refresh without managing orchestration, (2) the pipeline is a straightforward chain of SQL transformations, (3) your team doesn\'t have Airflow/dbt expertise. Choose dbt + Airflow when: (1) you need complex branching logic, conditional execution, or cross-system dependencies, (2) you need source freshness checks, test-after-build, and documentation, (3) you need precise control over execution order and retry logic, (4) transformations involve non-SQL logic (Python, APIs), (5) you want CI/CD with slim builds and manifest diffs. Many teams use both: DTs for simple real-time aggregations, dbt for complex analytical models.' },
          { question: 'How do you monitor and troubleshoot Dynamic Table refresh failures?', answer: 'Key tools: (1) DYNAMIC_TABLE_REFRESH_HISTORY() — shows each refresh attempt, status, duration, rows inserted/deleted, and error messages. (2) DYNAMIC_TABLE_GRAPH_HISTORY() — shows the entire DT pipeline execution. (3) SHOW DYNAMIC TABLES — shows current state, last refresh, scheduling status. (4) ALERT objects — create alerts on DT refresh failures. For troubleshooting: check if refresh_mode changed from INCREMENTAL to FULL (query complexity issue), check data_timestamp vs current time for lag violations, and correlate refresh failures with QUERY_HISTORY for the underlying SQL error. Common failure: source table recreation (CREATE OR REPLACE) breaks the DT — use ALTER TABLE instead.' },
          { question: 'A Dynamic Table gold_summary with 500M rows is refreshing every 2 minutes via full refresh, costing $X/hour. How do you optimize?', answer: '(1) Investigate why it\'s full refresh — check refresh_mode. Common causes: non-deterministic functions, complex window functions, LIMIT. Rewrite the query to be incremental-compatible. (2) Increase TARGET_LAG if the business allows — 10 minutes instead of 2 reduces refresh frequency by 5x. (3) If the DT aggregates a large table, consider a two-layer approach: a narrow DT that filters first (incremental-friendly), then the aggregation DT on top. (4) Check if a materialized view works for your use case (single-table, simpler query) — MVs are more cost-efficient for simple aggregations. (5) Add CLUSTER BY on the source table to improve pruning during refresh. (6) Use a dedicated warehouse (WAREHOUSE = wh) sized appropriately for the refresh workload.' },
        ],
      },
      {
        title: 'Expert Gotchas',
        type: 'callout',
        items: [
          { variant: 'warning', title: 'CREATE OR REPLACE Breaks Everything Downstream', body: 'If you CREATE OR REPLACE a source table, all Dynamic Tables reading from it will fail on next refresh. The DT loses its change tracking reference. Always use ALTER TABLE for schema changes on tables with downstream DTs. This is the #1 production incident with DT pipelines.' },
          { variant: 'tip', title: 'Cost Attribution for DT Refreshes', body: 'DT refreshes run on serverless compute by default (no warehouse specified) or a dedicated warehouse. Serverless DT costs appear in DYNAMIC_TABLE_REFRESH_HISTORY as credits_used. For cost visibility, assign DTs to a dedicated warehouse and monitor via WAREHOUSE_METERING_HISTORY. Always check: is full refresh silently costing 10x more than incremental?' },
          { variant: 'info', title: 'DTs are Not a Full dbt Replacement', body: 'Dynamic Tables don\'t have: tests, documentation, source freshness checks, CI/CD, dry-run compilation, or manifest-based impact analysis. They\'re a compute primitive, not an analytics engineering platform. Use them where continuous refresh is the primary requirement.' },
        ],
      },
    ],
    faqs: [
      { question: 'Can Dynamic Tables replace streams and tasks entirely?', answer: 'For SQL-only CDC pipelines (source → transform → target), yes — DTs are simpler and less error-prone. However, tasks can execute stored procedures (Python, JavaScript), call external functions, and have complex conditional logic (WHEN clauses). Streams + tasks remain necessary for: non-SQL logic, calling external APIs, complex branching, and pipelines requiring explicit transaction control.' },
      { question: 'What is the minimum TARGET_LAG for a Dynamic Table?', answer: 'The minimum TARGET_LAG is 1 minute (or DOWNSTREAM to inherit from consumers). There\'s no sub-minute option — for lower latency, use Snowpipe Streaming or Kafka. In practice, most production DTs use 5-15 minute lag as the sweet spot between freshness and cost.' },
    ],
    relatedSlugs: ['snowflake-streams-tasks-interview', 'snowflake-interview-questions', 'snowflake-performance-deep-dive-interview'],
    relatedArticles: ['/articles/snowflake-streams-offset-how-they-work'],
  },

  // ────────────────────────────────────────────
  // 13. Snowflake Snowpark Interview
  // ────────────────────────────────────────────
  {
    slug: 'snowflake-snowpark-interview',
    title: 'Snowflake Snowpark — Expert Interview Questions',
    shortDescription: 'Expert interview questions on Snowpark DataFrame API, Python/Java/Scala UDFs, UDTFs, stored procedures, and when to use Snowpark vs pure SQL.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-04-09',
    intro: "**Snowpark** = Snowflake's answer to Spark and pandas: a DataFrame-style API for Python (also Scala and Java) that compiles down to Snowflake SQL and runs inside Snowflake's compute, no external Spark cluster needed. Plus **Snowpark UDFs and stored procedures in Python**, **Snowpark Container Services** for long-running Python workloads, and **Snowpark ML** for end-to-end model training and deployment.\n\nInterviewers care about three things: (1) **when Snowpark beats Spark** — when your data is already in Snowflake and you don't want a separate cluster, (2) **when Snowpark doesn't beat pandas** — small datasets where local pandas is simpler, (3) **how Snowpark executes** — understanding that most DataFrame ops become SQL (pushed down to Snowflake compute), but Python UDFs and stored procs run in a secured Python sandbox on warehouse compute.\n\n### The questions that separate casual users from power users\n\n**\"How does `df.filter(...).select(...).collect()` actually execute?\"** Answer: the `.filter()` and `.select()` build a logical plan (lazily). `.collect()` compiles that plan to SQL (`SELECT col1, col2 FROM t WHERE ...`), submits it to the Snowflake warehouse attached to the session, and returns rows as Python objects. No data moves until `.collect()`, `.to_pandas()`, `.count()`, `.show()`, or similar actions.\n\n**\"When would you use a Snowpark UDF vs a stored procedure vs a Dynamic Table?\"** UDF = scalar, per-row, embedded in SQL (like a function). Stored procedure = imperative logic (loops, conditionals, orchestration). Dynamic Table = declarative incremental materialization. If you can express it as SQL, use SQL. If it needs Python logic per-row, use a UDF. If it needs multi-step imperative logic, use a stored procedure.\n\n**\"What's Snowpark Container Services?\"** It lets you run Docker containers directly in Snowflake compute (backed by GPU-capable compute pools). Use for: hosting ML models for low-latency inference, running long-lived Python services, and custom integrations that need more than a stored proc.",
    whenToUse: {
      use: [
        "You're interviewing for roles that combine Snowflake + Python",
        "You're evaluating Snowpark vs Spark for an existing workload",
        "You're building ML pipelines in Snowflake with Snowpark ML",
        "You're learning Snowpark and want conceptual grounding",
        "You're prepping for SnowPro Advanced with the Python module"
      ],
      avoid: [
        "Early in your Snowflake journey — architecture and credit basics come before performance work",
        "You need pandas/Spark fundamentals — learn those separately",
        "You need Snowpark syntax reference — use the Snowpark Python cheat sheets",
        "You need Cortex AI / LLM features — see the Cortex interview cheat sheet"
      ]
    },
    sections: [
      {
        title: 'DataFrame API & Execution Model',
        type: 'qna',
        items: [
          { question: 'How does Snowpark\'s DataFrame API differ from PySpark\'s, and where does code actually execute?', answer: 'Snowpark DataFrames are lazily evaluated, similar to PySpark, but with a critical difference: Snowpark translates DataFrame operations into SQL that executes on Snowflake\'s compute engine — not on a Spark cluster. Your Python code runs client-side (or in a stored procedure\'s sandbox), but the heavy computation happens on the warehouse. PySpark runs on a separate Spark cluster with its own executors. Implications: (1) Snowpark leverages Snowflake\'s optimizer, caching, and pruning. (2) You can\'t use arbitrary Python libraries in DataFrame transformations — only in UDFs/UDTFs. (3) DataFrame operations map to SQL (filter → WHERE, group_by → GROUP BY), so anything SQL can\'t express requires a UDF escape hatch.' },
          { question: 'Explain lazy evaluation in Snowpark. What triggers execution, and how does this affect debugging?', answer: 'Snowpark DataFrames build a logical plan (DAG of operations) without executing anything until an "action" method is called. Actions include: .collect(), .show(), .count(), .to_pandas(), .write.save_as_table(), .create_or_replace_view(). Transform methods (.filter(), .select(), .join(), .group_by()) are lazy. This means chaining 20 transformations is free until you trigger execution. Debugging implication: you can call df.explain() to see the generated SQL plan without executing it. Common mistake: calling .collect() in a loop (triggers N separate queries instead of one). For debugging, use df.queries to inspect the SQL Snowpark will generate.' },
          { question: 'You need to apply a complex Python function (using pandas, scikit-learn) to each group of rows in a Snowflake table. How do you architect this in Snowpark?', answer: 'Use a vectorized UDTF (User-Defined Table Function) with partitioning. Steps: (1) Define a UDTF class with process() and end_partition() methods. (2) Register it with session.udtf.register(). (3) Call it with: df.join_table_function(my_udtf(col(\'feature\')).over(partition_by=col(\'group_key\'))). The OVER(PARTITION BY) clause sends each group to a separate Python sandbox where scikit-learn/pandas run locally on that partition\'s data. Alternative: for simpler transformations, use a vectorized UDF (@udf with max_batch_size) that receives pandas Series and returns pandas Series. Key consideration: the Python sandbox has memory limits (~4-8GB depending on warehouse size) — partition your data small enough to fit in memory.' },
          { question: 'What is the difference between a scalar UDF, a vectorized UDF, a UDTF, and a stored procedure in Snowpark?', answer: 'Scalar UDF: takes single row input, returns single value. Called per-row in SQL (SELECT my_udf(col) FROM table). Vectorized UDF: same interface but receives/returns pandas Series in batches — 10-100x faster than scalar for Python UDFs due to reduced serialization overhead. Always prefer vectorized. UDTF: takes rows in, returns zero or more rows out (table function). Has process() per-row and end_partition() per-partition methods. Used for: exploding data, aggregations returning multiple rows, ML inference per group. Stored Procedure: runs a full program (Python/SQL/JavaScript) that can execute multiple SQL statements, manage transactions, and perform DDL. Called with CALL. Use for: ETL orchestration, admin tasks, multi-step workflows.' },
          { question: 'How do you handle third-party Python packages (e.g., xgboost, requests) in Snowpark UDFs?', answer: 'Three methods: (1) Anaconda channel — Snowflake includes popular packages (numpy, pandas, scikit-learn, xgboost) via the Anaconda partnership. Specify with @udf(packages=[\'xgboost==1.7.6\']). Check availability in INFORMATION_SCHEMA.PACKAGES. (2) Stage upload — for packages not in Anaconda, upload wheel files to a stage and add with imports=[\'@stage/mypackage.zip\']. (3) Conda environment — specify a full conda environment in the UDF definition. Gotchas: (1) packages must be pure Python or have pre-compiled binaries for Linux x86_64 (Snowflake\'s sandbox OS). (2) No network access from UDFs — you can\'t call external APIs (use external functions instead). (3) Package installation happens at UDF creation, not execution — first call is fast.' },
        ],
      },
      {
        title: 'Production Patterns & Performance',
        type: 'qna',
        items: [
          { question: 'When should you use Snowpark Python vs pure SQL? Give specific criteria.', answer: 'Use pure SQL when: (1) the transformation is expressible in SQL (joins, aggregations, window functions — covers 80%+ of data engineering work). (2) Performance is critical — SQL is always faster than Python UDFs due to zero serialization overhead. (3) The logic is simple enough that SQL is readable. Use Snowpark Python when: (1) ML inference/training (scikit-learn, xgboost models). (2) Complex string/regex processing that\'s awkward in SQL. (3) Calling Python libraries with no SQL equivalent (e.g., IP geolocation, custom parsers). (4) Building reusable pipeline frameworks where Python\'s abstraction capabilities are valuable. Anti-pattern: don\'t rewrite simple SQL as Snowpark DataFrames for "modernity" — it adds complexity without benefit.' },
          { question: 'A vectorized UDF processing 100M rows is slow. How do you diagnose and optimize?', answer: '(1) Check warehouse size — Python UDFs run in sandboxes constrained by warehouse resources. Scale up to LARGE or XLARGE for more parallelism and memory. (2) Check batch size — use max_batch_size parameter to control how many rows per pandas batch. Too small = serialization overhead; too large = memory pressure. Start with 10,000 and tune. (3) Profile the Python code — is it CPU-bound (computation) or memory-bound (large objects per row)? (4) Check if the UDF can be replaced with SQL — even complex regex can sometimes be done with REGEXP_REPLACE. (5) Consider a UDTF with partitioning to parallelize across groups. (6) For ML models: serialize the model to a stage and load once in __init__, not in process(). (7) Avoid .collect() or .to_pandas() inside UDFs — everything should stay in Snowflake\'s engine.' },
        ],
      },
      {
        title: 'Expert Snowpark Tips',
        type: 'callout',
        items: [
          { variant: 'tip', title: 'Always Use Vectorized UDFs Over Scalar', body: 'Vectorized UDFs (pandas Series in/out) are 10-100x faster than scalar UDFs because they batch rows into columnar format, reducing Python↔Snowflake serialization overhead. The API is almost identical — just change the type hints to PandasSeries and add max_batch_size.' },
          { variant: 'warning', title: 'No Network Access in UDFs', body: 'Snowpark UDFs run in a sandboxed environment with NO network access. You cannot call APIs, query databases, or download files from within a UDF. Use external functions (via API Gateway) for external service calls, or pre-fetch data into a Snowflake table before UDF processing.' },
          { variant: 'info', title: 'Snowpark Container Services for Heavy ML', body: 'For GPU-accelerated ML workloads (LLM fine-tuning, deep learning), Snowpark Container Services lets you run Docker containers with GPU access directly in Snowflake. This is the path for heavy ML that doesn\'t fit in UDF sandboxes.' },
        ],
      },
    ],
    faqs: [
      { question: 'Can Snowpark replace PySpark for data engineering?', answer: 'For Snowflake-centric workloads, largely yes. Snowpark handles 90%+ of what PySpark does for ETL: DataFrames, UDFs, window functions, joins. Advantages over PySpark: no Spark cluster to manage, automatic optimization by Snowflake, direct access to Snowflake data. Limitations: no RDD-level control, no custom partitioners, limited to Snowflake\'s execution engine. If your data lives in Snowflake, Snowpark eliminates the need for a separate Spark cluster.' },
      { question: 'Is Snowpark available in dbt?', answer: 'Yes. dbt-snowflake supports Snowpark Python models (dbt v1.3+). You define a model as a Python file instead of SQL, and dbt executes it as a Snowpark stored procedure. Use for: ML feature engineering, complex transformations requiring Python. Keep in mind: Python models are slower than SQL models and don\'t support incremental materialization as cleanly.' },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'snowflake-cortex-ai-interview', 'snowflake-stored-procedures-interview', 'snowflake-external-integrations-interview'],
    relatedArticles: ['/articles/snowflake-query-optimization-guide-2026'],
  },

  // ────────────────────────────────────────────
  // 14. Snowflake Data Sharing Interview
  // ────────────────────────────────────────────
  {
    slug: 'snowflake-data-sharing-interview',
    title: 'Snowflake Data Sharing & Marketplace — Expert Interview Questions',
    shortDescription: 'Expert interview questions on Snowflake Secure Data Sharing, reader accounts, Marketplace listings, cross-cloud sharing, and data clean rooms.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-04-09',
    intro: "Snowflake's **Secure Data Sharing** is the flagship feature that made the platform a data-exchange product, not just a warehouse. You can share tables, views, and streams with other Snowflake accounts (same region, cross-region, cross-cloud) **without moving data** — the consumer queries directly against your storage, metered against their warehouse, read-only by default.\n\nOn top of basic shares there's the **Snowflake Marketplace** (public directory of free and paid data products), **Private Listings** (internal data products inside an org), and **Data Clean Rooms** (multi-party analysis without revealing underlying data). Interview questions cover all four layers.\n\n### The questions that actually come up\n\n**Foundational**: \"explain how Secure Data Sharing works under the hood — what's shared and how does billing work?\" Answer: a Share is metadata (pointers to objects and grants). When a consumer account mounts a share as a Database, they can SELECT against it using their own warehouse — they pay compute, producer pays storage. No data copy, no file export, no latency (queries hit the same micro-partitions the producer queries).\n\n**Cross-region/cross-cloud**: \"how do you share between AWS us-east-1 and Azure westus?\" Answer: enable Account Replication for the producer, replicate to a Snowflake account in the target region/cloud, and create the share from the replicated account. Replication has cost (egress + storage in target) but it's the only way to share across region boundaries natively.\n\n**Clean rooms**: \"what's a Data Clean Room and when would you use one?\" Answer: a clean room is a multi-party environment where two organizations can run approved queries against each other's data without either party seeing the other's raw rows. Used heavily in media/adtech (publisher + advertiser overlap analysis) and finance (benchmark analytics). Built on Secure Shares + Row Access Policies + approved query templates.",
    whenToUse: {
      use: [
        "You're interviewing for a role that involves data sharing, Marketplace, or B2B data products",
        "You're evaluating Snowflake Data Sharing for a use case and need conceptual grounding",
        "You're prepping SnowPro Advanced or Partner certification",
        "You're architecting a cross-account or cross-org data product",
        "You're building a Data Clean Room and need the interview-level vocabulary"
      ],
      avoid: [
        "You need Marketplace publisher how-to — see Snowflake's publisher docs",
        "You need step-by-step setup — see Quickstarts",
        "You're new to Snowflake — start with architecture fundamentals first",
        "You need non-Snowflake data sharing (Delta Sharing, Databricks) — different product"
      ]
    },
    sections: [
      {
        title: 'Secure Data Sharing Architecture',
        type: 'qna',
        items: [
          { question: 'How does Snowflake\'s Secure Data Sharing work without copying data? Walk through the architecture.', answer: 'Snowflake sharing works at the metadata layer. The provider creates a SHARE object, grants access to specific databases/schemas/tables/views, and adds consumer accounts. The consumer creates a database FROM SHARE. Under the hood: consumers read the provider\'s micro-partitions directly from cloud storage — no data is copied, moved, or duplicated. The cloud services layer manages access control, ensuring consumers can only read granted objects. Storage costs remain with the provider. Compute costs are on the consumer (they use their own warehouses to query shared data). This is possible because of Snowflake\'s architecture: storage is decoupled from compute, and micro-partitions are immutable and self-describing.' },
          { question: 'What are the differences between direct sharing, listings, and data exchange?', answer: 'Direct sharing (CREATE SHARE): point-to-point between specific Snowflake accounts. You manage consumer accounts manually. Free, no marketplace involvement. Listings (Snowflake Marketplace): your data appears in the public marketplace for any Snowflake customer to discover and request. Can be free or paid. Includes description, sample queries, and usage documentation. Data Exchange: a private marketplace for a curated group of accounts (e.g., within your enterprise or with select partners). Combines marketplace discoverability with controlled access. Choose direct sharing for known B2B partners, marketplace for public monetization, exchange for enterprise-internal or consortium data sharing.' },
          { question: 'A consumer needs to share data with you, but they\'re on a different cloud provider (your org is AWS, they\'re Azure). How does cross-cloud sharing work?', answer: 'Cross-cloud/cross-region sharing uses Snowflake\'s Global Data Sharing infrastructure (also called Auto-Fulfillment or Listings). For direct shares, both accounts must be in the same region on the same cloud — you cannot directly share AWS us-east-1 → Azure West Europe. For listings (Marketplace/Exchange), Snowflake handles replication automatically: the provider publishes a listing, and Snowflake replicates the data to the consumer\'s region/cloud. The provider pays replication storage and transfer costs. Alternative: use database replication (CREATE REPLICATION GROUP) to replicate to a secondary account in the consumer\'s region, then share from there. This gives more control over replication frequency and costs.' },
          { question: 'How do you implement row-level security on shared data so different consumers see different rows?', answer: 'Use secure views with CURRENT_ACCOUNT() or a mapping table. Pattern: (1) Create a mapping table: CREATE TABLE share_access_control (account_locator VARCHAR, allowed_region VARCHAR). (2) Create a secure view: CREATE SECURE VIEW shared_sales AS SELECT * FROM sales WHERE region IN (SELECT allowed_region FROM share_access_control WHERE account_locator = CURRENT_ACCOUNT()). (3) Share the secure view (not the base table). Each consumer\'s queries automatically filter to their allowed rows based on their account locator. Important: the view MUST be SECURE — regular views expose their definition in GET_DDL(), which would reveal the base table and filtering logic to consumers.' },
          { question: 'What is a reader account and when would you create one?', answer: 'A reader account is a Snowflake account created and managed by the provider, intended for consumers who don\'t have their own Snowflake account. The provider pays for the reader account\'s compute (warehouses), storage (minimal — only metadata), and credits. Use cases: (1) sharing data with non-Snowflake customers (they get a limited Snowflake UI). (2) Providing read-only data access to external analysts or regulators. (3) Paid data products where you want to control the compute environment. Limitations: reader accounts cannot create their own databases, shares, or load data — they\'re strictly read-only consumers of your shared data. For cost control, set resource monitors on reader account warehouses.' },
        ],
      },
      {
        title: 'Data Clean Rooms & Advanced Patterns',
        type: 'qna',
        items: [
          { question: 'What is a Snowflake Data Clean Room and how does it differ from regular data sharing?', answer: 'A Data Clean Room enables two or more parties to run joint analyses on combined data without either party seeing the other\'s raw records. Built on top of secure data sharing + secure UDFs + row access policies. The flow: Party A shares a secure view with aggregation-only policies. Party B runs approved queries (via stored procedures) that join both datasets and return only aggregate results (e.g., "overlap of your customers with mine is 15%"). Neither party can run SELECT * on the other\'s data — the secure UDFs enforce that only approved computations return results. Use cases: advertising measurement (match ad impressions with conversions), healthcare research (combine patient cohorts without sharing PII), financial risk assessment across institutions.' },
          { question: 'How do you monetize data through Snowflake Marketplace? Walk through the process.', answer: 'Steps: (1) Prepare data: create tables/views with clean schemas and documentation. (2) Create a listing: in the Marketplace provider UI, define listing title, description, sample queries, and pricing (free, paid per-query, or paid subscription). (3) Set access: choose public (anyone) or request-based (you approve each consumer). (4) For paid listings: set up a Stripe account for payment processing, define pricing tiers, and configure usage tracking. (5) Auto-fulfillment: enable replication to multiple regions/clouds for global availability. Snowflake handles cross-region data movement. (6) Monitor usage via LISTING_ACCESS_HISTORY and LISTING_TELEMETRY. Revenue split: Snowflake takes a percentage of paid listing revenue. Most providers start with free listings for market visibility, then add paid premium tiers.' },
        ],
      },
      {
        title: 'Expert Sharing Tips',
        type: 'callout',
        items: [
          { variant: 'warning', title: 'Never Share Base Tables Directly', body: 'Always share secure views, never raw tables. Secure views let you: (1) filter rows per consumer (row-level security), (2) mask sensitive columns, (3) limit which columns are visible, (4) change underlying table structure without breaking consumers. If you share a raw table, you lose all control over what consumers see.' },
          { variant: 'tip', title: 'Use CURRENT_ACCOUNT() for Multi-Tenant Shares', body: 'Build one share with a secure view that uses CURRENT_ACCOUNT() to filter data per consumer. This scales to hundreds of consumers without creating separate shares for each. Store the account→data mapping in a control table you manage.' },
          { variant: 'info', title: 'Share Costs Are Asymmetric', body: 'The provider pays for storage and replication. The consumer pays for compute (queries). For cross-region listings, the provider also pays data transfer costs. Factor this into pricing for paid listings — cross-region consumers cost you more to serve.' },
        ],
      },
    ],
    faqs: [
      { question: 'Can I share data between Snowflake and non-Snowflake systems?', answer: 'Not directly via Secure Data Sharing — that\'s Snowflake-to-Snowflake only. For non-Snowflake consumers: (1) Create a reader account (gives them Snowflake access). (2) Use Snowflake\'s external functions to push data to external APIs. (3) Use COPY INTO to export data to a stage (S3/GCS/Azure) that the consumer can access. (4) Use Iceberg tables for open format sharing readable by Spark, Trino, etc.' },
      { question: 'Is shared data visible in the consumer\'s query history?', answer: 'Yes — the consumer sees queries on shared objects in their QUERY_HISTORY. The provider can see that data was accessed via LISTING_TELEMETRY (for marketplace) or ACCESS_HISTORY (for direct shares, Enterprise edition). The provider cannot see the consumer\'s full query text — only that their shared objects were accessed, with row counts and timestamps.' },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'snowflake-governance-interview', 'snowflake-iceberg-tables-interview'],
    relatedArticles: ['/articles/snowflake-interview-questions-answers-2026'],
  },

  // ────────────────────────────────────────────
  // 15. Snowflake Iceberg Tables Interview
  // ────────────────────────────────────────────
  {
    slug: 'snowflake-iceberg-tables-interview',
    title: 'Snowflake Iceberg Tables — Expert Interview Questions',
    shortDescription: 'Expert interview questions on Apache Iceberg tables in Snowflake, external volumes, catalog integration, open table formats, and interoperability with Spark/Trino.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-04-09',
    intro: "Snowflake **Iceberg Tables** let you use Snowflake's compute and governance on top of Apache Iceberg tables stored in your own S3 / ADLS / GCS. Two flavors: **Snowflake-managed Iceberg** (Snowflake writes the metadata, you own the storage) and **externally-managed Iceberg** (another engine — Glue, Unity Catalog, REST catalog — writes the metadata, Snowflake reads).\n\nThis is the open-table-format bridge: your data sits in Iceberg format in object storage, accessible from Snowflake, Spark, Trino, Flink, Databricks — whichever engine fits the workload. Snowflake's pitch: get Iceberg interoperability without giving up Snowflake's query performance, security model, and time-travel ergonomics.\n\n### The questions interviewers actually ask\n\n**The definitional question**: \"what's an Iceberg Table and how does it differ from a regular Snowflake table?\" Answer: a regular Snowflake table stores data in Snowflake-proprietary micro-partition format in Snowflake-managed storage. An Iceberg Table stores data in Apache Iceberg format (Parquet + Iceberg metadata JSON/Avro) in your external object storage. Snowflake reads and (for managed Iceberg) writes Iceberg-compliant data, so other engines can also read it.\n\n**The tradeoff question**: \"when would you pick Iceberg Tables over regular tables?\" Answer: pick Iceberg when (1) multiple engines need to query the same data (Snowflake + Databricks + Trino), (2) you want to own the storage and bring Snowflake compute to it, (3) you're already invested in a data lake and want Snowflake's SQL+governance on top. Pick regular tables when Snowflake is the primary engine — they're faster, cheaper, and have more features.\n\n**The governance question**: \"how do masking policies, row access policies, and tags work with Iceberg Tables?\" Answer: all three work on managed-Iceberg Tables the same as regular tables. On externally-managed Iceberg, Snowflake enforces policies at query time, but another engine querying the same Iceberg files has its own security model and won't inherit Snowflake's policies — plan accordingly.",
    whenToUse: {
      use: [
        "You're interviewing for a Snowflake + lakehouse role",
        "You're architecting a multi-engine data platform (Snowflake + Spark + Trino)",
        "You're evaluating Snowflake-managed vs externally-managed Iceberg",
        "You're prepping SnowPro Advanced with the Iceberg module",
        "You're migrating from a legacy data lake to an open table format"
      ],
      avoid: [
        "You need Iceberg fundamentals — see the Apache Iceberg glossary entry first",
        "You need non-Snowflake Iceberg operations — use Spark/Trino docs",
        "You need hands-on examples — see Snowflake Quickstarts",
        "You want a regular-vs-Iceberg decision framework — this is interview-focused"
      ]
    },
    sections: [
      {
        title: 'Iceberg Fundamentals in Snowflake',
        type: 'qna',
        items: [
          { question: 'What are Snowflake-managed Iceberg tables and how do they differ from externally managed Iceberg tables?', answer: 'Snowflake-managed Iceberg tables: Snowflake controls the Iceberg catalog, writes Parquet data files and Iceberg metadata to your external volume (S3/GCS/Azure). You get full DML (INSERT, UPDATE, DELETE, MERGE) and Snowflake-native features (Time Travel, cloning, streams). External engines (Spark, Trino) can read the data via the Iceberg REST catalog. Externally managed Iceberg tables: an external engine (Spark, AWS Glue) manages the catalog and data. Snowflake registers the table as read-only and queries it via the external catalog. You get read access but no DML, no Time Travel, no clustering. Choose Snowflake-managed when Snowflake is the primary compute; externally managed when Spark/Glue owns the pipeline.' },
          { question: 'Explain the external volume concept. Why is it required for Iceberg tables?', answer: 'An external volume is a Snowflake object that references a cloud storage location (S3 bucket, GCS bucket, ADLS container) with appropriate IAM trust relationships. Iceberg tables store data as open-format Parquet files + Iceberg metadata JSON on this external storage — unlike native Snowflake tables which store data in Snowflake\'s managed internal storage. The external volume is required because the entire point of Iceberg is open format interoperability: the data files must be accessible to non-Snowflake engines. Setup: CREATE EXTERNAL VOLUME my_vol STORAGE_LOCATIONS = (STORAGE_BASE_URL = \'s3://my-bucket/iceberg/\', STORAGE_PROVIDER = \'S3\', STORAGE_AWS_ROLE_ARN = \'arn:aws:iam::...:role/...\').' },
          { question: 'What Snowflake features work with Iceberg tables and which don\'t?', answer: 'Works: INSERT/UPDATE/DELETE/MERGE, COPY INTO, Snowpipe, Time Travel (Snowflake-managed only), cloning, streams, tasks, Dynamic Tables reading from Iceberg, RBAC, masking policies, row access policies. Does NOT work: clustering (CLUSTER BY — Iceberg uses its own sort order), Search Optimization, materialized views on Iceberg, Snowflake-to-Snowflake sharing of Iceberg tables (must share via external catalog). Performance note: Iceberg tables are typically 10-20% slower than native Snowflake tables for queries due to Parquet scan overhead vs Snowflake\'s proprietary format. The tradeoff is interoperability.' },
          { question: 'How does schema evolution work with Iceberg tables in Snowflake?', answer: 'Iceberg supports rich schema evolution: ADD COLUMN, DROP COLUMN, RENAME COLUMN, and type widening (int → long, float → double) without rewriting data files. In Snowflake: ALTER ICEBERG TABLE ADD COLUMN works and is metadata-only (instant). For externally managed tables, schema changes made by Spark/Glue are automatically detected on the next catalog refresh in Snowflake. Critical: Iceberg handles schema evolution at the metadata level — old data files retain their original schema, and the engine maps columns by field IDs (not names). This means RENAME COLUMN is safe (unlike Parquet without Iceberg, where renames break column mapping).' },
          { question: 'You\'re migrating a 10TB native Snowflake table to Iceberg format. Walk through the process and considerations.', answer: 'Process: (1) Create external volume pointing to S3/GCS. (2) CREATE ICEBERG TABLE new_table ... CATALOG = \'SNOWFLAKE\' EXTERNAL_VOLUME = \'my_vol\' BASE_LOCATION = \'db/table/\' AS SELECT * FROM native_table. (3) Validate row counts and checksums. (4) Update downstream consumers to reference the new table. (5) Set up streams/tasks or Dynamic Tables on the Iceberg table. Considerations: (1) 10TB CTAS will consume significant warehouse credits — use a LARGE+ warehouse. (2) Iceberg tables use more storage than native tables (Parquet is less compressed than Snowflake\'s format — expect ~30-50% more). (3) Time Travel retention starts fresh on the Iceberg table. (4) Test query performance — expect 10-20% slower queries. (5) If the table has CLUSTER BY, plan an Iceberg sort order to replace it. (6) If other engines need to read it, set up the Iceberg REST catalog endpoint.' },
        ],
      },
      {
        title: 'Interoperability & Catalog Integration',
        type: 'qna',
        items: [
          { question: 'How does the Snowflake Open Catalog (Polaris) fit into the Iceberg ecosystem?', answer: 'Polaris (now Apache project — previously Snowflake Open Catalog) is an open-source REST catalog implementation for Apache Iceberg. It provides a centralized catalog that multiple engines (Snowflake, Spark, Trino, Flink) can use to discover and manage Iceberg tables. With Polaris: (1) Snowflake registers as a catalog consumer/manager. (2) Spark jobs can read/write Iceberg tables that Snowflake also accesses. (3) Schema, partitioning, and snapshot metadata are shared across engines. Without Polaris: you need a Glue catalog, Hive Metastore, or Nessie catalog — each with different levels of Snowflake integration. Polaris simplifies multi-engine architectures by providing a single source of truth for table metadata.' },
          { question: 'Can you use Iceberg tables with Snowflake streams and Dynamic Tables?', answer: 'Streams: Yes, you can create streams on Snowflake-managed Iceberg tables. They work identically to streams on native tables — tracking changes via Snowflake\'s internal change tracking, not Iceberg\'s snapshot log. For externally managed Iceberg tables: streams are NOT supported (Snowflake can\'t track external changes). Dynamic Tables: Yes, a Dynamic Table can read FROM an Iceberg table as a source. The DT itself is a native Snowflake object (not Iceberg). You can also create a Dynamic Table AS an Iceberg table by specifying ICEBERG in the DDL — giving you both automatic refresh and open format output.' },
        ],
      },
      {
        title: 'Expert Iceberg Tips',
        type: 'callout',
        items: [
          { variant: 'tip', title: 'Use Iceberg Only When You Need Interoperability', body: 'If all your compute is on Snowflake, native tables are faster, cheaper, and have more features. Use Iceberg when: (1) Spark/Trino/Flink also reads the data, (2) you need to avoid vendor lock-in, (3) data governance requires open-format storage. Don\'t migrate to Iceberg "just because" — the 10-20% performance hit is real.' },
          { variant: 'warning', title: 'Storage Costs Are Higher', body: 'Iceberg tables store data as Parquet files on your cloud storage (you pay directly) plus Iceberg metadata files. This is typically 30-50% more storage than native Snowflake tables (Snowflake\'s proprietary format is more compressed). Factor this into cost comparisons.' },
          { variant: 'info', title: 'Iceberg + Data Sharing', body: 'You cannot share Iceberg tables via Snowflake Secure Data Sharing. For cross-organization sharing of Iceberg tables, share the external volume (S3 bucket) and catalog access directly. Or: materialize a native Snowflake view of the Iceberg table and share that.' },
        ],
      },
    ],
    faqs: [
      { question: 'Should I use Iceberg tables or native Snowflake tables for a new project?', answer: 'Default to native Snowflake tables unless you have a specific interoperability requirement. Native tables are faster, cheaper, and have full feature support. Use Iceberg if: multiple engines (Spark, Trino) need to access the same data, you\'re building a lakehouse architecture, or organizational policy requires open formats.' },
      { question: 'What is the Iceberg REST catalog and do I need it?', answer: 'The Iceberg REST catalog is an API specification for discovering and managing Iceberg tables across engines. Snowflake can serve as a REST catalog endpoint, allowing Spark to discover tables that Snowflake manages. You need it when: non-Snowflake engines need to read your Snowflake-managed Iceberg tables. If only Snowflake accesses the data, you don\'t need it.' },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'snowflake-data-sharing-interview', 'snowflake-performance-deep-dive-interview'],
    relatedArticles: ['/articles/snowflake-interview-questions-answers-2026'],
  },
  {
    slug: 'snowflake-cortex-ai-interview',
    title: 'Snowflake Cortex AI & ML — Expert Interview Questions',
    shortDescription: 'Expert questions on Cortex LLM functions, ML functions, embeddings, fine-tuning, and AI apps in Snowflake.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-04-27',
    intro: "**Cortex AI** is Snowflake's LLM + ML-in-the-warehouse umbrella: **Cortex LLM Functions** (COMPLETE, EXTRACT_ANSWER, SUMMARIZE, SENTIMENT, TRANSLATE, EMBED_TEXT_* over Llama/Mistral/Snowflake Arctic/Anthropic/OpenAI/Cohere), **Cortex Search** (hybrid vector + keyword retrieval), **Cortex Analyst** (text-to-SQL over semantic views), **Document AI** (LLM-powered PDF/form extraction), and **Cortex Agents** (multi-tool agentic workflows). All billed via credit consumption, no GPU infra to manage.\n\nInterviewers at data teams adopting Cortex ask: how does it compare to OpenAI API + vector DB? What's the latency? What's the cost model? Can it handle PII safely? How do you evaluate output quality?\n\n### The questions that come up in 2026 interviews\n\n**\"What's the difference between Cortex COMPLETE, Cortex Search, and Cortex Analyst?\"** COMPLETE is raw LLM inference — you give a prompt, you get a completion. Search is RAG retrieval — you give a query, you get the top-K matching chunks from an indexed corpus (vector + keyword hybrid). Analyst is text-to-SQL — you give a business question, a semantic view + instructions, and it generates SQL, runs it, and returns a result + narrative.\n\n**\"How does Cortex handle data privacy?\"** Answer: inference happens inside Snowflake's security boundary (same VPC, same governance, same RBAC). No data leaves Snowflake; the underlying model weights are hosted by Snowflake (or via cross-region if you need Anthropic/OpenAI frontier models, via a privacy-preserving architecture). Your masking policies and row access policies apply before the data hits the model.\n\n**\"How would you build a RAG chatbot over your company wiki inside Snowflake?\"** Answer: (1) parse docs with `PARSE_DOCUMENT` or `ai_parse_document`, (2) chunk + embed with `EMBED_TEXT_768` or `EMBED_TEXT_1024`, (3) store in a VECTOR column, (4) create a **Cortex Search Service** on the table, (5) at query time, call the search service, inject results into a COMPLETE prompt, return the response. All without leaving Snowflake.",
    whenToUse: {
      use: [
        "You're interviewing at a company using or adopting Cortex AI",
        "You're evaluating Cortex vs OpenAI + pinecone/weaviate",
        "You're building LLM features on Snowflake and need conceptual grounding",
        "You're prepping for SnowPro AI or Data Science specialty cert",
        "You want to understand when Cortex makes sense vs cloud LLM APIs"
      ],
      avoid: [
        "You need ML fundamentals — Cortex assumes LLM basics",
        "You need cloud LLM API details — this is Snowflake-specific",
        "You need agent framework comparisons (LangChain, LlamaIndex) — different ecosystem",
        "You need hands-on labs — see Cortex Quickstarts"
      ]
    },
    sections: [
      {
        title: 'Key Facts for Cortex AI Interviews',
        type: 'tips',
        items: [
          'COMPLETE, SUMMARIZE, TRANSLATE, SENTIMENT, EXTRACT_ANSWER — the five core Cortex LLM functions.',
          'Core governance argument: data never leaves Snowflake, unlike calls to external OpenAI or Anthropic APIs.',
          'EMBED_TEXT_768 creates vectors; VECTOR_COSINE_SIMILARITY retrieves top-K — full RAG pipeline in pure SQL.',
          'Billing is per-token in Snowflake credits; monitor via METERING_DAILY_HISTORY.',
          'Cortex Search Service handles chunking + embedding + index refresh automatically for production RAG.',
          'ML functions (FORECAST, ANOMALY_DETECTION, CLASSIFICATION) are no-code AutoML — no model deployment needed.',
          'Fine-tuning trains on your labeled JSONL data in a stage and deploys a private model endpoint in your account.',
        ],
      },
      {
        title: 'Cortex LLM Functions',
        type: 'qna',
        items: [
          {
            question: 'What are Cortex LLM functions and how do they differ from external LLM APIs?',
            answer: 'Cortex functions (COMPLETE, SUMMARIZE, TRANSLATE, SENTIMENT) run Llama and Mistral models inside Snowflake. Data never leaves the account, they are called via SQL, billed per-token as credits, governed by existing RBAC and masking policies, and GPU scaling is fully managed. Key trade-off: no GPT-4 class model. For enterprise interviews, lead with governance — data residency outweighs model variety on most regulated workloads.',
          },
          {
            question: 'How do you pass temperature, token limits, and system prompts to COMPLETE?',
            answer: 'Simple form: COMPLETE(model, prompt). Advanced form: pass an options object — { messages: [{role: "system", content: "..."}, {role: "user", content: "..."}], temperature: 0.2, max_tokens: 512 }. Batch processing: SELECT COMPLETE(model, input_col) FROM table runs inference on every row. Always test on LIMIT 100 first — cost scales linearly with row count.',
          },
          {
            question: 'How do you build a RAG pipeline entirely inside Snowflake?',
            answer: 'Step 1: chunk documents and embed with EMBED_TEXT_768, store chunks in a table with a VECTOR(FLOAT, 768) column. Step 2: for each query, embed the question and retrieve top-K via VECTOR_COSINE_SIMILARITY. Step 3: pass retrieved chunks and the question to COMPLETE. For production, prefer Cortex Search Service — it manages chunking, embedding, and index maintenance automatically.',
          },
          {
            question: 'What embedding models are available and how do you choose one?',
            answer: 'e5-base-v2: general purpose, lower latency. multilingual-e5-large: 100+ language coverage. snowflake-arctic-embed: highest English retrieval quality. Choose by language requirements, retrieval quality vs latency budget, and storage (768-dim vs 1024-dim). Store vectors in a VECTOR(FLOAT, 768) or VECTOR(FLOAT, 1024) column type.',
          },
          {
            question: 'How do you control Cortex LLM costs in production?',
            answer: 'Use the smallest model that meets the quality bar. Set max_tokens in COMPLETE options. Pre-filter rows before calling Cortex so you only process records that need inference. Cache outputs in a table keyed on input hash to avoid re-processing duplicates. Set resource monitors. Test on LIMIT 100 before full-table runs. Monitor METERING_DAILY_HISTORY for weekly spend trends.',
          },
        ],
      },
      {
        title: 'ML Functions, Fine-Tuning, and Cortex Analyst',
        type: 'qna',
        items: [
          {
            question: 'When do you use Cortex ML functions vs Cortex LLM functions?',
            answer: 'ML functions (FORECAST, ANOMALY_DETECTION, CLASSIFICATION, TOP_INSIGHTS): structured tabular data, predictive analytics, no prompts — Snowflake trains the model from your table. LLM functions: unstructured text — summarization, classification, generation, Q&A. Rule: tabular data with a clear target variable → ML functions. Free-form text to understand or generate → LLM functions.',
          },
          {
            question: 'How does Cortex Fine-Tuning work and when is it justified?',
            answer: 'Provide labeled instruction-response pairs in JSONL format in a stage. Call FINETUNE(base_model, training_data_url). Snowflake fine-tunes the model and deploys a private endpoint in your account. Justified when: base model quality is insufficient, you have 100+ high-quality examples, domain-specific style is critical. Not worth it for general summarization, translation, or standard NLP tasks.',
          },
          {
            question: 'What is Cortex Analyst and how does it differ from Cortex Search?',
            answer: 'Cortex Analyst: text-to-SQL for structured data. Backed by a semantic YAML model describing tables, measures, and dimensions. User asks in natural language, Analyst generates and executes SQL. Cortex Search: semantic document retrieval for unstructured text — indexes content, returns relevant chunks. Use Analyst for BI Q&A over structured tables. Use Search for document retrieval. Combine both for hybrid assistants.',
          },
          {
            question: 'How do you evaluate LLM output quality at scale?',
            answer: 'LLM-as-judge: run COMPLETE with a scoring prompt to rate each output row on relevance, faithfulness, completeness. Labeled eval set: compare against ground-truth answers using string or semantic similarity. For RAG: measure retrieval recall (did top-K include the answer?) and generation faithfulness (did the answer stay grounded in the context?). Store evaluation results in a table to track quality trends over time.',
          },
        ],
      },
      {
        title: 'Cortex AI Production Readiness Checklist',
        type: 'checklist',
        items: [
          'Benchmark multiple Cortex models before choosing — smallest that meets quality bar wins',
          'Pre-filter input data to avoid billing for rows that do not need inference',
          'Cache LLM outputs in a results table keyed on input hash to prevent re-processing',
          'Set resource monitors on warehouses used for Cortex inference workloads',
          'Test all prompts on LIMIT 100 before running on full production tables',
          'Grant SNOWFLAKE.CORTEX_USER role only to roles that require LLM access',
          'Review METERING_DAILY_HISTORY for Cortex token spend weekly',
          'Use Cortex Search Service for production RAG instead of manual VECTOR_COSINE_SIMILARITY',
          'Validate fine-tuned models on a held-out test set before promoting to production',
          'Version-control all prompt templates for reproducibility and rollback capability',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can Cortex replace OpenAI for enterprise AI workloads?',
        answer: 'For governance-critical workloads — PII, regulated industries, financial data — Cortex is the strong choice because data never leaves Snowflake. Model quality is competitive for most tasks; GPT-4 class models are not available. The interview answer: use Cortex when data residency and governance are top priorities, external APIs when frontier model quality is non-negotiable, and route by data sensitivity when both are needed.',
      },
      {
        question: 'What is the difference between Cortex LLM functions and Snowpark ML?',
        answer: 'Cortex LLM functions are SQL-callable, fully managed, no deployment steps. Snowpark ML is for custom models — bring your own sklearn, XGBoost, or PyTorch model, register in the Model Registry, and serve custom inference. Use Cortex for out-of-the-box NLP and AutoML. Use Snowpark ML for custom models, specific preprocessing pipelines, or frameworks not supported natively by Cortex.',
      },
      {
        question: 'How do you implement semantic search over millions of documents in Snowflake?',
        answer: 'Production: use Cortex Search Service — it handles chunking, embedding, index maintenance, and retrieval automatically. For custom builds: chunk documents, call EMBED_TEXT_768, store in VECTOR column, query with VECTOR_COSINE_SIMILARITY. At millions of documents, Cortex Search is significantly more cost-effective and performant than managing the vector pipeline manually.',
      },
      {
        question: 'What security and governance controls apply to Cortex AI calls?',
        answer: 'Access is controlled by the SNOWFLAKE.CORTEX_USER role. Existing masking and row access policies apply — the LLM sees only what the calling role is permitted to see. Network policies cover Cortex endpoints. All Cortex calls appear in QUERY_HISTORY for audit. Fine-tuning data stays within your Snowflake account and is never used to train Snowflake base models.',
      },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'snowflake-performance-deep-dive-interview', 'snowflake-stored-procedures-interview'],
    relatedArticles: ['/articles/snowflake-interview-questions-answers-2026'],
  },
  {
    slug: 'snowflake-snowpipe-streaming-interview',
    title: 'Snowpipe Streaming & Kafka — Expert Interview Questions',
    shortDescription: 'Expert questions on Snowpipe Streaming, Kafka connector, classic Snowpipe, channels, and real-time ingestion patterns.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-04-27',
    intro: "**Snowpipe Streaming** (GA in 2023, heavily evolving through 2026) is Snowflake's **row-set-at-a-time ingestion API** — a lower-latency, lower-cost alternative to classic file-based Snowpipe. Where classic Snowpipe watches a stage for files and triggers a COPY INTO, Snowpipe Streaming opens a persistent channel, accepts rows (or row-sets) over HTTP/2, and commits them to the target table typically in under a second.\n\nThe **Snowflake Connector for Kafka with Snowpipe Streaming** is the most common production pattern: Kafka → Snowpipe Streaming channel → Snowflake table, exactly-once, per-second visibility. No S3 hop, no file-size tuning, no trigger latency.\n\n### What interviewers probe\n\n**\"How does Snowpipe Streaming differ from classic Snowpipe?\"** Classic Snowpipe: files land in a stage (S3/GCS/Azure), event notification triggers COPY INTO, data visible in 30-60s typical. Snowpipe Streaming: client opens a streaming channel via Java/Snowpark SDK, appends rows directly, commits in ~1s. Streaming is cheaper per-row at high throughput and much lower latency, but requires a persistent client (vs. files-in-a-bucket).\n\n**\"How does exactly-once work?\"** Each channel maintains an offset token (client-provided). On reconnect after failure, the client provides its last-known offset; Snowflake deduplicates against its own commit history. Combined with Kafka partition offset tracking, this yields true exactly-once Kafka → Snowflake.\n\n**\"When should I NOT use Snowpipe Streaming?\"** If you're ingesting files anyway (nightly CSV dumps, batch extracts), classic Snowpipe or COPY INTO is simpler. If your throughput is <100 rows/s, the channel overhead may not be worth it. If you need transformations during ingest, land raw with Streaming, then use Streams+Tasks or Dynamic Tables for the transform.",
    whenToUse: {
      use: [
        "You're interviewing for streaming ingestion roles involving Snowflake",
        "You're architecting Kafka → Snowflake pipelines and need to pick the right connector",
        "You're comparing Snowpipe Streaming vs classic Snowpipe vs Openflow",
        "You're prepping SnowPro Advanced with the streaming/ingestion module",
        "You're debugging latency or cost issues on your ingestion path"
      ],
      avoid: [
        "You need classic Snowpipe (file-based) how-to — see Snowpipe docs",
        "You need Kafka fundamentals — learn Kafka separately",
        "You need Openflow / NiFi patterns — see the Openflow skill",
        "You need hands-on setup — see Snowpipe Streaming Quickstart"
      ]
    },
    sections: [
      {
        title: 'Key Facts for Streaming Ingestion Interviews',
        type: 'tips',
        items: [
          'Classic Snowpipe: file-based, SQS notification, COPY INTO, 30–120s latency. Streaming: row-based SDK, 1–10s latency.',
          'Snowpipe Streaming uses the Java Ingest SDK; channels provide ordered, exactly-once delivery per partition.',
          'Kafka Connector Streaming mode (SNOWPIPE_STREAMING) maps each Kafka partition to one channel.',
          'Exactly-once semantics: insertRows(batch, offsetToken) is atomic; on recovery call getLatestCommittedOffsetToken().',
          'Streaming rows land in a temporary micro-partition buffer; final consolidation adds a few seconds.',
          'For 50K events/sec, plan for tasks.max ≈ 1 per 10K eps with Kafka Connector Streaming.',
          'Schema evolution: set schemaEvolutionMode=COLUMN_NULLABLE to auto-add nullable columns from Kafka records.',
        ],
      },
      {
        title: 'Streaming Architecture',
        type: 'qna',
        items: [
          {
            question: 'What is the difference between classic Snowpipe and Snowpipe Streaming?',
            answer: 'Classic Snowpipe: file-based. Files land in a stage, SQS/SNS notification triggers a COPY INTO, latency 30–120s, best for large batches. Snowpipe Streaming: row-based Java Ingest SDK, insertRows() pushes data directly, latency 1–10s, no files or stages, billed per row not per file. Streaming eliminates the small-file performance penalty for high-frequency, low-volume payloads.',
          },
          {
            question: 'How does the Kafka Connector work in Streaming mode?',
            answer: 'Set ingestion.method=SNOWPIPE_STREAMING in the connector config. Each Kafka partition maps to one Snowflake channel for ordered, in-sequence delivery. The connector buffers records, calls insertRows() with an offsetToken per batch. If the connector restarts, it calls getLatestCommittedOffsetToken() to resume from the correct offset, achieving exactly-once semantics.',
          },
          {
            question: 'How does exactly-once delivery work in Snowpipe Streaming?',
            answer: 'The channel tracks offsets atomically with data. insertRows(rows, offsetToken) stores the rows and the offset in one atomic operation. On crash/restart: call getLatestCommittedOffsetToken() to retrieve the last committed offset, then resume producing from offset + 1. A crash before the commit results in at-most-once — handle this with idempotent downstream processing or deduplication.',
          },
          {
            question: 'How would you design an ingestion pipeline for 50K events/sec from Kafka?',
            answer: '50K eps at ~1KB = 50MB/s. Use Kafka Connect Streaming mode with tasks.max=6 (roughly 10K eps per task). Configure flush.time=10s and count.records=10000 for batching. CLUSTER BY ingestion timestamp on the target table. Monitor CLIENT_HISTORY for lag. Downstream consumption: Dynamic Tables for latency-tolerant transforms, streams + tasks for sub-minute downstream processing.',
          },
          {
            question: 'When should you choose Streaming vs classic Snowpipe vs COPY INTO?',
            answer: 'Streaming: sub-30s latency requirement, continuous row-level arrival, small payloads (IoT, clickstream). Classic Snowpipe: file-based arrival (S3/GCS/Azure), large batches, 1–3 min latency acceptable. COPY INTO: one-time bulk loads and backfills, full control over copy options. Streaming avoids the small-file consolidation cost that hurts classic Snowpipe at high frequency.',
          },
        ],
      },
      {
        title: 'Advanced Patterns and Operations',
        type: 'qna',
        items: [
          {
            question: 'How do you handle schema evolution with the Kafka Streaming connector?',
            answer: 'Set schemaEvolutionMode=COLUMN_NULLABLE in the connector config. When a new field arrives in the Kafka record, the connector automatically issues an ALTER TABLE to add the column as NULLABLE. The column backfills with NULL for prior rows. For breaking changes (column type change, column removal), handle outside the connector via a migration strategy.',
          },
          {
            question: 'How do you monitor and troubleshoot Snowpipe Streaming lag?',
            answer: 'Check SNOWFLAKE.ACCOUNT_USAGE.PIPE_USAGE_HISTORY for classic Snowpipe. For Streaming: SNOWFLAKE.ACCOUNT_USAGE.TASK_HISTORY if using downstream tasks, and client-side metrics via the SDK telemetry. Kafka-side: monitor consumer_lag via Kafka Connect JMX metrics. Lag causes: under-provisioned tasks.max, network throttling, warehouse contention on downstream transforms.',
          },
          {
            question: 'What are channels in Snowpipe Streaming and how do they affect ordering?',
            answer: 'A channel is a named, ordered sequence of rows bound to a single table. Rows within a channel are guaranteed to be delivered in insertion order. Channels are not ordered relative to each other. For Kafka: each partition maps to one channel, preserving Kafka partition ordering. Multiple channels on the same table = parallel ingestion with no cross-channel order guarantee. Design: if end-to-end ordering is required, use a single partition + channel.',
          },
          {
            question: 'How does Snowpipe Streaming billing differ from classic Snowpipe?',
            answer: 'Classic Snowpipe: billed on file ingestion — per-file overhead + compute for COPY INTO. Snowpipe Streaming: billed per row (or per credit for the streaming serverless compute). Streaming is more cost-effective for: frequent small payloads, high-frequency low-volume data. Classic Snowpipe wins for: large batch files, bulk historical loads. Compare both models for your event volume and size distribution.',
          },
        ],
      },
      {
        title: 'Streaming Ingestion Interview Prep Checklist',
        type: 'checklist',
        items: [
          'Know the latency difference: Classic Snowpipe (30–120s) vs Streaming (1–10s)',
          'Understand channel-based exactly-once: insertRows with offsetToken + resume via getLatestCommittedOffsetToken',
          'Be able to size tasks.max for a given events/sec throughput',
          'Know how schemaEvolutionMode=COLUMN_NULLABLE handles new Kafka record fields',
          'Understand billing model differences between Classic Snowpipe and Streaming',
          'Know how to monitor lag: PIPE_USAGE_HISTORY, Kafka JMX consumer_lag metrics',
          'Be able to explain when to use COPY INTO vs Snowpipe vs Streaming with clear criteria',
          'Know how Dynamic Tables and streams+tasks are used for downstream consumption',
          'Understand the multi-channel parallelism model and its ordering implications',
          'Review CLIENT_HISTORY for Snowpipe Streaming operations audit',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can Snowpipe Streaming guarantee exactly-once delivery end to end?',
        answer: 'Snowpipe Streaming guarantees exactly-once at the ingestion layer via channel offset tracking. End-to-end exactly-once also requires idempotent downstream consumers — if a task or Dynamic Table processes a row twice due to a retry, the downstream result must be the same. For true end-to-end exactly-once, combine channel offsets with a deduplication key in the target table.',
      },
      {
        question: 'What happens to in-flight streaming data if Snowflake has an outage?',
        answer: 'In-flight rows not yet committed are held in the Snowpipe Streaming buffer. On recovery, the SDK resumes from the last committed offset. For Kafka Connector, the connector restarts and calls getLatestCommittedOffsetToken() to determine the resume point. Kafka itself retains unconsumed messages, so no data is lost as long as Kafka retention covers the outage window.',
      },
      {
        question: 'When should you use Snowpipe Streaming vs Kafka Direct Ingest vs Spark Streaming?',
        answer: 'Snowpipe Streaming: best when Snowflake is the primary destination, low latency needed, and you want minimal infrastructure. Kafka Direct Ingest (Kafka Connector Streaming): best when Kafka is already your event bus and you need fan-out to multiple consumers. Spark Streaming: best when you need complex event processing, aggregations, or enrichment before landing data in Snowflake. Cost and operational complexity increase in the same order.',
      },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'snowflake-external-integrations-interview', 'snowflake-performance-deep-dive-interview'],
    relatedArticles: ['/articles/snowflake-interview-questions-answers-2026'],
  },
  {
    slug: 'snowflake-governance-interview',
    title: 'Snowflake Governance & Masking — Expert Interview Questions',
    shortDescription: 'Expert questions on dynamic data masking, row access policies, tag-based governance, ACCESS_HISTORY, and data protection at scale.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-04-27',
    intro: "Snowflake governance is the surface area that senior data engineers and platform architects get grilled on: **RBAC hierarchy design**, **masking policies**, **row access policies**, **tag-based masking**, **object tags**, **data classification**, **network policies**, **Trust Center**, **Access History**, **Access Tokens / PATs**, and the **Horizon Catalog** for cross-product governance.\n\nExpect interviewers at regulated industries (finance, healthcare, gov) to probe deeply: can you design a role hierarchy that enforces least privilege? Do you understand the difference between masking via role vs masking via tag? Can you audit all SELECT access on a sensitive table?\n\n### What interviewers probe\n\n**Role design**: \"design an RBAC hierarchy for a 500-person company with finance/marketing/product data\". Good answer uses the three-layer pattern: (1) **functional roles** (granted privileges on objects — e.g., `FINANCE_ANALYST_RO`, `MARKETING_WRITER`), (2) **access roles** granted to functional roles, (3) **user-assigned roles** (the role a user switches into — typically 1:1 with a job function). Functional roles are composable, access roles hide the grants, user roles map to jobs. This scales.\n\n**Masking vs row access**: \"when would you use a masking policy vs a row access policy?\" Masking = column-level (hide SSN for non-privileged roles). Row access = row-level (analysts only see rows for their region). Combined, they implement fine-grained access control. Both are attached to objects via ALTER TABLE / ALTER VIEW.\n\n**Tag-based masking**: \"what's tag-based masking and when is it better than policy-attached masking?\" Answer: you attach a masking policy to a tag (`PII_TAG`) once, then tag columns as PII across hundreds of tables. One policy definition, many applications. Much better than attaching the same policy to each column manually — critical for classification-driven governance at scale.",
    whenToUse: {
      use: [
        "You're interviewing for platform/governance-heavy Snowflake roles",
        "You're designing an RBAC hierarchy for a new Snowflake account",
        "You're auditing an existing Snowflake setup for governance gaps",
        "You're prepping for SnowPro Advanced: Architect certification",
        "You're working in a regulated industry (HIPAA, PCI, SOX, GDPR)"
      ],
      avoid: [
        "You need basic SQL privileges reference — use the Snowflake SQL cheat sheet",
        "You need setup walkthroughs — see Snowflake governance docs",
        "You need compliance-specific checklists (SOC 2, HIPAA) — consult auditors",
        "You need Trust Center hands-on — see Trust Center skill"
      ]
    },
    sections: [
      {
        title: 'Key Facts for Governance Interviews',
        type: 'tips',
        items: [
          'Masking policy: per-query, role-based SQL transform on column values. Encryption: at-rest, same for all users.',
          'Tag-based masking scales governance: assign a policy to a TAG, not to individual columns.',
          'Row access policies filter ROWS; masking policies transform COLUMN VALUES — both can coexist on the same table.',
          'ACCESS_HISTORY tracks which columns were read, by whom, and when — the primary GDPR/CCPA audit tool.',
          'CURRENT_ROLE() in masking conditions — never use CURRENT_USER() for access control decisions.',
          'Data Classification: SYSTEM$CLASSIFY auto-applies SEMANTIC_CATEGORY and PRIVACY_CATEGORY tags to columns.',
          'One masking policy per column; one row access policy per table (as of current release).',
        ],
      },
      {
        title: 'Masking Policies',
        type: 'qna',
        items: [
          {
            question: 'How do dynamic data masking policies work and how do they differ from encryption?',
            answer: 'Masking: a policy is attached to a column; at query time, a SQL expression transforms the value based on the calling role — CASE WHEN CURRENT_ROLE() IN (\'PII_ADMIN\') THEN val ELSE \'***\' END. Encryption: at-rest AES-256, the same encrypted value stored for all users, decrypted transparently by Snowflake. Masking supports partial masking, hashing, tokenization, and format-preserving output. Snowflake encrypts all data at rest by default — masking adds the query-time access control layer.',
          },
          {
            question: 'How does tag-based masking scale governance across hundreds of tables?',
            answer: 'Instead of assigning a masking policy to each of 2000 PII columns individually, create 3–4 tag-level policies and assign the policy to a TAG (e.g., PII_TAG). Any column tagged as PII_TAG automatically inherits the policy. New PII column? Just add the tag — no policy reassignment needed. Query TAG_REFERENCES to get a full PII column inventory across the account.',
          },
          {
            question: 'An ETL role needs unmasked data but an ad-hoc analyst role needs masking — how do you implement this?',
            answer: 'Option 1 (role-based): CASE WHEN CURRENT_ROLE() IN (\'ETL_ROLE\') THEN val ELSE MASKED_VAL END. Option 2 (warehouse-based): CASE WHEN CURRENT_WAREHOUSE() = \'ETL_WH\' THEN val ELSE MASKED END. Option 3: IS_ROLE_IN_SESSION(\'ETL_ROLE\') for full role hierarchy check. Best practice: use role-based, never CURRENT_USER(). Combine with row access policies if ETL also needs cross-region row access.',
          },
          {
            question: 'What are the limitations and bypass risks of dynamic masking policies?',
            answer: 'Limitations: one policy per column, no JOINs in policy body, 10–20% query performance overhead, no support on external tables. ACCOUNTADMIN sees unmasked data by design. Cannot be bypassed via EXPLAIN, CTAS, or views — policies propagate to derived objects. Risk: GROUP BY or COUNT DISTINCT on a masked column can reveal cardinality/uniqueness. Mitigate by combining column masking with row access policies for full protection.',
          },
        ],
      },
      {
        title: 'Row Access Policies, Tagging, and Audit',
        type: 'qna',
        items: [
          {
            question: 'How do row access policies compose with masking policies on the same table?',
            answer: 'Row access policies filter ROWS (which rows the role can see). Masking policies transform COLUMN VALUES (what values a role sees in the rows it can access). They compose independently: Snowflake first applies row filtering, then column masking. Both can be attached to the same table without conflict. This allows defense-in-depth: restrict row visibility by region/department via RAP, then mask PII columns with DMP.',
          },
          {
            question: 'How do you use ACCESS_HISTORY for GDPR compliance audits?',
            answer: 'SNOWFLAKE.ACCOUNT_USAGE.ACCESS_HISTORY logs every query, the base objects accessed (tables/views), and the columns read. For GDPR: query ACCESS_HISTORY to identify all roles and users who accessed a specific PII column in the last 90 days. Combine with QUERY_HISTORY for full context. For data subject access requests: trace all tables containing a user ID, then check ACCESS_HISTORY for who accessed those columns.',
          },
          {
            question: 'What is Snowflake Data Classification and how does SYSTEM$CLASSIFY work?',
            answer: 'Data Classification analyzes column names and sample values to assign SEMANTIC_CATEGORY (e.g., NAME, EMAIL, SSN) and PRIVACY_CATEGORY (IDENTIFIER, QUASI_IDENTIFIER, SENSITIVE) tags automatically. SYSTEM$CLASSIFY(table_name) runs the classification and returns recommendations. SYSTEM$CLASSIFY_SCHEMA() applies across a schema. After classification, tag-based masking policies can be applied automatically to all newly identified PII columns.',
          },
          {
            question: 'How do you govern data sharing with external consumers?',
            answer: 'For data shared via a Snowflake Share: masking policies do NOT propagate to consumers — consumers see raw data. To mask shared data: create secure views with masking logic, share the secure view instead of the raw table. Row access policies DO work if set on the shared object at the provider side. For fine-grained consumer control: use listing-level access controls and separate shares per consumer tier.',
          },
        ],
      },
      {
        title: 'Governance Interview Prep Checklist',
        type: 'checklist',
        items: [
          'Know the difference: masking (query-time column transform) vs encryption (at-rest, same for all)',
          'Be able to write a tag-based masking policy and explain its scale advantage',
          'Understand row access policy + masking policy composition (filter rows, then mask columns)',
          'Know how to query ACCESS_HISTORY for a GDPR column access audit',
          'Understand why IS_ROLE_IN_SESSION is preferred over CURRENT_ROLE for role hierarchy checks',
          'Know the one-policy-per-column limitation and how to work around it with tagging',
          'Be able to explain why masking does not protect against GROUP BY cardinality leakage',
          'Know how to use SYSTEM$CLASSIFY for automated PII discovery',
          'Understand why masking policies do not propagate to data sharing consumers',
          'Know the Object Tagging system: TAG creation, assignment, TAG_REFERENCES query, lineage',
        ],
      },
    ],
    faqs: [
      {
        question: 'How many masking policies can be applied to a single Snowflake table?',
        answer: 'One masking policy per column (current limitation). A table with 20 columns can have up to 20 different masking policies, one per column. However, the recommended approach for scale is tag-based masking: assign a single policy to a classification tag, then tag columns rather than assigning policies column by column. This reduces policy management from O(columns) to O(sensitivity categories).',
      },
      {
        question: 'Can a malicious ACCOUNTADMIN bypass dynamic data masking?',
        answer: 'Yes — ACCOUNTADMIN sees unmasked data by design because masking policies evaluate role membership, and ACCOUNTADMIN inherits all roles. This is by design for administration and emergency access. Mitigate with: (1) minimize ACCOUNTADMIN grant — only grant to break-glass accounts, (2) enable MFA on all admin accounts, (3) audit ACCOUNTADMIN queries via QUERY_HISTORY and ACCESS_HISTORY, (4) use Snowflake\'s Trust Center for anomaly detection on privileged role usage.',
      },
      {
        question: 'How do you implement column-level security without masking policies?',
        answer: 'Secure views: expose only the columns a role should see, mark as SECURE to prevent plan inspection. Column-level grants: GRANT SELECT on specific columns (Snowflake supports column-level privileges). Projection policies: prevent a column from being returned in SELECT * without explicit column reference. For most use cases, dynamic masking is more flexible because it allows format-preserving partial reveal (e.g., last 4 digits of SSN) rather than complete column exclusion.',
      },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'snowflake-cost-optimization-interview', 'snowflake-replication-failover-interview'],
    relatedArticles: ['/articles/snowflake-interview-questions-answers-2026'],
  },
  {
    slug: 'snowflake-cost-optimization-interview',
    title: 'Snowflake Cost Optimization — Expert Interview Questions',
    shortDescription: 'Expert questions on credit consumption, warehouse sizing, auto-suspend, resource monitors, serverless costs, and strategies to reduce spend 30–60%.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-04-27',
    intro: "Snowflake cost optimization is where senior DE / platform engineers earn their salary. The credit consumption table is the currency, and the four big levers are: **warehouse right-sizing + auto-suspend**, **serverless feature selection** (Snowpipe, Snowpipe Streaming, Tasks, Cortex, search optimization, replication all bill independently), **storage lifecycle** (Time Travel retention, Fail-safe, transient tables), and **query efficiency** (pruning, caching, result reuse).\n\nInterviews probe all four, often with a real or synthetic cost breakdown: \"here's a month of WAREHOUSE_METERING_HISTORY and QUERY_HISTORY — identify the top three cost drivers and propose fixes.\"\n\n### The questions that come up\n\n**Warehouse sizing**: \"how do you decide a warehouse size?\" Answer: start at XS or S, run your representative workload, measure via `WAREHOUSE_LOAD_HISTORY`. If queuing load > 0 consistently, go multi-cluster before going bigger. If queuing = 0 and CPU < 50%, try smaller. Right-size for the p80-p90 workload, not the peak — peaks get multi-cluster.\n\n**Auto-suspend**: \"what's the tradeoff between AUTO_SUSPEND=60 and AUTO_SUSPEND=600?\" Short auto-suspend saves credits when traffic is bursty; longer keeps the cache warm for better BI latency. For transformation warehouses, short is always right. For BI warehouses where queries arrive steadily, longer (300-600s) may be better because warm local disk cache can cut query time 5-10x.\n\n**Serverless tasks vs warehouse tasks**: \"when to use which?\" Serverless = Snowflake-managed compute, billed per-second, good for bursty low-frequency tasks. Warehouse = you own the warehouse, billed for the warehouse uptime, good for high-frequency tasks that benefit from warehouse reuse. Generally: `SERVERLESS` for <1 task/min; warehouse for steady streams.\n\n**Resource monitors**: \"how do you prevent a runaway dbt run?\" Answer: attach a RESOURCE_MONITOR to the warehouse (or account), set a credit quota per month, action = NOTIFY at 75%, SUSPEND at 100%. Combined with alerts to Slack/PagerDuty, this caps blast radius.",
    whenToUse: {
      use: [
        "You're interviewing for a senior / staff / principal Snowflake role",
        "You're leading a Snowflake cost-reduction initiative",
        "You're designing cost-aware architecture decisions",
        "You're prepping SnowPro Advanced: Architect certification",
        "You own the Snowflake bill and need to justify or reduce it"
      ],
      avoid: [
        "You need basic Snowflake fundamentals — start with architecture",
        "You need finance-grade FinOps frameworks — different discipline",
        "You need per-query tuning — see the performance deep-dive cheat sheet",
        "You need billing reports — see the billing skill"
      ]
    },
    sections: [
      {
        title: 'Key Cost Optimization Facts for Interviews',
        type: 'tips',
        items: [
          'Warehouses bill per second with a 60-second minimum; XS=1 credit/hr, sizes double with each tier.',
          'Result cache hits are free — repeated identical queries on unchanged data cost zero credits.',
          'Cloud Services are free up to 10% of daily warehouse compute; over 10% is billed at 4.4 credits/compute-hr.',
          'Serverless features (auto-clustering, MV refresh, Snowpipe, DT refresh) bill separately from warehouses.',
          'Storage billing: active + Time Travel + Fail-Safe. Fail-Safe (7-day) cannot be disabled but Transient tables skip it.',
          'Top 5 cost levers: warehouse sizing, auto-suspend, result cache, query clustering, Time Travel retention.',
          'Typical audit outcome: 20% from right-sizing, 15% from auto-suspend, 10–20% from query optimization.',
        ],
      },
      {
        title: 'Credit Model and Cost Drivers',
        type: 'qna',
        items: [
          {
            question: 'What consumes Snowflake credits and what is completely free?',
            answer: 'Credits: warehouse compute (per second, XS=1 to 6XL=512 cr/hr), cloud services above 10% of daily WH compute, serverless (Snowpipe, auto-clustering, MV refresh, Search Optimization, DT refresh, Streaming), Cortex AI (per-token). Storage: $/TB/month for data + Time Travel + Fail-Safe. Free: metadata-only queries, suspended warehouse idle time, result cache hits, data sharing (consumer pays their own compute).',
          },
          {
            question: 'Walk through a $50K/month Snowflake cost reduction audit.',
            answer: 'Framework: (1) WAREHOUSE_METERING_HISTORY — top 5 warehouses, oversized? auto-suspend configured? (2) QUERY_HISTORY top-50 most expensive queries — full table scans, missing clustering? (3) Serverless histories — clustering on rarely-changed tables? excessive MV refreshes? (4) Storage — high Time Travel retention on large tables? Fail-Safe on tables that could be transient? (5) Cloud services over 10% threshold? Typical savings mix: 20% sizing, 15% auto-suspend, 10–20% query tuning, 5–10% storage.',
          },
          {
            question: 'What are optimal auto-suspend settings for different workload types?',
            answer: 'ETL pipelines: 60s — clear start/end, minimal idle cost. BI/dashboard warehouses: 300s — keep cache warm between dashboard refreshes. Ad-hoc exploration: 300–600s — analysts expect fast first queries. Data science: 900–1800s — long compute sessions, startup cost is significant. Never set 0 (means never suspend, wastes credits indefinitely). Always enable auto-resume. For sporadic workloads, prefer START_WAREHOUSE per job instead of idle warehouses.',
          },
          {
            question: 'How do multi-cluster warehouses affect cost vs concurrency?',
            answer: 'Auto-scale 1–N clusters handle concurrency spikes. STANDARD policy adds a cluster after 20s queue; ECONOMY waits 6 minutes (cheaper, more latency). Cost can be lower than always-on larger warehouse: MEDIUM dynamic (1–3 clusters, 4–12 cr/hr) vs always-on XL (16 cr/hr). Can cost more: aggressive scaling for brief bursts incurs 60s minimum billing per cluster. Best practice: MIN=1, MAX=2–3, policy=ECONOMY for most workloads.',
          },
          {
            question: 'How do resource monitors work and what triggers do you configure?',
            answer: 'Resource monitors track credit usage per warehouse or account. Triggers: NOTIFY (send alert email at X% of quota), SUSPEND (stop new queries at Y%, ongoing queries finish), SUSPEND_IMMEDIATE (kill all queries at Z%). Configure at the account level for overall governance and at the warehouse level for per-team budgets. Best practice: set NOTIFY at 75%, SUSPEND at 100%, SUSPEND_IMMEDIATE at 120%. Reset frequency: daily, weekly, or monthly.',
          },
        ],
      },
      {
        title: 'Query and Storage Optimization',
        type: 'qna',
        items: [
          {
            question: 'How do you identify and fix the most expensive queries in an account?',
            answer: 'Query WAREHOUSE_METERING_HISTORY and QUERY_HISTORY: ORDER BY CREDITS_USED DESC. Look for: partitions_scanned >> partitions_total (poor pruning → add clustering), bytes_spilled_to_local_storage > 0 (memory pressure → scale up warehouse), compilation_time > execution_time (complex planning → simplify query). Fix in order: clustering, warehouse sizing, query rewrite. Test changes on LIMIT 100 before production runs.',
          },
          {
            question: 'How do you reduce storage costs in Snowflake?',
            answer: 'Reduce Time Travel retention: default 90 days on Enterprise is expensive. Use DATA_RETENTION_TIME_IN_DAYS=1 for staging tables, 7 days for most production tables, 30–90 only for critical audit tables. Use Transient tables for intermediate ETL data (no Fail-Safe, 0–1 day Time Travel). Delete or archive infrequently accessed data. Monitor STORAGE_USAGE table for per-database growth trends. Large tables with high update rates accumulate significant Time Travel storage.',
          },
          {
            question: 'When does auto-clustering cost more than it saves?',
            answer: 'Auto-clustering runs continuously in the background, billing serverless credits. It costs more than it saves when: the table is small (< 100GB), the query mix is too varied for a single clustering key to help, the table has very high write churn (clustering re-runs constantly), or queries are already running in < 1s without clustering. Check AUTOMATIC_CLUSTERING_HISTORY for credits spent vs QUERY_HISTORY for query improvement. If pruning did not improve, disable auto-clustering.',
          },
        ],
      },
      {
        title: 'Cost Optimization Interview Prep Checklist',
        type: 'checklist',
        items: [
          'Memorize the credit scale: XS=1, S=2, M=4, L=8, XL=16, 2XL=32 cr/hr',
          'Know the 10% cloud services free tier and what triggers overage',
          'Be able to write a WAREHOUSE_METERING_HISTORY query to find top-cost warehouses',
          'Know optimal auto-suspend settings for ETL vs BI vs ad-hoc workloads',
          'Understand multi-cluster STANDARD vs ECONOMY policies and when each is appropriate',
          'Know the three resource monitor trigger levels: NOTIFY, SUSPEND, SUSPEND_IMMEDIATE',
          'Understand storage billing: active + Time Travel + Fail-Safe, and Transient table savings',
          'Know when auto-clustering costs more than it saves and how to diagnose it',
          'Be able to walk through a cost audit framework from data to action',
          'Know result cache behavior: free, 24hr TTL, invalidated on table change',
        ],
      },
    ],
    faqs: [
      {
        question: 'What is the single highest-impact Snowflake cost optimization for most accounts?',
        answer: 'For most accounts, proper auto-suspend configuration on idle warehouses is the single highest-impact change because it requires no code changes and immediately stops credit bleed. The second highest impact is usually query clustering — a few expensive queries with 100% partition scan rates can burn more credits than the rest of the account combined. Start with WAREHOUSE_METERING_HISTORY to identify idle warehouses, then QUERY_HISTORY to find the top-credit-consuming queries.',
      },
      {
        question: 'How do you estimate the cost of a new Snowflake workload before running it?',
        answer: 'Step 1: run the query once with EXPLAIN to get partition count and estimated bytes scanned. Step 2: run on LIMIT 1000 with a timer. Step 3: extrapolate and estimate warehouse size needed. Step 4: check the Snowflake credit consumption table for your warehouse size and region. Step 5: factor in result cache benefits (repeated queries are free). For batch ETL: time the job on a small warehouse and compare cost vs duration on a larger warehouse (sometimes XL is cheaper than 2× M due to fewer wall-clock seconds).',
      },
      {
        question: 'What is the difference between a resource monitor and a budget in Snowflake?',
        answer: 'Resource monitors: account or warehouse-level credit quotas with configurable suspend/notify triggers. Native Snowflake feature, granular control, can hard-stop warehouses. Budgets: a newer feature that tracks spend across any Snowflake object type (including serverless) and sends notifications — but cannot suspend warehouses. Use resource monitors for hard enforcement on warehouse compute. Use budgets for broad spend visibility across all object types including serverless features.',
      },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'snowflake-performance-deep-dive-interview', 'snowflake-governance-interview'],
    relatedArticles: ['/articles/snowflake-interview-questions-answers-2026'],
  },
  {
    slug: 'snowflake-performance-deep-dive-interview',
    title: 'Snowflake Query Tuning — Expert Interview Questions',
    shortDescription: 'Expert questions on micro-partition pruning, clustering keys, search optimization, query profiling, spilling to disk, and the three caching layers.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-04-27',
    intro: "Snowflake performance interviews at the senior level probe your ability to **read a QUERY_PROFILE**, diagnose **spilling**, spot **cartesian joins**, understand **micro-partition pruning**, decide between **clustering key / SOS / QAS / materialized views**, and reason about **warehouse size vs concurrency vs queuing**.\n\nThe interviewer will typically show you a slow query and the profile screenshot, and ask \"what's going on and how would you fix it?\". This is the one interview question where hand-waving gets you eliminated fastest — you either know how to read the profile or you don't.\n\n### What interviewers drill on\n\n**QUERY_PROFILE reading**: the four things to look at immediately are (1) **Most Expensive Nodes** box — which operator is eating the time? (2) **Statistics panel** — partitions scanned vs pruned (poor pruning = add clustering/SOS), bytes spilled to local/remote (spilling = need bigger warehouse or rewrite to avoid), (3) the **execution plan tree** — look for cartesian joins (exploding row counts), outer joins producing NULLs getting aggregated, (4) **Warehouse Load** over the query duration — was the warehouse queuing?\n\n**Spilling**: \"a query is slow with 3TB remote spill — what do you do?\" Answer: (1) size up the warehouse (more memory), (2) rewrite to reduce intermediate result size (filter earlier, avoid SELECT *), (3) split into stages with intermediate tables, (4) check for accidental cartesian joins that are blowing up row counts.\n\n**Pruning**: \"a query scans 10TB to return 100 rows — how do you fix it?\" Answer: the predicate isn't pruning micro-partitions. Check (1) natural clustering (is the predicate column correlated with ingestion order?), (2) consider adding a **CLUSTERING KEY** on the predicate column, (3) for highly selective point-lookups, **Search Optimization Service** may be cheaper than clustering, (4) for range predicates with high cardinality, clustering beats SOS.\n\n**MV vs SOS vs CK**: materialized views = precompute an aggregation or projection; good for repeated complex aggregations. Search Optimization = speeds up point lookups and selective predicates; good for needle-in-haystack queries. Clustering key = physical ordering that helps range scans; good for time-series or entity-keyed tables.",
    whenToUse: {
      use: [
        "You're interviewing for senior+ Snowflake roles",
        "You're prepping for the \"diagnose this slow query\" interview question",
        "You're debugging your own slow queries and need the decision tree",
        "You're prepping SnowPro Advanced: Architect with the performance module",
        "You're building a Snowflake performance-review runbook for your team"
      ],
      avoid: [
        "You need intro-level Snowflake — start with architecture fundamentals",
        "You need warehouse DDL syntax — see the warehouse skill",
        "You need cost optimization — see that cheat sheet",
        "You need query-authoring patterns — use the Snowflake SQL cheat sheet"
      ]
    },
    sections: [
      {
        title: 'Key Performance Facts for Interviews',
        type: 'tips',
        items: [
          'Three cache layers: Result cache (24hr, free), Local disk cache (warehouse SSD), Remote storage (base tables).',
          'Micro-partitions: immutable columnar files 50–500MB uncompressed; pruning is driven by min/max metadata per column.',
          'CLUSTER BY co-locates rows with similar values; background reclustering runs as a serverless feature.',
          'Use CLUSTERING_INFORMATION to check depth and decide if clustering is warranted.',
          'Bytes spilled to local disk: 2–5× slowdown. Bytes spilled to remote storage: 10–50× slowdown.',
          'Search Optimization Service (SOS): point lookups and equality filters on high-cardinality columns; not a replacement for clustering.',
          'QUERY_HISTORY + Query Profile (plan tree) + EXPLAIN are the three diagnostic tools.',
        ],
      },
      {
        title: 'Pruning, Clustering, and Micro-Partitions',
        type: 'qna',
        items: [
          {
            question: 'Explain Snowflake micro-partition architecture and its performance implications.',
            answer: 'Snowflake stores data in immutable columnar files (micro-partitions), 50–500MB uncompressed. Each partition stores per-column metadata: min, max, distinct count, null count. At query execution, Snowflake checks the WHERE clause against metadata and skips partitions where no rows can match — partition pruning. Tables loaded in chronological order naturally prune well on date columns. Randomly ordered tables prune poorly and benefit from CLUSTER BY.',
          },
          {
            question: 'How do you choose a clustering key and decide when clustering is warranted?',
            answer: 'Choose: the columns most frequently used in WHERE and JOIN predicates, low-to-medium cardinality first, maximum 3–4 columns. Apply when: table > 1TB, partition scan > 50% of total partitions on common queries, CLUSTERING_INFORMATION shows depth > 5–10. Skip when: table < 100GB, query patterns are too varied, table has high write churn (reclustering runs constantly). Check cost in AUTOMATIC_CLUSTERING_HISTORY — should be < savings in query credits.',
          },
          {
            question: 'A query scans 500GB but returns 100 rows with 0% pruning. How do you fix it?',
            answer: 'Diagnosis: run CLUSTERING_INFORMATION — if depth is high on the filter column, add CLUSTER BY. If filter column is high-cardinality (user_id, order_id), CLUSTER BY is ineffective — use Search Optimization Service for point lookups instead. For join-heavy queries: cluster both tables on the join key. Quick fix: materialize a pre-filtered subset as a materialized view or intermediate table. Check if a LIMIT can be added if this is exploratory.',
          },
          {
            question: 'Explain spilling to local disk vs remote storage and how to fix it.',
            answer: 'When intermediate results exceed warehouse memory: Snowflake first spills to local SSD (2–5× slower), then to remote cloud storage (10–50× slower). Identify via Query Profile — "Bytes Spilled to Local Storage" and "Bytes Spilled to Remote Storage" nodes. Fix strategies: scale up one warehouse size (doubles memory per node), reduce result set via earlier filtering, add CLUSTER BY on join keys to reduce join fanout, use LIMIT on sorts. Remote spill > 0 means severely memory-constrained — always scale up first.',
          },
          {
            question: 'When does Search Optimization Service outperform CLUSTER BY?',
            answer: 'SOS builds inverted indexes on specific columns for point lookups (WHERE id = X) and substring searches. Outperforms clustering for: high-cardinality columns (user IDs, order IDs) where clustering has low effectiveness, ad-hoc lookups on varied predicates, and equality/IN filters. Clustering wins for: range scans (date ranges), sequential reads, sort-merge joins. SOS is per-column serverless billing — analyze QUERY_HISTORY to confirm query patterns before enabling.',
          },
        ],
      },
      {
        title: 'Caching, Profiling, and Advanced Optimization',
        type: 'qna',
        items: [
          {
            question: 'Describe Snowflake\'s three cache layers and how to maximize cache benefit.',
            answer: 'Layer 1 — Result cache: identical query + unchanged underlying data = free instant result, 24hr TTL. Maximize: ensure downstream queries are exact text matches. Layer 2 — Local disk cache (warehouse SSD): recently scanned micro-partitions cached in SSD. Warm cache = faster repeated queries on same warehouse. Maximize: avoid suspending the warehouse between similar workloads (BI dashboards). Layer 3 — Remote storage: base data in S3/Azure/GCS. Always slowest. Minimize hits by combining result cache + partition pruning.',
          },
          {
            question: 'How do you use Query Profile to diagnose a slow query?',
            answer: 'Open Query Profile in Snowsight (or SYSTEM$EXPLAIN_PLAN_JSON). Key nodes to check: TableScan with "Partitions scanned >> Partitions total" → pruning issue. Sort with "Bytes Spilled" → memory pressure. HashJoin with large "Bytes passed by filter = 0" → no pruning on join key. "Compilation" node dominating time → complex plan, check for view chains or deeply nested CTEs. Always profile on the same warehouse size where production runs.',
          },
          {
            question: 'How do materialized views affect query performance and what are their limitations?',
            answer: 'Materialized views (MVs) pre-compute and store results; Snowflake auto-maintains them when the base table changes via background serverless refresh. Performance benefit: queries that match the MV definition are transparently rewritten to scan the MV instead. Limitations: MVs cannot include joins (single-table only), GROUP BY is limited, no HAVING clause, no external tables. Cost: serverless refresh credits. Best for: aggregations over large append-only tables, frequently queried summaries with predictable patterns.',
          },
        ],
      },
      {
        title: 'Query Performance Interview Prep Checklist',
        type: 'checklist',
        items: [
          'Know the three cache layers: Result (free, 24hr), Local SSD (warm warehouse), Remote storage',
          'Be able to read CLUSTERING_INFORMATION output and decide if clustering is warranted',
          'Know the clustering key selection criteria: high-frequency WHERE/JOIN, low-medium cardinality, max 3–4 cols',
          'Understand spill types: local disk (2–5×) vs remote storage (10–50×) slowdown',
          'Know how to identify spilling in Query Profile and the fix strategy (scale up warehouse)',
          'Understand when SOS outperforms clustering (point lookups, high-cardinality equality filters)',
          'Be able to walk through a Query Profile step by step: TableScan → filter → join → sort → output',
          'Know materialized view limitations: single-table, no joins, serverless refresh cost',
          'Know EXPLAIN and SYSTEM$EXPLAIN_PLAN_JSON for pre-execution plan inspection',
          'Know the 60-second minimum billing implication for short queries on large warehouses',
        ],
      },
    ],
    faqs: [
      {
        question: 'What is the first thing you check when a Snowflake query suddenly slows down?',
        answer: 'Check Query Profile for the slow run vs a previous fast run. Compare: partitions scanned (did a table grow and break pruning?), bytes spilled (did data volume increase past memory capacity?), compilation time (did a view chain get more complex?). Then check QUERY_HISTORY for the prior 7 days to see if this is a gradual trend or sudden spike. Common causes: table growth breaking clustering depth, a code change adding a new join, or a warehouse size reduction.',
      },
      {
        question: 'How does Snowflake handle query concurrency and what are the performance implications?',
        answer: 'Each warehouse has a concurrency limit based on size. When concurrency is exceeded, queries queue. Performance implications: queuing adds latency to all queries, not just the heavy ones. Fix options: (1) Multi-cluster warehouse to scale horizontally for concurrent workloads. (2) Separate warehouses for different workload types (ETL vs BI vs ad-hoc). (3) Use query tags and resource monitors to identify the workloads filling the queue. (4) Scale up the warehouse if individual queries are slow, not just queued.',
      },
      {
        question: 'When should you use a larger warehouse vs a smaller warehouse for cost efficiency?',
        answer: 'Larger warehouse is more cost-efficient when: the query spills (extra runtime cost of spilling exceeds the size upgrade cost), the job has a fixed window (XL finishes in 30s vs M in 4min — same or lower total credits), or when query compilation is the bottleneck. Smaller warehouse is more efficient when: queries are fast and do not spill, workloads are sequential (parallelism does not help), or the warehouse is often idle between queries. The breakeven: if doubling size halves the runtime, cost is equal — go larger if spilling is involved.',
      },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'snowflake-cost-optimization-interview', 'snowflake-semi-structured-interview'],
    relatedArticles: ['/articles/snowflake-interview-questions-answers-2026'],
  },
  {
    slug: 'snowflake-replication-failover-interview',
    title: 'Snowflake Replication & Failover — Expert Interview Questions',
    shortDescription: 'Expert questions on database replication, replication groups, failover, disaster recovery, and cross-region/cross-cloud patterns.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-12-19',
    intro: "Snowflake **Replication** = keeping databases in sync between accounts (same region, cross-region, cross-cloud). **Failover Groups** bundle databases + shares + roles + warehouses + integrations into a single replicated unit with a secondary that can be promoted atomically. **Business Continuity** = RPO and RTO guarantees against region or cloud outages.\n\nInterviewers at enterprises with strict BCP/DR requirements will ask: what's your RPO? RTO? How do you test failover? How do you handle shares that reference replicated objects? What's the cost model (replication = egress + secondary storage + compute for apply)?\n\n### What interviewers drill on\n\n**Refresh semantics**: \"how does replication propagate changes?\" Answer: each replication target has a refresh schedule (or you refresh manually). Between refreshes, the secondary is stale. RPO = time since last successful refresh. Typical schedule: every 10 minutes for critical, every hour for tier-2.\n\n**Failover group vs database replication**: \"why use failover groups?\" Answer: single-database replication doesn't handle shared metadata (warehouses, roles, shares, integrations). A failover group replicates everything needed for an application to keep running on the secondary. **Promote** a failover group in one SQL statement during an outage; connections reroute via account URL.\n\n**Cost**: \"what does replication cost?\" Answer: (1) egress charges (cloud provider, not Snowflake) for cross-region/cross-cloud, (2) storage in the secondary (pay-per-byte same as primary), (3) compute for the secondary to apply changes (metered as serverless replication credits), (4) any workload running on secondary (read-only queries, monitoring). Typical cross-region replication of a 10TB warehouse: 5-15% of primary compute cost.\n\n**Testing failover**: \"how do you prove failover works?\" Answer: periodic drills. Run `ALTER FAILOVER GROUP ... PRIMARY` on the secondary account in a lower-tier environment, verify apps connect, then flip back. Production drills: coordinate with app teams, 30-minute maintenance window, test promote+rollback.",
    whenToUse: {
      use: [
        "You're interviewing at a BCP/DR-sensitive company (finance, healthcare, gov, retail)",
        "You're designing cross-region or cross-cloud resilience",
        "You're prepping SnowPro Advanced: Architect certification",
        "You need to justify replication cost to finance",
        "You're running a DR drill and need the concept map"
      ],
      avoid: [
        "You need setup walkthroughs — see Snowflake replication docs",
        "You need non-Snowflake DR patterns — different ecosystem",
        "You're new to Snowflake — start with architecture fundamentals",
        "You need backup-and-restore patterns — Snowflake uses Time Travel+Fail-safe, see those"
      ]
    },
    sections: [
      {
        title: 'Key Replication Facts for Interviews',
        type: 'tips',
        items: [
          'Replication uses change-based transfer: only modified micro-partitions are sent, not full table copies.',
          'Database replication: single database. Replication groups: multiple databases + shares + users/roles + warehouses as one consistent unit.',
          'Secondary databases are read-only until a failover is triggered.',
          'Minimum replication schedule is 10 minutes, so scheduled replication alone cannot promise an RPO under ~10 minutes.',
          'Failover command: ALTER FAILOVER GROUP fg PRIMARY — promotes secondary to primary.',
          'After failover: the old primary becomes a secondary. Fail-back = another failover in the reverse direction.',
          'Replication transfer costs: data egress charges apply for cross-region/cross-cloud replication.',
        ],
      },
      {
        title: 'Replication Architecture',
        type: 'qna',
        items: [
          {
            question: 'How does Snowflake database replication work internally?',
            answer: 'Snowflake uses change-based replication: only micro-partitions modified since the last replication run are transferred to secondary accounts. Cross-region and cross-cloud (AWS to Azure, etc.) are supported. Secondary databases are read-only. Replication runs on a schedule (minimum interval 10 minutes) or on-demand via ALTER DATABASE REFRESH / ALTER REPLICATION GROUP ... REFRESH. The secondary account maintains a consistent point-in-time snapshot — mid-refresh queries see the pre-refresh state.',
          },
          {
            question: 'What is the difference between database replication and replication groups?',
            answer: 'Database replication: replicates a single database. Simple to set up, appropriate for analytics data sharing or single-database DR. Replication groups: replicate multiple databases, shares, users, roles, and warehouses as an atomic unit with a consistent cross-object snapshot. Use groups for full DR (everything needed to run the application) and when referential integrity across databases matters. Single DB replication is sufficient for read replicas or analytics access.',
          },
          {
            question: 'How would you design a DR architecture with RPO < 5 minutes and RTO < 30 minutes?',
            answer: 'First, the honest constraint: scheduled replication refreshes at most every 10 minutes, so replication alone cannot meet RPO < 5 minutes. Architecture: primary account in us-east-1, secondary in us-west-2, replication group containing all production databases, roles and warehouses on a 10-minute schedule for the bulk of the estate — then close the RPO gap for the critical subset by dual-writing or streaming changes (Snowpipe Streaming / external CDC) into the secondary region, or renegotiate the RPO to ~10-15 minutes. Claiming a 1-2 minute replication schedule in an interview is a factual error. Monitor lag via REPLICATION_GROUP_REFRESH_HISTORY. Failover procedure: ALTER FAILOVER GROUP fg PRIMARY (promotes secondary). RTO components: DNS/connection-string switching, application reconnection, cache warming. Test failover quarterly. Total RTO under 30 min requires pre-tested runbooks and DNS TTL ≤ 60s.',
          },
          {
            question: 'What are the cost components of Snowflake replication?',
            answer: 'Cost components: (1) Data transfer / egress — charged for bytes transferred across regions or clouds (varies by cloud provider). (2) Replication serverless compute — Snowflake uses serverless credits to run the replication job itself. (3) Secondary storage — the secondary account stores a full copy of the replicated data (storage costs apply to both accounts). Optimization: replicate only databases that need DR (not dev/staging), use longer replication intervals for lower-priority databases to reduce transfer frequency.',
          },
        ],
      },
      {
        title: 'Failover, Fail-Back, and Operational Patterns',
        type: 'qna',
        items: [
          {
            question: 'Walk through the step-by-step failover procedure for a Snowflake replication group.',
            answer: 'Step 1: verify replication is current — query REPLICATION_GROUP_REFRESH_HISTORY, check last_refresh_completed. Step 2: in the secondary account, trigger: ALTER FAILOVER GROUP fg PRIMARY. Step 3: the secondary is promoted to primary (read-write). Step 4: update application connection strings to point to the new primary account URL. Step 5: notify stakeholders of the switch. Step 6: after the incident, fail back by triggering ALTER FAILOVER GROUP fg PRIMARY from the original primary account (now acting as secondary).',
          },
          {
            question: 'How do you test DR without impacting the production primary?',
            answer: 'Test failover in a cloned secondary account (not the production DR secondary). Steps: (1) Create a test replication group pointing to a separate test-DR account. (2) Trigger a test failover in the test-DR account. (3) Run application smoke tests against the test-DR account. (4) Reverse the failover back. This tests the runbook without risk to the production DR secondary. For production DR: run a planned quarterly test during a low-traffic window with full stakeholder communication.',
          },
          {
            question: 'How does replication interact with Snowflake data sharing?',
            answer: 'Shares ARE replicated as part of a replication group (if included). The secondary account receives the share definitions. However, share consumers are account-specific — the consumer accounts linked to the primary share must be re-linked to the secondary share after failover. Data listings via the Marketplace do not auto-failover. Plan: document all share consumers, include a re-link step in the DR runbook.',
          },
        ],
      },
      {
        title: 'Replication & Failover Interview Prep Checklist',
        type: 'checklist',
        items: [
          'Know the difference: database replication (single DB) vs replication groups (multi-object, consistent snapshot)',
          'Know the failover command: ALTER FAILOVER GROUP fg PRIMARY',
          'Understand the three cost components: egress, serverless compute, secondary storage',
          'Know how to check replication lag: REPLICATION_GROUP_REFRESH_HISTORY',
          'Be able to define RPO (data loss tolerance) and RTO (downtime tolerance) for a given replication schedule',
          'Understand secondary account read-only behavior during normal operation',
          'Know how to fail back after a failover',
          'Understand that shares must be re-linked to consumers after failover',
          'Know the minimum replication schedule (10 minutes) — and that RPO < 5 minutes needs streaming/dual-write on top, not a faster schedule',
          'Be able to design a DR runbook with DNS switch, connection string update, smoke test steps',
        ],
      },
    ],
    faqs: [
      {
        question: 'What is the difference between Snowflake replication and Time Travel for recovery?',
        answer: 'Time Travel is for recovering from accidental data changes (DROP, DELETE, UPDATE errors) within the same account, up to 90 days. Replication is for disaster recovery — recovering access to data when an entire account or region becomes unavailable. They serve orthogonal use cases: Time Travel = data-level recovery, Replication = availability and geo-redundancy. For a complete DR strategy, you need both: Time Travel handles human errors, replication handles infrastructure outages.',
      },
      {
        question: 'Can Snowflake replication be used for blue/green deployments?',
        answer: 'Yes — the pattern: maintain a secondary account as the "blue" environment, run new schema migrations there first, validate with read-only queries, then promote it to primary via failover (making it "green"). The old primary becomes the fallback. This provides zero-downtime schema changes and a clean rollback path. Limitation: replication is account-level, not database-level for failover — you promote the entire replication group.',
      },
      {
        question: 'How do you monitor replication health and get alerted on lag?',
        answer: 'Query REPLICATION_GROUP_REFRESH_HISTORY or DATABASE_REPLICATION_USAGE_HISTORY for refresh times and bytes transferred. For alerting: create a Snowflake Alert on a query over REPLICATION_GROUP_REFRESH_HISTORY where lag exceeds your RPO threshold — e.g., LAST_REFRESH_COMPLETED < DATEADD(minute, -10, CURRENT_TIMESTAMP()). Route alerts to a Slack/email notification integration. Test the alert by intentionally pausing replication in a non-production environment.',
      },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'snowflake-governance-interview', 'snowflake-cost-optimization-interview'],
    relatedArticles: ['/articles/snowflake-interview-questions-answers-2026'],
  },
  {
    slug: 'snowflake-semi-structured-interview',
    title: 'Snowflake Semi-Structured Data — Expert Interview Questions',
    shortDescription: 'Expert questions on VARIANT, OBJECT, ARRAY data types, FLATTEN, LATERAL, JSON/XML/Parquet handling, and schema-on-read patterns.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-04-27',
    intro: "Snowflake's semi-structured data support — **VARIANT**, **OBJECT**, **ARRAY**, **FLATTEN**, **PARSE_JSON**, **TRY_PARSE_JSON**, path notation (`col:field.nested[0]`), and the **automatic columnar storage** of VARIANT — is a major reason it displaced Hadoop for JSON/Avro/Parquet workloads.\n\nInterviewers probe: how does VARIANT work on disk? When does querying VARIANT match the performance of querying structured columns? How do you flatten nested arrays efficiently? When should you shred to structured columns vs keep raw in VARIANT?\n\n### What interviewers actually ask\n\n**\"How is VARIANT stored?\"** Answer: Snowflake parses VARIANT at ingest, identifies repeated paths, and materializes each discovered path as its own sub-column (column-pruned on read). Sparse or rare paths fall back to a catch-all. Result: querying `col:field` is often as fast as querying a structured column, without having to define the schema upfront.\n\n**\"FLATTEN — what does it do?\"** Answer: LATERAL FLATTEN explodes a VARIANT array or object into rows, one per element, keeping the parent row's context. Classic pattern: `SELECT p.id, f.value:sku FROM purchases p, LATERAL FLATTEN(input => p.items) f`. Nested FLATTEN handles multi-level arrays.\n\n**\"Shred to columns or keep VARIANT?\"** Rule of thumb: if you query a field frequently, shred it to a typed column (INT, VARCHAR, TIMESTAMP) — you get better stats, cleaner query plans, and explicit schema. Keep VARIANT for rare/exploratory fields and for ingest flexibility. Snowflake's automatic path-based storage makes VARIANT-queries performant, but typed columns still win for stats + clustering.\n\n**\"PARSE_JSON vs TRY_PARSE_JSON?\"** PARSE_JSON errors on invalid JSON (fails the row / query). TRY_PARSE_JSON returns NULL. For ingest, TRY is the safer default; you can then filter out / quarantine NULL rows.",
    whenToUse: {
      use: [
        "You're interviewing for Snowflake roles and handling JSON/Avro/semi-structured data",
        "You're deciding between VARIANT and shredded columns for a new schema",
        "You're debugging slow queries on VARIANT and need the mental model",
        "You're prepping SnowPro Core or Advanced",
        "You're architecting event-ingest pipelines and need the VARIANT vs Iceberg+Parquet comparison"
      ],
      avoid: [
        "You need JSON fundamentals — learn JSON separately",
        "You need Iceberg/Parquet internals — see those cheat sheets",
        "You're new to Snowflake — start with architecture",
        "You need complex JSON transformation UDFs — see Snowpark Python cheat sheet"
      ]
    },
    sections: [
      {
        title: 'Key Facts for Semi-Structured Data Interviews',
        type: 'tips',
        items: [
          'VARIANT: universal semi-structured type — holds any JSON value up to 16MB per cell.',
          'Path notation: v:user:address:city — no casting needed for string access; use ::type for typed extraction.',
          'FLATTEN: lateral view that explodes arrays and objects into rows — the primary tool for normalizing JSON.',
          'LATERAL FLATTEN is shorthand for cross joining with a table function inline in the FROM clause.',
          'Snowflake auto-detects and column-stores frequently used paths in VARIANT — performance is near-native column speed.',
          'PARSE_JSON converts a string to VARIANT; OBJECT_CONSTRUCT / ARRAY_CONSTRUCT build from scalars.',
          'GET_IGNORE_CASE: use when JSON keys have inconsistent casing across producers.',
        ],
      },
      {
        title: 'VARIANT, OBJECT, and ARRAY Types',
        type: 'qna',
        items: [
          {
            question: 'How does Snowflake store VARIANT data internally and why is it fast?',
            answer: 'Snowflake stores VARIANT in an optimized columnar format. When JSON/Avro/Parquet loads into a VARIANT column, Snowflake analyzes the structure and stores frequently-occurring top-level paths as separate internal columns (columnar optimization). This means v:user:name can prune and scan like a native column — partition min/max metadata is maintained per JSON path. Queries on well-structured, consistent JSON schemas perform nearly as fast as native typed columns.',
          },
          {
            question: 'When do you use VARIANT vs OBJECT vs ARRAY?',
            answer: 'VARIANT: the practical default — holds any JSON value (object, array, scalar, null). Use for raw ingestion and flexible schemas. OBJECT: explicitly a key-value map. Use when you want to enforce that the column contains a JSON object and for clarity in UDF type signatures. ARRAY: an ordered list. Use for multi-value attributes where order matters. In practice, most teams use VARIANT everywhere because it handles all three cases; OBJECT and ARRAY add type safety and documentation intent.',
          },
          {
            question: 'How do you query nested JSON paths efficiently in Snowflake?',
            answer: 'Path access: v:user:address:city (colon-separated). Bracket notation for special chars or dynamic paths: v["event-type"]. Array element: v:items[0]:name. Deep nesting: v:a:b:c:d. Type casting: v:price::FLOAT, v:id::INT. Performance: frequently used paths get columnar optimization — extract them as typed virtual columns in a view for downstream use. For unknown schema: use FLATTEN + GET to dynamically discover keys.',
          },
          {
            question: 'How do you handle schema evolution in semi-structured data ingestion?',
            answer: 'Schema-on-read approach: store raw JSON in a VARIANT staging table, extract paths in downstream views or Dynamic Tables. Evolution is automatic — new keys are accessible via path notation immediately. For structured downstream tables: use OBJECT_CONSTRUCT + FLATTEN to extract known paths, add a catch-all VARIANT column for unknown/future fields. For breaking changes (key rename, type change): version the extraction layer as a new view rather than altering the raw table.',
          },
        ],
      },
      {
        title: 'FLATTEN, LATERAL, and Advanced Patterns',
        type: 'qna',
        items: [
          {
            question: 'How does FLATTEN work and when do you use LATERAL FLATTEN?',
            answer: 'FLATTEN is a table function that converts an array or object into a set of rows. SELECT VALUE FROM TABLE(FLATTEN(input => v:items)) returns one row per array element. LATERAL FLATTEN is the inline version: SELECT t.id, f.value FROM my_table t, LATERAL FLATTEN(input => t.tags) f — the LATERAL keyword allows the table function to reference the outer table column. Use FLATTEN for: normalizing arrays into rows, unpacking nested event arrays, exploding product tags or attributes.',
          },
          {
            question: 'How do you aggregate and rebuild JSON structures in SQL?',
            answer: 'Build objects: OBJECT_CONSTRUCT(\'key1\', val1, \'key2\', val2). Build arrays: ARRAY_AGG(col) to aggregate rows back into an array. Combine: SELECT OBJECT_CONSTRUCT(\'user_id\', id, \'orders\', ARRAY_AGG(order_id)) FROM orders GROUP BY id. For nested structures: OBJECT_CONSTRUCT can nest other OBJECT_CONSTRUCT and ARRAY_AGG calls. Use ARRAY_DISTINCT, ARRAY_SORT, ARRAY_SLICE for array manipulation.',
          },
          {
            question: 'How do you load and query Parquet, Avro, and XML in Snowflake?',
            answer: 'Parquet/Avro: create a file format (TYPE=PARQUET or TYPE=AVRO), load into a VARIANT column via COPY INTO or Snowpipe. Parquet columns map automatically to VARIANT sub-paths. XML: TYPE=XML in the file format; loads as a VARIANT with XMLGET and XPATH-style path access. For Parquet with a known schema: use the MATCH_BY_COLUMN_NAME option in COPY INTO to load directly into a typed table instead of VARIANT.',
          },
          {
            question: 'What is STRIP_OUTER_ARRAY and when do you need it?',
            answer: 'When a JSON file contains a single top-level array ([{...}, {...}]) and you want each element to load as a separate row (not the whole array as one VARIANT), set STRIP_OUTER_ARRAY=TRUE in the JSON file format. Without it, the entire file loads as a single VARIANT cell containing the array. With it, each object in the array becomes a separate row. This is the most common JSON ingestion issue when records come as array-wrapped batches.',
          },
        ],
      },
      {
        title: 'Semi-Structured Data Interview Prep Checklist',
        type: 'checklist',
        items: [
          'Know VARIANT path notation: v:a:b:c, v["key"], v:arr[0], v:price::FLOAT',
          'Understand columnar optimization: Snowflake auto-column-stores frequent paths in VARIANT',
          'Know FLATTEN vs LATERAL FLATTEN and be able to write both syntaxes',
          'Know STRIP_OUTER_ARRAY and when to use it for array-wrapped JSON files',
          'Know OBJECT_CONSTRUCT and ARRAY_AGG for rebuilding JSON from relational data',
          'Know PARSE_JSON (string -> VARIANT) and TO_JSON / AS_VARCHAR (VARIANT -> string)',
          'Understand schema-on-read pattern: raw VARIANT staging + typed extraction views',
          'Know how to handle inconsistent key casing with GET_IGNORE_CASE',
          'Know how to load Parquet with MATCH_BY_COLUMN_NAME to skip the VARIANT layer',
          'Know TYPEOF and IS_OBJECT, IS_ARRAY, IS_VARCHAR for runtime type checking',
        ],
      },
    ],
    faqs: [
      {
        question: 'Should you store data as VARIANT or extract to typed columns?',
        answer: 'Both, in layers. Ingest raw JSON into a VARIANT staging table for flexibility and resilience to schema changes. Extract frequently queried paths into typed columns in a downstream table or view for query performance and type safety. The two-layer pattern (raw VARIANT → typed extraction) is the production standard: the raw layer is the source of truth, the typed layer is the query-optimized serving layer.',
      },
      {
        question: 'How does Snowflake handle NULL vs missing keys in VARIANT?',
        answer: 'JSON null: a JSON key explicitly set to null stores as a SQL NULL in Snowflake. Missing key: accessing a path that does not exist returns SQL NULL (not an error). This means IS NULL is true for both explicitly-null and missing paths. To distinguish: use TYPEOF(v:key) — returns \'null_value\' for JSON null and NULL for a missing path. Important for data quality: always check TYPEOF in data validation to differentiate absent from explicitly-nulled fields.',
      },
      {
        question: 'What are the performance limits of VARIANT queries on large tables?',
        answer: 'Columnar optimization covers frequently occurring, consistently named top-level paths — these query at near-native column speed. Deeply nested paths (4+ levels) and infrequently occurring keys are stored as raw bytes and scanned linearly — slower. FLATTEN on large arrays generates high row counts and can be memory-intensive. Mitigation: extract the most queried paths into a typed materialized table, use FLATTEN only in staging pipelines not in BI-facing queries, cluster on frequently filtered VARIANT path values by extracting them to a real column.',
      },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'snowflake-stored-procedures-interview', 'snowflake-performance-deep-dive-interview'],
    relatedArticles: ['/articles/snowflake-interview-questions-answers-2026'],
  },
  {
    slug: 'snowflake-stored-procedures-interview',
    title: 'Snowflake Stored Procedures & UDFs — Expert Interview Questions',
    shortDescription: 'Expert questions on stored procedures, JavaScript/Python/SQL UDFs, caller vs owner rights, transaction management, and security considerations.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-04-27',
    intro: "Snowflake **Stored Procedures** come in three flavors in 2026: **SQL Scripting** (SQL with BEGIN...END, variables, conditionals, loops, cursors), **JavaScript** (legacy but still supported), and **Python/Scala/Java via Snowpark**. Interviewers care about when to use which, how transactions work inside procedures, how to pass parameters correctly (the colon-prefix rule inside procedure bodies is a classic gotcha), and when procedures beat dbt models / Tasks / Dynamic Tables.\n\n### What interviewers drill on\n\n**\"SQL Scripting vs Snowpark Python — when?\"** Answer: SQL Scripting for SQL-centric procedural logic (loops over cursors, conditional DML, transactions). Snowpark Python for procedures that need Python libraries (pandas, requests, ML models) or complex data manipulation that SQL would make unwieldy. JavaScript is legacy — don't write new procedures in it.\n\n**\"Colon-prefix rule\"**: inside a SQL Scripting procedure, references to parameters and DECLARE variables **require a colon prefix** when used in DML — `SELECT * FROM t WHERE id = :my_var`. Forgetting the colon silently turns `my_var` into a column reference, yielding `invalid identifier` errors. This is the #1 gotcha.\n\n**\"Transactions\"**: by default each DML inside a procedure is auto-committed. To wrap multiple statements, use `BEGIN TRANSACTION / COMMIT / ROLLBACK`. Caller's transaction context does NOT propagate into the procedure unless you explicitly use `AUTONOMOUS_TRANSACTION` semantics, which Snowflake handles with procedure-level transaction scopes.\n\n**\"Procedures vs Dynamic Tables vs Tasks\"**: Dynamic Tables = declarative target state (\"keep this SELECT materialized\"). Tasks = scheduled SQL. Procedures = imperative logic (loops, conditionals, ad-hoc ops) — often called *by* a Task. Pick procedures for: backfills, complex data migrations, ops scripts, dynamic DDL (generate CREATE TABLE from a catalog). Pick Dynamic Tables or dbt for: \"keep X in sync with Y\".",
    whenToUse: {
      use: [
        "You're interviewing for Snowflake roles that involve procedural SQL",
        "You're porting stored procedures from Oracle/SQL Server/Postgres to Snowflake",
        "You're debugging the colon-prefix or transaction gotchas",
        "You're prepping SnowPro Advanced",
        "You're designing ops automation or dynamic DDL routines"
      ],
      avoid: [
        "You need Snowpark Python fundamentals — see the Snowpark cheat sheet",
        "You need dbt model patterns — use dbt cheat sheets",
        "You need Task scheduling — see the Streams/Tasks cheat sheet",
        "You're new to Snowflake — start with architecture"
      ]
    },
    sections: [
      {
        title: 'Key Facts for Stored Procedures & UDF Interviews',
        type: 'tips',
        items: [
          'Stored procedures: imperative programs, CALL statement, can execute DDL/DML, can modify data.',
          'UDFs: declarative, called in SELECT, return one value per row, cannot modify data.',
          'UDTFs: return multiple rows per input row, called with TABLE(), used for exploding or inference.',
          'Owner rights (default): procedure runs with the owner role privileges. Caller rights: runs with the caller role.',
          'Supported languages: SQL, JavaScript, Python, Java, Scala for procedures. SQL, JavaScript, Python, Java for UDFs.',
          'Python UDFs and procedures can import third-party packages from Anaconda repository.',
          'Snowpark-optimized warehouses: use for Python UDFs/procedures with heavy pandas/ML workloads.',
        ],
      },
      {
        title: 'Procedures, UDFs, and UDTFs',
        type: 'qna',
        items: [
          {
            question: 'What is the difference between a stored procedure, UDF, and UDTF in Snowflake?',
            answer: 'Stored Procedure: executes a program with SQL statements, DDL, DML, transaction control. Called with CALL. Can modify data. Use for: ETL orchestration, admin automation, multi-step workflows. UDF (User-Defined Function): takes input, returns one value per row. Called in SELECT. Cannot modify data. Use for: row-level transformations, custom calculations. UDTF (User-Defined Table Function): returns multiple rows per input. Called with TABLE(). Use for: exploding data, ML inference per row group, custom aggregations returning sets.',
          },
          {
            question: 'What is the difference between caller rights and owner rights procedures?',
            answer: 'Owner rights (default): the procedure executes with the privileges of the role that OWNS it, regardless of who calls it. Allows controlled data access: grant CALL to a low-privilege role without granting direct table access. Caller rights (EXECUTE AS CALLER): the procedure runs with the calling role\'s privileges. Use for: utility procedures that should respect the caller\'s permission boundary. Security risk: owner-rights procedures with broad owner role privileges are a lateral-movement vector — audit all EXECUTE AS OWNER procedures that touch PII.',
          },
          {
            question: 'How do you handle transactions inside a Snowflake stored procedure?',
            answer: 'Snowflake procedures support explicit transaction control. BEGIN TRANSACTION; ... COMMIT; or ROLLBACK; wraps a block. In Snowflake Scripting (SQL procedures), use: BEGIN; ... EXCEPTION WHEN ... DO ROLLBACK; END;. In Python/JavaScript: use the execute() API with BEGIN/COMMIT/ROLLBACK strings. Important: DDL statements (CREATE, ALTER, DROP) implicitly commit any open transaction — cannot include DDL in a transactional block. Each stored procedure call runs in its own implicit transaction by default if no explicit transaction is opened.',
          },
          {
            question: 'How do you pass arrays, objects, and complex types to procedures and UDFs?',
            answer: 'Use VARIANT as the parameter type for complex inputs. Caller passes: CALL my_proc(PARSE_JSON(\'[1, 2, 3]\')), procedure receives: VARIANT param. For Python UDFs/procedures: VARIANT maps to a Python dict or list automatically via the Snowpark type system. For returning complex types: RETURNS VARIANT and return an OBJECT_CONSTRUCT or Python dict. Typed arrays (ARRAY) and objects (OBJECT) can also be used but VARIANT is more flexible for ad-hoc shapes.',
          },
          {
            question: 'How do you write a Python UDF that uses a third-party package?',
            answer: 'In the CREATE FUNCTION statement: add PACKAGES = (\'pandas==2.0.0\', \'scikit-learn\') and set the RUNTIME_VERSION. Packages come from the Snowflake Anaconda channel (curated, security-reviewed list). For packages not in the Anaconda channel: upload the package as a zip to a stage and reference it with IMPORTS. If heavy ML inference is needed (pandas apply, sklearn predict), use a Snowpark-optimized warehouse for significantly better performance.',
          },
        ],
      },
      {
        title: 'Security, Performance, and Testing',
        type: 'qna',
        items: [
          {
            question: 'How do you test stored procedures and UDFs safely in Snowflake?',
            answer: 'For procedures: use a separate dev/staging database that mirrors production schema. Wrap procedure calls in an explicit transaction and rollback after testing: BEGIN; CALL my_proc(); SELECT * FROM affected_table; ROLLBACK; For UDFs: test with SELECT my_udf(test_col) FROM test_table LIMIT 100. For Python: develop locally with Snowpark session connected to dev, then deploy to Snowflake. Use DESCRIBE PROCEDURE and SHOW PROCEDURES to inspect deployed code.',
          },
          {
            question: 'What are the security risks of stored procedures and how do you mitigate them?',
            answer: 'Risk 1: overly privileged owner-rights procedures — an attacker with CALL privilege gains the owner role capabilities. Mitigation: minimize the owner role\'s privileges, use a dedicated service role. Risk 2: SQL injection via string concatenation in dynamic SQL. Mitigation: use parameterized queries, never concatenate user input directly into SQL strings. Risk 3: exfiltration via external stages in JavaScript procedures. Mitigation: audit procedures for PUT/GET commands, use network policies to block unauthorized external access.',
          },
          {
            question: 'When should you use a Python procedure vs a Snowpark Python DataFrame job?',
            answer: 'Python stored procedure: runs inside Snowflake, no external orchestration needed, called via CALL or from a Task. Best for: automated data transformations triggered by a schedule, admin automation, lightweight ML inference. Snowpark Python script (external): runs in your orchestration layer (Airflow, Glue), connects to Snowflake via the Snowpark session. Best for: complex orchestration with external dependencies, large-scale ML training, workflows that also interact with non-Snowflake systems.',
          },
        ],
      },
      {
        title: 'Stored Procedures & UDF Interview Prep Checklist',
        type: 'checklist',
        items: [
          'Know when to use CALL (procedure) vs SELECT (UDF) vs TABLE() (UDTF)',
          'Understand owner rights vs caller rights with a concrete security example',
          'Know the transaction behavior: DDL implicitly commits, explicit BEGIN/COMMIT/ROLLBACK',
          'Know supported languages: SQL, Python, JavaScript, Java, Scala for procedures',
          'Know how to use PACKAGES = (\'pkg\') for third-party Python dependencies',
          'Know the Snowpark-optimized warehouse use case: heavy Python/pandas/ML UDFs',
          'Be able to explain SQL injection risk in dynamic SQL procedures and how to prevent it',
          'Know DESCRIBE PROCEDURE and SHOW PROCEDURES for inspecting deployed code',
          'Understand VARIANT as the go-to parameter type for complex inputs',
          'Know how to safely test a procedure with BEGIN; CALL; ROLLBACK; pattern',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can Snowflake stored procedures replace a workflow orchestrator like Airflow?',
        answer: 'For simple, self-contained data pipelines within Snowflake, yes — Snowflake Tasks + stored procedures can schedule, chain, and conditionally branch workflows without Airflow. For complex scenarios (cross-system dependencies, complex retry logic, external API calls, many-task DAGs with dynamic branching), Airflow is still superior. The practical guideline: if the workflow only touches Snowflake objects and has < 10 steps, Tasks + procedures is simpler. More complex, or cross-system, use Airflow or a dedicated orchestrator.',
      },
      {
        question: 'What is the performance difference between JavaScript and Python UDFs in Snowflake?',
        answer: 'JavaScript UDFs: compiled and run natively within the Snowflake query engine, low overhead per row, good for simple row-level transformations. Python UDFs: run in a separate Python sandbox, higher startup overhead, but can leverage vectorized execution with pandas (process batches of rows at once) which is significantly faster for complex operations. For ML inference: Python UDFs are often 10–50× faster than equivalent JavaScript UDFs when using vectorized pandas apply. Always benchmark for your specific workload.',
      },
      {
        question: 'How do you handle errors and logging in Snowflake stored procedures?',
        answer: 'Error handling: use TRY/CATCH in JavaScript, try/except in Python, or EXCEPTION WHEN in Snowflake Scripting SQL procedures. Log errors by inserting into a dedicated log table: INSERT INTO procedure_log (procedure_name, error_msg, run_time) VALUES (...). For structured observability, use Snowflake\'s Event Table + SYSTEM$LOG / SYSTEM$TRACE functions to emit structured log events and spans that appear in the Snowsight Monitoring UI. Event Table logging is the production standard for procedure observability.',
      },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'snowflake-semi-structured-interview', 'snowflake-cortex-ai-interview'],
    relatedArticles: ['/articles/snowflake-interview-questions-answers-2026'],
  },
  {
    slug: 'snowflake-external-integrations-interview',
    title: 'Snowflake External Functions & Integrations — Expert Interview Questions',
    shortDescription: 'Expert questions on external functions, API integrations, external tables, external stages, and connecting Snowflake to external systems.',
    category: 'interview',
    difficulty: 'Advanced',
    lastUpdated: '2026-04-27',
    intro: "Snowflake **External Integrations** are the glue to the outside world: **External Functions** (call an AWS Lambda / Azure Function / GCP Cloud Function from SQL via an API Integration), **External Access Integrations** (let Snowpark UDFs/procs make outbound HTTPS calls to allow-listed hosts), **Storage Integrations** (secure access to S3 / ADLS / GCS without long-lived credentials), **Notification Integrations** (trigger Snowpipe, send events to SNS/EventBridge/Pub/Sub), **Catalog Integrations** (Iceberg REST / AWS Glue), and **Security Integrations** (SAML SSO, SCIM, OAuth).\n\nInterviewers probe: how does the network path work (Snowflake VPC → your VPC)? What's the auth model? What's the cost? When do you use an External Function vs Snowpark Container Services vs a UDF?\n\n### What interviewers probe\n\n**\"External Function — what's the path?\"** Answer: SQL calls `my_ext_func(...)`. Snowflake serializes args to JSON, POSTs to your API Gateway (registered via API Integration with IAM role auth). API Gateway invokes a Lambda. Lambda returns JSON. Snowflake deserializes and returns. Payload is batched (multiple rows per HTTP call) for efficiency. Typical overhead: 50-200ms per batch.\n\n**\"External Access Integration — what's the difference?\"** External Access Integration lets a Python/Java UDF or stored procedure make outbound HTTPS calls directly from the Snowflake compute sandbox, rather than going through a Lambda. You register allowed hosts and optional secrets. Use for: calling third-party APIs during a stored procedure, LLM APIs not on Cortex, webhook dispatch.\n\n**\"Storage Integration — why bother?\"** Without it, you'd have to store AWS access keys in Snowflake, which rotates badly and violates least-privilege. A Storage Integration creates a trust relationship where Snowflake assumes an IAM role (cross-account) for short-lived credentials per query. No long-lived secrets, easy rotation, explicit bucket/prefix scoping.",
    whenToUse: {
      use: [
        "You're interviewing for Snowflake integration / platform roles",
        "You're architecting Snowflake ↔ external-API integrations",
        "You're debugging IAM/OAuth/API-Gateway issues with External Functions",
        "You're prepping SnowPro Advanced: Architect",
        "You're setting up Storage or Notification Integrations and need the concepts"
      ],
      avoid: [
        "You need step-by-step setup guides — see Snowflake integration docs",
        "You need AWS/Azure/GCP fundamentals — learn cloud basics separately",
        "You're new to Snowflake — start with architecture",
        "You need Snowpark UDF patterns — see the Snowpark cheat sheet"
      ]
    },
    sections: [
      {
        title: 'Key Facts for External Integrations Interviews',
        type: 'tips',
        items: [
          'External functions call REST APIs during query execution — data LEAVES Snowflake with every call.',
          'API integration object establishes trust between Snowflake and an API Gateway (AWS, Azure, GCP).',
          'Snowflake batches rows (up to 1000 per request) and expects the API to return rows in the same batch format.',
          'External tables: read-only virtual tables over files in S3/GCS/Azure; no data is copied into Snowflake.',
          'External stage: pointer to a cloud storage location; used for COPY INTO, Snowpipe, and PUT/GET.',
          'Storage integration object: preferred over access keys for stage authentication (IAM role trust policy).',
          'Notification integration: connects Snowflake to SQS/SNS/Azure Event Grid for auto-ingest triggers.',
        ],
      },
      {
        title: 'External Functions and API Integrations',
        type: 'qna',
        items: [
          {
            question: 'What are external functions and when should you use them?',
            answer: 'External functions let Snowflake call external HTTP endpoints during query execution via API Gateway (AWS API Gateway, Azure API Management). SQL calls the function, Snowflake batches rows and sends them to the endpoint, the API processes and returns results. Use cases: ML model inference on an external service, geocoding/IP lookup enrichment APIs, sending notifications from SQL, calling proprietary services that cannot run inside Snowflake. Key caveat: data leaves Snowflake — governance, latency, and cost must be considered for every call.',
          },
          {
            question: 'Walk through setting up an external function end-to-end.',
            answer: 'Step 1: create an API integration: CREATE API INTEGRATION ext_api API_PROVIDER=aws_api_gateway API_AWS_ROLE_ARN=arn:... API_ALLOWED_PREFIXES=(https://...). Step 2: retrieve the Snowflake IAM principal and update your API Gateway resource policy to trust it. Step 3: create the function: CREATE EXTERNAL FUNCTION classify(text VARCHAR) RETURNS VARIANT API_INTEGRATION=ext_api AS \'https://api-id.execute-api.region.amazonaws.com/stage/classify\'. Step 4: call it: SELECT classify(description) FROM products. Snowflake sends batches of 1000 rows as JSON, expects JSON rows back.',
          },
          {
            question: 'What are the performance and cost considerations for external functions?',
            answer: 'Latency: 100–500ms per API call (per batch of 1000 rows). For 1M rows = 1000 batches = 100–500 seconds of network time minimum. Cost: Snowflake compute runs while waiting for API responses; external API compute/invocation costs apply. Mitigation: batch as large as possible (up to 1000 rows), cache results in a Snowflake table keyed on input hash, consider running bulk offline via Snowpark Python + external SDK instead of per-row SQL external function calls for large volumes.',
          },
          {
            question: 'What is the security model for external functions?',
            answer: 'API integration uses IAM role trust policy (AWS) or Managed Identity (Azure) — no credentials stored in Snowflake. Snowflake generates a unique IAM principal per API integration; the API Gateway resource policy trusts this specific principal. External function access is controlled by GRANT USAGE ON INTEGRATION and GRANT USAGE ON FUNCTION to roles. Network traffic goes over HTTPS. Data-in-transit is encrypted but the API endpoint owner can inspect the data — use for non-sensitive data or ensure the API provider meets your compliance requirements.',
          },
        ],
      },
      {
        title: 'External Tables, Stages, and Notification Integrations',
        type: 'qna',
        items: [
          {
            question: 'What are external tables and when should you use them over COPY INTO?',
            answer: 'External tables are read-only virtual tables pointing to files in a cloud storage location. Data is NOT copied into Snowflake — it is queried in place. Use when: data must stay in the external storage (compliance, data ownership), files are large and rarely queried (cost to copy outweighs query savings), or you need Snowflake SQL access to a data lake without full ingestion. Downside: slower than native tables (no micro-partition optimization), no caching, limited DML. Use COPY INTO when you query the data frequently — native tables are significantly faster.',
          },
          {
            question: 'How do storage integrations differ from using access keys for external stages?',
            answer: 'Access keys (AWS_KEY_ID + AWS_SECRET_KEY): stored in Snowflake metadata, need rotation, risk of credential leak. Storage integration: uses an IAM role trust policy — Snowflake\'s IAM principal assumes a role in your AWS account. No credentials stored, no rotation needed, follows AWS least-privilege IAM best practices. Storage integrations are the recommended approach for all production external stages. Access keys are only appropriate for quick testing or environments where IAM role trust is not available.',
          },
          {
            question: 'How does Snowflake auto-ingest work with S3 + SQS notifications?',
            answer: 'Setup: (1) Create a notification integration pointing to an SQS queue. (2) Configure the S3 bucket to send ObjectCreated events to the SQS queue. (3) Create a Snowpipe with AUTO_INGEST=TRUE referencing the stage and notification integration. When a new file lands in S3, an SQS message triggers Snowpipe automatically — no polling needed. Snowpipe loads the file via COPY INTO the target table within 30–120 seconds. Monitor via SNOWFLAKE.ACCOUNT_USAGE.PIPE_USAGE_HISTORY.',
          },
          {
            question: 'How do you query external tables efficiently and avoid full file scans?',
            answer: 'Partition pruning: define a partition column expression in the external table DDL (e.g., PARTITION BY (TO_DATE(SUBSTR(metadata$filename, ...)))). Snowflake uses the partition expression to skip irrelevant partitions on WHERE clauses. Without partitioning, every query scans all files. Additional tips: use columnar formats (Parquet over CSV), use small, consistently-sized files, co-locate files geographically (same region as Snowflake account), cluster file naming by partition value for predictable pruning.',
          },
        ],
      },
      {
        title: 'External Integrations Interview Prep Checklist',
        type: 'checklist',
        items: [
          'Know the external function setup steps: API integration → resource policy trust → CREATE EXTERNAL FUNCTION',
          'Understand batch format: Snowflake sends rows array JSON, expects rows array JSON back',
          'Know the latency/cost trade-off: 100–500ms per batch, cache results for repeated inputs',
          'Know storage integration vs access keys: IAM role trust (no stored credentials) is preferred',
          'Know external table partitioning for pruning and when to use external tables vs COPY INTO',
          'Know auto-ingest pipeline: S3 → SQS → notification integration → Snowpipe',
          'Know how to monitor Snowpipe: PIPE_USAGE_HISTORY, COPY_HISTORY',
          'Know the security model: GRANT USAGE ON INTEGRATION + GRANT USAGE ON FUNCTION for access control',
          'Know PUT/GET commands for moving files to/from external stages',
          'Know when external functions are unsuitable (large volume, sensitive data, latency-critical)',
        ],
      },
    ],
    faqs: [
      {
        question: 'When should you use an external function vs a Python UDF for calling an external service?',
        answer: 'External function: SQL-native invocation, no code deployment in Snowflake, best for existing REST APIs behind API Gateway. Python UDF: more flexible, can use the full Python ecosystem, vectorized batching with pandas, no API Gateway required. For ML inference: if your model is on an external endpoint (SageMaker, Azure ML), use external function. If you can package the model as a Python UDF with Snowflake Anaconda packages, Python UDF is lower latency and simpler. Python UDF keeps data inside Snowflake; external function does not.',
      },
      {
        question: 'What happens to an external table query if the underlying files are modified or deleted?',
        answer: 'If a file referenced by an external table is deleted, queries that scan that partition will fail with a file-not-found error. If a file is modified in place (overwritten), the external table may return stale or inconsistent data because Snowflake caches file metadata. Best practice: never modify files in place — use append-only storage patterns (new file per batch). Run ALTER EXTERNAL TABLE REFRESH to sync Snowflake metadata with the current storage state after adding or removing files.',
      },
      {
        question: 'How do you secure access to an external stage that stores sensitive data?',
        answer: 'Use a storage integration with a least-privilege IAM role (read-only for ingest, no LIST on unrelated prefixes). Scope the IAM policy to the specific S3 prefix, not the full bucket. Encrypt files at rest with SSE-S3 or SSE-KMS (Snowflake handles decryption via the IAM role). In Snowflake: grant USAGE on the stage only to roles that need it — COPY INTO or Snowpipe access grants are separate from stage grants. Audit stage access via ACCESS_HISTORY and COPY_HISTORY. Rotate IAM role trust policy if the Snowflake account is migrated.',
      },
    ],
    relatedSlugs: ['snowflake-interview-questions', 'snowflake-snowpipe-streaming-interview', 'snowflake-stored-procedures-interview'],
    relatedArticles: ['/articles/snowflake-interview-questions-answers-2026'],
  },

  // ────────────────────────────────────────────
  // 25. Python for Data Engineers Cheat Sheet
  // ────────────────────────────────────────────
  {
    slug: 'python-for-data-engineers',
    title: 'Python for Data Engineers Cheat Sheet',
    shortDescription: 'Essential Python patterns for data engineering: pandas, generators, Snowflake connections, production-safe ETL scripts and pipeline testing.',
    category: 'programming',
    difficulty: 'Intermediate',
    lastUpdated: '2026-12-19',
    intro: "Python is the **lingua franca of data engineering** in 2026: orchestration (Airflow, Dagster, Prefect), transformation (Snowpark, PySpark, dbt Python models), ML (scikit-learn, PyTorch, XGBoost), data movement (pandas, Polars, DuckDB for local ETL), and gluing it all together. A strong DE doesn't need to be a Python expert, but should be fluent in a specific set of idioms: **typing hints**, **dataclasses / pydantic**, **context managers**, **async/await** (for I/O-bound work), **pandas + polars fundamentals**, and **testing with pytest**.\n\nThis cheat sheet is the DE-relevant subset: not every Python feature, just the ones you reach for weekly. Organized by category so you can jump to \"file I/O\", \"connecting to a database\", \"working with JSON\", etc.\n\n### Where DEs trip up on Python\n\n**(1) Virtual environments and dependency management**. Use `uv` (2026 default, ~100× faster than pip) or `poetry` for anything beyond toy scripts. Never install to system Python. `pyproject.toml` is the standard; `requirements.txt` is legacy-but-still-common.\n\n**(2) pandas perf traps**. `df.iterrows()` is 100× slower than vectorized operations. `df.apply()` with a Python function is slower than native pandas ops. For datasets >10GB, switch to **Polars** (much faster, similar API) or **DuckDB** (embedded analytics engine, SQL over pandas/arrow/parquet).\n\n**(3) f-strings for SQL is a SQL injection waiting to happen**. Use parameterized queries with your database driver (e.g., `cursor.execute(\"SELECT * FROM t WHERE id = %s\", (user_id,))`). Only use f-strings for fixed structural SQL, never user input.\n\n**(4) async/await for I/O, multiprocessing for CPU**. Async = great for hundreds of concurrent HTTP calls or DB queries. Bad for CPU-bound loops — you need `multiprocessing` or Cython/Rust bindings there. Know the difference.",
    whenToUse: {
      use: [
        "You're a DE-ing in Python and want a daily reference",
        "You're transitioning from SQL-only to Python-augmented DE",
        "You're prepping DE interviews with Python coding rounds",
        "You're writing Airflow DAGs, Snowpark UDFs, or dbt Python models",
        "You're upgrading from pandas to Polars/DuckDB for perf"
      ],
      avoid: [
        "You need Python fundamentals — use a general Python tutorial",
        "You need web-dev Python (Django, FastAPI) — different discipline",
        "You need ML-deep Python — see machine-learning skill",
        "You need PySpark specifics — see the PySpark cheat sheet"
      ]
    },
    sections: [
      {
        title: 'Core Libraries Every Data Engineer Needs',
        type: 'table',
        columns: ['Library', 'Use Case', 'Install'],
        items: [
          ['pandas', 'In-memory tabular transforms under ~5GB', 'pip install pandas'],
          ['polars', 'Faster pandas alternative, lazy eval, Arrow-native', 'pip install polars'],
          ['pyarrow', 'Columnar memory format, Parquet read/write', 'pip install pyarrow'],
          ['snowflake-connector-python', 'Connect to Snowflake, fetch_pandas_all()', 'pip install snowflake-connector-python[pandas]'],
          ['snowflake-snowpark-python', 'Push computation to Snowflake warehouse', 'pip install snowflake-snowpark-python'],
          ['sqlalchemy', 'Generic DB abstraction (Postgres, MySQL, Snowflake)', 'pip install sqlalchemy'],
          ['boto3', 'AWS S3 / Secrets Manager / Glue', 'pip install boto3'],
          ['pydantic', 'Runtime data validation, schema contracts', 'pip install pydantic'],
          ['great-expectations', 'Data quality testing framework', 'pip install great-expectations'],
          ['pytest', 'Unit + integration tests for pipelines', 'pip install pytest'],
        ],
      },
      {
        title: 'Production-Safe Snowflake Connection Pattern',
        type: 'code',
        language: 'python',
        code: `import os
import snowflake.connector
from contextlib import contextmanager

@contextmanager
def snowflake_conn():
    """Always close connection, even on error."""
    conn = snowflake.connector.connect(
        account=os.environ['SF_ACCOUNT'],
        user=os.environ['SF_USER'],
        password=os.environ['SF_PASSWORD'],
        warehouse=os.environ['SF_WAREHOUSE'],
        database=os.environ['SF_DATABASE'],
        schema=os.environ['SF_SCHEMA'],
        role=os.environ['SF_ROLE'],
        client_session_keep_alive=False,
    )
    try:
        yield conn
    finally:
        conn.close()

def run_query(sql: str, params: dict | None = None):
    with snowflake_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(sql, params or {})
            return cur.fetchall()

# Parameterized query (SQL-injection safe)
rows = run_query(
    "SELECT * FROM orders WHERE customer_id = %(cid)s AND order_date >= %(d)s",
    {"cid": 12345, "d": "2026-01-01"},
)`,
      },
      {
        title: 'Efficient Pandas Patterns',
        type: 'code',
        language: 'python',
        code: `import pandas as pd

# Read Parquet (10-100x faster than CSV)
df = pd.read_parquet('s3://bucket/orders.parquet')

# Specify dtypes to cut memory 50%+
df = pd.read_csv('data.csv', dtype={
    'order_id': 'int32',
    'amount': 'float32',
    'status': 'category',
})

# Vectorize — NEVER iterate row-by-row
# BAD:   for idx, row in df.iterrows(): ...
# GOOD:  df['total'] = df['qty'] * df['price']

# Use assign() for readable chained transforms
clean = (
    df
    .query('amount > 0')
    .assign(
        order_month=lambda d: d['order_date'].dt.to_period('M'),
        is_big=lambda d: d['amount'] > 1000,
    )
    .groupby('order_month', as_index=False)
    .agg(revenue=('amount', 'sum'), orders=('order_id', 'count'))
)

# Process giant files in chunks
for chunk in pd.read_csv('huge.csv', chunksize=100_000):
    processed = chunk.pipe(transform).pipe(validate)
    processed.to_parquet(f'out/{chunk.index[0]}.parquet')`,
      },
      {
        title: 'Generators & Memory-Efficient Iteration',
        type: 'code',
        language: 'python',
        code: `# Stream rows from Snowflake without loading all into memory
def stream_query(sql: str, batch_size: int = 10_000):
    with snowflake_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(sql)
            while True:
                rows = cur.fetchmany(batch_size)
                if not rows:
                    break
                yield from rows

# Consumer uses constant memory no matter the table size
for row in stream_query("SELECT * FROM huge_table"):
    process(row)

# Batch generator for bulk inserts
from itertools import islice
def batched(iterable, n):
    it = iter(iterable)
    while (batch := list(islice(it, n))):
        yield batch

# Bulk write 1000 rows at a time
for batch in batched(records, 1000):
    cursor.executemany(INSERT_SQL, batch)`,
      },
      {
        title: 'Testing Data Pipelines',
        type: 'code',
        language: 'python',
        code: `# test_transforms.py
import pandas as pd
import pytest
from my_pipeline import clean_orders

def test_clean_orders_removes_negative_amounts():
    raw = pd.DataFrame({
        'order_id': [1, 2, 3],
        'amount': [100.0, -5.0, 250.0],
    })
    result = clean_orders(raw)
    assert len(result) == 2
    assert (result['amount'] > 0).all()

def test_clean_orders_preserves_schema():
    raw = pd.DataFrame({'order_id': [1], 'amount': [100.0]})
    result = clean_orders(raw)
    assert set(result.columns) == {'order_id', 'amount', 'order_month'}

@pytest.mark.parametrize("amount,expected", [
    (0.01, True), (999.99, True), (1000.01, False), (-1, False),
])
def test_valid_amount(amount, expected):
    assert is_valid_amount(amount) is expected

# Run: pytest -v --cov=my_pipeline --cov-report=term-missing`,
      },
      {
        title: 'Production Pipeline Best Practices',
        type: 'tips',
        items: [
          'Never hardcode credentials — use environment variables, AWS Secrets Manager, or Snowflake key-pair auth',
          'Always use parameterized queries (%(name)s or %s) — never f-string SQL (SQL injection risk)',
          'Wrap connections in context managers (with statement) so they close even on exception',
          'Use logging, not print() — configure root logger with JSON formatter for production',
          'Validate input schemas with pydantic BaseModel — fail fast on bad data',
          'Prefer Parquet over CSV for intermediate files: 10-100x faster I/O, preserves dtypes',
          'Use Snowpark DataFrames when possible — pushes compute to Snowflake, avoids data egress',
          'Pin dependencies in requirements.txt or pyproject.toml — unpinned versions break builds silently',
          'Add retries with exponential backoff for network calls (tenacity library)',
          'Write tests before productionizing — pytest + moto (mock AWS) + testcontainers (real Postgres)',
        ],
      },
      {
        title: "Standard-Library & Pattern Toolkit",
        type: "table",
        columns: ["Tool", "Use it for", "Example"],
        items: [
          ["pathlib", "Paths without string surgery", "Path('data') / 'orders.parquet'"],
          ["dataclasses", "Typed config and record shapes", "@dataclass(frozen=True) class RunConfig: ..."],
          ["logging", "Structured, leveled logs over print()", "logger = logging.getLogger(__name__)"],
          ["argparse / typer", "CLI entry points for pipeline scripts", "python -m pipeline --date 2026-12-18"],
          ["tenacity", "Retries with exponential backoff", "@retry(wait=wait_exponential(), stop=stop_after_attempt(5))"],
          ["httpx / requests", "API ingestion with timeouts", "httpx.get(url, timeout=30).raise_for_status()"],
          ["duckdb", "SQL over local Parquet/CSV, no server", "duckdb.sql(\"SELECT * FROM 'orders.parquet'\")"],
          ["itertools.batched (3.12+)", "Fixed-size batches for bulk writes", "for batch in batched(records, 1000): ..."],
        ],
      },
      {
        title: "Production Python Pipeline Checklist",
        type: "checklist",
        items: [
          { label: "Dependencies pinned, environment reproducible", detail: "pyproject.toml + lockfile (uv/poetry); never install into system Python.", checked: true },
          { label: "Secrets from env or a secret manager", detail: "Key-pair auth for Snowflake service users; no credentials in code or notebooks.", checked: true },
          { label: "Parameterized SQL only", detail: "Driver placeholders (%(name)s / %s), never f-string interpolation of values.", checked: true },
          { label: "Connections and files in context managers", detail: "with blocks close on exception paths, not just the happy path.", checked: true },
          { label: "Idempotent, restartable runs", detail: "Re-running a date overwrites or merges that partition; it never double-loads.", checked: true },
          { label: "Tests cover transforms, not just imports", detail: "pytest on the pure functions with small DataFrames; parametrize edge cases.", checked: true },
        ],
      },
    ],
    faqs: [
      { question: 'Should I use pandas or Snowpark for data engineering?', answer: 'Use Snowpark when your data lives in Snowflake and transformations are SQL-expressible — compute runs on the Snowflake warehouse, no data egress, scales to billions of rows. Use pandas for local transforms under ~5GB, or when you need libraries like scikit-learn that require Python objects. Rule: if you find yourself pulling a large table out of Snowflake only to transform and push it back, switch to Snowpark.' },
      { question: 'Why is my pandas script slow on a 2GB CSV?', answer: 'Common fixes: (1) Read Parquet instead of CSV — 10-100x faster. (2) Specify dtypes on read to avoid object columns. (3) Use category dtype for low-cardinality strings. (4) Vectorize operations — iterrows() is 100x slower than column arithmetic. (5) If still slow, switch to polars (lazy evaluation, multi-core). (6) For over 10GB, push compute to Snowflake via Snowpark.' },
      { question: 'How do I handle secrets in Python data pipelines?', answer: 'Use environment variables loaded from a secret manager at runtime: AWS Secrets Manager, Azure Key Vault, or Snowflake key-pair authentication. Never commit credentials to git. In CI/CD use GitHub Actions secrets or Vault. For local dev use a .env file with python-dotenv (gitignored). For Snowflake specifically, prefer key-pair auth over passwords — it is more secure and does not expire.' },
      { question: 'What is the best way to unit-test a data pipeline?', answer: 'Separate pure transform logic (deterministic functions taking a DataFrame, returning a DataFrame) from I/O (read/write). Unit-test the transforms with small fixture DataFrames using pytest. Mock external services with moto (AWS) or responses (HTTP). Use testcontainers or a real Snowflake test account for integration tests. Target about 80% coverage on transform logic and 100% on critical financial/compliance calculations.' },
      { question: 'When should I use generators instead of lists?', answer: 'Use generators when processing data larger than memory (streaming from Snowflake, reading large files line by line), when you only need the result once (no re-iteration needed), or when you want lazy evaluation. Use lists when you need len(), indexing, or multiple iterations. Generators use O(1) memory regardless of data size — critical for pipelines processing millions of rows.' },
      { question: 'How do I structure a production ETL Python project?', answer: 'Standard layout: src/pipeline/{extract,transform,load}.py for stages, src/pipeline/config.py for settings (pydantic-settings), src/pipeline/io/ for external connectors, tests/ mirroring src, pyproject.toml pinning deps, Dockerfile for deployment. Keep main.py thin — just wiring. Use dependency injection for connections so tests can inject mocks.' },
      { question: 'Polars vs pandas — which should I pick in 2026?', answer: 'Polars is faster (Rust + multi-core), uses less memory, and has a cleaner API, but the ecosystem (scikit-learn, plotting libraries, tutorials) is smaller. Pick polars for new ETL work especially over 1GB where speed matters. Stay with pandas when integrating with an existing pandas codebase, using scikit-learn heavily, or onboarding junior engineers — pandas has more Stack Overflow answers.' },
      { question: 'How do I retry failed API calls gracefully?', answer: 'Use the tenacity library: @retry(stop=stop_after_attempt(5), wait=wait_exponential(multiplier=1, max=60)) decorator retries on exception with exponential backoff. Only retry idempotent operations. Set a circuit breaker for chronic failures. Log each retry attempt so you can alert when retries exceed normal baseline.' },
    ],
    relatedSlugs: ['pyspark', 'dbt-commands', 'snowflake-sql', 'data-engineering-interview-questions'],
    relatedArticles: ['/articles/snowflake-cortex-code-dbt-optimization-guide', '/articles/build-mcp-server-python-fastmcp'],
  },

  // ────────────────────────────────────────────
  // 26. PySpark / Spark SQL Cheat Sheet
  // ────────────────────────────────────────────
  {
    slug: 'pyspark',
    title: 'PySpark & Spark SQL Cheat Sheet',
    shortDescription: 'PySpark DataFrame API, Spark SQL, window functions, partitioning, caching, and performance tuning for production data pipelines.',
    category: 'programming',
    difficulty: 'Intermediate',
    lastUpdated: '2026-04-16',
    intro: "**PySpark** is the Python API for **Apache Spark** — the distributed processing engine that still powers most large-scale batch data workloads outside of cloud-native warehouses. In 2026 it shows up in three main places: **Databricks notebooks**, **EMR / Glue / Dataproc** batch jobs, and as a reference API that other engines (Snowpark Connect, BigQuery Spark, Dataproc Serverless) have adopted as a compatibility target.\n\nThis cheat sheet is focused on the daily-use subset: **DataFrame operations** (select, filter, join, groupBy, agg, window), **I/O** (read/write parquet, CSV, JSON, Delta, Iceberg), **SQL interop** (spark.sql, temp views), **UDFs** (regular, pandas UDFs, vectorized), **partitioning** (repartition, coalesce, bucketing), and **performance patterns** (broadcast joins, skew handling, caching).\n\n### What separates senior PySpark engineers\n\n**(1) Understanding lazy evaluation**. PySpark DataFrame ops are lazy — they build a logical plan, not data. Only actions (show, count, collect, write) trigger execution. This means you can chain 20 transformations without paying any cost until the action. Corollary: `df.count()` in a loop triggers 20 executions; cache first or rethink the pattern.\n\n**(2) Reading the Spark UI**. The DAG tab and Stages tab show you stages, tasks, shuffle sizes, skew. If one task takes 10× longer than others, you have skew — typically a groupBy on a highly-skewed key. Fix: salt the key, use broadcast join, or use skew join hints (Spark 3+).\n\n**(3) Picking the right join strategy**. Broadcast join = small table fits in executor memory, no shuffle; Spark auto-broadcasts up to ~10MB by default (`spark.sql.autoBroadcastJoinThreshold`). Sort-merge join = default for large-large; requires shuffle. Shuffle hash join = rare, usually worse than SMJ. Use `.hint('broadcast')` to force when you know better than the optimizer.\n\n**(4) Pandas UDFs beat regular UDFs**. Regular Python UDFs serialize row-by-row (slow). Pandas UDFs (aka vectorized UDFs) operate on pandas Series/DataFrames in batches via Apache Arrow — 10-100× faster. Use `@pandas_udf` decorator.",
    whenToUse: {
      use: [
        "You're authoring or debugging PySpark jobs",
        "You're using Databricks notebooks",
        "You're prepping Spark-heavy DE interviews",
        "You're tuning Spark perf (broadcasts, skew, shuffle)",
        "You're comparing Snowpark vs PySpark for a migration decision"
      ],
      avoid: [
        "You need Spark cluster ops (YARN, Kubernetes) — see platform docs",
        "You need non-PySpark Spark (Scala, SQL-only) — API differs",
        "You're new to Spark — start with the Spark core concepts",
        "You need Snowpark-specific patterns — see Snowpark Python cheat sheet"
      ]
    },
    sections: [
      {
        title: 'DataFrame API Essentials',
        type: 'code',
        language: 'python',
        code: `from pyspark.sql import SparkSession, functions as F, Window

spark = (
    SparkSession.builder
    .appName("orders-etl")
    .config("spark.sql.adaptive.enabled", "true")
    .config("spark.sql.adaptive.coalescePartitions.enabled", "true")
    .getOrCreate()
)

# Read sources
orders = spark.read.parquet("s3://bucket/orders/")
customers = spark.read.format("delta").load("s3://bucket/customers/")

# Transform
clean = (
    orders
    .filter(F.col("amount") > 0)
    .withColumn("order_month", F.date_trunc("month", F.col("order_date")))
    .withColumn("is_big", F.col("amount") > 1000)
    .join(customers, "customer_id", "left")
    .select("order_id", "customer_id", "amount", "order_month", "country")
)

# Aggregate
monthly = (
    clean.groupBy("order_month", "country")
    .agg(
        F.sum("amount").alias("revenue"),
        F.count("order_id").alias("orders"),
        F.countDistinct("customer_id").alias("unique_customers"),
    )
)

# Write (partitioned)
(monthly.write
    .mode("overwrite")
    .partitionBy("order_month")
    .format("delta")
    .save("s3://bucket/monthly_summary/"))`,
      },
      {
        title: 'Window Functions',
        type: 'code',
        language: 'python',
        code: `from pyspark.sql import Window, functions as F

# Running total per customer, ordered by date
w_running = Window.partitionBy("customer_id").orderBy("order_date") \\
    .rowsBetween(Window.unboundedPreceding, Window.currentRow)

df = orders.withColumn("lifetime_spend", F.sum("amount").over(w_running))

# Rank orders within customer (1 = largest)
w_rank = Window.partitionBy("customer_id").orderBy(F.desc("amount"))
df = df.withColumn("order_rank", F.row_number().over(w_rank))

# 7-day rolling average (requires ordered time window)
w_rolling = Window.partitionBy("customer_id") \\
    .orderBy(F.col("order_date").cast("long")) \\
    .rangeBetween(-6 * 86400, 0)  # 6 days before to current

df = df.withColumn("avg_7d", F.avg("amount").over(w_rolling))

# Lag / Lead for change detection
w_seq = Window.partitionBy("customer_id").orderBy("order_date")
df = df.withColumn("prev_amount", F.lag("amount").over(w_seq))
df = df.withColumn("amount_change", F.col("amount") - F.col("prev_amount"))`,
      },
      {
        title: 'Join Strategies & When Spark Picks Each',
        type: 'table',
        columns: ['Strategy', 'When Used', 'How to Force'],
        items: [
          ['Broadcast Hash Join', 'Small side under spark.sql.autoBroadcastJoinThreshold (default 10MB)', 'F.broadcast(small_df) hint'],
          ['Sort-Merge Join', 'Both sides large, sortable by join key', 'Default for large joins'],
          ['Shuffle Hash Join', 'One side fits in memory per partition', 'Rare, AQE chooses'],
          ['Broadcast Nested Loop', 'Non-equi joins with a small side', 'F.broadcast() + non-equal condition'],
          ['Cartesian Product', 'No join condition (danger)', 'crossJoin() — use with extreme care'],
        ],
      },
      {
        title: 'Spark SQL — Common Patterns',
        type: 'code',
        language: 'sql',
        code: `-- Register DataFrame as a temp view
-- orders.createOrReplaceTempView("orders")

-- Rank top-5 customers per country by revenue
SELECT *
FROM (
  SELECT
    country,
    customer_id,
    SUM(amount) AS revenue,
    RANK() OVER (PARTITION BY country ORDER BY SUM(amount) DESC) AS rnk
  FROM orders
  GROUP BY country, customer_id
)
WHERE rnk <= 5;

-- Pivot monthly revenue by country
SELECT * FROM orders
PIVOT (
  SUM(amount) FOR country IN ('US', 'UK', 'DE', 'IN')
);

-- Explode array column into rows
SELECT order_id, item
FROM orders
LATERAL VIEW EXPLODE(items) t AS item;

-- Broadcast a small lookup
SELECT /*+ BROADCAST(c) */ o.*, c.country
FROM orders o JOIN customers c ON o.customer_id = c.customer_id;`,
      },
      {
        title: 'Performance Tuning Checklist',
        type: 'tips',
        items: [
          'Enable Adaptive Query Execution (AQE): spark.sql.adaptive.enabled=true — auto-coalesces partitions and handles skew',
          'Partition by low-cardinality columns (country, month) — NOT by user_id (too granular, creates millions of files)',
          'Use broadcast joins for dimension tables under 100MB: F.broadcast(dim_df)',
          'Cache DataFrames reused 3+ times: df.cache() then df.count() to materialize',
          'Prefer DataFrame API over RDD API — Catalyst optimizer only works on DataFrames',
          'Avoid collect() on big data — brings all rows to driver and OOMs. Use write() instead',
          'Set spark.sql.shuffle.partitions based on data size: target ~128MB per partition',
          'Handle skew with salting: add random_key, aggregate, then aggregate again',
          'Use columnar formats (Parquet, Delta, Iceberg) — predicate pushdown + column pruning',
          'Monitor Spark UI Stages tab — look for skewed tasks (one task 10x slower than others)',
        ],
      },
      {
        title: 'Common Interview Q&A',
        type: 'qna',
        items: [
          { question: 'What is the difference between narrow and wide transformations?', answer: 'Narrow transformations (map, filter, union) produce child partitions that depend on exactly one parent partition — no shuffle. Wide transformations (groupBy, join, distinct) require data from multiple partitions — triggers a shuffle which writes intermediate data to disk and reads it over the network. Wide transforms are expensive; minimize them by filtering/projecting before grouping.' },
          { question: 'How do you handle data skew?', answer: 'Symptoms: one task runs 10-100x slower than peers in the same stage. Fixes: (1) Enable AQE skew join: spark.sql.adaptive.skewJoin.enabled=true — automatically splits skewed partitions. (2) Salting: add a random prefix to the skewed key, group, then group again without salt. (3) Broadcast the smaller side if possible. (4) Isolate hot keys and process separately. (5) Increase spark.sql.shuffle.partitions so skewed data spreads further.' },
          { question: 'cache() vs persist() — what is the difference?', answer: 'cache() is shorthand for persist(StorageLevel.MEMORY_AND_DISK). persist() accepts any StorageLevel: MEMORY_ONLY (fastest, risk OOM), MEMORY_AND_DISK (default), DISK_ONLY (slowest but safe), MEMORY_ONLY_SER (serialized, saves memory), OFF_HEAP (avoids GC). Always call an action after cache() (e.g., df.count()) to materialize it. Unpersist when no longer needed to free memory.' },
          { question: 'When should you use PySpark vs pandas vs Snowpark?', answer: 'PySpark: data over 100GB, distributed compute needed, Delta/Iceberg workloads on Databricks/EMR. Pandas: under 5GB in-memory, rich Python ecosystem, single-node. Snowpark: data already in Snowflake — pushes compute to Snowflake warehouse, no egress, uses Snowflake governance. For Snowflake-centric stacks, Snowpark usually beats PySpark on ops simplicity and cost.' },
        ],
      },
    ],
    faqs: [
      { question: 'What Spark cluster configuration should I start with?', answer: 'Rule of thumb: executor memory 4-8GB, executor cores 4-5 (higher values hurt parallelism due to JVM GC), driver memory 2x the largest broadcast. Set spark.sql.shuffle.partitions to ~2-3x the total cores. Enable AQE so Spark auto-tunes partition counts. Start with 4 executors, scale based on stage duration. For Databricks, use job clusters (terminate after run) not all-purpose clusters.' },
      { question: 'Why is my Spark job OOMing on the driver?', answer: 'Common causes: (1) collect() or toPandas() on a large DataFrame brings all rows to driver — replace with write(). (2) Broadcasting a DataFrame too large (>100MB). (3) Accumulators collecting too much data. (4) Large number of files in a partitioned read (driver builds file list in memory). Fix: increase spark.driver.memory, avoid collect(), use checkpoint() to truncate lineage on iterative jobs.' },
      { question: 'Parquet vs Delta vs Iceberg for Spark — which?', answer: 'Parquet: open columnar format, read/write only — no ACID, no time travel. Delta Lake: Parquet + transaction log + ACID + schema evolution, best on Databricks. Iceberg: open table format with ACID + time travel + hidden partitioning, broad engine support (Spark, Trino, Snowflake, Flink). Pick Delta if on Databricks, Iceberg if you want multi-engine portability (Snowflake + Spark + Trino reading same data).' },
      { question: 'How do you pass configs to spark-submit in production?', answer: 'Three ways: (1) CLI flags: spark-submit --conf spark.executor.memory=8g app.py. (2) spark-defaults.conf file — baseline cluster settings. (3) In code: SparkSession.builder.config(...). Precedence (highest to lowest): code > CLI > config file. For sensitive values use spark.kubernetes.driver.secrets or environment variables, never commit to git.' },
      { question: 'repartition() vs coalesce() — when to use each?', answer: 'repartition(N) does a full shuffle to produce exactly N partitions — use when increasing partition count or rebalancing skewed data. coalesce(N) merges existing partitions without shuffle — use only when reducing partition count (e.g., before writing out). coalesce is cheaper but can create uneven partitions. For output: coalesce(1) only for tiny result sets; for large output, repartition on the partition column.' },
      { question: 'How do I debug a slow PySpark job?', answer: 'Workflow: (1) Open Spark UI — Stages tab, find the slowest stage. (2) Check Summary Metrics — is one task much slower? (skew). (3) Check Input Size / Shuffle Read — is data being re-read? (cache missing). (4) Check SQL tab — look at the physical plan for BroadcastExchange, SortMergeJoin, filters pushed down. (5) Check DAG visualization — excessive stages = unnecessary shuffles. Common wins: add broadcast hint, enable AQE, pre-filter before join.' },
      { question: 'How are Spark UDFs different from built-in functions?', answer: 'Built-in functions (F.col, F.sum, F.date_trunc) run in the JVM and are optimized by Catalyst — fastest. Python UDFs serialize each row to Python and back — 10-100x slower due to serialization. Pandas UDFs (vectorized, F.pandas_udf) send Arrow batches to Python — much faster than regular UDFs. Rule: always prefer built-ins. If you must write custom logic, use pandas UDFs over Python UDFs.' },
    ],
    relatedSlugs: ['python-for-data-engineers', 'databricks', 'sql-window-functions', 'data-engineering-interview-questions'],
    relatedArticles: ['/articles/build-mcp-server-python-fastmcp', '/articles/dbt-projects-snowflake-structure'],
  },

  // ────────────────────────────────────────────
  // 27. AWS for Data Engineers Cheat Sheet
  // ────────────────────────────────────────────
  {
    slug: 'aws-for-data-engineers',
    title: 'AWS for Data Engineers Cheat Sheet',
    shortDescription: 'Essential AWS services for data engineering: S3, Glue, Lambda, Step Functions, Athena, IAM, and common architecture patterns with cost tips.',
    category: 'cloud',
    difficulty: 'Intermediate',
    lastUpdated: '2026-04-16',
    intro: "AWS is the dominant cloud for data engineering workloads in 2026, and the DE-relevant surface is smaller than the full AWS catalog: **S3** (object storage, lake of record), **Glue** (catalog + ETL), **Athena** (SQL over S3), **Redshift** (warehouse), **EMR** (managed Spark/Hadoop), **MWAA** (managed Airflow), **Kinesis** (streaming), **Lambda** (serverless compute), **IAM** (access control — touches everything), and the supporting cast of **Lake Formation**, **DMS**, **Step Functions**, **EventBridge**, **SNS/SQS**, **Secrets Manager**, **CloudWatch**, and **CloudTrail**.\n\nThis cheat sheet is focused on the services DEs touch daily and the patterns that actually matter — not every AWS service, just the ones that show up in pipelines, interviews, and production incidents.\n\n### The decisions that matter\n\n**(1) S3 layout + partitioning dictates cost and perf for years**. Get it wrong up front, pay forever. Rules: partition by event date (not ingestion date) for time-series; keep partition values low-cardinality (100s, not millions); use Hive-style paths (`year=2026/month=04/day=28/`) so Athena/Glue crawlers pick them up automatically.\n\n**(2) Glue Catalog is the metadata backbone**. Every AWS query engine (Athena, Redshift Spectrum, EMR, Lake Formation) reads from Glue Catalog. Keep it clean: use Iceberg or Delta via Glue for transactional lakehouse; keep schema evolution deliberate (renaming columns in a Glue table without updating queries breaks them silently).\n\n**(3) IAM = the ulcer of AWS DE**. Least-privilege is hard; most teams end up with overly-broad roles. Pattern: per-pipeline IAM role + per-bucket/prefix resource policies + SCP at the org level for guardrails. Use **IAM Access Analyzer** to find unused perms.\n\n**(4) Lambda vs ECS vs EMR vs Glue for compute**. Lambda: event-driven, <15 min, <10GB memory. Glue: Spark jobs without cluster mgmt, per-minute billing. EMR: big Spark at scale, cheaper per-core but operational overhead. ECS/Fargate: containers for custom runtimes.",
    whenToUse: {
      use: [
        "You're a DE working on AWS and need a reference across services",
        "You're prepping DE interviews where AWS comes up",
        "You're planning S3 layout, Glue catalog, or IAM roles",
        "You're choosing compute (Lambda vs Glue vs EMR vs ECS) for a workload",
        "You're migrating from another cloud and want the AWS equivalents"
      ],
      avoid: [
        "You need the full AWS cert content — use AWS training",
        "You need app-dev (EC2, ELB, RDS) fundamentals — different audience",
        "You're new to cloud — start with S3, IAM, and a managed service",
        "You need GCP/Azure equivalents — use those cheat sheets"
      ]
    },
    sections: [
      {
        title: 'Core Services Map',
        type: 'table',
        columns: ['Service', 'Purpose', 'When to Use'],
        items: [
          ['S3', 'Object storage (the data lake)', 'All raw data, Parquet/Iceberg tables, intermediate files'],
          ['Glue Data Catalog', 'Hive-compatible metastore', 'Central schema store for Athena, EMR, Redshift Spectrum'],
          ['Glue ETL', 'Serverless Spark jobs', 'PySpark ETL when you want managed clusters'],
          ['Glue Crawlers', 'Auto-discover schemas', 'New sources where schema is unknown / evolving'],
          ['Lambda', 'Short-lived (<15 min) serverless functions', 'S3 triggers, API handlers, lightweight ETL'],
          ['Step Functions', 'Serverless workflow orchestration', 'ETL DAGs without managing Airflow'],
          ['Athena', 'Serverless SQL on S3', 'Ad-hoc queries, $5/TB scanned'],
          ['Redshift / Redshift Serverless', 'Cloud data warehouse', 'BI, large analytics workloads'],
          ['EMR / EMR Serverless', 'Managed Hadoop/Spark', 'Heavy Spark jobs, full cluster control'],
          ['MSK / Kinesis', 'Streaming (Kafka / proprietary)', 'Real-time ingestion pipelines'],
          ['IAM', 'Identity & access control', 'Everything — least-privilege roles, service roles'],
          ['Secrets Manager', 'Credential storage with rotation', 'DB passwords, API keys'],
        ],
      },
      {
        title: 'S3 Cost & Performance Patterns',
        type: 'tips',
        items: [
          'Use Parquet + Snappy compression — 10x smaller than CSV, 10x faster query',
          'Partition keys: date first (year=/month=/day=) then low-cardinality filters — enables partition pruning in Athena/Spark',
          'Avoid thousands of tiny files (< 64MB each) — compaction is mandatory; target 128MB-1GB per file',
          'Enable S3 Intelligent-Tiering for unknown access patterns — auto-moves cold data to cheaper tiers',
          'S3 lifecycle rules: move to Glacier after 90 days, delete raw logs after 365 days',
          'Enable S3 Access Logging + GuardDuty for exfiltration detection',
          'Use S3 Select / Athena for predicate pushdown instead of scanning full files',
          'Multi-part upload for files > 100MB; single PUT limit is 5GB',
          'Cross-region replication for DR; S3 Batch Operations for mass reprocessing',
          'Request rate: 3500 PUT and 5500 GET per prefix per second — shard prefixes for higher throughput',
        ],
      },
      {
        title: 'Glue ETL Job Skeleton (PySpark)',
        type: 'code',
        language: 'python',
        code: `import sys
from awsglue.transforms import *
from awsglue.utils import getResolvedOptions
from pyspark.context import SparkContext
from awsglue.context import GlueContext
from awsglue.job import Job
from pyspark.sql import functions as F

args = getResolvedOptions(sys.argv, ['JOB_NAME', 'run_date'])
sc = SparkContext()
glueContext = GlueContext(sc)
spark = glueContext.spark_session
job = Job(glueContext)
job.init(args['JOB_NAME'], args)

# Read from Data Catalog (pushdown predicate for partition pruning)
src = glueContext.create_dynamic_frame.from_catalog(
    database="raw", table_name="orders",
    push_down_predicate=f"dt = '{args['run_date']}'"
)

df = src.toDF()
clean = (
    df.filter(F.col("amount") > 0)
      .withColumn("dt", F.lit(args['run_date']))
)

# Write to curated zone as Parquet
clean.write.mode("append").partitionBy("dt").parquet(
    "s3://analytics-curated/orders/"
)

job.commit()`,
      },
      {
        title: 'Step Functions ETL Pattern',
        type: 'code',
        language: 'json',
        code: `{
  "Comment": "Daily orders ETL",
  "StartAt": "Extract",
  "States": {
    "Extract": {
      "Type": "Task",
      "Resource": "arn:aws:states:::glue:startJobRun.sync",
      "Parameters": { "JobName": "extract-orders", "Arguments": { "--run_date.$": "$.run_date" } },
      "Retry": [{ "ErrorEquals": ["States.ALL"], "IntervalSeconds": 30, "MaxAttempts": 3, "BackoffRate": 2.0 }],
      "Catch": [{ "ErrorEquals": ["States.ALL"], "Next": "NotifyFailure" }],
      "Next": "Transform"
    },
    "Transform": {
      "Type": "Task",
      "Resource": "arn:aws:states:::glue:startJobRun.sync",
      "Parameters": { "JobName": "transform-orders" },
      "Next": "Load"
    },
    "Load": {
      "Type": "Task",
      "Resource": "arn:aws:states:::lambda:invoke",
      "Parameters": { "FunctionName": "load-to-snowflake", "Payload.$": "$" },
      "End": true
    },
    "NotifyFailure": {
      "Type": "Task",
      "Resource": "arn:aws:states:::sns:publish",
      "Parameters": { "TopicArn": "arn:aws:sns:us-east-1:123:etl-alerts", "Message.$": "$" },
      "End": true
    }
  }
}`,
      },
      {
        title: 'IAM Least-Privilege Example',
        type: 'code',
        language: 'json',
        code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadRawOrdersOnly",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:ListBucket"],
      "Resource": [
        "arn:aws:s3:::raw-zone/orders/*",
        "arn:aws:s3:::raw-zone"
      ],
      "Condition": { "StringLike": { "s3:prefix": "orders/*" } }
    },
    {
      "Sid": "WriteCuratedOrdersOnly",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::curated-zone/orders/*"
    },
    {
      "Sid": "GlueCatalogRead",
      "Effect": "Allow",
      "Action": ["glue:GetTable", "glue:GetPartitions", "glue:GetDatabase"],
      "Resource": "*"
    }
  ]
}`,
      },
      {
        title: 'Cost Traps to Avoid',
        type: 'qna',
        items: [
          { question: 'Why is my Athena bill huge?', answer: 'Athena charges $5 per TB scanned. Huge bills almost always mean scanning unpartitioned data or SELECT * on Parquet without column pruning. Fix: (1) Partition by date and filter on partition columns. (2) SELECT only needed columns. (3) Convert CSV to Parquet. (4) Use CTAS to create partitioned summary tables. (5) Set data_scanned_cutoff_per_query workgroup limit. Typical reduction: 10-100x.' },
          { question: 'S3 costs exploding on a data lake?', answer: 'Usually three causes: (1) Too many small files — S3 charges per request, and Parquet metadata overhead blows up. Compact to 128MB+ files. (2) Storage class not tuned — use Intelligent-Tiering for ambiguous access. (3) Old raw data never deleted — add lifecycle rules: raw → Glacier at 90d, delete at 365d. (4) Cross-region reads charge $0.02/GB — keep compute in same region as data.' },
          { question: 'Lambda + S3 event storm?', answer: 'S3 events can fan out to Lambda at huge volume when uploading many files. Mitigate: (1) Use SQS between S3 and Lambda for batching and backpressure. (2) Set Lambda reserved concurrency to cap parallelism. (3) Use S3 event batching (batch size, window). (4) For ETL, prefer EventBridge Scheduler + Glue job over per-file Lambda.' },
        ],
      },
    ],
    faqs: [
      { question: 'When should I use Glue vs EMR vs Lambda for ETL?', answer: 'Lambda: < 15 min runtime, < 10GB memory, event-driven (S3 trigger, API). Glue ETL: serverless Spark, no cluster management, best for scheduled ETL with moderate data. EMR Serverless: larger/longer Spark jobs, more tuning control, needs custom libraries or specific Spark versions. EMR on EC2: full control, long-running clusters, best for continuous streaming or Hadoop ecosystem (HBase, Presto).' },
      { question: 'Athena vs Redshift Spectrum vs Snowflake on AWS?', answer: 'Athena: serverless, $5/TB scanned, best for ad-hoc queries on S3. Redshift Spectrum: query S3 from Redshift, same pricing, integrates with Redshift tables. Snowflake on AWS: separate compute/storage, auto-clustering, result cache, best performance and governance but higher per-query cost. Pick Athena for infrequent ad-hoc, Snowflake for production analytics with BI tools, Spectrum if already on Redshift.' },
      { question: 'How do I secure data in an S3 data lake?', answer: 'Layer defenses: (1) Bucket policies + IAM least-privilege roles. (2) Block all public access at account level. (3) Default encryption SSE-KMS with customer-managed keys. (4) Enable CloudTrail + S3 Access Logs + GuardDuty S3 protection. (5) Use Lake Formation for column/row-level access control on Glue Catalog. (6) VPC endpoints so traffic never leaves AWS network. (7) Rotate IAM keys, prefer IAM Roles over keys.' },
      { question: 'How should I orchestrate AWS ETL — Step Functions, Airflow, or Glue Workflows?', answer: 'Step Functions: best for pure AWS-service orchestration (Glue + Lambda + SNS), cheapest, no infra to manage. MWAA (managed Airflow): best for complex DAGs, cross-cloud, rich operator ecosystem, but costs $300-1000/mo baseline. Glue Workflows: tight integration with Glue jobs but limited outside Glue. Use Step Functions for simple-to-medium pipelines, MWAA when you need cross-cloud or dbt Cloud integration.' },
      { question: 'Kinesis Data Streams vs MSK vs SQS?', answer: 'Kinesis Data Streams: AWS-native, shard-based, auto-scaling variant available, simpler ops. MSK: managed Kafka, open protocol, best if you have existing Kafka ecosystem (Kafka Connect, ksqlDB, Schema Registry). SQS: queue not stream, no ordering across partitions, no replay, best for task queues not analytics. Pick Kinesis for new AWS-native streaming, MSK for Kafka compatibility, SQS only for work queues.' },
      { question: 'What is the minimum IAM setup for an AWS data engineer?', answer: 'Use IAM Identity Center (SSO), no long-lived access keys. Federate via your IdP (Okta, Azure AD). Create permission sets per role: DataEngineer (read all raw, write curated, Glue/Athena), DataScientist (read curated only), Admin (separate MFA-required role). Attach service-linked roles to Glue/Lambda/Step Functions. Use AWS Config + IAM Access Analyzer to flag overly-permissive policies.' },
      { question: 'How do I move data from AWS to Snowflake efficiently?', answer: 'Best pattern: land data in S3 as Parquet → Snowflake external stage → Snowpipe auto-ingest on S3 event. For streaming: use Snowflake Kafka Connector in Snowpipe Streaming mode (sub-10s latency). Avoid pushing via Python loops on a single machine — slow and expensive. For migrations of over 1TB, use Snowflake COPY INTO with MAX_FILE_SIZE tuned and a well-sized warehouse.' },
    ],
    relatedSlugs: ['azure-for-data-engineers', 'databricks', 'python-for-data-engineers', 'airflow-essentials'],
    relatedArticles: ['/articles/build-mcp-server-python-fastmcp', '/articles/snowflake-cortex-code-dbt-optimization-guide'],
  },

  // ────────────────────────────────────────────
  // 28. Azure for Data Engineers Cheat Sheet
  // ────────────────────────────────────────────
  {
    slug: 'azure-for-data-engineers',
    title: 'Azure for Data Engineers Cheat Sheet',
    shortDescription: 'Key Azure services for data engineering: ADLS Gen2, Data Factory, Synapse, Databricks, Functions, Purview, and common architecture patterns.',
    category: 'cloud',
    difficulty: 'Intermediate',
    lastUpdated: '2026-04-16',
    intro: "Azure's DE stack in 2026 has consolidated under **Microsoft Fabric** (the unified SaaS platform: OneLake + Data Factory + Spark notebooks + Power BI + Synapse Real-Time Intelligence), alongside the still-widely-used classic services: **ADLS Gen2** (storage), **Azure Data Factory** (orchestration + ingest), **Synapse Analytics** (warehouse + Spark), **Databricks on Azure**, **Event Hubs** (Kafka-compat streaming), **Functions** (serverless), and **Azure SQL / Postgres / Cosmos DB** (operational stores).\n\nThis cheat sheet covers the DE-relevant subset — the services you'll actually use — plus the Fabric vs classic decision framework that matters for new deployments.\n\n### The Azure-specific things that matter\n\n**(1) Fabric vs classic Synapse/ADF**. Fabric is the direction Microsoft is heading: one SKU, one storage layer (OneLake, Delta Lake under the hood), unified identity, tight Power BI integration. Classic services (Synapse Analytics dedicated SQL pools, standalone ADF, standalone Databricks) are still supported and sometimes still the right choice for existing investments. Rule of thumb: new projects → Fabric; existing classic estate with inertia → stay classic until a forcing function.\n\n**(2) ADLS Gen2 = S3 equivalent, but with hierarchical namespace**. HNS means real directories (not just prefix flattening), which matters for some Spark patterns and for POSIX-like permissions. Always enable HNS at account creation — you can't add it later.\n\n**(3) Azure Data Factory = the swiss-army knife for ingest**. Copy Activity for bulk moves, Mapping Data Flows for visual ETL (compiled to Spark under the hood), Integration Runtime options (Azure-hosted for cloud sources, Self-Hosted IR for on-prem). Biggest gotcha: Self-Hosted IR requires a VM you manage, and it's the most common source of \"why is my pipeline broken\" tickets in Azure DE.\n\n**(4) Synapse Dedicated SQL vs Serverless vs Spark**. Dedicated = always-on provisioned warehouse (pricey, powerful). Serverless = pay-per-query over ADLS Parquet (cheap, slower for complex queries). Spark Pool = notebook-style Spark compute. Fabric effectively merges all three under one bill.",
    whenToUse: {
      use: [
        "You're a DE on Azure and need a reference across services",
        "You're deciding between Fabric and classic Synapse/ADF for a new project",
        "You're prepping DE interviews where Azure comes up",
        "You're migrating from AWS/GCP to Azure",
        "You're on Databricks on Azure and need to understand the surrounding Azure services"
      ],
      avoid: [
        "You need full Azure cert content — use Microsoft Learn",
        "You need app-dev (AKS, App Service) fundamentals — different audience",
        "You're new to cloud — start with ADLS, AAD, and a managed service",
        "You need AWS/GCP equivalents — see those cheat sheets"
      ]
    },
    sections: [
      {
        title: 'Core Azure Services for Data',
        type: 'table',
        columns: ['Service', 'Purpose', 'Closest AWS Equivalent'],
        items: [
          ['ADLS Gen2', 'Data lake storage with hierarchical namespace', 'S3'],
          ['Azure Data Factory (ADF)', 'Managed ETL/ELT orchestration', 'Glue + Step Functions'],
          ['Synapse Analytics', 'MPP data warehouse + Spark pools + serverless SQL', 'Redshift + EMR + Athena'],
          ['Azure Databricks', 'Managed Spark / Delta Lake', 'EMR / Databricks on AWS'],
          ['Microsoft Fabric', 'Unified SaaS data platform (OneLake + Spark + Warehouse)', 'no direct equivalent'],
          ['Event Hubs', 'Managed Kafka-compatible streaming', 'Kinesis / MSK'],
          ['Functions', 'Serverless code triggers', 'Lambda'],
          ['Cosmos DB', 'Multi-model NoSQL with global distribution', 'DynamoDB'],
          ['Purview', 'Data governance, lineage, catalog', 'Lake Formation + Glue Catalog'],
          ['Key Vault', 'Secrets / keys / certs', 'Secrets Manager + KMS'],
          ['Entra ID (AAD)', 'Identity provider', 'IAM Identity Center'],
        ],
      },
      {
        title: 'ADLS Gen2 Zones & Partitioning',
        type: 'tips',
        items: [
          'Enable hierarchical namespace at storage-account creation — cannot be added later; required for ACLs and Spark perf',
          'Zone layout: landing/ → raw/ → curated/ → consumption/ — immutable promotion between zones',
          'Partition Parquet by date (year=/month=/day=) first; low-cardinality filters (country) second',
          'Use ABFS driver (abfss://container@account.dfs.core.windows.net/path) in Spark — not WASB (legacy)',
          'Set lifecycle policies: move to Cool at 30 days, Archive at 180 days, delete raw at 365 days',
          'Use ADLS ACLs (POSIX-style) for fine-grained access; RBAC for container-level access',
          'Enable soft delete + versioning on critical containers for accidental-delete protection',
          'Enable diagnostic logs to Log Analytics for access auditing; integrate with Defender for Storage',
          'Use private endpoints + firewall rules — never leave storage accounts publicly accessible',
          'For cross-region DR, use RA-GZRS replication + geo-redundant backup jobs',
        ],
      },
      {
        title: 'ADF Pipeline — Copy + Transform Pattern',
        type: 'code',
        language: 'json',
        code: `{
  "name": "pl_orders_daily",
  "properties": {
    "parameters": { "runDate": { "type": "String" } },
    "activities": [
      {
        "name": "Copy_OnPrem_to_Raw",
        "type": "Copy",
        "inputs": [{ "referenceName": "ds_onprem_orders", "type": "DatasetReference" }],
        "outputs": [{ "referenceName": "ds_raw_orders", "type": "DatasetReference",
          "parameters": { "dt": "@pipeline().parameters.runDate" } }],
        "typeProperties": {
          "source": { "type": "SqlServerSource",
            "sqlReaderQuery": "SELECT * FROM dbo.orders WHERE updated_at >= '@{pipeline().parameters.runDate}'" },
          "sink": { "type": "ParquetSink" },
          "enableStaging": true
        },
        "policy": { "retry": 3, "retryIntervalInSeconds": 30, "timeout": "02:00:00" }
      },
      {
        "name": "Transform_with_Databricks",
        "type": "DatabricksNotebook",
        "dependsOn": [{ "activity": "Copy_OnPrem_to_Raw", "dependencyConditions": ["Succeeded"] }],
        "typeProperties": {
          "notebookPath": "/etl/transform_orders",
          "baseParameters": { "run_date": "@pipeline().parameters.runDate" }
        },
        "linkedServiceName": { "referenceName": "ls_databricks", "type": "LinkedServiceReference" }
      }
    ]
  }
}`,
      },
      {
        title: 'Synapse Serverless SQL Patterns',
        type: 'code',
        language: 'sql',
        code: `-- Query Parquet directly from ADLS (no ingestion)
SELECT
    country,
    SUM(amount) AS revenue,
    COUNT(*) AS orders
FROM OPENROWSET(
    BULK 'https://acct.dfs.core.windows.net/curated/orders/year=2026/**',
    FORMAT = 'PARQUET'
) AS rows
GROUP BY country;

-- Create an external table on the Data Catalog
CREATE EXTERNAL TABLE dbo.orders (
    order_id BIGINT,
    customer_id BIGINT,
    amount DECIMAL(12,2),
    order_date DATE
)
WITH (
    LOCATION = 'curated/orders/',
    DATA_SOURCE = ds_curated,
    FILE_FORMAT = ff_parquet
);

-- Use CETAS to materialize aggregates (fast future reads)
CREATE EXTERNAL TABLE dbo.orders_monthly
WITH (LOCATION='curated/summary/orders_monthly/', FILE_FORMAT=ff_parquet, DATA_SOURCE=ds_curated)
AS
SELECT order_month, country, SUM(amount) AS revenue
FROM dbo.orders
GROUP BY order_month, country;`,
      },
      {
        title: 'Azure vs Snowflake on Azure',
        type: 'qna',
        items: [
          { question: 'Should I use Synapse dedicated pools or Snowflake on Azure?', answer: 'Snowflake on Azure typically wins on: (1) Per-second billing and auto-suspend (Synapse dedicated pools bill 24x7 while paused, and pause takes 30+ min). (2) Instant warehouse resize, zero-copy clones, time travel. (3) Broader BI ecosystem. Synapse wins on: (1) Tight integration with ADF, Power BI Premium, Purview out of the box. (2) Reserved capacity discounts when fully utilized. (3) No cross-cloud egress if your estate is 100% Azure. In 2026, most teams pick Snowflake on Azure for analytics and use Synapse Pipelines/Serverless for orchestration + ad-hoc.' },
          { question: 'Fabric OneLake vs Databricks Unity Catalog vs Snowflake Horizon?', answer: 'OneLake: SaaS data lake tied to Fabric, auto-creates shortcut views across workspaces, good for Microsoft-centric orgs. Unity Catalog: Databricks governance across clouds, strong on Delta tables, lineage, fine-grained access. Snowflake Horizon: built into Snowflake, unifies governance + quality + discovery, plus data sharing marketplace. Pick by where your primary workloads run: Fabric if all-Microsoft, UC if Databricks-primary, Horizon if Snowflake-primary.' },
          { question: 'When use Data Factory vs Synapse Pipelines vs Fabric Data Pipelines?', answer: 'They are the same engine under different brandings. ADF: standalone, most mature, wider connector set. Synapse Pipelines: ADF embedded in Synapse workspace. Fabric Data Pipelines: ADF embedded in Fabric. Pick by where the rest of your stack lives — avoid mixing. For pure pipeline features (triggers, copy, data flows, orchestration) they are equivalent.' },
        ],
      },
      {
        title: 'Security & Governance Baseline',
        type: 'tips',
        items: [
          'Use Managed Identity everywhere — never store connection strings or keys in pipelines',
          'Enable private endpoints for ADLS, Synapse, Databricks — no public internet traffic',
          'Store secrets in Key Vault, reference via Linked Services in ADF/Synapse',
          'Enable Defender for Cloud (Storage + SQL + Open-source databases)',
          'Configure Purview scans on ADLS + Synapse + Databricks for lineage and classification',
          'Enforce RBAC via Entra ID groups, not individual users',
          'Enable diagnostic logs to Log Analytics + Sentinel for security monitoring',
          'For cross-region DR use geo-redundant storage + paired regions + tested runbooks',
        ],
      },
    ],
    faqs: [
      { question: 'How is Microsoft Fabric different from Synapse and ADF?', answer: 'Fabric is the unified SaaS successor: OneLake (data lake) + Data Factory (pipelines) + Synapse (warehouse + Spark + real-time) + Power BI, all on a shared capacity-based SKU. Synapse and ADF continue to exist for customers who need PaaS control (VNet injection, specific SKUs). Rule of thumb: Fabric for greenfield Microsoft-centric analytics, Synapse/ADF when you need fine-grained networking/compute control or integration with non-Microsoft tools.' },
      { question: 'ADLS Gen2 vs Gen1 vs Blob Storage?', answer: 'Gen1 is deprecated (migrate by Feb 2024 deadline passed). Blob Storage is the underlying object store — cheap, flat namespace, no ACLs. ADLS Gen2 is Blob Storage with hierarchical namespace enabled — adds directories, ACLs, much better Spark/Hadoop performance. Always use Gen2 for data lakes. Hierarchical namespace must be enabled at account creation (cannot be added later).' },
      { question: 'Databricks on Azure vs Azure Synapse Spark Pools?', answer: 'Databricks wins on: Delta Lake, MLflow, Unity Catalog, auto-scaling, broader Spark feature set, Photon engine. Synapse Spark wins on: integration with Synapse SQL (single workspace), no separate billing, included in Synapse capacity. Most serious Spark teams pick Databricks; Synapse Spark is fine for light integration scenarios already in Synapse.' },
      { question: 'How do I ingest streaming data into Azure?', answer: 'Options: (1) Event Hubs + Stream Analytics for SQL-like stream processing with ADLS sink. (2) Event Hubs + Databricks Structured Streaming for complex streams into Delta Lake. (3) Event Hubs Kafka surface + Snowflake Kafka connector (Snowpipe Streaming) for sub-10s ingestion into Snowflake. (4) IoT Hub for device telemetry, routes to Event Hubs. Pick based on destination and processing complexity.' },
      { question: 'What is the right orchestration tool on Azure?', answer: 'ADF / Synapse Pipelines for most data ETL — cheap, no infra, rich connectors. Azure Data Factory managed Airflow for teams needing Airflow DAGs (dbt Cloud, cross-cloud, complex Python). Logic Apps for business process flows (approvals, emails, SaaS connectors). Azure Functions Durable for lightweight workflows. Use ADF as the default and only move to Airflow when you have existing DAGs or need Python-heavy orchestration.' },
      { question: 'How do I set up least-privilege for an Azure data lake?', answer: 'Layer: (1) RBAC at the storage account / container: Storage Blob Data Reader / Contributor. (2) ACLs on specific paths for finer control. (3) Entra ID groups (never individual users). (4) Managed Identity for services (ADF, Databricks, Synapse) — never shared keys. (5) Azure Policy to prevent creation of public containers. (6) Defender for Storage to detect anomalies. Purview for auto-classification.' },
      { question: 'Can I use Snowflake with Azure efficiently?', answer: 'Yes — Snowflake runs natively on Azure regions. Pattern: ADLS as landing zone → Snowflake external stage (Azure SAS or managed identity) → Snowpipe for auto-ingest → dbt or Streams/Tasks for transformation. Use Entra ID federation so Snowflake logins use the same identities as Azure. Private Link between ADF and Snowflake avoids public egress charges.' },
    ],
    relatedSlugs: ['aws-for-data-engineers', 'databricks', 'python-for-data-engineers', 'airflow-essentials'],
    relatedArticles: ['/articles/build-mcp-server-python-fastmcp', '/articles/snowflake-cortex-code-dbt-optimization-guide'],
  },

  // ────────────────────────────────────────────
  // 29. Databricks SQL & Workflows Cheat Sheet
  // ────────────────────────────────────────────
  {
    slug: 'databricks',
    title: 'Databricks SQL & Workflows Cheat Sheet',
    shortDescription: 'Databricks essentials: Delta Lake, Unity Catalog, SQL warehouses, workflows, Auto Loader, and performance tuning. Includes comparisons to Snowflake.',
    category: 'cloud',
    difficulty: 'Intermediate',
    lastUpdated: '2026-12-19',
    intro: "**Databricks** is the lakehouse platform built around **Delta Lake** and **Spark**, with **Unity Catalog** for governance, **Databricks SQL** for BI, **MLflow** for ML lifecycle, **Mosaic AI** for GenAI, and **Lakeflow Declarative Pipelines** (formerly Delta Live Tables / DLT) for declarative pipelines. Runs on AWS, Azure, and GCP; competes with Snowflake for the lakehouse crown.\n\nThis cheat sheet covers the DE-relevant surface: **notebooks and workspaces**, **clusters and SQL warehouses**, **Unity Catalog structure** (metastore → catalog → schema → table), **Delta Lake operations**, **DLT pipelines**, **job scheduling**, **cost management**, and the patterns that distinguish casual users from production-ready engineers.\n\n### What separates Databricks power users\n\n**(1) Use Unity Catalog — don't revert to Hive Metastore habits**. Unity Catalog is the managed metastore + fine-grained access control. Everything new should be `catalog.schema.table`. Legacy `hive_metastore.default.my_table` still works but doesn't inherit Unity's governance.\n\n**(2) All-purpose clusters vs Jobs clusters vs SQL warehouses**. All-purpose = shared interactive clusters (expensive to leave running, fine for dev). Jobs clusters = ephemeral per-job (cheap and right for scheduled ETL). SQL warehouses = serverless-ish SQL compute optimized for BI (pay per query, concurrency scaling). Wrong choice = 2-3× cost overhead.\n\n**(3) Delta Lake ops you should know cold**: `OPTIMIZE table ZORDER BY (col)` for data layout, `VACUUM table RETAIN 168 HOURS` for cleanup, `DESCRIBE HISTORY table` for time travel history, `RESTORE TABLE ... VERSION AS OF n` for rollback. **Auto Optimize** + **Auto Compact** = turn them on for hot tables.\n\n**(4) DLT vs plain notebook jobs**. DLT (Delta Live Tables) is declarative — you write `@dlt.table`-decorated functions, Databricks builds the DAG, handles expectations, streams updates. Plain notebooks = imperative, you write the flow. Use DLT for medallion-architecture pipelines; plain notebooks for ad-hoc / exploratory / one-off work.\n\n**(5) Photon is free speed**. Enable the **Photon** engine on SQL warehouses and Jobs clusters — it's a vectorized C++ execution engine that accelerates most SQL + Delta workloads, billed at a higher DBU rate, so measure net cost per query rather than assuming it is free.",
    whenToUse: {
      use: [
        "You're a DE working on Databricks and want a daily reference",
        "You're deciding cluster type, storage layout, or catalog strategy",
        "You're prepping DE interviews where Databricks comes up",
        "You're comparing Databricks to Snowflake for an architecture decision",
        "You're migrating from EMR / HDInsight / on-prem Spark to Databricks"
      ],
      avoid: [
        "You need Spark fundamentals — see the PySpark cheat sheet",
        "You need MLflow / Mosaic AI deep dive — different discipline",
        "You're new to lakehouses — start with Delta Lake glossary entry",
        "You need cloud-provider specifics (AWS/Azure/GCP) — see those cheat sheets"
      ]
    },
    sections: [
      {
        title: 'Delta Lake Essentials',
        type: 'code',
        language: 'sql',
        code: `-- Create managed Delta table (Unity Catalog)
CREATE TABLE main.sales.orders (
  order_id BIGINT,
  customer_id BIGINT,
  amount DECIMAL(12,2),
  order_date DATE
)
USING DELTA
PARTITIONED BY (order_date);

-- MERGE (upsert)
MERGE INTO main.sales.orders t
USING staging.orders_new s
ON t.order_id = s.order_id
WHEN MATCHED THEN UPDATE SET *
WHEN NOT MATCHED THEN INSERT *;

-- Time travel — query data as of a timestamp or version
SELECT * FROM main.sales.orders TIMESTAMP AS OF '2026-04-01T00:00:00';
SELECT * FROM main.sales.orders VERSION AS OF 42;

-- Compact small files
OPTIMIZE main.sales.orders;

-- Z-ORDER for multi-column filter pruning
OPTIMIZE main.sales.orders ZORDER BY (customer_id, product_id);

-- Vacuum old files (default 7-day retention)
VACUUM main.sales.orders RETAIN 168 HOURS;

-- Change Data Feed (CDC output)
ALTER TABLE main.sales.orders SET TBLPROPERTIES (delta.enableChangeDataFeed = true);
SELECT * FROM table_changes('main.sales.orders', 42);`,
      },
      {
        title: 'Unity Catalog Access Model',
        type: 'table',
        columns: ['Level', 'Grant Example', 'Use Case'],
        items: [
          ['Metastore', 'GRANT CREATE CATALOG ON METASTORE TO `admins`', 'Account-level admin'],
          ['Catalog', 'GRANT USE CATALOG ON CATALOG main TO `analysts`', 'Business domain isolation'],
          ['Schema', 'GRANT USE SCHEMA ON SCHEMA main.sales TO `sales_team`', 'Team boundary'],
          ['Table', 'GRANT SELECT ON TABLE main.sales.orders TO `analysts`', 'Standard table access'],
          ['Column', 'Dynamic views or column masks', 'Column-level PII protection'],
          ['Row', 'Row filter function (similar to RLS)', 'Multi-tenant data isolation'],
          ['Volume', 'GRANT READ VOLUME ON VOLUME main.raw.landing TO `etl_role`', 'Access to files in ADLS/S3'],
        ],
      },
      {
        title: 'Auto Loader — Incremental File Ingestion',
        type: 'code',
        language: 'python',
        code: `from pyspark.sql import functions as F
from pyspark.sql.functions import col

stream = (
    spark.readStream.format("cloudFiles")
    .option("cloudFiles.format", "json")
    .option("cloudFiles.schemaLocation", "/_schemas/orders")
    .option("cloudFiles.inferColumnTypes", "true")
    .option("cloudFiles.schemaEvolutionMode", "addNewColumns")
    .load("abfss://raw@acct.dfs.core.windows.net/orders/")
)

clean = (
    stream
    .filter(col("amount") > 0)
    .withColumn("ingest_ts", F.current_timestamp())
)

query = (
    clean.writeStream
    .format("delta")
    .outputMode("append")
    .option("checkpointLocation", "/_checkpoints/orders")
    .option("mergeSchema", "true")
    .trigger(availableNow=True)  # process all new files, then stop
    .toTable("main.sales.orders")
)
query.awaitTermination()`,
      },
      {
        title: 'SQL Warehouse Sizing & Tuning',
        type: 'tips',
        items: [
          'Use Serverless SQL Warehouses for BI dashboards — sub-10s startup, auto-scale, no cluster management',
          'Size by concurrent query count: 2XS handles ~10 concurrent light queries; M handles ~25; L handles ~50+',
          'Enable Photon — vectorized query engine, 2-8x faster on SQL workloads',
          'Enable multi-cluster load balancing: min=1, max=3 so spikes scale without over-provisioning',
          'Auto-stop after 10-15 min idle for BI; 5 min for ad-hoc warehouses',
          'Use Query History tab to find slow queries; Query Profile shows which stage is the bottleneck',
          'Result cache is per-warehouse; disk cache (SSD) speeds repeated scans of the same Delta files',
          'For ETL, prefer Jobs compute (Spark clusters) over SQL Warehouses — cheaper for long batch work',
          'OPTIMIZE + ZORDER weekly on large tables improves pruning 5-20x',
          'Monitor Lakeview dashboards or system.query.history table for cost attribution',
        ],
      },
      {
        title: 'Databricks Workflows (Jobs)',
        type: 'code',
        language: 'json',
        code: `{
  "name": "orders_daily_etl",
  "tasks": [
    {
      "task_key": "bronze_ingest",
      "notebook_task": { "notebook_path": "/etl/bronze_orders" },
      "job_cluster_key": "main_cluster"
    },
    {
      "task_key": "silver_clean",
      "depends_on": [{ "task_key": "bronze_ingest" }],
      "notebook_task": { "notebook_path": "/etl/silver_orders" },
      "job_cluster_key": "main_cluster"
    },
    {
      "task_key": "gold_aggregate",
      "depends_on": [{ "task_key": "silver_clean" }],
      "sql_task": {
        "query": { "query_id": "abc-123" },
        "warehouse_id": "xyz-456"
      }
    }
  ],
  "job_clusters": [{
    "job_cluster_key": "main_cluster",
    "new_cluster": {
      "spark_version": "15.4.x-scala2.12",
      "node_type_id": "Standard_DS3_v2",
      "num_workers": 4,
      "runtime_engine": "PHOTON"
    }
  }],
  "schedule": { "quartz_cron_expression": "0 0 6 * * ?", "timezone_id": "UTC" },
  "email_notifications": { "on_failure": ["oncall@example.com"] }
}`,
      },
      {
        title: 'Databricks vs Snowflake — When to Pick Each',
        type: 'qna',
        items: [
          { question: 'Databricks vs Snowflake for a new analytics platform?', answer: 'Snowflake wins when: workload is SQL-heavy (BI, dashboards, ELT), team is SQL-first, governance/security is top priority, data sharing is important, you want zero infrastructure to manage. Databricks wins when: workload is Spark/ML-heavy, you need open table formats across engines (Delta + Iceberg), you have large unstructured data (images, logs), data science and ML are core. Many teams use both: Databricks for ML + ingestion, Snowflake for analytics + BI, sharing Iceberg tables between them.' },
          { question: 'Delta Lake vs Iceberg vs Snowflake native tables?', answer: 'Delta Lake: best on Databricks, strong Spark integration, CDF, Liquid Clustering. Iceberg: open standard, multi-engine (Snowflake, Spark, Trino, Flink), best for cross-tool portability. Snowflake native: auto-clustering, time travel, fastest in Snowflake. Databricks now also reads/writes Iceberg via UniForm. Pick Iceberg for maximum portability, Delta for Databricks-first, native Snowflake for Snowflake-first.' },
          { question: 'Photon vs classic Databricks runtime?', answer: 'Photon is a C++ vectorized query engine that replaces parts of Spark SQL execution. 2-8x faster on SQL/DataFrame workloads, same API. Costs 2x DBU (not 2x dollars — typically ~20% net cheaper due to speedup). Enable on SQL warehouses (default) and job clusters running heavy SQL. Skip on pure ML/UDF workloads where Photon does not apply.' },
          { question: 'Serverless SQL warehouse vs classic SQL warehouse vs Jobs cluster?', answer: 'Serverless SQL: sub-10s startup, fully managed by Databricks, best for BI. Classic SQL: runs in your cloud account VPC, longer startup, needed for VNet injection or private workloads. Jobs cluster: general Spark cluster for ETL notebooks/jars — cheapest for long batch runs. Use Serverless SQL for dashboards, Jobs for ETL, Classic only when compliance requires your VPC.' },
        ],
      },
      {
        title: "Delta & Unity Catalog Commands Worth Knowing",
        type: "table",
        columns: ["Command", "Syntax", "Notes"],
        items: [
          ["Describe detail", "DESCRIBE DETAIL main.sales.orders;", "File count, size, clustering and table properties at a glance"],
          ["History", "DESCRIBE HISTORY main.sales.orders;", "Every commit: operation, version, timestamp — the time-travel index"],
          ["Restore", "RESTORE TABLE main.sales.orders TO VERSION AS OF 42;", "Roll back a bad write; files must not have been vacuumed away"],
          ["Liquid clustering", "ALTER TABLE main.sales.orders CLUSTER BY (customer_id, order_date);", "Modern replacement for partitioning + ZORDER on new tables"],
          ["Create volume", "CREATE VOLUME main.raw.landing;", "Governed file storage inside Unity Catalog, no DBFS root habits"],
          ["Grant modify", "GRANT MODIFY ON TABLE main.sales.orders TO `etl_role`;", "MODIFY covers INSERT/UPDATE/DELETE/MERGE; SELECT alone is read-only"],
          ["Show grants", "SHOW GRANTS ON TABLE main.sales.orders;", "Audit who can actually read or write before an access review"],
          ["Table changes (CDF)", "SELECT * FROM table_changes('main.sales.orders', 42);", "Row-level inserts/updates/deletes since version 42, if CDF was enabled"],
        ],
      },
      {
        title: "Databricks Production Checklist",
        type: "checklist",
        items: [
          { label: "Everything new lands in Unity Catalog", detail: "catalog.schema.table with grants to groups, not users; no hive_metastore or DBFS-root shortcuts.", checked: true },
          { label: "Compute matches the workload", detail: "Serverless SQL warehouses for BI, Jobs compute for batch ETL, all-purpose clusters only for interactive dev.", checked: true },
          { label: "Auto Loader with checkpoint + schema location", detail: "cloudFiles with schema evolution explicit; the checkpoint is what makes restarts exactly-once.", checked: true },
          { label: "OPTIMIZE/VACUUM cadence is scheduled", detail: "Compaction matched to write pattern; VACUUM retention at or above your time-travel promise.", checked: true },
          { label: "Photon measured, not assumed", detail: "Higher DBU rate, faster queries — compare cost per query in system.query.history.", checked: true },
          { label: "Workflows are code, not clicks", detail: "Job definitions in git (bundles/JSON), one task per stage, retries and alerts set.", checked: true },
        ],
      },
    ],
    faqs: [
      { question: 'How do I compact small files in Delta Lake?', answer: 'Run OPTIMIZE table_name to combine files into ~1GB targets. Add ZORDER BY (col1, col2) to co-locate by frequent filter columns. Enable auto-compaction at write time: ALTER TABLE t SET TBLPROPERTIES (delta.autoOptimize.autoCompact = true, delta.autoOptimize.optimizeWrite = true). In 2026 most teams use Liquid Clustering (CLUSTER BY) which removes the need for manual OPTIMIZE/ZORDER.' },
      { question: 'What is the difference between managed and external tables in Unity Catalog?', answer: 'Managed tables: Databricks owns the storage location, DROP TABLE deletes data. External tables: point to a user-provided path (abfss://, s3://), DROP TABLE keeps data. Managed is simpler and recommended unless you share the same files with other engines (Synapse, Snowflake, Trino) — then use external. External tables require a EXTERNAL LOCATION + storage credential in Unity Catalog.' },
      { question: 'Databricks Lakeflow Declarative Pipelines (formerly Delta Live Tables / DLT) — when should I use it?', answer: 'DLT is declarative pipeline framework: you define transformations, DLT manages dependency order, retries, expectations (data quality), and incremental refresh. Use DLT when: you have Spark streaming or incremental pipelines, you want built-in data quality tests (EXPECT clauses), you value less boilerplate. Skip DLT when: your pipelines are pure SQL on Delta (plain workflows are cheaper), your team already uses dbt (DLT and dbt overlap).' },
      { question: 'How does Databricks cost work — DBUs vs compute?', answer: 'You pay two things: (1) DBUs (Databricks Units) — billed per second based on cluster type + size + features (Photon doubles DBU rate). (2) Cloud compute — underlying VM cost from AWS/Azure/GCP. Serverless flips this: Databricks bundles DBUs + compute into one rate. Typical: a DS3_v2 worker with Photon on Jobs compute runs ~$1-1.50/hour all-in. Rule: use Jobs compute for ETL (cheapest), Serverless SQL for BI (most productive), avoid all-purpose clusters for production (most expensive).' },
      { question: 'How do I connect Databricks to Snowflake?', answer: 'Use the snowflake-spark connector: spark.read.format("snowflake").option(...).load("SELECT * FROM t"). Authenticate via OAuth or key-pair (never plain passwords). For bulk reads, use COPY UNLOAD to S3/ADLS and read Parquet — faster than JDBC. For bidirectional sharing, use Iceberg catalog-linked databases so both engines see the same tables.' },
      { question: 'Should I use Databricks Workflows or Airflow?', answer: 'Workflows: built-in, native integration, cheaper for Databricks-only pipelines, supports task values, retries, conditional logic. Airflow: best when orchestrating across systems (dbt Cloud + Databricks + Snowflake + external APIs), mature alerting, rich operators. Rule: start with Workflows for Databricks-native pipelines; move to Airflow (or MWAA/Astronomer) once you orchestrate 3+ systems.' },
      { question: 'How do I optimize slow Databricks SQL queries?', answer: 'Checklist: (1) Query Profile — find the slowest stage, check for full file scans. (2) OPTIMIZE + ZORDER on the largest filtered columns. (3) Enable Photon if not already. (4) Check predicate pushdown — column stats may be stale; run ANALYZE TABLE t COMPUTE STATISTICS. (5) Use broadcast hints for small dims. (6) Enable result cache. (7) For repeated scans, use Disk Cache (delta.enable.disk-cache=true).' },
    ],
    relatedSlugs: ['pyspark', 'aws-for-data-engineers', 'azure-for-data-engineers', 'snowflake-best-practices'],
    relatedArticles: ['/articles/snowflake-cortex-code-dbt-optimization-guide', '/articles/build-mcp-server-python-fastmcp'],
  },

  // ────────────────────────────────────────────
  // 30. Data Modeling / Dimensional Modeling Cheat Sheet
  // ────────────────────────────────────────────
  {
    slug: 'data-modeling',
    title: 'Data Modeling Cheat Sheet — Dimensional, SCD, Data Vault',
    shortDescription: 'Dimensional modeling, star vs snowflake schema, SCD Types 1/2/3/4, Data Vault 2.0, One Big Table, and choosing the right model for your warehouse.',
    category: 'architecture',
    difficulty: 'Intermediate',
    lastUpdated: '2026-12-19',
    intro: "Data modeling is the most durable skill in data engineering — the schemas you design outlive the warehouse they run on, the orchestrator that builds them, and usually your tenure at the company. The core frameworks: **Kimball dimensional modeling** (star schemas, fact + dimension tables, SCD types), **Data Vault 2.0** (hubs, links, satellites, highly normalized), **Inmon's Corporate Information Factory** (3NF enterprise warehouse → dimensional marts), and **One Big Table / denormalized** (the lakehouse + columnar era favorite for simplicity).\n\nThis cheat sheet covers the patterns and tradeoffs that actually matter in 2026: when to denormalize, when to keep SCD2 history, how to model slowly-changing reference data, how to handle events vs entities, and the **surrogate-key-vs-natural-key** debate that will never die.\n\n### The modeling decisions that matter in 2026\n\n**(1) Star schema still wins for BI**. Dashboards and self-service analytics map cleanly onto dims + facts + measures. Columnar engines (Snowflake, BigQuery, Redshift, Databricks SQL) love wide dimension tables joined to skinny fact tables. Don't over-normalize — 3NF for analytics is fighting the engine.\n\n**(2) SCD Type 2 for things that change + need history; Type 1 for things that change without history; Type 0 for immutable**. Common mistake: Type 2 on every dimension because \"history is nice to have\". The storage is fine but queries get harder, joins require temporal awareness, and your dashboards become inadvertently subtle. Default to Type 1 unless a business requirement forces Type 2.\n\n**(3) Events vs entities**. Fact tables come in three styles: transaction (one row per event, high volume), periodic snapshot (one row per entity per period, medium volume), accumulating snapshot (one row per process instance, updated over its lifecycle). Pick based on the questions you need to answer. Mixing styles in one table is a code smell.\n\n**(4) Natural key vs surrogate key**. Surrogate (generated INT/UUID) = cleaner joins, isolates dimension evolution, essential for SCD2 (natural key isn't unique across versions). Natural = easier debugging, no round-trip to look up IDs. 2026 consensus: surrogate keys in the dim, natural keys preserved as alternate-key columns.\n\n**(5) Data Vault for enterprise raw vaults, not for marts**. Vault excels at loose schema, high-velocity raw ingest, and audit — but consuming Vault directly from BI is painful. Typical pattern: Vault for raw layer, dimensional marts on top for consumption.",
    whenToUse: {
      use: [
        "You're designing a new warehouse or lakehouse schema",
        "You're refactoring an existing schema that's drowning in tech debt",
        "You're prepping DE interviews with modeling rounds (Kimball, Vault, SCD)",
        "You're training a team on dimensional modeling fundamentals",
        "You're evaluating One Big Table vs dimensional for a lakehouse"
      ],
      avoid: [
        "You need specific dbt syntax — use the dbt cheat sheets",
        "You need Snowflake-specific modeling — see Snowflake best practices",
        "You're looking for NoSQL/document modeling — different discipline",
        "You need ER-diagram software recommendations — out of scope"
      ]
    },
    sections: [
      {
        title: 'Modeling Approaches Compared',
        type: 'table',
        columns: ['Approach', 'Best For', 'Key Downside'],
        items: [
          ['Star Schema (Kimball)', 'BI / reporting, dashboards', 'Slower to evolve when sources change'],
          ['Snowflake Schema', 'Normalized dims save storage', 'More joins, slower queries'],
          ['Data Vault 2.0', 'Enterprise DW with many sources, auditability', 'Verbose, hard for BI without a mart on top'],
          ['3NF / Inmon', 'Atomic enterprise DW, then build marts', 'Heavy upfront design, slow to deliver'],
          ['One Big Table (OBT)', 'Columnar warehouses (Snowflake, BigQuery), simple dashboards', 'Wide tables, duplicated dim data'],
          ['Activity Schema', 'Product analytics, event-driven orgs', 'Few BI tools natively support it'],
          ['Medallion (Bronze/Silver/Gold)', 'Databricks lakehouse layering', 'Orthogonal to modeling — not a replacement'],
        ],
      },
      {
        title: 'Star Schema Example (Kimball)',
        type: 'code',
        language: 'sql',
        code: `-- Fact table: grain = one row per order line item
CREATE TABLE fct_order_lines (
  order_line_id   BIGINT PRIMARY KEY,
  order_id        BIGINT,
  order_date_key  INT        REFERENCES dim_date(date_key),
  customer_key    BIGINT     REFERENCES dim_customer(customer_key),
  product_key     BIGINT     REFERENCES dim_product(product_key),
  store_key       BIGINT     REFERENCES dim_store(store_key),
  quantity        INT,
  unit_price      DECIMAL(10,2),
  line_amount     DECIMAL(12,2),
  discount_amount DECIMAL(12,2)
);

-- Conformed dimension (SCD Type 2)
CREATE TABLE dim_customer (
  customer_key    BIGINT PRIMARY KEY,        -- surrogate
  customer_id     BIGINT,                    -- natural / business
  full_name       VARCHAR,
  email           VARCHAR,
  country         VARCHAR,
  tier            VARCHAR,
  effective_from  DATE,
  effective_to    DATE,                      -- NULL or 9999-12-31 for current
  is_current      BOOLEAN
);

-- Date dimension (build once, reuse across all facts)
CREATE TABLE dim_date (
  date_key    INT PRIMARY KEY,  -- YYYYMMDD
  full_date   DATE,
  day_of_week INT,
  month_num   INT,
  month_name  VARCHAR,
  quarter     INT,
  year        INT,
  is_weekend  BOOLEAN,
  is_holiday  BOOLEAN
);`,
      },
      {
        title: 'Slowly Changing Dimensions (SCD) Types',
        type: 'table',
        columns: ['Type', 'Behavior', 'When to Use'],
        items: [
          ['Type 0', 'Never change (insert-only or frozen)', 'Birth date, original signup source'],
          ['Type 1', 'Overwrite — lose history', 'Typos, corrections, non-analytical attributes'],
          ['Type 2', 'New row per change with effective dates + is_current flag', 'History matters (customer tier changes, address changes)'],
          ['Type 3', 'Previous value stored in extra column', 'Track exactly 1 prior value (rare)'],
          ['Type 4', 'Current row in main table, history in separate table', 'Hot/cold split when history is huge'],
          ['Type 6 (1+2+3)', 'Hybrid: overwrite for corrections + versioning for real changes', 'Complex CRM data'],
        ],
      },
      {
        title: 'SCD Type 2 MERGE (Snowflake / dbt-style)',
        type: 'code',
        language: 'sql',
        code: `-- Close current row when any tracked attribute changes
MERGE INTO dim_customer d
USING (
  SELECT
    s.customer_id, s.full_name, s.email, s.country, s.tier,
    CURRENT_DATE() AS load_date
  FROM staging.customers s
) s
ON d.customer_id = s.customer_id AND d.is_current = TRUE
WHEN MATCHED AND (
    -- NULL-safe change detection: plain <> misses NULL -> value changes
    NOT EQUAL_NULL(d.full_name, s.full_name) OR
    NOT EQUAL_NULL(d.email,     s.email)     OR
    NOT EQUAL_NULL(d.country,   s.country)   OR
    NOT EQUAL_NULL(d.tier,      s.tier)
) THEN UPDATE SET
    d.effective_to = s.load_date - 1,
    d.is_current  = FALSE;

-- Insert new current version (and brand-new customers)
INSERT INTO dim_customer (
  customer_key, customer_id, full_name, email, country, tier,
  effective_from, effective_to, is_current
)
SELECT
  dim_customer_seq.NEXTVAL,
  s.customer_id, s.full_name, s.email, s.country, s.tier,
  CURRENT_DATE(), DATE '9999-12-31', TRUE
FROM staging.customers s
LEFT JOIN dim_customer d
  ON d.customer_id = s.customer_id AND d.is_current = TRUE
WHERE d.customer_id IS NULL
   OR (NOT EQUAL_NULL(d.full_name, s.full_name)
       OR NOT EQUAL_NULL(d.email, s.email)
       OR NOT EQUAL_NULL(d.country, s.country)
       OR NOT EQUAL_NULL(d.tier, s.tier));`,
      },
      {
        title: 'Modeling Rules That Save You Later',
        type: 'tips',
        items: [
          'Always define the grain of a fact in one sentence before writing DDL — "one row per order line per day"',
          'Use surrogate keys (BIGINT sequences) on dimensions — never foreign-key to a natural key that can change',
          'Conform dimensions across facts — dim_customer used by fct_orders AND fct_support should be the same table',
          'Never join fact to fact — always go through a dimension (or create a bridge table)',
          'Degenerate dimensions (order_id on fct_order_lines) are fine — not every attribute needs a dim table',
          'Store additive measures in facts (quantity, amount); derive ratios in the BI layer',
          'Use dim_date and dim_time_of_day — never compute date parts in ad-hoc queries',
          'Junk dimensions group unrelated flags (is_return, payment_type) — keeps fact table narrow',
          'For Data Vault, Hubs hold business keys, Links capture relationships, Satellites store attributes with load_date',
          'On columnar warehouses (Snowflake/BigQuery), consider OBT (denormalized wide table) for simple dashboards — joins are cheap but wide scans are cheaper',
        ],
      },
      {
        title: 'Common Interview Q&A',
        type: 'qna',
        items: [
          { question: 'When would you pick star schema over One Big Table on Snowflake?', answer: 'Star schema wins when: (1) Dimensions have rich attributes used across many facts — reuse saves storage and ensures consistency. (2) Dimensions change (SCD Type 2) — updating one row in a dim is cheaper than updating millions of fact rows. (3) BI tool expects star (many dashboards auto-join on dims). OBT wins when: (1) Single fact, shallow analytics. (2) Aggressive denormalization for fastest dashboard scans. (3) Team is small and schema evolution is infrequent. Many teams use star for core and OBT for specific high-volume dashboards.' },
          { question: 'How do you design for late-arriving facts?', answer: 'Late-arriving fact scenario: order row arrives after the customer dim has been updated to a newer version. Options: (1) Use is_current + effective dates on dim: look up the dim row whose effective_from/to range covers the fact event_date. (2) Store the snapshot date on the fact and always join on business key + date range (slower but accurate). (3) Accept "as-is at load time" if business is OK with that. In dbt, a macro like scd_join(fact.event_date, dim, business_key) encapsulates the range lookup.' },
          { question: 'How is Data Vault different from Kimball and when do you use it?', answer: 'Data Vault 2.0 separates keys (Hubs), relationships (Links), and descriptive data (Satellites). Advantages: append-only (easy audit), agile (add sources without redesign), parallel loading. Disadvantages: 3-5x more tables than Kimball, not query-friendly — you always build a Kimball star on top for BI. Use Data Vault for: enterprise warehouses with 50+ sources, regulated industries needing full auditability, teams with dedicated modelers. Skip for small-to-mid analytics where Kimball ships faster.' },
          { question: 'Explain additive, semi-additive, and non-additive facts.', answer: 'Additive: can be summed across all dimensions (revenue, quantity). Semi-additive: summable across some dimensions, not time (account balance — sum across customers at a point in time, but not across days). Non-additive: never summable (unit price, ratios, percentages). Implication: semi-additive needs period-ending snapshots (fct_balance_daily), non-additive should be derived at query time, not stored pre-aggregated.' },
        ],
      },
      {
        title: "Fact Types, Keys & Dimension Patterns",
        type: "table",
        columns: ["Pattern", "Shape", "Watch out for"],
        items: [
          ["Transaction fact", "One row per event", "Grain sentence first; measures must be additive or derived"],
          ["Periodic snapshot", "One row per entity per period", "Semi-additive balances: sum across entities, never across time"],
          ["Accumulating snapshot", "One row per process, updated in place", "Milestone date keys stay NULL until reached; use an unknown-member row"],
          ["Bridge table", "Many-to-many between fact and dimension", "Weighting factors or measures double-count"],
          ["Degenerate dimension", "Business key kept on the fact (order_id)", "Fine and useful; do not build a dim table just for it"],
          ["Junk dimension", "Unrelated low-cardinality flags in one dim", "Keeps the fact narrow; rebuild when flag combinations explode"],
          ["Role-playing dimension", "dim_date as order_date, ship_date, due_date", "Views or aliases per role, one physical table"],
          ["Unknown member", "Surrogate key -1 / 0 for missing dimension rows", "Late-arriving dims join to unknown, then get restated — never drop the fact"],
        ],
      },
      {
        title: "Data Modeling Review Checklist",
        type: "checklist",
        items: [
          { label: "Grain stated in one sentence", detail: "One row per ___ per ___; every measure and key checked against it.", checked: true },
          { label: "SCD type chosen per attribute, not per table", detail: "Type 2 only where history is queried; Type 1 for corrections.", checked: true },
          { label: "Change detection is NULL-safe", detail: "EQUAL_NULL / IS DISTINCT FROM — plain <> silently misses NULL transitions.", checked: true },
          { label: "Dimensions conformed across facts", detail: "The same dim_customer, same surrogate keys, everywhere it appears.", checked: true },
          { label: "Late-arriving facts and dims have a policy", detail: "Unknown member plus restatement, or date-range lookup — decided, not improvised.", checked: true },
          { label: "Ratios derived, not stored", detail: "Store numerator and denominator; percentages in the BI layer.", checked: true },
        ],
      },
    ],
    faqs: [
      { question: 'Is dimensional modeling still relevant in 2026?', answer: 'Yes — even with columnar warehouses (Snowflake, BigQuery, Databricks SQL) where joins are cheap, dimensional modeling remains the clearest way to structure analytics. What has changed: you can denormalize more aggressively (OBT for simple cases), skip snowflake schemas (storage is cheap), and use column-level lineage tools. The core idea — facts at a clear grain + conformed dimensions — still prevents the BI chaos that plagues ad-hoc schemas.' },
      { question: 'What is the Medallion architecture and how does it relate to Kimball?', answer: 'Medallion (Bronze → Silver → Gold) is a lakehouse LAYERING pattern, not a modeling approach. Bronze = raw, Silver = cleaned/joined, Gold = business-ready. You still need a modeling approach inside Gold — typically Kimball star schema or OBT. Think of Medallion as the zones (promotion stages) and Kimball as what you model within the Gold zone.' },
      { question: 'SCD Type 2 vs snapshots — which should I use?', answer: 'SCD Type 2: one row per version with effective_from/to. Efficient storage (only writes on change), needs careful joins on date ranges. Snapshots: one row per entity per day (or week). Simpler joins (dim_customer_20260415), but 365x storage for a daily snapshot. Use SCD Type 2 for large dims (millions of rows) and snapshots for small, high-change-rate dims where simplicity matters. dbt snapshots generate SCD Type 2 automatically.' },
      { question: 'How do surrogate keys help and when can I skip them?', answer: 'Surrogate keys (auto-increment integers) insulate dims from source-system changes. Benefits: (1) Stable across source re-keyings. (2) Smaller joins than long natural keys (UUID strings). (3) Allow SCD Type 2 (multiple rows per natural key need a unique surrogate). Skip when: dim is static (dim_date uses YYYYMMDD), performance is fine on natural key, no SCD Type 2 needed. On Snowflake, sequences or IDENTITY columns generate surrogates cheaply.' },
      { question: 'Should I build a data mart per team or one centralized warehouse?', answer: 'Modern answer: one centralized conformed warehouse (shared facts + dims) + team-specific marts on top (team views or small mart schemas). This avoids the silo-per-team anti-pattern where every team rebuilds customer dim differently. dbt project structure supports this: models/core/ (shared) and models/marts/<team>/ (team-specific). Access control via schema-level grants.' },
      { question: 'How do I handle many-to-many relationships in a star schema?', answer: 'Use a bridge table between the fact and the dim. Example: an order can have multiple promotions. Create bridge_order_promotion(order_id, promotion_key, weighting_factor) so aggregations can allocate revenue correctly. Bridges can explode row counts, so always document allocation semantics and test against ungrouped totals.' },
      { question: 'What is a junk dimension and why use one?', answer: 'A junk dimension combines several low-cardinality flags (is_return, payment_type, shipping_method) into one dim with all valid combinations. Keeps fact table narrow (one key vs 3 columns), centralizes flag definitions, and allows adding new attributes without altering the fact. Especially useful when facts are billions of rows.' },
    ],
    relatedSlugs: ['snowflake-sql', 'dbt-commands', 'snowflake-best-practices', 'data-engineering-interview-questions'],
    relatedArticles: ['/articles/dbt-projects-snowflake-structure', '/articles/snowflake-cortex-code-dbt-optimization-guide'],
  },
{
  "slug": "dbt-interview-questions",
  "title": "dbt Interview Questions: Answers I'd Actually Give",
  "shortDescription": "dbt interview questions with say-as-is answers on ref/source, incremental models, snapshots, tests, macros, contracts and slim CI \u2014 from production Snowflake + dbt work.",
  "category": "interview",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "Most dbt interview prep fails in a specific way: candidates can recite what a materialization is, then go quiet when asked what happens when an incremental model meets a late-arriving correction. I have run dbt against Snowflake in production \u2014 medallion layers, snapshots feeding history tables, Soda checks sitting next to dbt tests \u2014 and the questions that separated people in interviews I have sat through were never the definitions. They were the follow-ups: why is your unique_key wrong, what does on_schema_change actually do to the target table, and how do you stop CI from rebuilding four hundred models for a one-line change?\n\nSo this sheet is organised the way those conversations actually go. The first block is the core model \u2014 ref, source, materializations, targets \u2014 answered in one breath each, the way you would say them out loud. The second block is where interviews are won: incremental strategies, the is_incremental() trap, snapshot strategies, and what breaks when source data arrives late or gets restated. Testing comes third, because 'we have tests' is not an answer; which test, at which layer, failing which build, is. Macros and Jinja follow, then a slim-CI checklist you can walk an interviewer through step by step.\n\nOne honest note before you memorise anything here: say the answer, then add one sentence from your own project. Interviewers are listening for whether you have operated the thing. A correct definition plus 'in our project that bit us when\u2026' beats a longer definition every time. Where I give a rule of thumb below, it comes from a model I had to fix, not from the docs page.",
  "whenToUse": {
    "use": [
      "You have a dbt or analytics-engineering interview and want answers you can say out loud without reading",
      "You know dbt commands but freeze on incremental, snapshot or CI follow-ups",
      "You are moving from stored procedures to dbt and want the mental model, not just syntax"
    ],
    "avoid": [
      "You need the CLI flag reference \u2014 that is the dbt Commands sheet",
      "You want project-structure conventions \u2014 that is dbt Best Practices",
      "You have never written a model; build one first, then come back"
    ]
  },
  "sections": [
    {
      "title": "Core Concepts, Answered in One Breath",
      "type": "qna",
      "items": [
        {
          "question": "What is the difference between ref() and source()?",
          "answer": "ref() points at another dbt model and builds the DAG edge, so dbt knows ordering and can swap in a dev or deferred version. source() declares an external table dbt does not build \u2014 raw landing tables \u2014 and is where freshness checks and source tests attach. If I hard-code a table name instead of ref(), I lose lineage, deferral and environment portability in one move.",
          "tip": "Add: staging models are the only place source() should appear; everything downstream uses ref()."
        },
        {
          "question": "Walk me through the materializations and when you pick each.",
          "answer": "View for cheap, always-fresh logic, usually staging. Table when the query is expensive and read often, usually marts. Incremental when the table is large and append-or-merge of new rows is correct. Ephemeral for a reusable CTE that should not become an object \u2014 sparingly, because it hides logic from lineage and makes debugging harder. My default is view in staging, table or incremental after that, and I need a reason to deviate.",
          "tip": "Mention you can override per environment: views in dev, tables in prod."
        },
        {
          "question": "What do profiles and targets actually control?",
          "answer": "profiles.yml holds connection details; a target is one named environment inside it \u2014 dev, ci, prod \u2014 each pointing at its own database or schema and warehouse. The same project code runs everywhere; only the target changes. That separation is what makes per-developer dev schemas and slim CI possible without code branches per environment."
        },
        {
          "question": "How does dbt decide execution order?",
          "answer": "From the DAG it parses out of ref() and source() calls. Models with no unbuilt parents run first, in parallel up to the thread count. There is no hand-written sequence to maintain, which is exactly why a missing ref() is dangerous: the model still runs, just possibly before its input exists."
        }
      ]
    },
    {
      "title": "Incremental Models & Snapshots \u2014 Where Interviews Are Won",
      "type": "qna",
      "items": [
        {
          "question": "How does an incremental model work, end to end?",
          "answer": "First run, or any --full-refresh, builds the whole table. Later runs evaluate is_incremental() as true, so my WHERE filter keeps only new or changed rows, and dbt merges or appends them into the target using the unique_key. The model is only as correct as that filter and that key; dbt does not diff the source for me.",
          "tip": "Name your strategy: merge on Snowflake for upserts, append only when rows are immutable events."
        },
        {
          "question": "What breaks with late-arriving data?",
          "answer": "If my filter is updated_at greater than the max already loaded, a correction stamped older than that watermark is silently skipped forever. My fixes, in order: look back a window of a few days and merge idempotently on the unique_key, or drive the filter off a load timestamp rather than the business timestamp. A lookback window plus merge costs a little compute and buys correctness; I take that trade."
        },
        {
          "question": "What does on_schema_change do, and which setting do you use?",
          "answer": "It controls what happens when the model's SELECT gains or loses columns versus the existing table. ignore leaves the table untouched and can break downstream; fail stops the run so a human looks; append_new_columns adds new columns only; sync_all_columns also drops removed ones. I use append_new_columns in production and treat a dropped column as a deliberate migration, not a side effect."
        },
        {
          "question": "Timestamp vs check strategy for snapshots?",
          "answer": "Timestamp strategy uses an updated_at column to detect change and set dbt_valid_from; it is cheap and precise if that column is trustworthy. Check strategy compares named columns row by row, for sources with no reliable updated_at, at higher scan cost. Either way, hard deletes need invalidate_hard_deletes or deleted rows look current forever \u2014 that one has bitten me, so I say it unprompted.",
          "tip": "Snapshots are SCD Type 2: dbt_valid_to null means current row."
        },
        {
          "question": "Your incremental model duplicated rows overnight. Debug it.",
          "answer": "First suspect is unique_key not actually being unique in the source batch \u2014 merge with duplicate keys produces duplicates or errors depending on the warehouse. Second, the filter reprocessed a window with an append strategy. Third, someone ran --full-refresh against a partial source. I check the compiled SQL, then row counts per key in the batch, then run history \u2014 in that order, before touching the model."
        }
      ]
    },
    {
      "title": "Testing, Freshness & Contracts",
      "type": "qna",
      "items": [
        {
          "question": "Generic, singular and unit tests \u2014 when each?",
          "answer": "Generic tests \u2014 unique, not_null, accepted_values, relationships \u2014 are declared in YAML and cover the invariants every key column should hold. Singular tests are one-off SQL assertions for a specific business rule, like debits equal credits. Unit tests mock input rows and assert output rows, so transformation logic is tested before it ever touches the warehouse. I want generic tests on every primary key, singular tests where money or counts must reconcile, and unit tests on gnarly CASE logic."
        },
        {
          "question": "How do source freshness checks work?",
          "answer": "You declare loaded_at_field plus warn_after and error_after thresholds on the source; dbt source freshness compares max(loaded_at) against now. It answers 'did data arrive', not 'is data correct' \u2014 I pair it with row-count and uniqueness tests, because a fresh load of garbage passes freshness happily."
        },
        {
          "question": "What is a model contract and when is it worth it?",
          "answer": "A contract pins column names and data types in YAML and dbt enforces them at build time, failing if the SELECT drifts. Worth it on models other teams consume, where a silent type change breaks their dashboards. Overkill on every staging model; the YAML maintenance cost is real."
        },
        {
          "question": "A test fails in production at 2 a.m. What should happen?",
          "answer": "Depends on severity, which is why I set severity: error on keys and reconciliation, warn on soft expectations. Error-severity failures should stop downstream promotion or at least page with the failing rows stored \u2014 store_failures \u2014 so the morning starts with evidence, not a rerun. A test nobody acts on is documentation, not a test."
        }
      ]
    },
    {
      "title": "Macros, Packages & Jinja Without the Magic",
      "type": "qna",
      "items": [
        {
          "question": "When do you write a macro instead of copying SQL?",
          "answer": "When the same logic appears in three or more models, or when it encodes a business rule that must change in exactly one place \u2014 currency conversion, surrogate keys, date spines. One use is just SQL; two is a coincidence I watch; three is a macro. I keep macros small and test them through the models that call them."
        },
        {
          "question": "Which packages do you actually use?",
          "answer": "dbt_utils for surrogate keys, pivots and generic tests; dbt_expectations or elementary-style observability where the team wants it. I pin versions in packages.yml and read the changelog before upgrading, because a package upgrade that changes compiled SQL across two hundred models is a migration, not a patch."
        },
        {
          "question": "What is the difference between compile-time and run-time in Jinja?",
          "answer": "Jinja runs at compile time on my machine or CI runner and produces SQL; the warehouse never sees Jinja. So a Jinja loop over a list I hard-code is fine, but querying the warehouse inside a macro with run_query happens at compile time too, with real cost and ordering implications. Knowing which side of that line code sits on explains most 'why is dbt slow to parse' mysteries."
        }
      ]
    },
    {
      "title": "Slim CI & State Selection \u2014 Walk-Through Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "Keep a production manifest",
          "detail": "After each prod deploy, store target/manifest.json as the state artifact CI compares against.",
          "checked": true
        },
        {
          "label": "Select only what changed, plus downstream",
          "detail": "dbt build --select state:modified+ --state <prod-artifacts> rebuilds changed models and everything they feed.",
          "checked": true
        },
        {
          "label": "Defer to production for the rest",
          "detail": "--defer makes ref() resolve unbuilt upstream models to their prod relations instead of rebuilding them.",
          "checked": true
        },
        {
          "label": "Build into a CI schema, never prod",
          "detail": "A dedicated target/schema per pull request, dropped afterwards, so CI cannot corrupt production tables.",
          "checked": true
        },
        {
          "label": "Run tests in the same build",
          "detail": "dbt build, not run-then-maybe-test: a model and its tests pass or fail together in DAG order.",
          "checked": true
        },
        {
          "label": "Fail the PR on contract or key-test breaks",
          "detail": "Severity error on unique/not_null for keys; warnings reported but not blocking.",
          "checked": true
        }
      ]
    },
    {
      "title": "Say-As-Is Traps",
      "type": "callout",
      "items": [
        {
          "variant": "warning",
          "title": "'dbt is an ETL tool'",
          "body": "It is the T. dbt transforms data already landed in the warehouse; extraction and loading belong to ingestion tooling or COPY-style loads. Saying this cleanly in the first minute signals you know where dbt sits in the stack."
        },
        {
          "variant": "warning",
          "title": "'Incremental means dbt figures out the delta'",
          "body": "No \u2014 you write the filter and choose the key; dbt executes the merge. Interviewers ask the late-arriving follow-up precisely to hear whether you know the delta logic is yours."
        },
        {
          "variant": "tip",
          "title": "Name a failure, not just features",
          "body": "One honest story \u2014 a snapshot that kept deleted rows current, a watermark that skipped corrections \u2014 does more for credibility than listing every materialization. Prepare two such stories before the interview."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "What are the most common dbt interview questions?",
      "answer": "ref vs source, materialization choice, how incremental models and snapshots work, testing strategy, and slim CI with state selection. Senior rounds add late-arriving data, schema-change handling and contract enforcement."
    },
    {
      "question": "Is dbt only for Snowflake?",
      "answer": "No. dbt Core works with Snowflake, BigQuery, Redshift, Databricks, Postgres, DuckDB and more through adapters; the modelling concepts transfer, while merge behaviour and DDL details vary by warehouse."
    },
    {
      "question": "dbt Core or dbt Cloud in an interview?",
      "answer": "Explain the concepts in Core terms \u2014 models, DAG, tests, state \u2014 and note Cloud adds hosted IDE, scheduling, CI and semantic layer. Concepts first; product surface second."
    }
  ],
  "relatedSlugs": [
    "dbt-commands",
    "dbt-best-practices",
    "data-quality-testing",
    "airflow-interview-questions",
    "git-for-data-engineers"
  ],
  "relatedArticles": [
    "/articles/dbt-incremental-models-late-arriving-data-snowflake",
    "/articles/dbt-snapshots-scd-type-2-snowflake-pitfalls",
    "/articles/dbt-state-skip-unchanged-models",
    "/articles/dbt-unit-testing-complete-guide"
  ]
},
{
  "slug": "airflow-interview-questions",
  "title": "Apache Airflow Interview Questions, Answered Plainly",
  "shortDescription": "Airflow interview questions with say-as-is answers: logical date, data intervals, executors, sensors, XCom, TaskFlow, dynamic mapping, and Airflow 2 vs 3.",
  "category": "interview",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "Airflow interviews have a tell. The first questions sound like trivia \u2014 what is a DAG, what is an operator \u2014 and then one question quietly decides the round: 'Your daily DAG runs at midnight; which day's data does it process?' Candidates who answer 'today's' have used Airflow. Candidates who talk about the logical date and the data interval have operated it. I have scheduled dbt builds and ingestion jobs through Airflow, including the 2 a.m. variety of failure, and nearly every painful lesson traced back to scheduling semantics, non-idempotent tasks, or XCom being used as a data pipeline.\n\nThis sheet follows that arc. Scheduling first, because everything else hangs off it: logical date, data interval, catchup, and why max_active_runs matters more than most tuning knobs. Executors second \u2014 Local, Celery, Kubernetes \u2014 with the honest version of when each is worth its operational cost. Then operators, sensors and deferrable tasks; XCom, TaskFlow and dynamic task mapping; and a reliability checklist covering idempotency, retries and trigger rules. It closes with Airflow 2 versus 3 differences, because that question is now standard and 'I have not looked' is a weak answer for a tool you claim daily.\n\nA word on how to use it: do not memorise paragraphs. For each answer, keep the first sentence \u2014 that is the say-as-is line \u2014 and attach one detail from a DAG you have actually run. Interviewers probe for operating experience, and a concrete detail answers the probe before it is asked.\n\nMy own scar tissue here is a DAG that loaded the same day twice because a task used the current date instead of the logical date, then 'fixed' it by deleting rows by hand. Every scheduling answer below is written so you never have to make that phone call, and so you can explain, calmly, why your DAG is safe to rerun for any date in the past.",
  "whenToUse": {
    "use": [
      "You have an Airflow or data-platform interview and scheduling questions keep tripping you",
      "You run DAGs but cannot explain logical date versus execution date cleanly",
      "You are evaluating Airflow 3 changes against a 2.x deployment"
    ],
    "avoid": [
      "You need DAG-authoring syntax from zero \u2014 start with Airflow Essentials",
      "You want production hardening patterns in depth \u2014 see Airflow Best Practices",
      "You are choosing between orchestrators; this sheet assumes Airflow"
    ]
  },
  "sections": [
    {
      "title": "Scheduling: The Questions That Decide the Round",
      "type": "qna",
      "items": [
        {
          "question": "What is the logical date, and why is it not 'now'?",
          "answer": "The logical date is the start of the data interval the run is responsible for. A daily DAG scheduled for midnight runs after the interval closes, so the run executing early on Tuesday carries Monday's logical date and should process Monday's data. Writing tasks against logical date instead of now() is what makes backfills and reruns produce the same result as the original run.",
          "tip": "Older Airflow called this execution_date; saying both names shows you have seen real codebases."
        },
        {
          "question": "What is a data interval?",
          "answer": "The window of data a run owns: for a daily schedule, midnight to midnight. Templates like data_interval_start and data_interval_end give tasks exact boundaries, so filters are half-open ranges instead of fragile 'yesterday' arithmetic. Most duplicate-or-missing-day bugs I have debugged were boundary bugs, not logic bugs."
        },
        {
          "question": "What does catchup do, and when do you turn it off?",
          "answer": "With catchup on, deploying a DAG with a past start_date creates runs for every missed interval. That is right for backfilling history deliberately and a footgun when a new DAG suddenly queues ninety runs against production. I default catchup=False for new DAGs and backfill explicitly with airflow dags backfill when history is actually wanted."
        },
        {
          "question": "Cron schedule or timetable?",
          "answer": "Cron covers fixed cadences. Timetables handle business calendars \u2014 skip weekends, run on the last business day, align to a vendor's delivery schedule. If the requirement contains the words 'business day', it is a timetable, and forcing it into cron plus Python date checks inside tasks is how schedules become unmaintainable."
        }
      ]
    },
    {
      "title": "Executors & Scaling, Honestly",
      "type": "qna",
      "items": [
        {
          "question": "Local, Celery or Kubernetes executor \u2014 how do you choose?",
          "answer": "LocalExecutor runs tasks as processes on the scheduler host: fine for small teams, one machine to babysit. CeleryExecutor distributes to a worker fleet via a broker: proven at scale, more moving parts. KubernetesExecutor launches each task as its own pod: clean isolation and per-task resources, at the cost of pod startup latency and Kubernetes operations. I choose by team size and existing platform, not by fashion; a small team on KubernetesExecutor often operates more platform than pipeline."
        },
        {
          "question": "What are pools and why not just raise parallelism?",
          "answer": "Pools cap concurrency for a shared resource \u2014 say, four tasks may hit a vendor API or a warehouse at once \u2014 regardless of overall parallelism. Raising global parallelism without pools just moves the bottleneck into someone else's rate limit. Pools are how you be a good citizen with finite downstream capacity."
        },
        {
          "question": "Your scheduler is lagging. Where do you look?",
          "answer": "DAG parsing time first: heavy top-level code in DAG files is parsed repeatedly and is the classic self-inflicted wound. Then database health, zombie tasks, and whether tasks do real work on the scheduler via sensors in poke mode. Most 'Airflow is slow' reports I have seen were parsing or poking, not the scheduler core."
        }
      ]
    },
    {
      "title": "Operators, Sensors & Deferrable Tasks",
      "type": "qna",
      "items": [
        {
          "question": "Sensor in poke mode versus reschedule versus deferrable?",
          "answer": "Poke mode holds a worker slot while waiting \u2014 acceptable for minutes, wasteful for hours. Reschedule mode releases the slot between checks. Deferrable operators suspend the task entirely and let the triggerer watch asynchronously, so thousands of waits cost almost nothing. My rule: short wait, poke; long wait, deferrable where available, reschedule otherwise.",
          "tip": "Name the triggerer component; it is the detail that proves Airflow 2.x+ experience."
        },
        {
          "question": "BashOperator for everything \u2014 what is wrong with that?",
          "answer": "It works and it hides everything: no typed parameters, no connection handling, retries rerun opaque shell, and lineage tools see a black box. Provider operators and TaskFlow functions expose intent, use Airflow connections properly, and fail with useful errors. Bash is for genuinely shell-shaped work, not as a universal adapter."
        },
        {
          "question": "How do you pass a file path or row count between tasks?",
          "answer": "XCom for small metadata \u2014 paths, counts, IDs, a watermark. The data itself goes to object storage or the warehouse and only the reference travels. The moment someone XComs a DataFrame, the metadata database becomes the pipeline, and it will eventually object."
        }
      ]
    },
    {
      "title": "XCom, TaskFlow & Dynamic Task Mapping",
      "type": "qna",
      "items": [
        {
          "question": "What is TaskFlow and what does it change?",
          "answer": "The @task decorator turns Python functions into tasks; return values become XComs automatically and dependencies are inferred from argument passing. DAGs read like Python instead of wiring diagrams. It does not change scheduling or execution semantics \u2014 it is authoring ergonomics, and saying so prevents the follow-up trap."
        },
        {
          "question": "When do you use dynamic task mapping?",
          "answer": "When the number of parallel units is known only at runtime: one task per file landed, per table, per region. expand() creates mapped task instances from an upstream list. The guardrails matter: cap max_map_length, and make each mapped task idempotent, because partial failure plus retry is the normal case, not the exception."
        },
        {
          "question": "What are the limits of XCom?",
          "answer": "Size and purpose. XComs live in the metadata database (or a custom backend), are not a data lake, and large payloads slow the scheduler and bloat backups. Small, serialisable metadata only. If the payload needs a schema discussion, it belongs in storage with a reference in XCom."
        }
      ]
    },
    {
      "title": "Reliability Checklist I Actually Run Through",
      "type": "checklist",
      "items": [
        {
          "label": "Every task idempotent",
          "detail": "Rerunning a task for the same logical date overwrites or merges to the same result \u2014 delete-then-insert or merge on key, never blind append.",
          "checked": true
        },
        {
          "label": "Retries with backoff, only where safe",
          "detail": "Transient API and warehouse errors retry; deterministic logic errors should fail fast and page, not retry five times.",
          "checked": true
        },
        {
          "label": "max_active_runs set deliberately",
          "detail": "Usually 1 for warehouse-loading DAGs, so a backfill cannot stampede the same tables concurrently.",
          "checked": true
        },
        {
          "label": "Trigger rules chosen, not defaulted",
          "detail": "all_success is rarely right for cleanup or notification tasks; none_failed_min_one_success and similar exist for a reason.",
          "checked": true
        },
        {
          "label": "SLA / freshness alerting on the data, not just task failure",
          "detail": "A green DAG that loaded zero rows is a failure the task graph cannot see; alert on output freshness too.",
          "checked": true
        },
        {
          "label": "Callbacks notify with context",
          "detail": "Failure alerts carry DAG, logical date and log link; 'task failed' with no context wastes the first ten minutes.",
          "checked": true
        }
      ]
    },
    {
      "title": "Airflow 2 vs 3 \u2014 What Actually Changed",
      "type": "table",
      "columns": [
        "Area",
        "Airflow 2.x",
        "Airflow 3.x"
      ],
      "items": [
        [
          "Scheduling",
          "Cron / timetable; logical date semantics",
          "Same core semantics; asset-aware scheduling matures (datasets renamed assets)"
        ],
        [
          "Task execution",
          "Workers talk to metadata DB",
          "Task Execution API: workers isolated from the database, better security posture"
        ],
        [
          "DAG versioning",
          "Limited; edits affect running DAGs awkwardly",
          "First-class DAG versioning for in-flight runs"
        ],
        [
          "UI",
          "Classic Flask UI",
          "Rebuilt React UI; grid/graph views reworked"
        ],
        [
          "Backfills",
          "CLI-driven, catchup semantics",
          "Improved backfill management and reprocessing controls"
        ],
        [
          "Migration note",
          "\u2014",
          "Most DAG code carries over; provider and auth changes need checking"
        ]
      ]
    }
  ],
  "faqs": [
    {
      "question": "What is the difference between logical date and execution date in Airflow?",
      "answer": "They are the same concept across versions: execution_date was renamed logical_date because it marks the start of the data interval, not when the task physically ran."
    },
    {
      "question": "Is Airflow an ETL tool?",
      "answer": "Airflow is an orchestrator. It schedules and monitors tasks; the transformation work happens in the systems tasks call \u2014 dbt, Spark, SQL, APIs. Treating Airflow as the compute layer is a common design mistake."
    },
    {
      "question": "How many tasks can one DAG have?",
      "answer": "Hundreds are common; thousands need care with parsing time and scheduler load. Dynamic task mapping often replaces hand-generated task sprawl more cleanly."
    }
  ],
  "relatedSlugs": [
    "airflow-essentials",
    "airflow-best-practices",
    "dbt-interview-questions",
    "python-api-ingestion",
    "data-quality-testing"
  ],
  "relatedArticles": [
    "/articles/airflow-vs-prefect",
    "/articles/dynamic-airflow-dags-snowflake-metadata",
    "/articles/snowflake-dbt-projects-airflow-orchestration",
    "/articles/why-i-stopped-using-snowflake-tasks-orchestration"
  ]
},
{
  "slug": "python-api-ingestion",
  "title": "Python API Ingestion for Data Engineers",
  "shortDescription": "Production REST API ingestion in Python: auth patterns, pagination, rate limits, retries with jitter, checkpointing, and landing raw JSON you can replay.",
  "category": "programming",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "A confession first, because it shapes everything below: production API ingestion was my named skill gap. I could write Python, I could land files into Snowflake, but the middle \u2014 pulling from a vendor REST API every day, surviving its rate limits, resuming after a failure without duplicating or losing records \u2014 I learned deliberately, from first principles, rather than inheriting it from a project. This sheet is those notes, organised the way I wish someone had handed them to me: the request fundamentals you must be precise about, the auth patterns that cover nearly every vendor, the four pagination styles and how to checkpoint each one, and the retry discipline that keeps a 429 from becoming an outage.\n\nThe core idea is boring and non-negotiable: land raw first, transform second. Every response page goes to object storage or a raw table exactly as received, with the request parameters and fetch timestamp attached, before any parsing opinion is applied. That single habit converts most ingestion incidents from 'data is wrong and gone' into 'replay the raw pages through fixed code'. Schema validation then quarantines bad records instead of failing the whole load, and the checkpoint file \u2014 last cursor, last page, last watermark \u2014 is what makes a rerun a resume instead of a restart.\n\nIf you are preparing for interviews, the Q&A at the end is the distilled version. If you are building the real thing, work top to bottom; each section assumes the previous one's discipline.\n\nWhat changed my mind about this topic was realising ingestion code is where data platforms quietly lose records: not in the warehouse, where constraints shout, but at the boundary, where a vendor changes a field name and a script keeps succeeding with nulls. Treat the boundary as hostile territory and the rest of the platform gets easier to trust.",
  "whenToUse": {
    "use": [
      "You are building a scheduled pull from a vendor REST API into a warehouse or lake",
      "Your ingestion script works once but duplicates, stalls or dies on rerun",
      "You need interview-ready answers on pagination, auth and rate limits"
    ],
    "avoid": [
      "The vendor offers a managed connector your team already pays for \u2014 use it",
      "You need streaming ingestion; this is batch pull, not webhooks or Kafka",
      "The API is internal and gRPC-based; patterns differ"
    ]
  },
  "sections": [
    {
      "title": "Request Fundamentals You Must Be Precise About",
      "type": "table",
      "columns": [
        "Thing",
        "What to know",
        "Production habit"
      ],
      "items": [
        [
          "GET vs POST",
          "GET is safe and idempotent; search-style APIs sometimes POST a query body",
          "Never assume POST means create; read the vendor docs for query endpoints"
        ],
        [
          "200 / 201 / 204",
          "Success variants; 204 means no body to parse",
          "Handle empty bodies explicitly instead of crashing on .json()"
        ],
        [
          "401 vs 403",
          "401: credentials missing/expired. 403: authenticated but not allowed",
          "Refresh token on 401 once; alert on 403 \u2014 retrying will not fix permissions"
        ],
        [
          "404",
          "Resource gone, or wrong base URL / version path",
          "Log the full URL; version-path typos are the usual cause"
        ],
        [
          "429",
          "Rate limited; may carry Retry-After header",
          "Honour Retry-After exactly; back off with jitter otherwise"
        ],
        [
          "5xx",
          "Vendor-side failure, often transient",
          "Retry with exponential backoff and a cap; then fail the run loudly"
        ],
        [
          "Timeouts",
          "Connect timeout and read timeout are different clocks",
          "Always set both, e.g. timeout=(5, 60); no timeout means a hung job"
        ],
        [
          "Headers",
          "Accept, Content-Type, User-Agent, vendor version headers",
          "Send an identifying User-Agent; vendors debug by it"
        ]
      ]
    },
    {
      "title": "Auth Patterns That Cover Nearly Every Vendor",
      "type": "code",
      "language": "python",
      "code": "import os, time, requests\n\n# 1) API key in header (preferred) \u2014 never in the URL, URLs get logged\nsession = requests.Session()\nsession.headers.update({\"X-API-Key\": os.environ[\"VENDOR_API_KEY\"],\n                        \"Accept\": \"application/json\"})\n\n# 2) OAuth2 client credentials with cached, expiring token\nclass TokenClient:\n    def __init__(self, token_url, client_id, client_secret):\n        self.token_url, self.id, self.secret = token_url, client_id, client_secret\n        self._token, self._expires_at = None, 0\n    def token(self):\n        if time.time() > self._expires_at - 60:  # refresh a minute early\n            r = requests.post(self.token_url, data={\n                \"grant_type\": \"client_credentials\",\n                \"client_id\": self.id, \"client_secret\": self.secret}, timeout=(5, 30))\n            r.raise_for_status()\n            body = r.json()\n            self._token = body[\"access_token\"]\n            self._expires_at = time.time() + body.get(\"expires_in\", 3600)\n        return self._token\n\n# Secrets come from the environment / secret manager, never from git.\n# On a 401 mid-run: refresh the token once and retry that page only."
    },
    {
      "title": "Pagination: Four Styles, One Checkpoint Discipline",
      "type": "code",
      "language": "python",
      "code": "# Cursor pagination (most robust for changing data)\ndef fetch_cursor(session, url, params, checkpoint):\n    cursor = checkpoint.get(\"cursor\")\n    while True:\n        p = {**params, **({\"cursor\": cursor} if cursor else {})}\n        page = get_with_retries(session, url, params=p).json()\n        yield page[\"data\"]\n        cursor = page.get(\"next_cursor\")\n        save_checkpoint({\"cursor\": cursor})   # after landing the page, not before\n        if not cursor:\n            break\n\n# Offset/limit: simple, but rows shift under concurrent writes ->\n# duplicates and skips. Prefer a stable sort + overlap window + dedupe on id.\n# Page-number: same caveat as offset.\n# Link header (GitHub style): follow rel=\"next\" URL verbatim; do not rebuild it.\n#\n# Rule that saves you: land the raw page, THEN advance the checkpoint.\n# Checkpoint-first loses data on crash; land-first only replays a page."
    },
    {
      "title": "Rate Limits & Retries Without Making It Worse",
      "type": "tips",
      "items": [
        "On 429, sleep for the Retry-After value if present \u2014 the vendor is telling you exactly how long; guessing shorter extends the ban.",
        "Exponential backoff with full jitter: sleep = random(0, min(cap, base * 2**attempt)). Jitter stops every worker retrying in lockstep.",
        "Retry only idempotent requests automatically. A retried POST that creates records needs an idempotency key from the vendor, or it creates duplicates.",
        "Cap total retry time per page and per run. A job that retries for six hours has failed; it just has not told you yet.",
        "Track rate-limit headers (X-RateLimit-Remaining and friends) and slow down before the wall, not after hitting it.",
        "Distinguish retryable (429, 502, 503, 504, timeouts) from fatal (400, 401 after refresh, 403, 404). Retrying a 400 is just scheduled failure.",
        "One session, connection pooling, sensible page size: fewer, larger requests beat thousands of tiny ones for both sides."
      ]
    },
    {
      "title": "Landing & Validation Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "Raw page landed before parsing",
          "detail": "JSON exactly as received, plus fetched_at, request params and page/cursor metadata, in object storage or a raw table.",
          "checked": true
        },
        {
          "label": "Checkpoint advanced after landing",
          "detail": "Resume replays at most one page; dedupe downstream on the record's natural key.",
          "checked": true
        },
        {
          "label": "Schema validation with quarantine",
          "detail": "Records failing validation go to a quarantine table with the reason; the load continues and someone gets alerted.",
          "checked": true
        },
        {
          "label": "Watermark strategy written down",
          "detail": "Updated-at watermark with an overlap window, or full snapshot for small reference data \u2014 chosen deliberately, not by default.",
          "checked": true
        },
        {
          "label": "Row-count reconciliation",
          "detail": "Compare landed count against the API's reported total where available; alert on drift beyond a threshold.",
          "checked": true
        },
        {
          "label": "Secrets and PII handled",
          "detail": "Keys from a secret manager, rotated; raw landing access-controlled because vendor payloads often contain personal data.",
          "checked": true
        }
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "How do you make API ingestion idempotent?",
          "answer": "Land raw pages immutably, checkpoint after landing, and merge into the target on the natural key with an updated-at comparison. A rerun then replays pages and converges to the same table instead of appending duplicates. Idempotency is a property of the landing-plus-merge design, not of the HTTP calls."
        },
        {
          "question": "Cursor or offset pagination \u2014 which and why?",
          "answer": "Cursor, whenever offered: it walks a stable position in the result set, so concurrent inserts do not shift rows between pages. Offset is simpler but skips or repeats rows under writes; if forced onto offset, I sort by a stable key, overlap the window, and dedupe on id."
        },
        {
          "question": "The API has no updated-at filter. How do you sync changes?",
          "answer": "Full snapshot each run into a dated landing, then diff against the previous snapshot on the natural key to derive inserts, updates and deletes. Fine for small-to-medium reference data; for large data I push the vendor for a changes endpoint or webhooks rather than diffing millions of rows nightly."
        },
        {
          "question": "How do you handle a vendor schema change?",
          "answer": "Raw landing means nothing is lost; validation quarantines records with the new shape instead of failing the load; the parse layer is versioned so old and new payloads can be replayed. The alert fires on quarantine rate, which is the earliest honest signal."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "requests or httpx for ingestion jobs?",
      "answer": "Either works for batch pulls. requests with a Session is the dependable default; httpx adds async and HTTP/2 if you genuinely need concurrency, at the cost of more moving parts."
    },
    {
      "question": "How big should a page size be?",
      "answer": "The largest the vendor allows without timeouts, commonly 100\u20131000 records. Fewer requests means fewer rate-limit tokens spent; watch response time and memory per page."
    },
    {
      "question": "Should ingestion code live in Airflow tasks?",
      "answer": "Airflow should schedule and monitor; the fetch logic belongs in a versioned Python package the task calls, so it can be tested and run outside the scheduler."
    }
  ],
  "relatedSlugs": [
    "python-for-data-engineers",
    "airflow-interview-questions",
    "airflow-essentials",
    "pandas-polars-for-data-engineers",
    "cdc-debezium"
  ],
  "relatedArticles": [
    "/articles/incremental-data-processing-vs-full-refresh",
    "/articles/data-freshness-sla-alert-design",
    "/articles/airflow-etl-audit-logger-snowflake"
  ]
},
{
  "slug": "kafka-for-data-engineers",
  "title": "Apache Kafka for Data Engineers: A Working Reference",
  "shortDescription": "Kafka cheat sheet for data engineers: partitions, consumer groups, producer config, delivery semantics, schema registry, and the interview answers that hold up.",
  "category": "architecture",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "Kafka is the system data engineers most often describe with adjectives \u2014 fast, scalable, exactly-once \u2014 and least often with mechanics. Interviews and design reviews punish that quickly. The questions that matter are mechanical: what does a partition guarantee, what happens to ordering when you add partitions, why did the consumer group rebalance at the worst moment, and what does exactly-once actually cover once data leaves Kafka for a warehouse? This sheet is my reference for those mechanics, written from studying and prototyping rather than from running a production cluster \u2014 I will flag where operational experience would change the answer, because pretending otherwise helps nobody.\n\nThe mental model to hold onto: Kafka is a distributed, append-only log. Producers append records to topic partitions; each record gets an offset within its partition; consumers read at their own pace and commit offsets to mark progress. Retention is time- or size-based, not consumption-based, which is what makes replay possible \u2014 a new consumer group can reread history from the beginning. Almost every Kafka design decision is a consequence of that log model: ordering exists only inside a partition, parallelism is capped by partition count, and delivery semantics are really a conversation about when offsets get committed relative to when work gets done.\n\nWork through it in order: core concepts, producer configuration, consumer groups, delivery semantics, schema evolution, then Q&A. The partition calculator tool on this site pairs well with the first section if you are sizing a topic.\n\nA useful discipline while reading: for every claim you make about a Kafka design, name the partition count, the key, and the offset-commit point. If a design cannot answer those three, it is a diagram, not a design. The sections below are ordered so you can practise exactly that, topic by topic, before anyone asks you to defend it live.",
  "whenToUse": {
    "use": [
      "You are designing an event pipeline into a lakehouse or warehouse and need the mechanics straight",
      "You face Kafka questions in a senior data-engineering interview or design round",
      "You are sizing partitions or choosing delivery semantics for a new topic"
    ],
    "avoid": [
      "You need cluster operations depth \u2014 broker tuning, ISR repair, tiered storage runbooks",
      "Your volume is a few thousand rows a day; a queue or scheduled pull is simpler",
      "You want Kafka Streams or Flink specifics \u2014 see the Flink sheet"
    ]
  },
  "sections": [
    {
      "title": "Core Concepts, Mechanically",
      "type": "table",
      "columns": [
        "Concept",
        "What it is",
        "Why you care"
      ],
      "items": [
        [
          "Topic",
          "Named stream of records, split into partitions",
          "The unit producers write to and consumers subscribe to"
        ],
        [
          "Partition",
          "Ordered, append-only log segment set; the parallelism unit",
          "Ordering guaranteed only within a partition; consumers per group \u2264 partitions"
        ],
        [
          "Offset",
          "Monotonic position of a record in its partition",
          "Consumer progress, replay and lag are all offset arithmetic"
        ],
        [
          "Broker",
          "A Kafka server holding partition replicas",
          "Throughput and fault tolerance scale with brokers"
        ],
        [
          "Replication factor",
          "Copies of each partition across brokers",
          "RF=3 is the common production default; survives broker loss"
        ],
        [
          "ISR",
          "In-sync replicas: followers caught up with the leader",
          "acks=all waits for ISR, defining your durability in practice"
        ],
        [
          "Consumer group",
          "Set of consumers sharing a subscription",
          "Each partition assigned to one member; scale-out and rebalancing live here"
        ],
        [
          "Retention",
          "How long records stay, consumed or not",
          "Enables replay and late-joining consumers; size it for your worst outage"
        ]
      ]
    },
    {
      "title": "Producer Configuration That Matters",
      "type": "code",
      "language": "python",
      "code": "from confluent_kafka import Producer\n\nproducer = Producer({\n    \"bootstrap.servers\": \"broker1:9092,broker2:9092\",\n    \"acks\": \"all\",                 # wait for ISR, not just leader\n    \"enable.idempotence\": True,    # producer retries cannot duplicate\n    \"linger.ms\": 20,               # small wait to batch = big throughput win\n    \"batch.size\": 65536,\n    \"compression.type\": \"lz4\",     # cheap CPU, good ratio for JSON events\n    \"retries\": 10,\n    \"max.in.flight.requests.per.connection\": 5,  # safe with idempotence on\n})\n\ndef delivered(err, msg):\n    if err:\n        raise RuntimeError(f\"delivery failed: {err}\")\n\n# Key decides partition: same key -> same partition -> ordering per entity\nproducer.produce(\"orders.events\", key=order_id.encode(),\n                 value=payload_bytes, callback=delivered)\nproducer.flush(30)\n# No key = round-robin-ish spread, no per-entity ordering. Choose deliberately."
    },
    {
      "title": "Consumer Groups & Rebalancing",
      "type": "tips",
      "items": [
        "Parallelism ceiling: a consumer group can usefully run at most one consumer per partition. Twelve partitions, twenty consumers \u2014 eight idle. Size partitions for peak parallelism, knowing you cannot easily shrink later.",
        "Rebalances happen when members join, leave, or stop heartbeating. During a rebalance, consumption pauses. Long processing between polls looks like death: tune max.poll.interval.ms or process asynchronously with care.",
        "Static group membership (group.instance.id) stops rolling deploys from triggering rebalance storms; it is the single kindest setting for operations.",
        "Commit offsets after processing, not before, unless losing records is acceptable. Auto-commit on a timer commits whatever was polled, processed or not \u2014 convenient in demos, a data-loss story in production.",
        "Consumer lag is your health metric: lag in records and, better, lag in time. Alert on the trend, not a single spike after a deploy.",
        "Adding partitions breaks key-to-partition mapping for existing keys, so per-entity ordering across the change is not guaranteed. Plan partition count up front; over-provision modestly."
      ]
    },
    {
      "title": "Delivery Semantics, Without the Marketing",
      "type": "table",
      "columns": [
        "Semantic",
        "How you get it",
        "What it costs / where it breaks"
      ],
      "items": [
        [
          "At-most-once",
          "Commit offset before processing",
          "Fast, loses records on crash; fine for metrics you can drop"
        ],
        [
          "At-least-once",
          "Process, then commit; idempotent downstream merge",
          "Duplicates possible; the sane default for warehouse ingestion"
        ],
        [
          "Exactly-once (in Kafka)",
          "Idempotent producer + transactions across read-process-write",
          "Real, but scoped: Kafka-to-Kafka. The warehouse sink is outside the transaction"
        ],
        [
          "Effectively-once (end to end)",
          "At-least-once delivery + dedupe/merge on natural key at sink",
          "What production pipelines actually build; say this in interviews"
        ]
      ]
    },
    {
      "title": "Schema Registry & Evolution Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "Avro or Protobuf with a registry, not free-form JSON",
          "detail": "Producers register schemas; consumers get compatibility checks instead of surprises.",
          "checked": true
        },
        {
          "label": "Compatibility mode chosen deliberately",
          "detail": "Backward (new schema reads old data) is the common default for consumers upgrading first.",
          "checked": true
        },
        {
          "label": "Add fields with defaults; never rename or retype in place",
          "detail": "Renames look like drop-plus-add and break readers; evolve additively.",
          "checked": true
        },
        {
          "label": "Key schema treated as seriously as value schema",
          "detail": "Changing key structure repartitions your world and breaks compaction semantics.",
          "checked": true
        },
        {
          "label": "Dead-letter topic for poison records",
          "detail": "One malformed record must not stall a partition; route, alert, inspect, replay.",
          "checked": true
        }
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "How do you guarantee ordering for events about the same order?",
          "answer": "Key records by order_id so they land in one partition, where order is preserved, and consume that partition with a single consumer in the group. The guarantee is per-key, not global \u2014 global ordering means one partition and no parallelism, which is almost never the right trade."
        },
        {
          "question": "Kafka versus a traditional queue like SQS or RabbitMQ?",
          "answer": "A queue deletes on consumption and suits task distribution; Kafka retains a replayable log and suits event streaming where multiple consumers read the same stream at different paces and history must be rereadable. If nobody will ever replay or fan out, a queue is simpler and I would say so."
        },
        {
          "question": "How do you land Kafka data into a warehouse reliably?",
          "answer": "Consume at-least-once into a raw landing table with topic, partition, offset and event key attached, then merge into modelled tables on the natural key, deduplicating replays. Offsets in the landing table make gaps and duplicates auditable instead of mysterious."
        },
        {
          "question": "What happens when a consumer falls behind for a day?",
          "answer": "Lag grows; retention must exceed the outage or records expire before consumption. Recovery is more parallelism up to the partition ceiling, faster processing, or accepting catch-up time. This is why retention sizing is an availability decision, not a storage afterthought."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "How many partitions should a topic have?",
      "answer": "Enough for peak consumer parallelism and throughput, with headroom, because increasing later breaks key ordering assumptions. Small topics often start at 6\u201312; measure per-partition throughput rather than guessing."
    },
    {
      "question": "Does Kafka guarantee exactly-once delivery to Snowflake or BigQuery?",
      "answer": "No. Kafka transactions cover Kafka-to-Kafka flows. Warehouse sinks achieve effectively-once through idempotent merges on natural keys, with offsets stored for audit."
    },
    {
      "question": "JSON or Avro on Kafka?",
      "answer": "Avro or Protobuf with Schema Registry for anything long-lived: smaller payloads and enforced evolution. JSON is fine for prototypes and low-volume internal topics."
    }
  ],
  "relatedSlugs": [
    "cdc-debezium",
    "apache-flink-streaming",
    "snowflake-snowpipe-streaming-interview",
    "file-formats-parquet-avro",
    "data-engineering-interview-questions"
  ],
  "relatedArticles": [
    "/articles/cdc-snapshot-to-binlog-handoff-watermark-architecture",
    "/articles/data-engineer-system-design-interview",
    "/articles/snowflake-openflow-ai-data-ingestion-guide"
  ]
},
{
  "slug": "apache-iceberg",
  "title": "Apache Iceberg Cheat Sheet: The Table Format, Explained",
  "shortDescription": "Apache Iceberg reference: metadata anatomy, partition evolution, schema evolution, maintenance (compaction, snapshot expiry), engine support, and interview Q&A.",
  "category": "architecture",
  "difficulty": "Advanced",
  "lastUpdated": "2026-12-19",
  "intro": "Iceberg clicked for me when I stopped thinking of it as a file format and started thinking of it as a database table whose storage happens to be Parquet files in object storage. The files are dumb. The intelligence is a tree of metadata \u2014 catalog pointing at a table metadata file, which points at manifest lists, which point at manifests, which list data files with statistics \u2014 and every commit swaps that pointer atomically, creating a new snapshot. That one design explains nearly every Iceberg feature people list separately: time travel is reading an old snapshot, schema evolution is metadata-only because columns are tracked by ID rather than position, partition evolution works because partitioning is a property of the table spec rather than the directory layout, and concurrent writers conflict at the catalog instead of corrupting files.\n\nI work with managed Iceberg tables from the Snowflake side, so this sheet keeps one foot in that world and one in the engine-neutral format: what the spec guarantees versus what a given engine exposes. That distinction matters in interviews and in vendor conversations, where 'supports Iceberg' can mean anything from full read-write with partition evolution to read-only scans of someone else's table.\n\nThe maintenance section deserves emphasis. Iceberg tables do not maintain themselves: small files accumulate, snapshots pile up, orphan files linger after failed jobs. Teams that adopt the format without scheduling compaction and expiry rediscover why warehouses hid all this. Budget for the janitor work when you choose the format.",
  "whenToUse": {
    "use": [
      "You are evaluating Iceberg against Delta or native warehouse tables",
      "You query or write Iceberg from Spark, Snowflake, Athena/Trino or DuckDB and need the model",
      "You face lakehouse questions in a senior interview"
    ],
    "avoid": [
      "You need Snowflake-specific Iceberg DDL and catalog integration detail \u2014 see the Snowflake Iceberg interview sheet",
      "Your data lives happily in one warehouse with one engine; openness may not pay for itself",
      "You want streaming ingestion design rather than table format mechanics"
    ]
  },
  "sections": [
    {
      "title": "Anatomy: Where the Intelligence Lives",
      "type": "table",
      "columns": [
        "Layer",
        "What it holds",
        "Why it matters"
      ],
      "items": [
        [
          "Catalog",
          "Pointer to current table metadata (REST, Glue, Hive, Polaris\u2026)",
          "Atomic commit point; concurrent writers resolve here"
        ],
        [
          "Table metadata file",
          "Schema, partition spec, sort order, snapshot list",
          "Every change writes a new one; old ones enable time travel"
        ],
        [
          "Manifest list",
          "Per-snapshot list of manifests with partition summaries",
          "Readers prune whole manifests without opening them"
        ],
        [
          "Manifest",
          "Data files with column statistics (min/max, null counts)",
          "File-level pruning: skip files that cannot match the filter"
        ],
        [
          "Data files",
          "Parquet (usually), ORC or Avro rows",
          "Dumb storage; interchangeable, compactable, replaceable"
        ],
        [
          "Delete files",
          "Position or equality deletes (merge-on-read)",
          "Row-level deletes without rewriting data files; read cost trade-off"
        ],
        [
          "Snapshot",
          "A consistent version of the table at a commit",
          "Time travel, rollback and incremental reads all read snapshots"
        ]
      ]
    },
    {
      "title": "Partitioning & Partition Evolution",
      "type": "code",
      "language": "sql",
      "code": "-- Hidden partitioning: partition by a transform, query by the column.\n-- Writers derive the partition value; readers never write dt = '...'.\nCREATE TABLE events (\n  event_id  BIGINT,\n  user_id   BIGINT,\n  event_ts  TIMESTAMP,\n  payload   STRING\n) USING iceberg\nPARTITIONED BY (days(event_ts), bucket(16, user_id));\n\n-- Query stays natural; pruning still happens via the transform:\nSELECT count(*) FROM events\nWHERE event_ts >= TIMESTAMP '2026-12-01' AND user_id = 42;\n\n-- Partition evolution: change the spec without rewriting history.\n-- Old files keep the old spec; new writes use the new one; reads span both.\nALTER TABLE events REPLACE PARTITION FIELD days(event_ts) WITH months(event_ts);"
    },
    {
      "title": "Schema Evolution Rules",
      "type": "tips",
      "items": [
        "Columns are tracked by immutable field IDs, so renaming a column is a metadata change, not a rewrite \u2014 readers map by ID, not by name or position.",
        "Adding a column is safe and instant; existing files simply return null for it. Dropping is metadata-only too, though the bytes remain until compaction rewrites files.",
        "Widening types (int to long, float to double) is allowed; narrowing is not. Plan numeric types generously at creation.",
        "Reordering columns is free, which sounds trivial until you have lived with position-based formats where it corrupts reads.",
        "Evolution is only as good as engine support: verify every engine that writes the table honours field IDs before trusting a rename across Spark, Snowflake and DuckDB.",
        "Struct field evolution follows the same ID rules; nested changes are where partial engine support shows up first \u2014 test them explicitly."
      ]
    },
    {
      "title": "Maintenance Checklist (The Janitor Work)",
      "type": "checklist",
      "items": [
        {
          "label": "Compact small files on a schedule",
          "detail": "Rewrite data files toward a target size (often 128\u2013512 MB); streaming writers especially create file confetti.",
          "checked": true
        },
        {
          "label": "Expire old snapshots deliberately",
          "detail": "Retention window balances time-travel needs against metadata and storage growth; expiry is what actually frees files.",
          "checked": true
        },
        {
          "label": "Remove orphan files",
          "detail": "Failed jobs leave files no snapshot references; periodic orphan cleanup reclaims storage safely with a grace period.",
          "checked": true
        },
        {
          "label": "Rewrite manifests when they fragment",
          "detail": "Many small manifests slow planning; manifest rewrite keeps metadata scans cheap.",
          "checked": true
        },
        {
          "label": "Watch delete-file ratio on merge-on-read tables",
          "detail": "Accumulated deletes tax every read; compaction applies them and resets the cost.",
          "checked": true
        },
        {
          "label": "Monitor metadata growth, not just data growth",
          "detail": "Planning time regressions usually trace to manifest and snapshot counts, visible before users complain.",
          "checked": true
        }
      ]
    },
    {
      "title": "Engine Support, Soberly",
      "type": "table",
      "columns": [
        "Engine",
        "Reads",
        "Writes",
        "Watch out for"
      ],
      "items": [
        [
          "Apache Spark",
          "Full",
          "Full, incl. maintenance procedures",
          "The reference implementation; other engines chase its feature set"
        ],
        [
          "Snowflake",
          "Managed Iceberg tables + external catalogs",
          "Managed tables fully; external varies",
          "Catalog choice decides who owns commits and maintenance"
        ],
        [
          "Athena / Trino",
          "Strong",
          "Improving; DML support varies by version",
          "Check MERGE/DELETE and partition-evolution support per release"
        ],
        [
          "DuckDB",
          "Strong for analytics",
          "Write support maturing via iceberg extension",
          "Excellent local reader; verify write semantics before pipelines depend on it"
        ],
        [
          "Flink",
          "Streaming reads/writes",
          "Streaming writes with commit coordination",
          "Small-file management is on you; compaction is not optional"
        ]
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Iceberg versus Delta Lake in one minute?",
          "answer": "Both are open table formats giving ACID, time travel and schema evolution over Parquet in object storage. Iceberg's metadata tree and hidden partitioning suit multi-engine estates; Delta grew up with Databricks and Spark and integrates deeply there, with UniForm bridging formats. I choose by engine gravity: Databricks-centric shops lean Delta, multi-engine shops lean Iceberg, and I would verify the specific features we need in the engines we run."
        },
        {
          "question": "What is hidden partitioning and why does it matter?",
          "answer": "The table partitions by transforms of columns \u2014 days(event_ts), bucket(user_id) \u2014 and queries filter on the raw columns while Iceberg prunes using the transform. Users cannot forget the partition predicate, and the spec can evolve without rewriting history. It removes a whole class of 'query scanned everything' incidents."
        },
        {
          "question": "How does Iceberg handle concurrent writers?",
          "answer": "Optimistic concurrency at the catalog: each writer builds a new metadata file based on the snapshot it read, then atomically swaps the catalog pointer. If the pointer moved meanwhile, the commit retries against the new snapshot or fails cleanly. No locks on data files, no partial writes visible to readers."
        },
        {
          "question": "Copy-on-write or merge-on-read?",
          "answer": "Copy-on-write rewrites data files on update/delete: expensive writes, fast reads. Merge-on-read writes delete files and applies them at read time: cheap writes, reads pay until compaction. Streaming and CDC-heavy tables lean merge-on-read with scheduled compaction; read-heavy marts lean copy-on-write."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Is Apache Iceberg a file format?",
      "answer": "No. Iceberg is a table format: metadata over data files, usually Parquet. The format layer provides snapshots, schema and partition evolution, and ACID commits."
    },
    {
      "question": "Can Snowflake and Spark write the same Iceberg table?",
      "answer": "Yes, when they share a catalog and both honour the spec features in use. Catalog ownership, delete modes and maintenance responsibility must be agreed explicitly."
    },
    {
      "question": "What catalog should we use for Iceberg?",
      "answer": "A REST catalog (such as Polaris or a managed offering) is the interoperable direction; Glue suits AWS-centric estates. Avoid file-based Hadoop catalogs in production \u2014 no atomicity guarantees."
    }
  ],
  "relatedSlugs": [
    "delta-lake",
    "snowflake-iceberg-tables-interview",
    "databricks",
    "data-modeling",
    "file-formats-parquet-avro"
  ],
  "relatedArticles": [
    "/articles/delta-lake-vs-iceberg",
    "/articles/snowflake-managed-iceberg-tables-complete-guide-2026",
    "/articles/native-tables-to-dynamic-iceberg-v3-snowflake",
    "/articles/databricks-unity-catalog-iceberg-2026"
  ]
},
{
  "slug": "delta-lake",
  "title": "Delta Lake Concepts: Transaction Log, CDF & Maintenance",
  "shortDescription": "How Delta Lake works: transaction-log mechanics, OPTIMIZE and liquid clustering, Change Data Feed, VACUUM traps and Q&A. For copy-paste command syntax, see the Delta Lake Commands cheat sheet.",
  "category": "architecture",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "Delta Lake is easiest to understand as Parquet plus a transaction log with opinions. The data files in your table directory are ordinary Parquet; the _delta_log folder beside them records every commit as a JSON entry \u2014 files added, files removed, schema, protocol versions \u2014 with periodic Parquet checkpoints so readers do not replay ten thousand JSON files to open a table. A reader reconstructs the table by taking the latest checkpoint and applying later log entries, which is how Delta gets ACID transactions, time travel and schema enforcement out of object storage that natively offers none of those.\n\nI come to Delta from the Snowflake and Iceberg side rather than as a Databricks native, and this sheet is written from that angle: the mechanics you need to reason about correctness, the DML patterns that carry production pipelines, and the maintenance operations \u2014 OPTIMIZE, ZORDER, liquid clustering, VACUUM \u2014 whose misuse causes the incidents. One trap deserves its reputation: VACUUM with a short retention deletes files that time travel and long-running readers still need, and the default seven-day guardrail exists because people kept learning this the hard way.\n\nIf your estate is Databricks-centric, Delta is the path of least resistance and this is your daily reference. If you are comparing formats, read it alongside the Iceberg sheet and the Delta-versus-Iceberg article; the honest differences are engine gravity and metadata design, not capability checklists.\n\nOne more framing that helps Snowflake engineers: Delta's log is doing the job Snowflake's cloud services layer does invisibly \u2014 tracking which files constitute the table, enforcing schema, and remembering history. When maintenance feels like extra work compared with a warehouse, that is because it is work the warehouse was doing for you, now visible and yours to schedule.",
  "whenToUse": {
    "use": [
      "You run or are adopting Delta on Databricks or Spark and need the working reference",
      "You are comparing Delta with Iceberg for a lakehouse decision",
      "You need MERGE, CDF or maintenance patterns for a production pipeline"
    ],
    "avoid": [
      "You need Databricks platform depth \u2014 Unity Catalog, workflows, pricing \u2014 see the Databricks sheet",
      "Your estate is Snowflake-native with no Spark; managed Iceberg may fit better",
      "You want streaming architecture rather than table mechanics"
    ]
  },
  "sections": [
    {
      "title": "The Transaction Log, Mechanically",
      "type": "table",
      "columns": [
        "Piece",
        "What it is",
        "Consequence"
      ],
      "items": [
        [
          "_delta_log/*.json",
          "One file per commit: add/remove file actions, schema, metadata",
          "Atomic commits; readers see whole versions or nothing"
        ],
        [
          "Checkpoints",
          "Parquet snapshots of log state, roughly every 10 commits",
          "Fast table opening without replaying the entire log"
        ],
        [
          "Version",
          "Monotonic commit number",
          "Time travel = read as of version or timestamp"
        ],
        [
          "Protocol versions",
          "Reader/writer feature requirements in the log",
          "Old clients refuse tables using features they cannot honour"
        ],
        [
          "Deletion vectors",
          "Bitmaps marking deleted rows inside files",
          "Row deletes without rewriting files; read-time filtering cost"
        ],
        [
          "Statistics in log",
          "Per-file min/max/null counts for indexed columns",
          "Data skipping: files pruned before opening, like Iceberg manifests"
        ]
      ]
    },
    {
      "title": "DML Patterns That Carry Pipelines",
      "type": "code",
      "language": "sql",
      "code": "-- Upsert: the workhorse for CDC and dimension loads\nMERGE INTO silver.customers AS t\nUSING staging.customers_batch AS s\nON t.customer_id = s.customer_id\nWHEN MATCHED AND s.updated_at > t.updated_at THEN UPDATE SET *\nWHEN NOT MATCHED THEN INSERT *;\n\n-- Targeted update / delete (rewrites affected files, or uses deletion vectors)\nUPDATE silver.orders SET status = 'cancelled'\nWHERE order_id IN (SELECT order_id FROM ops.cancellations);\nDELETE FROM silver.events WHERE event_date < '2025-01-01';\n\n-- Time travel and rollback\nSELECT * FROM silver.customers VERSION AS OF 42;\nSELECT * FROM silver.customers TIMESTAMP AS OF '2026-12-01 00:00:00';\nRESTORE TABLE silver.customers TO VERSION AS OF 42;  -- itself a new commit"
    },
    {
      "title": "OPTIMIZE, ZORDER & Liquid Clustering",
      "type": "tips",
      "items": [
        "OPTIMIZE compacts small files into larger ones; run it on a cadence matched to write pattern, not reflexively after every load.",
        "ZORDER co-locates rows by column values inside files so data skipping works on high-cardinality filters; it rewrites data, so order columns by filter frequency and keep the list short.",
        "Liquid clustering is the modern replacement: declare clustering keys, Delta incrementally clusters on write and OPTIMIZE, and keys can change without full rewrites. New tables should start here where supported.",
        "Partitioning plus ZORDER plus clustering is usually one mechanism too many. Pick based on cardinality: low-cardinality date partitioning, clustering for the rest.",
        "Auto-compaction and optimized writes on Databricks prevent much small-file pain at write time; verify they are on before scheduling heroic OPTIMIZE jobs.",
        "Measure before and after: file count, average file size, and bytes scanned on a representative query. Compaction without measurement is ritual."
      ]
    },
    {
      "title": "Change Data Feed & Streaming",
      "type": "code",
      "language": "python",
      "code": "# Enable CDF on the table (once)\nspark.sql(\"\"\"ALTER TABLE silver.customers\n             SET TBLPROPERTIES (delta.enableChangeDataFeed = true)\"\"\")\n\n# Read only what changed between versions \u2014 incremental downstream loads\nchanges = (spark.read.format(\"delta\")\n    .option(\"readChangeFeed\", \"true\")\n    .option(\"startingVersion\", last_processed_version + 1)\n    .table(\"silver.customers\"))\n# _change_type: insert / update_preimage / update_postimage / delete\n\n# Streaming write with checkpoint = exactly-once into the Delta sink\n(df.writeStream.format(\"delta\")\n   .option(\"checkpointLocation\", \"/checkpoints/customers\")\n   .outputMode(\"append\")\n   .toTable(\"bronze.customers_stream\"))\n# MERGE-based streaming upserts use foreachBatch with the MERGE above."
    },
    {
      "title": "Maintenance Checklist & the VACUUM Trap",
      "type": "checklist",
      "items": [
        {
          "label": "VACUUM retention at or above your time-travel promise",
          "detail": "Default guardrail is 7 days; shorter retention deletes files older versions need and can break running readers.",
          "checked": true
        },
        {
          "label": "OPTIMIZE cadence matched to write pattern",
          "detail": "Streaming tables need frequent small compaction; daily batch tables may need weekly. Watch file-size distribution.",
          "checked": true
        },
        {
          "label": "Log retention understood",
          "detail": "delta.logRetentionDuration controls how far back time travel reaches; align it with audit requirements.",
          "checked": true
        },
        {
          "label": "Schema evolution explicit",
          "detail": "mergeSchema for deliberate additions; never let a stray column silently reshape a production table.",
          "checked": true
        },
        {
          "label": "Constraints where they pay",
          "detail": "CHECK constraints and generated columns enforce invariants at write time; NOT NULL on keys catches upstream breakage early.",
          "checked": true
        },
        {
          "label": "UniForm considered for cross-engine reads",
          "detail": "Delta UniForm exposes Iceberg metadata so other engines can read the table; verify feature coverage for your readers.",
          "checked": true
        }
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "How does Delta Lake provide ACID on object storage?",
          "answer": "All changes are recorded as atomic commits in the transaction log; readers reconstruct a consistent version from checkpoint plus log entries, and writers conflict-check against the latest version before committing. Object storage only needs to store immutable files reliably \u2014 the log supplies the transaction semantics."
        },
        {
          "question": "Delta versus plain Parquet \u2014 what do you actually gain?",
          "answer": "Transactions, schema enforcement and evolution, time travel, DML (MERGE/UPDATE/DELETE), data skipping via log statistics, and change data feed. Plain Parquet gives none of those; every pipeline reinventing upserts over Parquet folders is rebuilding a table format badly."
        },
        {
          "question": "When would you choose Iceberg over Delta?",
          "answer": "When multiple engines must write, or the estate is not Databricks-centric: Iceberg's catalog-based commits and hidden partitioning suit multi-engine setups. Inside Databricks, Delta's integration \u2014 liquid clustering, CDF, UniForm \u2014 usually wins on ergonomics. I would validate the two or three features we depend on rather than argue formats in the abstract."
        },
        {
          "question": "What is the small-files problem and how do you fix it in Delta?",
          "answer": "Frequent small writes create thousands of tiny Parquet files; queries pay per-file overhead and planning slows. Fixes: optimized writes and auto-compaction at write time, scheduled OPTIMIZE, and liquid clustering to keep layout healthy incrementally instead of periodic full rewrites."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Is Delta Lake open source?",
      "answer": "Yes, the Delta Lake protocol and Spark implementation are open source; Databricks adds proprietary optimisations and managed features on top."
    },
    {
      "question": "Can other engines read Delta tables?",
      "answer": "Increasingly yes \u2014 via Delta connectors, and UniForm exposes Iceberg metadata for engines like Snowflake and Athena. Verify write support per engine; reads are more widely supported than writes."
    },
    {
      "question": "What does VACUUM actually delete?",
      "answer": "Data files no longer referenced by the current table version and older than the retention threshold. It does not delete current data, but short retention destroys time-travel history."
    }
  ],
  "relatedSlugs": [
    "apache-iceberg",
    "databricks",
    "pyspark",
    "cdc-debezium",
    "file-formats-parquet-avro",
    "delta-lake-commands"
  ],
  "relatedArticles": [
    "/articles/delta-lake-vs-iceberg",
    "/articles/databricks-unity-catalog-iceberg-2026",
    "/articles/medallion-architecture-reconsidered"
  ]
},
{
  "slug": "bigquery-for-data-engineers",
  "title": "BigQuery for Data Engineers: Costs, Slots & Partitioning",
  "shortDescription": "BigQuery cheat sheet: storage/compute model, partitioning and clustering, cost controls, loading options, SQL dialect differences vs Snowflake, and interview Q&A.",
  "category": "cloud",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "BigQuery surprises engineers from other warehouses in two directions at once. The good surprise: there is almost nothing to administer \u2014 no warehouses to size, no clusters to babysit, storage and compute fully separated, and a query that would need capacity planning elsewhere just runs. The expensive surprise arrives with the first invoice, because the default on-demand model bills by bytes scanned, and a careless SELECT * over an unpartitioned table is a purchase order. Most BigQuery competence is really cost competence: partition, cluster, filter early, dry-run before you run, and know when reservations beat on-demand.\n\nI am a Snowflake-first engineer, so this sheet doubles as my translation notes: where BigQuery's model genuinely differs (slots instead of warehouse credits, datasets instead of databases, load jobs and the Storage Write API instead of COPY), and where the concepts map cleanly enough that dialect is the only friction. That framing is also how BigQuery questions tend to appear in interviews for engineers coming from Snowflake or Redshift \u2014 less 'recite the docs', more 'how would your instincts mislead you here'.\n\nStructure follows the money: the storage and compute model, partitioning and clustering code, cost-control habits, loading paths, a dialect comparison table, then Q&A. The BigQuery cost calculator on this site is the companion for putting numbers on the on-demand versus capacity decision.\n\nThere is also a team-dynamics point worth stating plainly. In slot- or credit-based warehouses, waste is bounded by capacity someone provisioned. In on-demand BigQuery, every analyst with query access holds a spending instrument. Guardrails \u2014 quotas, partition filters, dry-run habits \u2014 are therefore not bureaucracy; they are what makes self-service analytics financially survivable for the team offering it.",
  "whenToUse": {
    "use": [
      "You are moving between Snowflake/Redshift and BigQuery and want the model differences",
      "Your BigQuery bill needs explaining or reducing",
      "You face GCP data-engineering interview questions"
    ],
    "avoid": [
      "You need GCP platform breadth \u2014 Dataflow, Composer, IAM design",
      "You want dbt-on-BigQuery project conventions in depth",
      "Your workload is transactional; BigQuery is an analytics engine"
    ]
  },
  "sections": [
    {
      "title": "Storage & Compute Model",
      "type": "table",
      "columns": [
        "Piece",
        "How it works",
        "Instinct to unlearn"
      ],
      "items": [
        [
          "Dataset / table",
          "Dataset \u2248 schema inside a project; tables hold columnar storage (Capacitor format)",
          "No database-per-environment habit; projects and datasets carry that role"
        ],
        [
          "On-demand compute",
          "Billed per byte scanned, with a monthly free tier",
          "Query cost is about data touched, not time taken"
        ],
        [
          "Slots",
          "Unit of compute capacity; editions (Standard/Enterprise) sell slot capacity",
          "No warehouse sizing; capacity planning replaces it"
        ],
        [
          "Reservations",
          "Committed slot pools assigned to projects/folders",
          "Predictable spend for steady workloads; waste if idle"
        ],
        [
          "Storage billing",
          "Active vs long-term storage pricing; physical vs logical bytes options",
          "Old partitions get cheaper automatically; compression matters"
        ],
        [
          "Caching",
          "Identical queries can return cached results free",
          "A rerun costing zero proves nothing about the first run"
        ]
      ]
    },
    {
      "title": "Partitioning & Clustering",
      "type": "code",
      "language": "sql",
      "code": "-- Partition by day, cluster by the columns people filter and join on\nCREATE TABLE analytics.events\nPARTITION BY DATE(event_ts)\nCLUSTER BY user_id, event_type\nOPTIONS (partition_expiration_days = 730,\n         require_partition_filter = TRUE)  -- refuse full scans, loudly\nAS SELECT * FROM staging.events;\n\n-- Integer-range partitioning for non-date keys\nCREATE TABLE analytics.orders\nPARTITION BY RANGE_BUCKET(order_id, GENERATE_ARRAY(0, 10000000, 100000))\nCLUSTER BY customer_id AS SELECT * FROM staging.orders;\n\n-- The query that respects the layout (partition filter + cluster columns)\nSELECT event_type, COUNT(*) AS n\nFROM analytics.events\nWHERE DATE(event_ts) BETWEEN '2026-12-01' AND '2026-12-07'\n  AND user_id = 42\nGROUP BY event_type;\n-- Dry-run first: the console/CLI reports bytes that would be billed."
    },
    {
      "title": "Cost Control Habits",
      "type": "tips",
      "items": [
        "Dry-run expensive queries and read the bytes-billed estimate before executing; make it a team norm for anything ad hoc over large tables.",
        "require_partition_filter on big tables converts accidental full scans into errors. Annoying once, cheaper forever.",
        "SELECT only needed columns. Columnar billing means SELECT * is literally buying columns you throw away.",
        "Partition expiration and lifecycle rules stop storage creep; long-term storage pricing helps only if data actually ages untouched.",
        "Set custom quotas \u2014 maximum bytes billed per query and per day per user \u2014 so a runaway notebook cannot spend the month's budget by lunch.",
        "Materialise repeated heavy joins into scheduled tables or materialized views instead of paying the scan for every dashboard refresh.",
        "Compare on-demand against slot reservations with real usage: steady, predictable workloads usually favour capacity; spiky exploration favours on-demand."
      ]
    },
    {
      "title": "Loading & Streaming Paths",
      "type": "table",
      "columns": [
        "Path",
        "Latency",
        "Use when"
      ],
      "items": [
        [
          "Load jobs (batch)",
          "Minutes",
          "Files in Cloud Storage; free loading, schema autodetect or explicit"
        ],
        [
          "Storage Write API",
          "Seconds",
          "Streaming ingestion with exactly-once semantics and schema evolution support"
        ],
        [
          "Legacy streaming inserts",
          "Seconds",
          "Older pipelines; per-row cost and weaker guarantees \u2014 migrate off"
        ],
        [
          "External tables / BigLake",
          "Query-time",
          "Data stays in Cloud Storage (Parquet/Iceberg/Delta); governance via BigLake"
        ],
        [
          "Datastream / CDC",
          "Near real time",
          "Database replication into BigQuery with change streams"
        ],
        [
          "Scheduled queries / Dataform",
          "Batch",
          "In-warehouse transformations; Dataform is the dbt-like option in GCP"
        ]
      ]
    },
    {
      "title": "SQL Dialect Differences vs Snowflake",
      "type": "table",
      "columns": [
        "Thing",
        "BigQuery",
        "Snowflake"
      ],
      "items": [
        [
          "Date truncation",
          "DATE_TRUNC(ts, MONTH)",
          "DATE_TRUNC('month', ts)"
        ],
        [
          "Current timestamp",
          "CURRENT_TIMESTAMP()",
          "CURRENT_TIMESTAMP()"
        ],
        [
          "Semi-structured",
          "STRUCT / ARRAY types, UNNEST",
          "VARIANT, FLATTEN"
        ],
        [
          "Qualify window filter",
          "QUALIFY supported",
          "QUALIFY supported"
        ],
        [
          "Case sensitivity",
          "Identifiers case-insensitive, preserve case",
          "Unquoted identifiers fold to UPPER"
        ],
        [
          "String concat",
          "CONCAT / || both",
          "|| or CONCAT"
        ],
        [
          "Sampling",
          "TABLESAMPLE SYSTEM",
          "SAMPLE / TABLESAMPLE"
        ],
        [
          "Scripting",
          "Procedural SQL, DECLARE/SET, BEGIN\u2026END",
          "Snowflake Scripting / stored procedures"
        ]
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "On-demand or slot reservations \u2014 how do you decide?",
          "answer": "Look at the workload shape. On-demand suits spiky, exploratory use and small teams; you pay per byte scanned. Reservations suit steady, high-volume production where predictable capacity beats per-query billing, accepting idle-slot waste. I would model both from query history \u2014 total bytes scanned versus slot-hours consumed \u2014 rather than argue from preference."
        },
        {
          "question": "Partitioning versus clustering \u2014 what is the difference?",
          "answer": "Partitioning splits the table into segments, usually by date, and prunes whole segments; there are limits on partition count. Clustering sorts data within partitions by chosen columns, enabling block pruning on filters and joins. Typical design: partition by day, cluster by the two or three columns every query filters on."
        },
        {
          "question": "Why did this query cost so much?",
          "answer": "Almost always bytes scanned: SELECT * over wide tables, no partition filter, or a join that forces scanning both sides fully. The fix sequence is dry-run to see bytes, add partition filters, prune columns, check clustering, and materialise if the same scan repeats. BigQuery makes cost visible per query in INFORMATION_SCHEMA, so this is diagnosable, not guesswork."
        },
        {
          "question": "How do you handle schema evolution in BigQuery loads?",
          "answer": "Additive changes \u2014 new nullable columns \u2014 are smooth via load options or Storage Write API schema updates. Renames and type changes need a new table or a view layer; I keep raw landing permissive and enforce shape in modelled tables, same discipline as any warehouse."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Does BigQuery have indexes?",
      "answer": "Not in the B-tree sense. Partitioning, clustering and search indexes for specific patterns provide pruning; the engine is built for scans with data skipping."
    },
    {
      "question": "What is a slot in BigQuery?",
      "answer": "A unit of compute capacity \u2014 roughly a virtual CPU with memory \u2014 used to execute query stages. Editions and reservations allocate slots; on-demand pricing abstracts them away."
    },
    {
      "question": "BigQuery or Snowflake for a new team?",
      "answer": "Ecosystem gravity decides most cases: GCP-native teams lean BigQuery, multi-cloud and data-sharing-heavy teams lean Snowflake. Model the pricing shape against your workload before deciding."
    }
  ],
  "relatedSlugs": [
    "aws-for-data-engineers",
    "azure-for-data-engineers",
    "snowflake-sql",
    "duckdb-for-data-engineers",
    "databricks"
  ],
  "relatedArticles": [
    "/articles/query-snowflake-in-duckdb-cut-costs",
    "/articles/snowflake-cost-optimization-techniques-2026",
    "/articles/medallion-architecture-reconsidered"
  ]
},
{
  "slug": "duckdb-for-data-engineers",
  "title": "DuckDB for Data Engineers: Local Analytics Superpowers",
  "shortDescription": "DuckDB cheat sheet: reading Parquet/CSV/JSON in place, PIVOT and COLUMNS syntax, ASOF joins, partitioned writes, Python interop, and when to stay local vs warehouse.",
  "category": "sql",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "DuckDB is the tool that quietly changed my default answer to 'how do I look at this data'. A folder of Parquet files, a CSV a vendor emailed, a JSON dump from an API \u2014 instead of loading any of it into Snowflake to ask three questions, I point DuckDB at the files and query them in place, with real SQL, window functions and joins, at speeds that still feel slightly unfair for a single process on a laptop. It is an embedded OLAP database: no server, no cluster, columnar execution, and a SQL dialect that keeps adding the conveniences other engines make you simulate with subqueries.\n\nFor data engineers the value is broader than ad hoc exploration. DuckDB is a serious local ELT engine for small-to-medium data, a test harness for transformation logic before it reaches the warehouse, a way to inspect lakehouse files without spinning up Spark, and increasingly an embedded component inside other tools. The honest limits matter just as much: it is single-node, concurrency is not its design centre, and data that needs governance, sharing and many simultaneous users belongs in a warehouse. Knowing where that line sits is most of the skill.\n\nThis sheet covers getting data in, the SQL superpowers worth memorising, file workflows, Python interop, and a decision checklist for DuckDB versus warehouse versus Spark.\n\nI keep a small ritual that this sheet formalises: before designing any ingestion for a new data source, I spend twenty minutes in DuckDB with the raw files \u2014 schema, null rates, duplicate keys, value distributions. Half the pipeline design decisions get made in that session, with evidence, instead of in a meeting with opinions. Cheap exploration upstream prevents expensive modelling downstream.",
  "whenToUse": {
    "use": [
      "You need to query Parquet, CSV or JSON files without loading them anywhere",
      "You want fast local transformation or prototyping before warehouse deployment",
      "You are evaluating DuckDB for small-data pipelines or embedded analytics"
    ],
    "avoid": [
      "Many concurrent users need governed, shared access \u2014 that is a warehouse",
      "Data volume or join complexity genuinely needs distributed compute",
      "You need row-level transactional updates at application scale"
    ]
  },
  "sections": [
    {
      "title": "Getting Data In: Query Files Where They Sit",
      "type": "code",
      "language": "sql",
      "code": "-- Parquet in place, glob patterns and hive partitioning included\nSELECT event_type, count(*) AS n\nFROM read_parquet('data/events/**/*.parquet', hive_partitioning = true)\nWHERE dt >= '2026-12-01'\nGROUP BY event_type;\n\n-- CSV with schema sniffing; JSON with structure detection\nSELECT * FROM read_csv_auto('vendor_extract.csv') LIMIT 10;\nSELECT * FROM read_json_auto('api_dump.json');\n\n-- Remote files over HTTPS / S3 (httpfs extension)\nINSTALL httpfs; LOAD httpfs;\nSELECT count(*) FROM read_parquet('s3://bucket/events/dt=2026-12-01/*.parquet');\n\n-- Attach a persistent database file when you want tables, not just queries\nATTACH 'analytics.duckdb' AS analytics;\nCREATE TABLE analytics.customers AS SELECT * FROM read_parquet('customers.parquet');"
    },
    {
      "title": "SQL Superpowers Worth Memorising",
      "type": "table",
      "columns": [
        "Feature",
        "What it does",
        "Example shape"
      ],
      "items": [
        [
          "FROM-first syntax",
          "Start with FROM; SELECT optional for exploration",
          "FROM events WHERE dt = '2026-12-01'"
        ],
        [
          "COLUMNS expression",
          "Select/transform columns by pattern",
          "SELECT COLUMNS('amount_.*') FROM orders"
        ],
        [
          "EXCLUDE / REPLACE",
          "All columns except / with one changed",
          "SELECT * EXCLUDE (raw_payload) FROM t"
        ],
        [
          "PIVOT",
          "Native pivot without CASE gymnastics",
          "PIVOT sales ON region USING sum(amount)"
        ],
        [
          "ASOF join",
          "Match each row to latest prior row by time",
          "FROM trades ASOF JOIN quotes ON symbol AND ts >= qts"
        ],
        [
          "QUALIFY",
          "Filter window results directly",
          "QUALIFY row_number() OVER (...) = 1"
        ],
        [
          "List/struct types",
          "First-class nested data with functions",
          "SELECT list_aggr(items, 'sum') FROM orders"
        ],
        [
          "Friendly errors",
          "Suggestions for mistyped columns/tables",
          "Saves the describe-table round trip"
        ]
      ]
    },
    {
      "title": "File Workflows: Writes, Partitions, Round-Trips",
      "type": "code",
      "language": "sql",
      "code": "-- Export a query result as compressed Parquet\nCOPY (SELECT * FROM events WHERE dt >= '2026-12-01')\nTO 'exports/events_dec.parquet' (FORMAT PARQUET, COMPRESSION ZSTD);\n\n-- Partitioned dataset write (hive-style directories)\nCOPY events TO 'exports/events'\n(FORMAT PARQUET, PARTITION_BY (dt), OVERWRITE_OR_IGNORE);\n\n-- CSV / JSON out, with headers where they help humans\nCOPY (SELECT * FROM summary) TO 'summary.csv' (HEADER, DELIMITER ',');\nCOPY (SELECT * FROM summary) TO 'summary.json' (FORMAT JSON, ARRAY true);\n\n-- Inspect a Parquet file's schema and metadata without loading it\nDESCRIBE SELECT * FROM read_parquet('mystery.parquet');\nSELECT * FROM parquet_metadata('mystery.parquet');"
    },
    {
      "title": "Python, pandas & Polars Interop",
      "type": "tips",
      "items": [
        "DuckDB queries pandas and Polars DataFrames in place by name \u2014 no registration ceremony \u2014 which makes it a SQL layer over whatever you already loaded.",
        "Relation API and .df() / .pl() / .arrow() conversions move results between DuckDB, pandas, Polars and Arrow with minimal copying; Arrow is the zero-copy bridge.",
        "Use DuckDB as the join/aggregation engine and pandas for the last-mile reshaping; each is better at its half.",
        "For pipeline code, the Python client with parameterised queries beats string-formatted SQL every time \u2014 injection and quoting bugs included.",
        "dbt-duckdb makes local dbt development genuinely fast for small projects and CI; models stay portable if you avoid dialect exotica.",
        "Memory: DuckDB spills to disk for large operations with a temp directory configured; set memory_limit deliberately on shared machines."
      ]
    },
    {
      "title": "When DuckDB, When Warehouse \u2014 Decision Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "Single analyst or pipeline, data fits one machine",
          "detail": "DuckDB. Laptop-to-server scale is larger than most people assume; try local first.",
          "checked": true
        },
        {
          "label": "Many users, governance, sharing, audit",
          "detail": "Warehouse. Concurrency, access control and lineage are platform features, not engine features.",
          "checked": true
        },
        {
          "label": "Exploring files before designing ingestion",
          "detail": "DuckDB in place; promote to a pipeline only once the questions stabilise.",
          "checked": true
        },
        {
          "label": "CI tests for transformation logic",
          "detail": "DuckDB or dbt-duckdb for fast, disposable runs; warehouse for final verification.",
          "checked": true
        },
        {
          "label": "Joins across terabytes with heavy shuffle",
          "detail": "Spark or warehouse MPP; single-node has a ceiling and pretending otherwise wastes a weekend.",
          "checked": true
        },
        {
          "label": "Embedded analytics inside a product",
          "detail": "DuckDB's home turf: in-process OLAP without operating a database server.",
          "checked": true
        }
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "DuckDB versus SQLite?",
          "answer": "SQLite is row-oriented OLTP: many small transactions, embedded in applications. DuckDB is columnar OLAP: scans, aggregations and joins over analytical data. Same embedded convenience, opposite workload. Choosing between them is choosing the access pattern."
        },
        {
          "question": "DuckDB versus Spark for a 50 GB dataset?",
          "answer": "DuckDB on one decent machine, almost certainly: no cluster startup, no shuffle tuning, columnar execution with spilling. Spark earns its complexity when data or concurrency exceeds one node, or the organisation already runs it as the platform. I would benchmark the actual query before provisioning anything."
        },
        {
          "question": "How does DuckDB read Parquet so fast?",
          "answer": "Column pruning, predicate pushdown into row-group statistics, dictionary and zone-map skipping, and vectorised execution. It reads only the columns and row groups the query needs, in parallel across cores \u2014 the same tricks warehouses use, minus the network."
        },
        {
          "question": "Can DuckDB query Iceberg or Delta tables?",
          "answer": "Yes, via extensions with maturing support: iceberg and delta extensions read table metadata and snapshots. Verify write and time-travel semantics for your version before building pipelines on it; reads are the dependable part today."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Is DuckDB free for commercial use?",
      "answer": "Yes, DuckDB is open source under the MIT licence, including commercial and embedded use."
    },
    {
      "question": "How much data can DuckDB handle?",
      "answer": "Comfortably tens to hundreds of gigabytes on one machine for analytical queries, more with spilling and good file layout. Concurrency and governance, not raw size, are usually the real limits."
    },
    {
      "question": "Does DuckDB replace pandas?",
      "answer": "They complement: DuckDB for SQL-shaped filtering, joining and aggregation over files or DataFrames; pandas or Polars for procedural reshaping. Many engineers use DuckDB as the query engine inside a Python workflow."
    }
  ],
  "relatedSlugs": [
    "sql-window-functions",
    "python-for-data-engineers",
    "snowflake-sql",
    "pandas-polars-for-data-engineers",
    "file-formats-parquet-avro"
  ],
  "relatedArticles": [
    "/articles/duckdb-vs-spark-when-to-switch",
    "/articles/query-snowflake-in-duckdb-cut-costs",
    "/articles/small-data-habits-sqlite-watermark-pipeline"
  ]
},
{
  "slug": "data-quality-testing",
  "title": "Data Quality Testing: dbt Tests, SodaCL & Great Expectations",
  "shortDescription": "Data quality reference from production SodaCL + dbt practice: quality dimensions, dbt generic/singular/unit tests, SodaCL checks, Great Expectations, gating vs alerting.",
  "category": "bestpractices",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "Data quality work taught me an uncomfortable lesson early: the checks are the easy part. Writing a uniqueness test or a SodaCL row-count check takes minutes. Deciding which failures should block a pipeline, which should alert a human, who owns the fix, and how you stop the alert channel becoming wallpaper \u2014 that is the actual engineering. I have run SodaCL checks alongside dbt tests against Snowflake in production, including building a DQ store so results were queryable history rather than log lines, and the systems that worked shared a trait: few, meaningful checks wired to clear consequences, not hundreds of assertions nobody read.\n\nThis sheet is organised around that reality. First the dimensions worth checking \u2014 freshness, completeness, uniqueness, validity, consistency \u2014 because a check without a dimension is just noise with syntax. Then the three toolkits side by side: dbt tests where models live, SodaCL as a declarative checks layer that also covers sources dbt does not own, and Great Expectations where Python-native validation and data docs fit the team. Finally the gating-versus-observing decision, which is where quality programmes succeed or quietly die.\n\nOne principle to carry through everything below: a test that never fails is not proof of quality, and a test that fails without consequence is not a test. Aim for checks you would act on at 2 a.m., and delete the rest without sentimentality.\n\nIf you are starting from zero, resist the urge to instrument everything. Pick the five tables whose wrongness would embarrass the team in front of leadership, write the checks that guard their keys, freshness and reconciliation, and wire those to consequences. A small system people trust expands naturally; a sprawling one people ignore contracts to nothing.",
  "whenToUse": {
    "use": [
      "You are setting up data quality checks for dbt/Snowflake pipelines",
      "You are choosing between dbt tests, Soda and Great Expectations",
      "Your alerts fire constantly and nobody acts \u2014 you need the gating model"
    ],
    "avoid": [
      "You need a vendor comparison of enterprise DQ platforms with procurement detail",
      "Your problem is upstream source reliability, not detection",
      "You want statistical anomaly detection depth beyond thresholds and baselines"
    ]
  },
  "sections": [
    {
      "title": "Quality Dimensions Worth Checking",
      "type": "table",
      "columns": [
        "Dimension",
        "Question it answers",
        "Typical check"
      ],
      "items": [
        [
          "Freshness",
          "Did data arrive on time?",
          "max(loaded_at) within SLA window"
        ],
        [
          "Completeness",
          "Is everything here?",
          "Row count vs expected range; missing partitions"
        ],
        [
          "Uniqueness",
          "Are keys actually keys?",
          "Duplicate count on primary key = 0"
        ],
        [
          "Validity",
          "Are values legal?",
          "Accepted values, ranges, formats, referential integrity"
        ],
        [
          "Consistency",
          "Do sources agree?",
          "Reconciliation totals across systems or layers"
        ],
        [
          "Accuracy",
          "Is it true?",
          "Spot reconciliation against source of truth; hardest to automate"
        ]
      ]
    },
    {
      "title": "dbt Tests: Where Models Live",
      "type": "code",
      "language": "yaml",
      "code": "# models/marts/schema.yml \u2014 generic tests on the contract surface\nmodels:\n  - name: fct_orders\n    columns:\n      - name: order_id\n        tests: [unique, not_null]\n      - name: status\n        tests:\n          - accepted_values:\n              values: ['placed', 'shipped', 'cancelled']\n      - name: customer_id\n        tests:\n          - relationships:\n              to: ref('dim_customers')\n              field: customer_id\n\n# Singular test (tests/assert_revenue_reconciles.sql):\n# SELECT 1 WHERE (SELECT sum(amount) FROM fct_orders)\n#             != (SELECT sum(amount) FROM stg_payments)\n# Unit tests mock inputs and assert outputs for gnarly logic.\n# Freshness lives on sources: loaded_at_field + warn/error thresholds."
    },
    {
      "title": "SodaCL Checks: Declarative, Source-to-Mart",
      "type": "code",
      "language": "yaml",
      "code": "# checks/orders.yml \u2014 SodaCL against Snowflake\nchecks for fct_orders:\n  - row_count > 0\n  - row_count between 10000 and 500000   # completeness sanity band\n  - missing_count(order_id) = 0\n  - duplicate_count(order_id) = 0\n  - invalid_count(status) = 0:\n      valid values: [placed, shipped, cancelled]\n  - freshness(loaded_at) < 6h\n  - schema:\n      fail:\n        when required column missing: [order_id, customer_id, amount]\n  - failed rows:\n      name: Negative amounts\n      fail query: |\n        SELECT order_id, amount FROM fct_orders WHERE amount < 0\n# Results land in a DQ store/history so trends are queryable,\n# not buried in CI logs. That history is what makes thresholds tunable."
    },
    {
      "title": "Great Expectations Concepts",
      "type": "table",
      "columns": [
        "Concept",
        "What it is",
        "Where it fits"
      ],
      "items": [
        [
          "Expectation",
          "A single verifiable assertion about data",
          "expect_column_values_to_not_be_null and friends"
        ],
        [
          "Expectation suite",
          "Named bundle of expectations for a dataset",
          "Versioned with code; reviewed like code"
        ],
        [
          "Checkpoint",
          "Runnable validation: batch + suite + actions",
          "CI gate or scheduled validation with notifications"
        ],
        [
          "Data Docs",
          "Generated HTML of suites and results",
          "Stakeholder-visible quality evidence"
        ],
        [
          "Profiling",
          "Auto-suggested expectations from sample data",
          "Bootstrap only; prune aggressively before trusting"
        ]
      ]
    },
    {
      "title": "Gating vs Observing \u2014 The Decision That Matters",
      "type": "checklist",
      "items": [
        {
          "label": "Block the build on key and reconciliation failures",
          "detail": "Duplicate primary keys or money that does not reconcile should stop promotion; downstream correctness depends on it.",
          "checked": true
        },
        {
          "label": "Alert, do not block, on freshness and volume drift",
          "detail": "Late data is usually upstream's story; page with context, let consumers see staleness banners.",
          "checked": true
        },
        {
          "label": "Quarantine bad records, load the good",
          "detail": "Row-level failures isolate to a quarantine table with reasons instead of failing million-row loads for twelve bad rows.",
          "checked": true
        },
        {
          "label": "Every check has an owner and a runbook line",
          "detail": "An alert without an owner is a notification that the team has agreed to ignore.",
          "checked": true
        },
        {
          "label": "Thresholds from history, reviewed quarterly",
          "detail": "Bands set from observed distributions in the DQ store; static guesses either cry wolf or sleep through incidents.",
          "checked": true
        },
        {
          "label": "Delete checks nobody acts on",
          "detail": "Review failing-but-ignored checks monthly; fix, downgrade or remove. Alert fatigue is a quality failure too.",
          "checked": true
        }
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "dbt tests or Soda \u2014 how do you choose?",
          "answer": "They overlap deliberately in my setups. dbt tests live with models and gate the build in DAG order \u2014 keys, relationships, business assertions. SodaCL covers sources and tables dbt does not own, freshness and schema checks, and gives a results history across the estate. Great Expectations fits Python-heavy teams wanting validation inside pipelines and data docs. The tool matters less than gating discipline and ownership."
        },
        {
          "question": "How do you test data quality for a new pipeline with no history?",
          "answer": "Start with invariants that need no history: keys unique and not null, referential integrity, accepted values, reconciliation against source counts. Add freshness from the SLA. Volume bands come after a few weeks of observed history in the DQ store; guessing them on day one manufactures false alarms."
        },
        {
          "question": "A dashboard number is wrong but all tests pass. What happened?",
          "answer": "Tests verify the properties I asserted, not truth. Usual culprits: logic error no test covered, upstream semantic change with valid-looking values, or a join fan-out that keeps keys unique in each table but multiplies measures. The response is a reconciliation or singular test encoding the invariant that would have caught it \u2014 every incident should leave a check behind."
        },
        {
          "question": "How do you measure whether data quality is improving?",
          "answer": "Incident count and detection time, percentage of failures caught by checks versus reported by consumers, and stale-data minutes against SLA. Check pass rate alone is vanity; consumers reporting fewer surprises is the metric that matters."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "What is SodaCL?",
      "answer": "Soda's declarative checks language: YAML assertions over tables \u2014 row counts, missing and duplicate counts, freshness, schema \u2014 executed by Soda Core or Soda Cloud against warehouses like Snowflake."
    },
    {
      "question": "How many data quality checks should a table have?",
      "answer": "As few as cover the invariants consumers depend on \u2014 often five to ten meaningful checks beat a hundred generated ones. Every check needs an owner and a consequence."
    },
    {
      "question": "Where should quality checks run in the pipeline?",
      "answer": "At ingestion boundaries (freshness, schema, completeness), after transformation (keys, reconciliation), and before consumption for critical marts. Earlier detection is cheaper; gating belongs where correctness is decided."
    }
  ],
  "relatedSlugs": [
    "dbt-best-practices",
    "dbt-interview-questions",
    "snowflake-governance-interview",
    "airflow-interview-questions",
    "data-modeling"
  ],
  "relatedArticles": [
    "/articles/sodacl-data-quality-checks-snowflake-dbt",
    "/articles/data-freshness-sla-alert-design",
    "/articles/dbt-tests-pass-bad-data",
    "/articles/data-contracts-schema-brekage-guide"
  ]
},
{
  "slug": "cdc-debezium",
  "title": "Change Data Capture & Debezium: A Practical Reference",
  "shortDescription": "CDC cheat sheet: log-based vs query-based capture, Debezium connector config, snapshot modes, applying changes with MERGE, tombstones, and failure-mode checklist.",
  "category": "architecture",
  "difficulty": "Advanced",
  "lastUpdated": "2026-12-19",
  "intro": "Change data capture is the pattern that separates pipelines that copy tables from pipelines that track reality. Instead of re-extracting a million-row table nightly to find the four hundred rows that changed, CDC reads the database's own transaction log \u2014 the same record the database uses to recover itself \u2014 and streams each insert, update and delete as an event, in commit order, with before and after images. Done well, downstream systems stay minutes behind source instead of a day, deletes stop being invisible, and the source database barely notices. Done carelessly, you get duplicate applies, lost offsets, schema changes breaking consumers at midnight, and a snapshot that never quite joins up with the stream.\n\nDebezium is the open-source implementation most teams meet first: connectors for Postgres, MySQL, MongoDB and others, running on Kafka Connect, emitting change events to Kafka topics. This sheet covers the approaches honestly \u2014 query-based and trigger-based CDC still have their places \u2014 then Debezium's architecture and configuration, the snapshot-to-stream handoff that is the subtlest part of the whole design, applying changes downstream with MERGE semantics, and the failure modes to design for before they design you.\n\nI have studied CDC architecture closely, including the snapshot-to-binlog handoff problem, rather than operating Debezium at scale; where operational judgement matters I say what to verify with your own load and failure testing.\n\nWorth deciding before any connector is configured: what freshness does the business actually consume? CDC makes minute-level data available, but if dashboards refresh hourly and decisions happen daily, you have bought operational complexity for latency nobody spends. The honest architecture conversation starts with the consumer's clock, not with the connector catalogue.",
  "whenToUse": {
    "use": [
      "You need near-real-time replication from an operational database into a lakehouse or warehouse",
      "Deletes and updates must propagate, not just new rows",
      "You face CDC design questions in a senior interview"
    ],
    "avoid": [
      "Daily batch extracts meet the freshness SLA \u2014 CDC is operational weight you may not need",
      "The source is an API with no log access; use polling with watermarks instead",
      "You need warehouse-internal change tracking \u2014 Snowflake Streams cover that"
    ]
  },
  "sections": [
    {
      "title": "CDC Approaches, Honestly Compared",
      "type": "table",
      "columns": [
        "Approach",
        "How it works",
        "Trade-offs"
      ],
      "items": [
        [
          "Query-based",
          "Poll with updated_at watermark",
          "Simple, no special access; misses deletes and same-timestamp updates, loads source"
        ],
        [
          "Trigger-based",
          "Triggers write changes to an audit table",
          "Captures deletes; adds write overhead and schema coupling to source"
        ],
        [
          "Log-based (Debezium)",
          "Read WAL/binlog as a replication consumer",
          "Low source impact, ordered, complete; needs replication privileges and log retention care"
        ],
        [
          "Vendor-native",
          "Database or cloud CDC service (DMS, Datastream\u2026)",
          "Managed operations; cost, lock-in, feature ceilings vary"
        ]
      ]
    },
    {
      "title": "Debezium Architecture & Connector Config",
      "type": "code",
      "language": "json",
      "code": "{\n  \"name\": \"orders-postgres-cdc\",\n  \"config\": {\n    \"connector.class\": \"io.debezium.connector.postgresql.PostgresConnector\",\n    \"database.hostname\": \"db.internal\",\n    \"database.port\": \"5432\",\n    \"database.user\": \"debezium_replication\",\n    \"database.password\": \"${file:/secrets/debezium.properties:password}\",\n    \"database.dbname\": \"shop\",\n    \"topic.prefix\": \"shop\",\n    \"table.include.list\": \"public.orders,public.customers\",\n    \"plugin.name\": \"pgoutput\",\n    \"slot.name\": \"debezium_orders\",\n    \"snapshot.mode\": \"initial\",\n    \"tombstones.on.delete\": \"true\",\n    \"heartbeat.interval.ms\": \"10000\",\n    \"schema.history.internal.kafka.topic\": \"shop.schema-history\"\n  }\n}\n// Events land on shop.public.orders etc.: {before, after, op, source, ts_ms}\n// op: r = snapshot read, c = create, u = update, d = delete."
    },
    {
      "title": "Snapshot Modes & the Initial Load",
      "type": "tips",
      "items": [
        "The snapshot-to-stream handoff is the hard part: Debezium snapshots existing rows, then streams log changes from a recorded position, so events during the snapshot are neither lost nor double-applied \u2014 verify this with writes happening during your first snapshot, not after.",
        "snapshot.mode initial is the default first-run behaviour; never and schema_only suit cases where history comes from elsewhere; when_needed recovers from lost offsets with a fresh snapshot.",
        "Large tables: incremental snapshots (signalling-based) snapshot in chunks interleaved with streaming, avoiding one giant consistent read that hammers the source.",
        "Replication slots retain WAL until consumed. A dead connector with a live slot fills the source disk \u2014 monitor slot lag like you monitor the pipeline itself, because it can take down production.",
        "Heartbeat events keep offsets advancing on quiet tables so restart positions stay fresh and lag metrics stay meaningful.",
        "Snapshot reads carry op=r; downstream merge logic must treat them as upserts, identical in effect to creates."
      ]
    },
    {
      "title": "Applying Changes Downstream",
      "type": "code",
      "language": "sql",
      "code": "-- Land raw change events first (topic, offset, op, before, after, ts),\n-- then merge into the modelled table. Replay-safe by construction.\nMERGE INTO silver.orders AS t\nUSING (\n  SELECT * FROM (\n    SELECT *, ROW_NUMBER() OVER (\n      PARTITION BY order_id ORDER BY source_ts DESC, kafka_offset DESC) rn\n    FROM bronze.orders_cdc WHERE batch_id = :batch)\n  WHERE rn = 1) AS s\nON t.order_id = s.order_id\nWHEN MATCHED AND s.op = 'd' THEN DELETE\nWHEN MATCHED AND s.source_ts > t.source_ts THEN UPDATE SET\n  status = s.status, amount = s.amount, source_ts = s.source_ts\nWHEN NOT MATCHED AND s.op != 'd' THEN INSERT\n  (order_id, status, amount, source_ts)\n  VALUES (s.order_id, s.status, s.amount, s.source_ts);\n-- Tombstone records (null value after a delete) exist for log compaction;\n-- consumers must tolerate them, not crash on null payloads."
    },
    {
      "title": "Failure-Mode Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "Offset loss recovery rehearsed",
          "detail": "Know your snapshot.mode behaviour when offsets vanish; a surprise full snapshot of a huge table is an incident, not a recovery.",
          "checked": true
        },
        {
          "label": "Schema change path tested",
          "detail": "Add a column, rename one, change a type in staging; consumers and registry compatibility must absorb additive change without downtime.",
          "checked": true
        },
        {
          "label": "Ordering scope understood",
          "detail": "Order is guaranteed per table/partition key, not across tables; cross-table joins downstream need watermarks or tolerance for skew.",
          "checked": true
        },
        {
          "label": "Exactly-once claimed precisely",
          "detail": "Debezium + Kafka can be effectively-once with idempotent apply; the warehouse merge on key plus source timestamp is what delivers it end to end.",
          "checked": true
        },
        {
          "label": "Replication slot / binlog retention monitored",
          "detail": "Source-side retention is your outage budget; alert on slot lag and disk headroom on the source, not just consumer lag.",
          "checked": true
        },
        {
          "label": "Deletes and tombstones handled everywhere",
          "detail": "Every consumer \u2014 including the BI extract someone wrote later \u2014 must interpret op=d and null tombstones correctly.",
          "checked": true
        }
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Why log-based CDC over polling updated_at?",
          "answer": "Polling misses deletes, misses updates that do not touch the watermark column, and hammers the source with scans. Log-based capture reads the transaction log the database already writes: complete, ordered, low-impact, with before-images. The cost is replication privileges, retention management and more moving parts \u2014 worth it when freshness or delete-propagation actually matter."
        },
        {
          "question": "How do you avoid duplicates when applying CDC events?",
          "answer": "Land raw events with offsets, then merge on primary key keeping the latest event per key by source timestamp and offset. Replays and redeliveries converge to the same state. Idempotent apply, not exactly-once transport, is what makes the downstream table correct."
        },
        {
          "question": "What happens during the initial snapshot if writes continue?",
          "answer": "Debezium records a log position, snapshots current rows, then streams changes from that position, so concurrent writes appear as stream events after their snapshot image. Downstream upsert-by-key with timestamp ordering resolves overlaps. The design point to verify is that your apply logic tolerates snapshot and stream events interleaving."
        },
        {
          "question": "CDC into Snowflake \u2014 what are the moving parts?",
          "answer": "Debezium to Kafka, then a sink \u2014 Kafka Connect Snowflake sink, Snowpipe Streaming, or a managed ingestion layer \u2014 landing raw events, with Streams/Tasks or dbt merges applying changes. The merge discipline and delete handling are identical regardless of sink; that is the part to get right."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Does Debezium require Kafka?",
      "answer": "Classic Debezium runs on Kafka Connect and emits to Kafka. Debezium Server can stream to other sinks (Kinesis, Pub/Sub, Pulsar) without Kafka, with fewer ecosystem tools."
    },
    {
      "question": "What databases does Debezium support?",
      "answer": "Postgres, MySQL, MongoDB, SQL Server, Oracle, Db2 and others, with maturity varying by connector. Check the connector's snapshot and schema-change support for your database version."
    },
    {
      "question": "How fresh is CDC data downstream?",
      "answer": "Seconds to minutes in healthy setups, dominated by sink batching and merge cadence rather than capture itself. The merge schedule, not Debezium, usually sets the freshness SLA."
    }
  ],
  "relatedSlugs": [
    "kafka-for-data-engineers",
    "snowflake-streams-tasks-interview",
    "apache-flink-streaming",
    "python-api-ingestion",
    "delta-lake"
  ],
  "relatedArticles": [
    "/articles/cdc-snapshot-to-binlog-handoff-watermark-architecture",
    "/articles/snowflake-streams-offset-how-they-work",
    "/articles/incremental-data-processing-vs-full-refresh"
  ]
},
{
  "slug": "apache-flink-streaming",
  "title": "Apache Flink & Stream Processing: Watermarks to Windows",
  "shortDescription": "Flink cheat sheet: event time vs processing time, watermarks and lateness, tumbling/sliding/session windows, keyed state and checkpointing, Flink SQL, batch-vs-streaming.",
  "category": "architecture",
  "difficulty": "Advanced",
  "lastUpdated": "2026-12-19",
  "intro": "Stream processing has a reputation for complexity that is mostly earned by one idea: time. In batch, time is a column you filter on. In streaming, time is the dimension along which computation itself is organised, and events arrive late, out of order, and occasionally not at all. Flink's answer \u2014 event time with watermarks \u2014 is the most principled model in the ecosystem, and also the one that takes longest to internalise. Once watermarks click, windows, lateness, state TTL and exactly-once sinks arrange themselves around that centre.\n\nI have not run Flink in production; my streaming exposure is warehouse-side \u2014 Snowpipe Streaming, Streams and Tasks, CDC patterns \u2014 so this sheet is a study reference written to be corrected by practice, and it is explicit about where operational experience would change the advice. That honesty matters because Flink is precisely the tool teams adopt for its guarantees and then operate at a fraction of them: checkpoints misconfigured, state growing unbounded, watermarks set by copy-paste.\n\nThe structure follows the learning curve: time concepts first, then windowing code, state and checkpointing, Flink SQL for the large class of problems that are really continuous queries, and finally the decision checklist \u2014 because the most valuable streaming skill is recognising when five-minute micro-batches would serve the business identically at a tenth of the operational cost.\n\nA note on vocabulary, because interviews expose it: streaming people say 'late data' the way batch people say 'the file was late', but the mechanics differ entirely. In streaming, lateness is a designed-for quantity with budgets \u2014 watermark delay, allowed lateness, side outputs \u2014 not an exception. Holding that distinction clearly is half of sounding credible in this domain.",
  "whenToUse": {
    "use": [
      "You are evaluating Flink for event-time stream processing with stateful logic",
      "You need watermarks, windows and checkpointing explained mechanically",
      "You face streaming design questions in a senior interview"
    ],
    "avoid": [
      "Micro-batch latency (minutes) meets the SLA \u2014 simpler tools win",
      "You need managed streaming service comparisons in procurement detail",
      "Your problem is batch orchestration, not continuous computation"
    ]
  },
  "sections": [
    {
      "title": "Time Concepts: The Whole Game",
      "type": "table",
      "columns": [
        "Concept",
        "Meaning",
        "Failure it prevents"
      ],
      "items": [
        [
          "Event time",
          "When the event happened, per its timestamp",
          "Results independent of arrival delays; replay gives same answers"
        ],
        [
          "Processing time",
          "Wall clock of the machine handling the event",
          "Simple but non-deterministic; results change on replay"
        ],
        [
          "Ingestion time",
          "When the event entered the system",
          "Middle ground; still arrival-dependent"
        ],
        [
          "Watermark",
          "Assertion: events older than T are (mostly) complete",
          "Windows can fire and state can be cleaned with bounded waiting"
        ],
        [
          "Allowed lateness",
          "Grace period after watermark before window state is dropped",
          "Late events update results instead of vanishing silently"
        ],
        [
          "Late side output",
          "Stream for events arriving beyond lateness",
          "Nothing disappears uncounted; late data is measured and handled"
        ]
      ]
    },
    {
      "title": "Windowing in Code",
      "type": "code",
      "language": "python",
      "code": "# PyFlink Table API sketch: 5-minute tumbling windows with watermark\nfrom pyflink.table import EnvironmentSettings, TableEnvironment\n\nenv = TableEnvironment.create(EnvironmentSettings.in_streaming_mode())\nenv.execute_sql(\"\"\"\nCREATE TABLE clicks (\n  user_id STRING,\n  page STRING,\n  event_ts TIMESTAMP(3),\n  WATERMARK FOR event_ts AS event_ts - INTERVAL '30' SECOND\n) WITH ('connector' = 'kafka', 'topic' = 'clicks',\n        'properties.bootstrap.servers' = 'broker:9092',\n        'format' = 'json')\n\"\"\")\n# Tumbling: fixed, non-overlapping. Sliding/hopping: overlapping steps.\n# Session: gap-based, per key. Cumulating: growing windows for early results.\nenv.execute_sql(\"\"\"\nSELECT window_start, window_end, page, COUNT(*) AS clicks\nFROM TABLE(TUMBLE(TABLE clicks, DESCRIPTOR(event_ts), INTERVAL '5' MINUTE))\nGROUP BY window_start, window_end, page\n\"\"\")"
    },
    {
      "title": "State & Checkpointing",
      "type": "tips",
      "items": [
        "Keyed state is partitioned by key and managed by Flink \u2014 value, list, map and aggregating state \u2014 with RocksDB as the usual backend for large state; heap state suits small, fast jobs.",
        "Checkpoints are periodic consistent snapshots of all state plus source offsets; on failure, the job restores and replays from Kafka offsets. Checkpoint interval trades recovery time against overhead.",
        "Savepoints are operator-triggered snapshots for upgrades and rescaling; plan job upgrades around savepoint compatibility, including state schema evolution rules.",
        "State TTL is not optional for keyed state over unbounded keys \u2014 users, sessions, devices. Unbounded state growth is the classic slow-motion Flink outage.",
        "Exactly-once end to end needs a transactional or idempotent sink: Kafka transactions, or upsert-by-key into the warehouse. Flink guarantees its internal state; the sink completes the story.",
        "Backpressure shows up as busy-time metrics and checkpoint duration creep; a slow sink, not CPU, is the usual root cause."
      ]
    },
    {
      "title": "Flink SQL: Continuous Queries",
      "type": "code",
      "language": "sql",
      "code": "-- Deduplicate a stream: keep first event per key in event time\nSELECT * FROM (\n  SELECT *, ROW_NUMBER() OVER (\n    PARTITION BY event_id ORDER BY event_ts) AS rn\n  FROM raw_events)\nWHERE rn = 1;\n\n-- Interval join: orders matched with payments within an hour\nSELECT o.order_id, p.amount\nFROM orders o JOIN payments p\n  ON o.order_id = p.order_id\n AND p.event_ts BETWEEN o.event_ts AND o.event_ts + INTERVAL '1' HOUR;\n\n-- Changelog semantics: aggregations emit updates/retractions downstream.\n-- Sinks must understand upsert/delete rows, not just appends.\n-- That single fact decides half of all Flink sink architecture."
    },
    {
      "title": "Batch vs Streaming Decision Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "Latency requirement is genuinely seconds",
          "detail": "If five minutes serves the decision, micro-batch (Spark Structured Streaming, warehouse tasks) is dramatically simpler to operate.",
          "checked": true
        },
        {
          "label": "Logic is stateful over event time",
          "detail": "Sessionisation, fraud patterns, rolling windows with lateness \u2014 Flink's home ground.",
          "checked": true
        },
        {
          "label": "Team can operate stateful systems",
          "detail": "Checkpoints, savepoints, state backends and upgrades are a skill set; budget for it honestly.",
          "checked": true
        },
        {
          "label": "Sink supports upserts or transactions",
          "detail": "Append-only sinks plus updating aggregations equals wrong numbers; design the sink first.",
          "checked": true
        },
        {
          "label": "Replay story is defined",
          "detail": "Kafka retention bounds replay; state rebuild time after a logic change is a planned operation, not a surprise.",
          "checked": true
        }
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Explain watermarks to a batch engineer.",
          "answer": "A watermark is the stream's promise that events older than a timestamp have essentially all arrived, so windows ending before it can compute and emit. It converts unbounded waiting into a bounded, tunable trade: longer watermark delay, more complete results, higher latency. Late events beyond allowed lateness go to a side output instead of corrupting or vanishing."
        },
        {
          "question": "Flink versus Spark Structured Streaming?",
          "answer": "Flink is true event-at-a-time streaming with first-class event time, watermarks and rich stateful APIs. Structured Streaming is micro-batch by default with a batch-like DataFrame model, simpler for Spark shops and minute-level latency. I choose by latency and statefulness requirements, then by team platform \u2014 in that order."
        },
        {
          "question": "How does Flink achieve exactly-once?",
          "answer": "Checkpointing snapshots operator state and source offsets consistently using barrier alignment; on failure it restores and replays. End-to-end exactly-once additionally requires transactional or idempotent sinks. Anyone claiming exactly-once without naming the sink behaviour is selling something."
        },
        {
          "question": "What breaks first in production Flink jobs?",
          "answer": "State growth without TTL, checkpoint timeouts under backpressure, and schema changes to state or events during upgrades. All three are design-time decisions, which is why Flink rewards teams that plan operations before writing operators."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Is Flink only for streaming?",
      "answer": "Flink has a unified batch and streaming model; the same APIs run bounded batch jobs. Most teams still use Spark or warehouse SQL for batch and Flink where streaming semantics matter."
    },
    {
      "question": "What language should Flink jobs be written in?",
      "answer": "Java and Scala have the deepest API coverage; PyFlink covers Table/SQL well and DataStream increasingly; Flink SQL suits continuous-query workloads with the least code."
    },
    {
      "question": "Does Flink need Kafka?",
      "answer": "No \u2014 Flink connects to files, databases, Kinesis, Pulsar and more. Kafka is the most common source because its replayable log pairs naturally with checkpoint recovery."
    }
  ],
  "relatedSlugs": [
    "kafka-for-data-engineers",
    "cdc-debezium",
    "pyspark",
    "snowflake-snowpipe-streaming-interview",
    "data-engineering-interview-questions"
  ],
  "relatedArticles": [
    "/articles/data-engineer-system-design-interview",
    "/articles/cdc-snapshot-to-binlog-handoff-watermark-architecture",
    "/articles/etl-vs-elt-vs-reverse-etl-framework"
  ]
},
{
  "slug": "file-formats-parquet-avro",
  "title": "File Formats for Data Engineers: Parquet, Avro, ORC, JSON, CSV",
  "shortDescription": "File format cheat sheet: Parquet vs Avro vs ORC vs JSON vs CSV, Parquet internals and predicate pushdown, schema evolution per format, file sizing, reading/writing code.",
  "category": "architecture",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "Every data engineer eventually has the Parquet-versus-Avro conversation, usually while staring at a storage bill or a query that scans a terabyte to return twelve rows. The formats are not rivals so much as answers to different questions. Parquet is columnar: built for analytical scans that touch few columns across many rows, with statistics that let engines skip most of the data. Avro is row-based with a schema registry story: built for streaming records and schema evolution. ORC is Parquet's Hadoop-era cousin, still strong in Hive ecosystems. JSON and CSV are interchange formats that wandered into storage roles they were never designed for.\n\nThe decision that matters most is rarely the format name; it is layout. Partitioning, file sizing, sort order and compression decide whether your Parquet dataset prunes beautifully or behaves like an expensive CSV. I have seen the small-files problem \u2014 thousands of tiny files from an over-eager streaming writer \u2014 cost more than any format choice, and I have seen a well-clustered Parquet layout make a warehouse migration unnecessary. This sheet therefore spends as much space on internals and layout as on the comparison table.\n\nUse it when designing landing and lakehouse storage, when a vendor asks what format to deliver, or when an interviewer wants the row-versus-columnar reasoning said out loud with consequences attached.\n\nThere is a budgeting angle too. Storage is cheap and scanning is not: format and layout choices show up in query bills and cluster sizes long after the storage line item is forgotten. Teams that treat layout as a design decision, reviewed like schema, consistently run leaner platforms than teams that accept whatever files their writers happened to produce.",
  "whenToUse": {
    "use": [
      "You are choosing storage formats for a lake, lakehouse or landing zone",
      "Queries scan too much and you suspect layout, not SQL",
      "You need Parquet internals explained for an interview or design review"
    ],
    "avoid": [
      "You need table-format semantics \u2014 snapshots, ACID \u2014 see Iceberg or Delta",
      "The question is warehouse-internal storage; vendors manage that",
      "You are designing an API payload format rather than stored data"
    ]
  },
  "sections": [
    {
      "title": "Format Comparison",
      "type": "table",
      "columns": [
        "Format",
        "Layout",
        "Schema",
        "Best at",
        "Weak at"
      ],
      "items": [
        [
          "Parquet",
          "Columnar",
          "Embedded, evolves additively",
          "Analytical scans, lakehouse storage",
          "Row-at-a-time writes, frequent updates"
        ],
        [
          "Avro",
          "Row",
          "External registry, strong evolution",
          "Streaming records, Kafka payloads",
          "Analytical scans (reads whole rows)"
        ],
        [
          "ORC",
          "Columnar",
          "Embedded",
          "Hive/Presto estates, compression",
          "Ecosystem momentum outside Hadoop"
        ],
        [
          "JSON",
          "Row (text)",
          "None enforced",
          "API payloads, raw landing fidelity",
          "Size, typing, scan performance"
        ],
        [
          "CSV",
          "Row (text)",
          "None",
          "Human interchange, tiny extracts",
          "Types, nesting, quoting traps, size"
        ],
        [
          "Arrow / Feather",
          "Columnar in-memory",
          "Embedded",
          "In-process exchange between engines",
          "Long-term storage conventions"
        ]
      ]
    },
    {
      "title": "Parquet Internals That Decide Performance",
      "type": "tips",
      "items": [
        "Row groups are the unit of skipping: each carries column statistics (min, max, null counts), so a filter that excludes a row group's range never opens it. Sort or cluster data so those ranges are tight and non-overlapping.",
        "Column chunks store one column's values contiguously with encodings \u2014 dictionary, RLE, delta \u2014 which is where the compression and scan speed come from. High-cardinality string columns defeat dictionary encoding; know your data.",
        "Predicate pushdown means the engine hands filters to the reader; partition pruning happens before that, at directory or manifest level. Both need layout cooperation: partition by the coarse filter, cluster by the fine one.",
        "File size sweet spot is usually 128\u2013512 MB. Smaller files pay per-file overhead in planning and listing; the small-files problem is a layout bug, fixed by compaction, not by format shopping.",
        "Compression choice: Snappy for speed-balanced defaults, ZSTD for better ratio at modest CPU cost, gzip rarely worth it now. Measure on your data; text-heavy and numeric data behave differently.",
        "Nested types (structs, lists, maps) are first-class in Parquet via Dremel-style encoding \u2014 flattening everything to strings throws away pruning and typing for no benefit."
      ]
    },
    {
      "title": "Schema Evolution Per Format",
      "type": "table",
      "columns": [
        "Change",
        "Parquet",
        "Avro (registry)",
        "JSON/CSV"
      ],
      "items": [
        [
          "Add column",
          "Safe; old files read null",
          "Safe with default",
          "Undetectable without validation"
        ],
        [
          "Drop column",
          "Safe for readers",
          "Safe if readers updated",
          "Silent data loss risk"
        ],
        [
          "Rename column",
          "Risky: name-based in many readers",
          "Alias support in schema",
          "Breaks every consumer quietly"
        ],
        [
          "Widen type",
          "Engine-dependent",
          "Promotion rules defined",
          "No types to widen"
        ],
        [
          "Reorder columns",
          "Safe in ID-aware engines",
          "Safe (name-based)",
          "CSV: catastrophic and silent"
        ]
      ]
    },
    {
      "title": "Partitioning & File-Size Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "Partition by the coarse, always-present filter",
          "detail": "Usually date. Partitioning by high-cardinality columns creates file confetti and slow listing.",
          "checked": true
        },
        {
          "label": "Target 128\u2013512 MB files; compact on schedule",
          "detail": "Streaming and micro-batch writers need a compaction job as part of the design, not as a rescue.",
          "checked": true
        },
        {
          "label": "Cluster/sort within partitions by common filters",
          "detail": "Tight min/max statistics are what make row-group skipping work.",
          "checked": true
        },
        {
          "label": "Raw landing keeps source fidelity",
          "detail": "JSON as received for replay; convert to Parquet in the modelled layer where schema is enforced.",
          "checked": true
        },
        {
          "label": "Schema registry where records stream",
          "detail": "Avro/Protobuf with compatibility checks for Kafka; Parquet schemas versioned in the lakehouse catalog.",
          "checked": true
        }
      ]
    },
    {
      "title": "Reading & Writing Code",
      "type": "code",
      "language": "python",
      "code": "import duckdb\ncon = duckdb.connect()\n# Query Parquet in place; convert JSON landing to typed Parquet\ncon.execute(\"\"\"\nCOPY (SELECT * FROM read_json_auto('landing/events_2026-12-01.json'))\nTO 'lake/events/dt=2026-12-01/data.parquet'\n(FORMAT PARQUET, COMPRESSION ZSTD)\"\"\")\n\n# PyArrow: explicit schema, partitioned dataset write\nimport pyarrow as pa, pyarrow.parquet as pq\ntable = pa.table({\"order_id\": [1, 2], \"amount\": [10.5, 20.0]})\npq.write_to_dataset(table, root_path=\"lake/orders\",\n                    partition_cols=[\"dt\"], compression=\"zstd\")\n\n# Snowflake COPY from staged Parquet with column matching\n# COPY INTO silver.events FROM @stage/events\n#   FILE_FORMAT = (TYPE = PARQUET) MATCH_BY_COLUMN_NAME = CASE_INSENSITIVE;"
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Parquet versus Avro \u2014 when each?",
          "answer": "Parquet for analytical storage: columnar scans, pruning, compression. Avro for record streaming: row layout, registry-enforced evolution, compact per-record encoding. A common architecture streams Avro through Kafka and lands Parquet in the lake; the formats cooperate rather than compete."
        },
        {
          "question": "Why is my Parquet query slow despite the format?",
          "answer": "Layout, almost always: tiny files, no partition pruning because filters do not match the partition column, overlapping min/max ranges defeating row-group skipping, or SELECT * defeating column pruning. Format is necessary, not sufficient."
        },
        {
          "question": "Row versus columnar storage in one breath?",
          "answer": "Row storage reads whole records efficiently \u2014 good for transactional access and writes. Columnar reads only needed columns across many rows with heavy compression \u2014 good for analytics. The access pattern chooses; there is no universally faster layout."
        },
        {
          "question": "Should raw landing be JSON or Parquet?",
          "answer": "JSON (or the source format) for fidelity and replay, because parsing opinions at landing time destroy information. Convert to typed Parquet in the next layer where schema is enforced and layout is designed. Storage cost of raw JSON is the premium on an insurance policy you will claim."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Is ORC dead?",
      "answer": "No. ORC remains strong in Hive and some Presto/Trino estates with excellent compression. New lakehouse builds default to Parquet for ecosystem breadth."
    },
    {
      "question": "What compression should Parquet use?",
      "answer": "ZSTD for storage-heavy datasets, Snappy where CPU is the constraint. Benchmark on representative data; ratios vary by column types."
    },
    {
      "question": "Can Parquet handle schema changes?",
      "answer": "Additive changes work well; renames and type changes depend on engine and whether field IDs (Iceberg) or names are used for matching. Table formats make evolution safer than raw files."
    }
  ],
  "relatedSlugs": [
    "apache-iceberg",
    "delta-lake",
    "duckdb-for-data-engineers",
    "snowflake-semi-structured-interview",
    "kafka-for-data-engineers"
  ],
  "relatedArticles": [
    "/articles/delta-lake-vs-iceberg",
    "/articles/duckdb-vs-spark-when-to-switch",
    "/articles/load-data-into-snowflake"
  ]
},
{
  "slug": "git-for-data-engineers",
  "title": "Git for Data Engineers: The dbt Workflow Edition",
  "shortDescription": "Git cheat sheet for data engineers: daily commands, dbt feature-branch workflow with slim CI, undo and recovery (restore/reset/revert/reflog), conflicts, repo hygiene.",
  "category": "bestpractices",
  "difficulty": "Beginner",
  "lastUpdated": "2026-12-19",
  "intro": "Data engineers meet Git at an awkward angle. We did not grow up in software teams, our artefacts are SQL files and YAML rather than applications, and yet the modern stack \u2014 dbt projects, Airflow DAGs, Terraform modules \u2014 assumes fluent version control with branches, pull requests and CI gates. I learned Git the way many data engineers do: enough to commit and push, then a painful afternoon involving a detached HEAD and a model file that existed only in a stash. This sheet is the reference I built from that education, scoped to what data work actually needs rather than the full Git manual.\n\nThe centre of gravity is the dbt workflow: short-lived feature branches, pull requests with slim CI building only changed models into a throwaway schema, and merges that keep main always deployable. Around that sit the daily commands worth having in muscle memory, the undo table \u2014 restore, reset soft, reset hard, revert, reflog \u2014 that converts panic into procedure, and conflict resolution for the YAML files where data teams actually collide. Repo hygiene closes it: the .gitignore that keeps credentials and data extracts out of history forever, because a secret committed once is a secret rotated everywhere.\n\nIf you take one idea away: commit small, branch short, and never fear the reflog. Git almost never loses committed work; it only hides it from people who do not know where to look.\n\nFor managers reading over shoulders: the return on teaching data engineers proper Git is not tidier repositories. It is reviewable changes, reversible mistakes, and an audit trail for every number the business reports. When a metric moves, 'show me the commit' should be a five-minute question with a definitive answer, not an investigation.",
  "whenToUse": {
    "use": [
      "You work in dbt, Airflow or Terraform repos and Git still feels borrowed",
      "You need the undo/recovery table before your next mistake, not after",
      "Your team is adopting pull requests and slim CI for analytics code"
    ],
    "avoid": [
      "You need advanced Git internals \u2014 plumbing commands, custom merge drivers",
      "Your team uses a monorepo with heavyweight release engineering",
      "You want GitHub/GitLab platform administration rather than Git itself"
    ]
  },
  "sections": [
    {
      "title": "Daily Commands in Muscle Memory",
      "type": "table",
      "columns": [
        "Command",
        "What it does",
        "Data-work note"
      ],
      "items": [
        [
          "git status",
          "Working tree state",
          "Read it before every commit; stray CSVs announce themselves here"
        ],
        [
          "git add -p",
          "Stage hunks interactively",
          "Separate the model fix from the debug print in one file"
        ],
        [
          "git commit -m",
          "Snapshot staged changes",
          "Message says why; the diff already says what"
        ],
        [
          "git switch -c feat/x",
          "New branch, checked out",
          "One branch per change; name it after the model or ticket"
        ],
        [
          "git pull --rebase",
          "Update branch, replay your commits",
          "Linear history; conflicts surface one commit at a time"
        ],
        [
          "git log --oneline --graph",
          "History at a glance",
          "Find the commit that broke the mart before blaming the warehouse"
        ],
        [
          "git diff main...HEAD",
          "Everything your branch changes",
          "Self-review before requesting review; catches debug leftovers"
        ],
        [
          "git stash push -m",
          "Park work in progress",
          "Label it; anonymous stashes are archaeology"
        ]
      ]
    },
    {
      "title": "dbt Project Workflow, End to End",
      "type": "code",
      "language": "bash",
      "code": "# Start from fresh main, branch per change\ngit switch main && git pull\ngit switch -c feat/fct-orders-refunds\n\n# Develop against your dev schema; build only what you touch\ndbt build --select +fct_orders+ --target dev\n\n# Commit in reviewable slices\ngit add models/marts/fct_orders.sql models/marts/schema.yml\ngit commit -m \"feat: net refunds out of fct_orders revenue\"\ngit push -u origin feat/fct-orders-refunds\n\n# Open PR -> slim CI builds state:modified+ into a CI schema,\n# deferring to prod for untouched upstream models.\n# Reviewer checks: logic, tests added, docs updated, no full-refresh surprises.\n# Merge (squash for small PRs) -> main deploys to prod on schedule."
    },
    {
      "title": "Undo & Recovery Table",
      "type": "table",
      "columns": [
        "Situation",
        "Command",
        "What survives"
      ],
      "items": [
        [
          "Discard unstaged edits to a file",
          "git restore path/to/model.sql",
          "Staged and committed work untouched"
        ],
        [
          "Unstage, keep edits",
          "git restore --staged file",
          "Working tree edits remain"
        ],
        [
          "Undo last commit, keep changes",
          "git reset --soft HEAD~1",
          "Changes staged, ready to recommit"
        ],
        [
          "Undo last commit, discard changes",
          "git reset --hard HEAD~1",
          "Nothing \u2014 use only when certain"
        ],
        [
          "Undo a pushed commit safely",
          "git revert <sha>",
          "History preserved; new commit reverses the change"
        ],
        [
          "Amend last commit message/files",
          "git commit --amend",
          "Only before pushing, or accept force-push consequences"
        ],
        [
          "Recover 'lost' commits",
          "git reflog, then git switch -c rescue <sha>",
          "Almost everything committed is recoverable for weeks"
        ],
        [
          "Wrong branch for your commits",
          "git switch correct && git cherry-pick <sha>",
          "Then reset the wrong branch back"
        ]
      ]
    },
    {
      "title": "Conflict Resolution Without Tears",
      "type": "tips",
      "items": [
        "YAML schema files are the classic data-team conflict: two branches adding tests to the same model. Resolve by keeping both additions \u2014 conflicts there are usually additive, not contradictory.",
        "Pull main into your branch early and often; a two-week branch guarantees a merge weekend. Short branches are conflict prevention.",
        "Read conflict markers properly: <<<<<<< yours, =======, >>>>>>> theirs. Delete markers, keep intended content, run dbt parse before committing the resolution.",
        "For generated files \u2014 manifests, docs artefacts \u2014 do not hand-merge. Take one side and regenerate.",
        "git rerere remembers how you resolved a conflict and reapplies it; enable it once and repeated rebases get quieter.",
        "If a merge goes truly sideways, git merge --abort returns you to safety. Aborting is a feature, not a failure."
      ]
    },
    {
      "title": "Repo Hygiene Checklist",
      "type": "checklist",
      "items": [
        {
          "label": ".gitignore covers data and secrets",
          "detail": "*.csv extracts, .env, profiles.yml with credentials, target/, dbt_packages/, __pycache__ \u2014 before the first commit, not after the leak.",
          "checked": true
        },
        {
          "label": "Pre-commit hooks for lint and secrets",
          "detail": "sqlfluff for SQL style, a secret scanner, trailing-whitespace cleanup; fast hooks people do not bypass.",
          "checked": true
        },
        {
          "label": "Branch protection on main",
          "detail": "PR required, CI green, one approval. Main is what production runs; treat it that way.",
          "checked": true
        },
        {
          "label": "Small PRs with context",
          "detail": "What changed, why, how tested, downstream impact. Reviewers approve what they understand.",
          "checked": true
        },
        {
          "label": "No credentials in history, ever",
          "detail": "Committed secret = rotate it, then purge history. Deleting the file in a later commit changes nothing.",
          "checked": true
        }
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Merge versus rebase \u2014 your team rule?",
          "answer": "Rebase feature branches onto main to keep history linear and conflicts incremental; merge (or squash-merge) into main through pull requests. Never rebase shared branches others have pulled. The rule matters less than the team actually sharing one."
        },
        {
          "question": "How does Git fit a dbt team's deployment?",
          "answer": "Main is production. Feature branches build into dev schemas, PRs trigger slim CI against a CI schema with deferral to prod, merges deploy on schedule. Git state, dbt state selection and environment targets are one system; explaining them together is the senior answer."
        },
        {
          "question": "You committed a credential. Now what?",
          "answer": "Rotate the credential first \u2014 assume compromise the moment it was pushed. Then purge it from history with filter-repo or BFG and force-push with team coordination. Order matters: rotation protects you even if history cleanup misses a clone."
        },
        {
          "question": "What is a detached HEAD and how do you escape?",
          "answer": "HEAD points at a commit instead of a branch, usually from checking out a SHA. Work done there is not on any branch. Escape by creating a branch at that commit \u2014 git switch -c rescue \u2014 which anchors the work, then proceed normally."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "How often should data engineers commit?",
      "answer": "At every coherent, working slice \u2014 often several times a day on a feature branch. Small commits make review, revert and bisection possible; giant commits make all three painful."
    },
    {
      "question": "Squash merge or merge commit for dbt PRs?",
      "answer": "Squash for small, single-purpose PRs keeps main history readable; merge commits preserve structure for large features. Consistency within the team beats either choice."
    },
    {
      "question": "Should generated dbt artefacts be committed?",
      "answer": "Generally no: target/ and dbt_packages/ are reproducible and noisy. The production manifest used for slim CI is stored as a CI artefact, not in Git."
    }
  ],
  "relatedSlugs": [
    "dbt-best-practices",
    "dbt-interview-questions",
    "terraform-for-data-engineers",
    "airflow-best-practices"
  ],
  "relatedArticles": [
    "/articles/dbt-state-skip-unchanged-models",
    "/articles/optimizing-dbt-models-modern-warehouses",
    "/articles/snowflake-zero-copy-clone-storage-cicd"
  ]
},
{
  "slug": "terraform-for-data-engineers",
  "title": "Terraform for Data Engineers: State, Plans & Snowflake",
  "shortDescription": "Terraform cheat sheet for data engineers: init/plan/apply workflow, HCL building blocks, remote state and locking, S3/IAM and Snowflake examples, safety habits, Q&A.",
  "category": "cloud",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "Terraform is where data engineers discover that the warehouse they have been clicking into existence is, in fact, code someone should have written. Buckets, IAM roles, Snowflake warehouses, roles and grants, Airflow infrastructure \u2014 all of it drifts when created by hand, and drift is how a pipeline works in dev, fails in prod, and nobody can say what differs. Infrastructure as code fixes that by making the desired state declarative, reviewed in pull requests, and applied the same way every time. Terraform is the most common tool for the job, and its core loop \u2014 write HCL, plan, review the diff, apply \u2014 is simple. The state file underneath is where the depth lives.\n\nI approach Terraform as a data engineer rather than a platform specialist: enough to provision the data stack safely, review plans intelligently, and not become the person who destroyed a production bucket because a rename looked harmless in the diff. This sheet covers the workflow, the HCL building blocks, remote state and locking, two worked examples \u2014 S3 with IAM, and Snowflake warehouse plus roles \u2014 and the safety habits that separate confident applies from hopeful ones.\n\nThe single most transferable skill here is reading a plan. Every Terraform incident I have studied was visible in the plan output someone approved without reading. Learn what 'must be replaced' means before you need it.\n\nExpect a cultural adjustment alongside the technical one. Console clicking feels faster until the first environment rebuild, audit, or 'who changed this role' incident. Teams that push through the initial slowness of writing HCL for things they used to click report the same payoff: environments become reproducible, reviews catch mistakes, and onboarding stops depending on tribal knowledge.",
  "whenToUse": {
    "use": [
      "You provision buckets, roles, warehouses or pipelines and want them reproducible",
      "You review Terraform plans and want to know what you are approving",
      "You face IaC questions in a senior data-engineering interview"
    ],
    "avoid": [
      "You need module design at platform-team depth or multi-cloud abstraction strategy",
      "Your organisation standardised on Pulumi, CDK or Bicep \u2014 concepts transfer, syntax does not",
      "You want Snowflake-native DCM projects instead of external IaC"
    ]
  },
  "sections": [
    {
      "title": "Core Workflow",
      "type": "table",
      "columns": [
        "Step",
        "Command",
        "What to verify"
      ],
      "items": [
        [
          "Initialise",
          "terraform init",
          "Providers and backend downloaded; run after adding either"
        ],
        [
          "Format & validate",
          "terraform fmt / validate",
          "Style consistent; syntax and references sound"
        ],
        [
          "Plan",
          "terraform plan -out=tfplan",
          "Read every create/update/destroy; 'replace' means delete plus recreate"
        ],
        [
          "Apply",
          "terraform apply tfplan",
          "Applies exactly the reviewed plan, not a fresh guess"
        ],
        [
          "Inspect state",
          "terraform state list / show",
          "What Terraform believes exists, before arguing with reality"
        ],
        [
          "Import existing",
          "terraform import / import blocks",
          "Adopt hand-built resources without recreating them"
        ],
        [
          "Destroy",
          "terraform destroy",
          "Deliberate, reviewed, and almost never in production by hand"
        ]
      ]
    },
    {
      "title": "HCL Building Blocks",
      "type": "code",
      "language": "hcl",
      "code": "terraform {\n  required_providers {\n    aws = { source = \"hashicorp/aws\", version = \"~> 5.0\" }\n  }\n  backend \"s3\" {\n    bucket       = \"company-tf-state\"\n    key          = \"data-platform/prod.tfstate\"\n    region       = \"ap-south-1\"\n    dynamodb_table = \"tf-state-lock\"   # state locking\n    encrypt      = true\n  }\n}\n\nvariable \"environment\" { type = string }          # inputs, per-env tfvars\nlocals { prefix = \"data-${var.environment}\" }     # computed names in one place\n\nresource \"aws_s3_bucket\" \"landing\" {\n  bucket = \"${local.prefix}-landing\"\n  lifecycle { prevent_destroy = true }            # seatbelt for data buckets\n}\n\noutput \"landing_bucket\" { value = aws_s3_bucket.landing.id }\n# Modules package repeated patterns: bucket + policy + lifecycle, once."
    },
    {
      "title": "Remote State & Locking Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "State in remote backend, never on laptops",
          "detail": "S3 + DynamoDB lock, GCS, or Terraform Cloud; local state means no locking and one lost laptop from chaos.",
          "checked": true
        },
        {
          "label": "Locking enabled and respected",
          "detail": "Concurrent applies corrupt state; a stuck lock is investigated, not force-unlocked reflexively.",
          "checked": true
        },
        {
          "label": "State treated as sensitive",
          "detail": "State files contain resource attributes, sometimes secrets; encrypt, restrict access, never commit to Git.",
          "checked": true
        },
        {
          "label": "One state per environment / blast radius",
          "detail": "Dev, staging, prod separate; a bad apply should have a bounded worst case.",
          "checked": true
        },
        {
          "label": "Backups and versioning on the state bucket",
          "detail": "State history is your undo path when an apply goes wrong.",
          "checked": true
        }
      ]
    },
    {
      "title": "Data-Stack Examples: S3/IAM and Snowflake",
      "type": "code",
      "language": "hcl",
      "code": "# Least-privilege IAM for an ingestion role: write landing, nothing else\nresource \"aws_iam_policy\" \"ingest\" {\n  policy = jsonencode({\n    Version = \"2012-10-17\"\n    Statement = [{\n      Effect   = \"Allow\"\n      Action   = [\"s3:PutObject\", \"s3:GetObject\"]\n      Resource = \"${aws_s3_bucket.landing.arn}/*\"\n    }]\n  })\n}\n\n# Snowflake warehouse + role + grant, reviewed like code\nresource \"snowflake_warehouse\" \"transform\" {\n  name           = \"TRANSFORM_WH\"\n  warehouse_size = \"MEDIUM\"\n  auto_suspend   = 60\n  auto_resume    = true\n}\nresource \"snowflake_role\" \"dbt_runner\" { name = \"DBT_RUNNER\" }\nresource \"snowflake_grant_privileges_to_account_role\" \"wh_usage\" {\n  privileges        = [\"USAGE\"]\n  account_role_name = snowflake_role.dbt_runner.name\n  on_account_object {\n    object_type = \"WAREHOUSE\"\n    object_name = snowflake_warehouse.transform.name\n  }\n}"
    },
    {
      "title": "Safety Habits",
      "type": "tips",
      "items": [
        "Read the plan like a contract: count destroys, search for 'must be replaced', and ask why each replacement is necessary. Renames often force replacement; moved blocks prevent needless recreation.",
        "prevent_destroy on stateful resources \u2014 buckets with data, databases, warehouses with history. Removing the guard is a deliberate, reviewed act.",
        "Drift detection: scheduled plans against production catch hand-edits. The fix is importing the change into code or reverting it, never ignoring the diff forever.",
        "Pin provider versions and upgrade deliberately; a provider major version can change resource behaviour across your whole estate in one apply.",
        "Variables per environment via tfvars files in Git (non-secret values only); secrets come from the cloud secret manager, never from tfvars.",
        "Small states, small applies: one giant state means every change risks everything and plans take forever. Split by domain and environment."
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "What is Terraform state and why does it matter?",
          "answer": "State maps your HCL resources to real cloud objects and stores their attributes; plans diff desired configuration against state to decide actions. Lose or corrupt state and Terraform no longer knows what it manages. Hence remote backends, locking, encryption and versioning \u2014 state is production data."
        },
        {
          "question": "Terraform versus CloudFormation or ARM/Bicep?",
          "answer": "Terraform is cloud-agnostic with a huge provider ecosystem \u2014 AWS, Snowflake, Databricks, Airflow infrastructure in one language. Native tools integrate deepest with their cloud. Multi-cloud or SaaS-heavy data stacks favour Terraform; single-cloud shops may prefer native. The IaC discipline matters more than the tool."
        },
        {
          "question": "How do you adopt Terraform for existing infrastructure?",
          "answer": "Import blocks bring resources under management without recreation: write HCL matching reality, import, then plan until the diff is empty. Only then start changing things. Importing and modifying in the same step is how accidental replacements happen."
        },
        {
          "question": "A plan shows a production bucket must be replaced. What do you do?",
          "answer": "Stop. Replacement means destroy and recreate \u2014 for a bucket, data loss. Find which attribute forces replacement, use moved blocks or lifecycle rules to avoid it, or stage a migration with data copy. The plan did its job; approving it unread would be the failure."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Should data engineers write Terraform or leave it to platform teams?",
      "answer": "Data engineers should own their stack's infrastructure definitions \u2014 buckets, warehouses, roles \u2014 with platform teams providing modules and guardrails. Waiting on tickets for every bucket is how shadow infrastructure is born."
    },
    {
      "question": "Terraform or Snowflake DCM for Snowflake objects?",
      "answer": "DCM is Snowflake-native declarative management; Terraform's Snowflake provider fits estates already standardised on Terraform across clouds. Evaluate state handling and team skills rather than feature lists."
    },
    {
      "question": "How do secrets work in Terraform?",
      "answer": "Reference secret managers (AWS Secrets Manager, Vault) as data sources; never hard-code or commit secrets in tfvars. Remember state may still contain sensitive values \u2014 protect it accordingly."
    }
  ],
  "relatedSlugs": [
    "aws-for-data-engineers",
    "snowflake-governance-interview",
    "airflow-best-practices",
    "git-for-data-engineers"
  ],
  "relatedArticles": [
    "/articles/snowflake-dcm-projects-infrastructure-as-code",
    "/articles/serverless-data-pipeline-aws",
    "/articles/aws-data-pipeline-cost-optimization-strategies"
  ]
},
{
  "slug": "pandas-polars-for-data-engineers",
  "title": "pandas & Polars for Data Engineers",
  "shortDescription": "pandas and Polars cheat sheet: core operations side by side, chunking and dtype discipline, Polars lazy scans and expressions, memory habits, and engine decision table.",
  "category": "programming",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "pandas is the data engineer's pocketknife and, used carelessly, the reason a pipeline needs a bigger machine every quarter. The library rewards vectorised thinking and punishes row-by-row Python with a patience I have personally exhausted: an apply() loop over two million rows is a coffee break, the same logic as a vectorised expression is a blink. Polars arrived with the opposite temperament \u2014 lazy evaluation, an expression API, multithreaded execution, Arrow-native memory \u2014 and for file-shaped analytical work it is often simply faster and stricter about types. Knowing both, and knowing when to leave both for DuckDB or Spark, is the practical skill.\n\nThis sheet is written for pipeline work, not notebook exploration, though the operations overlap. Core operations side by side first, because most engineers now read both dialects. Then pandas patterns that survive production: dtype discipline, chunked reads, the SettingWithCopy trap, and merge validation. Polars lazy mode next \u2014 scan_parquet, expression composition, streaming collection \u2014 because lazy is where Polars stops being 'faster pandas' and becomes a query engine. Memory habits and a decision table close it out.\n\nMy honest default today: Polars lazy for file transformations in pipelines, pandas where the ecosystem demands it, DuckDB when the work is really SQL, Spark when one machine stops being enough. The table at the end is how I defend that in design reviews.\n\nA final framing before the tables: DataFrame code in production is software, with the same obligations \u2014 tests on transformations, pinned versions, logging of row counts in and out. The notebook habits that make exploration fast make pipelines fragile. Everything below assumes the code will run unattended at 3 a.m. and must fail loudly rather than silently.",
  "whenToUse": {
    "use": [
      "You write Python transformations over files or extracts and want production patterns",
      "You are evaluating Polars against an existing pandas codebase",
      "You need DataFrame answers for a data-engineering interview"
    ],
    "avoid": [
      "Data needs distributed compute \u2014 see the PySpark sheet",
      "The work is pure SQL over files; DuckDB may be simpler",
      "You need statistical modelling depth rather than data wrangling"
    ]
  },
  "sections": [
    {
      "title": "Core Operations Side by Side",
      "type": "table",
      "columns": [
        "Operation",
        "pandas",
        "Polars"
      ],
      "items": [
        [
          "Read Parquet",
          "pd.read_parquet(path)",
          "pl.scan_parquet(path) (lazy) / read_parquet"
        ],
        [
          "Filter rows",
          "df[df.amount > 0]",
          "df.filter(pl.col('amount') > 0)"
        ],
        [
          "Select / derive",
          "df.assign(total=df.qty*df.price)",
          "df.with_columns((pl.col('qty')*pl.col('price')).alias('total'))"
        ],
        [
          "Group aggregate",
          "df.groupby('region').amount.sum()",
          "df.group_by('region').agg(pl.col('amount').sum())"
        ],
        [
          "Join",
          "df.merge(other, on='id', how='left')",
          "df.join(other, on='id', how='left')"
        ],
        [
          "Sort",
          "df.sort_values('ts')",
          "df.sort('ts')"
        ],
        [
          "Pivot",
          "df.pivot_table(index, columns, values)",
          "df.pivot(on='region', index='dt', values='amount')"
        ],
        [
          "Window / rolling",
          "df.groupby(k).amount.transform(...)",
          "pl.col('amount').rolling_mean(7).over('k')"
        ]
      ]
    },
    {
      "title": "pandas Patterns That Survive Production",
      "type": "code",
      "language": "python",
      "code": "import pandas as pd\n\n# Dtypes on read: categories and narrow numerics halve memory\norders = pd.read_parquet(\"orders.parquet\")\norders[\"status\"] = orders[\"status\"].astype(\"category\")\norders[\"amount\"] = pd.to_numeric(orders[\"amount\"], downcast=\"float\")\n\n# Chunked CSV when the file is bigger than RAM\nparts = []\nfor chunk in pd.read_csv(\"extract.csv\", chunksize=200_000,\n                         usecols=[\"order_id\", \"region\", \"amount\"]):\n    parts.append(chunk.groupby(\"region\", observed=True).amount.sum())\nsummary = pd.concat(parts).groupby(level=0).sum()\n\n# Merge with validation: fail loudly on unexpected fan-out\nmerged = orders.merge(customers, on=\"customer_id\", how=\"left\",\n                      validate=\"many_to_one\", indicator=True)\nassert (merged[\"_merge\"] == \"both\").mean() > 0.99\n\n# SettingWithCopy trap: chained indexing writes to a copy.\n# Use .loc for assignment, .copy() when you mean a new frame:\norders.loc[orders.amount < 0, \"amount\"] = 0"
    },
    {
      "title": "Polars Lazy: Think in Query Plans",
      "type": "code",
      "language": "python",
      "code": "import polars as pl\n\n# scan_* is lazy: nothing reads until collect(); the optimiser\n# pushes filters and column pruning into the Parquet reader.\nresult = (\n    pl.scan_parquet(\"lake/events/**/*.parquet\")\n    .filter(pl.col(\"dt\") >= \"2026-12-01\")\n    .with_columns(\n        (pl.col(\"qty\") * pl.col(\"price\")).alias(\"revenue\"),\n        pl.col(\"event_ts\").dt.date().alias(\"event_date\"),\n    )\n    .group_by(\"event_date\", \"region\")\n    .agg(pl.col(\"revenue\").sum(), pl.len().alias(\"events\"))\n    .sort(\"event_date\")\n    .collect(streaming=True)   # bounded memory on big inputs\n)\n# Expressions compose and parallelise; there is no index to align,\n# which removes a whole category of pandas surprises."
    },
    {
      "title": "Memory & Performance Habits",
      "type": "tips",
      "items": [
        "Profile memory before optimising: df.memory_usage(deep=True) in pandas; object-dtype string columns are usually the whale.",
        "Categoricals for low-cardinality strings, Arrow-backed dtypes in modern pandas, and narrow numerics are the cheapest wins available.",
        "Vectorise or leave: apply() and iterrows() are Python loops wearing a DataFrame costume. If logic cannot vectorise, consider Polars expressions, Numba, or SQL in DuckDB.",
        "Read only needed columns and rows: usecols, Parquet column pruning and predicate pushdown beat loading everything and filtering in memory.",
        "Know the exit ramps: DuckDB for SQL-shaped file work, Polars streaming for larger-than-RAM single-node, Spark when distribution is genuinely required.",
        "Pin and test library versions in pipelines; pandas and Polars both evolve APIs, and a silent behaviour change in groupby or null handling is a data incident."
      ]
    },
    {
      "title": "pandas vs Polars vs DuckDB vs Spark",
      "type": "table",
      "columns": [
        "Engine",
        "Sweet spot",
        "Watch out"
      ],
      "items": [
        [
          "pandas",
          "Ecosystem breadth, small-medium frames, notebooks",
          "Memory, single-threaded, index surprises"
        ],
        [
          "Polars",
          "Fast file pipelines, lazy optimisation, strict types",
          "Smaller ecosystem; expression API learning curve"
        ],
        [
          "DuckDB",
          "SQL over files, joins/aggregations, local ELT",
          "Procedural reshaping is awkward; single-node"
        ],
        [
          "Spark",
          "Distributed data beyond one machine",
          "Operational weight; overkill below tens of GB"
        ]
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Why is my pandas code slow and how do you fix it?",
          "answer": "Usually row-wise Python via apply or iterrows, object dtypes, or loading far more data than needed. Fix order: prune columns and rows at read, fix dtypes, vectorise operations, then consider Polars lazy or DuckDB if the shape is really a query. Measure memory and time at each step rather than rewriting on vibes."
        },
        {
          "question": "What does lazy evaluation buy in Polars?",
          "answer": "The engine sees the whole query plan before reading data, so it pushes filters and column selection into the Parquet scan, parallelises across cores, and can stream results in bounded memory. Eager pandas executes each line immediately, reading everything first. Lazy is why Polars pipelines scale further on the same machine."
        },
        {
          "question": "How do you handle a CSV larger than RAM?",
          "answer": "Chunked reads with per-chunk aggregation if the operation decomposes, or better, convert once to Parquet and use Polars scan or DuckDB with pushdown. Chunking joins and global sorts do not decompose, which is exactly where lazy engines earn their place."
        },
        {
          "question": "pandas or Polars for a new pipeline?",
          "answer": "Polars lazy for file-based transformation: performance, type strictness and streaming headroom. pandas when downstream libraries demand it or the team is fluent and data is small. I would prototype the heaviest transformation in both and let timings, not fashion, decide."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Is Polars a drop-in pandas replacement?",
      "answer": "No. The expression API, no index, and stricter typing require rewriting idioms, though concepts transfer. Migration is usually days for a pipeline, not minutes."
    },
    {
      "question": "Can pandas use Arrow memory?",
      "answer": "Yes, modern pandas supports Arrow-backed dtypes, improving memory and interoperability with Polars and DuckDB."
    },
    {
      "question": "When should data engineers avoid DataFrames entirely?",
      "answer": "When the transformation belongs in the warehouse as SQL/dbt models \u2014 governed, tested and close to the data. DataFrames suit file work, APIs and logic SQL expresses poorly."
    }
  ],
  "relatedSlugs": [
    "python-for-data-engineers",
    "pyspark",
    "duckdb-for-data-engineers",
    "python-api-ingestion"
  ],
  "relatedArticles": [
    "/articles/duckdb-vs-spark-when-to-switch",
    "/articles/small-data-habits-sqlite-watermark-pipeline",
    "/articles/query-snowflake-in-duckdb-cut-costs"
  ]
},
{
  "slug": "trino-sql",
  "title": "Trino SQL Cheat Sheet",
  "shortDescription": "Trino (and Presto) SQL for data engineers: catalogs, connectors, array/map functions, approximate aggregates, EXPLAIN, and lakehouse query patterns.",
  "category": "sql",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "**Trino** is a distributed SQL query engine that runs one SQL dialect across many storage systems at once: Hive and Iceberg tables on object storage, Delta Lake, PostgreSQL, MySQL, Kafka, and more, each exposed as a **catalog**. A fully qualified name has three parts — catalog.schema.table — so a single query can join an Iceberg fact table in S3 to a small PostgreSQL dimension without moving either dataset first. That federation model is the main reason teams adopt Trino for ad-hoc lakehouse analytics instead of loading everything into one warehouse.\n\nTrino SQL is close to ANSI SQL, with differences that matter daily. Strings use single quotes, identifiers use double quotes, and there is no implicit casting between many types, so CAST is explicit and frequent. Date arithmetic uses date_add and date_diff with a unit string rather than interval operators in some dialects. Arrays, maps, and rows are first-class types with a rich function library — transform, filter, reduce, zip_with — which replaces a lot of self-joins. Approximate functions such as approx_distinct and approx_percentile trade a small, bounded error for large speedups on high-cardinality columns.\n\n### Where Trino fits, and where it does not\n\nTrino is a compute engine, not a storage engine: it keeps no data of its own, so performance depends on the underlying format (Parquet or ORC under Iceberg or Delta), partition pruning, and predicate pushdown into the connector. It excels at interactive exploration and cross-source joins; it is not a transactional system, has no indexes in the OLTP sense, and long ETL writes are usually better handled by Spark or the table format native tooling. Session properties, resource groups, and EXPLAIN (TYPE DISTRIBUTED) are the operational surface engineers reach for when a query is slow or a cluster is saturated.",
  "whenToUse": {
    "use": [
      "Querying Iceberg, Delta, or Hive tables on object storage without a warehouse load step",
      "Joining data across systems, such as lakehouse facts to a PostgreSQL or MySQL dimension",
      "Ad-hoc exploration where approximate aggregates are acceptable for speed",
      "Checking what a connector pushes down with EXPLAIN before blaming the cluster",
      "Migrating Presto SQL, since Trino is the renamed continuation of PrestoSQL"
    ],
    "avoid": [
      "Transactional workloads needing row-level updates with strict isolation guarantees",
      "Heavy batch ETL writes better served by Spark or native table-format maintenance",
      "Point lookups by primary key, where an indexed OLTP database is the right tool",
      "Workloads needing materialized results managed for you, as a warehouse provides"
    ]
  },
  "sections": [
    {
      "title": "Catalogs, Schemas & Discovery",
      "type": "table",
      "columns": [
        "Command",
        "Syntax",
        "Notes"
      ],
      "items": [
        [
          "Show catalogs",
          "SHOW CATALOGS;",
          "One catalog per configured connector"
        ],
        [
          "Show schemas",
          "SHOW SCHEMAS FROM iceberg;",
          "Schemas inside a catalog"
        ],
        [
          "Show tables",
          "SHOW TABLES FROM iceberg.sales;",
          "Also: SHOW TABLES FROM iceberg.sales LIKE 'ord%'"
        ],
        [
          "Describe",
          "DESCRIBE iceberg.sales.orders;",
          "Column names and types"
        ],
        [
          "Create table as",
          "CREATE TABLE iceberg.sales.summary AS SELECT ...;",
          "CTAS writes through the connector"
        ],
        [
          "Set session",
          "SET SESSION query_max_run_time = '30m';",
          "Per-session property override"
        ],
        [
          "Use schema",
          "USE iceberg.sales;",
          "Sets default catalog and schema"
        ]
      ]
    },
    {
      "title": "Arrays, Maps & Lambda Functions",
      "type": "code",
      "language": "sql",
      "code": "-- Keep only line items over 100, then total them\nSELECT\n  order_id,\n  reduce(\n    filter(items, x -> x.price > 100),\n    0.0,\n    (s, x) -> s + x.price * x.qty,\n    s -> s\n  ) AS big_item_total,\n  transform(items, x -> x.sku) AS skus,\n  cardinality(items) AS item_count\nFROM iceberg.sales.orders;\n\n-- Explode an array of rows into one row per element\nSELECT o.order_id, item.sku, item.qty\nFROM iceberg.sales.orders o\nCROSS JOIN UNNEST(o.items) AS t(item);\n\n-- Map access with a safe default\nSELECT element_at(tags, 'campaign') AS campaign,\n       coalesce(element_at(tags, 'channel'), 'unknown') AS channel\nFROM iceberg.sales.events;"
    },
    {
      "title": "Functions Worth Memorising",
      "type": "table",
      "columns": [
        "Function",
        "Example",
        "Use Case"
      ],
      "items": [
        [
          "approx_distinct",
          "approx_distinct(user_id)",
          "Fast distinct count with bounded error"
        ],
        [
          "approx_percentile",
          "approx_percentile(latency_ms, 0.95)",
          "p95 latency without a full sort"
        ],
        [
          "date_trunc",
          "date_trunc('month', order_ts)",
          "Bucket timestamps for reporting"
        ],
        [
          "date_diff",
          "date_diff('day', start_ts, end_ts)",
          "Whole units between two timestamps"
        ],
        [
          "try_cast",
          "try_cast(raw_value AS DOUBLE)",
          "NULL instead of an error on bad input"
        ],
        [
          "regexp_like",
          "regexp_like(email, '^[^@]+@[^@]+$')",
          "Pattern filter in WHERE"
        ],
        [
          "json_extract_scalar",
          "json_extract_scalar(payload, '$.user.id')",
          "Pull one field from a JSON string"
        ],
        [
          "arbitrary",
          "arbitrary(country)",
          "Any value from a group, for stable dims"
        ]
      ]
    },
    {
      "title": "EXPLAIN & Pushdown Checks",
      "type": "code",
      "language": "sql",
      "code": "-- Logical plan: look for pushed predicates on the table scan\nEXPLAIN\nSELECT customer_id, sum(amount) AS revenue\nFROM iceberg.sales.orders\nWHERE order_date >= DATE '2026-12-01'\nGROUP BY customer_id;\n\n-- Distributed plan with fragment and exchange detail\nEXPLAIN (TYPE DISTRIBUTED)\nSELECT * FROM iceberg.sales.orders o\nJOIN postgres.public.customers c\n  ON o.customer_id = c.customer_id;\n\n-- Cost-based plan with statistics, when the connector supplies them\nEXPLAIN (TYPE IO)\nSELECT count(*) FROM iceberg.sales.orders\nWHERE order_date = DATE '2026-12-18';"
    },
    {
      "title": "Performance & Correctness Tips",
      "type": "tips",
      "items": [
        "Filter on partition columns first; Trino can only prune files the connector exposes, so a function wrapped around the partition column defeats pruning",
        "Cast explicitly: Trino does not silently convert varchar to bigint, and join keys of different types fail or force a costly cast on every row",
        "Prefer approx_distinct and approx_percentile for dashboards; reserve exact count(DISTINCT) for billing-grade numbers",
        "Broadcast small dimensions with join_distribution_type session settings only after checking sizes in EXPLAIN output",
        "Store lakehouse data as Parquet or ORC under Iceberg or Delta; querying raw JSON or CSV in Trino reads every byte of every file",
        "Use try_cast and TRY() around risky expressions in ingestion queries so one malformed row does not fail the whole scan"
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "How is Trino different from Spark SQL?",
          "answer": "Trino is a massively parallel SQL engine optimised for interactive, low-latency queries across many connectors, with a cost-based optimizer and no reliance on disk-spilling batch stages. Spark SQL is part of a general compute framework that also does ETL, streaming, and ML, and tolerates longer jobs. Teams often explore in Trino and run heavy transformations in Spark over the same Iceberg tables."
        },
        {
          "question": "What does predicate pushdown mean in Trino?",
          "answer": "Pushdown means filter conditions are handed to the connector so storage can skip data before Trino reads it: partition pruning in Iceberg, statistics-based file skipping, or a WHERE clause sent to PostgreSQL. EXPLAIN shows pushed predicates on the table scan node. Without pushdown, Trino reads all rows and filters in memory, which is the usual cause of slow federated queries."
        },
        {
          "question": "Why do Trino queries fail on type mismatches that other engines accept?",
          "answer": "Trino follows strict typing: comparisons and joins require compatible types, and varchar does not implicitly become a number or timestamp. The fix is an explicit CAST, ideally once at ingestion into a typed table rather than in every query. try_cast returns NULL for unparseable values, which suits dirty source columns during exploration."
        },
        {
          "question": "When are approximate functions the right choice?",
          "answer": "When the consumer tolerates a small bounded error in exchange for speed and memory savings: distinct users on a dashboard, percentile latency in monitoring, frequent items in event data. They are the wrong choice for financial reconciliation, deduplication keys, or anything feeding a downstream exact join. State the approximation in the column name or dashboard footnote."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Is Trino the same as Presto?",
      "answer": "Trino is the renamed PrestoSQL project, created by the original Presto authors after leaving Facebook. PrestoDB continues separately. SQL written for PrestoSQL generally runs on Trino unchanged, while some PrestoDB functions and connector behaviours differ, so check the function list when migrating."
    },
    {
      "question": "Can Trino write to Iceberg and Delta tables?",
      "answer": "Yes. The Iceberg connector supports INSERT, UPDATE, DELETE, and MERGE with full ACID semantics through the Iceberg catalog. Delta Lake support covers reads and writes through the Delta connector, though some maintenance operations such as OPTIMIZE and VACUUM are typically run from Spark or Databricks tooling."
    },
    {
      "question": "Why is a cross-catalog join slow?",
      "answer": "Usually one side cannot push down its filter, so Trino pulls far more rows than the join needs, or the join distribution shuffles a large table across workers. Check EXPLAIN for pushed predicates, filter both sides before joining, and consider landing the small dimension into the lakehouse if the join runs on a schedule."
    }
  ],
  "relatedSlugs": [
    "apache-iceberg",
    "delta-lake",
    "sql-window-functions",
    "duckdb-for-data-engineers",
    "file-formats-parquet-avro"
  ],
  "relatedArticles": [
    "/articles/delta-lake-vs-iceberg",
    "/articles/medallion-architecture-reconsidered"
  ]
},
{
  "slug": "spark-sql-functions",
  "title": "Spark SQL Functions Cheat Sheet",
  "shortDescription": "Spark SQL built-in functions by family: strings, dates, arrays, maps, JSON, aggregates, and window helpers, with the null-handling traps.",
  "category": "sql",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "Spark SQL ships with several hundred built-in functions, and the practical skill is knowing which family solves a problem without reaching for a Python UDF. Built-ins run inside the JVM under the Catalyst optimizer, so they benefit from predicate pushdown, constant folding, and code generation; a row-at-a-time Python UDF forfeits all three. Most transformation logic in production pipelines reduces to five families: string cleanup, date arithmetic, array and map manipulation, JSON extraction, and conditional aggregation.\n\nTwo Spark-specific behaviours cause most surprises. First, ANSI mode, on by default in recent Spark versions, turns silent overflow and invalid casts into errors, so try_cast and explicit validation matter in ingestion code. Second, several functions return NULL on malformed input rather than raising, which quietly drops rows in filters; get_json_object on a missing path, to_date on an unparseable string, and element_at on an absent key all behave this way. Knowing which functions fail loudly and which fail silently is what separates a correct pipeline from one that loses data politely.\n\n### How this reference is organised\n\nFunctions are grouped by the job they do, with one runnable example each. The array and higher-order function section (transform, filter, aggregate, exists) deserves special attention: it replaces explode-plus-regroup patterns that shuffle data, keeping the work inside the row. The final sections cover aggregate variants such as count_if and collect_list, plus the null-handling toolkit — coalesce, nullif, nvl, and isnull — that belongs in almost every production SELECT.",
  "whenToUse": {
    "use": [
      "Writing Spark SQL transformations and looking up exact function names and argument order",
      "Replacing Python UDFs with built-in or higher-order functions for performance",
      "Parsing JSON, arrays, and maps inside SQL instead of exploding and re-aggregating",
      "Checking null behaviour before a function goes into a production filter",
      "Interview preparation for Spark SQL function fluency questions"
    ],
    "avoid": [
      "DataFrame API syntax, covered by the PySpark cheat sheet",
      "Cluster sizing and shuffle tuning, which are configuration topics, not functions",
      "Delta Lake or Iceberg table commands such as OPTIMIZE and time travel syntax",
      "Streaming-specific functions such as watermarking and window aggregation on event time"
    ]
  },
  "sections": [
    {
      "title": "String Functions",
      "type": "table",
      "columns": [
        "Function",
        "Example",
        "Result / Notes"
      ],
      "items": [
        [
          "trim / lower / upper",
          "trim(lower(email))",
          "Normalise before joins and dedup keys"
        ],
        [
          "split",
          "split(path, '/')[1]",
          "Array of parts; index is 0-based in Spark SQL"
        ],
        [
          "regexp_replace",
          "regexp_replace(phone, '[^0-9]', '')",
          "Strip non-digits; regex is Java flavour"
        ],
        [
          "regexp_extract",
          "regexp_extract(url, 'utm_source=([^&]+)', 1)",
          "Capture group 1, empty string if no match"
        ],
        [
          "concat_ws",
          "concat_ws('-', country, city)",
          "Skips NULL parts, unlike concat"
        ],
        [
          "lpad / rpad",
          "lpad(cast(id AS STRING), 8, '0')",
          "Zero-pad codes for fixed-width files"
        ],
        [
          "initcap",
          "initcap('new delhi')",
          "Title-cases each word"
        ],
        [
          "levenshtein",
          "levenshtein(a, b)",
          "Edit distance for fuzzy matching candidates"
        ]
      ]
    },
    {
      "title": "Date & Timestamp Functions",
      "type": "code",
      "language": "sql",
      "code": "SELECT\n  current_date()                       AS today,\n  date_trunc('month', order_ts)        AS order_month,\n  date_add(order_date, 7)              AS due_date,\n  datediff(delivery_date, order_date)  AS transit_days,\n  add_months(start_date, 3)            AS quarter_later,\n  last_day(order_date)                 AS month_end,\n  dayofweek(order_date)                AS dow,        -- 1 = Sunday\n  weekofyear(order_date)               AS iso_week,\n  to_date(raw_ts, 'dd/MM/yyyy HH:mm')  AS parsed_date,\n  from_utc_timestamp(event_ts, 'Asia/Kolkata') AS ist_ts,\n  unix_timestamp(order_ts)             AS epoch_seconds\nFROM orders\nWHERE order_date >= add_months(current_date(), -1);"
    },
    {
      "title": "Arrays, Maps & Higher-Order Functions",
      "type": "code",
      "language": "sql",
      "code": "SELECT\n  order_id,\n  size(items)                                   AS item_count,\n  transform(items, x -> upper(x.sku))           AS skus,\n  filter(items, x -> x.qty > 1)                 AS bulk_items,\n  aggregate(items, 0.0,\n            (acc, x) -> acc + x.price * x.qty) AS order_total,\n  exists(items, x -> x.discount > 0)            AS has_discount,\n  array_distinct(tags)                          AS unique_tags,\n  array_contains(tags, 'priority')              AS is_priority,\n  element_at(attrs, 'channel')                  AS channel,\n  map_keys(attrs)                               AS attr_names\nFROM orders;\n\n-- Explode only when downstream truly needs one row per element\nSELECT order_id, item.sku, item.qty\nFROM orders LATERAL VIEW explode(items) t AS item;"
    },
    {
      "title": "JSON & Conditional Aggregates",
      "type": "table",
      "columns": [
        "Function",
        "Example",
        "Notes"
      ],
      "items": [
        [
          "get_json_object",
          "get_json_object(payload, '$.user.id')",
          "NULL when the path is absent"
        ],
        [
          "from_json",
          "from_json(payload, 'id BIGINT, ts TIMESTAMP')",
          "Parse into a struct with a schema string"
        ],
        [
          "to_json",
          "to_json(struct(id, name))",
          "Serialise a struct or map to JSON text"
        ],
        [
          "count_if",
          "count_if(status = 'failed')",
          "Conditional count without CASE boilerplate"
        ],
        [
          "sum with CASE",
          "sum(CASE WHEN channel = 'web' THEN amount END)",
          "Pivot-style conditional totals"
        ],
        [
          "collect_list",
          "collect_list(sku)",
          "All values as an array; watch memory on big groups"
        ],
        [
          "collect_set",
          "collect_set(country)",
          "Distinct values as an array"
        ],
        [
          "approx_count_distinct",
          "approx_count_distinct(user_id)",
          "HyperLogLog estimate for dashboards"
        ]
      ]
    },
    {
      "title": "Null Handling & Casting Traps",
      "type": "tips",
      "items": [
        "coalesce returns the first non-NULL argument; nvl is the two-argument form; nullif(a, b) returns NULL when a equals b, useful before division",
        "In ANSI mode, cast of an invalid string raises an error; try_cast returns NULL instead and belongs on untrusted input columns",
        "Comparisons with NULL yield NULL, not false, so WHERE amount <> 0 silently excludes NULL amounts; add an explicit IS NULL branch when they should pass",
        "split returns an array that always has at least one element, and indexing past the end returns NULL rather than raising",
        "to_date and to_timestamp return NULL on unparseable input in non-ANSI contexts; count those NULLs after parsing to measure source data quality",
        "concat returns NULL if any argument is NULL; concat_ws skips NULLs and is safer for building keys from optional parts"
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Why prefer built-in functions over a Python UDF?",
          "answer": "Built-ins execute in the JVM, are visible to the Catalyst optimizer for pushdown and constant folding, and benefit from whole-stage code generation. A Python UDF serialises every row out of the JVM, blocks most optimizations, and is typically an order of magnitude slower. Higher-order functions such as transform and aggregate cover most cases that once needed UDFs."
        },
        {
          "question": "explode versus transform: when does each apply?",
          "answer": "transform, filter, and aggregate operate inside the row and preserve grain, so they suit per-order totals or cleaned tag lists. explode changes grain to one row per element, which downstream joins and group-bys may need, at the cost of more rows and often a shuffle to regroup. Explode late, and only when the next step is genuinely row-per-element."
        },
        {
          "question": "How does ANSI mode change Spark SQL behaviour?",
          "answer": "With ANSI mode on, invalid casts, division by zero, and arithmetic overflow raise errors instead of returning NULL or wrapping. Pipelines written against the lenient behaviour can start failing after an upgrade. The durable fix is validating input and using try_cast where NULL is an acceptable outcome, rather than disabling ANSI mode globally."
        },
        {
          "question": "collect_list risks in production aggregates?",
          "answer": "collect_list materialises every value in a group into one array on one executor, so a skewed key with millions of rows can exhaust memory. It also has no guaranteed order unless combined with sorting tricks. Prefer it for bounded groups such as line items per order, and use approx functions or pre-aggregation for unbounded cardinalities."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Are Spark SQL array indexes 0-based or 1-based?",
      "answer": "Bracket indexing is 0-based: split(path, '/')[0] is the first element. The element_at function is 1-based for arrays and also works on maps by key. Mixing the two conventions in one query is a common off-by-one source, so pick one style per codebase."
    },
    {
      "question": "How are dates parsed with custom formats?",
      "answer": "Pass a pattern to to_date or to_timestamp, for example to_date(raw, 'dd/MM/yyyy'). Patterns follow Java datetime syntax, where MM is month and mm is minutes. Unparseable values return NULL or raise under ANSI mode, so validate a sample of source values before scheduling the job."
    },
    {
      "question": "What is the difference between count(*) and count(column)?",
      "answer": "count(*) counts rows including those with NULLs. count(column) counts rows where that column is not NULL. count_if(condition) counts rows where the condition is true, which replaces sum(CASE WHEN ...) for conditional tallies."
    }
  ],
  "relatedSlugs": [
    "pyspark",
    "sql-window-functions",
    "databricks",
    "delta-lake",
    "python-for-data-engineers"
  ],
  "relatedArticles": [
    "/articles/sql-patterns-that-show-up-in-interviews",
    "/articles/optimizing-dbt-models-modern-warehouses"
  ]
},
{
  "slug": "delta-lake-commands",
  "title": "Delta Lake Commands: MERGE, OPTIMIZE, VACUUM Syntax",
  "shortDescription": "Delta Lake operational SQL: MERGE, OPTIMIZE, Z-ORDER, VACUUM, time travel, schema evolution, change data feed, and table history.",
  "category": "architecture",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "Delta Lake turns a directory of Parquet files into a transactional table by adding a **transaction log** (_delta_log) that records every commit. Day-to-day engineering is mostly a small set of commands around that log: MERGE for upserts, OPTIMIZE and Z-ORDER for file layout, VACUUM for removing files no longer referenced, and time travel queries against older log versions. Each command has a safety implication that is easy to miss — VACUUM deletes files that time travel might still need, and schema evolution options decide whether a new source column lands silently or fails the job.\n\nThis is the syntax companion to the Delta Lake Concepts sheet (which explains the transaction log and maintenance trade-offs): exact syntax for the commands run in production, the table properties that control retention and change data feed, and the history and detail commands used to diagnose a table that has grown slow or bloated. Syntax follows Delta Lake on Spark and Databricks SQL, noting where the open-source and Databricks surfaces differ.\n\n### The mental model\n\nEvery write creates new Parquet files and appends a JSON commit to the log; readers resolve the latest snapshot from the log, which is what makes concurrent reads safe during writes. OPTIMIZE rewrites many small files into fewer large ones without changing logical data. VACUUM physically deletes files that the log no longer references and that are older than the retention threshold. Time travel reads an older snapshot as long as its files have not been vacuumed. Keeping those four mechanics straight predicts the effect of every command in this sheet.",
  "whenToUse": {
    "use": [
      "Running MERGE upserts and deduplication into Delta tables",
      "Tuning file layout with OPTIMIZE and Z-ORDER after heavy append workloads",
      "Setting retention and running VACUUM without breaking time travel expectations",
      "Enabling change data feed for downstream incremental consumers",
      "Diagnosing table bloat or a bad write with DESCRIBE HISTORY and time travel"
    ],
    "avoid": [
      "First-principles Delta architecture, covered by the Delta Lake overview sheet",
      "Iceberg-specific maintenance such as snapshot expiry and manifest rewriting",
      "Unity Catalog grant syntax, which has its own reference",
      "Streaming checkpoint and trigger configuration for Structured Streaming jobs"
    ]
  },
  "sections": [
    {
      "title": "MERGE, UPDATE & DELETE",
      "type": "code",
      "language": "sql",
      "code": "-- Upsert: update matched rows, insert new ones\nMERGE INTO silver.customers AS t\nUSING staging.customers AS s\n  ON t.customer_id = s.customer_id\nWHEN MATCHED AND s.updated_at > t.updated_at THEN\n  UPDATE SET t.email = s.email,\n             t.city = s.city,\n             t.updated_at = s.updated_at\nWHEN NOT MATCHED THEN\n  INSERT (customer_id, email, city, updated_at)\n  VALUES (s.customer_id, s.email, s.city, s.updated_at);\n\n-- Conditional delete (GDPR erasure, test-data cleanup)\nDELETE FROM silver.customers\nWHERE customer_id IN (SELECT customer_id FROM erasure_requests);\n\n-- Targeted update with a predicate for file skipping\nUPDATE silver.orders\nSET status = 'cancelled'\nWHERE order_date = DATE '2026-12-01' AND status = 'pending';"
    },
    {
      "title": "OPTIMIZE, Z-ORDER & VACUUM",
      "type": "table",
      "columns": [
        "Command",
        "Syntax",
        "Notes"
      ],
      "items": [
        [
          "Compact files",
          "OPTIMIZE silver.orders;",
          "Rewrites small files toward ~1 GB targets"
        ],
        [
          "Z-order",
          "OPTIMIZE silver.orders ZORDER BY (customer_id);",
          "Co-locates rows for multi-column filters"
        ],
        [
          "Scoped optimize",
          "OPTIMIZE silver.orders WHERE order_date >= '2026-12-01';",
          "Only recent partitions; cheaper than full table"
        ],
        [
          "Vacuum default",
          "VACUUM silver.orders;",
          "Deletes unreferenced files older than 7 days"
        ],
        [
          "Vacuum retention",
          "VACUUM silver.orders RETAIN 168 HOURS;",
          "168 hours is the default safety window"
        ],
        [
          "Dry run",
          "VACUUM silver.orders DRY RUN;",
          "Lists files that would be deleted, deletes nothing"
        ],
        [
          "Liquid clustering",
          "ALTER TABLE silver.orders CLUSTER BY (customer_id, order_date);",
          "Databricks replacement for partitioning plus Z-order"
        ]
      ]
    },
    {
      "title": "Time Travel & History",
      "type": "code",
      "language": "sql",
      "code": "-- Read the table as of a version or timestamp\nSELECT * FROM silver.orders VERSION AS OF 42;\nSELECT * FROM silver.orders TIMESTAMP AS OF '2026-12-15 09:00:00';\n\n-- What changed, when, and by which operation\nDESCRIBE HISTORY silver.orders;\n\n-- Restore the table to an earlier state (creates a new commit)\nRESTORE TABLE silver.orders TO VERSION AS OF 42;\n\n-- File-level detail: size, partition columns, properties\nDESCRIBE DETAIL silver.orders;"
    },
    {
      "title": "Schema Evolution & Table Properties",
      "type": "table",
      "columns": [
        "Setting",
        "Syntax",
        "Effect"
      ],
      "items": [
        [
          "Merge schema",
          "option('mergeSchema', 'true') on write",
          "New columns are added instead of failing"
        ],
        [
          "Overwrite schema",
          "option('overwriteSchema', 'true')",
          "Replaces schema entirely on overwrite writes"
        ],
        [
          "Change data feed",
          "ALTER TABLE t SET TBLPROPERTIES (delta.enableChangeDataFeed = true);",
          "Row-level inserts, updates, deletes become queryable"
        ],
        [
          "Log retention",
          "ALTER TABLE t SET TBLPROPERTIES (delta.logRetentionDuration = 'interval 30 days');",
          "How long commit history is kept"
        ],
        [
          "Deleted file retention",
          "ALTER TABLE t SET TBLPROPERTIES (delta.deletedFileRetentionDuration = 'interval 7 days');",
          "Minimum age before VACUUM may delete"
        ],
        [
          "Column mapping",
          "ALTER TABLE t SET TBLPROPERTIES (delta.columnMapping.mode = 'name');",
          "Enables rename and drop column support"
        ]
      ]
    },
    {
      "title": "Change Data Feed Reads",
      "type": "code",
      "language": "sql",
      "code": "-- Rows that changed between two versions, with change type\nSELECT *\nFROM table_changes('silver.customers', 40, 45)\nWHERE _change_type IN ('insert', 'update_postimage');\n\n-- _change_type values: insert, update_preimage,\n-- update_postimage, delete. _commit_version and\n-- _commit_timestamp identify the originating commit.\nSELECT customer_id, _change_type, _commit_version\nFROM table_changes('silver.customers', '2026-12-15')\nORDER BY _commit_version;"
    },
    {
      "title": "Operational Safety Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "VACUUM retention at least as long as the longest running reader or stream",
          "detail": "Deleting files under an active query or streaming checkpoint causes failures that look like data loss.",
          "checked": true
        },
        {
          "label": "Z-ORDER columns match real filter predicates",
          "detail": "Z-ordering a column nobody filters on only adds rewrite cost; check query history first.",
          "checked": true
        },
        {
          "label": "MERGE source deduplicated on the join key",
          "detail": "Multiple source rows matching one target row raise an error or produce nondeterministic updates.",
          "checked": true
        },
        {
          "label": "Time travel expectations documented before shortening retention",
          "detail": "Audit and rollback windows must fit inside log and deleted-file retention settings.",
          "checked": true
        },
        {
          "label": "OPTIMIZE scheduled after bulk appends, not during peak reads",
          "detail": "Compaction rewrites files; running it concurrently with heavy reads competes for the same compute.",
          "checked": true
        }
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "What does VACUUM actually delete, and what can it break?",
          "answer": "VACUUM deletes Parquet files that the transaction log no longer references and that are older than the retention threshold, default seven days. It breaks time travel to versions whose files were removed, and it can break long-running queries or streams still reading those files. The retention window exists precisely to protect in-flight readers."
        },
        {
          "question": "OPTIMIZE versus Z-ORDER: what is the difference?",
          "answer": "OPTIMIZE compacts many small files into larger ones, improving scan efficiency and metadata overhead. Z-ORDER additionally sorts data within files along chosen columns so file-level min/max statistics skip more files for filters on those columns. Z-ORDER is an argument to OPTIMIZE, not a separate maintenance job, and it helps only when queries filter on the z-ordered columns."
        },
        {
          "question": "How does Delta Lake guarantee ACID on object storage?",
          "answer": "Writers stage new Parquet files, then commit by atomically adding a JSON entry to the _delta_log using the storage system conditional-write or a catalog-coordinated commit. Readers resolve a consistent snapshot from the log, so they never see partial writes. Optimistic concurrency detects conflicting commits, and the losing writer retries against the newer snapshot."
        },
        {
          "question": "When is change data feed worth enabling?",
          "answer": "When downstream consumers need row-level inserts, updates, and deletes rather than full snapshots: incremental dbt models, search index sync, or audit trails. It adds storage for change files and must be enabled before the changes of interest occur, since earlier history is not backfilled. For append-only tables, version-based reads are usually enough."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "How long can time travel go back?",
      "answer": "As far as both the transaction log retention and the deleted-file retention allow, and only while VACUUM has not removed the underlying files. Defaults keep roughly thirty days of log history and seven days of deleted files; both are table properties that can be extended for audit requirements at extra storage cost."
    },
    {
      "question": "Why did MERGE fail with multiple source rows matching?",
      "answer": "The source contained duplicate join keys, so one target row matched several source rows and Delta cannot choose deterministically. Deduplicate the source first, typically with row_number over the key ordered by update timestamp, keeping the latest record per key."
    },
    {
      "question": "Does OPTIMIZE change query results?",
      "answer": "No. OPTIMIZE and Z-ORDER rewrite file layout only; the logical snapshot, row count, and values are unchanged, and a new log version records the rewrite. Concurrent readers continue on their original snapshot without interruption."
    }
  ],
  "relatedSlugs": [
    "delta-lake",
    "databricks",
    "apache-iceberg",
    "pyspark",
    "data-quality-testing"
  ],
  "relatedArticles": [
    "/articles/delta-lake-vs-iceberg",
    "/articles/databricks-unity-catalog-iceberg-2026"
  ]
},
{
  "slug": "iceberg-table-maintenance",
  "title": "Apache Iceberg Table Maintenance Cheat Sheet",
  "shortDescription": "Iceberg maintenance procedures: expire snapshots, rewrite data files and manifests, remove orphan files, partition evolution, and branch/tag management.",
  "category": "architecture",
  "difficulty": "Advanced",
  "lastUpdated": "2026-12-19",
  "intro": "Apache Iceberg tables accumulate three kinds of debt as they are written: **small data files** from frequent commits, **snapshots** that keep old files alive for time travel, and **manifests** that grow until planning a scan takes longer than running it. None of this is visible in query results, which is why maintenance is scheduled work rather than something done after a complaint. The procedures are engine-specific in syntax — Spark CALL statements, Trino ALTER TABLE ... EXECUTE, Snowflake and other catalogs expose subsets — but the concepts and safe ordering are identical everywhere.\n\nThe safe sequence matters more than any single command. Rewrite data files first to compact small files, then expire snapshots so superseded files become eligible for deletion, then remove orphan files that no snapshot references, usually left by failed writes. Running orphan removal before snapshot expiry deletes nothing useful, and expiring snapshots aggressively before confirming downstream consumers have moved past old versions breaks incremental readers that pin a snapshot id.\n\n### Retention is a contract\n\nSnapshot retention decides how far time travel and rollback can reach, and it must cover the longest-running reader, the slowest downstream incremental job, and any audit window. Branches and tags let specific snapshots be retained beyond the general expiry policy, which is the correct tool for month-end or audit snapshots instead of keeping every snapshot forever. This sheet gives the Spark procedure syntax as the reference form, with Trino equivalents noted, plus the table properties that automate parts of the routine.",
  "whenToUse": {
    "use": [
      "Scheduling compaction, snapshot expiry, and orphan cleanup for Iceberg tables",
      "Diagnosing slow scan planning caused by manifest or small-file growth",
      "Setting retention that matches audit, rollback, and incremental-reader needs",
      "Evolving partition specs without rewriting existing data",
      "Pinning audit snapshots with branches or tags instead of retaining everything"
    ],
    "avoid": [
      "Iceberg format internals and catalog choices, covered by the Apache Iceberg overview",
      "Delta Lake OPTIMIZE and VACUUM syntax, which differ despite similar goals",
      "One-off data corrections, which are UPDATE, DELETE, or MERGE statements",
      "Choosing partition columns for a brand-new table before any query patterns exist"
    ]
  },
  "sections": [
    {
      "title": "Core Maintenance Procedures (Spark)",
      "type": "code",
      "language": "sql",
      "code": "-- 1. Compact small files toward a target size\nCALL catalog.system.rewrite_data_files(\n  table => 'sales.orders',\n  options => map('target-file-size-bytes', '536870912')\n);\n\n-- 2. Expire snapshots older than a cutoff, keep at least N\nCALL catalog.system.expire_snapshots(\n  table => 'sales.orders',\n  older_than => TIMESTAMP '2026-12-01 00:00:00',\n  retain_last => 10\n);\n\n-- 3. Remove files no snapshot references (failed writes)\nCALL catalog.system.remove_orphan_files(\n  table => 'sales.orders',\n  older_than => TIMESTAMP '2026-12-15 00:00:00'\n);"
    },
    {
      "title": "Procedure Reference",
      "type": "table",
      "columns": [
        "Procedure",
        "Purpose",
        "Key Options"
      ],
      "items": [
        [
          "rewrite_data_files",
          "Compact small files, optionally sort or z-order",
          "target-file-size-bytes, min-input-files, strategy"
        ],
        [
          "expire_snapshots",
          "Drop old snapshots and their unreferenced files",
          "older_than, retain_last, max-concurrent-deletes"
        ],
        [
          "remove_orphan_files",
          "Delete files unknown to table metadata",
          "older_than, location, dry_run"
        ],
        [
          "rewrite_manifests",
          "Rebuild manifests clustered by partition",
          "use_caching; speeds scan planning"
        ],
        [
          "rewrite_position_delete_files",
          "Compact merge-on-read delete files",
          "target-file-size-bytes"
        ],
        [
          "rollback_to_snapshot",
          "Move main branch back to a snapshot id",
          "snapshot_id; creates no new data files"
        ],
        [
          "set_current_snapshot",
          "Point the table at a chosen snapshot",
          "snapshot_id; used for recovery drills"
        ]
      ]
    },
    {
      "title": "Trino Equivalents",
      "type": "code",
      "language": "sql",
      "code": "-- Compact files (Trino / Starburst syntax)\nALTER TABLE iceberg.sales.orders EXECUTE optimize(file_size_threshold => '128MB');\n\n-- Expire snapshots beyond a retention window\nALTER TABLE iceberg.sales.orders EXECUTE expire_snapshots(retention_threshold => '30d');\n\n-- Remove orphan files older than the threshold\nALTER TABLE iceberg.sales.orders EXECUTE remove_orphan_files(retention_threshold => '7d');\n\n-- Inspect snapshot history before expiring anything\nSELECT snapshot_id, committed_at, operation, summary\nFROM iceberg.sales.\"orders$snapshots\"\nORDER BY committed_at DESC;"
    },
    {
      "title": "Table Properties That Automate Maintenance",
      "type": "table",
      "columns": [
        "Property",
        "Example Value",
        "Effect"
      ],
      "items": [
        [
          "history.expire.max-snapshot-age-ms",
          "2592000000",
          "Default snapshot age limit used by expiry (30 days here)"
        ],
        [
          "history.expire.min-snapshots-to-keep",
          "10",
          "Floor on retained snapshots regardless of age"
        ],
        [
          "write.target-file-size-bytes",
          "536870912",
          "Target size writers aim for (512 MB here)"
        ],
        [
          "write.metadata.delete-after-commit.enabled",
          "true",
          "Prune old metadata files after each commit"
        ],
        [
          "write.metadata.previous-versions-max",
          "100",
          "How many old metadata versions to retain"
        ],
        [
          "commit.retry.num-retries",
          "4",
          "Optimistic-concurrency retries on commit conflicts"
        ]
      ]
    },
    {
      "title": "Partition Evolution & Branches",
      "type": "code",
      "language": "sql",
      "code": "-- Change partitioning without rewriting existing data:\n-- old files keep the old spec, new writes use the new one.\nALTER TABLE sales.orders\n  ADD PARTITION FIELD days(order_ts);\nALTER TABLE sales.orders\n  DROP PARTITION FIELD months(order_ts);\n\n-- Pin a month-end snapshot beyond normal expiry\nALTER TABLE sales.orders\n  CREATE TAG month_end_2026_11 AS OF VERSION 918273645;\n\n-- Write to an audit branch, read it explicitly\nALTER TABLE sales.orders CREATE BRANCH audit_fix;\nSELECT * FROM sales.orders VERSION AS OF 'audit_fix';"
    },
    {
      "title": "Maintenance Safety Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "Order: rewrite files, expire snapshots, remove orphans",
          "detail": "Each step makes the next one effective; reversing expiry and orphan removal wastes the run.",
          "checked": true
        },
        {
          "label": "Retention covers the slowest incremental consumer",
          "detail": "A reader pinned to an expired snapshot fails; check downstream jobs before shortening retention.",
          "checked": true
        },
        {
          "label": "Orphan removal uses a conservative older_than",
          "detail": "Files from in-flight writes look like orphans until their commit lands; a multi-day buffer avoids deleting live data.",
          "checked": true
        },
        {
          "label": "Dry-run orphan removal on a new table first",
          "detail": "Confirms the location scope is the table directory and not a shared prefix.",
          "checked": true
        },
        {
          "label": "Audit snapshots pinned with tags, not blanket retention",
          "detail": "Tags retain exactly the snapshots compliance needs while general expiry keeps storage bounded.",
          "checked": true
        }
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Why do Iceberg tables need maintenance if queries still return correct results?",
          "answer": "Correctness is preserved by metadata, but performance and cost degrade: thousands of small files slow scans and object-store listing, accumulated snapshots retain superseded files, and bloated manifests slow query planning. Maintenance bounds all three without changing logical data."
        },
        {
          "question": "expire_snapshots versus remove_orphan_files: what does each delete?",
          "answer": "expire_snapshots removes snapshot references older than the policy and deletes files that only those snapshots referenced. remove_orphan_files deletes files present in storage that no snapshot or metadata references at all, typically from failed or aborted writes. Orphan removal needs a time buffer so in-flight writes are not mistaken for orphans."
        },
        {
          "question": "How does partition evolution avoid a full table rewrite?",
          "answer": "Iceberg records the partition spec per data file through manifests, so old files keep their original partitioning while new writes use the new spec, and queries prune correctly across both. Hidden partitioning means queries filter on source columns and Iceberg derives partition values, so the spec can change without breaking existing SQL."
        },
        {
          "question": "Copy-on-write versus merge-on-read: maintenance implications?",
          "answer": "Copy-on-write rewrites data files on update or delete, making reads fast and writes heavier, with little delete-file debt. Merge-on-read writes small delete files and reconciles at read time, making writes cheap but requiring periodic rewrite of data and delete files to keep read performance stable. High-update tables usually schedule compaction more often under merge-on-read."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "How often should compaction run?",
      "answer": "Often enough that small-file count stays bounded relative to table size: streaming or micro-batch writers may compact daily or hourly on recent partitions, while daily batch tables often compact weekly. Measure average file size and file count per partition rather than following a fixed calendar."
    },
    {
      "question": "Can snapshot expiry break time travel queries?",
      "answer": "Yes, by design: expired snapshots can no longer be queried, and their exclusive files are deleted. Set retention to cover the rollback and audit window the business actually needs, and pin exceptional snapshots with tags instead of extending retention for everything."
    },
    {
      "question": "Do all engines expose the same maintenance procedures?",
      "answer": "No. Spark exposes the full CALL procedure set, Trino exposes optimize, expire_snapshots, and remove_orphan_files through ALTER TABLE ... EXECUTE, and managed catalogs such as Snowflake automate some tasks internally. The concepts transfer; exact syntax and defaults must be checked per engine."
    }
  ],
  "relatedSlugs": [
    "apache-iceberg",
    "delta-lake",
    "snowflake-iceberg-tables-interview",
    "file-formats-parquet-avro",
    "databricks"
  ],
  "relatedArticles": [
    "/articles/snowflake-managed-iceberg-tables-complete-guide-2026",
    "/articles/delta-lake-vs-iceberg",
    "/articles/native-tables-to-dynamic-iceberg-v3-snowflake"
  ]
},
{
  "slug": "unity-catalog-grants",
  "title": "Unity Catalog Grants & Permissions Cheat Sheet",
  "shortDescription": "Databricks Unity Catalog privileges: catalog, schema, table, volume, and external location grants, ownership, row filters, column masks, and SHOW GRANTS.",
  "category": "cloud",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "Unity Catalog is the governance layer for Databricks workspaces, and its permission model is a hierarchy: **metastore, catalog, schema, then securable objects** such as tables, views, volumes, functions, and models. A principal needs USE CATALOG and USE SCHEMA to even see objects below them, then a specific privilege such as SELECT or MODIFY on the object itself. Most access incidents trace back to granting at the wrong level — SELECT on a whole catalog when one schema was intended, or forgetting that ownership confers full control regardless of grants.\n\nPrivileges are granted to users, groups, and service principals, and group-based grants are the only pattern that scales: access reviews then happen against group membership in the identity provider rather than hundreds of individual GRANT statements. Ownership is separate from privileges and should sit with a group or service principal, never an individual who might leave. Row filters and column masks add fine-grained control inside a table, evaluated per querying user, which replaces the older pattern of maintaining separate masked views per audience.\n\n### External data and lineage\n\nExternal locations and storage credentials govern access to cloud storage paths outside managed tables, with READ FILES and WRITE FILES privileges controlling direct file access. Granting those broadly bypasses table-level governance, so they belong to platform teams and ingestion service principals. This sheet covers the grant syntax for each securable type, the inspection commands (SHOW GRANTS, DESCRIBE), and the revocation and ownership-transfer statements used during access reviews and offboarding.",
  "whenToUse": {
    "use": [
      "Granting least-privilege access to catalogs, schemas, tables, and volumes",
      "Auditing who can read or modify a dataset with SHOW GRANTS",
      "Setting up row filters and column masks for sensitive columns",
      "Transferring ownership from individuals to groups or service principals",
      "Governing external locations used by ingestion jobs"
    ],
    "avoid": [
      "Workspace-level permissions such as cluster policies and job ACLs, which are separate",
      "Snowflake RBAC syntax, covered by the Snowflake governance material",
      "Table maintenance commands such as OPTIMIZE and VACUUM",
      "Identity provider group provisioning, which happens outside Databricks"
    ]
  },
  "sections": [
    {
      "title": "Privilege Hierarchy",
      "type": "table",
      "columns": [
        "Level",
        "Common Privileges",
        "Notes"
      ],
      "items": [
        [
          "Metastore",
          "CREATE CATALOG, CREATE EXTERNAL LOCATION",
          "Admin-level; rarely granted to teams"
        ],
        [
          "Catalog",
          "USE CATALOG, CREATE SCHEMA, BROWSE",
          "USE CATALOG required to reach anything inside"
        ],
        [
          "Schema",
          "USE SCHEMA, CREATE TABLE, CREATE VIEW, CREATE VOLUME",
          "USE SCHEMA required before object privileges apply"
        ],
        [
          "Table / View",
          "SELECT, MODIFY, APPLY TAG",
          "MODIFY covers INSERT, UPDATE, DELETE, MERGE"
        ],
        [
          "Volume",
          "READ VOLUME, WRITE VOLUME",
          "File access inside a governed volume"
        ],
        [
          "External location",
          "READ FILES, WRITE FILES, CREATE EXTERNAL TABLE",
          "Direct cloud-storage path access"
        ],
        [
          "Function / Model",
          "EXECUTE",
          "Applies to UDFs and registered models"
        ]
      ]
    },
    {
      "title": "GRANT & REVOKE Syntax",
      "type": "code",
      "language": "sql",
      "code": "-- Traversal privileges first, then object privileges\nGRANT USE CATALOG ON CATALOG prod TO `data-analysts`;\nGRANT USE SCHEMA ON SCHEMA prod.sales TO `data-analysts`;\nGRANT SELECT ON TABLE prod.sales.orders TO `data-analysts`;\n\n-- Ingestion service principal: write one schema only\nGRANT USE CATALOG ON CATALOG prod TO `svc-ingestion`;\nGRANT USE SCHEMA, CREATE TABLE, MODIFY\n  ON SCHEMA prod.raw TO `svc-ingestion`;\n\n-- Schema-wide read for a reporting group\nGRANT SELECT ON SCHEMA prod.gold TO `bi-reporting`;\n\n-- Revoke during an access review\nREVOKE MODIFY ON SCHEMA prod.raw FROM `svc-ingestion`;\nREVOKE SELECT ON TABLE prod.sales.orders FROM `former-team`;"
    },
    {
      "title": "Inspecting Access",
      "type": "code",
      "language": "sql",
      "code": "-- Who holds what on an object\nSHOW GRANTS ON TABLE prod.sales.orders;\nSHOW GRANTS ON SCHEMA prod.sales;\nSHOW GRANTS `data-analysts` ON CATALOG prod;\n\n-- Owner, location, and properties\nDESCRIBE CATALOG prod;\nDESCRIBE SCHEMA prod.sales;\nDESCRIBE TABLE EXTENDED prod.sales.orders;\n\n-- Transfer ownership to a group (admin or current owner)\nALTER TABLE prod.sales.orders OWNER TO `data-platform`;\nALTER SCHEMA prod.sales OWNER TO `data-platform`;"
    },
    {
      "title": "Row Filters & Column Masks",
      "type": "code",
      "language": "sql",
      "code": "-- Column mask: only the pii-readers group sees real emails\nCREATE FUNCTION prod.sales.mask_email(email STRING)\nRETURN CASE WHEN is_account_group_member('pii-readers')\n            THEN email ELSE '***@***' END;\n\nALTER TABLE prod.sales.customers\n  ALTER COLUMN email SET MASK prod.sales.mask_email;\n\n-- Row filter: regional teams see only their region\nCREATE FUNCTION prod.sales.region_filter(region STRING)\nRETURN is_account_group_member('global-sales')\n    OR is_account_group_member(concat('sales-', region));\n\nALTER TABLE prod.sales.orders\n  SET ROW FILTER prod.sales.region_filter ON (region);"
    },
    {
      "title": "Governance Tips",
      "type": "tips",
      "items": [
        "Grant to groups and service principals only; individual grants make access reviews and offboarding unreliable",
        "Ownership bypasses privilege checks, so owners should be platform groups, and ownership transfers belong in the offboarding checklist",
        "BROWSE on a catalog lets users discover metadata without reading data, which supports data discovery without opening access",
        "READ FILES and WRITE FILES on external locations bypass table governance; restrict them to ingestion identities and prefer volumes or managed tables for everyone else",
        "Test row filters and masks as a non-privileged user: owners and metastore admins may see unmasked data, hiding a broken policy",
        "Tags plus attribute-based policies scale better than per-table grants when classification drives access, for example all tables tagged pii"
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Why can a user with SELECT on a table still get a permission error?",
          "answer": "Unity Catalog requires traversal privileges: USE CATALOG on the catalog and USE SCHEMA on the schema before the table-level SELECT is evaluated. Missing either produces an access error even with a correct table grant. This is the most common Unity Catalog support issue and the first thing to check."
        },
        {
          "question": "How do row filters differ from creating filtered views?",
          "answer": "A row filter is attached to the table itself and evaluated for every query and every consumer, including BI tools and notebooks, based on the querying principal. Filtered views protect only those who query the view; anyone with table access bypasses them. Row filters and column masks centralise the policy on the securable object."
        },
        {
          "question": "What is the difference between a volume and an external location?",
          "answer": "A volume is a governed directory for non-tabular files inside a schema, accessed with READ VOLUME and WRITE VOLUME. An external location maps a cloud storage path with a storage credential and governs direct file access and external table creation. Volumes are the safer default for file sharing; external locations suit ingestion landing zones."
        },
        {
          "question": "How should ownership be assigned in production?",
          "answer": "To a group or service principal representing the owning team, never an individual. Owners can grant, revoke, alter, and drop the object regardless of privileges, so individual ownership creates both a security risk and a continuity problem when that person changes teams."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Does GRANT SELECT ON SCHEMA cover future tables?",
      "answer": "Yes. Privileges granted on a catalog or schema apply to current and future objects within it, which is convenient for gold reporting schemas but risky for raw schemas where new sensitive tables may land. Choose the grant level with future objects in mind."
    },
    {
      "question": "Can privileges be granted to all workspace users?",
      "answer": "The account users group represents everyone in the account, and granting to it is possible but rarely appropriate beyond BROWSE for discovery. Prefer named groups mapped from the identity provider so membership is reviewed centrally."
    },
    {
      "question": "How are grants audited over time?",
      "answer": "SHOW GRANTS gives current state per object or principal, and Unity Catalog audit logs record grant, revoke, and access events for historical review. Scheduled exports of grants into a governance table make quarterly access reviews practical."
    }
  ],
  "relatedSlugs": [
    "databricks",
    "delta-lake",
    "snowflake-governance-interview",
    "data-quality-testing",
    "aws-for-data-engineers"
  ],
  "relatedArticles": [
    "/articles/databricks-unity-catalog-iceberg-2026",
    "/articles/snowflake-horizon-context-governance"
  ]
},
{
  "slug": "snowflake-cortex-functions",
  "title": "Snowflake Cortex Functions Cheat Sheet",
  "shortDescription": "Snowflake Cortex AI SQL functions: COMPLETE, SUMMARIZE, TRANSLATE, SENTIMENT, EXTRACT_ANSWER, EMBED_TEXT, CLASSIFY_TEXT, and Cortex Search usage.",
  "category": "sql",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "Snowflake Cortex exposes large language models as **SQL functions** that run inside the Snowflake account, so text columns can be summarised, translated, classified, or embedded without exporting data to an external API. The functions fall into task-specific helpers — SUMMARIZE, TRANSLATE, SENTIMENT, EXTRACT_ANSWER, CLASSIFY_TEXT — and the general-purpose COMPLETE function, which takes a model name and a prompt. EMBED_TEXT produces vectors for semantic search, typically stored in a VECTOR column and queried with cosine similarity or a Cortex Search service.\n\nBecause these functions run per row, cost and latency scale with rows processed and tokens per row. The engineering discipline is therefore mostly about scope: filter to the rows that need the model, truncate inputs to the relevant text, prefer a task-specific function or smaller model when quality allows, and materialise results into a table instead of recomputing them in every dashboard query. Governance follows normal Snowflake RBAC and masking, and access to Cortex functions is controlled through account-level privileges that administrators can restrict by role.\n\n### Choosing the right function\n\nTask-specific functions constrain output shape, which makes them safer in pipelines: SENTIMENT returns a score, CLASSIFY_TEXT returns one of the supplied labels, EXTRACT_ANSWER returns a span from the supplied document. COMPLETE is the flexible option for generation and structured extraction with a prompt, and it is also where output parsing, prompt versioning, and evaluation become the pipeline owner responsibility. This sheet lists each function with syntax, then covers batching patterns, structured output handling, and the cost controls that keep a Cortex workload predictable.",
  "whenToUse": {
    "use": [
      "Summarising, translating, or classifying text columns already stored in Snowflake",
      "Extracting structured fields from documents with COMPLETE and a fixed prompt",
      "Generating embeddings for semantic search over support tickets or documents",
      "Sentiment scoring of reviews and feedback at warehouse scale",
      "Prototyping LLM features where data must not leave the Snowflake account"
    ],
    "avoid": [
      "Workloads needing a specific external frontier model not offered in Cortex",
      "Row-by-row generation over tens of millions of rows without a cost estimate first",
      "Real-time conversational latency requirements better served by a dedicated API",
      "Fine-tuning and model training workflows, which are separate Cortex capabilities"
    ]
  },
  "sections": [
    {
      "title": "Task-Specific Functions",
      "type": "table",
      "columns": [
        "Function",
        "Syntax",
        "Returns"
      ],
      "items": [
        [
          "SUMMARIZE",
          "SNOWFLAKE.CORTEX.SUMMARIZE(review_text)",
          "Short summary of the input text"
        ],
        [
          "TRANSLATE",
          "SNOWFLAKE.CORTEX.TRANSLATE(text, 'en', 'hi')",
          "Translated text between language codes"
        ],
        [
          "SENTIMENT",
          "SNOWFLAKE.CORTEX.SENTIMENT(review_text)",
          "Score from -1 (negative) to 1 (positive)"
        ],
        [
          "EXTRACT_ANSWER",
          "SNOWFLAKE.CORTEX.EXTRACT_ANSWER(doc, 'What is the renewal date?')",
          "Answer span extracted from the document"
        ],
        [
          "CLASSIFY_TEXT",
          "SNOWFLAKE.CORTEX.CLASSIFY_TEXT(ticket, ['billing', 'technical', 'account'])",
          "Best-matching label from the supplied list"
        ],
        [
          "EMBED_TEXT_768",
          "SNOWFLAKE.CORTEX.EMBED_TEXT_768('snowflake-arctic-embed-m', text)",
          "768-dimension embedding vector"
        ],
        [
          "COMPLETE",
          "SNOWFLAKE.CORTEX.COMPLETE('mistral-large2', prompt)",
          "Generated text from a named model"
        ]
      ]
    },
    {
      "title": "Batch Enrichment Pattern",
      "type": "code",
      "language": "sql",
      "code": "-- Enrich once, store the result, serve many queries\nCREATE TABLE gold.ticket_enrichment AS\nSELECT\n  ticket_id,\n  SNOWFLAKE.CORTEX.CLASSIFY_TEXT(\n    body, ['billing', 'technical', 'account', 'other']\n  ):label::STRING AS category,\n  SNOWFLAKE.CORTEX.SENTIMENT(body) AS sentiment_score,\n  SNOWFLAKE.CORTEX.SUMMARIZE(body) AS summary\nFROM silver.support_tickets\nWHERE created_at >= DATEADD(day, -7, CURRENT_DATE())\n  AND LENGTH(body) BETWEEN 50 AND 8000;\n\n-- Incremental runs process only un-enriched tickets\nINSERT INTO gold.ticket_enrichment\nSELECT t.ticket_id,\n       SNOWFLAKE.CORTEX.CLASSIFY_TEXT(\n         t.body, ['billing', 'technical', 'account', 'other']\n       ):label::STRING,\n       SNOWFLAKE.CORTEX.SENTIMENT(t.body),\n       SNOWFLAKE.CORTEX.SUMMARIZE(t.body)\nFROM silver.support_tickets t\nLEFT JOIN gold.ticket_enrichment e\n  ON t.ticket_id = e.ticket_id\nWHERE e.ticket_id IS NULL;"
    },
    {
      "title": "Structured Extraction with COMPLETE",
      "type": "code",
      "language": "sql",
      "code": "SELECT\n  invoice_id,\n  PARSE_JSON(\n    SNOWFLAKE.CORTEX.COMPLETE(\n      'mistral-large2',\n      'Extract vendor, total_amount and due_date as JSON only. '\n      || 'No prose. Document: ' || document_text\n    )\n  ) AS extracted\nFROM silver.invoices\nWHERE document_text IS NOT NULL;\n\n-- Validate before trusting extracted fields downstream\nSELECT invoice_id,\n       extracted:vendor::STRING       AS vendor,\n       TRY_TO_DECIMAL(extracted:total_amount::STRING, 12, 2) AS total_amount,\n       TRY_TO_DATE(extracted:due_date::STRING)               AS due_date\nFROM extracted_invoices\nWHERE extracted:vendor IS NOT NULL;"
    },
    {
      "title": "Embeddings & Similarity Search",
      "type": "code",
      "language": "sql",
      "code": "-- Store embeddings alongside the source text\nCREATE TABLE gold.doc_embeddings AS\nSELECT\n  doc_id,\n  title,\n  SNOWFLAKE.CORTEX.EMBED_TEXT_768(\n    'snowflake-arctic-embed-m', title || ' ' || body\n  ) AS embedding\nFROM silver.documents;\n\n-- Nearest documents to a query string\nSELECT doc_id, title,\n       VECTOR_COSINE_SIMILARITY(\n         embedding,\n         SNOWFLAKE.CORTEX.EMBED_TEXT_768(\n           'snowflake-arctic-embed-m', 'reset password policy')\n       ) AS similarity\nFROM gold.doc_embeddings\nORDER BY similarity DESC\nLIMIT 10;"
    },
    {
      "title": "Cost & Quality Controls",
      "type": "tips",
      "items": [
        "Materialise Cortex results into tables on a schedule; calling COMPLETE inside a dashboard query pays the token cost on every refresh",
        "Filter and truncate before the function call: only rows that need the model, and only the relevant text span, should reach it",
        "Prefer task-specific functions and smaller models for classification and sentiment; reserve large models for extraction quality that measurably needs them",
        "Version prompts in code review like any transformation logic, and keep a labelled sample set to regression-test prompt or model changes",
        "Validate structured output with TRY_TO_DECIMAL, TRY_TO_DATE, and null checks; model output is untrusted input to downstream tables",
        "Restrict Cortex function access by role and monitor usage through Snowflake cost views so an ad-hoc query cannot create a surprise bill"
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "How do Cortex functions differ from calling an external LLM API?",
          "answer": "Cortex functions run models inside the Snowflake account and are invoked from SQL, so data stays under existing RBAC, masking, and network controls, with billing through Snowflake credits. External APIs offer wider model choice but require exporting data, managing keys and retries in application code, and separate governance. For regulated data already in Snowflake, residency usually decides."
        },
        {
          "question": "COMPLETE versus CLASSIFY_TEXT for ticket routing?",
          "answer": "CLASSIFY_TEXT constrains output to the supplied label list, which makes routing deterministic and easy to validate. COMPLETE with a prompt can also return a label but may produce extra prose, new labels, or inconsistent casing that downstream code must parse defensively. Use the task-specific function when the task matches one."
        },
        {
          "question": "What drives Cortex cost in a batch job?",
          "answer": "Rows processed multiplied by input and output tokens per row, at the rate of the chosen model. Long documents, verbose prompts repeated per row, and large models all multiply cost. Filtering rows, truncating inputs, choosing smaller models, and materialising results are the effective controls."
        },
        {
          "question": "How are embeddings used for search in Snowflake?",
          "answer": "EMBED_TEXT converts text to a fixed-dimension vector stored in a VECTOR column. Queries embed the search string with the same model and rank rows by VECTOR_COSINE_SIMILARITY, or a Cortex Search service manages indexing and hybrid retrieval over a table. The embedding model must match between indexing and querying."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Which models can COMPLETE call?",
      "answer": "Cortex offers a catalogue of hosted open and partner models, including Mistral, Llama, and Snowflake Arctic variants, with availability varying by region and account. Check the current model list in Snowflake documentation before designing around a specific model name, and pin the model in code so behaviour does not shift silently."
    },
    {
      "question": "Can Cortex functions be used in dbt models?",
      "answer": "Yes, they are ordinary SQL functions, so a dbt model can select Cortex expressions and materialise the result as a table. Incremental models should process only new rows, since re-running the function over the full history repeats the token cost on every build."
    },
    {
      "question": "Are Cortex outputs deterministic?",
      "answer": "Task-specific functions are comparatively stable, while COMPLETE generation can vary between calls depending on model settings. Pipelines that need reproducibility should materialise outputs once, record the model and prompt version, and treat regeneration as a deliberate backfill."
    }
  ],
  "relatedSlugs": [
    "snowflake-cortex-ai-interview",
    "snowflake-sql",
    "snowflake-cost-optimization-interview",
    "snowflake-governance-interview",
    "dbt-commands"
  ],
  "relatedArticles": [
    "/articles/snowflake-cortex-ai-complete-guide-2026",
    "/articles/snowflake-cortex-cost-comparison",
    "/articles/build-rag-snowflake-cortex-search-guide"
  ]
},
{
  "slug": "dbt-macros",
  "title": "dbt Macros Cheat Sheet",
  "shortDescription": "dbt Jinja macros for data engineers: reusable SQL fragments, generate_series and surrogate keys, dispatch, adapter differences, and testing macros.",
  "category": "orchestration",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "A dbt macro is a Jinja function that generates SQL. Macros exist for the patterns that repeat across models: surrogate key generation, safe division, date spines, pivot column lists, cents-to-dollars conversion, and the union of identically shaped source tables. Written well, a macro captures a business rule once, with a name that documents intent; written poorly, it becomes an unreadable template that only its author can debug, generating SQL nobody can predict from reading the model.\n\nThe dividing line is whether the macro hides **mechanics** or hides **meaning**. Hiding mechanics — how a surrogate key is hashed on this adapter, how a date spine is generated — is exactly right, because models should not repeat warehouse-specific plumbing. Hiding meaning — which rows count as revenue, which statuses are excluded — makes models lie by omission, because the compiled SQL no longer matches what a reader of the model expects. Keep business filters visible in models; push repetition and adapter differences into macros.\n\n### Jinja essentials for dbt\n\nMacros use Jinja expressions in double braces, statements in brace-percent blocks, and whitespace control with minus signs. dbt adds context variables such as ref, source, config, var, and adapter, plus the execute flag that distinguishes parsing from running, which matters for macros that query the warehouse at compile time. Packages such as dbt_utils provide battle-tested macros — surrogate_key, date_spine, pivot, union_relations — and checking dbt_utils before writing a custom macro is a reliable habit. This sheet covers macro definition, the highest-value patterns, dispatch for multi-adapter projects, and how to test macro output.",
  "whenToUse": {
    "use": [
      "Removing repeated SQL fragments across models, such as surrogate keys and safe division",
      "Generating column lists for pivots or unions that change with source data",
      "Abstracting adapter differences when a project targets more than one warehouse",
      "Encoding mechanical rules once, such as cents conversion or timezone handling",
      "Building date spines and other generated reference data inside dbt"
    ],
    "avoid": [
      "Hiding business logic that reviewers need to see in the model itself",
      "One-off SQL used in a single model, where a CTE is clearer",
      "Heavy procedural logic that belongs in Python or an orchestration step",
      "Reimplementing macros that dbt_utils or dbt_expectations already provide and test"
    ]
  },
  "sections": [
    {
      "title": "Macro Anatomy",
      "type": "code",
      "language": "jinja",
      "code": "{# macros/cents_to_dollars.sql #}\n{% macro cents_to_dollars(column_name, scale=2) %}\n    ({{ column_name }} / 100)::numeric(16, {{ scale }})\n{% endmacro %}\n\n{# Usage inside a model #}\nselect\n    order_id,\n    {{ cents_to_dollars('amount_cents') }} as amount_usd,\n    {{ cents_to_dollars('tax_cents', scale=4) }} as tax_usd\nfrom {{ ref('stg_orders') }}\n\n{# Whitespace control: {%- trims before, -%} trims after #}\n{%- if execute %}\n    -- only rendered when dbt is running, not parsing\n{%- endif %}"
    },
    {
      "title": "High-Value Macro Patterns",
      "type": "table",
      "columns": [
        "Pattern",
        "Example",
        "Notes"
      ],
      "items": [
        [
          "Surrogate key",
          "{{ dbt_utils.generate_surrogate_key(['order_id', 'line_no']) }}",
          "Stable hash key across adapters"
        ],
        [
          "Date spine",
          "{{ dbt_utils.date_spine('day', \"'2026-01-01'\", \"'2027-01-01'\") }}",
          "Calendar table without a source system"
        ],
        [
          "Safe division",
          "{{ safe_divide(\"revenue\", \"orders\") }}",
          "Custom macro returning null on zero denominator"
        ],
        [
          "Pivot columns",
          "{{ dbt_utils.pivot('status', dbt_utils.get_column_values(ref('orders'), 'status')) }}",
          "Column list derived from data at compile time"
        ],
        [
          "Union relations",
          "{{ dbt_utils.union_relations([ref('orders_us'), ref('orders_eu')]) }}",
          "Aligns columns by name, fills missing with null"
        ],
        [
          "Star except",
          "{{ dbt_utils.star(from=ref('stg_users'), except=['password_hash']) }}",
          "All columns except sensitive ones"
        ],
        [
          "Group by ordinal",
          "{{ dbt_utils.group_by(n=3) }}",
          "group by 1, 2, 3 without repeating expressions"
        ]
      ]
    },
    {
      "title": "Compile-Time Queries & execute Guard",
      "type": "code",
      "language": "jinja",
      "code": "{% macro get_active_currencies() %}\n    {% set query %}\n        select distinct currency_code\n        from {{ ref('stg_payments') }}\n        where is_active\n    {% endset %}\n\n    {% if execute %}\n        {% set results = run_query(query) %}\n        {% set currencies = results.columns[0].values() %}\n    {% else %}\n        {% set currencies = [] %}\n    {% endif %}\n\n    {{ return(currencies) }}\n{% endmacro %}\n\n{# The execute guard prevents warehouse queries during\n   parsing, when refs may not exist yet and docs or\n   lineage commands should stay fast and offline. #}"
    },
    {
      "title": "Dispatch: One Macro, Many Adapters",
      "type": "code",
      "language": "jinja",
      "code": "{% macro dateadd(datepart, interval, from_date) %}\n    {{ return(adapter.dispatch('dateadd', 'my_project')\n        (datepart, interval, from_date)) }}\n{% endmacro %}\n\n{% macro snowflake__dateadd(datepart, interval, from_date) %}\n    dateadd({{ datepart }}, {{ interval }}, {{ from_date }})\n{% endmacro %}\n\n{% macro bigquery__dateadd(datepart, interval, from_date) %}\n    date_add({{ from_date }}, interval {{ interval }} {{ datepart }})\n{% endmacro %}\n\n{% macro default__dateadd(datepart, interval, from_date) %}\n    {{ from_date }} + interval '{{ interval }} {{ datepart }}'\n{% endmacro %}"
    },
    {
      "title": "Macro Hygiene Tips",
      "type": "tips",
      "items": [
        "Name macros as verbs or clear nouns — safe_divide, cents_to_dollars — and document arguments in a schema YAML file so docs stay useful",
        "Check dbt_utils first: surrogate keys, date spines, pivots, and union helpers are already written and tested across adapters",
        "Use dbt compile and read target/compiled output when a macro misbehaves; debugging generated SQL beats staring at Jinja",
        "Guard compile-time queries with the execute flag so parsing, docs generation, and CI linting do not hit the warehouse",
        "Keep business filters in models and mechanics in macros; a macro that silently excludes cancelled orders will eventually exclude them somewhere wrong",
        "Prefer explicit column lists over star in production models, using star with except only where schema drift is expected and monitored"
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Macro versus model versus ephemeral CTE: how is the choice made?",
          "answer": "A model materialises data other models ref. An ephemeral model inlines as a CTE and suits shared intermediate logic with a fixed shape. A macro generates SQL text and suits parameterised fragments — different columns, adapters, or column lists per call site. If the variation is in values, a model fits; if the variation is in SQL structure, a macro fits."
        },
        {
          "question": "What does the execute flag protect against?",
          "answer": "During parsing, dbt builds the DAG without running models, and refs may point at relations that do not exist yet. Macros that call run_query unguarded fail or slow down parse, docs, and lineage commands. The execute guard returns a safe default while parsing and only queries the warehouse during actual runs."
        },
        {
          "question": "How does adapter dispatch work?",
          "answer": "adapter.dispatch looks for a macro named with the current adapter prefix, such as snowflake__dateadd, then falls back to default__dateadd. It lets one public macro name hide warehouse syntax differences, which is how dbt cross-database macros and dbt_utils stay portable."
        },
        {
          "question": "How are macros tested?",
          "answer": "Compile representative models and assert on the generated SQL, run unit tests with mocked inputs for models using the macro, and add data tests on outputs for value-level rules such as safe division returning null. dbt_utils macros arrive with their own test coverage, another reason to prefer them over hand-rolled versions."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Where do macro files live in a dbt project?",
      "answer": "In the macros directory by default, organised into subfolders by theme as the count grows. Macros from installed packages live under dbt_packages and are called with their package namespace, for example dbt_utils.generate_surrogate_key."
    },
    {
      "question": "Can a macro return a value instead of SQL text?",
      "answer": "Yes. The return function hands a Jinja value such as a list or string back to the caller, which is how macros that fetch column values or configuration work. Without return, the macro output is the rendered text."
    },
    {
      "question": "Why does compiled SQL have excessive blank lines?",
      "answer": "Jinja statements leave surrounding whitespace in the output. Whitespace control markers, {%- and -%}, trim it. The blank lines are harmless to the warehouse but make compiled SQL harder to read during debugging, so tidy macros use the markers consistently."
    }
  ],
  "relatedSlugs": [
    "dbt-commands",
    "dbt-best-practices",
    "dbt-interview-questions",
    "snowflake-sql",
    "data-quality-testing"
  ],
  "relatedArticles": [
    "/articles/dbt-projects-snowflake-structure",
    "/articles/optimizing-dbt-models-modern-warehouses"
  ]
},
{
  "slug": "dbt-tests",
  "title": "dbt Tests Cheat Sheet",
  "shortDescription": "dbt data tests: generic tests, singular tests, relationships and accepted values, severity and store_failures, unit tests, and dbt_expectations.",
  "category": "orchestration",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "dbt tests are assertions about data, expressed as SQL that returns failing rows: a test passes when its query returns zero rows. The four built-in generic tests — unique, not_null, accepted_values, and relationships — cover the majority of column-level contracts, and they are declared in schema YAML next to the model they protect. Singular tests are one-off SQL files for business rules that span columns or tables, such as revenue never being negative or order totals matching line-item sums.\n\nThe craft is in placement and severity. Tests on sources catch upstream breakage at the boundary, tests on staging models verify cleaning logic, and tests on marts protect the numbers consumers actually read. Severity warn versus error decides whether a failure blocks downstream models or merely reports, and store_failures persists the offending rows for debugging instead of leaving only a count. Unit tests, added in recent dbt versions, verify transformation logic against mocked inputs before any warehouse data exists, which catches join and case-expression bugs that data tests only find after a bad build.\n\n### What good coverage looks like\n\nEvery primary key gets unique and not_null. Every foreign key gets relationships. Every status or type column gets accepted_values. Freshness checks guard sources that should update on a schedule. Beyond that, tests should encode the specific ways the business has been burned before — the duplicate feed, the negative refund, the currency that arrived in cents — rather than chasing a coverage percentage. This sheet covers declaration syntax, configuration, custom generic tests, and the dbt_expectations package for statistical checks.",
  "whenToUse": {
    "use": [
      "Declaring column contracts on keys, statuses, and foreign keys in schema YAML",
      "Catching upstream source breakage with source tests and freshness checks",
      "Encoding business rules as singular tests across models",
      "Unit testing transformation logic with mocked inputs before deployment",
      "Tuning severity and failure storage so tests block the right things"
    ],
    "avoid": [
      "Full data-quality platforms with anomaly detection beyond dbt test scope",
      "Row-level validation inside ingestion code before data reaches the warehouse",
      "Performance testing of model queries, which needs warehouse profiling instead",
      "Replacing contracts and constraints where the warehouse enforces them natively"
    ]
  },
  "sections": [
    {
      "title": "Built-In Generic Tests",
      "type": "code",
      "language": "yaml",
      "code": "models:\n  - name: fct_orders\n    description: One row per completed order\n    columns:\n      - name: order_id\n        tests:\n          - unique\n          - not_null\n      - name: customer_id\n        tests:\n          - not_null\n          - relationships:\n              to: ref('dim_customers')\n              field: customer_id\n      - name: status\n        tests:\n          - accepted_values:\n              values: ['placed', 'shipped', 'delivered', 'cancelled']\n      - name: amount_usd\n        tests:\n          - dbt_utils.accepted_range:\n              min_value: 0\n              inclusive: true"
    },
    {
      "title": "Test Configuration",
      "type": "table",
      "columns": [
        "Option",
        "Example",
        "Effect"
      ],
      "items": [
        [
          "severity",
          "severity: warn",
          "Failure reports but does not block downstream models"
        ],
        [
          "store_failures",
          "store_failures: true",
          "Persists failing rows to a table for debugging"
        ],
        [
          "where",
          "where: \"status != 'cancelled'\"",
          "Restricts the test to a subset of rows"
        ],
        [
          "limit",
          "limit: 100",
          "Caps stored failure rows on very broken data"
        ],
        [
          "error_if",
          "error_if: \"> 100\"",
          "Fail only when failing rows exceed a threshold"
        ],
        [
          "warn_if",
          "warn_if: \"> 0\"",
          "Warn on any failure, error past the error threshold"
        ],
        [
          "tags",
          "tags: ['critical']",
          "Select test subsets in CI with --select tag:critical"
        ]
      ]
    },
    {
      "title": "Singular Tests & Source Freshness",
      "type": "code",
      "language": "sql",
      "code": "-- tests/assert_order_totals_match_lines.sql\n-- Singular test: passes when zero rows return\nselect\n    o.order_id,\n    o.total_amount,\n    sum(l.line_amount) as lines_total\nfrom {{ ref('fct_orders') }} o\njoin {{ ref('fct_order_lines') }} l\n  on o.order_id = l.order_id\ngroup by o.order_id, o.total_amount\nhaving abs(o.total_amount - sum(l.line_amount)) > 0.01"
    },
    {
      "title": "Source Freshness Declaration",
      "type": "code",
      "language": "yaml",
      "code": "sources:\n  - name: raw_orders\n    database: raw\n    schema: ecommerce\n    freshness:\n      warn_after: {count: 12, period: hour}\n      error_after: {count: 24, period: hour}\n    loaded_at_field: _loaded_at\n    tables:\n      - name: orders\n        columns:\n          - name: order_id\n            tests: [unique, not_null]"
    },
    {
      "title": "Unit Tests with Mocked Inputs",
      "type": "code",
      "language": "yaml",
      "code": "unit_tests:\n  - name: test_refund_netting\n    model: fct_orders\n    given:\n      - input: ref('stg_orders')\n        rows:\n          - {order_id: 1, amount: 100, refund_amount: 30}\n          - {order_id: 2, amount: 50, refund_amount: 0}\n    expect:\n      rows:\n        - {order_id: 1, net_amount: 70}\n        - {order_id: 2, net_amount: 50}"
    },
    {
      "title": "Testing Strategy Tips",
      "type": "tips",
      "items": [
        "Test at the boundary first: source tests and freshness catch upstream breakage before it contaminates every downstream model",
        "unique plus not_null on every primary key, relationships on every foreign key, accepted_values on every status column — this baseline catches most real incidents",
        "Use severity warn for known-noisy checks so the suite stays trusted; a suite that always fails gets ignored entirely",
        "Enable store_failures on critical tests so debugging starts from the offending rows, not a row count",
        "Run dbt build in CI so models and their tests execute together in DAG order, and use state selection to test only changed models and their children",
        "Add dbt_expectations for statistical checks such as row-count ranges and column value distributions when exact rules are too brittle"
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Generic versus singular tests: when does each apply?",
          "answer": "Generic tests are parameterised and reusable, declared in YAML against columns or models — unique, relationships, accepted_values, and custom generics. Singular tests are standalone SQL files for one specific assertion, usually spanning tables or encoding a business rule. Reuse and declaration point to generic; one-off logic points to singular."
        },
        {
          "question": "How does a dbt test decide pass or fail?",
          "answer": "The test query returns failing rows. Zero rows means pass; any rows mean failure, subject to warn_if and error_if thresholds. Generic tests compile to such queries automatically, and singular tests are written directly in that shape, which is why singular test SQL selects the offending records rather than a boolean."
        },
        {
          "question": "Unit tests versus data tests in dbt?",
          "answer": "Unit tests mock model inputs and assert exact output rows, verifying transformation logic without warehouse data — ideal for joins, case logic, and refund netting. Data tests assert properties of real built data, catching upstream and volume problems unit tests cannot see. Mature projects use both: unit tests in development, data tests in every build."
        },
        {
          "question": "What happens to downstream models when a test fails?",
          "answer": "Under dbt build, a failed test with error severity blocks downstream models that depend on the tested node, preventing bad data from propagating. Warn severity reports without blocking. Running dbt test separately after dbt run loses that protection, which is why build is the recommended CI and production command."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "How are custom generic tests defined?",
      "answer": "As a macro in the macros directory using the test block syntax, taking the model and column name as arguments and returning failing rows. Once defined, the test is declared in YAML like a built-in, with its own arguments and configuration."
    },
    {
      "question": "Do dbt tests slow down production builds significantly?",
      "answer": "Each test is a warehouse query, so hundreds of tests add real cost, mostly small scans. Source and key tests are cheap relative to model builds. Selecting tests by tag or state, and avoiding full-table tests on huge marts where a sampled or incremental check suffices, keeps the cost proportionate."
    },
    {
      "question": "Where do stored test failures go?",
      "answer": "With store_failures enabled, dbt writes failing rows to tables in a test-failures schema in the target database, named after the test. They persist for debugging until the next run overwrites them, and the schema can be configured per project."
    }
  ],
  "relatedSlugs": [
    "dbt-commands",
    "dbt-best-practices",
    "data-quality-testing",
    "dbt-interview-questions",
    "airflow-essentials"
  ],
  "relatedArticles": [
    "/articles/dbt-tests-pass-bad-data",
    "/articles/dbt-unit-testing-complete-guide",
    "/articles/sodacl-data-quality-checks-snowflake-dbt"
  ]
},
{
  "slug": "airflow-operators",
  "title": "Apache Airflow Operators Cheat Sheet",
  "shortDescription": "Airflow operators and TaskFlow: PythonOperator, BashOperator, SQL and transfer operators, sensors, deferrable mode, retries, and XCom patterns.",
  "category": "orchestration",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "An Airflow operator is the unit of work in a DAG: a template for a task such as running a Python callable, executing SQL, waiting for a file, or submitting a Spark job. Modern Airflow development splits into two styles — classic operators instantiated with task ids and dependencies, and the **TaskFlow API**, where decorated Python functions become tasks and return values flow between them as XComs automatically. Providers extend the catalogue with operators for Snowflake, BigQuery, dbt, Kubernetes, cloud storage transfers, and hundreds of other systems.\n\nChoosing the right operator is mostly about where work should execute. Heavy compute belongs in the warehouse, Spark, or a Kubernetes pod, with Airflow submitting and monitoring rather than crunching data in the worker. Sensors wait for external conditions, and the deferrable variants release the worker slot while waiting, which matters when many DAGs wait on files or partitions. Retries, timeouts, and trigger rules are task-level settings that decide how failures propagate, and they deserve deliberate values rather than defaults copied from a tutorial.\n\n### Idempotency above all\n\nEvery operator in this sheet assumes tasks are idempotent: re-running a task for the same data interval produces the same result without duplicating data. Parameterising by logical date, writing to partition-scoped locations, and using merge or overwrite semantics in SQL are what make retries and backfills safe. The patterns below cover the core operators, sensors, TaskFlow, and the argument templating that connects tasks to their data interval.",
  "whenToUse": {
    "use": [
      "Choosing between Python, Bash, SQL, and provider operators for a pipeline step",
      "Waiting efficiently on files, partitions, or external DAGs with sensors",
      "Passing small values between tasks with XCom or TaskFlow return values",
      "Setting retries, timeouts, and trigger rules for failure handling",
      "Templating task arguments with logical date and data interval variables"
    ],
    "avoid": [
      "DAG scheduling concepts and cron syntax, covered by the Airflow essentials sheet",
      "Heavy data processing inside PythonOperator instead of the warehouse or Spark",
      "Passing large datasets through XCom, which is stored in the metadata database",
      "Custom operator development beyond subclassing basics for niche systems"
    ]
  },
  "sections": [
    {
      "title": "Core Operators at a Glance",
      "type": "table",
      "columns": [
        "Operator",
        "Runs",
        "Typical Use"
      ],
      "items": [
        [
          "PythonOperator",
          "A Python callable on the worker",
          "Glue logic, API calls, small transforms"
        ],
        [
          "BashOperator",
          "A shell command",
          "CLI tools such as dbt, aws, or custom scripts"
        ],
        [
          "SQLExecuteQueryOperator",
          "SQL against a connection",
          "Warehouse DDL, merges, stored procedures"
        ],
        [
          "KubernetesPodOperator",
          "A container image as a pod",
          "Isolated dependencies, heavy Python jobs"
        ],
        [
          "SparkSubmitOperator",
          "A Spark application",
          "Batch jobs on EMR, Dataproc, or on-prem Spark"
        ],
        [
          "EmptyOperator",
          "Nothing",
          "Join points and readable DAG structure"
        ],
        [
          "BranchPythonOperator",
          "A callable returning task ids",
          "Conditional paths based on a check"
        ],
        [
          "TriggerDagRunOperator",
          "Another DAG run",
          "Cross-DAG orchestration without sensors"
        ]
      ]
    },
    {
      "title": "TaskFlow API Pattern",
      "type": "code",
      "language": "python",
      "code": "from airflow.decorators import dag, task\nfrom pendulum import datetime\n\n@dag(schedule=\"@daily\", start_date=datetime(2026, 1, 1),\n     catchup=False, tags=[\"sales\"])\ndef daily_sales():\n    @task\n    def extract(ds=None):\n        # ds is the logical date string, e.g. 2026-12-18\n        return {\"rows\": 1200, \"partition\": ds}\n\n    @task\n    def load(stats: dict):\n        print(f\"Loading {stats['rows']} rows for {stats['partition']}\")\n\n    load(extract())\n\ndaily_sales()"
    },
    {
      "title": "Sensors: Waiting Without Wasting Workers",
      "type": "table",
      "columns": [
        "Sensor",
        "Waits For",
        "Notes"
      ],
      "items": [
        [
          "FileSensor",
          "A file at a path",
          "Use deferrable mode for long waits"
        ],
        [
          "S3KeySensor",
          "An object key in S3",
          "Wildcard keys supported; check existence only"
        ],
        [
          "ExternalTaskSensor",
          "A task in another DAG",
          "Align logical dates carefully across schedules"
        ],
        [
          "SqlSensor",
          "A query returning a truthy value",
          "Poll interval controls warehouse load"
        ],
        [
          "TimeSensor / DateTimeSensor",
          "A clock time",
          "Release downstream work at a fixed hour"
        ],
        [
          "Poke vs reschedule",
          "mode argument on sensors",
          "Reschedule frees the worker slot between checks"
        ]
      ]
    },
    {
      "title": "Retries, Timeouts & Trigger Rules",
      "type": "code",
      "language": "python",
      "code": "from datetime import timedelta\nfrom airflow.operators.python import PythonOperator\nfrom airflow.utils.trigger_rule import TriggerRule\n\nload = PythonOperator(\n    task_id=\"load_partition\",\n    python_callable=load_partition,\n    retries=3,\n    retry_delay=timedelta(minutes=5),\n    retry_exponential_backoff=True,\n    execution_timeout=timedelta(hours=2),\n    # sla= was removed in Airflow 3 - use deadline alerts / freshness checks instead\n)\n\ncleanup = PythonOperator(\n    task_id=\"cleanup_staging\",\n    python_callable=cleanup,\n    trigger_rule=TriggerRule.ALL_DONE,  # run even if load failed\n)\n\nload >> cleanup"
    },
    {
      "title": "Templating & XCom Rules",
      "type": "tips",
      "items": [
        "Template fields accept Jinja such as {{ ds }}, {{ data_interval_start }}, and {{ dag_run.conf }}; check operator documentation for which arguments are templated",
        "XCom values live in the metadata database: pass ids, counts, and paths, never DataFrames or file contents",
        "TaskFlow return values become XComs automatically, and type hints help Airflow wire dependencies without explicit bitshift operators",
        "Make every task idempotent for its data interval: partition-scoped writes, merges, or delete-then-insert keyed by logical date",
        "Prefer deferrable sensors and operators so waiting tasks release worker slots to runnable work",
        "Set execution_timeout on tasks that call external systems; a hung API call otherwise occupies a worker indefinitely"
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "PythonOperator versus KubernetesPodOperator for a heavy transform?",
          "answer": "PythonOperator runs on the Airflow worker, sharing its resources and installed packages, which suits light glue code. KubernetesPodOperator runs an isolated container with its own image, CPU, and memory requests, suiting heavy or dependency-conflicting jobs. For warehouse-scale transforms, neither should crunch data: submit SQL or Spark and let Airflow monitor."
        },
        {
          "question": "What problem do deferrable operators solve?",
          "answer": "Classic sensors occupy a worker slot while polling, so hundreds of waiting tasks can starve runnable work. Deferrable operators suspend the task and hand waiting to the triggerer process, freeing the worker; the task resumes when the condition fires. The trade-off is needing triggerer capacity and provider support for deferrable variants."
        },
        {
          "question": "How should data pass between tasks?",
          "answer": "Small metadata — row counts, file paths, partition dates — through XCom or TaskFlow return values. Actual datasets move through storage: the upstream task writes to S3, GCS, or a warehouse table and passes the location. XCom is stored in the metadata database and serialising large payloads through it degrades the whole deployment."
        },
        {
          "question": "Why does idempotency matter more than retry count?",
          "answer": "Retries, backfills, and manual reruns all re-execute tasks. If a task appends without partition scoping, every retry duplicates data, and no retry policy fixes that. Idempotent tasks keyed by logical date make failure recovery a rerun instead of a data-repair project."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Are classic operators deprecated in favour of TaskFlow?",
      "answer": "No. TaskFlow is the recommended style for Python-centric DAGs, while classic operators remain essential for provider integrations such as SQL execution, Spark submission, and transfers. Most production DAGs mix both, using TaskFlow for glue logic and provider operators for system work."
    },
    {
      "question": "How are provider operators installed?",
      "answer": "Through provider packages such as apache-airflow-providers-snowflake or apache-airflow-providers-amazon, pinned alongside the Airflow version. Connections for those providers are configured in the Airflow UI, environment variables, or a secrets backend, never hard-coded in DAG files."
    },
    {
      "question": "What is the difference between schedule interval and logical date?",
      "answer": "The logical date (ds) identifies the data interval a run processes, which for a daily DAG is typically the day before the run actually executes. Tasks should parameterise by logical date or data_interval_start and end, not by wall-clock now, so backfills process the correct partitions."
    }
  ],
  "relatedSlugs": [
    "airflow-essentials",
    "airflow-best-practices",
    "airflow-interview-questions",
    "dbt-commands",
    "python-api-ingestion"
  ],
  "relatedArticles": [
    "/articles/airflow-vs-prefect",
    "/articles/snowflake-dbt-projects-airflow-orchestration",
    "/articles/dynamic-airflow-dags-snowflake-metadata"
  ]
},
{
  "slug": "kafka-commands",
  "title": "Kafka CLI Commands Cheat Sheet",
  "shortDescription": "Apache Kafka command-line reference: topics, consumer groups, offsets and lag, producing and consuming for debugging, ACLs, and config changes.",
  "category": "architecture",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "Kafka operations at the command line revolve around four objects: **topics** and their partitions, **consumer groups** and their committed offsets, **broker and topic configuration**, and **ACLs**. The kafka-topics, kafka-consumer-groups, and kafka-configs tools cover most incident work: checking whether a topic exists with the expected partitions, finding which consumer group is lagging and by how much, resetting offsets to replay data, and raising retention before a backlog expires.\n\nThe console producer and consumer are debugging instruments, not pipeline components. They answer the questions that matter during an incident: are messages actually landing in the topic, what does the payload look like, which partition holds a given key, and what timestamp do records carry. Used with a consumer group id they also reveal committed offset behaviour; used without one they read from the latest or earliest offset without disturbing production groups.\n\n### Safety rules for production clusters\n\nOffset resets require the consumer group to be inactive, and they change what downstream systems will reprocess, so they are planned operations with a known replay window. Topic deletion and retention decreases are similarly destructive and often disabled or restricted on managed services. On Confluent Cloud, MSK, and similar platforms some CLI operations are replaced by provider APIs, but the concepts — partitions, lag, offsets, retention — transfer directly. This sheet gives the open-source CLI forms with the flags used in practice, assuming a bootstrap server and a client config file for authentication.",
  "whenToUse": {
    "use": [
      "Inspecting topics, partitions, replication, and configuration during incidents",
      "Measuring consumer group lag and identifying the lagging partitions",
      "Resetting offsets to replay a bounded window after a consumer bug fix",
      "Producing and consuming test messages to verify a pipeline end to end",
      "Checking or granting ACLs for producers and consumers"
    ],
    "avoid": [
      "Kafka architecture and streaming design, covered by the Kafka overview sheet",
      "Building production producers or consumers, which belong in application code",
      "Schema Registry operations, which have their own API and tooling",
      "Broker cluster administration such as partition reassignment planning at scale"
    ]
  },
  "sections": [
    {
      "title": "Topic Management",
      "type": "code",
      "language": "bash",
      "code": "# List and describe topics\nkafka-topics.sh --bootstrap-server broker:9092 --list\nkafka-topics.sh --bootstrap-server broker:9092 \\\n  --describe --topic orders\n\n# Create with explicit partitions and replication\nkafka-topics.sh --bootstrap-server broker:9092 \\\n  --create --topic orders \\\n  --partitions 12 --replication-factor 3 \\\n  --config retention.ms=604800000 \\\n  --config cleanup.policy=delete\n\n# Add partitions (never decreases; affects key ordering)\nkafka-topics.sh --bootstrap-server broker:9092 \\\n  --alter --topic orders --partitions 24\n\n# Under-replicated partitions across the cluster\nkafka-topics.sh --bootstrap-server broker:9092 \\\n  --describe --under-replicated-partitions"
    },
    {
      "title": "Consumer Groups & Lag",
      "type": "code",
      "language": "bash",
      "code": "# All groups, then one group in detail\nkafka-consumer-groups.sh --bootstrap-server broker:9092 --list\nkafka-consumer-groups.sh --bootstrap-server broker:9092 \\\n  --describe --group order-processor\n\n# Output columns: TOPIC PARTITION CURRENT-OFFSET\n# LOG-END-OFFSET LAG CONSUMER-ID HOST CLIENT-ID\n\n# Members and their assignments\nkafka-consumer-groups.sh --bootstrap-server broker:9092 \\\n  --describe --group order-processor --members --verbose\n\n# Delete a stale group (must be inactive)\nkafka-consumer-groups.sh --bootstrap-server broker:9092 \\\n  --delete --group old-experiment"
    },
    {
      "title": "Offset Resets for Replay",
      "type": "table",
      "columns": [
        "Goal",
        "Flag",
        "Notes"
      ],
      "items": [
        [
          "Replay everything retained",
          "--to-earliest",
          "Group must be inactive; dry-run first"
        ],
        [
          "Skip backlog to latest",
          "--to-latest",
          "Drops unprocessed messages for the group"
        ],
        [
          "Replay from a timestamp",
          "--to-datetime 2026-12-18T00:00:00.000",
          "Offsets resolved per partition by time"
        ],
        [
          "Shift by N messages",
          "--shift-by -10000",
          "Negative replays, positive skips"
        ],
        [
          "Specific offset",
          "--to-offset 482910",
          "Applies per partition; use with --topic topic:partition"
        ],
        [
          "Preview only",
          "--dry-run",
          "Shows planned offsets without applying"
        ],
        [
          "Apply",
          "--execute",
          "Required to actually change offsets"
        ]
      ]
    },
    {
      "title": "Console Producer & Consumer",
      "type": "code",
      "language": "bash",
      "code": "# Produce keyed test messages (key:value per line)\nkafka-console-producer.sh --bootstrap-server broker:9092 \\\n  --topic orders \\\n  --property parse.key=true --property key.separator=:\n\n# Read from the beginning with keys and timestamps\nkafka-console-consumer.sh --bootstrap-server broker:9092 \\\n  --topic orders --from-beginning \\\n  --property print.key=true \\\n  --property print.timestamp=true \\\n  --max-messages 20\n\n# Read one partition only, bounded by offset range\nkafka-console-consumer.sh --bootstrap-server broker:9092 \\\n  --topic orders --partition 3 --offset 1000 \\\n  --max-messages 50"
    },
    {
      "title": "Config & ACL Commands",
      "type": "code",
      "language": "bash",
      "code": "# Show topic config overrides\nkafka-configs.sh --bootstrap-server broker:9092 \\\n  --entity-type topics --entity-name orders --describe\n\n# Raise retention to 14 days before a backlog expires\nkafka-configs.sh --bootstrap-server broker:9092 \\\n  --entity-type topics --entity-name orders \\\n  --alter --add-config retention.ms=1209600000\n\n# Grant a service account produce access\nkafka-acls.sh --bootstrap-server broker:9092 \\\n  --add --allow-principal User:svc-orders \\\n  --operation Write --topic orders\n\n# List ACLs for a topic\nkafka-acls.sh --bootstrap-server broker:9092 \\\n  --list --topic orders"
    },
    {
      "title": "Operational Tips",
      "type": "tips",
      "items": [
        "Always dry-run offset resets and confirm the group is inactive; resetting a running group fails or races its commits",
        "Lag in messages is not lag in time: combine lag with produce rate, or use timestamp-based monitoring, before paging anyone",
        "Increasing partitions changes key-to-partition mapping for new messages, breaking per-key ordering assumptions downstream",
        "Retention is time and size based; a stalled consumer loses data when retention expires, so raise retention first during long incidents",
        "Console consumers without a group id do not commit offsets, making them safe for inspection; with a group id they affect that group position",
        "Keep a client config file for SASL and TLS settings and pass it with --command-config instead of embedding credentials in shell history"
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "How is consumer lag diagnosed from the CLI?",
          "answer": "kafka-consumer-groups --describe shows current offset, log-end offset, and lag per partition. Lag concentrated on few partitions suggests key skew or a slow partition handler; uniform lag suggests the group is simply under-provisioned or downstream is slow. Checking member assignments confirms whether consumers are balanced across partitions."
        },
        {
          "question": "What must be true before resetting offsets?",
          "answer": "The consumer group must have no active members, the replay window must be bounded and agreed with downstream owners, and consumers must be idempotent or deduplicating, because replay reprocesses records. Dry-run output should be reviewed partition by partition before executing."
        },
        {
          "question": "Why can partition count only increase?",
          "answer": "Decreasing partitions would orphan data and break the key-to-partition mapping consumers rely on. Increasing is allowed but remaps keys to new partitions for subsequent messages, so per-key ordering across the change is not preserved. Partition count is therefore a capacity decision made with growth headroom."
        },
        {
          "question": "delete versus compact cleanup policy?",
          "answer": "Delete removes segments after retention time or size limits, suiting event streams. Compact keeps the latest value per key indefinitely, suiting changelog and state topics; a null value tombstones a key. Choosing wrongly either loses state or retains events forever, so the policy belongs in topic creation review."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Do these commands work on MSK and Confluent Cloud?",
      "answer": "Most read operations work with the right authentication config, while topic creation, ACLs, and some config changes may be restricted to provider APIs or consoles. The concepts and output interpretation transfer; check provider documentation for which operations the CLI may perform."
    },
    {
      "question": "How are messages with Avro or Protobuf schemas inspected?",
      "answer": "The plain console consumer prints raw bytes, which is unreadable for binary formats. Schema Registry aware tools such as kafka-avro-console-consumer deserialize using the registry, given the registry URL and subject configuration."
    },
    {
      "question": "What does under-replicated partitions indicate?",
      "answer": "Some partition replicas are not caught up with the leader, usually because a broker is down, overloaded, or network-partitioned. Brief under-replication during restarts is normal; persistent under-replication risks data loss if the leader fails and should be investigated promptly."
    }
  ],
  "relatedSlugs": [
    "kafka-for-data-engineers",
    "cdc-debezium",
    "apache-flink-streaming",
    "data-engineering-interview-questions",
    "airflow-essentials"
  ],
  "relatedArticles": [
    "/articles/cdc-snapshot-to-binlog-handoff-watermark-architecture",
    "/articles/data-freshness-sla-alert-design"
  ]
},
{
  "slug": "docker-for-data-engineers",
  "title": "Docker for Data Engineers Cheat Sheet",
  "shortDescription": "Docker essentials for data pipelines: Dockerfiles for Python jobs, multi-stage builds, Compose for local Airflow and databases, volumes, and image hygiene.",
  "category": "bestpractices",
  "difficulty": "Beginner",
  "lastUpdated": "2026-12-19",
  "intro": "Docker packages a pipeline with its exact dependencies, so the Python version, system libraries, and driver versions that ran in development are the ones that run in production. For data engineers the recurring uses are concrete: containerised ingestion and transformation jobs on Kubernetes or ECS, Airflow workers with custom provider packages, local development stacks with Postgres and Kafka via Compose, and reproducible dbt or Spark environments that do not depend on whatever happens to be installed on a laptop.\n\nThe craft is in image design. Layer ordering decides rebuild speed — dependency files copied before source code keep the expensive install layer cached. Multi-stage builds keep compilers and build tools out of the runtime image, shrinking size and attack surface. Slim base images, pinned versions, non-root users, and a .dockerignore that excludes data files and secrets separate a production image from a tutorial one. Environment-specific values such as connection strings arrive at runtime through environment variables or secret managers, never baked into layers where anyone with image access can read them.\n\n### Where containers fit in a data platform\n\nContainers standardise the runtime; orchestration decides scheduling, retries, and scaling. Airflow KubernetesPodOperator, ECS tasks, Cloud Run jobs, and Kubernetes CronJobs all run the same image the engineer tested locally. That parity is the point: a job that fails in production can be reproduced locally with the identical image and a sample input, instead of debugging version drift across environments.",
  "whenToUse": {
    "use": [
      "Packaging Python ingestion or transformation jobs for Kubernetes, ECS, or Cloud Run",
      "Running a local development stack with Postgres, Kafka, or Airflow via Compose",
      "Pinning dbt, Spark, or provider package versions reproducibly across environments",
      "Reproducing a production job failure locally with the identical image",
      "Building custom Airflow images with extra providers and system libraries"
    ],
    "avoid": [
      "Warehouse-native transformations that need no custom runtime at all",
      "Long-running stateful databases in production, which managed services handle better",
      "Storing secrets or data files inside images instead of runtime injection and volumes",
      "Full Kubernetes administration, which is a platform topic beyond image design"
    ]
  },
  "sections": [
    {
      "title": "Production Dockerfile for a Python Job",
      "type": "code",
      "language": "dockerfile",
      "code": "# syntax=docker/dockerfile:1\nFROM python:3.12-slim AS builder\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir --prefix=/install -r requirements.txt\n\nFROM python:3.12-slim\nRUN useradd --create-home appuser\nWORKDIR /app\nCOPY --from=builder /install /usr/local\nCOPY pipeline/ ./pipeline/\nUSER appuser\nENV PYTHONUNBUFFERED=1\nENTRYPOINT [\"python\", \"-m\", \"pipeline.main\"]"
    },
    {
      "title": "Daily Commands",
      "type": "table",
      "columns": [
        "Task",
        "Command",
        "Notes"
      ],
      "items": [
        [
          "Build image",
          "docker build -t orders-etl:1.4.0 .",
          "Tag with a version, not only latest"
        ],
        [
          "Run with env file",
          "docker run --env-file .env orders-etl:1.4.0",
          "Secrets stay out of the image"
        ],
        [
          "Run with a volume",
          "docker run -v \"$PWD/data:/data\" orders-etl:1.4.0",
          "Local files visible inside the container"
        ],
        [
          "Interactive shell",
          "docker run --rm -it --entrypoint bash orders-etl:1.4.0",
          "Inspect the image filesystem"
        ],
        [
          "Follow logs",
          "docker logs -f <container>",
          "PYTHONUNBUFFERED makes Python logs immediate"
        ],
        [
          "List images",
          "docker images",
          "Check sizes; slim bases keep images small"
        ],
        [
          "Prune build cache",
          "docker builder prune",
          "Reclaim disk from stale layers"
        ],
        [
          "Inspect layers",
          "docker history orders-etl:1.4.0",
          "Find which step bloated the image"
        ]
      ]
    },
    {
      "title": "Compose for a Local Data Stack",
      "type": "code",
      "language": "yaml",
      "code": "services:\n  postgres:\n    image: postgres:16\n    environment:\n      POSTGRES_DB: warehouse\n      POSTGRES_USER: dev\n      POSTGRES_PASSWORD: dev-only\n    ports:\n      - \"5432:5432\"\n    volumes:\n      - pgdata:/var/lib/postgresql/data\n    healthcheck:\n      test: [\"CMD-SHELL\", \"pg_isready -U dev\"]\n      interval: 5s\n      retries: 10\n\n  etl:\n    build: .\n    depends_on:\n      postgres:\n        condition: service_healthy\n    environment:\n      DATABASE_URL: postgresql://dev:dev-only@postgres:5432/warehouse\n\nvolumes:\n  pgdata:"
    },
    {
      "title": "Image Hygiene Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "Base image and dependencies pinned",
          "detail": "python:3.12-slim plus a locked requirements file; unpinned latest breaks builds without warning.",
          "checked": true
        },
        {
          "label": ".dockerignore excludes data, secrets, and .git",
          "detail": "Prevents accidental inclusion of credentials and multi-gigabyte datasets in build context.",
          "checked": true
        },
        {
          "label": "Dependencies copied before source code",
          "detail": "Keeps the pip install layer cached across code-only changes, cutting rebuild time sharply.",
          "checked": true
        },
        {
          "label": "Non-root user in the runtime image",
          "detail": "Limits blast radius if the job is compromised; required by many Kubernetes policies.",
          "checked": true
        },
        {
          "label": "No secrets in layers or build arguments",
          "detail": "Build args and ENV values are readable from image history; inject secrets at runtime.",
          "checked": true
        },
        {
          "label": "One process per container, logs to stdout",
          "detail": "Orchestrators collect stdout; log files inside containers vanish with the container.",
          "checked": true
        }
      ]
    },
    {
      "title": "Volumes, Networks & Data Notes",
      "type": "tips",
      "items": [
        "Named volumes persist database data across container recreation in local stacks; bind mounts suit code and sample data during development",
        "Containers on the same Compose network reach each other by service name, so connection strings use postgres as the host, not localhost",
        "Image size affects cold-start time on serverless container platforms; multi-stage builds and slim bases pay off on every run",
        "Pin images by digest in production manifests when exact reproducibility matters, since tags can be repointed",
        "Scan images in CI for known vulnerabilities and rebuild on base-image security updates, even when pipeline code is unchanged",
        "Keep entrypoints parameterised by arguments or environment so one image serves backfills and daily runs alike"
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Image versus container versus volume?",
          "answer": "An image is the immutable packaged filesystem and configuration. A container is a running instance of an image with its own writable layer. A volume is persistent storage mounted into containers that survives container deletion. Pipelines ship images, orchestrators run containers, and state belongs in volumes or external systems."
        },
        {
          "question": "Why do layer order and caching matter?",
          "answer": "Docker caches each build layer and reuses it when inputs are unchanged. Copying requirements and installing dependencies before copying source code means code changes do not invalidate the expensive install layer. Reversing the order forces a full reinstall on every code edit."
        },
        {
          "question": "How do secrets reach a containerised pipeline safely?",
          "answer": "At runtime, through environment variables injected by the orchestrator, mounted secret files, or a cloud secret manager fetched with the workload identity. Secrets baked into image layers or build arguments remain readable to anyone who can pull the image, including from image history."
        },
        {
          "question": "When is KubernetesPodOperator preferable to running code in Airflow workers?",
          "answer": "When the job needs its own dependencies, resource requests, or isolation from the Airflow environment. The pod runs the same image tested locally, scales independently, and a crash does not affect the worker. Light glue code stays in PythonOperator for simplicity."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Which Python base image should pipelines use?",
      "answer": "The slim variant of a pinned Python version balances size and compatibility for most jobs. Alpine images are smaller but use musl libc, which can break binary wheels for data libraries. Full images suit builds needing many system packages, ideally confined to a builder stage."
    },
    {
      "question": "How are database migrations handled in containerised jobs?",
      "answer": "As an explicit step before the job runs: an init container, a separate migration task, or the job entrypoint applying idempotent DDL. Baking schema changes silently into application startup makes rollbacks and concurrent runs risky."
    },
    {
      "question": "Does Docker replace virtual environments for local development?",
      "answer": "For pipeline code, containers give stronger parity including system libraries and database versions. Many teams still use a local virtual environment for fast iteration and containers for integration tests and deployment, with the same pinned requirements feeding both."
    }
  ],
  "relatedSlugs": [
    "airflow-essentials",
    "python-for-data-engineers",
    "terraform-for-data-engineers",
    "git-for-data-engineers",
    "aws-for-data-engineers"
  ],
  "relatedArticles": [
    "/articles/automation-in-data-engineering",
    "/articles/data-pipelines-python"
  ]
},
{
  "slug": "sql-joins",
  "title": "SQL Joins Cheat Sheet",
  "shortDescription": "SQL join types visualised in words: inner, left, right, full, cross, semi, anti, and self joins, with duplicate-row traps and join-condition patterns.",
  "category": "sql",
  "difficulty": "Beginner",
  "lastUpdated": "2026-12-19",
  "intro": "Every join answers one question: which rows from the left and right tables combine, and what happens to rows with no match. **Inner join** keeps only matches. **Left join** keeps every left row, filling right-side columns with NULL where no match exists. **Full outer join** keeps unmatched rows from both sides. **Cross join** pairs every row with every row. Semi and anti joins, written with EXISTS and NOT EXISTS, filter one table by presence in another without duplicating rows — the pattern most often needed and most often replaced by a duplicating join.\n\nThe production bugs are rarely about join type choice and almost always about **grain**. Joining orders to order_lines multiplies order-level amounts by line count; joining to a dimension that is not unique on its key silently duplicates facts; filtering a left-joined table in the WHERE clause quietly converts the left join into an inner join. Checking row counts before and after a join, and verifying key uniqueness on the dimension side, catches nearly all of these before they reach a dashboard.\n\n### Reading this sheet\n\nEach join type gets a minimal example against the same orders and customers tables, followed by the condition patterns that recur in analytics work: range joins for slowly changing dimensions, inequality joins for sessionisation, and self joins for hierarchies and previous-row comparisons. NULL behaviour gets explicit treatment because join keys containing NULL never match, which is correct for inner joins and a common source of missing rows in outer joins.",
  "whenToUse": {
    "use": [
      "Choosing between inner, outer, semi, and anti joins for a reporting query",
      "Debugging duplicated rows or inflated aggregates after a join",
      "Writing range joins against slowly changing dimension tables",
      "Finding unmatched records with anti joins for data-quality checks",
      "Interview preparation for join semantics and NULL behaviour"
    ],
    "avoid": [
      "Window-function alternatives for previous-row logic, covered by the window functions sheet",
      "Warehouse-specific join hints and distribution strategies",
      "Data modelling decisions about star schemas, covered by the data modeling sheet",
      "Recursive hierarchies beyond a simple self join, which need recursive CTEs"
    ]
  },
  "sections": [
    {
      "title": "Join Types at a Glance",
      "type": "table",
      "columns": [
        "Join",
        "Keeps",
        "Typical Use"
      ],
      "items": [
        [
          "INNER JOIN",
          "Only matching rows from both sides",
          "Orders with their customer attributes"
        ],
        [
          "LEFT JOIN",
          "All left rows, matches or NULLs",
          "All customers, orders where they exist"
        ],
        [
          "RIGHT JOIN",
          "All right rows, matches or NULLs",
          "Rare; rewrite as LEFT JOIN for readability"
        ],
        [
          "FULL OUTER JOIN",
          "All rows from both sides",
          "Reconciling two systems record by record"
        ],
        [
          "CROSS JOIN",
          "Every combination of rows",
          "Date spine crossed with product list"
        ],
        [
          "Semi join (EXISTS)",
          "Left rows with at least one match",
          "Customers who have ordered, no duplication"
        ],
        [
          "Anti join (NOT EXISTS)",
          "Left rows with no match",
          "Orders missing from the warehouse load"
        ],
        [
          "Self join",
          "Rows matched within one table",
          "Employee to manager, event to previous event"
        ]
      ]
    },
    {
      "title": "Core Examples",
      "type": "code",
      "language": "sql",
      "code": "-- Inner: only orders whose customer exists\nSELECT o.order_id, c.customer_name, o.amount\nFROM orders o\nINNER JOIN customers c ON c.customer_id = o.customer_id;\n\n-- Left: every customer, order columns NULL when none\nSELECT c.customer_name, count(o.order_id) AS order_count\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.customer_id\nGROUP BY c.customer_name;\n\n-- Anti join: orders with no matching customer (orphans)\nSELECT o.*\nFROM orders o\nWHERE NOT EXISTS (\n  SELECT 1 FROM customers c\n  WHERE c.customer_id = o.customer_id\n);\n\n-- Semi join: customers who ordered, exactly once each\nSELECT c.*\nFROM customers c\nWHERE EXISTS (\n  SELECT 1 FROM orders o\n  WHERE o.customer_id = c.customer_id\n);"
    },
    {
      "title": "Range & Inequality Joins",
      "type": "code",
      "language": "sql",
      "code": "-- SCD2 dimension: version valid at order time\nSELECT o.order_id, d.segment\nFROM orders o\nJOIN dim_customers_scd2 d\n  ON d.customer_id = o.customer_id\n AND o.order_date >= d.valid_from\n AND o.order_date <  d.valid_to;\n\n-- Self join: each event with the previous event per user\nSELECT a.user_id, a.event_ts, max(b.event_ts) AS prev_event_ts\nFROM events a\nLEFT JOIN events b\n  ON b.user_id = a.user_id\n AND b.event_ts < a.event_ts\nGROUP BY a.user_id, a.event_ts;"
    },
    {
      "title": "The Duplicate-Row Traps",
      "type": "tips",
      "items": [
        "Verify the dimension side is unique on the join key before joining facts to it; one duplicate dimension row doubles every matching fact",
        "Aggregating after joining to a finer grain inflates totals: sum order amounts after joining order_lines and each order counts once per line",
        "Filtering right-table columns in WHERE turns a LEFT JOIN into an INNER JOIN; move the condition into the ON clause to preserve unmatched left rows",
        "NULL join keys never match, including NULL = NULL; use IS NOT DISTINCT FROM where null-key matching is genuinely intended",
        "count(*) after a left join counts the NULL-extended row as one; count(right_table.key) returns zero for unmatched left rows",
        "Compare row counts and key distinct counts before and after each join while developing; unexpected growth localises the faulty join immediately"
      ]
    },
    {
      "title": "Reconciliation with Full Outer Join",
      "type": "code",
      "language": "sql",
      "code": "-- Compare source and warehouse record by record\nSELECT\n  coalesce(s.order_id, w.order_id) AS order_id,\n  s.amount AS source_amount,\n  w.amount AS warehouse_amount,\n  CASE\n    WHEN s.order_id IS NULL THEN 'missing_in_source'\n    WHEN w.order_id IS NULL THEN 'missing_in_warehouse'\n    WHEN s.amount <> w.amount THEN 'amount_mismatch'\n    ELSE 'match'\n  END AS status\nFROM source_orders s\nFULL OUTER JOIN warehouse_orders w\n  ON w.order_id = s.order_id\nWHERE s.order_id IS NULL\n   OR w.order_id IS NULL\n   OR s.amount <> w.amount;"
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "LEFT JOIN with a WHERE filter on the right table: what happens?",
          "answer": "Rows where the right side is NULL-extended fail the WHERE condition, because comparisons with NULL are not true, so unmatched left rows disappear and the query behaves as an inner join. Placing the condition in the ON clause filters matches while preserving unmatched left rows."
        },
        {
          "question": "How are duplicate rows after a join debugged?",
          "answer": "Check grain on both sides: count rows and distinct join keys in each table, then after the join. Duplication means the supposedly unique side is not unique on the key, or the join is to a finer grain than the measures being aggregated. Fix by deduplicating the dimension, pre-aggregating the finer table, or switching to a semi join when only existence matters."
        },
        {
          "question": "EXISTS versus IN for semi joins?",
          "answer": "Both express existence, but IN with a subquery containing NULL values can produce surprising results under negation: NOT IN with any NULL in the list returns no rows. NOT EXISTS is null-safe and usually optimised equally well, making it the safer default for anti joins."
        },
        {
          "question": "When is a cross join legitimate?",
          "answer": "When every combination is genuinely wanted: a date spine crossed with stores or products to build a complete reporting grid, or parameter combinations for scenario analysis. Accidental cross joins from a missing ON clause are the dangerous kind, so explicit CROSS JOIN syntax signals intent to reviewers."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Is RIGHT JOIN ever necessary?",
      "answer": "No query requires it: swapping table order converts any right join into a left join, which most style guides prefer for consistent reading direction. Right joins survive in generated SQL and legacy code, where recognising them matters more than writing them."
    },
    {
      "question": "How do joins behave when keys have different types?",
      "answer": "Engines either error or cast implicitly, and implicit casts can defeat partition pruning and index use, besides matching values unexpectedly such as leading-zero codes. Cast keys to one type at ingestion or in staging models so joins compare like with like."
    },
    {
      "question": "What is a broadcast join in this context?",
      "answer": "An execution strategy, not a join type: the smaller table is copied to every worker so the larger table need not shuffle. Spark, Trino, and warehouses choose it automatically for small dimensions, with hints available when statistics mislead the optimizer."
    }
  ],
  "relatedSlugs": [
    "sql-window-functions",
    "data-modeling",
    "sql-interview-questions",
    "snowflake-sql",
    "pyspark"
  ],
  "relatedArticles": [
    "/articles/sql-patterns-that-show-up-in-interviews",
    "/articles/sql-pattern-that-kills-data-engineer-interviews",
    "/articles/star-schema-vs-snowflake-schema-comparison"
  ]
},
{
  "slug": "bigquery-ml",
  "title": "BigQuery ML Cheat Sheet",
  "shortDescription": "BigQuery ML in SQL: CREATE MODEL for regression, classification, forecasting and clustering, ML.PREDICT, ML.EVALUATE, and feature preprocessing.",
  "category": "cloud",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "BigQuery ML trains and serves machine-learning models with SQL statements where the data already lives. CREATE MODEL fits models ranging from linear and logistic regression through boosted trees, k-means clustering, ARIMA forecasting, and matrix factorisation, while ML.PREDICT, ML.EVALUATE, and ML.EXPLAIN_PREDICT handle scoring and interpretation. For data teams, the appeal is operational: no separate training infrastructure, features are ordinary SELECT expressions, and predictions land in tables that dbt models and dashboards already know how to consume.\n\nThe discipline is the same as any ML work, expressed in SQL. Training data must exclude leakage columns that would not exist at prediction time, evaluation needs a held-out split rather than training accuracy, and feature definitions must match exactly between training and prediction queries — ideally by defining features once in a view or dbt model that both sides read. BigQuery ML automates some preprocessing such as one-hot encoding of categorical columns, but null handling, outlier treatment, and target definition remain modelling decisions with business consequences.\n\n### Model choice in practice\n\nForecasting with ARIMA_PLUS suits univariate time series such as daily orders per store. Boosted trees handle tabular classification and regression with mixed feature types. Logistic regression remains the interpretable baseline for churn and conversion. K-means segments customers without labels. This sheet covers creation syntax for the main model types, evaluation metrics, prediction patterns, and the cost and governance notes that keep BigQuery ML workloads predictable.",
  "whenToUse": {
    "use": [
      "Forecasting time series such as demand or revenue directly in BigQuery",
      "Churn, conversion, or fraud classification on warehouse tables without new infrastructure",
      "Customer segmentation with k-means over behavioural features",
      "Batch scoring predictions into tables for dashboards and downstream models",
      "Prototyping models where feature data already lives in BigQuery"
    ],
    "avoid": [
      "Deep learning or custom architectures needing frameworks such as PyTorch",
      "Real-time online inference with strict latency budgets outside BigQuery",
      "Models requiring feature stores or training data outside BigQuery at large scale",
      "Use cases where model governance demands a dedicated ML platform registry"
    ]
  },
  "sections": [
    {
      "title": "Model Types at a Glance",
      "type": "table",
      "columns": [
        "Model Type",
        "Task",
        "Notes"
      ],
      "items": [
        [
          "LOGISTIC_REG",
          "Binary or multiclass classification",
          "Interpretable baseline; coefficients inspectable"
        ],
        [
          "LINEAR_REG",
          "Numeric prediction",
          "Fast baseline for revenue, duration, price"
        ],
        [
          "BOOSTED_TREE_CLASSIFIER",
          "Classification",
          "Strong tabular performance, less interpretable"
        ],
        [
          "BOOSTED_TREE_REGRESSOR",
          "Numeric prediction",
          "Handles non-linear feature interactions"
        ],
        [
          "ARIMA_PLUS",
          "Time-series forecasting",
          "Seasonality and holiday effects built in"
        ],
        [
          "KMEANS",
          "Clustering",
          "Customer or product segmentation without labels"
        ],
        [
          "MATRIX_FACTORIZATION",
          "Recommendations",
          "User-item interaction data"
        ],
        [
          "AUTOENCODER",
          "Anomaly detection",
          "Reconstruction error flags unusual rows"
        ]
      ]
    },
    {
      "title": "Train a Classifier",
      "type": "code",
      "language": "sql",
      "code": "CREATE OR REPLACE MODEL analytics.churn_model\nOPTIONS (\n  model_type = 'LOGISTIC_REG',\n  input_label_cols = ['churned'],\n  data_split_method = 'RANDOM',\n  data_split_eval_fraction = 0.2,\n  l2_reg = 0.01\n) AS\nSELECT\n  tenure_months,\n  monthly_charges,\n  support_tickets_90d,\n  last_login_days_ago,\n  plan_type,\n  churned\nFROM analytics.customer_features\nWHERE snapshot_date = DATE '2026-11-01';\n\n-- Evaluate on the held-out split\nSELECT * FROM ML.EVALUATE(MODEL analytics.churn_model);"
    },
    {
      "title": "Forecasting with ARIMA_PLUS",
      "type": "code",
      "language": "sql",
      "code": "CREATE OR REPLACE MODEL analytics.daily_orders_forecast\nOPTIONS (\n  model_type = 'ARIMA_PLUS',\n  time_series_timestamp_col = 'order_date',\n  time_series_data_col = 'orders',\n  time_series_id_col = 'store_id',\n  horizon = 28,\n  auto_arima = TRUE,\n  data_frequency = 'DAILY'\n) AS\nSELECT order_date, store_id, orders\nFROM analytics.daily_orders;\n\nSELECT *\nFROM ML.FORECAST(MODEL analytics.daily_orders_forecast,\n                 STRUCT(28 AS horizon, 0.9 AS confidence_level));"
    },
    {
      "title": "Predict, Explain & Inspect",
      "type": "code",
      "language": "sql",
      "code": "-- Batch-score current customers\nSELECT\n  customer_id,\n  predicted_churned,\n  predicted_churned_probs[OFFSET(1)].prob AS churn_probability\nFROM ML.PREDICT(MODEL analytics.churn_model,\n  (SELECT * FROM analytics.customer_features\n   WHERE snapshot_date = CURRENT_DATE()));\n\n-- Feature attributions for the highest-risk customers\nSELECT *\nFROM ML.EXPLAIN_PREDICT(MODEL analytics.churn_model,\n  (SELECT * FROM analytics.customer_features\n   WHERE snapshot_date = CURRENT_DATE()),\n  STRUCT(3 AS top_k_features));\n\n-- Coefficients of a logistic model\nSELECT * FROM ML.WEIGHTS(MODEL analytics.churn_model);"
    },
    {
      "title": "Modelling Discipline Tips",
      "type": "tips",
      "items": [
        "Define features once in a view or dbt model read by both training and prediction, so feature logic cannot drift between the two",
        "Exclude leakage columns: anything recorded after the outcome, such as cancellation reason, inflates evaluation and fails in production",
        "Judge models on the held-out split with ML.EVALUATE, and compare against a naive baseline before celebrating accuracy",
        "Snapshot training features as of a date; training on current state to predict past outcomes leaks future information",
        "Retrain on a schedule and monitor prediction distributions; a model trained once decays as behaviour shifts",
        "Watch BigQuery slot and bytes-scanned costs on wide feature tables, and materialise feature tables instead of rescanning raw events per experiment"
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "When is BigQuery ML the right choice over a separate ML platform?",
          "answer": "When features and consumers already live in BigQuery, models are tabular or forecasting, and batch scoring suffices. It removes data movement and serving infrastructure. Dedicated platforms win for deep learning, real-time inference, complex feature stores, or strict model-governance requirements."
        },
        {
          "question": "What is data leakage in a churn model example?",
          "answer": "Including features that encode the outcome or postdate the prediction point, such as days since cancellation or a retention-offer flag created after churn. Evaluation looks excellent because the model reads the answer, then production performance collapses. Point-in-time feature snapshots prevent it."
        },
        {
          "question": "How is a classifier evaluated beyond accuracy?",
          "answer": "Precision, recall, F1, ROC AUC, and log loss from ML.EVALUATE, chosen by the cost of each error type. For imbalanced churn data, accuracy is misleading since predicting never churn scores highly; precision at the intervention capacity and recall of true churners matter more."
        },
        {
          "question": "ARIMA_PLUS versus a regression with date features for forecasting?",
          "answer": "ARIMA_PLUS models trend, seasonality, and holiday effects per series with minimal feature engineering, suiting many independent series such as store-level demand. Regression approaches help when external drivers such as price or promotions explain variation and are known in advance."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Does BigQuery ML handle categorical features automatically?",
      "answer": "Yes, string and categorical columns are one-hot encoded by default for most model types, with options to control encoding. High-cardinality categories still deserve review, since thousands of distinct values create sparse features and slow training."
    },
    {
      "question": "Can BigQuery ML models be exported or served elsewhere?",
      "answer": "Some model types support export to TensorFlow SavedModel or ONNX for external serving, and models can be registered for online prediction through Vertex AI. Availability varies by model type, so check before designing a serving path around export."
    },
    {
      "question": "How are predictions kept fresh in production?",
      "answer": "Schedule ML.PREDICT as a query or dbt model writing to a predictions table, retrain on a cadence matched to data drift, and monitor score distributions and outcome rates. BigQuery scheduled queries or an orchestrator such as Airflow typically own the cadence."
    }
  ],
  "relatedSlugs": [
    "bigquery-for-data-engineers",
    "aws-for-data-engineers",
    "data-modeling",
    "python-for-data-engineers",
    "data-quality-testing"
  ],
  "relatedArticles": [
    "/articles/20-ai-concepts-for-data-engineers",
    "/articles/ai-data-pipelines-cost-control"
  ]
},
{
  "slug": "postgres-for-data-engineers",
  "title": "PostgreSQL for Data Engineers Cheat Sheet",
  "shortDescription": "PostgreSQL for data engineering: COPY and upserts, indexes including partial and expression, JSONB, partitioning, EXPLAIN ANALYZE, and replication basics.",
  "category": "sql",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "PostgreSQL is the database data engineers meet everywhere: application backends that feed the warehouse, operational stores behind internal tools, and increasingly an analytical store in its own right for moderate data volumes. Its strengths for data work are concrete — transactional DDL, rich types including JSONB and arrays, expression and partial indexes, declarative partitioning, and logical replication that streams changes to warehouses and CDC tools such as Debezium.\n\nThe operational knowledge that matters most is how PostgreSQL executes and maintains data. EXPLAIN ANALYZE reveals whether a query uses an index or sequentially scans, and whether row estimates match reality. VACUUM reclaims space from dead tuples left by updates and deletes, and autovacuum tuning decides whether a busy table bloats. COPY is the bulk-load path, orders of magnitude faster than row-by-row inserts, and INSERT ... ON CONFLICT provides the upsert semantics ingestion jobs need.\n\n### PostgreSQL in the data stack\n\nAs a source system, the concerns are extraction patterns: incremental loads keyed by updated_at with an index to support them, or logical replication for change capture without polling. As a serving store, the concerns are index design for dashboard queries and materialised views refreshed on a schedule. This sheet covers the commands for both roles: loading and upserting, indexing, JSONB querying, partitioning, query diagnosis, and the maintenance commands that keep tables healthy.",
  "whenToUse": {
    "use": [
      "Loading and upserting data into PostgreSQL staging or serving tables",
      "Designing indexes for extraction and dashboard query patterns",
      "Querying JSONB payloads from APIs and event sources",
      "Diagnosing slow queries with EXPLAIN ANALYZE and pg_stat_statements",
      "Partitioning large event or log tables by date"
    ],
    "avoid": [
      "Petabyte-scale analytics, where a columnar warehouse is the right engine",
      "Replacing managed backup and high-availability tooling with manual commands",
      "Application ORM patterns, which are a software-engineering topic",
      "Vector search extensions beyond basic awareness of pgvector"
    ]
  },
  "sections": [
    {
      "title": "COPY, Upserts & Bulk Patterns",
      "type": "code",
      "language": "sql",
      "code": "-- Bulk load from a file (server-side) or psql \\copy (client-side)\nCOPY staging.orders (order_id, customer_id, amount, ordered_at)\nFROM '/data/orders.csv' WITH (FORMAT csv, HEADER true);\n\n-- Upsert: insert, or update on primary-key conflict\nINSERT INTO serving.customers (customer_id, email, updated_at)\nVALUES (101, 'a@example.com', now()),\n       (102, 'b@example.com', now())\nON CONFLICT (customer_id) DO UPDATE\n  SET email = EXCLUDED.email,\n      updated_at = EXCLUDED.updated_at\nWHERE serving.customers.updated_at < EXCLUDED.updated_at;\n\n-- Ignore duplicates during an idempotent reload\nINSERT INTO staging.events (event_id, payload)\nSELECT event_id, payload FROM staging.events_incoming\nON CONFLICT (event_id) DO NOTHING;"
    },
    {
      "title": "Index Types & When Each Applies",
      "type": "table",
      "columns": [
        "Index",
        "Syntax Sketch",
        "Use Case"
      ],
      "items": [
        [
          "B-tree",
          "CREATE INDEX ON orders (customer_id, ordered_at);",
          "Equality and range filters, ordering"
        ],
        [
          "Partial",
          "CREATE INDEX ON orders (ordered_at) WHERE status = 'pending';",
          "Small hot subset of a large table"
        ],
        [
          "Expression",
          "CREATE INDEX ON users (lower(email));",
          "Case-insensitive lookups and dedup"
        ],
        [
          "GIN",
          "CREATE INDEX ON events USING gin (payload);",
          "JSONB containment and array membership"
        ],
        [
          "BRIN",
          "CREATE INDEX ON events USING brin (created_at);",
          "Huge append-only tables, tiny index"
        ],
        [
          "Unique",
          "CREATE UNIQUE INDEX ON customers (email);",
          "Enforces uniqueness, enables ON CONFLICT"
        ],
        [
          "Concurrent build",
          "CREATE INDEX CONCURRENTLY ON orders (status);",
          "Build without locking writes"
        ]
      ]
    },
    {
      "title": "JSONB Querying",
      "type": "code",
      "language": "sql",
      "code": "SELECT\n  event_id,\n  payload ->> 'event_type'              AS event_type,\n  (payload -> 'user' ->> 'id')::bigint AS user_id,\n  payload @> '{\"source\": \"mobile\"}'     AS is_mobile\nFROM staging.events\nWHERE payload @> '{\"event_type\": \"purchase\"}'\n  AND (payload ->> 'amount')::numeric > 100;\n\n-- Expand a JSON array into rows\nSELECT e.event_id, item ->> 'sku' AS sku,\n       (item ->> 'qty')::int AS qty\nFROM staging.events e,\n     jsonb_array_elements(e.payload -> 'items') AS item;"
    },
    {
      "title": "Partitioning & Maintenance",
      "type": "code",
      "language": "sql",
      "code": "-- Declarative range partitioning by month\nCREATE TABLE events (\n  event_id bigint,\n  created_at timestamptz NOT NULL,\n  payload jsonb\n) PARTITION BY RANGE (created_at);\n\nCREATE TABLE events_2026_12 PARTITION OF events\n  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');\n\n-- Reclaim dead tuples and refresh planner statistics\nVACUUM (ANALYZE) serving.customers;\n\n-- Table and index sizes\nSELECT relname, pg_size_pretty(pg_total_relation_size(oid))\nFROM pg_class WHERE relkind = 'r'\nORDER BY pg_total_relation_size(oid) DESC LIMIT 10;"
    },
    {
      "title": "EXPLAIN & Performance Tips",
      "type": "tips",
      "items": [
        "Read EXPLAIN ANALYZE bottom-up: look for sequential scans on large tables, row estimates far from actuals, and sort or hash nodes spilling to disk",
        "Stale statistics mislead the planner; ANALYZE after bulk loads, and check autovacuum is keeping up on update-heavy tables",
        "An index on updated_at makes incremental extraction cheap; without it every poll scans the table",
        "Connection pooling with PgBouncer matters once many pipeline tasks connect concurrently; PostgreSQL connections are comparatively heavy",
        "Materialised views serve dashboard aggregates well, refreshed concurrently on a schedule to avoid blocking readers",
        "Long-running transactions block VACUUM from reclaiming dead tuples; keep ingestion transactions short and monitor idle-in-transaction sessions"
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Why does PostgreSQL need VACUUM?",
          "answer": "Updates and deletes leave dead tuple versions behind under MVCC so concurrent readers see a consistent snapshot. VACUUM marks that space reusable and updates visibility information; autovacuum runs it automatically. Tables with heavy churn and lagging autovacuum bloat, slowing scans and indexes."
        },
        {
          "question": "COPY versus INSERT for bulk loading?",
          "answer": "COPY streams data in a compact protocol with minimal per-row overhead and is far faster for large loads. INSERT suits small batches and upsert logic with ON CONFLICT. A common pattern loads with COPY into an unlogged staging table, then merges into the target with INSERT ... SELECT."
        },
        {
          "question": "How does logical replication support CDC?",
          "answer": "PostgreSQL decodes the write-ahead log into row-level insert, update, and delete events per table, published to subscribers. Tools such as Debezium consume that stream to feed Kafka or a warehouse with low latency and no polling load on the source, provided replica identity is configured for updates and deletes."
        },
        {
          "question": "When is a partial index the right choice?",
          "answer": "When queries consistently filter to a small, stable subset, such as pending orders or active users. The index stays small, builds quickly, and serves the hot query, while the full table avoids index maintenance cost on rows nobody queries that way."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Is PostgreSQL suitable as an analytics warehouse?",
      "answer": "For moderate volumes, often yes: columnar extensions, partitioning, and materialised views cover many internal reporting needs. At larger scale or with heavy concurrent BI, a dedicated columnar warehouse separates analytical compute from the operational database and scans far more efficiently."
    },
    {
      "question": "What is the difference between -> and ->> for JSONB?",
      "answer": "The -> operator returns JSONB, preserving structure for further navigation. The ->> operator returns text, ready for casting and comparison. Mixing them up causes type errors or silent string comparisons of numbers."
    },
    {
      "question": "How are schema migrations applied safely?",
      "answer": "PostgreSQL DDL is transactional, so migrations can run inside a transaction and roll back cleanly. Large index builds use CREATE INDEX CONCURRENTLY outside a transaction to avoid blocking writes, and column additions with defaults are fast in modern versions."
    }
  ],
  "relatedSlugs": [
    "sql-window-functions",
    "cdc-debezium",
    "data-modeling",
    "python-api-ingestion",
    "duckdb-for-data-engineers"
  ],
  "relatedArticles": [
    "/articles/small-data-habits-sqlite-watermark-pipeline",
    "/articles/data-pipelines-python"
  ]
},
{
  "slug": "redshift-for-data-engineers",
  "title": "Amazon Redshift Cheat Sheet",
  "shortDescription": "Amazon Redshift for data engineers: distribution and sort keys, COPY from S3, VACUUM and ANALYZE, workload management, and Spectrum external tables over S3.",
  "category": "cloud",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-19",
  "intro": "Amazon Redshift is a columnar, massively parallel warehouse where table design decisions — **distribution style** and **sort keys** — directly determine query performance. Rows are distributed across slices by a distribution key; joins on that key avoid network redistribution, while a poorly chosen key creates skew where one slice holds most of the data. Sort keys order rows within slices so zone maps skip blocks for range filters. Modern Redshift automates much of this with AUTO distribution and sort, but engineers still need to recognise skew, stale statistics, and unsorted regions when queries slow down.\n\nLoading follows the COPY command from S3, which parallelises across slices and is the only sane bulk path; row-by-row INSERT from an application is an anti-pattern that also fragments storage. Deletes and updates leave ghost rows reclaimed by VACUUM, and ANALYZE refreshes the statistics the optimizer uses for join order and distribution decisions. Redshift Spectrum queries Parquet and other formats directly in S3 through external schemas, blending lake data with warehouse tables in one query.\n\n### Serverless and provisioned\n\nRedshift Serverless removes cluster sizing for variable workloads, while provisioned clusters suit steady, predictable demand with reserved pricing. The SQL surface is largely shared, including materialised views with auto-refresh, data sharing across accounts, and federated queries to operational databases. This sheet covers table design, loading, maintenance, workload management basics, and the diagnostic system views used to find skew and expensive queries.",
  "whenToUse": {
    "use": [
      "Designing distribution and sort keys for fact and dimension tables",
      "Loading data from S3 with COPY and unloading results back to the lake",
      "Diagnosing skew, unsorted data, and stale statistics on slow queries",
      "Querying S3 data in place with Spectrum external tables",
      "Tuning workload management queues for mixed BI and ETL concurrency"
    ],
    "avoid": [
      "Snowflake or BigQuery syntax differences, covered by their own sheets",
      "Transactional application workloads needing row-level OLTP behaviour",
      "Cluster procurement and pricing decisions beyond workload shape",
      "Streaming ingestion design, where Kinesis and Firehose patterns apply"
    ]
  },
  "sections": [
    {
      "title": "Table Design: Distribution & Sort Keys",
      "type": "code",
      "language": "sql",
      "code": "-- Fact table: distribute and sort for the dominant join/filter\nCREATE TABLE sales.fct_orders (\n  order_id     BIGINT,\n  customer_id  BIGINT,\n  order_date   DATE,\n  amount       DECIMAL(12,2)\n)\nDISTSTYLE KEY\nDISTKEY (customer_id)\nSORTKEY (order_date, customer_id);\n\n-- Small dimension: replicate to every node\nCREATE TABLE sales.dim_country (\n  country_code VARCHAR(2),\n  country_name VARCHAR(100)\n)\nDISTSTYLE ALL\nSORTKEY (country_code);\n\n-- Let Redshift choose and adapt automatically\nCREATE TABLE sales.stg_events (LIKE sales.fct_orders)\nDISTSTYLE AUTO;"
    },
    {
      "title": "COPY, UNLOAD & Merge Patterns",
      "type": "code",
      "language": "sql",
      "code": "-- Parallel load from S3 (Parquet preferred)\nCOPY sales.fct_orders\nFROM 's3://analytics-lake/orders/dt=2026-12-18/'\nIAM_ROLE 'arn:aws:iam::123456789012:role/redshift-copy'\nFORMAT AS PARQUET;\n\n-- Export query results back to the lake\nUNLOAD ('SELECT * FROM sales.fct_orders WHERE order_date >= ''2026-12-01''')\nTO 's3://analytics-lake/exports/orders/'\nIAM_ROLE 'arn:aws:iam::123456789012:role/redshift-copy'\nFORMAT AS PARQUET PARTITION BY (order_date);\n\n-- Upsert pattern: delete matches, insert staged rows\nDELETE FROM sales.dim_customers\nUSING staging.dim_customers s\nWHERE sales.dim_customers.customer_id = s.customer_id;\nINSERT INTO sales.dim_customers SELECT * FROM staging.dim_customers;"
    },
    {
      "title": "Maintenance & Diagnostics",
      "type": "table",
      "columns": [
        "Task",
        "Command / View",
        "Notes"
      ],
      "items": [
        [
          "Reclaim deleted rows",
          "VACUUM sales.fct_orders;",
          "Also re-sorts; VACUUM DELETE ONLY is lighter"
        ],
        [
          "Refresh statistics",
          "ANALYZE sales.fct_orders;",
          "Run after large loads for optimizer accuracy"
        ],
        [
          "Check skew",
          "SELECT * FROM svv_table_info WHERE table = 'fct_orders';",
          "skew_rows and unsorted percentage columns"
        ],
        [
          "Find slow queries",
          "SELECT * FROM stl_query ORDER BY starttime DESC;",
          "Join stl_wlm_query for queue wait time"
        ],
        [
          "Load errors",
          "SELECT * FROM stl_load_errors ORDER BY starttime DESC;",
          "Row-level COPY failure detail"
        ],
        [
          "Table size",
          "SELECT * FROM svv_table_info ORDER BY size DESC;",
          "Size in MB with distribution details"
        ]
      ]
    },
    {
      "title": "Spectrum & Materialised Views",
      "type": "code",
      "language": "sql",
      "code": "-- External schema over the Glue Data Catalog\nCREATE EXTERNAL SCHEMA lake\nFROM DATA CATALOG\nDATABASE 'analytics_lake'\nIAM_ROLE 'arn:aws:iam::123456789012:role/redshift-spectrum'\nCREATE EXTERNAL DATABASE IF NOT EXISTS;\n\n-- Join warehouse facts to lake history in one query\nSELECT f.order_date, sum(f.amount) AS revenue\nFROM sales.fct_orders f\nJOIN lake.campaigns c ON c.campaign_id = f.campaign_id\nWHERE f.order_date >= DATE '2026-12-01'\nGROUP BY f.order_date;\n\n-- Auto-refreshing materialised view for dashboards\nCREATE MATERIALIZED VIEW sales.mv_daily_revenue\nAUTO REFRESH YES AS\nSELECT order_date, sum(amount) AS revenue\nFROM sales.fct_orders\nGROUP BY order_date;"
    },
    {
      "title": "Performance Tips",
      "type": "tips",
      "items": [
        "Choose a distribution key with high cardinality that matches the dominant join; low-cardinality keys create skew that no amount of compute fixes",
        "Replicate small dimensions with DISTSTYLE ALL so joins never redistribute the fact table",
        "Load with COPY from S3 in Parquet; avoid INSERT from applications and avoid loading many tiny files",
        "Run ANALYZE after bulk loads and schedule VACUUM for tables with heavy deletes or updates, watching the unsorted percentage",
        "Separate BI and ETL into workload management queues so a heavy load cannot starve dashboard queries",
        "Use Spectrum or external tables for cold historical data instead of paying warehouse storage for rarely queried partitions"
      ]
    },
    {
      "title": "Interview Q&A",
      "type": "qna",
      "items": [
        {
          "question": "Distribution key versus sort key: what does each control?",
          "answer": "The distribution key decides which slice stores each row, governing whether joins co-locate matching rows or redistribute data across the network. The sort key orders rows within slices, letting zone maps skip blocks for range and equality filters. Join performance is mostly distribution; filter performance is mostly sort order."
        },
        {
          "question": "Why does Redshift need VACUUM?",
          "answer": "Deletes and updates mark rows as ghost rows rather than removing them, and new rows land in an unsorted region. VACUUM reclaims ghost-row space and merges unsorted rows into sort order. Skipping it on churn-heavy tables inflates storage and forces scans over dead rows."
        },
        {
          "question": "How is data loaded efficiently into Redshift?",
          "answer": "COPY from S3, ideally Parquet, split into files that parallelise across slices, using an IAM role rather than embedded credentials. COPY is transactional and reports row errors through stl_load_errors. Row-by-row inserts and JDBC batch loads are slow and fragment storage."
        },
        {
          "question": "Redshift Serverless versus provisioned clusters?",
          "answer": "Serverless scales compute automatically and bills for usage, suiting variable or intermittent workloads and removing node management. Provisioned clusters give predictable performance and reserved-instance economics for steady demand. SQL and table design largely transfer between the two."
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Does AUTO distribution remove the need for table design?",
      "answer": "AUTO handles many cases well and adapts as tables grow, and it is the sensible default for new tables. Engineers still check skew and unsorted percentages on large facts, and explicit keys remain valuable when join patterns are known and stable."
    },
    {
      "question": "How do materialised views stay current?",
      "answer": "With AUTO REFRESH, Redshift refreshes incrementally when base tables change, where the query shape supports it; otherwise refresh is scheduled or manual. Stale materialised views still serve queries, so freshness should be monitored for dashboard-critical views."
    },
    {
      "question": "Can Redshift query data in other AWS databases?",
      "answer": "Federated queries read RDS and Aurora PostgreSQL or MySQL tables directly, and Spectrum reads S3 through the Glue catalog. Both suit occasional joins to operational or lake data; frequently joined data performs better loaded into Redshift tables."
    }
  ],
  "relatedSlugs": [
    "aws-for-data-engineers",
    "bigquery-for-data-engineers",
    "snowflake-sql",
    "data-modeling",
    "sql-window-functions"
  ],
  "relatedArticles": [
    "/articles/aws-data-pipeline-cost-optimization-strategies",
    "/articles/serverless-data-pipeline-aws"
  ]
},
{"slug":"spark-structured-streaming","title":"Spark Structured Streaming Cheat Sheet","shortDescription":"Structured Streaming essentials: triggers, watermarks, stateful aggregations, output modes, and exactly-once sinks.","category":"programming","difficulty":"Advanced","lastUpdated":"2026-12-19","intro":"Structured Streaming treats a stream as an unbounded table and lets you write the same DataFrame queries you would write in batch, with the engine incrementally maintaining results as data arrives. That abstraction is its strength and its trap: the query looks like batch SQL, but correctness now depends on event time versus processing time, watermark choices that decide when late data is dropped, state that grows unless you bound it, and a checkpoint that is effectively part of your application's state. Teams get bitten not by the API but by semantics \u2014 a deduplication without a watermark that keeps state forever, an aggregation in complete mode writing the whole result table every trigger, or a sink that is not idempotent quietly duplicating rows on every restart.\n\nThe judgements that matter are few and concrete. Choose the trigger for your latency and cost reality: continuous processing is rarely the answer, micro-batch with a sensible interval usually is, and available-now turns the same code into a scheduled batch job that drains a backlog \u2014 a pattern worth knowing for backfills. Set watermarks from observed lateness, not hope: the watermark is a promise that data older than it can be discarded, and state cleanup, window finalisation and append-mode output all hang off that promise. And design the sink for replay: checkpoints plus idempotent writes (merge on a key, or transactional file commits) are what make restart behaviour boring.\n\nThis sheet covers sources and sinks, output modes, watermarking and windowed aggregation, stateful operations including deduplication and stream-stream joins, trigger types, and the checkpoint/state-store operations you need when a job misbehaves. It is honest about exactly-once: Spark guarantees it end to end only with replayable sources and idempotent or transactional sinks; with anything else you have at-least-once and must dedupe downstream.","whenToUse":{"use":["You build streaming jobs on Spark/Databricks from Kafka, files, or Delta/Iceberg tables","You need watermark, window, trigger and output-mode syntax and semantics","You are debugging state growth, late data, or duplicate output after restarts","You are preparing for streaming interviews"],"avoid":["You need Kafka broker/producer configuration \u2014 see the Kafka sheet","You need Flink's event-time model \u2014 see the Flink sheet","You need batch Spark tuning \u2014 see the PySpark sheet"]},"sections":[{"title":"Sources, Sinks & Output Modes","type":"table","columns":["Choice","Syntax / option","Notes"],"items":[["Kafka source","spark.readStream.format('kafka').option('subscribe','orders').load()","startingOffsets and failOnDataLoss decide replay behaviour"],["File source","spark.readStream.format('cloudFiles')... (Databricks) or format('parquet') with a path","Auto Loader on Databricks; plain file source needs maxFilesPerTrigger control"],["Delta/Iceberg source","spark.readStream.format('delta').table('db.orders')","Table-as-stream with version/offset tracking; ignoreChanges for updates"],["Append mode",".outputMode('append')","Only new rows; aggregations need watermarks so windows can finalise"],["Update mode",".outputMode('update')","Changed rows each trigger; suits upsert sinks"],["Complete mode",".outputMode('complete')","Whole result table every trigger; only for small aggregated results"],["foreachBatch sink",".foreachBatch(lambda df, epoch: merge(df))","The escape hatch: batch MERGE per micro-batch for warehouse sinks"],["Console / memory sink","format('console') / format('memory')","Debugging only; memory sink is not for production data"]]},{"title":"Watermarks, Windows & Late Data","type":"table","columns":["Operation","Syntax","Notes"],"items":[["Watermark","df.withWatermark('event_ts', '10 minutes')","Data older than max(event_ts) - 10m is dropped from stateful ops"],["Tumbling window","groupBy(window('event_ts', '5 minutes'))","Fixed, non-overlapping windows"],["Sliding window","groupBy(window('event_ts', '10 minutes', '5 minutes'))","Overlapping; each event lands in multiple windows, state grows accordingly"],["Session window","groupBy(session_window('event_ts', '30 minutes'))","Gap-based sessions; state held until the gap elapses"],["Late data handling","Watermark threshold decides drop vs include","Measure actual lateness distribution before choosing; too tight loses data silently"],["Dedupe with watermark","df.withWatermark('ts','1 hour').dropDuplicates(['event_id'])","Without a watermark, dedupe state grows forever"],["Stream-stream join","a.join(b, expr('a.id = b.id AND b.ts BETWEEN a.ts AND a.ts + INTERVAL 1 HOUR'))","Time-range condition plus watermarks on both sides bounds state"],["Stream-static join","stream.join(static_df, 'user_id')","Static side re-read per micro-batch in some modes; cache deliberately"]]},{"title":"Triggers, Checkpoints & State","type":"table","columns":["Setting","Syntax / value","Notes"],"items":[["Micro-batch trigger",".trigger(processingTime='1 minute')","Default is as-fast-as-possible; an interval bounds cost and small files"],["Available-now trigger",".trigger(availableNow=True)","Drains available data in micro-batches then stops; batch-style scheduling"],["Once trigger (legacy)",".trigger(once=True)","Superseded by availableNow; know it for old code"],["Checkpoint location",".option('checkpointLocation', '/path/ckpt')","Stores offsets and state; changing query logic may require a fresh checkpoint"],["State store","RocksDB-backed state store on Databricks / newer Spark","Large state needs it; default in-memory store spills poorly"],["maxFilesPerTrigger / maxOffsetsPerTrigger","Source options","Rate-limit ingestion to protect downstream and control micro-batch size"],["Query progress","query.lastProgress / recentProgress","Input rows, processing rate, state rows \u2014 the first debugging stop"],["Restart semantics","Same checkpoint resumes from committed offsets","Delete the checkpoint and you replay from startingOffsets \u2014 duplicates follow"]]},{"title":"Exactly-Once & Sink Patterns","type":"table","columns":["Pattern","How it works","Notes"],"items":[["Idempotent merge sink","foreachBatch MERGE on event key","Replays after failure are no-ops; the warehouse pattern"],["Transactional file sink","Delta/Iceberg sink commits atomically per micro-batch","Exactly-once with replayable source and checkpointing"],["Kafka sink with keys","Write keyed records; downstream dedupes/compacts","At-least-once into Kafka unless transactions are configured"],["Dedupe upstream","dropDuplicates within watermark before the sink","Bounds duplicates from source redelivery"],["Offset discipline","Checkpoint commits offsets after sink success","Do not manage offsets manually alongside Structured Streaming"],["Backfill with availableNow","Same query, availableNow trigger, wider source range","One codebase for streaming and backfill; test state behaviour"],["Schema evolution","Schema registry / Delta schema checks on source","Streaming jobs fail hard on incompatible schema; evolve deliberately"],["Monitoring","Lag, input rate vs processing rate, state size","Processing rate below input rate means unbounded lag growth"]]},{"title":"Windowed Aggregation to a Merge Sink","type":"code","language":"python","code":"from pyspark.sql import functions as F\n\norders = (spark.readStream.format(\"kafka\")\n    .option(\"kafka.bootstrap.servers\", brokers)\n    .option(\"subscribe\", \"orders\")\n    .option(\"startingOffsets\", \"latest\")\n    .load()\n    .select(F.from_json(F.col(\"value\").cast(\"string\"), schema).alias(\"o\"))\n    .select(\"o.*\"))\n\nhourly = (orders.withWatermark(\"event_ts\", \"15 minutes\")\n    .groupBy(F.window(\"event_ts\", \"1 hour\"), \"region\")\n    .agg(F.sum(\"amount\").alias(\"revenue\"), F.count(\"*\").alias(\"orders\")))\n\n(hourly.writeStream.outputMode(\"update\")\n    .foreachBatch(lambda df, epoch: merge_into_warehouse(df))\n    .option(\"checkpointLocation\", \"/checkpoints/orders_hourly\")\n    .trigger(processingTime=\"5 minutes\")\n    .start())"},{"title":"Practitioner Tips","type":"tips","items":["Set watermarks from measured lateness; they bound state and decide what late data you lose","Never dropDuplicates or join streams without watermarks \u2014 state grows without limit","Make the sink idempotent (merge on a key) so restarts and replays are boring","Use availableNow for backfills and scheduled drains with the same query code","Rate-limit sources (maxOffsetsPerTrigger) so a backlog does not create one giant micro-batch","Treat the checkpoint as application state: back it up, version it, never share it between queries","Watch processing rate versus input rate; sustained deficit means lag grows forever","Complete output mode only for genuinely small result tables"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"Watermarks on every stateful op","detail":"Aggregation, dedupe and joins all bounded","checked":true},{"label":"Sink idempotent","detail":"Merge/transactional sink; replay tested by killing the job","checked":true},{"label":"Checkpoint location durable","detail":"On reliable storage, one per query, backed up","checked":true},{"label":"Trigger interval deliberate","detail":"Latency/cost trade-off stated, not defaulted","checked":true},{"label":"Lag and state monitored","detail":"Input vs processing rate and state rows alerted","checked":true},{"label":"Schema change process","detail":"Source schema evolution tested before producers deploy","checked":true}]}],"faqs":[{"question":"Does Structured Streaming guarantee exactly-once output?","answer":"End to end, only when the source is replayable (Kafka, files, Delta/Iceberg), checkpointing records offsets and state, and the sink is idempotent or transactional. With a non-idempotent sink you get at-least-once: a failure after writing but before checkpointing replays the micro-batch and duplicates rows. The foreachBatch MERGE pattern exists precisely to make warehouse sinks idempotent."},{"question":"What does the watermark actually do?","answer":"It tracks the maximum event time seen minus your lateness threshold, and tells the engine that data older than that will not arrive. Stateful operators use it to finalise windows, emit append-mode results, and evict state. Data arriving later than the watermark is dropped from those operators, so the threshold is a correctness decision based on measured lateness, not a tuning knob."},{"question":"Append, update, or complete output mode?","answer":"Append emits only new finalised rows and needs watermarks for aggregations. Update emits rows that changed in the trigger, suiting upsert sinks. Complete emits the entire result table every trigger, only sensible for small aggregates. Most production pipelines use append for event output and update with a merge sink for aggregates."},{"question":"Why is my streaming job's state growing without bound?","answer":"A stateful operation without a watermark \u2014 deduplication, a stream-stream join without a time-range condition, or an aggregation on an unbounded key \u2014 must remember everything forever. Add watermarks and time bounds so state can be evicted, and watch state row counts in query progress to confirm eviction is happening."},{"question":"Micro-batch or continuous processing?","answer":"Micro-batch with a processing-time trigger covers most latency needs (seconds to minutes) with full operator support. Continuous processing targets millisecond latency with a restricted operator set and is rarely the right trade. If latency requirements are minutes, availableNow on a schedule may be simpler and cheaper than an always-on stream."},{"question":"What happens if I delete the checkpoint?","answer":"The query forgets committed offsets and state, and restarts from startingOffsets \u2014 replaying history into your sink. With an idempotent sink that is a recoverable, if expensive, event; without one it duplicates data. Checkpoint changes are also needed when you change stateful query logic incompatibly, which is why checkpoint management belongs in the deployment runbook."}],"relatedSlugs":["pyspark","snowflake-streams-tasks-interview","snowflake-best-practices","databricks","airflow-essentials"],"relatedArticles":["/articles/snowflake-streams-offset-how-they-work","/articles/dynamic-airflow-dags-snowflake-metadata"]},{"slug":"slowly-changing-dimensions","title":"Slowly Changing Dimensions Cheat Sheet","shortDescription":"SCD types 0-7 compared, Type 2 merge patterns, dbt snapshots, effective dating, and late-arriving dimension handling.","category":"architecture","difficulty":"Advanced","lastUpdated":"2026-12-19","intro":"Slowly changing dimensions are where dimensional modelling meets time, and where more warehouse bugs hide than in any fact table. The question is always the same \u2014 when a customer's region, a product's category, or an employee's manager changes, what should reports about the past show? Type 1 overwrites and rewrites history; Type 2 versions the row with effective dates and preserves it; Type 3 keeps a previous-value column for one step of history; hybrids combine them per attribute. The modelling judgement is per attribute, not per table: a corrected typo should overwrite, a territory reassignment that affects commission history must version, and a current-segment flag used for today's targeting should be available without a date join. Choosing Type 2 for everything because it is 'correct' produces dimensions nobody can query; choosing Type 1 for everything produces restated history nobody can explain.\n\nImplementation is where the second set of traps lives. A Type 2 merge must close the current row and insert the new version atomically, handle multiple changes arriving in one batch in source order, survive replays without creating duplicate versions, and cope with late-arriving changes that insert a version in the middle of history and re-stitch the effective-date chain. dbt snapshots automate the common case well, but you still own the strategy choice (timestamp versus check columns), hard-delete handling, and the surrogate key design that facts join on. Facts, meanwhile, must join to the dimension version effective at event time \u2014 or deliberately to the current version \u2014 and that choice belongs in the model documentation, not in each analyst's head.\n\nThis sheet compares SCD types, gives the Type 2 merge pattern in SQL and dbt snapshot form, covers effective-dating conventions (half-open intervals, high-date sentinels, current-row flags), and the edge cases: late-arriving dimensions with inferred members, out-of-order updates, and attribute-level hybrid designs. It is the reference for the interview question and the production bug alike.","whenToUse":{"use":["You model dimensions whose attributes change over time","You need Type 2 merge SQL or dbt snapshot configuration","Reports disagree about history after a dimension update","You are preparing for dimensional modelling interviews"],"avoid":["You need general star-schema design \u2014 see the Data Modeling sheet","You need dbt incremental models rather than snapshots \u2014 see the dbt sheets","You need CDC infrastructure rather than dimension semantics"]},"sections":[{"title":"SCD Types Compared","type":"table","columns":["Type","Behaviour","Use when"],"items":[["Type 0","Never changes; original value kept forever","Immutable attributes: birth date, original signup channel"],["Type 1","Overwrite in place; history restated","Corrections and attributes where only current value matters"],["Type 2","New versioned row with effective dates; full history","Attributes that affect historical reporting: territory, segment, manager"],["Type 3","Previous-value column alongside current","One step of history suffices: previous territory for transition reporting"],["Type 4","History in a separate mini-dimension / history table","Rapidly changing attributes split from the main dimension"],["Type 6 (hybrid)","Type 1 + 2 + 3: versioned rows plus current-value columns on each","Query both as-was and as-is without a self-join"],["Type 7","Surrogate key for version plus natural key for current lookup","Facts carry both keys; reporting chooses history or current"],["Mini-dimension","Band rapidly changing attributes into a small dimension","Credit score bands, age bands changing faster than the main dimension"]]},{"title":"Type 2 Design Conventions","type":"table","columns":["Element","Convention","Notes"],"items":[["Surrogate key","One per version row; facts store it","Natural key repeats across versions; never join facts on natural key alone for history"],["Effective dates","valid_from / valid_to as half-open [from, to) intervals","Half-open avoids boundary double-matches; to = next version's from"],["Current row","valid_to = '9999-12-31' sentinel plus is_current flag","Sentinel simplifies joins; flag simplifies filters; keep both consistent"],["Change detection","Hash of tracked attributes, or check-columns list","Hash all Type 2 attributes; untracked attributes update Type 1 style"],["Grain statement","One row per natural key per version","Write it in the model docs; half of SCD bugs are grain confusion"],["Unknown member","Reserved row (key -1) for missing dimensions","Facts never fail to join; orphan rate becomes measurable"],["Inferred member","Placeholder dimension row created from fact arrival","Late dimension data later updates the placeholder in place"],["Audit columns","source_updated_at, loaded_at, batch id","Reconstructing why a version exists requires provenance"]]},{"title":"Type 2 Merge Pattern","type":"table","columns":["Step","SQL shape","Notes"],"items":[["Stage changes","Dedupe source to latest row per natural key in batch","Multiple in-batch changes need source-order handling, not just latest"],["Detect changes","Join staging to current dimension rows; compare attribute hash","New keys, changed keys, unchanged keys split here"],["Close changed rows","UPDATE dim SET valid_to = staging.effective_from, is_current = false WHERE ...","Close at the change's effective time, not load time, when source provides it"],["Insert new versions","INSERT new rows with valid_from = effective_from, valid_to = sentinel","Same transaction as the close; never leave two current rows"],["Type 1 attributes","UPDATE all versions' Type 1 columns from staging","Hybrid tables: current-value columns stay current on every version"],["Hard deletes","Flag or close rows whose keys vanished from a full extract","Only valid with full snapshots; incremental feeds need delete events"],["Replay safety","Merge keyed on natural key + effective_from; hash compare","Re-running a batch must not create duplicate versions"],["Late-arriving change","Insert version mid-chain; adjust neighbours' valid_to/from","The hard case: re-stitch intervals and consider fact re-pointing"]]},{"title":"dbt Snapshots & Fact Joins","type":"table","columns":["Operation","Syntax / pattern","Notes"],"items":[["Snapshot config","{% snapshot dim_customer %} config(strategy='timestamp', updated_at='updated_at', unique_key='customer_id')","Timestamp strategy needs a reliable updated_at; check strategy compares columns"],["Check strategy","strategy='check', check_cols=['region','segment']","For sources without trustworthy timestamps; detects changes by value"],["Hard deletes","invalidate_hard_deletes=true","Closes rows missing from the snapshot source; full-extract sources only"],["Snapshot columns","dbt_valid_from, dbt_valid_to, dbt_scd_id","dbt manages the chain; do not hand-edit snapshot tables"],["Fact join as-was","JOIN dim ON fact.customer_id = dim.customer_id AND fact.event_ts >= dim.valid_from AND fact.event_ts < dim.valid_to","Half-open interval join; index/cluster on key plus dates"],["Fact join as-is","JOIN dim ON fact.customer_id = dim.customer_id AND dim.is_current","Current-attribute reporting; label it clearly in the model"],["Point-in-time correctness","Dimension version effective at event time, not load time","Backfilled facts must join historical versions"],["Testing SCD","No overlapping intervals; exactly one current row per key","Singular tests for overlap and current-row uniqueness"]]},{"title":"dbt Snapshot for a Type 2 Dimension","type":"code","language":"sql","code":"{% snapshot dim_customer_snapshot %}\n{{ config(\n    target_schema='snapshots',\n    unique_key='customer_id',\n    strategy='timestamp',\n    updated_at='updated_at',\n    invalidate_hard_deletes=true\n) }}\nSELECT customer_id, region, segment, manager_id, updated_at\nFROM {{ source('crm', 'customers') }}\n{% endsnapshot %}\n-- Facts then join the version effective at event time:\n-- JOIN dim_customer_snapshot d\n--   ON f.customer_id = d.customer_id\n--  AND f.event_ts >= d.dbt_valid_from\n--  AND f.event_ts <  COALESCE(d.dbt_valid_to, '9999-12-31')"},{"title":"Practitioner Tips","type":"tips","items":["Decide SCD type per attribute, not per table; document the choice in the model","Half-open [valid_from, valid_to) intervals with a high-date sentinel and is_current flag","Close and insert versions in one transaction; never leave two current rows","Make merges replay-safe: natural key plus effective date plus attribute hash","Facts join as-was or as-is deliberately, and the model name/docs say which","Reserve unknown/inferred member rows so facts always join and orphans are measurable","Test for overlapping intervals and exactly one current row per key","Handle late-arriving changes by re-stitching the chain, not appending at the end"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"One current row per key","detail":"Tested continuously, not assumed","checked":true},{"label":"No overlapping intervals","detail":"Singular test on the version chain","checked":true},{"label":"Attribute-level SCD choices documented","detail":"Type per attribute with rationale","checked":true},{"label":"Replay-safe merge","detail":"Re-running a batch creates no duplicate versions","checked":true},{"label":"Unknown member present","detail":"Facts join always; orphan rate monitored","checked":true},{"label":"Hard-delete policy stated","detail":"Invalidate or retain, per source type","checked":true}]}],"faqs":[{"question":"Type 1 or Type 2 \u2014 how do I decide per attribute?","answer":"Ask what a report about last quarter should show. If the attribute's old value must explain historical facts \u2014 territory for commission, segment for cohort analysis \u2014 it is Type 2. If the change is a correction or only the current value is ever used \u2014 a fixed typo, a current contact email \u2014 Type 1 overwrite is right. Most real dimensions are hybrids: some attributes versioned, some overwritten, documented per column."},{"question":"Why half-open intervals for effective dates?","answer":"With [valid_from, valid_to), a fact at exactly the boundary timestamp matches exactly one version: the new one. Closed intervals with end-of-day timestamps create gaps and overlaps around boundaries and timezone conversions. The convention valid_to = next version's valid_from keeps the chain contiguous and the join condition simple."},{"question":"Timestamp or check strategy in dbt snapshots?","answer":"Timestamp strategy when the source has a reliable updated_at that changes on every relevant update \u2014 it is efficient and captures effective time. Check strategy when no trustworthy timestamp exists; dbt compares listed columns and stamps changes with snapshot time, which means effective dates reflect detection time, not true change time. Never use timestamp strategy on an updated_at that only some updates touch."},{"question":"How do late-arriving dimension changes work?","answer":"A change effective last month arriving today must be inserted into the middle of the version chain: the new version takes its interval, neighbours' valid_from/valid_to are adjusted, and facts in that window may need re-pointing to the correct surrogate key. Appending it as the current version corrupts both history and current state. This is the case snapshot tools handle least automatically \u2014 design for it explicitly if your source produces late changes."},{"question":"What is an inferred member?","answer":"When a fact arrives before its dimension row, you create a placeholder dimension row with the natural key and unknown attributes so the fact can join, then update the placeholder when real dimension data lands. It keeps fact loads unblocked and makes late-dimension rates measurable, at the cost of reports temporarily showing unknown attributes."},{"question":"Why do facts store the surrogate key instead of joining on natural key and date every time?","answer":"The surrogate key pins the exact dimension version that was effective for the fact, making joins simple equality joins and insulating facts from later dimension corrections. Date-range joins at query time are slower and re-derive history differently if the dimension chain is later repaired. Store both keys if you also need current-attribute reporting (the Type 7 pattern)."}],"relatedSlugs":["data-modeling","dbt-best-practices","dbt-commands","snowflake-sql","sql-window-functions"],"relatedArticles":["/articles/dbt-projects-snowflake-structure","/articles/snowflake-dbt-projects-airflow-orchestration"]},{"slug":"dagster-essentials","title":"Dagster Essentials Cheat Sheet","shortDescription":"Dagster assets, ops, jobs, schedules, sensors, partitions, resources, and IO managers for data pipelines.","category":"orchestration","difficulty":"Intermediate","lastUpdated":"2026-12-19","intro":"Dagster's bet is that data pipelines should be organised around assets \u2014 the tables, files and models you produce \u2014 rather than tasks that happen to run. You declare an asset with its upstream dependencies, and Dagster derives the graph, tracks materialisations, and gives you lineage, freshness and a catalog of what exists and when it last updated. For teams whose Airflow DAGs have become an unreadable web of operators passing file paths through XCom, that inversion is the appeal: the unit of work is a dataset with a schema and owners, testing is ordinary Python, and backfilling a partition is a first-class operation instead of a manual DAG run with edited dates.\n\nThe judgement is whether that model fits your estate. Dagster shines for Python-centric analytics engineering \u2014 dbt models as assets, partitioned ingestion, software-defined assets with checks \u2014 and its asset checks, sensors and declarative automation (materialise when upstream updates or a freshness policy demands) cover patterns that take real work elsewhere. It is less obviously right when the estate is mostly external systems triggered in sequence, when the team thinks in schedules rather than datasets, or when a managed Airflow already runs everything adequately; migrating orchestrators for elegance alone rarely pays. The concepts still transfer: assets versus ops, resources for external systems, IO managers for storage, partitions and backfills, run configuration and secrets.\n\nThis sheet covers the asset/op/job vocabulary, partitions and backfills, schedules and sensors, resources and IO managers, asset checks, and the operational surface \u2014 runs, retries, concurrency limits, and deployment shapes. Code is Python throughout, since that is the medium; the notes flag the traps, including asset keys versus names, partition mapping surprises, and IO managers quietly deciding where your data actually lands.","whenToUse":{"use":["You build Python data pipelines and want asset-based orchestration","You are evaluating Dagster against Airflow or Prefect","You need partitions, backfills, sensors or asset checks reference","You run dbt models as Dagster assets"],"avoid":["You need Airflow operator reference \u2014 see the Airflow sheets","You need a managed-service comparison rather than Dagster concepts","Your pipelines are mostly external-system triggers with no Python logic"]},"sections":[{"title":"Core Concepts","type":"table","columns":["Concept","What it means","Notes"],"items":[["Asset","A persistent data object (table, file, model) produced by a function","Dependencies declared via inputs; Dagster derives the graph"],["Op","A unit of computation without a persistent output identity","For steps that are actions, not datasets"],["Job","A selection of assets/ops to materialise together","Jobs are execution units; assets are the catalog"],["Asset key","Namespaced identity, e.g. ['warehouse','fct_orders']","Keys, not function names, are identity across code locations"],["Materialisation","One production of an asset, with metadata","Row counts, partitions and timestamps recorded per materialisation"],["Resource","Configured connection to an external system (warehouse, API)","Injected into assets; swapped per environment for testing"],["IO manager","Decides where asset outputs are stored/loaded","Default pickle IO is for dev; production uses warehouse/file IO managers"],["Code location","A deployable unit of definitions (gRPC server)","Teams deploy independently; keys must not collide across locations"]]},{"title":"Assets, Partitions & Backfills","type":"table","columns":["Operation","Syntax / pattern","Notes"],"items":[["Basic asset","@asset def fct_orders(raw_orders): ...","Parameter name declares the upstream dependency"],["Asset with metadata","@asset(group_name='marts', owners=['team:data'])","Groups and owners drive the catalog UI and accountability"],["Daily partitions","@asset(partitions_def=DailyPartitionsDefinition(start_date='2026-01-01'))","Each partition materialises independently; context.partition_key inside"],["Static partitions","StaticPartitionsDefinition(['EU','US','APAC'])","Region/source partitions; combine with time via MultiPartitionsDefinition"],["Partition mapping","PartitionMapping on asset dependencies","Daily upstream feeding hourly downstream needs an explicit mapping"],["Backfill","Launch backfill over a partition range from UI/CLI","One run per partition or batched; concurrency limits protect warehouses"],["Freshness policy","FreshnessPolicy(maximum_lag_minutes=...) / declarative automation","Materialise when stale or when upstream updates, not just on schedule"],["dbt assets","@dbt_assets(manifest=...) with DbtCliResource","Each dbt model becomes an asset with lineage from the manifest"]]},{"title":"Schedules, Sensors & Automation","type":"table","columns":["Mechanism","Syntax / pattern","Notes"],"items":[["Schedule","@schedule(cron_schedule='0 6 * * *', job=...)","Time-based; timezone explicit in the definition"],["Sensor","@sensor(job=...) polling for files/events","Return RunRequest with run_key for idempotent triggering"],["Asset sensor","@asset_sensor(asset_key=..., job=...)","Trigger downstream work when an asset materialises"],["Declarative automation","AutomationCondition.eager() / on_cron / freshness-based","Assets materialise when conditions hold; replaces many hand-built sensors"],["Run status sensor","@run_status_sensor for failure alerting","Alerting hooks without wrapping every job"],["Idempotent run keys","run_key=f'orders-{partition}'","Same key never launches twice; essential for sensors"],["Cursor","Sensor cursor persists between evaluations","Track processed files/offsets without re-scanning everything"],["Schedule vs automation","Cron for external cadence; automation for data-driven","Mixing both on one asset causes double materialisations \u2014 pick one"]]},{"title":"Checks, Testing & Operations","type":"table","columns":["Operation","Syntax / pattern","Notes"],"items":[["Asset check","@asset_check(asset=fct_orders) returning AssetCheckResult","Quality gates attached to assets; blocking checks stop downstream"],["Unit test an asset","Call the function with test inputs/resources","Assets are Python functions; no scheduler needed to test logic"],["Materialise in test","materialize([asset], resources={...})","In-process execution for integration tests"],["Retries","RetryPolicy(max_retries=3, delay=60) on ops/assets","Retry transient failures; do not retry data-quality failures"],["Concurrency limits","Run queue / concurrency keys per job or asset","Protect warehouse slots during backfills"],["Secrets / config","EnvVar('SNOWFLAKE_PASSWORD') in resources","Config per environment; secrets never in code"],["Run monitoring","Runs UI, asset catalog, freshness views","Stale assets and failed checks are visible without log diving"],["Deployment","Dagster+ (managed) or self-hosted webserver + daemon","Daemon runs schedules/sensors; user code in code locations"]]},{"title":"Partitioned Asset With a Check","type":"code","language":"python","code":"from dagster import asset, asset_check, AssetCheckResult, DailyPartitionsDefinition\n\ndaily = DailyPartitionsDefinition(start_date=\"2026-01-01\")\n\n@asset(partitions_def=daily, group_name=\"marts\", owners=[\"team:data\"])\ndef fct_orders(context, raw_orders):\n    day = context.partition_key\n    df = transform(raw_orders, day)\n    context.add_output_metadata({\"rows\": len(df), \"partition\": day})\n    return df\n\n@asset_check(asset=fct_orders, blocking=True)\ndef orders_not_empty(fct_orders):\n    return AssetCheckResult(passed=len(fct_orders) > 0,\n                            metadata={\"rows\": len(fct_orders)})"},{"title":"Practitioner Tips","type":"tips","items":["Model datasets as assets; reserve ops for actions without persistent outputs","Give assets owners, groups and descriptions \u2014 the catalog is only useful if maintained","Use run_keys on sensors so duplicate evaluations never double-trigger","Pick one triggering model per asset: schedule, sensor, or declarative automation","Attach blocking asset checks for quality gates that must stop downstream work","Set concurrency limits before the first big backfill hits the warehouse","Swap resources per environment so assets test without production systems","Choose IO managers deliberately; they decide where data actually lands"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"Assets have owners and checks","detail":"Catalog maintained; blocking checks on tier-1 assets","checked":true},{"label":"Partitions and backfills tested","detail":"Backfill a range in staging before production need","checked":true},{"label":"Sensors idempotent","detail":"run_keys and cursors prevent duplicate runs","checked":true},{"label":"Concurrency limits set","detail":"Backfills cannot saturate the warehouse","checked":true},{"label":"Secrets via environment","detail":"Resources read EnvVar; nothing hard-coded","checked":true},{"label":"Freshness visible","detail":"Stale assets alert before stakeholders notice","checked":true}]}],"faqs":[{"question":"How is Dagster different from Airflow?","answer":"Airflow organises work as tasks in a DAG; Dagster organises it as assets \u2014 datasets with declared dependencies \u2014 and derives execution from the asset graph. That gives lineage, materialisation history, partition-aware backfills and freshness tracking as native concepts. Airflow remains stronger where work is mostly triggering external systems in sequence; Dagster fits Python/dbt-centric analytics engineering."},{"question":"Asset or op \u2014 which do I write?","answer":"An asset when the step produces a persistent dataset others depend on \u2014 a table, file or model. An op when it is an action without a dataset identity: sending a notification, calling an API, cleaning up. Most data pipelines are mostly assets; reaching for ops everywhere recreates task-based thinking inside Dagster."},{"question":"How do backfills work with partitions?","answer":"Each partition (a day, a region) materialises independently, so a backfill launches runs over a partition range, respecting concurrency limits and partition mappings to upstream assets. Because the asset function receives its partition key, the same code handles daily runs and historical reprocessing \u2014 no date-edited DAG runs."},{"question":"What do IO managers actually decide?","answer":"Where an asset's output is stored and how downstream assets load it: pickle files locally, Parquet in object storage, or a warehouse table via a database IO manager. They are the storage contract of your pipeline. The default local IO manager is for development; production choices determine format, location and whether downstream reads hit the warehouse or files."},{"question":"Schedules, sensors, or declarative automation?","answer":"Schedules for fixed external cadences, sensors for external events (a file lands, an API signals readiness), and declarative automation when materialisation should follow data conditions \u2014 upstream updated, freshness policy breached. Automation conditions replace much hand-written sensor logic for asset-to-asset triggering. Use one model per asset to avoid double runs."},{"question":"Can I run dbt models as Dagster assets?","answer":"Yes: the dbt integration reads the dbt manifest and exposes each model (and source) as an asset with lineage, so dbt transforms sit in the same graph as ingestion and downstream assets, with checks and freshness unified. It is one of the most common Dagster adoption paths for analytics engineering teams."}],"relatedSlugs":["airflow-essentials","airflow-best-practices","dbt-best-practices","dbt-commands","python-for-data-engineers"],"relatedArticles":["/articles/snowflake-dbt-projects-airflow-orchestration","/articles/dynamic-airflow-dags-snowflake-metadata"]},{"slug":"clickhouse-for-data-engineers","title":"ClickHouse Cheat Sheet for Data Engineers","shortDescription":"ClickHouse for data engineers: MergeTree design, ORDER BY and partitioning, materialized views, mutations, and query tuning.","category":"sql","difficulty":"Intermediate","lastUpdated":"2026-12-19","intro":"ClickHouse is a columnar OLAP database built for one job: scanning and aggregating very large event and fact tables fast, usually for product analytics, observability, and real-time dashboards. It is not a general-purpose warehouse replacement and it is certainly not an OLTP database. The mental shift from Snowflake or BigQuery is that physical design is your responsibility again. There is no invisible clustering service quietly fixing a bad layout; the ORDER BY key you choose at CREATE TABLE time decides which queries are fast, which are merely possible, and which will scan far more data than they should. Get that key right, batch your inserts, and ClickHouse feels almost unfairly quick. Get it wrong and no amount of query rewriting rescues you.\n\nTwo judgements dominate everything else. First, ORDER BY is both the sort order and the primary index: put the columns you filter on most selectively and most often first, typically tenant or entity id before event time, or event time first when nearly every query is a recent time range across all entities. PARTITION BY is a coarser tool for data management, TTL, and dropping old months, not a substitute for a good sort key; over-partitioning creates many small parts and merge pressure. Second, inserts are happiest in large batches. Each insert creates a part that background merges must later combine, so row-by-row inserts from an application are an anti-pattern; buffer in Kafka, a file, or an ingestion service and insert thousands of rows at a time, or use asynchronous inserts deliberately.\n\nThis sheet covers the MergeTree family, deduplication with ReplacingMergeTree, aggregating materialized views, TTL and codecs, mutations, and the system tables that tell you what a query actually read. Where ClickHouse semantics surprise warehouse engineers, such as eventual deduplication and asynchronous ALTER updates, the notes column says so plainly.","whenToUse":{"use":["You serve product analytics, event data, or real-time dashboards from ClickHouse","You are designing MergeTree tables and choosing ORDER BY, PARTITION BY, and TTL","You ingest from Kafka or files and need deduplication and aggregation patterns","You are tuning slow queries with system.query_log and part statistics"],"avoid":["You need transactional row updates or joins as the core workload; use an OLTP store","You need a managed warehouse with separation of storage and compute; see the Snowflake and BigQuery sheets","You need lakehouse table-format design rather than a serving database; see the Iceberg and Delta sheets"]},"sections":[{"title":"MergeTree Table Design","type":"table","columns":["Choice","Syntax","Notes"],"items":[["Basic MergeTree","CREATE TABLE events (ts DateTime, user_id UInt64, event String) ENGINE = MergeTree ORDER BY (user_id, ts);","ORDER BY is the primary index; there is no separate index to add later"],["Monthly partitioning","PARTITION BY toYYYYMM(ts)","Good for TTL drops and partition pruning; avoid daily partitions on low-volume tables"],["ReplacingMergeTree","ENGINE = ReplacingMergeTree(updated_at) ORDER BY id","Duplicates collapse during merges, eventually; reads may see both versions until then"],["Force deduplication on read","SELECT * FROM t FINAL WHERE id = 42","FINAL merges at query time; correct but expensive on large tables"],["AggregatingMergeTree","ENGINE = AggregatingMergeTree ORDER BY (day, country)","Stores AggregateFunction states; read with -Merge combinators such as uniqMerge"],["SummingMergeTree","ENGINE = SummingMergeTree ORDER BY (day, sku)","Sums numeric columns during merges; unsuitable when you need row-level detail"],["TTL expiry","TTL ts + INTERVAL 13 MONTH","Expired rows are removed during merges; TTL can also move data to colder storage"],["Column codec","amount Float64 CODEC(ZSTD(3)), ts DateTime CODEC(Delta, ZSTD)","Delta and Gorilla suit monotonic and float series; test compression against scan cost"]]},{"title":"Ingestion & Deduplication","type":"table","columns":["Pattern","Syntax / option","Notes"],"items":[["Batch insert","INSERT INTO events FORMAT JSONEachRow","Send thousands of rows per insert; each insert creates a part to merge"],["Insert from file or S3","INSERT INTO t SELECT * FROM s3('https://.../data.parquet','Parquet')","Table functions read external files without a separate load step"],["Kafka engine table","ENGINE = Kafka SETTINGS kafka_broker_list='...', kafka_topic_list='events', kafka_format='JSONEachRow'","Pair with a materialized view that writes into a MergeTree target"],["Asynchronous inserts","SET async_insert = 1, wait_for_async_insert = 1","Server buffers small inserts; waiting preserves error visibility"],["Idempotent block insert","SET insert_deduplication_token = 'batch-2026-12-19-01'","Replicated tables can drop a retried block with the same token"],["Latest row per key","SELECT argMax(status, updated_at) FROM t GROUP BY id","argMax avoids FINAL when you only need the newest value per key"],["Approximate distinct count","SELECT uniq(user_id), uniqExact(user_id) FROM events","uniq is HyperLogLog-based and fast; uniqExact is exact and heavier"],["Sampling","SELECT count() FROM events SAMPLE 0.1","Requires a sampling key in ORDER BY; results are estimates to scale up"]]},{"title":"Querying & Materialized Views","type":"table","columns":["Feature","Syntax","Notes"],"items":[["PREWHERE","SELECT * FROM events PREWHERE event = 'purchase' WHERE amount > 100","Filters on the cheapest selective column before reading the rest"],["Materialized view","CREATE MATERIALIZED VIEW mv TO daily_agg AS SELECT toDate(ts) AS day, count() AS n FROM events GROUP BY day","Fires on insert into the source; it does not backfill existing data"],["Projection","ALTER TABLE t ADD PROJECTION p (SELECT user_id, count() GROUP BY user_id)","An alternative sort order stored inside the table; costs extra storage and merge work"],["Skip index","ALTER TABLE t ADD INDEX idx TYPE bloom_filter GRANULARITY 4","Helps selective filters on non-key columns; measure before keeping it"],["Array expansion","SELECT arrayJoin(tags) AS tag, count() FROM t GROUP BY tag","One row per element, like UNNEST in warehouse SQL"],["Conditional aggregation","SELECT countIf(event='purchase'), sumIf(amount, event='purchase') FROM events","The -If combinator avoids verbose CASE expressions"],["Window functions","SELECT row_number() OVER (PARTITION BY user_id ORDER BY ts) FROM events","Supported, but prefer argMax and aggregation patterns where they fit"],["Join caution","SELECT ... FROM facts ANY LEFT JOIN dim USING (id)","ANY returns one match per key; large-to-large joins need design, not hope"]]},{"title":"Operations & Tuning","type":"table","columns":["Operation","Syntax","Notes"],"items":[["Mutation update","ALTER TABLE t UPDATE status = 'x' WHERE id = 42","Asynchronous rewrite of parts; poll system.mutations for completion"],["Lightweight delete","DELETE FROM t WHERE id = 42","Marks rows deleted without a full rewrite in recent versions; still not OLTP behaviour"],["Query log","SELECT query, read_rows, read_bytes, query_duration_ms FROM system.query_log WHERE type='QueryFinish' ORDER BY event_time DESC LIMIT 20","First stop for tuning: see what was actually read, not what you hoped"],["Part statistics","SELECT partition, count() AS parts, sum(rows) FROM system.parts WHERE active AND table='events' GROUP BY partition","Many small parts signal insert batches that are too small"],["Force a merge","OPTIMIZE TABLE t PARTITION '202612' FINAL","Expensive; a diagnostic or pre-archive step, never a scheduled habit"],["Distributed table","ENGINE = Distributed(cluster, db, events_local, cityHash64(user_id))","Sharding key decides data placement; choose it for your dominant query"],["Settings profile","SET max_execution_time = 30, max_bytes_to_read = 10000000000","Guardrails stop one dashboard query from monopolising the cluster"],["Backup","BACKUP TABLE events TO Disk('backups','events-2026-12-19')","Native backup to disk or object storage; test restore, not just backup"]]},{"title":"Deduplicated Events With a Daily Aggregate","type":"code","language":"sql","code":"CREATE TABLE events_raw (\n  event_id UUID,\n  user_id UInt64,\n  ts DateTime CODEC(Delta, ZSTD),\n  event LowCardinality(String),\n  amount Decimal(18, 2),\n  updated_at DateTime\n) ENGINE = ReplacingMergeTree(updated_at)\nPARTITION BY toYYYYMM(ts)\nORDER BY (user_id, ts, event_id)\nTTL ts + INTERVAL 13 MONTH;\n\nCREATE TABLE daily_agg (\n  day Date,\n  event LowCardinality(String),\n  events AggregateFunction(count),\n  users AggregateFunction(uniq, UInt64),\n  revenue AggregateFunction(sum, Decimal(18, 2))\n) ENGINE = AggregatingMergeTree\nORDER BY (day, event);\n\nCREATE MATERIALIZED VIEW events_daily_mv TO daily_agg AS\nSELECT toDate(ts) AS day, event,\n       countState() AS events,\n       uniqState(user_id) AS users,\n       sumState(amount) AS revenue\nFROM events_raw\nGROUP BY day, event;\n\n-- Read the aggregate back\nSELECT day, event, countMerge(events), uniqMerge(users), sumMerge(revenue)\nFROM daily_agg\nWHERE day >= today() - 30\nGROUP BY day, event\nORDER BY day, event;"},{"title":"Practitioner Tips","type":"tips","items":["Design ORDER BY from your top five queries, not from the source schema","Batch inserts; if producers cannot, buffer through Kafka or async inserts","Use LowCardinality for repeated strings such as event names and country codes","Treat FINAL as a correctness tool with a cost, and prefer argMax for latest-value reads","Backfill materialized views explicitly; they only see new inserts","Watch part counts per partition as an ingestion health metric","Set query guardrails per user or profile before opening dashboards to everyone","Test TTL and codec choices on real data volume, not on a sample table"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"ORDER BY reviewed against top queries","detail":"Sort key matches dominant filters; partition key is coarse and time-based","checked":true},{"label":"Insert batching enforced","detail":"Producers batch or buffer; part counts stay healthy","checked":true},{"label":"Deduplication semantics documented","detail":"Team knows ReplacingMergeTree is eventual and when FINAL is required","checked":true},{"label":"Materialized views backfilled","detail":"Historical data loaded explicitly and reconciled","checked":true},{"label":"TTL and retention agreed","detail":"Expiry matches product and compliance needs","checked":true},{"label":"Query guardrails set","detail":"Timeouts and read limits protect the cluster from runaway queries","checked":true}]}],"faqs":[{"question":"Is ClickHouse a replacement for Snowflake or BigQuery?","answer":"Usually it complements them. ClickHouse excels at low-latency aggregation over event data for dashboards and product analytics, where you control physical design. A warehouse is better for governed, multi-team analytics with elastic compute, complex joins, and many concurrent ad-hoc users. Many teams land and model in a warehouse or lakehouse, then publish a serving copy to ClickHouse."},{"question":"Why are my ReplacingMergeTree duplicates still visible?","answer":"Because deduplication happens during background merges, not at insert time. Until the parts containing both versions merge, a plain SELECT can return both rows. Use FINAL for correctness-sensitive reads, argMax for latest-value-per-key queries, or design reads to tolerate the window. If duplicates must never be visible, the table design or engine choice needs revisiting."},{"question":"How should I choose ORDER BY versus PARTITION BY?","answer":"ORDER BY is the primary index and sort order, so it should start with the columns your queries filter on most often and selectively. PARTITION BY is for data management: dropping old months, TTL, and coarse pruning. A common shape is PARTITION BY month with ORDER BY (tenant_id, event_time). Too many partitions hurt merges and metadata, so partition coarsely."},{"question":"Why are inserts slow or merges falling behind?","answer":"Almost always because inserts are too small and too frequent. Every insert creates a part, and merges must combine parts faster than you create them. Batch thousands of rows per insert, buffer through Kafka, or enable asynchronous inserts with waiting so errors stay visible. Check system.parts for part counts per partition to confirm."},{"question":"When should I use a materialized view instead of querying raw events?","answer":"When the same aggregation is queried repeatedly at dashboard latency and the raw table is large. The view maintains pre-aggregated states on insert, so reads touch far fewer rows. Remember it does not backfill history, and corrections to old rows do not automatically fix aggregates, so pair it with a backfill and reconciliation plan."},{"question":"Does ClickHouse support updates and deletes like Postgres?","answer":"Not in the OLTP sense. ALTER TABLE UPDATE and DELETE are mutations that rewrite parts asynchronously, and lightweight deletes mark rows for removal. They suit occasional corrections and compliance deletions, not high-frequency transactional updates. If your workload is many small row updates with immediate consistency, keep that data in an OLTP store and publish changes to ClickHouse."}],"relatedSlugs":["trino-sql","duckdb-for-data-engineers","apache-iceberg","kafka-for-data-engineers","data-modeling"],"relatedArticles":["/articles/duckdb-vs-spark-when-to-switch","/articles/medallion-architecture-reconsidered"]},{"slug":"apache-hudi","title":"Apache Hudi Cheat Sheet for Data Engineers","shortDescription":"Apache Hudi for data engineers: copy-on-write vs merge-on-read, upserts, compaction, clustering, and incremental queries.","category":"architecture","difficulty":"Advanced","lastUpdated":"2026-12-19","intro":"Apache Hudi is a lakehouse table format whose original problem was very specific: how do you upsert into Parquet files on object storage, at scale, without rewriting entire partitions for every late or corrected record? That upsert-first heritage still shapes it. Where Iceberg emphasises a clean table specification and Delta grew out of the Databricks ecosystem, Hudi leans into record-level indexing, incremental processing, and the machinery to keep a frequently updated table healthy: compaction, clustering, cleaning, and a timeline of instants that records every action taken on the table. If your pipeline is CDC into a lake, or streaming upserts that downstream jobs consume incrementally, Hudi deserves a serious look.\n\nThe first decision is table type. Copy-on-write rewrites data files on each update, giving fast, simple reads and slower writes. Merge-on-read writes delta logs and merges at read time or during compaction, giving fast writes and more complex reads, with a read-optimised view that skips unmerged logs. The second decision is identity: every record needs a stable record key, a partition path, and a precombine field, usually an update timestamp, that decides which version wins when duplicates arrive. Get identity wrong and upserts silently produce duplicates or drop corrections, and no amount of compaction fixes a modelling error.\n\nThis sheet covers write operations and their Spark options, index choices, the timeline and table services, incremental queries for downstream pipelines, and the operational checks that keep a Hudi table from degrading. It assumes you already know why you are choosing a table format; the Iceberg and Delta sheets cover the alternatives.","whenToUse":{"use":["You upsert CDC or streaming updates into Parquet on object storage","You need incremental queries so downstream jobs process only changed records","You run Spark or Flink writers and must tune compaction, clustering, and cleaning","You are evaluating Hudi against Iceberg and Delta Lake for a lakehouse"],"avoid":["You need a format-neutral table specification first; see the Apache Iceberg sheet","You are standardised on Databricks; see the Delta Lake sheets","You need dimension history semantics rather than file-level upserts; see Slowly Changing Dimensions"]},"sections":[{"title":"Table Types & Identity","type":"table","columns":["Choice","Syntax / option","Notes"],"items":[["Copy-on-write","hoodie.datasource.write.table.type = COPY_ON_WRITE","Updates rewrite Parquet files; reads are simple and fast, writes cost more"],["Merge-on-read","hoodie.datasource.write.table.type = MERGE_ON_READ","Updates go to delta logs; compaction merges them into base files later"],["Record key","hoodie.datasource.write.recordkey.field = order_id","Stable unique identity per record; changing it later is a migration"],["Partition path","hoodie.datasource.write.partitionpath.field = order_date","Directory partitioning; keep cardinality moderate to avoid tiny files"],["Precombine field","hoodie.datasource.write.precombine.field = updated_at","Decides which duplicate wins; must increase with every newer version"],["Hive-style partitioning","hoodie.datasource.write.hive_style_partitioning = true","Writes order_date=2026-12-19 directories for engine compatibility"],["Payload class","hoodie.datasource.write.payload.class = ...OverwriteWithLatestAvroPayload","Default keeps the latest by precombine; custom payloads handle deletes and merges"],["Delete marker","_hoodie_is_deleted = true","Soft-delete flag honoured by the default payload on upsert"]]},{"title":"Write Operations","type":"table","columns":["Operation","Syntax / option","Notes"],"items":[["Upsert","hoodie.datasource.write.operation = upsert","Index lookup finds existing records; the default for CDC workloads"],["Insert","hoodie.datasource.write.operation = insert","Skips index checks for known-new records; duplicates are your problem"],["Bulk insert","hoodie.datasource.write.operation = bulk_insert","Fast initial load with sorting; use for backfills and first loads"],["Delete","hoodie.datasource.write.operation = delete","Removes records by key; hard deletes still need cleaning to reclaim files"],["Insert overwrite partition","hoodie.datasource.write.operation = insert_overwrite","Replaces whole partitions, useful for full-refresh slices"],["Spark DataSource write","df.write.format('hudi').options(**opts).mode('append').save(path)","Append mode with upsert operation is the standard incremental pattern"],["Flink write","CREATE TABLE t (...) WITH ('connector'='hudi','table.type'='MERGE_ON_READ','write.operation'='upsert')","Flink suits streaming CDC; compaction runs as a separate service or inline"],["Schema evolution","Add nullable columns; set hoodie.schema.on.read.enable as needed","Compatible additions are fine; renames and type changes need care and testing"]]},{"title":"Indexes, Compaction & Clustering","type":"table","columns":["Mechanism","Syntax / option","Notes"],"items":[["Bloom index","hoodie.index.type = BLOOM","Default file-level pruning by record key; good general choice"],["Simple index","hoodie.index.type = SIMPLE","Joins incoming keys against the table; predictable but heavier at scale"],["Record-level index","hoodie.metadata.record.index.enable = true","Metadata-table index for fast key lookups on large tables"],["Compaction (MoR)","hoodie.compact.inline = true, hoodie.compact.inline.max.delta.commits = 5","Merges delta logs into base files; schedule it, do not let logs accumulate"],["Clustering","hoodie.clustering.inline = true with clustering plan strategy options","Rewrites files sorted by chosen columns to restore read performance"],["Cleaning","hoodie.cleaner.policy = KEEP_LATEST_COMMITS, hoodie.cleaner.commits.retained = 10","Deletes obsolete file versions; retention bounds time travel and rollback"],["File sizing","hoodie.parquet.max.file.size and small-file handling options","Aim for large Parquet files; many small files slow every reader"],["Metadata table","hoodie.metadata.enable = true","Speeds listing and statistics on object storage; keep it enabled"]]},{"title":"Reads: Incremental & Time Travel","type":"table","columns":["Query","Syntax","Notes"],"items":[["Snapshot read","spark.read.format('hudi').load(path)","Latest committed state; MoR merges logs at read time"],["Read-optimised view","spark.read.format('hudi').option('hoodie.datasource.query.type','read_optimized').load(path)","Base files only, skipping unmerged logs; faster but staler"],["Incremental query","option('hoodie.datasource.query.type','incremental').option('hoodie.datasource.read.begin.instanttime', last)","Returns records changed since an instant; the backbone of incremental pipelines"],["Incremental end bound","option('hoodie.datasource.read.end.instanttime', current)","Bound the window so reruns are deterministic"],["Time travel","option('as.of.instant', '20261219093000')","Reads the table as of a timeline instant within cleaner retention"],["Timeline inspection","hoodie-cli: connect, timeline show","Instants record commits, deltacommits, compaction, clustering, and cleaning"],["Partition pruning","Filter on the partition column in every query","Hudi prunes directories first, then files; unfiltered scans read everything"],["Downstream watermark","Persist the last processed instant after a successful run","Advance the watermark only after downstream writes commit"]]},{"title":"Spark CDC Upsert With Incremental Read","type":"code","language":"python","code":"from pyspark.sql import SparkSession\n\nspark = SparkSession.builder.appName(\"hudi-cdc-orders\").getOrCreate()\n\noptions = {\n    \"hoodie.table.name\": \"orders\",\n    \"hoodie.datasource.write.table.type\": \"MERGE_ON_READ\",\n    \"hoodie.datasource.write.operation\": \"upsert\",\n    \"hoodie.datasource.write.recordkey.field\": \"order_id\",\n    \"hoodie.datasource.write.partitionpath.field\": \"order_date\",\n    \"hoodie.datasource.write.precombine.field\": \"updated_at\",\n    \"hoodie.datasource.write.hive_style_partitioning\": \"true\",\n    \"hoodie.index.type\": \"BLOOM\",\n    \"hoodie.compact.inline\": \"true\",\n    \"hoodie.compact.inline.max.delta.commits\": \"5\",\n    \"hoodie.cleaner.commits.retained\": \"10\",\n    \"hoodie.metadata.enable\": \"true\",\n}\n\nchanges.write.format(\"hudi\").options(**options) \\\n    .mode(\"append\").save(\"s3://lake/orders\")\n\n# Downstream: only what changed since the last processed instant\nincremental = (spark.read.format(\"hudi\")\n    .option(\"hoodie.datasource.query.type\", \"incremental\")\n    .option(\"hoodie.datasource.read.begin.instanttime\", last_instant)\n    .load(\"s3://lake/orders\"))"},{"title":"Practitioner Tips","type":"tips","items":["Choose record key, partition path, and precombine field before the first write; they are hard to change","Use bulk_insert for initial loads and backfills, upsert for incremental change","Schedule compaction and clustering as first-class jobs with alerts, not afterthoughts","Keep cleaner retention long enough for rollback and incremental consumers to catch up","Watch file counts and sizes per partition; small files are the usual silent degradation","Persist downstream watermarks only after the downstream commit succeeds","Test deletes explicitly, including the soft-delete marker path your payload expects","Reconcile row counts against the source after the first CDC cycles, not months later"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"Identity fields agreed","detail":"Record key, partition path, and precombine field documented and stable","checked":true},{"label":"Table type chosen deliberately","detail":"CoW for read-heavy, MoR for write-heavy, with compaction planned for MoR","checked":true},{"label":"Table services scheduled","detail":"Compaction, clustering, and cleaning run with monitoring","checked":true},{"label":"Incremental consumers tested","detail":"Watermark advance and rerun behaviour verified","checked":true},{"label":"Retention set","detail":"Cleaner retention covers rollback and consumer lag","checked":true},{"label":"Reconciliation in place","detail":"Counts and checksums compared with the source system","checked":true}]}],"faqs":[{"question":"Copy-on-write or merge-on-read: how do I decide?","answer":"Copy-on-write rewrites files on update, so reads stay fast and simple while writes cost more; it suits read-heavy tables with moderate update rates. Merge-on-read appends delta logs for fast writes and merges during compaction or at read time; it suits high-frequency CDC and streaming upserts. If you choose merge-on-read, compaction scheduling is part of the design, not an optimisation."},{"question":"What does the precombine field actually do?","answer":"When two records share a record key, Hudi compares the precombine field, typically an update timestamp or sequence number, and keeps the larger one. If your source can emit out-of-order or equal timestamps for different versions, deduplicate upstream or add a tie-breaker, because Hudi will faithfully keep whichever record wins the comparison, even if it is the stale one."},{"question":"How do incremental queries help downstream pipelines?","answer":"An incremental query returns only records inserted or updated since a given timeline instant, so a downstream job processes changes instead of rescanning the table. You persist the last processed instant as a watermark and advance it after a successful run. Cleaner retention must exceed your worst consumer lag, or the changes a slow consumer needs may be cleaned away."},{"question":"Why is my Hudi table getting slower over time?","answer":"Usually file layout: many small files, uncompacted delta logs on merge-on-read tables, or data no longer sorted usefully after months of upserts. Check file counts and sizes, compaction backlog, and whether clustering is running. Table services exist precisely to counter this drift, but they only help if scheduled and monitored."},{"question":"How does Hudi handle deletes from CDC?","answer":"A delete can arrive as an explicit delete operation or as a record flagged with the soft-delete marker that the payload class honours during upsert. Either way the record disappears from snapshot reads, while old file versions remain until cleaning reclaims them. Test the exact path your CDC source emits, because a delete flag nobody configured is just another column."},{"question":"Hudi, Iceberg, or Delta Lake for a new lakehouse?","answer":"All three solve ACID table management on object storage. Hudi is strongest where record-level upserts and incremental consumption dominate. Iceberg emphasises an open specification and broad engine support. Delta is natural inside Databricks. Decide on your dominant workload, engine mix, and operational maturity, and validate with a realistic upsert and query benchmark on your own data."}],"relatedSlugs":["apache-iceberg","delta-lake","cdc-debezium","apache-paimon","spark-structured-streaming"],"relatedArticles":["/articles/delta-lake-vs-iceberg","/articles/cdc-snapshot-to-binlog-handoff-watermark-architecture"]},{"slug":"soda-data-quality","title":"Soda Data Quality (SodaCL) Cheat Sheet","shortDescription":"SodaCL cheat sheet: checks YAML, freshness and schema checks, thresholds, failed-row samples, and CI integration.","category":"bestpractices","difficulty":"Intermediate","lastUpdated":"2026-12-19","intro":"Soda is a data quality tool built around a deliberately small idea: quality checks should read like plain statements about a table, live in version control next to the pipeline, and run anywhere you can run a command. SodaCL, its checks language, expresses things like row_count between thresholds, missing_count on a column equals zero, or freshness of a timestamp within an hour, in YAML that a stakeholder can read without knowing SQL. Soda Core is the open-source scanner that executes those checks against a data source; Soda Cloud adds scheduling, alerting, and a shared view of results. For teams already running dbt, Soda often sits beside it: dbt tests guard model logic inside the project, while Soda checks sources, landing tables, and anything outside dbt's reach.\n\nThe practitioner judgements are about placement and thresholds. Checks earn their keep at boundaries: on raw landing tables before transformation spends money on bad data, on published marts before dashboards consume them, and on reference data that silently breaks joins when it goes stale. Thresholds should encode what you actually believe, with warn levels that page nobody but show drift, and fail levels that stop a pipeline or open an incident. A check that fails every week and gets ignored is worse than no check, because it trains the team to ignore the whole suite. Start with freshness, volume, uniqueness of keys, and missingness on critical columns; those four catch most real incidents.\n\nThis sheet covers SodaCL syntax for the checks you will actually write, configuration and scanning, failed-row investigation, and wiring scans into CI and orchestration so results gate promotion rather than decorating a dashboard.","whenToUse":{"use":["You want declarative YAML quality checks on warehouse or lake tables","You need freshness, volume, and schema checks on sources outside dbt","You are adding quality gates to CI or an orchestrator such as Airflow","You evaluated Soda against dbt tests or Great Expectations and chose Soda"],"avoid":["You only need tests inside a dbt project; see the dbt Tests sheet","You want a Python-first expectation framework; see the Great Expectations sheet","You need a general quality strategy before tooling; see Data Quality Testing"]},"sections":[{"title":"Core SodaCL Checks","type":"table","columns":["Check","Syntax","Notes"],"items":[["Row count range","checks for orders: - row_count between 1000 and 100000","Volume guard; set bounds from observed history, not guesses"],["Freshness","- freshness(created_at) < 1h","Age of the newest row; the single most valuable check on landing tables"],["Missing values","- missing_count(customer_id) = 0","Counts NULLs and configured missing values such as empty strings"],["Duplicates","- duplicate_count(order_id) = 0","Key uniqueness without writing SQL"],["Invalid values","- invalid_count(status) = 0 with valid values list","Restrict to an allowed set; pair with valid format for patterns"],["Schema check","- schema: fail: when required column missing: [order_id, amount]","Catches upstream renames and drops before models break"],["Failed rows SQL","- failed rows: name: Negative amounts, fail query: SELECT * FROM orders WHERE amount < 0","Any business rule expressible as a query returning bad rows"],["Reference check","- values in (customer_id) must exist in dim_customers (customer_id)","Referential integrity across tables"],["Warn and fail levels","- row_count > 0: warn: when < 500, fail: when = 0","Warn shows drift; fail stops the line. Use both deliberately"],["Anomaly detection","- anomaly detection for row_count","Cloud feature that learns expected ranges; review alerts before trusting them"]]},{"title":"Configuration & Scanning","type":"table","columns":["Operation","Syntax","Notes"],"items":[["Data source config","data_source warehouse: type: snowflake, connection: account, user, password via env vars","Keep secrets in environment variables, never in the YAML"],["Run a scan","soda scan -d warehouse -c configuration.yml checks.yml","Exit code reflects failures, so CI and orchestrators can gate on it"],["Programmatic scan","from soda.scan import Scan; scan.set_data_source_name(...); scan.add_sodacl_yaml_file(...); scan.execute()","Embed scans in Python pipelines and Airflow tasks"],["Variables","checks with ${TABLE} placeholders passed via scan variables","One checks file reused across environments and tables"],["Check attributes","attributes: owner: data-team, severity: critical","Metadata for routing alerts and ownership in Soda Cloud"],["Failed row samples","Configure failed rows sampling in the scan or Cloud settings","Samples turn a red check into a debuggable incident"],["Dataset naming","checks for analytics/orders:","Qualify with schema when names collide across schemas"],["Environment separation","Separate configuration files per environment","Same checks, different connections; promote checks with the code"]]},{"title":"Thresholds & Check Design","type":"table","columns":["Pattern","How","Notes"],"items":[["Freshness SLA","freshness < expected interval plus buffer","Tie the threshold to the producer's promised cadence, not hope"],["Volume band","row_count between observed low and high with headroom","Revisit after seasonality or a source change; stale bands cry wolf"],["Key checks","duplicate_count and missing_count on every primary key","Cheap checks that catch the most damaging corruption"],["Critical column coverage","missing and invalid checks on join keys and measures","Do not check every column; check the ones that break decisions"],["Business rules","failed rows queries for amounts, dates, status transitions","Rules stakeholders recognise, named in their language"],["Schema contract","required columns plus type expectations","Early warning for upstream changes you do not control"],["Warn before fail","warn at drift, fail at breakage","Two levels keep signal high and pager noise low"],["Check ownership","Every check file names an owning team","Unowned failures get ignored; owned ones get fixed"]]},{"title":"CI, Orchestration & Operations","type":"table","columns":["Integration","Pattern","Notes"],"items":[["CI gate","Run soda scan in the pull-request pipeline against a test schema","Bad checks or breaking schema changes fail before merge"],["Airflow task","BashOperator or PythonOperator running the scan after load tasks","Fail the DAG branch that publishes, not the whole platform"],["dbt alongside Soda","dbt tests in-project; Soda on sources and published tables","Complementary scopes; avoid duplicating the same assertion twice"],["Alert routing","Soda Cloud notifications to Slack or PagerDuty by severity","Route by owner attribute so the right team is paged"],["Result history","Cloud check history and trends","Drift is visible before it becomes an incident"],["Quarantine pattern","On failure, hold the batch and alert; do not publish partial data","Decide per dataset whether failure blocks or merely warns"],["Backfill checks","Run checks scoped to backfilled partitions","A backfill that passes global checks can still corrupt one partition"],["Check review cadence","Quarterly review of noisy or stale checks","Delete checks nobody acts on; retune thresholds with evidence"]]},{"title":"Checks for a Landing Orders Table","type":"code","language":"yaml","code":"# checks/orders.yml\nchecks for raw_orders:\n  - row_count between 1000 and 500000:\n      name: Daily order volume in expected band\n      attributes:\n        owner: data-platform\n        severity: critical\n  - freshness(loaded_at) < 2h:\n      name: Landing table is fresh\n  - missing_count(order_id) = 0\n  - duplicate_count(order_id) = 0\n  - invalid_count(status) = 0:\n      valid values: [placed, paid, shipped, cancelled, refunded]\n  - schema:\n      fail:\n        when required column missing: [order_id, customer_id, amount, loaded_at]\n  - failed rows:\n      name: Amounts must not be negative\n      fail query: |\n        SELECT order_id, amount\n        FROM raw_orders\n        WHERE amount < 0\n\n# Run it (exit code gates CI / Airflow)\n# soda scan -d warehouse -c configuration.yml checks/orders.yml"},{"title":"Practitioner Tips","type":"tips","items":["Start with freshness, volume, key uniqueness, and missingness; add rules as incidents teach you","Place checks at boundaries: landing tables and published marts first","Give every check an owner and a severity; unowned red checks get ignored","Use warn for drift and fail for breakage so alerts keep their meaning","Keep checks in the same repo and review flow as the pipeline code","Inspect failed-row samples before tuning thresholds; often the data is telling the truth","Do not duplicate dbt tests in Soda; cover what dbt cannot see","Review noisy checks quarterly and delete or retune them with evidence"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"Boundary checks in place","detail":"Landing and published tables have freshness, volume, and key checks","checked":true},{"label":"Thresholds evidence-based","detail":"Bands set from observed history with headroom","checked":true},{"label":"Ownership assigned","detail":"Every check file names a team and severity","checked":true},{"label":"Scans gate promotion","detail":"CI or orchestrator fails on critical check failures","checked":true},{"label":"Failed rows visible","detail":"Samples available for debugging incidents","checked":true},{"label":"Secrets externalised","detail":"Connections use environment variables, not committed YAML","checked":true}]}],"faqs":[{"question":"Soda or dbt tests: do I need both?","answer":"Often yes, because they guard different scopes. dbt tests live inside the project and validate model logic and relationships between models. Soda checks sources, landing tables, and published datasets outside dbt, with freshness and schema checks that dbt does not emphasise. Avoid asserting the identical rule in both places; assign each check one home."},{"question":"What is the difference between Soda Core and Soda Cloud?","answer":"Soda Core is the open-source scanner and SodaCL language you run yourself, in CI or an orchestrator. Soda Cloud adds managed scheduling, alerting, check history, anomaly detection, and a shared interface for stakeholders. Many teams start with Core in their existing orchestrator and add Cloud when alerting and visibility needs outgrow log files."},{"question":"How do I set thresholds that do not cry wolf?","answer":"Base bands on observed history with deliberate headroom, use warn levels for drift and fail levels for breakage, and revisit after source changes or seasonality. A threshold copied from a tutorial will either miss real incidents or fire constantly. Track how often each check fails and whether anyone acted; retune or delete checks with no action history."},{"question":"Where should checks run in a pipeline?","answer":"At boundaries where bad data is cheapest to stop: on landing tables after ingestion, before expensive transformation, and on published marts before consumers read them. Running everything at the end means you have already spent compute and possibly published bad numbers. Decide per dataset whether a failure blocks publication or only alerts."},{"question":"Can Soda check data outside a warehouse?","answer":"Yes. Soda Core supports a range of SQL data sources including major warehouses and databases, and checks are expressed against datasets in those sources. The practical limit is SQL access and scan cost: checks run queries against the source, so schedule heavy checks thoughtfully and prefer partition-scoped checks on very large tables."},{"question":"How do failed-row samples help during an incident?","answer":"A failing count tells you something is wrong; sample rows tell you what. Seeing the actual negative amounts, duplicate keys, or unexpected status values usually identifies whether the source changed, a join fanned out, or a threshold is stale. Configure sampling for critical checks so the first responder starts with evidence instead of writing ad-hoc queries."}],"relatedSlugs":["data-quality-testing","great-expectations","dbt-tests","data-contracts","airflow-essentials"],"relatedArticles":["/articles/sodacl-data-quality-checks-snowflake-dbt","/articles/dbt-tests-pass-bad-data"]},{"slug":"great-expectations","title":"Great Expectations Cheat Sheet","shortDescription":"Great Expectations (GX) cheat sheet: expectations, suites, checkpoints, validation definitions, and Data Docs.","category":"bestpractices","difficulty":"Intermediate","lastUpdated":"2026-12-19","intro":"Great Expectations is a Python-first data quality framework: you describe what good data looks like as expectations, group them into suites, and validate batches of data from pandas, Spark, or SQL sources against those suites. Where SodaCL optimises for readable YAML, Great Expectations optimises for expressiveness in code, a large built-in expectation library, and rich validation results with Data Docs, its generated documentation of expectations and outcomes. It fits teams whose quality logic is inseparable from Python pipelines, or who want expectations authored, profiled, and reviewed like code. The trade-off is more moving parts: contexts, data sources, batch definitions, suites, validation definitions, and checkpoints all have to be wired together before the first check runs.\n\nThe judgements that matter are about scope and maintenance. Expectations should encode contracts you genuinely believe: keys are unique and present, amounts fall in a sane range, statuses come from a known set, row counts stay within a band. Profiling a table to auto-generate hundreds of expectations feels productive and usually produces a suite nobody trusts, because half the expectations encode accidents of one day's data. Author the critical dozen by hand, review them like code, and let failures mean something. Equally, decide where validation gates: a checkpoint that only writes results nobody reads is documentation, not quality control.\n\nThis sheet covers the GX Core object model, the expectations you will reach for most, checkpoint wiring, and operating validation in pipelines and CI. API names follow the current GX Core fluent interface; older 0.x tutorials use different class names for the same ideas.","whenToUse":{"use":["You want Python-authored data quality checks with a rich expectation library","You validate pandas, Spark, or SQL batches inside Python pipelines","You want generated Data Docs showing expectations and validation history","You compared Soda and dbt tests and need GX's expressiveness"],"avoid":["You prefer declarative YAML checks; see the Soda Data Quality sheet","Your checks live entirely inside dbt; see the dbt Tests sheet","You need a quality strategy before choosing a tool; see Data Quality Testing"]},"sections":[{"title":"GX Core Object Model","type":"table","columns":["Object","Role","Notes"],"items":[["Data Context","Entry point: gx.get_context()","File, ephemeral, or cloud context decides where config and results persist"],["Data Source","Connection to pandas, Spark, or a SQL database","Credentials come from environment variables or config, not code"],["Data Asset","A table, file set, or dataframe within a source","One asset per dataset you validate"],["Batch Definition","How to slice an asset into batches, often whole-table or by partition","Partition-aware batches keep validation cost proportional to new data"],["Expectation Suite","Named collection of expectations for a dataset","Version suites in git; review changes like code"],["Validation Definition","Pairs a batch definition with a suite","The reusable unit a checkpoint runs"],["Checkpoint","Runs validation definitions and actions such as notifications","The thing CI and orchestrators invoke"],["Data Docs","Generated HTML of suites and validation results","Useful evidence for stakeholders; publish it where people will look"]]},{"title":"Expectations You Will Actually Use","type":"table","columns":["Expectation","Checks","Notes"],"items":[["expect_column_values_to_not_be_null","No NULLs in a column","Apply to keys and critical measures first"],["expect_column_values_to_be_unique","Column values are unique","Primary-key guard; compound keys need a multicolumn variant"],["expect_column_values_to_be_in_set","Values come from an allowed set","Statuses, country codes, and other enumerations"],["expect_column_values_to_be_between","Numeric or date range","Amounts, ages, and timestamps with sane bounds"],["expect_column_value_lengths_to_be_between","String length bounds","Catches truncated ids and concatenated fields"],["expect_column_values_to_match_regex","Pattern conformance","Emails, codes, and structured identifiers; see the Regex sheet"],["expect_table_row_count_to_be_between","Volume band for the batch","Pair with freshness logic in the pipeline for landing tables"],["expect_column_pair_values_A_to_be_greater_than_B","Cross-column ordering","End date after start date, shipped after placed"],["mostly parameter","Allow a small fraction of violations","Use sparingly; a mostly-pass can hide a growing defect"],["Custom expectation","Your own logic as a reusable expectation class","For domain rules the library does not cover; test it like code"]]},{"title":"Authoring & Running Validation","type":"table","columns":["Step","Pattern","Notes"],"items":[["Get context","context = gx.get_context()","File context persists config under gx/ in the repo"],["Add SQL source","context.data_sources.add_snowflake(...) or add_postgres(...)","Connection strings from environment variables"],["Define asset and batch","asset = source.add_table_asset(...); batch_def = asset.add_batch_definition_whole_table(...)","Whole-table is simplest; partition definitions scale better"],["Build suite","suite = gx.ExpectationSuite(name='orders'); suite.add_expectation(...)","Author critical expectations by hand before profiling anything"],["Validation definition","gx.ValidationDefinition(data=batch_def, suite=suite)","Bind data to expectations once, reuse everywhere"],["Checkpoint","gx.Checkpoint(name='orders_cp', validation_definitions=[vd], actions=[...])","Actions send notifications or update Data Docs"],["Run and inspect","result = checkpoint.run(); result.success","Gate the pipeline on success; log unexpected counts for triage"],["Result format","Configure summary or complete result format","Complete results include unexpected values for debugging"]]},{"title":"Operations & Integration","type":"table","columns":["Concern","Pattern","Notes"],"items":[["CI gate","Run checkpoint in CI against a test dataset; fail on result.success false","Expectation changes get reviewed before they can pass silently"],["Orchestrator task","Airflow or Dagster task running the checkpoint after load","Block publication downstream of a failed critical checkpoint"],["Alerting","Checkpoint actions for Slack or email on failure","Route by dataset owner; include a link to Data Docs"],["Profiling","Use profilers to draft expectations, then curate aggressively","Auto-generated suites encode accidents; keep only beliefs"],["Suite versioning","Suites and context config in git","Diffs show exactly which contract changed and why"],["Validation cost","Batch by partition; avoid whole-table scans on huge tables","Quality checks should not cost more than the pipeline"],["Flaky expectations","Investigate, retune with evidence, or remove","A suite people ignore is worse than a smaller trusted one"],["dbt coexistence","dbt tests in-project; GX on sources and Python pipeline outputs","One home per assertion to avoid contradictory failures"]]},{"title":"Validate an Orders Table With a Checkpoint","type":"code","language":"python","code":"import great_expectations as gx\n\ncontext = gx.get_context()\n\nsource = context.data_sources.add_postgres(\n    name=\"warehouse\",\n    connection_string=\"postgresql+psycopg2://user:${DB_PASSWORD}@host/db\",\n)\nasset = source.add_table_asset(name=\"orders\", table_name=\"raw_orders\")\nbatch_def = asset.add_batch_definition_whole_table(\"whole_table\")\n\nsuite = gx.ExpectationSuite(name=\"orders_suite\")\nsuite.add_expectation(gx.expectations.ExpectColumnValuesToNotBeNull(column=\"order_id\"))\nsuite.add_expectation(gx.expectations.ExpectColumnValuesToBeUnique(column=\"order_id\"))\nsuite.add_expectation(gx.expectations.ExpectColumnValuesToBeInSet(\n    column=\"status\",\n    value_set=[\"placed\", \"paid\", \"shipped\", \"cancelled\", \"refunded\"],\n))\nsuite.add_expectation(gx.expectations.ExpectColumnValuesToBeBetween(\n    column=\"amount\", min_value=0, max_value=100000,\n))\nsuite.add_expectation(gx.expectations.ExpectTableRowCountToBeBetween(\n    min_value=1000, max_value=500000,\n))\n\nvd = gx.ValidationDefinition(data=batch_def, suite=suite, name=\"orders_vd\")\ncheckpoint = gx.Checkpoint(name=\"orders_checkpoint\", validation_definitions=[vd])\nresult = checkpoint.run()\nassert result.success, \"Orders validation failed; see Data Docs for detail\""},{"title":"Practitioner Tips","type":"tips","items":["Author the critical expectations by hand; treat profiler output as a draft to curate","Gate publication on checkpoint success, or the suite is only documentation","Batch by partition on large tables so validation cost stays proportional","Keep suites in git and review expectation changes like code changes","Use mostly only with a written reason and an expiry to revisit it","Publish Data Docs where stakeholders actually look, and link alerts to it","Assign an owner per suite; unowned failures get ignored","Delete or retune flaky expectations with evidence instead of training people to ignore red"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"Suites cover critical contracts","detail":"Keys, enumerations, ranges, and volume on important datasets","checked":true},{"label":"Checkpoints gate pipelines","detail":"Failure blocks publication or opens an incident","checked":true},{"label":"Config in version control","detail":"Context, suites, and checkpoints reviewed in git","checked":true},{"label":"Secrets externalised","detail":"Connection strings from environment variables","checked":true},{"label":"Alerting routed","detail":"Failures notify the owning team with Data Docs links","checked":true},{"label":"Cost bounded","detail":"Partition batches on large tables; scan cost monitored","checked":true}]}],"faqs":[{"question":"Great Expectations or Soda: how do I choose?","answer":"Choose Soda when readable YAML checks and quick setup matter most, especially for source and landing-table checks. Choose Great Expectations when quality logic belongs in Python, you need its expectation library and Data Docs, or you validate dataframes and Spark batches inside pipelines. Both can coexist with dbt tests; avoid duplicating the same assertion in two tools."},{"question":"What is an expectation suite versus a checkpoint?","answer":"A suite is the contract: a named set of expectations about a dataset. A validation definition binds a suite to a batch of data, and a checkpoint runs one or more validation definitions plus actions such as notifications and Data Docs updates. In short, suites say what good looks like; checkpoints are what you schedule and gate on."},{"question":"Should I auto-generate expectations by profiling?","answer":"Use profiling to draft, never to decide. A profiler encodes whatever one batch happened to look like, including accidents, so an uncurated suite fails for meaningless reasons and teaches the team to ignore it. Keep expectations that state a belief you would defend in review: key uniqueness, valid statuses, sane ranges, expected volume."},{"question":"How do I stop validation scans from costing too much?","answer":"Validate the batch you just loaded rather than the whole table: partition-aware batch definitions, incremental slices, or sampled checks where exactness is not required. Whole-table validation on a huge fact table after every load can cost more than the load itself. Measure scan cost per checkpoint the way you measure pipeline cost."},{"question":"What does the mostly parameter do, and is it safe?","answer":"Mostly lets an expectation pass when a specified fraction of values conform, which suits genuinely noisy fields. It is unsafe as a silencer: a defect growing from one percent to four percent stays green until it crosses the line. If you use it, record why, monitor the unexpected fraction, and set a date to tighten or remove it."},{"question":"Where should checkpoints run in an Airflow or Dagster pipeline?","answer":"Immediately after the load or transformation they guard, upstream of publication. A failed critical checkpoint should block downstream marts and dashboards, while non-critical suites can warn without stopping the line. Decide per dataset in advance; discovering during an incident that nobody knows whether failure blocks is its own incident."}],"relatedSlugs":["data-quality-testing","soda-data-quality","dbt-tests","python-for-data-engineers","data-contracts"],"relatedArticles":["/articles/dbt-tests-pass-bad-data","/articles/data-freshness-sla-alert-design"]},{"slug":"kubernetes-for-data-engineers","title":"Kubernetes Cheat Sheet for Data Engineers","shortDescription":"Kubernetes for data engineers: kubectl, Jobs and CronJobs, resources, secrets, storage, and debugging data workloads.","category":"cloud","difficulty":"Intermediate","lastUpdated":"2026-12-19","intro":"Most data engineers do not need to become Kubernetes platform engineers, but an increasing share of data workloads now run there: Airflow executors, Spark drivers and executors, dbt jobs, ingestion services, and the occasional streaming application. Kubernetes is the scheduler underneath all of it, and when a job is pending, OOMKilled, or crash-looping at 2 a.m., the difference between a five-minute fix and a platform-team ticket is knowing how to read what the cluster is telling you. The core model is small: containers run in pods, pods are scheduled onto nodes, controllers such as Deployments and Jobs keep the desired state true, and Services, ConfigMaps, Secrets, and PersistentVolumes wire networking, configuration, and storage around them.\n\nThree judgements matter most for data workloads. First, resource requests and limits are scheduling and survival decisions, not decoration: requests decide placement, limits decide who gets throttled or OOMKilled, and a Spark executor or dbt job with fantasy numbers will either never schedule or die under load. Second, batch work belongs in Jobs and CronJobs with explicit retry and deadline settings, not in long-lived Deployments pretending to be pipelines. Third, state is the enemy: keep data in object storage or a warehouse, treat pod filesystems as scratch, and reach for PersistentVolumes only when a workload genuinely needs durable local disk.\n\nThis sheet covers the kubectl commands you will actually run, workload types for pipelines, configuration and secrets, storage, and a debugging sequence for the failures data engineers meet most: pending pods, image pull errors, OOMKills, and jobs that never finish.","whenToUse":{"use":["Your Airflow, Spark, dbt, or ingestion workloads run on Kubernetes","You debug pending, crash-looping, or OOMKilled pipeline pods","You write Job and CronJob manifests for batch data work","You need resource, secret, and storage patterns for data workloads"],"avoid":["You only need container basics; see the Docker for Data Engineers sheet","You need pipeline orchestration logic; see the Airflow and Dagster sheets","You are designing a platform; this sheet is operator-level, not cluster architecture"]},"sections":[{"title":"kubectl Essentials","type":"table","columns":["Task","Command","Notes"],"items":[["List pods","kubectl get pods -n data -o wide","-o wide shows node placement; -w watches changes live"],["Describe a pod","kubectl describe pod <pod> -n data","Events at the bottom explain pending, pull, and probe failures"],["Logs","kubectl logs <pod> -n data --tail=200 -f","--previous shows the crashed container's logs after a restart"],["Exec into a pod","kubectl exec -it <pod> -n data -- bash","For debugging only; changes vanish when the pod restarts"],["Apply manifests","kubectl apply -f job.yaml","Declarative desired state; keep manifests in git"],["Delete and recreate","kubectl delete pod <pod> -n data","Controllers recreate managed pods; bare pods are gone for good"],["Node capacity","kubectl top nodes; kubectl describe node <node>","Shows allocatable resources and what is already requested"],["Events","kubectl get events -n data --sort-by=.lastTimestamp","Cluster-level explanation feed when pods misbehave"],["Contexts","kubectl config get-contexts; kubectl config use-context <ctx>","Confirm the cluster before applying anything destructive"],["Port-forward","kubectl port-forward svc/<svc> 8080:80 -n data","Reach an internal service from your laptop for debugging"]]},{"title":"Workloads for Data Pipelines","type":"table","columns":["Type","Use for","Notes"],"items":[["Job","One-off batch runs: dbt, backfills, file processing","Set backoffLimit, activeDeadlineSeconds, and ttlSecondsAfterFinished"],["CronJob","Scheduled batch outside an orchestrator","Beware overlapping runs; set concurrencyPolicy deliberately"],["Deployment","Long-lived services: APIs, ingestion endpoints","Rolling updates and replicas; not a pipeline substitute"],["StatefulSet","Databases and systems needing stable identity and storage","Rarely your problem as a data engineer; respect its storage semantics"],["DaemonSet","One pod per node: log and metric agents","Platform territory; know it exists when debugging node-level agents"],["Init container","Setup before the main container: migrations, downloads","Runs to completion first; failures block the pod visibly"],["Sidecar","Helper alongside the main container: proxies, log shippers","Shares the pod network and volumes"],["Airflow KubernetesExecutor","One pod per task","Task isolation and per-task resources; image pulls add latency"],["Spark on Kubernetes","Driver pod creates executor pods","Executor requests and limits decide shuffle survival"],["ResourceQuota and LimitRange","Namespace-level guardrails","Explains why your job was rejected despite cluster capacity"]]},{"title":"Configuration, Secrets & Storage","type":"table","columns":["Object","Pattern","Notes"],"items":[["ConfigMap","kubectl create configmap cfg --from-file=app.yaml","Non-secret configuration injected as env vars or files"],["Secret","kubectl create secret generic creds --from-literal=...","Base64 is encoding, not encryption; restrict RBAC and encrypt at rest"],["Env from secret","envFrom: - secretRef: name: creds","Prefer secretKeyRef for single values to limit exposure"],["External secrets","Sync from a cloud secret manager via an operator","Keeps the source of truth outside the cluster and git"],["ServiceAccount","Dedicated account per workload with least-privilege RBAC","Also the identity for cloud IAM roles on managed clusters"],["PersistentVolumeClaim","Request storage with a storage class","For genuine durable disk; object storage suits most data work"],["EmptyDir","Scratch space shared within a pod","Dies with the pod; perfect for shuffle spill and temp files"],["Object storage access","IAM role on the service account, no static keys","Static cloud keys in secrets are an audit finding waiting to happen"],["Image pull secret","For private registries","ImagePullBackOff usually means missing secret or wrong tag"],["Labels and selectors","app, team, and pipeline labels on every object","Labels are how you query, bill, and clean up workloads"]]},{"title":"Resources, Scheduling & Debugging","type":"table","columns":["Problem","Check","Notes"],"items":[["Pod pending","kubectl describe pod: FailedScheduling events","Usually requests exceed node capacity or taints repel the pod"],["OOMKilled","describe shows reason OOMKilled and exit code 137","Raise memory limit or fix the job's memory behaviour; both, ideally"],["CrashLoopBackOff","kubectl logs --previous","The app is starting and dying; read its own error first"],["ImagePullBackOff","describe events for registry errors","Wrong tag, missing pull secret, or registry outage"],["Requests vs limits","resources.requests for scheduling, limits for capping","Set both; unset requests make scheduling and bin-packing guesswork"],["CPU throttling","Metrics showing throttled seconds","Limit too low for bursty work; consider requests without CPU limits per platform policy"],["Taints and tolerations","Node taints repel pods without matching tolerations","How GPU or Spark node pools stay reserved"],["Node affinity","Schedule near data or on specific instance types","Use sparingly; over-constraining causes pending pods"],["Probes","Liveness restarts, readiness gates traffic","A bad liveness probe kills healthy batch work; jobs rarely need one"],["Job never finishes","kubectl get jobs; check activeDeadlineSeconds and logs","Set deadlines so stuck jobs fail loudly instead of hanging forever"]]},{"title":"A dbt Job With Guardrails","type":"code","language":"yaml","code":"apiVersion: batch/v1\nkind: Job\nmetadata:\n  name: dbt-nightly\n  namespace: data\n  labels: {app: dbt, team: analytics}\nspec:\n  backoffLimit: 2\n  activeDeadlineSeconds: 7200\n  ttlSecondsAfterFinished: 86400\n  template:\n    metadata:\n      labels: {app: dbt, team: analytics}\n    spec:\n      restartPolicy: Never\n      serviceAccountName: dbt-runner\n      containers:\n        - name: dbt\n          image: registry.example.com/dbt:1.9.0\n          args: [\"build\", \"--select\", \"tag:nightly\"]\n          envFrom:\n            - secretRef: {name: warehouse-creds}\n          resources:\n            requests: {cpu: \"1\", memory: \"2Gi\"}\n            limits: {cpu: \"2\", memory: \"4Gi\"}\n          volumeMounts:\n            - {name: scratch, mountPath: /tmp/dbt}\n      volumes:\n        - name: scratch\n          emptyDir: {}"},{"title":"Practitioner Tips","type":"tips","items":["Set requests and limits from measured usage, then revisit after real runs","Batch work goes in Jobs with deadlines, retries, and TTL cleanup","Keep state in object storage or the warehouse; pod disks are scratch","One service account per workload, least privilege, cloud IAM over static keys","Pin image tags; latest makes rollbacks and debugging guesswork","Label everything with app and team so cost and cleanup queries work","Read describe events before logs when a pod will not start","Never edit a running workload by hand and call it fixed; change the manifest in git"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"Manifests in git","detail":"Jobs and deployments applied from version control, not hand-edited","checked":true},{"label":"Resources set from evidence","detail":"Requests and limits reflect measured CPU and memory","checked":true},{"label":"Deadlines and retries bounded","detail":"Stuck jobs fail loudly; retries do not loop forever","checked":true},{"label":"Secrets managed externally","detail":"No plaintext secrets in git; RBAC restricts access","checked":true},{"label":"Service accounts scoped","detail":"Least-privilege identity per workload","checked":true},{"label":"Cleanup configured","detail":"TTL removes finished jobs; labels enable cost reporting","checked":true}]}],"faqs":[{"question":"Do data engineers really need Kubernetes?","answer":"You need operator-level fluency if your pipelines run there, which increasingly they do through Airflow's KubernetesExecutor, Spark on Kubernetes, or containerised dbt and ingestion jobs. You do not need to design clusters. Reading pod events, setting resources, and writing a correct Job manifest cover most of what the job actually demands."},{"question":"Why is my pod stuck in Pending?","answer":"The scheduler cannot place it. Describe the pod and read the FailedScheduling event: commonly resource requests exceed any node's allocatable capacity, node taints repel the pod without a toleration, or affinity rules over-constrain placement. Lower requests to measured values, add the intended toleration, or relax affinity, in that order of suspicion."},{"question":"What is the difference between requests and limits?","answer":"Requests are what the scheduler reserves when placing the pod; limits cap what the container may actually use. Exceeding a memory limit gets the container OOMKilled; exceeding a CPU limit gets it throttled. Setting neither makes placement guesswork and lets one job starve neighbours, so set both from observed usage."},{"question":"Job, CronJob, or Airflow for scheduled pipelines?","answer":"Use Airflow or Dagster when you need dependencies, retries with context, backfills, and observability across many steps. A CronJob suits a single self-contained command on a simple schedule. Many teams combine them: the orchestrator decides what runs and when, and each task executes as a Kubernetes Job or pod."},{"question":"How should secrets reach a data workload?","answer":"Through a secret manager synced into the cluster, or cloud IAM roles bound to the pod's service account, which avoids static credentials entirely. Kubernetes Secrets are base64-encoded, not encrypted by default, so restrict RBAC, enable encryption at rest, and never commit secret values to git alongside the manifests that consume them."},{"question":"Why did my Spark job get OOMKilled on Kubernetes?","answer":"Executor memory limits were set below what the shuffle and data actually need, or memory overhead outside the JVM heap was forgotten. Check the pod's termination reason, compare limits with Spark's executor memory plus overhead settings, and look at skew: one hot partition can OOM a single executor while the rest idle."}],"relatedSlugs":["docker-for-data-engineers","airflow-essentials","terraform-for-data-engineers","pyspark","dagster-essentials"],"relatedArticles":["/articles/automation-in-data-engineering","/articles/data-pipelines-python"]},{"slug":"linux-shell-for-data-engineers","title":"Linux Shell Cheat Sheet for Data Engineers","shortDescription":"Linux shell for data engineers: grep, awk, sed, jq, find, pipes, and safe scripting for files, logs, and pipelines.","category":"programming","difficulty":"Beginner","lastUpdated":"2026-12-19","intro":"The shell is the data engineer's universal adapter. Files land in the wrong format, logs hide the one error that matters, a vendor drops a two-gigabyte CSV that needs inspecting before anyone writes a pipeline, and the fastest correct tool is usually a handful of composable commands rather than a notebook. grep, awk, sed, cut, sort, and uniq have survived for decades because they do one thing each and compose through pipes into exactly the investigation you need. Modern additions such as jq for JSON, ripgrep for fast search, and column-aware tools extend the same philosophy to the formats data teams actually receive. Fluency here is not nostalgia; it is incident speed.\n\nTwo habits separate safe shell work from dangerous shell work. First, inspect before you mutate: head, tail, wc, and a dry-run echo of the command you are about to unleash on ten thousand files, because the shell executes exactly what you typed, including the typo. Second, script defensively when a one-liner graduates into a pipeline step: set -euo pipefail so failures stop the script, quote variables so spaces in filenames do not become extra arguments, and make reruns idempotent so a retry does not duplicate output. Most shell-caused data incidents are unquoted variables, silent failures mid-pipe, or a redirect that truncated the input file.\n\nThis sheet covers text processing, file discovery, JSON handling, process and disk triage, transfers, and the scripting guardrails that make shell safe to run in production pipelines.\n\nA final habit worth building is leaving an audit trail: when shell commands touch production files, run them from a script in version control or at least record the exact command, its input checksums, and its output counts in the ticket or run log. The shell's speed is only an asset when the next engineer can reconstruct what happened, and the difference between a clever one-liner and an incident is often whether anyone can tell which files it actually changed.","whenToUse":{"use":["You inspect landed files, logs, and vendor extracts before building pipelines","You debug pipeline hosts, containers, and scheduled shell steps","You write shell glue in CI, Airflow BashOperators, or cron jobs","You need safe one-liners for counting, sampling, and transforming text data"],"avoid":["You need Python data manipulation; see the Python and Pandas/Polars sheets","You need SQL transforms; see the SQL sheets","You are administering servers full-time; this sheet is data-work focused"]},"sections":[{"title":"Inspecting Files & Text","type":"table","columns":["Task","Command","Notes"],"items":[["First and last lines","head -n 20 file.csv; tail -n 50 app.log","tail -f follows a growing log during an incident"],["Count lines","wc -l file.csv","Remember the header row when reconciling counts"],["Search text","grep -n 'ERROR' app.log | head","-i ignores case, -v inverts, -c counts matches"],["Recursive search","grep -rn 'TODO' src/ --include='*.py'","ripgrep (rg) is faster and respects .gitignore"],["Cut columns","cut -d, -f1,3 file.csv","Naive about quoted commas; use a CSV-aware tool when quoting exists"],["Sort and dedupe","sort file.txt | uniq -c | sort -nr","The classic frequency table; uniq needs sorted input"],["Column sums with awk","awk -F, 'NR>1 {sum+=$3} END {print sum}' file.csv","NR>1 skips the header; awk is a small language, not just a filter"],["Replace text","sed -i.bak 's/old/new/g' file.txt","-i.bak keeps a backup; test without -i first"],["Field extraction","awk '{print $1, $NF}' access.log","$NF is the last field, handy for variable-length lines"],["Sample lines","shuf -n 100 file.csv","Random sample for eyeballing big files; add the header back manually"]]},{"title":"JSON, Logs & Structured Data","type":"table","columns":["Task","Command","Notes"],"items":[["Pretty-print JSON","jq . payload.json","First step with any unfamiliar API response"],["Extract a field","jq -r '.data[].id' payload.json","-r gives raw strings without quotes for piping"],["Filter records","jq 'select(.status == \"failed\")' events.json","select is the jq WHERE clause"],["JSON lines to CSV","jq -r '[.id, .amount] | @csv' events.jsonl","@csv and @tsv format rows for downstream tools"],["Count by key","jq -r '.event' events.jsonl | sort | uniq -c | sort -nr","Shell composition beats writing a script for one-off questions"],["Log error summary","grep ERROR app.log | awk '{print $4}' | sort | uniq -c","Adjust the field to your log format; the pattern generalises"],["Timestamps in range","awk '$1 >= \"2026-12-19T09:00\" && $1 < \"2026-12-19T10:00\"' app.log","Lexicographic comparison works for ISO timestamps"],["Compressed files","zgrep 'pattern' logs.gz; zcat file.gz | head","Avoid decompressing multi-gigabyte files to disk"],["File type check","file mystery.dat; head -c 200 mystery.dat | od -c | head","Verify what a vendor actually sent, not what the extension claims"],["Encoding check","file -i file.csv; iconv -f ISO-8859-1 -t UTF-8 in.csv > out.csv","Encoding surprises corrupt names and break loads"]]},{"title":"Files, Processes & Disk","type":"table","columns":["Task","Command","Notes"],"items":[["Find files","find /data -name '*.parquet' -mtime -1 -size +10M","-mtime is days; test with -print before adding -delete"],["Disk usage","df -h; du -sh /data/* | sort -h","df is filesystems, du is directories; both matter in incidents"],["Processes","ps aux | grep -i spark; top","Check what is actually running before blaming the pipeline"],["Kill carefully","kill <pid>; kill -9 <pid> only as a last resort","SIGTERM lets processes clean up; SIGKILL does not"],["Permissions","chmod +x script.sh; ls -l script.sh","Executable bit and ownership explain most permission denied errors"],["Links","ln -s /data/current /data/latest","Symlinks make latest-partition patterns simple and auditable"],["Archive","tar -czf backup.tgz dir/; tar -tzf backup.tgz | head","List before extracting anything from an external source"],["Checksums","sha256sum file.parquet","Verify transfers and vendor deliveries byte for byte"],["Cron schedule","crontab -l; 15 2 * * * /opt/jobs/nightly.sh >> /var/log/nightly.log 2>&1","Always redirect output; cron mail is where errors go to hide"],["Environment","env | sort; export KEY=value","Check which variables a job actually sees, not what you set in your shell"]]},{"title":"Transfers, Pipes & Safe Scripting","type":"table","columns":["Pattern","Syntax","Notes"],"items":[["Copy files","scp file.csv host:/data/; rsync -avz dir/ host:/data/dir/","rsync resumes and syncs incrementally; mind trailing slashes"],["HTTP download","curl -fsSL -o data.json https://example.com/data.json","-f fails on HTTP errors instead of saving an error page as data"],["Pipes","grep ERROR app.log | wc -l","Each stage's stdout is the next stage's stdin"],["Redirects","cmd > out.txt 2> err.txt; cmd >> log.txt 2>&1","> truncates immediately; never redirect onto your input file"],["Fail fast","set -euo pipefail","Exit on error, unset variables, and pipe failures; non-negotiable in scripts"],["Quote variables","cp \"$src\" \"$dst\"","Unquoted variables split on spaces and glob-expand"],["Dry run first","find . -name '*.tmp' -print, then -delete","Print the victim list before any destructive command"],["xargs batching","find . -name '*.csv' -print0 | xargs -0 wc -l","-print0 and -0 survive filenames with spaces"],["Trap cleanup","trap 'rm -f \"$tmp\"' EXIT","Guarantees temp cleanup on success, failure, or interrupt"],["Idempotent rerun","Write to temp, then mv into place","Atomic rename means consumers never see a half-written file"]]},{"title":"Inspect a Vendor Extract Before Loading It","type":"code","language":"bash","code":"#!/usr/bin/env bash\nset -euo pipefail\n\nfile=\"${1:?usage: inspect.sh <file.csv>}\"\n\necho \"== identity ==\"\nfile \"$file\"\nsha256sum \"$file\"\nls -lh \"$file\"\n\necho \"== shape ==\"\nwc -l \"$file\"\nhead -n 5 \"$file\"\n\necho \"== header fields ==\"\nhead -n 1 \"$file\" | tr ',' '\\n' | nl\n\necho \"== status distribution (column 4) ==\"\nawk -F, 'NR>1 {print $4}' \"$file\" | sort | uniq -c | sort -nr | head -n 20\n\necho \"== suspicious rows ==\"\ngrep -n ',,' \"$file\" | head -n 10 || echo \"no empty-field rows in first pass\""},{"title":"Practitioner Tips","type":"tips","items":["Inspect with head, wc, and file before writing any load logic","set -euo pipefail in every script that touches production data","Quote every variable expansion; filenames will eventually contain spaces","Print before you delete: dry-run find and rm patterns first","Write to a temp file and rename, so reruns are idempotent and atomic","Use jq for JSON instead of grep; structure beats pattern matching","Redirect cron output to a log you actually check","Keep one-liners for investigation and promote repeated ones into reviewed scripts"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"Scripts fail fast","detail":"set -euo pipefail and meaningful exit codes","checked":true},{"label":"Variables quoted","detail":"No unquoted expansions in destructive commands","checked":true},{"label":"Dry runs before deletes","detail":"Victim lists printed and eyeballed","checked":true},{"label":"Outputs atomic","detail":"Temp file plus rename; reruns idempotent","checked":true},{"label":"Logs captured","detail":"Cron and pipeline shell steps log stdout and stderr","checked":true},{"label":"Checksums verified","detail":"Vendor and transfer integrity checked before load","checked":true}]}],"faqs":[{"question":"When is shell the right tool versus Python?","answer":"Shell wins for inspecting files, triaging logs, moving data, and gluing commands together, especially during incidents. Python wins when logic branches, state accumulates, tests matter, or the transform must be maintained by a team. A good rule: if the one-liner needs a comment to explain its third pipe stage, it is becoming a program."},{"question":"Why did my script continue after a command failed?","answer":"Because bash does not stop on errors by default, and a pipeline's exit status is only its last command's. set -euo pipefail fixes all three: exit on error, error on unset variables, and fail the pipeline if any stage fails. Add it to every production script before debugging anything else."},{"question":"How do I count distinct values in a column quickly?","answer":"For a simple file, cut or awk out the column, then sort -u and wc -l, or sort | uniq -c for frequencies. Remember headers, quoting, and embedded commas: cut is naive about CSV quoting, so for real CSV with quoted fields use a CSV-aware tool or load the file into DuckDB or Python."},{"question":"What is the safest way to delete files matching a pattern?","answer":"List them first with find and -print, read the list, then rerun with -delete. Quote patterns so the shell does not expand them early, avoid rm -rf with variables that could be empty, and check the working directory with pwd before anything recursive. Most shell data loss is a correct command in the wrong directory."},{"question":"How do I debug a cron job that works interactively but not on schedule?","answer":"Cron runs with a minimal environment and a different working directory. Use absolute paths, set PATH explicitly, redirect stdout and stderr to a log file, and test with env -i to simulate the empty environment. Nine times out of ten the script was relying on a variable or path from your login shell."},{"question":"grep, ripgrep, or awk for searching logs?","answer":"grep is everywhere and fine for single files. ripgrep is much faster for recursive searches across codebases and respects ignore files. awk is for when the match is only step one and you need fields, aggregation, or conditions. Reach for the simplest tool that expresses the question, then compose with sort and uniq."}],"relatedSlugs":["git-for-data-engineers","docker-for-data-engineers","python-for-data-engineers","regex-for-data-engineers","kubernetes-for-data-engineers"],"relatedArticles":["/articles/data-pipelines-python","/articles/automation-in-data-engineering"]},{"slug":"regex-for-data-engineers","title":"Regex Cheat Sheet for Data Engineers","shortDescription":"Regex for data engineers: anchors, groups, lookarounds, SQL and Python flavours, and parsing logs and identifiers.","category":"programming","difficulty":"Intermediate","lastUpdated":"2026-12-19","intro":"Regular expressions are the data engineer's pocket parser: validating identifiers, extracting fields from semi-structured logs, splitting codes into components, cleaning text before it reaches a model, and writing the pattern checks that data quality suites rely on. They are also famously easy to write badly. A pattern that matches the sample in front of you but not the production distribution, or one that backtracks catastrophically on a long string, will eventually page someone. The craft is in anchoring deliberately, preferring explicit character classes over the dot, capturing only what you need, and testing against the ugly cases: empty strings, unicode, embedded separators, and values that almost match.\n\nFlavour matters more than most engineers expect. Python's re, Java and Spark's regex, Snowflake's REGEXP functions, BigQuery's RE2-based functions, and JavaScript all differ in supported features: lookbehind exists in Python and Java but not RE2, named groups use different syntax, and escaping rules change inside SQL string literals. A pattern copied from a tutorial into a warehouse query may fail loudly, which is fine, or match subtly differently, which is not. Know which engine you are writing for before you write the pattern, and keep patterns as simple as the data allows; a split and a validation check often beat one heroic expression.\n\nThis sheet covers the core syntax, grouping and lookarounds, the SQL and Python functions you will call, and the performance and correctness traps that bite in pipelines.\n\nIn production pipelines, treat patterns as code with owners: store them alongside the transformation they serve, name them for the format they validate, and review changes against the test corpus rather than against a single example pasted into a chat. When a pattern starts accumulating exceptions for every new source variation, that is usually a signal to split validation into stages or to fix the format at the producer instead of encoding its chaos downstream.","whenToUse":{"use":["You parse logs, identifiers, codes, and semi-structured text in pipelines","You write pattern validations in SQL, Python, Spark, or quality checks","You clean and standardise text columns before modelling","You debug why a pattern matches too much, too little, or too slowly"],"avoid":["You need full text search or NLP; regex is not a search engine","You parse nested formats such as JSON or XML; use a real parser","You need fuzzy matching; consider edit-distance functions instead"]},"sections":[{"title":"Core Syntax","type":"table","columns":["Element","Pattern","Notes"],"items":[["Anchors","^start, end$, \\bword\\b","Anchor validation patterns at both ends or substrings will pass"],["Any character",".","Matches any character except newline by default; prefer explicit classes"],["Character class","[A-Za-z0-9_], [^0-9]","Negated classes match anything except the listed set"],["Shorthand classes","\\d digit, \\w word, \\s whitespace","\\w includes underscore; unicode behaviour varies by engine and flags"],["Quantifiers","* zero+, + one+, ? optional, {2,4} range","Greedy by default; they consume as much as possible"],["Lazy quantifiers","*?, +?, {2,4}?","Consume as little as possible; essential between delimiters"],["Alternation","cat|dog|bird","Order matters in some engines; put longer alternatives first"],["Escaping","\\. \\+ \\( \\\\","Literal special characters must be escaped; SQL strings may need double escaping"],["Case-insensitive flag","(?i)pattern or engine flag i","Inline flags work in Python, Java, and Snowflake patterns"],["Multiline and dotall","(?m) anchors per line, (?s) dot matches newline","Know which mode your engine defaults to before trusting ^ and ."]]},{"title":"Groups, Captures & Lookarounds","type":"table","columns":["Element","Pattern","Notes"],"items":[["Capture group","(\\d{4})-(\\d{2})-(\\d{2})","Extract year, month, day as separate groups"],["Non-capturing group","(?:ab|cd)+","Group for quantification without capturing; clearer and faster"],["Named group (Python)","(?P<year>\\d{4})","Self-documenting extraction; syntax differs in Java and .NET"],["Backreference","(\\w+) \\1","Matches a repeated word; unavailable in RE2 engines such as BigQuery"],["Lookahead","\\d+(?= USD)","Assert what follows without consuming it"],["Negative lookahead","^(?!test_).+","Exclude prefixes; common in validation and filtering"],["Lookbehind","(?<=id=)\\d+","Supported in Python and Java; not in RE2 or older JavaScript"],["Word boundary","\\bcat\\b","Prevents matching inside concatenate; boundaries are zero-width"],["Greedy trap","<.+> on <a><b> matches all","Use <[^>]+> or lazy <.+?> to stop at the first delimiter"],["Alternation grouping","^(?:paid|shipped|cancelled)$","Anchor the whole alternation, not just the ends of each branch"]]},{"title":"Regex in SQL & Python","type":"table","columns":["Engine","Function","Notes"],"items":[["Snowflake validate","REGEXP_LIKE(col, '^[A-Z]{2}-\\d{6}$')","Full-string match semantics; escape backslashes in string literals"],["Snowflake extract","REGEXP_SUBSTR(col, 'id=(\\d+)', 1, 1, 'e', 1)","The e flag enables extraction of the capture group"],["Snowflake replace","REGEXP_REPLACE(col, '[^0-9]', '')","Strip non-digits to normalise phone or account numbers"],["BigQuery","REGEXP_CONTAINS, REGEXP_EXTRACT, REGEXP_REPLACE","RE2 engine: no lookahead, lookbehind, or backreferences"],["Postgres","col ~ 'pattern', regexp_replace, regexp_matches","POSIX-flavoured; ~* is case-insensitive"],["Spark SQL","col RLIKE 'pattern', regexp_extract(col, 'id=(\\d+)', 1)","Java regex flavour; double-escape in string literals"],["Python search","re.search(r'id=(\\d+)', text)","Raw strings avoid escape confusion; search scans, match anchors at start"],["Python full validation","re.fullmatch(r'[A-Z]{2}-\\d{6}', code)","fullmatch prevents substring false positives"],["Python substitution","re.sub(r'\\s+', ' ', text).strip()","Collapse whitespace when cleaning text columns"],["pandas vectorised","df.col.str.extract(r'(?P<id>\\d+)')","Named groups become columns; far faster than row-wise apply"]]},{"title":"Correctness & Performance Traps","type":"table","columns":["Trap","Example","Notes"],"items":[["Unanchored validation","\\d{6} matches inside ABC1234567XYZ","Anchor with ^ and $ or use fullmatch semantics"],["Dot overreach",".+ between delimiters swallows the record","Prefer [^delim]+ or lazy quantifiers"],["Catastrophic backtracking","(a+)+$ on long non-matching strings","Nested quantifiers over overlapping classes can hang engines"],["Unicode surprises","\\w and \\d matching non-ASCII in some engines","Decide explicitly whether accented letters and other digits count"],["Escaping layers","Pattern in SQL string inside Python string","Each layer eats backslashes; test the pattern the engine receives"],["Empty-string matches","a* matches empty input","Quantifiers that allow zero need empty-case tests"],["Over-validation","Rejecting valid emails with a strict pattern","Validate structure you depend on; deliverability is a different check"],["Parsing HTML or JSON","Nested structures defeat regex","Use a parser; regex extracts fields from flat text only"],["Test corpus","Keep positive and negative examples with the pattern","Almost-matching negatives catch more bugs than positives"],["Readability","Name groups and comment complex patterns","The next engineer, often you, must modify it safely"]]},{"title":"Parse and Validate Order References","type":"code","language":"python","code":"import re\n\n# Format: CC-YYYYMMDD-NNNNNN, e.g. IN-20261219-004213\nORDER_REF = re.compile(\n    r\"^(?P<country>[A-Z]{2})-(?P<date>\\d{8})-(?P<seq>\\d{6})$\"\n)\n\ndef parse_order_ref(value: str) -> dict | None:\n    match = ORDER_REF.fullmatch(value.strip())\n    if not match:\n        return None\n    return match.groupdict()\n\n# Extract an id from a log line without consuming the label\nLOG_ID = re.compile(r\"(?<=order_id=)\\d+\")\n\n# Snowflake equivalent validation:\n# SELECT REGEXP_LIKE(order_ref, '^[A-Z]{2}-[0-9]{8}-[0-9]{6}$') AS is_valid\n# FROM raw_orders;\n\n# Spark equivalent extraction:\n# SELECT regexp_extract(log_line, 'order_id=([0-9]+)', 1) AS order_id\n# FROM raw_logs;"},{"title":"Practitioner Tips","type":"tips","items":["Anchor validation patterns at both ends, always","Prefer explicit character classes over the dot","Use named groups so extractions document themselves","Check which regex engine you are writing for before using lookarounds","Keep a test corpus of positives and almost-matching negatives with the pattern","Beware nested quantifiers; test long non-matching inputs for backtracking","Parse JSON and HTML with parsers, not patterns","Simplify: a split plus validation often beats one heroic expression"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"Patterns anchored","detail":"Validation cannot pass on a substring","checked":true},{"label":"Engine flavour confirmed","detail":"Lookarounds and backreferences supported where used","checked":true},{"label":"Test corpus committed","detail":"Positive, negative, empty, and unicode cases covered","checked":true},{"label":"Backtracking tested","detail":"Long non-matching inputs complete quickly","checked":true},{"label":"Escaping verified end to end","detail":"Pattern tested through SQL and host-language layers","checked":true},{"label":"Groups named","detail":"Extractions are self-documenting","checked":true}]}],"faqs":[{"question":"Why does my validation pattern pass bad values?","answer":"Usually because it is unanchored: a pattern searching for six digits finds them inside a longer invalid string. Anchor with ^ and $, or use fullmatch semantics where the engine offers it, and add almost-matching negative examples to your tests. Snowflake REGEXP_LIKE is full-string; Python re.search is not."},{"question":"What is the difference between greedy and lazy quantifiers?","answer":"Greedy quantifiers consume as much as possible while still allowing an overall match; lazy ones consume as little as possible. Between delimiters, greedy .+ swallows through the last delimiter while .+? stops at the first. Prefer a negated character class such as [^>]+ when you can, since it states the intent directly and backtracks less."},{"question":"Why does my pattern work in Python but fail in BigQuery?","answer":"BigQuery uses the RE2 engine, which deliberately omits lookahead, lookbehind, and backreferences to guarantee linear-time matching. Rewrite using capture groups and extraction functions instead of assertions. The same caution applies in reverse: RE2-safe patterns generally port anywhere, so writing to the lowest common denominator aids portability."},{"question":"What causes catastrophic backtracking?","answer":"Nested quantifiers over overlapping character classes, such as (a+)+, force the engine to try exponentially many ways to divide a long non-matching string. Flatten the pattern, make alternatives mutually exclusive, or use atomic grouping where supported. Always test patterns against long inputs that nearly match."},{"question":"Should I validate email addresses with regex?","answer":"Only loosely. A strict pattern rejects valid addresses and still cannot prove deliverability. Check the structure you depend on, typically one @ with non-empty parts and a plausible domain, then rely on confirmation flows for real validation. Over-engineered email patterns are a classic source of false rejections."},{"question":"Regex or a parser for log lines?","answer":"Regex suits flat, well-structured lines where you extract a few fields. Once logs are JSON, use a JSON parser and keep regex for fields inside values. If the format has nesting, quoting, or escaping rules, a parser will be shorter, faster, and correct in cases a pattern silently mishandles."}],"relatedSlugs":["python-for-data-engineers","snowflake-sql","linux-shell-for-data-engineers","data-quality-testing","sql-window-functions"],"relatedArticles":["/articles/2extract-web-scraping-python-mcp","/articles/sql-patterns-that-show-up-in-interviews"]},{"slug":"data-contracts","title":"Data Contracts Cheat Sheet","shortDescription":"Data contracts cheat sheet: schema, semantics, SLAs, versioning, breaking changes, and dbt model contracts.","category":"bestpractices","difficulty":"Intermediate","lastUpdated":"2026-12-19","intro":"A data contract is an explicit agreement between a data producer and its consumers about what a dataset contains, what its fields mean, how fresh and complete it will be, and how it may change. It exists because the default alternative, tribal knowledge plus a Slack message when something breaks, scales exactly as badly as it sounds. The failures contracts prevent are familiar: a column renamed in a source system silently nulls a dashboard, a status enumeration gains a value that downstream logic mishandles, a feed that used to land hourly starts landing daily, and every consumer discovers the change independently, in production, from a stakeholder. A contract moves that discovery to the moment of change, where it is cheap.\n\nA useful contract has four layers. Schema: column names, types, nullability, and keys. Semantics: what each field means, valid values, units, and timezone conventions, which is where most real disagreements hide. Quality and service levels: freshness, completeness, uniqueness, and validity expectations with thresholds. And change management: versioning, what counts as breaking, notice periods, and deprecation paths. Tools help enforce pieces of this, from dbt model contracts and schema registries for streaming to contract specification formats such as the Open Data Contract Standard, but the contract is fundamentally a social agreement with technical enforcement, not a file format.\n\nThis sheet covers contract contents, breaking versus non-breaking changes, enforcement points in batch and streaming pipelines, and the operating habits that keep contracts alive instead of laminated.\n\nAdoption works best incrementally: contract one critical dataset end to end, with enforcement and a named owner, and let a prevented incident make the case for the next ten. Teams that begin by drafting contracts for every table in the warehouse usually produce documents nobody enforces, whereas a small set of living contracts creates the templates, tooling, and habits that make broader coverage cheap and credible.","whenToUse":{"use":["You publish datasets other teams depend on and changes keep breaking them","You consume upstream data and need guarantees instead of surprises","You are adopting dbt contracts, a schema registry, or a contract standard","You need versioning and deprecation rules for shared datasets"],"avoid":["You need check syntax only; see the Soda and Great Expectations sheets","You need dbt test mechanics; see the dbt Tests sheet","You need streaming infrastructure; see the Kafka sheets"]},"sections":[{"title":"What a Contract Contains","type":"table","columns":["Layer","Contents","Notes"],"items":[["Schema","Column names, types, nullability, primary key","The machine-checkable skeleton; necessary, not sufficient"],["Semantics","Field definitions, units, currency, timezone, valid values","Where real disagreements hide; write it in plain language"],["Grain","One row per what, stated explicitly","Half of all downstream bugs are grain misunderstandings"],["Freshness SLA","Expected landing cadence and maximum acceptable delay","Tie alerts to the promise, not to a guess"],["Completeness","Expected volume band and reconciliation totals","Row counts and sums compared with the source where possible"],["Quality rules","Uniqueness, validity, and referential expectations","Enforced by checks; the contract states the thresholds"],["Ownership","Producer team, contact, and escalation path","A contract without an owner is a wish"],["Consumers","Registered downstream users and their criticality","You cannot manage breaking changes for unknown consumers"],["Version and changelog","Semantic version with dated change entries","Consumers pin or track versions deliberately"],["Deprecation policy","Notice period and migration support","Agreed before anyone needs it, not during an incident"]]},{"title":"Breaking vs Non-Breaking Changes","type":"table","columns":["Change","Breaking?","Notes"],"items":[["Add a nullable column","Usually not","Consumers selecting explicit columns are unaffected; SELECT * consumers may break"],["Add a required column","Yes for producers' writers","Existing producers cannot populate it without work"],["Rename a column","Yes","Treat as drop plus add; provide a transition period with both names"],["Drop a column","Yes","Even if unused by known consumers; unknown consumers exist"],["Widen a type","Often safe","Integer to bigint usually fine; string length changes need care"],["Narrow a type","Yes","Truncation and overflow appear in production data, not tests"],["New enum value","Potentially","Downstream CASE logic and filters may mishandle unseen values"],["Change field meaning","Yes, worst kind","Same name and type, different semantics; only communication catches it"],["Change grain","Yes","Every aggregation downstream silently changes value"],["Change freshness cadence","Yes for SLA consumers","Hourly to daily breaks intraday decisions without any schema change"],["Reorder columns","Sometimes","Positional consumers and some file readers break; avoid gratuitous reordering"],["Tighten nullability","Yes for writers","Producers emitting NULLs start failing enforcement"]]},{"title":"Enforcement Points","type":"table","columns":["Where","Mechanism","Notes"],"items":[["dbt model contract","contract: enforced: true with column types in YAML","Build fails when the model output drifts from the declared schema"],["Schema registry","Avro or Protobuf compatibility checks for Kafka topics","Backward or full compatibility modes gate producer deployments"],["CI contract tests","Producer pipeline tests against the published contract","Breaking changes fail the pull request, not production"],["Consumer-driven tests","Consumers register expectations the producer runs","Catches semantic needs the producer did not anticipate"],["Quality checks","Soda or Great Expectations suites encoding SLA thresholds","Freshness, volume, and validity monitored continuously"],["Schema diff alerts","Scheduled comparison of actual versus contracted schema","Catches out-of-band changes in source systems"],["Contract registry","Published contracts in a catalog with owners and versions","Discoverability is what makes contracts usable at scale"],["Specification formats","Open Data Contract Standard YAML and similar","A shared format helps tooling; content matters more than format"]]},{"title":"Operating Contracts Well","type":"table","columns":["Practice","How","Notes"],"items":[["Start with critical datasets","Contract the tables whose breakage pages people","Blanket coverage produces laminated documents nobody maintains"],["Version semantically","Major for breaking, minor for additive, patch for fixes","Consumers can reason about upgrade risk at a glance"],["Dual-publish transitions","Old and new versions side by side during migration","Deprecation without a bridge is just breakage with notice"],["Register consumers","Require registration for production dependence","Enables impact analysis before changes ship"],["Review on change","Contract diff reviewed like API diff in the pull request","The reviewer asks who breaks, not just whether tests pass"],["Monitor SLAs","Freshness and completeness dashboards per contract","A contract nobody measures will be violated silently"],["Incident linkage","Contract breaches open incidents with the owner paged","Consequences make the agreement real"],["Retire stale contracts","Remove or archive datasets nobody consumes","Dead contracts dilute trust in live ones"]]},{"title":"A dbt Model Contract With SLA Metadata","type":"code","language":"yaml","code":"# models/marts/_marts__models.yml\nmodels:\n  - name: fct_orders\n    description: >\n      One row per completed order. Amounts in USD, timestamps in UTC.\n      Contract owner: analytics-engineering. Version 2.1.0.\n    config:\n      contract:\n        enforced: true\n    columns:\n      - name: order_id\n        data_type: bigint\n        constraints:\n          - type: not_null\n          - type: primary_key\n      - name: customer_id\n        data_type: bigint\n        constraints:\n          - type: not_null\n      - name: status\n        data_type: varchar\n        constraints:\n          - type: check\n            expression: \"status in ('paid','shipped','refunded')\"\n      - name: amount_usd\n        data_type: numeric(18,2)\n      - name: ordered_at\n        data_type: timestamp_ntz\n    meta:\n      contract:\n        owner: analytics-engineering\n        version: 2.1.0\n        freshness_sla_hours: 2\n        consumers: [finance-reporting, growth-dashboard]"},{"title":"Practitioner Tips","type":"tips","items":["Contract the datasets whose breakage pages people first","Write semantics and grain in plain language; schema alone is not a contract","Classify changes as breaking or not before shipping, with consumers in the loop","Dual-publish during transitions instead of breaking and apologising","Enforce in CI and at runtime; an unenforced contract is documentation","Register consumers so impact analysis is possible","Monitor freshness and completeness against the promised SLA","Version semantically and keep a changelog consumers can diff"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"Critical datasets contracted","detail":"Schema, semantics, grain, SLA, and owner documented","checked":true},{"label":"Enforcement automated","detail":"dbt contracts, registry checks, or CI tests gate changes","checked":true},{"label":"Consumers registered","detail":"Downstream dependents known before changes ship","checked":true},{"label":"Versioning policy agreed","detail":"Breaking-change and deprecation rules written down","checked":true},{"label":"SLAs monitored","detail":"Freshness and completeness alerted against the promise","checked":true},{"label":"Transitions dual-published","detail":"Migrations have a bridge, not a cliff","checked":true}]}],"faqs":[{"question":"What is a data contract in one sentence?","answer":"An explicit, versioned agreement between a producer and its consumers covering schema, field semantics, grain, quality and freshness levels, ownership, and how changes will be managed. Its purpose is to surface breaking changes at the moment they are made, in CI or review, instead of in production dashboards."},{"question":"How do data contracts differ from data quality checks?","answer":"Checks are enforcement mechanisms that test whether data meets expectations. A contract is the agreement that states those expectations plus semantics, ownership, SLAs, and change rules. Soda or Great Expectations suites and dbt tests implement parts of a contract; they do not replace the agreement about meaning and evolution."},{"question":"Which changes are breaking?","answer":"Renames, drops, type narrowing, grain changes, semantic redefinitions, and cadence changes are breaking. Adding a nullable column is usually safe, though SELECT * consumers can still break. New enum values are potentially breaking for downstream logic. When in doubt, treat the change as breaking and dual-publish through a transition."},{"question":"Do I need a contract specification standard?","answer":"Not to start. A versioned YAML or markdown contract in the repo, enforced by dbt contracts or CI tests, delivers most of the value. Standards such as the Open Data Contract Standard help when tooling must read contracts across teams. Content and enforcement matter more than format; adopt a standard when interoperability becomes the bottleneck."},{"question":"How do contracts work for streaming data?","answer":"Through schema registries with compatibility modes: producers register Avro or Protobuf schemas for a topic, and incompatible changes are rejected at deployment. The contract still needs semantics, ownership, and SLA layers beyond the schema, because a compatible schema can still change meaning or cadence in ways that break consumers."},{"question":"Who should own a data contract?","answer":"The producing team owns honouring it; consumers own registering their dependence and migrating during deprecation windows. Platform teams provide enforcement tooling and the registry. If ownership is assigned to a central governance team that does not produce the data, contracts become paperwork and producers route around them."}],"relatedSlugs":["soda-data-quality","great-expectations","dbt-tests","data-quality-testing","openlineage"],"relatedArticles":["/articles/data-contracts-schema-brekage-guide","/articles/from-etl-pipelines-to-reusable-data-products"]},{"slug":"openlineage","title":"OpenLineage Cheat Sheet","shortDescription":"OpenLineage cheat sheet: run events, jobs, datasets, facets, Marquez, and Airflow, dbt, and Spark integrations.","category":"architecture","difficulty":"Intermediate","lastUpdated":"2026-12-19","intro":"OpenLineage is an open specification for describing data lineage as events: a job started, it read these datasets, it wrote those datasets, it completed or failed. That simple model, emitted by the tools that already run your pipelines, is what makes lineage collectable without manual documentation. Airflow, dbt, Spark, Flink, and other integrations emit OpenLineage events as a side effect of execution, and a backend such as Marquez stores them and answers the questions that matter during incidents and audits: what produced this table, what breaks if this source changes, which run wrote the bad partition, and how fresh is everything upstream of this dashboard. The alternative, lineage drawn by hand in a wiki, is wrong within a quarter.\n\nThe design judgements are about identity and coverage. Dataset identity must be stable and canonical: the same table reached through different tools, environments, or connection strings must resolve to one node, or the graph fragments into duplicates that answer nothing. Namespaces exist for exactly this, separating environments and systems while keeping names comparable. Coverage should start where value concentrates: production pipelines feeding shared datasets, with column-level lineage where the integration supports it and the questions justify it. Emitting events from every notebook and ad-hoc query pollutes the graph; emitting from nothing but the warehouse misses the ingestion half of the story.\n\nThis sheet covers the event model, facets, emitting events directly, the major integrations, Marquez as a backend, and operating lineage so it stays trustworthy.\n\nTrust is the real deliverable. A lineage graph that is ninety percent complete but silently missing the ingestion step that matters will mislead an impact analysis at exactly the wrong moment, so coverage gaps should be visible, emission failures monitored, and critical paths verified end to end after major pipeline changes. Treat lineage quality as an operational metric with an owner, not as a by-product that either happens or does not.","whenToUse":{"use":["You need lineage across Airflow, dbt, Spark, or Flink pipelines","You are adopting Marquez or another OpenLineage backend","You emit lineage events from custom Python pipelines","You answer impact and root-cause questions during data incidents"],"avoid":["You need dbt's internal model graph only; see the dbt sheets","You need data quality checks; see the Soda and Great Expectations sheets","You need a full catalog evaluation; this sheet covers the lineage standard"]},"sections":[{"title":"Core Event Model","type":"table","columns":["Concept","Meaning","Notes"],"items":[["RunEvent","A lifecycle event for one job run","eventType is START, RUNNING, COMPLETE, ABORT, or FAIL"],["Job","The named process: a DAG task, dbt model, Spark application","Identified by namespace plus name; keep names stable across deploys"],["Run","One execution of a job, with a unique runId","Parent run facets link tasks to their orchestrator run"],["Dataset","An input or output: table, file set, topic","Identified by namespace plus name; canonical naming is everything"],["Namespace","Scope separating systems and environments","For example a warehouse account or an Airflow environment"],["Inputs and outputs","Datasets read and written by the run","Declared on START where known, refined on COMPLETE"],["Facets","Structured metadata attached to jobs, runs, and datasets","Schema, datasource, column lineage, error messages, and more"],["Producer","URI identifying the emitting integration and version","Helps debug which integration emitted a malformed event"]]},{"title":"Facets That Matter","type":"table","columns":["Facet","Attached to","Notes"],"items":[["SchemaDatasetFacet","Dataset","Column names and types at read or write time"],["DataSourceDatasetFacet","Dataset","Connection identity so the same table resolves across tools"],["ColumnLineageDatasetFacet","Output dataset","Which input columns produced each output column"],["ParentRunFacet","Run","Links a task run to its DAG or pipeline run"],["ErrorMessageRunFacet","Run","Failure detail on FAIL events for triage"],["NominalTimeRunFacet","Run","Scheduled time versus actual start, for SLA analysis"],["JobTypeJobFacet","Job","Processing type and integration, such as BATCH or STREAMING"],["Ownership facets","Job and dataset","Owner metadata for routing questions and incidents"],["Custom facets","Any entity","Namespaced extensions; document them or they become noise"],["Documentation facets","Job and dataset","Descriptions carried from code into the catalog"]]},{"title":"Emitting Events","type":"table","columns":["Step","Pattern","Notes"],"items":[["Python client","from openlineage.client import OpenLineageClient","Emit RunEvents directly from custom pipelines"],["Build a START event","RunEvent(eventType=START, run=Run(runId), job=Job(namespace, name), inputs=[...], outputs=[...])","Generate a UUID runId per execution and reuse it on completion"],["Complete or fail","Same runId with COMPLETE or FAIL eventType","A START without an ending looks like a hung run forever"],["Transport","HTTP to a backend, or Kafka for buffering","Kafka transport decouples emitters from backend availability"],["Configuration","OPENLINEAGE_URL and related environment variables","Integrations read standard env config; set it per environment"],["Dataset naming","Use canonical names: database.schema.table","Lowercase consistently; case differences fragment the graph"],["Idempotency","Events keyed by runId can be resent safely","Retries should not duplicate runs in the backend"],["Validation","Test events against the specification schema in CI","Malformed events fail silently in some backends; catch them early"]]},{"title":"Integrations & Backends","type":"table","columns":["Tool","Integration","Notes"],"items":[["Airflow","OpenLineage provider with extractors per operator","Emits task-level events; custom operators may need extractors"],["dbt","dbt-ol wrapper or adapter integration","Model-level lineage including sources and exposures where configured"],["Spark","OpenLineage Spark listener jar","Captures reads and writes including file and table formats"],["Flink","OpenLineage Flink integration","Streaming jobs emit events with dataset facets"],["Marquez","Reference backend and UI for OpenLineage events","Stores events, serves lineage graph and run history APIs"],["Catalogs","Several catalogs ingest OpenLineage events","Evaluate identity resolution and column lineage support"],["Impact analysis","Query downstream datasets before changing a source","The payoff use case; wire it into change review"],["Freshness views","Last successful run per dataset from event history","Turns lineage data into operational monitoring"]]},{"title":"Emit Lineage From a Custom Python Job","type":"code","language":"python","code":"import uuid\nfrom datetime import datetime, timezone\n\nfrom openlineage.client import OpenLineageClient\nfrom openlineage.client.event_v2 import Dataset, Job, Run, RunEvent, RunState\n\nclient = OpenLineageClient.from_environment()  # OPENLINEAGE_URL etc.\nrun_id = str(uuid.uuid4())\njob = Job(namespace=\"data-platform\", name=\"load_orders\")\ninputs = [Dataset(namespace=\"s3://landing\", name=\"orders/\")]\noutputs = [Dataset(namespace=\"warehouse\", name=\"analytics.raw_orders\")]\n\ndef emit(state: RunState) -> None:\n    client.emit(RunEvent(\n        eventType=state,\n        eventTime=datetime.now(timezone.utc).isoformat(),\n        run=Run(runId=run_id),\n        job=job,\n        inputs=inputs,\n        outputs=outputs,\n        producer=\"https://example.com/load-orders/1.0.0\",\n    ))\n\nemit(RunState.START)\ntry:\n    load_orders()\nexcept Exception:\n    emit(RunState.FAIL)\n    raise\nemit(RunState.COMPLETE)"},{"title":"Practitioner Tips","type":"tips","items":["Canonicalise dataset names across tools before scaling emission","Emit START and a terminal event for every run, including failures","Start with production pipelines feeding shared datasets","Use parent run facets so task lineage rolls up to pipeline runs","Buffer through Kafka when backend downtime must not lose events","Keep job names stable across deploys; renames orphan history","Validate custom facets and document them like an API","Use lineage in change review, or collection effort will not be sustained"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"Identity canonical","detail":"Same dataset resolves to one node across tools and environments","checked":true},{"label":"Terminal events guaranteed","detail":"Failures emit FAIL; no permanently running runs","checked":true},{"label":"Coverage prioritised","detail":"Production pipelines first; notebooks excluded","checked":true},{"label":"Backend monitored","detail":"Event ingestion lag and rejection rates alerted","checked":true},{"label":"Column lineage where valuable","detail":"Enabled for critical datasets, not by default everywhere","checked":true},{"label":"Impact analysis in workflow","detail":"Downstream checks part of schema-change review","checked":true}]}],"faqs":[{"question":"What problem does OpenLineage actually solve?","answer":"It standardises how tools report lineage so events from Airflow, dbt, Spark, and custom code land in one graph. That graph answers impact analysis, root-cause, and freshness questions from observed execution rather than hand-drawn diagrams. Without a standard, every tool's lineage stays trapped in its own UI."},{"question":"How is OpenLineage different from a data catalog?","answer":"OpenLineage is the event specification and collection mechanism; a catalog is a product that stores, enriches, and presents metadata, often including lineage. Marquez is the reference backend focused on lineage itself. Many catalogs ingest OpenLineage events, so adopting the standard does not lock you into one catalog."},{"question":"Why does my lineage graph show duplicate datasets?","answer":"Identity fragmentation: the same table emitted with different namespaces, casing, or naming conventions by different tools. Fix it by canonicalising dataset names and namespaces at emission, using datasource facets consistently, and agreeing naming rules across integrations before scaling coverage. Deduplicating after the fact is far harder."},{"question":"Do I get column-level lineage automatically?","answer":"Where integrations support it, through the column lineage facet on output datasets. dbt and Spark integrations can emit it for many transformations, but complex SQL, UDFs, and custom code reduce accuracy. Enable it for critical datasets, spot-check against known transformations, and treat it as strong evidence rather than proof."},{"question":"What happens if the lineage backend is down?","answer":"Depends on transport. Direct HTTP emission may drop events or, worse, slow pipelines if configured synchronously. Buffering through Kafka or an async transport decouples pipeline execution from backend availability. Lineage collection must never be able to fail the pipeline it observes."},{"question":"Where should I start with adoption?","answer":"Pick one orchestrator and one transformation tool feeding shared production datasets, canonicalise naming, and run Marquez or your catalog's ingestion. Prove value with one impact-analysis or incident question answered from the graph, then expand coverage. Starting everywhere at once produces a fragmented graph nobody trusts."}],"relatedSlugs":["data-contracts","airflow-essentials","dbt-commands","data-quality-testing","dagster-essentials"],"relatedArticles":["/articles/dbt-column-lineage-browser-select-star-limits","/articles/snowflake-horizon-context-governance"]},{"slug":"apache-paimon","title":"Apache Paimon Cheat Sheet","shortDescription":"Apache Paimon cheat sheet: primary-key tables, merge engines, changelog, buckets, compaction, and Flink/Spark SQL.","category":"architecture","difficulty":"Advanced","lastUpdated":"2026-12-19","intro":"Apache Paimon is a lakehouse table format built on a log-structured merge tree, designed for streaming-first workloads: continuous upserts from CDC, changelog consumption downstream, and both batch and stream reads over the same table. It grew out of the Flink ecosystem, and that heritage shows in its strengths. Where Iceberg and Delta centre on snapshot isolation for batch analytics, and Hudi on record-level upserts with incremental queries, Paimon treats the changelog as a first-class output: a primary-key table can emit a stream of inserts, updates, and deletes that downstream Flink jobs consume like a database replication log, enabling streaming joins and continuously updated aggregates over lake storage.\n\nThe core decisions are table type and merge behaviour. Append tables suit immutable event data. Primary-key tables deduplicate by key using a merge engine you choose: deduplicate keeps the latest record, partial-update merges columns from different sources, aggregation maintains running sums and counts, and first-row keeps the earliest. Bucketing by key determines parallelism and file layout, and changelog production settings decide what downstream consumers see. These choices are hard to reverse, so they deserve the same care as a database schema design.\n\nThis sheet covers table design, merge engines, writing and reading from Flink and Spark, snapshots and time travel, and the compaction and operational habits that keep a streaming lakehouse table healthy.\n\nOperationally, the table is only as healthy as its background services: compaction must keep pace with streaming writes, snapshot expiry must respect downstream consumers, and checkpoint failures in the writing job show up first as stale snapshots rather than loud errors. Monitor snapshot age, compaction backlog, and file counts per bucket from day one, because a streaming lakehouse degrades gradually and then all at once when reads start scanning unmerged runs.","whenToUse":{"use":["You stream CDC upserts into lake storage with Flink","Downstream jobs need a changelog stream from a lakehouse table","You evaluate Paimon against Hudi, Iceberg, and Delta for streaming","You run partial-update or aggregation merge patterns"],"avoid":["You need batch-first lakehouse design; see the Iceberg and Delta sheets","You need upserts without changelog consumption; see the Apache Hudi sheet","You need dimension semantics; see Slowly Changing Dimensions"]},"sections":[{"title":"Table Design","type":"table","columns":["Choice","Syntax / option","Notes"],"items":[["Append table","CREATE TABLE events (...) with no primary key","Immutable inserts; simplest and cheapest for event data"],["Primary-key table","PRIMARY KEY (order_id) NOT ENFORCED","Upserts deduplicate by key through the merge engine"],["Partitioning","PARTITIONED BY (dt)","Coarse time partitioning for pruning and lifecycle management"],["Buckets","'bucket' = '8'","Hash buckets by key set write parallelism and file count; size deliberately"],["Bucket key","'bucket-key' = 'order_id'","Defaults to the primary key; must align with update patterns"],["Sequence field","'sequence.field' = 'updated_at'","Orders versions of a key so late older records do not overwrite newer ones"],["File format","'file.format' = 'parquet'","Parquet or ORC data files with Paimon metadata and manifests"],["Catalog","Filesystem, Hive metastore, or REST catalog","Determines how engines discover tables and snapshots"]]},{"title":"Merge Engines & Changelog","type":"table","columns":["Engine / option","Behaviour","Notes"],"items":[["Deduplicate","Keeps the latest record per key","Default; the CDC current-state table pattern"],["Partial-update","Merges non-null columns from successive updates","Wide tables assembled from multiple source streams"],["Aggregation","Maintains aggregate columns such as sum and count","Continuously updated rollups without downstream recomputation"],["First-row","Keeps the earliest record per key","Deduplication keeping first occurrence, for event streams"],["Changelog producer: none","No changelog; batch reads only","Cheapest when downstream does not stream from the table"],["Changelog producer: input","Changelog mirrors incoming records","Requires the input to already be a correct changelog"],["Changelog producer: lookup","Compares against stored state to emit true changes","Correct update and delete semantics at extra read cost"],["Changelog producer: full-compaction","Changelog emitted during full compaction","Batch-friendly changelog with compaction-time latency"]]},{"title":"Writing & Reading","type":"table","columns":["Operation","Syntax","Notes"],"items":[["Flink streaming upsert","INSERT INTO orders SELECT ... FROM kafka_source","Continuous job; checkpointing commits snapshots"],["Spark batch write","df.write.format('paimon').mode('append').saveAsTable('orders')","Batch loads and backfills alongside streaming writers"],["Batch read","SELECT * FROM orders WHERE dt = '2026-12-19'","Snapshot read at the latest committed state"],["Streaming read","Flink SELECT with scan mode streaming","Consumes the changelog as it is produced"],["Incremental read","Read between two snapshot ids","Batch analogue of changelog consumption for downstream jobs"],["Time travel","SELECT * FROM orders /*+ OPTIONS('scan.snapshot-id'='42') */","Read a historical snapshot within retention"],["Lookup join","Flink lookup join against a Paimon dimension table","Enrich streams from lake storage without a separate serving store"],["CDC ingestion","Paimon CDC connectors for MySQL and other sources","Synchronises database tables into Paimon with schema handling"]]},{"title":"Snapshots, Compaction & Operations","type":"table","columns":["Mechanism","Syntax / option","Notes"],"items":[["Snapshots","Each commit creates a snapshot with manifests","The unit of time travel, incremental reads, and rollback"],["Compaction","Background merging of sorted runs per bucket","Streaming writes need it scheduled or read cost grows"],["Full compaction","'full-compaction.delta-commits' setting","Periodic complete merge; also drives full-compaction changelog"],["Snapshot expiry","'snapshot.time-retained' and count limits","Bounds storage and time-travel window; respect consumer lag"],["Tags","Create tags on snapshots for long retention","Protects month-end or audit snapshots from expiry"],["Branches","Branch tables for experimentation","Isolated evolution without disturbing the main table"],["Orphan file cleanup","Remove files not referenced by snapshots","Run after failed jobs to reclaim storage"],["Monitoring","Snapshot age, compaction backlog, file counts","Stale snapshots mean streaming commits are stuck"]]},{"title":"Flink CDC Primary-Key Table With Changelog","type":"code","language":"sql","code":"-- Flink SQL: current-state orders table fed by CDC,\n-- emitting a changelog for downstream streaming jobs.\nCREATE TABLE orders (\n  order_id BIGINT,\n  customer_id BIGINT,\n  status STRING,\n  amount DECIMAL(18, 2),\n  updated_at TIMESTAMP(3),\n  dt STRING,\n  PRIMARY KEY (order_id) NOT ENFORCED\n) PARTITIONED BY (dt)\nWITH (\n  'bucket' = '8',\n  'merge-engine' = 'deduplicate',\n  'sequence.field' = 'updated_at',\n  'changelog-producer' = 'lookup',\n  'snapshot.time-retained' = '7d',\n  'file.format' = 'parquet'\n);\n\nINSERT INTO orders\nSELECT order_id, customer_id, status, amount, updated_at,\n       DATE_FORMAT(updated_at, 'yyyy-MM-dd')\nFROM kafka_orders_cdc;\n\n-- Batch check of current state (Spark or Flink batch mode)\n-- SELECT status, COUNT(*), SUM(amount) FROM orders GROUP BY status;"},{"title":"Practitioner Tips","type":"tips","items":["Choose the merge engine from the update pattern, not by default","Set a sequence field so out-of-order CDC cannot resurrect stale rows","Size buckets for write parallelism and file counts, then leave them alone","Pick changelog producer mode by downstream needs and latency tolerance","Schedule compaction and watch its backlog like a pipeline SLA","Retain snapshots longer than your slowest incremental consumer's lag","Tag snapshots you must keep for audit or month-end","Reconcile primary-key tables against the source after CDC incidents"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"Merge engine chosen deliberately","detail":"Deduplicate, partial-update, aggregation, or first-row with rationale","checked":true},{"label":"Sequence field set","detail":"Version ordering survives out-of-order arrival","checked":true},{"label":"Buckets sized","detail":"Parallelism and file counts match write volume","checked":true},{"label":"Changelog mode justified","detail":"Downstream consumption pattern drives the choice","checked":true},{"label":"Compaction monitored","detail":"Backlog and snapshot age alerted","checked":true},{"label":"Retention bounded","detail":"Snapshot expiry respects consumer lag and audit tags","checked":true}]}],"faqs":[{"question":"How is Paimon different from Hudi and Iceberg?","answer":"Paimon is streaming-first: primary-key tables with merge engines and first-class changelog production for downstream stream processing, rooted in the Flink ecosystem. Hudi emphasises record-level upserts and incremental batch queries. Iceberg emphasises a neutral table specification and batch snapshot analytics. The right choice follows your dominant consumption pattern."},{"question":"What does the merge engine decide?","answer":"How multiple records with the same primary key combine. Deduplicate keeps the latest, partial-update merges columns from different updates, aggregation maintains running aggregates, and first-row keeps the earliest. It is a modelling decision about what an update means, and changing it later generally means rebuilding the table."},{"question":"Why do I need a sequence field?","answer":"CDC and streaming sources can deliver versions out of order. Without a sequence field, arrival order decides which record wins, so a delayed stale update can overwrite current state. A monotonic updated_at or source sequence number makes the newest version win regardless of arrival order."},{"question":"Which changelog producer mode should I use?","answer":"None if downstream only batch-reads. Input if your source already emits a correct changelog. Lookup when you need true insert, update, and delete semantics computed against stored state. Full-compaction when changelog latency tied to compaction is acceptable. Each step up costs more compute or latency for stronger semantics."},{"question":"What is a bucket and how many do I need?","answer":"Buckets hash-partition primary-key data within a partition, setting write parallelism and the number of file groups compaction manages. Too few bottlenecks streaming writes; too many creates small files and compaction overhead. Size from write throughput and data volume, and treat changes as a table rebuild."},{"question":"Can Spark and Flink share a Paimon table?","answer":"Yes; that is a core design goal. Flink typically handles streaming writes and changelog consumption, Spark handles batch reads, backfills, and analytics over the same snapshots. Coordinate writers so batch and streaming jobs do not commit conflicting changes to the same partitions without a plan."}],"relatedSlugs":["apache-hudi","apache-iceberg","delta-lake","cdc-debezium","apache-flink-streaming"],"relatedArticles":["/articles/delta-lake-vs-iceberg","/articles/cdc-snapshot-to-binlog-handoff-watermark-architecture"]},{"slug":"apache-nifi","title":"Apache NiFi Cheat Sheet for Data Engineers","shortDescription":"Apache NiFi cheat sheet: FlowFiles, processors, backpressure, provenance, record conversion, and flow design.","category":"orchestration","difficulty":"Intermediate","lastUpdated":"2026-12-19","intro":"Apache NiFi is a dataflow system for moving and transforming data between systems, built around a visual canvas of processors connected by queues. Its unit of work is the FlowFile: content plus attributes, flowing from processor to processor, with backpressure on every connection and a provenance repository recording where each piece of data came from and what happened to it. NiFi shines where data engineering meets integration plumbing: polling file drops, consuming APIs and queues, routing by content, converting formats, and delivering to lakes, warehouses, and downstream systems, especially when sources are numerous, formats are messy, and lineage and replay matter.\n\nThe design judgements are about granularity and failure. Processors should do one thing, with record-oriented processors such as ConvertRecord and QueryRecord handling structured data in bulk rather than splitting every record into its own FlowFile, which drowns the system in overhead. Connections need backpressure thresholds so a slow destination pauses upstream polling instead of filling disks. Failure relationships must go somewhere deliberate: a retry loop with limits, a dead-letter destination, or an alert, never an auto-terminated relationship that silently discards data. Parameter contexts and controller services keep credentials and environment differences out of the flow definition, which is what makes flows promotable between environments.\n\nThis sheet covers the core concepts, the processors data engineers reach for, record handling, provenance and operations, and the flow-design habits that keep NiFi reliable in production.\n\nTeam habits matter as much as processor choice. Name process groups for the business flow they implement, document sources and destinations on the canvas, and keep a runbook entry for every dead-letter path explaining who triages it and how replay works. Flows built this way survive staff changes; flows that exist only as one engineer's canvas archaeology become the reason a migration project gets funded.","whenToUse":{"use":["You move data between files, APIs, queues, lakes, and warehouses","You need routing, format conversion, and provenance for ingestion flows","You operate NiFi clusters and debug backpressure or provenance","You evaluate NiFi against code-first ingestion frameworks"],"avoid":["You need warehouse transformation logic; see the dbt sheets","You need Python API ingestion patterns; see the Python API Ingestion sheet","You need stream processing analytics; see the Flink and Structured Streaming sheets"]},"sections":[{"title":"Core Concepts","type":"table","columns":["Concept","Meaning","Notes"],"items":[["FlowFile","Content plus attributes moving through the flow","Attributes carry metadata such as filename, path, and routing keys"],["Processor","A unit of work: get, transform, route, deliver","One responsibility per processor keeps flows debuggable"],["Connection","Queue between processors with backpressure settings","Object count and size thresholds pause upstream when full"],["Process Group","A named sub-flow with input and output ports","The unit of reuse and team ownership on the canvas"],["Controller Service","Shared configuration: record readers, writers, connections","Defined once, referenced by many processors"],["Parameter Context","Environment-specific values for a process group","Promote flows between environments without editing processors"],["Provenance","Recorded lineage of every FlowFile event","Answers where data came from and what transformed it"],["Bulletin","Processor warnings and errors surfaced in the UI","First stop when a flow stalls"],["Registry","Version control for flows via NiFi Registry or Git","Flows are code; version and review them"],["Clustering","Multiple nodes sharing flow and load","Stateful processors need primary-node or single-node scheduling care"]]},{"title":"Processors You Will Use","type":"table","columns":["Task","Processor","Notes"],"items":[["Poll a directory","ListFile then FetchFile","List and fetch separately so listing stays cheap and resumable"],["Watch a directory","GetFile","Simple local ingestion; prefer ListFile patterns at scale"],["Call an API","InvokeHTTP","Handles auth, pagination patterns need flow design around it"],["Consume Kafka","ConsumeKafkaRecord","Record-oriented consumption with schema registry support"],["Publish Kafka","PublishKafkaRecord","Pair with record writers for Avro or JSON output"],["Query a database","QueryDatabaseTable or ExecuteSQLRecord","Incremental extraction by maximum-value columns"],["Write to object storage","PutS3Object or PutAzureBlobStorage","Partition paths from attributes such as date and source"],["Route by content","RouteOnAttribute or RouteOnContent","Attribute routing is cheaper; content routing inspects payloads"],["Split and merge","SplitRecord, MergeRecord","Merge small files before lake delivery to avoid small-file problems"],["Execute scripts","ExecuteScript or ExecuteStreamCommand","Escape hatch; prefer native processors for maintainability"]]},{"title":"Record Handling & Transformation","type":"table","columns":["Pattern","Processor / service","Notes"],"items":[["Convert formats","ConvertRecord with reader and writer services","CSV to Avro, JSON to Parquet, with schema awareness"],["Filter and project","QueryRecord with SQL over records","SELECT and WHERE over FlowFile records without splitting"],["Validate records","ValidateRecord against a schema","Route invalid records to a quarantine path with reasons"],["Transform JSON","JoltTransformJSON","Declarative JSON reshaping without code"],["Update attributes","UpdateAttribute with expression language","Derive partition paths, filenames, and routing keys"],["Expression language","${filename:substringAfterLast('.')}","NiFi's attribute expression syntax; test edge cases like missing attributes"],["Schema registry","AvroSchemaRegistry controller service","Shared schemas for record readers and writers"],["Deduplicate","DetectDuplicate with a distributed cache","Idempotent ingestion when sources redeliver"],["Wait and notify","Wait and Notify processors","Coordinate flows that must not overlap"],["Retry with limits","RetryFlowFile or loop with a counter attribute","Bounded retries, then dead-letter; never infinite loops"]]},{"title":"Operations & Reliability","type":"table","columns":["Concern","Practice","Notes"],"items":[["Backpressure","Set object and size thresholds on every connection","Protects disks and makes slow destinations visible"],["Failure relationships","Route failure to retry, dead-letter, or alert","Auto-terminating failure silently discards data"],["Provenance queries","Search by filename, attribute, or time range","Replay from provenance where retention allows"],["Content repository","Size and monitor repositories on fast disks","FlowFile content lives here; disk full stalls everything"],["Sensitive properties","Mark passwords sensitive; use parameter contexts","Keeps secrets out of flow exports and version control"],["Scheduling","Timer, cron, and concurrent task settings per processor","Polling intervals are load decisions for source systems"],["Primary node tasks","Schedule singleton processors on the primary node","Prevents duplicate polling in a cluster"],["Flow promotion","Registry versions promoted across environments","Parameter contexts carry environment differences"],["Monitoring","Bulletins, status history, and reporting tasks","Export metrics to your observability stack"],["MiNiFi","Lightweight agents at the edge","Collect from remote sites into central NiFi with provenance"]]},{"title":"Ingestion Flow Shape (Processor Chain)","type":"code","language":"json","code":"ListFile (poll /landing/orders, recursive)\n  -> FetchFile\n  -> ValidateRecord (Avro schema: orders v3)\n       |-- invalid --> PutS3Object (s3://quarantine/orders/) + alert\n       |-- valid   --> ConvertRecord (CSV reader -> Parquet writer)\n                        -> UpdateAttribute (partition dt from filename)\n                        -> MergeRecord (bin-pack to ~128 MB)\n                        -> PutS3Object (s3://lake/orders/dt=${dt}/)\n                             |-- failure --> RetryFlowFile (max 5)\n                             |                -> dead-letter process group\n                             |-- success --> PublishKafkaRecord (orders.landed)\n\nConnection settings on every queue:\n  backpressure object threshold: 10000\n  backpressure size threshold: 1 GB\nParameter context: landing paths, bucket names, credentials per environment"},{"title":"Practitioner Tips","type":"tips","items":["Keep processors single-purpose; record processors over per-record splitting","Set backpressure on every connection before go-live","Route every failure relationship somewhere deliberate and visible","Merge small files before delivering to a lake","Parameterise environment differences; never edit flows per environment","Version flows in a registry and review changes like code","Use provenance for incident questions instead of guessing","Bound every retry loop and dead-letter what exhausts it"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"Backpressure configured","detail":"Thresholds on all connections; disks protected","checked":true},{"label":"Failures routed","detail":"Retry limits and dead-letter paths in place","checked":true},{"label":"Secrets parameterised","detail":"Sensitive properties and parameter contexts used","checked":true},{"label":"Flows versioned","detail":"Registry or Git history with reviewed promotions","checked":true},{"label":"Provenance retained","detail":"Retention sized for incident investigation needs","checked":true},{"label":"Repositories monitored","detail":"Content and provenance disk usage alerted","checked":true}]}],"faqs":[{"question":"When is NiFi the right tool versus writing Python ingestion?","answer":"NiFi suits many-source integration plumbing: file drops, APIs, queues, routing, and format conversion with provenance and backpressure built in. Python suits bespoke logic, complex transformations, and teams that prefer code review and unit tests over a canvas. The deciding factors are source count, format messiness, and how much lineage and replay you need for free."},{"question":"What is backpressure and why does it matter?","answer":"Each connection queue has object-count and size thresholds; when full, upstream processors pause instead of producing more FlowFiles. Without it, a slow destination lets queues grow until disks fill and the whole node stalls. With it, the bottleneck is visible and contained, and polling sources slow down gracefully."},{"question":"Why should I avoid splitting every record into its own FlowFile?","answer":"Per-record FlowFiles multiply provenance, queueing, and scheduling overhead until throughput collapses. Record-oriented processors such as ConvertRecord, QueryRecord, and ValidateRecord process batches of records inside one FlowFile with schema awareness. Split only when records genuinely need independent routing or delivery."},{"question":"How do I promote a flow from development to production?","answer":"Version the process group in NiFi Registry or Git, parameterise environment-specific values in parameter contexts, and promote the version rather than copying processors. Credentials stay in sensitive parameters or controller services per environment. Review flow diffs the way you review code diffs."},{"question":"What does provenance give me during an incident?","answer":"A searchable record of every FlowFile's origin, transformations, routing, and delivery, with content available for replay within retention. You can answer which source file produced a bad partition, whether a record was delivered, and what a processor did to it, without reconstructing events from logs."},{"question":"How do I handle a source that redelivers files?","answer":"Make ingestion idempotent: DetectDuplicate with a distributed cache, deterministic destination paths that overwrite rather than append, and downstream deduplication on business keys. Assume redelivery happens after any failure, because eventually it will, and design so the second delivery is harmless."}],"relatedSlugs":["python-api-ingestion","kafka-for-data-engineers","airflow-essentials","cdc-debezium","data-contracts"],"relatedArticles":["/articles/etl-vs-elt-vs-reverse-etl-framework","/articles/mastering-real-time-etl-with-google-cloud-dataflow"]},{"slug":"prefect-essentials","title":"Prefect Cheat Sheet for Data Engineers","shortDescription":"Prefect cheat sheet: flows, tasks, retries, deployments, work pools, schedules, automations, and artifacts.","category":"orchestration","difficulty":"Intermediate","lastUpdated":"2026-12-19","intro":"Prefect is a Python-first workflow orchestrator built on a simple premise: your pipeline is already Python functions, so orchestration should decorate them rather than replace them with a DAG definition language. Add @flow to the entry point and @task to units of work, and Prefect handles state tracking, retries, caching, scheduling, and observability through its UI and API. It competes with Airflow and Dagster for the same job, and the honest differences are about model: Airflow is scheduler-centric with a vast operator ecosystem, Dagster is asset-centric, and Prefect is code-centric, optimising for Python developers who want dynamic, testable workflows with minimal ceremony.\n\nThe judgements that matter are granularity and deployment shape. Tasks should wrap units worth retrying, caching, or observing independently, not every function call; over-decomposing creates orchestration overhead and unreadable run graphs, while one giant task gives retries that redo everything. Deployments separate code from execution: a deployment binds a flow to a schedule, parameters, and a work pool, and workers or managed infrastructure pick runs up from that pool. Getting work pools, infrastructure, and code storage right early prevents the classic confusion where a scheduled run executes stale code or no worker ever claims it.\n\nThis sheet covers flows and tasks, retries and caching, deployments and work pools, schedules and automations, and the operational habits for running Prefect in production, whether self-hosted or on Prefect Cloud.\n\nFinally, keep orchestration and transformation responsibilities separate even though Prefect makes mixing them easy. Flows should coordinate, retry, and observe; heavy transformation belongs in SQL, dbt, or Spark where it can be tested and optimised as data logic. Teams that respect that boundary get Prefect's developer experience without turning every pipeline into bespoke Python that only its author can safely modify.","whenToUse":{"use":["You orchestrate Python pipelines and want code-first workflows","You are evaluating Prefect against Airflow or Dagster","You deploy flows with schedules, parameters, and work pools","You need retries, caching, and observability for Python jobs"],"avoid":["You need asset-based orchestration; see the Dagster Essentials sheet","You need the Airflow operator ecosystem; see the Airflow sheets","You need transformation logic; see the dbt sheets"]},"sections":[{"title":"Flows & Tasks","type":"table","columns":["Concept","Syntax","Notes"],"items":[["Flow","@flow def pipeline(): ...","Entry point; flows can call flows as subflows"],["Task","@task def extract(): ...","Unit of retry, caching, and observability"],["Task submission","future = extract.submit(); future.result()","Concurrent execution with explicit dependency handling"],["Logging","get_run_logger().info(...)","Logs attach to the flow or task run in the UI"],["Parameters","@flow def pipeline(day: str, limit: int = 100)","Typed parameters validate inputs and appear in the UI"],["Return values","Tasks return Python objects to downstream tasks","Large data belongs in storage; pass references, not dataframes"],["State handling","raise ValueError to fail; return to complete","States are tracked per run for observability and automations"],["Timeouts","@task(timeout_seconds=600)","Bound runaway tasks instead of discovering them hours later"],["Tags","@task(tags=['warehouse'])","Group work for concurrency limits and filtering"],["Testing","Call flow and task functions directly in unit tests","Plain Python semantics make testing straightforward"]]},{"title":"Retries, Caching & Concurrency","type":"table","columns":["Mechanism","Syntax","Notes"],"items":[["Task retries","@task(retries=3, retry_delay_seconds=60)","Retry transient failures; make tasks idempotent first"],["Retry conditions","retry_condition_fn for selective retries","Do not retry deterministic failures such as bad SQL"],["Result caching","@task(cache_key_fn=task_input_hash, cache_expiration=...)","Skip recomputation when inputs are unchanged"],["Cache key design","Hash inputs that actually determine output","A wrong cache key serves stale results confidently"],["Concurrency limits","Global or tag-based limits in the UI or API","Protect warehouses and APIs from parallel task floods"],["Task runners","ThreadPoolTaskRunner or ProcessPoolTaskRunner","Threads for IO-bound, processes for CPU-bound work"],["Mapping","task.map(items) for dynamic fan-out","One task run per item, created at runtime from data"],["Idempotency","Deterministic output paths and upserts","Retries must be safe; design writes accordingly"],["Pause and resume","pause_flow_run for human approval steps","Approval gates without external tooling"],["Artifacts","create_markdown_artifact or table artifacts","Attach reports and summaries to runs for stakeholders"]]},{"title":"Deployments, Work Pools & Schedules","type":"table","columns":["Concept","Syntax / pattern","Notes"],"items":[["Deployment","flow.deploy(name=..., work_pool_name=...) or prefect.yaml","Binds code, parameters, schedule, and execution environment"],["Work pool","Queue of runs with an infrastructure type","Workers poll pools; an unclaimed run means no matching worker"],["Worker","prefect worker start --pool <name>","Executes runs on your infrastructure: Docker, Kubernetes, processes"],["Managed execution","Prefect Cloud managed work pools","No worker to operate; code and dependencies still yours to package"],["Schedule: cron","CronSchedule(cron='0 2 * * *', timezone='Asia/Kolkata')","Always set the timezone explicitly"],["Schedule: interval","IntervalSchedule(interval=timedelta(hours=1))","Simple cadence anchored to a start time"],["Schedule: rrule","RRuleSchedule for complex recurrences","Business-day and similar patterns cron cannot express"],["Parameters per deployment","Default parameters overridden at run creation","One flow, many deployments for regions or tenants"],["Code storage","Git repository or container image per deployment","Version code with the deployment; avoid mutable working copies"],["Run creation","UI, CLI prefect deployment run, or API","Ad-hoc runs with parameter overrides for backfills"]]},{"title":"Automations & Operations","type":"table","columns":["Concern","Pattern","Notes"],"items":[["Automations","Trigger actions on flow run state changes","Notify, cancel, or start other deployments on failure or completion"],["Notifications","Slack or email blocks wired to automations","Route by deployment owner and severity"],["Variables","prefect variables for environment configuration","Keep secrets in secret blocks or your secret manager, not variables"],["Blocks","Reusable configuration for credentials and storage","Typed, shareable configuration across flows"],["Observability","Run graphs, logs, and state history in the UI","First stop for failed or slow runs"],["Backfills","Create runs per date with parameter overrides","Design flows to accept a date parameter from day one"],["Concurrency guard","Limit simultaneous runs per deployment","Prevent overlapping nightly runs after a slow day"],["Versioning","Deployment versions track code changes","Roll back by redeploying the previous version"],["Self-hosted server","prefect server start with a database backend","You own upgrades, backups, and availability"],["Cost control","Worker sizing and concurrency matched to workload","Orchestration overhead is small; warehouse compute is not"]]},{"title":"A Resilient Nightly Flow","type":"code","language":"python","code":"from datetime import timedelta\n\nfrom prefect import flow, get_run_logger, task\nfrom prefect.cache_policies import TASK_SOURCE, INPUTS\n\n@task(retries=3, retry_delay_seconds=120, timeout_seconds=1800,\n      cache_policy=TASK_SOURCE + INPUTS,\n      cache_expiration=timedelta(hours=12))\ndef extract(day: str) -> str:\n    logger = get_run_logger()\n    path = f\"s3://landing/orders/dt={day}/\"\n    logger.info(\"Extracting orders for %s to %s\", day, path)\n    land_orders(day, path)  # idempotent: overwrites the day partition\n    return path\n\n@task(retries=2, retry_delay_seconds=60)\ndef load(path: str) -> int:\n    return merge_into_warehouse(path)  # upsert on order_id\n\n@flow(name=\"nightly-orders\", log_prints=True)\ndef nightly_orders(day: str) -> int:\n    path = extract(day)\n    rows = load(path)\n    print(f\"Loaded {rows} rows for {day}\")\n    return rows\n\nif __name__ == \"__main__\":\n    nightly_orders.deploy(\n        name=\"nightly\",\n        work_pool_name=\"data-pool\",\n        cron=\"0 2 * * *\",\n        parameters={\"day\": \"2026-12-19\"},\n    )"},{"title":"Practitioner Tips","type":"tips","items":["Make tasks idempotent before enabling retries","Size tasks as units worth retrying or caching, not every function","Pass references to data between tasks, not large objects","Set schedule timezones explicitly","Version code with deployments; never run mutable working copies","Limit deployment concurrency so slow runs cannot overlap","Design flows to accept a date parameter for backfills","Route failure automations to owners, not a shared noise channel"]},{"title":"Production Checklist","type":"checklist","items":[{"label":"Deployments versioned","detail":"Code, parameters, and schedule bound per deployment","checked":true},{"label":"Workers monitored","detail":"Work pools have healthy workers claiming runs","checked":true},{"label":"Retries idempotent","detail":"Tasks safe to rerun without duplicating data","checked":true},{"label":"Schedules timezone-explicit","detail":"Cron schedules state their timezone","checked":true},{"label":"Automations routed","detail":"Failure notifications reach owning teams","checked":true},{"label":"Backfill path tested","detail":"Date-parameterised reruns verified in staging","checked":true}]}],"faqs":[{"question":"Prefect, Airflow, or Dagster: how do I choose?","answer":"Airflow offers the largest operator ecosystem and scheduler-centric model. Dagster centres assets, lineage, and partition-aware backfills. Prefect centres Python code: decorated functions, dynamic workflows, and low ceremony. Choose by team skills, existing estate, and whether your mental model is tasks, assets, or code; all three run production pipelines competently."},{"question":"What is a work pool and why is my run stuck scheduled?","answer":"A work pool is a queue of flow runs bound to an infrastructure type; workers poll pools and execute runs. A run stuck in Scheduled usually means no worker is polling that pool, the worker is unhealthy, or the deployment targets a pool name that does not match. Check worker status before debugging flow code."},{"question":"How granular should tasks be?","answer":"A task should be a unit worth retrying, caching, timing out, or observing independently: an extraction, a load, an API call batch. Wrapping every helper function creates overhead and unreadable graphs; one giant task makes retries redo everything. If a failure in step three should not rerun step one, they are separate tasks."},{"question":"When should I use result caching?","answer":"When a task is expensive, deterministic, and its inputs fully determine its output, such as a costly extraction for a fixed date. Design the cache key from those inputs and set an expiration. Caching a task whose output depends on unhashed external state serves stale results with total confidence."},{"question":"How do I run a backfill in Prefect?","answer":"Create flow runs per period with the date parameter overridden, via the UI, CLI, or API, respecting deployment concurrency limits so the warehouse is not flooded. This works smoothly only if the flow was designed date-parameterised and idempotent from the start, which is why that habit belongs in the first version."},{"question":"Self-hosted Prefect or Prefect Cloud?","answer":"Cloud removes server operations and adds managed execution options and automations; self-hosting keeps everything inside your network at the cost of operating the server, database, and upgrades. Data residency, network access to sources, and team capacity usually decide. Workers can run in your infrastructure either way."}],"relatedSlugs":["dagster-essentials","airflow-essentials","airflow-best-practices","python-for-data-engineers","kubernetes-for-data-engineers"],"relatedArticles":["/articles/automation-in-data-engineering"]},
{
  "slug": "snowflake-admin-commands",
  "title": "Snowflake Admin Commands Cheat Sheet",
  "shortDescription": "Snowflake admin commands: roles and grants, warehouses, resource monitors, network policies, and account usage audit queries.",
  "category": "cloud",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-27",
  "intro": "Snowflake administration centres on role-based access control, warehouse governance, and account usage evidence. Roles own objects, privileges flow through role hierarchies to users, and warehouses convert credits into query execution under resource-monitor guardrails. Admin work that skips the hierarchy, granting privileges directly to users or running daily work as ACCOUNTADMIN, creates accounts that nobody can audit or safely change.\n\nThe commands on this sheet cover the recurring admin surface: creating roles and users, granting object and future privileges, sizing and suspending warehouses including Gen2 generation, setting resource monitors and network policies, and answering cost and access questions from ACCOUNT_USAGE. Edition gates matter throughout: masking policies, row access policies, multi-cluster warehouses, ACCESS_HISTORY, and adaptive warehouses require Enterprise Edition or higher, while Business Critical adds private connectivity and failover. Every command assumes a least-privilege admin role such as SECURITYADMIN for grants and SYSADMIN for object ownership, reserving ACCOUNTADMIN for account-level settings.",
  "whenToUse": {
    "use": [
      "Provisioning roles, users, and grants for a new team or workload",
      "Sizing, suspending, and monitoring warehouses and credit consumption",
      "Auditing access, logins, and expensive queries through ACCOUNT_USAGE",
      "Applying network policies and session controls to an account"
    ],
    "avoid": [
      "Running daily transformation work as ACCOUNTADMIN",
      "Granting privileges directly to users instead of roles",
      "Replacing change management with ad hoc production DDL",
      "Storing credentials or keys in worksheets and scripts"
    ]
  },
  "sections": [
    {
      "title": "Roles, Users & Role Hierarchy",
      "type": "code",
      "language": "sql",
      "code": "-- Custom roles under SYSADMIN; grant roles to roles, then to users\nCREATE ROLE IF NOT EXISTS data_engineer;\nCREATE ROLE IF NOT EXISTS analyst;\nGRANT ROLE data_engineer TO ROLE SYSADMIN;\nGRANT ROLE analyst TO ROLE data_engineer;  -- hierarchy inherits privileges\n\nCREATE USER IF NOT EXISTS jane_doe\n  DEFAULT_ROLE = analyst\n  DEFAULT_WAREHOUSE = reporting_wh\n  MUST_CHANGE_PASSWORD = TRUE;\nGRANT ROLE analyst TO USER jane_doe;\n\nSHOW GRANTS TO ROLE analyst;\nSHOW GRANTS OF ROLE analyst;  -- who holds the role"
    },
    {
      "title": "Grants & Future Grants",
      "type": "code",
      "language": "sql",
      "code": "GRANT USAGE ON DATABASE analytics TO ROLE analyst;\nGRANT USAGE ON SCHEMA analytics.marts TO ROLE analyst;\nGRANT SELECT ON ALL TABLES IN SCHEMA analytics.marts TO ROLE analyst;\n\n-- Future grants cover objects created later in the schema\nGRANT SELECT ON FUTURE TABLES IN SCHEMA analytics.marts TO ROLE analyst;\nGRANT SELECT ON FUTURE VIEWS IN SCHEMA analytics.marts TO ROLE analyst;\n\n-- Account-level privileges are ACCOUNTADMIN territory; grant sparingly\nGRANT CREATE DATABASE ON ACCOUNT TO ROLE data_engineer;\nGRANT EXECUTE TASK ON ACCOUNT TO ROLE data_engineer;"
    },
    {
      "title": "Warehouse Administration",
      "type": "table",
      "columns": [
        "Task",
        "Command",
        "Notes"
      ],
      "items": [
        [
          "Create Gen2 warehouse",
          "CREATE WAREHOUSE etl_wh GENERATION = '2' WAREHOUSE_SIZE = MEDIUM AUTO_SUSPEND = 60 AUTO_RESUME = TRUE;",
          "Set generation explicitly; do not assume defaults"
        ],
        [
          "Convert to Gen2",
          "ALTER WAREHOUSE etl_wh SET GENERATION = '2';",
          "Suspend first to avoid billing old and new compute while queries drain"
        ],
        [
          "Resize",
          "ALTER WAREHOUSE etl_wh SET WAREHOUSE_SIZE = LARGE;",
          "Larger size helps single-query parallelism, not concurrency"
        ],
        [
          "Multi-cluster scaling",
          "ALTER WAREHOUSE bi_wh SET MIN_CLUSTER_COUNT = 1 MAX_CLUSTER_COUNT = 4 SCALING_POLICY = STANDARD;",
          "Enterprise Edition feature for concurrency spikes"
        ],
        [
          "Suspend / resume",
          "ALTER WAREHOUSE etl_wh SUSPEND; / RESUME;",
          "Auto-suspend and auto-resume usually automate both"
        ],
        [
          "Inspect warehouses",
          "SHOW WAREHOUSES;",
          "Check size, generation, state, auto-suspend, resource monitor"
        ],
        [
          "Query acceleration",
          "ALTER WAREHOUSE etl_wh SET ENABLE_QUERY_ACCELERATION = TRUE;",
          "Enterprise Edition; default on new Gen2 warehouses"
        ]
      ]
    },
    {
      "title": "Resource Monitors & Cost Guardrails",
      "type": "code",
      "language": "sql",
      "code": "CREATE RESOURCE MONITOR monthly_guardrail\n  WITH CREDIT_QUOTA = 1000\n       FREQUENCY = MONTHLY\n       START_TIMESTAMP = IMMEDIATELY\n  TRIGGERS ON 75 PERCENT DO NOTIFY\n           ON 90 PERCENT DO NOTIFY\n           ON 100 PERCENT DO SUSPEND;\n\nALTER WAREHOUSE etl_wh SET RESOURCE_MONITOR = monthly_guardrail;\nSHOW RESOURCE MONITORS;\n\n-- Daily credits by service type (ACCOUNT_USAGE latency: hours, not minutes)\nSELECT usage_date, service_type, SUM(credits_used) AS credits\nFROM SNOWFLAKE.ACCOUNT_USAGE.METERING_DAILY_HISTORY\nWHERE usage_date >= DATEADD(day, -30, CURRENT_DATE())\nGROUP BY usage_date, service_type\nORDER BY usage_date, credits DESC;"
    },
    {
      "title": "Network Policies & Session Controls",
      "type": "code",
      "language": "sql",
      "code": "CREATE NETWORK POLICY corp_only\n  ALLOWED_IP_LIST = ('203.0.113.0/24')\n  BLOCKED_IP_LIST = ('203.0.113.99');\nALTER ACCOUNT SET NETWORK_POLICY = corp_only;\n-- Test from a second session before applying account-wide\n\nALTER ACCOUNT SET SESSION_IDLE_TIMEOUT_MINS = 240;\nALTER USER jane_doe SET SESSION_IDLE_TIMEOUT_MINS = 60;\nSHOW PARAMETERS LIKE 'TIMEZONE' IN ACCOUNT;"
    },
    {
      "title": "Account Usage Audit Queries",
      "type": "code",
      "language": "sql",
      "code": "-- Expensive query patterns, last 7 days (view latency up to ~45 min)\nSELECT query_parameterized_hash, COUNT(*) AS executions,\n       SUM(total_elapsed_time)/1000 AS total_seconds,\n       ANY_VALUE(user_name) AS example_user\nFROM SNOWFLAKE.ACCOUNT_USAGE.QUERY_HISTORY\nWHERE start_time >= DATEADD(day, -7, CURRENT_TIMESTAMP())\nGROUP BY query_parameterized_hash\nORDER BY total_seconds DESC LIMIT 25;\n\n-- Failed logins, last 7 days\nSELECT user_name, COUNT(*) AS failures, MAX(event_timestamp) AS last_failure\nFROM SNOWFLAKE.ACCOUNT_USAGE.LOGIN_HISTORY\nWHERE event_timestamp >= DATEADD(day, -7, CURRENT_TIMESTAMP())\n  AND is_success = 'NO'\nGROUP BY user_name ORDER BY failures DESC;\n\n-- ACCESS_HISTORY requires Enterprise Edition\nSELECT user_name, query_start_time, direct_objects_accessed\nFROM SNOWFLAKE.ACCOUNT_USAGE.ACCESS_HISTORY\nWHERE query_start_time >= DATEADD(day, -1, CURRENT_TIMESTAMP())\nLIMIT 100;"
    },
    {
      "title": "Admin Habits That Prevent Incidents",
      "type": "tips",
      "items": [
        "Reserve ACCOUNTADMIN for account settings; SECURITYADMIN owns grants and SYSADMIN owns objects, so daily work never needs the top role",
        "Grant privileges to roles and roles to users; direct user grants become unauditable within one team change",
        "Future grants prevent the recurring ticket where a new table is invisible to analysts until someone grants SELECT",
        "Set warehouse generation explicitly with GENERATION = '2' and verify with SHOW WAREHOUSES instead of assuming account defaults",
        "Resource monitors enforce credit ceilings closer to real time than ACCOUNT_USAGE alerts, whose metering latency runs to hours",
        "Test network policies on a single user before applying account-wide, with a second session open to avoid lockout",
        "Review edition gates before promising features: masking, row access, multi-cluster, ACCESS_HISTORY, and adaptive warehouses need Enterprise or higher"
      ]
    },
    {
      "title": "New Account Admin Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "Role hierarchy defined",
          "detail": "Custom roles under SYSADMIN, functional roles separated from access roles, no direct user grants",
          "checked": false
        },
        {
          "label": "Warehouses governed",
          "detail": "Size, generation, auto-suspend, and resource monitor set per workload; SHOW WAREHOUSES reviewed",
          "checked": false
        },
        {
          "label": "Network policy tested",
          "detail": "Allowed ranges verified from a second session before account-wide application",
          "checked": false
        },
        {
          "label": "ACCOUNT_USAGE access scoped",
          "detail": "USAGE_VIEWER or IMPORTED PRIVILEGES granted to named admin roles only",
          "checked": false
        },
        {
          "label": "Edition gates recorded",
          "detail": "Enterprise and Business Critical features in use listed, so downgrade and audit questions have answers",
          "checked": false
        },
        {
          "label": "Break-glass path documented",
          "detail": "ACCOUNTADMIN holders named, MFA enforced, recovery steps written outside the account",
          "checked": false
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Which role should own production objects?",
      "answer": "SYSADMIN or a custom role under SYSADMIN. ACCOUNTADMIN should administer the account, not own tables and pipelines, so ownership and privilege administration stay separable during audits and incidents."
    },
    {
      "question": "How are future tables granted automatically?",
      "answer": "Future grants: GRANT SELECT ON FUTURE TABLES IN SCHEMA db.schema TO ROLE analyst. Objects created later in that schema inherit the privilege without a follow-up grant per table."
    },
    {
      "question": "Why do ACCOUNT_USAGE cost alerts arrive late?",
      "answer": "Metering views lag by up to about three hours and QUERY_HISTORY by up to 45 minutes. Resource monitors enforce credit quotas closer to real time; ACCOUNT_USAGE suits retrospective showback and anomaly review."
    },
    {
      "question": "What requires Enterprise Edition for admins?",
      "answer": "Masking and row access policies, multi-cluster warehouses, materialized views, search optimisation, query acceleration, ACCESS_HISTORY, data metric functions, extended Time Travel, and adaptive warehouses all sit behind the Enterprise gate."
    }
  ],
  "relatedSlugs": [
    "snowflake-data-loading",
    "snowflake-sql",
    "snowflake-best-practices",
    "snowflake-governance-interview",
    "snowflake-cost-optimization-interview"
  ],
  "relatedArticles": [
    "/articles/terraform-snowflake-roles-warehouses-grants-as-code",
    "/articles/snowflake-rbac-least-privilege-small-data-team-audit"
  ]
},
{
  "slug": "snowflake-data-loading",
  "title": "Snowflake Data Loading Cheat Sheet",
  "shortDescription": "Snowflake data loading commands: stages and file formats, COPY INTO with validation, Snowpipe and Snowpipe Streaming, PUT and GET, and load error handling.",
  "category": "cloud",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-27",
  "intro": "Loading data into Snowflake is a choice among three engines with different latency and ownership shapes. COPY INTO loads files from a stage on a warehouse under explicit scheduling. Snowpipe loads files continuously on serverless compute as storage notifications arrive, typically within about a minute. Snowpipe Streaming ingests rows from SDKs, REST APIs, or Kafka with seconds-level latency. Picking by arrival shape and freshness contract prevents both over-engineered streaming clients and file pipelines that cannot meet alerting targets.\n\nAround those engines sit the supporting objects: internal and external stages, storage integrations that delegate cloud credentials, file formats that describe CSV, JSON, Parquet, Avro, ORC, and XML layouts, and validation options that catch bad files before they reach governed tables. Load history views close the loop, with LOAD_HISTORY covering COPY INTO files and COPY_HISTORY covering Snowpipe activity. Idempotency discipline, stable file naming, load tracking, and deduplication keys matter as much as syntax, because every loader eventually retries.",
  "whenToUse": {
    "use": [
      "Loading files from S3, Azure Blob, GCS, or local machines into Snowflake tables",
      "Setting up continuous file ingestion with Snowpipe or row streaming",
      "Validating files before load and diagnosing COPY errors",
      "Unloading query results back to cloud storage"
    ],
    "avoid": [
      "Row-by-row INSERT loops for bulk data, which waste warehouse credits",
      "Loading unvalidated vendor files straight into governed gold tables",
      "Streaming clients for freshness targets measured in hours",
      "Embedding cloud credentials in stage definitions instead of storage integrations"
    ]
  },
  "sections": [
    {
      "title": "Stages & Storage Integrations",
      "type": "code",
      "language": "sql",
      "code": "-- Storage integration delegates cloud access; no keys in DDL\nCREATE STORAGE INTEGRATION s3_int\n  TYPE = EXTERNAL_STAGE\n  STORAGE_PROVIDER = 'S3'\n  ENABLED = TRUE\n  STORAGE_AWS_ROLE_ARN = 'arn:aws:iam::123456789012:role/snowflake-access'\n  STORAGE_ALLOWED_LOCATIONS = ('s3://my-bucket/landing/');\nDESC INTEGRATION s3_int;  -- read the external ID for the trust policy\n\nCREATE STAGE landing_stage\n  URL = 's3://my-bucket/landing/'\n  STORAGE_INTEGRATION = s3_int;\n\nLIST @landing_stage;\nCREATE STAGE internal_stage;  -- Snowflake-managed storage"
    },
    {
      "title": "File Formats",
      "type": "table",
      "columns": [
        "Format",
        "Key options",
        "Notes"
      ],
      "items": [
        [
          "CSV",
          "TYPE = CSV FIELD_DELIMITER = ',' SKIP_HEADER = 1 FIELD_OPTIONALLY_ENCLOSED_BY = '\"'",
          "Set NULL_IF and EMPTY_FIELD_AS_NULL deliberately"
        ],
        [
          "JSON",
          "TYPE = JSON STRIP_OUTER_ARRAY = TRUE",
          "Lands in VARIANT; flatten or extract during COPY transform"
        ],
        [
          "Parquet",
          "TYPE = PARQUET",
          "Columnar; schema detection and INFER_SCHEMA apply"
        ],
        [
          "Avro / ORC",
          "TYPE = AVRO / TYPE = ORC",
          "Semi-structured landing into VARIANT or typed columns"
        ],
        [
          "XML",
          "TYPE = XML",
          "Parse with XMLGET or flatten patterns after landing"
        ],
        [
          "Reusable format object",
          "CREATE FILE FORMAT csv_fmt TYPE = CSV SKIP_HEADER = 1;",
          "Reference by name in COPY, stages, and pipes"
        ]
      ]
    },
    {
      "title": "COPY INTO Essentials",
      "type": "code",
      "language": "sql",
      "code": "COPY INTO raw.orders\nFROM @landing_stage/orders/\nFILE_FORMAT = (TYPE = PARQUET)\nMATCH_BY_COLUMN_NAME = CASE_INSENSITIVE\nON_ERROR = 'ABORT_STATEMENT';\n\n-- Transform during load: cast, derive, filter\nCOPY INTO raw.events (event_id, event_ts, payload)\nFROM (\n  SELECT $1:event_id::STRING,\n         $1:event_ts::TIMESTAMP_TZ,\n         $1\n  FROM @landing_stage/events/\n)\nFILE_FORMAT = (TYPE = JSON);\n\n-- Re-running COPY skips files already loaded into the table\n-- unless FORCE = TRUE; load tracking prevents accidental duplicates"
    },
    {
      "title": "Validation Before Loading",
      "type": "code",
      "language": "sql",
      "code": "-- Dry-run validation: parse files, report errors, load nothing\nCOPY INTO raw.orders\nFROM @landing_stage/orders/\nFILE_FORMAT = (TYPE = PARQUET)\nVALIDATION_MODE = RETURN_ERRORS;\n\nCOPY INTO raw.orders\nFROM @landing_stage/orders/\nFILE_FORMAT = (TYPE = PARQUET)\nVALIDATION_MODE = RETURN_10_ROWS;  -- preview parsed rows\n\n-- Inspect the last load result and rejected rows\nSELECT * FROM TABLE(VALIDATE(raw.orders, JOB_ID => '_last'));"
    },
    {
      "title": "Snowpipe: Continuous File Loading",
      "type": "code",
      "language": "sql",
      "code": "CREATE PIPE orders_pipe\n  AUTO_INGEST = TRUE\nAS\nCOPY INTO raw.orders\nFROM @landing_stage/orders/\nFILE_FORMAT = (TYPE = PARQUET);\n\nSHOW PIPES;\nSELECT SYSTEM$PIPE_STATUS('orders_pipe');\nALTER PIPE orders_pipe SET PIPE_EXECUTION_PAUSED = TRUE;\n\n-- Snowpipe load auditing lives in COPY_HISTORY, not LOAD_HISTORY\nSELECT file_name, row_count, status, last_load_time\nFROM SNOWFLAKE.ACCOUNT_USAGE.COPY_HISTORY\nWHERE table_name = 'ORDERS'\nORDER BY last_load_time DESC LIMIT 50;"
    },
    {
      "title": "PUT, GET & Unloading",
      "type": "code",
      "language": "sql",
      "code": "-- PUT uploads local files to an internal stage (client tools only)\nPUT file:///data/orders.csv @internal_stage/orders/\n  AUTO_COMPRESS = TRUE OVERWRITE = FALSE;\n\nCOPY INTO raw.orders\nFROM @internal_stage/orders/\nFILE_FORMAT = (TYPE = CSV SKIP_HEADER = 1);\n\n-- GET downloads staged files; COPY INTO <stage> unloads query results\nGET @internal_stage/orders/ file:///data/downloads/;\n\nCOPY INTO @landing_stage/exports/orders_\nFROM (SELECT * FROM marts.orders WHERE order_date = CURRENT_DATE())\nFILE_FORMAT = (TYPE = PARQUET)\nHEADER = TRUE\nOVERWRITE = TRUE;"
    },
    {
      "title": "Loading Habits That Prevent Reload Incidents",
      "type": "tips",
      "items": [
        "Land raw files into bronze tables unchanged, then transform in versioned SQL; transformation hidden inside COPY is hard to test and replay",
        "Choose ON_ERROR deliberately: ABORT_STATEMENT for governed loads, SKIP_FILE or CONTINUE only with error-table review",
        "File size matters: many tiny files hurt load parallelism and downstream scans even though Snowpipe charges per gigabyte, not per file",
        "Snowpipe latency starts when Snowflake learns of a file; notification delays sit outside the typical one-minute figure",
        "Streaming clients own offsets and duplicate handling; exactly-once behaviour is an end-to-end design, not a service default",
        "Audit Snowpipe in COPY_HISTORY and COPY INTO in LOAD_HISTORY; checking the wrong view produces false empty results",
        "Preserve source offsets by landing TIMESTAMP_TZ or epoch values explicitly instead of offset-stripped NTZ fields"
      ]
    },
    {
      "title": "Production Load Checklist",
      "type": "checklist",
      "items": [
        {
          "label": "Stage access delegated",
          "detail": "Storage integration with scoped allowed locations; no embedded cloud keys in DDL",
          "checked": false
        },
        {
          "label": "Validation wired",
          "detail": "VALIDATION_MODE dry runs or error tables reviewed before governed loads proceed",
          "checked": false
        },
        {
          "label": "Idempotency proven",
          "detail": "Re-running the load after failure produces no duplicates; keys and load tracking verified",
          "checked": false
        },
        {
          "label": "Freshness contract stated",
          "detail": "COPY schedule, Snowpipe minute-scale latency, or streaming seconds matched to consumer needs",
          "checked": false
        },
        {
          "label": "Load auditing queried",
          "detail": "COPY_HISTORY for pipes, LOAD_HISTORY for COPY INTO, with alerts on failed files",
          "checked": false
        },
        {
          "label": "Schema drift handled",
          "detail": "MATCH_BY_COLUMN_NAME, schema evolution, or explicit transforms chosen and tested against a changed file",
          "checked": false
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "COPY INTO, Snowpipe, or Snowpipe Streaming?",
      "answer": "COPY INTO for scheduled batch files on a warehouse, Snowpipe for continuous file arrival with minute-scale latency on serverless compute, and Snowpipe Streaming for row events needing seconds-level freshness from applications or Kafka."
    },
    {
      "question": "Does re-running COPY INTO duplicate data?",
      "answer": "Snowflake load tracking skips files already loaded into the target table unless FORCE = TRUE is set. Renamed copies of the same file defeat tracking, so stable file naming and deduplication keys remain necessary."
    },
    {
      "question": "How are files validated before loading?",
      "answer": "VALIDATION_MODE = RETURN_ERRORS parses files and reports errors without loading, RETURN_n_ROWS previews parsed output, and VALIDATE inspects rejected rows from a completed load job."
    },
    {
      "question": "Where is Snowpipe load history recorded?",
      "answer": "COPY_HISTORY in ACCOUNT_USAGE covers Snowpipe and COPY loads. LOAD_HISTORY records COPY INTO file loads only and excludes Snowpipe, a common source of false empty audit results."
    }
  ],
  "relatedSlugs": [
    "snowflake-admin-commands",
    "snowflake-sql",
    "snowflake-snowpipe-streaming-interview",
    "snowflake-best-practices",
    "file-formats-parquet-avro"
  ],
  "relatedArticles": [
    "/articles/snowpipe-vs-copy-into-snowflake-cost-decision",
    "/articles/snowflake-ingestion-decision-tree-copy-snowpipe-streaming-openflow"
  ]
},
{
  "slug": "dbt-mesh-governance",
  "title": "dbt Mesh Governance Cheat Sheet",
  "shortDescription": "dbt Mesh governance on one page: groups, access, enforced contracts, model versions, deprecation, and cross-project ref rules with copy-ready YAML.",
  "category": "orchestration",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-27",
  "intro": "dbt Mesh is a pattern, not a single product: groups and access define ownership and visibility, enforced contracts guarantee model shape, versions with deprecation dates manage breaking change, and cross-project `ref()` connects public models across projects on Enterprise and Enterprise+ plans. Governance features work inside a single project on dbt v1 and the dbt platform, so the rollout sequence matters more than the plan tier: name owners first, mark private implementation details, contract the public surface, then version breaking changes instead of shipping them silently. This sheet collects the YAML shapes, access rules, and decision checks needed to apply that sequence without locking a team out of its own DAG or promising consumers a stability the project cannot keep. The governing principle is interface discipline: implementation models stay private and free to change, while public models behave like APIs with owners, typed contracts, and versioned change paths. Teams that invert that order, contracting everything or versioning internal staging models, pay governance overhead without buying consumer stability, and usually abandon the practice within a quarter.",
  "whenToUse": {
    "use": [
      "Multiple teams share one project and ownership boundaries are blurring",
      "Downstream dashboards or projects break when model shape changes silently",
      "A breaking change needs a migration window instead of a flag-day rename",
      "Public models are being prepared for cross-project consumption"
    ],
    "avoid": [
      "A single small team owns every model and interfaces are still fluid",
      "Governance YAML would be added before owners and consumers are known",
      "Warehouse permissions are the actual requirement, since access controls `ref()`, not SELECT grants",
      "Snapshots, seeds, or sources need guarantees, since governance features are model-specific"
    ]
  },
  "sections": [
    {
      "title": "Governance map: feature, key, and job",
      "type": "table",
      "columns": [
        "Feature",
        "YAML key",
        "Controls",
        "Availability"
      ],
      "items": [
        [
          "Groups",
          "groups: + config.group",
          "Ownership boundary with a named owner per group",
          "dbt v1 and platform"
        ],
        [
          "Model access",
          "config.access",
          "Who may ref() a model: private, protected, or public",
          "dbt v1 and platform"
        ],
        [
          "Model contracts",
          "config.contract.enforced",
          "Exact column names, data types, and supported constraints",
          "dbt v1 and platform"
        ],
        [
          "Model versions",
          "versions: + latest_version",
          "Parallel versions with a canonical latest for unpinned ref()",
          "dbt v1 and platform"
        ],
        [
          "Deprecation",
          "deprecation_date per version",
          "Sunset date consumers must migrate before removal",
          "dbt v1.6 and later"
        ],
        [
          "Cross-project ref",
          "dependencies.yml + ref(project, model)",
          "Public model references across projects without packages",
          "Enterprise / Enterprise+"
        ]
      ]
    },
    {
      "title": "Groups and access YAML",
      "type": "code",
      "language": "yaml",
      "code": "# models/groups.yml\ngroups:\n  - name: finance\n    owner:\n      name: Finance Analytics\n      email: finance-analytics@example.com\n\n# models/marts/fct_orders.yml\nmodels:\n  - name: fct_orders\n    config:\n      group: finance\n      access: public        # private | protected (default) | public\n    columns:\n      - name: order_id\n        data_type: integer\n# Each model belongs to at most one group and groups cannot nest. Apply group and access at folder\n# level in dbt_project.yml to cover a whole subdirectory, then override individual public models."
    },
    {
      "title": "Access levels: who may ref() what",
      "type": "table",
      "columns": [
        "Access",
        "Referenceable by",
        "Typical use"
      ],
      "items": [
        [
          "private",
          "Models in the same group only",
          "Staging and intermediate implementation details"
        ],
        [
          "protected",
          "Same project, or installed as a package (default)",
          "Internal marts shared across groups in one project"
        ],
        [
          "public",
          "Any group, package, or project",
          "Published data products with contracts and versions"
        ]
      ]
    },
    {
      "title": "Enforced contract YAML",
      "type": "code",
      "language": "yaml",
      "code": "models:\n  - name: dim_customers\n    config:\n      group: finance\n      access: public\n      contract:\n        enforced: true\n    columns:\n      - name: customer_id\n        data_type: integer\n        constraints:\n          - type: not_null\n          - type: primary_key   # enforcement varies by platform\n      - name: customer_name\n        data_type: varchar\n# Enforced contracts require name and data_type for every column. Constraint enforcement varies by\n# warehouse and materialisation; metadata-only constraints still need data tests behind them. Python\n# and ephemeral models cannot carry enforced contracts."
    },
    {
      "title": "Versions and deprecation YAML",
      "type": "code",
      "language": "yaml",
      "code": "models:\n  - name: fct_orders\n    latest_version: 2\n    config:\n      group: finance\n      access: public\n      contract:\n        enforced: true\n    columns:\n      - name: order_id\n        data_type: integer\n      - name: gross_amount\n        data_type: numeric(38, 2)\n    versions:\n      - v: 2\n      - v: 1\n        deprecation_date: \"2027-06-30\"\n        columns:\n          - include: all\n            exclude: [gross_amount]\n# consumer pin: {{ ref('fct_orders', v=1) }}  |  unpinned ref() resolves to latest_version\n# Version files default to <model>_v<v> naming, overridable with defined_in. Without latest_version,\n# the highest version is latest. Enforced-contract versions cannot be deleted before the deprecation\n# date passes."
    },
    {
      "title": "Breaking change decision table",
      "type": "table",
      "columns": [
        "Change",
        "Breaking?",
        "Governance response"
      ],
      "items": [
        [
          "Add a nullable column",
          "No",
          "Ship in place; update contract columns in the same change"
        ],
        [
          "Rename or drop a column",
          "Yes",
          "New version, deprecation_date on the old version, notify consumers"
        ],
        [
          "Change a column data type",
          "Yes",
          "New version; contract catches unversioned drift at build time"
        ],
        [
          "Tighten access public to protected",
          "Yes",
          "Treat as breaking for cross-project consumers; coordinate first"
        ],
        [
          "Change grain or key definition",
          "Yes",
          "New version even if column names and types stay identical"
        ],
        [
          "Fix values without shape change",
          "No",
          "Ship in place; data tests and release notes carry the signal"
        ]
      ]
    },
    {
      "title": "Cross-project ref rules",
      "type": "tips",
      "items": [
        "Cross-project ref() resolves public models in other projects through project dependencies declared in dependencies.yml; it requires Enterprise or Enterprise+ and platform development workflows.",
        "Self-hosted projects without that plan tier share models by installing upstream projects as packages, where protected models become referenceable.",
        "Reference cross-project and cross-package models with the two-argument form, ref('project_name', 'model_name'), and pin v= where version stability matters.",
        "Only public models cross project boundaries, so contracts, versions, owners, and exposures should be in place before a model is marked public.",
        "Model access governs ref() visibility inside dbt, not warehouse SELECT permissions; grants and roles still need separate management.",
        "After marking a model public, rerun the production job so the change registers for cross-project resolution, and verify the model appears as expected in catalog lineage before announcing availability to consumer teams."
      ]
    },
    {
      "title": "Rollout checklist",
      "type": "checklist",
      "items": [
        {
          "label": "Owners named",
          "detail": "Every group has an owner with a reachable contact before access rules tighten.",
          "checked": false
        },
        {
          "label": "Private by intent",
          "detail": "Staging and intermediate models marked private inside their owning group.",
          "checked": false
        },
        {
          "label": "Public surface contracted",
          "detail": "Public models carry enforced contracts with every column typed.",
          "checked": false
        },
        {
          "label": "Versions ready",
          "detail": "Breaking-change path rehearsed: new version, latest_version flip, deprecation_date set.",
          "checked": false
        },
        {
          "label": "Consumers visible",
          "detail": "Exposures or equivalent records name downstream dashboards and projects.",
          "checked": false
        },
        {
          "label": "Selectors scoped",
          "detail": "CI selects version:old or version:latest deliberately during sunset windows.",
          "checked": false
        }
      ]
    }
  ],
  "faqs": [
    {
      "question": "Is dbt Mesh a product that must be purchased?",
      "answer": "Mesh is a pattern enabled by several features. Groups, access, contracts, and versions work in a single project on dbt v1 and the dbt platform. Cross-project ref through project dependencies is the Enterprise and Enterprise+ component, so governance can start long before any multi-project split is justified."
    },
    {
      "question": "Does model access replace warehouse permissions?",
      "answer": "No. Access controls who may reference a model through ref() inside dbt: private within a group, protected within a project or package, public anywhere. Warehouse SELECT grants, roles, and row-level policies remain separate controls, and developers with project access can still view private models in that project."
    },
    {
      "question": "When should a change become a new model version?",
      "answer": "When consumers would break: renamed or dropped columns, changed types, changed grain, or tightened access. Publish the new version alongside the old, keep latest_version stable until consumers migrate, set a deprecation_date on the old version, then flip latest and remove the old version after the date."
    },
    {
      "question": "What breaks if governance is adopted too early?",
      "answer": "Contracts, access, and versions add maintenance and can make rollbacks harder, which is why dbt guidance cautions against adopting them before ownership and consumers are clear. Start with groups and owners, contract only the public surface, and version only models with real downstream dependents."
    }
  ],
  "relatedSlugs": [
    "dbt-commands",
    "dbt-best-practices"
  ],
  "relatedArticles": [
    "/articles/data-contracts-dbt-model-contracts-ci-breaking-changes",
    "/articles/dbt-exposures-metrics-semantic-layer-governance"
  ]
},
{
  "slug": "airflow-stuck-task-triage",
  "title": "Airflow Stuck Task Triage Cheat Sheet",
  "shortDescription": "Airflow stuck-task triage by state: queued, scheduled, deferred, up_for_reschedule, and running checks with first actions for Airflow 3.4.",
  "category": "orchestration",
  "difficulty": "Intermediate",
  "lastUpdated": "2026-12-27",
  "intro": "A stuck Airflow task announces its problem through state before logs say anything useful. Queued tasks wait for executor capacity or a worker listening on the right queue. Scheduled tasks wait for pool slots, concurrency limits, or dependencies the scheduler still counts as unmet. Deferred tasks wait for a triggerer and a trigger condition. Tasks in up_for_reschedule wait for the next sensor check. Running tasks with stale heartbeats point at worker failure rather than scheduling. Reading state first, then checking the component owning that state, cuts triage from random log reading to a short decision path. The checks here target Airflow 3.4 topologies with scheduler, Dag processor, API server, triggerer, and executor workers as separate components. State age matters as much as state itself: a task queued for ninety seconds during a deployment surge needs patience, while the same state at ninety minutes needs escalation. Comparing state age against the Dag normal duration profile, upstream arrival expectations, and business deadline turns triage from guesswork into threshold-based decisions, and recording the finding in the incident timeline preserves the evidence for capacity or reliability follow-up.",
  "whenToUse": {
    "use": [
      "A task sits in queued, scheduled, deferred, or up_for_reschedule beyond expectation",
      "A Dag run shows running state with no active task making progress",
      "Sensor waits outlast upstream data arrival without failing",
      "Capacity changes or deployments coincide with new stalls"
    ],
    "avoid": [
      "Task failures with clear tracebacks, where error pages give direct fixes",
      "Dag import errors, where DagBag and processor checks come first",
      "Data quality incidents where tasks succeed against wrong data",
      "Performance tuning of healthy pipelines, which needs profiling instead"
    ]
  },
  "sections": [
    {
      "title": "State map: owner and first check",
      "type": "table",
      "columns": [
        "State",
        "Waiting on",
        "First check"
      ],
      "items": [
        [
          "queued",
          "Executor capacity or queue listener",
          "Worker count, queue name, executor health"
        ],
        [
          "scheduled",
          "Pool slots, concurrency, dependencies",
          "Pool occupancy, max_active limits, upstream states"
        ],
        [
          "deferred",
          "Triggerer plus trigger condition",
          "Triggerer heartbeat, deferred age, trigger logs"
        ],
        [
          "up_for_reschedule",
          "Next sensor poke interval",
          "Poke interval, timeout, upstream condition truth"
        ],
        [
          "running, stale heartbeat",
          "Worker process health",
          "Worker logs, heartbeat age, zombie detection"
        ],
        [
          "none or upstream_failed",
          "Trigger rule and upstream outcome",
          "Upstream states, trigger rule, branch decisions"
        ]
      ]
    },
    {
      "title": "First five checks before touching the Dag",
      "type": "checklist",
      "items": [
        {
          "label": "Confirm the exact task state and state age",
          "detail": "State plus duration separates capacity waits from condition waits",
          "checked": true
        },
        {
          "label": "Check scheduler and triggerer heartbeat",
          "detail": "Dead control components stall tasks without worker errors",
          "checked": true
        },
        {
          "label": "Verify the Dag is unpaused and the run is active",
          "detail": "Paused Dags and finished runs mimic scheduling failures",
          "checked": true
        },
        {
          "label": "Read the latest task log and reschedule history",
          "detail": "Attempt history shows whether checks run and what they saw",
          "checked": true
        },
        {
          "label": "Compare against upstream truth outside Airflow",
          "detail": "File, table, or API state decides whether waiting is correct",
          "checked": true
        }
      ]
    },
    {
      "title": "Queued: executor and queue checks",
      "type": "table",
      "columns": [
        "Symptom",
        "Likely cause",
        "Action"
      ],
      "items": [
        [
          "Queued with idle workers",
          "Queue name mismatch, no listener on that queue",
          "Align task queue with worker queues or add listeners"
        ],
        [
          "Queued during deploy",
          "Workers draining or executor backlog",
          "Wait for rollout, then watch queue depth trend"
        ],
        [
          "Queued on Kubernetes executor",
          "Pod pending, image pull, resource requests",
          "Inspect pod events, image, namespace quotas"
        ],
        [
          "Queued after pool change",
          "Executor capacity below scheduled demand",
          "Rebalance parallelism, pools, and worker count together"
        ]
      ]
    },
    {
      "title": "Scheduled: pools and concurrency",
      "type": "tips",
      "items": [
        "Pool occupancy at the limit means scheduled tasks wait correctly; raise slots or reduce parallelism deliberately.",
        "A pool name that does not exist can leave tasks unscheduled without an obvious failure, so verify pool spelling.",
        "Dag-level max_active_runs and task-level concurrency caps queue work behind long-running predecessors.",
        "Priority weights decide which scheduled tasks claim freed slots first during contention.",
        "depends_on_past chains serialise runs; one stuck predecessor blocks every later run of that task.",
        "Scheduled tasks behind a saturated pool still consume scheduler attention; long queues argue for admission control at Dag level."
      ]
    },
    {
      "title": "Deferred and reschedule waits",
      "type": "table",
      "columns": [
        "Check",
        "Healthy sign",
        "Problem sign"
      ],
      "items": [
        [
          "Triggerer heartbeat",
          "Recent heartbeat from at least one triggerer",
          "No heartbeat, deferred age climbing across Dags"
        ],
        [
          "Trigger condition",
          "Upstream file, table, or job genuinely pending",
          "Condition already true while the task still waits"
        ],
        [
          "Sensor timeout",
          "Explicit timeout shorter than the business deadline",
          "Multi-day default timeout hiding a dead upstream"
        ],
        [
          "Reschedule cadence",
          "Checks at the configured poke interval",
          "No new attempts, suggesting scheduler trouble"
        ],
        [
          "Callback waits",
          "Approval pending with a named owner",
          "Human-in-the-loop pause nobody owns or notices"
        ]
      ]
    },
    {
      "title": "Commands for component sanity",
      "type": "code",
      "language": "bash",
      "code": "# Component and Dag sanity checks (Airflow 3.4)\nairflow info\nairflow dags list\nairflow tasks list <dag_id> --tree\n# Then confirm in the UI or API: task state and age, pool occupancy,\n# triggerer heartbeat, Dag paused status, latest attempt logs.\n# Avoid clearing tasks before state ownership is identified;\n# clearing a correctly waiting task restarts the wait, not the fix."
    },
    {
      "title": "Running but not progressing",
      "type": "tips",
      "items": [
        "Stale heartbeat with running state points at worker death; zombie detection should fail and retry the attempt.",
        "A task running far beyond its normal duration needs execution_timeout review, not only a manual kill.",
        "External job waits inside running tasks suggest deferrable operators or state store reattachment patterns.",
        "Log silence plus CPU silence usually means a blocked call; log silence with CPU activity means compute without instrumentation.",
        "Clearing and rerunning without identifying the block converts one stuck task into a recurring incident.",
        "Repeated zombie tasks on one worker host indicate host or network faults, so drain the host rather than retrying tasks onto it."
      ]
    },
    {
      "title": "Escalation decision table",
      "type": "table",
      "columns": [
        "Finding",
        "Escalate to",
        "Evidence to attach"
      ],
      "items": [
        [
          "Triggerer heartbeat absent",
          "Platform operations",
          "Deferred task list, heartbeat age, triggerer logs"
        ],
        [
          "Pool saturated by one Dag",
          "Dag owner plus platform",
          "Pool occupancy, priority weights, run queue"
        ],
        [
          "Upstream condition false past deadline",
          "Upstream data owner",
          "Expected arrival, actual state, deadline impact"
        ],
        [
          "Worker pods pending or crashing",
          "Infrastructure operations",
          "Pod events, image tags, resource requests"
        ],
        [
          "State correct, wait legitimate",
          "No escalation",
          "Expected completion window and monitoring link"
        ],
        [
          "Import error masking new Dag code",
          "Dag owner plus platform",
          "Processor logs, DagBag import errors, bundle version"
        ]
      ]
    }
  ],
  "faqs": [
    {
      "question": "Why is a task queued while workers sit idle?",
      "answer": "Queue mismatch is the classic cause: the task targets a queue no worker listens on, common after executor or queue configuration changes. Executor backlog during deployments and Kubernetes pod scheduling problems produce the same state. Checking queue names against worker configuration separates routing faults from capacity faults. Recording state, age, and the owning component in the incident note keeps the next responder from repeating the same checks."
    },
    {
      "question": "What separates scheduled from queued in Airflow?",
      "answer": "Scheduled means the scheduler counts the task as ready subject to pool slots, concurrency limits, and dependencies. Queued means the task passed scheduling and waits for executor capacity or a worker. The distinction directs triage toward pools and limits for scheduled tasks, and toward workers and queues for queued tasks. Logging which limit binds, and for how long, stops the next on-call repeating pool arithmetic."
    },
    {
      "question": "Why do deferred tasks never resume?",
      "answer": "Absent or unhealthy triggerers lead the list, followed by triggers polling a condition that never becomes true, blocked trigger event loops from synchronous code, and trigger classes missing from the triggerer image. Triggerer heartbeat, deferred age across Dags, and triggerer logs identify the layer quickly. Noting triggerer health beside deferred age gives the handover a starting point instead of a blank log search."
    },
    {
      "question": "When is clearing a stuck task the right move?",
      "answer": "Clearing suits tasks stuck through transient faults after the cause is fixed, such as a restored triggerer or corrected pool. Clearing a task that waits correctly on upstream data only restarts the wait. State ownership first, cause second, clearing last keeps reruns from masking recurring platform faults. Writing down why clearing was chosen, not just that it ran, makes the rerun auditable later."
    }
  ],
  "relatedSlugs": [
    "airflow-essentials",
    "airflow-best-practices",
    "airflow-operators"
  ],
  "relatedArticles": [
    "/articles/airflow-interview-scenarios-backfills-sensors-failures",
    "/articles/airflow-pools-concurrency-slots-design"
  ]
}
];

export const getCheatSheetBySlug = (slug) => {
  return cheatsheets.find((cs) => cs.slug === slug);
};

export const getCheatSheetsByCategory = (category) => {
  return cheatsheets.filter((cs) => cs.category === category);
};

export const getRelatedCheatSheets = (slug, limit = 3) => {
  const current = getCheatSheetBySlug(slug);
  if (!current) return [];
  return cheatsheets.filter(
    (cs) => cs.slug !== slug && (current.relatedSlugs?.includes(cs.slug) || cs.category === current.category)
  ).slice(0, limit);
};

export default cheatsheets;
