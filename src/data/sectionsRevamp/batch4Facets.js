// src/data/sectionsRevamp/batch4Facets.js
// Facet metadata for Filter Rail batch4, generated from the data-tagging
// proposal layer (sections-revamp/data-tagging, 20 Dec 2026). Regenerate
// rather than hand-editing values; keep the honesty notes below.
//
// Weekly: Issue #1 items backfilled by hand. EVERY new issue must add an
// entry here at publish time (items[] platform/topic/action) or facet
// filters will hide it — search/sort still find it. Top action is the
// issue's own "what I would do" line, not a generated summary.
// Practice: goal splits certification vs skill drill (skill tracks carry
// placeholder exam fields in source metadata; never show them as exams).
// level is the proposed level (skill tracks Beginner/Intermediate).
// Roadmaps: level/time/outcome are editorial PROPOSALS from the tagging
// pass and need owner confirmation before they are presented as fact;
// intros and skill notes stay null (owner voice) and are not invented here.

export const WEEKLY_ISSUES = {
  "data-stack-weekly-1-airflow-snowflake-dbt": {
    "issueNumber": 1,
    "topAction": "Upgrade Airflow to 3.4.1 after checking connection-test API usage",
    "items": [
      {
        "heading": "Airflow 3.4.1: nine security fixes, one breaking change",
        "platform": "airflow",
        "topic": "governance-security",
        "action": "act-now"
      },
      {
        "heading": "Snowflake data quality dashboard opens to Enterprise accounts",
        "platform": "snowflake",
        "topic": "data-quality",
        "action": "evaluate"
      },
      {
        "heading": "dbt December release: Information Schema by default, Wizard models, Cost Insights alerts",
        "platform": "dbt",
        "topic": "releases-pricing",
        "action": "evaluate"
      },
      {
        "heading": "Snowflake semantic views: composable and caller's-rights (preview)",
        "platform": "snowflake",
        "topic": "semantic-ai",
        "action": "evaluate"
      },
      {
        "heading": "BigQuery unifies pipelines; fluid scaling for bursty AI workloads",
        "platform": "bigquery",
        "topic": "pipelines",
        "action": "watch"
      },
      {
        "heading": "dbt lint",
        "platform": "dbt",
        "topic": "releases-pricing",
        "action": "watch"
      },
      {
        "heading": "Dynamic Tables SCD2 refresh",
        "platform": "snowflake",
        "topic": "pipelines",
        "action": "watch"
      },
      {
        "heading": "Databricks Genie One",
        "platform": "databricks",
        "topic": "semantic-ai",
        "action": "watch"
      }
    ]
  },
  "data-stack-weekly-2-inventory-is-not-authority": {
    "issueNumber": 2,
    "topAction": "Reconcile every batch: input equals promoted plus quarantined plus deduped, or it does not promote",
    "items": [
      {
        "heading": "Inventory is not authority: discovery lag is a data problem",
        "platform": "data-platform",
        "topic": "pipelines",
        "action": "evaluate"
      },
      {
        "heading": "Concepts as production decisions, not definitions",
        "platform": "data-platform",
        "topic": "governance-security",
        "action": "evaluate"
      },
      {
        "heading": "Data quality splits in two: memory, judgement, and quarantine",
        "platform": "snowflake",
        "topic": "data-quality",
        "action": "act-now"
      },
      {
        "heading": "Orchestration granularity: when one task per model earns its overhead",
        "platform": "airflow",
        "topic": "pipelines",
        "action": "evaluate"
      },
      {
        "heading": "Batch scoring is a table contract before it is a model",
        "platform": "snowflake",
        "topic": "semantic-ai",
        "action": "evaluate"
      },
      {
        "heading": "Cost and career: price the Gold table, and say what you own",
        "platform": "snowflake",
        "topic": "releases-pricing",
        "action": "evaluate"
      }
    ]
  }
};

export const PRACTICE_TRACK_FACETS = {
  "airflow-fundamentals": {
    "goal": "skill-drill",
    "provider": "Apache Airflow",
    "level": "Beginner",
    "timeBucket": "30-60",
    "durationMinutes": 45,
    "topics": [
      "DAGs and scheduling",
      "Executors and sensors",
      "XCom and data",
      "Idempotency"
    ]
  },
  "aws-de-associate": {
    "goal": "certification",
    "provider": "AWS",
    "level": "Associate",
    "timeBucket": "full-mock",
    "durationMinutes": 130,
    "topics": [
      "Data Ingestion & Transformation",
      "Data Store Management",
      "Data Operations & Support",
      "Data Security & Governance"
    ]
  },
  "databricks-de": {
    "goal": "certification",
    "provider": "Databricks",
    "level": "Associate",
    "timeBucket": "full-mock",
    "durationMinutes": 90,
    "topics": [
      "Databricks Lakehouse Platform",
      "Delta Lake",
      "ELT with Spark & PySpark",
      "Structured Streaming & DLT",
      "Production Pipelines",
      "Data Governance & Security"
    ]
  },
  "dbt-analytics-engineer": {
    "goal": "certification",
    "provider": "dbt Labs",
    "level": "Associate",
    "timeBucket": "full-mock",
    "durationMinutes": 120,
    "topics": [
      "Models and materializations",
      "Governance",
      "Debugging",
      "Pipelines and CI",
      "Tests"
    ]
  },
  "dimensional-modeling": {
    "goal": "skill-drill",
    "provider": "Kimball",
    "level": "Intermediate",
    "timeBucket": "30-60",
    "durationMinutes": 40,
    "topics": [
      "Facts and grain",
      "Slowly changing dimensions",
      "Keys and bridges",
      "Semi-additive measures"
    ]
  },
  "fabric-de": {
    "goal": "certification",
    "provider": "Microsoft",
    "level": "Associate",
    "timeBucket": "full-mock",
    "durationMinutes": 100,
    "topics": [
      "Implement and manage",
      "Ingest and transform",
      "Monitor and optimize"
    ]
  },
  "gcp-pde": {
    "goal": "certification",
    "provider": "Google Cloud",
    "level": "Professional",
    "timeBucket": "full-mock",
    "durationMinutes": 120,
    "topics": [
      "Designing data processing systems",
      "Ingesting and processing",
      "Storing the data",
      "Preparing and using data",
      "Maintaining and automating"
    ]
  },
  "kafka-fundamentals": {
    "goal": "skill-drill",
    "provider": "Apache Kafka",
    "level": "Beginner",
    "timeBucket": "30-60",
    "durationMinutes": 45,
    "topics": [
      "Partitions and groups",
      "Delivery and retention",
      "Sinks",
      "Operations"
    ]
  },
  "pyspark-de": {
    "goal": "skill-drill",
    "provider": "Apache Spark",
    "level": "Intermediate",
    "timeBucket": "30-60",
    "durationMinutes": 45,
    "topics": [
      "Driver and executors",
      "Shuffles and joins",
      "Skew and memory",
      "Streaming"
    ]
  },
  "python-de": {
    "goal": "skill-drill",
    "provider": "Python",
    "level": "Beginner",
    "timeBucket": "30-60",
    "durationMinutes": 40,
    "topics": [
      "Memory and dataframes",
      "Production scripts",
      "Quality checks",
      "Testing"
    ]
  },
  "snowpro-core": {
    "goal": "certification",
    "provider": "Snowflake",
    "level": "Foundational",
    "timeBucket": "full-mock",
    "durationMinutes": 115,
    "topics": [
      "Architecture & Data Cloud",
      "Virtual Warehouses & Performance",
      "Data Loading & Unloading",
      "Security & Access Control",
      "Data Protection & Sharing",
      "Data Transformations"
    ]
  },
  "snowpro-genai": {
    "goal": "certification",
    "provider": "Snowflake",
    "level": "Specialty",
    "timeBucket": "full-mock",
    "durationMinutes": 115,
    "topics": [
      "Cortex AI Functions",
      "Cortex Search & Vector Embeddings",
      "Cortex Analyst & Semantic Views",
      "RAG Pipelines",
      "Fine-Tuning & Model Ops",
      "AI Security & Governance"
    ]
  },
  "sql-de": {
    "goal": "skill-drill",
    "provider": "SQL",
    "level": "Beginner",
    "timeBucket": "30-60",
    "durationMinutes": 45,
    "topics": [
      "Grain and joins",
      "Windows",
      "Anti-joins and nulls",
      "Plans and pruning"
    ]
  },
  "behavioural-situational": {
    "goal": "skill-drill",
    "provider": "DataEngineer Hub",
    "level": "Intermediate",
    "timeBucket": "30-60",
    "durationMinutes": 30,
    "topics": [
      "Ownership & incidents",
      "Conflict & stakeholders",
      "Judgement & prioritisation",
      "Growth & motivation"
    ]
  },
  "system-design-decisions": {
    "goal": "skill-drill",
    "provider": "DataEngineer Hub",
    "level": "Advanced",
    "timeBucket": "30-60",
    "durationMinutes": 40,
    "topics": [
      "Design prompts",
      "Trade-offs",
      "Estimation",
      "Failure modes"
    ]
  }
};

export const ROADMAP_FACETS = {
  "analytics-engineer": {
    "level": "starting-out",
    "time": "a-few-months",
    "outcome": "Ready for analytics-engineer roles: SQL, modeling, dbt"
  },
  "data-engineer": {
    "level": "working-de-levelling-up",
    "time": "a-few-months",
    "outcome": "Ready for SnowPro Core + data-engineer interview loop"
  },
  "data-platform-engineer": {
    "level": "senior-platform",
    "time": "ongoing",
    "outcome": "Ready for platform roles: orchestration, lakehouse, governance"
  }
};
