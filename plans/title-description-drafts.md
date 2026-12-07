# Title and description drafts for Money Queue posts

Drafted 2026-12-07 from the post content and the Search Console queries in the Money Queue export. Not applied: copy the ones you like into `src/data/seoOverrides.js`. Limits used: title 60 characters, description 155.

The two posts already handled (airflow-vs-prefect, snowflake-cortex-sense-context-runtime) are not repeated here.

| Post | Title (chars) | Description (chars) |
|---|---|---|
| `snowflake-cost-optimization-techniques-2026` | Snowflake Cost Optimization: Find Cost Drivers, Cut Spend (57) | Find your biggest Snowflake cost drivers with ACCOUNT_USAGE queries, then cut spend: warehouse sizing, auto-suspend, resource monitors and storage. (147) |
| `snowflake-parse-document-complete-guide-2026` | Snowflake AI_PARSE_DOCUMENT: LAYOUT vs OCR, Pricing, SQL (56) | How to use AI_PARSE_DOCUMENT in Snowflake: LAYOUT vs OCR mode, supported formats, page filtering, image extraction and billing, with SQL examples. (146) |
| `dbt-state-skip-unchanged-nodes` | dbt State Explained: state:modified, defer and CI Setup (55) | How dbt state works: compare against a saved manifest, select state:modified+, combine it with --defer, wire it into CI and fix it when it breaks. (146) |
| `open-semantic-interchange-snowflake-ai-problem-solved` | Open Semantic Interchange (OSI) Explained for Data Teams (56) | What Open Semantic Interchange is, who backs it, how the YAML spec works, and what it changes for semantic layers, BI tools and AI on Snowflake. (144) |
| `build-data-lakehouse-on-azure` | Azure Data Lakehouse: ADLS Gen2 and Databricks Build Guide (58) | Build a data lakehouse on Azure with ADLS Gen2, Azure Databricks, Delta Lake and Power BI: the architecture, the setup steps and the layers. (140) |
| `snowflake-cortex-ai-complete-guide-2026` | Snowflake Cortex AI and AI_COMPLETE: SQL Tutorial (49) | Learn Snowflake Cortex AI with runnable SQL: AI_COMPLETE and LLM functions, sentiment, embeddings, vector search, Document AI and cost control. (143) |
| `delta-lake-vs-iceberg` | Delta Lake vs Iceberg: Is Migrating Worth It? (45) | Delta Lake vs Apache Iceberg on engine support, partitioning and catalogs, plus what a Delta to Iceberg migration involves and where Snowflake fits. (148) |
| `snowflake-coco-desktop` | Snowflake CoCo Desktop: What It Is, Limits, Who Needs It (56) | What Snowflake CoCo Desktop is, how its data-native context works, where it falls short, and when data engineers should evaluate it. (132) |
| `databricks-unity-catalog-iceberg-2026` | Does Unity Catalog Support Iceberg Tables? 2026 Guide (53) | Yes, Unity Catalog can govern Iceberg tables. Managed tables, the two cross-engine APIs, federation, ABAC and the gotchas to know before committing. (148) |
| `snowflake-cortex-code-cost-control-2026` | Cortex Code Daily Credit Limits: Parameters and Setup (53) | Set the CORTEX_CODE_CLI and SNOWSIGHT daily estimated credit limits per user, see what happens at the limit and monitor usage in five steps. (140) |
| `snowflake-openflow-ai-data-ingestion-guide` | Snowflake OpenFlow vs Fivetran: Ingestion Compared (50) | Snowflake OpenFlow explained: architecture, REST API and CDC ingestion, Cortex document processing, and how it compares with Fivetran, dbt and Airflow. (151) |
| `duckdb-vs-spark-when-to-switch` | DuckDB vs Spark for Analytics: When to Switch (45) | When DuckDB is enough and when you need Spark: data size, cost, SQL ergonomics, migration triggers and gotchas, with a decision framework. (138) |

## Why each one, and what to check

### snowflake-cost-optimization-techniques-2026
- Queries: "how can we identify the biggest snowflake cost drivers?" (pos 8.2, 154 impr), "snowflake cost optimization" (pos 17.3)
- Check: Current title promises "40%" and the lead says "saved real teams 40%+". The post has no measured source for that. Drop it, or add the real before/after numbers.

### snowflake-parse-document-complete-guide-2026
- Queries: "snowflake ai_parse_document" and 4 variants, all pos 8 to 9.5, about 255 impressions combined
- Check: The post quotes about $0.04 per page and 1,000 invoices at about $40 a month. Check against Snowflake's current service table before keeping those numbers.

### dbt-state-skip-unchanged-nodes
- Queries: "dbt state" (pos 5.5, 186 impr, 0 clicks), "dbt state modified" (pos 8.6)
- Check: The body uses a hypothetical 400-model project, $1,200 and "87.5% faster". Label these as an illustrative scenario unless they are your measurements.

### open-semantic-interchange-snowflake-ai-problem-solved
- Queries: "open semantic interchange" (pos 6.6, 337 impr, 1 click), "osi semantic layer" (pos 5.0)
- Check: Current title uses "$1T Problem". The post gives no source for the figure. Keep it out of the title, and source it or soften it in the body.

### build-data-lakehouse-on-azure
- Queries: "azure data lakehouse" (pos 13.4), "azure lakehouse" (pos 17.1), "azure lake house" (pos 15.4)
- Check: Only about 1,200 words and no H2 sections of its own, so it is the thinnest post here. It needs depth to climb from page 2: medallion layers, a Fabric alternative, cost and security notes.

### snowflake-cortex-ai-complete-guide-2026
- Queries: "snowflake ai complete" (pos 11), "cortex complete" (pos 9.3), "snowflake cortex ai tutorial" (pos 8.3)
- Check: The post says "What We Built" in Part 5. Keep it only if those applications are real.

### delta-lake-vs-iceberg
- Queries: "is migrating from delta to iceberg worth it?" (pos 2.9, 83 impr, 0 clicks), "snowflake iceberg tables versus databricks delta" (pos 5.3)
- Check: Position is already 2.9 to 5.4 with no clicks, so this is a pure title and description win. The post has a "what it actually cost us" migration section: only keep first-person claims you can stand behind.

### snowflake-coco-desktop
- Queries: "coco desktop" (pos 11.6), "snowflake coco desktop" (pos 12.7)
- Check: One query is "coco desktop install developer tool". Add a short install and requirements section if you want that traffic.

### databricks-unity-catalog-iceberg-2026
- Queries: "does unity catalog support iceberg tables now?" (pos 10.4, 71 impr)
- Check: Put the direct answer in the first paragraph so the post can win the snippet for the question.

### snowflake-cortex-code-cost-control-2026
- Queries: CORTEX_CODE_SNOWSIGHT_DAILY_EST_CREDIT_LIMIT_PER_USER (pos 8.0), CORTEX_CODE_CLI_DAILY_EST_CREDIT_LIMIT_PER_USER (pos 6.4)
- Check: Searchers type the exact parameter names. Keep both names spelled out in a heading or code block, which the post does.

### snowflake-openflow-ai-data-ingestion-guide
- Queries: "snowflake openflow vs fivetran" (pos 17.6), "openflow schema changes" (pos 15.0)
- Check: There is no section on schema changes or a Fivetran head-to-head. Add one H2 for each to earn those two queries.

### duckdb-vs-spark-when-to-switch
- Queries: "spark versus duckdb for analytics?" (pos 10.1, 58 impr)
- Check: The post has "the cost math most teams never do". Make sure the numbers there are yours or clearly illustrative.
