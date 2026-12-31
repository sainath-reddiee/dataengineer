// Worker entry: fetch (public + gate/seed API) · scheduled (cron) · queue
// (only marketing sender). SES transport + SNS verification are built and
// offline-tested; they stay inert until env config exists (fail closed).
// Cloudflare Access is still build-time wiring.
import { Newsletter, sha256Hex } from './newsletter.js';
import { SesTransport } from './transport.js';
import { verifySnsMessage, confirmSnsSubscription, parseSesSnsEvent,
  SnsVerificationError } from './sns.js';
import { isPreflight, preflightResponse, withCors } from './cors.js';
import { handleShadow } from './shadow.js';

const json = (obj, status = 200) => new Response(JSON.stringify(obj),
  { status, headers: { 'content-type': 'application/json' } });
const html = (body) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' } });

function engine(env, transport) {
  return new Newsletter({ db: env.DB, transport: transport ?? new SesTransport(env),
    modeOverride: env.DEHUB_NL2_MODE ?? null, siteBase: env.SITE_BASE });
}
async function body(req) {
  const ct = req.headers.get('content-type') ?? '';
  if (ct.includes('application/json')) { const b = await req.json().catch(() => ({}));
    return b && typeof b === 'object' && !Array.isArray(b) ? b : {}; } // loop16: JSON null -> 500 on b.website
  const form = await req.formData().catch(() => null);
  return form ? Object.fromEntries(form) : {};
}
function adminOk(req, env) { // fail closed when ADMIN_TOKEN unset; Access replaces this
  return !!env.ADMIN_TOKEN && req.headers.get('authorization') === `Bearer ${env.ADMIN_TOKEN}`;
}

async function handleFetchInner(req, env, transport, deps = {}) {
  const url = new URL(req.url), path = url.pathname, nl = engine(env, transport);
  try {
    if (path === '/health') return json({ ok: true, service: 'dehub-newsletter' });
    // Origin-blocked shadow subscribe/checkout (shadow.js): inert unless
    // SHADOW_ENABLED='true' + D1 + Dodo gates all pass; sends no email.
    // createCheckoutSession is injected only in tests — production passes
    // none, so checkout refuses until the Dodo contract + Active products
    // are verified and the adapter is wired in an approved step.
    if (path === '/shadow' || path.startsWith('/shadow/'))
      return handleShadow(req, env, { rateLimit: (...a) => nl.rateLimit(...a),
        createCheckoutSession: deps.createCheckoutSession });
    if (path === '/api/newsletter/subscribe' && req.method === 'POST') {
      const b = await body(req);
      if (b.website) return json({ success: true, pending: true }); // honeypot fake success
      const ip = req.headers.get('cf-connecting-ip') ?? 'unknown';
      if (!(await nl.rateLimit(`ip:${await sha256Hex(ip)}`, 5, 3600))) return json({ error: 'rate_limited' }, 429);
      return json(await nl.subscribe(b.email, { firstName: b.first_name ?? null,
        // Forward source (loop10): dropping it silently stored 'site' and
        // bypassed the invalid_source validation entirely.
        source: b.source ?? undefined,
        frequency: b.frequency, topics: b.topics ?? [] }));
    }
    if (path === '/api/newsletter/confirm' && (req.method === 'GET' || req.method === 'POST')) {
      const token = url.searchParams.get('token') ?? (await body(req)).token;
      return json(await nl.confirm(token));
    }
    if (path === '/api/newsletter/unsubscribe') {
      const token = url.searchParams.get('token');
      if (req.method === 'GET') { // GET never mutates: human confirm form only
        // Reflect only a well-formed token (loop5: raw reflection was XSS).
        const safe = /^[0-9a-f]{48}$/.test(token ?? '') ? token : '';
        return html(`<form method="POST"><input type="hidden" name="token" value="${safe}"><button>Unsubscribe</button></form>`);
      }
      if (req.method === 'POST') {
        const b = await body(req);
        return json(await nl.unsubscribe(b.token ?? token)); // RFC 8058 one-click lands here
      }
    }
    if (path === '/api/newsletter/preferences' && req.method === 'POST') {
      const b = await body(req);
      return json(await nl.savePreferences(b.token ?? url.searchParams.get('token'),
        { frequency: b.frequency, topics: b.topics ?? [] }));
    }
    if (path === '/api/newsletter/ses-events' && req.method === 'POST') {
      // Unconfigured = refuse (501) rather than trust an unverified
      // suppression source. Configured = verify signature + TopicArn
      // allowlist first; forged/malformed = 403, nothing recorded.
      if (!env.SNS_TOPIC_ARN) return json({ error: 'sns_verification_not_configured' }, 501);
      const raw = await req.text().catch(() => '');
      if (raw.length > 262144) return json({ error: 'payload_too_large' }, 413);
      let msg; try { msg = JSON.parse(raw); } catch { return json({ error: 'bad_json' }, 400); }
      try {
        await verifySnsMessage(msg, { topicArn: env.SNS_TOPIC_ARN,
          fetchCert: deps.snsFetchCert, cache: deps.snsCertCache });
      } catch (e) {
        if (e instanceof SnsVerificationError)
          return json({ error: 'sns_verification_failed' }, 403); // no detail leak
        throw e;
      }
      if (msg.Type === 'SubscriptionConfirmation') {
        await confirmSnsSubscription(msg, { fetch: deps.snsFetch });
        return json({ ok: true, action: 'subscription_confirmed' });
      }
      if (msg.Type === 'UnsubscribeConfirmation')
        return json({ ok: true, action: 'unsubscribe_recorded' }); // never auto-act
      const events = parseSesSnsEvent(msg);
      if (!events) return json({ ok: true, action: 'ignored_malformed' }); // poison: ack, stop retries
      const payloadHash = await sha256Hex(msg.Message);
      const actions = [];
      // D1-A status discipline: 200 only when every recipient is processed
      // or a true (processed) duplicate. A transient sesEvent failure throws
      // 500 out of this loop → SNS redelivers the whole message; processed
      // recipients dedupe, the unprocessed one reprocesses. Verification
      // failure stays 403 above; malformed Message stays 200-ack poison.
      for (const ev of events) actions.push((await nl.sesEvent({ ...ev, payloadHash })).action);
      return json({ ok: true, actions });
    }
    if (path.startsWith('/seed/') || path.startsWith('/admin/')) {
      if (!adminOk(req, env)) return json({ error: 'forbidden' }, 403);
      const b = req.method === 'POST' ? await body(req) : {};
      const approveMatch = path.match(/^\/seed\/candidates\/(\d+)\/(approve|reject)$/);
      if (path === '/seed/candidates' && req.method === 'POST') {
        const { candidate, created } = await nl.createCandidate({ type: b.type, itemKey: b.item_key,
          title: b.title, subject: b.subject, preheader: b.preheader, topics: b.topics ?? [],
          // Loop18: post_id/source were silently dropped at the seed door
          // (invalid post_id still 201'd, article lost its post link) —
          // same class as loop10's subscribe source drop. Forward both;
          // engine validates (invalid_post_id/invalid_source 400).
          postId: b.post_id ?? null, source: b.source ?? undefined,
          payload: b.payload ?? {}, actor: 'seed' });
        return json({ id: candidate.id, status: candidate.status, created }, created ? 201 : 200);
      }
      if (approveMatch && req.method === 'POST') {
        const [, id, action] = approveMatch;
        // Idempotency-Key: same key+body replays, same key+different body 422.
        const idemKey = req.headers.get('idempotency-key');
        const reqHash = await sha256Hex(JSON.stringify(b));
        // Scope the stored key to action+candidate (loop5): an unscoped key
        // replayed candidate 1's approve for candidate 2's reject, which
        // then never happened.
        const scopedKey = idemKey ? `${action}:${id}:${idemKey}` : null;
        if (idemKey) {
          const prior = await env.DB.prepare('SELECT * FROM idempotency_keys WHERE key=?').bind(scopedKey).first();
          if (prior) {
            if (prior.request_hash !== reqHash) return json({ error: 'idempotency_conflict' }, 422);
            return json(JSON.parse(prior.response_json), prior.status_code);
          }
        }
        const result = action === 'approve' ? await nl.approve(Number(id), 'seed')
          : await nl.reject(Number(id), 'seed');
        const out = { id: result.candidate.id, status: result.candidate.status,
          outcome: result.outcome ?? action, queued: result.queued ?? 0 };
        if (idemKey) await env.DB.prepare(`INSERT OR IGNORE INTO idempotency_keys
          (key,scope,request_hash,response_json,status_code,created_at,expires_at) VALUES (?,?,?,?,?,?,?)`)
          .bind(scopedKey, `seed_${action}`, reqHash, JSON.stringify(out), 200,
            new Date().toISOString(), new Date(Date.now() + 7 * 86400000).toISOString()).run();
        return json(out);
      }
      if (path === '/seed/suppress' && req.method === 'POST')
        return json({ reason: await nl.suppress(b.email, b.reason ?? 'manual', { source: 'seed', actor: 'seed' }) });
      if (path === '/admin/status' && req.method === 'GET') return json(await nl.status());
      return json({ error: 'not_found' }, 404);
    }
    return json({ error: 'not_found' }, 404);
  } catch (e) {
    return json({ error: e.code ?? 'internal_error' }, e.status ?? 500);
  }
}

// Every response passes the CORS/cache layer (cors.js): preflights are
// answered here, actual responses get allowlisted ACAO + no-store. This
// is the LiteSpeed/functions.php replacement — see cors.js header.
export async function handleFetch(req, env, transport, deps = {}) {
  if (isPreflight(req)) return preflightResponse(req);
  return withCors(req, await handleFetchInner(req, env, transport, deps));
}

export default {
  fetch: (req, env) => handleFetch(req, env),
  async scheduled(_event, env, ctx) {
    const nl = engine(env);
    ctx.waitUntil(nl.cron({ enqueue: (msg) => env.DISPATCH_QUEUE.send(msg) }));
  },
  async queue(batch, env) {
    const nl = engine(env);
    for (const msg of batch.messages) {
      try { await nl.consume(msg.body); msg.ack(); }
      catch { msg.retry(); } // crash/D1 failure only; outcomes ack inside consume
    }
  },
};
