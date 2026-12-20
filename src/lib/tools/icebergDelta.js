// Iceberg table-metadata JSON + Delta transaction-log inspector.
// Paste-only by design: it never fetches manifest lists, manifests or data files,
// so file counts/sizes come from snapshot summaries / log actions you pasted.
export const ICEBERG_SAMPLE = JSON.stringify({
  'format-version': 2, 'table-uuid': '9f2c…', location: 's3://lake/db/orders',
  'last-sequence-number': 14, 'last-updated-ms': 1766000000000,
  schemas: [
    { 'schema-id': 0, type: 'struct', fields: [
      { id: 1, name: 'order_id', required: true, type: 'long' },
      { id: 2, name: 'amount', required: false, type: 'decimal(12,2)' },
      { id: 3, name: 'ordered_at', required: true, type: 'timestamptz' } ] },
    { 'schema-id': 1, type: 'struct', fields: [
      { id: 1, name: 'order_id', required: true, type: 'long' },
      { id: 2, name: 'amount', required: false, type: 'decimal(14,2)' },
      { id: 3, name: 'ordered_at', required: true, type: 'timestamptz' },
      { id: 4, name: 'channel', required: false, type: 'string' } ] },
  ],
  'current-schema-id': 1,
  'partition-specs': [{ 'spec-id': 0, fields: [{ 'source-id': 3, 'field-id': 1000, name: 'ordered_day', transform: 'day' }] }],
  'default-spec-id': 0, 'sort-orders': [{ 'order-id': 0, fields: [] }], 'default-sort-order-id': 0,
  properties: { 'write.format.default': 'parquet', 'write.parquet.compression-codec': 'zstd' },
  'current-snapshot-id': 88213,
  snapshots: [
    { 'snapshot-id': 77100, 'timestamp-ms': 1765900000000, 'schema-id': 0,
      summary: { operation: 'append', 'added-data-files': '12', 'added-records': '480000', 'total-records': '480000', 'total-files-size': '91200000' } },
    { 'snapshot-id': 88213, 'parent-snapshot-id': 77100, 'timestamp-ms': 1766000000000, 'schema-id': 1,
      summary: { operation: 'append', 'added-data-files': '3', 'added-records': '95000', 'total-records': '575000', 'total-files-size': '109000000' } },
  ],
  refs: { main: { 'snapshot-id': 88213, type: 'branch' } },
}, null, 2);
export const DELTA_SAMPLE = [
  { protocol: { minReaderVersion: 3, minWriterVersion: 7, readerFeatures: ['columnMapping'], writerFeatures: ['columnMapping', 'deletionVectors'] } },
  { metaData: { id: 'a1b2…', format: { provider: 'parquet', options: {} },
    schemaString: JSON.stringify({ type: 'struct', fields: [
      { name: 'order_id', type: 'long', nullable: false, metadata: {} },
      { name: 'amount', type: 'decimal(12,2)', nullable: true, metadata: {} },
      { name: 'order_date', type: 'date', nullable: true, metadata: {} } ] }),
    partitionColumns: ['order_date'], configuration: { 'delta.enableChangeDataFeed': 'true' }, createdTime: 1765900000000 } },
  { add: { path: 'order_date=2026-12-19/part-0001.parquet', partitionValues: { order_date: '2026-12-19' }, size: 8400000, modificationTime: 1766000000000, dataChange: true, stats: '{"numRecords":120000}' } },
  { add: { path: 'order_date=2026-12-19/part-0002.parquet', partitionValues: { order_date: '2026-12-19' }, size: 610000, modificationTime: 1766000100000, dataChange: true, stats: '{"numRecords":9000}' } },
  { remove: { path: 'order_date=2026-12-18/part-0000.parquet', deletionTimestamp: 1766000200000, dataChange: true } },
  { commitInfo: { timestamp: 1766000200000, operation: 'MERGE', operationParameters: { predicate: 'target.order_id = source.order_id' }, engineInfo: 'Apache-Spark/3.5' } },
].map((x) => JSON.stringify(x)).join('\n');

const fmtBytes = (n) => !Number.isFinite(n) ? '—' : n >= 1e9 ? `${(n / 1e9).toFixed(2)} GB`
  : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n >= 1e3 ? `${(n / 1e3).toFixed(1)} KB` : `${n} B`;
const fmtTs = (ms) => Number.isFinite(Number(ms)) ? new Date(Number(ms)).toISOString().replace('T', ' ').slice(0, 19) + ' UTC' : '—';
const typeStr = (t) => typeof t === 'string' ? t : t?.type === 'struct' ? 'struct<…>'
  : t?.type === 'list' ? `list<${typeStr(t.element)}>` : t?.type === 'map' ? `map<${typeStr(t['key'] ?? t.keyType)},${typeStr(t.value)}>` : JSON.stringify(t);

function schemaDiff(prev, next) {
  const a = new Map((prev?.fields || []).map((f) => [f.id ?? f.name, f]));
  const b = new Map((next?.fields || []).map((f) => [f.id ?? f.name, f]));
  const changes = [];
  for (const [k, f] of b) {
    if (!a.has(k)) changes.push(`+ ${f.name} ${typeStr(f.type)} (added)`);
    else {
      const o = a.get(k);
      if (o.name !== f.name) changes.push(`~ ${o.name} → ${f.name} (renamed, same field id)`);
      if (typeStr(o.type) !== typeStr(f.type)) changes.push(`~ ${f.name}: ${typeStr(o.type)} → ${typeStr(f.type)} (type promotion/change)`);
      if (o.required !== undefined && f.required !== undefined && o.required !== f.required)
        changes.push(`~ ${f.name}: required ${o.required} → ${f.required}`);
    }
  }
  for (const [k, f] of a) if (!b.has(k)) changes.push(`− ${f.name} (dropped)`);
  return changes;
}

function inspectIceberg(m) {
  const warnings = [];
  const schemas = m.schemas || (m.schema ? [m.schema] : []);
  const current = schemas.find((s) => s['schema-id'] === m['current-schema-id']) || schemas[schemas.length - 1];
  const evolution = [];
  for (let i = 1; i < schemas.length; i++)
    evolution.push({ from: schemas[i - 1]['schema-id'], to: schemas[i]['schema-id'], changes: schemaDiff(schemas[i - 1], schemas[i]) });
  const specs = m['partition-specs'] || [];
  const fieldName = (id) => current?.fields?.find((f) => f.id === id)?.name || `#${id}`;
  const snapshots = (m.snapshots || []).map((s) => ({
    id: s['snapshot-id'], parent: s['parent-snapshot-id'] ?? null, when: fmtTs(s['timestamp-ms']),
    operation: s.summary?.operation || '—', schemaId: s['schema-id'],
    addedFiles: Number(s.summary?.['added-data-files']) || 0,
    addedRecords: Number(s.summary?.['added-records']) || 0,
    totalRecords: Number(s.summary?.['total-records']) || null,
    totalSize: s.summary?.['total-files-size'] ? fmtBytes(Number(s.summary['total-files-size'])) : '—',
    current: s['snapshot-id'] === m['current-snapshot-id'],
  }));
  const cur = snapshots.find((s) => s.current);
  if (snapshots.length > 50) warnings.push(`${snapshots.length} snapshots retained — check expire_snapshots / retention; old snapshots pin data files and storage.`);
  if (cur?.addedFiles && cur.addedRecords / cur.addedFiles < 10000)
    warnings.push(`Latest append averaged ${Math.round(cur.addedRecords / cur.addedFiles).toLocaleString()} records/file — small-file territory; consider rewrite_data_files / compaction.`);
  if (!m['current-snapshot-id'] && m['current-snapshot-id'] !== -1) warnings.push('No current-snapshot-id — empty table or truncated metadata paste.');
  if ((m['format-version'] || 1) < 2) warnings.push('Format v1: no row-level deletes (merge-on-read needs v2+).');
  return {
    format: 'Apache Iceberg', warnings, evolution, snapshots,
    headline: `Iceberg v${m['format-version'] ?? '?'} · ${current?.fields?.length ?? 0} columns · ${snapshots.length} snapshot(s)`,
    rows: [
      ['Location', m.location || '—'], ['Table UUID', m['table-uuid'] || '—'],
      ['Last updated', fmtTs(m['last-updated-ms'])], ['Current schema id', String(m['current-schema-id'] ?? '—')],
      ['Current snapshot', String(m['current-snapshot-id'] ?? '—')],
      ['Refs / branches', Object.entries(m.refs || {}).map(([k, r]) => `${k} (${r.type})`).join(', ') || 'main only'],
      ['Partition spec', specs.map((sp) => (sp.fields || []).map((f) => `${f.transform}(${fieldName(f['source-id'])}) as ${f.name}`).join(', ') || 'unpartitioned').join(' | ') || '—'],
      ['Sort order', (m['sort-orders'] || []).map((o) => (o.fields || []).map((f) => `${fieldName(f['source-id'])} ${f.direction || ''}`).join(', ') || 'unsorted').join(' | ') || '—'],
      ['Properties', Object.entries(m.properties || {}).map(([k, v]) => `${k}=${v}`).join('; ') || '—'],
    ],
    columns: (current?.fields || []).map((f) => ({ name: f.name, type: typeStr(f.type), required: !!f.required, id: f.id })),
  };
}

function inspectDelta(actions) {
  const warnings = [];
  const protocol = actions.find((a) => a.protocol)?.protocol;
  const meta = actions.filter((a) => a.metaData).at(-1)?.metaData;
  const adds = actions.filter((a) => a.add).map((a) => a.add);
  const removes = actions.filter((a) => a.remove).map((a) => a.remove);
  const commits = actions.filter((a) => a.commitInfo).map((a) => a.commitInfo);
  let fields = [];
  try { fields = JSON.parse(meta?.schemaString || '{}').fields || []; } catch { warnings.push('metaData.schemaString is not parseable JSON.'); }
  const removedPaths = new Set(removes.map((r) => r.path));
  const live = adds.filter((a) => !removedPaths.has(a.path));
  const totalBytes = live.reduce((s, a) => s + (a.size || 0), 0);
  const records = live.reduce((s, a) => { try { return s + (JSON.parse(a.stats || '{}').numRecords || 0); } catch { return s; } }, 0);
  const small = live.filter((a) => (a.size || 0) < 16 * 1024 * 1024).length;
  if (live.length && small / live.length > 0.5)
    warnings.push(`${small}/${live.length} live files are under 16 MB — small-file problem; OPTIMIZE / auto-compaction territory.`);
  if (removes.length) warnings.push(`${removes.length} tombstone(s) in this paste — files stay until VACUUM passes the retention window; a paste of one log file is not the whole table state.`);
  if (protocol && protocol.minWriterVersion >= 7 && !protocol.writerFeatures)
    warnings.push('Writer version 7 without writerFeatures listed — check table features before writing with an older engine.');
  return {
    format: 'Delta Lake', warnings, evolution: [],
    headline: `Delta · reader v${protocol?.minReaderVersion ?? '?'} / writer v${protocol?.minWriterVersion ?? '?'} · ${fields.length} columns · ${live.length} live file(s) in paste`,
    rows: [
      ['Table id', meta?.id || '—'], ['Format', meta?.format?.provider || 'parquet'],
      ['Partition columns', (meta?.partitionColumns || []).join(', ') || 'unpartitioned'],
      ['Reader features', (protocol?.readerFeatures || []).join(', ') || '—'],
      ['Writer features', (protocol?.writerFeatures || []).join(', ') || '—'],
      ['Configuration', Object.entries(meta?.configuration || {}).map(([k, v]) => `${k}=${v}`).join('; ') || '—'],
      ['Live size (paste)', fmtBytes(totalBytes)], ['Live records (stats)', records ? records.toLocaleString() : '— (no stats in paste)'],
      ['Avg live file', live.length ? fmtBytes(totalBytes / live.length) : '—'],
      ['Commits in paste', commits.map((c) => `${c.operation} @ ${fmtTs(c.timestamp)}`).join('; ') || '—'],
    ],
    columns: fields.map((f) => ({ name: f.name, type: typeStr(f.type), required: f.nullable === false, id: f.metadata?.['delta.columnMapping.id'] ?? '—' })),
    snapshots: commits.map((c, i) => ({ id: i, when: fmtTs(c.timestamp), operation: c.operation || '—',
      addedFiles: adds.length, addedRecords: records, totalRecords: records || null, totalSize: fmtBytes(totalBytes), current: i === commits.length - 1 })),
    files: live.slice(0, 50).map((a) => ({ path: a.path, size: fmtBytes(a.size || 0),
      partitions: Object.entries(a.partitionValues || {}).map(([k, v]) => `${k}=${v}`).join(', ') })),
  };
}

export function inspectMetadata(text) {
  const t = String(text || '').trim();
  if (!t) return { errors: ['Paste Iceberg table metadata JSON, or Delta _delta_log JSON lines (one action per line).'] };
  // Whole-JSON first (Iceberg, or a JSON array of Delta actions)
  try {
    const v = JSON.parse(t);
    if (Array.isArray(v)) {
      if (v.some((a) => a && (a.protocol || a.metaData || a.add || a.remove))) return { errors: [], ...inspectDelta(v) };
      return { errors: ['JSON array parsed, but no Delta actions (protocol/metaData/add/remove) found in it.'] };
    }
    if (v && ('format-version' in v || 'current-snapshot-id' in v || v.schemas || v['partition-specs']))
      return { errors: [], ...inspectIceberg(v) };
    if (v && (v.protocol || v.metaData || v.add)) return { errors: [], ...inspectDelta([v]) };
    return { errors: ['JSON parsed, but it is neither Iceberg table metadata (format-version/schemas/snapshots) nor a Delta log action. Did you paste a manifest or a data file instead?'] };
  } catch { /* try NDJSON Delta log */ }
  const actions = []; const errors = [];
  t.split('\n').forEach((line, i) => {
    const s = line.trim(); if (!s) return;
    try { actions.push(JSON.parse(s)); } catch (e) { errors.push(`Line ${i + 1}: ${e.message}`); }
  });
  if (actions.some((a) => a && (a.protocol || a.metaData || a.add || a.remove || a.commitInfo)))
    return { errors: [], warnings: errors, ...inspectDelta(actions) };
  return { errors: errors.length ? errors : ['Could not parse as Iceberg metadata JSON or Delta log lines.'] };
}
