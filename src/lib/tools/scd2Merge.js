// G3: SCD Type 2 MERGE generator (warehouse SQL, the non-dbt twin of the
// dbt snapshot generator). Two statements, because one MERGE cannot both
// expire the current row and insert its successor for the same key:
//   1. UPDATE — close current rows whose tracked attributes changed.
//   2. INSERT — add the new version for changed keys + first version for
//      brand-new keys, guarded so re-running the batch is a no-op.
// Optional hash-diff column replaces the column-by-column NULL-safe
// comparison. Dialects: Snowflake, BigQuery, PostgreSQL, Databricks.

export const SCD2_DIALECTS = {
  snowflake: { label: 'Snowflake', quote: (c) => `"${c}"`, now: 'CURRENT_TIMESTAMP()', hash: (expr) => `MD5(${expr})`, castText: (c) => `COALESCE(${c}::VARCHAR, '')` },
  bigquery: { label: 'BigQuery', quote: (c) => `\`${c}\``, now: 'CURRENT_TIMESTAMP()', hash: (expr) => `TO_HEX(MD5(${expr}))`, castText: (c) => `COALESCE(CAST(${c} AS STRING), '')` },
  postgres: { label: 'PostgreSQL', quote: (c) => `"${c}"`, now: 'CURRENT_TIMESTAMP', hash: (expr) => `md5(${expr})`, castText: (c) => `COALESCE(${c}::text, '')` },
  databricks: { label: 'Databricks', quote: (c) => `\`${c}\``, now: 'current_timestamp()', hash: (expr) => `md5(${expr})`, castText: (c) => `COALESCE(CAST(${c} AS STRING), '')` },
};

const IDENT = /^[A-Za-z_][A-Za-z0-9_$]*(\.[A-Za-z_][A-Za-z0-9_$]*){0,2}$/;
const COL = /^[A-Za-z_][A-Za-z0-9_$]*$/;

export const parseColumnList = (text) =>
  String(text ?? '').split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);

export function generateScd2(input) {
  const errors = [];
  const warnings = [];
  const d = SCD2_DIALECTS[input.dialect];
  if (!d) errors.push('Choose a SQL dialect.');
  const target = String(input.targetTable || '').trim();
  const staging = String(input.stagingTable || '').trim();
  if (!IDENT.test(target)) errors.push('Target dimension table must look like analytics.dim_customer.');
  if (!IDENT.test(staging)) errors.push('Staging table must look like staging.stg_customer.');
  if (target && target.toLowerCase() === staging.toLowerCase()) errors.push('Target and staging are the same table — staging must hold the incoming snapshot, separate from the dimension.');

  const keys = parseColumnList(input.naturalKeys);
  const tracked = parseColumnList(input.trackedColumns);
  if (!keys.length) errors.push('List at least one natural-key column (the business key that identifies the entity).');
  if (!tracked.length) errors.push('List at least one tracked column — SCD2 exists to version changes in these attributes.');
  for (const c of [...keys, ...tracked]) {
    if (!COL.test(c)) errors.push(`"${c}" must be a single column name (letters, digits, underscores).`);
  }
  const dupes = [...keys, ...tracked].filter((c, i, a) => a.indexOf(c) !== i);
  if (dupes.length) errors.push(`Column(s) listed twice: ${[...new Set(dupes)].join(', ')}.`);
  const overlap = keys.filter((k) => tracked.includes(k));
  if (overlap.length) errors.push(`Natural key column(s) cannot also be tracked attributes: ${overlap.join(', ')}. If the key changes it is a different entity, not a new version.`);

  const validFrom = String(input.validFromColumn || 'valid_from').trim();
  const validTo = String(input.validToColumn || 'valid_to').trim();
  const isCurrent = String(input.isCurrentColumn || 'is_current').trim();
  const hashColumn = String(input.hashColumn || '').trim();
  const surrogate = String(input.surrogateKeyColumn || '').trim();
  for (const [label, c] of [['Valid-from', validFrom], ['Valid-to', validTo], ['Is-current', isCurrent]]) {
    if (!COL.test(c)) errors.push(`${label} column must be a single column name.`);
  }
  if (input.useHashDiff && !COL.test(hashColumn)) errors.push('Hash-diff column must be a single column name (e.g. row_hash).');
  if (surrogate && !COL.test(surrogate)) errors.push('Surrogate key column must be a single column name, or blank if the warehouse generates it (identity/autoincrement).');
  const reserved = [validFrom, validTo, isCurrent, ...(input.useHashDiff ? [hashColumn] : []), ...(surrogate ? [surrogate] : [])];
  const clash = reserved.filter((c) => keys.includes(c) || tracked.includes(c));
  if (clash.length) errors.push(`SCD bookkeeping column(s) clash with key/tracked columns: ${clash.join(', ')}. Rename the bookkeeping columns.`);
  if (errors.length) return { errors, warnings };

  const q = d.quote;
  const openEnded = input.highDate ? `TIMESTAMP '9999-12-31'` : 'NULL';
  const keyJoin = keys.map((k) => `t.${q(k)} = s.${q(k)}`).join('\n     AND ');
  const hashExpr = (alias) => d.hash(tracked.map((c) => d.castText(`${alias}.${q(c)}`)).join(` || '|' || `));
  const changedPredicate = input.useHashDiff
    ? `t.${q(hashColumn)} <> ${hashExpr('s')}`
    : tracked.map((c) => `t.${q(c)} IS DISTINCT FROM s.${q(c)}`).join('\n        OR ');
  const changedBlock = input.useHashDiff
    ? `AND ${changedPredicate}`
    : `AND (${changedPredicate})`;

  const expire = [
    `-- Step 1: expire current rows whose tracked attributes changed (${d.label})`,
    `UPDATE ${target} AS t`,
    `SET ${q(validTo)} = ${d.now},`,
    `    ${q(isCurrent)} = FALSE`,
    `FROM ${staging} AS s`,
    `WHERE ${keyJoin}`,
    `  AND t.${q(isCurrent)} = TRUE`,
    `  ${changedBlock}`,
  ].join('\n') + ';';

  const insertColumns = [
    ...(surrogate ? [surrogate] : []),
    ...keys, ...tracked,
    ...(input.useHashDiff ? [hashColumn] : []),
    validFrom, validTo, isCurrent,
  ];
  const surrogateExpr = surrogate
    ? (input.dialect === 'bigquery'
      ? `GENERATE_UUID()`
      : input.dialect === 'postgres' ? `gen_random_uuid()::text`
        : input.dialect === 'databricks' ? `uuid()` : `UUID_STRING()`)
    : null;
  const selectExprs = [
    ...(surrogate ? [surrogateExpr] : []),
    ...keys.map((k) => `s.${q(k)}`),
    ...tracked.map((c) => `s.${q(c)}`),
    ...(input.useHashDiff ? [hashExpr('s')] : []),
    d.now, openEnded, 'TRUE',
  ];
  const insert = [
    '-- Step 2: insert new versions (changed keys) and first versions (new keys).',
    '-- The NOT EXISTS guard makes re-running the same batch a no-op.',
    `INSERT INTO ${target} (${insertColumns.map(q).join(', ')})`,
    `SELECT ${selectExprs.join(', ')}`,
    `FROM ${staging} AS s`,
    `WHERE NOT EXISTS (`,
    `  SELECT 1 FROM ${target} AS t`,
    `  WHERE ${keyJoin}`,
    `    AND t.${q(isCurrent)} = TRUE`,
    `)`,
  ].join('\n') + ';';

  const ddlHint = [
    `-- Target shape this script expects (adapt types to your warehouse):`,
    `-- ${target} (`,
    ...(surrogate ? [`--   ${surrogate}  -- surrogate key, one per version`] : []),
    ...keys.map((k) => `--   ${k}  -- natural key`),
    ...tracked.map((c) => `--   ${c}  -- tracked attribute`),
    ...(input.useHashDiff ? [`--   ${hashColumn}  -- hash of tracked attributes`] : []),
    `--   ${validFrom} TIMESTAMP, ${validTo} TIMESTAMP, ${isCurrent} BOOLEAN)`,
  ].join('\n');

  warnings.push('Run both steps in one transaction. Between step 1 and step 2 the changed keys have no current row — a reader in that window sees the entity vanish.');
  warnings.push('Staging must contain exactly one row per natural key. Duplicates in staging expire-then-insert multiple current versions; dedupe staging first (see the Dedupe Key Analyser).');
  if (!input.useHashDiff && input.dialect === 'bigquery') {
    warnings.push('BigQuery supports IS DISTINCT FROM — kept here for NULL-safe comparison. If your tracked list is long, the hash-diff option produces a much shorter predicate.');
  }
  if (input.useHashDiff) {
    warnings.push('Hash-diff compares text casts joined with | — a value containing | in adjacent columns could theoretically collide. Acceptable for change detection; do not use the hash as a key.');
  }
  warnings.push('Hard deletes are not handled: entities that vanish from staging stay current forever. If the source deletes, add a third step expiring current rows with no staging match — and confirm with the business that disappearance really means deletion.');

  return { errors, warnings, expire, insert, ddlHint, combined: `${ddlHint}\n\n${expire}\n\n${insert}` };
}

export const SCD2_EXAMPLE = {
  dialect: 'snowflake',
  targetTable: 'analytics.dim_customer',
  stagingTable: 'staging.stg_customer',
  naturalKeys: 'customer_id',
  trackedColumns: 'customer_name, segment, region, account_manager',
  validFromColumn: 'valid_from',
  validToColumn: 'valid_to',
  isCurrentColumn: 'is_current',
  useHashDiff: false,
  hashColumn: 'row_hash',
  surrogateKeyColumn: '',
  highDate: false,
};
