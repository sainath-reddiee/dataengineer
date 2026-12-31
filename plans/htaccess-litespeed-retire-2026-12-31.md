# .htaccess / LiteSpeed → Cloudflare conversion + retire list
DataEngineer Hub · 31 Dec 2026 · patch-ready, NOT pushed/deployed
Source: `audit-htaccess-2026-12-31.md` (224 rules: 158 converted / 49 gap /
17 unknown) + browser capture same day: WP root `.htaccess` = **79 lines,
12 rewrites, LiteSpeed + CORS + WP** (summary only — full text is still not
in the workspace, so no rule below is invented from it; anything only that
file can prove stays UNKNOWN until captured read-only).

## Implemented in this patch
| Item | Where | Notes |
|---|---|---|
| Worker CORS (allowlist, preflight 204, no credentials, expose X-WP-Total*) | `workers/newsletter/src/cors.js` + wrapper in `worker.js` | Exact `functions.php` allowlist/methods/headers/max-age. No `*`: that was a LiteSpeed shared-cache workaround, dead once responses are per-request. |
| Worker `Cache-Control: no-store` on every API response | `cors.js` `withCors`/`preflightResponse` | Replaces `litespeed_control_set_nocache` + `X-LiteSpeed-Cache-Control: no-cache`. |
| Worker CORS tests (7) | `workers/newsletter/test/cors.test.js` | Allowlist, preflight on/off-list, credentials stripped, no-Origin (SNS) unaffected. |
| `_headers` cache parity: `/*.xml` 3600, `/*.txt` 86400, root JSON, manifest 604800 | `public/_headers` (+12 rules, 49→61 of 100) | Fresher value where .htaccess self-conflicted (see file comment). |
| Agent-file CORS: skills index + 2× SKILL.md, both well-known forms | `public/_headers` | Closes audit A19. |
| `Vary: Accept` on `/` | `public/_headers` | A15 partial. Markdown negotiation itself (A9) still needs a Pages Function — not in this patch, routing risk. |

## LiteSpeed retire list (delete-don't-port; bridge warning below)
| LiteSpeed/WP item | Disposition |
|---|---|
| Page cache, REST cache (TTL 604800), private/login/commenter cache | Retire. Static = Pages `_headers`; API = Worker `no-store`. No CF Cache Rule port. |
| Browser TTL 31557600, status TTL 404/500 | Retire; `_headers` regimes govern. |
| Drop-QS (fbclid/gclid/utm*/_ga), mobile vary | Retire, do not port blindly (audit B3). Pages serves same HTML; analytics params stay client-side. |
| Purge hooks, `wp_litespeed_url(_file)` tables, 189 `litespeed.conf.*` keys | Die with plugin. Secret-bearing keys (api_key/hash/object-pswd/cdn-cloudflare_*) never read; revoke/rotate if reused elsewhere. |
| OFF groups: CDN(+Cloudflare), object cache, ESI, crawler, guest mode, minify, lazy, WebP img-optm | Nothing to port (audit B4). |
| `functions.php` LiteSpeed/CORS layer (7 items, audit B13) incl. CORS `*` GET routes, `t=` cache-busters | Delete when API is same-origin/Worker. Equivalent shipped above. |
| WP root `.htaccess` 12 rewrites (permalinks `/%postname%/`, 132 DB rewrite_rules) | Retire with WP; legacy shapes (`/feed/`, `/author/*`, `/wp-login.php`, `/?p=`) need zone Redirect Rules — `_redirects` is 100/100 full. Decide per shape before DNS removal. |
| Uploads `deny from all` ×3 (ai-builder, ast-block-templates-json, astra-sites) | Retired by exclusion: R2 media is images-only; re-verify final bucket listing before flip — public R2 has no .htaccess. |
| Apex `.htaccess` (593 lines) | Hostinger rollback copy only; `prepareCloudflarePages.js` strips it from `dist-pages/`. Delete with FTP deploy, not before. |
| Dead-type cache rules (pdf/doc/xls attachment, mp4/webm/mp3/ogg, woff/ttf/otf/eot, gif/jpeg/avif — 0 files each in `public/`) | Retire by absence (A12/A17). Re-add a `_headers` rule if such a file ships. Content-Disposition attachment deliberately dropped: browsers inline, nothing to attach. |
| Apex CORS `ACAO: https://app…` + methods/headers on all responses (A15) | Retire, do not port to `_headers /*`: same-origin future needs none, and live apex already returns `ACAO: *` from an unexported zone rule — adding a second ACAO risks duplicates. Export zone rules before touching. |
| `X-XSS-Protection`, ETag suppression, `x-markdown-tokens: 412` (stale: index.md is now ~210 words) | Drop deliberately (legacy / Pages-native / stale-prone). |
| Trailing-slash strip (A4) | Reversed on Pages deliberately (308 to slash). Rollback hazard only. |

## Still gap / unknown (not this patch)
- WP root `.htaccess` full text, PHP limits/extensions, hPanel cron,
  File Manager tree (audit B2/B6/B11/B14) — signed-in read-only capture.
- Zone rules unexported: Redirect/Cache/Transform/WAF, Always-HTTPS,
  www→apex, live `ACAO: *` source (A1/A2/A15).
- Dotfile/backup-extension deny + 10 MB body limit (A16): needs WAF/Worker
  rule; build-verify strip list is the only guard until then.
- Markdown `Accept` negotiation (A9): Pages Function or drop.
- WP-cron must-converts + legacy single-event hooks (B7/B8): Workers
  Cron/Queues, separate workstream.

## Bridge warning
Do NOT remove LiteSpeed, the WP `.htaccess`, or the `functions.php`
CORS/nocache layer while `app.dataengineerhub.blog` still serves REST:
REST caching without per-origin CORS is exactly the 23 Dec breakage.
Removal order: Worker API live same-origin → frontend repointed → then
retire. This patch is inert until pushed + deployed + phone-checked.
