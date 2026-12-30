# Native newsletter runbook + Cloudflare migration map
29 Dec 2026. No Buttondown. List = WordPress MySQL `wp_newsletter_subscribers` (phpMyAdmin is only the viewer).

## Live state now
- Jetpack: 1 subscriber, 0 email; "Email new posts by default" OFF verified. Per-post editor can re-enable — don't.
- Custom native: Sending LIVE, Active 4 (1 test-flagged), Pending 0, Unsubscribed 0, no mode toggle in old UI.
- **Until plugin installed+activated: WP publish/backfill unsafe** (old functions.php auto-queues +20min to active list).

## Install (owner, ~15 min)
1. Backup DB + functions.php (Hostinger File Manager copy). Never Theme Editor.
2. WP Admin → Plugins → Add New → Upload Plugin → `dehub-newsletter.zip` → Install → Activate.
   Activation: idempotent dbDelta extends subscriber table (4 rows preserved, frequency=weekly_only), creates candidates/queue/ledger/suppressions, mode=test default, legacy auto-send hook superseded + legacy cron cleared (no double-send window).
3. Tools → Newsletter gate: confirm big MODE: TEST banner. Set From name, monitored From email, Reply-To, postal address (owner-supplied, never invented; blank OK in TEST with labelled placeholder footer, required before LIVE), confirm expiry 48h or 7d (pick one, copy agrees).
4. Seed test: create/approve a test candidate → [TEST] preview to admin only. Check phone inbox, dark mode, unsubscribe/preferences links.
5. DNS (Cloudflare is DNS host): enable Hostinger DKIM, publish its CNAMEs in Cloudflare; SPF currently `include:_spf.mail.hostinger.com ~all`; DMARC `p=none` rua currently Brevo — move rua to owner mailbox, verify Authentication-Results on seed, then tighten SPF `-all`, DMARC quarantine→reject in stages. Remove Brevo DKIM/mail records only after native proof.
6. Flip mode LIVE only after seed pass. First Weekly: Friday assembly creates pending candidate → owner approves in gate (Send/Friday/Both/Skip by candidate type) Fri 08:00–10:00 IST.
Rollback: deactivate plugin (data kept), mode test on reactivate. Never re-arm Jetpack Everyone. Note: deactivating revives legacy functions.php auto-send — keep plugin active, mode TEST is the pause.
Update 0.1.1: legacy Tools → Newsletter subscribers page shows a mode-correction banner (its "Sending is live" line is stale legacy wording); legacy cron scheduling blocked at source, retry callback removed.

## Portability checklist
- [x] Schema plain columns, UUID public_id, JSON topics text, no WP serialized, no WP user IDs as subscriber keys (approved_by is audit only) → D1/SQLite 1:1
- [x] Pure policy class separated; WP hooks thin adapter; templates standalone plain {{vars}} only (no filter/default syntax; renderer supplies first_name='there' when empty, placeholder scan blocks unresolved)
- [x] Transport interface `Dehub_NL2_Transport`, wp_mail/SMTP implementation; swap SES/Brevo/relay later
- [x] REST contracts dehub-nl2/v1 subscribe/confirm/preferences/unsubscribe/candidates → Workers same shapes
- [x] Signed tokens HMAC-SHA256 documented, secret options/wp-config/env
- [x] One-click export JSON all tables + CSV subscribers in gate admin (tested code path static; runtime test on install)
- [ ] Runtime proof on WP install + seed inbox (owner)
- [ ] Hostinger DKIM publish (owner DNS)

## Cloudflare migration later (bridge, not trap)
Registrar can stay Hostinger; nameservers already Cloudflare. Keep domain there, drop Hostinger hosting when ready.
Pages = frontend (already), Workers = gate/API endpoints same contracts, D1 = tables 1:1 import from JSON export (subscribers/candidates/queue/ledger/suppressions), Cron Triggers = queue dispatch, R2 = media, Email Routing = inbound, outbound = SMTP relay (SES/Brevo) behind transport interface (Cloudflare does not send bulk mail natively). DNS SPF/DKIM/DMARC move with sender. Cutover: export → D1 import → Workers test mode → seed → flip endpoints → keep Hostinger 30–60d rollback → cancel hosting, keep domain registration.

Update 0.1.2: TEST seed-unblock — placeholder postal allowed in TEST only, LIVE flip/send blocked while postal empty/placeholder; Seed test send form in Newsletter gate (E/D/G-confirm/G-welcome to one admin-specified receiver, TEST enforced, signed test token for RFC 8058/preferences, ledger type seed_test, no subscriber rows touched).

Update 0.1.3: Phase 1 links — preferences page served as raw HTML with working save (topic[] multi-select, strict validation, honest TEST no-write banner), unsubscribe HTML result + suppression row + resubscribe double-opt-in clears unsubscribe suppression only, hosted view-in-browser (scoped view1. token, sanitised copy, D = article canonical, generic 410), Friday-digest double-? fixed with honest redirect states, TEST admin/preview copies carry seed test1. tokens (never real subscriber tokens) with List-Unsubscribe headers, welcome vars defaults, payload builder defaults (shelf/house/related/reading-time; counts/editorial still scan-block, never faked). Mode stays TEST; LIVE still blocked on postal.

Update 0.1.4: Lean E+D+G templates + Footer A minimal everywhere (brand once, no footer tagline, postal once); E lead+3+sponsor, D max 2 related, G cuts; brand-free TEST postal placeholder. Mode stays TEST.

Update 0.1.6: legacy subscribe/confirm/unsubscribe/stats routes aliased to plugin handlers (override), export manage_options-only, brevo-status 404, frontend repointed to dehub-nl2/v1/subscribe with source+honeypot. Postal blank: subscribe honestly pauses (503, no pending row); postal saved: transactional confirm/welcome to real subscriber even in TEST, marketing held. Suppression closed at confirm/transactional, pending purge, CF-aware IP. Deactivating plugin revives legacy handlers — TEST is the pause.
Update 0.1.5: Editorial Magazine Premium rich E+D+G (owner pick 30 Dec, lean rejected as too generic; SaaS colours rejected). E = cover + 4 short reads + shelf (contents 01-06, "5 reads + shelf"), My take, practice, optional sponsor; D = TL;DR, 5 takeaways, 3 passes, optional tool/skill/practice cards, related x3, optional sponsor; G welcome library counts (verified Dec 2026 defaults, seed-overridable). Footer A discipline inside Editorial skin: brand/postal once, preferences/unsubscribe/view row, postal last via {{postal_address}}. Optional blocks remove-whole when trigger var empty; no house-fill sponsor. Friday assembly minimum 5 reads. Mode stays TEST; real postal still blocks live.
