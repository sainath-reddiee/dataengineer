/**
 * newsletterFormConfig.js — DataEngineer Hub newsletter (E+D+G mix)
 * Agent 5/6 · 29 Dec 2026 · FLAG OFF · NO SEND
 *
 * Source spec: ~/workspace/newsletter-mix-2026-12-29/QA-and-sending-spec.md
 *   §2.3 single source of truth / migration, §2.5 segmentation + source
 *   tagging, §2.8 double opt-in + honeypot/rate-limit carry-over.
 * Shared system: ~/workspace/newsletter-mix-2026-12-29/SHARED-SYSTEM.md
 *
 * This module is PURE CONFIG + VALIDATION. It performs no network call,
 * holds no secret, and changes no live behaviour by itself. The existing
 * newsletter block imports the resolved config and keeps submitting exactly
 * as it does today while the flag is off.
 *
 * HARD RULES ENCODED HERE
 * 1. Flag OFF (default) => provider is forced to "custom" (current
 *    behaviour), whatever any other setting says. Fail-closed.
 * 2. Provider "buttondown" is reachable only when the flag is ON *and* a
 *    non-empty public form endpoint is configured. Missing endpoint =>
 *    fall back to "custom" with a warning code, never a half-switch.
 * 3. Exactly ONE newsletter block per page (existing site rule). See the
 *    claim registry below; a second claim on the same page is refused.
 * 4. Double opt-in always: a signup is "pending" and receives nothing
 *    (except the confirmation email) until the confirm link is clicked.
 * 5. No secret in client config. A Buttondown *form endpoint* is public;
 *    a Buttondown *API key* is a server secret and must never appear here,
 *    in env vars shipped to the browser, or in this repo.
 */

// ---------------------------------------------------------------------------
// Flag + provider
// ---------------------------------------------------------------------------

/** Master flag for the E+D+G newsletter mix. OFF until the owner flips it. */
export const NEWSLETTER_MIX_ENABLED = false;

/** The only two providers. "custom" = today's functions.php double-opt-in list. */
export const NEWSLETTER_PROVIDERS = Object.freeze(['custom', 'buttondown']);

/**
 * Default provider = "custom" = current behaviour. Switching this string
 * alone does nothing while NEWSLETTER_MIX_ENABLED is false (rule 1).
 */
export const DEFAULT_NEWSLETTER_PROVIDER = 'custom';

/**
 * Name of the (public, non-secret) config/env value that will hold the
 * Buttondown form endpoint once the owner has an account (spec §2.2/§2.12).
 * The endpoint format is UNVERIFIED until the Batch 2 capability gate —
 * do not hard-code a guessed Buttondown URL anywhere.
 */
export const BUTTONDOWN_ENDPOINT_CONFIG_KEY = 'buttondownFormEndpoint';

// ---------------------------------------------------------------------------
// Preferences (spec §2.5) — weekly-only is the default and a hard promise
// ---------------------------------------------------------------------------

export const FREQUENCY_WEEKLY_ONLY = 'weekly-only';
export const FREQUENCY_EVERY_ARTICLE = 'every-article';
export const FREQUENCY_BOTH = 'both';

export const FREQUENCY_OPTIONS = Object.freeze([
  Object.freeze({
    value: FREQUENCY_WEEKLY_ONLY,
    label: 'Weekly only',
    description: 'One email on Friday. Nothing else.',
    articleAlerts: false,
    fridayWeekly: true,
  }),
  Object.freeze({
    value: FREQUENCY_EVERY_ARTICLE,
    label: 'Every article',
    description: 'A short email when a matching guide is published.',
    articleAlerts: true,
    fridayWeekly: false,
  }),
  Object.freeze({
    value: FREQUENCY_BOTH,
    label: 'Both',
    description: 'Article alerts plus the Friday Weekly (never the same card twice).',
    articleAlerts: true,
    fridayWeekly: true,
  }),
]);

/** Default for every new/imported subscriber: the promise the forms made. */
export const DEFAULT_FREQUENCY = FREQUENCY_WEEKLY_ONLY;

/** Topic checkboxes (spec §2.5). No topics selected = all topics. */
export const NEWSLETTER_TOPICS = Object.freeze([
  'snowflake',
  'dbt',
  'airflow',
  'sql',
  'spark',
  'kafka',
  'aws',
]);

export const NO_TOPICS_MEANS_ALL_TOPICS = true;

// ---------------------------------------------------------------------------
// Source tagging (spec §2.5: provable growth reporting)
// ---------------------------------------------------------------------------

/** Allowed signup sources. Anything else is normalised to "other". */
export const SIGNUP_SOURCES = Object.freeze([
  'homepage',
  'article',
  'practice',
  'dictionary',
  'stackpile',
  'medium',
  'other',
]);

export function normaliseSourceTag(source) {
  const value = typeof source === 'string' ? source.trim().toLowerCase() : '';
  return SIGNUP_SOURCES.includes(value) ? value : 'other';
}

export function normaliseTopics(topics) {
  if (!Array.isArray(topics)) return [];
  const seen = new Set();
  for (const topic of topics) {
    const value = typeof topic === 'string' ? topic.trim().toLowerCase() : '';
    if (NEWSLETTER_TOPICS.includes(value)) seen.add(value);
  }
  return [...seen];
}

export function normaliseFrequency(frequency) {
  const value = typeof frequency === 'string' ? frequency.trim().toLowerCase() : '';
  return FREQUENCY_OPTIONS.some((option) => option.value === value)
    ? value
    : DEFAULT_FREQUENCY;
}

// ---------------------------------------------------------------------------
// Double opt-in + anti-abuse contract (spec §2.8)
// ---------------------------------------------------------------------------

/**
 * PROPOSED default only — OWNER DECISION STILL OPEN.
 * Spec §2.8: Round 1 rules say confirm links expire in 48h, the G mock says
 * 7 days. "Pick one, make copy + code agree." 48 is recorded here as the
 * proposal; the integrator must get the owner's pick and set copy + server
 * expiry to the same value before the flag is turned on. Unconfirmed
 * signups receive nothing else and are deleted after expiry.
 */
export const PROPOSED_CONFIRM_EXPIRY_HOURS = 48;
export const CONFIRM_EXPIRY_OWNER_DECISION_REQUIRED = true;

export const DOUBLE_OPT_IN = Object.freeze({
  required: true,
  initialStatus: 'pending', // inactive until confirm click
  confirmedStatus: 'confirmed',
  proposedConfirmExpiryHours: PROPOSED_CONFIRM_EXPIRY_HOURS,
  expiryDecisionRequired: CONFIRM_EXPIRY_OWNER_DECISION_REQUIRED,
  deleteUnconfirmedAfterExpiry: true,
  // Confirmation token links carry NO UTM parameters (spec §2.9).
  utmOnConfirmLink: false,
});

/**
 * Honeypot + rate-limit: PRESERVED CONTRACT, not new values.
 * The current custom form already has honeypot + rate-limit logic
 * (spec §2.8: "carried over from current custom form logic"). The exact
 * existing field name and limits were not in the spec given to this agent,
 * so they are NOT invented here. The integrator must copy the live values
 * into the two placeholders below (see INTEGRATION.md) and keep the server
 * behaviour identical in both provider modes:
 *   - honeypot filled  => server silently drops the submission
 *                         (respond as if accepted; never tip off the bot)
 *   - rate limit hit   => server rejects; client shows a generic retry
 *                         message and does not reveal the limit
 * Client-side config can only declare the contract; enforcement is server-side
 * and must be regression-tested flag-off (INTEGRATION.md checklist).
 */
export const ANTI_ABUSE_CONTRACT = Object.freeze({
  honeypot: Object.freeze({
    // TODO(integrator): replace with the EXISTING live honeypot field name.
    fieldName: '__newsletter_hp_TODO_MATCH_EXISTING',
    hiddenFromHumans: true, // visually hidden, aria-hidden, tabIndex -1
    autoComplete: 'off',
    serverActionWhenFilled: 'silent-drop',
  }),
  rateLimit: Object.freeze({
    // TODO(integrator): record the EXISTING live limits here for reference;
    // enforcement stays where it is today (server), unchanged by this flag.
    enforcedServerSide: true,
    existingLimitsRecorded: false,
    clientMessageOnLimit: 'Too many attempts. Please try again in a little while.',
  }),
  rejectRoleAndDisposableAddressesServerSide: true,
});

// ---------------------------------------------------------------------------
// Exactly one newsletter block per page (existing site rule)
// ---------------------------------------------------------------------------

export const NEWSLETTER_BLOCK_RULE = Object.freeze({
  maxBlocksPerPage: 1,
  secondBlockBehaviour: 'render-nothing', // never a duplicate form
});

/**
 * Per-page claim registry. The existing block component claims its slot on
 * render/mount; a second block on the same page gets `false` and must
 * render nothing. Keyed by page id so SPA route changes can release.
 *
 * SSR note: create one registry per request/render pass — never share a
 * module-level registry across requests. `createNewsletterBlockRegistry()`
 * is the safe entry point; the shared instance below is for a single
 * client-side page lifecycle only.
 */
export function createNewsletterBlockRegistry() {
  const claimedPages = new Set();
  return Object.freeze({
    /** Returns true for the first block on a page, false for any second. */
    claim(pageId) {
      const key = typeof pageId === 'string' && pageId ? pageId : '__current_page__';
      if (claimedPages.has(key)) return false;
      claimedPages.add(key);
      return true;
    },
    release(pageId) {
      const key = typeof pageId === 'string' && pageId ? pageId : '__current_page__';
      claimedPages.delete(key);
    },
    isClaimed(pageId) {
      const key = typeof pageId === 'string' && pageId ? pageId : '__current_page__';
      return claimedPages.has(key);
    },
  });
}

export const newsletterBlockRegistry = createNewsletterBlockRegistry();

// ---------------------------------------------------------------------------
// Config resolution (fail-closed)
// ---------------------------------------------------------------------------

/**
 * Resolve the effective form config from integrator-supplied overrides.
 *
 * @param {object} [overrides]
 * @param {boolean} [overrides.mixEnabled]        defaults to the flag above
 * @param {string}  [overrides.provider]          'custom' | 'buttondown'
 * @param {string}  [overrides.buttondownFormEndpoint]
 *        Public form endpoint from env/config (NOT a secret, NOT an API key).
 *        Placeholder until the owner creates the Buttondown account.
 * @returns {Readonly<object>} resolved config incl. `warnings: string[]`
 */
export function resolveNewsletterFormConfig(overrides = {}) {
  const warnings = [];
  const mixEnabled = overrides.mixEnabled === true
    ? true
    : overrides.mixEnabled === false
      ? false
      : NEWSLETTER_MIX_ENABLED;

  const requestedProvider = NEWSLETTER_PROVIDERS.includes(overrides.provider)
    ? overrides.provider
    : DEFAULT_NEWSLETTER_PROVIDER;

  const buttondownFormEndpoint =
    typeof overrides.buttondownFormEndpoint === 'string'
      ? overrides.buttondownFormEndpoint.trim()
      : '';

  let provider = requestedProvider;

  if (!mixEnabled) {
    // Rule 1: flag off => current behaviour, unconditionally.
    if (requestedProvider !== 'custom') {
      warnings.push('provider-forced-to-custom-flag-off');
    }
    provider = 'custom';
  } else if (requestedProvider === 'buttondown' && !buttondownFormEndpoint) {
    // Rule 2: never half-switch to a provider with nowhere to submit.
    warnings.push('buttondown-endpoint-missing-fell-back-to-custom');
    provider = 'custom';
  }

  if (buttondownFormEndpoint && /api[_-]?key|secret|token=/i.test(buttondownFormEndpoint)) {
    // A form endpoint must never carry a credential. Refuse to use it.
    warnings.push('buttondown-endpoint-looks-like-it-carries-a-secret-refused');
    if (provider === 'buttondown') provider = 'custom';
  }

  return Object.freeze({
    mixEnabled,
    provider,
    requestedProvider,
    // Only exposed when actually in use, so flag-off bundles/pages carry
    // no Buttondown endpoint at all.
    buttondownFormEndpoint: provider === 'buttondown' ? buttondownFormEndpoint : '',
    doubleOptIn: DOUBLE_OPT_IN,
    antiAbuse: ANTI_ABUSE_CONTRACT,
    blockRule: NEWSLETTER_BLOCK_RULE,
    defaultFrequency: DEFAULT_FREQUENCY,
    frequencyOptions: FREQUENCY_OPTIONS,
    topics: NEWSLETTER_TOPICS,
    noTopicsMeansAllTopics: NO_TOPICS_MEANS_ALL_TOPICS,
    warnings: Object.freeze(warnings),
  });
}

/** Convenience: the config the site runs with today (flag off, custom). */
export const CURRENT_NEWSLETTER_FORM_CONFIG = resolveNewsletterFormConfig();

// ---------------------------------------------------------------------------
// Payload building (pure; the integrator wires the actual submit)
// ---------------------------------------------------------------------------

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Light client check only — the server/provider validation is authoritative. */
export function isPlausibleEmail(email) {
  return typeof email === 'string' && EMAIL_PATTERN.test(email.trim());
}

/**
 * Build the subscribe payload for the resolved provider.
 * Field names for "custom" are the CONTRACT names; the integrator maps them
 * onto the existing form's real field names if they differ (INTEGRATION.md)
 * without changing what the server receives today.
 *
 * @returns {{ok:true, provider:string, endpoint:string, fields:object}
 *          | {ok:false, error:string}}
 *   endpoint is '' for "custom" (existing same-site endpoint, unchanged)
 *   and the configured public form endpoint for "buttondown".
 */
export function buildSubscribePayload(config, input = {}) {
  const resolved = config && typeof config === 'object'
    ? config
    : CURRENT_NEWSLETTER_FORM_CONFIG;

  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  if (!isPlausibleEmail(email)) {
    return { ok: false, error: 'invalid-email' };
  }

  const honeypotValue = typeof input.honeypotValue === 'string' ? input.honeypotValue : '';

  const fields = {
    email,
    frequency: normaliseFrequency(input.frequency),
    topics: normaliseTopics(input.topics),
    source: normaliseSourceTag(input.source),
    // Double opt-in: always created pending, in both provider modes.
    status: DOUBLE_OPT_IN.initialStatus,
    // Honeypot travels with the payload so the server contract is preserved
    // identically whichever provider is active.
    [ANTI_ABUSE_CONTRACT.honeypot.fieldName]: honeypotValue,
  };

  return {
    ok: true,
    provider: resolved.provider,
    endpoint: resolved.provider === 'buttondown' ? resolved.buttondownFormEndpoint : '',
    fields,
  };
}
