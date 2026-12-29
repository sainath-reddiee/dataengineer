import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eligibility, segmentCounts } from '../backend/newsletterGate.mjs';
import { gateOn, approvedArticle, sub, fakeProvider, NOW } from './_helpers.mjs';
const article = { kind: 'article', deliveryType: 'article_alert', topics: ['snowflake'] };
const issue = { kind: 'issue', deliveryType: 'weekly_digest', topics: [] };

test('weekly_only NEVER article, always Weekly; every_article inverse; both both', () => {
  assert.equal(eligibility(sub('w', 'weekly_only'), article).eligible, false);
  assert.equal(eligibility(sub('w', 'weekly_only'), issue).eligible, true);
  assert.equal(eligibility(sub('e', 'every_article'), article).eligible, true);
  assert.equal(eligibility(sub('e', 'every_article'), issue).eligible, false);
  assert.equal(eligibility(sub('b', 'both'), article).eligible, true);
  assert.equal(eligibility(sub('b', 'both'), issue).eligible, true);
});
test('SPEC: missing/unknown frequency defaults to weekly-only (form promise)', () => {
  assert.equal(eligibility({ id: 'x', status: 'active', topics: [] }, article).eligible, false);
  assert.equal(eligibility(sub('x', 'sometimes'), article).eligible, false);
});
test('topics: mismatch excluded, no-topics=all, Weekly never dropped by topics', () => {
  assert.equal(eligibility(sub('b', 'both', { topics: ['dbt'] }), article).reason, 'topic_mismatch');
  assert.equal(eligibility(sub('b', 'both', { topics: [] }), article).eligible, true);
  assert.equal(eligibility(sub('w', 'weekly_only', { topics: ['dbt'] }), issue).eligible, true);
});
test('unconfirmed/unsubscribed/suppressed/paused get nothing', () => {
  for (const extra of [{ status: 'unconfirmed' }, { status: 'unsubscribed' }, { status: 'suppressed' },
                       { pausedUntil: '2027-01-01T00:00:00Z' }])
    for (const c of [article, issue])
      assert.equal(eligibility(sub('x', 'both', extra), c, { now: NOW }).eligible, false, JSON.stringify(extra));
});
test('queue build excludes weekly-only; segmentCounts labels the exclusion', async () => {
  const g = gateOn();
  const c = await approvedArticle(g);
  const subs = [sub('w', 'weekly_only'), sub('b', 'both'), sub('e', 'every_article')];
  const counts = segmentCounts(subs, c, { now: NOW });
  assert.equal(counts.weeklyOnlyExcluded, 1); assert.equal(counts.articleEligible, 2);
  const r = await g.buildQueue([c], subs);
  assert.deepEqual(r.queueEntries.map(e => e.subscriberId).sort(), ['b', 'e']);
});
test('FAIL-CLOSED dispatch: switch to weekly-only after queue aborts whole blast, provider untouched', async () => {
  const g = gateOn();
  const c = await approvedArticle(g);
  const subs = [sub('a', 'both'), sub('b', 'both')];
  const { queueEntries } = await g.buildQueue([c], subs);
  const provider = fakeProvider();
  const switched = { a: sub('a', 'weekly_only'), b: sub('b', 'both') }; // a changed mind
  const r = await g.dispatchQueue(queueEntries, switched, { provider, subject: 's', html: '<p>x</p>', text: 'x' });
  assert.equal(r.aborted, true); assert.equal(r.reason, 'weekly_only_in_article_blast');
  assert.equal(r.alertOwner, true); assert.equal(provider.calls.length, 0); // b not sent either
});
test('suppressed at dispatch: that entry dropped, others proceed', async () => {
  const g = gateOn();
  const c = await approvedArticle(g);
  const subs = [sub('a', 'both'), sub('b', 'both')];
  const { queueEntries } = await g.buildQueue([c], subs);
  const provider = fakeProvider();
  const r = await g.dispatchQueue(queueEntries,
    { a: sub('a', 'both', { status: 'unsubscribed' }), b: sub('b', 'both') },
    { provider, subject: 's', html: 'x', text: 'x' });
  assert.equal(r.sent.length, 1); assert.equal(r.dropped.length, 1); assert.equal(provider.calls.length, 1);
});
test('suppression events: hard/complaint/unsubscribe immediate; soft at 3', async () => {
  const g = gateOn();
  for (const type of ['hard_bounce', 'complaint', 'unsubscribe'])
    assert.equal((await g.applySuppressionEvent(sub('s', 'both'), { type })).suppressed, true, type);
  let s = sub('soft', 'both');
  for (let i = 1; i <= 2; i++) { const r = await g.applySuppressionEvent(s, { type: 'soft_bounce' }); s = r.subscriber; assert.equal(r.suppressed, false); }
  assert.equal((await g.applySuppressionEvent(s, { type: 'soft_bounce' })).suppressed, true);
});
