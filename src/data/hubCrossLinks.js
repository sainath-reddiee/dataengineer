// GENERATED from the 20 Dec 2026 internal-linking audit map
// (tools-cheatsheets.json, 1,122 proposals). Do not hand-edit entries;
// regenerate with the audit map. Each entry is [href, anchor, phase]
// where phase is 'now' or 'gate-open' — see src/lib/crossLinks.js for
// how phase + the AdSense gate decide what renders. Shipping the full
// map changes no robots meta and no sitemap entry.
import { visibleCrossLinks } from '../lib/crossLinks.js';

export const HUB_CROSS_LINKS = {
 "cheatsheetsHub": [
  [
   "/tools/snowflake-cost-calculator/",
   "Snowflake Cost Calculator",
   "now",
   "Full monthly spend estimator"
  ],
  [
   "/tools/sql-playground/",
   "SQL Playground",
   "now",
   "Run SQL in your browser"
  ],
  [
   "/tools/dbt-tests-generator/",
   "dbt Tests Generator",
   "gate-open",
   "schema.yml generic + singular SQL tests"
  ],
  [
   "/tools/airflow-dag-generator/",
   "Airflow DAG Generator",
   "gate-open",
   "TaskFlow + classic, Airflow 2.x / 3.x"
  ],
  [
   "/tools/databricks-cost-calculator/",
   "Databricks Cost Calculator",
   "now",
   "DBU-based lakehouse pricing"
  ],
  [
   "/tools/csv-to-sql/",
   "CSV → SQL Converter",
   "gate-open",
   "INSERT + CREATE TABLE from CSV"
  ],
  [
   "/tools/star-schema-generator/",
   "Star Schema Generator",
   "gate-open",
   "Grain-first fact/dim DDL + dbt YAML"
  ]
 ],
 "home": [
  [
   "/cheatsheets/snowflake-sql/",
   "Snowflake SQL Cheat Sheet",
   "now"
  ],
  [
   "/cheatsheets/dbt-commands/",
   "dbt Commands Cheat Sheet",
   "now"
  ]
 ],
 "toolsHub": [
  [
   "/cheatsheets/snowflake-sql/",
   "Snowflake SQL Cheat Sheet",
   "now"
  ],
  [
   "/cheatsheets/sql-window-functions/",
   "SQL Window Functions Cheat Sheet",
   "now"
  ],
  [
   "/cheatsheets/dbt-commands/",
   "dbt Commands Cheat Sheet",
   "now"
  ],
  [
   "/cheatsheets/airflow-essentials/",
   "Apache Airflow Cheat Sheet",
   "now"
  ],
  [
   "/cheatsheets/databricks/",
   "Databricks Cheat Sheet",
   "now"
  ],
  [
   "/cheatsheets/python-for-data-engineers/",
   "Python for Data Engineers Cheat Sheet",
   "now"
  ],
  [
   "/cheatsheets/data-modeling/",
   "Data Modeling Cheat Sheet",
   "now"
  ]
 ]
};

/** Visible hub/home cross-links: tools hub, cheat-sheets hub, homepage. */
export function hubCrossLinks() {
  return {
    toolsHub: visibleCrossLinks(HUB_CROSS_LINKS.toolsHub),
    cheatsheetsHub: visibleCrossLinks(HUB_CROSS_LINKS.cheatsheetsHub),
    home: visibleCrossLinks(HUB_CROSS_LINKS.home),
  };
}
