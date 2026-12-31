// Origin-blocked shadow subscribe/checkout, integrated into the inert
// newsletter Worker. Proves fail-closed gates, one-list subscribe (no
// shadow_subscribers side table, no email sent), and the Dodo stub
// refusing until products are Active + key + verified adapter all exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { makeDb } from './d1-shim.js';
import { handleFetch } from '../src/worker.js';
import { sha256Hex } from '../src/newsletter.js';
import { FakeTransport } from '../src/transport.js';

const PLANS = JSON.stringify([{ package: 'sponsored-card', plan: 'monthly',
  price_usd: 39, dodo_product_id: 'prod_test' }]);
const BUYER = { name: 'Ada', email: 'ada@example.com', company: 'Acme',
  package: 'sponsored-card', plan: 'monthly' };

function setup(envExtra = {}, deps = {}) {
  const db = makeDb(), transport = new FakeTransport();
  const env = { DB: db, DEHUB_NL2_MODE: 'test', ...envExtra };
  const call = async (path, { method = 'GET', body, headers = {} } = {}) => {
    const res = await handleFetch(new Request(`https://dataengineerhub.blog${path}`, {
      method, headers: { 'content-type': 'application/json',
        'cf-connecting-ip': '203.0.113.7', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    }), env, transport, deps);
    return { status: res.status, headers: res.headers,
      body: await res.json().catch(() => null) };
  };
  const count = async (sql, ...b) => (await db.prepare(sql).bind(...b).first()).n;
  return { db, transport, env, call, count };
}
const enabledEnv = (extra = {}) => ({ SHADOW_ENABLED: 'true', ...extra });

test('inert by default: every shadow route fails closed, nothing stored/sent', async () => {
  // Even with plans + key + Active flag present, no SHADOW_ENABLED = off.
  const { call, count, transport } = setup(
    { CHECKOUT_PLANS_JSON: PLANS, DODO_API_KEY: 'test-key', DODO_PRODUCTS_ACTIVE: 'true' },
    { createCheckoutSession: async () => ({ checkout_url: 'https://checkout.dodopayments.com/x' }) });
  assert.deepEqual(await call('/shadow/subscribe', { method: 'POST', body: { email: 'a@b.co' } })
    .then((r) => [r.status, r.body.code]), [503, 'shadow_disabled']);
  assert.deepEqual(await call('/shadow/checkout', { method: 'POST', body: BUYER })
    .then((r) => [r.status, r.body.code]), [503, 'shadow_disabled']);
  const opts = await call('/shadow/checkout/options');
  assert.deepEqual([opts.status, opts.body], [200, { enabled: false, mode: 'shadow', plans: [] }]);
  assert.equal((await call('/shadow/dodo-webhook', { method: 'POST', body: {} })).status, 503);
  const health = await call('/shadow/health');
  assert.deepEqual([health.body.enabled, health.body.checkoutConfigured], [false, true]);
  assert.ok(!JSON.stringify(health.body).includes('test-key'), 'health leaks no secret');
  assert.equal(await count('SELECT COUNT(*) n FROM subscribers'), 0);
  assert.equal(await count('SELECT COUNT(*) n FROM shadow_orders'), 0);
  assert.equal(transport.sent.length, 0);
});

test('enabled without store refuses, never pretends the signup/order was kept', async () => {
  const { call } = setup(enabledEnv({ CHECKOUT_PLANS_JSON: PLANS }));
  const noDb = { ...setup().env, ...enabledEnv({ CHECKOUT_PLANS_JSON: PLANS }), DB: undefined };
  const res = await handleFetch(new Request('https://dataengineerhub.blog/shadow/subscribe', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'a@b.co' }) }), noDb, new FakeTransport());
  assert.deepEqual([res.status, (await res.json()).code], [503, 'shadow_no_store']);
  assert.equal((await call('/shadow/checkout/options')).body.enabled, false);
});

test('subscribe: pending row in the one subscribers list, no email, no side table', async () => {
  const { call, count, db, transport } = setup(enabledEnv());
  const r = await call('/shadow/subscribe',
    { method: 'POST', body: { email: ' New@Example.com ', source: 'footer' } });
  assert.deepEqual([r.status, r.body], [200, { success: true, already: false, pending: true }]);
  const row = await db.prepare('SELECT * FROM subscribers').first();
  assert.equal(row.email, 'new@example.com');
  assert.equal(row.status, 'pending');
  assert.equal(row.source, 'footer');
  assert.equal(row.email_hash, await sha256Hex('new@example.com'));
  assert.match(row.token_hash, /^[0-9a-f]{64}$/);
  assert.equal(row.confirm_expires, null, 'outage signups must survive cron expiry sweep');
  assert.equal(await count(
    "SELECT COUNT(*) n FROM sqlite_master WHERE type='table' AND name='shadow_subscribers'"), 0);
  assert.equal(transport.sent.length, 0, 'shadow subscribe sends no email');

  // Repeat: already, token not rotated, still one row, still no email.
  const again = await call('/shadow/subscribe',
    { method: 'POST', body: { email: 'new@example.com', source: 'home' } });
  assert.deepEqual(again.body, { success: true, already: true, pending: true });
  const row2 = await db.prepare('SELECT * FROM subscribers').first();
  assert.equal(row2.token_hash, row.token_hash);
  assert.equal(row2.source, 'footer', 'repeat must not overwrite the stored row');
  assert.equal(await count('SELECT COUNT(*) n FROM subscribers'), 1);
  assert.equal(transport.sent.length, 0);
});

test('subscribe: honeypot/invalid/suppressed store nothing; active/unsubscribed untouched', async () => {
  const { call, count, db, transport } = setup(enabledEnv());
  const honey = await call('/shadow/subscribe',
    { method: 'POST', body: { email: 'bot@example.com', company_url: 'https://spam' } });
  assert.deepEqual(honey.body, { success: true, already: false, pending: true });
  assert.equal((await call('/shadow/subscribe',
    { method: 'POST', body: { email: 'not-an-email' } })).status, 400);
  const supHash = await sha256Hex('gone@example.com');
  await db.prepare(`INSERT INTO suppressions (email,email_hash,reason,created_at,updated_at)
    VALUES (?,?, 'hard_bounce', '2026-12-31T00:00:00Z', '2026-12-31T00:00:00Z')`)
    .bind('gone@example.com', supHash).run();
  const sup = await call('/shadow/subscribe',
    { method: 'POST', body: { email: 'gone@example.com' } });
  assert.deepEqual(sup.body, { success: true, already: false, pending: true });
  assert.equal(await count('SELECT COUNT(*) n FROM subscribers'), 0);

  for (const status of ['active', 'unsubscribed']) {
    const email = `${status}@example.com`;
    await db.prepare(`INSERT INTO subscribers
        (public_id,email,email_hash,status,token_hash,created_at,updated_at)
        VALUES (?,?,?,?,?,'2026-12-01T00:00:00Z','2026-12-01T00:00:00Z')`)
      .bind(`pub-${status}`, email, await sha256Hex(email), status,
        await sha256Hex(`tok-${status}`)).run();
    const r = await call('/shadow/subscribe', { method: 'POST', body: { email } });
    assert.deepEqual(r.body, { success: true, already: true, pending: false }, status);
    assert.equal((await db.prepare('SELECT status FROM subscribers WHERE email=?')
      .bind(email).first()).status, status, 'shadow must not resurrect/change status');
  }
  assert.equal(transport.sent.length, 0);
});

test('subscribe rate limit: 6th signup from one IP in the hour is 429', async () => {
  const { call } = setup(enabledEnv());
  for (let i = 0; i < 5; i++)
    assert.equal((await call('/shadow/subscribe',
      { method: 'POST', body: { email: `u${i}@example.com` } })).status, 200);
  const sixth = await call('/shadow/subscribe',
    { method: 'POST', body: { email: 'u5@example.com' } });
  assert.deepEqual([sixth.status, sixth.body.code], [429, 'dehub_nl2_rate']);
});

test('checkout stub refuses until Dodo products Active (+key+adapter), no order row', async () => {
  const adapter = { createCheckoutSession: async () =>
    ({ checkout_url: 'https://checkout.dodopayments.com/x' }) };
  // Active flag off/absent: refuses even with key, plan product id, adapter.
  for (const extra of [{}, { DODO_PRODUCTS_ACTIVE: 'false' }]) {
    const { call, count } = setup(enabledEnv(
      { CHECKOUT_PLANS_JSON: PLANS, DODO_API_KEY: 'test-key', ...extra }), adapter);
    const opts = await call('/shadow/checkout/options');
    assert.equal(opts.body.enabled, false, JSON.stringify(extra));
    assert.deepEqual(opts.body.plans,
      [{ package: 'sponsored-card', plan: 'monthly', price_usd: 39 }]);
    const r = await call('/shadow/checkout', { method: 'POST', body: BUYER });
    assert.deepEqual([r.status, r.body.code], [503, 'checkout_not_configured']);
    assert.equal(await count('SELECT COUNT(*) n FROM shadow_orders'), 0);
  }
  // Active + key but no adapter wired (production today): still refuses.
  const noAdapter = setup(enabledEnv({ CHECKOUT_PLANS_JSON: PLANS,
    DODO_API_KEY: 'test-key', DODO_PRODUCTS_ACTIVE: 'true' }));
  assert.equal((await noAdapter.call('/shadow/checkout/options')).body.enabled, false);
  assert.equal((await noAdapter.call('/shadow/checkout',
    { method: 'POST', body: BUYER })).status, 503);
  assert.equal(await noAdapter.count('SELECT COUNT(*) n FROM shadow_orders'), 0);
  // Unknown plan is a 400 before any Dodo gate.
  const { call } = setup(enabledEnv({ CHECKOUT_PLANS_JSON: PLANS }));
  assert.deepEqual(await call('/shadow/checkout',
    { method: 'POST', body: { ...BUYER, plan: 'yearly' } })
    .then((r) => [r.status, r.body.code]), [400, 'unknown_plan']);
});

test('checkout all gates + adapter: Dodo-host URL only, status starts created', async () => {
  const env = enabledEnv({ CHECKOUT_PLANS_JSON: PLANS,
    DODO_API_KEY: 'test-key', DODO_PRODUCTS_ACTIVE: 'true' });
  const good = setup(env, { createCheckoutSession: async ({ orderRef }) =>
    ({ checkout_url: `https://checkout.dodopayments.com/session/${orderRef}` }) });
  assert.equal((await good.call('/shadow/checkout/options')).body.enabled, true);
  const r = await good.call('/shadow/checkout', { method: 'POST', body: BUYER });
  assert.equal(r.status, 200);
  assert.match(r.body.order, /^sh_[0-9a-f]{24}$/);
  assert.ok(r.body.checkout_url.startsWith('https://checkout.dodopayments.com/'));
  const st = await good.call(`/shadow/checkout/status?order=${r.body.order}`);
  assert.deepEqual(st.body, { status: 'created', package: 'sponsored-card', plan: 'monthly' });
  assert.equal((await good.call('/shadow/checkout/status?order=sh_nope')).status, 404);
  assert.equal(good.transport.sent.length, 0);

  const evil = setup(env, { createCheckoutSession: async () =>
    ({ checkout_url: 'https://dodopayments.com.evil.example/pay' }) });
  const bad = await evil.call('/shadow/checkout', { method: 'POST', body: BUYER });
  assert.deepEqual([bad.status, bad.body.code], [502, 'checkout_upstream']);
  assert.equal(await evil.count("SELECT COUNT(*) n FROM shadow_orders WHERE status='paid'"), 0);
});

test('webhook: bad signature 401; good one pays once, replay is duplicate', async () => {
  const env = enabledEnv({ CHECKOUT_PLANS_JSON: PLANS, DODO_API_KEY: 'test-key',
    DODO_PRODUCTS_ACTIVE: 'true', DODO_WEBHOOK_SECRET: 'test-webhook-secret' });
  const { call, db, transport } = setup(env, { createCheckoutSession: async () =>
    ({ checkout_url: 'https://checkout.dodopayments.com/x' }) });
  const order = (await call('/shadow/checkout', { method: 'POST', body: BUYER })).body.order;
  const payload = JSON.stringify({ id: 'evt_1', type: 'payment.succeeded', order_ref: order });
  const sign = (s) => createHmac('sha256', 'test-webhook-secret').update(s).digest('hex');
  const post = (sig) => handleFetch(new Request(
    'https://dataengineerhub.blog/shadow/dodo-webhook', { method: 'POST',
      headers: { 'content-type': 'application/json', 'x-dodo-signature': sig },
      body: payload }), { DB: db, ...env }, transport, {});
  assert.equal((await post('deadbeef')).status, 401);
  assert.equal((await call(`/shadow/checkout/status?order=${order}`)).body.status, 'created');
  assert.equal((await post(sign(payload))).status, 200);
  assert.equal((await call(`/shadow/checkout/status?order=${order}`)).body.status, 'paid');
  const replay = await post(sign(payload));
  assert.deepEqual([replay.status, (await replay.json()).duplicate], [200, true]);
  assert.equal(transport.sent.length, 0, 'webhook sends no email');
});

test('CORS/no-store wrapper covers shadow routes; unknown shadow route 404', async () => {
  const { call } = setup(enabledEnv());
  const ok = await call('/shadow/subscribe', { method: 'POST',
    body: { email: 'cors@example.com' },
    headers: { origin: 'https://www.dataengineerhub.blog' } });
  assert.equal(ok.headers.get('access-control-allow-origin'),
    'https://www.dataengineerhub.blog');
  assert.equal(ok.headers.get('cache-control'), 'no-store');
  const evil = await call('/shadow/subscribe', { method: 'POST',
    body: { email: 'cors2@example.com' },
    headers: { origin: 'https://evil.example' } });
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
  assert.equal(evil.headers.get('cache-control'), 'no-store');
  assert.equal((await call('/shadow/nope')).status, 404);
  assert.equal((await call('/shadow/subscribe')).status, 404, 'wrong method');
});
