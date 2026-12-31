// Offline proof for the SES transport adapter + SNS signature verification.
// No network: fetch is injected everywhere; the SNS signing key/cert are
// generated per-run (synthetic, example.com / fake account id only).
// SigV4 and the SNS canonical string are recomputed independently here so
// an implementation bug cannot validate itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, createHash } from 'node:crypto';
import { makeDb } from './d1-shim.js';
import { Newsletter, sha256Hex } from '../src/newsletter.js';
import { FakeTransport, SesTransport, sesSendEmailPayload } from '../src/transport.js';
import { verifySnsMessage, parseSesSnsEvent } from '../src/sns.js';
import { handleFetch } from '../src/worker.js';

const TOPIC = 'arn:aws:sns:ap-south-1:123456789012:dehub-ses-events';
const CERT_URL = 'https://sns.ap-south-1.amazonaws.com/SimpleNotificationService-test.pem';
const SES_ENV = { SES_ACCESS_KEY_ID: 'AKIDEXAMPLE', SES_SECRET_ACCESS_KEY: 'test-secret-not-real' };
const MSG = { to: 'reader@example.com', from: 'sainath@dataengineerhub.blog',
  fromName: 'DataEngineer Hub', replyTo: 'sainath@dataengineerhub.blog',
  subject: 'Weekly: pipelines', text: 'hello', html: '<p>hello</p>',
  headers: { 'List-Unsubscribe': '<https://dataengineerhub.blog/u/x>',
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  tags: { type: 'weekly', candidate_id: 7 }, idempotencyKey: 'nl2:1:item:weekly' };

// ---------- synthetic SNS signer (runtime RSA key + minimal X.509 cert) ----
const derLen = (n) => n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 0xff];
const der = (tag, bytes) => Uint8Array.from([tag, ...derLen(bytes.length), ...bytes]);
const cat = (...a) => Uint8Array.from(a.flatMap((x) => [...x]));
const utcTime = (d) => der(0x17, new TextEncoder().encode(
  d.toISOString().slice(2, 19).replace(/[-:T]/g, '') + 'Z'));
async function makeSigner({ notAfter = new Date(Date.now() + 86400000) } = {}) {
  const keys = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: Uint8Array.from([1, 0, 1]), hash: 'SHA-256' },
    true, ['sign', 'verify']);
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', keys.publicKey));
  const alg = der(0x30, cat(der(0x06, Uint8Array.from([0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0b])), der(0x05, [])));
  const tbs = der(0x30, cat(
    der(0xa0, der(0x02, Uint8Array.from([2]))), der(0x02, Uint8Array.from([1])),
    alg, der(0x30, []),
    der(0x30, cat(utcTime(new Date(Date.now() - 86400000)), utcTime(notAfter))),
    der(0x30, []), spki));
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, tbs));
  const cert = der(0x30, cat(tbs, alg, der(0x03, cat(Uint8Array.from([0]), sig))));
  const pem = `-----BEGIN CERTIFICATE-----\n${Buffer.from(cert).toString('base64')}\n-----END CERTIFICATE-----\n`;
  // Canonical string built from the AWS field order, NOT from src/sns.js.
  const ORDER = { Notification: ['Message', 'MessageId', 'Subject', 'Timestamp', 'TopicArn', 'Type'],
    SubscriptionConfirmation: ['Message', 'MessageId', 'SubscribeURL', 'Timestamp', 'Token', 'TopicArn', 'Type'],
    UnsubscribeConfirmation: ['Message', 'MessageId', 'SubscribeURL', 'Timestamp', 'Token', 'TopicArn', 'Type'] };
  async function sign(msg, version = '2') {
    const canonical = ORDER[msg.Type]
      .filter((f) => f !== 'Subject' || msg.Subject != null)
      .map((f) => `${f}\n${msg[f]}\n`).join('');
    const key = version === '1'
      ? await crypto.subtle.importKey('pkcs8',
          await crypto.subtle.exportKey('pkcs8', keys.privateKey),
          { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-1' }, false, ['sign'])
      : keys.privateKey;
    const s = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(canonical));
    return { ...msg, SignatureVersion: version, SigningCertURL: CERT_URL,
      Signature: Buffer.from(s).toString('base64') };
  }
  return { pem, sign };
}
const sesComplaint = (email) => JSON.stringify({ eventType: 'Complaint',
  mail: { messageId: 'ses-msg-1', destination: [email] },
  complaint: { complainedRecipients: [{ emailAddress: email }], complaintFeedbackType: 'abuse' } });
const notification = (message, extra = {}) => ({ Type: 'Notification', MessageId: 'sns-1',
  TopicArn: TOPIC, Message: message, Timestamp: '2026-12-30T00:00:00.000Z', ...extra });

// ---------- SES transport ----------
test('SES payload: config set, one-click headers, tags, hashed idempotency', async () => {
  const p = await sesSendEmailPayload(MSG);
  assert.equal(p.ConfigurationSetName, 'dehub-newsletter-prod');
  assert.equal(p.FromEmailAddress, 'DataEngineer Hub <sainath@dataengineerhub.blog>');
  assert.deepEqual(p.Destination, { ToAddresses: ['reader@example.com'] });
  assert.deepEqual(p.ReplyToAddresses, ['sainath@dataengineerhub.blog']);
  const headers = Object.fromEntries(p.Content.Simple.Headers.map((h) => [h.Name, h.Value]));
  assert.equal(headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.ok(headers['List-Unsubscribe'].startsWith('<https://'));
  const tags = Object.fromEntries(p.EmailTags.map((t) => [t.Name, t.Value]));
  assert.equal(tags.type, 'weekly'); assert.equal(tags.candidate_id, '7');
  assert.match(tags.idempotency_key, /^[0-9a-f]{64}$/);
  assert.ok(!JSON.stringify(p).includes('nl2:1:item:weekly')); // raw key never sent
});

test('SES send: SigV4 signature verifies independently; MessageId returned', async () => {
  let seen;
  const fetchFn = async (url, opts) => { seen = { url, opts };
    return new Response(JSON.stringify({ MessageId: 'ses-abc' }), { status: 200 }); };
  const now = new Date('2026-12-30T04:30:00Z');
  const t = new SesTransport(SES_ENV, { fetch: fetchFn, now: () => now });
  assert.deepEqual(await t.send(MSG), { providerId: 'ses-abc' });
  assert.equal(seen.url, 'https://email.ap-south-1.amazonaws.com/v2/email/outbound-emails');
  const auth = seen.opts.headers.authorization;
  const m = /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/20261230\/ap-south-1\/ses\/aws4_request, SignedHeaders=host;x-amz-date, Signature=([0-9a-f]{64})$/.exec(auth);
  assert.ok(m, auth);
  assert.equal(seen.opts.headers['x-amz-date'], '20261230T043000Z');
  const payloadHash = createHash('sha256').update(seen.opts.body).digest('hex');
  const canonical = ['POST', '/v2/email/outbound-emails', '',
    'host:email.ap-south-1.amazonaws.com\nx-amz-date:20261230T043000Z\n',
    'host;x-amz-date', payloadHash].join('\n');
  const sts = ['AWS4-HMAC-SHA256', '20261230T043000Z',
    '20261230/ap-south-1/ses/aws4_request',
    createHash('sha256').update(canonical).digest('hex')].join('\n');
  const h = (k, d) => createHmac('sha256', k).update(d).digest();
  const key = h(h(h(h('AWS4test-secret-not-real', '20261230'), 'ap-south-1'), 'ses'), 'aws4_request');
  assert.equal(m[1], createHmac('sha256', key).update(sts).digest('hex'));
  assert.ok(!seen.opts.body.includes('test-secret')); // secret never in body
});

test('SES fail-closed: missing creds / wrong region / CRLF injection never fetch', async () => {
  let calls = 0; const fetchFn = async () => { calls++; return new Response('{}'); };
  const cases = [
    [new SesTransport({}, { fetch: fetchFn }), MSG, 'ses_transport_not_configured'],
    [new SesTransport({ ...SES_ENV, SES_REGION: 'us-east-1' }, { fetch: fetchFn }), MSG, 'ses_region_not_allowed'],
    [new SesTransport(SES_ENV, { fetch: fetchFn }), { ...MSG, subject: 'x\r\nBcc: a@example.com' }, 'ses_invalid_message'],
    [new SesTransport(SES_ENV, { fetch: fetchFn }), { ...MSG, headers: { From: 'evil@example.com' } }, 'ses_invalid_message'],
    [new SesTransport(SES_ENV, { fetch: fetchFn }), { ...MSG, to: 'not-an-email' }, 'ses_invalid_message'],
    [new SesTransport(SES_ENV, { fetch: fetchFn }), { ...MSG, html: '', text: '' }, 'ses_invalid_message'],
  ];
  for (const [t, msg, code] of cases)
    await assert.rejects(t.send(msg), (e) => e.message === code && e.permanent === true);
  assert.equal(calls, 0);
});

test('SES error classification: throttle/5xx/network transient, rejection permanent', async () => {
  const mk = (fetchFn) => new SesTransport(SES_ENV, { fetch: fetchFn });
  const resp = (status, type) => async () => new Response(
    JSON.stringify({ __type: type, message: 'detail with reader@example.com' }), { status });
  await assert.rejects(mk(resp(429, 'TooManyRequestsException')).send(MSG),
    (e) => e.permanent === false && e.message === 'ses_429_TooManyRequestsException');
  await assert.rejects(mk(resp(503, 'ServiceUnavailable')).send(MSG), (e) => e.permanent === false);
  await assert.rejects(mk(resp(400, 'MessageRejected')).send(MSG),
    (e) => e.permanent === true && !e.message.includes('reader@example.com')); // no PII leak
  await assert.rejects(mk(resp(403, 'AccessDenied')).send(MSG), (e) => e.permanent === true);
  await assert.rejects(mk(async () => { throw new Error('socket to email.ap-south-1'); }).send(MSG),
    (e) => e.permanent === false && e.message === 'ses_network_error');
  // 2xx without MessageId: ambiguous, must not retry into a duplicate.
  await assert.rejects(mk(async () => new Response('{}', { status: 200 })).send(MSG),
    (e) => e.permanent === true && e.message === 'ses_response_missing_message_id');
});

// ---------- SNS verification ----------
test('SNS verify: v2 + v1 signatures, with and without Subject', async () => {
  const { pem, sign } = await makeSigner();
  const fetchCert = async (url) => { assert.equal(url, CERT_URL); return pem; };
  for (const version of ['2', '1']) {
    const msg = await sign(notification(sesComplaint('a@example.com')), version);
    assert.equal((await verifySnsMessage(msg, { topicArn: TOPIC, fetchCert, cache: new Map() })).ok, true);
    const withSubject = await sign(notification('{}', { Subject: 'Amazon SES Email Event' }), version);
    assert.equal((await verifySnsMessage(withSubject, { topicArn: TOPIC, fetchCert, cache: new Map() })).ok, true);
  }
});

test('SNS verify rejects: tampered body, wrong topic, evil cert URL, expired cert', async () => {
  const { pem, sign } = await makeSigner();
  let certCalls = 0; const fetchCert = async () => { certCalls++; return pem; };
  const good = await sign(notification(sesComplaint('a@example.com')));
  const opts = { topicArn: TOPIC, fetchCert, cache: new Map() };
  await assert.rejects(verifySnsMessage({ ...good, Message: sesComplaint('victim@example.com') }, opts),
    (e) => e.code === 'sns_signature_invalid');
  await assert.rejects(verifySnsMessage(good, { ...opts, topicArn: TOPIC.replace('dehub', 'other') }),
    (e) => e.code === 'sns_topic_mismatch');
  await assert.rejects(verifySnsMessage(good, { ...opts, topicArn: null }),
    (e) => e.code === 'sns_verification_not_configured');
  for (const url of ['https://sns.ap-south-1.amazonaws.com.evil.example/x.pem',
    'http://sns.ap-south-1.amazonaws.com/x.pem',
    'https://sns.us-east-1.amazonaws.com/x.pem', // wrong region for this topic
    'https://sns.ap-south-1.amazonaws.com@evil.example/x.pem',
    'https://sns.ap-south-1.amazonaws.com/x.txt']) {
    const before = certCalls;
    await assert.rejects(verifySnsMessage({ ...good, SigningCertURL: url }, opts),
      (e) => e.code === 'sns_bad_url');
    assert.equal(certCalls, before); // evil URL is never fetched
  }
  await assert.rejects(verifySnsMessage({ ...good, SignatureVersion: '3' }, opts),
    (e) => e.code === 'sns_bad_signature_version');
  const expired = await makeSigner({ notAfter: new Date(Date.now() - 3600000) });
  const msg2 = await expired.sign(notification('{}'));
  await assert.rejects(verifySnsMessage(msg2,
    { topicArn: TOPIC, fetchCert: async () => expired.pem, cache: new Map() }),
    (e) => e.code === 'sns_cert_expired');
});

test('SES event parsing: bounce/complaint/delivery/reject/unknown, multi-recipient ids', () => {
  const bounce = parseSesSnsEvent(notification(JSON.stringify({ eventType: 'Bounce',
    mail: { messageId: 'm1' }, bounce: { bounceType: 'Permanent', bounceSubType: 'General',
      bouncedRecipients: [{ emailAddress: 'a@example.com' }, { emailAddress: 'b@example.com' }] } })));
  assert.deepEqual(bounce.map((e) => [e.snsMessageId, e.eventType, e.email, e.bounceType]),
    [['sns-1#0', 'BOUNCE', 'a@example.com', 'Permanent'],
     ['sns-1#1', 'BOUNCE', 'b@example.com', 'Permanent']]);
  const delivery = parseSesSnsEvent(notification(JSON.stringify(
    { eventType: 'Delivery', mail: { messageId: 'm2' }, delivery: { recipients: ['a@example.com'] } })));
  assert.equal(delivery[0].eventType, 'DELIVERY'); assert.equal(delivery[0].snsMessageId, 'sns-1');
  const reject = parseSesSnsEvent(notification(JSON.stringify(
    { eventType: 'Reject', mail: { messageId: 'm3', destination: ['a@example.com'] } })));
  assert.equal(reject[0].eventType, 'REJECT');
  const open = parseSesSnsEvent(notification(JSON.stringify(
    { eventType: 'Open', mail: { messageId: 'm4', destination: ['a@example.com'] } })));
  assert.equal(open[0].eventType, 'OPEN'); // recorded, never suppresses
  assert.equal(parseSesSnsEvent(notification('not json')), null);
  const noRecipient = parseSesSnsEvent(notification(JSON.stringify({ eventType: 'Complaint', mail: {} })));
  assert.equal(noRecipient[0].email, null); // suppress nobody
});

// ---------- worker wiring ----------
test('worker /ses-events: signed complaint suppresses, redelivery no-op, forged 403', async () => {
  const db = makeDb(), transport = new FakeTransport();
  const nl = new Newsletter({ db, transport });
  const email = 'sub@example.com';
  await db.prepare(`INSERT INTO subscribers (public_id,email,email_hash,status,frequency,topics,token_hash,subscribed_date,created_at,updated_at)
    VALUES ('pub-1',?,?,'active','weekly_only','[]',?,'2026-12-01T00:00:00Z','2026-12-01T00:00:00Z','2026-12-01T00:00:00Z')`)
    .bind(email, await sha256Hex(email), await sha256Hex('t')).run();
  const { pem, sign } = await makeSigner();
  const env = { DB: db, SNS_TOPIC_ARN: TOPIC };
  const deps = { snsFetchCert: async () => pem, snsCertCache: new Map() };
  const post = (body) => handleFetch(new Request('https://x/api/newsletter/ses-events',
    { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body) }),
    env, transport, deps);
  const forged = { ...(await sign(notification(sesComplaint(email)))),
    Message: sesComplaint('victim@example.com') };
  assert.equal((await post(forged)).status, 403);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM suppressions').first()).n, 0);
  const good = await sign(notification(sesComplaint(email)));
  const r1 = await post(good);
  assert.equal(r1.status, 200);
  assert.deepEqual((await r1.json()).actions, ['suppressed']);
  assert.equal((await db.prepare('SELECT reason FROM suppressions').first()).reason, 'complaint');
  const r2 = await post(good); // SNS redelivery: idempotent
  assert.deepEqual((await r2.json()).actions, ['ignored_duplicate']);
  // Unconfigured stays 501 (fail closed), as before this build.
  const unconf = await handleFetch(new Request('https://x/api/newsletter/ses-events',
    { method: 'POST', body: '{}' }), { DB: db }, transport, deps);
  assert.equal(unconf.status, 501);
});

test('worker /ses-events: subscription confirmed only after valid signature', async () => {
  const db = makeDb(), transport = new FakeTransport();
  const { pem, sign } = await makeSigner();
  const confirmed = [];
  const deps = { snsFetchCert: async () => pem, snsCertCache: new Map(),
    snsFetch: async (url) => { confirmed.push(url); return new Response('ok'); } };
  const env = { DB: db, SNS_TOPIC_ARN: TOPIC };
  const sub = { Type: 'SubscriptionConfirmation', MessageId: 'sns-sub-1', TopicArn: TOPIC,
    Message: 'You have chosen to subscribe', Token: 'tok',
    SubscribeURL: 'https://sns.ap-south-1.amazonaws.com/?Action=ConfirmSubscription&Token=tok',
    Timestamp: '2026-12-30T00:00:00.000Z' };
  const post = (body) => handleFetch(new Request('https://x/api/newsletter/ses-events',
    { method: 'POST', body: JSON.stringify(body) }), env, transport, deps);
  assert.equal((await post({ ...(await sign(sub)), Token: 'forged' })).status, 403);
  assert.equal(confirmed.length, 0); // forged confirmation never fetched
  const r = await post(await sign(sub));
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).action, 'subscription_confirmed');
  assert.equal(confirmed.length, 1);
  assert.ok(confirmed[0].startsWith('https://sns.ap-south-1.amazonaws.com/'));
});
