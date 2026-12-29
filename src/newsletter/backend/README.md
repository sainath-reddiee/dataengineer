# Newsletter gate / ledger / coalescing backend — DataEngineer Hub E+D+G

**Status: built locally, flag OFF, nothing wired, nothing sent.** No provider
signup, no DNS change, no Jetpack/custom-mode change, no repo push. This is
the provider-agnostic logic layer from `QA-and-sending-spec.md` §2.4–2.8,
ready for an integrator to wire behind the flag. E+D+G mix approved by owner
29 Dec 2026; approval of the mix is not approval to send — every send still
needs the per-candidate owner decision this module enforces.

## Files

| File | What |
|---|---|
| `newsletterGate.mjs` | Core: candidate creation (+173 guard), state machine, segmentation/topics, coalescing/caps/quiet hours, queue build, ledger dedupe, Both-digest split, fail-closed dispatch, suppression events, placeholder scan |
| `store.mjs` | Store interface + in-memory implementation + WP adapter decision (below) |
| `buttondownClient.mjs` | Buttondown API **stub**: key only from `process.env.BUTTONDOWN_API_KEY`, injectable `fetch`, throws before any network call while disabled/keyless. Endpoint paths marked TODO-verify |
| `index.mjs` | Re-exports |
| `newsletterGate.test.mjs` | 23 tests, `node --test`, fake ids only, Buttondown never reaches fetch |
| `package.json` | `type: module`, zero dependencies, Node ≥18 |

Run: `node --test newsletterGate.test.mjs` → 23/23 pass (29 Dec 2026).

## The flag

`NEWSLETTER_V2_ENABLED=false` is the default everywhere:

- `DEFAULT_CONFIG.enabled === false`; `createNewsletterGate()` defaults off.
- Flag off → `createCandidate` returns `{created:false, reason:'disabled'}`
  (publishing never breaks), `buildQueue`/`dispatchQueue` throw
  `NewsletterDisabledError`, Buttondown client throws before `fetch`.
- Integrator: read the flag from ONE place (PHP constant / env
  `NEWSLETTER_V2_ENABLED`), pass `enabled` explicitly, and early-return in
  every hook/route/cron below when it is not exactly `true`. Flip it only at
  cutover (spec Batch 6), after Batch 1 safety (Jetpack send-to-nobody) and
  the Buttondown capability gate (§2.2).

## Rules implemented (spec map)

- **§2.4 Approval gate.** Publishing creates a *candidate*, never a send.
  State machine `pending → approved_send | approved_friday | approved_both |
  skipped → queued → sent | failed` (+ `failed → queued` retry reusing the
  ledger row). Invalid transitions throw `InvalidTransitionError`; owner
  decisions require an `actor`; every transition is timestamped in
  `candidate.history`. Friday issue uses the same gate — missed approval =
  issue slips, never auto-sends. Transactional mail (confirm/welcome/
  preference receipt) is exempt and lives outside this module.
- **Candidate creation, both paths.** `createCandidate()` accepts WP input
  (`{source:'wp', postId, slug, title, excerpt, topics, newsletterOptIn}`)
  and seed/git input (`{source:'seed'|'git', slug/articleId, …}`) — seed
  publishes do not need a WP backfill to reach readers.
  **Opt-in per publish:** no `newsletterOptIn:true` → no candidate.
- **§2.6 173-post guard.** `createCandidatesFromPublishBatch()`: batch
  `>5` items OR any `backfill`/`bulk` flag → **zero** per-item candidates;
  exactly one `kind:'batch'` candidate only when
  `explicitlyRequestedBatchCandidate:true` **and** `newsletterOptIn:true`.
  Small batches create candidates only for opted-in items.
- **§2.5 Segmentation.** `weekly_only` (default) never gets article alerts;
  `every_article` never gets the digest; `both` gets both, deduped.
  `segmentCounts()` gives the preview numbers (every-article / both /
  weekly-only-excluded / topic-mismatch / suppressed / unconfirmed).
  Topics: none selected = all topics; digest is never topic-dropped.
- **Fail-closed dispatch re-filter.** `dispatchQueue()` re-checks current
  subscriber snapshots: any weekly-only address in an article blast aborts
  the **whole** dispatch (`aborted:true, reason:'weekly_only_in_article_blast',
  alertOwner:true`) before any provider call. Suppressed/inactive at
  dispatch drops that entry only.
- **Ledger dedupe.** Unique `(subscriberId, contentKey, type)` where
  `contentKey = article:<id> | issue:<id> | batch:<id>`; reserved at queue
  build, flipped `sent`/`failed` at dispatch, checked before retry — same
  article to same person twice is impossible incl. coalescing/Both/retries.
  `buildDigestItems()` splits a Both reader's digest into full cards vs
  one-line "also this week" for already-alerted articles.
- **§2.6 Coalescing + caps.** `planCoalescing()`: 4h windows anchored at
  first approval → one email per subscriber (lead full card + grouped list).
  `>5` in a window → `defaultAction:'friday'`, `requiresOverride:true`;
  queue build defers unless `overrideFridayDefault:true` (explicit owner
  click). Caps ≤1 article-alert/day, ≤3/week per subscriber (IST day,
  Monday-start IST week; one coalesced email counts once); overflow defers
  with `*_cap_roll_to_friday`. Both + digest already sent today (IST) →
  alert folds to Friday. Quiet hours 22:00–07:00 IST: queue entries carry
  `notBefore` = next 07:00 IST; dispatch inside quiet hours defers, sends
  nothing. (Integrator still owns: Fri 08:00–10:00 IST digest scheduling,
  ≤50/min dispatch throttle, `batchHealth()` pause at bounce >2% /
  complaints >0.1%.)
- **§2.8 Suppression.** `applySuppressionEvent()`: unsubscribe / hard
  bounce / complaint suppress immediately and permanently; soft bounce
  suppresses at 3. Suppression mirror is checked at queue build and
  dispatch, so it survives provider export/import.
- **Placeholder scan.** `assertNoPlaceholders()` blocks dispatch if any
  `{{…}}` remains in subject/html/text (`PlaceholderError`, no provider call).

Subscriber snapshots come from the provider (list of record) at queue-build
and dispatch time: `{id, frequency, topics, status, softBounceCount?,
pausedUntil?}`. This module stores provider ids only — never email
addresses in the ledger.

## Store decision (smallest fit for WP + React / Cloudflare)

**Decision: WordPress custom tables behind the same store interface**
(schema in `store.mjs` header): `wp_dehub_nl_candidates`,
`wp_dehub_nl_ledger` (UNIQUE `subscriber_key, content_key, type`),
`wp_dehub_nl_suppressions`, created via `dbDelta()` from a small
`inc/newsletter-v2.php`.

- Why WP: admin UI, auth/capabilities, nonces and the publish hook already
  exist there; seed/git registers candidates through one authenticated REST
  route; volume is tiny (candidates/week, ledger = subscribers × sends).
  The React/Cloudflare front end needs no change — this is admin + cron only.
- Why not Cloudflare D1/Workers: a second auth surface, second admin and
  cross-system sync for no benefit at this scale. Revisit only if dispatch
  volume or multi-site needs grow (then port the interface, logic unchanged).
- Caveat: WP-Cron is traffic-triggered on Hostinger — drive dispatch from a
  real host cron (every 5 min) hitting `wp-cron.php` or the dispatch route.
- The JS modules here are the reference implementation + test oracle; the
  integrator either ports the rules to PHP against these tables (keeping the
  test cases as the spec) or runs this module as a small Node service the WP
  layer calls. Do not implement the rules twice without the shared tests.

## Integration map (integrator — exact hooks/files, all behind the flag)

Nothing below is done yet. Serialised, owner-approved per batch (spec §2.11).

1. **Flag + tables** — create `wp-content/themes/<theme>/inc/newsletter-v2.php`
   (uploaded via Hostinger File Manager, backup kept; **never** edit
   `functions.php` in the Theme Editor — `functions.php` gets one
   `require_once` line only). Define `NEWSLETTER_V2_ENABLED` default
   `false`; every hook below early-returns unless it is `true`.
   `dbDelta()` the three tables on `after_setup_theme`/`init` (versioned).
2. **WP publish → candidate** — editor meta box (unchecked by default):
   `_dehub_newsletter_opt_in`; backfill/import tooling sets
   `_dehub_newsletter_exclude`. Hook `transition_post_status`
   (`publish` transition only): if flag on + opt-in meta + no exclude meta →
   create candidate (`source:'wp'`). Bulk actions / importers must pass
   `bulk:true`/`backfill:true` so the 173 guard applies — never loop
   per-post candidate creation over a bulk publish.
3. **Seed/git publish → candidate** — REST route
   `POST /wp-json/dehub/v1/newsletter/candidates` (HMAC-signed or WP
   application-password auth; reject when flag off). Seed publish script
   (new `scripts/register-newsletter-candidate.mjs` in the blog repo) posts
   the batch with `source:'seed'`, per-item opt-in, and
   `explicitlyRequestedBatchCandidate` only when the owner asked for batch
   mail. Default seed behaviour: register nothing.
4. **Approval UI** — WP admin page `admin_menu` → "Newsletter gate"
   (capability `manage_options`, nonce on every action; WeeklyDigestPage is
   the precedent). Lists `pending` candidates with rendered preview
   (desktop+phone iframe), subject/preheader, `segmentCounts()`, coalescing
   banner (`planCoalescing()`), sponsor slot state, and exactly four buttons:
   Send now / Add to Friday / Both / Skip → `transitionCandidate()` with
   `actor:'owner'`. `>5` banner defaults the highlight to Add to Friday;
   Send now there is the explicit override.
5. **Queue + dispatch cron** — `cron_schedules` 5-min schedule
   `dehub_nl_dispatch` + host cron trigger. Each run (flag on only):
   fetch subscriber snapshots from Buttondown → `buildQueue()` for approved
   candidates → render E/D templates (placeholder scan) → `dispatchQueue()`
   with the Buttondown sender, throttled ≤50/min. On
   `weekly_only_in_article_blast` abort: stop, alert owner, send nothing.
   Friday issue: assemble from `fridayPool` + editor picks → same gate →
   schedule Fri 08:00–10:00 IST.
6. **Provider webhooks** — `POST /wp-json/dehub/v1/newsletter/webhook`
   (verify Buttondown signature — TODO-verify scheme in capability gate):
   unsubscribe / hard bounce / soft bounce / complaint →
   `applySuppressionEvent()` + suppression mirror. Preference-centre saves
   update frequency/topics in Buttondown (list of record), effective next
   queue build.
7. **Secrets** — `BUTTONDOWN_API_KEY` in server env / secret store only.
   Never in git, chat, wp-admin options screens, or logs. Rotate if exposed.
8. **Placement** — admin-only surface; no public page changes from this
   module. (Form endpoint swap + preferences page are spec Batch 4, separate.)

## Before any real send (not this module's call)

Spec Batch 1 (Jetpack send-to-nobody screenshot, custom mode confirmed,
backfill guard verified) → Batch 2 (Buttondown account by owner, capability
verification §2.2, SPF/DKIM/DMARC on sending subdomain, postal/from/reply
constants) → Batch 3 (production templates, plain-text parts, seed sends,
phone check) → Batch 4 (list migration) → Batch 5 (wire this gate) →
Batch 6 (first sends, per-send owner approval). Buttondown endpoint paths,
auth scheme, webhook signature and merge syntax in `buttondownClient.mjs`
are TODO-verify against current docs during Batch 2 — do not build on them
unverified.
