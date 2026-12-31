// D1-A (suppression SNS-retry hole) + D1-B (segment topic widening)
// regression pack. Spec: continue-08-phase234.md §2. Offline/synthetic only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDb } from './d1-shim.js';
import { Newsletter, sha256Hex } from '../src/newsletter.js';
import { FakeTransport } from '../src/transport.js';
import { eligibility, parseTopicsField } from '../src/policy.js';

const T0 = new Date('2026-12-30T04:30:00Z'); // 10:00 IST
function setup(db = makeDb()) {
  return { db, nl: new Newsletter({ db, transport: new FakeTransport(), now: () => T0 }) };
}
let seq = 0;
async function addSub(db, { topics = [], frequency = 'weekly_only', soft = 0 } = {}) {
  seq++;
  const email = `defect${seq}@example.com`;
  const rawTopics = typeof topics === 'string' ? topics : JSON.stringify(topics);
  const r = await db.prepare(`INSERT INTO subscribers
    (public_id,email,email_hash,status,frequency,topics,soft_bounce_count,created_at,updated_at)
    VALUES (?,?,?,'active',?,?,?,?,?) RETURNING id`)
    .bind(`pub-d${seq}`, email, await sha256Hex(email), frequency, rawTopics, soft,
      '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z').first();
  return { id: r.id, email };
}
const count = async (db, sql, ...b) => (await db.prepare(sql).bind(...b).first()).n;

// Fault-injecting wrapper: throws once when a statement whose SQL contains
// `needle` is run (inside db.batch too, so the shim transaction rolls back).
function faultDb(db, needle) {
  let armed = true;
  const wrap = (stmt, sql) => ({
    bind: (...a) => wrap(stmt.bind(...a), sql),
    first: () => stmt.first(), all: () => stmt.all(),
    run: async () => {
      if (armed && sql.includes(needle)) { armed = false; throw new Error('injected_fault'); }
      return stmt.run();
    },
  });
  return { prepare: (sql) => wrap(db.prepare(sql), sql),
    batch: (stmts) => db.batch(stmts), _sqlite: db._sqlite };
}

// ---------- D1-A: suppression retry ----------
test('D1-A complaint: fault inside suppression batch → retry same id suppresses exactly once', async () => {
  const db = makeDb(); const sub = await addSub(db);
  const ev = { snsMessageId: 'a1', sesMessageId: 's1', eventType: 'COMPLAINT', email: sub.email, payloadHash: 'h' };
  const bad = setup(faultDb(db, 'INSERT INTO audit_log'));
  await assert.rejects(() => bad.nl.sesEvent(ev), /injected_fault/);
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 0); // rolled back
  const row = await db.prepare('SELECT processed_at FROM ses_events').first();
  assert.equal(row.processed_at, null); // recorded-but-unprocessed, retryable
  const { nl } = setup(db);
  assert.equal((await nl.sesEvent(ev)).action, 'suppressed');
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 1);
  assert.equal(await count(db, "SELECT COUNT(*) n FROM audit_log WHERE action='suppression.add'"), 1);
  assert.ok((await db.prepare('SELECT processed_at, action FROM ses_events').first()).processed_at);
  assert.equal((await nl.sesEvent(ev)).action, 'ignored_duplicate'); // true duplicate
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 1);
  assert.equal(await count(db, "SELECT COUNT(*) n FROM audit_log WHERE action='suppression.add'"), 1);
});

test('D1-A fault on processed_at stamp → retry still one suppression + one audit', async () => {
  const db = makeDb(); const sub = await addSub(db);
  const ev = { snsMessageId: 'a2', sesMessageId: 's2', eventType: 'BOUNCE', bounceType: 'Permanent', email: sub.email, payloadHash: 'h' };
  await assert.rejects(() => setup(faultDb(db, 'UPDATE ses_events SET processed_at')).nl.sesEvent(ev), /injected_fault/);
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 0);
  assert.equal((await setup(db).nl.sesEvent(ev)).action, 'suppressed');
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 1);
  assert.equal((await db.prepare('SELECT reason FROM suppressions').first()).reason, 'hard_bounce');
});

test('D1-A soft bounce: fault → retry increments exactly once, limit suppression fires', async () => {
  const db = makeDb(); const sub = await addSub(db, { soft: 4 }); // limit 5
  const ev = { snsMessageId: 'a3', sesMessageId: 's3', eventType: 'BOUNCE', bounceType: 'Transient', email: sub.email, payloadHash: 'h' };
  await assert.rejects(() => setup(faultDb(db, 'UPDATE ses_events SET processed_at')).nl.sesEvent(ev), /injected_fault/);
  assert.equal((await db.prepare('SELECT soft_bounce_count FROM subscribers').first()).soft_bounce_count, 4);
  assert.equal((await setup(db).nl.sesEvent(ev)).action, 'suppressed');
  assert.equal((await db.prepare('SELECT soft_bounce_count FROM subscribers').first()).soft_bounce_count, 5);
  assert.equal((await db.prepare('SELECT reason, detail FROM suppressions').first()).detail, 'soft_bounce_limit');
  assert.equal((await setup(db).nl.sesEvent(ev)).action, 'ignored_duplicate');
  assert.equal((await db.prepare('SELECT soft_bounce_count FROM subscribers').first()).soft_bounce_count, 5);
});

test('D1-A delivery: fault → retry resets soft count + reconciles claimed ledger', async () => {
  const db = makeDb(); const sub = await addSub(db, { soft: 3 });
  await db.prepare(`INSERT INTO send_ledger (subscriber_id,item_key,type,status,provider_message_id,created_at)
    VALUES (?,'w1','weekly','claimed','ses-delivered','2026-12-30T00:00:00Z')`).bind(sub.id).run();
  const ev = { snsMessageId: 'a4', sesMessageId: 'ses-delivered', eventType: 'DELIVERY', email: sub.email, payloadHash: 'h' };
  await assert.rejects(() => setup(faultDb(db, 'UPDATE ses_events SET processed_at')).nl.sesEvent(ev), /injected_fault/);
  assert.equal((await db.prepare('SELECT soft_bounce_count FROM subscribers').first()).soft_bounce_count, 3);
  assert.equal((await setup(db).nl.sesEvent(ev)).action, 'delivered');
  assert.equal((await db.prepare('SELECT soft_bounce_count FROM subscribers').first()).soft_bounce_count, 0);
  assert.equal((await db.prepare('SELECT status FROM send_ledger').first()).status, 'sent');
});

test('D1-A multi-recipient: recipient 2 faults → whole-message retry suppresses both', async () => {
  const db = makeDb(); const s1 = await addSub(db); const s2 = await addSub(db);
  const evs = [s1, s2].map((s, i) => ({ snsMessageId: `multi#${i}`, sesMessageId: 'sm', eventType: 'COMPLAINT', email: s.email, payloadHash: 'h' }));
  // Fault only on the second recipient's audit write: arm after first succeeds
  // by faulting on s2's hash prefix in audit entity_id — simpler: sequential
  // with a wrapper that faults on the 2nd audit insert.
  let audits = 0;
  const wrap = (stmt, sql) => ({ bind: (...a) => wrap(stmt.bind(...a), sql),
    first: () => stmt.first(), all: () => stmt.all(),
    run: async () => { if (sql.includes('INSERT INTO audit_log') && ++audits === 2) throw new Error('injected_fault'); return stmt.run(); } });
  const badDb = { prepare: (sql) => wrap(db.prepare(sql), sql), batch: (s) => db.batch(s) };
  const bad = setup(badDb).nl;
  assert.equal((await bad.sesEvent(evs[0])).action, 'suppressed');
  await assert.rejects(() => bad.sesEvent(evs[1]), /injected_fault/); // worker would 500 → SNS retry
  const { nl } = setup(db);
  assert.equal((await nl.sesEvent(evs[0])).action, 'ignored_duplicate');
  assert.equal((await nl.sesEvent(evs[1])).action, 'suppressed');
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 2);
});

test('D1-A live claim blocks (transient 500, no suppression); stale claim reclaimed', async () => {
  const db = makeDb(); const sub = await addSub(db);
  const hash = await sha256Hex(sub.email);
  await db.prepare(`INSERT INTO ses_events (sns_message_id,ses_message_id,event_type,recipient_hash,payload_hash,received_at,claimed_at,claim_token)
    VALUES ('a6','s6','COMPLAINT',?,'h','2026-12-30T04:29:00Z','2026-12-30T04:29:30Z','other')`).bind(hash).run();
  const ev = { snsMessageId: 'a6', sesMessageId: 's6', eventType: 'COMPLAINT', email: sub.email, payloadHash: 'h' };
  await assert.rejects(() => setup(db).nl.sesEvent(ev),
    (e) => e.status === 500 && e.code === 'ses_event_transient');
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 0);
  await db.prepare("UPDATE ses_events SET claimed_at='2026-12-30T03:00:00Z'").run(); // stale
  assert.equal((await setup(db).nl.sesEvent(ev)).action, 'suppressed');
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 1);
});

// ---------- D1-B: segment topics ----------
test('D1-B parseTopicsField: explicit [] valid; unknown/malformed/non-array/null invalid', () => {
  assert.deepEqual(parseTopicsField('[]'), { topics: [], valid: true });
  assert.deepEqual(parseTopicsField('["dbt","dbt"]'), { topics: ['dbt'], valid: true });
  for (const raw of ['["snowflak"]', '["dbt","snowflak"]', 'not-json', '"dbt"', '42', null, undefined, ''])
    assert.equal(parseTopicsField(raw).valid, false, String(raw));
});

test('D1-B eligibility matrix: invalid either side → topics-excluded, never match-all', () => {
  const sub = (topics) => ({ status: 'active', frequency: 'weekly_only', topics });
  const cand = (topics) => ({ type: 'weekly', topics });
  assert.equal(eligibility(sub('[]'), cand('["dbt"]')), null);      // sub match-all (spec)
  assert.equal(eligibility(sub('["dbt"]'), cand('[]')), null);      // cand match-all (spec)
  assert.equal(eligibility(sub('["dbt"]'), cand('["snowflake"]')), 'topics'); // disjoint
  assert.equal(eligibility(sub('["dbt"]'), cand('["dbt"]')), null);
  for (const bad of ['["snowflak"]', '["dbt","nope"]', 'oops', '"dbt"', null])
    assert.equal(eligibility(sub(bad), cand('[]')), 'topics', `sub ${bad}`);
  for (const bad of ['["snowflak"]', '["dbt","nope"]', 'oops', '"dbt"', null])
    assert.equal(eligibility(sub('[]'), cand(bad)), 'topics', `cand ${bad}`);
});

test('D1-B doors: createCandidate/subscribe reject unknown/non-array topics, no row written', async () => {
  const { db, nl } = setup();
  for (const topics of [['snowflak'], 'dbt', [42], ['dbt', 'nope']]) {
    await assert.rejects(() => nl.createCandidate({ type: 'weekly', itemKey: `k-${JSON.stringify(topics)}`,
      subject: 'S', topics, payload: { body_text: 'x' } }), /invalid_topics/);
    await assert.rejects(() => nl.subscribe('door@example.com', { topics }), /invalid_topics/);
  }
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM candidates'), 0);
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM subscribers'), 0);
  const ok = await nl.createCandidate({ type: 'weekly', itemKey: 'k-ok', subject: 'S', topics: [], payload: { body_text: 'x' } });
  assert.equal(ok.created, true); // explicit [] still legal match-all
});

test('D1-B approve guard: stored invalid candidate topics → 422 blocked, queue empty', async () => {
  const { db, nl } = setup();
  await addSub(db);
  const r = await db.prepare(`INSERT INTO candidates (type,status,item_key,subject,topics,payload,created_at)
    VALUES ('weekly','pending_approval','imp-1','S','["snowflak"]','{"body_text":"x"}','2026-12-30T00:00:00Z') RETURNING id`).first();
  await assert.rejects(() => nl.approve(r.id, 'seed'),
    (e) => e.status === 422 && e.code === 'invalid_candidate_topics');
  const cand = await db.prepare('SELECT status, block_reason FROM candidates WHERE id=?').bind(r.id).first();
  assert.equal(cand.status, 'blocked'); assert.equal(cand.block_reason, 'invalid_candidate_topics');
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM queue'), 0);
});

test('D1-B segmentCounts: invalid-topic sub excluded.topics; match-all snapshot explicit', async () => {
  const { db, nl } = setup();
  await addSub(db, { topics: [] });
  await addSub(db, { topics: ['dbt'] });
  await addSub(db, { topics: '["snowflak"]' }); // imported legacy row
  const { candidate } = await nl.createCandidate({ type: 'weekly', itemKey: 'seg-1', subject: 'S',
    topics: [], payload: { body_text: 'x' } });
  const counts = await nl.segmentCounts(candidate);
  assert.equal(counts.active_total, 3);
  assert.equal(counts.eligible, 2);
  assert.equal(counts.excluded.topics, 1);
  assert.equal(counts.topics_match_all, true);
});
