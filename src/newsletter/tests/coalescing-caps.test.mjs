import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planCoalescing, capVerdict, isQuietHoursIst, batchHealth } from '../backend/newsletterGate.mjs';
import { gateOn, approvedArticle, sub, fakeProvider } from './_helpers.mjs';
const at = (iso, id) => ({ id, decidedAt: iso, createdAt: iso });

test('1–5 in 4h window -> one group, default send, banner counts', () => {
  const groups = planCoalescing([at('2026-12-29T04:30:00Z', 'a'), at('2026-12-29T06:00:00Z', 'b')]);
  assert.equal(groups.length, 1); assert.equal(groups[0].defaultAction, 'send');
  assert.match(groups[0].banner, /2 article\(s\) -> 1 coalesced email/);
});
test('>5 in window defaults Friday + requires override; 173-scale too', () => {
  const six = Array.from({ length: 6 }, (_, i) => at('2026-12-29T04:30:00Z', `a${i}`));
  assert.equal(planCoalescing(six)[0].defaultAction, 'friday');
  assert.equal(planCoalescing(six)[0].requiresOverride, true);
  const burst = Array.from({ length: 173 }, (_, i) => at('2026-12-29T04:30:00Z', `a${i}`));
  assert.equal(planCoalescing(burst)[0].defaultAction, 'friday');
});
test('candidates >4h apart form separate windows', () => {
  const groups = planCoalescing([at('2026-12-29T00:00:00Z', 'a'), at('2026-12-29T05:00:00Z', 'b')]);
  assert.equal(groups.length, 2);
});
test('queue: 3 approved articles -> exactly 1 email per subscriber (lead + grouped)', async () => {
  const g = gateOn();
  const cs = [await approvedArticle(g, 1), await approvedArticle(g, 2), await approvedArticle(g, 3)];
  const r = await g.buildQueue(cs, [sub('a', 'both')]);
  assert.equal(r.queueEntries.length, 1);
  assert.equal(r.queueEntries[0].candidateIds.length, 3);
  assert.equal(r.queueEntries[0].groupedCandidateIds.length, 2);
});
test('queue: >5 approved defers to Friday without override; override queues 1 email', async () => {
  const g = gateOn();
  const cs = [];
  for (let i = 1; i <= 6; i++) cs.push(await approvedArticle(g, i));
  const r = await g.buildQueue(cs, [sub('a', 'both')]);
  assert.equal(r.queueEntries.length, 0);
  assert.equal(r.deferred[0].reason, 'over_threshold_default_friday');
  const r2 = await g.buildQueue(cs, [sub('a', 'both')], { overrideFridayDefault: true });
  assert.equal(r2.queueEntries.length, 1); assert.equal(r2.queueEntries[0].candidateIds.length, 6);
});
test('caps: 1/day and 3/week verdicts roll to Friday', () => {
  assert.equal(capVerdict({ today: 0, thisWeek: 0 }).allowed, true);
  assert.equal(capVerdict({ today: 1, thisWeek: 1 }).reason, 'daily_cap_roll_to_friday');
  assert.equal(capVerdict({ today: 0, thisWeek: 3 }).reason, 'weekly_cap_roll_to_friday');
});
test('cap enforced in queue: second article alert same IST day defers', async () => {
  const g = gateOn();
  const subs = [sub('a', 'both')];
  const c1 = await approvedArticle(g, 1);
  const q1 = await g.buildQueue([c1], subs);
  await g.dispatchQueue(q1.queueEntries, { a: subs[0] }, { provider: fakeProvider(), subject: 's', html: 'x', text: 'x' });
  const c2 = await approvedArticle(g, 2);
  const q2 = await g.buildQueue([c2], subs);
  assert.equal(q2.queueEntries.length, 0);
  assert.equal(q2.deferred[0].reason, 'daily_cap_roll_to_friday');
});
test('quiet hours 22:00–07:00 IST boundaries + timezone (not string) + dispatch defers', async () => {
  assert.equal(isQuietHoursIst(new Date('2026-12-29T22:00:00+05:30')), true);
  assert.equal(isQuietHoursIst(new Date('2026-12-29T06:59:00+05:30')), true);
  assert.equal(isQuietHoursIst(new Date('2026-12-29T07:00:00+05:30')), false);
  assert.equal(isQuietHoursIst(new Date('2026-12-29T03:30:00Z')), false); // 09:00 IST
  const g = gateOn(new Date('2026-12-29T23:00:00+05:30'));
  const provider = fakeProvider();
  const r = await g.dispatchQueue([], {}, { provider, subject: 's', html: 'x', text: 'x' });
  assert.equal(r.deferred, true); assert.equal(provider.calls.length, 0);
});
test('batch health: bounce >2% or complaints >0.1% halts; at threshold does not', () => {
  assert.equal(batchHealth({ sent: 1000, bounces: 21 }).halt, true);
  assert.equal(batchHealth({ sent: 1000, bounces: 20 }).halt, false);
  assert.equal(batchHealth({ sent: 1000, complaints: 2 }).halt, true);
  assert.equal(batchHealth({ sent: 0 }).halt, false);
});
