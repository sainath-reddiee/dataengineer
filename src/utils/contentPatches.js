// src/utils/contentPatches.js
// Content patches: edit what a post says on the public site without touching
// WordPress. Patches live in src/data/contentPatches.json and are applied to the
// article HTML in two places that must stay in step:
//   - scripts/generateStaticPagesIncremental.js (static HTML that crawlers read)
//   - src/pages/ArticlePage.jsx (client render path)
// Applying is idempotent: running it on already patched HTML changes nothing.
//
// Store shape:
//   { "<slug>": { "updatedAt": "ISO date", "patches": [ { id, op, ... } ] } }
//
// Operations:
//   prepend, append              html
//   afterHeading, beforeHeading  heading (text of a heading, case-insensitive), html
//   endOfSection                 heading, html  (before the next heading of the same or higher level)
//   replace                      find, replace  (first occurrence, plain text inside the HTML)
//   replaceAll                   find, replace  (every occurrence; SEO refresh claim removal)
//   removeSection                heading        (heading + body to next same/higher heading)
//   replaceSection               heading, html  (replace that whole section with html)
//   link                         find (anchor text in the prose), to (slug of an article)

export const OPS = ['prepend', 'append', 'afterHeading', 'beforeHeading', 'endOfSection', 'replace', 'replaceAll', 'removeSection', 'replaceSection', 'link'];

const HEADING_RE = /<h([1-6])([^>]*)>([\s\S]*?)<\/h\1>/gi;

/** Remove anything that can run code. Patches are written by the site owner, but a leaked token must not become script injection. */
export function sanitizePatchHtml(html) {
    return String(html ?? '')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<(iframe|object|embed|style|form)[\s\S]*?<\/\1>/gi, '')
        .replace(/<\/?(iframe|object|embed|style|form|link|meta|base)[^>]*>/gi, '')
        .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1=$2#$2');
}

function plainText(htmlFragment) {
    return String(htmlFragment)
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&').replace(/&#038;/g, '&').replace(/&nbsp;/g, ' ')
        .replace(/&#8217;|&rsquo;/g, "'")
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
}

function findHeading(html, headingText) {
    const wanted = plainText(headingText);
    if (!wanted) return null;
    const matches = [];
    HEADING_RE.lastIndex = 0;
    let m;
    while ((m = HEADING_RE.exec(html)) !== null) {
        matches.push({ level: Number(m[1]), start: m.index, end: m.index + m[0].length, text: plainText(m[3]) });
    }
    const hit = matches.find((h) => h.text === wanted) || matches.find((h) => h.text.includes(wanted));
    return hit ? { all: matches, hit } : null;
}

function wrap(patch) {
    const body = sanitizePatchHtml(patch.html);
    return '<div data-deh-patch="' + patch.id + '">' + body + '</div>';
}

/**
 * Apply one patch. Returns { html, applied, reason }.
 */
export function applyPatch(html, patch) {
    if (!patch || !patch.id || !OPS.includes(patch.op)) return { html, applied: false, reason: 'invalid patch' };
    if (!['replace', 'replaceAll', 'removeSection'].includes(patch.op) && html.includes('data-deh-patch="' + patch.id + '"')) {
        return { html, applied: false, reason: 'already applied' };
    }

    switch (patch.op) {
        case 'prepend':
            return { html: wrap(patch) + html, applied: true };
        case 'append':
            return { html: html + wrap(patch), applied: true };
        case 'link':
            return applyLink(html, patch);
        case 'replace': {
            if (!patch.find) return { html, applied: false, reason: 'missing find text' };
            const idx = html.indexOf(patch.find);
            if (idx === -1) return { html, applied: false, reason: 'text not found (already replaced or post changed)' };
            const safe = sanitizePatchHtml(patch.replace);
            return { html: html.slice(0, idx) + safe + html.slice(idx + patch.find.length), applied: true };
        }
        case 'replaceAll': {
            if (!patch.find) return { html, applied: false, reason: 'missing find text' };
            if (!html.includes(patch.find)) return { html, applied: false, reason: 'text not found (already replaced or post changed)' };
            const safe = sanitizePatchHtml(patch.replace);
            return { html: html.split(patch.find).join(safe), applied: true };
        }
        case 'removeSection':
        case 'replaceSection': {
            const found = findHeading(html, patch.heading);
            if (!found) return { html, applied: false, reason: 'heading not found: ' + patch.heading };
            const { all, hit } = found;
            const next = all.find((h) => h.start > hit.start && h.level <= hit.level);
            const end = next ? next.start : html.length;
            const replacement = patch.op === 'removeSection' ? '' : wrap(patch);
            return { html: html.slice(0, hit.start) + replacement + html.slice(end), applied: true };
        }
        default: {
            const found = findHeading(html, patch.heading);
            if (!found) return { html, applied: false, reason: 'heading not found: ' + patch.heading };
            const { all, hit } = found;
            let at;
            if (patch.op === 'afterHeading') at = hit.end;
            else if (patch.op === 'beforeHeading') at = hit.start;
            else {
                const next = all.find((h) => h.start > hit.start && h.level <= hit.level);
                at = next ? next.start : html.length;
            }
            return { html: html.slice(0, at) + wrap(patch) + html.slice(at), applied: true };
        }
    }
}

/**
 * Apply every patch stored for a slug. Never throws: a broken patch is skipped.
 * @returns {string} patched HTML
 */
// Batch C canonical wiring: the 101-concepts article items link their names
// to the glossary (definition). Where the same concept has a Production
// Atlas page (production decision), append that link after the item name.
// The article's 101 items are its own taxonomy; 40 map to Atlas concepts.
// Unmapped items keep glossary + go-deeper links only — never force a match.
const CONCEPT_101_MAP = {
  etl: 'etl', elt: 'elt', 'reverse-etl': 'reverse-etl', 'stream-processing': 'stream-processing',
  'data-warehouse': 'data-warehouse', 'data-lake': 'data-lake', 'data-lakehouse': 'data-lakehouse',
  'medallion-architecture': 'medallion-architecture', oltp: 'oltp', olap: 'olap',
  cdc: 'change-data-capture', 'apache-kafka': 'apache-kafka', 'schema-registry': 'schema-registry',
  parquet: 'apache-parquet', avro: 'apache-avro', 'apache-iceberg': 'apache-iceberg',
  'delta-lake': 'delta-lake', 'table-format': 'data-lake-table-format', 'time-travel': 'time-travel',
  'data-modeling': 'data-modeling', 'dimensional-modeling': 'dimensional-modeling',
  'fact-table': 'fact-table', 'dimension-table': 'dimensions', grain: 'granularity',
  scd: 'slowly-changing-dimension', denormalization: 'denormalization', 'data-vault': 'data-vault',
  dbt: 'dbt', 'materialized-view': 'materialized-views', 'apache-airflow': 'apache-airflow',
  dag: 'dag', backfill: 'backfill', idempotency: 'idempotency', 'data-contracts': 'data-contracts',
  'schema-drift': 'schema-drift', 'data-lineage': 'data-lineage', 'data-governance': 'data-governance',
  'data-catalog': 'data-catalog', 'semantic-layer': 'semantic-layer', rag: 'retrieval-augmented-generation',
};

const CONCEPT_101_NAMES = {
  ETL: 'etl', ELT: 'elt', 'Reverse ETL': 'reverse-etl', 'Stream processing': 'stream-processing',
  'Data warehouse': 'data-warehouse', 'Data lake': 'data-lake', 'Data lakehouse': 'data-lakehouse',
  'Medallion architecture': 'medallion-architecture', OLTP: 'oltp', OLAP: 'olap',
  'Change data capture (CDC)': 'change-data-capture', 'Schema registry': 'schema-registry',
  Parquet: 'apache-parquet', Avro: 'apache-avro', 'Table format': 'data-lake-table-format',
  'Time travel': 'time-travel', 'Data modeling': 'data-modeling', 'Dimensional modeling': 'dimensional-modeling',
  'Fact table': 'fact-table', 'Dimension table': 'dimensions', Grain: 'granularity',
  'Slowly changing dimensions (SCD)': 'slowly-changing-dimension', Denormalization: 'denormalization',
  'Data vault': 'data-vault', dbt: 'dbt', 'Materialised view': 'materialized-views',
  DAG: 'dag', Backfill: 'backfill', Idempotency: 'idempotency', 'Data contracts': 'data-contracts',
  'Schema drift': 'schema-drift', 'Data lineage': 'data-lineage', 'Data governance': 'data-governance',
  'Data catalog': 'data-catalog', 'Semantic layer': 'semantic-layer',
  'Retrieval-augmented generation (RAG)': 'retrieval-augmented-generation',
  'Apache Kafka': 'apache-kafka', 'Apache Iceberg': 'apache-iceberg',
  'Delta Lake': 'delta-lake', 'Apache Airflow': 'apache-airflow',
  'Data modelling': 'data-modeling', 'Dimensional modelling': 'dimensional-modeling',
  Denormalisation: 'denormalization', 'Data Vault': 'data-vault',
};

export function wire101ConceptLinks(html, slug) {
    if (slug !== '101-data-engineering-concepts-production-edition') return html;
    // Live WP markup may carry item names unlinked (glossary links stripped
    // upstream); wire those by exact item name as well.
    const named = String(html).replace(
        /(<li><strong>([^<]+)<\/strong>)(?!\s*<a href="\/concepts\/)/g,
        (m, head, name) => {
            const concept = CONCEPT_101_NAMES[name.trim()];
            return concept ? head + ' <a href="/concepts/' + concept + '/">' + name.trim() + ' in production (concept)</a>' : m;
        }
    );
    return named.replace(
        /(<li><strong><a href="\/glossary\/([a-z0-9-]+)\/">([^<]+)<\/a><\/strong>)(?!\s*<a href="\/concepts\/)/g,
        (m, head, glossarySlug, name) => {
            const concept = CONCEPT_101_MAP[glossarySlug];
            return concept ? head + ' <a href="/concepts/' + concept + '/">' + name.trim() + ' in production (concept)</a>' : m;
        }
    );
}


// 101 integration (owner approved 23 Dec 2026): accurate deeper links for
// every item, descriptive anchors, TOC/group anchors, global numbering.
// Idempotent; handles both live WP markup (plain-text Go deeper, glossary
// links stripped) and seed markup (already linked — then it is a no-op
// for that item, coverage already present).
const ITEM_LINKS_101 = {
  "Reverse ETL": [
    "Reverse ETL with Hightouch vs Census",
    "/articles/reverse-etl-hightouch-census-decision-guide/"
  ],
  "Stream processing": [
    "Flink vs Spark Structured Streaming",
    "/articles/apache-flink-vs-spark-structured-streaming-decision/"
  ],
  "Data warehouse": [
    "Snowflake vs BigQuery",
    "/compare/snowflake-vs-bigquery/"
  ],
  "API ingestion": [
    "Python API ingestion cheatsheet",
    "/cheatsheets/python-api-ingestion/"
  ],
  "Debezium": [
    "CDC with Debezium cheatsheet",
    "/cheatsheets/cdc-debezium/"
  ],
  "Snowpipe": [
    "automating ingestion with Snowpipe in Snowflake",
    "/how-to/how-to-automate-ingestion-with-snowpipe-in-snowflake/"
  ],
  "Apache Kafka": [
    "Kafka for data engineers cheatsheet",
    "/cheatsheets/kafka-for-data-engineers/"
  ],
  "Kafka Connect": [
    "Kafka Connect transforms and DLQ",
    "/how-to/how-to-configure-kafka-connect-transforms-and-dlq/"
  ],
  "Schema registry": [
    "evolving an Avro schema in Kafka",
    "/how-to/how-to-evolve-avro-schema-in-kafka/"
  ],
  "Outbox pattern": [
    "transactional outbox with Kafka",
    "/how-to/how-to-use-transactional-outbox-with-kafka/"
  ],
  "Dead letter queue": [
    "handling poison-pill messages in Kafka",
    "/how-to/how-to-handle-poison-pill-messages-in-kafka/"
  ],
  "Exactly-once semantics": [
    "exactly-once Kafka producer",
    "/how-to/how-to-configure-exactly-once-producer-in-kafka/"
  ],
  "Parquet": [
    "Parquet vs Avro",
    "/compare/parquet-vs-avro/"
  ],
  "Avro": [
    "Avro vs Protobuf",
    "/compare/avro-vs-protobuf/"
  ],
  "Apache Iceberg": [
    "Apache Iceberg cheatsheet",
    "/cheatsheets/apache-iceberg/"
  ],
  "Table format": [
    "Apache Iceberg vs Parquet",
    "/compare/apache-iceberg-vs-parquet/"
  ],
  "Object storage": [
    "loading files from object storage in Snowflake",
    "/how-to/how-to-load-files-from-object-storage-in-snowflake/"
  ],
  "Partition pruning": [
    "partitioning a table in Snowflake",
    "/how-to/how-to-partition-table-in-snowflake/"
  ],
  "Clustering": [
    "choosing clustering keys in Snowflake",
    "/how-to/how-to-choose-clustering-keys-in-snowflake/"
  ],
  "Compaction": [
    "handling small files in Apache Spark",
    "/how-to/how-to-handle-small-files-in-apache-spark/"
  ],
  "Time travel": [
    "restoring data with time travel in Snowflake",
    "/how-to/how-to-restore-data-with-time-travel-in-snowflake/"
  ],
  "Data modelling": [
    "data modeling cheatsheet",
    "/cheatsheets/data-modeling/"
  ],
  "Surrogate key": [
    "surrogate hash key generator",
    "/tools/surrogate-hash-key-generator/"
  ],
  "Denormalisation": [
    "one big table (glossary definition)",
    "/glossary/one-big-table/"
  ],
  "dbt snapshots": [
    "choosing a snapshot strategy in dbt",
    "/how-to/how-to-choose-snapshot-strategy-in-dbt/"
  ],
  "dbt model contracts": [
    "enforcing model contracts in dbt",
    "/how-to/how-to-enforce-model-contracts-in-dbt/"
  ],
  "dbt exposures": [
    "defining exposures in dbt",
    "/how-to/how-to-define-exposures-in-dbt/"
  ],
  "Upsert": [
    "upsert with MERGE in Snowflake",
    "/how-to/how-to-upsert-with-merge-in-snowflake/"
  ],
  "Deduplication": [
    "deduplicating rows in Snowflake",
    "/how-to/how-to-deduplicate-rows-in-snowflake/"
  ],
  "Late-arriving data": [
    "handling late-arriving data in dbt",
    "/how-to/how-to-handle-late-arriving-data-in-dbt/"
  ],
  "DAG": [
    "fixing an Airflow DAG cycle error",
    "/errors/airflow-dag-cycle-detected/"
  ],
  "Backfill": [
    "backfilling a pipeline in Airflow",
    "/how-to/how-to-backfill-pipeline-in-airflow/"
  ],
  "Idempotency": [
    "building an idempotent Kafka consumer sink",
    "/how-to/how-to-build-idempotent-kafka-consumer-sink/"
  ],
  "Checkpointing": [
    "Flink watermarks, state and checkpoints",
    "/articles/apache-flink-watermarks-state-checkpoints-data-engineers/"
  ],
  "Asset-based orchestration": [
    "Airflow vs Dagster vs Prefect for Snowflake and dbt",
    "/articles/airflow-vs-dagster-vs-prefect-snowflake-dbt-orchestrator/"
  ],
  "Data quality": [
    "data quality testing cheatsheet",
    "/cheatsheets/data-quality-testing/"
  ],
  "Great Expectations": [
    "dbt tests vs Great Expectations",
    "/compare/dbt-tests-vs-great-expectations/"
  ],
  "Anomaly detection": [
    "detecting data anomalies in Snowflake",
    "/how-to/how-to-detect-data-anomalies-in-snowflake/"
  ],
  "Schema drift": [
    "handling schema changes in dbt",
    "/how-to/how-to-handle-schema-changes-in-dbt/"
  ],
  "Data catalog": [
    "Atlan vs DataHub",
    "/compare/atlan-vs-datahub/"
  ],
  "Role-based access control": [
    "configuring model grants in dbt",
    "/how-to/how-to-configure-model-grants-in-dbt/"
  ],
  "Masking policy": [
    "applying tag-based masking policies in Snowflake",
    "/how-to/how-to-apply-tag-based-masking-policies-in-snowflake/"
  ],
  "Data masking": [
    "masking sensitive data in Snowflake",
    "/how-to/how-to-mask-sensitive-data-in-snowflake/"
  ],
  "Secure data sharing": [
    "sharing data securely in Snowflake",
    "/how-to/how-to-share-data-securely-in-snowflake/"
  ],
  "Data retention": [
    "retention purge SQL generator",
    "/tools/retention-purge-sql-generator/"
  ],
  "Virtual warehouse": [
    "resizing and scaling warehouses in Snowflake",
    "/how-to/how-to-resize-and-scale-warehouses-in-snowflake/"
  ],
  "Result cache": [
    "using the result cache effectively in Snowflake",
    "/how-to/how-to-use-result-cache-effectively-in-snowflake/"
  ],
  "Query acceleration": [
    "enabling query acceleration in Snowflake",
    "/how-to/how-to-enable-query-acceleration-in-snowflake/"
  ],
  "Resource monitor": [
    "setting resource monitor alerts in Snowflake",
    "/how-to/how-to-set-resource-monitor-alerts-in-snowflake/"
  ],
  "Data skew": [
    "fixing skewed joins in Apache Spark",
    "/how-to/how-to-fix-skewed-joins-in-apache-spark/"
  ],
  "Shuffle": [
    "reducing shuffle in Apache Spark",
    "/how-to/how-to-reduce-shuffle-in-apache-spark/"
  ],
  "Broadcast join": [
    "using broadcast joins in Apache Spark",
    "/how-to/how-to-use-broadcast-joins-in-apache-spark/"
  ],
  "Semantic layer": [
    "MetricFlow (glossary definition)",
    "/glossary/metricflow/"
  ],
  "MetricFlow": [
    "defining metrics in the dbt semantic layer",
    "/how-to/how-to-define-metrics-in-dbt-semantic-layer/"
  ],
  "Vector database": [
    "vector database (glossary definition)",
    "/glossary/vector-database/"
  ]
};

const STRIP_LINKS_101 = [
  ['SQL pivot generator', '/tools/sql-pivot-generator/', null, null, 'Concepts atlas: foundations'],
  ['Kafka topic config generator', '/tools/kafka-topic-config-generator/', 'Kafka max-poll-interval rebalance error', '/errors/kafka-max-poll-interval-exceeded-rebalance/', 'Concepts atlas: ingestion and CDC'],
  ['Iceberg/Delta metadata inspector', '/tools/iceberg-delta-metadata-inspector/', null, null, 'Concepts atlas: storage and table formats'],
  ['star schema generator', '/tools/star-schema-generator/', 'dbt unique and not-null test failure', '/errors/dbt-test-failure-unique-and-not-null/', 'Concepts atlas: data modelling'],
  ['dbt project linter', '/tools/dbt-project-linter/', 'dbt compilation error, ref not found', '/errors/dbt-compilation-error-ref-not-found/', 'Concepts atlas: transformation and dbt'],
  ['Airflow DAG generator', '/tools/airflow-dag-generator/', 'Airflow broken DAG import error', '/errors/airflow-broken-dag-import-error/', 'Concepts atlas: orchestration and reliability'],
  ['data contract generator', '/tools/data-contract-generator/', null, null, 'Concepts atlas: quality and contracts'],
  ['access matrix auditor', '/tools/access-matrix-auditor/', 'Snowflake insufficient privileges error', '/errors/snowflake-insufficient-privileges-error/', 'Concepts atlas: governance and access'],
  ['Snowflake cost calculator', '/tools/snowflake-cost-calculator/', 'Snowflake statement or warehouse timeout', '/errors/snowflake-statement-reached-statement-or-warehouse-timeout/', 'Concepts atlas: performance and cost'],
  ['dbt exposures and semantic YAML generator', '/tools/dbt-exposures-semantic-yaml-generator/', null, null, 'Concepts atlas: semantic layer, AI and serving'],
];

const GROUP_LABELS_101 = ['Foundations', 'Ingestion and CDC', 'Storage and table formats', 'Data modelling', 'Transformation and dbt', 'Orchestration and reliability', 'Quality, contracts, observability', 'Governance, security, access', 'Performance and cost', 'Semantic layer, AI, serving'];

export function integrate101Article(html, slug) {
    if (slug !== '101-data-engineering-concepts-production-edition') return html;
    let out = String(html);
    // TL;DR mis-link: anchor promised a definition, target was Three Vs.
    out = out.replace(/<a href="[^"]*three-vs-of-big-data[^"]*">Data engineering<\/a>/i, 'Data engineering');
    // Generic anchor rename (ELT item).
    out = out.replace(/>the framework article<\/a>/i, '>ETL vs ELT vs reverse ETL, in full<\/a>');
    // Stale intro counts -> no numbers.
    out = out.replace(/359 how-to guides, 200 glossary entries, 150 comparisons,/g, 'how-to guides, glossary entries, comparisons,');
    // Library table: drop stale Pages column (header + numeric cells).
    out = out.replace('<th>Pages</th>', '');
    out = out.replace(/<td>(?:359|200|150|140|90|75|293|120|101)<\/td>/g, '');
    // Descriptive concept anchors (was identical "Production concept" x40).
    out = out.replace(/(<li><strong>(?:<a[^>]*>)?([^<]+)(?:<\/a>)?<\/strong>\s*)<a href="(\/concepts\/[a-z0-9-]+\/)">Production concept<\/a>/g,
        (m, head, name, href) => head + '<a href="' + href + '">' + name.trim() + ' in production (concept)</a>');
    // Item deeper links.
    out = out.replace(/<li>[\s\S]*?<\/li>/g, (li) => {
        const nameMatch = li.match(/<strong>(?:<a[^>]*>)?([^<]+)(?:<\/a>)?<\/strong>/);
        if (!nameMatch) return li;
        const entry = ITEM_LINKS_101[nameMatch[1].trim()];
        if (!entry) return li;
        const [anchor, href] = entry;
        if (li.includes('href="' + href + '"')) return li;
        if (/Go deeper:\s*<a\s/i.test(li)) return li; // already linked deeper (seed form)
        const linked = 'Go deeper: <a href="' + href + '">' + anchor + '</a>.';
        if (/Go deeper:[^<]+\./.test(li)) return li.replace(/Go deeper:[^<]+\./, linked);
        return li.replace(/<\/li>$/, ' ' + linked + '</li>');
    });
    // Group strips: link plain slots, group-specific Map anchors.
    let stripIndex = 0;
    out = out.replace(/<p><strong>Try it:<\/strong>[\s\S]*?<\/p>/g, (p) => {
        const strip = STRIP_LINKS_101[stripIndex++];
        if (!strip) return p;
        const [tryAnchor, tryHref, breakAnchor, breakHref, mapLabel] = strip;
        let r = p;
        r = r.replace(/(<strong>Try it:<\/strong>\s*)([^<·]+)/, (m, head, text) =>
            text.trim() ? head + '<a href="' + tryHref + '">' + tryAnchor + '</a> ' : m);
        if (breakHref) {
            r = r.replace(/(<strong>When it breaks:<\/strong>\s*)([^<·]+)/, (m, head, text) =>
                text.trim() ? head + '<a href="' + breakHref + '">' + breakAnchor + '</a> ' : m);
        }
        r = r.replace(/(<strong>Map:<\/strong>\s*)(?:<a href="\/concepts\/">[^<]*<\/a>|[^<·]+)/,
            (m, head) => head + '<a href="/concepts/">' + mapLabel + '</a>');
        return r;
    });
    // Group heading ids + 30-60-90 id (scroll-margin handled in CSS).
    out = out.replace(/<h2>(\d+)\.\s/g, (m, n) => '<h2 id="concepts-group-' + n + '">' + n + '. ');
    out = out.replace(/<h2>(A realistic 30-60-90 day pass)<\/h2>/, '<h2 id="concepts-30-60-90">$1</h2>');
    // TOC before group 1 (once).
    if (!out.includes('data-deh-101-toc')) {
        const tocItems = GROUP_LABELS_101.map((label, i) =>
            '<li><a href="#concepts-group-' + (i + 1) + '">' + (i + 1) + '. ' + label + '</a></li>').join('');
        const toc = '<nav data-deh-101-toc aria-label="101 concepts groups"><p><strong>Jump to a group</strong></p><ul>' +
            tocItems + '<li><a href="#concepts-30-60-90">A realistic 30-60-90 day pass</a></li></ul></nav>';
        out = out.replace(/(<h2 id="concepts-group-1">)/, toc + '$1');
    }
    // Global list numbering across the 10 concept lists.
    let start = 1;
    out = out.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/g, (m, inner) => {
        if (m.includes('data-deh-101-toc')) return m;
        const count = (inner.match(/<li>/g) || []).length;
        const tag = start > 1 ? '<ol start="' + start + '">' : '<ol>';
        start += count;
        return tag + inner + '</ol>';
    });
    return out;
}

export function applyContentPatches(html, slug, store) {
    const entry = store && store[slug];
    if (!entry || !Array.isArray(entry.patches) || !entry.patches.length) return integrate101Article(wire101ConceptLinks(html, slug), slug);
    let out = html;
    for (const patch of entry.patches) {
        try {
            out = applyPatch(out, patch).html;
        } catch {
            // keep going; the admin page reports problems through reportPatches()
        }
    }
    return integrate101Article(wire101ConceptLinks(out, slug), slug);
}

/** For the admin page and the build log: what would happen to each patch on this HTML. */
export function reportPatches(html, slug, store) {
    const entry = store && store[slug];
    const patches = (entry && entry.patches) || [];
    let out = html;
    return patches.map((p) => {
        const r = applyPatch(out, p);
        out = r.html;
        return { id: p.id, op: p.op, applied: r.applied, reason: r.reason || '' };
    });
}


// ---- internal links -------------------------------------------------------

const BLOCKED_TAGS = ['a', 'pre', 'code', 'script', 'style', 'button', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
const OPEN_TAG = /^<([a-z0-9]+)(?:[ />]|$)/i;
const CLOSE_TAG = /^<\/([a-z0-9]+)\s*>/i;
const isWordChar = (c) => Boolean(c) && /[A-Za-z0-9_]/.test(c);

export function linksToArticle(html, slug) {
    if (!/^[a-z0-9-]+$/i.test(String(slug))) return false;
    return new RegExp('href=[^>]*/articles/' + slug + '(?![a-z0-9-])', 'i').test(html);
}

/**
 * Walk the HTML and call visit(text, index) for every text node that is plain prose:
 * not inside a link, heading, code block, script or style.
 * visit returns replacement text to stop and use, or null to continue.
 */
function walkProse(html, visit) {
    const parts = html.split(/(<[^>]*>)/);
    const depth = Object.fromEntries(BLOCKED_TAGS.map((t) => [t, 0]));
    for (let i = 0; i < parts.length; i += 1) {
        const part = parts[i];
        if (part.startsWith('<')) {
            const close = part.match(CLOSE_TAG);
            if (close && close[1].toLowerCase() in depth) { depth[close[1].toLowerCase()] = Math.max(0, depth[close[1].toLowerCase()] - 1); continue; }
            const open = part.match(OPEN_TAG);
            if (open && open[1].toLowerCase() in depth && !part.endsWith('/>')) depth[open[1].toLowerCase()] += 1;
            continue;
        }
        if (!part.trim() || Object.values(depth).some((d) => d > 0)) continue;
        const replaced = visit(part, i);
        if (replaced !== null) { parts[i] = replaced; return parts.join(''); }
    }
    return null;
}

function indexOfWord(text, phrase) {
    const hay = text.toLowerCase();
    const needle = phrase.toLowerCase();
    let from = 0;
    for (;;) {
        const at = hay.indexOf(needle, from);
        if (at === -1) return -1;
        if (!isWordChar(text[at - 1]) && !isWordChar(text[at + needle.length])) return at;
        from = at + 1;
    }
}

function applyLink(html, patch) {
    if (!patch.find || !patch.to) return { html, applied: false, reason: 'link needs anchor text and a target article' };
    if (linksToArticle(html, patch.to)) return { html, applied: false, reason: 'post already links to that article' };
    const href = '/articles/' + patch.to + '/';
    const out = walkProse(html, (text) => {
        const at = indexOfWord(text, patch.find);
        if (at === -1) return null;
        const matched = text.slice(at, at + patch.find.length);
        const anchor = '<a href="' + href + '" data-deh-patch="' + patch.id + '">' + matched + '</a>';
        return text.slice(0, at) + anchor + text.slice(at + patch.find.length);
    });
    return out === null ? { html, applied: false, reason: 'anchor text not found in plain prose' } : { html: out, applied: true };
}

/**
 * Find where any of the phrases appears as plain prose in a post that does not yet link to toSlug.
 * Phrases are tried longest first. Returns { phrase, matched, before, after } or null.
 */
export function findLinkAnchor(html, phrases, toSlug) {
    if (!html || linksToArticle(html, toSlug)) return null;
    const ordered = [...phrases].filter(Boolean).sort((a, b) => b.length - a.length);
    for (const phrase of ordered) {
        let hit = null;
        walkProse(html, (text) => {
            const at = indexOfWord(text, phrase);
            if (at === -1) return null;
            hit = {
                phrase,
                matched: text.slice(at, at + phrase.length),
                before: text.slice(Math.max(0, at - 70), at),
                after: text.slice(at + phrase.length, at + phrase.length + 70),
            };
            return text;
        });
        if (hit) return hit;
    }
    return null;
}

const TITLE_STOP = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'how', 'why', 'what', 'is', 'are', 'your', 'you', 'from', 'by', 'at', 'as', 'it', 'this', 'that', 'vs', 'into', 'using', 'use', 'guide', 'complete', 'tutorial', 'best']);

/** Candidate anchor phrases from a title: 2 to 4 word windows that start and end on a real word. */
export function phrasesFromTitle(title) {
    const words = String(title || '').replace(/&[a-z#0-9]+;/gi, ' ').replace(/[^A-Za-z0-9+._ -]+/g, ' ').split(/\s+/).filter(Boolean);
    const out = new Set();
    for (let n = 4; n >= 2; n -= 1) {
        for (let i = 0; i + n <= words.length; i += 1) {
            const w = words.slice(i, i + n);
            if (TITLE_STOP.has(w[0].toLowerCase()) || TITLE_STOP.has(w[n - 1].toLowerCase())) continue;
            if (/^[0-9]+$/.test(w.join(''))) continue;
            out.add(w.join(' '));
        }
    }
    return [...out];
}

export function makePatchId(op) {
    return op + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/** Add or replace one patch for a slug in the store JSON text, returning new JSON text. */
export function upsertPatchInJson(jsonText, slug, patch) {
    const store = jsonText && jsonText.trim() ? JSON.parse(jsonText) : {};
    const entry = store[slug] || { patches: [] };
    const i = entry.patches.findIndex((p) => p.id === patch.id);
    if (i === -1) entry.patches.push(patch); else entry.patches[i] = patch;
    entry.updatedAt = new Date().toISOString();
    store[slug] = entry;
    return JSON.stringify(store, null, 2) + '\n';
}

export function removePatchFromJson(jsonText, slug, patchId) {
    const store = jsonText && jsonText.trim() ? JSON.parse(jsonText) : {};
    if (!store[slug]) return JSON.stringify(store, null, 2) + '\n';
    store[slug].patches = store[slug].patches.filter((p) => p.id !== patchId);
    if (!store[slug].patches.length) delete store[slug];
    else store[slug].updatedAt = new Date().toISOString();
    return JSON.stringify(store, null, 2) + '\n';
}
