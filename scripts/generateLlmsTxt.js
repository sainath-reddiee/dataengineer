// scripts/generateLlmsTxt.js — generates public/llms.txt (WS4 P0-3).
// Counts come from scripts/lib/siteCatalog.js, the same enumeration
// behind llms-full.txt / llm-sitemap.json, minus the 13 noindex
// mock-exam shells — so the llms total equals the sitemap total
// (asserted in scripts/verifyBatchB.js). Before this, llms.txt was
// hand-written and stale (2,263 total, 498 practice questions,
// non-slash URLs, "production-ready" overclaim covering lab tracks).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadSiteCatalog, catalogCounts, loadPracticeCatalog } from './lib/siteCatalog.js';
import { CITATION_RULES, citationFormats } from '../src/lib/citation.js';
import { authorEntitySummary } from '../src/lib/authorEntity.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_URL = 'https://dataengineerhub.blog';

function main() {
  const entries = loadSiteCatalog().filter((e) => !e.path.endsWith('/mock-exam'));
  const counts = catalogCounts(entries);
  const total = entries.length;
  // Detail counts are hub-exclusive (labelled as such in the copy).
  const detail = (section) => (counts[section] || 0) - 1;
  const practice = loadPracticeCatalog();
  const questions = practice.filter((e) => e.kind === 'question').length;
  const tracks = practice.filter((e) => e.kind === 'track').length;
  const today = new Date().toISOString().split('T')[0];

  const out = `# DataEngineer Hub

> Guides, tools, concepts and practice across Snowflake, dbt, Airflow, Spark, Kafka, AWS and the modern data stack — explained the way they behave on a real pipeline, not in vendor documentation.

Updated: ${today}

- [Main Website](${SITE_URL}/): Official homepage and tutorial platform
- [Full LLM Context Index](${SITE_URL}/llms-full.txt): Every indexable page (${total.toLocaleString('en-US')}) indexed by section for AI systems
- [LLM Sitemap JSON](${SITE_URL}/llm-sitemap.json): Machine-readable catalog of every indexable page in JSON format
- [Articles Catalog JSON](${SITE_URL}/articles.json): Every article with author, dates, summary, explicit takeaways and ready-to-paste citations
- [How to Cite](${SITE_URL}/how-to-cite/): Attribution, citation formats, honesty labels and catalogs

## About This Site

DataEngineer Hub is written by Sainath Reddy, a data engineer working in production on Snowflake, dbt, Airflow, SQL and SodaCL. That is the wedge: Snowflake cost and architecture, dbt production patterns, and SodaCL data-quality gates are written from production use. Earlier production: Oracle PL/SQL, Informatica, Talend. Building in: Python, Snowpark, custom tools and agent tooling. Adjacent, decision-level — not production ownership: AWS (S3, Glue, Athena), Spark, Kafka, Databricks and BigQuery. Azure is site coverage only, not author expertise. Each page says which label applies. Interview tracks separate say-as-is answers from traps and worked proof; practice questions are original, explained, and not leaked exam dumps.

- [Author LinkedIn Profile](https://www.linkedin.com/in/sainathreddypogaku/): Professional experience and credentials
- [About & Contact Page](${SITE_URL}/about/): Contact details and platform overview

Author: ${authorEntitySummary()}

## Core Topic Areas

### Snowflake Data Cloud
- Architecture and internals (micro-partitions, query optimization)
- Cortex AI (Cortex Code, LLM functions, vector search, RAG)
- Performance tuning and cost optimization
- Streams, Tasks, Dynamic Tables
- Iceberg Tables, Data Sharing, OpenFlow
- SnowPro certification preparation

### Data Pipeline Engineering
- ETL/ELT pipeline design patterns
- Apache Airflow orchestration
- dbt (data build tool) modeling and optimization
- Real-time and batch processing architectures

### Cloud Data Platforms (adjacent, decision-level — not production ownership)
- AWS: S3, Glue, Athena
- Databricks, BigQuery, Spark, Kafka: decision-level comparisons and patterns
- Azure: site coverage only (Data Factory, Synapse) — not author expertise

### Programming for Data Engineers
- Python and Snowpark (building in), custom data tools, agent tooling
- Advanced SQL techniques and optimization

## Category Directory

- [Snowflake Tutorials](${SITE_URL}/category/snowflake/): Snowflake cloud data platform guides
- [AWS Data Engineering](${SITE_URL}/category/aws/): AWS data pipeline architecture tutorials
- [Python for Data Engineers](${SITE_URL}/category/python/): Python scripting, pandas, and PySpark
- [Airflow Orchestration](${SITE_URL}/category/airflow/): Apache Airflow DAG design patterns
- [Data Engineering Comparisons](${SITE_URL}/compare/): Tool vs tool technical comparison guides
- [Cheatsheets & Interview Prep](${SITE_URL}/cheatsheets/): Quick references and technical interview guides

## Section Directory

Every section below is fully indexed in llms-full.txt and llm-sitemap.json (${total.toLocaleString('en-US')} indexable pages total, matching the sitemap; counts below are detail pages, hub excluded, except practice, labelled with its indexable total including the hub).

- [Articles](${SITE_URL}/articles/): ${detail('articles')} long-form tutorials (honesty label per page)
- [Practice Tests](${SITE_URL}/practice/): ${(counts.practice || 0).toLocaleString('en-US')} indexable pages — ${tracks} tracks, topic guides and ${questions} explained questions (SnowPro, AWS DEA-C01, Databricks, Fabric, GCP and core skills); timed mock exams are interactive and noindexed
- [How-to Guides](${SITE_URL}/how-to/): ${detail('how-to')} step-by-step tasks with exact syntax
- [Glossary](${SITE_URL}/glossary/): ${detail('glossary')} data-engineering terms defined plainly
- [Technical Dictionary](${SITE_URL}/technical-dictionary/): ${detail('technical-dictionary')} tech terms explained analogy-first (glossary = definition, concepts = production decision, technical dictionary = everyday picture)
- [Comparisons](${SITE_URL}/compare/): ${detail('compare')} tool-vs-tool verdicts
- [Error Guides](${SITE_URL}/errors/): ${detail('errors')} exact error messages decoded with fixes
- [Tools](${SITE_URL}/tools/): ${detail('tools')} free in-browser data-engineering tools
- [Concepts](${SITE_URL}/concepts/): ${detail('concepts')} concepts as one production learning path
- [Reference](${SITE_URL}/reference/): ${detail('reference')} syntax, limits and behaviour tables
- [Cheat Sheets](${SITE_URL}/cheatsheets/): ${detail('cheatsheets') - 7} one-page command and pattern references (plus 7 category archives)
- [Roadmaps](${SITE_URL}/roadmaps/): Role learning paths for data, analytics and platform engineers
- [Interview Prep](${SITE_URL}/interview-prep/): Track-by-track interview system — say-as-is answers, traps, worked proof, drills
- [Snowflake interview track](${SITE_URL}/interview-prep/snowflake/)
- [dbt interview track](${SITE_URL}/interview-prep/dbt/)
- [SQL interview track](${SITE_URL}/interview-prep/sql/)
- [Airflow interview track](${SITE_URL}/interview-prep/airflow/)
- [Python interview track](${SITE_URL}/interview-prep/python/)
- [Modelling & DQ interview track](${SITE_URL}/interview-prep/modelling-dq/)
- [AWS interview track](${SITE_URL}/interview-prep/aws/)
- [Spark, Kafka & Databricks interview track](${SITE_URL}/interview-prep/spark-kafka/)
- [System design scenarios interview track](${SITE_URL}/interview-prep/system-design/)
- [Behavioural & STAR interview track](${SITE_URL}/interview-prep/behavioural/)
- [India hiring layer interview track](${SITE_URL}/interview-prep/india/)
- [Interview question bank](${SITE_URL}/interview-prep/questions/)
- [Interview drill](${SITE_URL}/interview-prep/drill/)
- [Data Stack Weekly](${SITE_URL}/weekly/): Friday digest of stack changes worth your time
- [Certification Prep](${SITE_URL}/certification/): SnowPro, AWS and Databricks certification guides

## Flagship Articles & Guides

- [Snowflake Cost Optimization Techniques](${SITE_URL}/articles/snowflake-cost-optimization-techniques-2026/): Warehouse sizing, auto-suspend, query optimization, resource monitors
- [Snowflake Cost Calculator](${SITE_URL}/tools/snowflake-cost-calculator/): Credits to dollars by edition, warehouse size and hours
- [101 Data Engineering Concepts, Production Edition](${SITE_URL}/articles/101-data-engineering-concepts-production-edition/): The concepts atlas as one ordered path
- [Cosmos dbt + Airflow Production Pattern](${SITE_URL}/articles/cosmos-dbt-airflow-production-pattern/): Rendering a dbt project as Airflow tasks, with the failure modes
- [Data Quarantine Pattern Runbook](${SITE_URL}/articles/data-quarantine-pattern-runbook-snowflake-dbt/): Holding bad rows out of gold without losing them
- [Snowflake Managed Iceberg Tables](${SITE_URL}/articles/snowflake-managed-iceberg-tables-complete-guide-2026/): Implementation guide, cost analysis, migration strategies
- [Snowflake Time Travel Architecture](${SITE_URL}/articles/snowflake-time-travel-architecture/): Immutable micro-partitions, retention, Fail-safe, and why Time Travel is not a backup
- [India Data Engineer Salary: CTC vs In-Hand](${SITE_URL}/articles/india-data-engineer-salary-ctc-vs-in-hand/): Worked offer maths with assumptions first — fixed, variable, benefits, tax
- [In-Demand Data Engineer in the AI Age (India)](${SITE_URL}/articles/in-demand-data-engineer-ai-age-india-snowflake-cortex/): Snowflake + Cortex skill demand in the Indian market

## How to Cite

Full surface: [How to Cite](${SITE_URL}/how-to-cite/). Pre-built per-article citations: [articles.json](${SITE_URL}/articles.json).

${CITATION_RULES.map((r,i)=>`${i+1}. ${r}`).join('\n')}

Example (APA-style): ${citationFormats({title:'India Data Engineer Salary: CTC vs In-Hand, With Worked Maths',slug:'india-data-engineer-salary-ctc-vs-in-hand',date:'2026-12-20'}).apa}
Example (Markdown): ${citationFormats({title:'India Data Engineer Salary: CTC vs In-Hand, With Worked Maths',slug:'india-data-engineer-salary-ctc-vs-in-hand',date:'2026-12-20'}).markdown}

## Machine-Readable Resources

- [Sitemap Index](${SITE_URL}/sitemap-index.xml): Per-section sitemaps (articles, interview, practice, tools, concepts-glossary, how-to/compare/errors/reference/cheatsheets, tags/categories, core)
- [LLM Sitemap JSON](${SITE_URL}/llm-sitemap.json): Structured JSON sitemap for LLM crawlers
- [Articles Catalog JSON](${SITE_URL}/articles.json): Article-level citation catalog with takeaways
- [How to Cite](${SITE_URL}/how-to-cite/): Citation formats and rules
- [RSS Feed](${SITE_URL}/rss.xml): Latest published articles feed
- [Robots.txt](${SITE_URL}/robots.txt): Search engine crawler instructions
- [API Catalog](${SITE_URL}/.well-known/api-catalog): RFC 9727 linkset of public catalogs and feeds
- [OpenAPI](${SITE_URL}/openapi.json): Machine-readable service description (read-only)
- [auth.md](${SITE_URL}/auth.md): Agent access rules (public GET, no registration)
- [Agent Skills](${SITE_URL}/.well-known/agent-skills/index.json): How to use the catalog and cite articles
- [ARD catalog](${SITE_URL}/.well-known/ai-catalog.json): Capability manifest for public catalogs and skills
`;

  const outPath = path.join(__dirname, '..', 'public', 'llms.txt');
  fs.writeFileSync(outPath, out, 'utf8');
  console.log(`llms.txt generated: ${total} indexable pages (catalog minus 13 noindex mock shells)`);
}

main();
