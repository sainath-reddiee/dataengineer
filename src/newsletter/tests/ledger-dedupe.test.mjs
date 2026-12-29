import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDigestItems } from '../backend/newsletterGate.mjs';
import { gateOn, approvedArticle, sub, fakeProvider } from './_helpers.mjs';
const send = (g, entries, subs, provider) =>
  g.dispatchQueue(entries, Object.fromEntries(subs.map(s => [s.id, s])), { provider, subject: 's', html: 'x', text: 'x' });

test('same article queued twice to same subscriber -> one entry (ledger reserve)', async () => {
  const g = gateOn();
  const c = await approvedArticle(g);
  const subs = [sub('a', 'both')];
  const first = await g.buildQueue([c], subs);
  assert.equal(first.queueEntries.length, 1);
  const again = await g.buildQueue([{ ...c, state: 'approved_send' }], subs);
  assert.equal(again.queueEntries.length, 0); // already reserved
});
test('retry after dispatch: already-sent entry skipped, provider not re-called', async () => {
  const g = gateOn();
  const c = await approvedArticle(g);
  const subs = [sub('a', 'both')];
  const { queueEntries } = await g.buildQueue([c], subs);
  const provider = fakeProvider();
  assert.equal((await send(g, queueEntries, subs, provider)).sent.length, 1);
  const retry = await send(g, queueEntries, subs, provider);
  assert.equal(retry.sent.length, 0); assert.equal(retry.dropped[0].reason, 'already_sent_ledger_dedupe');
  assert.equal(provider.calls.length, 1);
});
test('provider failure marks ledger failed; retry reuses row and can succeed once', async () => {
  const g = gateOn();
  const c = await approvedArticle(g);
  const subs = [sub('a', 'both')];
  const { queueEntries } = await g.buildQueue([c], subs);
  const failing = fakeProvider(new Set(['a']));
  assert.equal((await send(g, queueEntries, subs, failing)).failed.length, 1);
  const ok = fakeProvider();
  assert.equal((await send(g, queueEntries, subs, ok)).sent.length, 1);
  assert.equal((await send(g, queueEntries, subs, ok)).sent.length, 0);
  assert.equal(ok.calls.length, 1);
});
test('"Both" digest: alerted article = one-line, fresh = full card; weekly-only all full', async () => {
  const g = gateOn();
  const c1 = await approvedArticle(g, 1); const c2 = await approvedArticle(g, 2);
  const both = sub('b', 'both');
  const { queueEntries } = await g.buildQueue([c1], [both]); // alert only c1
  await send(g, queueEntries, [both], fakeProvider());
  const ledger = await g.store.ledgerList();
  const d = buildDigestItems([c1, c2], both, ledger);
  assert.deepEqual(d.alsoThisWeek.map(i => i.articleId), ['art-1']);
  assert.deepEqual(d.fullCards.map(i => i.articleId), ['art-2']);
  const w = buildDigestItems([c1, c2], sub('w', 'weekly_only'), ledger);
  assert.equal(w.fullCards.length, 2); assert.equal(w.alsoThisWeek.length, 0);
});
test('different subscribers / articles are distinct ledger rows', async () => {
  const g = gateOn();
  const c1 = await approvedArticle(g, 1); const c2 = await approvedArticle(g, 2);
  const r = await g.buildQueue([c1, c2], [sub('a', 'both'), sub('b', 'both')]);
  assert.equal(r.queueEntries.length, 2); // coalesced: 1 email each, 2 articles inside
  assert.equal((await g.store.ledgerList()).length, 4);
});
