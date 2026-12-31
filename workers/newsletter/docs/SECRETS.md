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

Non-secret vars live in `wrangler.toml` `[vars]`: `DEHUB_NL2_MODE`
(`test` until LIVE flip), `SITE_BASE`, `SES_REGION` (`ap-south-1`),
`SES_CONFIGURATION_SET` (`dehub-newsletter-prod`).

Rotation notes: rotating `NL_TOKEN_SECRET` invalidates outstanding signed
links (schedule reissue); rotating SES keys is independent. The sponsor
secret is a separate commerce concern and does not belong to this Worker
until Flip 2 is approved.
