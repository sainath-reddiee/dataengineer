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
          "sql": "SELECT *\nFROM orders\nQUALIFY ROW_NUMBER() OVER (\n  PARTITION BY customer_id\n  ORDER BY ordered_at DESC\n) = 1;"
        }
      },
      {
        "id": "running-total",
        "label": "Running total by day",
        "blurb": "Window-function running total over daily revenue.",
        "state": {
          "sql": "SELECT order_date,\n       SUM(total) AS daily_revenue,\n       SUM(SUM(total)) OVER (ORDER BY order_date) AS running_revenue\nFROM orders\nGROUP BY order_date\nORDER BY order_date;"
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
        "title": "Airflow vs Prefect: Comparison Guide"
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
        "slug": "snowflake-dbt-projects-airflow-orchestration",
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
        "slug": "snowflake-dbt-projects-airflow-orchestration",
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
  }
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
