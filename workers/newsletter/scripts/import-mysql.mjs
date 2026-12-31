// MySQL -> D1 importer, DRY-RUN ONLY. Reads a JSON export of the PHP
// plugin tables ({subscribers, candidates, queue, send_ledger,
// suppressions, settings}) and emits (a) a counts-by-kind report with NO
// email addresses, and (b) optionally an .sql file for a later, separately
// approved `wrangler d1 execute --file`. It never connects to MySQL, D1 or
// any network, never sends mail, and refuses to run without --dry-run
// unless --emit-sql is given (which still only writes a local file).
//
// Transform rules (P3-1 §9 / Phase 3 packet D1-3):
//  - emails lowercased+trimmed; email_hash = sha256(email)
//  - plaintext subscriber token -> token_hash = sha256(token); the raw
//    token never appears in the SQL or the report
//  - MySQL naive datetimes are IST (site timezone) -> UTC ISO-8601 'Z'
//  - row IDs preserved; topics/payload/segment_counts validated as JSON
//  - unknown columns preserved in extra_json; is_test -> is_test column
//  - settings issue_number: imported value wins only if > 0; a 0/missing
//    value NEVER overwrites (seed 0 must not clobber live numbering) and
//    is reported as a blocker for the operator to resolve explicitly
//  - mode/dispatch_paused are NOT imported: shadow stays test+paused
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const sha256 = (s) => createHash('sha256').update(String(s)).digest('hex');

/** 'YYYY-MM-DD HH:MM:SS' IST -> UTC ISO; ISO inputs pass through normalised. */
export function istToUtc(value) {
  if (value === null || value === undefined || value === '') return null;
  const s = String(value).trim();
  if (/Z$|[+-]\d{2}:?\d{2}$/.test(s)) {
    const d = new Date(s);
    return Number.isNaN(d) ? null : d.toISOString().replace(/\.\d{3}Z$/, 'Z');
  }
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, sec] = m;
  // IST = UTC+05:30, no DST.
  const utc = Date.UTC(+y, +mo - 1, +d, +h, +mi, +(sec ?? 0)) - (5 * 60 + 30) * 60000;
  return new Date(utc).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

const STATUSES = ['pending', 'active', 'unsubscribed'];
const FREQUENCIES = ['weekly_only', 'every_article', 'both'];

function jsonOr(value, fallback, errors, label) {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'object') return JSON.stringify(value);
  try { JSON.parse(value); return String(value); }
  catch { errors.push(`${label}: invalid JSON, replaced with ${fallback}`); return fallback; }
}

export function transformExport(exp) {
  const errors = [];
  const rows = { subscribers: [], candidates: [], queue: [], send_ledger: [], suppressions: [] };
  const seenEmails = new Set();

  for (const r of exp.subscribers ?? []) {
    const email = String(r.email ?? '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 190) {
      errors.push(`subscriber id=${r.id}: invalid email, skipped`); continue;
    }
    if (seenEmails.has(email)) { errors.push(`subscriber id=${r.id}: duplicate email, skipped`); continue; }
    seenEmails.add(email);
    const status = STATUSES.includes(r.status) ? r.status : 'pending';
    if (r.status && !STATUSES.includes(r.status)) errors.push(`subscriber id=${r.id}: unknown status '${r.status}' -> pending`);
    const frequency = FREQUENCIES.includes(r.frequency) ? r.frequency : 'weekly_only';
    const known = new Set(['id','email','subscribed_date','status','token','confirmed_date','frequency','topics','first_name','source','confirm_expires','suppressed_at','suppression_reason','unsubscribed_at','updated_at','public_id','is_test','created_at','soft_bounce_count','last_soft_bounce_at']);
    const extra = Object.fromEntries(Object.entries(r).filter(([k]) => !known.has(k)));
    rows.subscribers.push({
      id: r.id, public_id: r.public_id ?? null, email, email_hash: sha256(email),
      status, frequency,
      topics: jsonOr(r.topics, '[]', errors, `subscriber id=${r.id} topics`),
      first_name: r.first_name ?? null, source: r.source ?? null,
      token_hash: r.token ? sha256(r.token) : null,
      subscribed_date: istToUtc(r.subscribed_date), confirmed_date: istToUtc(r.confirmed_date),
      confirm_expires: istToUtc(r.confirm_expires), suppressed_at: istToUtc(r.suppressed_at),
      suppression_reason: r.suppression_reason ?? null,
      unsubscribed_at: istToUtc(r.unsubscribed_at),
      created_at: istToUtc(r.created_at ?? r.subscribed_date), updated_at: istToUtc(r.updated_at),
      soft_bounce_count: r.soft_bounce_count ?? 0,
      last_soft_bounce_at: istToUtc(r.last_soft_bounce_at),
      is_test: r.is_test ? 1 : 0,
      extra_json: Object.keys(extra).length ? JSON.stringify(extra) : null,
    });
  }

  for (const r of exp.candidates ?? []) {
    const known = new Set(['id','public_id','type','status','item_key','post_id','title','subject','preheader','topics','payload','segment_counts','source','created_by','approved_by','approved_at','scheduled_for','test_sent_at','sent_at','block_reason','created_at','updated_at']);
    const extra = Object.fromEntries(Object.entries(r).filter(([k]) => !known.has(k)));
    rows.candidates.push({
      id: r.id, public_id: r.public_id ?? null, type: r.type, status: r.status ?? 'pending_approval',
      item_key: r.item_key, post_id: r.post_id ?? null, title: r.title ?? '', subject: r.subject ?? '',
      preheader: r.preheader ?? '',
      topics: jsonOr(r.topics, '[]', errors, `candidate id=${r.id} topics`),
      payload: jsonOr(r.payload, null, errors, `candidate id=${r.id} payload`),
      segment_counts: jsonOr(r.segment_counts, null, errors, `candidate id=${r.id} segment_counts`),
      source: r.source ?? 'seed',
      created_by: r.created_by == null ? null : String(r.created_by),
      approved_by: r.approved_by == null ? null : String(r.approved_by),
      approved_at: istToUtc(r.approved_at), scheduled_for: istToUtc(r.scheduled_for),
      test_sent_at: istToUtc(r.test_sent_at), sent_at: istToUtc(r.sent_at),
      block_reason: r.block_reason ?? null,
      created_at: istToUtc(r.created_at) ?? '1970-01-01T00:00:00Z',
      updated_at: istToUtc(r.updated_at),
      extra_json: Object.keys(extra).length ? JSON.stringify(extra) : null,
    });
  }

  for (const r of exp.queue ?? []) {
    rows.queue.push({
      id: r.id, candidate_id: r.candidate_id, subscriber_id: r.subscriber_id,
      item_key: r.item_key, type: r.type, status: r.status ?? 'pending',
      scheduled_for: istToUtc(r.scheduled_for), attempts: r.attempts ?? 0,
      last_error: r.last_error ?? null, sent_at: istToUtc(r.sent_at),
      created_at: istToUtc(r.created_at) ?? '1970-01-01T00:00:00Z',
      updated_at: istToUtc(r.updated_at),
    });
  }

  for (const r of exp.send_ledger ?? []) {
    rows.send_ledger.push({
      id: r.id, subscriber_id: r.subscriber_id, item_key: r.item_key, type: r.type,
      candidate_id: r.candidate_id ?? null, status: r.status ?? 'claimed',
      sent_at: istToUtc(r.sent_at),
      created_at: istToUtc(r.created_at) ?? '1970-01-01T00:00:00Z',
      updated_at: istToUtc(r.updated_at),
    });
  }

  for (const r of exp.suppressions ?? []) {
    const email = String(r.email ?? '').trim().toLowerCase();
    if (!email) { errors.push(`suppression id=${r.id}: missing email, skipped`); continue; }
    rows.suppressions.push({
      id: r.id, email, email_hash: sha256(email), reason: r.reason ?? 'unknown',
      detail: r.detail ?? null, source: r.source ?? null,
      created_at: istToUtc(r.created_at) ?? '1970-01-01T00:00:00Z',
      updated_at: istToUtc(r.updated_at),
    });
  }

  // Settings: only issue_number is carried, and only when > 0.
  const settings = typeof exp.settings === 'string' ? safeParse(exp.settings) : (exp.settings ?? {});
  const issueNumber = Number(settings.issue_number ?? 0);
  const blockers = [];
  if (!(issueNumber > 0)) {
    blockers.push('settings.issue_number is 0/missing in export: refusing to emit it (seed 0 must not overwrite live numbering); operator must supply the live value explicitly');
  }
  return { rows, errors, blockers, issueNumber: issueNumber > 0 ? issueNumber : null };
}

function safeParse(s) { try { return JSON.parse(s); } catch { return {}; } }

/** Counts by kind — the zero-diff rehearsal unit. No addresses. */
export function countsByKind(rows) {
  const subs = rows.subscribers;
  const by = (list, key) => list.reduce((a, r) => ((a[r[key]] = (a[r[key]] ?? 0) + 1), a), {});
  return {
    subscribers_total: subs.length,
    subscribers_by_status: by(subs, 'status'),
    subscribers_by_frequency: by(subs, 'frequency'),
    subscribers_test_flagged: subs.filter((r) => r.is_test).length,
    subscribers_suppressed: subs.filter((r) => r.suppressed_at).length,
    candidates_total: rows.candidates.length,
    candidates_by_status: by(rows.candidates, 'status'),
    queue_total: rows.queue.length,
    queue_by_status: by(rows.queue, 'status'),
    send_ledger_total: rows.send_ledger.length,
    suppressions_total: rows.suppressions.length,
  };
}

export function diffCounts(actual, expected) {
  const diffs = [];
  const walk = (a, e, path) => {
    if (typeof e === 'object' && e !== null) {
      for (const k of Object.keys(e)) walk(a?.[k], e[k], path ? `${path}.${k}` : k);
    } else if (a !== e) diffs.push(`${path}: expected ${e}, got ${a ?? 'missing'}`);
  };
  walk(actual, expected, '');
  return diffs;
}

const sqlVal = (v) => v === null || v === undefined ? 'NULL'
  : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;

export function emitSql({ rows, issueNumber }) {
  const out = [
    '-- Generated by scripts/import-mysql.mjs (dry-run emit). Apply ONLY to a',
    '-- shadow D1 after migrations 0001-0004, in a separately approved step.',
    '-- Contains subscriber emails + token HASHES (no plaintext tokens).',
    'PRAGMA foreign_keys = ON;',
  ];
  for (const [table, list] of Object.entries(rows)) {
    for (const r of list) {
      const cols = Object.keys(r);
      out.push(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map((c) => sqlVal(r[c])).join(', ')});`);
    }
  }
  if (issueNumber !== null) {
    out.push(`UPDATE settings SET value_json = json_set(value_json, '$.issue_number', ${issueNumber}) WHERE key = 'dehub_nl2_settings';`);
  }
  return out.join('\n') + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const get = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
  const input = get('--input');
  if (!input || (!args.includes('--dry-run') && !get('--emit-sql'))) {
    console.error('usage: node scripts/import-mysql.mjs --input export.json --dry-run [--expect counts.json] [--emit-sql out.sql]');
    process.exit(2);
  }
  const result = transformExport(JSON.parse(readFileSync(input, 'utf8')));
  const counts = countsByKind(result.rows);
  const report = { dry_run: true, counts, errors: result.errors, blockers: result.blockers };
  const expectPath = get('--expect');
  if (expectPath) {
    report.diffs = diffCounts(counts, JSON.parse(readFileSync(expectPath, 'utf8')));
    report.zero_diff = report.diffs.length === 0;
  }
  console.log(JSON.stringify(report, null, 2));
  const sqlPath = get('--emit-sql');
  if (sqlPath) {
    if (result.blockers.length) { console.error('BLOCKED: not emitting SQL while blockers exist'); process.exit(1); }
    writeFileSync(sqlPath, emitSql(result));
    console.error(`wrote ${sqlPath} (local file only; nothing applied)`);
  }
  process.exit(result.blockers.length || report.diffs?.length ? 1 : 0);
}
