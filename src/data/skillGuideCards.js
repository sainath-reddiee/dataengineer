// src/data/skillGuideCards.js — "Run this with your agent" cards (27 Dec 2026).
//
// Data-driven map from a DataEngineer Hub guide page to the matching free
// Stackpile Agent Skill. ONLY verified pairs live here: every guidePath was
// confirmed in the live llm-sitemap (mapping-reconciled.json, W2 checkpoint)
// and re-checked live 200 on 27 Dec 2026, and every skillUrl
// (https://stackpile.dev/skills/<slug>/) was likewise live 200. Skills with
// no verified guide (24 of 60 at launch) are deliberately absent — never add
// a guessed URL. To add a future skill: append one entry with a verified
// guidePath; the React card (SkillGuideCard) and the SSG injector in
// scripts/generateStaticPagesIncremental.js both read this file, so no
// component or template edit is needed. scripts/verifySkillGuideCards.js
// guards shape, uniqueness and the follow-link policy.
//
// Link policy: stackpile.dev is the owner's own site, so these links are
// follow (rel="noopener" only — no nofollow/sponsored), matching the
// guest-link policy exemption for Stackpile.
export const SKILL_GUIDE_CARDS = [
  {
    "guidePath": "/articles/airflow-vs-dagster-vs-prefect-snowflake-dbt-orchestrator/",
    "skill": "pipeline-orchestrator-selection",
    "title": "Pipeline Orchestrator Selection",
    "category": "Airflow Design & Scheduling",
    "blurb": "Choose between Airflow, Dagster, Prefect, dbt Cloud, Step Functions, and warehouse-native scheduling from workload, team, and operational constraints.",
    "skillUrl": "https://stackpile.dev/skills/pipeline-orchestrator-selection/"
  },
  {
    "guidePath": "/articles/data-contracts-schema-registry-breaking-changes-producers-consumers/",
    "skill": "data-contracts-schema-evolution",
    "title": "Data Contracts Schema Evolution",
    "category": "Security, Governance & Privacy",
    "blurb": "Define producer-consumer data contracts and evolve schemas without breaking downstream models.",
    "skillUrl": "https://stackpile.dev/skills/data-contracts-schema-evolution/"
  },
  {
    "guidePath": "/articles/data-engineer-system-design-interview/",
    "skill": "de-system-design-interview",
    "title": "DE System Design Interview",
    "category": "Career, GenAI & Site Growth",
    "blurb": "Prepare for data engineering system design interviews: requirements, ingestion, storage, modeling, orchestration, quality and cost trade-offs with a say-as-is structure. Preparation only, never live answers.",
    "skillUrl": "https://stackpile.dev/skills/de-system-design-interview/"
  },
  {
    "guidePath": "/articles/dbt-column-lineage-browser-select-star-limits/",
    "skill": "dbt-lineage-impact",
    "title": "dbt Lineage Impact",
    "category": "dbt Quality, Lineage & CI",
    "blurb": "Use when assessing blast radius of a dbt model, column, source, or macro change: downstream models, exposures, tests, and owners affected before merging or deprecating.",
    "skillUrl": "https://stackpile.dev/skills/dbt-lineage-impact/"
  },
  {
    "guidePath": "/articles/dbt-incremental-models-late-arriving-data-snowflake/",
    "skill": "dbt-incremental-models",
    "title": "dbt Incremental Models",
    "category": "dbt Modelling",
    "blurb": "Use when converting a dbt model to incremental, choosing merge/delete+insert/append strategy, unique_key, late-arriving data handling, or fixing duplicate incremental rows.",
    "skillUrl": "https://stackpile.dev/skills/dbt-incremental-models/"
  },
  {
    "guidePath": "/articles/dbt-snapshots-scd-type-2-snowflake-pitfalls/",
    "skill": "dbt-snapshots-scd2",
    "title": "dbt Snapshots SCD2",
    "category": "dbt Modelling",
    "blurb": "Use when creating dbt snapshots for SCD Type 2 history: timestamp vs check strategy, unique_key, hard deletes, invalidate_hard_deletes, or querying current/historical rows.",
    "skillUrl": "https://stackpile.dev/skills/dbt-snapshots-scd2/"
  },
  {
    "guidePath": "/articles/dbt-tests-pass-bad-data/",
    "skill": "dbt-tests-and-contracts",
    "title": "dbt Tests And Contracts",
    "category": "dbt Quality, Lineage & CI",
    "blurb": "Use when adding dbt generic/singular tests, model contracts, accepted values, relationships, freshness checks, or deciding which columns deserve enforced data contracts.",
    "skillUrl": "https://stackpile.dev/skills/dbt-tests-and-contracts/"
  },
  {
    "guidePath": "/articles/debezium-cdc-postgres-to-snowflake-kafka-connect/",
    "skill": "debezium-cdc-setup",
    "title": "Debezium CDC Setup",
    "category": "Snowflake Ingestion, CDC & Recovery",
    "blurb": "Use when setting up or reviewing Debezium CDC from a relational database to Kafka - connector config, snapshot modes, WAL/binlog prerequisites, topic naming, tombstones, schema history, and exactly the failure modes that silently lose changes.",
    "skillUrl": "https://stackpile.dev/skills/debezium-cdc-setup/"
  },
  {
    "guidePath": "/articles/dynamic-tables-vs-dbt-incremental-vs-streams-tasks-snowflake/",
    "skill": "snowflake-streams-tasks-cdc",
    "title": "Snowflake Streams Tasks CDC",
    "category": "Snowflake Ingestion, CDC & Recovery",
    "blurb": "Build Snowflake CDC with Streams and Tasks: change capture, scheduling, DAGs, staleness.",
    "skillUrl": "https://stackpile.dev/skills/snowflake-streams-tasks-cdc/"
  },
  {
    "guidePath": "/articles/etl-vs-elt-vs-reverse-etl-framework/",
    "skill": "etl-to-elt-modernization",
    "title": "ETL To ELT Modernization",
    "category": "Data Quality, Migration & Parity",
    "blurb": "Modernize legacy ETL to ELT: inventory jobs, land raw data first, rebuild transforms in SQL/dbt, and prove parity before retiring Informatica, Talend or SSIS flows.",
    "skillUrl": "https://stackpile.dev/skills/etl-to-elt-modernization/"
  },
  {
    "guidePath": "/articles/india-data-engineer-resume-portfolio-proof/",
    "skill": "de-resume-project-story",
    "title": "DE Resume Project Story",
    "category": "Career, GenAI & Site Growth",
    "blurb": "Turn data engineering projects into honest resume bullets and interview stories: scope, architecture, your contribution, measured impact and trade-offs.",
    "skillUrl": "https://stackpile.dev/skills/de-resume-project-story/"
  },
  {
    "guidePath": "/articles/kafka-schema-registry-avro-schema-evolution-compatibility/",
    "skill": "schema-registry-avro-evolution",
    "title": "Schema Registry Avro Evolution",
    "category": "Streaming & AI Pipelines",
    "blurb": "Use when evolving Avro schemas in a schema registry - compatibility modes (backward/forward/full), adding/removing/renaming fields, defaults, enums, type changes, subject naming, and consumer/producer rollout order without breaking deserialization.",
    "skillUrl": "https://stackpile.dev/skills/schema-registry-avro-evolution/"
  },
  {
    "guidePath": "/articles/reconciliation-checks-snowflake-control-totals-tie-outs/",
    "skill": "reconciliation-source-target",
    "title": "Reconciliation Source Target",
    "category": "Data Quality, Migration & Parity",
    "blurb": "Reconcile source and target counts, sums, and hashes to prove a load or migration is complete and correct.",
    "skillUrl": "https://stackpile.dev/skills/reconciliation-source-target/"
  },
  {
    "guidePath": "/articles/snowflake-cortex-ai-complete-guide-2026/",
    "skill": "snowflake-cortex-ai-pipeline",
    "title": "Snowflake Cortex AI Pipeline",
    "category": "Streaming & AI Pipelines",
    "blurb": "Build governed Snowflake Cortex AI pipelines: LLM functions, embeddings, search, cost control.",
    "skillUrl": "https://stackpile.dev/skills/snowflake-cortex-ai-pipeline/"
  },
  {
    "guidePath": "/articles/snowflake-cost-optimization-techniques-2026/",
    "skill": "snowflake-cost-audit",
    "title": "Snowflake Cost Audit",
    "category": "Snowflake Cost & Performance",
    "blurb": "Audit Snowflake spend by warehouse, user, query and service.",
    "skillUrl": "https://stackpile.dev/skills/snowflake-cost-audit/"
  },
  {
    "guidePath": "/articles/snowflake-pii-masking-row-access-policies-design/",
    "skill": "pii-masking-governance",
    "title": "PII Masking Governance",
    "category": "Security, Governance & Privacy",
    "blurb": "Classify PII, apply masking/tokenization and access controls, and govern retention and erasure in analytics warehouses.",
    "skillUrl": "https://stackpile.dev/skills/pii-masking-governance/"
  },
  {
    "guidePath": "/articles/snowflake-query-profile-spilling-exploding-joins/",
    "skill": "snowflake-query-optimization",
    "title": "Snowflake Query Optimization",
    "category": "Snowflake Cost & Performance",
    "blurb": "Speed up and cheapen a slow Snowflake query using Query Profile, pruning and spill signals.",
    "skillUrl": "https://stackpile.dev/skills/snowflake-query-optimization/"
  },
  {
    "guidePath": "/articles/snowflake-rbac-least-privilege-small-data-team-audit/",
    "skill": "snowflake-rbac-least-privilege",
    "title": "Snowflake RBAC Least Privilege",
    "category": "Security, Governance & Privacy",
    "blurb": "Design and audit Snowflake RBAC with least privilege: roles, grants, future grants, masking.",
    "skillUrl": "https://stackpile.dev/skills/snowflake-rbac-least-privilege/"
  },
  {
    "guidePath": "/articles/snowflake-true-cost-per-dbt-model/",
    "skill": "de-cost-benchmark-report",
    "title": "DE Cost Benchmark Report",
    "category": "Snowflake Cost & Performance",
    "blurb": "Produce an honest data platform cost benchmark: all-in cost per pipeline, model, table and dashboard across warehouses, with reproducible method.",
    "skillUrl": "https://stackpile.dev/skills/de-cost-benchmark-report/"
  },
  {
    "guidePath": "/articles/snowflake-warehouse-sizing-multi-cluster-concurrency/",
    "skill": "snowflake-warehouse-sizing",
    "title": "Snowflake Warehouse Sizing",
    "category": "Snowflake Cost & Performance",
    "blurb": "Right-size a Snowflake warehouse and set auto-suspend, multi-cluster and monitors.",
    "skillUrl": "https://stackpile.dev/skills/snowflake-warehouse-sizing/"
  },
  {
    "guidePath": "/articles/sodacl-data-quality-checks-snowflake-dbt/",
    "skill": "data-quality-sodacl",
    "title": "Data Quality SodaCL",
    "category": "Data Quality, Migration & Parity",
    "blurb": "Write SodaCL checks for freshness, completeness, validity, and referential integrity that fail loudly and route to owners.",
    "skillUrl": "https://stackpile.dev/skills/data-quality-sodacl/"
  },
  {
    "guidePath": "/articles/spark-structured-streaming-watermarks-late-data-state/",
    "skill": "streaming-watermarks-state",
    "title": "Streaming Watermarks State",
    "category": "Streaming & AI Pipelines",
    "blurb": "Use when designing or debugging streaming aggregation/state - event time vs processing time, watermark delay, allowed lateness, window types, state TTL/size, exactly-once claims, and late-data handling in Spark Structured Streaming, Flink, or Kafka Streams.",
    "skillUrl": "https://stackpile.dev/skills/streaming-watermarks-state/"
  },
  {
    "guidePath": "/articles/star-schema-vs-snowflake-schema-comparison/",
    "skill": "data-modeling-star-schema",
    "title": "Data Modeling Star Schema",
    "category": "SQL & Dimensional Modelling",
    "blurb": "Design star schemas with explicit grain, conformed dimensions, and additive measures.",
    "skillUrl": "https://stackpile.dev/skills/data-modeling-star-schema/"
  },
  {
    "guidePath": "/cheatsheets/dbt-macros/",
    "skill": "dbt-macros-jinja",
    "title": "dbt Macros Jinja",
    "category": "dbt Modelling",
    "blurb": "Use when writing or refactoring dbt macros and Jinja: reusable SQL fragments, adapter dispatch, vars, generate_schema_name, or fixing macro compile errors.",
    "skillUrl": "https://stackpile.dev/skills/dbt-macros-jinja/"
  },
  {
    "guidePath": "/cheatsheets/sql-interview-questions/",
    "skill": "de-sql-interview-drill",
    "title": "DE SQL Interview Drill",
    "category": "Career, GenAI & Site Growth",
    "blurb": "Drill data engineering SQL interviews: joins, window functions, dedupe, SCD2, gaps-and-islands and aggregation with explain-your-reasoning practice. Preparation only, never live interview answers.",
    "skillUrl": "https://stackpile.dev/skills/de-sql-interview-drill/"
  },
  {
    "guidePath": "/compare/airflow-sensor-poke-vs-reschedule-vs-deferrable/",
    "skill": "airflow-sensors-dependencies",
    "title": "Airflow Sensors Dependencies",
    "category": "Airflow Design & Scheduling",
    "blurb": "Wait for files, partitions, and upstream DAGs without burning worker slots: poke vs reschedule vs deferrable sensors, ExternalTaskSensor pitfalls, and dataset scheduling.",
    "skillUrl": "https://stackpile.dev/skills/airflow-sensors-dependencies/"
  },
  {
    "guidePath": "/how-to/how-to-configure-source-freshness-in-dbt/",
    "skill": "dbt-sources-freshness",
    "title": "dbt Sources Freshness",
    "category": "dbt Quality, Lineage & CI",
    "blurb": "Use when declaring dbt sources, setting freshness warn/error thresholds, loaded_at_field, source tests, or diagnosing stale-source and freshness check failures.",
    "skillUrl": "https://stackpile.dev/skills/dbt-sources-freshness/"
  },
  {
    "guidePath": "/how-to/how-to-diagnose-consumer-lag-in-kafka/",
    "skill": "kafka-consumer-lag-triage",
    "title": "Kafka Consumer Lag Triage",
    "category": "Streaming & AI Pipelines",
    "blurb": "Use when a Kafka consumer group is lagging, falling behind, rebalancing repeatedly, or processing slower than producers, and you need to separate throughput, skew, rebalance, poison-message, and downstream causes with evidence.",
    "skillUrl": "https://stackpile.dev/skills/kafka-consumer-lag-triage/"
  },
  {
    "guidePath": "/how-to/how-to-implement-slim-ci-with-state-selection-in-dbt/",
    "skill": "dbt-slim-ci",
    "title": "dbt Slim CI",
    "category": "dbt Quality, Lineage & CI",
    "blurb": "Use when setting up or fixing dbt Slim CI: state:modified selection, defer to production, CI schema isolation, artifacts storage, or slow/full-refresh pull request builds.",
    "skillUrl": "https://stackpile.dev/skills/dbt-slim-ci/"
  },
  {
    "guidePath": "/how-to/how-to-restore-data-with-time-travel-in-snowflake/",
    "skill": "snowflake-time-travel-recovery",
    "title": "Snowflake Time Travel Recovery",
    "category": "Snowflake Ingestion, CDC & Recovery",
    "blurb": "Recover Snowflake data with Time Travel, UNDROP and cloning after bad loads or deletes.",
    "skillUrl": "https://stackpile.dev/skills/snowflake-time-travel-recovery/"
  },
  {
    "guidePath": "/how-to/how-to-scd-type-2-in-snowflake/",
    "skill": "scd2-dimensional-modeling",
    "title": "SCD2 Dimensional Modeling",
    "category": "SQL & Dimensional Modelling",
    "blurb": "Design and implement Slowly Changing Dimension Type 2 history with effective dating, surrogate keys, and idempotent merges.",
    "skillUrl": "https://stackpile.dev/skills/scd2-dimensional-modeling/"
  },
  {
    "guidePath": "/how-to/how-to-template-dates-logical-date-data-interval-in-airflow/",
    "skill": "airflow-scheduling-data-intervals",
    "title": "Airflow Scheduling Data Intervals",
    "category": "Airflow Design & Scheduling",
    "blurb": "Get Airflow schedules right: cron vs timetable, data intervals, logical date, catchup, timezones, and DST.",
    "skillUrl": "https://stackpile.dev/skills/airflow-scheduling-data-intervals/"
  },
  {
    "guidePath": "/reference/airflow-connections-cli-reference/",
    "skill": "airflow-connections-hygiene",
    "title": "Airflow Connections Hygiene",
    "category": "Security, Governance & Privacy",
    "blurb": "Manage Airflow connections, variables, and secrets safely: secret backends, environment-based connections, least-privilege roles, and rotation.",
    "skillUrl": "https://stackpile.dev/skills/airflow-connections-hygiene/"
  },
  {
    "guidePath": "/reference/snowflake-account-usage-views-reference/",
    "skill": "snowflake-account-usage-report",
    "title": "Snowflake Account Usage Report",
    "category": "Snowflake Cost & Performance",
    "blurb": "Build recurring Snowflake ACCOUNT_USAGE reports: credits, queries, storage, users, monitors.",
    "skillUrl": "https://stackpile.dev/skills/snowflake-account-usage-report/"
  },
  {
    "guidePath": "/reference/snowflake-copy-into-command-reference/",
    "skill": "snowflake-copy-into-ingestion",
    "title": "Snowflake Copy Into Ingestion",
    "category": "Snowflake Ingestion, CDC & Recovery",
    "blurb": "Load files into Snowflake with COPY INTO safely: stages, file formats, errors, idempotency.",
    "skillUrl": "https://stackpile.dev/skills/snowflake-copy-into-ingestion/"
  },
  {
    "guidePath": "/reference/snowflake-merge-command-reference/",
    "skill": "snowflake-merge-upsert",
    "title": "Snowflake Merge Upsert",
    "category": "Snowflake Ingestion, CDC & Recovery",
    "blurb": "Write correct Snowflake MERGE upserts and SCD handling without duplicates.",
    "skillUrl": "https://stackpile.dev/skills/snowflake-merge-upsert/"
  }
];

const BY_GUIDE_PATH = new Map(SKILL_GUIDE_CARDS.map((c) => [c.guidePath, c]));

/** Card for a site pathname (trailing slash optional), or null. */
export function skillCardForPath(pathname) {
  if (!pathname) return null;
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return BY_GUIDE_PATH.get(path) || null;
}

export const SKILL_CARD_EYEBROW = 'Run this with your agent';
export const SKILL_CARD_CTA = 'Get the free skill on Stackpile';
export const SKILL_CARD_NOTE =
  'Free, MIT-licensed Agent Skill (SKILL.md) for Claude Code, Codex, Cursor and other agents that read SKILL.md — run this guide\'s workflow on your own pipeline.';

// SSG mirror styling (cream/rust, matching the React card's Tailwind
// paper/ink/rust tokens). Injected once, only on matched pages, by the
// writeFileSync injector in scripts/generateStaticPagesIncremental.js.
// In-flow block: never sticky/floating, never covers prose; CTA tap
// target is 48px tall; box-sizing + max-width keep 390px overflow-free.
export const SKILL_CARD_CSS = `
.deh-skill-card{box-sizing:border-box;max-width:784px;margin:2.5rem auto 0;border:1px solid #D8D1C4;border-left:4px solid #B4441F;border-radius:12px;background:#FBF8F1;padding:1.25rem;color:#1B1A17;font-family:inherit}
.deh-skill-card *{box-sizing:border-box}
.deh-skill-card-kicker{margin:0;font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#B4441F}
.deh-skill-card-title{margin:.45rem 0 0;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.25;font-weight:600;color:#1B1A17}
.deh-skill-card-slug{display:inline-block;margin-top:.5rem;padding:.15rem .5rem;border:1px solid #D8D1C4;border-radius:999px;background:#F4F0E8;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:#5E584F;overflow-wrap:anywhere}
.deh-skill-card-blurb{margin:.7rem 0 0;font-size:15px;line-height:1.6;color:#3D382F;overflow-wrap:anywhere}
.deh-skill-card-note{margin:.5rem 0 0;font-size:13.5px;line-height:1.55;color:#5E584F}
.deh-skill-card-cta{display:inline-flex;align-items:center;justify-content:center;min-height:48px;margin-top:1rem;padding:.7rem 1.15rem;border-radius:8px;background:#B4441F;color:#FFF9F0;font-size:15px;font-weight:700;text-decoration:none}
.deh-skill-card-cta:hover{background:#9C3A1A}
.deh-skill-card-cta:focus-visible{outline:2px solid #9C3A1A;outline-offset:2px}
@media (max-width:640px){.deh-skill-card{margin-left:0;margin-right:0;padding:1.1rem}.deh-skill-card-cta{display:flex;width:100%}}
`.trim();

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Static HTML twin of <SkillGuideCard/> for the SSG/prerender pass. */
export function renderSkillCardHtml(card) {
  if (!card) return '';
  return `<aside class="deh-skill-card" data-deh-skill-card="${esc(card.skill)}" aria-label="${SKILL_CARD_EYEBROW}: ${esc(card.title)}">`
    + `<p class="deh-skill-card-kicker">${SKILL_CARD_EYEBROW}</p>`
    + `<p class="deh-skill-card-title">${esc(card.title)}</p>`
    + `<span class="deh-skill-card-slug">${esc(card.skill)}</span>`
    + `<p class="deh-skill-card-blurb">${esc(card.blurb)}</p>`
    + `<p class="deh-skill-card-note">${esc(SKILL_CARD_NOTE)}</p>`
    + `<a class="deh-skill-card-cta" href="${esc(card.skillUrl)}" rel="noopener">${SKILL_CARD_CTA} \u2192</a>`
    + `</aside>`;
}
