# Integration — admin approval gate + newsletter form flag

**Agent 5/6 · 29 Dec 2026 · E+D+G approved · FLAG OFF · NO SEND**
Spec: `~/workspace/newsletter-mix-2026-12-29/QA-and-sending-spec.md` §2.4 (gate),
§2.3 (single source of truth / migration), §2.5 (segmentation), §2.6 (coalescing),
§2.8 (double opt-in / anti-abuse). Palette/type: `SHARED-SYSTEM.md`.

Deliverables in this folder:

| File | What it is | Live effect as shipped |
|---|---|---|
| `AdminNewsletterGate.jsx` | Private admin approval UI (candidates, preview, 4 decisions) | None — `enabled` defaults `false`, renders `null` |
| `newsletterFormConfig.js` | Pure form config/validation (provider flag, one-block rule, payload) | None — flag off forces provider `custom` = current behaviour |
| `INTEGRATION.md` | This mapping + regression checks | — |
| `checkpoint.md` | Agent checkpoint / open decisions | — |

Nothing here sends email, signs up a provider, touches Jetpack/custom mode, or
contains a secret. The Buttondown endpoint is an empty config placeholder.

---

## 1. Mapping to what already exists (integrator fills the exact names)

The spec names behaviours, not file paths. Exact component/route/function
identifiers were **not** in the material given to this agent, so they are not
guessed here — the integrator records the real ones in this table before wiring.

| Existing surface (per spec) | This deliverable maps to it as | Integrator to record |
|---|---|---|
| Existing newsletter block component (one per page rule already enforced on site) | Imports `resolveNewsletterFormConfig()` + `buildSubscribePayload()` + block-claim registry from `newsletterFormConfig.js`; keeps rendering/submitting exactly as today while flag is off | Component path: ______ |
| Custom double-opt-in list in `functions.php` (`wp_newsletter_subscribers`, mode-gated publish trigger, 250/day cap) | Provider `custom` — the default and the flag-off forced value. Its honeypot field name + rate limits are copied into `ANTI_ABUSE_CONTRACT` placeholders; server behaviour unchanged | Honeypot field name: ______ · Rate limits: ______ · Live mode (live/test): ______ |
| Jetpack newsletter (defaults to "Everyone" on publish; live config unproven) | **Not touched by this code.** Prerequisite, owner-clicked: Jetpack → send-to-nobody with screenshot proof (spec §2.3 step 2, §2.11 Batch 1) before any flag-on or backfill | Screenshot date: ______ |
| Existing admin (WeeklyDigestPage precedent, §2.4) | `AdminNewsletterGate` mounts as a new private page/route inside that same admin, behind the **same existing auth**. No new login, no public link | Admin route path: ______ · Auth mechanism: ______ |
| Candidate creation: WP publish + seed/git publish (§2.4) | Both paths create a `pending` candidate via the API in §3; neither sends. Bulk/backfill publishes create **no** candidates by default (§2.6 guard) | WP hook: ______ · Seed registration path: ______ |
| Friday Weekly assembly | A `kind: 'weekly-issue'` candidate through the same gate; missed approval = issue slips, never auto-sends (§2.4) | Assembly entry point: ______ |
| G-preferences hosted page (§2.5) | Preference values (`weekly-only` default / `every-article` / `both`, topics) are the same enums exported by `newsletterFormConfig.js` | Preferences route: ______ |

### Admin route requirements (server-side, before the component renders)

1. Existing admin authentication + authorisation enforced at the route/API.
   The component is not a security boundary and must never be reachable
   logged-out or from a public page.
2. `X-Robots-Tag: noindex, nofollow, noarchive` response header **and**
   matching robots meta (`ADMIN_ROUTE_META` in the JSX). A React component
   cannot set response headers — wire this at the route.
3. Preview endpoint (`previewUrl`) is authenticated, same-origin, and serves
   the final email HTML with preview chrome stripped. The iframe is
   `sandbox=""` (no scripts/forms/popups/top-navigation).
4. No subscriber email addresses in the gate UI, logs, or URLs. Counts only.

### Form block requirements

1. Exactly **one** block per page: first block claims the slot via
   `createNewsletterBlockRegistry()` (one registry per request/render pass on
   the server; the shared instance only for a single client page lifecycle).
   A second block renders nothing.
2. Honeypot input: existing field name, visually hidden, `aria-hidden`,
   `tabIndex={-1}`, `autoComplete="off"`. Server silently drops filled
   honeypots and enforces the existing rate limit — in **both** provider
   modes, unchanged from today.
3. Double opt-in in both modes: signup created `pending`, receives only the
   confirmation email, nothing else until confirm click; unconfirmed rows
   deleted after expiry. **Expiry is an open owner decision** (48h proposed
   in config vs 7 days in the G mock, spec §2.8) — copy and server must
   agree before flag-on.
4. Source tag on every signup (`homepage|article|practice|dictionary|
   stackpile|medium`, else `other`) for growth reporting (§2.5).
5. Frequency default `weekly-only`; topics optional, none = all topics (§2.5).
6. Buttondown mode (future, flag-on only): public form endpoint from
   env/config (`buttondownFormEndpoint`) — **never an API key in the
   browser**. Endpoint format unverified until the Batch 2 capability gate
   (§2.2); do not hard-code a guessed URL. Missing/secret-looking endpoint
   falls back to `custom` with a warning code, never a half-switch.

---

## 2. Flag semantics (fail-closed)

```
NEWSLETTER_MIX_ENABLED = false   (newsletterFormConfig.js, shipped state)
  => form provider forced to "custom" whatever else is configured
  => AdminNewsletterGate enabled={false} renders null
  => no Buttondown endpoint is exposed, no sample data exists in the page
```

Turning the flag on is a separate owner-approved change, sequenced after
spec §2.11 Batches 1–4 (Jetpack freeze → provider/domain → templates →
migration). It is **not** part of integrating these files. Rollback at any
point: flag off (forms revert to `custom`, gate disappears); Jetpack stays
send-to-nobody regardless (§2.3 step 8).

---

## 3. API contract the integrator implements

Shapes are normative in the `AdminNewsletterGate.jsx` header. Minimum API:

```
GET  <admin>/newsletter/candidates
  -> { candidates: Candidate[], coalescing: { approvedInWindow, windowHours, threshold } }
     segmentCounts computed server-side: topic-matched, confirmed,
     not suppressed, not already in the send ledger for that article.
     weeklyOnlyExcluded counted separately as proof of the §2.5 promise.
     If counts cannot be computed, return segmentCounts: null —
     the UI then disables decisions instead of guessing.

POST <admin>/newsletter/candidates/:id/decision
  body: { decision: 'send-now'|'add-to-friday'|'both'|'skip',
          coalescingOverride: boolean }
  -> updated Candidate (status per state machine below)
```

Server obligations on a decision (spec §2.4–§2.6, none of this is in the UI):

- State machine `pending → approved_send | approved_friday | approved_both |
  skipped → queued → sent | failed`; every transition timestamped, actor=owner.
  Reject decisions on non-`pending` candidates (idempotent, no double-send).
- Send ledger `(subscriber, article_id|issue_id, type, sent_at)` unique,
  written at queue build, checked before any retry. Same article to the same
  person twice must be impossible, including "Both" (alerted readers get a
  one-line "also this week" link in the Weekly, never the full card again).
- Queue build **and** dispatch both re-filter: a weekly-only address in an
  article blast aborts the send and alerts the owner (fail-closed, §2.5).
  Switching to weekly-only stops a pending blast.
- Coalescing: 4h window (owner-tunable); approved article candidates merge
  into one email per subscriber. `approvedInWindow > 5` ⇒ UI banner +
  Friday default; `send-now`/`both` accepted only with
  `coalescingOverride: true` from the explicit override checkbox.
- Caps: ≤1 article alert/day, ≤3/week per subscriber; overflow rolls to
  Friday and is labelled in the preview (`capNote`). Quiet hours
  22:00–07:00 IST; Friday digest 08:00–10:00 IST; alert + digest never the
  same morning for "Both" readers.
- Transactional mail (confirm, welcome, preference receipt) is exempt from
  the gate; win-back is a campaign and goes through it.
- Pre-send placeholder scan: unresolved `{{…}}` in rendered HTML blocks the
  send (§1.4/§2.9). Counts in copy re-verified live at send time.

---

## 4. Regression checks — flag OFF (run before/after integrating, all must pass)

These prove integration changed nothing live. Label results
written / pushed / live / seen-on-phone separately, per site rules.

**Form (public pages)**
- [ ] Newsletter block renders identically to before on homepage, an article,
      a practice page and a dictionary page (desktop + phone screenshots).
- [ ] Exactly one block per page; a test page with two blocks shows one form.
- [ ] Submit with owner/test address → same endpoint as before (`custom`),
      same pending → confirm → welcome flow, same copy incl. expiry wording.
- [ ] Honeypot filled (scripted) → silently dropped, no subscriber row.
- [ ] Rate limit: repeated submits hit the existing limit with the generic
      message; limit value unchanged from before integration.
- [ ] Network tab: **zero** requests to any Buttondown domain; no endpoint,
      API key or `[DEV SAMPLE]` string in page source or JS bundle
      (`grep -ri "buttondown\|DEV SAMPLE" <built assets>` → no matches
      beyond, at most, inert config identifiers the owner accepts; the
      endpoint value itself must be absent).
- [ ] Source tag + default `weekly-only` recorded on the test signup.

**Admin**
- [ ] Gate route logged-out → existing admin auth challenge/redirect, no
      candidate data in the response.
- [ ] Gate route logged-in with flag off → renders nothing (no list, no
      sample rows, no preview iframe).
- [ ] `X-Robots-Tag: noindex, nofollow, noarchive` present on the route;
      route absent from sitemap and from all public navigation/footer.
- [ ] Existing admin pages (incl. WeeklyDigestPage) unchanged.

**Sending safety (unchanged by this integration — verify, don't assume)**
- [ ] No email sent during the whole integration test except the owner's own
      double-opt-in test messages.
- [ ] Jetpack audience/mode and custom mode exactly as before integration
      (this work must not flip either); backfill guard state unchanged.
- [ ] Publishing a test article (WP and seed path) sends nothing.

**Accessibility (gate, when previewed locally with dev sample)**
- [ ] Full keyboard path: preview toggle → decision → confirm/cancel, with
      visible focus ring; `aria-pressed` on Desktop/Phone toggle.
- [ ] Buttons ≥44px tall; status/banner announced (`role="status"/"alert"`).
- [ ] Phone width (390px): cards stack, preview iframe scrolls internally,
      no horizontal page overflow. Owner phone check still owed before any
      flag-on — local rendering is not proof.

---

## 5. Later, flag-ON sequence (not authorised by this deliverable)

1. Spec §2.11 Batch 1: Jetpack send-to-nobody screenshot, custom mode/parity
   confirmed, backfill guard verified.
2. Batch 2: owner Buttondown account, capability gate, DNS SPF/DKIM/DMARC,
   from/reply/postal constants, seed sends + header check.
3. Batch 3: templates productionised (P0 fluid/dark fixes, chrome stripped,
   plain-text parts, placeholder scan), owner seed + phone check.
4. Batch 4: list migration (§2.3 clean/dedupe/suppress/import, weekly-only
   default, source tags), form endpoint swap, confirm→welcome→preferences→
   unsubscribe end-to-end on owner address.
5. Only then: `NEWSLETTER_MIX_ENABLED = true`, provider `buttondown` +
   endpoint in config, gate mounted `enabled` in admin, first sends through
   the gate per Batch 6. Each step serialised, owner-approved, labelled
   written/pushed/live/seen-on-phone.

Open owner decisions blocking flag-on: confirm-link expiry 48h vs 7 days;
re-confirmation of imported subscribers; postal address; from/reply mailbox;
sponsor price reconciliation. (Spec §2.12.)
