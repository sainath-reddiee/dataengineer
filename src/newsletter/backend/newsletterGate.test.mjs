/**
 * Tests for the newsletter gate. Fake subscriber ids only — no personal
 * data, no network, Buttondown client is never allowed to reach fetch.
 * Run: node --test newsletterGate.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createNewsletterGate, segmentCounts, planCoalescing, buildDigestItems,
  isQuietHoursIst, nextAllowedSendTime, findPlaceholders,
  InvalidTransitionError, PlaceholderError, NewsletterDisabledError,
  DEFAULT_CONFIG,
} from './newsletterGate.mjs';
import { createInMemoryStore } from './store.mjs';
import { createButtondownClient, ButtondownConfigError } from './buttondownClient.mjs';

// Tue 29 Dec 2026, 10:00 IST.
const NOW = new Date('2026-12-29T04:30:00Z');
const gate = (overrides = {}) => createNewsletterGate({
  store: createInMemoryStore(),
  config: { enabled: true, ...overrides },
  now: () => NOW,
});
const sub = (id, frequency, extra = {}) => ({
  id, frequency, topics: [], status: 'active', ...extra,
});
const article = (n, extra = {}) => ({
  source: 'wp', postId: n, slug: `article-${n}`, title: `Article ${n}`,
  topics: ['snowflake'], newsletterOptIn: true, ...extra,
});
async function approvedArticle(g, n, decision = 'approved_send', extra = {}) {
  const { candidate } = await g.createCandidate(article(n, extra));
  return g.transitionCandidate(candidate.id, decision, { actor: 'owner' });
}
const fakeProvider = () => {
  const calls = [];
  return { calls, send: async (payload) => { calls.push(payload); return { providerMessageId: `msg-${calls.length}` }; } };
};

/* Flag + candidate creation ------------------------------------------ */

test('flag OFF by default: no candidate, queue build refuses', async () => {
  assert.equal(DEFAULT_CONFIG.enabled, false);
  const g = createNewsletterGate({ store: createInMemoryStore(), now: () => NOW });
  assert.deepEqual(await g.createCandidate(article(1)), { created: false, reason: 'disabled' });
  await assert.rejects(() => g.buildQueue([], []), NewsletterDisabledError);
});

test('candidate creation is opt-in per publish (WP and seed paths)', async () => {
  const g = gate();
  assert.equal((await g.createCandidate(article(1, { newsletterOptIn: false }))).reason, 'not_opted_in');
  const wp = await g.createCandidate(article(2));
  assert.equal(wp.created, true);
  assert.equal(wp.candidate.state, 'pending');
  assert.equal(wp.candidate.contentKey, 'article:2');
  const seed = await g.createCandidate({
    source: 'seed', slug: 'dictionary-api', title: 'API', topics: [], newsletterOptIn: true,
  });
  assert.equal(seed.created, true);
  assert.equal(seed.candidate.source, 'seed');
});

test('173 guard: bulk/backfill create no per-item candidates', async () => {
  const g = gate();
  assert.equal((await g.createCandidate(article(1, { backfill: true }))).reason, 'backfill_excluded');
  assert.equal((await g.createCandidate(article(2, { bulk: true }))).reason, 'bulk_excluded');

  const backfill = Array.from({ length: 173 }, (_, i) => article(i + 1, { backfill: true }));
  const result = await g.createCandidatesFromPublishBatch(backfill);
  assert.equal(result.created.length, 0);
  assert.equal(result.batchCandidate, null);
  assert.equal(result.excluded.length, 173);

  const bulkWave = Array.from({ length: 40 }, (_, i) => article(1000 + i, { source: 'seed' }));
  assert.equal((await g.createCandidatesFromPublishBatch(bulkWave)).created.length, 0);
});

test('173 guard: one batch candidate only when explicitly requested + opted in', async () => {
  const g = gate();
  const items = Array.from({ length: 40 }, (_, i) => article(i + 1, { source: 'seed' }));
  const noOptIn = await g.createCandidatesFromPublishBatch(items, {
    explicitlyRequestedBatchCandidate: true,
  });
  assert.equal(noOptIn.created.length, 0);
  const explicit = await g.createCandidatesFromPublishBatch(items, {
    explicitlyRequestedBatchCandidate: true, newsletterOptIn: true,
    batchTitle: 'Dictionary Wave 1: 40 new terms',
  });
  assert.equal(explicit.created.length, 1);
  assert.equal(explicit.batchCandidate.kind, 'batch');
  assert.equal(explicit.batchCandidate.batchItems.length, 40);
  assert.equal(explicit.excluded.length, 40);
});

test('small batch: per-item candidates only for opted-in items', async () => {
  const g = gate();
  const result = await g.createCandidatesFromPublishBatch([
    article(1), article(2, { newsletterOptIn: false }), article(3),
  ]);
  assert.equal(result.created.length, 2);
  assert.deepEqual(result.excluded, [{ articleId: '2', reason: 'not_opted_in' }]);
});

/* State machine ------------------------------------------------------- */

test('state machine: valid path, timestamps + actor recorded', async () => {
  const g = gate();
  const { candidate } = await g.createCandidate(article(1));
  const approved = await g.transitionCandidate(candidate.id, 'approved_both', { actor: 'owner' });
  assert.equal(approved.decidedBy, 'owner');
  assert.equal(approved.decidedAt, NOW.toISOString());
  assert.equal(approved.history.at(-1).from, 'pending');
  assert.equal(approved.history.at(-1).actor, 'owner');
});

test('state machine: invalid transitions and anonymous decisions rejected', async () => {
  const g = gate();
  const { candidate } = await g.createCandidate(article(1));
  await assert.rejects(
    () => g.transitionCandidate(candidate.id, 'queued', { actor: 'owner' }),
    InvalidTransitionError,
  );
  await assert.rejects(
    () => g.transitionCandidate(candidate.id, 'sent', { actor: 'owner' }),
    InvalidTransitionError,
  );
  await assert.rejects(() => g.transitionCandidate(candidate.id, 'approved_send', {}), TypeError);
  const skipped = await g.transitionCandidate(candidate.id, 'skipped', { actor: 'owner' });
  await assert.rejects(
    () => g.transitionCandidate(skipped.id, 'approved_send', { actor: 'owner' }),
    InvalidTransitionError,
  );
});

/* Segmentation + topics ---------------------------------------------- */

test('segment counts: weekly-only excluded from article, topics none=all', async () => {
  const g = gate();
  const { candidate } = await g.createCandidate(article(1));
  const subs = [
    sub('s-weekly', 'weekly_only'),
    sub('s-every-all', 'every_article'), // no topics = all
    sub('s-both-match', 'both', { topics: ['snowflake'] }),
    sub('s-both-mismatch', 'both', { topics: ['kafka'] }),
    sub('s-unconfirmed', 'both', { status: 'unconfirmed' }),
    sub('s-suppressed', 'every_article', { status: 'suppressed' }),
  ];
  const counts = segmentCounts(subs, candidate, { now: NOW });
  assert.equal(counts.weeklyOnly, 1);
  assert.equal(counts.weeklyOnlyExcluded, 1);
  assert.equal(counts.articleEligible, 2);
  assert.equal(counts.weeklyEligible, 3); // weekly + both x2 (topics never drop digest)
  assert.equal(counts.topicMismatchExcluded, 1);
  assert.equal(counts.unconfirmedExcluded, 1);
  assert.equal(counts.suppressedExcluded, 1);
});

test('queue build: weekly-only never queued for article alert', async () => {
  const g = gate();
  const candidate = await approvedArticle(g, 1);
  const subs = [sub('s-weekly', 'weekly_only'), sub('s-every', 'every_article'), sub('s-both', 'both')];
  const { queueEntries } = await g.buildQueue([candidate], subs);
  assert.deepEqual(queueEntries.map((e) => e.subscriberId).sort(), ['s-both', 's-every']);
  assert.equal((await g.store.getCandidate(candidate.id)).state, 'queued');
});

test('issue queue: weekly + both only, topic prefs do not drop the digest', async () => {
  const g = gate();
  const { candidate } = await g.createCandidate({
    source: 'manual', kind: 'issue', issueId: '2027-01-01', title: 'Weekly #3',
    topics: ['snowflake'], newsletterOptIn: true,
  });
  const approved = await g.transitionCandidate(candidate.id, 'approved_send', { actor: 'owner' });
  const subs = [
    sub('s-weekly', 'weekly_only', { topics: ['kafka'] }),
    sub('s-both', 'both', { topics: ['kafka'] }),
    sub('s-every', 'every_article'),
  ];
  const { queueEntries } = await g.buildQueue([approved], subs);
  assert.deepEqual(queueEntries.map((e) => e.subscriberId).sort(), ['s-both', 's-weekly']);
  assert.ok(queueEntries.every((e) => e.type === 'weekly_digest'));
});

test('approved_friday articles go to the Friday pool, never blasted', async () => {
  const g = gate();
  const candidate = await approvedArticle(g, 1, 'approved_friday');
  const { queueEntries, fridayPool } = await g.buildQueue([candidate], [sub('s-both', 'both')]);
  assert.equal(queueEntries.length, 0);
  assert.equal(fridayPool.length, 1);
});

/* Ledger dedupe + Both digest ---------------------------------------- */

test('ledger dedupe: same article never queued twice to same subscriber', async () => {
  const g = gate();
  const subs = [sub('s-every', 'every_article')];
  const first = await approvedArticle(g, 1);
  assert.equal((await g.buildQueue([first], subs)).queueEntries.length, 1);
  // A second candidate for the same article (retry / re-approval) dedupes.
  const second = await approvedArticle(g, 1);
  assert.equal((await g.buildQueue([second], subs)).queueEntries.length, 0);
  const ledger = await g.store.ledgerList({ subscriberId: 's-every' });
  assert.equal(ledger.length, 1);
});

test('Both digest: already-alerted article is one-line, rest full cards', async () => {
  const g = gate();
  const both = sub('s-both', 'both');
  const weekly = sub('s-weekly', 'weekly_only');
  const c1 = await approvedArticle(g, 1, 'approved_both');
  const c2 = await approvedArticle(g, 2, 'approved_friday');
  await g.buildQueue([c1], [both, weekly]);
  const ledger = await g.store.ledgerList();
  const bothItems = buildDigestItems([c1, c2], both, ledger);
  assert.deepEqual(bothItems.alsoThisWeek.map((i) => i.articleId), ['1']);
  assert.deepEqual(bothItems.fullCards.map((i) => i.articleId), ['2']);
  const weeklyItems = buildDigestItems([c1, c2], weekly, ledger);
  assert.equal(weeklyItems.fullCards.length, 2);
  assert.equal(weeklyItems.alsoThisWeek.length, 0);
});

/* Coalescing, caps, quiet hours -------------------------------------- */

test('coalescing: 4h window groups, later approvals start a new group', async () => {
  const g = gate();
  const mk = (n, decidedAt) => ({
    id: `c${n}`, kind: 'article', createdAt: decidedAt, decidedAt,
  });
  const groups = planCoalescing([
    mk(1, '2026-12-29T04:30:00Z'), mk(2, '2026-12-29T07:00:00Z'),
    mk(3, '2026-12-29T09:00:00Z'),
  ]);
  assert.deepEqual(groups.map((gr) => gr.count), [2, 1]);
  assert.equal(groups[0].defaultAction, 'send');
  assert.ok(g.planCoalescing);
});

test('>5 approved in window defaults to Friday; override coalesces to 1 email', async () => {
  const g = gate();
  const candidates = [];
  for (let n = 1; n <= 6; n += 1) candidates.push(await approvedArticle(g, n));
  const subs = [sub('s-every', 'every_article')];
  const deferredResult = await g.buildQueue(candidates, subs);
  assert.equal(deferredResult.queueEntries.length, 0);
  assert.equal(deferredResult.deferred[0].reason, 'over_threshold_default_friday');
  assert.equal(deferredResult.groups[0].requiresOverride, true);

  const override = await g.buildQueue(candidates, subs, { overrideFridayDefault: true });
  assert.equal(override.queueEntries.length, 1); // one coalesced email
  assert.equal(override.queueEntries[0].candidateIds.length, 6);
  assert.equal(override.queueEntries[0].groupedCandidateIds.length, 5);
});

test('caps: 1/day and 3/week overflow rolls to Friday', async () => {
  const g = gate();
  const store = g.store;
  // One alert already sent today (IST) -> daily cap.
  await store.ledgerReserve({
    subscriberId: 's-daily', contentKey: 'article:old', type: 'article_alert',
    queueEntryId: 'q-old', createdAt: '2026-12-29T03:30:00Z',
  });
  await store.ledgerUpdate(
    { subscriberId: 's-daily', contentKey: 'article:old', type: 'article_alert' },
    { status: 'sent', sentAt: '2026-12-29T03:30:00Z' },
  );
  const candidate = await approvedArticle(g, 1);
  const daily = await g.buildQueue([candidate], [sub('s-daily', 'every_article')]);
  assert.equal(daily.queueEntries.length, 0);
  assert.equal(daily.deferred[0].reason, 'daily_cap_roll_to_friday');

  // Three alerts Mon-Wed, now Friday -> weekly cap (not daily).
  const fridayGate = createNewsletterGate({
    store: createInMemoryStore(), config: { enabled: true },
    now: () => new Date('2027-01-01T04:30:00Z'), // Fri 10:00 IST
  });
  for (const [i, day] of ['2026-12-28', '2026-12-29', '2026-12-30'].entries()) {
    await fridayGate.store.ledgerReserve({
      subscriberId: 's-weekly-cap', contentKey: `article:old${i}`, type: 'article_alert',
      queueEntryId: `q${i}`, createdAt: `${day}T04:30:00Z`,
    });
    await fridayGate.store.ledgerUpdate(
      { subscriberId: 's-weekly-cap', contentKey: `article:old${i}`, type: 'article_alert' },
      { status: 'sent', sentAt: `${day}T04:30:00Z` },
    );
  }
  const c2 = await approvedArticle(fridayGate, 9);
  const weekly = await fridayGate.buildQueue([c2], [sub('s-weekly-cap', 'every_article')]);
  assert.equal(weekly.queueEntries.length, 0);
  assert.equal(weekly.deferred[0].reason, 'weekly_cap_roll_to_friday');
});

test('quiet hours 22:00-07:00 IST', () => {
  assert.equal(isQuietHoursIst(new Date('2026-12-29T17:00:00Z')), true); // 22:30 IST
  assert.equal(isQuietHoursIst(new Date('2026-12-29T00:30:00Z')), true); // 06:00 IST
  assert.equal(isQuietHoursIst(NOW), false); // 10:00 IST
  assert.equal(
    nextAllowedSendTime(new Date('2026-12-29T17:00:00Z')).toISOString(),
    '2026-12-30T01:30:00.000Z', // 07:00 IST next day
  );
  assert.equal(
    nextAllowedSendTime(new Date('2026-12-29T00:30:00Z')).toISOString(),
    '2026-12-29T01:30:00.000Z', // 07:00 IST same day
  );
});

/* Dispatch ------------------------------------------------------------ */

test('dispatch re-filter: weekly-only in article blast aborts everything', async () => {
  const g = gate();
  const candidate = await approvedArticle(g, 1);
  const both = sub('s-both', 'both');
  const { queueEntries } = await g.buildQueue([candidate], [both]);
  assert.equal(queueEntries.length, 1);
  // Subscriber switches to weekly-only AFTER queue build.
  const switched = { ...both, frequency: 'weekly_only' };
  const provider = fakeProvider();
  const result = await g.dispatchQueue(queueEntries, { 's-both': switched }, {
    provider, subject: 'Hi', html: '<p>done</p>', text: 'done',
  });
  assert.equal(result.aborted, true);
  assert.equal(result.reason, 'weekly_only_in_article_blast');
  assert.equal(result.alertOwner, true);
  assert.equal(provider.calls.length, 0); // fail-closed: nothing sent
});

test('dispatch happy path flips ledger + candidate to sent; retry dedupes', async () => {
  const g = gate();
  const candidate = await approvedArticle(g, 1);
  const every = sub('s-every', 'every_article');
  const { queueEntries } = await g.buildQueue([candidate], [every]);
  const provider = fakeProvider();
  const result = await g.dispatchQueue(queueEntries, { 's-every': every }, {
    provider, subject: 'Hi', html: '<p>done</p>', text: 'done',
  });
  assert.equal(result.sent.length, 1);
  assert.equal(provider.calls.length, 1);
  assert.equal((await g.store.getCandidate(candidate.id)).state, 'sent');
  const ledger = await g.store.ledgerList({ subscriberId: 's-every' });
  assert.equal(ledger[0].status, 'sent');
  assert.ok(ledger[0].sentAt);
  const retry = await g.dispatchQueue(queueEntries, { 's-every': every }, {
    provider, subject: 'Hi', html: '<p>done</p>', text: 'done',
  });
  assert.equal(retry.dropped[0].reason, 'already_sent_ledger_dedupe');
  assert.equal(provider.calls.length, 1);
});

test('placeholder scan blocks dispatch before any provider call', async () => {
  const g = gate();
  const candidate = await approvedArticle(g, 1);
  const every = sub('s-every', 'every_article');
  const { queueEntries } = await g.buildQueue([candidate], [every]);
  const provider = fakeProvider();
  await assert.rejects(
    () => g.dispatchQueue(queueEntries, { 's-every': every }, {
      provider, subject: 'Hi {{first_name}}', html: '<p>{{postal_address}}</p>', text: 'x',
    }),
    PlaceholderError,
  );
  assert.equal(provider.calls.length, 0);
  assert.deepEqual(findPlaceholders('a {{x}} b {{y}} {{x}}'), ['{{x}}', '{{y}}']);
});

test('dispatch during quiet hours defers, sends nothing', async () => {
  const nightGate = createNewsletterGate({
    store: createInMemoryStore(), config: { enabled: true },
    now: () => new Date('2026-12-29T18:00:00Z'), // 23:30 IST
  });
  const provider = fakeProvider();
  const result = await nightGate.dispatchQueue([], {}, { provider, subject: 'x', html: 'x', text: 'x' });
  assert.equal(result.deferred, true);
  assert.equal(result.reason, 'quiet_hours_ist');
  assert.equal(provider.calls.length, 0);
});

/* Suppression --------------------------------------------------------- */

test('suppression: unsubscribe/hard bounce/complaint immediate, soft x3', async () => {
  const g = gate();
  let s = sub('s-1', 'both');
  let out = await g.applySuppressionEvent(s, { type: 'soft_bounce' });
  assert.equal(out.suppressed, false);
  out = await g.applySuppressionEvent(out.subscriber, { type: 'soft_bounce' });
  assert.equal(out.suppressed, false);
  out = await g.applySuppressionEvent(out.subscriber, { type: 'soft_bounce' });
  assert.equal(out.suppressed, true);
  assert.equal(out.record.reason, 'soft_bounce_limit');

  for (const [type, reason] of [
    ['unsubscribe', 'unsubscribed'], ['hard_bounce', 'hard_bounce'], ['complaint', 'complaint'],
  ]) {
    const res = await g.applySuppressionEvent(sub(`s-${type}`, 'both'), { type });
    assert.equal(res.suppressed, true);
    assert.equal(res.record.reason, reason);
  }

  // Suppressed subscriber is excluded at queue build via the mirror,
  // even if the provider snapshot still says active.
  const candidate = await approvedArticle(g, 1);
  const { queueEntries } = await g.buildQueue([candidate], [sub('s-1', 'both')]);
  assert.equal(queueEntries.length, 0);
});

/* Buttondown stub: never reaches fetch -------------------------------- */

test('buttondown stub: disabled or keyless throws before fetch', async () => {
  let fetchCalls = 0;
  const fetchImpl = async () => { fetchCalls += 1; throw new Error('must not be called'); };

  const disabled = createButtondownClient({ enabled: false, apiKey: 'test-key', fetchImpl });
  await assert.rejects(() => disabled.createDraft({ subject: 'x', html: 'x' }), NewsletterDisabledError);

  const keyless = createButtondownClient({ enabled: true, apiKey: undefined, fetchImpl });
  await assert.rejects(() => keyless.createDraft({ subject: 'x', html: 'x' }), ButtondownConfigError);
  await assert.rejects(() => keyless.send({ subject: 'x', html: 'x', text: 'x' }), ButtondownConfigError);

  assert.equal(fetchCalls, 0);
});
