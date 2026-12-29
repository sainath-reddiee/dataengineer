import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRANSITIONS, InvalidTransitionError, NewsletterDisabledError } from '../backend/newsletterGate.mjs';
import { gateOn, gateOff, articleInput, approvedArticle, sub, fakeProvider } from './_helpers.mjs';

test('flag OFF (default): publish creates no candidate, queue/dispatch throw', async () => {
  const g = gateOff();
  assert.deepEqual(await g.createCandidate(articleInput()), { created: false, reason: 'disabled' });
  await assert.rejects(() => g.buildQueue([], []), NewsletterDisabledError);
  await assert.rejects(() => g.dispatchQueue([], {}, { provider: fakeProvider() }), NewsletterDisabledError);
});
test('publish without opt-in creates no candidate (never auto-send)', async () => {
  const g = gateOn();
  assert.equal((await g.createCandidate(articleInput(1, { newsletterOptIn: false }))).reason, 'not_opted_in');
  assert.equal((await g.createCandidate(articleInput(1, { newsletterOptIn: undefined }))).created, false);
});
test('backfill / bulk single publish excluded even when opted in (173 guard)', async () => {
  const g = gateOn();
  assert.equal((await g.createCandidate(articleInput(1, { backfill: true }))).reason, 'backfill_excluded');
  assert.equal((await g.createCandidate(articleInput(1, { bulk: true }))).reason, 'bulk_excluded');
});
test('173-post batch: zero per-item candidates by default', async () => {
  const g = gateOn();
  const items = Array.from({ length: 173 }, (_, i) => articleInput(i));
  const r = await g.createCandidatesFromPublishBatch(items);
  assert.equal(r.created.length, 0); assert.equal(r.batchCandidate, null); assert.equal(r.excluded.length, 173);
});
test('bulk batch candidate only when explicitly requested AND opted in', async () => {
  const g = gateOn();
  const items = Array.from({ length: 20 }, (_, i) => articleInput(i));
  assert.equal((await g.createCandidatesFromPublishBatch(items, { explicitlyRequestedBatchCandidate: true })).created.length, 0);
  const r = await g.createCandidatesFromPublishBatch(items, { explicitlyRequestedBatchCandidate: true, newsletterOptIn: true });
  assert.equal(r.created.length, 1); assert.equal(r.created[0].kind, 'batch');
});
test('owner four decisions from pending; history timestamped with actor', async () => {
  for (const d of ['approved_send', 'approved_friday', 'approved_both', 'skipped']) {
    const g = gateOn();
    const { candidate } = await g.createCandidate(articleInput());
    const out = await g.transitionCandidate(candidate.id, d, { actor: 'owner' });
    assert.equal(out.state, d); assert.equal(out.decidedBy, 'owner'); assert.ok(out.decidedAt);
    assert.equal(out.history.at(-1).actor, 'owner');
  }
});
test('anonymous owner decision rejected', async () => {
  const g = gateOn();
  const { candidate } = await g.createCandidate(articleInput());
  await assert.rejects(() => g.transitionCandidate(candidate.id, 'approved_send', {}), /actor is required/);
});
test('SPEC: non-owner actor cannot approve (actor must be owner)', async () => {
  const g = gateOn();
  const { candidate } = await g.createCandidate(articleInput());
  await assert.rejects(() => g.transitionCandidate(candidate.id, 'approved_send', { actor: 'someone-else' }));
});
test('pending cannot jump to queued/sent; sent+skipped terminal; failed retries via queued', async () => {
  const g = gateOn();
  const { candidate } = await g.createCandidate(articleInput());
  await assert.rejects(() => g.transitionCandidate(candidate.id, 'queued', { actor: 'owner' }), InvalidTransitionError);
  await assert.rejects(() => g.transitionCandidate(candidate.id, 'sent', { actor: 'owner' }), InvalidTransitionError);
  const c = await approvedArticle(g, 2);
  await g.transitionCandidate(c.id, 'queued', { actor: 'system' });
  await g.transitionCandidate(c.id, 'failed', { actor: 'system' });
  assert.equal((await g.transitionCandidate(c.id, 'queued', { actor: 'system' })).state, 'queued');
  await g.transitionCandidate(c.id, 'sent', { actor: 'system' });
  await assert.rejects(() => g.transitionCandidate(c.id, 'queued', { actor: 'owner' }), InvalidTransitionError);
  assert.deepEqual(TRANSITIONS.sent, []); assert.deepEqual(TRANSITIONS.skipped, []);
});
test('unapproved (pending/skipped) candidates never queue', async () => {
  const g = gateOn();
  const { candidate } = await g.createCandidate(articleInput());
  const r = await g.buildQueue([candidate], [sub('s1', 'both')]);
  assert.equal(r.queueEntries.length, 0); assert.equal(r.skippedCandidates.length, 1);
});
test('approved_friday article goes to fridayPool, never article-blasted', async () => {
  const g = gateOn();
  const c = await approvedArticle(g, 1, 'approved_friday');
  const r = await g.buildQueue([c], [sub('s1', 'both')]);
  assert.equal(r.queueEntries.length, 0); assert.equal(r.fridayPool.length, 1);
});
