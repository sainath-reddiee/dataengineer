// Pure policy: eligibility, gate transitions, send blockers (P3-1 §2, P3-4 §3).
export const TOPICS = ['snowflake', 'dbt', 'airflow', 'sql', 'spark', 'kafka', 'aws'];
export const FREQUENCIES = ['weekly_only', 'every_article', 'both'];
export const STRONG_REASONS = ['complaint', 'hard_bounce', 'manual'];
export const TRANSITIONS = {
  draft: ['pending_approval', 'rejected'],
  pending_approval: ['approved', 'rejected', 'friday_only', 'blocked', 'expired'],
  blocked: ['pending_approval', 'rejected', 'expired'],
  approved: ['queued', 'coalesced', 'friday_only', 'rejected', 'blocked'],
  queued: ['sending', 'blocked'],
  sending: ['sent', 'blocked'],
  friday_only: ['expired'],
  coalesced: [], sent: [], rejected: [], expired: [],
};
// Owner-fixed sender identity (31 Dec 2026): every send path reads
// settings through clampSettings, so forcing it here makes the From
// display name identical for confirm/welcome/Weekly/article/admin mail,
// whatever a stale/imported settings row carries.
export const FROM_NAME = 'DataEngineer Hub';
export const FROM_EMAIL = 'sainath@dataengineerhub.blog';
export const normFrequency = (f) => FREQUENCIES.includes(f) ? f : 'weekly_only'; // fail closed
export const normTopics = (t) => [...new Set((Array.isArray(t) ? t : []).filter((x) => TOPICS.includes(x)))];
export const parseJson = (s, fallback) => { try { return s ? JSON.parse(s) : fallback; } catch { return fallback; } };
// D1-B: stored topics are valid only as a JSON array whose every entry is in
// TOPICS. Explicit '[]' is valid match-all (spec); unknown/malformed/non-array
// is INVALID and must fail closed, never collapse to [] = match-all.
export function parseTopicsField(raw) {
  let v = raw;
  if (typeof raw === 'string') { try { v = JSON.parse(raw); } catch { return { topics: [], valid: false }; } }
  if (!Array.isArray(v) || v.some((t) => !TOPICS.includes(t))) return { topics: [], valid: false };
  return { topics: [...new Set(v)], valid: true };
}
// Door validation parity with savePreferences: reject, don't drop.
export const isValidTopicsInput = (t) => Array.isArray(t) && t.every((x) => TOPICS.includes(x));

// Eligibility without caps (queue-build) or with caps (dispatch final word).
// Skip-reason order preserved: not_active → suppressed → frequency → topics → cap.
export function eligibility(sub, cand, { suppressed = false, sentToday = 0, sentWeek = 0, withCaps = false } = {}) {
  if (!sub || sub.status !== 'active') return 'not_active';
  if (suppressed || sub.suppressed_at) return 'suppressed';
  const freq = normFrequency(sub.frequency);
  if (cand.type === 'weekly' && !['weekly_only', 'both'].includes(freq)) return 'frequency';
  if (cand.type === 'article' && !['every_article', 'both'].includes(freq)) return 'frequency';
  const subT = parseTopicsField(sub.topics), candT = parseTopicsField(cand.topics);
  if (!subT.valid || !candT.valid) return 'topics'; // D1-B fail closed
  if (subT.topics.length && candT.topics.length && !candT.topics.some((t) => subT.topics.includes(t))) return 'topics';
  if (withCaps) {
    if (sentToday >= 1) return 'cap_day';
    if (sentWeek >= 3) return 'cap_week';
  }
  return null; // eligible
}

const EMAIL_RE = /^[^\s@\u0000-\u001f\u007f]+@[^\s@\u0000-\u001f\u007f]+\.[^\s@\u0000-\u001f\u007f]+$/; // loop16: control chars
export const isEmail = (e) => typeof e === 'string' && EMAIL_RE.test(e.trim());
export function isPlaceholderPostal(p) {
  if (!p || !String(p).trim()) return true;
  return /placeholder|example|your address|tbd|xxx/i.test(String(p));
}
// send_blocker(): checked at approval AND dispatch. Returns reason or null.
export function sendBlocker(settings, mode) {
  if (!isEmail(settings.from_email || '')) return 'invalid_from_email';
  if (/^no-?reply@/i.test(settings.from_email.trim())) return 'no_reply_from';
  if (settings.reply_to && !isEmail(settings.reply_to)) return 'invalid_reply_to';
  if (mode === 'live' && isPlaceholderPostal(settings.postal_address)) return 'placeholder_postal';
  return null;
}
const hourOr = (v, dflt) => {
  const n = typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v) : v;
  return Number.isInteger(n) && n >= 0 && n <= 23 ? n : dflt;
};
export const clampSettings = (s) => ({
  ...s,
  from_name: FROM_NAME, from_email: FROM_EMAIL,
  reply_to: isEmail(s.reply_to || '') ? s.reply_to : FROM_EMAIL,
  daily_cap: Math.min(1000, Math.max(1, parseInt(s.daily_cap, 10) || 250)),
  batch_size: Math.min(100, Math.max(1, parseInt(s.batch_size, 10) || 40)),
  // Negative/huge expiry once made confirm links dead-on-arrival or
  // effectively non-expiring (loop10); quiet hours outside 0-23 silently
  // disabled/misplaced the quiet window.
  confirm_expiry_hours: (() => { const n = parseInt(s.confirm_expiry_hours, 10);
    return Number.isFinite(n) && n >= 1 ? Math.min(720, n) : 48; })(),
  quiet_start: hourOr(s.quiet_start, 22), quiet_end: hourOr(s.quiet_end, 7),
});
