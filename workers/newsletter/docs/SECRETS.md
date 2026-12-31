# Secrets — names only

No values in this repo, in D1, or in chat. Set with `wrangler secret put`
at build time, in an owner-approved step. Unset = fail closed.

| Name | Used by | Unset behaviour |
|---|---|---|
| `ADMIN_TOKEN` | gate/seed admin API bearer (Cloudflare Access replaces at build) | admin API 403 |
| `NL_TOKEN_SECRET` | HMAC for signed test1./view1./manage/confirm tokens | token mint/verify refuses |
| `SES_ACCESS_KEY_ID` | SES SigV4 transport (scoped `ses:SendEmail` only) | transport refuses, no fetch |
| `SES_SECRET_ACCESS_KEY` | SES SigV4 transport | transport refuses, no fetch |
| `SES_SESSION_TOKEN` | optional, only with temporary AWS credentials | omitted from SigV4 |
| `SNS_TOPIC_ARN` | allowlist for SES event intake (`/api/newsletter/ses-events`) | endpoint 501 |
| `DODO_API_KEY` | shadow checkout adapter (`/shadow/checkout`) | checkout refuses 503, no order row |
| `DODO_WEBHOOK_SECRET` | shadow Dodo webhook HMAC (`/shadow/dodo-webhook`) | webhook 503, nothing marked paid |

Non-secret vars live in `wrangler.toml` `[vars]`: `DEHUB_NL2_MODE`
(`test` until LIVE flip), `SITE_BASE`, `SES_REGION` (`ap-south-1`),
`SES_CONFIGURATION_SET` (`dehub-newsletter-prod`), `SHADOW_ENABLED`
(`false` until origin-blocked shadow enablement), `DODO_PRODUCTS_ACTIVE`
(`false` until Dodo products are Active), `CHECKOUT_PLANS_JSON`
(operator-supplied plans/prices/product ids; unset = no plans).

Rotation notes: rotating `NL_TOKEN_SECRET` invalidates outstanding signed
links (schedule reissue); rotating SES keys is independent. The Dodo
secrets above serve only the inert shadow checkout stub: unset, shadow
disabled, or products not Active all refuse before any order is written,
and no adapter is wired in production code today.
