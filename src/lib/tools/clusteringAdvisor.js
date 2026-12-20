// Snowflake clustering-key advisor. HEURISTIC rules, labelled as such:
// it scores candidate columns from size / cardinality / filter share
// you supply. It cannot see micro-partition metadata, query history or
// overlap depth — SYSTEM$CLUSTERING_INFORMATION on the real table is
// the ground truth. Pure, no I/O.

export function parseColumns(text) {
  // One per line: name, type, distinct_count, filter_share_pct
  // e.g.  event_date, date, 730, 80
  return String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
    const [name = '', type = 'string', distinct = '', filterShare = ''] = line.split(',').map((s) => s.trim());
    return { name, type: type.toLowerCase(), distinct: Number(distinct), filterShare: Number(filterShare) };
  });
}

export function adviseClustering(input = {}) {
  const errors = [];
  const warnings = [];
  const table = String(input.table ?? '').trim() || 'my_table';
  const sizeGB = Number(input.sizeGB);
  const rowCount = Number(input.rowCount);
  const dailyQueries = Number(input.dailyQueries ?? 0);
  const churnPctPerDay = Number(input.churnPctPerDay ?? 0);
  const creditPrice = Number(input.creditPrice ?? 3);
  const reclusterCreditsPerDay = Number(input.reclusterCreditsPerDay ?? 0);
  const columns = parseColumns(input.columns);
  if (!Number.isFinite(sizeGB) || sizeGB <= 0) errors.push('Table size (GB) must be greater than 0 — check INFORMATION_SCHEMA.TABLES or TABLE_STORAGE_METRICS.');
  if (!Number.isFinite(rowCount) || rowCount <= 0) errors.push('Row count must be greater than 0.');
  if (!columns.length) errors.push('Add candidate columns, one per line: name, type, distinct_count, filter_share_pct.');
  columns.forEach((c) => {
    if (!/^[A-Za-z_][\w]*$/.test(c.name)) errors.push(`Column "${c.name}" is not a plain identifier.`);
    if (!Number.isFinite(c.distinct) || c.distinct < 1) errors.push(`Column ${c.name}: distinct_count must be a number ≥ 1 (APPROX_COUNT_DISTINCT is fine).`);
    if (!Number.isFinite(c.filterShare) || c.filterShare < 0 || c.filterShare > 100) errors.push(`Column ${c.name}: filter_share_pct must be 0–100 (share of queries filtering on it).`);
  });
  if (!(creditPrice >= 0)) errors.push('Credit price must be ≥ 0.');
  if (errors.length) return { errors, warnings };

  const scored = columns.map((c) => {
    const ratio = c.distinct / rowCount;
    let score = c.filterShare; // how often queries filter on it dominates
    const notes = [];
    if (c.distinct < 10) { score -= 40; notes.push('very low cardinality — alone it prunes almost nothing; only useful after a stronger key'); }
    else if (c.distinct < 1000) { score += 10; notes.push('low-medium cardinality: good pruning per value'); }
    else if (ratio > 0.5) { score -= 35; notes.push('near-unique: clustering on it fights natural ingestion order and reclustering never settles'); }
    else if (ratio > 0.05) { score -= 10; notes.push('high cardinality: consider a truncated expression (DATE_TRUNC / LEFT) instead of the raw column'); }
    if (['date', 'timestamp', 'datetime'].includes(c.type)) { score += 15; notes.push('date/time columns align with how data usually arrives — cheapest to keep clustered'); }
    if (c.filterShare < 10) notes.push('rarely filtered on — clustering for <10% of queries rarely pays its reclustering bill');
    const expr = c.type === 'timestamp' || c.type === 'datetime' ? `DATE_TRUNC('day', ${c.name})` : c.name;
    return { ...c, ratio, score: Math.round(score), notes, expr };
  }).sort((a, b) => b.score - a.score);

  let verdict; let recommendation;
  const monthlyReclusterCost = reclusterCreditsPerDay * 30.44 * creditPrice;
  if (sizeGB < 50) {
    verdict = 'Do not cluster (heuristic)';
    recommendation = `At ~${sizeGB} GB the table is likely only tens of micro-partitions; full scans are already cheap and reclustering credits would cost more than the pruning saves. Snowflake's own guidance targets multi-TB tables. Spend the effort on warehouse sizing and query shape instead.`;
  } else if (sizeGB < 500) {
    verdict = 'Probably not yet (heuristic)';
    recommendation = `At ~${sizeGB} GB, first check SYSTEM$CLUSTERING_INFORMATION and the query profile's partitions-scanned ratio. Cluster only if selective filters still scan most partitions and the table is queried heavily (${dailyQueries || '—'} queries/day supplied).`;
  } else {
    verdict = 'Clustering candidate (heuristic)';
    recommendation = `At ~${sizeGB} GB with selective filters, a clustering key can cut partitions scanned materially. Validate with clustering depth/overlap before and after, and watch automatic-clustering credits for the first weeks.`;
  }
  const keyCols = scored.filter((c) => c.score > 0).slice(0, 3);
  if (sizeGB >= 50 && !keyCols.length) warnings.push('No candidate scored above zero — the honest answer may be "fix the filters first": clustering cannot prune on columns queries do not filter by.');
  if (churnPctPerDay > 5) warnings.push(`Churn of ${churnPctPerDay}%/day is high: reclustering works constantly to maintain depth. Budget for it or cluster on the append-order column (usually the date) only.`);
  if (keyCols.length > 1 && keyCols[0].filterShare < 50) warnings.push('Leading key column is filtered in under half of queries — every query not filtering on it gets little pruning. Order keys by filter frequency, not by table layout.');

  const ddl = keyCols.length && sizeGB >= 50
    ? `ALTER TABLE ${table} CLUSTER BY (${keyCols.map((c) => c.expr).join(', ')});\n-- Automatic clustering is on by default once a key exists; verify:\nSHOW TABLES LIKE '${table.split('.').pop()}';\nSELECT SYSTEM$CLUSTERING_INFORMATION('${table}');\n-- To stop paying for reclustering:\n-- ALTER TABLE ${table} SUSPEND RECLUSTER;`
    : null;
  return { errors, warnings, scored, verdict, recommendation, keyCols, ddl, monthlyReclusterCost, heuristic: true };
}
