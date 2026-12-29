/**
 * newsletterGate.mjs — approval gate / ledger / coalescing backend for the
 * DataEngineer Hub E+D+G newsletter (spec: QA-and-sending-spec.md §2.4–2.8).
 *
 * Provider-agnostic, zero dependencies, Node >= 18 ESM.
 *
 * Hard rules encoded here (fail-closed everywhere):
 *  - Build flag OFF by default: nothing creates candidates, queues or sends
 *    unless `enabled: true` is passed explicitly (NEWSLETTER_V2_ENABLED).
 *  - Publishing creates a *candidate*, never a send. Candidate creation is
 *    opt-in per publish; bulk (>5) and backfill publishes create NO per-item
 *    candidates — at most one batch candidate, only when explicitly asked.
 *  - Owner picks exactly one of Send now / Add to Friday / Both / Skip.
 *    No approval = no send, no exceptions. Friday digest uses the same gate.
 *  - Weekly-only is a hard promise: excluded at queue build AND re-filtered
 *    at dispatch; a weekly-only address found in an article blast aborts the
 *    whole send (fail-closed bug) before any provider call.
 *  - Ledger unique (subscriber, article/issue, type): same article to same
 *    person twice is impossible by construction, incl. retries/coalescing/
 *    Both. "Both" readers get already-alerted articles as one-line digest
 *    links, never a second full card.
 *  - Caps: <=1 article-alert/day, <=3/week per subscriber; overflow rolls to
 *    Friday. >5 approved in one coalesce window defaults to Friday.
 *    4h coalescing merges approved articles into one email per subscriber.
 *    Quiet hours 22:00–07:00 IST for campaigns.
 *  - Unresolved {{placeholder}} anywhere in subject/html/text blocks dispatch.
 *  - Suppression (unsubscribe / hard bounce / complaint / 3x soft bounce)
 *    is permanent and checked at queue build and again at dispatch.
 *
 * Time is injectable (`now`) everywhere for deterministic tests.
 * Subscriber snapshots come from the provider (list of record); this module
 * never persists email addresses — ids only.
 */

import { createInMemoryStore } from './store.mjs';

export const FREQUENCIES = Object.freeze(['weekly_only', 'every_article', 'both']);
export const TOPICS = Object.freeze([
  'snowflake', 'dbt', 'airflow', 'sql', 'spark', 'kafka', 'aws',
]);

export const DEFAULT_CONFIG = Object.freeze({
  enabled: false, // NEWSLETTER_V2_ENABLED=false — flip only at cutover
  coalesceWindowHours: 4,
  maxArticleAlertsPerDay: 1,
  maxArticleAlertsPerWeek: 3,
  fridayDefaultThreshold: 5, // >5 approved in a window -> default [Add to Friday]
  bulkThreshold: 5, // >5 items in one publish batch -> 173-post guard
  quietHoursIst: Object.freeze({ startHour: 22, endHour: 7 }),
  softBounceLimit: 3,
  bounceRateHaltThreshold: 0.02, // >2% bounces in a batch -> pause + alert
  complaintRateHaltThreshold: 0.001, // >0.1% complaints -> halt next send
});

export class NewsletterDisabledError extends Error {
  constructor(action) {
    super(`Newsletter v2 is disabled (NEWSLETTER_V2_ENABLED=false); refusing to ${action}.`);
    this.name = 'NewsletterDisabledError';
    this.code = 'NEWSLETTER_DISABLED';
  }
}

export class InvalidTransitionError extends Error {
  constructor(from, to) {
    super(`Invalid candidate transition: ${from} -> ${to}`);
    this.name = 'InvalidTransitionError';
    this.code = 'INVALID_TRANSITION';
    this.from = from;
    this.to = to;
  }
}

export class PlaceholderError extends Error {
  constructor(placeholders) {
    super(`Unresolved template placeholder(s) block this send: ${placeholders.join(', ')}`);
    this.name = 'PlaceholderError';
    this.code = 'UNRESOLVED_PLACEHOLDER';
    this.placeholders = placeholders;
  }
}

/* ------------------------------------------------------------------ */
/* IST time helpers (Asia/Kolkata is UTC+05:30, no DST)                */
/* ------------------------------------------------------------------ */

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

/** Calendar parts in IST for a Date. */
export function istParts(date) {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    // 0=Sunday .. 6=Saturday, in IST
    weekday: shifted.getUTCDay(),
    dateKey: shifted.toISOString().slice(0, 10), // YYYY-MM-DD in IST
  };
}

/** Monday-start week key (IST date of that Monday) for weekly caps. */
export function istWeekKey(date) {
  const { weekday, dateKey } = istParts(date);
  const daysSinceMonday = (weekday + 6) % 7;
  const monday = new Date(`${dateKey}T00:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - daysSinceMonday);
  return monday.toISOString().slice(0, 10);
}

export function isQuietHoursIst(date, config = DEFAULT_CONFIG) {
  const { startHour, endHour } = config.quietHoursIst;
  const { hour } = istParts(date);
  // Window wraps midnight (22:00–07:00).
  return startHour > endHour
    ? hour >= startHour || hour < endHour
    : hour >= startHour && hour < endHour;
}

/** Next instant at/after `date` outside quiet hours (07:00 IST). */
export function nextAllowedSendTime(date, config = DEFAULT_CONFIG) {
  if (!isQuietHoursIst(date, config)) return new Date(date);
  const { endHour } = config.quietHoursIst;
  const parts = istParts(date);
  // 07:00 IST == 01:30 UTC. If currently >=22:00 IST, target is tomorrow.
  const targetDateKey = parts.hour >= config.quietHoursIst.startHour
    ? new Date(Date.parse(`${parts.dateKey}T00:00:00Z`) + 86400000).toISOString().slice(0, 10)
    : parts.dateKey;
  const utcHour = endHour - 5.5; // 7 -> 1.5
  const wholeHour = Math.floor(utcHour);
  const minutes = Math.round((utcHour - wholeHour) * 60);
  return new Date(
    `${targetDateKey}T${String(wholeHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00Z`,
  );
}

const toIso = (d) => (d instanceof Date ? d : new Date(d)).toISOString();
let seq = 0;
const nextId = (prefix, now) => `${prefix}_${toIso(now).replace(/[^0-9]/g, '')}_${++seq}`;

/* ------------------------------------------------------------------ */
/* Candidate creation — WP publish + seed/git paths, opt-in, 173 guard */
/* ------------------------------------------------------------------ */

/**
 * Normalise a publish input from either source into one shape.
 * WP:   { source:'wp',   postId, slug, title, excerpt, topics, ... }
 * Seed: { source:'seed'|'git', articleId|slug, title, excerpt, topics, ... }
 * Both must carry explicit `newsletterOptIn: true` to create a candidate.
 */
function normalisePublishInput(input) {
  if (!input || typeof input !== 'object') throw new TypeError('publish input is required');
  const source = input.source ?? 'wp';
  if (!['wp', 'seed', 'git', 'manual'].includes(source)) {
    throw new TypeError(`unknown publish source: ${source}`);
  }
  const articleId = input.articleId ?? input.postId ?? input.slug ?? null;
  return {
    source,
    kind: input.kind ?? 'article', // 'article' | 'issue' | 'batch'
    articleId: articleId == null ? null : String(articleId),
    issueId: input.issueId == null ? null : String(input.issueId),
    slug: input.slug ?? null,
    title: input.title ?? '',
    excerpt: input.excerpt ?? '',
    topics: (input.topics ?? []).map((t) => String(t).toLowerCase()),
    templateVars: input.templateVars ?? {},
    newsletterOptIn: input.newsletterOptIn === true,
    backfill: input.backfill === true,
    bulk: input.bulk === true,
  };
}

export function contentKeyFor(candidate) {
  if (candidate.kind === 'issue') return `issue:${candidate.issueId ?? candidate.id}`;
  if (candidate.kind === 'batch') return `batch:${candidate.id}`;
  return `article:${candidate.articleId ?? candidate.slug ?? candidate.id}`;
}

export function deliveryTypeFor(candidate) {
  return candidate.kind === 'issue' ? 'weekly_digest' : 'article_alert';
}

function makeCandidate(fields, { now, actor }) {
  const candidate = {
    id: nextId('cand', now),
    state: 'pending',
    createdAt: toIso(now),
    createdBy: actor,
    history: [{ from: null, to: 'pending', at: toIso(now), actor, reason: 'candidate_created' }],
    ...fields,
  };
  candidate.contentKey = contentKeyFor(candidate);
  candidate.deliveryType = deliveryTypeFor(candidate);
  return candidate;
}

/**
 * Create one candidate from a single publish. Returns
 *   { created:true, candidate } | { created:false, reason }
 * Reasons: 'disabled' | 'not_opted_in' | 'backfill_excluded' | 'bulk_excluded'
 * Never throws for the guard paths — publishing must never break because
 * newsletter is off or the post is a backfill.
 */
export async function createCandidate(input, { store, config = DEFAULT_CONFIG, now = new Date(), actor = 'system' } = {}) {
  if (!config.enabled) return { created: false, reason: 'disabled' };
  const item = normalisePublishInput(input);
  if (item.backfill) return { created: false, reason: 'backfill_excluded' };
  if (item.bulk) return { created: false, reason: 'bulk_excluded' };
  if (!item.newsletterOptIn) return { created: false, reason: 'not_opted_in' };
  const candidate = makeCandidate(item, { now, actor });
  await store.putCandidate(candidate);
  return { created: true, candidate };
}

/**
 * Create candidates from a publish batch (Wave/dictionary seed publish,
 * WP bulk publish, 173-post backfill, ...).
 *
 * 173 guard: if the batch has > bulkThreshold items, or ANY item is flagged
 * backfill/bulk, NO per-item candidates are created. Exactly one batch
 * candidate is created only when `explicitlyRequestedBatchCandidate: true`
 * AND `newsletterOptIn: true` are both passed — never by default.
 * Small batches (<= threshold, no flags) create one candidate per opted-in
 * item; non-opted-in items are reported as excluded.
 */
export async function createCandidatesFromPublishBatch(items, {
  store, config = DEFAULT_CONFIG, now = new Date(), actor = 'system',
  explicitlyRequestedBatchCandidate = false,
  newsletterOptIn = false,
  batchTitle = '',
  batchTopics = [],
} = {}) {
  if (!config.enabled) return { created: [], excluded: items.map(() => ({ reason: 'disabled' })), batchCandidate: null };
  if (!Array.isArray(items)) throw new TypeError('items must be an array');
  const normalised = items.map(normalisePublishInput);
  const guarded = normalised.length > config.bulkThreshold
    || normalised.some((i) => i.backfill || i.bulk);

  if (guarded) {
    const excluded = normalised.map((i) => ({
      articleId: i.articleId,
      reason: i.backfill ? 'backfill_excluded' : 'bulk_guard_no_per_item_candidates',
    }));
    if (!(explicitlyRequestedBatchCandidate && newsletterOptIn)) {
      return { created: [], excluded, batchCandidate: null, guard: 'bulk_or_backfill' };
    }
    const candidate = makeCandidate({
      source: normalised[0]?.source ?? 'manual',
      kind: 'batch',
      articleId: null,
      issueId: null,
      slug: null,
      title: batchTitle || `Batch announcement (${normalised.length} items)`,
      excerpt: '',
      topics: batchTopics.map((t) => String(t).toLowerCase()),
      templateVars: {},
      newsletterOptIn: true,
      backfill: false,
      bulk: false,
      batchItems: normalised.map((i) => ({
        articleId: i.articleId, slug: i.slug, title: i.title, topics: i.topics,
      })),
    }, { now, actor });
    await store.putCandidate(candidate);
    return { created: [candidate], excluded, batchCandidate: candidate, guard: 'bulk_or_backfill' };
  }

  const created = [];
  const excluded = [];
  for (const item of normalised) {
    if (!item.newsletterOptIn) {
      excluded.push({ articleId: item.articleId, reason: 'not_opted_in' });
      continue;
    }
    const candidate = makeCandidate(item, { now, actor });
    await store.putCandidate(candidate);
    created.push(candidate);
  }
  return { created, excluded, batchCandidate: null, guard: null };
}

/* ------------------------------------------------------------------ */
/* State machine                                                       */
/* ------------------------------------------------------------------ */

/**
 * pending -> approved_send | approved_friday | approved_both | skipped
 * approved_send / approved_both -> queued
 * approved_friday -> queued        (when folded into a Friday issue queue)
 * queued -> sent | failed
 * failed -> queued                 (retry; ledger row is reused, not duplicated)
 * skipped / sent are terminal.
 */
export const TRANSITIONS = Object.freeze({
  pending: Object.freeze(['approved_send', 'approved_friday', 'approved_both', 'skipped']),
  approved_send: Object.freeze(['queued', 'skipped']),
  approved_friday: Object.freeze(['queued', 'skipped']),
  approved_both: Object.freeze(['queued', 'skipped']),
  queued: Object.freeze(['sent', 'failed']),
  failed: Object.freeze(['queued']),
  sent: Object.freeze([]),
  skipped: Object.freeze([]),
});

const OWNER_DECISIONS = new Set(['approved_send', 'approved_friday', 'approved_both', 'skipped']);

/**
 * Transition a candidate, rejecting invalid moves. Every transition is
 * timestamped and records the actor; owner decisions require an actor
 * (the approval gate is a human decision — no anonymous approvals).
 */
export async function transitionCandidate(store, candidateId, to, { actor, now = new Date(), reason = null } = {}) {
  const candidate = await store.getCandidate(candidateId);
  if (!candidate) throw new Error(`candidate not found: ${candidateId}`);
  const allowed = TRANSITIONS[candidate.state] ?? [];
  if (!allowed.includes(to)) throw new InvalidTransitionError(candidate.state, to);
  if (OWNER_DECISIONS.has(to) && !actor) {
    throw new TypeError(`actor is required for owner decision "${to}" (approval gate)`);
  }
  if (OWNER_DECISIONS.has(to) && actor !== 'owner') {
    throw new TypeError(`only actor "owner" may make approval-gate decision "${to}"`);
  }
  const from = candidate.state;
  candidate.state = to;
  candidate.history.push({ from, to, at: toIso(now), actor: actor ?? 'system', reason });
  if (OWNER_DECISIONS.has(to)) {
    candidate.decidedAt = toIso(now);
    candidate.decidedBy = actor;
  }
  if (to === 'queued') candidate.queuedAt = toIso(now);
  if (to === 'sent') candidate.sentAt = toIso(now);
  if (to === 'failed') candidate.failedAt = toIso(now);
  await store.putCandidate(candidate);
  return candidate;
}

/* ------------------------------------------------------------------ */
/* Segmentation, topics, suppression                                   */
/* ------------------------------------------------------------------ */

/**
 * Subscriber snapshot shape (from provider, list of record):
 * { id, frequency:'weekly_only'|'every_article'|'both',
 *   topics:[], status:'active'|'unconfirmed'|'unsubscribed'|'suppressed',
 *   suppressedReason?, softBounceCount?, pausedUntil? }
 * Default frequency for imports/new signups is 'weekly_only' (the promise
 * the forms made); default topics [] means ALL topics.
 */
export function isSuppressed(subscriber, suppressionRecord = null, now = new Date()) {
  if (!subscriber) return true;
  if (subscriber.status === 'suppressed' || subscriber.status === 'unsubscribed') return true;
  if (suppressionRecord) return true;
  if (subscriber.pausedUntil && new Date(subscriber.pausedUntil) > now) return true;
  return false;
}

export function isActiveConfirmed(subscriber) {
  return subscriber?.status === 'active';
}

/** No topics selected = all topics. Candidate with no topics matches all. */
export function topicsMatch(subscriberTopics = [], candidateTopics = []) {
  if (!subscriberTopics?.length) return true;
  if (!candidateTopics?.length) return true;
  const wanted = new Set(subscriberTopics.map((t) => String(t).toLowerCase()));
  return candidateTopics.some((t) => wanted.has(String(t).toLowerCase()));
}

/**
 * Why a subscriber is / is not eligible for a candidate. Single source of
 * truth used by preview counts, queue build and dispatch re-filter.
 * Weekly issue: topic prefs never drop the issue (editor-chosen for all
 * weekly recipients); they may only order/lean picks.
 */
export function eligibility(subscriber, candidate, { suppressionRecord = null, now = new Date() } = {}) {
  if (isSuppressed(subscriber, suppressionRecord, now)) {
    return { eligible: false, reason: 'suppressed' };
  }
  if (!isActiveConfirmed(subscriber)) {
    return { eligible: false, reason: subscriber?.status === 'unconfirmed' ? 'unconfirmed' : 'not_active' };
  }
  const freq = ['weekly_only','every_article','both'].includes(subscriber.frequency) ? subscriber.frequency : 'weekly_only';
  const isDigest = candidate.deliveryType === 'weekly_digest' || candidate.kind === 'issue';
  if (isDigest) {
    if (freq === 'every_article') return { eligible: false, reason: 'every_article_no_digest' };
    return { eligible: true, reason: 'weekly_recipient' };
  }
  // Article alert: weekly-only (incl missing/unknown frequency, fail-closed) NEVER receives these.
  if (freq === 'weekly_only') return { eligible: false, reason: 'weekly_only_excluded' };
  if (!topicsMatch(subscriber.topics, candidate.topics)) {
    return { eligible: false, reason: 'topic_mismatch' };
  }
  return { eligible: true, reason: 'article_recipient' };
}

/** Recipient counts by segment for the owner preview (spec §2.4). */
export function segmentCounts(subscribers, candidate, { suppressions = new Map(), now = new Date() } = {}) {
  const counts = {
    total: subscribers.length,
    everyArticle: 0,
    both: 0,
    weeklyOnly: 0,
    weeklyOnlyExcluded: 0, // weekly-only who would be excluded from an article blast
    articleEligible: 0,
    weeklyEligible: 0,
    eligible: 0,
    topicMismatchExcluded: 0,
    suppressedExcluded: 0,
    unconfirmedExcluded: 0,
  };
  for (const sub of subscribers) {
    if (sub.frequency === 'every_article') counts.everyArticle += 1;
    else if (sub.frequency === 'both') counts.both += 1;
    else counts.weeklyOnly += 1;

    const sup = suppressions.get ? suppressions.get(sub.id) : suppressions[sub.id];
    const articleView = eligibility(sub, { ...candidate, kind: 'article', deliveryType: 'article_alert' }, { suppressionRecord: sup, now });
    const weeklyView = eligibility(sub, { ...candidate, kind: 'issue', deliveryType: 'weekly_digest' }, { suppressionRecord: sup, now });
    if (articleView.eligible) counts.articleEligible += 1;
    if (weeklyView.eligible) counts.weeklyEligible += 1;
    if (sub.frequency === 'weekly_only' && isActiveConfirmed(sub) && !isSuppressed(sub, sup, now)) {
      counts.weeklyOnlyExcluded += 1;
    }
    const verdict = eligibility(sub, candidate, { suppressionRecord: sup, now });
    if (verdict.eligible) counts.eligible += 1;
    else if (verdict.reason === 'topic_mismatch') counts.topicMismatchExcluded += 1;
    else if (verdict.reason === 'suppressed') counts.suppressedExcluded += 1;
    else if (verdict.reason === 'unconfirmed') counts.unconfirmedExcluded += 1;
  }
  return counts;
}

/**
 * Apply an unsubscribe / bounce / complaint event (provider webhook).
 * Hard bounce, complaint, unsubscribe -> suppress immediately, permanently.
 * Soft bounce -> count; suppress at the limit (default 3).
 * Returns the suppression record to persist (mirror) + updated subscriber.
 */
export async function applySuppressionEvent(store, subscriber, event, {
  config = DEFAULT_CONFIG, now = new Date(),
} = {}) {
  if (!subscriber?.id) throw new TypeError('subscriber.id is required');
  const existing = store ? await store.getSuppression(subscriber.id) : null;
  const softBounceCount = (existing?.softBounceCount ?? subscriber.softBounceCount ?? 0)
    + (event.type === 'soft_bounce' ? 1 : 0);

  let reason = null;
  if (event.type === 'unsubscribe') reason = 'unsubscribed';
  else if (event.type === 'hard_bounce') reason = 'hard_bounce';
  else if (event.type === 'complaint') reason = 'complaint';
  else if (event.type === 'soft_bounce' && softBounceCount >= config.softBounceLimit) {
    reason = 'soft_bounce_limit';
  } else if (!['soft_bounce'].includes(event.type)) {
    throw new TypeError(`unknown suppression event type: ${event.type}`);
  }

  const record = {
    subscriberId: subscriber.id,
    reason: reason ?? existing?.reason ?? null,
    softBounceCount,
    lastEvent: event.type,
    updatedAt: toIso(now),
    suppressed: Boolean(reason ?? existing?.reason),
  };
  if (store) await store.putSuppression(record);
  const updatedSubscriber = {
    ...subscriber,
    softBounceCount,
    status: record.suppressed
      ? (reason === 'unsubscribed' ? 'unsubscribed' : 'suppressed')
      : subscriber.status,
    suppressedReason: record.reason,
  };
  return { record, subscriber: updatedSubscriber, suppressed: record.suppressed };
}

/** Batch health gate: pause + alert owner past bounce/complaint thresholds. */
export function batchHealth({ sent, bounces = 0, complaints = 0 }, config = DEFAULT_CONFIG) {
  if (!sent) return { halt: false, bounceRate: 0, complaintRate: 0 };
  const bounceRate = bounces / sent;
  const complaintRate = complaints / sent;
  return {
    halt: bounceRate > config.bounceRateHaltThreshold
      || complaintRate > config.complaintRateHaltThreshold,
    bounceRate,
    complaintRate,
    reason: bounceRate > config.bounceRateHaltThreshold
      ? 'bounce_rate_above_2pct'
      : complaintRate > config.complaintRateHaltThreshold
        ? 'complaint_rate_above_0.1pct'
        : null,
  };
}

/* ------------------------------------------------------------------ */
/* Placeholder scan                                                    */
/* ------------------------------------------------------------------ */

/** Find unresolved {{...}} placeholders in any rendered part. */
export function findPlaceholders(...parts) {
  const found = new Set();
  for (const part of parts) {
    if (!part) continue;
    for (const match of String(part).matchAll(/\{\{[^{}]+\}\}/g)) found.add(match[0]);
    for (const match of String(part).matchAll(/\bPLACEHOLDER\b|\bTODO\b|example\.com|9,000\+/gi)) found.add(match[0]);
  }
  return [...found];
}

export function assertNoPlaceholders({ subject = '', html = '', text = '' } = {}) {
  const placeholders = findPlaceholders(subject, html, text);
  if (placeholders.length) throw new PlaceholderError(placeholders);
  return true;
}

/* ------------------------------------------------------------------ */
/* Coalescing + caps                                                   */
/* ------------------------------------------------------------------ */

/**
 * Group approved article candidates into 4h coalesce windows (anchored at
 * the first candidate's decision time). One email per subscriber per group:
 * lead article full card + compact grouped list.
 * > fridayDefaultThreshold (5) in a group -> defaultAction 'friday';
 * sending now requires an explicit owner override.
 */
export function planCoalescing(candidates, config = DEFAULT_CONFIG) {
  const sorted = [...candidates].sort((a, b) => {
    const ta = Date.parse(a.decidedAt ?? a.createdAt);
    const tb = Date.parse(b.decidedAt ?? b.createdAt);
    return ta - tb;
  });
  const windowMs = config.coalesceWindowHours * 3600 * 1000;
  const groups = [];
  for (const candidate of sorted) {
    const at = Date.parse(candidate.decidedAt ?? candidate.createdAt);
    const open = groups[groups.length - 1];
    if (open && at - open.windowStartMs <= windowMs) {
      open.candidates.push(candidate);
    } else {
      groups.push({ windowStartMs: at, candidates: [candidate] });
    }
  }
  return groups.map((group, index) => {
    const count = group.candidates.length;
    const overThreshold = count > config.fridayDefaultThreshold;
    return {
      groupId: `coalesce_${index + 1}_${group.windowStartMs}`,
      windowStart: new Date(group.windowStartMs).toISOString(),
      windowEnd: new Date(group.windowStartMs + windowMs).toISOString(),
      candidates: group.candidates,
      candidateIds: group.candidates.map((c) => c.id),
      count,
      defaultAction: overThreshold ? 'friday' : 'send',
      requiresOverride: overThreshold,
      banner: overThreshold
        ? `${count} articles -> 1 coalesced email/digest (defaults to Friday; Send now needs explicit override)`
        : `${count} article(s) -> 1 coalesced email`,
    };
  });
}

/**
 * Article-alert usage for a subscriber from the ledger (queued reservations
 * and sent rows count; failed rows do not — a failed send never reached
 * the inbox). Day/week boundaries are IST; week starts Monday IST.
 */
export function articleAlertUsage(ledgerEntries, subscriberId, now = new Date()) {
  const todayKey = istParts(now).dateKey;
  const weekKey = istWeekKey(now);
  let today = 0;
  let thisWeek = 0;
  const countedQueueEntries = new Set();
  for (const entry of ledgerEntries) {
    if (entry.subscriberId !== subscriberId) continue;
    if (entry.type !== 'article_alert') continue;
    if (entry.status === 'failed') continue;
    // One coalesced email = one alert, however many articles it carries.
    const dedupeKey = entry.queueEntryId ?? entry.contentKey;
    if (countedQueueEntries.has(dedupeKey)) continue;
    countedQueueEntries.add(dedupeKey);
    const at = new Date(entry.sentAt ?? entry.createdAt);
    if (istParts(at).dateKey === todayKey) today += 1;
    if (istWeekKey(at) === weekKey) thisWeek += 1;
  }
  return { today, thisWeek };
}

export function capVerdict(usage, config = DEFAULT_CONFIG) {
  if (usage.today >= config.maxArticleAlertsPerDay) {
    return { allowed: false, reason: 'daily_cap_roll_to_friday' };
  }
  if (usage.thisWeek >= config.maxArticleAlertsPerWeek) {
    return { allowed: false, reason: 'weekly_cap_roll_to_friday' };
  }
  return { allowed: true, reason: null };
}

/* ------------------------------------------------------------------ */
/* Queue build                                                         */
/* ------------------------------------------------------------------ */

/**
 * Build queue entries for approved candidates.
 *
 * Input candidates must already be approved (approved_send / approved_both
 * for article alerts, approved_* for a Friday issue). approved_friday
 * article candidates are returned in `fridayPool` untouched — they are
 * folded into the digest, never article-blasted.
 *
 * Per subscriber, per coalesce group: eligibility (segment + topics +
 * suppression) -> ledger dedupe (already sent/queued articles drop out of
 * that subscriber's email) -> caps (overflow rolls to Friday) -> quiet
 * hours (queue with notBefore = next 07:00 IST) -> one queue entry +
 * one ledger reservation per article.
 *
 * "Both" + digest same morning: if the ledger already shows a weekly_digest
 * for that subscriber today (IST), the article alert defers/folds into
 * Friday instead of landing the same morning.
 *
 * Returns { queueEntries, deferred, fridayPool, groups, skippedCandidates }
 * deferred: [{subscriberId, candidateIds, reason}] — reason is one of
 * daily_cap_roll_to_friday | weekly_cap_roll_to_friday |
 * digest_same_day_fold_to_friday | over_threshold_default_friday.
 */
export async function buildQueue(candidates, subscribers, {
  store, config = DEFAULT_CONFIG, now = new Date(), actor = 'system',
  overrideFridayDefault = false,
} = {}) {
  if (!config.enabled) throw new NewsletterDisabledError('build a send queue');
  const suppressions = new Map(
    (await store.listSuppressions()).map((r) => [r.subscriberId, r.suppressed ? r : null]),
  );
  const ledger = await store.ledgerList();

  const fridayPool = candidates.filter((c) => c.state === 'approved_friday' && c.kind !== 'issue');
  const issues = candidates.filter((c) => c.kind === 'issue');
  const articles = candidates.filter(
    (c) => c.kind !== 'issue' && ['approved_send', 'approved_both'].includes(c.state),
  );
  const skippedCandidates = candidates
    .filter((c) => !fridayPool.includes(c) && !issues.includes(c) && !articles.includes(c))
    .map((c) => ({ candidateId: c.id, state: c.state, reason: 'not_approved_for_queue' }));

  const queueEntries = [];
  const deferred = [];
  const notBefore = nextAllowedSendTime(now, config);
  const quiet = isQuietHoursIst(now, config);

  const digestTodayFor = (subscriberId) => ledger.some((e) => e.subscriberId === subscriberId
    && e.type === 'weekly_digest' && e.status !== 'failed'
    && istParts(new Date(e.sentAt ?? e.createdAt)).dateKey === istParts(now).dateKey);

  async function enqueue(subscriber, groupCandidates, type, groupId) {
    // Ledger dedupe first: drop articles this subscriber already got.
    const fresh = [];
    for (const candidate of groupCandidates) {
      const existing = await store.ledgerGet(subscriber.id, candidate.contentKey, type);
      if (existing && existing.status !== 'failed') continue;
      fresh.push(candidate);
    }
    if (!fresh.length) return null;

    if (type === 'article_alert') {
      if (subscriber.frequency === 'both' && digestTodayFor(subscriber.id)) {
        deferred.push({
          subscriberId: subscriber.id,
          candidateIds: fresh.map((c) => c.id),
          reason: 'digest_same_day_fold_to_friday',
        });
        return null;
      }
      const usage = articleAlertUsage(await store.ledgerList(), subscriber.id, now);
      const verdict = capVerdict(usage, config);
      if (!verdict.allowed) {
        deferred.push({
          subscriberId: subscriber.id,
          candidateIds: fresh.map((c) => c.id),
          reason: verdict.reason,
        });
        return null;
      }
    }

    const entry = {
      id: nextId('queue', now),
      subscriberId: subscriber.id,
      type,
      candidateIds: fresh.map((c) => c.id),
      contentKeys: fresh.map((c) => c.contentKey),
      // Lead = first article full card; rest = compact grouped list.
      leadCandidateId: fresh[0].id,
      groupedCandidateIds: fresh.slice(1).map((c) => c.id),
      coalesceGroupId: groupId ?? null,
      status: 'queued',
      createdAt: toIso(now),
      notBefore: toIso(notBefore),
      quietHoursDeferred: quiet,
    };
    for (const candidate of fresh) {
      const { reserved } = await store.ledgerReserve({
        subscriberId: subscriber.id,
        contentKey: candidate.contentKey,
        type,
        queueEntryId: entry.id,
        createdAt: toIso(now),
        sentAt: null,
      });
      if (!reserved) {
        // Lost a race with a concurrent queue build: drop that article.
        entry.candidateIds = entry.candidateIds.filter((id) => id !== candidate.id);
        entry.contentKeys = entry.contentKeys.filter((k) => k !== candidate.contentKey);
      }
    }
    if (!entry.candidateIds.length) return null;
    entry.leadCandidateId = entry.candidateIds[0];
    entry.groupedCandidateIds = entry.candidateIds.slice(1);
    await store.putQueueEntry(entry);
    queueEntries.push(entry);
    return entry;
  }

  // Article alerts, coalesced.
  const groups = planCoalescing(articles, config);
  const queuedCandidateIds = new Set();
  for (const group of groups) {
    if (group.requiresOverride && !overrideFridayDefault) {
      for (const sub of subscribers) {
        const anyEligible = group.candidates.some(
          (c) => eligibility(sub, c, { suppressionRecord: suppressions.get(sub.id), now }).eligible,
        );
        if (anyEligible) {
          deferred.push({
            subscriberId: sub.id,
            candidateIds: group.candidateIds,
            reason: 'over_threshold_default_friday',
          });
        }
      }
      continue; // candidates stay approved_*; owner chooses Friday or override
    }
    for (const sub of subscribers) {
      const eligibleCandidates = group.candidates.filter(
        (c) => eligibility(sub, c, { suppressionRecord: suppressions.get(sub.id), now }).eligible,
      );
      if (!eligibleCandidates.length) continue;
      const entry = await enqueue(sub, eligibleCandidates, 'article_alert', group.groupId);
      if (entry) entry.candidateIds.forEach((id) => queuedCandidateIds.add(id));
    }
  }

  // Friday issue(s): one entry per weekly recipient, topics never drop it.
  for (const issue of issues) {
    if (!['approved_send', 'approved_both', 'approved_friday'].includes(issue.state)) {
      skippedCandidates.push({ candidateId: issue.id, state: issue.state, reason: 'not_approved_for_queue' });
      continue;
    }
    for (const sub of subscribers) {
      if (!eligibility(sub, issue, { suppressionRecord: suppressions.get(sub.id), now }).eligible) continue;
      const entry = await enqueue(sub, [issue], 'weekly_digest', null);
      if (entry) queuedCandidateIds.add(issue.id);
    }
  }

  // Transition candidates that actually queued (at least one recipient).
  for (const candidate of [...articles, ...issues]) {
    if (queuedCandidateIds.has(candidate.id)) {
      await transitionCandidate(store, candidate.id, 'queued', { actor, now, reason: 'queue_built' });
    }
  }

  return { queueEntries, deferred, fridayPool, groups, skippedCandidates };
}

/* ------------------------------------------------------------------ */
/* "Both" digest dedupe                                                */
/* ------------------------------------------------------------------ */

/**
 * Split digest items for one subscriber: articles they were already
 * alerted about (ledger article_alert queued/sent) become one-line
 * "also this week" links; everything else is a full card. Weekly-only
 * readers (never alerted) therefore get full cards for all items.
 */
export function buildDigestItems(articleCandidates, subscriber, ledgerEntries) {
  const alerted = new Set(
    ledgerEntries
      .filter((e) => e.subscriberId === subscriber.id
        && e.type === 'article_alert' && e.status !== 'failed')
      .map((e) => e.contentKey),
  );
  const fullCards = [];
  const alsoThisWeek = [];
  for (const candidate of articleCandidates) {
    const item = {
      candidateId: candidate.id,
      articleId: candidate.articleId,
      slug: candidate.slug,
      title: candidate.title,
      topics: candidate.topics,
    };
    if (alerted.has(candidate.contentKey)) alsoThisWeek.push(item);
    else fullCards.push(item);
  }
  return { fullCards, alsoThisWeek };
}

/* ------------------------------------------------------------------ */
/* Dispatch — fail-closed re-filter                                    */
/* ------------------------------------------------------------------ */

/**
 * Dispatch queued entries through an injected provider sender:
 *   provider.send({ subscriber, type, candidateIds, subject, html, text })
 *     -> { providerMessageId }
 * The provider is injected so this module stays sender-agnostic; the
 * Buttondown stub (buttondownClient.mjs) is one implementation and is
 * never called unless the flag is on and a key exists.
 *
 * Fail-closed checks, in order, BEFORE any provider call:
 *  1. Flag off -> throw. Quiet hours -> return deferred, send nothing.
 *  2. Placeholder scan on subject/html/text -> PlaceholderError, no send.
 *  3. Weekly-only re-filter: current subscriber snapshots are re-checked;
 *     if ANY article-alert entry now belongs to a weekly-only subscriber
 *     (they switched after queue build), the WHOLE dispatch aborts and
 *     returns { aborted:true, reason:'weekly_only_in_article_blast', ... }
 *     for the owner alert. Nothing is sent.
 *  4. Suppressed/unsubscribed/unconfirmed at dispatch -> that entry is
 *     dropped (ledger marked failed/suppressed), others proceed.
 *  5. Ledger already `sent` -> entry skipped as duplicate (retry-safe).
 *
 * On provider success the ledger rows flip to sent (+sentAt); on provider
 * error they flip to failed so a retry reuses the same unique rows.
 */
export async function dispatchQueue(queueEntries, subscribersById, {
  store, provider, config = DEFAULT_CONFIG, now = new Date(), actor = 'system',
  subject = '', html = '', text = '',
} = {}) {
  if (!config.enabled) throw new NewsletterDisabledError('dispatch a send');
  if (!provider?.send) throw new TypeError('provider.send is required');
  const getSub = (id) => (subscribersById instanceof Map ? subscribersById.get(id) : subscribersById[id]);

  if (isQuietHoursIst(now, config)) {
    return {
      aborted: false, deferred: true, reason: 'quiet_hours_ist',
      notBefore: toIso(nextAllowedSendTime(now, config)), sent: [], dropped: [], failed: [],
    };
  }
  assertNoPlaceholders({ subject, html, text });

  // Fail-closed weekly-only re-filter across the whole blast.
  const offenders = queueEntries
    .filter((e) => e.type === 'article_alert')
    .filter((e) => !['every_article','both'].includes(getSub(e.subscriberId)?.frequency))
    .map((e) => e.subscriberId);
  if (offenders.length) {
    return {
      aborted: true,
      reason: 'weekly_only_in_article_blast',
      alertOwner: true,
      offendingSubscriberIds: [...new Set(offenders)],
      sent: [], dropped: [], failed: [],
    };
  }

  const sent = [];
  const dropped = [];
  const failed = [];
  for (const entry of queueEntries) {
    const subscriber = getSub(entry.subscriberId);
    const suppression = await store.getSuppression(entry.subscriberId);
    if (!subscriber || !isActiveConfirmed(subscriber)
      || isSuppressed(subscriber, suppression?.suppressed ? suppression : null, now)) {
      dropped.push({ queueEntryId: entry.id, subscriberId: entry.subscriberId, reason: 'suppressed_or_inactive_at_dispatch' });
      for (const contentKey of entry.contentKeys) {
        await store.ledgerUpdate(
          { subscriberId: entry.subscriberId, contentKey, type: entry.type },
          { status: 'failed', failureReason: 'suppressed_or_inactive_at_dispatch' },
        );
      }
      await store.putQueueEntry({ ...entry, status: 'dropped' });
      continue;
    }

    // Duplicate guard: every content key already sent -> skip entirely.
    const ledgerRows = [];
    for (const contentKey of entry.contentKeys) {
      ledgerRows.push(await store.ledgerGet(entry.subscriberId, contentKey, entry.type));
    }
    if (ledgerRows.length && ledgerRows.every((r) => r?.status === 'sent')) {
      dropped.push({ queueEntryId: entry.id, subscriberId: entry.subscriberId, reason: 'already_sent_ledger_dedupe' });
      continue;
    }

    try {
      const result = await provider.send({
        subscriber, type: entry.type, candidateIds: entry.candidateIds,
        subject, html, text, queueEntryId: entry.id,
      });
      for (const contentKey of entry.contentKeys) {
        await store.ledgerUpdate(
          { subscriberId: entry.subscriberId, contentKey, type: entry.type },
          { status: 'sent', sentAt: toIso(now), providerMessageId: result?.providerMessageId ?? null },
        );
      }
      await store.putQueueEntry({ ...entry, status: 'sent', sentAt: toIso(now) });
      sent.push({ queueEntryId: entry.id, subscriberId: entry.subscriberId });
    } catch (error) {
      for (const contentKey of entry.contentKeys) {
        await store.ledgerUpdate(
          { subscriberId: entry.subscriberId, contentKey, type: entry.type },
          { status: 'failed', failureReason: String(error?.message ?? error) },
        );
      }
      await store.putQueueEntry({ ...entry, status: 'failed', failedAt: toIso(now) });
      failed.push({ queueEntryId: entry.id, subscriberId: entry.subscriberId, error: String(error?.message ?? error) });
    }
  }

  // Candidate state follows the queue outcome.
  const candidateIds = [...new Set(queueEntries.flatMap((e) => e.candidateIds))];
  for (const candidateId of candidateIds) {
    const candidate = await store.getCandidate(candidateId);
    if (candidate?.state !== 'queued') continue;
    const anySent = sent.some((s) => queueEntries.find((e) => e.id === s.queueEntryId)?.candidateIds.includes(candidateId));
    await transitionCandidate(store, candidateId, anySent ? 'sent' : 'failed', {
      actor, now, reason: anySent ? 'dispatch_sent' : 'dispatch_failed_or_dropped',
    });
  }

  return { aborted: false, deferred: false, sent, dropped, failed };
}

/* ------------------------------------------------------------------ */
/* Facade                                                              */
/* ------------------------------------------------------------------ */

/**
 * Convenience facade binding store + config + clock. Defaults are safe:
 * enabled:false, in-memory store. Integrator passes enabled from
 * NEWSLETTER_V2_ENABLED and a WP-backed store adapter (see store.mjs).
 */
export function createNewsletterGate({
  store = createInMemoryStore(),
  config: overrides = {},
  now = () => new Date(),
} = {}) {
  const config = { ...DEFAULT_CONFIG, ...overrides };
  return {
    config,
    store,
    createCandidate: (input, opts = {}) => createCandidate(input, { store, config, now: now(), ...opts }),
    createCandidatesFromPublishBatch: (items, opts = {}) => createCandidatesFromPublishBatch(items, { store, config, now: now(), ...opts }),
    transitionCandidate: (id, to, opts = {}) => transitionCandidate(store, id, to, { now: now(), ...opts }),
    segmentCounts: (subs, candidate, opts = {}) => segmentCounts(subs, candidate, { now: now(), ...opts }),
    buildQueue: (candidates, subs, opts = {}) => buildQueue(candidates, subs, { store, config, now: now(), ...opts }),
    dispatchQueue: (entries, subsById, opts = {}) => dispatchQueue(entries, subsById, { store, config, now: now(), ...opts }),
    applySuppressionEvent: (sub, event, opts = {}) => applySuppressionEvent(store, sub, event, { config, now: now(), ...opts }),
    planCoalescing: (candidates) => planCoalescing(candidates, config),
  };
}
