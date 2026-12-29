// Shared fixtures. IDs only, no personal data (backend never persists emails).
import { createNewsletterGate, DEFAULT_CONFIG } from '../backend/newsletterGate.mjs';
export const NOW = new Date('2026-12-29T10:00:00+05:30'); // Tuesday 10:00 IST, outside quiet hours
export const ON = { ...DEFAULT_CONFIG, enabled: true };
export const gateOn = (now = NOW) => createNewsletterGate({ config: { enabled: true }, now: () => now });
export const gateOff = (now = NOW) => createNewsletterGate({ now: () => now }); // flag OFF default
export const sub = (id, frequency, extra = {}) => ({ id, frequency, topics: [], status: 'active', ...extra });
export const articleInput = (n = 1, extra = {}) => ({
  source: 'seed', articleId: `art-${n}`, slug: `article-${n}`, title: `Article ${n}`,
  topics: ['snowflake'], newsletterOptIn: true, ...extra,
});
export async function approvedArticle(gate, n = 1, decision = 'approved_send', extra = {}) {
  const { created, candidate } = await gate.createCandidate(articleInput(n, extra));
  if (!created) throw new Error('fixture candidate not created');
  return gate.transitionCandidate(candidate.id, decision, { actor: 'owner' });
}
export const fakeProvider = (failFor = new Set()) => {
  const calls = [];
  return { calls, async send(msg) {
    calls.push(msg);
    if (failFor.has(msg.subscriber.id)) throw new Error('provider boom');
    return { providerMessageId: `msg-${calls.length}` };
  } };
};
