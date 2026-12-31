// Core newsletter engine over a D1-shaped db:
//   db.prepare(sql).bind(...).first() | .all() | .run() ; db.batch([...])
// Offline tests drive the same code through a node:sqlite shim (test/d1-shim.js).
import { iso, addMs, istDayStart, istWeekStart, isQuiet, nextAllowed, nextDay0800Ist, istParts, istDateKey } from './time.js';
import { eligibility, sendBlocker, clampSettings, normTopics, normFrequency, parseJson, STRONG_REASONS, FREQUENCIES, TOPICS, TRANSITIONS, isEmail, isPlaceholderPostal, parseTopicsField, isValidTopicsInput } from './policy.js';
import { renderCandidate, placeholderScan } from './render.js';

export async function sha256Hex(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const randHex = (bytes = 24) => [...crypto.getRandomValues(new Uint8Array(bytes))]
  .map((b) => b.toString(16).padStart(2, '0')).join('');
export const normEmail = (e) => String(e ?? '').trim().toLowerCase();
const err = (status, code) => Object.assign(new Error(code), { status, code });

export class Newsletter {
  // opts: { db, transport, now: () => Date, modeOverride, siteBase, softBounceLimit }
  constructor(opts) {
    this.db = opts.db; this.transport = opts.transport;
    this.now = opts.now ?? (() => new Date());
    this.modeOverride = opts.modeOverride ?? null;
    this.siteBase = (opts.siteBase ?? 'https://dataengineerhub.blog').replace(/\/$/, '');
    this.softBounceLimit = opts.softBounceLimit ?? 5;
  }
  async settings() {
    const rows = (await this.db.prepare('SELECT key, value_json FROM settings').all()).results;
    const map = Object.fromEntries(rows.map((r) => [r.key, parseJson(r.value_json, null)]));
    const s = clampSettings(map.dehub_nl2_settings ?? {});
    const mode = this.modeOverride ?? s.mode; // env override wins (P3-1 §3.6)
    // Fail closed (loop10): only an explicit boolean false unpauses. A
    // missing/corrupt dispatch_paused row, or a corrupt epoch (which once
    // silently reset to 1, reviving stale queue messages), pauses dispatch.
    const epochRaw = typeof map.dispatch_epoch === 'string' && /^\d+$/.test(map.dispatch_epoch.trim())
      ? Number(map.dispatch_epoch) : map.dispatch_epoch;
    const epochValid = Number.isInteger(epochRaw) && epochRaw >= 1;
    return { s, mode: mode === 'live' ? 'live' : 'test',
      paused: map.dispatch_paused?.paused !== false || !epochValid,
      epoch: epochValid ? epochRaw : 0,
      staleDays: parseInt(map.stale_queue_days, 10) || 7,
      fridayEnabled: map.friday_assembly_enabled === true, raw: map };
  }
  async audit(actor, action, type, id, detail = null) {
    await this.db.prepare('INSERT INTO audit_log (actor,action,entity_type,entity_id,detail_json,created_at) VALUES (?,?,?,?,?,?)')
      .bind(actor, action, type, id == null ? null : String(id), detail ? JSON.stringify(detail) : null, iso(this.now())).run();
  }
  async rateLimit(bucket, limit, windowSec) {
    const now = this.now(), exp = iso(addMs(now, windowSec * 1000));
    const row = await this.db.prepare(`INSERT INTO rate_limits (bucket_key,count,window_start,expires_at) VALUES (?,1,?,?)
      ON CONFLICT(bucket_key) DO UPDATE SET
        count = CASE WHEN rate_limits.expires_at <= ? THEN 1 ELSE rate_limits.count+1 END,
        window_start = CASE WHEN rate_limits.expires_at <= ? THEN excluded.window_start ELSE rate_limits.window_start END,
        expires_at = CASE WHEN rate_limits.expires_at <= ? THEN excluded.expires_at ELSE rate_limits.expires_at END
      RETURNING count`).bind(bucket, iso(now), exp, iso(now), iso(now), iso(now)).first();
    return row.count <= limit;
  }

  // ---- suppression (P3-1 §5.3: strong reasons never downgraded) ----
  // D1-A: statement builder so sesEvent can compose suppression + the
  // processed_at stamp in ONE db.batch() (transactional: crash rolls back,
  // SNS retry reprocesses). Effective reason precomputed from the prior row
  // (strong reasons never downgraded); subscriber stamp re-reads the row
  // in-batch so it always matches what landed.
  async suppressStatements(email, reason, { detail = null, source = 'manual', actor = 'system', claimGuard = null } = {}) {
    if (reason === 'unsubscribed') reason = 'unsubscribe';
    if (!['complaint', 'hard_bounce', 'manual', 'unsubscribe'].includes(reason))
      throw err(400, 'invalid_suppression_reason');
    if (typeof email !== 'string') throw err(400, 'invalid_email'); // loop16
    email = normEmail(email);
    // Schema CHECK (length<=190) as a named 400, not a raw SQLite error;
    // a non-email suppression row can never match a subscriber anyway.
    if (!email || email.length > 190 || !isEmail(email)) throw err(400, 'invalid_email');
    for (const [v, max, code] of [[detail, 255, 'invalid_detail'],
        [source, 60, 'invalid_source'], [actor, 60, 'invalid_actor']])
      if (v != null && (typeof v !== 'string' || v.length > max || /[\r\n\u0000-\u001f\u007f]/.test(v)))
        throw err(400, code);
    const hash = await sha256Hex(email), now = iso(this.now());
    // D1-A claim guard (sesEvent only): every statement is conditional on
    // this event still being unprocessed under our claim, so a processor
    // whose claim was reclaimed as stale (>5 min pre-batch) lands nothing
    // and the reclaiming delivery is the single writer.
    const guard = claimGuard
      ? 'EXISTS (SELECT 1 FROM ses_events WHERE id=? AND processed_at IS NULL AND claim_token=?)' : null;
    const guardBinds = claimGuard ? [claimGuard.eventId, claimGuard.claimToken] : [];
    const prior = await this.suppressionOf(hash);
    const effective = prior && STRONG_REASONS.includes(prior.reason) ? prior.reason : reason;
    const stmts = [
      this.db.prepare(`INSERT INTO suppressions (email,email_hash,reason,detail,source,created_at,updated_at)
        SELECT ?,?,?,?,?,?,?${guard ? ` WHERE ${guard}` : ''} ON CONFLICT(email_hash) DO UPDATE SET
          reason = CASE WHEN suppressions.reason IN ('complaint','hard_bounce','manual') THEN suppressions.reason ELSE excluded.reason END,
          detail = CASE WHEN suppressions.reason IN ('complaint','hard_bounce','manual') THEN suppressions.detail ELSE excluded.detail END,
          source = CASE WHEN suppressions.reason IN ('complaint','hard_bounce','manual') THEN suppressions.source ELSE excluded.source END,
          updated_at = excluded.updated_at`)
        .bind(email, hash, reason, detail, source, now, now, ...guardBinds),
      this.db.prepare(`UPDATE subscribers SET suppressed_at=COALESCE(suppressed_at,?),
          suppression_reason=(SELECT reason FROM suppressions WHERE email_hash=?), updated_at=?
        WHERE email_hash=?${guard ? ` AND ${guard}` : ''}`).bind(now, hash, now, hash, ...guardBinds),
      this.db.prepare(`INSERT INTO audit_log (actor,action,entity_type,entity_id,detail_json,created_at)
        SELECT ?,?,?,?,?,?${guard ? ` WHERE ${guard}` : ''}`)
        .bind(actor, 'suppression.add', 'suppression', hash.slice(0, 12),
          JSON.stringify({ reason: effective, source }), now, ...guardBinds),
    ];
    return { stmts, effective, hash };
  }
  async suppress(email, reason, opts = {}) {
    const { stmts, effective } = await this.suppressStatements(email, reason, opts);
    await this.db.batch(stmts); // atomic: no half-landed suppression
    return effective;
  }
  async suppressionOf(emailHash) {
    return this.db.prepare('SELECT * FROM suppressions WHERE email_hash=?').bind(emailHash).first();
  }

  // ---- subscriber lifecycle ----
  async subscribe(rawEmail, { firstName = null, source = 'site', frequency = 'weekly_only', topics = [] } = {}) {
    if (typeof rawEmail !== 'string') throw err(400, 'invalid_email'); // loop16: ['a@b.c'] coerced
    const email = normEmail(rawEmail);
    if (!isEmail(email)) throw err(400, 'invalid_email');
    if (!isValidTopicsInput(topics)) throw err(400, 'invalid_topics'); // D1-B door
    // Schema caps (first_name<=80, source<=60) as named 400s, not raw SQLite
    // errors; CRLF in a rendered name is header-injection shaped (loop5).
    for (const [v, max, code] of [[firstName, 80, 'invalid_first_name'], [source, 60, 'invalid_source']])
      if (v != null && (typeof v !== 'string' || v.length > max || /[\r\n\u0000-\u001f\u007f]/.test(v)))
        throw err(400, code);
    const hash = await sha256Hex(email), now = this.now();
    const sup = await this.suppressionOf(hash);
    if (sup && STRONG_REASONS.includes(sup.reason)) return { success: true, pending: true }; // fake success, change nothing
    const existing = await this.db.prepare('SELECT * FROM subscribers WHERE email=?').bind(email).first();
    if (existing?.status === 'active') return { success: true, already: true };
    const { s } = await this.settings();
    const expires = iso(addMs(now, s.confirm_expiry_hours * 3600000));
    let token = null, subId;
    if (existing && existing.token_hash) {
      // Never rotate the bearer token when the new confirm mail cannot go
      // out (throttled 1/10min or send blocker): rotation killed the only
      // mailed link while sending nothing (loop5). Keep the old token live,
      // refresh pending state so that link still confirms.
      const bucket = await this.db.prepare('SELECT count, expires_at FROM rate_limits WHERE bucket_key=?')
        .bind(`confirm:${hash}`).first();
      const throttled = bucket && bucket.count >= 1 && bucket.expires_at > iso(now);
      if (throttled || isPlaceholderPostal(s.postal_address) || sendBlocker(s, 'live')) {
        await this.db.prepare(`UPDATE subscribers SET status='pending', confirm_expires=?,
          frequency=?, topics=?, updated_at=? WHERE id=?`)
          .bind(expires, normFrequency(frequency), JSON.stringify(normTopics(topics)), iso(now), existing.id).run();
        return { success: true, pending: true };
      }
    }
    if (existing) {
      subId = existing.id;
      if (!existing.token_hash) { token = randHex(24); }
      await this.db.prepare(`UPDATE subscribers SET status='pending', confirm_expires=?,
        token_hash=COALESCE(token_hash,?), frequency=?, topics=?, updated_at=? WHERE id=?`)
        .bind(expires, token ? await sha256Hex(token) : null, normFrequency(frequency),
          JSON.stringify(normTopics(topics)), iso(now), subId).run();
      // Token kept if present: we cannot re-mail a token we only store hashed,
      // so a resubscribe with an existing token rotates it (link in the new
      // confirm mail is the live one; old footer links break — see README gap).
      if (existing.token_hash) {
        token = randHex(24);
        await this.db.prepare('UPDATE subscribers SET token_hash=? WHERE id=?')
          .bind(await sha256Hex(token), subId).run();
      }
    } else {
      token = randHex(24);
      const r = await this.db.prepare(`INSERT INTO subscribers
        (public_id,email,email_hash,status,frequency,topics,first_name,source,token_hash,subscribed_date,confirm_expires,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`)
        .bind(crypto.randomUUID(), email, hash, 'pending', normFrequency(frequency),
          JSON.stringify(normTopics(topics)), firstName, source, await sha256Hex(token),
          iso(now), expires, iso(now), iso(now)).first();
      subId = r.id;
    }
    await this.sendConfirm(email, token, s);
    return { success: true, pending: true };
  }
  async sendConfirm(email, token, s) {
    // Confirm: never ledgered, throttled 1/10min per email, blocked by
    // placeholder postal / bad From even in TEST (v0.1.6 transactional rule).
    if (isPlaceholderPostal(s.postal_address) || sendBlocker(s, 'live')) return { sent: false, reason: 'blocker' };
    const sup = await this.suppressionOf(await sha256Hex(email));
    if (sup && STRONG_REASONS.includes(sup.reason)) return { sent: false, reason: 'suppressed' };
    if (!(await this.rateLimit(`confirm:${await sha256Hex(email)}`, 1, 600))) return { sent: false, reason: 'throttled' };
    const url = `${this.siteBase}/api/newsletter/confirm?token=${token}`;
    await this.transport.send({ to: email, from: s.from_email, fromName: s.from_name, replyTo: s.reply_to,
      subject: 'Confirm your DataEngineer Hub subscription',
      text: `Confirm: ${url}\n\n${s.postal_address}`, html: `<p><a href="${url}">Confirm subscription</a></p><p>${s.postal_address}</p>`,
      headers: {}, tags: { type: 'confirm' } });
    return { sent: true };
  }
  async byToken(token) {
    if (typeof token !== 'string' || !/^[0-9a-f]{48}$/.test(token)) return null; // loop16: array/object token coerced via RegExp.test/String() and confirmed
    return this.db.prepare('SELECT * FROM subscribers WHERE token_hash=?').bind(await sha256Hex(token)).first();
  }
  async confirm(token) {
    const sub = await this.byToken(token);
    if (!sub) throw err(404, 'invalid_token');
    if (sub.status === 'active') return { success: true, already: true };
    if (sub.status !== 'pending') throw err(409, 'not_pending');
    const now = this.now();
    if (sub.confirm_expires && sub.confirm_expires < iso(now)) return { success: false, confirm: 'expired' };
    const sup = await this.suppressionOf(sub.email_hash);
    if (sup && STRONG_REASONS.includes(sup.reason)) throw err(409, 'suppressed');
    const stmts = [this.db.prepare(`UPDATE subscribers SET status='active', confirmed_date=?, updated_at=? WHERE id=?`)
      .bind(iso(now), iso(now), sub.id)];
    if (sup?.reason === 'unsubscribe') { // cleared in confirm, never before
      stmts.push(this.db.prepare("DELETE FROM suppressions WHERE email_hash=? AND reason='unsubscribe'").bind(sub.email_hash));
      stmts.push(this.db.prepare(`UPDATE subscribers SET suppressed_at=NULL, suppression_reason=NULL
        WHERE id=? AND suppression_reason='unsubscribe'`).bind(sub.id));
    }
    await this.db.batch(stmts);
    await this.sendWelcome(sub).catch(() => {}); // confirmation stands if welcome fails
    return { success: true };
  }
  async sendWelcome(sub) {
    const { s } = await this.settings();
    if (isPlaceholderPostal(s.postal_address) || sendBlocker(s, 'live')) return { sent: false };
    const sup = await this.suppressionOf(sub.email_hash);
    if (sup && STRONG_REASONS.includes(sup.reason)) return { sent: false, reason: 'suppressed' };
    const claim = await this.claimLedger(sub.id, `welcome-${sub.id}`, 'welcome', null);
    if (!claim) return { sent: false, reason: 'already_sent' }; // once ever, incl. resubscribe
    try {
      const r = await this.transport.send({ to: sub.email, from: s.from_email, fromName: s.from_name,
        replyTo: s.reply_to, subject: 'Welcome to DataEngineer Hub',
        text: `Welcome.\n\n${s.postal_address}`, html: `<p>Welcome.</p><p>${s.postal_address}</p>`,
        headers: {}, tags: { type: 'welcome' } });
      await this.markLedger(claim, 'sent', r.providerId);
      return { sent: true };
    } catch (e) {
      // Ambiguous (SES 2xx, no MessageId: may have sent) stays claimed —
      // marking failed let the next call reclaim and duplicate (loop5).
      if (!e.ambiguous) await this.markLedger(claim, 'failed', null, e.message);
      throw e;
    }
  }
  async unsubscribe(token, actor = 'subscriber') {
    const sub = await this.byToken(token);
    if (!sub) throw err(404, 'invalid_token');
    const now = iso(this.now());
    await this.db.prepare(`UPDATE subscribers SET status='unsubscribed',
      unsubscribed_at=COALESCE(unsubscribed_at,?), updated_at=? WHERE id=?`).bind(now, now, sub.id).run();
    await this.suppress(sub.email, 'unsubscribe', { source: 'one-click', actor: `subscriber:${sub.id}` });
    await this.audit(`subscriber:${sub.id}`, 'subscriber.unsubscribe', 'subscriber', sub.id);
    return { success: true };
  }
  async savePreferences(token, { frequency, topics } = {}) {
    const sub = await this.byToken(token);
    if (!sub) throw err(404, 'invalid_token');
    if (sub.status === 'unsubscribed' || sub.suppressed_at || await this.suppressionOf(sub.email_hash))
      throw err(409, 'unsubscribed_or_suppressed');
    if (!FREQUENCIES.includes(frequency)) throw err(400, 'invalid_frequency');
    if (!Array.isArray(topics) || topics.some((t) => !TOPICS.includes(t))) throw err(400, 'invalid_topics');
    await this.db.prepare('UPDATE subscribers SET frequency=?, topics=?, updated_at=? WHERE id=?')
      .bind(frequency, JSON.stringify(normTopics(topics)), iso(this.now()), sub.id).run();
    return { success: true };
  }

  // ---- ledger (P3-1 §5.1: claim before send, fenced) ----
  async claimLedger(subscriberId, itemKey, type, candidateId) {
    // Loop18: '' itemKey claimed a junk dedupe slot, 'banana' type leaked
    // raw CHECK, array itemKey 500'd bind, '1' subscriber coerced.
    if (!Number.isInteger(subscriberId) || subscriberId < 1 ||
        typeof itemKey !== 'string' || !itemKey.trim() || itemKey.length > 190 ||
        /[\r\n\u0000-\u001f\u007f]/.test(itemKey) ||
        !['weekly', 'article', 'welcome', 'seed_test'].includes(type) ||
        (candidateId != null && (!Number.isInteger(candidateId) || candidateId < 1)))
      throw err(400, 'invalid_ledger_claim');
    const now = this.now(), token = randHex(16);
    const row = await this.db.prepare(`INSERT INTO send_ledger
      (subscriber_id,item_key,type,candidate_id,status,claim_token,claimed_at,attempts,created_at,updated_at)
      VALUES (?,?,?,?,'claimed',?,?,1,?,?)
      ON CONFLICT(subscriber_id,item_key,type) DO UPDATE SET
        status='claimed', claim_token=excluded.claim_token, claimed_at=excluded.claimed_at,
        attempts=send_ledger.attempts+1, candidate_id=excluded.candidate_id, updated_at=excluded.updated_at
      WHERE send_ledger.status='failed'
         OR (send_ledger.status='claimed' AND send_ledger.claimed_at < ?)
      RETURNING id, claim_token`)
      .bind(subscriberId, itemKey, type, candidateId, token, iso(now), iso(now), iso(now),
        iso(addMs(now, -3600000))).first();
    return row ? { id: row.id, token: row.claim_token } : null;
  }
  async markLedger(claim, status, providerId = null, error = null) {
    // Loop18: 'banana' status / object providerId 500'd or would corrupt
    // the ledger state machine. Invalid mark = fenced no-op (false),
    // never a throw into consume()'s recheck path; claim stays reclaimable.
    if (!claim || !Number.isInteger(claim.id) || typeof claim.token !== 'string' ||
        !['sent', 'failed'].includes(status) ||
        (providerId != null && typeof providerId !== 'string') ||
        (error != null && typeof error !== 'string')) return false;
    if (error != null) error = error.slice(0, 255);
    const now = iso(this.now());
    const r = await this.db.prepare(`UPDATE send_ledger SET status=?, provider_message_id=?,
      last_error=?, sent_at=CASE WHEN ?='sent' THEN ? ELSE sent_at END, updated_at=?
      WHERE id=? AND claim_token=? AND status='claimed'`)
      .bind(status, providerId, error, status, now, now, claim.id, claim.token).run();
    return r.meta.changes === 1;
  }

  // ---- candidates + approval gate ----
  async createCandidate({ type, itemKey, title = '', subject = '', preheader = '', topics = [], payload = {}, source = 'seed', actor = 'seed', postId = null }) {
    if (!['weekly', 'article'].includes(type)) throw err(400, 'invalid_type');
    // Named 400s at the door (loop10), not raw CHECK errors or a CRLF
    // subject that only fails at SES send time after approval+queueing.
    const ctrl = /[\r\n\u0000-\u001f\u007f]/;
    if (typeof itemKey !== 'string' || !itemKey.trim() || itemKey.length > 190 || ctrl.test(itemKey))
      throw err(400, 'invalid_item_key');
    if (typeof subject !== 'string' || !subject.trim() || subject.length > 255 || ctrl.test(subject))
      throw err(400, 'invalid_subject');
    if (typeof title !== 'string' || title.length > 255 || ctrl.test(title))
      throw err(400, 'invalid_title');
    // Loop17: preheader was unvalidated — CRLF stored (header-shaped),
    // array 500'd the Worker bind, >160 leaked raw CHECK. Same door as
    // subject/title; 160 aligns schema + importer textOk.
    if (typeof preheader !== 'string' || preheader.length > 160 || ctrl.test(preheader))
      throw err(400, 'invalid_preheader');
    if (postId != null && !(Number.isInteger(postId) && postId >= 1))
      throw err(400, 'invalid_post_id'); // loop17: '1 OR 1'/1.5/-3 stored
    for (const [v, code] of [[source, 'invalid_source'], [actor, 'invalid_actor']])
      if (typeof v !== 'string' || !v.trim() || v.length > 60 || ctrl.test(v))
        throw err(400, code); // loop17: object source/actor 500'd bind
    if (!isValidTopicsInput(topics)) throw err(400, 'invalid_topics'); // D1-B door (explicit [] = match-all)
    if (!payload || typeof payload !== 'object' || Array.isArray(payload))
      throw err(400, 'invalid_payload');
    // Loop17: _also_items:'x' inserted, then approve() crashed rendering
    // (.map not a function) leaving candidate stuck pending forever.
    if (payload._also_items != null && (!Array.isArray(payload._also_items) ||
        payload._also_items.some((i) => !i || typeof i !== 'object' || Array.isArray(i))))
      throw err(400, 'invalid_payload');
    for (const k of ['subject', 'body_html', 'body_text'])
      if (payload[k] != null && typeof payload[k] !== 'string')
        throw err(400, 'invalid_payload');
    try { JSON.stringify(payload); } catch { throw err(400, 'invalid_payload'); }
    const now = iso(this.now());
    const inserted = await this.db.prepare(`INSERT INTO candidates
      (public_id,type,status,item_key,post_id,title,subject,preheader,topics,payload,source,created_by,created_at,updated_at)
      VALUES (?,?,'pending_approval',?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(item_key,type) DO NOTHING RETURNING *`)
      .bind(crypto.randomUUID(), type, itemKey, postId, title, subject, preheader,
        JSON.stringify(normTopics(topics)), JSON.stringify(payload), source, actor, now, now).first();
    if (inserted) return { candidate: inserted, created: true };
    const existing = await this.db.prepare('SELECT * FROM candidates WHERE item_key=? AND type=?').bind(itemKey, type).first();
    return { candidate: existing, created: false }; // re-register is safe, rejection stays final
  }
  async transition(id, from, to, extra = {}) {
    const sets = ['status=?', 'updated_at=?'], binds = [to, iso(this.now())];
    for (const [k, v] of Object.entries(extra)) { sets.push(`${k}=?`); binds.push(v); }
    binds.push(id, from);
    const row = await this.db.prepare(`UPDATE candidates SET ${sets.join(',')} WHERE id=? AND status=? RETURNING *`)
      .bind(...binds).first();
    return row ?? null; // null = CAS lost → caller 409s
  }
  async segmentCounts(cand) {
    const subs = (await this.db.prepare("SELECT * FROM subscribers WHERE status='active'").all()).results;
    const sups = new Set((await this.db.prepare('SELECT email_hash FROM suppressions').all()).results.map((r) => r.email_hash));
    const candT = parseTopicsField(cand.topics);
    const counts = { active_total: subs.length, eligible: 0, excluded: {},
      topics_match_all: candT.valid && candT.topics.length === 0 }; // D1-B: intentional widening labelled
    for (const sub of subs) {
      const reason = eligibility(sub, cand, { suppressed: sups.has(sub.email_hash) });
      if (!reason) counts.eligible++;
      else counts.excluded[reason] = (counts.excluded[reason] ?? 0) + 1;
    }
    return counts;
  }
  // Loop18: approve(true)/approve('1') queued candidate 1 (SQLite affinity
  // coercion), approve([1]) and object actor 500'd bind. Worker already
  // passes Number(id)/'seed'; engine door now matches.
  checkCandidateDoor(id, actor) {
    if (!Number.isInteger(id) || id < 1) throw err(400, 'invalid_candidate_id');
    if (typeof actor !== 'string' || !actor.trim() || actor.length > 60 ||
        /[\r\n\u0000-\u001f\u007f]/.test(actor)) throw err(400, 'invalid_actor');
  }
  async approve(id, actor = 'seed') {
    this.checkCandidateDoor(id, actor);
    const cand = await this.db.prepare('SELECT * FROM candidates WHERE id=?').bind(id).first();
    if (!cand) throw err(404, 'candidate_not_found');
    if (cand.status !== 'pending_approval') throw err(409, 'not_pending_approval');
    if (!parseTopicsField(cand.topics).valid) { // D1-B: imported/legacy widened segment never queues
      await this.transition(id, 'pending_approval', 'blocked', { block_reason: 'invalid_candidate_topics' });
      await this.audit(actor, 'candidate.blocked', 'candidate', id, { blocker: 'invalid_candidate_topics' });
      throw err(422, 'invalid_candidate_topics');
    }
    const { s, mode } = await this.settings();
    const payload = parseJson(cand.payload, {});
    const previewVars = { first_name: 'Reader', postal_address: s.postal_address,
      unsubscribe_url: `${this.siteBase}/api/newsletter/unsubscribe?token=test`,
      preferences_url: `${this.siteBase}/api/newsletter/preferences?token=test` };
    const rendered = renderCandidate(cand, payload, previewVars);
    const blocker = sendBlocker(s, mode) ?? placeholderScan(rendered.subject, rendered.html, rendered.text);
    if (blocker) {
      await this.transition(id, 'pending_approval', 'blocked', { block_reason: blocker.slice(0, 255) });
      await this.audit(actor, 'candidate.blocked', 'candidate', id, { blocker });
      throw err(422, blocker);
    }
    const counts = await this.segmentCounts(cand);
    const now = this.now();
    if (cand.type === 'article') {
      const weekStart = iso(istWeekStart(now));
      const burst = await this.db.prepare(`SELECT COUNT(*) n FROM candidates WHERE type='article' AND id<>?
        AND status IN ('approved','queued','sending','sent')
        AND COALESCE(approved_at, created_at) >= ?`).bind(id, weekStart).first();
      if (burst.n >= 5) { // 6th+ this ISO week rolls to Friday
        const moved = await this.transition(id, 'pending_approval', 'friday_only',
          { approved_by: actor, approved_at: iso(now), segment_counts: JSON.stringify(counts) });
        if (!moved) throw err(409, 'not_pending_approval');
        await this.audit(actor, 'candidate.friday_only', 'candidate', id, { burst: burst.n });
        return { candidate: moved, outcome: 'friday_only', counts };
      }
      const lead = await this.db.prepare(`SELECT * FROM candidates WHERE type='article' AND id<>?
        AND status IN ('approved','queued') AND COALESCE(approved_at, created_at) >= ?
        ORDER BY id LIMIT 1`).bind(id, iso(addMs(now, -4 * 3600000))).first();
      if (lead) { // coalesce into lead within 4h
        const leadPayload = parseJson(lead.payload, {});
        leadPayload._also_items = [...(leadPayload._also_items ?? []),
          { item_key: cand.item_key, title: cand.title }];
        await this.db.prepare('UPDATE candidates SET payload=?, updated_at=? WHERE id=?')
          .bind(JSON.stringify(leadPayload), iso(now), lead.id).run();
        const moved = await this.transition(id, 'pending_approval', 'coalesced',
          { approved_by: actor, approved_at: iso(now), segment_counts: JSON.stringify(counts) });
        if (!moved) throw err(409, 'not_pending_approval');
        await this.audit(actor, 'candidate.coalesced', 'candidate', id, { lead_id: lead.id });
        return { candidate: moved, outcome: 'coalesced', counts, lead_id: lead.id };
      }
    }
    const approved = await this.transition(id, 'pending_approval', 'approved',
      { approved_by: actor, approved_at: iso(now), segment_counts: JSON.stringify(counts) });
    if (!approved) throw err(409, 'not_pending_approval'); // double-approve loser
    // Queue build: eligibility WITHOUT caps (snapshot); INSERT OR IGNORE.
    const subs = (await this.db.prepare("SELECT * FROM subscribers WHERE status='active'").all()).results;
    const sups = new Set((await this.db.prepare('SELECT email_hash FROM suppressions').all()).results.map((r) => r.email_hash));
    const scheduled = iso(nextAllowed(addMs(now, 20 * 60000), s.quiet_start, s.quiet_end));
    let queued = 0;
    for (const sub of subs) {
      if (eligibility(sub, cand, { suppressed: sups.has(sub.email_hash) })) continue;
      const r = await this.db.prepare(`INSERT OR IGNORE INTO queue
        (candidate_id,subscriber_id,item_key,type,status,scheduled_for,created_at,updated_at)
        VALUES (?,?,?,?,'pending',?,?,?)`)
        .bind(id, sub.id, cand.item_key, cand.type, scheduled, iso(now), iso(now)).run();
      queued += r.meta.changes;
    }
    const done = await this.transition(id, 'approved', 'queued', { scheduled_for: scheduled });
    await this.audit(actor, 'candidate.approve', 'candidate', id, { queued, counts });
    return { candidate: done, outcome: 'queued', queued, counts };
  }
  async reject(id, actor = 'seed') {
    this.checkCandidateDoor(id, actor);
    const cand = await this.db.prepare('SELECT * FROM candidates WHERE id=?').bind(id).first();
    if (!cand) throw err(404, 'candidate_not_found');
    // Terminal/queued states cannot be rejected (loop10): a sent candidate
    // flipping to rejected corrupts the audit trail, and TRANSITIONS is
    // the single source for which states may reject.
    if (!(TRANSITIONS[cand.status] ?? []).includes('rejected')) throw err(409, 'cannot_reject');
    const moved = await this.transition(id, cand.status, 'rejected', { approved_by: actor });
    if (!moved) throw err(409, 'cannot_reject');
    await this.audit(actor, 'candidate.reject', 'candidate', id);
    return { candidate: moved };
  }

  // ---- cron dispatcher: lease + enqueue; never sends marketing itself ----
  async sentTodayCount(now) {
    const r = await this.db.prepare(`SELECT COUNT(*) n FROM send_ledger
      WHERE status='sent' AND type<>'seed_test' AND sent_at>=?`).bind(iso(istDayStart(now))).first();
    return r.n;
  }
  async cron({ enqueue, fridayManifest = null } = {}) {
    const started = this.now();
    const { s, mode, paused, epoch, staleDays, fridayEnabled } = await this.settings();
    const run = { leased: 0, enqueued: 0, gate_reason: null, mode, epoch };
    // Housekeeping: purge expired buckets; pending expiry (v0.1.6 rule).
    await this.db.batch([
      this.db.prepare('DELETE FROM rate_limits WHERE expires_at<?').bind(iso(started)),
      this.db.prepare('DELETE FROM idempotency_keys WHERE expires_at<?').bind(iso(started)),
      this.db.prepare(`UPDATE subscribers SET confirm_expires=? WHERE status='pending' AND confirm_expires IS NULL`)
        .bind(iso(addMs(started, s.confirm_expiry_hours * 3600000))),
      this.db.prepare(`DELETE FROM subscribers WHERE status='pending' AND confirm_expires<?`)
        .bind(iso(addMs(started, -7 * 86400000))),
    ]);
    if (fridayEnabled && fridayManifest) run.friday = await this.fridayAssembly(fridayManifest);
    await this.completionSweep();
    const blocker = sendBlocker(s, mode);
    if (mode === 'test') { run.gate_reason = 'test'; run.previews = await this.testPreviews(s); }
    else if (paused) run.gate_reason = 'paused';
    else if (blocker) run.gate_reason = `blocker:${blocker}`;
    else if (isQuiet(started, s.quiet_start, s.quiet_end)) run.gate_reason = 'quiet';
    else {
      const remaining = s.daily_cap - await this.sentTodayCount(started);
      const batch = Math.min(s.batch_size, remaining);
      if (batch <= 0) run.gate_reason = 'cap';
      else {
        const leaseToken = randHex(16);
        const staleBefore = iso(addMs(started, -staleDays * 86400000));
        const leased = (await this.db.prepare(`UPDATE queue SET lease_token=?, lease_expires_at=?, updated_at=?
          WHERE id IN (SELECT q.id FROM queue q JOIN candidates c ON c.id=q.candidate_id
            WHERE q.status='pending' AND c.status IN ('queued','sending')
              AND (q.scheduled_for IS NULL OR (q.scheduled_for<=? AND q.scheduled_for>=?))
              AND (q.lease_expires_at IS NULL OR q.lease_expires_at<?)
            ORDER BY q.id LIMIT ?) AND status='pending'
          RETURNING id, candidate_id, subscriber_id`)
          .bind(leaseToken, iso(addMs(started, 600000)), iso(started), iso(started), staleBefore, iso(started), batch).all()).results;
        run.leased = leased.length;
        for (const row of leased) {
          await this.db.prepare("UPDATE candidates SET status='sending', updated_at=? WHERE id=? AND status='queued'")
            .bind(iso(started), row.candidate_id).run();
          try {
            await enqueue({ queue_id: row.id, candidate_id: row.candidate_id,
              subscriber_id: row.subscriber_id, dispatch_epoch: epoch }); // ids only, no PII
            await this.db.prepare('UPDATE queue SET dispatched_at=? WHERE id=? AND lease_token=?')
              .bind(iso(started), row.id, leaseToken).run();
            run.enqueued++;
          } catch { // release lease; row stays pending for next run
            await this.db.prepare('UPDATE queue SET lease_token=NULL, lease_expires_at=NULL WHERE id=? AND lease_token=?')
              .bind(row.id, leaseToken).run();
          }
        }
      }
    }
    await this.db.prepare(`INSERT INTO dispatch_runs (started_at,finished_at,mode,epoch,leased,enqueued,gate_reason,detail_json)
      VALUES (?,?,?,?,?,?,?,?)`).bind(iso(started), iso(this.now()), mode, epoch, run.leased, run.enqueued,
      run.gate_reason, JSON.stringify({ previews: run.previews ?? 0 })).run();
    return run;
  }
  async testPreviews(s) {
    // TEST: one [TEST] preview per due queued candidate to admin; queue and
    // ledger untouched, so flipping LIVE later sends the real thing once.
    const due = (await this.db.prepare(`SELECT * FROM candidates WHERE status='queued'
      AND test_sent_at IS NULL AND test_preview_attempts<3
      AND (scheduled_for IS NULL OR scheduled_for<=?) ORDER BY id LIMIT 5`).bind(iso(this.now())).all()).results;
    let sent = 0;
    for (const cand of due) {
      const payload = parseJson(cand.payload, {});
      const rendered = renderCandidate(cand, payload, { first_name: 'Admin', postal_address: s.postal_address,
        unsubscribe_url: `${this.siteBase}/api/newsletter/unsubscribe?token=test`,
        preferences_url: `${this.siteBase}/api/newsletter/preferences?token=test` });
      try {
        await this.transport.send({ to: s.admin_email ?? s.from_email, from: s.from_email, fromName: s.from_name,
          replyTo: s.reply_to, subject: `[TEST] ${rendered.subject}`, html: rendered.html, text: rendered.text,
          headers: {}, tags: { type: 'test_preview', candidate_id: cand.id } });
        await this.db.prepare('UPDATE candidates SET test_sent_at=?, test_preview_error=NULL WHERE id=?')
          .bind(iso(this.now()), cand.id).run();
        sent++;
      } catch (e) {
        await this.db.prepare(`UPDATE candidates SET test_preview_attempts=test_preview_attempts+1,
          test_preview_error=? WHERE id=?`).bind(String(e.message).slice(0, 255), cand.id).run();
      }
    }
    return sent;
  }
  async fridayAssembly(manifestItems) {
    const now = this.now(), p = istParts(now);
    if (p.dow !== 5 || p.h < 7) return { assembled: false, reason: 'not_friday' };
    const fridayOnly = (await this.db.prepare(
      "SELECT * FROM candidates WHERE type='article' AND status='friday_only' ORDER BY id").all()).results;
    // Loop18: manifest 'abcde' (string spread) or title-less items built a
    // Weekly candidate whose body was '- undefined' x5 — placeholderScan
    // cannot catch that, so it could be approved and sent. Invalid
    // manifest assembles nothing and expires nothing.
    if (manifestItems != null && (!Array.isArray(manifestItems) || manifestItems.some((i) =>
        !i || typeof i !== 'object' || Array.isArray(i) ||
        typeof i.title !== 'string' || !i.title.trim() || i.title.length > 255 ||
        /[\r\n\u0000-\u001f\u007f]/.test(i.title) ||
        (i.item_key != null && (typeof i.item_key !== 'string' || !i.item_key.trim() || i.item_key.length > 190)))))
      return { assembled: false, reason: 'invalid_manifest' };
    const items = [...fridayOnly.map((c) => ({ item_key: c.item_key, title: c.title })),
      ...(manifestItems ?? [])];
    if (items.length < 5) return { assembled: false, reason: 'below_minimum', items: items.length };
    const itemKey = `weekly-${istDateKey(now)}`;
    const { candidate, created } = await this.createCandidate({ type: 'weekly', itemKey,
      title: `Weekly ${istDateKey(now)}`, subject: 'DataEngineer Hub Weekly',
      payload: { _items: items, body_text: items.map((i) => `- ${i.title}`).join('\n') },
      source: 'friday_assembly', actor: 'cron' });
    if (created) { // issue number increments only on actual insert; rejected burns it
      const { raw } = await this.settings();
      const s = raw.dehub_nl2_settings ?? {};
      s.issue_number = (parseInt(s.issue_number, 10) || 0) + 1;
      await this.db.prepare(`INSERT INTO settings (key,value_json,updated_at) VALUES ('dehub_nl2_settings',?,?)
        ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at`)
        .bind(JSON.stringify(s), iso(now)).run();
      for (const c of fridayOnly) await this.transition(c.id, 'friday_only', 'expired');
    }
    return { assembled: created, candidate_id: candidate.id };
  }
  async completionSweep() {
    const rows = (await this.db.prepare(`SELECT c.id, c.status FROM candidates c
      WHERE c.status IN ('queued','sending')
        AND NOT EXISTS (SELECT 1 FROM queue q WHERE q.candidate_id=c.id AND q.status='pending')`).all()).results;
    for (const c of rows) {
      const counts = (await this.db.prepare(
        'SELECT status, COUNT(*) n FROM queue WHERE candidate_id=? GROUP BY status').bind(c.id).all()).results;
      if (c.status === 'queued') await this.transition(c.id, 'queued', 'sending');
      const done = await this.transition(c.id, 'sending', 'sent', { sent_at: iso(this.now()) });
      if (done) await this.audit('cron', 'candidate.sent', 'candidate', c.id,
        { counts: Object.fromEntries(counts.map((r) => [r.status, r.n])) });
    }
    return rows.length;
  }

  // ---- queue consumer: the ONLY marketing sender ----
  async consume(msg) {
    const now = this.now();
    const q = await this.db.prepare('SELECT * FROM queue WHERE id=?').bind(msg?.queue_id).first();
    if (!q) return { outcome: 'poison_ack' };
    if (q.status !== 'pending') return { outcome: 'already_finalised', status: q.status }; // duplicate delivery no-op
    const cand = await this.db.prepare('SELECT * FROM candidates WHERE id=?').bind(q.candidate_id).first();
    const sub = await this.db.prepare('SELECT * FROM subscribers WHERE id=?').bind(q.subscriber_id).first();
    const { s, mode, paused, epoch } = await this.settings();
    const release = async (reschedule = null) => {
      await this.db.prepare(`UPDATE queue SET lease_token=NULL, lease_expires_at=NULL,
        scheduled_for=COALESCE(?,scheduled_for), updated_at=? WHERE id=? AND status='pending'`)
        .bind(reschedule, iso(now), q.id).run();
    };
    if (msg.dispatch_epoch !== epoch || mode !== 'live' || paused || sendBlocker(s, mode)) {
      await release(); return { outcome: 'held_gate' }; // stale instruction never sends
    }
    if (isQuiet(now, s.quiet_start, s.quiet_end)) {
      await release(iso(nextAllowed(now, s.quiet_start, s.quiet_end))); return { outcome: 'held_quiet' };
    }
    if (!cand || !['queued', 'sending'].includes(cand.status)) {
      await this.db.prepare(`UPDATE queue SET status='skipped', last_error=?, lease_token=NULL, lease_expires_at=NULL, updated_at=? WHERE id=?`)
        .bind(`candidate_${cand?.status ?? 'missing'}`, iso(now), q.id).run();
      return { outcome: 'skipped_candidate' };
    }
    const sup = sub ? await this.suppressionOf(sub.email_hash) : null;
    const dayStart = iso(istDayStart(now)), weekStart = iso(istWeekStart(now));
    const caps = await this.db.prepare(`SELECT
      SUM(CASE WHEN sent_at>=? THEN 1 ELSE 0 END) today,
      SUM(CASE WHEN sent_at>=? THEN 1 ELSE 0 END) week
      FROM send_ledger WHERE subscriber_id=? AND status='sent' AND type IN ('weekly','article')`)
      .bind(dayStart, weekStart, q.subscriber_id).first();
    const reason = eligibility(sub, cand, { suppressed: !!sup, withCaps: true,
      sentToday: caps.today ?? 0, sentWeek: caps.week ?? 0 });
    if (reason === 'cap_day' || reason === 'cap_week') {
      await release(iso(nextDay0800Ist(now))); return { outcome: 'held_cap', reason };
    }
    if (reason) {
      await this.db.prepare(`UPDATE queue SET status='skipped', last_error=?, lease_token=NULL, lease_expires_at=NULL, updated_at=? WHERE id=?`)
        .bind(reason, iso(now), q.id).run();
      await this.completionSweep();
      return { outcome: 'skipped', reason };
    }
    const claim = await this.claimLedger(sub.id, cand.item_key, cand.type, cand.id);
    if (!claim) {
      const existing = await this.db.prepare(
        'SELECT status FROM send_ledger WHERE subscriber_id=? AND item_key=? AND type=?')
        .bind(sub.id, cand.item_key, cand.type).first();
      if (existing?.status === 'sent') {
        await this.db.prepare(`UPDATE queue SET status='skipped', last_error='ledger_duplicate',
          lease_token=NULL, lease_expires_at=NULL, updated_at=? WHERE id=?`).bind(iso(now), q.id).run();
        await this.completionSweep();
        return { outcome: 'skipped', reason: 'ledger_duplicate' };
      }
      await release(iso(addMs(now, 15 * 60000))); // fresh claim held: wait, don't lose the send
      return { outcome: 'held_fresh_claim' };
    }
    // Re-check after the claim, immediately before send (loop5): a complaint/
    // unsubscribe/pause/epoch bump landing between eligibility and claim
    // must not mail. Suppression/status is skip-final; gate change releases.
    {
      const freshSub = await this.db.prepare('SELECT * FROM subscribers WHERE id=?').bind(sub.id).first();
      const freshSup = await this.suppressionOf(sub.email_hash);
      const gate = await this.settings();
      if (!freshSub || freshSub.status !== 'active' || freshSup || freshSub.suppressed_at) {
        const reason = freshSup || freshSub?.suppressed_at ? 'suppressed' : 'not_active';
        await this.markLedger(claim, 'failed', null, reason);
        await this.db.prepare(`UPDATE queue SET status='skipped', last_error=?, lease_token=NULL, lease_expires_at=NULL, updated_at=? WHERE id=?`)
          .bind(reason, iso(now), q.id).run();
        await this.completionSweep();
        return { outcome: 'skipped', reason };
      }
      if (msg.dispatch_epoch !== gate.epoch || gate.mode !== 'live' || gate.paused || sendBlocker(gate.s, gate.mode)) {
        await this.markLedger(claim, 'failed', null, 'gate_changed');
        await release(iso(addMs(now, 15 * 60000)));
        return { outcome: 'held_gate' };
      }
    }
    const payload = parseJson(cand.payload, {});
    // Footer token: plaintext is never stored; production build mints a
    // per-send signed token (view1.-style). Skeleton uses public_id scope.
    const vars = { first_name: sub.first_name ?? 'Reader', postal_address: s.postal_address,
      unsubscribe_url: `${this.siteBase}/api/newsletter/unsubscribe?u=${sub.public_id}`,
      preferences_url: `${this.siteBase}/api/newsletter/preferences?u=${sub.public_id}` };
    const rendered = renderCandidate(cand, payload, vars);
    const scan = placeholderScan(rendered.subject, rendered.html, rendered.text);
    if (scan) {
      await this.markLedger(claim, 'failed', null, scan);
      await this.db.prepare(`UPDATE queue SET status='failed', last_error=?, attempts=attempts+1,
        lease_token=NULL, lease_expires_at=NULL, updated_at=? WHERE id=?`).bind(scan.slice(0, 255), iso(now), q.id).run();
      await this.transition(cand.id, cand.status, 'blocked', { block_reason: scan.slice(0, 255) });
      return { outcome: 'render_blocked', reason: scan };
    }
    let providerId;
    try {
      const r = await this.transport.send({ to: sub.email, from: s.from_email, fromName: s.from_name,
        replyTo: s.reply_to, subject: rendered.subject, html: rendered.html, text: rendered.text,
        headers: { 'List-Unsubscribe': `<${vars.unsubscribe_url}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        tags: { candidate_id: cand.id, queue_id: q.id, type: cand.type },
        idempotencyKey: `nl2:${sub.id}:${cand.item_key}:${cand.type}` });
      providerId = r.providerId;
    } catch (e) {
      // Ambiguous send stays claimed (see sendWelcome); queue still finals
      // on permanent so nothing auto-retries into a duplicate.
      if (!e.ambiguous) await this.markLedger(claim, 'failed', null, String(e.message).slice(0, 255));
      const attempts = q.attempts + 1;
      if (e.permanent || attempts >= 3) {
        await this.db.prepare(`UPDATE queue SET status='failed', last_error=?, attempts=?,
          lease_token=NULL, lease_expires_at=NULL, updated_at=? WHERE id=?`)
          .bind(String(e.message).slice(0, 255), attempts, iso(now), q.id).run();
        await this.completionSweep();
        return { outcome: 'failed', reason: e.message };
      }
      await this.db.prepare(`UPDATE queue SET attempts=?, last_error=?, lease_token=NULL,
        lease_expires_at=NULL, scheduled_for=?, updated_at=? WHERE id=?`)
        .bind(attempts, String(e.message).slice(0, 255), iso(addMs(now, 15 * 60000)), iso(now), q.id).run();
      return { outcome: 'retry', reason: e.message };
    }
    // Finalise: ledger sent (fenced) + coalesced rows + queue sent, one batch.
    const stmts = [
      this.db.prepare(`UPDATE send_ledger SET status='sent', provider_message_id=?, sent_at=?, updated_at=?
        WHERE id=? AND claim_token=? AND status='claimed'`).bind(providerId, iso(now), iso(now), claim.id, claim.token),
      this.db.prepare(`UPDATE queue SET status='sent', sent_at=?, attempts=attempts+1,
        lease_token=NULL, lease_expires_at=NULL, updated_at=? WHERE id=?`).bind(iso(now), iso(now), q.id),
    ];
    for (const item of payload._also_items ?? []) {
      stmts.push(this.db.prepare(`INSERT INTO send_ledger
        (subscriber_id,item_key,type,candidate_id,status,claimed_at,attempts,sent_at,created_at,updated_at)
        VALUES (?,?, 'article', ?, 'sent', ?, 1, ?, ?, ?)
        ON CONFLICT(subscriber_id,item_key,type) DO NOTHING`)
        .bind(sub.id, item.item_key, cand.id, iso(now), iso(now), iso(now), iso(now)));
    }
    await this.db.batch(stmts);
    await this.completionSweep();
    return { outcome: 'sent', providerId };
  }

  // ---- SES events (post-verification logic; SNS signature check in sns.js, wired in worker.js) ----
  async sesEvent({ snsMessageId, sesMessageId, eventType, email, bounceType = null, bounceSubtype = null, payloadHash }) {
    // Loop17: whitespace-only recipient would now throw in suppress()
    // after the ses_events insert — SNS poison retry. Treat as no email.
    // Oversize/non-email recipient: record the event, suppress nobody.
    // Letting it reach suppressStatements threw a raw CHECK error inside
    // the batch on every SNS redelivery (poison retry, never acked).
    if (typeof email !== 'string' || !email.trim() || normEmail(email).length > 190
        || !isEmail(normEmail(email))) email = null;
    // Loop18: lowercase 'complaint'/'permanent' recorded but never
    // suppressed (fail open if provider casing ever shifts; parser
    // uppercases eventType but passes bounceType verbatim), and object
    // sns/ses/hash fields threw bind errors = SNS poison retry with the
    // suppression never landing. Normalise, never throw on shape.
    eventType = typeof eventType === 'string' && eventType.trim()
      ? eventType.trim().toUpperCase() : 'UNKNOWN';
    bounceType = typeof bounceType === 'string'
      ? ({ permanent: 'Permanent', transient: 'Transient', undetermined: 'Undetermined' }[bounceType.trim().toLowerCase()] ?? bounceType.trim()) : null;
    if (typeof bounceSubtype !== 'string') bounceSubtype = null;
    if (typeof sesMessageId !== 'string' || !sesMessageId.trim()) sesMessageId = null;
    if (typeof payloadHash !== 'string' || !payloadHash.trim()) payloadHash = 'invalid';
    if (typeof snsMessageId !== 'string' || !snsMessageId.trim())
      snsMessageId = `invalid-${(await sha256Hex(`${eventType}:${email ?? ''}:${sesMessageId ?? ''}:${payloadHash}`)).slice(0, 32)}`;
    const now = iso(this.now());
    const hash = email ? await sha256Hex(normEmail(email)) : null;
    // D1-A: processed_at is the commit point, not the insert. A recorded-
    // but-unprocessed event (crash after insert) is (re)processed on SNS
    // redelivery; only a processed row is a true duplicate.
    await this.db.prepare(`INSERT OR IGNORE INTO ses_events
      (sns_message_id,ses_message_id,event_type,recipient_hash,bounce_type,bounce_subtype,payload_hash,received_at)
      VALUES (?,?,?,?,?,?,?,?)`)
      .bind(snsMessageId, sesMessageId ?? null, eventType, hash, bounceType, bounceSubtype, payloadHash, now).run();
    let row = await this.db.prepare('SELECT * FROM ses_events WHERE sns_message_id=?')
      .bind(snsMessageId).first();
    if (!row && sesMessageId && hash) {
      // INSERT OR IGNORE was absorbed by ux_ses_events_dedupe
      // (ses_message_id,event_type,recipient_hash): the same SES event
      // arrived under a different SNS MessageId. Adopt the existing row
      // so an unprocessed event still (re)processes and a processed one
      // dedupes — previously row was null and this threw TypeError on
      // every redelivery (500 poison; suppression never landed if the
      // first copy was unprocessed).
      row = await this.db.prepare(`SELECT * FROM ses_events
        WHERE ses_message_id=? AND event_type=? AND recipient_hash=?`)
        .bind(sesMessageId, eventType, hash).first();
    }
    if (!row) throw err(500, 'ses_event_transient'); // never a bare TypeError
    if (row.processed_at) return { action: 'ignored_duplicate' };
    // Claim: one processor per MessageId; stale claim (>5 min, crashed
    // isolate) is reclaimable. Loser throws transient 500 so SNS retries
    // after the winner commits — never a false 200 duplicate.
    const claimToken = randHex(16), staleBefore = iso(addMs(this.now(), -5 * 60000));
    const claimed = await this.db.prepare(`UPDATE ses_events SET claimed_at=?, claim_token=?
      WHERE id=? AND processed_at IS NULL AND (claimed_at IS NULL OR claimed_at<?) RETURNING id`)
      .bind(now, claimToken, row.id, staleBefore).first();
    if (!claimed) {
      const again = await this.db.prepare('SELECT processed_at FROM ses_events WHERE id=?').bind(row.id).first();
      if (again?.processed_at) return { action: 'ignored_duplicate' };
      throw err(500, 'ses_event_transient');
    }
    // Side effects + processed_at stamp in ONE batch, stamp guarded by the
    // claim. Batch failure rolls everything back; claim is released so the
    // SNS retry reprocesses immediately (crash without release: stale path).
    let action = 'recorded'; const stmts = [];
    const claimGuard = { eventId: row.id, claimToken };
    try {
      if (eventType === 'COMPLAINT' && email) {
        stmts.push(...(await this.suppressStatements(email, 'complaint', { source: 'provider-webhook', actor: 'ses', claimGuard })).stmts);
        action = 'suppressed';
      } else if (eventType === 'BOUNCE' && bounceType === 'Permanent' && email) {
        stmts.push(...(await this.suppressStatements(email, 'hard_bounce', { source: 'provider-webhook', actor: 'ses', claimGuard })).stmts);
        action = 'suppressed';
      } else if (eventType === 'BOUNCE' && bounceType === 'Transient' && email) {
        // Only Transient soft-counts. Undetermined/unknown/missing bounce
        // types record only — previously they incremented toward the
        // limit and could suppress a mailable address on provider shape
        // drift. (Auto-pause still counts every BOUNCE row.)
        // Exactly-once increment: guarded on this event still unprocessed
        // under our claim, in the same batch as the stamp.
        stmts.push(this.db.prepare(`UPDATE subscribers SET soft_bounce_count=soft_bounce_count+1,
          last_soft_bounce_at=? WHERE email_hash=? AND EXISTS
          (SELECT 1 FROM ses_events WHERE id=? AND processed_at IS NULL AND claim_token=?)`)
          .bind(now, hash, row.id, claimToken));
        const sub = await this.db.prepare('SELECT soft_bounce_count FROM subscribers WHERE email_hash=?').bind(hash).first();
        action = 'soft_counted';
        if (sub && sub.soft_bounce_count + 1 >= this.softBounceLimit) {
          stmts.push(...(await this.suppressStatements(email, 'hard_bounce',
            { source: 'provider-webhook', actor: 'ses', detail: 'soft_bounce_limit', claimGuard })).stmts);
          action = 'suppressed';
        }
      } else if (eventType === 'DELIVERY') {
        const guardSql = 'EXISTS (SELECT 1 FROM ses_events WHERE id=? AND processed_at IS NULL AND claim_token=?)';
        if (hash) stmts.push(this.db.prepare(
          `UPDATE subscribers SET soft_bounce_count=0 WHERE email_hash=? AND ${guardSql}`)
          .bind(hash, row.id, claimToken));
        if (sesMessageId) stmts.push(this.db.prepare(`UPDATE send_ledger SET status='sent',
          sent_at=COALESCE(sent_at,?), updated_at=? WHERE provider_message_id=? AND status='claimed' AND ${guardSql}`)
          .bind(now, now, sesMessageId, row.id, claimToken));
        action = 'delivered';
      } else if (eventType === 'REJECT') action = 'rejected';
      stmts.push(this.db.prepare(`UPDATE ses_events SET processed_at=?, action=?, claimed_at=NULL, claim_token=NULL
        WHERE id=? AND processed_at IS NULL AND claim_token=?`).bind(now, action, row.id, claimToken));
      const results = await this.db.batch(stmts);
      const stamp = results?.[results.length - 1];
      if (stamp?.meta && stamp.meta.changes === 0)
        // Claim was reclaimed before the batch: guarded statements landed
        // nothing. Throw transient so SNS redelivers to the claim owner
        // instead of acking 200 with processed_at still null.
        throw err(500, 'ses_event_transient');
    } catch (e) {
      await this.db.prepare('UPDATE ses_events SET claimed_at=NULL, claim_token=NULL WHERE id=? AND claim_token=? AND processed_at IS NULL')
        .bind(row.id, claimToken).run().catch(() => {});
      throw e; // worker maps to 500 → SNS retries; nothing half-landed
    }
    // Idempotent settings upsert; healed by next suppressed event/cron if it
    // fails — must not turn a committed suppression into an SNS retry loop.
    if (action === 'suppressed') await this.autoPauseCheck().catch(() => {});
    return { action };
  }
  async autoPauseCheck() {
    const since = iso(addMs(this.now(), -86400000));
    const sent = (await this.db.prepare(
      "SELECT COUNT(*) n FROM send_ledger WHERE status='sent' AND type<>'seed_test' AND sent_at>=?").bind(since).first()).n;
    if (sent < 50) return { paused: false, sent }; // 1-in-4 must not halt the first Weekly
    const bad = async (type) => (await this.db.prepare(`SELECT COUNT(DISTINCT recipient_hash) n FROM ses_events
      WHERE event_type=? AND received_at>=?`).bind(type, since).first()).n;
    const bounces = await bad('BOUNCE'), complaints = await bad('COMPLAINT');
    const reason = bounces / sent > 0.05 ? 'auto_pause_bounce'
      : complaints / sent > 0.003 ? 'auto_pause_complaint' : null;
    if (!reason) return { paused: false, sent, bounces, complaints };
    await this.db.prepare(`INSERT INTO settings (key,value_json,updated_at) VALUES ('dispatch_paused',?,?)
      ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at`)
      .bind(JSON.stringify({ paused: true, reason, actor: 'auto' }), iso(this.now())).run();
    await this.audit('system', 'dispatch.auto_pause', 'settings', 'dispatch_paused', { reason, sent, bounces, complaints });
    return { paused: true, reason, sent, bounces, complaints };
  }
  async status() {
    const { s, mode, paused, epoch } = await this.settings();
    const count = async (sql, ...b) => (await this.db.prepare(sql).bind(...b).first()).n;
    return { mode, paused, epoch, send_blocker: sendBlocker(s, mode),
      sent_today: await this.sentTodayCount(this.now()), daily_cap: s.daily_cap,
      subscribers_active: await count("SELECT COUNT(*) n FROM subscribers WHERE status='active'"),
      queue_pending: await count("SELECT COUNT(*) n FROM queue WHERE status='pending'"),
      candidates_pending_approval: await count("SELECT COUNT(*) n FROM candidates WHERE status='pending_approval'"),
      suppressions: await count('SELECT COUNT(*) n FROM suppressions') };
  }
}
