import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDb } from './d1-shim.js';
import { Newsletter, sha256Hex } from '../src/newsletter.js';
import { FakeTransport, transientError, permanentError } from '../src/transport.js';
import { handleFetch } from '../src/worker.js';

// Wed 30 Dec 2026, 10:00 IST (outside quiet hours).
const T0 = new Date('2026-12-30T04:30:00Z');
function setup(nowRef = { t: T0 }) {
  const db = makeDb(), transport = new FakeTransport();
  const nl = new Newsletter({ db, transport, now: () => nowRef.t });
  return { db, transport, nl, nowRef };
}
async function setMode(db, mode, paused = false) {
  const row = await db.prepare("SELECT value_json FROM settings WHERE key='dehub_nl2_settings'").first();
  const s = JSON.parse(row.value_json); s.mode = mode;
  await db.prepare("UPDATE settings SET value_json=? WHERE key='dehub_nl2_settings'").bind(JSON.stringify(s)).run();
  await db.prepare("UPDATE settings SET value_json=? WHERE key='dispatch_paused'")
    .bind(JSON.stringify({ paused, reason: paused ? 'test' : null })).run();
}
let seq = 0;
async function addSub(db, { frequency = 'weekly_only', topics = [], status = 'active' } = {}) {
  seq++;
  const email = `sub${seq}@example.com`, token = String(seq).padStart(48, 'a').slice(-48).replace(/[^0-9a-f]/g, 'b');
  const r = await db.prepare(`INSERT INTO subscribers
    (public_id,email,email_hash,status,frequency,topics,token_hash,subscribed_date,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id`)
    .bind(`pub-${seq}`, email, await sha256Hex(email), status, frequency, JSON.stringify(topics),
      await sha256Hex(token), '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z').first();
  return { id: r.id, email, token };
}
async function makeQueued(nl, { type = 'weekly', itemKey, payload } = {}) {
  const { candidate } = await nl.createCandidate({ type, itemKey: itemKey ?? `${type}-${Math.random()}`,
    title: 'T', subject: 'Subject', payload: payload ?? { body_text: 'Hello {{first_name}}', body_html: '<p>Hello</p>' } });
  return nl.approve(candidate.id, 'seed');
}
const count = async (db, sql, ...b) => (await db.prepare(sql).bind(...b).first()).n;

test('migrations seed safe defaults: TEST + paused, real postal/from', async () => {
  const { nl } = setup();
  const st = await nl.status();
  assert.equal(st.mode, 'test'); assert.equal(st.paused, true);
  assert.equal(st.send_blocker, null); assert.equal(st.daily_cap, 250);
});

test('double opt-in: subscribe→confirm→welcome once; active re-subscribe no-op', async () => {
  const { db, nl, transport } = setup();
  assert.deepEqual(await nl.subscribe('New@Example.com '), { success: true, pending: true });
  const confirmMail = transport.sent.find((m) => m.tags.type === 'confirm');
  const token = confirmMail.text.match(/token=([0-9a-f]{48})/)[1];
  assert.deepEqual(await nl.confirm(token), { success: true });
  assert.equal(transport.sent.filter((m) => m.tags.type === 'welcome').length, 1);
  assert.deepEqual(await nl.confirm(token), { success: true, already: true });
  assert.equal(transport.sent.filter((m) => m.tags.type === 'welcome').length, 1);
  assert.deepEqual(await nl.subscribe('new@example.com'), { success: true, already: true });
  assert.equal(await count(db, "SELECT COUNT(*) n FROM send_ledger WHERE type='welcome' AND status='sent'"), 1);
});

test('expired pending confirm does not activate', async () => {
  const { db, nl, transport, nowRef } = setup();
  await nl.subscribe('slow@example.com');
  const token = transport.sent[0].text.match(/token=([0-9a-f]{48})/)[1];
  nowRef.t = new Date(T0.getTime() + 49 * 3600000);
  assert.deepEqual(await nl.confirm(token), { success: false, confirm: 'expired' });
  assert.equal((await db.prepare('SELECT status FROM subscribers').first()).status, 'pending');
});

test('gate: weekly_only never queued for article; double approve 409; queue exact', async () => {
  const { db, nl } = setup(); await setMode(db, 'live');
  await addSub(db, { frequency: 'weekly_only' });
  await addSub(db, { frequency: 'both' });
  await addSub(db, { frequency: 'every_article', topics: ['dbt'] });
  const { candidate } = await nl.createCandidate({ type: 'article', itemKey: 'art-1', title: 'A',
    subject: 'S', topics: ['snowflake'], payload: { body_text: 'x' } });
  const res = await nl.approve(candidate.id, 'seed');
  assert.equal(res.outcome, 'queued'); assert.equal(res.queued, 1); // only 'both'; dbt-topic excluded
  assert.equal(res.counts.active_total, 3); assert.equal(res.counts.eligible, 1);
  await assert.rejects(() => nl.approve(candidate.id, 'seed'), /not_pending_approval/);
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM queue'), 1);
});

test('approval blocked by unresolved placeholder: blocked + zero queue', async () => {
  const { db, nl } = setup(); await setMode(db, 'live');
  await addSub(db);
  const { candidate } = await nl.createCandidate({ type: 'weekly', itemKey: 'w-bad', subject: 'S',
    payload: { body_text: 'Hi {{missing_var}}' } });
  await assert.rejects(() => nl.approve(candidate.id, 'seed'), /unresolved_placeholder/);
  assert.equal((await db.prepare('SELECT status FROM candidates WHERE id=?').bind(candidate.id).first()).status, 'blocked');
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM queue'), 0);
});

test('cron leases+enqueues ids only; consumer sends once; duplicate message no-op', async () => {
  const { db, nl, transport, nowRef } = setup(); await setMode(db, 'live');
  await addSub(db); await addSub(db);
  const { candidate } = await makeQueued(nl, { itemKey: 'weekly-2026-12-30' });
  nowRef.t = new Date(T0.getTime() + 21 * 60000); // past +20min schedule
  const msgs = [];
  const run = await nl.cron({ enqueue: async (m) => msgs.push(m) });
  assert.equal(run.leased, 2); assert.equal(run.enqueued, 2);
  assert.ok(!JSON.stringify(msgs).includes('@')); // no PII in queue messages
  for (const m of msgs) assert.equal((await nl.consume(m)).outcome, 'sent');
  assert.equal(transport.sent.length, 2);
  assert.ok(transport.sent[0].headers['List-Unsubscribe-Post'].includes('One-Click'));
  assert.equal((await nl.consume(msgs[0])).outcome, 'already_finalised'); // duplicate delivery no-op
  assert.equal(transport.sent.length, 2);
  assert.equal((await db.prepare('SELECT status FROM candidates WHERE id=?').bind(candidate.id).first()).status, 'sent');
  assert.equal(await count(db, "SELECT COUNT(*) n FROM send_ledger WHERE status='sent' AND type='weekly'"), 2);
});

test('dispatch re-check: switch to weekly_only after queue-build stops article', async () => {
  const { db, nl, transport } = setup(); await setMode(db, 'live');
  const sub = await addSub(db, { frequency: 'both' });
  await makeQueued(nl, { type: 'article', itemKey: 'art-switch' });
  await db.prepare("UPDATE subscribers SET frequency='weekly_only' WHERE id=?").bind(sub.id).run();
  const q = await db.prepare('SELECT * FROM queue').first();
  const res = await nl.consume({ queue_id: q.id, dispatch_epoch: 1 });
  assert.deepEqual(res, { outcome: 'skipped', reason: 'frequency' });
  assert.equal(transport.sent.length, 0);
});

test('cap: 1 marketing send today → second held to tomorrow 08:00 IST, not skipped', async () => {
  const { db, nl, transport } = setup(); await setMode(db, 'live');
  const sub = await addSub(db, { frequency: 'both' });
  await db.prepare(`INSERT INTO send_ledger (subscriber_id,item_key,type,status,sent_at,created_at)
    VALUES (?, 'earlier', 'weekly', 'sent', '2026-12-30T02:00:00Z', '2026-12-30T02:00:00Z')`).bind(sub.id).run();
  await makeQueued(nl, { itemKey: 'weekly-cap' });
  const q = await db.prepare('SELECT * FROM queue').first();
  const res = await nl.consume({ queue_id: q.id, dispatch_epoch: 1 });
  assert.equal(res.outcome, 'held_cap'); assert.equal(res.reason, 'cap_day');
  const after = await db.prepare('SELECT status, scheduled_for FROM queue WHERE id=?').bind(q.id).first();
  assert.equal(after.status, 'pending');
  assert.equal(after.scheduled_for, '2026-12-31T02:30:00Z'); // 31 Dec 08:00 IST
  assert.equal(transport.sent.length, 0);
});

test('TEST mode: preview to admin only, queue/ledger untouched; LIVE then sends once', async () => {
  const { db, nl, transport, nowRef } = setup(); await setMode(db, 'test', false);
  await addSub(db);
  await makeQueued(nl, { itemKey: 'weekly-test' });
  nowRef.t = new Date(T0.getTime() + 21 * 60000);
  const run = await nl.cron({ enqueue: async () => { throw new Error('must not enqueue in TEST'); } });
  assert.equal(run.gate_reason, 'test'); assert.equal(run.previews, 1);
  assert.equal(transport.sent.length, 1);
  assert.ok(transport.sent[0].subject.startsWith('[TEST]'));
  assert.equal(await count(db, "SELECT COUNT(*) n FROM queue WHERE status='pending'"), 1);
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM send_ledger'), 0);
  await setMode(db, 'live');
  const msgs = []; await nl.cron({ enqueue: async (m) => msgs.push(m) });
  assert.equal((await nl.consume(msgs[0])).outcome, 'sent');
  assert.equal(transport.sent.length, 2);
});

test('paused / stale epoch / quiet hours: consumer holds, nothing sends', async () => {
  const { db, nl, transport, nowRef } = setup(); await setMode(db, 'live', true);
  await addSub(db);
  await makeQueued(nl, { itemKey: 'weekly-pause' });
  const q = await db.prepare('SELECT * FROM queue').first();
  assert.equal((await nl.consume({ queue_id: q.id, dispatch_epoch: 1 })).outcome, 'held_gate');
  await setMode(db, 'live', false);
  assert.equal((await nl.consume({ queue_id: q.id, dispatch_epoch: 99 })).outcome, 'held_gate');
  nowRef.t = new Date('2026-12-30T17:30:00Z'); // 23:00 IST quiet
  assert.equal((await nl.consume({ queue_id: q.id, dispatch_epoch: 1 })).outcome, 'held_quiet');
  assert.equal(transport.sent.length, 0);
  assert.equal((await db.prepare('SELECT status FROM queue').first()).status, 'pending');
});

test('suppression: strong never downgraded; fake-success subscribe; queued row skipped', async () => {
  const { db, nl, transport } = setup(); await setMode(db, 'live');
  const sub = await addSub(db);
  await makeQueued(nl, { itemKey: 'weekly-sup' });
  await nl.suppress(sub.email, 'complaint', { source: 'provider-webhook' });
  await nl.suppress(sub.email, 'unsubscribe', { source: 'one-click' }); // weaker, must not downgrade
  assert.equal((await db.prepare('SELECT reason FROM suppressions').first()).reason, 'complaint');
  assert.deepEqual(await nl.subscribe(sub.email), { success: true, pending: true }); // fake success
  const q = await db.prepare('SELECT * FROM queue').first();
  assert.deepEqual(await nl.consume({ queue_id: q.id, dispatch_epoch: 1 }),
    { outcome: 'skipped', reason: 'suppressed' });
  assert.equal(transport.sent.length, 0);
});

test('unsubscribe idempotent + suppression; resubscribe+confirm clears unsubscribe only, welcome not resent', async () => {
  const { db, nl, transport, nowRef } = setup();
  await nl.subscribe('round@example.com');
  let token = transport.sent.at(-1).text.match(/token=([0-9a-f]{48})/)[1];
  await nl.confirm(token);
  await nl.unsubscribe(token);
  const first = (await db.prepare('SELECT unsubscribed_at FROM subscribers').first()).unsubscribed_at;
  await nl.unsubscribe(token);
  assert.equal((await db.prepare('SELECT unsubscribed_at FROM subscribers').first()).unsubscribed_at, first);
  assert.equal((await db.prepare('SELECT reason FROM suppressions').first()).reason, 'unsubscribe');
  nowRef.t = new Date(T0.getTime() + 11 * 60000); // past 1/10min confirm throttle
  await nl.subscribe('round@example.com');
  token = transport.sent.at(-1).text.match(/token=([0-9a-f]{48})/)[1];
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM suppressions').first()).n, 1); // not cleared at subscribe
  await nl.confirm(token);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM suppressions').first()).n, 0);
  assert.equal(transport.sent.filter((m) => m.tags.type === 'welcome').length, 1);
});

test('preferences strict validation; unsubscribed → 409', async () => {
  const { db, nl } = setup();
  const sub = await addSub(db);
  await assert.rejects(() => nl.savePreferences(sub.token, { frequency: 'daily', topics: [] }), /invalid_frequency/);
  await assert.rejects(() => nl.savePreferences(sub.token, { frequency: 'both', topics: ['nope'] }), /invalid_topics/);
  assert.deepEqual(await nl.savePreferences(sub.token, { frequency: 'both', topics: ['dbt'] }), { success: true });
  await nl.unsubscribe(sub.token);
  await assert.rejects(() => nl.savePreferences(sub.token, { frequency: 'both', topics: [] }), /unsubscribed_or_suppressed/);
});

test('burst: 6th article in ISO week → friday_only; coalesce within 4h + ledger rows', async () => {
  const { db, nl, transport, nowRef } = setup(); await setMode(db, 'live');
  const sub = await addSub(db, { frequency: 'every_article' });
  // Seed 5 committed articles this week directly (approved_at today).
  for (let i = 0; i < 5; i++)
    await db.prepare(`INSERT INTO candidates (type,status,item_key,subject,created_at,approved_at)
      VALUES ('article','sent',?,'S','2026-12-30T01:00:00Z','2026-12-30T01:00:00Z')`).bind(`old-${i}`).run();
  const { candidate } = await nl.createCandidate({ type: 'article', itemKey: 'art-6', subject: 'S', payload: { body_text: 'x' } });
  assert.equal((await nl.approve(candidate.id, 'seed')).outcome, 'friday_only');
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM queue'), 0);

  const s2 = setup(); await setMode(s2.db, 'live');
  const sub2 = await addSub(s2.db, { frequency: 'every_article' });
  await makeQueued(s2.nl, { type: 'article', itemKey: 'lead-1' });
  const second = await s2.nl.createCandidate({ type: 'article', itemKey: 'also-1', title: 'Also', subject: 'S', payload: { body_text: 'y' } });
  const res = await s2.nl.approve(second.candidate.id, 'seed');
  assert.equal(res.outcome, 'coalesced');
  const q = await s2.db.prepare('SELECT * FROM queue').first();
  assert.equal((await s2.nl.consume({ queue_id: q.id, dispatch_epoch: 1 })).outcome, 'sent');
  assert.equal(await count(s2.db, "SELECT COUNT(*) n FROM send_ledger WHERE status='sent'"), 2); // lead + coalesced
  assert.ok(s2.transport.sent[0].text.includes('Also'));
});

test('transport transient retries +15min, fails at 3; permanent fails immediately, no suppression', async () => {
  const { db, nl, transport } = setup(); await setMode(db, 'live');
  const sub = await addSub(db);
  await makeQueued(nl, { itemKey: 'weekly-retry' });
  const q = await db.prepare('SELECT * FROM queue').first();
  transport.failNext(transientError()); transport.failNext(transientError()); transport.failNext(transientError());
  assert.equal((await nl.consume({ queue_id: q.id, dispatch_epoch: 1 })).outcome, 'retry');
  assert.equal((await nl.consume({ queue_id: q.id, dispatch_epoch: 1 })).outcome, 'retry');
  assert.equal((await nl.consume({ queue_id: q.id, dispatch_epoch: 1 })).outcome, 'failed');
  assert.equal((await db.prepare('SELECT status, attempts FROM queue').first()).attempts, 3);
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 0);

  const s2 = setup(); await setMode(s2.db, 'live');
  await addSub(s2.db); await makeQueued(s2.nl, { itemKey: 'weekly-perm' });
  const q2 = await s2.db.prepare('SELECT * FROM queue').first();
  s2.transport.failNext(permanentError());
  assert.equal((await s2.nl.consume({ queue_id: q2.id, dispatch_epoch: 1 })).outcome, 'failed');
  assert.equal(await count(s2.db, 'SELECT COUNT(*) n FROM suppressions'), 0);
});

test('ledger claim: sent refuses forever; stale claimed reclaimable; fenced mark', async () => {
  const { db, nl, nowRef } = setup();
  const c1 = await nl.claimLedger(7, 'item-1', 'weekly', null);
  assert.ok(c1);
  assert.equal(await nl.claimLedger(7, 'item-1', 'weekly', null), null); // fresh claim held
  nowRef.t = new Date(T0.getTime() + 61 * 60000);
  const c2 = await nl.claimLedger(7, 'item-1', 'weekly', null); // stale reclaim
  assert.ok(c2);
  assert.equal(await nl.markLedger(c1, 'sent', 'p-old'), false); // stale worker fenced out
  assert.equal(await nl.markLedger(c2, 'sent', 'p-new'), true);
  nowRef.t = new Date(T0.getTime() + 48 * 3600000);
  assert.equal(await nl.claimLedger(7, 'item-1', 'weekly', null), null); // sent forever
});

test('SES events: complaint suppresses, redelivery no-op, soft bounces suppress at limit, delivery resets', async () => {
  const { db, nl } = setup();
  const sub = await addSub(db);
  const ev = { snsMessageId: 'sns-1', sesMessageId: 'ses-1', eventType: 'COMPLAINT',
    email: sub.email, payloadHash: 'h1' };
  assert.equal((await nl.sesEvent(ev)).action, 'suppressed');
  assert.equal((await nl.sesEvent(ev)).action, 'ignored_duplicate');
  assert.equal((await db.prepare('SELECT reason FROM suppressions').first()).reason, 'complaint');

  const s2 = setup(); const sub2 = await addSub(s2.db);
  for (let i = 0; i < 4; i++)
    await s2.nl.sesEvent({ snsMessageId: `b${i}`, sesMessageId: `m${i}`, eventType: 'BOUNCE',
      bounceType: 'Transient', email: sub2.email, payloadHash: 'h' });
  await s2.nl.sesEvent({ snsMessageId: 'd1', sesMessageId: 'm9', eventType: 'DELIVERY', email: sub2.email, payloadHash: 'h' });
  assert.equal((await s2.db.prepare('SELECT soft_bounce_count FROM subscribers').first()).soft_bounce_count, 0);
  for (let i = 0; i < 5; i++)
    await s2.nl.sesEvent({ snsMessageId: `c${i}`, sesMessageId: `n${i}`, eventType: 'BOUNCE',
      bounceType: 'Transient', email: sub2.email, payloadHash: 'h' });
  assert.equal((await s2.db.prepare('SELECT reason FROM suppressions').first()).reason, 'hard_bounce');
});

test('auto-pause: <50 sends never pauses; >=50 + >5% bounce pauses', async () => {
  const { db, nl } = setup(); await setMode(db, 'live');
  assert.equal((await nl.autoPauseCheck()).paused, false);
  for (let i = 0; i < 50; i++)
    await db.prepare(`INSERT INTO send_ledger (subscriber_id,item_key,type,status,sent_at,created_at)
      VALUES (?, 'w', 'weekly', 'sent', '2026-12-30T03:00:00Z', '2026-12-30T03:00:00Z')`).bind(1000 + i).run();
  for (let i = 0; i < 3; i++) // 3/50 = 6% > 5%
    await db.prepare(`INSERT INTO ses_events (sns_message_id,event_type,recipient_hash,payload_hash,received_at)
      VALUES (?, 'BOUNCE', ?, 'h', '2026-12-30T04:00:00Z')`).bind(`ap-${i}`, `hash-${i}`).run();
  const res = await nl.autoPauseCheck();
  assert.equal(res.paused, true); assert.equal(res.reason, 'auto_pause_bounce');
  assert.equal((await nl.status()).paused, true);
});

test('friday assembly: min 5, issue burns on insert only, gate still applies', async () => {
  const fri = { t: new Date('2027-01-01T02:30:00Z') }; // Fri 1 Jan 2027 08:00 IST
  const { db, nl } = setup(fri);
  await db.prepare("UPDATE settings SET value_json='true' WHERE key='friday_assembly_enabled'").run();
  const items = Array.from({ length: 5 }, (_, i) => ({ item_key: `post-${i}`, title: `Post ${i}` }));
  assert.equal((await nl.fridayAssembly(items.slice(0, 4))).assembled, false);
  const first = await nl.fridayAssembly(items);
  assert.equal(first.assembled, true);
  const cand = await db.prepare('SELECT status FROM candidates WHERE id=?').bind(first.candidate_id).first();
  assert.equal(cand.status, 'pending_approval'); // assembly never sends
  assert.equal((await nl.fridayAssembly(items)).assembled, false); // idempotent
  const s = JSON.parse((await db.prepare("SELECT value_json FROM settings WHERE key='dehub_nl2_settings'").first()).value_json);
  assert.equal(s.issue_number, 1); // incremented once
});

test('worker routes: GET unsubscribe mutates nothing; seed API fail-closed; idempotency replay', async () => {
  const { db, nl, transport } = setup(); await setMode(db, 'live');
  const sub = await addSub(db);
  const env = { DB: db, ADMIN_TOKEN: 'test-admin', SITE_BASE: 'https://dataengineerhub.blog' };
  const get = await handleFetch(new Request(`https://x/api/newsletter/unsubscribe?token=${sub.token}`), env, transport);
  assert.equal(get.status, 200);
  assert.equal((await db.prepare('SELECT status FROM subscribers').first()).status, 'active');
  const noAuth = await handleFetch(new Request('https://x/admin/status'), { DB: db }, transport);
  assert.equal(noAuth.status, 403);
  const ses = await handleFetch(new Request('https://x/api/newsletter/ses-events', { method: 'POST' }), env, transport);
  assert.equal(ses.status, 501); // unverified SNS refused
  const { candidate } = await nl.createCandidate({ type: 'weekly', itemKey: 'w-idem', subject: 'S', payload: { body_text: 'x' } });
  const req = () => new Request(`https://x/seed/candidates/${candidate.id}/approve`,
    { method: 'POST', headers: { authorization: 'Bearer test-admin', 'idempotency-key': 'k1', 'content-type': 'application/json' }, body: '{}' });
  const r1 = await handleFetch(req(), env, transport);
  const r2 = await handleFetch(req(), env, transport);
  assert.equal(r1.status, 200); assert.equal(r2.status, 200); // replay, not 409
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM queue'), 1);
});
