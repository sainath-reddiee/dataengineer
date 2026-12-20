// Retention & purge SQL generator. Dry-run-first by construction:
// count → archive (optional) → batched delete → verify. Never a bare DELETE.
const DIALECTS = {
  snowflake: { label: 'Snowflake', quote: (s) => `"${s.replace(/"/g, '""')}"`,
    cutoff: (col, days) => `${col} < DATEADD(day, -${days}, CURRENT_DATE())`,
    note: 'Time Travel still retains deleted rows for the table retention period — storage is reclaimed only after Time Travel + Fail-safe expire. Purge ≠ instant storage saving, and a legal erasure may need the retention window shortened too.' },
  bigquery: { label: 'BigQuery', quote: (s) => `\`${s.replace(/`/g, '')}\``,
    cutoff: (col, days) => `${col} < DATE_SUB(CURRENT_DATE(), INTERVAL ${days} DAY)`,
    note: 'If the table is date-partitioned, prefer partition expiration (ALTER TABLE … SET OPTIONS(partition_expiration_days=…)) over DML deletes — free, instant, no DML quota. DML also cannot touch rows in the streaming buffer (~90 min).' },
  postgres: { label: 'PostgreSQL', quote: (s) => `"${s.replace(/"/g, '""')}"`,
    cutoff: (col, days) => `${col} < CURRENT_DATE - INTERVAL '${days} days'`,
    note: 'DELETE leaves dead tuples: autovacuum reclaims space for reuse, not back to the OS. For very old partitions, declarative partitioning + DROP PARTITION is instant and bloat-free.' },
  databricks: { label: 'Databricks / Delta', quote: (s) => `\`${s.replace(/`/g, '')}\``,
    cutoff: (col, days) => `${col} < DATE_ADD(CURRENT_DATE(), -${days})`,
    note: 'DELETE on Delta only tombstones files. Physical removal needs VACUUM … RETAIN <hours> HOURS, and time-travel reads survive until then — plan both steps for an erasure deadline.' },
  duckdb: { label: 'DuckDB', quote: (s) => `"${s.replace(/"/g, '""')}"`,
    cutoff: (col, days) => `${col} < CURRENT_DATE - INTERVAL ${days} DAY`,
    note: 'DuckDB deletes mark rows; CHECKPOINT / VACUUM rewrites storage. On Parquet-backed tables, rewrite the files instead.' },
};
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*){0,2}$/;
export function generatePurge(v) {
  const errors = []; const warnings = [];
  const d = DIALECTS[v.dialect] || DIALECTS.snowflake;
  const table = String(v.table || '').trim(), dateCol = String(v.dateColumn || '').trim();
  const days = Math.round(Number(v.retentionDays));
  const batchDays = Math.max(1, Math.round(Number(v.batchDays) || 7));
  const archive = String(v.archiveTable || '').trim();
  const legalHold = String(v.legalHoldColumn || '').trim();
  if (!IDENT.test(table)) errors.push('Table must be a plain (optionally qualified) identifier like analytics.events — no spaces, quotes or expressions.');
  if (!IDENT.test(dateCol) || dateCol.includes('.')) errors.push('Date/partition column must be a plain column name.');
  if (!Number.isFinite(days) || days < 0) errors.push('Retention days must be 0 or more.');
  if (archive && !IDENT.test(archive)) errors.push('Archive table must be a plain (optionally qualified) identifier.');
  if (legalHold && (!IDENT.test(legalHold) || legalHold.includes('.'))) errors.push('Legal-hold column must be a plain column name.');
  if (errors.length) return { errors };
  const T = table.split('.').map(d.quote).join('.');
  const C = d.quote(dateCol);
  const hold = legalHold ? ` AND (${d.quote(legalHold)} IS NULL OR ${d.quote(legalHold)} = FALSE)` : '';
  const where = `${d.cutoff(C, days)}${hold}`;
  if (!legalHold) warnings.push('No legal-hold column set. If litigation/regulatory holds exist anywhere in this table, stop — a retention purge that deletes held records is a legal problem, not a data problem. Confirm with the data owner first.');
  if (days < 30) warnings.push(`Retention of ${days} days is short — double-check it against downstream backfill windows, ML training lookbacks and audit requirements before running.`);
  warnings.push('Cutoff uses CURRENT_DATE in the session timezone. For UTC-midnight semantics, pin the session timezone or compare against a UTC timestamp explicitly — an off-by-one-day purge is still a purge.');
  warnings.push(d.note);
  const batchWhere = v.dialect === 'bigquery'
    ? `${C} >= DATE_SUB(CURRENT_DATE(), INTERVAL ${days + batchDays} DAY) AND ${where}`
    : null;
  const lines = [
    `-- Retention purge: keep ${days} days in ${table} (${d.label})`,
    `-- Generated ${new Date().toISOString().slice(0, 10)} · Run step 1 first. Do not skip to the DELETE.`,
    '',
    '-- 1) DRY RUN — how much would go, and how old is it?',
    `SELECT COUNT(*) AS rows_to_purge, MIN(${C}) AS oldest, MAX(${C}) AS newest`,
    `FROM ${T}`,
    `WHERE ${where};`,
    '',
  ];
  if (archive) lines.push(
    '-- 2) ARCHIVE before deleting (idempotent only if you purge in one pass —',
    '--    re-running after a partial failure can duplicate; check counts first)',
    `INSERT INTO ${archive.split('.').map(d.quote).join('.')}`,
    `SELECT * FROM ${T} WHERE ${where};`,
    '');
  lines.push(
    `-- ${archive ? 3 : 2}) DELETE in ${batchDays}-day batches — repeat until 0 rows affected.`,
    '--    Batching bounds transaction size, lock time and undo/redo pressure.',
    v.dialect === 'postgres'
      ? `DELETE FROM ${T} WHERE ctid IN (\n  SELECT ctid FROM ${T} WHERE ${where} LIMIT 100000\n);  -- repeat`
      : batchWhere
        ? `DELETE FROM ${T} WHERE ${batchWhere};\n-- then shift the window back ${batchDays} days at a time until the dry-run count is 0`
        : `DELETE FROM ${T} WHERE ${where};\n-- (add a ${batchDays}-day lower bound on ${dateCol} per pass if the dry-run count is large)`,
    '',
    `-- ${archive ? 4 : 3}) VERIFY — expect 0`,
    `SELECT COUNT(*) AS remaining_expired FROM ${T} WHERE ${where};`,
  );
  if (v.dialect === 'databricks') lines.push('', '-- 5) PHYSICAL REMOVAL (Delta): tombstones are not erasure',
    `VACUUM ${T} RETAIN 168 HOURS;  -- lower only with delta.deletedFileRetentionDuration understood`);
  if (v.dialect === 'bigquery') lines.push('', '-- Alternative (partitioned tables): let BigQuery expire partitions for you',
    `-- ALTER TABLE ${T} SET OPTIONS (partition_expiration_days = ${days});`);
  return { errors, warnings, sql: lines.join('\n'), label: d.label };
}
