// Batch B inbound-linking map (WS3 §9, 24 Dec 2026): the 49-row
// source -> target -> anchor table, implemented as data so React and SSG
// render identical links from one source.
//
// Rows H8/H9 (source /interview-prep/) were held for the AC3 hub redesign
// and implemented on integration (24 Dec 2026, AC3 live at a9e6baa): H8
// renders in the generic Keep-going block; H9 is in-place — the hub
// already linked /concepts/ with the generic anchor "concepts", replaced
// with the spec anchor in React + SSG.
//
// Homepage rows H1-H7 render inside the existing Pillars & practice
// section (HomePage.jsx + SSG enhancement), not via the generic block.
// Article rows render in-body via injectArticleContextualLinks.
// Every other source renders via BatchBRelatedLinks (React Layout) and
// the SSG write-hook injection in generateStaticPagesIncremental.js.

export const BATCH_B_LINKS = {
  '/': [
    { row: 'H1', href: '/interview-prep/snowflake/', anchor: 'Snowflake interview prep track — say-as-is answers with traps' },
    { row: 'H2', href: '/interview-prep/dbt/', anchor: 'dbt interview prep track — incremental, snapshots, slim CI' },
    { row: 'H3', href: '/interview-prep/sql/', anchor: 'SQL interview prep for data engineers — grain, windows, fanout' },
    { row: 'H4', href: '/practice/', anchor: 'Timed practice tests with explained answers' },
    { row: 'H5', href: '/articles/snowflake-cost-optimization-techniques-2026/', anchor: 'Snowflake cost optimisation — warehouse sizing and guardrails' },
    { row: 'H6', href: '/tools/snowflake-cost-calculator/', anchor: 'Snowflake cost calculator — credits to dollars by edition' },
    { row: 'H7', href: '/articles/101-data-engineering-concepts-production-edition/', anchor: '101 data engineering concepts in production order' },
  ],
  '/practice/': [
    { row: 'H10', href: '/interview-prep/', anchor: 'interview prep tracks by stack', inPlace: true },
    { row: 'H11', href: '/interview-prep/snowflake/', anchor: 'start with the Snowflake interview track', inPlace: true },
    { row: 'H12', href: '/concepts/', anchor: 'the production concepts atlas behind each exam topic' },
  ],
  '/cheatsheets/': [
    { row: 'H13', href: '/interview-prep/', anchor: 'Interview tracks — say-as-is answers, traps and drills' },
  ],
  '/tools/': [
    { row: 'H14', href: '/interview-prep/sql/', anchor: 'SQL interview track — practise the patterns these tools generate' },
    { row: 'H15', href: '/concepts/', anchor: 'concepts atlas — the production decision behind each tool' },
  ],
  '/glossary/': [
    { row: 'H16', href: '/concepts/', anchor: 'concepts atlas — where each term becomes a production decision' },
    { row: 'H17', href: '/interview-prep/', anchor: 'interview prep tracks' },
  ],
  '/weekly/': [
    { row: 'H18', href: '/interview-prep/', anchor: 'interview tracks featured across coming issues' },
    { row: 'H19', href: '/concepts/', anchor: 'concepts atlas — one production decision per issue' },
  ],
  '/interview-prep/': [
    { row: 'H8', href: '/articles/cosmos-dbt-airflow-production-pattern/', anchor: 'production articles like Cosmos for dbt + Airflow' },
    { row: 'H9', href: '/concepts/', anchor: 'concepts atlas — production decisions, not definitions', inPlace: true },
  ],
  '/articles/': [
    { row: 'H20', href: '/interview-prep/', anchor: 'Interview prep tracks built from these articles' },
  ],
  '/articles/snowflake-cost-optimization-techniques-2026/': [
    { row: 'A1', href: '/tools/snowflake-cost-calculator/', anchor: 'estimate your warehouse credits in the Snowflake cost calculator' },
    { row: 'A2', href: '/articles/all-in-monthly-cost-one-gold-table-snowflake/', anchor: 'the all-in monthly cost of one Gold table' },
    { row: 'A3', href: '/interview-prep/snowflake/', anchor: 'Snowflake cost questions interviewers actually ask' },
  ],
  '/articles/all-in-monthly-cost-one-gold-table-snowflake/': [
    { row: 'A4', href: '/articles/snowflake-cost-optimization-techniques-2026/', anchor: 'Snowflake cost optimisation techniques that move the ledger' },
  ],
  '/articles/cosmos-dbt-airflow-production-pattern/': [
    { row: 'A5', href: '/interview-prep/dbt/', anchor: 'dbt interview track — Cosmos and slim CI answers' },
    { row: 'A6', href: '/interview-prep/airflow/', anchor: 'Airflow interview track — backfill and idempotency traps' },
  ],
  '/articles/data-quarantine-pattern-runbook-snowflake-dbt/': [
    { row: 'A7', href: '/interview-prep/modelling-dq/', anchor: 'modelling and data-quality interview track — quarantine and replay' },
    { row: 'A8', href: '/articles/sodacl-contract-gates-blocking-bad-gold-tables/', anchor: 'SodaCL contract gates that block bad Gold tables' },
  ],
  '/articles/elementary-dbt-observability-vs-sodacl/': [
    { row: 'A9', href: '/articles/sodacl-contract-gates-blocking-bad-gold-tables/', anchor: 'SodaCL gates in production, beyond observability trending' },
  ],
  '/articles/batch-scoring-snowflake-cortex-dbt/': [
    { row: 'A10', href: '/practice/snowpro-genai/', anchor: 'SnowPro GenAI practice questions on Cortex functions' },
  ],
  '/articles/snowflake-managed-iceberg-tables-complete-guide-2026/': [
    { row: 'A11', href: '/practice/snowpro-core/q/iceberg-catalog-ownership-managed-vs-external/', anchor: 'drill: managed vs external Iceberg catalog ownership' },
  ],
  '/articles/in-demand-data-engineer-ai-age-india-snowflake-cortex/': [
    { row: 'A12', href: '/interview-prep/india/', anchor: 'India hiring layer — in-hand offer maths and notice strategy' },
  ],
  '/articles/india-gcc-data-engineer-jobs-roles-skills-interview-offer-maths/': [
    { row: 'A13', href: '/interview-prep/india/', anchor: 'India interview track — GCC vs services vs product' },
  ],
  '/articles/dbt-interview-questions-production-incremental-snapshots-tests/': [
    { row: 'A14', href: '/interview-prep/dbt/', anchor: 'the 36-unit dbt interview track with drills' },
  ],
  '/articles/snowflake-interview-sql-patterns-window-qualify-merge/': [
    { row: 'A15', href: '/interview-prep/sql/', anchor: 'SQL interview track — grain and window-frame traps' },
    { row: 'A16', href: '/practice/sql-de/', anchor: 'timed SQL practice for data engineers' },
  ],
  '/articles/101-data-engineering-concepts-production-edition/': [
    { row: 'A17', href: '/interview-prep/modelling-dq/', anchor: 'modelling and DQ interview track built on these concepts' },
  ],
  '/cheatsheets/dbt-interview-questions/': [
    { row: 'R1', href: '/interview-prep/dbt/', anchor: 'dbt interview track — 7-day and 30-day plans with drills' },
  ],
  '/practice/dbt-analytics-engineer/': [
    { row: 'R2', href: '/interview-prep/dbt/', anchor: 'dbt interview prep track behind these practice questions' },
    { row: 'R3', href: '/cheatsheets/dbt-interview-questions/', anchor: 'dbt interview answer sheet — say-as-is responses' },
  ],
  '/practice/sql-de/': [
    { row: 'R4', href: '/interview-prep/sql/', anchor: 'SQL interview track — patterns behind these drills' },
  ],
  '/practice/snowpro-core/': [
    { row: 'R5', href: '/interview-prep/snowflake/', anchor: 'Snowflake interview track — architecture, cost and Cortex units' },
  ],
  '/practice/python-de/q/cursor-pagination-stable-under-inserts/': [
    { row: 'R6', href: '/interview-prep/python/', anchor: 'Python interview track — API ingestion and pagination traps' },
  ],
  '/concepts/idempotency/': [
    { row: 'R7', href: '/interview-prep/airflow/', anchor: 'Airflow interview track — idempotency and retry answers' },
  ],
  '/glossary/idempotency/': [
    { row: 'R8', href: '/concepts/idempotency/', anchor: 'idempotency as a production decision — mechanism and failure mode' },
  ],
  '/tools/snowflake-cost-calculator/': [
    { row: 'R9', href: '/articles/snowflake-cost-optimization-techniques-2026/', anchor: 'Snowflake cost optimisation — sizing, auto-suspend, resource monitors' },
    { row: 'R10', href: '/interview-prep/snowflake/', anchor: 'Snowflake interview track — warehouse cost units' },
  ],
  '/articles/data-stack-weekly-1-airflow-snowflake-dbt/': [
    { row: 'R11', href: '/interview-prep/airflow/', anchor: 'Airflow interview track — sensors, backfill and Airflow 3' },
    { row: 'R12', href: '/concepts/', anchor: 'concepts atlas — idempotency and orchestration decisions' },
  ],
};

/** No rows held: H8/H9 landed with the AC3 integration (24 Dec 2026). */
export const BATCH_B_HELD_ROWS = [];

/** Normalise a router/canonical path to the map key form (trailing slash). */
export function batchBKey(pathname) {
  if (!pathname) return null;
  let p = String(pathname).split(/[?#]/)[0];
  if (!p.startsWith('/')) p = `/${p}`;
  if (p !== '/' && !p.endsWith('/')) p += '/';
  return p;
}

export function batchBLinksFor(pathname) {
  return BATCH_B_LINKS[batchBKey(pathname)] || [];
}

/** Article-detail rows, keyed by slug, for the in-body injector. */
export function batchBArticleLinks(slug) {
  return BATCH_B_LINKS[`/articles/${slug}/`] || [];
}
