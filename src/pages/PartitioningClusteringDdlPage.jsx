// G4: Partitioning / clustering DDL generator with anti-pattern warnings.
import { useMemo } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { Layers } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { generatePartitionDdl, PARTITION_PLATFORMS, PARTITION_EXAMPLE } from '@/lib/tools/partitionDdl';
import { Field, SelectField, ErrorBox, WarningList, OutputBlock, RelatedLinks, Stat, cardClass, inputClass, labelClass, usePrefill } from './dqSchemaShared';

const FAQ = [
  { q: 'Partition by date, cluster by what?', a: 'Partition on the column almost every query filters with a range — usually the event/load date — at the coarsest granularity that still prunes (day for most fact tables, month for slow-growing ones). Cluster on the next most-filtered columns in filter order: tenant/customer, then status or type. If queries do not filter a column, partitioning or clustering on it is decoration.' },
  { q: 'How many partitions is too many?', a: 'BigQuery hard-caps a table at 4,000 partitions, so hourly partitioning with a year of retention (8,760) is not a design, it is an error — this generator computes the estimate and refuses. Well before the cap, tiny partitions hurt: aim for roughly 100 MB–1 GB per partition. A 2 GB table in 1,095 daily partitions prunes almost nothing and pays metadata overhead on every query.' },
  { q: 'Why is a unique ID a bad cluster key?', a: 'Clustering groups rows with similar key values into blocks so the engine can skip blocks that cannot match a filter. A near-unique ID puts a different value in every block, so almost no block can be skipped — you pay the clustering maintenance for point-lookup behaviour a filter already gives you. Cluster on low-to-medium cardinality filter columns; the generator warns when the first key\'s distinct count says otherwise.' },
  { q: 'Snowflake has no partitions — what does clustering do there?', a: 'Snowflake stores data in micro-partitions automatically and prunes using min/max metadata. CLUSTER BY reorders rows so that metadata ranges tighten on your filter columns. It is not free: automatic reclustering burns credits continuously, so justify it with query history on large tables. Under ~100 GB, natural ingestion order often prunes by date well enough that explicit clustering never pays back.' },
  { q: 'Databricks: liquid clustering or PARTITIONED BY?', a: 'Liquid clustering (CLUSTER BY) for new Delta tables: no directory-per-value explosion, keys can change later with ALTER TABLE, and OPTIMIZE maintains the layout. PARTITIONED BY is the legacy Hive path — keep it only when a downstream reader requires physical partitions, and never on a high-cardinality or raw-timestamp column.' },
  { q: 'My table is small. Should I partition anyway "for later"?', a: 'Usually no. Under ~1 GB the scan you are avoiding costs almost nothing, while partitioning adds child-table/partition management, filter requirements and failure modes today. Design the column layout so partitioning can be added when size demands it — most platforms let you rebuild into a partitioned table later with one CTAS.' },
];

export default function PartitioningClusteringDdlPage() {
  const [form, setForm] = usePrefill({ ...PARTITION_EXAMPLE });
  useToolExample('partitioning-clustering-ddl-generator', { form: (patch) => setForm((s) => ({ ...s, ...patch })) });
  const set = (k) => (e) => setForm((s) => ({ ...s, [k]: e.target.value }));
  const result = useMemo(() => generatePartitionDdl(form), [form]);

  return (
    <ToolPageShell
      slug="partitioning-clustering-ddl-generator"
      name="Partitioning / Clustering DDL Generator — With Anti-Pattern Warnings"
      seoTitle="BigQuery Partition & Cluster DDL, Snowflake CLUSTER BY, Databricks Liquid Clustering Generator"
      seoDescription="Table plus access pattern in, platform DDL out: BigQuery PARTITION BY + CLUSTER BY, Snowflake CLUSTER BY, Databricks liquid clustering, PostgreSQL declarative partitioning — with over-partitioning and high-cardinality warnings."
      keywords="bigquery partition by date cluster by example, snowflake cluster by ddl, databricks liquid clustering, postgres partition by range, partition pruning"
      icon={Layers}
      intro="Describe the table and how queries filter it; get the partitioning/clustering DDL for BigQuery, Snowflake, Databricks or PostgreSQL — plus the warnings generic generators skip: partition-count limits, tiny partitions, near-unique cluster keys, tables too small to bother."
      guide={[
        {
          h: 'Pruning is the whole point',
          p: [
            'Partitioning and clustering exist for one reason: let the engine skip data a query cannot need. That only happens when the layout key matches the filter pattern. A fact table partitioned by order date helps every "last 30 days" dashboard and does nothing for the analyst filtering by customer across all history — that query wants customer clustering, or a different table. Start from the three most expensive recurring queries, not from the schema diagram.',
            'Granularity is a budget. Finer partitions prune more per query and cost more in metadata, file count and management; the sweet spot is partitions of roughly 100 MB to 1 GB. Give this generator your table size and retention and it does that arithmetic before emitting DDL — including refusing designs that exceed BigQuery\'s 4,000-partition ceiling.',
          ],
        },
        {
          h: 'The four platforms, honestly',
          p: [
            'BigQuery: partition by date (or ingestion time), cluster up to four columns in filter order, set partition expiration and require_partition_filter so unfiltered scans fail instead of billing. Snowflake: no user partitions; CLUSTER BY tightens micro-partition metadata but reclustering costs credits forever, so demand evidence from query history. Databricks: liquid clustering is the modern default; Hive-style PARTITIONED BY is legacy and explodes on high-cardinality keys. PostgreSQL: declarative RANGE partitioning with child tables you must create and retire — automate that, because a missing child makes inserts fail.',
            'Across all four, the anti-patterns rhyme: partitioning a small table, clustering on a unique ID, copying the partition column into the cluster list, and choosing keys by schema aesthetics instead of query filters. The warnings panel calls each one out with your numbers attached.',
          ],
        },
        {
          h: 'Verify after you ship',
          p: ['Layout is a hypothesis until query profiles confirm it: check bytes scanned / partitions pruned on the queries you designed for, before and after. On Snowflake, SYSTEM$CLUSTERING_INFORMATION shows depth and overlap; on BigQuery, dry-run byte estimates tell you whether the partition filter is being used. If pruning is not happening, the filter pattern and the layout disagree — believe the profile.'],
        },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <ErrorBox errors={result.errors} />
        <section className={`${cardClass} space-y-4`} aria-label="Partitioning inputs">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <SelectField label="Platform" value={form.platform} onChange={set('platform')} options={Object.entries(PARTITION_PLATFORMS).map(([value, p]) => ({ value, label: p.label }))} />
            <Field label="Table" value={form.table} onChange={set('table')} />
            <Field label="Partition column" hint="Date/timestamp column queries range-filter" value={form.partitionColumn} onChange={set('partitionColumn')} />
            <SelectField label="Partition granularity" value={form.granularity} onChange={set('granularity')} options={[
              { value: 'hour', label: 'Hour' }, { value: 'day', label: 'Day' },
              { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' },
              { value: 'none', label: 'No partitioning (cluster only)' },
            ]} />
            <Field label="Cluster columns" hint="Comma-separated, most-filtered first (max 4 on BigQuery)" value={form.clusterColumns} onChange={set('clusterColumns')} />
            <Field label="Table size (GB, optional)" hint="Enables over-partitioning arithmetic" type="number" min="0" value={form.tableSizeGB} onChange={set('tableSizeGB')} />
            <Field label="Retention (days, optional)" type="number" min="1" value={form.retentionDays} onChange={set('retentionDays')} />
            <Field label="Distinct values in 1st cluster column (optional)" hint="Catches near-unique cluster keys" type="number" min="0" value={form.clusterDistinctValues} onChange={set('clusterDistinctValues')} />
          </div>
          <label className={labelClass}>
            Columns (optional, one per line: name TYPE — blank leaves a TODO placeholder)
            <textarea rows={5} value={form.columnDefs} onChange={set('columnDefs')} className={`${inputClass} font-mono`} spellCheck={false} />
          </label>
        </section>

        {!result.errors.length && (
          <>
            {(result.estimatedPartitions || result.gbPerPartition) && (
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Estimated partitions" value={result.estimatedPartitions ? result.estimatedPartitions.toLocaleString() : '—'} sub="granularity × retention" />
                <Stat label="Avg partition size" value={result.gbPerPartition ? `${result.gbPerPartition >= 1 ? result.gbPerPartition.toFixed(2) + ' GB' : (result.gbPerPartition * 1024).toFixed(0) + ' MB'}` : '—'} sub="aim ~100 MB – 1 GB" />
              </div>
            )}
            <WarningList warnings={result.warnings} title="Anti-pattern check" />
            <OutputBlock title="DDL" text={result.ddl} filename="partitioning-ddl.sql" />
          </>
        )}

        <RelatedLinks links={[
          { to: '/articles/star-schema-vs-snowflake-schema-comparison', label: 'Star schema vs snowflake schema', why: 'the modelling layer above physical layout' },
          { to: '/how-to/how-to-partition-table-in-bigquery', label: 'How to partition a table in BigQuery', why: 'step-by-step for the most common case' },
          { to: '/how-to/how-to-choose-clustering-keys-in-snowflake', label: 'How to choose clustering keys in Snowflake', why: 'evidence-based key selection' },
          { to: '/glossary/partition-pruning', label: 'Partition pruning (glossary)', why: 'why layout only pays when filters match' },
          { to: '/tools/query-pruning-estimator', label: 'Query Pruning / Partition Estimator', why: 'estimate scan savings before rebuilding' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
