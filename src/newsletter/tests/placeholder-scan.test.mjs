import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findPlaceholders, assertNoPlaceholders, PlaceholderError } from '../backend/newsletterGate.mjs';
import { gateOn, approvedArticle, sub, fakeProvider } from './_helpers.mjs';

test('clean subject/html/text passes', () =>
  assert.equal(assertNoPlaceholders({ subject: 'Weekly', html: '<p>Hi there</p>', text: 'Hi' }), true));
test('unresolved tag in any part blocks, all tags listed', () => {
  assert.deepEqual(findPlaceholders('Hi {{first_name}}', '{{postal_address}} {{unsubscribe_url}}'),
    ['{{first_name}}', '{{postal_address}}', '{{unsubscribe_url}}']);
  assert.throws(() => assertNoPlaceholders({ html: '<p>{{confirm_url}}</p>' }), PlaceholderError);
});
test('default-syntax tag still unresolved pre-render', () =>
  assert.equal(findPlaceholders('{{first_name|default:"there"}}').length, 1));
test('single braces in CSS/copy do not false-positive; empty parts clean', () => {
  assert.deepEqual(findPlaceholders('<style>.a{color:red}</style>', '', null), []);
});
test('dispatch with placeholder throws before any provider call', async () => {
  const g = gateOn();
  const c = await approvedArticle(g);
  const subs = [sub('a', 'both')];
  const { queueEntries } = await g.buildQueue([c], subs);
  const provider = fakeProvider();
  await assert.rejects(
    () => g.dispatchQueue(queueEntries, { a: subs[0] }, { provider, subject: 's', html: 'Hi {{first_name}}', text: 'x' }),
    PlaceholderError);
  assert.equal(provider.calls.length, 0);
});
test('SPEC: leak words also block (PLACEHOLDER/TODO/example.com/invented 9,000+)', () => {
  for (const s of ['PLACEHOLDER address', 'TODO fix', 'see example.com', '9,000+ subscribers'])
    assert.throws(() => assertNoPlaceholders({ html: s }), PlaceholderError, s);
});
