# dehub-newsletter — Workers + D1 + Queues (skeleton)

Port of plugin `dehub-newsletter` v0.1.6 semantics (Hostinger-exit
Phase 3 D1 skeleton; specs P3-1 schema / P3-4 queue-cron in the exit
audit workspace). **Skeleton only:
nothing deployed, no account/queue/database created, nothing sent.**
Seeded defaults are `mode=test` + `dispatch_paused=true`; LIVE and
unpause are separate owner-approved flips after cutover proof.
Sender everywhere is `DataEngineer Hub <sainath@dataengineerhub.blog>`
(owner-fixed 31 Dec 2026, forced in `clampSettings`). SES production
is approved in `ap-south-1` with DKIM + custom MAIL FROM (bounce) DNS
done and a seed in inbox; no Brevo, no Workers Paid (free tier),
payment later except SES (~$0). This tree stays inert shadow: no
deploy, no route, no credentials, no send from this code.

## Layout
- `migrations/0001_init.sql` — 11 tables (subscribers, candidates, queue,
  send_ledger, suppressions, settings, rate_limits, idempotency_keys,
  audit_log, dispatch_runs, ses_events), P3-4 §10 deltas folded in.
- `migrations/0002_seed_settings.sql` — safe defaults; from/reply-to
  `sainath@dataengineerhub.blog`, postal `DataEngineer Hub, Hyderabad, India`.
- `src/newsletter.js` — core engine (lifecycle, gate, ledger, cron
  lease+enqueue, queue consumer = only marketing sender, suppression,
  SES-event logic, auto-pause, Friday assembly) over a D1-shaped db.
- `src/policy.js` / `src/time.js` / `src/render.js` / `src/transport.js`
  — eligibility+blockers, IST math, placeholder scan, transport interface
  + SES adapter (SESv2 SendEmail, SigV4, config set `dehub-newsletter-prod`,
  region-locked `ap-south-1`, fail-closed without credentials).
- `src/sns.js` — SNS signature verification (v1 RSA-SHA1 / v2 RSA-SHA256,
  SigningCertURL host + TopicArn allowlists, cert expiry, cached certs),
  subscription confirmation (post-verification only), SES event parsing.
- `src/worker.js` — `fetch` (public + seed/admin API) · `scheduled`
  (`*/5 * * * *`) · `queue` consumer. Unconfigured paths fail closed.
- `test/` — offline tests via `node:sqlite` D1 shim: `npm test`.

## Built offline 30 Dec 2026 (Batch2 WS6; no AWS/DNS/send, live proof owed)
1. **SES transport**: SigV4 SendEmail + config set + one-click headers +
   hashed idempotency tag; error classification (throttle/5xx/network
   transient, rejection permanent, 2xx-without-MessageId permanent so no
   duplicate retry). Inert until `SES_ACCESS_KEY_ID`/`SES_SECRET_ACCESS_KEY`
   exist; wrong region / CRLF injection refuse before any fetch.
2. **SNS signature/TopicArn verification**: `/api/newsletter/ses-events`
   501 while `SNS_TOPIC_ARN` unset, 403 on forged/malformed, signed
   complaint/bounce → `nl.sesEvent` suppression, redelivery idempotent,
   subscription confirmed only after verification.
   Tests: `test/ses-sns.test.js` 9 new (29/29 total), SigV4 + SNS canonical
   string recomputed independently, runtime-generated signing cert.
   **Proves offline logic only** — no real identity, topic, simulator, or
   send from this Worker has been exercised (SES account-level seed
   proof is separate); SNS simulator proof still owed pre-flip.

## Deliberately NOT built here (build-time work, fail-closed stubs)
3. **Editorial rich E/D/G templates**: renderer is payload `{{vars}}` +
   real placeholder scan; port templates from live v0.1.6 source.
4. **Cloudflare Access** for gate admin: bearer `ADMIN_TOKEN` placeholder,
   403 when unset. Seed HMAC auth likewise to wire.
5. **Footer token minting**: tokens are hashed at rest, so per-send links
   need signed tokens (view1.-style); skeleton links carry `public_id`
   scope only. Same reason resubscribe rotates the bearer token instead
   of re-mailing the kept one (PHP kept plaintext) — signed confirm
   tokens would restore exact parity; owner/build decision.
6. **Friday manifest source**: assembly logic built+tested, disabled by
   setting until the static build emits an opt-in manifest.
7. **MySQL→D1 importer**: transform spec is P3-1 §9; not coded here.
   Pre-build gate stands: diff live v0.1.6 + `SHOW CREATE TABLE` first.

## Repo home + defect patch (31 Dec 2026)
Canonical home is `workers/newsletter/` in `sainath-reddiee/dataengineer`
(placed 31 Dec 2026; previously scratch-only, in no git repo). This tree
includes the D1 defect patch (SNS-retry suppression exactly-once, topic
widening fail-closed, bounce/complaint ingestion hardening):
`npm test` = 46/46 offline vs the `node:sqlite` D1 shim — proves offline
logic only, nothing about live D1/SES/SNS. Inert in this repo: no real
`wrangler.toml` (example only, `REPLACE_ME` database id), not imported by
the site build, and `workers/**` is outside the deploy workflow's path
filter, so landing this triggers no deploy. At cutover, apply migrations
0001 -> 0002 -> 0003 **before** first deploy of this code (0003 adds the
SES-event claim columns the code references). Secrets
(`wrangler secret put` only, names in docs/SECRETS.md), any route/DNS
flip and the LIVE flip remain separate owner-approved steps; mode
stays `test`, dispatch paused. No Workers Paid, no Brevo.

## Deploy-ready shadow build (31 Dec 2026, Agent1 Phase 3)

Additive only — core engine untouched. Still inert: no deploy path, no
route, `workers_dev = false`, mode=test + dispatch paused.

- `templates/` — E/D/G files verbatim from
  `wordpress/dehub-newsletter/templates/` (byte-identical to live
  v0.1.7 templates, verified 31 Dec 2026); `src/templates-data.js`
  generated (`npm run build:templates`), drift-tested.
- `src/template-renderer.js` — PHP renderer ported as-is (optional
  blocks, placeholder scan incl. v0.1.7 dead-token rule, payload-URL
  validation, also-published, hosted wrap). Not yet wired into
  dispatch; wiring = cutover step with signed footer tokens.
- `scripts/import-mysql.mjs` — MySQL→D1 importer, dry-run only:
  counts-by-kind report (no addresses), IST→UTC, token→hash,
  issue_number 0 blocker, `--emit-sql` writes a local file only.
- `migrations/0004_subscriber_is_test.sql` — test-flag column (D1-1).
- `wrangler.toml.example` + `docs/RESOURCES.md` + `docs/SECRETS.md`
  (names only) — shadow build order and rollback.
- Tests: `npm test` (offline, node:sqlite shim).

## Origin-blocked shadow subscribe/checkout (31 Dec 2026, WS5)

`src/shadow.js` integrates the standalone origin-shadow Worker into this
inert Worker: if the Hostinger/WordPress origin is blocked, reading keeps
serving from Pages but WP subscribe/checkout die — these are the
pre-built replacements, contracts mirroring WordPress so the frontend
swap is a base-URL change. **Still inert: no deploy, no route, no D1, no
secrets, no frontend change, no email sent.**

- `POST /shadow/subscribe` — pending row in the existing `subscribers`
  table (one list of record; no `shadow_subscribers` side table, and
  migration `0005_shadow_checkout.sql` adds only `shadow_orders` +
  `shadow_webhook_events`). Honeypot fake-success, repeat = `already`
  with no token rotation / no resurrection of unsubscribed or suppressed
  rows, `confirm_expires` NULL so cron cannot sweep outage signups.
  Sends no email; confirmation waits for the Phase-3 transport decision.
- `GET /shadow/checkout/options`, `POST /shadow/checkout`,
  `GET /shadow/checkout/status`, `POST /shadow/dodo-webhook`,
  `GET /shadow/health` (gate states only). Plans/prices come from
  `CHECKOUT_PLANS_JSON` config, never hard-coded.
- Gates, all fail-closed: `SHADOW_ENABLED="false"` (example config),
  D1 binding, and for checkout the **Dodo stub refuses until products
  are Active** — `DODO_PRODUCTS_ACTIVE="false"` (live census 31 Dec
  2026: 8 products, Active 0), plus `DODO_API_KEY` secret, plan product
  id, and a verified adapter (production code wires none; tests inject
  one). Refusal = `503 checkout_not_configured`, no order row, no
  fabricated URL; adapter URLs must be `https://*.dodopayments.com`;
  an order reaches `paid` only via the signature-verified, idempotent
  webhook (signature scheme/event names still to verify against Dodo
  docs at enablement).
- Enablement (each step owner-approved): verify Dodo contract + Active
  products → create/bind D1, apply migrations 0001→0005 → set plans +
  secrets via `wrangler secret put` → deploy disabled with a same-origin
  `/shadow/*` route → flip `SHADOW_ENABLED`, smoke test signup (pending,
  no email) / options / test checkout / webhook replay → only then
  point the frontend at it in a serialised, on-screen-verified push.
