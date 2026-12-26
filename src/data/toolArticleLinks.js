// Tool <-> article deep-link registry (19 Dec 2026) — single source of truth.
//
// For every tool: the Articles it should surface first (Read next —
// Articles, ahead of sibling tools) and its curated prefilled examples.
// Article pages read the same map in reverse ("Try it in the tool").
//
// Example `state` keys are the page's own state keys (see
// useToolExample wiring in each page). Values are type templates for
// sanitising ?in= payloads too — keep them representative.
// Article titles are copied from src/data/pseo/articles.json and
// checked by scripts/verifyToolDeepLinks.js; do not hand-edit titles.
//
// Param scheme: see src/lib/tools/deepLink.js.
import { buildToolDeepLink } from '../lib/tools/deepLink.js';

export const TOOL_ARTICLE_LINKS = {
  "snowflake-cost-calculator": {
    "articles": [
      {
        "slug": "snowflake-cost-optimization-techniques-2026",
        "title": "Snowflake Cost Optimization: 12 Proven Techniques to Cut Your Bill by 40% in 2026"
      },
      {
        "slug": "snowflake-true-cost-per-dbt-model",
        "title": "The True Cost of a Snowflake Model: Idle Time, Storage and Cloud Services"
      },
      {
        "slug": "snowflake-cortex-ai-hidden-token-costs",
        "title": "Snowflake Cortex AI Hidden Token Costs: Where They Hide and How to Monitor Them"
      }
    ],
    "examples": [
      {
        "id": "medium-etl",
        "label": "Medium warehouse, business-hours ETL",
        "blurb": "The worked example from the cost guide: a Medium warehouse running 8 hrs/day, 22 days a month.",
        "state": {
          "inputs": {
            "sizeId": "m",
            "hoursPerDay": 8,
            "daysPerMonth": 22
          }
        }
      },
      {
        "id": "cortex-on",
        "label": "Same warehouse with Cortex AI on",
        "blurb": "See what Cortex token spend adds on top of compute.",
        "state": {
          "inputs": {
            "sizeId": "m",
            "hoursPerDay": 8,
            "daysPerMonth": 22,
            "enableCortex": true,
            "cortexTokensPerMonth": 50
          }
        }
      }
    ]
  },
  "snowflake-credit-cost": {
    "articles": [
      {
        "slug": "snowflake-cost-optimization-techniques-2026",
        "title": "Snowflake Cost Optimization: 12 Proven Techniques to Cut Your Bill by 40% in 2026"
      },
      {
        "slug": "snowflake-cortex-cost-comparison",
        "title": "Snowflake Cortex Cost 2026: The Definitive Expert\u2019s Guide"
      }
    ],
    "examples": [
      {
        "id": "thousand-credits",
        "label": "1,000 credits on Enterprise",
        "blurb": "Convert a round 1,000 credits at Enterprise rates.",
        "state": {
          "credits": 1000,
          "editionId": "enterprise"
        }
      }
    ]
  },
  "snowflake-query-cost-estimator": {
    "articles": [
      {
        "slug": "snowflake-query-optimization-guide-2026",
        "title": "Snowflake Query Optimization: What Actually Works in 2026"
      },
      {
        "slug": "snowflake-query-profile-spilling-exploding-joins",
        "title": "Reading a Snowflake Query Profile: Spilling, Exploding Joins and Pruning Failures"
      },
      {
        "slug": "snowflake-true-cost-per-dbt-model",
        "title": "The True Cost of a Snowflake Model: Idle Time, Storage and Cloud Services"
      }
    ],
    "examples": [
      {
        "id": "dashboard-query",
        "label": "50 GB dashboard query, 100\u00d7/day",
        "blurb": "A Medium warehouse scanning 50 GB, run 100 times a day from cold.",
        "state": {
          "bytesGB": 50,
          "sizeId": "m",
          "queriesPerDay": 100,
          "daysPerMonth": 22,
          "resumeFromCold": true
        }
      },
      {
        "id": "spilling-join",
        "label": "2 TB spilling join",
        "blurb": "What one exploding join costs when it scans 2 TB.",
        "state": {
          "bytesGB": 2000,
          "sizeId": "l",
          "queriesPerDay": 4,
          "daysPerMonth": 22,
          "resumeFromCold": false
        }
      }
    ]
  },
  "snowflake-warehouse-sizing": {
    "articles": [
      {
        "slug": "snowflake-query-optimization-guide-2026",
        "title": "Snowflake Query Optimization: What Actually Works in 2026"
      },
      {
        "slug": "snowflake-cost-optimization-techniques-2026",
        "title": "Snowflake Cost Optimization: 12 Proven Techniques to Cut Your Bill by 40% in 2026"
      },
      {
        "slug": "how-snowflake-stores-data-internally",
        "title": "How Snowflake Stores Data Internally: Micro-Partitions, FDN & Pruning"
      }
    ],
    "examples": [
      {
        "id": "bi-dashboard",
        "label": "BI dashboard, 25 concurrent users",
        "blurb": "Size a warehouse for a 500 GB dashboard workload.",
        "state": {
          "workload": "dashboard",
          "dataGB": 500,
          "concurrency": 25,
          "hoursPerDay": 10
        }
      }
    ]
  },
  "databricks-cost-calculator": {
    "articles": [
      {
        "slug": "databricks-unity-catalog-iceberg-2026",
        "title": "Does Unity Catalog Support Iceberg Tables? 2026 Guide"
      },
      {
        "slug": "delta-lake-vs-iceberg",
        "title": "Delta Lake vs Iceberg: Is Migrating Worth It?"
      },
      {
        "slug": "build-data-lakehouse-on-azure",
        "title": "Azure Data Lakehouse: ADLS Gen2 and Databricks Build Guide"
      }
    ],
    "examples": [
      {
        "id": "jobs-cluster",
        "label": "Jobs cluster, 6 nodes \u00d7 8 hrs",
        "blurb": "Price a nightly Jobs workload with VM cost shown separately.",
        "state": {
          "clusterSize": 6,
          "hoursPerDay": 8,
          "daysPerMonth": 22
        }
      }
    ]
  },
  "dbt-cloud-cost-calculator": {
    "articles": [
      {
        "slug": "dbt-state-skip-unchanged-models",
        "title": "dbt State Explained: state:modified, defer and CI Setup"
      },
      {
        "slug": "optimizing-dbt-models-modern-warehouses",
        "title": "Optimizing dbt Models for Modern Warehouses: An Author & Reviewer\u2019s Guide"
      },
      {
        "slug": "dbt-unit-testing-snowflake-credit-cost",
        "title": "The Dark Side of dbt Unit Testing in Snowflake: Managing Credit Burn on Large Test Suites"
      }
    ],
    "examples": [
      {
        "id": "team-of-eight",
        "label": "Team plan, 8 seats",
        "blurb": "Seat + build cost for an 8-person dbt team.",
        "state": {
          "planId": "team",
          "seats": 8,
          "buildsPerMonth": 4000
        }
      }
    ]
  },
  "sql-formatter": {
    "articles": [
      {
        "slug": "why-senior-engineers-write-sql-differently",
        "title": "Why Senior Data Engineers Write SQL Differently (With Examples)"
      },
      {
        "slug": "snowflake-sql-tutorial-2025-complete-guide",
        "title": "Snowflake SQL Tutorial: Master MERGE ALL BY NAME in 2025"
      },
      {
        "slug": "sql-patterns-that-show-up-in-interviews",
        "title": "SQL Patterns That Actually Show Up in Interviews (All 10, With Code)"
      }
    ],
    "examples": [
      {
        "id": "messy-merge",
        "label": "Messy one-line MERGE",
        "blurb": "Format the kind of one-liner that fails code review.",
        "state": {
          "input": "merge into dim_customer t using stg_customer s on t.customer_id=s.customer_id when matched then update set t.name=s.name,t.updated_at=s.updated_at when not matched then insert (customer_id,name,updated_at) values (s.customer_id,s.name,s.updated_at);",
          "keywordCase": "upper",
          "indent": "2"
        }
      }
    ]
  },
  "cron-expression-builder": {
    "articles": [
      {
        "slug": "snowflake-streams-tasks-pipeline-guide",
        "title": "Snowflake Streams & Tasks: SCD2 Pipeline Guide"
      },
      {
        "slug": "why-i-stopped-using-snowflake-tasks-orchestration",
        "title": "Why I Stopped Using Snowflake Tasks for Orchestration"
      },
      {
        "slug": "snowflake-dbt-projects-airflow-orchestration",
        "title": "Orchestrating Snowflake dbt Projects with Airflow: An End-to-End Pipeline"
      }
    ],
    "examples": [
      {
        "id": "weekday-2am",
        "label": "Weekdays at 02:00",
        "blurb": "The classic nightly-load schedule, with next runs previewed.",
        "state": {
          "expr": "0 2 * * 1-5"
        }
      },
      {
        "id": "every-15",
        "label": "Every 15 minutes",
        "blurb": "Micro-batch cadence for near-real-time loads.",
        "state": {
          "expr": "*/15 * * * *"
        }
      }
    ]
  },
  "json-to-sql-ddl": {
    "articles": [
      {
        "slug": "data-pipelines-python",
        "title": "Mastering Python Data Pipelines: Extract from APIs & Databases, Load to S3 & Snowflake"
      },
      {
        "slug": "querying-data-in-snowflake",
        "title": "Querying data in snowflake: A Guide to JSON and Time Travel"
      },
      {
        "slug": "snowflake-openflow-ai-data-ingestion-guide",
        "title": "Snowflake OpenFlow vs Fivetran: Ingestion Compared"
      }
    ],
    "examples": [
      {
        "id": "orders-api",
        "label": "Orders API payload \u2192 DDL",
        "blurb": "Infer a CREATE TABLE from a nested orders payload.",
        "state": {
          "input": "{\"order_id\": 1042, \"customer\": {\"id\": 7, \"tier\": \"gold\"}, \"total\": 129.99, \"placed_at\": \"2026-12-19T10:30:00Z\", \"items\": [{\"sku\": \"A-1\", \"qty\": 2}]}",
          "tableName": "raw_orders",
          "dialect": "snowflake"
        }
      }
    ]
  },
  "csv-to-sql": {
    "articles": [
      {
        "slug": "load-data-into-snowflake",
        "title": "How to Load Data into Snowflake: Guide to Warehouse, Stages and File Format"
      },
      {
        "slug": "data-pipelines-python",
        "title": "Mastering Python Data Pipelines: Extract from APIs & Databases, Load to S3 & Snowflake"
      }
    ],
    "examples": [
      {
        "id": "seed-customers",
        "label": "Seed a customers table",
        "blurb": "CREATE TABLE + INSERTs from a small CSV extract.",
        "state": {
          "input": "customer_id,name,signup_date,is_active\n1,Asha Rao,2026-01-14,true\n2,\"Menon, Vikram\",2026-02-02,true\n3,Lena Fischer,2026-03-19,false",
          "tableName": "seed_customers",
          "dialect": "snowflake",
          "mode": "both"
        }
      }
    ]
  },
  "dbt-schema-generator": {
    "articles": [
      {
        "slug": "dbt-projects-snowflake-structure",
        "title": "Structuring dbt Projects in Snowflake: The Definitive Guide"
      },
      {
        "slug": "dbt-tests-pass-bad-data",
        "title": "The Problem with dbt Tests Nobody Talks About \u2014 They Pass and You Still Ship Bad Data"
      },
      {
        "slug": "data-contracts-schema-brekage-guide",
        "title": "Someone renamed a column.Your Pipeline Died.Here\u2019s the fix"
      }
    ],
    "examples": [
      {
        "id": "stg-orders",
        "label": "stg_orders scaffold",
        "blurb": "schema.yml + staging model from a CREATE TABLE.",
        "state": {
          "input": "CREATE TABLE raw.orders (\n  order_id NUMBER(38,0) NOT NULL,\n  customer_id NUMBER(38,0),\n  status VARCHAR(32),\n  total NUMBER(12,2),\n  ordered_at TIMESTAMP_NTZ\n);",
          "modelPrefix": "stg",
          "output": "schema"
        }
      }
    ]
  },
  "unix-timestamp-converter": {
    "articles": [
      {
        "slug": "snowflake-streams-offset-how-they-work",
        "title": "The Offset Is the Contract: How Snowflake Streams Actually Work"
      },
      {
        "slug": "cdc-snapshot-to-binlog-handoff-watermark-architecture",
        "title": "Lock-Free CDC Snapshot-to-Binlog Handoff: Architecture & Python Guide"
      }
    ],
    "examples": [
      {
        "id": "watermark",
        "label": "A CDC watermark value",
        "blurb": "Decode a millisecond watermark like the ones CDC handoffs carry.",
        "state": {
          "input": "1766143800000",
          "forcedUnit": "auto"
        }
      }
    ]
  },
  "bigquery-cost-calculator": {
    "articles": [
      {
        "slug": "aws-data-pipeline-cost-optimization-strategies",
        "title": "AWS Data Pipeline Cost Optimization Strategies"
      },
      {
        "slug": "justify-data-platform-investment",
        "title": "Data Engineering ROI: How to Justify Your Data Platform Investment to the Board"
      }
    ],
    "examples": [
      {
        "id": "ten-tb",
        "label": "10 TB/month on-demand",
        "blurb": "On-demand scan + storage cost for a mid-size warehouse.",
        "state": {
          "tbScanned": 10,
          "storageGb": 5000,
          "mode": "on-demand"
        }
      }
    ]
  },
  "sql-playground": {
    "articles": [
      {
        "slug": "sql-patterns-that-show-up-in-interviews",
        "title": "SQL Patterns That Actually Show Up in Interviews (All 10, With Code)"
      },
      {
        "slug": "sql-portfolio-projects-that-get-hired",
        "title": "5 Real-World SQL Portfolio Projects That Actually Get You Hired"
      },
      {
        "slug": "why-senior-engineers-write-sql-differently",
        "title": "Why Senior Data Engineers Write SQL Differently (With Examples)"
      }
    ],
    "examples": [
      {
        "id": "dedupe-latest",
        "label": "Dedupe to latest row per customer",
        "blurb": "QUALIFY + ROW_NUMBER, runnable in the browser.",
        "state": {
          "sql": "SELECT *\nFROM orders\nQUALIFY ROW_NUMBER() OVER (\n  PARTITION BY customer_id\n  ORDER BY order_date DESC\n) = 1;"
        }
      },
      {
        "id": "running-total",
        "label": "Running total by day",
        "blurb": "Window-function running total over daily revenue.",
        "state": {
          "sql": "SELECT order_date,\n       SUM(quantity * unit_price) AS daily_revenue,\n       SUM(SUM(quantity * unit_price)) OVER (ORDER BY order_date) AS running_revenue\nFROM orders\nGROUP BY order_date\nORDER BY order_date;"
        }
      }
    ]
  },
  "json-parquet-avro-converter": {
    "articles": [
      {
        "slug": "native-tables-to-dynamic-iceberg-v3-snowflake",
        "title": "The 2026 Migration Trap: Moving from Native Tables to Dynamic Apache Iceberg v3 in Snowflake"
      },
      {
        "slug": "snowflake-managed-iceberg-tables-complete-guide-2026",
        "title": "Snowflake Managed Iceberg Tables 2026"
      }
    ],
    "examples": [
      {
        "id": "orders-json",
        "label": "Orders JSON \u2192 Parquet",
        "blurb": "Convert a small orders payload and inspect the result.",
        "state": {
          "sourceFormat": "JSON",
          "targetFormat": "Parquet",
          "jsonInput": "[{\"order_id\":1,\"customer_id\":7,\"total\":129.99},{\"order_id\":2,\"customer_id\":9,\"total\":59.5}]"
        }
      }
    ]
  },
  "cloud-data-warehouse-cost-comparison": {
    "articles": [
      {
        "slug": "justify-data-platform-investment",
        "title": "Data Engineering ROI: How to Justify Your Data Platform Investment to the Board"
      },
      {
        "slug": "snowflake-cost-optimization-techniques-2026",
        "title": "Snowflake Cost Optimization: 12 Proven Techniques to Cut Your Bill by 40% in 2026"
      },
      {
        "slug": "aws-data-pipeline-cost-optimization-strategies",
        "title": "AWS Data Pipeline Cost Optimization Strategies"
      }
    ],
    "examples": [
      {
        "id": "mixed-workload",
        "label": "Mixed workload, 50 TB scanned",
        "blurb": "Same workload priced across the major warehouses.",
        "state": {
          "inputs": {
            "tbScannedPerMonth": 50,
            "computeHoursPerMonth": 160,
            "storageGB": 500,
            "complexity": "mixed"
          }
        }
      }
    ]
  },
  "warehouse-cost-estimator": {
    "articles": [
      {
        "slug": "justify-data-platform-investment",
        "title": "Data Engineering ROI: How to Justify Your Data Platform Investment to the Board"
      },
      {
        "slug": "snowflake-cost-optimization-techniques-2026",
        "title": "Snowflake Cost Optimization: 12 Proven Techniques to Cut Your Bill by 40% in 2026"
      }
    ],
    "examples": [
      {
        "id": "mixed-workload",
        "label": "Mixed workload, 50 TB scanned",
        "blurb": "One workload, four platforms, unit prices shown.",
        "state": {
          "tb": 50,
          "hours": 160,
          "storageGB": 500,
          "shape": "mixed"
        }
      }
    ]
  },
  "kafka-partition-calculator": {
    "articles": [
      {
        "slug": "mastering-real-time-etl-with-google-cloud-dataflow",
        "title": "Mastering Real-Time ETL with Google Cloud Dataflow: A Comprehensive Tutorial"
      },
      {
        "slug": "cdc-snapshot-to-binlog-handoff-watermark-architecture",
        "title": "Lock-Free CDC Snapshot-to-Binlog Handoff: Architecture & Python Guide"
      }
    ],
    "examples": [
      {
        "id": "orders-stream",
        "label": "100 MB/s orders stream",
        "blurb": "Partitions for 100 MB/s with 30% headroom, RF 3.",
        "state": {
          "mode": "mbps",
          "mbps": "100",
          "prodRate": "10",
          "consRate": "20",
          "headroom": "30",
          "rf": "3"
        }
      }
    ]
  },
  "spark-executor-sizing-calculator": {
    "articles": [
      {
        "slug": "duckdb-vs-spark-when-to-switch",
        "title": "DuckDB vs Spark: When to Switch Engines"
      },
      {
        "slug": "build-data-lakehouse-on-azure",
        "title": "Azure Data Lakehouse: ADLS Gen2 and Databricks Build Guide"
      }
    ],
    "examples": [
      {
        "id": "ten-node",
        "label": "10 nodes \u00d7 16 cores \u00d7 64 GB",
        "blurb": "Executor sizing for a standard 10-node cluster.",
        "state": {
          "nodes": "10",
          "cores": "16",
          "mem": "64",
          "coresPerExec": "5",
          "overheadPct": "10"
        }
      }
    ]
  },
  "regex-tester": {
    "articles": [
      {
        "slug": "food-data-quality-pipeline-guest-post",
        "title": "What 4.2 Million Food Records Taught Me About Reliable Data Quality Pipelines"
      },
      {
        "slug": "data-freshness-sla-alert-design",
        "title": "Data Freshness SLAs That People Trust: Thresholds, Alert Fatigue and Ownership"
      }
    ],
    "examples": [
      {
        "id": "email-check",
        "label": "Email shape check",
        "blurb": "Test the email pattern against messy signup data.",
        "state": {
          "pattern": "^[\\w.+-]+@[\\w-]+\\.[\\w.]+$",
          "flags": "gm",
          "text": "asha@example.com\nnot-an-email\nvikram.menon@corp.co.in\n@missing-local.com",
          "replacement": ""
        }
      }
    ]
  },
  "parquet-storage-estimator": {
    "articles": [
      {
        "slug": "how-snowflake-stores-data-internally",
        "title": "How Snowflake Stores Data Internally: Micro-Partitions, FDN & Pruning"
      },
      {
        "slug": "snowflake-managed-iceberg-tables-complete-guide-2026",
        "title": "Snowflake Managed Iceberg Tables 2026"
      }
    ],
    "examples": [
      {
        "id": "half-billion",
        "label": "500M rows, Snappy",
        "blurb": "Storage estimate for a half-billion-row fact table.",
        "state": {
          "rows": "500000000",
          "codec": "snappy",
          "nullPct": "5",
          "targetMb": "256"
        }
      }
    ]
  },
  "s3-storage-cost-calculator": {
    "articles": [
      {
        "slug": "serverless-data-pipeline-aws",
        "title": "Building a Serverless Data Pipeline on AWS: A Step-by-Step Guide"
      },
      {
        "slug": "aws-data-pipeline-cost-optimization-strategies",
        "title": "AWS Data Pipeline Cost Optimization Strategies"
      },
      {
        "slug": "data-pipelines-python",
        "title": "Mastering Python Data Pipelines: Extract from APIs & Databases, Load to S3 & Snowflake"
      }
    ],
    "examples": [
      {
        "id": "lake-10tb",
        "label": "10 TB data lake",
        "blurb": "Standard-tier storage plus request and egress costs.",
        "state": {
          "gb": {
            "standard": "10240"
          },
          "avgKb": "131072",
          "put": "2000000",
          "get": "20000000",
          "egress": "2000"
        }
      }
    ]
  },
  "cron-schedule-converter": {
    "articles": [
      {
        "slug": "why-i-stopped-using-snowflake-tasks-orchestration",
        "title": "Why I Stopped Using Snowflake Tasks for Orchestration"
      },
      {
        "slug": "airflow-vs-prefect",
        "title": "Airflow vs Prefect: Evaluation, Migration Cost, Verdict"
      }
    ],
    "examples": [
      {
        "id": "weekday-9am",
        "label": "Weekdays 09:00, Quartz form",
        "blurb": "Convert a weekday schedule between cron dialects.",
        "state": {
          "input": "0 9 * * 1-5"
        }
      }
    ]
  },
  "sql-dialect-translator": {
    "articles": [
      {
        "slug": "snowflake-sql-tutorial-2025-complete-guide",
        "title": "Snowflake SQL Tutorial: Master MERGE ALL BY NAME in 2025"
      },
      {
        "slug": "query-snowflake-in-duckdb-cut-costs",
        "title": "How to Query Snowflake in DuckDB (and Cut Your Bill While Doing It)"
      }
    ],
    "examples": [
      {
        "id": "qualify",
        "label": "QUALIFY across dialects",
        "blurb": "See which dialects support QUALIFY-style dedupe.",
        "state": {
          "query": "SELECT * FROM orders QUALIFY ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY ordered_at DESC) = 1"
        }
      }
    ]
  },
  "jwt-base64-decoder": {
    "articles": [
      {
        "slug": "agentic-ai-security-data-pipelines",
        "title": "Your Data Pipeline Agent Is a Confused Deputy Waiting to Happen"
      },
      {
        "slug": "snowflake-dynamic-data-masking-row-access-policies",
        "title": "Snowflake Dynamic Data Masking & Row Access Policies: A Production Guide"
      }
    ],
    "examples": [
      {
        "id": "base64-text",
        "label": "Base64-encode a label",
        "blurb": "Encode a pipeline label and flip to URL-safe.",
        "state": {
          "tab": "base64",
          "text": "data-engineer-hub",
          "mode": "encode",
          "urlSafe": true
        }
      }
    ]
  },
  "sql-in-list-builder": {
    "articles": [
      {
        "slug": "sql-pattern-that-kills-data-engineer-interviews",
        "title": "The Real Reason Data Engineers Fail Technical Interviews"
      },
      {
        "slug": "snowflake-query-optimization-guide-2026",
        "title": "Snowflake Query Optimization: What Actually Works in 2026"
      }
    ],
    "examples": [
      {
        "id": "customer-ids",
        "label": "Customer ID list for a backfill",
        "blurb": "Turn pasted IDs into a clean Snowflake IN list.",
        "state": {
          "input": "1042\n1043\n1042\n2077\n3091",
          "column": "customer_id",
          "dialect": "snowflake",
          "operator": "IN",
          "dedupe": true
        }
      }
    ]
  },
  "window-function-builder": {
    "articles": [
      {
        "slug": "sql-patterns-that-show-up-in-interviews",
        "title": "SQL Patterns That Actually Show Up in Interviews (All 10, With Code)"
      },
      {
        "slug": "why-senior-engineers-write-sql-differently",
        "title": "Why Senior Data Engineers Write SQL Differently (With Examples)"
      }
    ],
    "examples": [
      {
        "id": "latest-order",
        "label": "Latest order per customer",
        "blurb": "ROW_NUMBER partitioned by customer, newest first.",
        "state": {
          "datasetKey": "orders",
          "fn": "ROW_NUMBER",
          "orderDir": "desc",
          "offset": 1
        }
      }
    ]
  },
  "sql-merge-generator": {
    "articles": [
      {
        "slug": "snowflake-merge-optimization-techniques",
        "title": "5 Advanced Techniques for Optimizing Snowflake MERGE Queries"
      },
      {
        "slug": "snowflake-sql-tutorial-2025-complete-guide",
        "title": "Snowflake SQL Tutorial: Master MERGE ALL BY NAME in 2025"
      },
      {
        "slug": "snowflake-streams-tasks-pipeline-guide",
        "title": "Snowflake Streams & Tasks: SCD2 Pipeline Guide"
      }
    ],
    "examples": [
      {
        "id": "dim-customer",
        "label": "dim_customer upsert",
        "blurb": "Deduped MERGE with a tiebreaker on updated_at.",
        "state": {
          "dialect": "snowflake",
          "target": "dim_customer",
          "source": "stg_customer",
          "keys": "customer_id",
          "columns": "customer_id, name, email, updated_at",
          "tiebreaker": "updated_at",
          "dedupeSource": true
        }
      }
    ]
  },
  "snowflake-copy-into-generator": {
    "articles": [
      {
        "slug": "load-data-into-snowflake",
        "title": "How to Load Data into Snowflake: Guide to Warehouse, Stages and File Format"
      },
      {
        "slug": "snowflake-openflow-ai-data-ingestion-guide",
        "title": "Snowflake OpenFlow vs Fivetran: Ingestion Compared"
      }
    ],
    "examples": [
      {
        "id": "csv-stage",
        "label": "CSV from an S3 stage",
        "blurb": "COPY INTO with header skip and NULL handling.",
        "state": {
          "target": "raw_orders",
          "stage": "@s3_raw_stage",
          "path": "orders/2026/12/",
          "formatType": "csv",
          "skipHeader": 1,
          "onError": "continue"
        }
      }
    ]
  },
  "snowflake-task-generator": {
    "articles": [
      {
        "slug": "snowflake-streams-tasks-pipeline-guide",
        "title": "Snowflake Streams & Tasks: SCD2 Pipeline Guide"
      },
      {
        "slug": "why-i-stopped-using-snowflake-tasks-orchestration",
        "title": "Why I Stopped Using Snowflake Tasks for Orchestration"
      },
      {
        "slug": "snowflake-streams-offset-how-they-work",
        "title": "The Offset Is the Contract: How Snowflake Streams Actually Work"
      }
    ],
    "examples": [
      {
        "id": "stream-task",
        "label": "Task gated on a stream",
        "blurb": "Run only when the orders stream has data (IST schedule).",
        "state": {
          "name": "load_orders_task",
          "warehouse": "etl_wh",
          "scheduleType": "cron",
          "cron": "0 6 * * *",
          "timezone": "Asia/Kolkata",
          "whenStream": "orders_stream"
        }
      }
    ]
  },
  "query-pruning-estimator": {
    "articles": [
      {
        "slug": "how-snowflake-stores-data-internally",
        "title": "How Snowflake Stores Data Internally: Micro-Partitions, FDN & Pruning"
      },
      {
        "slug": "snowflake-query-profile-spilling-exploding-joins",
        "title": "Reading a Snowflake Query Profile: Spilling, Exploding Joins and Pruning Failures"
      },
      {
        "slug": "snowflake-query-optimization-guide-2026",
        "title": "Snowflake Query Optimization: What Actually Works in 2026"
      }
    ],
    "examples": [
      {
        "id": "poor-pruning",
        "label": "8,200 of 12,000 partitions scanned",
        "blurb": "What poor pruning costs per run, and the saving at target.",
        "state": {
          "scanned": 8200,
          "total": 12000,
          "bytesGB": 1900,
          "tableGB": 2800,
          "seconds": 420,
          "creditsPerHour": 8
        }
      }
    ]
  },
  "dbt-incremental-model-generator": {
    "articles": [
      {
        "slug": "dbt-incremental-models-late-arriving-data-snowflake",
        "title": "dbt Incremental Models and Late-Arriving Data: What Breaks in Production"
      },
      {
        "slug": "snowflake-dynamic-tables-vs-dbt-incremental-models",
        "title": "Snowflake Dynamic Tables vs dbt Incremental Models: How I Choose"
      },
      {
        "slug": "incremental-data-processing-vs-full-refresh",
        "title": "Beyond Full Refreshes: How I Redesigned a High-Volume Analytics Pipeline Around Incremental Processing"
      }
    ],
    "examples": [
      {
        "id": "orders-merge",
        "label": "fct_orders merge, 3-day lookback",
        "blurb": "The late-arriving-data setup from the article, prefilled.",
        "state": {
          "form": {
            "modelName": "fct_orders",
            "relationKind": "ref",
            "relationA": "stg_orders",
            "strategy": "merge",
            "uniqueKey": "order_id",
            "watermarkColumn": "updated_at",
            "lookbackValue": "3",
            "lookbackUnit": "day",
            "onSchemaChange": "append_new_columns",
            "dedupeLatest": true
          }
        }
      }
    ]
  },
  "dbt-snapshot-scd2-generator": {
    "articles": [
      {
        "slug": "dbt-snapshots-scd-type-2-snowflake-pitfalls",
        "title": "dbt Snapshots for SCD Type 2 on Snowflake: The Pitfalls That Corrupt History"
      },
      {
        "slug": "snowflake-streams-tasks-pipeline-guide",
        "title": "Snowflake Streams & Tasks: SCD2 Pipeline Guide"
      }
    ],
    "examples": [
      {
        "id": "customers-scd2",
        "label": "customers_snapshot (timestamp)",
        "blurb": "SCD2 snapshot with hard-delete invalidation on.",
        "state": {
          "form": {
            "snapshotName": "customers_snapshot",
            "relationKind": "source",
            "relationA": "raw",
            "relationB": "customers",
            "uniqueKey": "customer_id",
            "strategy": "timestamp",
            "updatedAt": "updated_at",
            "targetSchema": "snapshots",
            "invalidateHardDeletes": true,
            "format": "yaml"
          }
        }
      }
    ]
  },
  "dbt-tests-generator": {
    "articles": [
      {
        "slug": "dbt-tests-pass-bad-data",
        "title": "The Problem with dbt Tests Nobody Talks About \u2014 They Pass and You Still Ship Bad Data"
      },
      {
        "slug": "dbt-unit-testing-complete-guide",
        "title": "dbt Unit Testing: A Complete Step-by-Step Guide for Production Pipelines"
      },
      {
        "slug": "sodacl-data-quality-checks-snowflake-dbt",
        "title": "SodaCL Data Quality Checks on Snowflake and dbt: A Production Setup"
      }
    ],
    "examples": [
      {
        "id": "orders-tests",
        "label": "fct_orders test suite",
        "blurb": "Generic + singular tests for an orders fact.",
        "state": {
          "form": {
            "modelName": "fct_orders",
            "dataTestsKey": "data_tests"
          }
        }
      }
    ]
  },
  "airflow-dag-generator": {
    "articles": [
      {
        "slug": "snowflake-dbt-projects-airflow-orchestration",
        "title": "Orchestrating Snowflake dbt Projects with Airflow: An End-to-End Pipeline"
      },
      {
        "slug": "airflow-dbt-snowflake-orchestration-guide",
        "title": "Orchestrating dbt with Airflow on Snowflake: Job vs Model-Level in 2026"
      },
      {
        "slug": "dynamic-airflow-dags-snowflake-metadata",
        "title": "Dynamic Airflow DAGs via Snowflake Metadata: Eliminating Hardcoded Pipeline Tasks"
      }
    ],
    "examples": [
      {
        "id": "daily-elt",
        "label": "Daily ELT DAG (TaskFlow)",
        "blurb": "A daily 02:00 UTC TaskFlow DAG scaffold.",
        "state": {
          "form": {
            "dagId": "daily_orders_pipeline",
            "style": "taskflow",
            "version": "3",
            "schedule": "0 2 * * *",
            "timezone": "UTC",
            "catchup": false,
            "retries": "2"
          }
        }
      }
    ]
  },
  "airflow-data-interval-calculator": {
    "articles": [
      {
        "slug": "airflow-dbt-snowflake-orchestration-guide",
        "title": "Orchestrating dbt with Airflow on Snowflake: Job vs Model-Level in 2026"
      },
      {
        "slug": "snowflake-dbt-projects-airflow-orchestration",
        "title": "Orchestrating Snowflake dbt Projects with Airflow: An End-to-End Pipeline"
      }
    ],
    "examples": [
      {
        "id": "daily-ist",
        "label": "Daily 02:00 IST",
        "blurb": "Which data interval a 02:00 IST run actually processes.",
        "state": {
          "form": {
            "scheduleType": "cron",
            "schedule": "0 2 * * *",
            "timezone": "Asia/Kolkata",
            "startDateTime": "2026-01-01T00:00",
            "catchup": false
          }
        }
      }
    ]
  },
  "pipeline-cost-per-run-calculator": {
    "articles": [
      {
        "slug": "snowflake-true-cost-per-dbt-model",
        "title": "The True Cost of a Snowflake Model: Idle Time, Storage and Cloud Services"
      },
      {
        "slug": "ai-data-pipelines-cost-control",
        "title": "Building Data Pipelines That Feed AI Features Without Breaking the Bill"
      },
      {
        "slug": "justify-data-platform-investment",
        "title": "Data Engineering ROI: How to Justify Your Data Platform Investment to the Board"
      }
    ],
    "examples": [
      {
        "id": "dbt-hourly",
        "label": "dbt project, hourly",
        "blurb": "True unit cost per run and per model, with team chargeback.",
        "state": {
          "values": {
            "computeUnits": "1000",
            "computeRate": "3",
            "storageGB": "10000",
            "storageRatePerGB": "0.023",
            "orchestrationMonthly": "200",
            "egressGB": "500",
            "egressRatePerGB": "0.09",
            "otherMonthly": "100",
            "runsPerMonth": "720",
            "models": "120"
          },
          "teams": [
            {
              "name": "Growth",
              "sharePct": "60"
            },
            {
              "name": "Finance",
              "sharePct": "40"
            }
          ]
        }
      }
    ]
  },
  "redshift-cost-calculator": {
    "articles": [
      {
        "slug": "aws-data-pipeline-cost-optimization-strategies",
        "title": "AWS Data Pipeline Cost Optimization Strategies"
      },
      {
        "slug": "serverless-data-pipeline-aws",
        "title": "Building a Serverless Data Pipeline on AWS: A Step-by-Step Guide"
      }
    ],
    "examples": [
      {
        "id": "bi-serverless",
        "label": "BI workload, business hours",
        "blurb": "Serverless RPUs for a business-hours BI workload.",
        "state": {
          "values": {
            "mode": "serverless",
            "baseRpus": "32",
            "activeHours": "220",
            "concurrencyRpus": "32",
            "concurrencyHours": "30",
            "storageGB": "5000"
          }
        }
      }
    ]
  },
  "sodacl-checks-generator": {
    "articles": [
      {
        "slug": "sodacl-data-quality-checks-snowflake-dbt",
        "title": "SodaCL Data Quality Checks on Snowflake and dbt: A Production Setup"
      },
      {
        "slug": "data-freshness-sla-alert-design",
        "title": "Data Freshness SLAs That People Trust: Thresholds, Alert Fatigue and Ownership"
      },
      {
        "slug": "food-data-quality-pipeline-guest-post",
        "title": "What 4.2 Million Food Records Taught Me About Reliable Data Quality Pipelines"
      }
    ],
    "examples": [
      {
        "id": "fct-orders",
        "label": "fct_orders guardrails",
        "blurb": "Freshness, duplicates and schema checks for an orders fact.",
        "state": {
          "values": {
            "dataset": "analytics.fct_orders",
            "freshnessColumn": "_loaded_at",
            "freshnessMax": "6h",
            "notNullColumns": "order_id, customer_id",
            "uniqueColumns": "order_id"
          }
        }
      }
    ]
  },
  "data-quality-rule-sql-generator": {
    "articles": [
      {
        "slug": "sodacl-data-quality-checks-snowflake-dbt",
        "title": "SodaCL Data Quality Checks on Snowflake and dbt: A Production Setup"
      },
      {
        "slug": "dbt-tests-pass-bad-data",
        "title": "The Problem with dbt Tests Nobody Talks About \u2014 They Pass and You Still Ship Bad Data"
      },
      {
        "slug": "data-freshness-sla-alert-design",
        "title": "Data Freshness SLAs That People Trust: Thresholds, Alert Fatigue and Ownership"
      }
    ],
    "examples": [
      {
        "id": "duplicate-orders",
        "label": "Duplicate order IDs (Snowflake)",
        "blurb": "Failing-rows SQL for duplicate order_id, plus dbt/Soda exports.",
        "state": {
          "values": {
            "dialect": "snowflake",
            "rule": "unique",
            "table": "analytics.fct_orders",
            "column": "order_id"
          }
        }
      },
      {
        "id": "stale-load",
        "label": "Stale load check (Postgres)",
        "blurb": "Freshness rule: fail when the newest load is over 2 hours old.",
        "state": {
          "values": {
            "dialect": "postgres",
            "rule": "freshness",
            "table": "raw.stg_events",
            "column": "_loaded_at",
            "maxAgeHours": "2"
          }
        }
      }
    ]
  },
  "schema-drift-diff": {
    "articles": [
      {
        "slug": "data-contracts-schema-brekage-guide",
        "title": "Someone renamed a column.Your Pipeline Died.Here\u2019s the fix"
      },
      {
        "slug": "dbt-incremental-models-late-arriving-data-snowflake",
        "title": "dbt Incremental Models and Late-Arriving Data: What Breaks in Production"
      }
    ],
    "examples": [
      {
        "id": "renamed-column",
        "label": "Renamed + narrowed column",
        "blurb": "The breaking-change diff from the data-contracts article.",
        "state": {
          "values": {
            "before": "CREATE TABLE analytics.fct_orders (\n  order_id NUMBER NOT NULL,\n  customer_id NUMBER,\n  total NUMBER(12,2),\n  status VARCHAR(32)\n);",
            "after": "CREATE TABLE analytics.fct_orders (\n  order_id NUMBER NOT NULL,\n  cust_id NUMBER,\n  total NUMBER(10,2),\n  status VARCHAR(32) NOT NULL\n);"
          }
        }
      }
    ]
  },
  "erd-generator": {
    "articles": [
      {
        "slug": "star-schema-vs-snowflake-schema-comparison",
        "title": "Star Schema vs Snowflake Schema:Key Differences & Use Cases"
      },
      {
        "slug": "medallion-architecture-reconsidered",
        "title": "The Medallion Architecture, Reconsidered: What It Solved and Where It Cracks"
      }
    ],
    "examples": [
      {
        "id": "star-schema",
        "label": "Orders star schema",
        "blurb": "Fact + dimensions DDL rendered as an ERD.",
        "state": {
          "input": "CREATE TABLE fct_orders (order_id NUMBER, customer_id NUMBER, product_id NUMBER, total NUMBER(12,2));\nCREATE TABLE dim_customer (customer_id NUMBER, name VARCHAR, tier VARCHAR);\nCREATE TABLE dim_product (product_id NUMBER, sku VARCHAR, category VARCHAR);",
          "includeInferred": true,
          "tab": "mermaid"
        }
      }
    ]
  },
  "ddl-dialect-converter": {
    "articles": [
      {
        "slug": "query-snowflake-in-duckdb-cut-costs",
        "title": "How to Query Snowflake in DuckDB (and Cut Your Bill While Doing It)"
      },
      {
        "slug": "snowflake-sql-tutorial-2025-complete-guide",
        "title": "Snowflake SQL Tutorial: Master MERGE ALL BY NAME in 2025"
      }
    ],
    "examples": [
      {
        "id": "sf-to-bq",
        "label": "Snowflake DDL \u2192 BigQuery",
        "blurb": "Convert a Snowflake table definition for BigQuery.",
        "state": {
          "input": "CREATE TABLE analytics.fct_orders (\n  order_id NUMBER(38,0) NOT NULL,\n  payload VARIANT,\n  ordered_at TIMESTAMP_NTZ\n);",
          "from": "snowflake",
          "to": "bigquery"
        }
      }
    ]
  },
  "json-flattener": {
    "articles": [
      {
        "slug": "querying-data-in-snowflake",
        "title": "Querying data in snowflake: A Guide to JSON and Time Travel"
      },
      {
        "slug": "data-pipelines-python",
        "title": "Mastering Python Data Pipelines: Extract from APIs & Databases, Load to S3 & Snowflake"
      }
    ],
    "examples": [
      {
        "id": "orders-items",
        "label": "Orders with nested items",
        "blurb": "Flatten orders and explode the items array.",
        "state": {
          "input": "{\"order_id\": 1042, \"customer\": {\"id\": 7, \"tier\": \"gold\"}, \"items\": [{\"sku\": \"A-1\", \"qty\": 2}, {\"sku\": \"B-9\", \"qty\": 1}]}",
          "explode": [
            "items"
          ],
          "tab": "snowflake"
        }
      }
    ]
  },
  "parquet-file-inspector": {
    "articles": [
      {
        "slug": "snowflake-managed-iceberg-tables-complete-guide-2026",
        "title": "Snowflake Managed Iceberg Tables 2026"
      },
      {
        "slug": "native-tables-to-dynamic-iceberg-v3-snowflake",
        "title": "The 2026 Migration Trap: Moving from Native Tables to Dynamic Apache Iceberg v3 in Snowflake"
      }
    ],
    "examples": [
      {
        "id": "sample-file",
        "label": "Synthetic sample file",
        "blurb": "Load the built-in sample and read its footer metadata.",
        "state": {
          "sample": true
        }
      }
    ]
  },
  "kafka-consumer-lag-calculator": {
    "articles": [
      {
        "slug": "mastering-real-time-etl-with-google-cloud-dataflow",
        "title": "Mastering Real-Time ETL with Google Cloud Dataflow: A Comprehensive Tutorial"
      },
      {
        "slug": "cdc-snapshot-to-binlog-handoff-watermark-architecture",
        "title": "Lock-Free CDC Snapshot-to-Binlog Handoff: Architecture & Python Guide"
      }
    ],
    "examples": [
      {
        "id": "deploy-backlog",
        "label": "Deploy backlog: 3.6M messages",
        "blurb": "Catch-up time for a post-deploy consumer backlog.",
        "state": {
          "v": {
            "lag": "3600000",
            "produceRate": "1000",
            "perConsumerRate": "500",
            "consumers": "4",
            "partitions": "12",
            "targetHours": "1"
          }
        }
      }
    ]
  },
  "sql-lineage-extractor": {
    "articles": [
      {
        "slug": "dbt-column-lineage-browser-select-star-limits",
        "title": "Building a dbt Column Lineage Browser in the Browser: What select * Breaks"
      },
      {
        "slug": "medallion-architecture-reconsidered",
        "title": "The Medallion Architecture, Reconsidered: What It Solved and Where It Cracks"
      }
    ],
    "examples": [
      {
        "id": "ctas-lineage",
        "label": "CTAS with joins + CTE",
        "blurb": "Column lineage for a gold-layer build query.",
        "state": {
          "sql": "CREATE TABLE gold.customer_revenue AS\nWITH paid AS (\n  SELECT customer_id, SUM(total) AS revenue\n  FROM silver.orders\n  WHERE status = 'paid'\n  GROUP BY customer_id\n)\nSELECT c.name, p.revenue\nFROM paid p\nJOIN silver.customers c ON c.customer_id = p.customer_id;",
          "tab": "list"
        }
      }
    ]
  },
  "pii-scanner": {
    "articles": [
      {
        "slug": "snowflake-dynamic-data-masking-row-access-policies",
        "title": "Snowflake Dynamic Data Masking & Row Access Policies: A Production Guide"
      },
      {
        "slug": "agentic-ai-security-data-pipelines",
        "title": "Your Data Pipeline Agent Is a Confused Deputy Waiting to Happen"
      }
    ],
    "examples": [
      {
        "id": "support-export",
        "label": "Support-ticket export",
        "blurb": "Scan a messy export for emails, phones and card-like numbers.",
        "state": {
          "text": "Customer asha.rao@example.com called from +91 98765 43210 about order 1042. Card on file ends 4242, full number 4242 4242 4242 4242 was pasted by mistake.",
          "format": "auto"
        }
      }
    ]
  },
  "api-ingestion-code-generator": {
    "articles": [
      {
        "slug": "data-pipelines-python",
        "title": "Mastering Python Data Pipelines: Extract from APIs & Databases, Load to S3 & Snowflake"
      },
      {
        "slug": "snowflake-openflow-ai-data-ingestion-guide",
        "title": "Snowflake OpenFlow vs Fivetran: Ingestion Compared"
      },
      {
        "slug": "2extract-web-scraping-python-mcp",
        "title": "2extract for Web Scraping: Python, Proxies & MCP Guide"
      }
    ],
    "examples": [
      {
        "id": "cursor-orders",
        "label": "Cursor pagination + bearer auth",
        "blurb": "Incremental orders ingestion with a watermark.",
        "state": {
          "v": {
            "baseUrl": "https://api.example.com",
            "endpoint": "/v1/orders",
            "auth": "bearer",
            "pagination": "cursor",
            "pageSize": "100",
            "resultsField": "data",
            "cursorField": "next_cursor",
            "cursorParam": "cursor",
            "incremental": true,
            "watermarkField": "updated_at",
            "watermarkParam": "updated_since",
            "dedupeKey": "id"
          }
        }
      }
    ]
  },
  "synthetic-test-data-generator": {
    "articles": [
      {
        "slug": "dbt-unit-testing-complete-guide",
        "title": "dbt Unit Testing: A Complete Step-by-Step Guide for Production Pipelines"
      },
      {
        "slug": "food-data-quality-pipeline-guest-post",
        "title": "What 4.2 Million Food Records Taught Me About Reliable Data Quality Pipelines"
      }
    ],
    "examples": [
      {
        "id": "late-arriving",
        "label": "Late-arriving data, seed 7",
        "blurb": "Deterministic late-arriving seed data for unit tests.",
        "state": {
          "presetKey": "late-arriving",
          "seed": "7",
          "format": "csv",
          "dialect": "ansi"
        }
      }
    ]
  },
  "sql-anti-pattern-linter": {
    "articles": [
      {
        "slug": "snowflake-query-profile-spilling-exploding-joins",
        "title": "Reading a Snowflake Query Profile: Spilling, Exploding Joins and Pruning Failures"
      },
      {
        "slug": "snowflake-query-optimization-guide-2026",
        "title": "Snowflake Query Optimization: What Actually Works in 2026"
      }
    ],
    "examples": [
      {
        "id": "slow-and-wrong",
        "label": "Slow + silently wrong query",
        "blurb": "SELECT *, DATE() wrapper, NOT IN and an OR join in one statement.",
        "state": {
          "form": {
            "sql": "SELECT DISTINCT c.*, o.order_id\nFROM customers c\nJOIN orders o ON o.customer_id = c.customer_id OR o.email = c.email\nWHERE DATE(o.order_date) = '2026-12-01'\n  AND c.customer_id NOT IN (SELECT customer_id FROM churned_customers)",
            "dialect": "snowflake"
          }
        }
      }
    ]
  },
  "join-visualiser": {
    "articles": [
      {
        "slug": "snowflake-query-profile-spilling-exploding-joins",
        "title": "Reading a Snowflake Query Profile: Spilling, Exploding Joins and Pruning Failures"
      }
    ],
    "examples": [
      {
        "id": "who-has-no-orders",
        "label": "Customers with no orders (anti-join)",
        "blurb": "NULL keys and duplicate keys included, on purpose.",
        "state": {
          "form": {
            "leftCsv": "customer_id,name\nC-1,Asha\nC-2,Bala\nC-3,Chitra\n,NoKey",
            "rightCsv": "customer_id,order_id\nC-1,O-1\nC-1,O-2\nC-4,O-3\n,O-4",
            "leftKey": "customer_id",
            "rightKey": "customer_id",
            "type": "anti",
            "goal": "missing",
            "leftTable": "customers",
            "rightTable": "orders",
            "dialect": "snowflake"
          }
        }
      }
    ]
  },
  "date-spine-generator": {
    "articles": [
      {
        "slug": "dbt-incremental-models-late-arriving-data-snowflake",
        "title": "dbt Incremental Models and Late-Arriving Data: What Breaks in Production"
      }
    ],
    "examples": [
      {
        "id": "india-fiscal",
        "label": "India fiscal year dim_date",
        "blurb": "April-start fiscal calendar, end-labelled, Snowflake.",
        "state": {
          "form": {
            "dialect": "snowflake",
            "start": "2026-04-01",
            "end": "2027-03-31",
            "grain": "day",
            "fiscalStartMonth": 4,
            "fiscalLabel": "end",
            "tableName": "dim_date",
            "includeFiscal": true,
            "includeHoliday": true
          }
        }
      }
    ]
  },
  "dynamic-table-generator": {
    "articles": [
      {
        "slug": "snowflake-dynamic-tables-vs-dbt-incremental-models",
        "title": "Snowflake Dynamic Tables vs dbt Incremental Models: How I Choose"
      },
      {
        "slug": "snowflake-dynamic-tables-complete-guide-2025",
        "title": "Snowflake Dynamic Tables: Complete 2025 Guide & Examples"
      }
    ],
    "examples": [
      {
        "id": "five-minute-lag",
        "label": "5-minute target lag, priced",
        "blurb": "Daily orders aggregate with the refresh-cost range.",
        "state": {
          "form": {
            "name": "dt_orders_daily",
            "query": "SELECT DATE_TRUNC('day', order_ts) AS order_date, customer_id, COUNT(*) AS orders, SUM(amount) AS revenue FROM raw_orders GROUP BY 1, 2",
            "targetLagValue": 5,
            "targetLagUnit": "minutes",
            "downstream": false,
            "warehouse": "transform_wh",
            "refreshMode": "AUTO",
            "initialize": "ON_CREATE",
            "clusterBy": "order_date",
            "creditsPerHour": 2,
            "creditPrice": 2,
            "refreshSeconds": 45,
            "baseChangesPerDay": 96,
            "activeHoursPerDay": 24
          }
        }
      }
    ]
  },
  "snowflake-rbac-grant-generator": {
    "articles": [
      {
        "slug": "snowflake-dynamic-data-masking-row-access-policies",
        "title": "Snowflake Dynamic Data Masking & Row Access Policies: A Production Guide"
      }
    ],
    "examples": [
      {
        "id": "analyst-reader",
        "label": "Analyst reader role",
        "blurb": "SELECT on current + future tables in ANALYTICS.MARTS.",
        "state": {
          "form": {
            "role": "ANALYST_RO",
            "preset": "reader",
            "database": "ANALYTICS",
            "schema": "MARTS",
            "warehouse": "BI_WH",
            "futureGrants": true,
            "grantOption": false,
            "createRole": true,
            "parentRole": "SYSADMIN"
          }
        }
      }
    ]
  },
  "snowpipe-cost-calculator": {
    "articles": [
      {
        "slug": "snowflake-cortex-ai-hidden-token-costs",
        "title": "Snowflake Cortex AI Hidden Token Costs: Where They Hide and How to Monitor Them"
      }
    ],
    "examples": [
      {
        "id": "small-files",
        "label": "288 small files a day",
        "blurb": "See what consolidation to 150 MB files saves.",
        "state": {
          "form": {
            "filesPerDay": 288,
            "avgFileMB": 8,
            "latencyMinutes": 5,
            "mode": "auto-ingest",
            "creditPrice": 2,
            "creditsPer1000Files": 0.06,
            "creditsPerGB": 0.5,
            "creditsPerMillionRows": 0.5,
            "rowsPerDay": 5000000,
            "targetFileMB": 150,
            "daysPerMonth": 30.44,
            "copyWarehouseCreditsPerHour": 2,
            "copyMinutesPerLoad": 4,
            "copyLoadsPerDay": 24
          }
        }
      }
    ]
  },
  "airflow-backfill-planner": {
    "articles": [
      {
        "slug": "snowflake-dbt-projects-airflow-orchestration",
        "title": "Orchestrating Snowflake dbt Projects with Airflow: An End-to-End Pipeline"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "form": {
            "dagId": "orders_daily",
            "startDate": "2026-03-06",
            "endDate": "2026-03-10",
            "schedule": "daily",
            "timeOfDay": "02:30",
            "timeZone": "America/New_York",
            "maxActiveRuns": "2"
          }
        }
      }
    ]
  },
  "api-response-profiler": {
    "articles": [
      {
        "slug": "data-pipelines-python",
        "title": "Mastering Python Data Pipelines: Extract from APIs & Databases, Load to S3 & Snowflake"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "body": "[{\"id\":1,\"email\":\"a@example.com\"},{\"id\":2,\"email\":null}]"
        }
      }
    ]
  },
  "avro-schema-compatibility-checker": {
    "articles": [
      {
        "slug": "snowflake-streams-offset-how-they-work",
        "title": "The Offset Is the Contract: How Snowflake Streams Actually Work"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "oldText": "{\"type\":\"record\",\"name\":\"Order\",\"fields\":[{\"name\":\"id\",\"type\":\"long\"}]}",
          "newText": "{\"type\":\"record\",\"name\":\"Order\",\"fields\":[{\"name\":\"id\",\"type\":\"long\"},{\"name\":\"status\",\"type\":[\"null\",\"string\"],\"default\":null}]}"
        }
      }
    ]
  },
  "csv-delimiter-encoding-detector": {
    "articles": [
      {
        "slug": "data-pipelines-python",
        "title": "Mastering Python Data Pipelines: Extract from APIs & Databases, Load to S3 & Snowflake"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "text": "id;name;city\n1;Asha;Hyderabad\n2;Bala;Pune"
        }
      }
    ]
  },
  "csv-json-data-profiler": {
    "articles": [
      {
        "slug": "data-pipelines-python",
        "title": "Mastering Python Data Pipelines: Extract from APIs & Databases, Load to S3 & Snowflake"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "text": "id,email,amount\n1,a@example.com,10\n2,,20"
        }
      }
    ]
  },
  "data-dictionary-generator": {
    "articles": [
      {
        "slug": "snowflake-dynamic-data-masking-row-access-policies",
        "title": "Snowflake Dynamic Data Masking & Row Access Policies: A Production Guide"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "ddl": "CREATE TABLE analytics.fct_orders (order_id NUMBER, customer_id NUMBER, amount NUMBER(12,2));"
        }
      }
    ]
  },
  "data-masking-sql-generator": {
    "articles": [
      {
        "slug": "snowflake-dynamic-data-masking-row-access-policies",
        "title": "Snowflake Dynamic Data Masking & Row Access Policies: A Production Guide"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "v": {
            "dialect": "snowflake"
          }
        }
      }
    ]
  },
  "date-format-code-converter": {
    "articles": [
      {
        "slug": "dbt-incremental-models-late-arriving-data-snowflake",
        "title": "dbt Incremental Models and Late-Arriving Data: What Breaks in Production"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "sample": "2026-12-19"
        }
      }
    ]
  },
  "dbt-selection-syntax-builder": {
    "articles": [
      {
        "slug": "snowflake-dynamic-tables-vs-dbt-incremental-models",
        "title": "Snowflake Dynamic Tables vs dbt Incremental Models: How I Choose"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "form": {
            "model": "fct_orders"
          }
        }
      }
    ]
  },
  "dbt-source-freshness-config-generator": {
    "articles": [
      {
        "slug": "data-freshness-sla-alert-design",
        "title": "Data Freshness SLAs That People Trust: Thresholds, Alert Fatigue and Ownership"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "form": {
            "source": "raw_orders"
          }
        }
      }
    ]
  },
  "dedupe-key-analyser": {
    "articles": [
      {
        "slug": "dbt-incremental-models-late-arriving-data-snowflake",
        "title": "dbt Incremental Models and Late-Arriving Data: What Breaks in Production"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "text": "id,updated_at\n1,2026-12-01\n1,2026-12-02"
        }
      }
    ]
  },
  "freshness-sla-threshold-calculator": {
    "articles": [
      {
        "slug": "data-freshness-sla-alert-design",
        "title": "Data Freshness SLAs That People Trust: Thresholds, Alert Fatigue and Ownership"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "form": {}
        }
      }
    ]
  },
  "kafka-topic-config-generator": {
    "articles": [
      {
        "slug": "snowflake-streams-offset-how-they-work",
        "title": "The Offset Is the Contract: How Snowflake Streams Actually Work"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "v": {
            "topic": "orders.events"
          }
        }
      }
    ]
  },
  "partitioning-clustering-ddl-generator": {
    "articles": [
      {
        "slug": "how-snowflake-stores-data-internally",
        "title": "How Snowflake Stores Data Internally: Micro-Partitions, FDN & Pruning"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "form": {}
        }
      }
    ]
  },
  "pipeline-sla-freshness-deadline-calculator": {
    "articles": [
      {
        "slug": "data-freshness-sla-alert-design",
        "title": "Data Freshness SLAs That People Trust: Thresholds, Alert Fatigue and Ownership"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "form": {}
        }
      }
    ]
  },
  "pyspark-snippet-generator": {
    "articles": [
      {
        "slug": "data-pipelines-python",
        "title": "Mastering Python Data Pipelines: Extract from APIs & Databases, Load to S3 & Snowflake"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "v": {}
        }
      }
    ]
  },
  "scd-type-2-merge-generator": {
    "articles": [
      {
        "slug": "dbt-snapshots-scd-type-2-snowflake-pitfalls",
        "title": "dbt Snapshots for SCD Type 2 on Snowflake: The Pitfalls That Corrupt History"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "form": {}
        }
      }
    ]
  },
  "snowflake-cortex-ai-cost-calculator": {
    "articles": [
      {
        "slug": "snowflake-cortex-ai-hidden-token-costs",
        "title": "Snowflake Cortex AI Hidden Token Costs: Where They Hide and How to Monitor Them"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "form": {}
        }
      }
    ]
  },
  "sql-to-pandas-polars-pyspark-converter": {
    "articles": [
      {
        "slug": "data-pipelines-python",
        "title": "Mastering Python Data Pipelines: Extract from APIs & Databases, Load to S3 & Snowflake"
      }
    ],
    "examples": [
      {
        "id": "worked-example",
        "label": "Worked example",
        "blurb": "Prefilled example from the linked article.",
        "state": {
          "v": {
            "sql": "SELECT customer_id, COUNT(*) AS orders FROM orders GROUP BY customer_id"
          }
        }
      }
    ]
  },
  // Tools-120 tranche (24 Dec 2026 backlog sweep): curated from each
  // page's own PRESETS (state.v) + mapped articles; manifest sample
  // minified to fit the 4000-char deep-link sanitiser cap.
  "sql-pivot-generator": {
    "articles": [
      {
        "slug": "what-is-a-pivot-table",
        "title": "What Is a Pivot Table? Rows, Columns and Values \u2014 From Excel to SQL"
      },
      {
        "slug": "sql-cte-vs-subquery-vs-temp-table-snowflake",
        "title": "SQL CTE vs Subquery vs Temp Table in Snowflake: Readability, Reuse and When Materialising Pays"
      }
    ],
    "examples": [
      {
        "id": "quarterly-revenue-snowflake",
        "label": "Quarterly revenue (Snowflake)",
        "state": {
          "v": {
            "mode": "pivot",
            "dialect": "snowflake",
            "table": "fct_orders",
            "rowKeys": "region",
            "pivotColumn": "quarter",
            "values": "Q1, Q2, Q3, Q4",
            "valueColumn": "revenue",
            "agg": "SUM",
            "valueColumns": "q1, q2, q3, q4",
            "nameColumn": "quarter",
            "valueName": "revenue"
          }
        }
      },
      {
        "id": "status-counts-postgres",
        "label": "Status counts (Postgres)",
        "state": {
          "v": {
            "mode": "pivot",
            "dialect": "postgres",
            "table": "tickets",
            "rowKeys": "team",
            "pivotColumn": "status",
            "values": "open, pending, closed",
            "valueColumn": "",
            "agg": "COUNT",
            "valueColumns": "open, pending, closed",
            "nameColumn": "status",
            "valueName": "tickets"
          }
        }
      },
      {
        "id": "unpivot-monthly-columns",
        "label": "Unpivot monthly columns",
        "state": {
          "v": {
            "mode": "unpivot",
            "dialect": "bigquery",
            "table": "monthly_revenue",
            "rowKeys": "region, year",
            "pivotColumn": "month",
            "values": "jan, feb, mar",
            "valueColumn": "revenue",
            "agg": "SUM",
            "valueColumns": "jan, feb, mar, apr, may, jun",
            "nameColumn": "month",
            "valueName": "revenue"
          }
        }
      }
    ]
  },
  "sql-query-explainer": {
    "articles": [
      {
        "slug": "sql-query-engine-how-it-works",
        "title": "How a SQL Query Engine Works, From Text to Result"
      },
      {
        "slug": "snowflake-query-profile-spilling-exploding-joins",
        "title": "Reading a Snowflake Query Profile: Spilling, Exploding Joins and Pruning Failures"
      }
    ],
    "examples": [
      {
        "id": "cte-window-dedupe",
        "label": "CTE + window dedupe",
        "state": {
          "v": {
            "sql": "WITH ranked AS (\n  SELECT *, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) AS rn\n  FROM orders\n  WHERE status <> 'cancelled'\n)\nSELECT c.region, COUNT(*) AS orders, SUM(r.amount) AS revenue\nFROM ranked r\nJOIN customers c ON c.id = r.customer_id\nWHERE r.rn = 1\nGROUP BY c.region\nHAVING SUM(r.amount) > 1000\nORDER BY revenue DESC\nLIMIT 10;"
          }
        }
      },
      {
        "id": "anti-join-trap",
        "label": "Anti-join trap",
        "state": {
          "v": {
            "sql": "SELECT * FROM users WHERE id NOT IN (SELECT user_id FROM churned_users) ORDER BY created_at LIMIT 100;"
          }
        }
      },
      {
        "id": "reconciliation-except",
        "label": "Reconciliation EXCEPT",
        "state": {
          "v": {
            "sql": "SELECT order_id, amount FROM billing UNION ALL SELECT order_id, amount FROM payments EXCEPT SELECT order_id, amount FROM refunds;"
          }
        }
      }
    ]
  },
  "sql-case-when-generator": {
    "articles": [
      {
        "slug": "sql-null-three-valued-logic-unknown-comparisons",
        "title": "NULL and Three-Valued Logic in SQL: Why = NULL Never Works"
      },
      {
        "slug": "sql-patterns-that-show-up-in-interviews",
        "title": "SQL Patterns That Actually Show Up in Interviews (All 10, With Code)"
      }
    ],
    "examples": [
      {
        "id": "age-bands",
        "label": "Age bands",
        "state": {
          "v": {
            "mode": "searched",
            "subject": "age",
            "rules": "age < 18 => minor\nage >= 18 AND age < 35 => young_adult\nage >= 35 AND age < 65 => adult",
            "elseLabel": "senior",
            "alias": "age_band",
            "testValues": "10, 18, 34, 35, 80"
          }
        }
      },
      {
        "id": "sla-tiers",
        "label": "SLA tiers",
        "state": {
          "v": {
            "mode": "searched",
            "subject": "response_hours",
            "rules": "response_hours < 4 => within_sla\nresponse_hours >= 4 AND response_hours < 24 => at_risk",
            "elseLabel": "breached",
            "alias": "sla_tier",
            "testValues": "1, 4, 12, 30"
          }
        }
      },
      {
        "id": "status-mapping-simple",
        "label": "Status mapping (simple)",
        "state": {
          "v": {
            "mode": "simple",
            "subject": "status",
            "rules": "'A' => active\n'P' => pending\n'C' => closed",
            "elseLabel": "unknown",
            "alias": "status_label",
            "testValues": ""
          }
        }
      }
    ]
  },
  "recursive-cte-generator": {
    "articles": [
      {
        "slug": "sql-cte-vs-subquery-vs-temp-table-snowflake",
        "title": "SQL CTE vs Subquery vs Temp Table in Snowflake: Readability, Reuse and When Materialising Pays"
      },
      {
        "slug": "bridge-tables-many-to-many-dimensional-modeling",
        "title": "Bridge Tables for Many-to-Many Relationships in Dimensional Models"
      }
    ],
    "examples": [
      {
        "id": "org-chart-snowflake",
        "label": "Org chart (Snowflake)",
        "state": {
          "v": {
            "dialect": "snowflake",
            "table": "employees",
            "idCol": "employee_id",
            "parentCol": "manager_id",
            "labelCol": "full_name",
            "rootCondition": "manager_id IS NULL",
            "maxDepth": "20",
            "extraCols": "department, title"
          }
        }
      },
      {
        "id": "category-tree-postgres",
        "label": "Category tree (Postgres)",
        "state": {
          "v": {
            "dialect": "postgres",
            "table": "categories",
            "idCol": "id",
            "parentCol": "parent_id",
            "labelCol": "name",
            "rootCondition": "parent_id IS NULL",
            "maxDepth": "10",
            "extraCols": ""
          }
        }
      },
      {
        "id": "bill-of-materials-bigquery",
        "label": "Bill of materials (BigQuery)",
        "state": {
          "v": {
            "dialect": "bigquery",
            "table": "bom",
            "idCol": "component_id",
            "parentCol": "parent_component_id",
            "labelCol": "component_name",
            "rootCondition": "parent_component_id IS NULL",
            "maxDepth": "30",
            "extraCols": "quantity"
          }
        }
      }
    ]
  },
  "snowflake-clustering-key-advisor": {
    "articles": [
      {
        "slug": "snowflake-clustering-keys-micro-partitions-pruning-guide",
        "title": "Snowflake Clustering Keys and Micro-Partition Pruning: When Reclustering Actually Pays"
      },
      {
        "slug": "how-snowflake-stores-data-internally",
        "title": "How Snowflake Stores Data Internally: Micro-Partitions, FDN & Pruning"
      }
    ],
    "examples": [
      {
        "id": "large-events-table",
        "label": "Large events table",
        "state": {
          "v": {
            "table": "analytics.events",
            "sizeGB": "4200",
            "rowCount": "9000000000",
            "dailyQueries": "300",
            "churnPctPerDay": "1",
            "creditPrice": "3",
            "reclusterCreditsPerDay": "6",
            "columns": "event_date, date, 730, 85\ncountry, string, 180, 40\nuser_id, string, 45000000, 25\nstatus, string, 6, 60"
          }
        }
      },
      {
        "id": "small-dimension",
        "label": "Small dimension",
        "state": {
          "v": {
            "table": "dim_customer",
            "sizeGB": "8",
            "rowCount": "2000000",
            "dailyQueries": "500",
            "churnPctPerDay": "2",
            "creditPrice": "3",
            "reclusterCreditsPerDay": "0",
            "columns": "country, string, 180, 50\nsegment, string, 12, 70"
          }
        }
      },
      {
        "id": "mid-size-fact-high-churn",
        "label": "Mid-size fact, high churn",
        "state": {
          "v": {
            "table": "fct_orders",
            "sizeGB": "650",
            "rowCount": "800000000",
            "dailyQueries": "120",
            "churnPctPerDay": "8",
            "creditPrice": "3",
            "reclusterCreditsPerDay": "4",
            "columns": "order_date, date, 1095, 90\nregion, string, 40, 30"
          }
        }
      }
    ]
  },
  "snowflake-time-travel-cost-calculator": {
    "articles": [
      {
        "slug": "snowflake-time-travel-fail-safe",
        "title": "Snowflake Time Travel vs. Fail-safe: What Gets Recovered and When"
      },
      {
        "slug": "snowflake-time-travel-architecture",
        "title": "The Hidden Architecture Behind Snowflake Time Travel: Why It\u2019s Not Really a Backup Feature"
      }
    ],
    "examples": [
      {
        "id": "high-churn-fact-30d-retention",
        "label": "High-churn fact, 30d retention",
        "state": {
          "v": {
            "sizeTB": "2",
            "churnPctPerDay": "5",
            "retentionDays": "30",
            "tableType": "permanent",
            "cloneCount": "0",
            "cloneAgeDays": "30",
            "storageRatePerTBMonth": "23"
          }
        }
      },
      {
        "id": "append-only-events",
        "label": "Append-only events",
        "state": {
          "v": {
            "sizeTB": "5",
            "churnPctPerDay": "0.1",
            "retentionDays": "7",
            "tableType": "permanent",
            "cloneCount": "2",
            "cloneAgeDays": "14",
            "storageRatePerTBMonth": "23"
          }
        }
      },
      {
        "id": "transient-staging",
        "label": "Transient staging",
        "state": {
          "v": {
            "sizeTB": "0.5",
            "churnPctPerDay": "20",
            "retentionDays": "1",
            "tableType": "transient",
            "cloneCount": "0",
            "cloneAgeDays": "30",
            "storageRatePerTBMonth": "23"
          }
        }
      }
    ]
  },
  "snowflake-auto-suspend-calculator": {
    "articles": [
      {
        "slug": "snowflake-warehouse-sizing-multi-cluster-concurrency",
        "title": "Snowflake Warehouse Sizing and Multi-Cluster: Size for Memory, Scale for Concurrency"
      },
      {
        "slug": "snowflake-cost-optimization-techniques-2026",
        "title": "Snowflake Cost Optimization: 12 Proven Techniques to Cut Your Bill by 40% in 2026"
      }
    ],
    "examples": [
      {
        "id": "bi-warehouse-bursty",
        "label": "BI warehouse, bursty",
        "state": {
          "v": {
            "creditsPerHour": "4",
            "creditPrice": "3",
            "gapsPerDay": "60",
            "avgGapSeconds": "900",
            "avgQuerySeconds": "25",
            "daysPerMonth": "30.44"
          }
        }
      },
      {
        "id": "etl-warehouse-hourly",
        "label": "ETL warehouse, hourly",
        "state": {
          "v": {
            "creditsPerHour": "8",
            "creditPrice": "3",
            "gapsPerDay": "24",
            "avgGapSeconds": "3000",
            "avgQuerySeconds": "240",
            "daysPerMonth": "30.44"
          }
        }
      },
      {
        "id": "nearly-always-busy",
        "label": "Nearly always busy",
        "state": {
          "v": {
            "creditsPerHour": "2",
            "creditPrice": "3",
            "gapsPerDay": "200",
            "avgGapSeconds": "90",
            "avgQuerySeconds": "40",
            "daysPerMonth": "30.44"
          }
        }
      }
    ]
  },
  "star-schema-generator": {
    "articles": [
      {
        "slug": "dimensional-modeling-kimball-fact-dimension-bus-matrix",
        "title": "Dimensional Modeling with Kimball: Fact, Dimension, Bus Matrix in Practice"
      },
      {
        "slug": "star-schema-vs-snowflake-schema-comparison",
        "title": "Star Schema vs Snowflake Schema:Key Differences & Use Cases"
      }
    ],
    "examples": [
      {
        "id": "e-commerce-orders",
        "label": "E-commerce orders",
        "state": {
          "v": {
            "dialect": "snowflake",
            "factName": "fct_order_lines",
            "grain": "order line",
            "measures": "revenue, numeric, sum\nquantity, integer, sum\ndiscount_amount, numeric, sum",
            "dimensions": "customer: customer_name, segment, country\nproduct: product_name, category, brand\nchannel: channel_name, channel_group"
          }
        }
      },
      {
        "id": "saas-subscriptions",
        "label": "SaaS subscriptions",
        "state": {
          "v": {
            "dialect": "postgres",
            "factName": "fct_subscription_days",
            "grain": "subscription per day",
            "measures": "mrr, numeric, none\nactive_seats, integer, sum",
            "dimensions": "account: account_name, plan, industry\nregion: region_name, country"
          }
        }
      },
      {
        "id": "retail-sales-bigquery",
        "label": "Retail sales (BigQuery)",
        "state": {
          "v": {
            "dialect": "bigquery",
            "factName": "fct_sales",
            "grain": "receipt line",
            "measures": "sales_amount, numeric, sum\nunits, integer, sum\nunit_price, numeric, avg",
            "dimensions": "store: store_name, city, format\nproduct: product_name, department"
          }
        }
      }
    ]
  },
  "surrogate-hash-key-generator": {
    "articles": [
      {
        "slug": "dbt-unit-test-join-leading-zero-lost-identifier",
        "title": "A dbt unit test for the join that kept every row and lost an identifier"
      },
      {
        "slug": "grain-and-join-fanout-sql-duplicate-rows-metrics",
        "title": "Grain and Join Fanout in SQL: How Duplicate Rows Corrupt Metrics"
      }
    ],
    "examples": [
      {
        "id": "customer-key-snowflake",
        "label": "Customer key (Snowflake)",
        "state": {
          "v": {
            "dialect": "snowflake",
            "algorithm": "md5",
            "columns": "source_system, customer_id",
            "separator": "|",
            "sentinel": "<NULL>",
            "alias": "customer_key",
            "lengthPrefix": false,
            "trimLower": true
          }
        }
      },
      {
        "id": "event-key-bigquery-sha-256",
        "label": "Event key (BigQuery, SHA-256)",
        "state": {
          "v": {
            "dialect": "bigquery",
            "algorithm": "sha256",
            "columns": "user_id, event_name, event_timestamp",
            "separator": "|",
            "sentinel": "<NULL>",
            "alias": "event_key",
            "lengthPrefix": true,
            "trimLower": false
          }
        }
      },
      {
        "id": "order-line-postgres",
        "label": "Order line (Postgres)",
        "state": {
          "v": {
            "dialect": "postgres",
            "algorithm": "md5",
            "columns": "order_id, line_number",
            "separator": "-",
            "sentinel": "<NULL>",
            "alias": "order_line_key",
            "lengthPrefix": false,
            "trimLower": false
          }
        }
      }
    ]
  },
  "dbt-project-linter": {
    "articles": [
      {
        "slug": "dbt-projects-snowflake-structure",
        "title": "Structuring dbt Projects in Snowflake: The Definitive Guide"
      },
      {
        "slug": "dbt-tests-pass-bad-data",
        "title": "The Problem with dbt Tests Nobody Talks About \u2014 They Pass and You Still Ship Bad Data"
      }
    ],
    "examples": [
      {
        "id": "sample-with-real-problems",
        "label": "Sample with real problems",
        "state": {
          "v": {
            "text": "version: 2\n\nmodels:\n  - name: fct_orders\n    description: One row per order line, from the Shopify loader.\n    columns:\n      - name: order_id\n        description: Order identifier from Shopify.\n        data_tests: [unique, not_null]\n      - name: customer_id\n        description: Buyer, joins to dim_customers.\n        data_tests:\n          - not_null\n          - relationships:\n              to: ref('dim_customers')\n              field: customer_id\n      - name: status\n        data_tests:\n          - accepted_values:\n              values: [placed, shipped, cancelled]\n      - name: amount\n        description: Line total in INR, tax included.\n\n  - name: OrdersDaily\n    columns:\n      - name: order_date\n      - name: total_amount\n\nsources:\n  - name: shopify_raw\n    description: Raw Shopify extract, owned by ingestion.\n    tables:\n      - name: orders\n        loaded_at_field: _loaded_at\n        freshness:\n          warn_after: {count: 12, period: hour}\n          error_after: {count: 24, period: hour}\n      - name: refunds\n"
          }
        }
      },
      {
        "id": "clean-file",
        "label": "Clean file",
        "state": {
          "v": {
            "text": "version: 2\nmodels:\n  - name: dim_customers\n    description: One row per customer, current state.\n    columns:\n      - name: customer_id\n        description: Surrogate key from the CRM.\n        data_tests: [unique, not_null]\n      - name: email\n        description: Login email, lowercased.\n        data_tests: [not_null]\nsources:\n  - name: crm_raw\n    description: CRM extract, owned by ingestion.\n    tables:\n      - name: customers\n        loaded_at_field: _loaded_at\n        freshness:\n          warn_after: {count: 6, period: hour}\n          error_after: {count: 12, period: hour}\n"
          }
        }
      },
      {
        "id": "bare-minimum-bad",
        "label": "Bare minimum (bad)",
        "state": {
          "v": {
            "text": "models:\n  - name: Orders\n    columns:\n      - name: OrderID\n"
          }
        }
      }
    ]
  },
  "dbt-manifest-lineage-viewer": {
    "articles": [
      {
        "slug": "dbt-column-lineage-browser-select-star-limits",
        "title": "Building a dbt Column Lineage Browser in the Browser: What select * Breaks"
      },
      {
        "slug": "data-lineage-openlineage-queryable-incident-tool",
        "title": "Data Lineage With OpenLineage: From Diagram to Incident Tool"
      }
    ],
    "examples": [
      {
        "id": "sample-shop-project",
        "label": "Sample shop project",
        "state": {
          "v": {
            "text": "{\"metadata\":{\"project_name\":\"shop_analytics\",\"dbt_version\":\"1.8.0\"},\"nodes\":{\"model.shop_analytics.stg_orders\":{\"name\":\"stg_orders\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/staging/stg_orders.sql\",\"config\":{\"materialized\":\"view\",\"tags\":[\"staging\"]},\"depends_on\":{\"nodes\":[\"source.shop_analytics.shopify_raw.orders\"]},\"columns\":{\"order_id\":{},\"customer_id\":{},\"amount\":{}}},\"model.shop_analytics.stg_customers\":{\"name\":\"stg_customers\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/staging/stg_customers.sql\",\"config\":{\"materialized\":\"view\",\"tags\":[\"staging\"]},\"depends_on\":{\"nodes\":[\"source.shop_analytics.shopify_raw.customers\"]},\"columns\":{\"customer_id\":{},\"email\":{}}},\"model.shop_analytics.int_order_lines\":{\"name\":\"int_order_lines\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/intermediate/int_order_lines.sql\",\"config\":{\"materialized\":\"ephemeral\"},\"depends_on\":{\"nodes\":[\"model.shop_analytics.stg_orders\"]},\"columns\":{\"order_id\":{},\"line_amount\":{}}},\"model.shop_analytics.fct_orders\":{\"name\":\"fct_orders\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/marts/fct_orders.sql\",\"config\":{\"materialized\":\"incremental\",\"tags\":[\"marts\",\"finance\"]},\"description\":\"One row per order line.\",\"depends_on\":{\"nodes\":[\"model.shop_analytics.int_order_lines\",\"model.shop_analytics.dim_customers\"]},\"columns\":{\"order_id\":{},\"customer_id\":{},\"amount\":{}}},\"model.shop_analytics.dim_customers\":{\"name\":\"dim_customers\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/marts/dim_customers.sql\",\"config\":{\"materialized\":\"table\",\"tags\":[\"marts\"]},\"depends_on\":{\"nodes\":[\"model.shop_analytics.stg_customers\"]},\"columns\":{\"customer_id\":{},\"email\":{}}},\"model.shop_analytics.rpt_daily_revenue\":{\"name\":\"rpt_daily_revenue\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/marts/rpt_daily_revenue.sql\",\"config\":{\"materialized\":\"table\"},\"depends_on\":{\"nodes\":[\"model.shop_analytics.fct_orders\"]},\"columns\":{\"order_date\":{},\"revenue\":{}}},\"test.shop_analytics.unique_fct_orders_order_id\":{\"name\":\"unique_fct_orders_order_id\",\"resource_type\":\"test\",\"package_name\":\"shop_analytics\",\"depends_on\":{\"nodes\":[\"model.shop_analytics.fct_orders\"]}},\"model.shop_analytics.legacy_export\":{\"name\":\"legacy_export\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/legacy/legacy_export.sql\",\"config\":{\"materialized\":\"table\"},\"depends_on\":{\"nodes\":[]}}},\"sources\":{\"source.shop_analytics.shopify_raw.orders\":{\"name\":\"orders\",\"resource_type\":\"source\",\"package_name\":\"shop_analytics\",\"source_name\":\"shopify_raw\"},\"source.shop_analytics.shopify_raw.customers\":{\"name\":\"customers\",\"resource_type\":\"source\",\"package_name\":\"shop_analytics\",\"source_name\":\"shopify_raw\"}},\"exposures\":{\"exposure.shop_analytics.revenue_dashboard\":{\"name\":\"revenue_dashboard\",\"resource_type\":\"exposure\",\"package_name\":\"shop_analytics\",\"depends_on\":{\"nodes\":[\"model.shop_analytics.rpt_daily_revenue\"]}}},\"parent_map\":{\"model.shop_analytics.stg_orders\":[\"source.shop_analytics.shopify_raw.orders\"],\"model.shop_analytics.stg_customers\":[\"source.shop_analytics.shopify_raw.customers\"],\"model.shop_analytics.int_order_lines\":[\"model.shop_analytics.stg_orders\"],\"model.shop_analytics.dim_customers\":[\"model.shop_analytics.stg_customers\"],\"model.shop_analytics.fct_orders\":[\"model.shop_analytics.int_order_lines\",\"model.shop_analytics.dim_customers\"],\"model.shop_analytics.rpt_daily_revenue\":[\"model.shop_analytics.fct_orders\"],\"test.shop_analytics.unique_fct_orders_order_id\":[\"model.shop_analytics.fct_orders\"],\"exposure.shop_analytics.revenue_dashboard\":[\"model.shop_analytics.rpt_daily_revenue\"],\"model.shop_analytics.legacy_export\":[]}}",
            "focus": "model.shop_analytics.stg_orders",
            "direction": "downstream",
            "depth": "10",
            "filter": ""
          }
        }
      },
      {
        "id": "impact-of-dim-customers",
        "label": "Impact of dim_customers",
        "state": {
          "v": {
            "text": "{\"metadata\":{\"project_name\":\"shop_analytics\",\"dbt_version\":\"1.8.0\"},\"nodes\":{\"model.shop_analytics.stg_orders\":{\"name\":\"stg_orders\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/staging/stg_orders.sql\",\"config\":{\"materialized\":\"view\",\"tags\":[\"staging\"]},\"depends_on\":{\"nodes\":[\"source.shop_analytics.shopify_raw.orders\"]},\"columns\":{\"order_id\":{},\"customer_id\":{},\"amount\":{}}},\"model.shop_analytics.stg_customers\":{\"name\":\"stg_customers\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/staging/stg_customers.sql\",\"config\":{\"materialized\":\"view\",\"tags\":[\"staging\"]},\"depends_on\":{\"nodes\":[\"source.shop_analytics.shopify_raw.customers\"]},\"columns\":{\"customer_id\":{},\"email\":{}}},\"model.shop_analytics.int_order_lines\":{\"name\":\"int_order_lines\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/intermediate/int_order_lines.sql\",\"config\":{\"materialized\":\"ephemeral\"},\"depends_on\":{\"nodes\":[\"model.shop_analytics.stg_orders\"]},\"columns\":{\"order_id\":{},\"line_amount\":{}}},\"model.shop_analytics.fct_orders\":{\"name\":\"fct_orders\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/marts/fct_orders.sql\",\"config\":{\"materialized\":\"incremental\",\"tags\":[\"marts\",\"finance\"]},\"description\":\"One row per order line.\",\"depends_on\":{\"nodes\":[\"model.shop_analytics.int_order_lines\",\"model.shop_analytics.dim_customers\"]},\"columns\":{\"order_id\":{},\"customer_id\":{},\"amount\":{}}},\"model.shop_analytics.dim_customers\":{\"name\":\"dim_customers\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/marts/dim_customers.sql\",\"config\":{\"materialized\":\"table\",\"tags\":[\"marts\"]},\"depends_on\":{\"nodes\":[\"model.shop_analytics.stg_customers\"]},\"columns\":{\"customer_id\":{},\"email\":{}}},\"model.shop_analytics.rpt_daily_revenue\":{\"name\":\"rpt_daily_revenue\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/marts/rpt_daily_revenue.sql\",\"config\":{\"materialized\":\"table\"},\"depends_on\":{\"nodes\":[\"model.shop_analytics.fct_orders\"]},\"columns\":{\"order_date\":{},\"revenue\":{}}},\"test.shop_analytics.unique_fct_orders_order_id\":{\"name\":\"unique_fct_orders_order_id\",\"resource_type\":\"test\",\"package_name\":\"shop_analytics\",\"depends_on\":{\"nodes\":[\"model.shop_analytics.fct_orders\"]}},\"model.shop_analytics.legacy_export\":{\"name\":\"legacy_export\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/legacy/legacy_export.sql\",\"config\":{\"materialized\":\"table\"},\"depends_on\":{\"nodes\":[]}}},\"sources\":{\"source.shop_analytics.shopify_raw.orders\":{\"name\":\"orders\",\"resource_type\":\"source\",\"package_name\":\"shop_analytics\",\"source_name\":\"shopify_raw\"},\"source.shop_analytics.shopify_raw.customers\":{\"name\":\"customers\",\"resource_type\":\"source\",\"package_name\":\"shop_analytics\",\"source_name\":\"shopify_raw\"}},\"exposures\":{\"exposure.shop_analytics.revenue_dashboard\":{\"name\":\"revenue_dashboard\",\"resource_type\":\"exposure\",\"package_name\":\"shop_analytics\",\"depends_on\":{\"nodes\":[\"model.shop_analytics.rpt_daily_revenue\"]}}},\"parent_map\":{\"model.shop_analytics.stg_orders\":[\"source.shop_analytics.shopify_raw.orders\"],\"model.shop_analytics.stg_customers\":[\"source.shop_analytics.shopify_raw.customers\"],\"model.shop_analytics.int_order_lines\":[\"model.shop_analytics.stg_orders\"],\"model.shop_analytics.dim_customers\":[\"model.shop_analytics.stg_customers\"],\"model.shop_analytics.fct_orders\":[\"model.shop_analytics.int_order_lines\",\"model.shop_analytics.dim_customers\"],\"model.shop_analytics.rpt_daily_revenue\":[\"model.shop_analytics.fct_orders\"],\"test.shop_analytics.unique_fct_orders_order_id\":[\"model.shop_analytics.fct_orders\"],\"exposure.shop_analytics.revenue_dashboard\":[\"model.shop_analytics.rpt_daily_revenue\"],\"model.shop_analytics.legacy_export\":[]}}",
            "focus": "model.shop_analytics.dim_customers",
            "direction": "downstream",
            "depth": "10",
            "filter": ""
          }
        }
      },
      {
        "id": "upstream-of-the-dashboard",
        "label": "Upstream of the dashboard",
        "state": {
          "v": {
            "text": "{\"metadata\":{\"project_name\":\"shop_analytics\",\"dbt_version\":\"1.8.0\"},\"nodes\":{\"model.shop_analytics.stg_orders\":{\"name\":\"stg_orders\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/staging/stg_orders.sql\",\"config\":{\"materialized\":\"view\",\"tags\":[\"staging\"]},\"depends_on\":{\"nodes\":[\"source.shop_analytics.shopify_raw.orders\"]},\"columns\":{\"order_id\":{},\"customer_id\":{},\"amount\":{}}},\"model.shop_analytics.stg_customers\":{\"name\":\"stg_customers\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/staging/stg_customers.sql\",\"config\":{\"materialized\":\"view\",\"tags\":[\"staging\"]},\"depends_on\":{\"nodes\":[\"source.shop_analytics.shopify_raw.customers\"]},\"columns\":{\"customer_id\":{},\"email\":{}}},\"model.shop_analytics.int_order_lines\":{\"name\":\"int_order_lines\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/intermediate/int_order_lines.sql\",\"config\":{\"materialized\":\"ephemeral\"},\"depends_on\":{\"nodes\":[\"model.shop_analytics.stg_orders\"]},\"columns\":{\"order_id\":{},\"line_amount\":{}}},\"model.shop_analytics.fct_orders\":{\"name\":\"fct_orders\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/marts/fct_orders.sql\",\"config\":{\"materialized\":\"incremental\",\"tags\":[\"marts\",\"finance\"]},\"description\":\"One row per order line.\",\"depends_on\":{\"nodes\":[\"model.shop_analytics.int_order_lines\",\"model.shop_analytics.dim_customers\"]},\"columns\":{\"order_id\":{},\"customer_id\":{},\"amount\":{}}},\"model.shop_analytics.dim_customers\":{\"name\":\"dim_customers\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/marts/dim_customers.sql\",\"config\":{\"materialized\":\"table\",\"tags\":[\"marts\"]},\"depends_on\":{\"nodes\":[\"model.shop_analytics.stg_customers\"]},\"columns\":{\"customer_id\":{},\"email\":{}}},\"model.shop_analytics.rpt_daily_revenue\":{\"name\":\"rpt_daily_revenue\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/marts/rpt_daily_revenue.sql\",\"config\":{\"materialized\":\"table\"},\"depends_on\":{\"nodes\":[\"model.shop_analytics.fct_orders\"]},\"columns\":{\"order_date\":{},\"revenue\":{}}},\"test.shop_analytics.unique_fct_orders_order_id\":{\"name\":\"unique_fct_orders_order_id\",\"resource_type\":\"test\",\"package_name\":\"shop_analytics\",\"depends_on\":{\"nodes\":[\"model.shop_analytics.fct_orders\"]}},\"model.shop_analytics.legacy_export\":{\"name\":\"legacy_export\",\"resource_type\":\"model\",\"package_name\":\"shop_analytics\",\"original_file_path\":\"models/legacy/legacy_export.sql\",\"config\":{\"materialized\":\"table\"},\"depends_on\":{\"nodes\":[]}}},\"sources\":{\"source.shop_analytics.shopify_raw.orders\":{\"name\":\"orders\",\"resource_type\":\"source\",\"package_name\":\"shop_analytics\",\"source_name\":\"shopify_raw\"},\"source.shop_analytics.shopify_raw.customers\":{\"name\":\"customers\",\"resource_type\":\"source\",\"package_name\":\"shop_analytics\",\"source_name\":\"shopify_raw\"}},\"exposures\":{\"exposure.shop_analytics.revenue_dashboard\":{\"name\":\"revenue_dashboard\",\"resource_type\":\"exposure\",\"package_name\":\"shop_analytics\",\"depends_on\":{\"nodes\":[\"model.shop_analytics.rpt_daily_revenue\"]}}},\"parent_map\":{\"model.shop_analytics.stg_orders\":[\"source.shop_analytics.shopify_raw.orders\"],\"model.shop_analytics.stg_customers\":[\"source.shop_analytics.shopify_raw.customers\"],\"model.shop_analytics.int_order_lines\":[\"model.shop_analytics.stg_orders\"],\"model.shop_analytics.dim_customers\":[\"model.shop_analytics.stg_customers\"],\"model.shop_analytics.fct_orders\":[\"model.shop_analytics.int_order_lines\",\"model.shop_analytics.dim_customers\"],\"model.shop_analytics.rpt_daily_revenue\":[\"model.shop_analytics.fct_orders\"],\"test.shop_analytics.unique_fct_orders_order_id\":[\"model.shop_analytics.fct_orders\"],\"exposure.shop_analytics.revenue_dashboard\":[\"model.shop_analytics.rpt_daily_revenue\"],\"model.shop_analytics.legacy_export\":[]}}",
            "focus": "exposure.shop_analytics.revenue_dashboard",
            "direction": "upstream",
            "depth": "10",
            "filter": ""
          }
        }
      }
    ]
  },
  "dbt-exposures-semantic-yaml-generator": {
    "articles": [
      {
        "slug": "dbt-exposures-metrics-semantic-layer-governance",
        "title": "dbt Exposures, Metrics and the Semantic Layer: Governing Who Consumes What"
      },
      {
        "slug": "semantic-metrics-layer-design",
        "title": "Semantic Metrics Layer Design: One Definition for Every Dashboard"
      }
    ],
    "examples": [
      {
        "id": "revenue-dashboard-orders-semantic-model",
        "label": "Revenue dashboard + orders semantic model",
        "state": {
          "v": {
            "exposureName": "revenue_dashboard",
            "exposureType": "dashboard",
            "maturity": "high",
            "ownerName": "Analytics Team",
            "ownerEmail": "analytics@example.com",
            "url": "https://bi.example.com/dashboards/revenue",
            "description": "Daily revenue by channel for the exec review.",
            "dependsOn": "ref(rpt_daily_revenue)\nref(fct_orders)",
            "semanticName": "orders",
            "semanticModel": "fct_orders",
            "semanticDescription": "Order lines with revenue measures.",
            "entities": "order_id: primary\ncustomer_id: foreign",
            "dimensions": "status: categorical\nordered_at: time: ordered_at: day",
            "measures": "revenue: sum: amount\norder_count: count_distinct: order_id"
          }
        }
      },
      {
        "id": "ml-churn-model-exposure-only",
        "label": "ML churn model exposure only",
        "state": {
          "v": {
            "exposureName": "churn_model_features",
            "exposureType": "ml",
            "maturity": "medium",
            "ownerName": "ML Platform",
            "ownerEmail": "",
            "url": "",
            "description": "Feature table consumed by the churn model.",
            "dependsOn": "dim_customers\nfct_orders",
            "semanticName": "",
            "semanticModel": "",
            "semanticDescription": "",
            "entities": "",
            "dimensions": "",
            "measures": ""
          }
        }
      },
      {
        "id": "finance-semantic-model",
        "label": "Finance semantic model",
        "state": {
          "v": {
            "exposureName": "month_end_close",
            "exposureType": "application",
            "maturity": "high",
            "ownerName": "Finance Data",
            "ownerEmail": "finance-data@example.com",
            "url": "",
            "description": "Month-end close pack.",
            "dependsOn": "ref(fct_journal_entries)",
            "semanticName": "journal_entries",
            "semanticModel": "fct_journal_entries",
            "semanticDescription": "",
            "entities": "entry_id: primary\naccount_id: foreign",
            "dimensions": "account_type: categorical\nposted_at: time: posted_at: month",
            "measures": "debit_total: sum: debit_amount\ncredit_total: sum: credit_amount"
          }
        }
      }
    ]
  },
  "dbt-jinja-macro-playground": {
    "articles": [
      {
        "slug": "dbt-projects-snowflake-structure",
        "title": "Structuring dbt Projects in Snowflake: The Definitive Guide"
      },
      {
        "slug": "optimizing-dbt-models-modern-warehouses",
        "title": "Optimizing dbt Models for Modern Warehouses: An Author & Reviewer\u2019s Guide"
      }
    ],
    "examples": [
      {
        "id": "column-list-macro",
        "label": "Column-list macro",
        "state": {
          "v": {
            "template": "{% macro column_list(columns) %}\n  {%- for col in columns %}\n    {{ col }}{% if not loop.last %},{% endif %}\n  {%- endfor %}\n{% endmacro %}\n\nselect\n{{ column_list(columns) }}\nfrom {{ ref('fct_orders') }}",
            "context": "{\n  \"columns\": [\"order_id\", \"customer_id\", \"amount\", \"ordered_at\"]\n}"
          }
        }
      },
      {
        "id": "incremental-model-branch",
        "label": "Incremental model branch",
        "state": {
          "v": {
            "template": "{{ config(materialized='incremental', unique_key='order_id') }}\n\nselect *\nfrom {{ source('shopify_raw', 'orders') }}\n{% if is_incremental() %}\nwhere _loaded_at > (select max(_loaded_at) from {{ this }})\n  and _loaded_at >= current_date - interval '{{ var('lookback_days', 3) }} days'\n{% endif %}",
            "context": "{\n  \"is_incremental\": true,\n  \"vars\": { \"lookback_days\": 7 }\n}"
          }
        }
      },
      {
        "id": "pivot-style-case-generator",
        "label": "Pivot-style case generator",
        "state": {
          "v": {
            "template": "{% set statuses = ['placed', 'shipped', 'cancelled'] %}\nselect\n  order_date,\n{% for s in statuses %}\n  sum(case when status = '{{ s }}' then amount else 0 end) as {{ s }}_amount{% if not loop.last %},{% endif %}\n{% endfor %}\nfrom {{ ref('fct_orders') }}\ngroup by 1",
            "context": "{}"
          }
        }
      }
    ]
  },
  "airflow-retry-timeout-calculator": {
    "articles": [
      {
        "slug": "airflow-interview-scenarios-backfills-sensors-failures",
        "title": "Airflow Interview Scenarios: Backfills, Sensors, Retries and the 2 A.M. Failure"
      },
      {
        "slug": "idempotent-dbt-airflow-reruns-merge-keys-partition-overwrite-backfill",
        "title": "Idempotent dbt and Airflow Reruns: Merge Keys, Partition Overwrite, Retries and Safe Backfills"
      }
    ],
    "examples": [
      {
        "id": "sensible-api-task",
        "label": "Sensible API task",
        "state": {
          "v": {
            "retries": "3",
            "retryDelayMin": "5",
            "exponentialBackoff": true,
            "maxRetryDelayMin": "30",
            "taskDurationMin": "10",
            "executionTimeoutMin": "30",
            "slaMin": "120",
            "failProbPct": "20"
          }
        }
      },
      {
        "id": "sla-already-broken",
        "label": "SLA already broken",
        "state": {
          "v": {
            "retries": "5",
            "retryDelayMin": "15",
            "exponentialBackoff": true,
            "maxRetryDelayMin": "",
            "taskDurationMin": "45",
            "executionTimeoutMin": "60",
            "slaMin": "180",
            "failProbPct": ""
          }
        }
      },
      {
        "id": "flat-delay-no-timeout",
        "label": "Flat delay, no timeout",
        "state": {
          "v": {
            "retries": "2",
            "retryDelayMin": "1",
            "exponentialBackoff": false,
            "maxRetryDelayMin": "",
            "taskDurationMin": "20",
            "executionTimeoutMin": "",
            "slaMin": "",
            "failProbPct": "50"
          }
        }
      }
    ]
  },
  "airflow-connection-uri-builder": {
    "articles": [
      {
        "slug": "airflow-dbt-snowflake-orchestration-guide",
        "title": "Orchestrating dbt with Airflow on Snowflake: Job vs Model-Level in 2026"
      },
      {
        "slug": "dynamic-airflow-dags-snowflake-metadata",
        "title": "Dynamic Airflow DAGs via Snowflake Metadata: Eliminating Hardcoded Pipeline Tasks"
      }
    ],
    "examples": [
      {
        "id": "postgres",
        "label": "Postgres",
        "state": {
          "v": {
            "connType": "postgres",
            "connId": "warehouse_postgres",
            "login": "etl_user",
            "password": "",
            "host": "db.example.com",
            "port": "5432",
            "schema": "analytics",
            "extra": "{\"sslmode\": \"require\"}"
          }
        }
      },
      {
        "id": "snowflake",
        "label": "Snowflake",
        "state": {
          "v": {
            "connType": "snowflake",
            "connId": "snowflake_default",
            "login": "TRANSFORMER_SVC",
            "password": "",
            "host": "xy12345.ap-south-1",
            "port": "",
            "schema": "ANALYTICS",
            "extra": "{\"warehouse\": \"COMPUTE_WH\", \"role\": \"TRANSFORMER\", \"region\": \"ap-south-1\"}"
          }
        }
      },
      {
        "id": "aws",
        "label": "AWS",
        "state": {
          "v": {
            "connType": "aws",
            "connId": "aws_default",
            "login": "AKIAEXAMPLE",
            "password": "",
            "host": "",
            "port": "",
            "schema": "",
            "extra": "{\"region_name\": \"ap-south-1\"}"
          }
        }
      }
    ]
  },
  "dag-dependency-visualiser": {
    "articles": [
      {
        "slug": "airflow-asset-data-aware-scheduling-data-quality-gates",
        "title": "Airflow Asset Scheduling With Data Quality Gates: Run Downstream on Trusted Data, Not the Clock"
      },
      {
        "slug": "data-lineage-openlineage-queryable-incident-tool",
        "title": "Data Lineage With OpenLineage: From Diagram to Incident Tool"
      }
    ],
    "examples": [
      {
        "id": "taskflow-pipeline-1-orphan",
        "label": "TaskFlow pipeline (1 orphan)",
        "state": {
          "v": {
            "code": "from airflow.decorators import dag, task\nfrom airflow.operators.python import PythonOperator\nfrom airflow.operators.empty import EmptyOperator\nimport pendulum\n\n@dag(schedule=\"@daily\", start_date=pendulum.datetime(2026, 12, 1), catchup=False)\ndef shop_pipeline():\n    start = EmptyOperator(task_id=\"start\")\n\n    @task\n    def extract_orders():\n        ...\n\n    @task\n    def extract_customers():\n        ...\n\n    transform = PythonOperator(task_id=\"transform\", python_callable=run_transform)\n    quality = PythonOperator(task_id=\"quality_checks\", python_callable=run_checks)\n    publish = PythonOperator(task_id=\"publish_marts\", python_callable=publish)\n    notify = PythonOperator(task_id=\"notify_slack\", python_callable=notify)\n    legacy_cleanup = PythonOperator(task_id=\"legacy_cleanup\", python_callable=cleanup)\n\n    orders = extract_orders()\n    customers = extract_customers()\n\n    start >> [orders, customers] >> transform >> quality >> publish >> notify\n\nshop_pipeline()\n"
          }
        }
      },
      {
        "id": "classic-operators-set-downstream",
        "label": "Classic operators + set_downstream",
        "state": {
          "v": {
            "code": "from airflow import DAG\nfrom airflow.operators.bash import BashOperator\n\nwith DAG(\"etl\", schedule=\"@hourly\") as dag:\n    extract = BashOperator(task_id=\"extract\", bash_command=\"run_extract.sh\")\n    load_a = BashOperator(task_id=\"load_a\", bash_command=\"load_a.sh\")\n    load_b = BashOperator(task_id=\"load_b\", bash_command=\"load_b.sh\")\n    check = BashOperator(task_id=\"check\", bash_command=\"check.sh\")\n\n    extract.set_downstream([load_a, load_b])\n    [load_a, load_b] >> check\n"
          }
        }
      },
      {
        "id": "cycle-broken-dag",
        "label": "Cycle (broken DAG)",
        "state": {
          "v": {
            "code": "a = EmptyOperator(task_id=\"a\")\nb = EmptyOperator(task_id=\"b\")\nc = EmptyOperator(task_id=\"c\")\n\na >> b >> c >> a\n"
          }
        }
      }
    ]
  },
  "kubernetes-pod-operator-calculator": {
    "articles": [
      {
        "slug": "airflow-pools-concurrency-slots-design",
        "title": "Airflow Pools and Concurrency: Designing Slots So Pipelines Do Not Fight"
      },
      {
        "slug": "compute-storage-separation-cloud-warehouse-architecture-cost",
        "title": "Compute-Storage Separation in Cloud Warehouses: Architecture and Cost, Without the Hype"
      }
    ],
    "examples": [
      {
        "id": "dbt-build-pod",
        "label": "dbt build pod",
        "state": {
          "v": {
            "taskId": "dbt_build",
            "image": "my-registry/dbt:1.8.2",
            "namespace": "airflow",
            "serviceAccount": "airflow-worker",
            "cpuRequest": "1",
            "memRequestGi": "2",
            "cpuLimitMult": "2",
            "memLimitMult": "1.5",
            "concurrentPods": "4",
            "durationMin": "25",
            "nodeCpu": "8",
            "nodeMemGi": "32",
            "ephemeralGi": "5"
          }
        }
      },
      {
        "id": "heavy-spark-driver",
        "label": "Heavy Spark driver",
        "state": {
          "v": {
            "taskId": "spark_driver",
            "image": "my-registry/spark:3.5.1",
            "namespace": "data",
            "serviceAccount": "spark-driver",
            "cpuRequest": "4",
            "memRequestGi": "16",
            "cpuLimitMult": "1.5",
            "memLimitMult": "1.25",
            "concurrentPods": "2",
            "durationMin": "90",
            "nodeCpu": "16",
            "nodeMemGi": "64",
            "ephemeralGi": "20"
          }
        }
      },
      {
        "id": "tiny-api-poller-questionable",
        "label": "Tiny API poller (questionable)",
        "state": {
          "v": {
            "taskId": "poll_api",
            "image": "my-registry/poller:latest",
            "namespace": "airflow",
            "serviceAccount": "airflow-worker",
            "cpuRequest": "0.25",
            "memRequestGi": "0.25",
            "cpuLimitMult": "4",
            "memLimitMult": "2",
            "concurrentPods": "10",
            "durationMin": "1",
            "nodeCpu": "4",
            "nodeMemGi": "16",
            "ephemeralGi": ""
          }
        }
      }
    ]
  },
  "naming-convention-linter": {
    "articles": [
      {
        "slug": "dbt-projects-snowflake-structure",
        "title": "Structuring dbt Projects in Snowflake: The Definitive Guide"
      },
      {
        "slug": "schema-change-playbook-snowflake-dbt-additive-breaking",
        "title": "The Schema-Change Playbook for Snowflake and dbt: Additive, Breaking, and the Ones That Lie"
      }
    ],
    "examples": [
      {
        "id": "mixed-dbt-models",
        "label": "Mixed dbt models",
        "state": {
          "v": {
            "kind": "model",
            "dialect": "snowflake",
            "text": "stg_orders\nfct_orders\nDimCustomers\norders_daily\nint_order_lines\ncustomer_snapshot_v2_FINAL\nrpt_revenue"
          }
        }
      },
      {
        "id": "messy-columns",
        "label": "Messy columns",
        "state": {
          "v": {
            "kind": "column",
            "dialect": "postgres",
            "text": "order_id\nCustomerID\ncreated\nis_active\ndeleted\ntotal_amt\nuser\norder_date\nid"
          }
        }
      },
      {
        "id": "clean-mart",
        "label": "Clean mart",
        "state": {
          "v": {
            "kind": "auto",
            "dialect": "common",
            "text": "fct_orders\norder_id\ncustomer_id\nordered_at\nis_refunded\namount_inr"
          }
        }
      }
    ]
  },
  "cloud-egress-cost-calculator": {
    "articles": [
      {
        "slug": "aws-data-pipeline-cost-optimization-strategies",
        "title": "AWS Data Pipeline Cost Optimization Strategies"
      },
      {
        "slug": "compute-storage-separation-cloud-warehouse-architecture-cost",
        "title": "Compute-Storage Separation in Cloud Warehouses: Architecture and Cost, Without the Hype"
      }
    ],
    "examples": [
      {
        "id": "partner-feed",
        "label": "Partner feed",
        "state": {
          "v": {
            "egressGb": "2000",
            "freeGb": "100",
            "egressRate": "0.09",
            "crossRegionGb": "500",
            "crossRegionRate": "0.02",
            "replicaGb": "0",
            "replicaStorageRate": "0.023",
            "syncGb": "0"
          }
        }
      },
      {
        "id": "replica-wins",
        "label": "Replica wins",
        "state": {
          "v": {
            "egressGb": "20000",
            "freeGb": "100",
            "egressRate": "0.09",
            "crossRegionGb": "0",
            "crossRegionRate": "0.02",
            "replicaGb": "2000",
            "replicaStorageRate": "0.023",
            "syncGb": "300"
          }
        }
      },
      {
        "id": "small-cross-region",
        "label": "Small cross-region",
        "state": {
          "v": {
            "egressGb": "200",
            "freeGb": "100",
            "egressRate": "0.09",
            "crossRegionGb": "800",
            "crossRegionRate": "0.02",
            "replicaGb": "500",
            "replicaStorageRate": "0.023",
            "syncGb": "100"
          }
        }
      }
    ]
  },
  "azure-fabric-capacity-calculator": {
    "articles": [
      {
        "slug": "what-is-microsoft-fabric-data-platform",
        "title": "What Is Microsoft Fabric? The Unified Data Platform, Explained Without the Pitch"
      },
      {
        "slug": "synapse-to-fabric-migration-adx-eventhouse-guide",
        "title": "Synapse to Fabric: Your ADX Migration Guide 2025"
      }
    ],
    "examples": [
      {
        "id": "f64-business-hours",
        "label": "F64 business hours",
        "state": {
          "v": {
            "units": "64",
            "ratePerUnitHour": "0.18",
            "activeHoursPerDay": "12",
            "daysPerMonth": "22",
            "reservedDiscountPct": "0",
            "storageGb": "2000",
            "storageRate": "0.023"
          }
        }
      },
      {
        "id": "f8-always-on",
        "label": "F8 always on",
        "state": {
          "v": {
            "units": "8",
            "ratePerUnitHour": "0.18",
            "activeHoursPerDay": "24",
            "daysPerMonth": "30",
            "reservedDiscountPct": "0",
            "storageGb": "500",
            "storageRate": "0.023"
          }
        }
      },
      {
        "id": "reserved-paused",
        "label": "Reserved + paused",
        "state": {
          "v": {
            "units": "32",
            "ratePerUnitHour": "0.18",
            "activeHoursPerDay": "14",
            "daysPerMonth": "26",
            "reservedDiscountPct": "30",
            "storageGb": "1000",
            "storageRate": "0.023"
          }
        }
      }
    ]
  },
  "ingestion-tool-cost-estimator": {
    "articles": [
      {
        "slug": "snowflake-ingestion-decision-tree-copy-snowpipe-streaming-openflow",
        "title": "Snowflake Ingestion Decision Tree: COPY INTO, Snowpipe, Snowpipe Streaming or Openflow"
      },
      {
        "slug": "etl-vs-elt-vs-reverse-etl-framework",
        "title": "ETL vs. ELT vs. Reverse ETL: A Practitioner\u2019s Framework for Choosing the Right Pattern for a Given Workload"
      }
    ],
    "examples": [
      {
        "id": "small-team-few-sources",
        "label": "Small team, few sources",
        "state": {
          "v": {
            "marMillions": "5",
            "ratePerMillionMar": "120",
            "connectors": "8",
            "perConnectorMonthly": "0",
            "infraMonthly": "150",
            "engineerHoursMonth": "10",
            "hourlyRate": "60",
            "setupHours": "80",
            "amortiseMonths": "12"
          }
        }
      },
      {
        "id": "high-volume",
        "label": "High volume",
        "state": {
          "v": {
            "marMillions": "200",
            "ratePerMillionMar": "60",
            "connectors": "40",
            "perConnectorMonthly": "0",
            "infraMonthly": "800",
            "engineerHoursMonth": "30",
            "hourlyRate": "60",
            "setupHours": "200",
            "amortiseMonths": "12"
          }
        }
      },
      {
        "id": "connector-heavy",
        "label": "Connector-heavy",
        "state": {
          "v": {
            "marMillions": "20",
            "ratePerMillionMar": "100",
            "connectors": "60",
            "perConnectorMonthly": "25",
            "infraMonthly": "300",
            "engineerHoursMonth": "16",
            "hourlyRate": "55",
            "setupHours": "120",
            "amortiseMonths": "18"
          }
        }
      }
    ]
  },
  "storage-lifecycle-savings-calculator": {
    "articles": [
      {
        "slug": "s3-data-lake-partitioning-layout-file-sizing",
        "title": "S3 Data Lake Partitioning and File Sizing: Layout Decisions That Decide Query Cost"
      },
      {
        "slug": "snowflake-time-travel-fail-safe",
        "title": "Snowflake Time Travel vs. Fail-safe: What Gets Recovered and When"
      }
    ],
    "examples": [
      {
        "id": "typical-lake",
        "label": "Typical lake",
        "state": {
          "v": {
            "totalGb": "50000",
            "pctHot": "20",
            "pctWarm": "30",
            "pctCold": "30",
            "pctArchive": "20",
            "rateHot": "0.023",
            "rateWarm": "0.0125",
            "rateCold": "0.004",
            "rateArchive": "0.00099",
            "retrievalGb": "100",
            "retrievalRate": "0.01",
            "warmAfterDays": "30",
            "coldAfterDays": "90",
            "archiveAfterDays": "180",
            "expireAfterDays": "0"
          }
        }
      },
      {
        "id": "mostly-cold-logs",
        "label": "Mostly cold logs",
        "state": {
          "v": {
            "totalGb": "100000",
            "pctHot": "5",
            "pctWarm": "15",
            "pctCold": "40",
            "pctArchive": "40",
            "rateHot": "0.023",
            "rateWarm": "0.0125",
            "rateCold": "0.004",
            "rateArchive": "0.00099",
            "retrievalGb": "50",
            "retrievalRate": "0.01",
            "warmAfterDays": "14",
            "coldAfterDays": "60",
            "archiveAfterDays": "120",
            "expireAfterDays": "2555"
          }
        }
      },
      {
        "id": "retrieval-trap",
        "label": "Retrieval trap",
        "state": {
          "v": {
            "totalGb": "10000",
            "pctHot": "40",
            "pctWarm": "30",
            "pctCold": "20",
            "pctArchive": "10",
            "rateHot": "0.023",
            "rateWarm": "0.0125",
            "rateCold": "0.004",
            "rateArchive": "0.00099",
            "retrievalGb": "4000",
            "retrievalRate": "0.03",
            "warmAfterDays": "30",
            "coldAfterDays": "90",
            "archiveAfterDays": "180",
            "expireAfterDays": "0"
          }
        }
      }
    ]
  },
  "bi-dashboard-query-cost-calculator": {
    "articles": [
      {
        "slug": "bi-dashboard-performance-semantic-layer",
        "title": "BI Dashboard Performance: Fixing Slow Dashboards at the Semantic Layer"
      },
      {
        "slug": "dashboard-cost-optimisation-snowflake-bi-query-governance",
        "title": "Dashboard Cost Optimisation: BI Concurrency, Caching and Warehouse Choice on Snowflake"
      }
    ],
    "examples": [
      {
        "id": "exec-dashboards",
        "label": "Exec dashboards",
        "state": {
          "v": {
            "dashboards": "25",
            "queriesPerDashboardPerDay": "400",
            "daysPerMonth": "22",
            "gbScannedPerQuery": "2",
            "resultCacheHitPct": "40",
            "biCacheHitPct": "50",
            "costPerTbScanned": "6.25",
            "cacheCostMonthly": "200"
          }
        }
      },
      {
        "id": "no-cache-heavy-scans",
        "label": "No cache, heavy scans",
        "state": {
          "v": {
            "dashboards": "10",
            "queriesPerDashboardPerDay": "1000",
            "daysPerMonth": "30",
            "gbScannedPerQuery": "20",
            "resultCacheHitPct": "0",
            "biCacheHitPct": "0",
            "costPerTbScanned": "6.25",
            "cacheCostMonthly": "0"
          }
        }
      },
      {
        "id": "extract-heavy-bi",
        "label": "Extract-heavy BI",
        "state": {
          "v": {
            "dashboards": "60",
            "queriesPerDashboardPerDay": "200",
            "daysPerMonth": "22",
            "gbScannedPerQuery": "1",
            "resultCacheHitPct": "30",
            "biCacheHitPct": "85",
            "costPerTbScanned": "6.25",
            "cacheCostMonthly": "500"
          }
        }
      }
    ]
  },
  "great-expectations-suite-generator": {
    "articles": [
      {
        "slug": "great-expectations-vs-sodacl-data-quality-comparison",
        "title": "Great Expectations vs SodaCL: A Practitioner Data Quality Comparison"
      },
      {
        "slug": "sodacl-data-quality-checks-snowflake-dbt",
        "title": "SodaCL Data Quality Checks on Snowflake and dbt: A Production Setup"
      }
    ],
    "examples": [
      {
        "id": "orders-fact",
        "label": "Orders fact",
        "state": {
          "v": {
            "suiteName": "orders_suite",
            "table": "analytics.orders",
            "rowCountMin": "1000",
            "rowCountMax": "",
            "notNullColumns": "order_id, customer_id, ordered_at",
            "uniqueColumns": "order_id",
            "schemaColumns": "order_id: bigint\ncustomer_id: bigint\nstatus: varchar\namount: decimal",
            "acceptedValues": "status: placed, paid, shipped, cancelled",
            "ranges": "amount: 0-100000"
          }
        }
      },
      {
        "id": "staging-load",
        "label": "Staging load",
        "state": {
          "v": {
            "suiteName": "staging_events_suite",
            "table": "staging.events",
            "rowCountMin": "1",
            "rowCountMax": "",
            "notNullColumns": "event_id, received_at",
            "uniqueColumns": "",
            "schemaColumns": "event_id: varchar\nreceived_at: timestamp",
            "acceptedValues": "",
            "ranges": ""
          }
        }
      },
      {
        "id": "dimension",
        "label": "Dimension",
        "state": {
          "v": {
            "suiteName": "dim_customer_suite",
            "table": "analytics.dim_customer",
            "rowCountMin": "100",
            "rowCountMax": "10000000",
            "notNullColumns": "customer_id",
            "uniqueColumns": "customer_id",
            "schemaColumns": "customer_id: bigint\nsegment: varchar",
            "acceptedValues": "segment: retail, wholesale, partner",
            "ranges": ""
          }
        }
      }
    ]
  },
  "referential-integrity-checker": {
    "articles": [
      {
        "slug": "reconciliation-checks-snowflake-control-totals-tie-outs",
        "title": "Reconciliation Checks on Snowflake: Control Totals, Tie-Outs and Tolerances That Actually Catch Loss"
      },
      {
        "slug": "grain-and-join-fanout-sql-duplicate-rows-metrics",
        "title": "Grain and Join Fanout in SQL: How Duplicate Rows Corrupt Metrics"
      }
    ],
    "examples": [
      {
        "id": "orders-vs-customers",
        "label": "Orders vs customers",
        "state": {
          "v": {
            "parentTable": "customers",
            "childTable": "orders",
            "parentKey": "customer_id",
            "childKey": "customer_id",
            "parentCsv": "customer_id,name\n1,Ada\n2,Grace\n3,Linus",
            "childCsv": "order_id,customer_id,amount\n101,1,50\n102,2,75\n103,99,20\n104,,10"
          }
        }
      },
      {
        "id": "clean-reference",
        "label": "Clean reference",
        "state": {
          "v": {
            "parentTable": "products",
            "childTable": "order_items",
            "parentKey": "sku",
            "childKey": "sku",
            "parentCsv": "sku,title\nA1,Widget\nB2,Gadget",
            "childCsv": "order_id,sku\n1,A1\n2,B2\n3,A1"
          }
        }
      },
      {
        "id": "duplicate-parents",
        "label": "Duplicate parents",
        "state": {
          "v": {
            "parentTable": "dim_store",
            "childTable": "sales",
            "parentKey": "store_id",
            "childKey": "store_id",
            "parentCsv": "store_id,city\n10,Pune\n10,Pune\n20,Goa",
            "childCsv": "sale_id,store_id\n1,10\n2,30"
          }
        }
      }
    ]
  },
  "data-contract-generator": {
    "articles": [
      {
        "slug": "consumer-driven-data-contract-testing",
        "title": "Consumer-Driven Data Contract Testing: Let Downstream Teams Define 'Breaking'"
      },
      {
        "slug": "data-contracts-dbt-model-contracts-ci-breaking-changes",
        "title": "Data Contracts That Fail the Build: dbt Model Contracts, CI Gates and a Breaking-Change Policy"
      }
    ],
    "examples": [
      {
        "id": "orders-daily",
        "label": "Orders daily",
        "state": {
          "v": {
            "name": "orders-daily",
            "version": "1.0.0",
            "owner": "commerce-data",
            "domain": "commerce",
            "table": "analytics.orders",
            "freshnessSlaHours": "6",
            "rowCountMin": "1000",
            "classification": "internal",
            "consumers": "finance-reporting, growth-analytics",
            "schemaColumns": "order_id: bigint: required\ncustomer_id: bigint: required\nstatus: varchar: required\namount: decimal\nordered_at: timestamp: required",
            "notNullColumns": "order_id, customer_id",
            "uniqueColumns": "order_id"
          }
        }
      },
      {
        "id": "events-stream",
        "label": "Events stream",
        "state": {
          "v": {
            "name": "product-events",
            "version": "2.1.0",
            "owner": "platform-data",
            "domain": "product",
            "table": "events.product_events",
            "freshnessSlaHours": "1",
            "rowCountMin": "10000",
            "classification": "confidential",
            "consumers": "product-analytics",
            "schemaColumns": "event_id: varchar: required\nevent_name: varchar: required\noccurred_at: timestamp: required",
            "notNullColumns": "event_id, event_name",
            "uniqueColumns": "event_id"
          }
        }
      },
      {
        "id": "reference-data",
        "label": "Reference data",
        "state": {
          "v": {
            "name": "country-codes",
            "version": "1.0.0",
            "owner": "reference-data",
            "domain": "reference",
            "table": "ref.country_codes",
            "freshnessSlaHours": "",
            "rowCountMin": "200",
            "classification": "public",
            "consumers": "",
            "schemaColumns": "code: varchar: required\nname: varchar: required",
            "notNullColumns": "code",
            "uniqueColumns": "code"
          }
        }
      }
    ]
  },
  "anomaly-threshold-calculator": {
    "articles": [
      {
        "slug": "snowflake-cost-anomaly-detection-account-usage-alerts",
        "title": "Snowflake Cost Anomaly Detection With ACCOUNT_USAGE: Catching the Runaway Query Early"
      },
      {
        "slug": "data-freshness-sla-alert-design",
        "title": "Data Freshness SLAs That People Trust: Thresholds, Alert Fatigue and Ownership"
      }
    ],
    "examples": [
      {
        "id": "daily-row-count",
        "label": "Daily row count",
        "state": {
          "v": {
            "series": "102340\n99870\n101205\n104560\n100890\n67000\n68500\n103210\n102015\n101760\n105340\n100420\n99010\n102980",
            "zThreshold": "3",
            "iqrMultiplier": "1.5"
          }
        }
      },
      {
        "id": "null-skewed",
        "label": "Null % (skewed)",
        "state": {
          "v": {
            "series": "0.4\n0.5\n0.3\n0.6\n0.4\n0.5\n4.8\n0.4\n0.3\n0.5\n0.6\n0.4\n0.5\n0.3",
            "zThreshold": "3",
            "iqrMultiplier": "1.5"
          }
        }
      },
      {
        "id": "freshness-minutes",
        "label": "Freshness minutes",
        "state": {
          "v": {
            "series": "42\n38\n45\n51\n39\n44\n47\n120\n41\n43\n39\n46\n48\n40",
            "zThreshold": "2.5",
            "iqrMultiplier": "1.5"
          }
        }
      }
    ]
  },
  "json-schema-inference-validator": {
    "articles": [
      {
        "slug": "kafka-schema-registry-avro-schema-evolution-compatibility",
        "title": "Kafka Schema Registry and Avro Evolution: Compatibility Without Breaking Consumers"
      },
      {
        "slug": "schema-drift-data-pipelines-guide",
        "title": "Schema Drift: The Quiet Way Data Pipelines Break"
      }
    ],
    "examples": [
      {
        "id": "api-orders",
        "label": "API orders",
        "state": {
          "v": {
            "samples": "{\"order_id\":101,\"email\":\"a@example.com\",\"total\":49.5,\"currency\":\"INR\",\"items\":[{\"sku\":\"x1\",\"qty\":2}],\"coupon\":null}\n{\"order_id\":102,\"email\":\"b@example.com\",\"total\":12,\"currency\":\"INR\",\"items\":[{\"sku\":\"y9\",\"qty\":1}]}\n{\"order_id\":103,\"email\":\"c@example.com\",\"total\":99.99,\"currency\":\"USD\",\"items\":[],\"coupon\":\"FEST10\"}",
            "payload": "{\"order_id\":\"104\",\"email\":\"not-an-email\",\"total\":10,\"currency\":\"INR\",\"items\":[],\"surprise\":true}",
            "schemaOverride": "",
            "requiredThreshold": "100",
            "enumMax": "5",
            "additionalProperties": "deny",
            "detectFormats": "on",
            "title": "orders event"
          }
        }
      },
      {
        "id": "cdc-change-event",
        "label": "CDC change event",
        "state": {
          "v": {
            "samples": "{\"op\":\"c\",\"ts_ms\":1766000000000,\"after\":{\"id\":1,\"status\":\"new\"}}\n{\"op\":\"u\",\"ts_ms\":1766000060000,\"before\":{\"id\":1,\"status\":\"new\"},\"after\":{\"id\":1,\"status\":\"paid\"}}\n{\"op\":\"d\",\"ts_ms\":1766000120000,\"before\":{\"id\":1,\"status\":\"paid\"},\"after\":null}",
            "payload": "{\"op\":\"u\",\"ts_ms\":1766000180000,\"after\":{\"id\":2,\"status\":\"paid\"}}",
            "schemaOverride": "",
            "requiredThreshold": "100",
            "enumMax": "5",
            "additionalProperties": "deny",
            "detectFormats": "on",
            "title": "cdc event"
          }
        }
      },
      {
        "id": "webhook-lenient",
        "label": "Webhook (lenient)",
        "state": {
          "v": {
            "samples": "[{\"event\":\"ping\",\"id\":\"550e8400-e29b-41d4-a716-446655440000\"},{\"event\":\"pong\",\"id\":\"550e8400-e29b-41d4-a716-446655440001\",\"meta\":{\"attempt\":2}}]",
            "payload": "{\"event\":\"ping\",\"id\":\"550e8400-e29b-41d4-a716-446655440002\",\"new_field\":1}",
            "schemaOverride": "",
            "requiredThreshold": "50",
            "enumMax": "0",
            "additionalProperties": "allow",
            "detectFormats": "on",
            "title": "webhook"
          }
        }
      }
    ]
  },
  "yaml-validator-converter": {
    "articles": [
      {
        "slug": "dbt-projects-snowflake-structure",
        "title": "Structuring dbt Projects in Snowflake: The Definitive Guide"
      },
      {
        "slug": "data-contracts-schema-registry-breaking-changes-producers-consumers",
        "title": "Data Contracts and Schema Registry: Stopping Breaking Changes at the Producer"
      }
    ],
    "examples": [
      {
        "id": "dbt-schema-yml",
        "label": "dbt schema.yml",
        "state": {
          "v": {
            "target": "json",
            "input": "version: 2\nmodels:\n  - name: fct_orders\n    description: \"Orders: one row per order\"\n    columns:\n      - name: order_id\n        tests: [unique, not_null]\n      - name: status\n        tests:\n          - accepted_values:\n              values: [placed, paid, shipped]\n"
          }
        }
      },
      {
        "id": "anchors-airflow-k8s-style",
        "label": "Anchors (Airflow/K8s style)",
        "state": {
          "v": {
            "target": "json",
            "input": "defaults: &defaults\n  retries: 3\n  retry_delay: 300\n  owner: data-eng\ntasks:\n  extract:\n    <<: *defaults\n    retries: 5\n  load:\n    <<: *defaults\n"
          }
        }
      },
      {
        "id": "broken-on-purpose",
        "label": "Broken on purpose",
        "state": {
          "v": {
            "target": "json",
            "input": "model:\n  name: fct_orders\n  name: fct_orders_v2\n  enabled: yes\n  sql: {{ ref(\"stg_orders\") }}\n"
          }
        }
      }
    ]
  },
  "iceberg-delta-metadata-inspector": {
    "articles": [
      {
        "slug": "delta-lake-vs-iceberg",
        "title": "Delta Lake vs Iceberg: Is Migrating Worth It?"
      },
      {
        "slug": "apache-iceberg-production-compaction-snapshots-partition-evolution",
        "title": "Apache Iceberg in Production: Compaction, Snapshots and Partition Evolution"
      }
    ],
    "examples": [
      {
        "id": "iceberg-sample",
        "label": "Iceberg sample",
        "state": {
          "v": {
            "input": "{\n  \"format-version\": 2,\n  \"table-uuid\": \"9f2c\u2026\",\n  \"location\": \"s3://lake/db/orders\",\n  \"last-sequence-number\": 14,\n  \"last-updated-ms\": 1766000000000,\n  \"schemas\": [\n    {\n      \"schema-id\": 0,\n      \"type\": \"struct\",\n      \"fields\": [\n        {\n          \"id\": 1,\n          \"name\": \"order_id\",\n          \"required\": true,\n          \"type\": \"long\"\n        },\n        {\n          \"id\": 2,\n          \"name\": \"amount\",\n          \"required\": false,\n          \"type\": \"decimal(12,2)\"\n        },\n        {\n          \"id\": 3,\n          \"name\": \"ordered_at\",\n          \"required\": true,\n          \"type\": \"timestamptz\"\n        }\n      ]\n    },\n    {\n      \"schema-id\": 1,\n      \"type\": \"struct\",\n      \"fields\": [\n        {\n          \"id\": 1,\n          \"name\": \"order_id\",\n          \"required\": true,\n          \"type\": \"long\"\n        },\n        {\n          \"id\": 2,\n          \"name\": \"amount\",\n          \"required\": false,\n          \"type\": \"decimal(14,2)\"\n        },\n        {\n          \"id\": 3,\n          \"name\": \"ordered_at\",\n          \"required\": true,\n          \"type\": \"timestamptz\"\n        },\n        {\n          \"id\": 4,\n          \"name\": \"channel\",\n          \"required\": false,\n          \"type\": \"string\"\n        }\n      ]\n    }\n  ],\n  \"current-schema-id\": 1,\n  \"partition-specs\": [\n    {\n      \"spec-id\": 0,\n      \"fields\": [\n        {\n          \"source-id\": 3,\n          \"field-id\": 1000,\n          \"name\": \"ordered_day\",\n          \"transform\": \"day\"\n        }\n      ]\n    }\n  ],\n  \"default-spec-id\": 0,\n  \"sort-orders\": [\n    {\n      \"order-id\": 0,\n      \"fields\": []\n    }\n  ],\n  \"default-sort-order-id\": 0,\n  \"properties\": {\n    \"write.format.default\": \"parquet\",\n    \"write.parquet.compression-codec\": \"zstd\"\n  },\n  \"current-snapshot-id\": 88213,\n  \"snapshots\": [\n    {\n      \"snapshot-id\": 77100,\n      \"timestamp-ms\": 1765900000000,\n      \"schema-id\": 0,\n      \"summary\": {\n        \"operation\": \"append\",\n        \"added-data-files\": \"12\",\n        \"added-records\": \"480000\",\n        \"total-records\": \"480000\",\n        \"total-files-size\": \"91200000\"\n      }\n    },\n    {\n      \"snapshot-id\": 88213,\n      \"parent-snapshot-id\": 77100,\n      \"timestamp-ms\": 1766000000000,\n      \"schema-id\": 1,\n      \"summary\": {\n        \"operation\": \"append\",\n        \"added-data-files\": \"3\",\n        \"added-records\": \"95000\",\n        \"total-records\": \"575000\",\n        \"total-files-size\": \"109000000\"\n      }\n    }\n  ],\n  \"refs\": {\n    \"main\": {\n      \"snapshot-id\": 88213,\n      \"type\": \"branch\"\n    }\n  }\n}"
          }
        }
      },
      {
        "id": "delta-log-sample",
        "label": "Delta log sample",
        "state": {
          "v": {
            "input": "{\"protocol\":{\"minReaderVersion\":3,\"minWriterVersion\":7,\"readerFeatures\":[\"columnMapping\"],\"writerFeatures\":[\"columnMapping\",\"deletionVectors\"]}}\n{\"metaData\":{\"id\":\"a1b2\u2026\",\"format\":{\"provider\":\"parquet\",\"options\":{}},\"schemaString\":\"{\\\"type\\\":\\\"struct\\\",\\\"fields\\\":[{\\\"name\\\":\\\"order_id\\\",\\\"type\\\":\\\"long\\\",\\\"nullable\\\":false,\\\"metadata\\\":{}},{\\\"name\\\":\\\"amount\\\",\\\"type\\\":\\\"decimal(12,2)\\\",\\\"nullable\\\":true,\\\"metadata\\\":{}},{\\\"name\\\":\\\"order_date\\\",\\\"type\\\":\\\"date\\\",\\\"nullable\\\":true,\\\"metadata\\\":{}}]}\",\"partitionColumns\":[\"order_date\"],\"configuration\":{\"delta.enableChangeDataFeed\":\"true\"},\"createdTime\":1765900000000}}\n{\"add\":{\"path\":\"order_date=2026-12-19/part-0001.parquet\",\"partitionValues\":{\"order_date\":\"2026-12-19\"},\"size\":8400000,\"modificationTime\":1766000000000,\"dataChange\":true,\"stats\":\"{\\\"numRecords\\\":120000}\"}}\n{\"add\":{\"path\":\"order_date=2026-12-19/part-0002.parquet\",\"partitionValues\":{\"order_date\":\"2026-12-19\"},\"size\":610000,\"modificationTime\":1766000100000,\"dataChange\":true,\"stats\":\"{\\\"numRecords\\\":9000}\"}}\n{\"remove\":{\"path\":\"order_date=2026-12-18/part-0000.parquet\",\"deletionTimestamp\":1766000200000,\"dataChange\":true}}\n{\"commitInfo\":{\"timestamp\":1766000200000,\"operation\":\"MERGE\",\"operationParameters\":{\"predicate\":\"target.order_id = source.order_id\"},\"engineInfo\":\"Apache-Spark/3.5\"}}"
          }
        }
      },
      {
        "id": "paste-your-own",
        "label": "Paste your own",
        "state": {
          "v": {
            "input": ""
          }
        }
      }
    ]
  },
  "ndjson-converter": {
    "articles": [
      {
        "slug": "parquet-vs-orc-vs-avro-file-format-choice",
        "title": "Parquet vs ORC vs Avro: Choosing a File Format by Access Pattern"
      },
      {
        "slug": "python-api-ingestion-snowflake-pagination-retries-idempotent-loads",
        "title": "Python API Ingestion into Snowflake: Pagination, Retries, Idempotent Loads"
      }
    ],
    "examples": [
      {
        "id": "ndjson-csv-with-a-bad-line",
        "label": "NDJSON \u2192 CSV (with a bad line)",
        "state": {
          "v": {
            "mode": "ndjson-to-csv",
            "flatten": "on",
            "input": "{\"order_id\":101,\"user\":{\"name\":\"Asha\",\"city\":\"Pune\"},\"total\":49.5,\"tags\":[\"new\"]}\n{\"order_id\":102,\"user\":{\"name\":\"Ravi\",\"city\":\"Hyd\"},\"total\":12}\n{\"order_id\":103,\"user\": BROKEN\n{\"order_id\":104,\"user\":{\"name\":\"Meera\",\"city\":\"Pune\"},\"total\":99.99,\"coupon\":\"FEST10\"}"
          }
        }
      },
      {
        "id": "json-array-ndjson",
        "label": "JSON array \u2192 NDJSON",
        "state": {
          "v": {
            "mode": "json-to-ndjson",
            "flatten": "on",
            "input": "[\n  {\"event\":\"click\",\"ts\":1766000000},\n  {\"event\":\"view\",\"ts\":1766000060}\n]"
          }
        }
      },
      {
        "id": "csv-ndjson",
        "label": "CSV \u2192 NDJSON",
        "state": {
          "v": {
            "mode": "csv-to-ndjson",
            "flatten": "on",
            "input": "order_id,customer,total,paid\n101,\"Asha, A.\",49.5,true\n102,Ravi,12,false"
          }
        }
      }
    ]
  },
  "spark-skew-shuffle-estimator": {
    "articles": [
      {
        "slug": "pyspark-joins-shuffle-skew-broadcast-salt",
        "title": "PySpark Joins Explained: Shuffle, Skew, Broadcast and Salting"
      },
      {
        "slug": "duckdb-vs-spark-when-to-switch",
        "title": "DuckDB vs Spark: When to Switch Engines"
      }
    ],
    "examples": [
      {
        "id": "hot-customer-join",
        "label": "Hot customer join",
        "state": {
          "v": {
            "totalGB": "200",
            "rowsMillions": "800",
            "distinctKeys": "50000",
            "hottestKeyPct": "35",
            "shufflePartitions": "200",
            "totalCores": "64",
            "targetPartitionMB": "128",
            "smallSideGB": "40"
          }
        }
      },
      {
        "id": "null-key-pile-up",
        "label": "Null-key pile-up",
        "state": {
          "v": {
            "totalGB": "60",
            "rowsMillions": "300",
            "distinctKeys": "120000",
            "hottestKeyPct": "18",
            "shufflePartitions": "200",
            "totalCores": "32",
            "targetPartitionMB": "128",
            "smallSideGB": "2"
          }
        }
      },
      {
        "id": "healthy-shuffle",
        "label": "Healthy shuffle",
        "state": {
          "v": {
            "totalGB": "25",
            "rowsMillions": "100",
            "distinctKeys": "900000",
            "hottestKeyPct": "0.4",
            "shufflePartitions": "200",
            "totalCores": "32",
            "targetPartitionMB": "128",
            "smallSideGB": "0.2"
          }
        }
      }
    ]
  },
  "debezium-cdc-config-generator": {
    "articles": [
      {
        "slug": "debezium-cdc-postgres-to-snowflake-kafka-connect",
        "title": "Debezium CDC from Postgres to Snowflake: Snapshot, WAL Streaming, Deletes and Replay"
      },
      {
        "slug": "cdc-snapshot-to-binlog-handoff-watermark-architecture",
        "title": "Lock-Free CDC Snapshot-to-Binlog Handoff: Architecture & Python Guide"
      }
    ],
    "examples": [
      {
        "id": "postgres-orders",
        "label": "Postgres orders",
        "state": {
          "v": {
            "source": "postgres",
            "name": "orders-cdc",
            "hostname": "db.internal",
            "port": "5432",
            "user": "debezium",
            "dbname": "appdb",
            "topicPrefix": "prod",
            "tables": "public.orders\npublic.customers",
            "snapshotMode": "initial",
            "format": "avro",
            "schemaRegistry": "http://schema-registry:8081",
            "unwrap": "on",
            "deleteMode": "rewrite",
            "tombstones": "on",
            "decimalMode": "string",
            "slotName": "",
            "publication": "",
            "serverId": "",
            "bootstrap": ""
          }
        }
      },
      {
        "id": "mysql-inventory",
        "label": "MySQL inventory",
        "state": {
          "v": {
            "source": "mysql",
            "name": "inventory-cdc",
            "hostname": "mysql.internal",
            "port": "3306",
            "user": "debezium",
            "dbname": "inventory",
            "topicPrefix": "mysql",
            "tables": "inventory.products\ninventory.stock",
            "snapshotMode": "initial",
            "format": "json",
            "schemaRegistry": "",
            "unwrap": "on",
            "deleteMode": "rewrite",
            "tombstones": "on",
            "decimalMode": "string",
            "slotName": "",
            "publication": "",
            "serverId": "184054",
            "bootstrap": "kafka:9092"
          }
        }
      },
      {
        "id": "raw-envelope-audit",
        "label": "Raw envelope (audit)",
        "state": {
          "v": {
            "source": "postgres",
            "name": "audit-cdc",
            "hostname": "db.internal",
            "port": "5432",
            "user": "debezium",
            "dbname": "appdb",
            "topicPrefix": "raw",
            "tables": "public.payments",
            "snapshotMode": "when_needed",
            "format": "avro",
            "schemaRegistry": "http://schema-registry:8081",
            "unwrap": "off",
            "deleteMode": "rewrite",
            "tombstones": "on",
            "decimalMode": "precise",
            "slotName": "",
            "publication": "",
            "serverId": "",
            "bootstrap": ""
          }
        }
      }
    ]
  },
  "kafka-connect-config-generator": {
    "articles": [
      {
        "slug": "kafka-to-snowflake-connector-snowpipe-streaming-exactly-once",
        "title": "Kafka to Snowflake: Connector, Snowpipe Streaming and the Exactly-Once Reality"
      },
      {
        "slug": "debezium-cdc-postgres-to-snowflake-kafka-connect",
        "title": "Debezium CDC from Postgres to Snowflake: Snapshot, WAL Streaming, Deletes and Replay"
      }
    ],
    "examples": [
      {
        "id": "jdbc-sink-upsert",
        "label": "JDBC sink upsert",
        "state": {
          "v": {
            "type": "jdbc-sink",
            "name": "orders-sink",
            "topics": "orders",
            "tasksMax": "4",
            "format": "avro",
            "schemaRegistry": "http://schema-registry:8081",
            "jdbcUrl": "jdbc:postgresql://warehouse.internal:5432/analytics",
            "user": "connect_writer",
            "tableWhitelist": "",
            "jdbcMode": "timestamp+incrementing",
            "incrementingColumn": "id",
            "timestampColumn": "updated_at",
            "topicPrefix": "jdbc-",
            "insertMode": "upsert",
            "pkMode": "record_key",
            "pkFields": "id",
            "autoCreate": "off",
            "deleteEnabled": "on",
            "bucket": "",
            "region": "ap-south-1",
            "s3Format": "parquet",
            "flushSize": "10000",
            "esUrl": "",
            "smts": "flatten,extract-key",
            "dlq": "on"
          }
        }
      },
      {
        "id": "s3-sink-parquet-lake",
        "label": "S3 sink (Parquet lake)",
        "state": {
          "v": {
            "type": "s3-sink",
            "name": "events-to-lake",
            "topics": "clickstream",
            "tasksMax": "6",
            "format": "avro",
            "schemaRegistry": "http://schema-registry:8081",
            "jdbcUrl": "",
            "user": "",
            "tableWhitelist": "",
            "jdbcMode": "timestamp+incrementing",
            "incrementingColumn": "id",
            "timestampColumn": "updated_at",
            "topicPrefix": "jdbc-",
            "insertMode": "upsert",
            "pkMode": "record_key",
            "pkFields": "id",
            "autoCreate": "off",
            "deleteEnabled": "off",
            "bucket": "lake-raw",
            "region": "ap-south-1",
            "s3Format": "parquet",
            "flushSize": "50000",
            "esUrl": "",
            "smts": "",
            "dlq": "on"
          }
        }
      },
      {
        "id": "jdbc-source-polling",
        "label": "JDBC source polling",
        "state": {
          "v": {
            "type": "jdbc-source",
            "name": "dim-source",
            "topics": "",
            "tasksMax": "2",
            "format": "json",
            "schemaRegistry": "",
            "jdbcUrl": "jdbc:postgresql://db.internal:5432/appdb",
            "user": "connect_reader",
            "tableWhitelist": "public.customers,public.products",
            "jdbcMode": "timestamp+incrementing",
            "incrementingColumn": "id",
            "timestampColumn": "updated_at",
            "topicPrefix": "jdbc-",
            "insertMode": "upsert",
            "pkMode": "record_key",
            "pkFields": "id",
            "autoCreate": "off",
            "deleteEnabled": "off",
            "bucket": "",
            "region": "ap-south-1",
            "s3Format": "parquet",
            "flushSize": "10000",
            "esUrl": "",
            "smts": "",
            "dlq": "on"
          }
        }
      }
    ]
  },
  "streaming-window-watermark-calculator": {
    "articles": [
      {
        "slug": "apache-flink-watermarks-state-checkpoints-data-engineers",
        "title": "Apache Flink for Data Engineers: Watermarks, State and Checkpoints Explained"
      },
      {
        "slug": "spark-structured-streaming-watermarks-late-data-state",
        "title": "Spark Structured Streaming Watermarks: Late Data, State and Output Modes Explained"
      }
    ],
    "examples": [
      {
        "id": "tumbling-10m",
        "label": "Tumbling 10m",
        "state": {
          "v": {
            "windowType": "tumbling",
            "sizeMinutes": "10",
            "slideMinutes": "5",
            "gapMinutes": "15",
            "watermarkMinutes": "2",
            "latenessMinutes": "5",
            "eventMinutes": "37",
            "maxSeenMinutes": "45"
          }
        }
      },
      {
        "id": "sliding-10m-5m",
        "label": "Sliding 10m / 5m",
        "state": {
          "v": {
            "windowType": "sliding",
            "sizeMinutes": "10",
            "slideMinutes": "5",
            "gapMinutes": "15",
            "watermarkMinutes": "2",
            "latenessMinutes": "0",
            "eventMinutes": "37",
            "maxSeenMinutes": "45"
          }
        }
      },
      {
        "id": "session-gap-15m",
        "label": "Session gap 15m",
        "state": {
          "v": {
            "windowType": "session",
            "sizeMinutes": "10",
            "slideMinutes": "5",
            "gapMinutes": "15",
            "watermarkMinutes": "5",
            "latenessMinutes": "10",
            "eventMinutes": "37",
            "maxSeenMinutes": "52"
          }
        }
      }
    ]
  },
  "retention-purge-sql-generator": {
    "articles": [
      {
        "slug": "snowflake-time-travel-fail-safe",
        "title": "Snowflake Time Travel vs. Fail-safe: What Gets Recovered and When"
      },
      {
        "slug": "india-dpdp-act-data-engineers-consent-purpose-erasure-design",
        "title": "DPDP Act for Data Engineers in India: Consent, Purpose and Erasure Design"
      }
    ],
    "examples": [
      {
        "id": "snowflake-events-1-year",
        "label": "Snowflake events, 1 year",
        "state": {
          "v": {
            "dialect": "snowflake",
            "table": "analytics.events",
            "dateColumn": "event_date",
            "retentionDays": "365",
            "batchDays": "30",
            "archiveTable": "analytics.events_archive",
            "legalHoldColumn": "legal_hold"
          }
        }
      },
      {
        "id": "bigquery-partitioned",
        "label": "BigQuery partitioned",
        "state": {
          "v": {
            "dialect": "bigquery",
            "table": "project.dataset.events",
            "dateColumn": "event_date",
            "retentionDays": "90",
            "batchDays": "7",
            "archiveTable": "",
            "legalHoldColumn": ""
          }
        }
      },
      {
        "id": "delta-databricks",
        "label": "Delta / Databricks",
        "state": {
          "v": {
            "dialect": "databricks",
            "table": "lake.bronze.clickstream",
            "dateColumn": "event_date",
            "retentionDays": "180",
            "batchDays": "14",
            "archiveTable": "",
            "legalHoldColumn": "legal_hold"
          }
        }
      }
    ]
  },
  "openlineage-event-generator": {
    "articles": [
      {
        "slug": "data-lineage-openlineage-queryable-incident-tool",
        "title": "Data Lineage With OpenLineage: From Diagram to Incident Tool"
      },
      {
        "slug": "dbt-column-lineage-browser-select-star-limits",
        "title": "Building a dbt Column Lineage Browser in the Browser: What select * Breaks"
      }
    ],
    "examples": [
      {
        "id": "airflow-task-completes",
        "label": "Airflow task completes",
        "state": {
          "v": {
            "mode": "generate",
            "eventType": "COMPLETE",
            "namespace": "airflow://prod",
            "jobName": "orders_daily.load_orders",
            "runId": "3f6b2c8e-7a1d-4e5f-9b0c-1d2e3f4a5b6c",
            "eventTime": "2026-12-20T10:15:00Z",
            "inputsText": "s3://raw-bucket/orders/",
            "outputsText": "snowflake://myaccount:ANALYTICS.MART.ORDERS",
            "schemaFieldsText": "order_id:NUMBER\ncustomer_id:NUMBER\norder_total:FLOAT",
            "nominalStart": "2026-12-20T00:00:00Z",
            "nominalEnd": "2026-12-21T00:00:00Z",
            "parentRunId": "",
            "parentJob": "",
            "errorMessage": "",
            "validateText": ""
          }
        }
      },
      {
        "id": "dbt-model-fails",
        "label": "dbt model fails",
        "state": {
          "v": {
            "mode": "generate",
            "eventType": "FAIL",
            "namespace": "dbt://analytics",
            "jobName": "model.analytics.fct_orders",
            "runId": "8a1d4e5f-9b0c-4d2e-8f3a-5b6c7d8e9f0a",
            "eventTime": "2026-12-20T11:02:00Z",
            "inputsText": "snowflake://myaccount:ANALYTICS.STAGING.STG_ORDERS",
            "outputsText": "snowflake://myaccount:ANALYTICS.MART.FCT_ORDERS",
            "schemaFieldsText": "",
            "nominalStart": "",
            "nominalEnd": "",
            "parentRunId": "",
            "parentJob": "",
            "errorMessage": "Database Error: column CUSTOMER_ID does not exist",
            "validateText": ""
          }
        }
      },
      {
        "id": "validate-a-broken-event",
        "label": "Validate a broken event",
        "state": {
          "v": {
            "mode": "validate",
            "eventType": "COMPLETE",
            "namespace": "",
            "jobName": "",
            "runId": "",
            "eventTime": "",
            "inputsText": "",
            "outputsText": "",
            "schemaFieldsText": "",
            "nominalStart": "",
            "nominalEnd": "",
            "parentRunId": "",
            "parentJob": "",
            "errorMessage": "",
            "validateText": "{\n  \"eventType\": \"DONE\",\n  \"eventTime\": \"yesterday\",\n  \"run\": { \"runId\": \"run-42\" },\n  \"job\": { \"name\": \"load_orders\" },\n  \"inputs\": [],\n  \"outputs\": [{ \"name\": \"ORDERS\" }]\n}"
          }
        }
      }
    ]
  },
  "access-matrix-auditor": {
    "articles": [
      {
        "slug": "snowflake-rbac-least-privilege-small-data-team-audit",
        "title": "Snowflake RBAC and Least Privilege: Roles a Small Data Team Can Audit"
      },
      {
        "slug": "snowflake-pii-masking-row-access-policies-design",
        "title": "PII Masking and Row Access Policies in Snowflake: A Design That Holds"
      }
    ],
    "examples": [
      {
        "id": "messy-warehouse",
        "label": "Messy warehouse",
        "state": {
          "v": {
            "text": "role,privilege,object_type,object_name,grant_option,last_used_days\nANALYST,SELECT,TABLE,PROD.MART.ORDERS,false,2\nANALYST,INSERT,TABLE,PROD.MART.ORDERS,false,400\nANALYST,ALL PRIVILEGES,TABLE,PROD.MART.CUSTOMERS,true,10\nPUBLIC,SELECT,TABLE,PROD.MART.ORDERS,false,\nETL_LOADER,INSERT,TABLE,PROD.RAW.ORDERS,false,1\nETL_LOADER,OWNERSHIP,TABLE,PROD.RAW.ORDERS,false,1\nREPORTING,SELECT,VIEW,PROD.MART.V_SALES,false,5\nREPORTING,SELECT,VIEW,PROD.MART.V_SALES,false,5\nACCOUNTADMIN,OWNERSHIP,DATABASE,PROD,false,"
          }
        }
      },
      {
        "id": "snowflake-show-grants-shape",
        "label": "Snowflake SHOW GRANTS shape",
        "state": {
          "v": {
            "text": "created_on,privilege,granted_on,name,granted_to,grantee_name,grant_option,granted_by\n2026-01-05,SELECT,TABLE,PROD.MART.ORDERS,ROLE,ANALYST,false,SECURITYADMIN\n2026-01-05,DELETE,TABLE,PROD.MART.ORDERS,ROLE,ANALYST,false,SECURITYADMIN\n2026-01-05,USAGE,DATABASE,PROD,ROLE,ANALYST,false,SECURITYADMIN"
          }
        }
      },
      {
        "id": "clean-matrix",
        "label": "Clean matrix",
        "state": {
          "v": {
            "text": "role,privilege,object_type,object_name\nANALYST,SELECT,TABLE,PROD.MART.ORDERS\nANALYST,USAGE,DATABASE,PROD\nETL_LOADER,INSERT,TABLE,PROD.RAW.ORDERS"
          }
        }
      }
    ]
  },
  "curl-to-python-converter": {
    "articles": [
      {
        "slug": "python-api-ingestion-snowflake-pagination-retries-idempotent-loads",
        "title": "Python API Ingestion into Snowflake: Pagination, Retries, Idempotent Loads"
      },
      {
        "slug": "data-pipelines-python",
        "title": "Mastering Python Data Pipelines: Extract from APIs & Databases, Load to S3 & Snowflake"
      }
    ],
    "examples": [
      {
        "id": "bearer-token-post",
        "label": "Bearer token POST",
        "state": {
          "v": {
            "mode": "curl-to-python",
            "text": "curl -X POST 'https://api.example.com/v1/orders?api_key=demo-key-123' \\\n  -H 'Authorization: Bearer demo-token-abc' \\\n  -H 'Content-Type: application/json' \\\n  -d '{\"customer_id\": 42, \"client_secret\": \"demo-secret\"}'"
          }
        }
      },
      {
        "id": "basic-auth-form",
        "label": "Basic auth + form",
        "state": {
          "v": {
            "mode": "curl-to-python",
            "text": "curl -u svc_loader:demo-password -d 'grant_type=client_credentials&scope=read' https://auth.example.com/oauth/token"
          }
        }
      },
      {
        "id": "python-back-to-curl",
        "label": "Python back to curl",
        "state": {
          "v": {
            "mode": "python-to-curl",
            "text": "response = requests.post(\"https://api.example.com/v1/events\", headers={\"Authorization\": \"Bearer demo\", \"Content-Type\": \"application/json\"}, json={\"event\": \"order_created\", \"api_key\": \"demo\"})"
          }
        }
      }
    ]
  },
  "pandas-to-sql-ddl-generator": {
    "articles": [
      {
        "slug": "pandas-vs-polars-vs-duckdb-data-engineering-python",
        "title": "Pandas vs Polars vs DuckDB for Data Engineering: Choosing the Local Engine"
      },
      {
        "slug": "python-for-data-engineers-essentials-honest-lab",
        "title": "Python for Data Engineers: The Essentials, Learned Honestly in a Lab"
      }
    ],
    "examples": [
      {
        "id": "df-dtypes-snowflake",
        "label": "df.dtypes \u2192 Snowflake",
        "state": {
          "v": {
            "dialect": "snowflake",
            "table": "ANALYTICS.STAGING.ORDERS",
            "primaryKey": "order_id",
            "ifNotExists": true,
            "text": "order_id            int64\ncustomer_id         Int64\norder_total         float64\nis_paid             boolean\nordered_at          datetime64[ns, Asia/Kolkata]\nstatus              object\ndtype: object"
          }
        }
      },
      {
        "id": "df-info-postgres",
        "label": "df.info() \u2192 Postgres",
        "state": {
          "v": {
            "dialect": "postgres",
            "table": "staging.events",
            "primaryKey": "",
            "ifNotExists": false,
            "text": "<class 'pandas.core.frame.DataFrame'>\nRangeIndex: 1000 entries, 0 to 999\nData columns (total 4 columns):\n #   Column      Non-Null Count  Dtype\n---  ------      --------------  -----\n 0   event_id    1000 non-null   int64\n 1   user_id     980 non-null    float64\n 2   event_name  1000 non-null   object\n 3   created_at  1000 non-null   datetime64[ns]\ndtypes: datetime64[ns](1), float64(1), int64(1), object(1)"
          }
        }
      },
      {
        "id": "csv-head-bigquery",
        "label": "CSV head \u2192 BigQuery",
        "state": {
          "v": {
            "dialect": "bigquery",
            "table": "analytics.orders",
            "primaryKey": "order_id",
            "ifNotExists": true,
            "text": "order_id,customer_code,order_total,is_paid,order_date\n1001,C-0042,1299.50,true,2026-12-20\n1002,C-0117,499.00,false,2026-12-20"
          }
        }
      }
    ]
  },
  "snowpark-dbt-python-model-generator": {
    "articles": [
      {
        "slug": "dbt-python-models-snowpark-when-sql-not-enough",
        "title": "dbt Python Models with Snowpark: When SQL Is Not Enough"
      },
      {
        "slug": "snowpark-vs-sql-snowflake-decision-guide",
        "title": "Snowpark vs SQL on Snowflake: A Practical Decision Guide"
      }
    ],
    "examples": [
      {
        "id": "dbt-dedupe-model",
        "label": "dbt dedupe model",
        "state": {
          "v": {
            "target": "dbt",
            "operation": "dedupe",
            "modelName": "fct_orders",
            "source": "stg_orders",
            "columns": "",
            "condition": "",
            "groupBy": "",
            "aggColumn": "",
            "aggFunc": "sum",
            "joinSource": "",
            "joinKey": "",
            "joinType": "left",
            "partitionBy": "order_id",
            "orderBy": "updated_at",
            "materialized": "table"
          }
        }
      },
      {
        "id": "snowpark-aggregate-job",
        "label": "Snowpark aggregate job",
        "state": {
          "v": {
            "target": "snowpark",
            "operation": "aggregate",
            "modelName": "daily_revenue",
            "source": "ANALYTICS.MART.ORDERS",
            "columns": "",
            "condition": "",
            "groupBy": "order_date, region",
            "aggColumn": "order_total",
            "aggFunc": "sum",
            "joinSource": "",
            "joinKey": "",
            "joinType": "left",
            "partitionBy": "",
            "orderBy": "",
            "materialized": "table"
          }
        }
      },
      {
        "id": "dbt-incremental-join",
        "label": "dbt incremental join",
        "state": {
          "v": {
            "target": "dbt",
            "operation": "join",
            "modelName": "orders_enriched",
            "source": "stg_orders",
            "columns": "order_id, customer_id, customer_name, order_total",
            "condition": "",
            "groupBy": "",
            "aggColumn": "",
            "aggFunc": "sum",
            "joinSource": "dim_customers",
            "joinKey": "customer_id",
            "joinType": "left",
            "partitionBy": "order_id",
            "orderBy": "updated_at",
            "materialized": "incremental"
          }
        }
      }
    ]
  },
  "grok-log-pattern-builder": {
    "articles": [
      {
        "slug": "on-call-data-pipeline-rotation-runbooks-alerts",
        "title": "On-Call for Data Pipelines: Rotations, Runbooks and Alerts That Do Not Burn People Out"
      },
      {
        "slug": "data-pipeline-incident-runbook-triage-communication-recovery",
        "title": "Data Pipeline Incident Runbook: Triage, Communication and Recovery"
      }
    ],
    "examples": [
      {
        "id": "apache-combined",
        "label": "Apache combined",
        "state": {
          "v": {
            "template": "apache",
            "sample": "203.0.113.7 - alice [20/Dec/2026:10:15:00 +0530] \"GET /orders?page=2 HTTP/1.1\" 200 4312 \"-\" \"curl/8.0\""
          }
        }
      },
      {
        "id": "app-log",
        "label": "App log",
        "state": {
          "v": {
            "template": "app",
            "sample": "2026-12-20T10:15:00.123Z ERROR orders.loader - failed to load batch 42: duplicate key"
          }
        }
      },
      {
        "id": "auto-detect-a-custom-line",
        "label": "Auto-detect a custom line",
        "state": {
          "v": {
            "template": "auto",
            "sample": "2026-12-20T10:15:00Z WARN 198.51.100.23 retry 3 of 5 for shard orders-eu"
          }
        }
      }
    ]
  },
  "cidr-network-policy-generator": {
    "articles": [
      {
        "slug": "snowflake-rbac-least-privilege-small-data-team-audit",
        "title": "Snowflake RBAC and Least Privilege: Roles a Small Data Team Can Audit"
      },
      {
        "slug": "snowflake-audit-logging-account-usage-governance",
        "title": "Snowflake Audit Logging with ACCOUNT_USAGE: Governance You Can Actually Query"
      }
    ],
    "examples": [
      {
        "id": "office-vpn-egress",
        "label": "Office + VPN egress",
        "state": {
          "v": {
            "policyName": "CORP_ALLOWLIST",
            "allowed": "203.0.113.0/25\n203.0.113.128/25\n198.51.100.9\n192.0.2.44/32",
            "blocked": ""
          }
        }
      },
      {
        "id": "with-a-blocked-range",
        "label": "With a blocked range",
        "state": {
          "v": {
            "policyName": "PROD_ALLOWLIST",
            "allowed": "203.0.113.0/24\n198.51.100.0/24",
            "blocked": "198.51.100.200/32"
          }
        }
      },
      {
        "id": "too-broad-see-warnings",
        "label": "Too broad (see warnings)",
        "state": {
          "v": {
            "policyName": "CORP_ALLOWLIST",
            "allowed": "10.0.0.0/8\n0.0.0.0/0",
            "blocked": ""
          }
        }
      }
    ]
  },
  "file-checksum-verifier": {
    "articles": [
      {
        "slug": "reconciliation-checks-snowflake-control-totals-tie-outs",
        "title": "Reconciliation Checks on Snowflake: Control Totals, Tie-Outs and Tolerances That Actually Catch Loss"
      },
      {
        "slug": "idempotent-replay-design-reprocessing-without-duplicating-gold",
        "title": "Idempotent Replay Design: Reprocessing a Day Without Duplicating Gold"
      }
    ],
    "examples": [
      {
        "id": "verify-one-file",
        "label": "Verify one file",
        "state": {
          "v": {
            "mode": "single",
            "algorithm": "sha256",
            "expected": "",
            "manifest": ""
          }
        }
      },
      {
        "id": "verify-a-manifest",
        "label": "Verify a manifest",
        "state": {
          "v": {
            "mode": "manifest",
            "algorithm": "sha256",
            "expected": "",
            "manifest": "# paste your sha256sum manifest, then select the files\n# e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  empty.txt"
          }
        }
      },
      {
        "id": "generate-a-manifest",
        "label": "Generate a manifest",
        "state": {
          "v": {
            "mode": "generate",
            "algorithm": "sha256",
            "expected": "",
            "manifest": ""
          }
        }
      }
    ]
  },
  "uuid-ulid-generator": {
    "articles": [
      {
        "slug": "dbt-unit-test-join-leading-zero-lost-identifier",
        "title": "A dbt unit test for the join that kept every row and lost an identifier"
      },
      {
        "slug": "grain-and-join-fanout-sql-duplicate-rows-metrics",
        "title": "Grain and Join Fanout in SQL: How Duplicate Rows Corrupt Metrics"
      }
    ],
    "examples": [
      {
        "id": "10-uuid-v7-sortable",
        "label": "10 \u00d7 UUID v7 (sortable)",
        "state": {
          "v": {
            "kind": "uuid-v7",
            "count": "10",
            "uppercase": false,
            "inspect": ""
          }
        }
      },
      {
        "id": "10-ulid",
        "label": "10 \u00d7 ULID",
        "state": {
          "v": {
            "kind": "ulid",
            "count": "10",
            "uppercase": false,
            "inspect": ""
          }
        }
      },
      {
        "id": "inspect-an-id",
        "label": "Inspect an ID",
        "state": {
          "v": {
            "kind": "uuid-v4",
            "count": "5",
            "uppercase": false,
            "inspect": "019b3f79-b720-7707-8707-070707070707"
          }
        }
      }
    ]
  },
};

/** Articles for a tool, shaped for <ArticlesFirst items>. */
export function articlesForTool(slug) {
  return (TOOL_ARTICLE_LINKS[slug]?.articles || []).map((a) => ({
    href: `/articles/${a.slug}`,
    title: a.title,
    meta: 'Article',
  }));
}

/** Curated examples for a tool (possibly empty). */
export function examplesForTool(slug) {
  return TOOL_ARTICLE_LINKS[slug]?.examples || [];
}

/** One curated example by id, or null. */
export function exampleForTool(slug, exampleId) {
  return examplesForTool(slug).find((e) => e.id === exampleId) || null;
}

/**
 * Reverse map for article pages: tools this article should deep-link
 * into, each with its first curated example prefilled and ?from= set.
 * Only the first example per tool is offered on articles, so the block
 * stays a short, contextual shortlist rather than a directory.
 */
export function toolsForArticle(articleSlug) {
  const out = [];
  for (const [toolSlug, entry] of Object.entries(TOOL_ARTICLE_LINKS)) {
    if (!entry.articles.some((a) => a.slug === articleSlug)) continue;
    const example = entry.examples[0];
    out.push({
      toolSlug,
      exampleId: example?.id || null,
      label: example?.label || null,
      blurb: example?.blurb || null,
      href: buildToolDeepLink(toolSlug, { exampleId: example?.id, from: articleSlug }),
    });
  }
  return out;
}
