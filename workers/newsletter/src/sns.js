// SNS signature verification + SES event parsing (Workers + Node, WebCrypto).
// Built + unit-tested offline 30 Dec 2026 with signed synthetic fixtures;
// SES production is approved (ap-south-1); a real SNS topic wiring +
// simulator bounce/complaint proof is still owed before any LIVE flip.
//
// Trust model (AWS-prescribed): the signing cert is fetched over TLS from a
// URL whose host must be sns.<topic-region>.amazonaws.com(.cn) and whose
// path ends .pem; TopicArn must exactly match the configured allowlist.
// Anything malformed fails closed — an unverified message never reaches
// suppression logic, and a subscription is never confirmed pre-verification.
export class SnsVerificationError extends Error {
  constructor(code) { super(code); this.code = code; this.permanent = true; }
}
const fail = (code) => { throw new SnsVerificationError(code); };

const CANONICAL_FIELDS = {
  Notification: ['Message', 'MessageId', 'Subject', 'Timestamp', 'TopicArn', 'Type'],
  SubscriptionConfirmation: ['Message', 'MessageId', 'SubscribeURL', 'Timestamp', 'Token', 'TopicArn', 'Type'],
  UnsubscribeConfirmation: ['Message', 'MessageId', 'SubscribeURL', 'Timestamp', 'Token', 'TopicArn', 'Type'],
};
export function snsCanonicalString(msg) {
  const fields = CANONICAL_FIELDS[msg?.Type];
  if (!fields) fail('sns_unknown_type');
  let out = '';
  for (const f of fields) {
    if (f === 'Subject' && (msg.Subject === undefined || msg.Subject === null)) continue;
    if (typeof msg[f] !== 'string' || msg[f] === '') fail('sns_missing_field');
    out += `${f}\n${msg[f]}\n`;
  }
  return out;
}
const topicRegion = (arn) => /^arn:aws(?:-cn)?:sns:([a-z0-9-]+):\d{12}:[A-Za-z0-9_-]+$/.exec(arn ?? '')?.[1] ?? null;

export function assertSnsUrl(raw, region, { pem = false } = {}) {
  let u; try { u = new URL(raw); } catch { fail('sns_bad_url'); }
  const hosts = [`sns.${region}.amazonaws.com`, `sns.${region}.amazonaws.com.cn`];
  if (u.protocol !== 'https:' || !hosts.includes(u.hostname) || u.username || u.password
      || (pem && !u.pathname.endsWith('.pem'))) fail('sns_bad_url');
  return u;
}

// --- minimal DER walk: extract subjectPublicKeyInfo + validity from a cert ---
function derParse(buf, start = 0, end = buf.length) {
  const nodes = []; let p = start;
  while (p < end) {
    const rawStart = p; const tag = buf[p++];
    if (p >= end) fail('sns_bad_cert');
    let len = buf[p++];
    if (len & 0x80) {
      const n = len & 0x7f; if (n === 0 || n > 4 || p + n > end) fail('sns_bad_cert');
      len = 0; for (let i = 0; i < n; i++) len = len * 256 + buf[p++];
    }
    if (p + len > end) fail('sns_bad_cert');
    nodes.push({ tag, rawStart, start: p, end: p + len });
    p += len;
  }
  if (p !== end) fail('sns_bad_cert');
  return nodes;
}
function parseCertTime(buf, node) {
  const s = new TextDecoder().decode(buf.subarray(node.start, node.end));
  const m = node.tag === 0x17 // UTCTime YYMMDDHHMMSSZ
    ? /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(s)
    : /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(s); // GeneralizedTime
  if (!m) fail('sns_bad_cert');
  const year = node.tag === 0x17 ? (Number(m[1]) < 50 ? 2000 : 1900) + Number(m[1]) : Number(m[1]);
  return Date.UTC(year, Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6]));
}
export function certSpkiAndValidity(pem) {
  const b64 = String(pem).replace(/-----BEGIN CERTIFICATE-----/, '')
    .replace(/-----END CERTIFICATE-----/, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/=]+$/.test(b64)) fail('sns_bad_cert');
  let der; try { der = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); } catch { fail('sns_bad_cert'); }
  const [cert] = derParse(der);
  if (!cert || cert.tag !== 0x30 || cert.end !== der.length) fail('sns_bad_cert');
  const [tbs] = derParse(der, cert.start, cert.end);
  if (!tbs || tbs.tag !== 0x30) fail('sns_bad_cert');
  const parts = derParse(der, tbs.start, tbs.end);
  const i = parts[0]?.tag === 0xa0 ? 1 : 0; // optional [0] version
  // serial, signature, issuer, validity, subject, subjectPublicKeyInfo
  const validity = parts[i + 3], spki = parts[i + 5];
  if (!validity || validity.tag !== 0x30 || !spki || spki.tag !== 0x30) fail('sns_bad_cert');
  const [notBefore, notAfter] = derParse(der, validity.start, validity.end);
  if (!notBefore || !notAfter) fail('sns_bad_cert');
  return { spki: der.subarray(spki.rawStart, spki.end),
    notBefore: parseCertTime(der, notBefore), notAfter: parseCertTime(der, notAfter) };
}

// Cert cache: module-level, per-isolate. Keyed by validated URL only.
const certCache = new Map();
export async function verifySnsMessage(msg, { topicArn, fetchCert, now = () => new Date(),
    cache = certCache, cacheTtlMs = 3600000 } = {}) {
  if (!topicArn) fail('sns_verification_not_configured');
  if (!msg || typeof msg !== 'object') fail('sns_bad_message');
  if (msg.TopicArn !== topicArn) fail('sns_topic_mismatch');
  const region = topicRegion(topicArn);
  if (!region) fail('sns_verification_not_configured');
  const version = String(msg.SignatureVersion ?? '');
  if (version !== '1' && version !== '2') fail('sns_bad_signature_version');
  if (typeof msg.Signature !== 'string' || !msg.Signature) fail('sns_missing_field');
  const canonical = snsCanonicalString(msg); // also validates Type + fields
  const certUrl = assertSnsUrl(msg.SigningCertURL, region, { pem: true }).toString();

  const nowMs = now().getTime();
  let entry = cache.get(certUrl);
  if (!entry || entry.expiresAt <= nowMs) {
    const get = fetchCert ?? (async (url) => {
      const r = await fetch(url); if (!r.ok) fail('sns_cert_fetch_failed'); return r.text();
    });
    let pem; try { pem = await get(certUrl); } catch (e) {
      if (e instanceof SnsVerificationError) throw e; fail('sns_cert_fetch_failed');
    }
    if (typeof pem !== 'string' || pem.length > 65536) fail('sns_bad_cert');
    entry = { ...certSpkiAndValidity(pem), expiresAt: nowMs + cacheTtlMs };
    cache.set(certUrl, entry);
  }
  if (nowMs < entry.notBefore || nowMs > entry.notAfter) fail('sns_cert_expired');
  const hash = version === '1' ? 'SHA-1' : 'SHA-256'; // v1 = RSA-SHA1, v2 = RSA-SHA256
  let key, signature;
  try {
    key = await crypto.subtle.importKey('spki', entry.spki,
      { name: 'RSASSA-PKCS1-v1_5', hash }, false, ['verify']);
    signature = Uint8Array.from(atob(msg.Signature), (c) => c.charCodeAt(0));
  } catch { fail('sns_bad_signature'); }
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature,
    new TextEncoder().encode(canonical));
  if (!ok) fail('sns_signature_invalid');
  // No timestamp-freshness check by design: SNS retries for hours, a genuine
  // replay is idempotent downstream (ses_events PK), and forging still needs
  // Amazon's key. Freshness would only drop legitimate delayed events.
  return { ok: true, type: msg.Type, topicArn, messageId: msg.MessageId };
}

// Confirm ONLY a verified SubscriptionConfirmation. Caller must verify first;
// this re-validates the SubscribeURL host against the topic region anyway.
export async function confirmSnsSubscription(msg, { fetch: fetchFn } = {}) {
  if (msg?.Type !== 'SubscriptionConfirmation') fail('sns_unknown_type');
  const url = assertSnsUrl(msg.SubscribeURL, topicRegion(msg.TopicArn) ?? '').toString();
  const res = await (fetchFn ?? ((...a) => fetch(...a)))(url, { method: 'GET' });
  if (!res.ok) fail('sns_confirm_failed');
  return { ok: true, status: res.status };
}

// SES config-set event (Message JSON) -> per-recipient rows for nl.sesEvent().
// eventType: Bounce|Complaint|Delivery|Reject|Open|Click|... (config set) or
// notificationType (identity feedback). Unknown types record, never suppress.
export function parseSesSnsEvent(msg) {
  let ev; try { ev = JSON.parse(msg.Message); } catch { return null; }
  if (!ev || typeof ev !== 'object') return null;
  const rawType = String(ev.eventType ?? ev.notificationType ?? '').toUpperCase();
  const eventType = { BOUNCE: 'BOUNCE', COMPLAINT: 'COMPLAINT', DELIVERY: 'DELIVERY',
    REJECT: 'REJECT' }[rawType] ?? (rawType || 'UNKNOWN');
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const arr = (v) => (Array.isArray(v) ? v : []); // shape drift -> record, suppress nobody
  const mail = obj(ev.mail);
  const sesMessageId = typeof mail.messageId === 'string' && mail.messageId ? mail.messageId : null;
  let recipients = [], bounceType = null, bounceSubtype = null;
  if (eventType === 'BOUNCE') {
    const bounce = obj(ev.bounce);
    bounceType = typeof bounce.bounceType === 'string' ? bounce.bounceType : null;
    bounceSubtype = typeof bounce.bounceSubType === 'string' ? bounce.bounceSubType : null;
    recipients = arr(bounce.bouncedRecipients).map((r) => obj(r).emailAddress);
  } else if (eventType === 'COMPLAINT') {
    recipients = arr(obj(ev.complaint).complainedRecipients).map((r) => obj(r).emailAddress);
  } else if (eventType === 'DELIVERY') {
    recipients = Array.isArray(obj(ev.delivery).recipients)
      ? obj(ev.delivery).recipients : arr(mail.destination);
  } else {
    recipients = arr(mail.destination);
  }
  // Case-insensitive dedupe: A@x and a@x are one suppression identity
  // (worker normEmail lowercases); duplicates would split snsMessageId
  // suffixes and rely on the ses_events UNIQUE to absorb the second row.
  recipients = [...new Map(recipients
    .filter((r) => typeof r === 'string' && r.trim().length <= 190
      && /^[^\s@\u0000-\u001f\u007f]+@[^\s@\u0000-\u001f\u007f]+\.[^\s@\u0000-\u001f\u007f]+$/.test(r.trim()))
    .map((r) => [r.trim().toLowerCase(), r.trim().toLowerCase()])).values()];
  if (!recipients.length) recipients = [null]; // record the event, suppress nobody
  return recipients.map((email, i) => ({
    // Unique per recipient, stable across SNS redelivery of the same message.
    snsMessageId: recipients.length > 1 ? `${msg.MessageId}#${i}` : msg.MessageId,
    sesMessageId, eventType, email, bounceType, bounceSubtype,
  }));
}
