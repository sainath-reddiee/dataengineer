// Interview track registry. Content JSON per track (core units with
// say-first / 60-second / proof / trap / follow-ups). Meta here wires each
// track to its practice drills, cheat sheets and sibling tracks.
import snowflake from './snowflake.json';
import dbt from './dbt.json';
import sql from './sql.json';
import airflow from './airflow.json';
import python from './python.json';
import modellingDq from './modelling-dq.json';
import aws from './aws.json';
import sparkKafka from './spark-kafka.json';
import systemDesign from './system-design.json';
import behavioural from './behavioural.json';
import india from './india.json';

export const TRACK_META = {
  snowflake: {
    order: 1, group: 'Wedge — own these',
    practice: [{ slug: 'snowpro-core', label: 'SnowPro Core practice' }, { slug: 'snowpro-genai', label: 'SnowPro GenAI practice' }],
    sheets: ['snowflake-interview-questions', 'snowflake-cost-optimization-interview', 'snowflake-performance-deep-dive-interview', 'snowflake-streams-tasks-interview', 'snowflake-dynamic-tables-interview', 'snowflake-governance-interview', 'snowflake-cortex-ai-interview', 'snowflake-iceberg-tables-interview'],
    related: ['dbt', 'sql', 'system-design'],
  },
  dbt: {
    order: 2, group: 'Wedge — own these',
    practice: [{ slug: 'dbt-analytics-engineer', label: 'dbt Analytics Engineering practice' }],
    sheets: ['dbt-interview-questions', 'dbt-commands', 'dbt-best-practices'],
    related: ['snowflake', 'sql', 'airflow'],
  },
  sql: {
    order: 3, group: 'Wedge — own these',
    practice: [{ slug: 'sql-de', label: 'SQL for data engineers practice' }],
    sheets: ['sql-interview-questions', 'sql-window-functions', 'snowflake-sql'],
    related: ['snowflake', 'dbt', 'modelling-dq'],
  },
  airflow: {
    order: 4, group: 'Core stack',
    practice: [{ slug: 'airflow-fundamentals', label: 'Airflow practice' }],
    sheets: ['airflow-essentials', 'airflow-best-practices'],
    related: ['dbt', 'python', 'system-design'],
  },
  python: {
    order: 5, group: 'Core stack',
    practice: [{ slug: 'python-de', label: 'Python for DE practice' }],
    sheets: ['python-for-data-engineers'],
    related: ['airflow', 'aws', 'spark-kafka'],
  },
  'modelling-dq': {
    order: 6, group: 'Core stack',
    practice: [{ slug: 'dimensional-modeling', label: 'Dimensional modeling practice' }],
    sheets: ['data-modeling', 'data-engineering-interview-questions'],
    related: ['sql', 'dbt', 'system-design'],
  },
  aws: {
    order: 7, group: 'Adjacent — JD depth',
    practice: [{ slug: 'aws-de-associate', label: 'AWS Data Engineer practice' }],
    sheets: ['aws-for-data-engineers', 'azure-for-data-engineers'],
    related: ['snowflake', 'python', 'spark-kafka'],
  },
  'spark-kafka': {
    order: 8, group: 'Adjacent — JD depth',
    practice: [{ slug: 'pyspark-de', label: 'PySpark practice' }, { slug: 'kafka-fundamentals', label: 'Kafka practice' }, { slug: 'databricks-de', label: 'Databricks practice' }],
    sheets: ['pyspark', 'databricks', 'snowflake-snowpipe-streaming-interview'],
    related: ['system-design', 'aws', 'snowflake'],
  },
  'system-design': {
    order: 9, group: 'Rounds that decide seniority',
    practice: [{ slug: 'system-design-decisions', label: 'System design decisions practice' }],
    sheets: ['data-engineering-interview-questions', 'data-modeling'],
    related: ['snowflake', 'modelling-dq', 'behavioural'],
  },
  behavioural: {
    order: 10, group: 'Rounds that decide seniority',
    practice: [{ slug: 'behavioural-situational', label: 'Behavioural situational practice' }],
    sheets: ['data-engineering-interview-questions'],
    related: ['system-design', 'india'],
  },
  india: {
    order: 11, group: 'Rounds that decide seniority',
    practice: [],
    sheets: [],
    related: ['behavioural', 'snowflake'],
  },
};

const ALL = [snowflake, dbt, sql, airflow, python, modellingDq, aws, sparkKafka, systemDesign, behavioural, india];
export const TRACKS_DATA = ALL
  .map((t) => ({ ...t, meta: TRACK_META[t.track] || {} }))
  .sort((a, b) => (a.meta.order || 99) - (b.meta.order || 99));
export const trackById = (id) => TRACKS_DATA.find((t) => t.track === id) || null;
export const unitCount = (t) => (t.blocks || []).reduce((n, b) => n + b.units.length, 0) + (t.scenarios || []).length;

// Honest depth label per track, from the track's own voice field — the
// compare table and track pages must never dress lab/decision tracks up
// as production ownership.
export const depthLabel = (t) => {
  if (t.voice === 'lab-labelled') return 'Lab-labelled';
  if (t.voice === 'decision-level') return 'Decision-level';
  if ((t.scenarios || []).length && !(t.blocks || []).length) return 'Worked scenarios';
  if ((t.sections || []).length && !(t.blocks || []).length) return 'Production';
  return 'Production';
};
