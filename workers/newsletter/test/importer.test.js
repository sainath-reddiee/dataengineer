import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { transformExport, countsByKind, diffCounts, emitSql, istToUtc, sha256 } from '../scripts/import-mysql.mjs';

// Synthetic export shaped like the PHP tables (Active 4 incl. 1 test).
const exp = {
  subscribers: [
    { id: 1, email: '  Owner@DataEngineerHub.blog ', status: 'active', frequency: 'weekly_only', token: 'raw-token-1', subscribed_date: '2026-12-20 10:00:00', confirmed_date: '2026-12-20 10:05:00', public_id: 'uuid-1', is_test: 1, topics: '[]' },
    { id: 2, email: 'a@x.blog', status: 'active', frequency: 'both', token: 'raw-token-2', subscribed_date: '2026-12-21 08:00:00', public_id: 'uuid-2', topics: '["dbt"]', legacy_col: 'keepme' },
    { id: 3, email: 'b@x.blog', status: 'active', frequency: 'weekly_only', subscribed_date: '2026-12-22 08:00:00', public_id: 'uuid-3' },
    { id: 4, email: 'c@x.blog', status: 'active', frequency: 'every_article', subscribed_date: '2026-12-23 08:00:00', public_id: 'uuid-4', suppressed_at: '2026-12-24 08:00:00', suppression_reason: 'bounce' },
    { id: 5, email: 'A@x.blog', status: 'pending', subscribed_date: '2026-12-23 09:00:00' },
    { id: 6, email: 'not-an-email', status: 'pending' },
  ],
  candidates: [{ id: 7, type: 'weekly', status: 'sent', item_key: 'weekly-2026-12-25', subject: 'S', payload: '{"a":1}', created_at: '2026-12-25 07:00:00', created_by: 1 }],
  queue: [{ id: 8, candidate_id: 7, subscriber_id: 2, item_key: 'weekly-2026-12-25', type: 'weekly', status: 'sent', created_at: '2026-12-25 08:00:00', sent_at: '2026-12-25 08:01:00' }],
  send_ledger: [{ id: 9, subscriber_id: 2, item_key: 'weekly-2026-12-25', type: 'weekly', candidate_id: 7, status: 'sent', created_at: '2026-12-25 08:00:00', sent_at: '2026-12-25 08:01:00' }],
  suppressions: [{ id: 10, email: 'C@x.blog', reason: 'bounce', created_at: '2026-12-24 08:00:00' }],
  settings: { issue_number: 2, mode: 'live' },
};

test('istToUtc: IST naive -> UTC, ISO passthrough, junk -> null', () => {
  assert.equal(istToUtc('2026-12-20 10:00:00'), '2026-12-20T04:30:00Z');
  assert.equal(istToUtc('2026-12-20T04:30:00Z'), '2026-12-20T04:30:00Z');
  assert.equal(istToUtc('garbage'), null);
  assert.equal(istToUtc(null), null);
});

test('transform: lowercase, hashes, token never plaintext, ids preserved', () => {
  const { rows, errors, blockers, issueNumber } = transformExport(exp);
  assert.equal(rows.subscribers.length, 4); // dup + invalid skipped
  assert.equal(errors.length, 2);
  assert.deepEqual(blockers, []);
  assert.equal(issueNumber, 2);
  const [s1, s2] = rows.subscribers;
  assert.equal(s1.email, 'owner@dataengineerhub.blog');
  assert.equal(s1.email_hash, sha256('owner@dataengineerhub.blog'));
  assert.equal(s1.token_hash, sha256('raw-token-1'));
  assert.equal(s1.is_test, 1);
  assert.equal(s1.subscribed_date, '2026-12-20T04:30:00Z');
  assert.equal(JSON.parse(s2.extra_json).legacy_col, 'keepme');
  const sql = emitSql({ rows, issueNumber });
  assert.ok(!sql.includes('raw-token'), 'plaintext token leaked into SQL');
  assert.ok(sql.includes("'$.issue_number', 2"));
  assert.ok(!/mode/.test(sql.split('\n').filter((l) => l.startsWith('UPDATE')).join('')));
});

test('counts by kind + zero-diff rehearsal', () => {
  const { rows } = transformExport(exp);
  const counts = countsByKind(rows);
  assert.equal(counts.subscribers_total, 4);
  assert.deepEqual(counts.subscribers_by_status, { active: 4 });
  assert.equal(counts.subscribers_test_flagged, 1);
  assert.equal(counts.subscribers_suppressed, 1);
  assert.deepEqual(diffCounts(counts, { subscribers_total: 4, subscribers_test_flagged: 1 }), []);
  assert.equal(diffCounts(counts, { subscribers_total: 5 }).length, 1);
  assert.ok(!JSON.stringify(counts).includes('@'), 'report must carry no addresses');
});

test('issue_number 0/missing is a blocker, never emitted', () => {
  const r = transformExport({ subscribers: [], settings: { issue_number: 0 } });
  assert.equal(r.issueNumber, null);
  assert.equal(r.blockers.length, 1);
  assert.ok(!emitSql(r).includes('issue_number'));
});

test('emitted SQL applies cleanly on migrations 0001-0004 (shadow rehearsal)', () => {
  const db = new DatabaseSync(':memory:');
  const migDir = new URL('../migrations/', import.meta.url);
  for (const f of readdirSync(migDir).sort()) {
    db.exec(readFileSync(new URL(f, migDir), 'utf8'));
  }
  const { rows, issueNumber } = transformExport(exp);
  db.exec(emitSql({ rows, issueNumber }));
  const n = db.prepare('SELECT COUNT(*) AS n FROM subscribers').get().n;
  const t = db.prepare('SELECT COUNT(*) AS n FROM subscribers WHERE is_test = 1').get().n;
  const settings = JSON.parse(db.prepare("SELECT value_json FROM settings WHERE key='dehub_nl2_settings'").get().value_json);
  const paused = JSON.parse(db.prepare("SELECT value_json FROM settings WHERE key='dispatch_paused'").get().value_json);
  assert.equal(n, 4);
  assert.equal(t, 1);
  assert.equal(settings.issue_number, 2);
  assert.equal(settings.mode, 'test', 'shadow stays test even though export was live');
  assert.equal(paused.paused, true);
});
