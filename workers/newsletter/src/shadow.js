// Origin-blocked shadow endpoints: subscribe + checkout (WS5 integration
// of the standalone ws6 shadow Worker into this inert newsletter Worker).
//
// If the Hostinger/WordPress origin (app.dataengineerhub.blog) is blocked,
// the reading site (Pages + static runtime JSON) keeps serving but every
// WP write dies: newsletter signups are lost and card checkout stops.
// These routes are the pre-built, fail-closed replacements, ready to
// enable in hours instead of being written during an outage.
//
// INERT BY DEFAULT. Nothing here is deployed or routed (wrangler.toml.example
// has no route, workers_dev = false) and every mutating route fails closed
// unless ALL of its gates pass:
//   1. env.SHADOW_ENABLED === 'true'   (master switch, default off/absent)
//   2. env.DB                          (D1 binding; example id REPLACE_ME)
//   3. route config (plans / Dodo)     (absent by default, see below)
// No email is ever sent from here: subscribe records a *pending* row only
// (double opt-in confirmation stays with the Phase-3 transport decision),
// and checkout never invents a payment URL and never marks an order paid —
// only a signature-verified webhook may do that. CORS + no-store come from
// the worker.js wrapper (cors.js), same as every other route.
//
// One list of record: shadow signups land in the existing `subscribers`
// table, NOT a shadow_subscribers side table. A repeat signup is
// already:true and changes nothing — it never rotates a bearer token,
// never resurrects an unsubscribed/suppressed row, and never overwrites
// frequency/topics. confirm_expires stays NULL so the cron pending-expiry
// sweep cannot delete outage-collected signups before a confirm flow is
// approved; the stored token_hash is of a discarded random token, so no
// confirm link exists until resubscribe-through-the-real-flow mints one.
//
// Contracts mirror the WordPress ones so the frontend swap is a base-URL
// change, not a rewrite (error shape {success:false, code} included):
//   subscribe : POST /shadow/subscribe {email, source, first_name, company_url}
//               -> {success, already, pending}        (dehub-nl2/v1/subscribe)
//   options   : GET  /shadow/checkout/options
//               -> {enabled, mode:'shadow', plans:[{package, plan, price_usd}]}
//   checkout  : POST /shadow/checkout {name, email, company, website,
//                     notes, package, plan, company_url}
//               -> {success, checkout_url, order}     (dehub/v1/checkout)
//   status    : GET  /shadow/checkout/status?order=REF
//               -> {status, package, plan}            (dehub/v1/checkout/status)
//   webhook   : POST /shadow/dodo-webhook             (dehub/v1/dodo-webhook)
//   health    : GET  /shadow/health -> gate states only, never secret values
import { sha256Hex, normEmail } from './newsletter.js';
import { isEmail } from './policy.js';
import { iso } from './time.js';

const MAX_BODY_BYTES = 16384;
const json = (obj, status = 200) => new Response(JSON.stringify(obj),
  { status, headers: { 'content-type': 'application/json' } });
const fail = (status, code, extra = {}) => json({ success: false, code, ...extra }, status);
const enabled = (env) => env?.SHADOW_ENABLED === 'true';
const randHex = (bytes = 24) => [...crypto.getRandomValues(new Uint8Array(bytes))]
  .map((b) => b.toString(16).padStart(2, '0')).join('');

async function readJson(req) {
  const text = await req.text().catch(() => '');
  if (text.length > MAX_BODY_BYTES) return { error: 'too_large' };
  if (!text) return { value: {} };
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value)
      ? { value } : { error: 'bad_json' };
  } catch { return { error: 'bad_json' }; }
}

// Plans are operator-supplied config, never hard-coded prices: a stale
// price in code would silently sell at the wrong amount.
// env.CHECKOUT_PLANS_JSON = [{"package":"sponsored-card","plan":"monthly",
//                             "price_usd":39,"dodo_product_id":"..."}]
function parsePlans(env) {
  try {
    const plans = JSON.parse(env?.CHECKOUT_PLANS_JSON || '[]');
    if (!Array.isArray(plans)) return [];
    return plans.filter((p) => p && typeof p.package === 'string'
      && typeof p.plan === 'string' && Number.isFinite(p.price_usd) && p.price_usd > 0);
  } catch { return []; }
}

// Dodo stub refuses until products are Active. Live census 31 Dec 2026:
// 8 products, Active 0 — so DODO_PRODUCTS_ACTIVE stays "false" and this
// gate cannot pass. Even with it flipped, checkout still needs the API
// key secret, a product id on the plan, and a verified adapter injected
// by worker.js (production wiring passes none today; tests inject one).
// Deliberately no guessed Dodo API call: a wrong guess takes real money.
function checkoutConfigured(env, deps, plan = null) {
  return env?.DODO_PRODUCTS_ACTIVE === 'true'
    && !!env?.DODO_API_KEY
    && typeof deps?.createCheckoutSession === 'function'
    && (plan === null || !!plan.dodo_product_id);
}

async function rateOk(req, deps, kind, limit) {
  if (typeof deps?.rateLimit !== 'function') return true; // worker.js always injects
  const ip = req.headers.get('cf-connecting-ip') ?? 'unknown';
  return deps.rateLimit(`shadow-${kind}:${await sha256Hex(ip)}`, limit, 3600);
}

async function handleSubscribe(req, env, deps) {
  if (!enabled(env)) return fail(503, 'shadow_disabled');
  const { value, error } = await readJson(req);
  if (error) return fail(400, 'bad_request');
  // Honeypot: bots fill company_url; answer like success, store nothing.
  if (String(value.company_url ?? '').trim() !== '')
    return json({ success: true, already: false, pending: true });
  if (typeof value.email !== 'string' || !isEmail(normEmail(value.email))
      || normEmail(value.email).length > 190)
    return fail(400, 'invalid_email');
  const email = normEmail(value.email);
  const source = value.source ?? 'shadow';
  const firstName = value.first_name ?? null;
  for (const [v, max, code] of [[source, 60, 'invalid_source'],
      [firstName, 80, 'invalid_first_name']])
    if (v != null && (typeof v !== 'string' || v.length > max
        || /[\r\n\u0000-\u001f\u007f]/.test(v)))
      return fail(400, code);
  if (!env.DB) return fail(503, 'shadow_no_store'); // never pretend it was kept
  if (!(await rateOk(req, deps, 'sub', 5))) return fail(429, 'dehub_nl2_rate');

  const hash = await sha256Hex(email);
  // Any suppression (strong or unsubscribe): fake success, store nothing.
  // Re-opt-in belongs to the real confirm flow, not an outage shadow.
  const sup = await env.DB.prepare('SELECT reason FROM suppressions WHERE email_hash=?')
    .bind(hash).first();
  if (sup) return json({ success: true, already: false, pending: true });
  const existing = await env.DB.prepare('SELECT status FROM subscribers WHERE email=?')
    .bind(email).first();
  if (existing)
    return json({ success: true, already: true, pending: existing.status === 'pending' });

  const now = iso(deps.now ? deps.now() : new Date());
  const inserted = await env.DB.prepare(`INSERT OR IGNORE INTO subscribers
      (public_id,email,email_hash,status,frequency,topics,first_name,source,
       token_hash,subscribed_date,confirm_expires,created_at,updated_at)
      VALUES (?,?,?,'pending','weekly_only','[]',?,?,?,?,NULL,?,?)`)
    .bind(crypto.randomUUID(), email, hash, firstName, source,
      await sha256Hex(randHex()), now, now, now).run();
  // INSERT OR IGNORE covers the race with a concurrent signup: loser is
  // "already", and the winner's row (incl. token) is untouched.
  const created = Number(inserted?.meta?.changes || 0) > 0;
  return json({ success: true, already: !created, pending: true });
}

function handleCheckoutOptions(req, env, deps) {
  if (!enabled(env)) return json({ enabled: false, mode: 'shadow', plans: [] });
  const plans = parsePlans(env).map(({ package: pkg, plan, price_usd }) =>
    ({ package: pkg, plan, price_usd }));
  // enabled means actually purchasable right now — until Dodo products
  // are Active (and key + adapter exist) the frontend must keep showing
  // its email/PayPal fallback, exactly as when WP options fail.
  return json({ enabled: plans.length > 0 && !!env.DB && checkoutConfigured(env, deps),
    mode: 'shadow', plans });
}

async function handleCheckout(req, env, deps) {
  if (!enabled(env)) return fail(503, 'shadow_disabled');
  const { value, error } = await readJson(req);
  if (error) return fail(400, 'bad_request');
  if (String(value.company_url ?? '').trim() !== '') return fail(400, 'bad_request');
  const email = typeof value.email === 'string' ? normEmail(value.email) : '';
  const name = typeof value.name === 'string' ? value.name.trim().slice(0, 120) : '';
  if (!isEmail(email) || email.length > 190 || !name) return fail(400, 'invalid_details');
  const plan = parsePlans(env).find((p) => p.package === value.package && p.plan === value.plan);
  if (!plan) return fail(400, 'unknown_plan');
  if (!env.DB) return fail(503, 'shadow_no_store');
  if (!checkoutConfigured(env, deps, plan))
    return fail(503, 'checkout_not_configured',
      { message: 'Card checkout is not available right now. Please email us instead.' });
  if (!(await rateOk(req, deps, 'co', 10))) return fail(429, 'rate_limited');

  const orderRef = `sh_${randHex(12)}`;
  const now = iso(deps.now ? deps.now() : new Date());
  await env.DB.prepare(`INSERT INTO shadow_orders
      (order_ref,package,plan,price_usd,name,email,company,website,notes,
       status,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,'created',?,?)`)
    .bind(orderRef, plan.package, plan.plan, plan.price_usd, name, email,
      String(value.company ?? '').slice(0, 160),
      String(value.website ?? '').slice(0, 300),
      String(value.notes ?? '').slice(0, 4000), now, now).run();
  let session;
  try {
    session = await deps.createCheckoutSession({ orderRef, plan, email, name });
  } catch { return fail(502, 'checkout_upstream'); } // order stays 'created', never paid
  const url = session?.checkout_url;
  let hostOk = false;
  try {
    const u = new URL(url);
    hostOk = u.protocol === 'https:'
      && (u.hostname === 'dodopayments.com' || u.hostname.endsWith('.dodopayments.com'));
  } catch { hostOk = false; }
  if (!hostOk) return fail(502, 'checkout_upstream'); // order stays 'created', never paid
  return json({ success: true, checkout_url: url, order: orderRef });
}

async function handleCheckoutStatus(req, env, url) {
  const order = url.searchParams.get('order') || '';
  if (!order) return fail(400, 'missing_order');
  if (!env.DB) return fail(503, 'shadow_no_store');
  const row = await env.DB.prepare(
    'SELECT status, package, plan FROM shadow_orders WHERE order_ref=?').bind(order).first();
  if (!row) return fail(404, 'not_found');
  // Status only ever moves to 'paid' via the verified webhook below.
  // Readable while SHADOW_ENABLED is off so a buyer who paid just before
  // a disable can still poll; order refs are unguessable (96-bit random).
  return json({ status: row.status, package: row.package, plan: row.plan });
}

async function handleDodoWebhook(req, env, deps) {
  if (!enabled(env) || !env.DODO_WEBHOOK_SECRET || !env.DB)
    return fail(503, 'webhook_not_configured');
  const raw = await req.text().catch(() => '');
  if (raw.length > MAX_BODY_BYTES * 4) return fail(413, 'too_large');
  // Header name + signing scheme MUST be confirmed against Dodo's live
  // docs before enablement; both are env-configurable so the verified
  // values drop in without a code change. Until then this route cannot
  // be reached in practice (no secret configured, shadow disabled).
  const provided = req.headers.get(env.DODO_WEBHOOK_SIGNATURE_HEADER || 'x-dodo-signature') || '';
  const key = await crypto.subtle.importKey('raw',
    new TextEncoder().encode(env.DODO_WEBHOOK_SECRET),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw));
  const expected = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const a = new TextEncoder().encode(provided.toLowerCase());
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) diff |= a[i] ^ b[i];
  if (diff !== 0) return fail(401, 'bad_signature');

  let event;
  try { event = JSON.parse(raw); } catch { return fail(400, 'bad_json'); }
  const eventId = String(event.id || event.event_id || '');
  const orderRef = String(event.order_ref || event?.data?.order_ref || '');
  const type = String(event.type || event.event || '');
  if (!eventId) return fail(400, 'missing_event_id');
  const now = iso(deps.now ? deps.now() : new Date());
  const inserted = await env.DB.prepare(`INSERT OR IGNORE INTO shadow_webhook_events
      (event_id,type,order_ref,received_at) VALUES (?,?,?,?)`)
    .bind(eventId, type, orderRef, now).run();
  if (Number(inserted?.meta?.changes || 0) === 0)
    return json({ success: true, duplicate: true }); // replay: paid once, acked always
  // Event-type names are placeholders pending the Dodo contract gate.
  if (orderRef && ['payment.succeeded', 'checkout.completed', 'order.paid'].includes(type))
    await env.DB.prepare(`UPDATE shadow_orders SET status='paid', updated_at=?
        WHERE order_ref=? AND status!='paid'`).bind(now, orderRef).run();
  return json({ success: true });
}

export async function handleShadow(req, env = {}, deps = {}) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/shadow/health' && req.method === 'GET')
    return json({ ok: true, service: 'dehub-newsletter-shadow',
      enabled: enabled(env), store: !!env.DB, plans: parsePlans(env).length,
      dodoProductsActive: env.DODO_PRODUCTS_ACTIVE === 'true',
      checkoutConfigured: checkoutConfigured(env, deps) });
  if (path === '/shadow/subscribe' && req.method === 'POST')
    return handleSubscribe(req, env, deps);
  if (path === '/shadow/checkout/options' && req.method === 'GET')
    return handleCheckoutOptions(req, env, deps);
  if (path === '/shadow/checkout' && req.method === 'POST')
    return handleCheckout(req, env, deps);
  if (path === '/shadow/checkout/status' && req.method === 'GET')
    return handleCheckoutStatus(req, env, url);
  if (path === '/shadow/dodo-webhook' && req.method === 'POST')
    return handleDodoWebhook(req, env, deps);
  return fail(404, 'not_found');
}
