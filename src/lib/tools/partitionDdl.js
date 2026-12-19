// G4: Partitioning / clustering DDL generator. Table + access pattern in,
// platform DDL out for BigQuery (PARTITION BY + CLUSTER BY), Snowflake
// (CLUSTER BY), Databricks (liquid clustering, with the legacy PARTITIONED
// BY path labelled as such) and PostgreSQL (declarative RANGE partitioning).
// The point is the anti-pattern warnings generic generators skip:
// over-partitioning past BigQuery's 4,000-partition limit, tiny partitions,
// high-cardinality cluster keys, and clustering a table too small to care.

export const PARTITION_PLATFORMS = {
  bigquery: { label: 'BigQuery', quote: (c) => `\`${c}\`` },
  snowflake: { label: 'Snowflake', quote: (c) => `"${c}"` },
  databricks: { label: 'Databricks (Delta / liquid clustering)', quote: (c) => `\`${c}\`` },
  postgres: { label: 'PostgreSQL (declarative partitioning)', quote: (c) => `"${c}"` },
};

const IDENT = /^[A-Za-z_][A-Za-z0-9_$]*(\.[A-Za-z_][A-Za-z0-9_$]*){0,2}$/;
const COL = /^[A-Za-z_][A-Za-z0-9_$]*$/;
export const BIGQUERY_MAX_PARTITIONS = 4000;

export const parseClusterColumns = (text) =>
  String(text ?? '').split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);

// Optional "name TYPE" lines; when blank the DDL carries a placeholder
// comment instead of inventing a schema.
export function parseColumnDefs(text) {
  const defs = [];
  const errors = [];
  for (const line of String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean)) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_$]*)\s+([A-Za-z][A-Za-z0-9_ ()<>,\[\]]*)$/);
    if (!m) { errors.push(`Column line "${line}" must look like: order_id INT64`); continue; }
    defs.push({ name: m[1], type: m[2].trim().toUpperCase() });
  }
  return { defs, errors };
}

export function generatePartitionDdl(input) {
  const errors = [];
  const warnings = [];
  const platform = PARTITION_PLATFORMS[input.platform];
  if (!platform) errors.push('Choose a platform.');
  const table = String(input.table || '').trim();
  if (!IDENT.test(table)) errors.push('Table must look like analytics.fct_orders.');
  const partitionColumn = String(input.partitionColumn || '').trim();
  const granularity = input.granularity || 'day'; // hour | day | month | year | none
  const clusterColumns = parseClusterColumns(input.clusterColumns);
  for (const c of clusterColumns) if (!COL.test(c)) errors.push(`Cluster column "${c}" must be a single column name.`);
  if (new Set(clusterColumns).size !== clusterColumns.length) errors.push('Cluster columns contain duplicates.');
  const { defs, errors: defErrors } = parseColumnDefs(input.columnDefs);
  errors.push(...defErrors);

  const tableGB = Number(input.tableSizeGB);
  const retentionDays = Number(input.retentionDays);
  const distinctClusterValues = Number(input.clusterDistinctValues);
  if (input.tableSizeGB !== '' && input.tableSizeGB != null && !(tableGB >= 0)) errors.push('Table size must be a number of GB (0 or more), or blank.');
  if (input.retentionDays !== '' && input.retentionDays != null && !(retentionDays > 0)) errors.push('Retention must be a positive number of days, or blank.');

  if (input.platform === 'bigquery') {
    if (granularity !== 'none' && !COL.test(partitionColumn)) errors.push('BigQuery partitioning needs a DATE/TIMESTAMP partition column (or choose "no partitioning, cluster only").');
    if (clusterColumns.length > 4) errors.push(`BigQuery allows at most 4 cluster columns — you listed ${clusterColumns.length}. Keep the four most-filtered, in filter order.`);
    if (granularity === 'none' && !clusterColumns.length) errors.push('Choose a partition column, cluster columns, or both — otherwise this is a plain CREATE TABLE.');
  }
  if (input.platform === 'snowflake' && !clusterColumns.length) {
    errors.push('Snowflake has no user partitioning — clustering keys are the lever. List at least one cluster column (usually the main filter column).');
  }
  if (input.platform === 'databricks' && !clusterColumns.length && granularity === 'none') {
    errors.push('List liquid-clustering columns, or choose a legacy partition column.');
  }
  if (input.platform === 'postgres' && !COL.test(partitionColumn)) {
    errors.push('PostgreSQL declarative partitioning needs a partition key column.');
  }
  if (errors.length) return { errors, warnings };

  const q = platform.quote;
  const colBlock = defs.length
    ? defs.map((d) => `  ${q(d.name)} ${d.type}`).join(',\n')
    : '  -- TODO: your columns here (name TYPE, one per line in the form)';

  // ---- Anti-pattern arithmetic (only where the user gave numbers) ----
  const partitionsPerDay = { hour: 24, day: 1, month: 1 / 30.44, year: 1 / 365.25, none: 0 }[granularity];
  let estimatedPartitions = null;
  let gbPerPartition = null;
  if (granularity !== 'none' && retentionDays > 0) {
    estimatedPartitions = Math.ceil(partitionsPerDay * retentionDays);
    if (tableGB > 0) gbPerPartition = tableGB / estimatedPartitions;
    if (input.platform === 'bigquery' && estimatedPartitions > BIGQUERY_MAX_PARTITIONS) {
      errors.push(`Estimated ${estimatedPartitions.toLocaleString()} partitions exceeds BigQuery's ${BIGQUERY_MAX_PARTITIONS.toLocaleString()}-partition limit per table. Coarsen the granularity (hour → day, day → month) or shorten retention.`);
      return { errors, warnings };
    }
    if (gbPerPartition !== null && gbPerPartition < 0.01) {
      warnings.push(`Over-partitioning: ~${estimatedPartitions.toLocaleString()} partitions averaging ${(gbPerPartition * 1024).toFixed(1)} MB each. Partition pruning saves little at that size and metadata overhead grows — coarsen granularity or cluster instead. Rule of thumb: aim for partitions of at least ~100 MB–1 GB.`);
    } else if (gbPerPartition !== null && gbPerPartition > 100) {
      warnings.push(`Partitions average ~${gbPerPartition.toFixed(0)} GB — pruning helps, but a single partition scan is still expensive. Add cluster columns on the next most-filtered fields.`);
    }
  }
  if (tableGB > 0 && tableGB < 1 && (clusterColumns.length || granularity !== 'none')) {
    warnings.push(`Table is ${tableGB} GB — under ~1 GB, partitioning/clustering buys almost nothing and adds maintenance. A plain table (plus good filters) is usually the right answer until it grows.`);
  }
  if (distinctClusterValues > 0 && clusterColumns.length) {
    if (distinctClusterValues > 1000000) {
      warnings.push(`First cluster column has ~${distinctClusterValues.toLocaleString()} distinct values — near-unique keys (IDs, UUIDs) make poor cluster keys: every block holds different values, so pruning rarely skips anything. Cluster on the low/medium-cardinality filter column and let the ID be a point lookup.`);
    } else if (distinctClusterValues < 10) {
      warnings.push(`First cluster column has only ~${distinctClusterValues} distinct values — clustering on it barely subdivides the data. It can still help as the first key if queries always filter it, but add a higher-cardinality second key.`);
    }
  }
  if (clusterColumns.includes(partitionColumn) && granularity !== 'none') {
    warnings.push('The partition column is also a cluster column — redundant on BigQuery/Databricks, where partitioning already isolates those values. Drop it from the cluster list and promote the next filter column.');
  }

  let ddl = '';
  if (input.platform === 'bigquery') {
    const parts = [`CREATE TABLE ${table} (`, colBlock, ')'];
    if (granularity !== 'none') {
      const fn = { hour: `TIMESTAMP_TRUNC(${q(partitionColumn)}, HOUR)`, day: `DATE(${q(partitionColumn)})`, month: `DATE_TRUNC(DATE(${q(partitionColumn)}), MONTH)`, year: `DATE_TRUNC(DATE(${q(partitionColumn)}), YEAR)` }[granularity];
      parts.push(`PARTITION BY ${fn}`);
    }
    if (clusterColumns.length) parts.push(`CLUSTER BY ${clusterColumns.map(q).join(', ')}`);
    if (granularity !== 'none' && retentionDays > 0) {
      parts.push(`OPTIONS (partition_expiration_days = ${Math.round(retentionDays)}, require_partition_filter = TRUE)`);
      warnings.push('require_partition_filter = TRUE is set so unfiltered scans fail instead of silently billing a full-table scan. Remove it if dashboards legitimately query all history.');
    }
    ddl = parts.join('\n') + ';';
    if (clusterColumns.length) warnings.push('BigQuery cluster column order matters: put the most selective, most frequently filtered column first. Clustering only pays off once a partition holds enough data to subdivide (~1 GB+).');
  } else if (input.platform === 'snowflake') {
    const exprs = clusterColumns.map((c) => (c === partitionColumn && granularity !== 'none'
      ? { hour: `DATE_TRUNC('HOUR', ${q(c)})`, day: `TO_DATE(${q(c)})`, month: `DATE_TRUNC('MONTH', ${q(c)})`, year: `DATE_TRUNC('YEAR', ${q(c)})` }[granularity]
      : q(c)));
    ddl = [
      `CREATE TABLE ${table} (`,
      colBlock,
      `) CLUSTER BY (${exprs.join(', ')});`,
      '',
      `-- Existing table instead?  ALTER TABLE ${table} CLUSTER BY (${exprs.join(', ')});`,
      `-- Check depth/overlap:     SELECT SYSTEM$CLUSTERING_INFORMATION('${table}');`,
    ].join('\n');
    warnings.push('Snowflake clustering is not free: automatic reclustering consumes credits continuously. Justify it with query history (filters on these columns, large scans), and prefer at most 3–4 keys — each extra key dilutes the benefit.');
    if (tableGB > 0 && tableGB < 100) warnings.push(`At ${tableGB} GB many Snowflake tables never need explicit clustering — natural ingestion order already prunes by date. Check SYSTEM$CLUSTERING_INFORMATION and query profiles before committing to reclustering cost.`);
  } else if (input.platform === 'databricks') {
    if (clusterColumns.length) {
      ddl = [
        `CREATE TABLE ${table} (`,
        colBlock,
        `) CLUSTER BY (${clusterColumns.map(q).join(', ')});`,
        '',
        `-- Liquid clustering: no partition directories, keys can change later`,
        `-- with ALTER TABLE ... CLUSTER BY (...), and OPTIMIZE maintains layout.`,
      ].join('\n');
      warnings.push('Liquid clustering replaces Hive-style partitioning for new Delta tables — do not combine CLUSTER BY with PARTITIONED BY on the same table. Up to 4 clustering keys; pick the columns queries filter on, not the highest-cardinality ID.');
    } else {
      ddl = [
        `CREATE TABLE ${table} (`,
        colBlock,
        `) PARTITIONED BY (${q(partitionColumn)});`,
        '',
        `-- Legacy Hive-style partitioning. For new tables prefer liquid`,
        `-- clustering (CLUSTER BY) unless a downstream reader requires partitions.`,
      ].join('\n');
      warnings.push('PARTITIONED BY creates a directory per distinct value — high-cardinality partition columns explode into small files. If the column is a timestamp, partition by a derived date column, never the raw timestamp.');
    }
  } else if (input.platform === 'postgres') {
    ddl = [
      `CREATE TABLE ${table} (`,
      colBlock,
      `) PARTITION BY RANGE (${q(partitionColumn)});`,
      '',
      '-- Then create child partitions per period, e.g. (adjust bounds):',
      `-- CREATE TABLE ${table}_2026_12 PARTITION OF ${table}`,
      `--   FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');`,
      '-- Automate child creation + retention (pg_partman or a scheduled job);',
      '-- a missing child partition makes inserts fail, not fall back.',
    ].join('\n');
    warnings.push('PostgreSQL pruning needs the partition key in the WHERE clause with a constant/comparable expression — wrapping it in a function defeats pruning. Keep partition count modest (hundreds, not thousands): planning time grows with child count.');
    if (clusterColumns.length) warnings.push('PostgreSQL has no cluster-by DDL like BigQuery — the equivalent is a BRIN or B-tree index on the filter columns per partition. Create indexes on the parent; they propagate to children.');
  }

  return { errors, warnings, ddl, estimatedPartitions, gbPerPartition };
}

export const PARTITION_EXAMPLE = {
  platform: 'bigquery',
  table: 'analytics.fct_orders',
  partitionColumn: 'ordered_at',
  granularity: 'day',
  clusterColumns: 'customer_id, status',
  columnDefs: 'order_id INT64\ncustomer_id INT64\nstatus STRING\namount NUMERIC\nordered_at TIMESTAMP',
  tableSizeGB: 850,
  retentionDays: 1095,
  clusterDistinctValues: 250000,
};
