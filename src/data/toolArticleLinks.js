// Tool <-> article deep-link registry (19 Dec 2026) — single source of truth.
//
// Batch T2 (SQL/Snowflake tools) landed this registry with its six tools;
// the parallel feature build adds the remaining tools' entries additively.
// Example `state` keys are the page's own state keys (see useToolExample
// wiring in each page). Param scheme: see src/lib/tools/deepLink.js.
import { buildToolDeepLink } from '../lib/tools/deepLink.js';

export const TOOL_ARTICLE_LINKS = {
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
    "articles": [],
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
    "articles": [],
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
  }
};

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
