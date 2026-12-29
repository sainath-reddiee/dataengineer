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


// SEO reach/refresh tranche 1 (24 Dec 2026, wsD): 41 proposed inbound
// links to striking/near pages (39 new; 2 already linked via Batch B
// rows and dropped as duplicates). One proposed source
// (/articles/airflow-dbt-snowflake-orchestration-guide/) is not in the
// catalog and was dropped; 3 phase-2 dbt-on-snowflake links wait for GSC.
// Anchors varied; exact-match anchor at most twice per target.
export const SEO_REFRESH_LINKS = {
  "/articles/airflow-vs-dagster-vs-prefect-snowflake-dbt-orchestrator/": [
    { row: 'S1', href: "/articles/airflow-vs-prefect/", anchor: "Airflow vs Prefect: evaluation and migration cost" },
  ],
  "/articles/all-in-monthly-cost-one-gold-table-snowflake/": [
  ],
  "/articles/bigquery-vs-snowflake-cost-architecture-analytics-workloads/": [
    { row: 'S3', href: "/reference/bigquery-slots-vs-on-demand-pricing-explained/", anchor: "BigQuery pricing: slots vs on-demand" },
  ],
  "/articles/build-snowflake-cortex-ai-agent-guide/": [
    { row: 'S4', href: "/articles/cortex-agents-evaluation-guardrails-production/", anchor: "guardrails and evals for production agents" },
  ],
  "/articles/cortex-analyst-evaluation-accuracy-semantic-view-testing/": [
    { row: 'S5', href: "/articles/cortex-agents-evaluation-guardrails-production/", anchor: "agent evaluation patterns that transfer" },
  ],
  "/articles/cortex-medallion-architecture-cost-per-row-snowflake/": [
    { row: 'S6', href: "/articles/snowflake-cortex-cost-comparison/", anchor: "Cortex token pricing behind the per-row maths" },
  ],
  "/articles/dbt-exposures-metrics-semantic-layer-governance/": [
    { row: 'S7', href: "/articles/open-semantic-interchange-snowflake-ai-problem-solved/", anchor: "where OSI fits metric governance" },
  ],
  "/articles/dbt-interview-questions-production-incremental-snapshots-tests/": [
    { row: 'S8', href: "/articles/dbt-projects-snowflake-structure/", anchor: "project-structure answers interviewers probe" },
  ],
  "/articles/dbt-state-snowflake-configuration/": [
    { row: 'S9', href: "/articles/dbt-projects-snowflake-structure/", anchor: "project layout that keeps state selection fast" },
  ],
  "/articles/governed-cortex-agents-snowflake-semantic-views-rbac-evaluation-cost/": [
    { row: 'S10', href: "/articles/cortex-agents-evaluation-guardrails-production/", anchor: "evaluating Cortex agents before they ship" },
  ],
  "/articles/governing-ai-agents-snowflake-coco-mcp-security/": [
    { row: 'S11', href: "/articles/cortex-agents-evaluation-guardrails-production/", anchor: "Cortex agents in production, safely" },
  ],
  "/articles/kestra-vs-airflow-vs-dagster-orchestrator-choice-snowflake/": [
    { row: 'S12', href: "/articles/airflow-vs-prefect/", anchor: "what Prefect Cloud pricing changes in the choice" },
  ],
  "/articles/snowflake-coco-mcp-guide/": [
    { row: 'S13', href: "/articles/snowflake-coco-desktop/", anchor: "what CoCo Desktop is and who needs it" },
  ],
  "/articles/snowflake-cortex-ai-complete-guide-2026/": [
    { row: 'S14', href: "/articles/snowflake-coco-desktop/", anchor: "CoCo Desktop in the Cortex stack" },
  ],
  "/articles/snowflake-cortex-ai-hidden-token-costs/": [
    { row: 'S15', href: "/articles/snowflake-cortex-cost-comparison/", anchor: "the full Cortex pricing comparison" },
  ],
  "/articles/snowflake-cortex-aisql-query-optimization-guide/": [
    { row: 'S16', href: "/articles/snowflake-cortex-cost-comparison/", anchor: "what Cortex AI functions cost per call" },
  ],
  "/articles/snowflake-cost-guardrails-budgets-alerts-resource-monitors-showback/": [
    { row: 'S17', href: "/articles/snowflake-cost-optimization-techniques-2026/", anchor: "the pricing meters those guardrails watch" },
  ],
  "/articles/snowflake-native-dbt-integration-2025-guide/": [
    { row: 'S18', href: "/articles/dbt-projects-snowflake-structure/", anchor: "structuring the dbt project behind the integration" },
  ],
  "/articles/snowflake-semantic-views-cortex-analyst-dbt-gold/": [
    { row: 'S19', href: "/articles/open-semantic-interchange-snowflake-ai-problem-solved/", anchor: "semantic views vs the OSI specification" },
  ],
  "/articles/snowflake-true-cost-per-dbt-model/": [
    { row: 'S20', href: "/articles/snowflake-cost-optimization-techniques-2026/", anchor: "how credit pricing becomes cost per model" },
  ],
  "/cheatsheets/bigquery-for-data-engineers/": [
    { row: 'S21', href: "/reference/bigquery-slots-vs-on-demand-pricing-explained/", anchor: "how BigQuery pricing works: slots vs on-demand" },
  ],
  "/cheatsheets/dbt-best-practices/": [
    { row: 'S22', href: "/articles/dbt-projects-snowflake-structure/", anchor: "a production dbt project structure on Snowflake" },
  ],
  "/cheatsheets/prefect-essentials/": [
    { row: 'S23', href: "/articles/airflow-vs-prefect/", anchor: "Airflow vs Prefect, head to head" },
  ],
  "/compare/airflow-vs-prefect/": [
    { row: 'S24', href: "/articles/airflow-vs-prefect/", anchor: "migration cost and evaluation method, in full" },
  ],
  "/compare/dagster-vs-prefect/": [
    { row: 'S25', href: "/articles/airflow-vs-prefect/", anchor: "Prefect against Airflow, head to head" },
  ],
  "/concepts/apache-airflow/": [
    { row: 'S26', href: "/articles/airflow-vs-prefect/", anchor: "choosing between Airflow and Prefect" },
  ],
  "/concepts/metrics-layer/": [
    { row: 'S27', href: "/articles/open-semantic-interchange-snowflake-ai-problem-solved/", anchor: "portable metric definitions under OSI" },
  ],
  "/concepts/modern-semantic-layer/": [
    { row: 'S28', href: "/articles/open-semantic-interchange-snowflake-ai-problem-solved/", anchor: "the Open Semantic Interchange effort" },
  ],
  "/concepts/semantic-layer/": [
    { row: 'S29', href: "/articles/open-semantic-interchange-snowflake-ai-problem-solved/", anchor: "how OSI standardises semantic definitions across tools" },
  ],
  "/glossary/apache-airflow/": [
    { row: 'S30', href: "/articles/airflow-vs-prefect/", anchor: "Airflow vs Prefect evaluation" },
  ],
  "/glossary/cortex-ai/": [
    { row: 'S31', href: "/articles/snowflake-cortex-cost-comparison/", anchor: "Snowflake AI pricing, function by function" },
  ],
  "/glossary/prefect/": [
    { row: 'S32', href: "/articles/airflow-vs-prefect/", anchor: "the full Airflow vs Prefect evaluation" },
  ],
  "/glossary/semantic-layer/": [
    { row: 'S33', href: "/articles/open-semantic-interchange-snowflake-ai-problem-solved/", anchor: "portable definitions via OSI, now Apache Ossie" },
  ],
  "/practice/dbt-analytics-engineer/topics/models/": [
    { row: 'S34', href: "/articles/dbt-projects-snowflake-structure/", anchor: "how models are organised in a real project" },
  ],
  "/practice/snowpro-genai/q/cortex-agents-overview/": [
    { row: 'S35', href: "/articles/cortex-agents-evaluation-guardrails-production/", anchor: "Cortex agents beyond the exam definition" },
  ],
  "/tools/bigquery-cost-calculator/": [
    { row: 'S36', href: "/reference/bigquery-slots-vs-on-demand-pricing-explained/", anchor: "BigQuery slots vs on-demand pricing explained" },
  ],
  "/tools/cloud-data-warehouse-cost-comparison/": [
    { row: 'S37', href: "/articles/snowflake-cost-optimization-techniques-2026/", anchor: "Snowflake's pricing model in context" },
  ],
  "/tools/ingestion-tool-cost-estimator/": [
    { row: 'S38', href: "/articles/airflow-vs-prefect/", anchor: "managed orchestrator pricing, compared" },
  ],
  "/tools/snowflake-cortex-ai-cost-calculator/": [
    { row: 'S39', href: "/articles/snowflake-cortex-cost-comparison/", anchor: "how Cortex AI pricing is structured" },
  ],
  "/tools/snowflake-cost-calculator/": [
    { row: 'S41', href: "/articles/snowflake-cortex-cost-comparison/", anchor: "Snowflake AI pricing: AI Credits and Cortex rates" },
  ],
};

for (const [source, links] of Object.entries(SEO_REFRESH_LINKS)) {
  BATCH_B_LINKS[source] = [...(BATCH_B_LINKS[source] || []), ...links];
}


// Trending refresh tranche 2 (24 Dec 2026): placement for the dbt MCP
// net-new article + semantic/DQ cluster cross-links. Varied anchors.
export const TRENDING_T2_LINKS = {
  "/articles/semantic-metrics-layer-design/": [
    { row: 'T1', href: "/articles/dbt-mcp-server-snowflake-semantic-layer/", anchor: "exposing governed metrics to agents via dbt MCP" },
  ],
  "/articles/snowflake-mcp-server-guide/": [
    { row: 'T2', href: "/articles/dbt-mcp-server-snowflake-semantic-layer/", anchor: "the dbt-side MCP server: lineage and metric access" },
  ],
  "/glossary/model-context-protocol/": [
    { row: 'T3', href: "/articles/dbt-mcp-server-snowflake-semantic-layer/", anchor: "dbt MCP server in a Snowflake project" },
  ],
  "/articles/best-mcp-servers-agentic-development/": [
    { row: 'T4', href: "/articles/dbt-mcp-server-snowflake-semantic-layer/", anchor: "dbt MCP for lineage-aware coding agents" },
  ],
  "/concepts/semantic-layer/": [
    { row: 'T5', href: "/articles/dbt-mcp-server-snowflake-semantic-layer/", anchor: "semantic metrics as agent tools" },
    { row: 'T6', href: "/articles/snowflake-cortex-sense-context-runtime/", anchor: "Cortex Sense context runtime, preview status" },
  ],
  "/articles/context-layer-ai-agents-semantic-ontology-data-catalog/": [
    { row: 'T7', href: "/articles/snowflake-cortex-sense-context-runtime/", anchor: "Snowflake's vendor context layer, dated" },
  ],
  "/compare/great-expectations-vs-soda/": [
    { row: 'T8', href: "/articles/great-expectations-vs-sodacl-data-quality-comparison/", anchor: "practitioner comparison after GX Cloud withdrawal" },
  ],
  "/tools/sodacl-checks-generator/": [
    { row: 'T9', href: "/articles/sodacl-checks-library-design-reusable-data-quality/", anchor: "library design behind the generated checks" },
  ],
  "/interview-prep/india/": [
    { row: 'T10', href: "/articles/india-gcc-data-engineer-jobs-roles-skills-interview-offer-maths/", anchor: "GCC scenario loops and offer maths" },
  ],
  "/compare/delta-lake-vs-iceberg/": [
    { row: 'T11', href: "/articles/iceberg-catalog-choice-polaris-glue-unity-catalog/", anchor: "catalog federation decision, December 2026" },
  ],
  "/glossary/dbt-fusion/": [
    { row: 'T12', href: "/articles/dbr-fusion-engine-migration-guide/", anchor: "dbt v2 migration after the Fusion rename" },
  ],
};
for (const [source, links] of Object.entries(TRENDING_T2_LINKS)) {
  BATCH_B_LINKS[source] = [...(BATCH_B_LINKS[source] || []), ...links];
}

// Striking-distance tranche (24 Dec 2026, wsF): concepts-hub inbounds to
// the two ranking articles. Chapter cards on /concepts/ are concept nodes
// only, so these render in the Keep-going block, not inside a chapter.
export const STRIKING_F_LINKS = {
  "/concepts/": [
    { row: 'F-O7', href: "/articles/open-semantic-interchange-snowflake-ai-problem-solved/", anchor: "OSI / Apache Ossie on Snowflake" },
    { row: 'F-A7', href: "/articles/airflow-vs-prefect/", anchor: "Airflow vs Prefect: which orchestrator" },
  ],
};
for (const [source, links] of Object.entries(STRIKING_F_LINKS)) {
  BATCH_B_LINKS[source] = [...(BATCH_B_LINKS[source] || []), ...links];
}


// Dictionary Wave 1 Batch 1 (29 Dec 2026): one inbound link per new
// term from an article/practice/tool page (D1-D30, targets verified
// live 200 before publish; anchors analogy-first descriptive).
export const DICTIONARY_BATCH1_LINKS = {
  "/practice/airflow-fundamentals/q/data-interval-not-datetime-now/": [
    { row: 'D1', href: "/technical-dictionary/airflow-logical-date/", anchor: "Airflow logical date — analogy-first in the Technical Dictionary" },
  ],
  "/articles/python-api-ingestion-snowflake-pagination-retries-idempotent-loads/": [
    { row: 'D2', href: "/technical-dictionary/api-pagination/", anchor: "API pagination — analogy-first in the Technical Dictionary" },
  ],
  "/practice/kafka-fundamentals/q/consumer-backpressure-with-pause-and-resume/": [
    { row: 'D3', href: "/technical-dictionary/backpressure/", anchor: "Backpressure — analogy-first in the Technical Dictionary" },
  ],
  "/tools/dbt-manifest-lineage-viewer/": [
    { row: 'D4', href: "/technical-dictionary/blast-radius/", anchor: "Blast radius — analogy-first in the Technical Dictionary" },
  ],
  "/practice/dbt-analytics-engineer/q/ist-utc-business-date-food-delivery/": [
    { row: 'D5', href: "/technical-dictionary/business-date-vs-load-date/", anchor: "Business date vs load date — analogy-first in the Technical Dictionary" },
  ],
  "/articles/llm-data-pipelines-chunking-embeddings-metadata/": [
    { row: 'D6', href: "/technical-dictionary/chunking/", anchor: "Chunking — analogy-first in the Technical Dictionary" },
  ],
  "/practice/sql-de/q/select-star-columnar-cost/": [
    { row: 'D7', href: "/technical-dictionary/columnar-storage/", anchor: "Columnar storage — analogy-first in the Technical Dictionary" },
  ],
  "/tools/kafka-consumer-lag-calculator/": [
    { row: 'D8', href: "/technical-dictionary/consumer-lag/", anchor: "Consumer lag — analogy-first in the Technical Dictionary" },
  ],
  "/articles/snowflake-cortex-ai-hidden-token-costs/": [
    { row: 'D9', href: "/technical-dictionary/cost-per-token/", anchor: "Cost per token — analogy-first in the Technical Dictionary" },
  ],
  "/articles/data-quality-observability-sodacl-trends-slos-alert-fatigue/": [
    { row: 'D10', href: "/technical-dictionary/data-observability/", anchor: "Data observability — analogy-first in the Technical Dictionary" },
  ],
  "/practice/kafka-fundamentals/q/kafka-connect-dlq-and-error-tolerance/": [
    { row: 'D11', href: "/technical-dictionary/dead-letter-queue/", anchor: "Dead letter queue (DLQ) — analogy-first in the Technical Dictionary" },
  ],
  "/articles/requirements-discovery-data-projects-stakeholder-questions-acceptance-criteria/": [
    { row: 'D12', href: "/technical-dictionary/design-doc/", anchor: "Design doc (RFC) — analogy-first in the Technical Dictionary" },
  ],
  "/articles/dimensional-modeling-kimball-fact-dimension-bus-matrix/": [
    { row: 'D13', href: "/technical-dictionary/dimensional-modeling/", anchor: "Dimensional modeling — analogy-first in the Technical Dictionary" },
  ],
  "/articles/spark-structured-streaming-watermarks-late-data-state/": [
    { row: 'D14', href: "/technical-dictionary/event-time/", anchor: "Event time — analogy-first in the Technical Dictionary" },
  ],
  "/articles/snowflake-cost-guardrails-budgets-alerts-resource-monitors-showback/": [
    { row: 'D15', href: "/technical-dictionary/finops/", anchor: "FinOps — analogy-first in the Technical Dictionary" },
  ],
  "/articles/cortex-analyst-evaluation-accuracy-semantic-view-testing/": [
    { row: 'D16', href: "/technical-dictionary/golden-dataset/", anchor: "Golden dataset — analogy-first in the Technical Dictionary" },
  ],
  "/practice/snowpro-genai/q/rag-citations/": [
    { row: 'D17', href: "/technical-dictionary/grounding/", anchor: "Grounding — analogy-first in the Technical Dictionary" },
  ],
  "/articles/cortex-agents-evaluation-guardrails-production/": [
    { row: 'D18', href: "/technical-dictionary/human-in-the-loop/", anchor: "Human-in-the-loop (HITL) — analogy-first in the Technical Dictionary" },
  ],
  "/articles/vector-search-snowflake-embeddings-similarity/": [
    { row: 'D19', href: "/technical-dictionary/hybrid-search/", anchor: "Hybrid search — analogy-first in the Technical Dictionary" },
  ],
  "/articles/grain-and-join-fanout-sql-duplicate-rows-metrics/": [
    { row: 'D20', href: "/technical-dictionary/join-fan-out/", anchor: "Join fan-out — analogy-first in the Technical Dictionary" },
  ],
  "/articles/why-llms-give-different-answers/": [
    { row: 'D21', href: "/technical-dictionary/llm/", anchor: "LLM (large language model) — analogy-first in the Technical Dictionary" },
  ],
  "/articles/what-is-oltp-online-transaction-processing/": [
    { row: 'D22', href: "/technical-dictionary/oltp-vs-olap/", anchor: "OLTP vs OLAP — analogy-first in the Technical Dictionary" },
  ],
  "/practice/snowpro-genai/q/rag-prompt-templates/": [
    { row: 'D23', href: "/technical-dictionary/prompt-engineering/", anchor: "Prompt engineering — analogy-first in the Technical Dictionary" },
  ],
  "/articles/snowflake-rbac-least-privilege-small-data-team-audit/": [
    { row: 'D24', href: "/technical-dictionary/rbac/", anchor: "RBAC — analogy-first in the Technical Dictionary" },
  ],
  "/articles/rag-retrieval-augumented-generation-production-guide/": [
    { row: 'D25', href: "/technical-dictionary/reranking/", anchor: "Reranking — analogy-first in the Technical Dictionary" },
  ],
  "/articles/data-pipeline-incident-runbook-triage-communication-recovery/": [
    { row: 'D26', href: "/technical-dictionary/root-cause-analysis/", anchor: "Root cause analysis (RCA) — analogy-first in the Technical Dictionary" },
  ],
  "/articles/cdc-into-snowflake-streams-merge-deletes-replay/": [
    { row: 'D27', href: "/technical-dictionary/soft-delete-vs-hard-delete/", anchor: "Soft delete vs hard delete — analogy-first in the Technical Dictionary" },
  ],
  "/practice/snowpro-genai/q/structured-output-still-needs-schema-validation/": [
    { row: 'D28', href: "/technical-dictionary/structured-output/", anchor: "Structured output — analogy-first in the Technical Dictionary" },
  ],
  "/practice/python-de/q/timezone-aware-datetimes-and-dst/": [
    { row: 'D29', href: "/technical-dictionary/timezone-conversion-utc/", anchor: "Timezone conversion (UTC) — analogy-first in the Technical Dictionary" },
  ],
  "/practice/databricks-de/q/delta-merge-upsert/": [
    { row: 'D30', href: "/technical-dictionary/upsert/", anchor: "Upsert — analogy-first in the Technical Dictionary" },
  ],
};
for (const [source, links] of Object.entries(DICTIONARY_BATCH1_LINKS)) {
  BATCH_B_LINKS[source] = [...(BATCH_B_LINKS[source] || []), ...links];
}


// Dictionary Wave 1 Batch 2 inbound (29 Dec 2026): one existing
// article/how-to/tool/cheatsheet/practice source per new term (311 total).
export const DICT2_LINKS = {
  "/articles/data-quarantine-pattern-runbook-snowflake-dbt/": [
    { row: "DICT2-01", href: "/technical-dictionary/quarantine-table/", anchor: "quarantine table in plain English \u2014 park bad rows, keep the load moving" },
  ],
  "/tools/retention-purge-sql-generator/": [
    { row: "DICT2-02", href: "/technical-dictionary/data-retention-policy/", anchor: "data retention policy in plain English \u2014 how long data lives, and when it must go" },
  ],
  "/articles/snowflake-cost-optimization-techniques-2026/": [
    { row: "DICT2-03", href: "/technical-dictionary/idle-compute/", anchor: "idle compute in plain English \u2014 paying for a warehouse that is doing nothing" },
  ],
  "/articles/snowflake-clustering-keys-micro-partitions-pruning-guide/": [
    { row: "DICT2-04", href: "/technical-dictionary/micro-partition/", anchor: "micro-partition in plain English \u2014 Snowflake's labelled crates and pruning" },
  ],
  "/articles/kafka-schema-registry-avro-schema-evolution-compatibility/": [
    { row: "DICT2-05", href: "/technical-dictionary/schema-registry/", anchor: "schema registry in plain English \u2014 one contract every producer must pass" },
  ],
  "/how-to/how-to-configure-retries-and-backoff-in-airflow/": [
    { row: "DICT2-06", href: "/technical-dictionary/exponential-backoff-and-jitter/", anchor: "exponential backoff and jitter in plain English \u2014 retry slower, and never in lockstep" },
  ],
  "/how-to/how-to-generate-a-date-spine-in-snowflake/": [
    { row: "DICT2-07", href: "/technical-dictionary/date-spine/", anchor: "date spine in plain English \u2014 the calendar table behind zero-filled reporting" },
  ],
  "/articles/snowflake-cost-showback-chargeback-teams/": [
    { row: "DICT2-08", href: "/technical-dictionary/cost-attribution/", anchor: "cost attribution in plain English \u2014 which team, model, or dashboard spent the credits" },
  ],
  "/articles/snowflake-cost-guardrails-budgets-alerts-resource-monitors-showback/": [
    { row: "DICT2-09", href: "/technical-dictionary/resource-monitor/", anchor: "resource monitor in plain English \u2014 Snowflake's credit tripwire" },
  ],
  "/articles/kafka-to-snowflake-connector-snowpipe-streaming-exactly-once/": [
    { row: "DICT2-10", href: "/technical-dictionary/delivery-semantics/", anchor: "delivery semantics in plain English \u2014 at-most-once, at-least-once, exactly-once" },
  ],
  "/articles/apache-iceberg-production-compaction-snapshots-partition-evolution/": [
    { row: "DICT2-11", href: "/technical-dictionary/small-files-problem/", anchor: "small files problem in plain English \u2014 why thousands of tiny files slow every scan" },
  ],
  "/articles/cortex-analyst-evaluation-accuracy-semantic-view-testing/": [
    { row: "DICT2-12", href: "/technical-dictionary/llm-as-judge/", anchor: "LLM-as-judge in plain English \u2014 a model grading another model's answers" },
  ],
  "/articles/cortex-agents-evaluation-guardrails-production/": [
    { row: "DICT2-13", href: "/technical-dictionary/red-teaming/", anchor: "red teaming in plain English \u2014 attacking your own AI before someone else does" },
    { row: "DICT2-15", href: "/technical-dictionary/llmops/", anchor: "LLMOps in plain English \u2014 running language models like production software" },
  ],
  "/articles/schema-drift-data-pipelines-guide/": [
    { row: "DICT2-14", href: "/technical-dictionary/model-drift/", anchor: "model drift in plain English \u2014 when the world moves and the model does not" },
  ],
  "/articles/snowflake-cortex-ai-hidden-token-costs/": [
    { row: "DICT2-16", href: "/technical-dictionary/byok/", anchor: "BYOK in plain English \u2014 bring your own key, keep control of cost and access" },
  ],
  "/articles/llm-data-pipelines-chunking-embeddings-metadata/": [
    { row: "DICT2-17", href: "/technical-dictionary/context-engineering/", anchor: "context engineering in plain English \u2014 choosing what the model gets to see" },
  ],
  "/practice/system-design-decisions/q/feature-store-for-ml-models/": [
    { row: "DICT2-18", href: "/technical-dictionary/feature-store/", anchor: "feature store in plain English \u2014 one definition of a feature, served everywhere" },
  ],
  "/articles/vector-search-snowflake-embeddings-similarity/": [
    { row: "DICT2-19", href: "/technical-dictionary/semantic-search/", anchor: "semantic search in plain English \u2014 searching by meaning, not keywords" },
  ],
  "/articles/requirements-discovery-data-projects-stakeholder-questions-acceptance-criteria/": [
    { row: "DICT2-20", href: "/technical-dictionary/scope-creep/", anchor: "scope creep in plain English \u2014 the job quietly becoming a bigger job" },
    { row: "DICT2-21", href: "/technical-dictionary/acceptance-criteria/", anchor: "acceptance criteria in plain English \u2014 what done actually means, in writing" },
    { row: "DICT2-22", href: "/technical-dictionary/uat-and-sign-off/", anchor: "UAT and sign-off in plain English \u2014 the business checks it before it counts" },
    { row: "DICT2-27", href: "/technical-dictionary/mvp-vs-poc-vs-pilot/", anchor: "MVP vs POC vs pilot in plain English \u2014 three different questions, three different builds" },
  ],
  "/articles/data-pipeline-incident-runbook-triage-communication-recovery/": [
    { row: "DICT2-23", href: "/technical-dictionary/postmortem/", anchor: "postmortem in plain English \u2014 what broke, why, and what changes next" },
    { row: "DICT2-25", href: "/technical-dictionary/runbook/", anchor: "runbook in plain English \u2014 the 3 a.m. checklist that already knows the fix" },
    { row: "DICT2-26", href: "/technical-dictionary/incident-severity/", anchor: "incident severity in plain English \u2014 Sev1, Sev2, and what each one demands" },
  ],
  "/articles/on-call-data-pipeline-rotation-runbooks-alerts/": [
    { row: "DICT2-24", href: "/technical-dictionary/on-call/", anchor: "on-call in plain English \u2014 who gets paged, and what makes it survivable" },
  ],
  "/articles/great-expectations-vs-sodacl-data-quality-comparison/": [
    { row: "DICT2-28", href: "/technical-dictionary/build-vs-buy/", anchor: "build vs buy in plain English \u2014 the honest cost on both sides" },
  ],
  "/articles/stakeholder-communication-data-team-trust-updates/": [
    { row: "DICT2-29", href: "/technical-dictionary/stakeholder/", anchor: "stakeholder in plain English \u2014 everyone the work can help or hurt" },
    { row: "DICT2-30", href: "/technical-dictionary/ad-hoc-request/", anchor: "ad-hoc request in plain English \u2014 the one-off ask that eats the roadmap" },
  ],
};
for (const [source, links] of Object.entries(DICT2_LINKS)) {
  BATCH_B_LINKS[source] = [...(BATCH_B_LINKS[source] || []), ...links];
}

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
