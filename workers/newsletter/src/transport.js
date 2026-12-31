// Transport interface: send(msg) -> { providerId }.
// msg: { to, from, fromName, replyTo, subject, html, text, headers, tags, idempotencyKey }
// Exactly one real implementation at launch: SES. No silent failover.
export class FakeTransport {
  constructor() { this.sent = []; this.failures = []; }
  failNext(err) { this.failures.push(err); }
  async send(msg) {
    if (this.failures.length) throw this.failures.shift();
    this.sent.push(msg);
    return { providerId: `fake-${this.sent.length}` };
  }
}
export const transientError = (m = 'ses_throttle') => Object.assign(new Error(m), { permanent: false });
export const permanentError = (m = 'ses_rejected') => Object.assign(new Error(m), { permanent: true });

// ---- SES adapter (SESv2 SendEmail, SigV4, WebCrypto only: Workers + Node) ----
// Built + unit-tested offline 30 Dec 2026 with an injected fetch. SES
// production access is approved in ap-south-1 with DKIM + custom MAIL
// FROM (bounce) DNS done and a seed delivered to inbox (31 Dec 2026);
// this Worker path itself is still inert shadow: no credentials here,
// no deploy, no send from this code until the owner flip.
// Config (env / wrangler secrets, never in D1 or this repo):
//   SES_ACCESS_KEY_ID / SES_SECRET_ACCESS_KEY  (scoped ses:SendEmail only)
//   SES_SESSION_TOKEN      optional, for temporary credentials
//   SES_REGION             optional, must be ap-south-1 (spec: region-locked)
//   SES_CONFIGURATION_SET  optional, default dehub-newsletter-prod
// Fail-closed: missing credentials / wrong region / malformed message throw
// permanent errors BEFORE any network call, so no path silently "sends".
export const SES_REGION = 'ap-south-1';
export const SES_CONFIGURATION_SET = 'dehub-newsletter-prod';

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256Hex = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key,
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(data));
}
const noCtl = (v) => typeof v === 'string' && v.length > 0 && !/[\r\n]/.test(v);
const isEmailish = (v) => noCtl(v) && /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(v.trim());

// Display name: plain if safe ASCII, RFC 2047 encoded-word otherwise.
function fromAddress(from, fromName) {
  if (!fromName) return from;
  if (/^[\x20-\x7e]+$/.test(fromName) && !/["<>@,;:\\[\].]/.test(fromName)) return `${fromName} <${from}>`;
  const b64 = btoa(String.fromCharCode(...enc.encode(fromName)));
  return `=?UTF-8?B?${b64}?= <${from}>`;
}
// SES message tags: [A-Za-z0-9_-]{1,256} name and value. Sanitise, never drop
// silently into an API error; values that carry meaning survive as-is.
const tagPart = (v) => String(v).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 256);
const RESERVED_HEADERS = new Set(['from', 'to', 'cc', 'bcc', 'subject', 'reply-to',
  'content-type', 'mime-version', 'date', 'message-id', 'dkim-signature',
  'return-path', 'authentication-results']);

export async function sesSendEmailPayload(msg, { configurationSet = SES_CONFIGURATION_SET } = {}) {
  if (!isEmailish(msg?.to) || !isEmailish(msg?.from) || !noCtl(msg?.subject)
      || (msg.replyTo && !isEmailish(msg.replyTo))
      || (msg.fromName && !noCtl(msg.fromName))
      || (!msg.html && !msg.text)
      || (msg.html != null && typeof msg.html !== 'string')
      || (msg.text != null && typeof msg.text !== 'string'))
    throw permanentError('ses_invalid_message');
  const headers = [], seenHeaders = new Set();
  for (const [name, value] of Object.entries(msg.headers ?? {})) {
    // Duplicate header names (any case, e.g. two List-Unsubscribe) are
    // ambiguous to SES/mail clients — fail closed, never send both.
    if (!/^[A-Za-z0-9-]+$/.test(name) || RESERVED_HEADERS.has(name.toLowerCase())
        || typeof value !== 'string' || !noCtl(value) || seenHeaders.has(name.toLowerCase()))
      throw permanentError('ses_invalid_message');
    seenHeaders.add(name.toLowerCase());
    headers.push({ Name: name, Value: value });
  }
  const tags = Object.entries(msg.tags ?? {})
    .filter(([, v]) => v !== null && v !== undefined && String(v) !== '')
    .map(([k, v]) => ({ Name: tagPart(k), Value: tagPart(v) }));
  // SES has no idempotency key; a hashed tag keeps the ledger key traceable
  // in SES event payloads without leaking the raw key. Duplicate-send
  // protection stays with the ledger claim fence, not the provider.
  if (msg.idempotencyKey)
    tags.push({ Name: 'idempotency_key', Value: (await sha256Hex(msg.idempotencyKey)).slice(0, 64) });
  // Duplicate tag names after sanitisation (incl. a caller-supplied
  // idempotency_key) would make SES event attribution ambiguous.
  if (new Set(tags.map((t) => t.Name)).size !== tags.length)
    throw permanentError('ses_invalid_message');
  const body = {};
  if (msg.text) body.Text = { Data: msg.text, Charset: 'UTF-8' };
  if (msg.html) body.Html = { Data: msg.html, Charset: 'UTF-8' };
  return {
    FromEmailAddress: fromAddress(msg.from.trim(), msg.fromName?.trim()),
    Destination: { ToAddresses: [msg.to.trim()] },
    ...(msg.replyTo ? { ReplyToAddresses: [msg.replyTo.trim()] } : {}),
    ConfigurationSetName: configurationSet,
    ...(tags.length ? { EmailTags: tags } : {}),
    Content: { Simple: {
      Subject: { Data: msg.subject, Charset: 'UTF-8' },
      Body: body,
      ...(headers.length ? { Headers: headers } : {}),
    } },
  };
}

export async function sigV4Headers({ method = 'POST', url, body, accessKeyId, secretAccessKey,
    sessionToken = null, region = SES_REGION, service = 'ses', now = new Date() }) {
  const u = new URL(url);
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const headers = { host: u.host, 'x-amz-date': amzDate };
  if (sessionToken) headers['x-amz-security-token'] = sessionToken;
  const signed = Object.keys(headers).sort();
  const canonicalHeaders = signed.map((h) => `${h}:${headers[h].trim()}\n`).join('');
  const canonicalRequest = [method, u.pathname, u.searchParams.toString(),
    canonicalHeaders, signed.join(';'), await sha256Hex(body)].join('\n');
  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope,
    await sha256Hex(canonicalRequest)].join('\n');
  let key = await hmac(`AWS4${secretAccessKey}`, dateStamp);
  for (const part of [region, service, 'aws4_request']) key = await hmac(key, part);
  const signature = hex(await hmac(key, stringToSign));
  return {
    'content-type': 'application/json',
    'x-amz-date': amzDate,
    ...(sessionToken ? { 'x-amz-security-token': sessionToken } : {}),
    authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, `
      + `SignedHeaders=${signed.join(';')}, Signature=${signature}`,
  };
}

const TRANSIENT_TYPES = /throttl|too.?many|rate|serviceunavailable|internal|timeout/i;
export class SesTransport {
  // opts: { fetch, now, timeoutMs } — injected in offline tests; the worker
  // passes env only and the global fetch is used. No fetch happens at all
  // until send() is called with complete config.
  constructor(env = {}, opts = {}) {
    this.env = env; this.fetch = opts.fetch ?? ((...a) => fetch(...a));
    this.now = opts.now ?? (() => new Date()); this.timeoutMs = opts.timeoutMs ?? 10000;
  }
  config() {
    const { SES_ACCESS_KEY_ID: accessKeyId, SES_SECRET_ACCESS_KEY: secretAccessKey,
      SES_SESSION_TOKEN: sessionToken, SES_REGION: region = SES_REGION,
      SES_CONFIGURATION_SET: configurationSet = SES_CONFIGURATION_SET } = this.env ?? {};
    if (!accessKeyId || !secretAccessKey) throw permanentError('ses_transport_not_configured');
    if (region !== SES_REGION) throw permanentError('ses_region_not_allowed'); // spec: ap-south-1 only
    if (!configurationSet) throw permanentError('ses_transport_not_configured');
    return { accessKeyId, secretAccessKey, sessionToken: sessionToken || null, region, configurationSet };
  }
  async send(msg) {
    const cfg = this.config();
    const payload = await sesSendEmailPayload(msg, cfg);
    const body = JSON.stringify(payload);
    const url = `https://email.${cfg.region}.amazonaws.com/v2/email/outbound-emails`;
    const headers = await sigV4Headers({ url, body, ...cfg, now: this.now() });
    let res;
    try {
      res = await this.fetch(url, { method: 'POST', headers, body,
        ...(typeof AbortSignal !== 'undefined' && AbortSignal.timeout
          ? { signal: AbortSignal.timeout(this.timeoutMs) } : {}) });
    } catch { throw transientError('ses_network_error'); } // no detail: may embed URL/creds
    const text = await res.text().catch(() => '');
    let data = {}; try { data = JSON.parse(text); } catch { /* handled below */ }
    if (res.ok) {
      if (data.MessageId) return { providerId: data.MessageId };
      // 2xx without an id is ambiguous (may have sent): fail permanent so the
      // queue never retries into a duplicate; operator reconciles via SES.
      throw Object.assign(permanentError('ses_response_missing_message_id'), { ambiguous: true });
    }
    const type = String(data.__type ?? data.code ?? '').split('#').pop().replace(/[^A-Za-z0-9_]/g, '');
    const code = `ses_${res.status}${type ? `_${type}` : ''}`;
    const transient = res.status === 429 || res.status >= 500 || TRANSIENT_TYPES.test(type);
    throw Object.assign(transient ? transientError(code) : permanentError(code),
      { status: res.status, sesType: type || null });
  }
}
