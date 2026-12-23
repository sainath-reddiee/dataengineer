/**
 * Production Atlas — data, copy and link resolution for /concepts/.
 *
 * Public-UI rules baked in here:
 *  - No counts, tallies, coverage, dates or status labels are exported for
 *    rendering. Node `status` / `coming` fields in concepts.json are never
 *    read by the Atlas; they stay in the data file for internal planning.
 *  - Every node resolves to exactly one primary destination — an article,
 *    a primer, or a glossary entry — plus at most one secondary link when a
 *    second surface genuinely exists (primer + article, article + glossary).
 *  - No node links to /concepts/ itself, and every href ends in a slash.
 *
 * ARTICLE_OVERRIDES point at the publish-all article bank. Ship the Atlas in
 * the same push train as (or after) those articles; see INTEGRATION.md.
 */

export const ESSAY_URL = '/articles/101-data-engineering-concepts-production-edition/';

/** Node slug -> article slug, where the article is the deepest surface. */
export const ARTICLE_OVERRIDES = {
  // Concepts-section articles
  oltp: 'what-is-oltp-online-transaction-processing',
  'three-vs': 'three-vs-of-big-data-volume-velocity-variety',
  'microsoft-fabric': 'what-is-microsoft-fabric-data-platform',
  mapreduce: 'what-is-mapreduce-explained',
  hadoop: 'what-is-hadoop-explained',
  notebooks: 'data-notebooks-jupyter-explained',
  'pivot-table': 'what-is-a-pivot-table',
  // Publish-all bank / live articles replacing the essay placeholder
  'compute-and-storage-separation': 'compute-storage-separation-cloud-warehouse-architecture-cost',
  'data-lake-file-formats': 'parquet-vs-orc-vs-avro-file-format-choice',
  'apache-arrow': 'apache-arrow-data-engineers-columnar-memory-interchange',
  'apache-avro': 'kafka-schema-registry-avro-schema-evolution-compatibility',
  'modern-data-stack': 'bi-tools-modern-data-stack-guide',
  'cloud-data-warehouses': 'data-warehouse-explained',
  'open-data-stack': 'modern-open-declarative-data-stack-snowflake-team-choice',
  'declarative-data-stack': 'dbt-vs-sqlmesh-snowflake-production-environments-cost',
  'modern-semantic-layer': 'semantic-layer-vs-power-bi-dataset-metric-governance',
  'traditional-olap-cubes': 'semantic-layer-fanout-metrics-double-count-prevention',
  'the-role-of-a-data-engineer': 'india-gcc-data-engineer-jobs-roles-skills-interview-offer-maths',
    'anchor-modeling': 'anchor-modeling-vs-data-vault-vs-dimensional-snowflake-dbt',
  'entity-centric-data-modeling': 'entity-centric-modeling-ecm-vs-star-schema-dbt',
  'activity-schema': 'activity-schema-event-modeling-vs-dimensional-warehouse',
  normalization: 'normalisation-vs-denormalisation-data-warehouse',
  'slowly-changing-dimension': 'scd-type-1-2-3-6-choice-guide-warehouse',
  'bus-matrix': 'dimensional-modeling-kimball-fact-dimension-bus-matrix',
  etlt: 'etlt-transform-during-load-vs-elt-snowflake-ingestion',
  'etl-vs-elt': 'etl-vs-elt-vs-reverse-etl-framework',
  'apache-kafka': 'kafka-to-snowflake-connector-snowpipe-streaming-exactly-once',
  'data-orchestration': 'airflow-vs-dagster-vs-prefect-snowflake-dbt-orchestrator',
  'functional-data-engineering': 'functional-data-engineering-pure-transformations-idempotent-pipelines',
  'declarative-vs-imperative': 'declarative-vs-imperative-data-pipelines-dbt-airflow',
  'metrics-layer': 'semantic-metrics-layer-design',
  metrics: 'dbt-exposures-metrics-semantic-layer-governance',
  'analytics-api': 'context-layer-ai-agents-semantic-ontology-data-catalog',
  'semantic-sql': 'semantic-sql-analytics-api-metrics-layer-consumers',
  cube: 'operational-dashboards-never-die-semantic-layer-budget',
  'entity-relationship-diagram': 'modeling-levels-conceptual-logical-physical-data-warehouse-erd',
  'data-federation': 'data-federation-vs-central-warehouse-query-pushdown',
  'modern-olap-systems': 'modern-olap-cube-semantic-layer-bi-architecture',
  'different-levels-of-data-modeling': 'data-vault-vs-kimball-vs-one-big-table-modeling-style',
  'business-intelligence': 'bi-dashboard-performance-semantic-layer',
  'cap-theorem': 'cap-theorem-data-engineers-consistency-availability-partitions',
  'materialized-views': 'materialized-views-vs-dynamic-tables-vs-dbt-incremental-snowflake',
  cte: 'sql-cte-vs-subquery-vs-temp-table-snowflake',
  'data-engineer-vs-software-engineer': 'data-engineer-vs-software-engineer-vs-analytics-engineer-india',
};

/** Node slug -> article slug shown as the secondary link beside a primer. */
export const PRIMER_ARTICLE_LINKS = {
  'data-engineering-architecture': 'data-engineering-architecture',
  'inmon-vs-kimball': 'inmon-vs-kimball',
  'relational-model': 'relational-model-explained',
  cardinality: 'cardinality-data-modeling',
  'delta-load-options': 'delta-load-incremental-loading',
  'ai-orchestrators': 'ai-orchestrators-data-engineering-guide',
  dataops: 'dataops-practices-data-teams-guide',
  'sql-query-engine': 'sql-query-engine-how-it-works',
  'bi-tools': 'bi-tools-modern-data-stack-guide',
  'full-table-scan': 'full-table-scan-explained',
  'data-engineering-lifecycle': 'data-engineering-lifecycle-explained',
  'data-engineering-approaches': 'data-engineering-approaches-compared',
};

/** Node slug -> glossary slug, where the glossary is the cleanest surface. */
export const GLOSSARY_OVERRIDES = {
  'apache-parquet': 'parquet',
  'storage-layer': 'object-storage',
};

/** Secondary glossary link kept beside an article primary. */
export const GLOSSARY_SECONDARY = {
  'apache-kafka': 'apache-kafka',
  'materialized-views': 'materialized-view',
  'acid-transactions': 'acid',
  'data-warehouse': 'data-warehouse',
};

/** Article shown as secondary beside a glossary primary. */
export const GLOSSARY_ARTICLE_LINKS = {
  'acid-transactions': 'acid-transactions-data-engineering',
  'data-warehouse': 'data-warehouse-explained',
};

export function normalizeUrl(url) {
  if (!url || typeof url !== 'string') return ESSAY_URL;
  let u = url.trim();
  if (!u.startsWith('/')) u = `/${u}`;
  if (!u.endsWith('/')) u = `${u}/`;
  return u;
}

export function kindOf(url) {
  if (url === ESSAY_URL) return 'essay';
  if (url.startsWith('/articles/')) return 'article';
  if (url.startsWith('/concepts/')) return 'primer';
  if (url.startsWith('/glossary/')) return 'glossary';
  if (url.startsWith('/tools/')) return 'tool';
  if (url.startsWith('/how-to/')) return 'how-to';
  if (url.startsWith('/errors/')) return 'errors';
  if (url.startsWith('/reference/')) return 'reference';
  if (url.startsWith('/cheatsheets/')) return 'cheatsheets';
  if (url.startsWith('/compare/')) return 'compare';
  return 'article';
}

export const PRIMARY_LABEL = {
  article: 'Read the article',
  primer: 'Read the primer',
  glossary: 'Glossary entry',
  essay: 'Read the essay',
  tool: 'Open the tool',
  'how-to': 'Read the how-to',
  errors: 'Fix the error',
  reference: 'Read the reference',
  cheatsheets: 'Open the cheat sheet',
  compare: 'Compare options',
};

const SECONDARY_LABEL = {
  article: 'Production article',
  primer: 'Primer',
  glossary: 'Glossary',
  essay: 'Production essay',
  tool: 'Tool',
  'how-to': 'How-to guide',
  errors: 'Error fix',
  reference: 'Reference',
  cheatsheets: 'Cheat sheet',
  compare: 'Comparison',
};

/**
 * Resolve one concepts.json node to its public links.
 * Priority: article override > primer > glossary override > node.url
 * (unless node.url is the hub itself or the essay placeholder) > essay.
 * `status` and `coming` are deliberately ignored.
 */
export function resolveNode(node, primers = {}) {
  const hasPrimer = Boolean(primers[node.slug]);
  const nodeUrl = normalizeUrl(node.url);
  let primary = null;

  if (ARTICLE_OVERRIDES[node.slug]) {
    primary = `/articles/${ARTICLE_OVERRIDES[node.slug]}/`;
  } else if (hasPrimer) {
    primary = `/concepts/${node.slug}/`;
  } else if (GLOSSARY_OVERRIDES[node.slug]) {
    primary = `/glossary/${GLOSSARY_OVERRIDES[node.slug]}/`;
  } else if (nodeUrl !== '/concepts/') {
    primary = nodeUrl;
  } else {
    primary = ESSAY_URL;
  }

  const secondary = [];
  const add = (url, title) => {
    const u = normalizeUrl(url);
    if (u !== primary && u !== '/concepts/' && !secondary.some((s) => s.url === u)) {
      secondary.push({ url: u, kind: kindOf(u), label: SECONDARY_LABEL[kindOf(u)], ...(title ? { title } : {}) });
    }
  };
  if (hasPrimer) add(`/concepts/${node.slug}/`);
  if (PRIMER_ARTICLE_LINKS[node.slug]) add(`/articles/${PRIMER_ARTICLE_LINKS[node.slug]}/`);
  if (GLOSSARY_ARTICLE_LINKS[node.slug]) add(`/articles/${GLOSSARY_ARTICLE_LINKS[node.slug]}/`);
  if (GLOSSARY_SECONDARY[node.slug]) add(`/glossary/${GLOSSARY_SECONDARY[node.slug]}/`, `Glossary: ${node.name}`);
  // Practical go-deeper link per node (2026-12-20 audit, concepts.json).
  if (node.goDeeper && node.goDeeper.url) add(node.goDeeper.url, node.goDeeper.title);

  const kind = kindOf(primary);
  return {
    primary: { url: primary, kind, label: PRIMARY_LABEL[kind] },
    secondary: secondary.slice(0, 2),
  };
}

export const groupAnchor = (group) =>
  `group-${group.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`;

/** Chapter copy. `diagram` keys map to AtlasDiagrams. No tallies, no dates. */
export const GROUP_META = {
  'Storage & Warehousing': {
    short: 'Storage',
    diagram: 'layers',
    promise:
      'Where data lives decides what everything else costs — warehouse, lakehouse, and the compute bill that follows.',
  },
  'Open Table & File Formats': {
    short: 'Formats',
    diagram: 'iceberg',
    promise:
      'Parquet, Iceberg and time travel — the file layer that decides whether history is recoverable or gone.',
  },
  'Architectures & Stacks': {
    short: 'Architecture',
    diagram: 'mesh',
    promise:
      'Medallion, mesh, modern stack — architecture choices you will live with for years, compared without vendor gloss.',
  },
  'Data Modeling': {
    short: 'Modeling',
    diagram: 'star',
    promise:
      'Grain first, keys second, tools last. Modeling mistakes are the expensive ones, so this chapter earns its size.',
  },
  'Ingestion, Movement & CDC': {
    short: 'Ingestion & CDC',
    diagram: 'cdc',
    promise:
      'Land it replayable or pay for it on every backfill. CDC, delta loads and the rerun you will definitely need.',
  },
  'Transformation & Orchestration': {
    short: 'Orchestration',
    diagram: 'dag',
    promise:
      'Reruns should be boring. dbt, Airflow and idempotency — the machinery that makes boring possible.',
  },
  'Management & Governance': {
    short: 'Governance',
    diagram: 'gate',
    promise:
      'Contracts and lineage before Gold, not after the incident. Governance that engineers will actually keep.',
  },
  'Semantic Layer, OLAP & BI': {
    short: 'Semantic & BI',
    diagram: 'fan',
    promise: 'Metrics defined once, served everywhere — on gated tables only.',
  },
  'Performance & Engine Internals': {
    short: 'Performance',
    diagram: 'scan',
    promise:
      'Why the query scanned everything: pruning, pushdown, materialised views and the cost ledger behind them.',
  },
  'Practice, Role & Career': {
    short: 'Practice',
    diagram: 'loop',
    promise: 'The lifecycle, the role, and the judgement calls no tool makes for you.',
  },
};

/** Learning-path ribbon. Each stage anchors to its first chapter. */
export const STAGES = [
  { title: 'Storage & formats', promise: 'Where data lives decides what everything else costs.', group: 'Storage & Warehousing' },
  { title: 'Architecture & modeling', promise: 'Declare the grain before you write the first model.', group: 'Architectures & Stacks' },
  { title: 'Ingestion & CDC', promise: 'Land it replayable, or pay for it on every backfill.', group: 'Ingestion, Movement & CDC' },
  { title: 'Transformation & orchestration', promise: 'Reruns should be boring. Idempotency is how.', group: 'Transformation & Orchestration' },
  { title: 'Governance & quality', promise: 'Contracts and lineage before Gold, not after the incident.', group: 'Management & Governance' },
  { title: 'Semantic, BI & performance', promise: 'Metrics and AI go on top — only on gated tables.', group: 'Semantic Layer, OLAP & BI' },
];

/** One production hook per node, keyed by slug. Replaces the templated note. */
export const HOOKS = {
  oltp: 'The transactional system your pipelines read from — and must never slow down.',
  olap: 'Analytical queries over history: scans, aggregates and the cost of answering.',
  'acid-transactions': 'Atomicity is why a half-loaded Gold table never reaches a dashboard.',
  'data-warehouse': 'A cost model wearing a database costume: storage, compute, concurrency.',
  'data-lake': 'Cheap files, expensive questions — until a table format adds discipline.',
  'data-lakehouse': 'Open files plus warehouse discipline, when the complexity earns its keep.',
  'cloud-data-warehouses': 'Elastic compute changed the pricing model, not the modeling work.',
  'compute-and-storage-separation': 'Scale the query without copying the data — and what that quietly charges.',
  'storage-layer': 'The layer every other decision sits on, priced per byte and per scan.',
  'three-vs': 'Volume, velocity, variety — which of the three is actually your problem?',
  'data-lake-file-formats': 'Row or columnar, schema or none: the format choice you feel in every query.',
  'data-lake-table-format': 'Transactions and snapshots over plain files, without a warehouse lock-in.',
  'apache-parquet': 'Columnar storage through one slow query: encoding, row groups, pushdown.',
  'apache-arrow': 'The in-memory columnar format engines use to hand data to each other.',
  'apache-avro': 'Row format with a schema registry: evolution rules for event streams.',
  'apache-iceberg': 'Snapshots, manifests and hidden partitioning over open files.',
  'delta-lake': 'A transaction log over Parquet: merge, vacuum and version history.',
  'time-travel': 'Query the table as it was before the bad load. Retention is the price.',
  'data-engineering-architecture': 'The whole system on one page: sources, layers, gates, serving.',
  'modern-data-stack': 'Warehouse, ELT, dbt, BI — which pieces are load-bearing, which decorate.',
  'open-data-stack': 'Open formats and open tools, assembled without a single vendor throat.',
  'declarative-data-stack': 'Declare the desired state; let the tooling work out the steps.',
  'medallion-architecture': 'Bronze, Silver, Gold as contracts between teams — not folder names.',
  'data-mesh': 'Domain ownership works when domains can actually ship.',
  'microsoft-fabric': 'One lake, many engines: where Fabric fits beside a warehouse estate.',
  'inmon-vs-kimball': 'Enterprise warehouse first, or dimensional marts first? Priced for a small team.',
  'data-modeling': 'The discipline of deciding what one row means before anyone queries it.',
  'different-levels-of-data-modeling': 'Conceptual, logical, physical — three conversations, three artefacts.',
  'entity-relationship-diagram': 'Entities and relationships drawn before they become tables and joins.',
  'dimensional-modeling': 'Facts, dimensions and conformance: the shape BI tools were built for.',
  'data-vault': 'Hubs, links and satellites for audit-heavy estates — and when it hurts.',
  'anchor-modeling': 'Highly normalised history for attributes that change at different rates.',
  'entity-centric-data-modeling': 'One entity, one table, every event — when the star schema fights back.',
  'activity-schema': 'One stream of activities instead of a warehouse of event tables.',
  'relational-model': 'Relations, keys and algebra: the theory still running your warehouse.',
  normalization: 'Remove redundancy until updates cannot contradict themselves.',
  denormalization: 'Deliberate redundancy, bought with storage to pay back in query speed.',
  'fact-table': 'Measures at a declared grain, with keys out to every dimension.',
  dimensions: 'The who, what and where that give facts their meaning in a report.',
  'slowly-changing-dimension': 'History without corrupting it: type choice, hard deletes, late corrections.',
  'bus-matrix': 'Which dimensions conform across which facts — the map before the build.',
  granularity: 'One row per what? Declare it, test it, and half your join bugs vanish.',
  cardinality: 'Why your join just multiplied revenue — fanout, spotted before Gold.',
  etl: 'Transform before landing: control early, pay in pipeline complexity.',
  elt: 'Land raw, transform in the warehouse, keep the replay option open.',
  etlt: 'A little shaping on the way in, the heavy lifting after landing.',
  'reverse-etl': 'Warehouse truth pushed back into the tools teams already live in.',
  'etl-vs-elt': 'The answer changed when storage got cheap. The trade-offs did not vanish.',
  'change-data-capture': 'Log-based CDC without losing deletes: ordering, offsets, idempotent merge.',
  'delta-load-options': 'Load only what changed, then prove nothing was missed.',
  'stream-processing': 'Events as they happen, with watermarks for the ones that arrive late.',
  'apache-kafka': 'The log between producers and consumers — partitions, offsets, replay.',
  backfill: 'Reprocessing history safely: partition overwrite and blast radius.',
  mapreduce: 'The batch model that started it all, and what replaced each piece.',
  hadoop: 'Distributed storage and compute, before the cloud unbundled both.',
  'data-orchestration': 'Scheduling, dependencies and retries across the whole estate.',
  dag: 'A directed acyclic graph: dependencies declared, cycles refused.',
  'software-defined-asset': 'Declare the asset; let the orchestrator derive the graph.',
  'functional-data-engineering': 'Pure transformations over immutable inputs: reruns become trivial.',
  'declarative-vs-imperative': 'Say what the table should be, not the steps to build it.',
  'apache-airflow': 'DAGs, sensors and retries that survive a source arriving late.',
  dagster: 'Asset-based orchestration with software-engineering discipline built in.',
  dbt: 'Models, tests and lineage as one system — and what it leaves to you.',
  sqlmesh: 'Virtual environments and model-level change detection for SQL estates.',
  notebooks: 'Exploration that graduates into pipelines, or quietly becomes debt.',
  idempotency: 'Run it twice, get the same Gold table. Merge keys and partition discipline.',
  'ai-orchestrators': 'Agents coordinating tools and data — with gates where it matters.',
  'data-governance': 'Ownership, policy and access that engineers will actually keep.',
  'data-catalog': 'Discovery and trust signals for every table someone might query.',
  'data-contracts': 'A breaking-change alarm with an owner, enforced in CI.',
  'data-lineage': 'Column-level lineage captured from runs, not drawn in a workshop.',
  'data-product': 'A dataset with consumers, a contract and a service level.',
  'master-data-management': 'One golden record for the entities every system spells differently.',
  'schema-evolution': 'Additive or breaking? The change taxonomy every pipeline needs.',
  'schema-registry': 'Schemas versioned and checked before a producer can break a consumer.',
  'schema-drift': 'The source added a column at midnight. The playbook for each kind.',
  dataops: 'Pipelines with the discipline of software: environments, CI, observability.',
  'semantic-layer': 'One definition of revenue for BI, AI and APIs.',
  'modern-semantic-layer': 'Metrics as code, served to every tool from one governed place.',
  'metrics-layer': 'Governed metrics with owners and tests — against the spreadsheet shadow system.',
  metrics: 'The numbers the business argues about, defined where they can be tested.',
  'sql-query-engine': 'Parser, optimiser, executor: how SQL becomes scanned partitions.',
  'analytics-api': 'Metrics over an API, so products and agents stop scraping dashboards.',
  'semantic-sql': 'Query the meaning, not the tables: SQL against governed definitions.',
  'data-federation': 'Query where the data sits — and pay the network bill honestly.',
  'traditional-olap-cubes': 'Pre-aggregated cubes: fast answers inside a rigid shape.',
  'modern-olap-systems': 'Sub-second queries on fresh data, and where the freshness bill lands.',
  cube: 'Dimensions crossed with measures, precomputed for the questions asked most.',
  'business-intelligence': 'Dashboards on gated tables, or expensive opinions with charts.',
  'bi-tools': 'Choose by semantic model and governance, not by chart gallery.',
  'pivot-table': 'Rows, columns, values: the original self-serve analytics interface.',
  'cap-theorem': 'Consistency, availability, partition tolerance — pick under failure, not in theory.',
  'push-downs': 'Filters pushed to the file layer are free performance. The rest is the bill.',
  'materialized-views': 'Precompute the expensive join, pay on refresh, watch the staleness.',
  cte: 'Named subqueries that read like the logic they replace.',
  'full-table-scan': 'The scan that ate the budget: pruning, clustering, the query profile.',
  'data-engineering-lifecycle': 'Generation to serving, with the undercurrents running through all of it.',
  'data-engineering-approaches': 'Warehouse-first, lake-first, mesh — approaches compared on team size.',
  'the-role-of-a-data-engineer': 'Pipelines are the visible half. Contracts and cost are the other.',
  'data-engineer-vs-software-engineer': 'Same craft, different failure modes: state, scale, silent bugs.',
  'retrieval-augmented-generation': 'RAG on governed Gold tables: retrieval quality is a modeling problem first.',
};
