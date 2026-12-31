// Ingestion-hardening pack (31 Dec 2026 scratch fixes): duplicate SES event
// under a new SNS id, unknown bounce types, malformed SES shapes, oversize
// recipient, claim reclaimed before batch. Offline/synthetic only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDb } from './d1-shim.js';
import { Newsletter, sha256Hex } from '../src/newsletter.js';
import { FakeTransport } from '../src/transport.js';
import { parseSesSnsEvent } from '../src/sns.js';

const T0 = new Date('2026-12-30T04:30:00Z');
let seq = 0;
async function addSub(db, soft = 0) {
  seq++; const email = `ingest${seq}@example.com`;
  await db.prepare(`INSERT INTO subscribers
    (public_id,email,email_hash,status,frequency,topics,soft_bounce_count,created_at,updated_at)
    VALUES (?,?,?,'active','weekly_only','[]',?,'2026-12-01T00:00:00Z','2026-12-01T00:00:00Z')`)
    .bind(`pub-i${seq}`, email, await sha256Hex(email), soft).run();
  return email;
}
const nl = (db, now = T0) => new Newsletter({ db, transport: new FakeTransport(), now: () => now });
const count = async (db, sql) => (await db.prepare(sql).first()).n;

test('same SES event, different SNS id: processed copy dedupes, no crash', async () => {
  const db = makeDb(); const email = await addSub(db);
  const ev = { sesMessageId: 'ses1', eventType: 'COMPLAINT', email, payloadHash: 'h' };
  assert.equal((await nl(db).sesEvent({ snsMessageId: 'sns1', ...ev })).action, 'suppressed');
  assert.equal((await nl(db).sesEvent({ snsMessageId: 'sns2', ...ev })).action, 'ignored_duplicate');
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 1);
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM ses_events'), 1);
});

test('same SES event, different SNS id vs unprocessed row: suppression lands', async () => {
  const db = makeDb(); const email = await addSub(db);
  await db.prepare(`INSERT INTO ses_events
    (sns_message_id,ses_message_id,event_type,recipient_hash,payload_hash,received_at)
    VALUES ('sns1','ses1','COMPLAINT',?,'h','2026-12-30T04:00:00Z')`)
    .bind(await sha256Hex(email)).run();
  assert.equal((await nl(db).sesEvent({ snsMessageId: 'sns2', sesMessageId: 'ses1',
    eventType: 'COMPLAINT', email, payloadHash: 'h' })).action, 'suppressed');
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 1);
});

test('only Transient soft-counts; Undetermined/unknown/missing record only', async () => {
  for (const bounceType of ['Undetermined', 'Banana', null]) {
    const db = makeDb(); const email = await addSub(db, 4); // limit 5
    const r = await nl(db).sesEvent({ snsMessageId: `s-${bounceType}`, sesMessageId: `ses-${bounceType}`,
      eventType: 'BOUNCE', bounceType, email, payloadHash: 'h' });
    assert.equal(r.action, 'recorded', String(bounceType));
    assert.equal((await db.prepare('SELECT soft_bounce_count c FROM subscribers').first()).c, 4);
    assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 0);
  }
  const db = makeDb(); const email = await addSub(db, 4);
  assert.equal((await nl(db).sesEvent({ snsMessageId: 's-t', sesMessageId: 'ses-t',
    eventType: 'BOUNCE', bounceType: 'Transient', email, payloadHash: 'h' })).action, 'suppressed');
});

test('malformed SES recipient shapes parse to record-only, never throw', () => {
  const msg = (o) => ({ MessageId: 'm', Message: JSON.stringify(o) });
  for (const o of [
    { eventType: 'Delivery', mail: { messageId: 'x' }, delivery: { recipients: 'a@example.com' } },
    { eventType: 'Bounce', mail: { messageId: 'x' }, bounce: { bounceType: 'Permanent', bouncedRecipients: { emailAddress: 'a@example.com' } } },
    { eventType: 'Complaint', mail: { messageId: 'x' }, complaint: { complainedRecipients: 'a@example.com' } },
    { eventType: 'Open', mail: { messageId: 'x', destination: 'a@example.com' } },
    { eventType: 'Bounce', mail: 'x', bounce: 'Permanent' },
  ]) {
    const [ev] = parseSesSnsEvent(msg(o));
    assert.equal(ev.email, null, JSON.stringify(o));
  }
});

test('oversize recipient complaint records + acks, no poison retry', async () => {
  const db = makeDb();
  const ev = { snsMessageId: 'long1', sesMessageId: 'seslong', eventType: 'COMPLAINT',
    email: `${'a'.repeat(185)}@example.com`, payloadHash: 'h' };
  assert.equal((await nl(db).sesEvent(ev)).action, 'recorded');
  assert.equal((await nl(db).sesEvent(ev)).action, 'ignored_duplicate');
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 0);
  await assert.rejects(() => nl(db).suppress(ev.email, 'manual'), /invalid_email/);
});

test('claim reclaimed before batch: guarded statements land nothing, retry once', async () => {
  const db = makeDb(); const email = await addSub(db);
  let stolen = false;
  const wrap = (stmt, sql) => ({ bind: (...a) => wrap(stmt.bind(...a), sql), all: () => stmt.all(),
    run: () => stmt.run(),
    first: async () => { const r = await stmt.first();
      if (!stolen && sql.includes('SELECT * FROM suppressions')) {
        stolen = true;
        db._sqlite.prepare("UPDATE ses_events SET claim_token='thief'").run();
      } return r; } });
  const badDb = { prepare: (sql) => wrap(db.prepare(sql), sql), batch: (s) => db.batch(s) };
  const ev = { snsMessageId: 'steal1', sesMessageId: 'sessteal', eventType: 'COMPLAINT', email, payloadHash: 'h' };
  await assert.rejects(() => nl(badDb).sesEvent(ev),
    (e) => e.status === 500 && e.code === 'ses_event_transient');
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 0);
  assert.equal(await count(db, "SELECT COUNT(*) n FROM audit_log WHERE action='suppression.add'"), 0);
  const later = new Date(T0.getTime() + 6 * 60000); // claim now stale
  assert.equal((await nl(db, later).sesEvent(ev)).action, 'suppressed');
  assert.equal(await count(db, 'SELECT COUNT(*) n FROM suppressions'), 1);
  assert.equal(await count(db, "SELECT COUNT(*) n FROM audit_log WHERE action='suppression.add'"), 1);
});
