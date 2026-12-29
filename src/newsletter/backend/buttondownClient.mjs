/**
 * Buttondown API client STUB — env-only key, injectable fetch, never called
 * in tests and never called at all while the build flag is off.
 *
 * Safety properties:
 *  - The API key is read ONLY from process.env.BUTTONDOWN_API_KEY (or passed
 *    explicitly by the integrator from a secret store). No key is committed,
 *    logged, or included in any error message.
 *  - `enabled` defaults to false (NEWSLETTER_V2_ENABLED=false): every method
 *    throws NewsletterDisabledError BEFORE touching fetch.
 *  - No key configured -> throws a config error before touching fetch.
 *  - `fetchImpl` is injectable so integrator tests can stub the network.
 *
 * Capability gate (spec §2.2) still owed before wiring real sends: confirm
 * in Buttondown docs/account — tags + subscriber metadata, draft/scheduled
 * sends via API, webhooks (subscribe/unsubscribe/bounce/complaint), merge
 * variables, List-Unsubscribe one-click, suppression handling, export.
 * Endpoint paths below are therefore marked TODO-verify and must be checked
 * against current Buttondown API docs at integration time; nothing here
 * asserts they are final.
 */

import { NewsletterDisabledError } from './newsletterGate.mjs';

export class ButtondownConfigError extends Error {
  constructor() {
    super('BUTTONDOWN_API_KEY is not configured (env-only); refusing to call Buttondown.');
    this.name = 'ButtondownConfigError';
    this.code = 'BUTTONDOWN_NOT_CONFIGURED';
  }
}

export function createButtondownClient({
  enabled = false,
  apiKey = process.env.BUTTONDOWN_API_KEY,
  fetchImpl = globalThis.fetch,
  baseUrl = 'https://api.buttondown.email/v1', // TODO-verify against docs
} = {}) {
  async function request(method, path, body) {
    if (!enabled) throw new NewsletterDisabledError('call the Buttondown API');
    if (!apiKey) throw new ButtondownConfigError();
    if (typeof fetchImpl !== 'function') throw new TypeError('fetchImpl is required');
    const response = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Token ${apiKey}`, // TODO-verify auth scheme in docs
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      // Never echo the key or request headers in errors.
      throw new Error(`Buttondown API ${method} ${path} failed: HTTP ${response.status}`);
    }
    return response.status === 204 ? null : response.json();
  }

  return {
    /** Create a draft email in Buttondown (does not send). TODO-verify path/payload. */
    createDraft: ({ subject, html, text }) => request('POST', '/emails', {
      subject, body: html, secondary_body: text, status: 'draft',
    }),

    /** Send a previously created draft. TODO-verify path/payload. */
    sendDraft: (emailId) => request('POST', `/emails/${encodeURIComponent(emailId)}/send`, {}),

    /**
     * Provider-sender adapter for newsletterGate.dispatchQueue().
     * NOTE: per-subscriber dispatch is the gate's model (ledger/caps/dedupe);
     * at integration, decide draft-per-segment vs per-subscriber send based
     * on verified Buttondown capabilities (tags/segments). Until then this
     * throws via the disabled/config guards above and sends nothing.
     */
    async send({ subject, html, text }) {
      const draft = await this.createDraft({ subject, html, text });
      const sent = await this.sendDraft(draft.id);
      return { providerMessageId: sent?.id ?? draft.id };
    },

    /** List subscribers (snapshot source for queue build). TODO-verify pagination. */
    listSubscribers: () => request('GET', '/subscribers'),
  };
}
