// Function and syntax equivalents across four engines.
// Each entry: concept, group, and one expression per dialect. `note` holds
// the gotcha that usually bites during a migration. Keep entries factual and
// conservative: when an engine has no direct equivalent, say so.

export const DIALECTS = [
  { id: 'snowflake', label: 'Snowflake' },
  { id: 'bigquery', label: 'BigQuery' },
  { id: 'spark', label: 'Spark SQL / Databricks' },
  { id: 'postgres', label: 'PostgreSQL' },
];

export const SQL_GROUPS = ['Dates and time', 'Strings and regex', 'Semi-structured and arrays', 'Aggregation and windows', 'Types and nulls', 'DML and utilities'];

export const SQL_MAP = [
  // Dates and time
  {
    group: 'Dates and time', concept: 'Truncate a date to the month',
    snowflake: "DATE_TRUNC('MONTH', d)", bigquery: 'DATE_TRUNC(d, MONTH)', spark: "date_trunc('MONTH', ts)  -- or trunc(d, 'MM')", postgres: "date_trunc('month', d)",
    note: 'BigQuery takes the part as the second argument and without quotes. Spark date_trunc returns a timestamp; trunc returns a date.',
  },
  {
    group: 'Dates and time', concept: 'Add 7 days to a date',
    snowflake: 'DATEADD(day, 7, d)', bigquery: 'DATE_ADD(d, INTERVAL 7 DAY)', spark: 'date_add(d, 7)', postgres: "d + INTERVAL '7 days'",
    note: 'Adding an interval to a PostgreSQL date returns a timestamp; cast back with ::date if needed.',
  },
  {
    group: 'Dates and time', concept: 'Difference between two dates in days',
    snowflake: 'DATEDIFF(day, a, b)', bigquery: 'DATE_DIFF(b, a, DAY)', spark: 'datediff(b, a)', postgres: 'b::date - a::date',
    note: 'All four return b minus a. Argument order differs and is the most common migration bug.',
  },
  {
    group: 'Dates and time', concept: 'Format a date as text',
    snowflake: "TO_CHAR(d, 'YYYY-MM-DD')", bigquery: "FORMAT_DATE('%Y-%m-%d', d)", spark: "date_format(d, 'yyyy-MM-dd')", postgres: "to_char(d, 'YYYY-MM-DD')",
    note: 'Format tokens differ: BigQuery uses strftime-style codes, Spark uses Java patterns (MM is month, mm is minutes).',
  },
  {
    group: 'Dates and time', concept: 'Parse text into a timestamp',
    snowflake: "TO_TIMESTAMP(s, 'YYYY-MM-DD HH24:MI:SS')", bigquery: "PARSE_TIMESTAMP('%Y-%m-%d %H:%M:%S', s)", spark: "to_timestamp(s, 'yyyy-MM-dd HH:mm:ss')", postgres: "to_timestamp(s, 'YYYY-MM-DD HH24:MI:SS')",
    note: 'BigQuery puts the format first. PostgreSQL to_timestamp returns timestamptz.',
  },
  {
    group: 'Dates and time', concept: 'Unix seconds to timestamp',
    snowflake: 'TO_TIMESTAMP_NTZ(n)', bigquery: 'TIMESTAMP_SECONDS(n)', spark: 'timestamp_seconds(n)  -- Spark 3.1+', postgres: 'to_timestamp(n)',
    note: 'For milliseconds: Snowflake TO_TIMESTAMP_NTZ(n, 3), BigQuery TIMESTAMP_MILLIS(n), PostgreSQL to_timestamp(n / 1000.0).',
  },
  {
    group: 'Dates and time', concept: 'Last day of the month',
    snowflake: 'LAST_DAY(d)', bigquery: 'LAST_DAY(d)', spark: 'last_day(d)', postgres: "(date_trunc('month', d) + INTERVAL '1 month - 1 day')::date",
    note: 'PostgreSQL has no LAST_DAY function.',
  },
  {
    group: 'Dates and time', concept: 'Generate a series of dates',
    snowflake: "SELECT DATEADD(day, SEQ4(), '2026-01-01'::date) FROM TABLE(GENERATOR(ROWCOUNT => 365))", bigquery: "UNNEST(GENERATE_DATE_ARRAY('2026-01-01', '2026-12-31'))", spark: "explode(sequence(to_date('2026-01-01'), to_date('2026-12-31'), interval 1 day))", postgres: "generate_series('2026-01-01'::date, '2026-12-31'::date, INTERVAL '1 day')",
    note: 'Snowflake GENERATOR needs a constant ROWCOUNT; size it to the range you need.',
  },
  // Strings and regex
  {
    group: 'Strings and regex', concept: 'Regex: does the string match?',
    snowflake: 'REGEXP_LIKE(s, pat)', bigquery: "REGEXP_CONTAINS(s, r'pat')", spark: "s RLIKE 'pat'", postgres: "s ~ 'pat'",
    note: 'Snowflake REGEXP_LIKE matches the whole string (implicit anchors); the others match anywhere.',
  },
  {
    group: 'Strings and regex', concept: 'Regex: extract the first capture group',
    snowflake: "REGEXP_SUBSTR(s, pat, 1, 1, 'e', 1)", bigquery: "REGEXP_EXTRACT(s, r'pat')", spark: "regexp_extract(s, 'pat', 1)", postgres: "substring(s from 'pat')",
    note: 'BigQuery returns the first capture group when the pattern has exactly one. PostgreSQL substring returns the first group if there is one, otherwise the whole match.',
  },
  {
    group: 'Strings and regex', concept: 'Split a string into an array',
    snowflake: "SPLIT(s, ',')", bigquery: "SPLIT(s, ',')", spark: "split(s, ',')", postgres: "string_to_array(s, ',')",
    note: 'Spark split treats the delimiter as a regular expression, so escape characters such as | and . .',
  },
  {
    group: 'Strings and regex', concept: 'Case-insensitive pattern match',
    snowflake: "s ILIKE '%abc%'", bigquery: "LOWER(s) LIKE '%abc%'", spark: "s ILIKE '%abc%'  -- Spark 3.3+", postgres: "s ILIKE '%abc%'",
    note: 'BigQuery has no ILIKE; lower-case both sides.',
  },
  {
    group: 'Strings and regex', concept: 'Hash a string (SHA-256, hex)',
    snowflake: 'SHA2(s, 256)', bigquery: 'TO_HEX(SHA256(s))', spark: 'sha2(s, 256)', postgres: "encode(sha256(s::bytea), 'hex')",
    note: 'BigQuery hash functions return BYTES, so wrap in TO_HEX. PostgreSQL sha256 needs PostgreSQL 11+.',
  },
  {
    group: 'Strings and regex', concept: 'Generate a random UUID',
    snowflake: 'UUID_STRING()', bigquery: 'GENERATE_UUID()', spark: 'uuid()', postgres: 'gen_random_uuid()  -- PostgreSQL 13+',
    note: 'On older PostgreSQL versions use the pgcrypto or uuid-ossp extension.',
  },
  // Semi-structured and arrays
  {
    group: 'Semi-structured and arrays', concept: 'Read a field from a JSON column as text',
    snowflake: "col:field::string  -- or GET_PATH(col, 'field')", bigquery: "JSON_VALUE(col, '$.field')", spark: "get_json_object(col, '$.field')  -- or col:field on Databricks", postgres: "col ->> 'field'",
    note: 'Snowflake col must be VARIANT. BigQuery JSON_VALUE returns a scalar string; use JSON_QUERY for objects.',
  },
  {
    group: 'Semi-structured and arrays', concept: 'Parse a JSON string',
    snowflake: 'PARSE_JSON(s)', bigquery: 'PARSE_JSON(s)', spark: 'from_json(s, schema)', postgres: 's::jsonb',
    note: 'Spark from_json needs an explicit schema (or schema_of_json on a sample).',
  },
  {
    group: 'Semi-structured and arrays', concept: 'Expand an array into rows',
    snowflake: 'FROM t, LATERAL FLATTEN(input => arr) f  -- value in f.value', bigquery: 'FROM t, UNNEST(arr) AS v', spark: 'SELECT explode(arr)  -- or LATERAL VIEW explode(arr) x AS v', postgres: 'FROM t, unnest(arr) AS v',
    note: 'Snowflake FLATTEN exposes value, index and path columns. Use OUTER => TRUE to keep rows with empty arrays.',
  },
  // Aggregation and windows
  {
    group: 'Aggregation and windows', concept: 'Concatenate values into a string',
    snowflake: "LISTAGG(x, ',') WITHIN GROUP (ORDER BY x)", bigquery: "STRING_AGG(x, ',' ORDER BY x)", spark: "array_join(array_sort(collect_list(x)), ',')", postgres: "string_agg(x, ',' ORDER BY x)",
    note: 'Spark has no ordered string aggregate; sort the collected array first. Snowflake LISTAGG errors when the result exceeds the VARCHAR limit.',
  },
  {
    group: 'Aggregation and windows', concept: 'Collect values into an array',
    snowflake: 'ARRAY_AGG(x)', bigquery: 'ARRAY_AGG(x)', spark: 'collect_list(x)', postgres: 'array_agg(x)',
    note: 'BigQuery ARRAY_AGG fails on NULL elements unless you add IGNORE NULLS.',
  },
  {
    group: 'Aggregation and windows', concept: 'Keep the first row per key (top-1 per group)',
    snowflake: 'QUALIFY ROW_NUMBER() OVER (PARTITION BY k ORDER BY ts DESC) = 1', bigquery: 'QUALIFY ROW_NUMBER() OVER (PARTITION BY k ORDER BY ts DESC) = 1', spark: 'QUALIFY ...  -- Databricks SQL only; Apache Spark: subquery with row_number() and WHERE rn = 1', postgres: 'SELECT DISTINCT ON (k) * FROM t ORDER BY k, ts DESC',
    note: 'PostgreSQL has no QUALIFY. Open-source Spark does not support it either; Databricks does.',
  },
  {
    group: 'Aggregation and windows', concept: 'Median',
    snowflake: 'MEDIAN(x)', bigquery: 'PERCENTILE_CONT(x, 0.5) OVER ()', spark: 'median(x)  -- Spark 3.4+, or percentile(x, 0.5)', postgres: 'percentile_cont(0.5) WITHIN GROUP (ORDER BY x)',
    note: 'BigQuery PERCENTILE_CONT is an analytic function only; use APPROX_QUANTILES for a grouped aggregate.',
  },
  {
    group: 'Aggregation and windows', concept: 'Approximate distinct count',
    snowflake: 'APPROX_COUNT_DISTINCT(x)', bigquery: 'APPROX_COUNT_DISTINCT(x)', spark: 'approx_count_distinct(x)', postgres: 'No built-in (use the hll extension or COUNT(DISTINCT x))',
    note: 'Approximate counts use HyperLogLog and are typically within a few percent.',
  },
  // Types and nulls
  {
    group: 'Types and nulls', concept: 'Cast that returns NULL on failure',
    snowflake: 'TRY_CAST(x AS INTEGER)', bigquery: 'SAFE_CAST(x AS INT64)', spark: 'try_cast(x AS INT)  -- Spark 3.4+, Databricks', postgres: 'No direct equivalent (PostgreSQL 16+: pg_input_is_valid)',
    note: 'In PostgreSQL, validate with a regex in a CASE expression before casting on older versions.',
  },
  {
    group: 'Types and nulls', concept: 'Divide without a divide-by-zero error',
    snowflake: 'DIV0(a, b)', bigquery: 'SAFE_DIVIDE(a, b)', spark: 'try_divide(a, b)  -- Spark 3.2+', postgres: 'a / NULLIF(b, 0)',
    note: 'Snowflake DIV0 returns 0 for a zero divisor; the others return NULL. Use DIV0NULL for NULL.',
  },
  // DML
  {
    group: 'DML and utilities', concept: 'Upsert',
    snowflake: 'MERGE INTO t USING s ON t.id = s.id WHEN MATCHED THEN UPDATE ... WHEN NOT MATCHED THEN INSERT ...', bigquery: 'MERGE t USING s ON t.id = s.id WHEN MATCHED THEN UPDATE ... WHEN NOT MATCHED THEN INSERT ...', spark: 'MERGE INTO t USING s ON ...  -- Delta Lake or Iceberg tables only', postgres: 'INSERT ... ON CONFLICT (id) DO UPDATE SET ...  -- MERGE in PostgreSQL 15+',
    note: 'A MERGE with duplicate source keys fails or behaves non-deterministically; de-duplicate the source first.',
  },
];
