// PySpark snippet generator — pure engine.
// Operation picker -> runnable PySpark (DataFrame API) with the Spark SQL
// equivalent alongside, because most DEs read one and write the other.
// Identifiers are validated; paths/strings are escaped for both languages.

export const PYSPARK_OPS = [
  { id: 'read', label: 'Read files (Parquet/CSV/JSON)' },
  { id: 'write-partitioned', label: 'Write partitioned Parquet/Delta' },
  { id: 'dedupe-latest', label: 'Dedupe — keep latest per key' },
  { id: 'window-rank', label: 'Window rank / row_number' },
  { id: 'aggregate', label: 'Group-by aggregate' },
  { id: 'join-broadcast', label: 'Join with broadcast hint' },
  { id: 'delta-merge', label: 'Delta Lake MERGE (upsert)' },
];

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const pyStr = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const sqlStr = (s) => `'${String(s).replace(/'/g, "''")}'`;

function parseCols(text, label, errors, { required = true } = {}) {
  const cols = String(text || '').split(',').map((c) => c.trim()).filter(Boolean);
  if (required && !cols.length) errors.push(`${label}: give at least one column.`);
  cols.forEach((c) => { if (!IDENT.test(c)) errors.push(`${label}: "${c}" is not a plain column name (letters, digits, underscore). Rename or alias it first.`); });
  return cols;
}

export function generatePySpark(input = {}) {
  const v = {
    op: 'dedupe-latest', path: 's3://lake/orders/', table: 'orders',
    format: 'parquet', keys: 'order_id', orderCol: 'updated_at',
    partitionCols: 'order_date', groupCols: 'customer_id', aggCol: 'amount',
    aggFn: 'sum', joinTable: 'customers', joinKeys: 'customer_id',
    mode: 'overwrite', header: true, ...input,
  };
  const errors = []; const notes = [];
  if (!PYSPARK_OPS.some((o) => o.id === v.op)) errors.push(`Unknown operation "${v.op}".`);
  if (!IDENT.test(String(v.table || ''))) errors.push('Table/view name must be a plain identifier (letters, digits, underscore).');
  const keys = parseCols(v.keys, 'Key columns', errors, { required: ['dedupe-latest', 'delta-merge'].includes(v.op) });
  const partitionCols = parseCols(v.partitionCols, 'Partition columns', errors, { required: v.op === 'write-partitioned' });
  const groupCols = parseCols(v.groupCols, 'Group-by columns', errors, { required: v.op === 'aggregate' });
  const joinKeys = parseCols(v.joinKeys, 'Join keys', errors, { required: v.op === 'join-broadcast' });
  if (['dedupe-latest', 'window-rank'].includes(v.op) && !IDENT.test(String(v.orderCol || ''))) {
    errors.push('Order column must be a plain column name (the timestamp/sequence that decides "latest").');
  }
  if (v.op === 'aggregate' && !IDENT.test(String(v.aggCol || ''))) errors.push('Aggregate column must be a plain column name.');
  if (v.op === 'join-broadcast' && !IDENT.test(String(v.joinTable || ''))) errors.push('Join table name must be a plain identifier.');
  if (!['parquet', 'csv', 'json', 'delta'].includes(v.format)) errors.push('Format must be parquet, csv, json or delta.');
  if (!['overwrite', 'append', 'ignore', 'errorifexists'].includes(v.mode)) errors.push('Write mode must be overwrite, append, ignore or errorifexists.');
  if (!String(v.path || '').trim()) errors.push('Path is required (s3://…, abfss://…, gs://… or a local path).');
  if (errors.length) return { errors };

  const t = v.table; const path = String(v.path).trim();
  const header = [
    'from pyspark.sql import SparkSession, Window',
    'from pyspark.sql import functions as F',
    '',
    'spark = (SparkSession.builder.appName("dataengineerhub-snippet")',
    '         .config("spark.sql.session.timeZone", "UTC")',
    '         .getOrCreate())',
    '',
  ].join('\n');
  let body = ''; let sql = '';

  if (v.op === 'read') {
    const readerOpts = v.format === 'csv'
      ? `.option("header", ${v.header ? 'True' : 'False'})\n    .option("inferSchema", False)  # declare a schema in production; inference scans the data`
      : v.format === 'json' ? '.option("multiLine", False)  # NDJSON: one JSON object per line'
        : '';
    body = `df = (spark.read.format(${pyStr(v.format)})${readerOpts ? `\n    ${readerOpts}` : ''}\n    .load(${pyStr(path)}))\n\ndf.printSchema()\ndf.show(20, truncate=False)`;
    sql = `CREATE OR REPLACE TEMP VIEW ${t} USING ${v.format}\nOPTIONS (path ${sqlStr(path)}${v.format === 'csv' ? `, header '${v.header}'` : ''});\n\nSELECT * FROM ${t} LIMIT 20;`;
    notes.push('inferSchema=False is deliberate: schema inference costs a full scan and guesses types per file. Declare a StructType for anything scheduled.');
    if (v.format === 'csv') notes.push('CSV has no types: every column lands as string until you cast. That is the root of most "amount sorted as text" bugs.');
  }

  if (v.op === 'write-partitioned') {
    body = [
      `# df is your transformed DataFrame; ${t} is registered for the SQL twin below`,
      'df.createOrReplaceTempView("' + t + '")',
      '(df.write.format(' + pyStr(v.format) + ')',
      `    .mode(${pyStr(v.mode)})`,
      `    .partitionBy(${partitionCols.map(pyStr).join(', ')})`,
      '    # .option("partitionOverwriteMode", "dynamic")  # overwrite only touched partitions',
      `    .save(${pyStr(path)}))`,
    ].join('\n');
    sql = `INSERT ${v.mode === 'overwrite' ? 'OVERWRITE' : 'INTO'} TABLE ${t}\nPARTITION (${partitionCols.join(', ')})\nSELECT * FROM ${t}_staging;  -- register your source as ${t}_staging first`;
    notes.push('Partition by low-cardinality columns people actually filter on (date, region). Partitioning by user_id creates millions of tiny files — the small-files problem.');
    if (v.mode === 'overwrite') notes.push('Plain overwrite replaces the whole dataset. For daily loads, dynamic partition overwrite (shown commented) replaces only the partitions present in the new data.');
  }

  if (v.op === 'dedupe-latest') {
    const keyList = keys.map(pyStr).join(', ');
    body = [
      `df = spark.table(${pyStr(t)})  # or spark.read.format(...).load(...)`,
      '',
      `window = Window.partitionBy(${keyList}).orderBy(F.col(${pyStr(v.orderCol)}).desc_nulls_last())`,
      'deduped = (df.withColumn("_rn", F.row_number().over(window))',
      '             .filter(F.col("_rn") == 1)',
      '             .drop("_rn"))',
      '',
      'deduped.show(20, truncate=False)',
    ].join('\n');
    sql = [
      'SELECT * FROM (',
      `  SELECT *, ROW_NUMBER() OVER (PARTITION BY ${keys.join(', ')}`,
      `                              ORDER BY ${v.orderCol} DESC NULLS LAST) AS _rn`,
      `  FROM ${t}`,
      ') WHERE _rn = 1;',
    ].join('\n');
    notes.push(`Ties on ${v.orderCol} pick an arbitrary winner. Add a deterministic tie-breaker (ingest sequence, file name) to the ORDER BY if duplicates can share a timestamp.`);
    notes.push('dropDuplicates(keys) is shorter but keeps an arbitrary row, not the latest — that distinction is the whole point of this pattern.');
  }

  if (v.op === 'window-rank') {
    const part = groupCols.length ? groupCols : keys;
    body = [
      `df = spark.table(${pyStr(t)})`,
      '',
      `window = Window.partitionBy(${part.map(pyStr).join(', ')}).orderBy(F.col(${pyStr(v.orderCol)}).desc_nulls_last())`,
      'ranked = (df.withColumn("rn", F.row_number().over(window))',
      '            .withColumn("rank", F.rank().over(window))',
      '            .withColumn("dense_rank", F.dense_rank().over(window)))',
      '',
      'ranked.show(20, truncate=False)',
    ].join('\n');
    sql = [
      'SELECT *,',
      `  ROW_NUMBER() OVER w AS rn,`,
      '  RANK() OVER w AS rank,',
      '  DENSE_RANK() OVER w AS dense_rank',
      `FROM ${t}`,
      `WINDOW w AS (PARTITION BY ${part.join(', ')} ORDER BY ${v.orderCol} DESC NULLS LAST);`,
    ].join('\n');
    notes.push('ROW_NUMBER breaks ties arbitrarily, RANK leaves gaps after ties (1,1,3), DENSE_RANK does not (1,1,2). Pick by what "top 3" means in the report.');
  }

  if (v.op === 'aggregate') {
    const fn = ['sum', 'count', 'avg', 'min', 'max'].includes(v.aggFn) ? v.aggFn : 'sum';
    body = [
      `df = spark.table(${pyStr(t)})`,
      '',
      `result = (df.groupBy(${groupCols.map(pyStr).join(', ')})`,
      `            .agg(F.${fn}(${pyStr(v.aggCol)}).alias("${fn}_${v.aggCol}"),`,
      '                 F.count(F.lit(1)).alias("row_count"))',
      `            .orderBy(F.col("${fn}_${v.aggCol}").desc()))`,
      '',
      'result.show(20, truncate=False)',
    ].join('\n');
    sql = [
      `SELECT ${groupCols.join(', ')},`,
      `       ${fn.toUpperCase()}(${v.aggCol}) AS ${fn}_${v.aggCol},`,
      '       COUNT(*) AS row_count',
      `FROM ${t}`,
      `GROUP BY ${groupCols.join(', ')}`,
      `ORDER BY ${fn}_${v.aggCol} DESC;`,
    ].join('\n');
    notes.push('SUM ignores NULLs; COUNT(*) counts rows while COUNT(col) skips NULLs. If a group is all-NULL, SUM returns NULL, not 0 — wrap in COALESCE when finance expects zero.');
  }

  if (v.op === 'join-broadcast') {
    body = [
      `fact = spark.table(${pyStr(t)})`,
      `dim = spark.table(${pyStr(v.joinTable)})`,
      '',
      '# Broadcast only when the small side fits comfortably in executor memory',
      '# (spark.sql.autoBroadcastJoinThreshold, default 10 MB).',
      `joined = fact.join(F.broadcast(dim), on=[${joinKeys.map(pyStr).join(', ')}], how="left")`,
      '',
      'joined.show(20, truncate=False)',
    ].join('\n');
    sql = [
      `SELECT /*+ BROADCAST(${v.joinTable}) */ *`,
      `FROM ${t}`,
      `LEFT JOIN ${v.joinTable} USING (${joinKeys.join(', ')});`,
    ].join('\n');
    notes.push('A broadcast join ships the small table to every executor and skips the shuffle. Forcing it on a table that is not small causes executor OOM — check the dimension size first.');
    notes.push('LEFT JOIN keeps unmatched fact rows with NULL dimension columns; count them after the join — a rising unmatched rate is your referential-integrity alarm.');
  }

  if (v.op === 'delta-merge') {
    const cond = keys.map((k) => `target.${k} = source.${k}`).join(' AND ');
    body = [
      'from delta.tables import DeltaTable',
      '',
      `source = spark.table(${pyStr(t + '_staging')})  # new/changed rows`,
      `target = DeltaTable.forPath(spark, ${pyStr(path)})`,
      '',
      '(target.alias("target")',
      '    .merge(source.alias("source"), ' + pyStr(cond) + ')',
      '    .whenMatchedUpdateAll()',
      '    .whenNotMatchedInsertAll()',
      '    .execute())',
    ].join('\n');
    sql = [
      `MERGE INTO delta.\`${path}\` AS target`,
      `USING ${t}_staging AS source`,
      `ON ${cond}`,
      'WHEN MATCHED THEN UPDATE SET *',
      'WHEN NOT MATCHED THEN INSERT *;',
    ].join('\n');
    notes.push('MERGE fails if the source has duplicate keys matching one target row — dedupe the staging side first (the dedupe-latest operation above).');
    notes.push('Requires the Delta Lake package/extension on the cluster (io.delta:delta-spark) or a Databricks runtime; plain Spark cannot write Delta without it.');
  }

  return {
    errors: [], op: v.op,
    pyspark: `${header}${body}\n`,
    sparkSql: `-- Spark SQL equivalent (run via spark.sql(...) or a SQL cell)\n${sql}\n`,
    notes,
  };
}

export const PYSPARK_PRESETS = [
  { label: 'Dedupe orders, latest wins', v: { op: 'dedupe-latest', table: 'orders', keys: 'order_id', orderCol: 'updated_at', path: 's3://lake/orders/', format: 'parquet', partitionCols: 'order_date', groupCols: 'customer_id', aggCol: 'amount', aggFn: 'sum', joinTable: 'customers', joinKeys: 'customer_id', mode: 'overwrite', header: true } },
  { label: 'Read CSV from S3', v: { op: 'read', table: 'orders', keys: 'order_id', orderCol: 'updated_at', path: 's3://landing/orders/2026-12-19/', format: 'csv', partitionCols: 'order_date', groupCols: 'customer_id', aggCol: 'amount', aggFn: 'sum', joinTable: 'customers', joinKeys: 'customer_id', mode: 'overwrite', header: true } },
  { label: 'Delta MERGE upsert', v: { op: 'delta-merge', table: 'orders', keys: 'order_id', orderCol: 'updated_at', path: 's3://lake/delta/orders', format: 'delta', partitionCols: 'order_date', groupCols: 'customer_id', aggCol: 'amount', aggFn: 'sum', joinTable: 'customers', joinKeys: 'customer_id', mode: 'overwrite', header: true } },
  { label: 'Broadcast join to dimension', v: { op: 'join-broadcast', table: 'orders', keys: 'order_id', orderCol: 'updated_at', path: 's3://lake/orders/', format: 'parquet', partitionCols: 'order_date', groupCols: 'customer_id', aggCol: 'amount', aggFn: 'sum', joinTable: 'customers', joinKeys: 'customer_id', mode: 'overwrite', header: true } },
];
