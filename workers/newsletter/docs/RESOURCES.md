# Resources — deploy-ready shadow inventory

Nothing below exists yet. Creating any of it is a separate owner-approved
step (spend/signup/flip gates in the Phase 3 packet). This file is the
build order so the shadow can be stood up without improvising.

## Cloudflare (one account, Workers Free — no Workers Paid)

| Resource | Name | Notes |
|---|---|---|
| Worker | `dehub-newsletter` | `workers_dev = false`, no routes in shadow |
| D1 database | `dehub-newsletter` | binding `DB`; migrations 0001→0002→0003→0004→0005 before first deploy |
| Queue | `dehub-newsletter-dispatch` | binding `DISPATCH_QUEUE`; consumer max_concurrency 1 (single sender) |
| Queue (DLQ) | `dehub-newsletter-dispatch-dlq` | inspect-only consumer at build time |
| Cron trigger | `*/5 * * * *` | lease + enqueue; no-ops while mode=test/paused |
| Access application | admin API path | replaces `ADMIN_TOKEN` bearer at build time |
| Route | `dataengineerhub.blog/api/newsletter/*` | Flip 1 only, never in shadow |
| Shadow routes | `dataengineerhub.blog/shadow/*` | origin-blocked subscribe/checkout; own approved enablement only, `SHADOW_ENABLED=false` + `DODO_PRODUCTS_ACTIVE=false` until then |

## AWS SES (production approved, ap-south-1 — 31 Dec 2026)

SES production access is approved in `ap-south-1`; DKIM and custom
MAIL FROM (bounce) DNS are done and a seed message reached the inbox.
Sender everywhere: `DataEngineer Hub <sainath@dataengineerhub.blog>`
(display name forced in `src/policy.js` `clampSettings` + seed 0002).
No Brevo anywhere in this send path. Payment stays later except SES
(~$0 at current list size); no Workers Paid.

| Resource | Name | Notes |
|---|---|---|
| SES identity | `dataengineerhub.blog` | region-locked `ap-south-1` in code |
| Configuration set | `dehub-newsletter-prod` | event publishing to SNS |
| SNS topic | ARN → `SNS_TOPIC_ARN` secret (name only here) | bounce/complaint/delivery → suppression handler |
| IAM user/role | scoped `ses:SendEmail` only | keys → Worker secrets, names only in repo |

## Shadow build order (each step separately approved)

1. Create D1 + queues; copy `wrangler.toml.example` → `wrangler.toml`,
   fill `database_id` (the only REPLACE_ME).
2. `wrangler d1 migrations apply dehub-newsletter` (0001→0005; seed is
   mode=test + dispatch_paused=true).
3. Importer rehearsal: export PHP tables → `scripts/import-mysql.mjs
   --dry-run --expect counts.json` → zero-diff by kind → `--emit-sql` →
   apply to shadow D1 only. Mail/webhooks stay disabled.
4. `wrangler secret put` each name in docs/SECRETS.md (values owner-held).
5. `wrangler deploy` with no routes + `workers_dev = false`; probe via
   `wrangler dev`/tail only. Seed subscribe→confirm→receive→unsubscribe
   proof is Flip 1 gate evidence, not shadow.
6. Rollback = delete Worker/queues/D1 (shadow holds a copy, PHP is still
   source of truth until Flip 1). No DNS, MX, media or Weekly change is
   part of this build.

## Templates

`templates/` = verbatim E/D/G files from
`wordpress/dehub-newsletter/templates/` (byte-identical to live v0.1.7;
verified 31 Dec 2026). `src/templates-data.js` is generated from them
(`node scripts/build-templates.mjs`); `src/template-renderer.js` is the
PHP renderer ported as-is incl. the v0.1.7 dead-token scan. Dispatch
wiring (payload vars + signed footer tokens) is a cutover step.
