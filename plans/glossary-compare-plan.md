# Glossary and compare content plan

Status as of 2026-12-07. Covers the 50 glossary entries and 34 comparisons in `src/data/pseo/`.

## State after this pass

- All 84 entries rewritten in neutral voice. First-person claims, invented client stories and invented metrics (costs, percentages, user counts, GitHub stars) are removed.
- Every comparison now ends with a "When to switch (and when not to)" section and a "Quick decision table" (8 rows). 9 to 11 FAQs each.
- Every glossary entry now has how it works, when to use, when not to use, a fenced example, "Common misconceptions" and 8 to 9 FAQs.
- Size after the pass: median about 2,400 words per entry (was about 1,800).
- `node scripts/verifyPseoContent.js --strict` passes for all 84 and is part of the quality bar. Add it to `build:verify` once you are happy with the thresholds.
- Both sections are still noindexed (`ADSENSE_REVIEW_MODE = true`), so none of this is visible to Google or AdSense reviewers until you flip the gate.

## Facts the owner must verify before reopening to search

Agents corrected many errors from memory and softened claims they could not confirm. Check these against vendor docs, not against another model:

- Pricing and licensing: dbt platform rebrand and Team pricing, Fusion engine licence, Airbyte (Elastic License 2.0), Terraform BSL and OpenTofu, Redpanda licence, Power BI and Tableau editions. No vendor prices are stated anywhere; keep it that way or link to the vendor page.
- Acquisitions and ownership: Tobiko (SQLMesh) and Fivetran, Census and Fivetran, Tabular and Databricks, Ahana and IBM, Tecton, MotherDuck vs DuckDB Labs.
- Versions and behaviour: Airflow 3 (`schedule`, `catchup` default, `airflow.sdk` imports), Kafka 4.0 without ZooKeeper, Flink 2.0, Spark AQE and Mesos, pandas 3 defaults, Great Expectations 1.x API.
- Product naming: Delta Live Tables vs Lakeflow, Synapse vs Fabric, Kinesis Data Analytics vs Managed Service for Apache Flink, Azure Purview vs Microsoft Purview.
- Iceberg, Delta, Hudi: Snowflake write support by catalog mode, UniForm limits, Hudi metadata table default, Delta on S3 multi-writer coordination.
- Two external links to confirm: the Gartner link on data observability and the Snowflake provider registry namespace.

## Rule going forward

No first-person experience in programmatic pages unless it is real. If you have a genuine result (a migration, a benchmark, a failure), add it as a clearly labelled "From the field" block with the date, the setup and the number, and put your own name on it. One true measured example beats ten paragraphs of neutral explanation, and it is the signal AdSense and Google reviewers cannot get from a template.

## Reopening sequence after AdSense approval

1. Flip nothing at once. Reopen compare first, in batches of 8 to 10, because they target high-intent queries.
2. Start with pages that match Search Console demand: prefect vs airflow, airflow vs dagster, delta lake vs iceberg, snowflake vs databricks, snowflake vs bigquery, dbt vs sqlmesh. Check impressions after 3 to 4 weeks before opening the next batch.
3. Open glossary entries that carry a decision (table formats, data contracts, medallion, CDC, lakehouse) before pure definitions.
4. Link each open compare page to the matching hand-written article, as done for airflow-vs-prefect, so the article stays the primary page for the query.
5. Keep one URL per query. If a glossary entry and a compare page target the same phrase, point the weaker to the stronger.

## New pages worth adding (proposals, demand not yet measured)

Validate each against Search Console or a keyword tool before writing. Proposed from gaps in the current set.

Comparisons: dbt vs Airflow (they are complementary, high confusion), Parquet vs ORC vs Avro, Kafka vs RabbitMQ, ClickHouse vs Snowflake, Athena vs Trino, AWS Glue vs Databricks, Azure Data Factory vs Airflow, Postgres vs Snowflake for analytics, Spark vs Flink.

Glossary: idempotency, backfill, schema evolution, partitioning, data skew, watermark (streaming), exactly-once semantics, slowly changing dimension types in dbt, data product, semantic layer.

## Quality bar for each new page

- At least 1,500 words with the same sections as the rewritten pages.
- A decision table, 7 or more FAQs, one runnable example.
- Every external claim has a link to vendor docs, or is worded as general behaviour.
- No invented numbers, no first person without a real experience behind it.
