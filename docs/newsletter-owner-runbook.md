# Owner runbook — DataEngineer Hub newsletter E+D+G (flag OFF until Batch 6 gate)
**29 Dec 2026 · Agent 6/6 · Nothing here has been done yet: no send, no signup, no DNS change, no Jetpack change, no import.**
Spec: `~/workspace/newsletter-mix-2026-12-29/QA-and-sending-spec.md` (§2.11 batches). Do steps **in order**; each batch ends with proof you send back (screenshot/count). Times are your hands-on time, excluding DNS propagation / waiting.
`<OWNER_INPUT: …>` = only you can supply it. Nothing in this runbook invents an address, price, or count.

**Standing rules for every batch:** flag stays OFF until Batch 6 step 1 · Jetpack never re-armed to "Everyone" (rollback included) · subscriber exports are personal data — local only, never git/chat, delete after import verified · written/pushed/live/seen-on-your-phone are four different states · no subscriber number published until a provider dashboard shows a real split-by-kind count.

---

## Batch 1 — Safety freeze (≈25 min + screenshots)
*Needs no provider/design decision. Unblocks the 173-post backfill guard independently.*

| # | Step | Time | Proof to send back |
|---|---|---|---|
| 1.1 | WP Admin → Jetpack → Newsletter/settings: screenshot the **current** audience default + subscriber count split (email subscribers vs WP.com followers) **before changing anything** | 5 min | Screenshot (counts labelled by kind) |
| 1.2 | Set Jetpack newsletter audience to **send-to-nobody** (no audience / email notifications off for new posts). Do not delete subscribers | 5 min | Screenshot showing send-to-nobody state |
| 1.3 | Export Jetpack subscribers (CSV). Save locally only; do not paste emails in chat | 5 min | "Exported, N rows" (count only) |
| 1.4 | Confirm custom mode: is `DEHUB_NEWSLETTER_MODE` live or test in the **live** `functions.php`? If live, set to test/admin-only. Never edit `functions.php` in Theme Editor — Hostinger File Manager upload with backup kept | 10 min | "Mode was live/test, now test" + parity note |
| 1.5 | Confirm `/advertise/` shows the honest founding-sponsor block, no bare subscriber N (live since 29 Dec, commit in report.md) — phone check owed | 2 min | Phone screenshot |

**Gate:** backfill (173 posts) stays blocked until 1.2 screenshot + 1.4 confirmation both exist.

## Batch 2 — Buttondown account + domain (≈60–90 min + DNS propagation + 2-week DMARC watch in parallel)
*Your account, your billing when triggers hit. Nobody else signs up for you.*

**Pricing re-verified 29 Dec 2026:** official page https://buttondown.com/pricing fetched today (price ladder is a JS slider, not in page text); tracker that stepped the official slider on **1 Dec 2026** records **$0 ≤100 subscribers · $9/mo @1,000 · $29 @5,000 · $79 @10,000**, annual = 10× monthly, custom sending domain even on free, tagging/analytics from $9 tier, automations/sponsorships from $29 tier (https://newsletterprices.com/guides/buttondown-pricing/). Corroborated by independent checks dated 2 Dec and 23 Dec 2026 with the same ladder. **Expected budget: $0 now → $9 at subscriber 101 → $29 when first lead-magnet automation + sponsor slot go live.** Re-check the slider yourself at signup (step 2.1) before entering any card; prices are USD/month before tax and assume ≤1 email/day to the full list.

| # | Step | Time | Proof |
|---|---|---|---|
| 2.1 | Create Buttondown account (your email, your password via vault/secure entry — never chat). On pricing slider confirm $0 ≤100 / $9 @1k matches above; screenshot if different and stop | 10 min | "Account created, slider matches/differs: …" |
| 2.2 | **Capability gate** — confirm in docs/account, tick each: ☐ tags + subscriber metadata ☐ draft/scheduled sends via API ☐ webhooks (subscribe/unsubscribe/bounce/complaint) ☐ custom merge variables or template approach (syntax for `{{first_name}}` default) ☐ List-Unsubscribe one-click (RFC 8058) ☐ suppression handling ☐ full data export. Anything missing is built in front of Buttondown (approval gate/ledger/coalescing already assumed non-native) — report gaps, don't work around silently | 20 min | Ticked list + any "no" |
| 2.3 | Supply constants (never invented by agents): from-name `Sainath · DataEngineer Hub` (Weekly variant decision: one name per stream, never rotate) · `<OWNER_INPUT: from-address — monitored mailbox, never noreply@>` · `<OWNER_INPUT: reply-to address that reaches you>` · `<OWNER_INPUT: real postal address for every footer — decide registered/business vs home address privacy explicitly>` | 10 min | The three values, via a private channel |
| 2.4 | Add sending subdomain in Buttondown, e.g. `mail.dataengineerhub.blog` (protects root/Hostinger mailbox reputation). Buttondown will display exact DNS records — copy them verbatim, do not type from memory | 5 min | Screenshot of records Buttondown asks for |
| 2.5 | Enter DNS at your DNS host (or delegate with the exact records from 2.4): **SPF** TXT on the mail subdomain: `v=spf1 include:<OWNER_INPUT: provider include from Buttondown> -all` (`-all` once stable) · **DKIM** CNAME/TXT: `<OWNER_INPUT: selector + value from Buttondown, 2048-bit, aligned>` · **DMARC** TXT on `_dmarc.dataengineerhub.blog`: `v=DMARC1; p=none; rua=mailto:<OWNER_INPUT: DMARC report mailbox>` — `p=none` + reports ≥2 weeks → `quarantine` → `reject` · custom return-path/bounce alignment if Buttondown offers it | 15 min + propagation (minutes–hours) | Screenshot of entered records |
| 2.6 | Verify domain in Buttondown (all green), register Google Postmaster Tools + Microsoft SNDS for the subdomain | 10 min | "Domain verified" screenshot |
| 2.7 | **Confirm-expiry decision:** 48 hours (Round 1 rules) vs 7 days (G mock copy) — pick one; copy + code must agree. Unconfirmed get nothing else and are deleted after expiry | 2 min | "Expiry = 48h / 7d" |

**Gate:** no template variable mapping finalised until 2.2 merge syntax known; no send until 2.6 green + Batch 6 seed header check.

## Batch 4 — List migration (≈30 min of your time; cleaning/import done for you between steps)
*Depends on Batches 2–3. Sequence per spec §2.3 — only confirmed double-opt-ins import as active.*

| # | Step | Time | Proof |
|---|---|---|---|
| 4.1 | Hand over exports from 1.3 + custom table export (email, status, created/confirmed dates, token state) via local file only | 5 min | Row counts by status (no emails in chat) |
| 4.2 | Review the clean/dedupe report you get back: deduped across both lists, role/disposable/test dropped, unsubscribed/bounced/complained → suppressed permanently, pending/never-confirmed → unconfirmed (fresh G Confirm, never a campaign) | 10 min | Approve counts |
| 4.3 | **Re-confirmation decision** with real numbers in hand: if real confirmed count is tiny (~4 possibly-test + Jetpack unknown until 1.1), cleanest is fresh double-opt-in for everyone imported. Options: (a) re-confirm all (b) import confirmed as active, re-confirm the rest. Do not import-and-blast | 5 min | "Decision (a)/(b)" |
| 4.4 | Approve import with source tags (`import-jetpack-2026-12`, `import-custom-2026-12`), frequency default **weekly-only**, topics none (= all until they choose) | 5 min | Buttondown count by tag/frequency screenshot |
| 4.5 | E2E on **your address only**: subscribe → confirm (G Confirm, expiry copy matches 2.7) → welcome (G Welcome) → preferences save → unsubscribe. Then delete local exports | 10 min | "E2E pass/fail at step …" + exports deleted |

**Rollback:** form endpoint reverts in one component change; Buttondown export retained; Jetpack stays send-to-nobody regardless.

## Batch 6 — First real sends (≈45 min + issue authoring 15–25 min/Weekly)
*Depends on Batches 1–5 and your per-send approval. Sponsor slot only after Dodo smoke (below).*

| # | Step | Time | Proof |
|---|---|---|---|
| 6.1 | Seed test sends of E, D, G-confirm, G-welcome to **your own** Gmail, Outlook, and Apple Mail addresses (owner seeds only, flag still OFF for the list) | 15 min | Screenshots per client, phone included |
| 6.2 | Check in each seed: renders at phone width (no right-edge cut), dark mode readable, images-off identical, footer prefs/unsubscribe/view-in-browser work, postal address real, **no `{{…}}` anywhere**, headers show SPF/DKIM/DMARC pass + List-Unsubscribe one-click | 15 min | Pass/fail per client (qa-checklist.md §C) |
| 6.3 | Flip flag ON only after 6.2 passes everywhere; first Weekly assembled → approval gate preview (segment counts: every-article / both / weekly-only excluded; coalescing state; sponsor slot state) → you pick Send now / Add to Friday / Both / Skip. Missed approval = issue slips, never auto-sends. Digest Fri 08:00–10:00 IST; quiet hours 22:00–07:00 IST | 10 min | Your gate click |
| 6.4 | First article alert only to opted-in segment (every-article/both, topic-matched); weekly-only receives nothing — verify segment count in preview before approving | 5 min | Preview counts screenshot |
| 6.5 | After send: check delivered/clicks by `utm_content`/unsubscribes/complaints (opens only with Apple-MPP caveat). Auto-pause triggers: bounce >2% or complaints >0.1% | 10 min | Numbers, labelled by kind |

### Dodo smoke test (before selling any sponsor slot; ≈20 min)
Sponsor checkout purchasability/refund/UPI are currently **unproven** (products were Active 0 pending approval). Steps: 1) confirm product Active in Dodo · 2) buy the $39 slot yourself end-to-end (real payment method you control) · 3) confirm receipt/webhook/order state · 4) refund it and confirm money back + state · 5) reconcile public $19 newsletter-waitlist price vs slot price before publishing either. **Do not promote slots until Active + smoke + refund all pass.** Proof: order + refund screenshots (no card details in chat).

---

## Decisions only you can make (summary)
1. Batch 1 screenshots + send-to-nobody click · custom live/test confirmation.
2. Buttondown signup (your account/billing) · capability-gate gaps · DNS entry or delegation.
3. From/reply/postal inputs (2.3) · confirm expiry 48h vs 7d (2.7).
4. Re-confirmation (a)/(b) with real counts (4.3).
5. Per-send gate clicks + "My take" per Weekly item · sponsor pricing reconciliation · Dodo smoke purchase/refund.
6. Phone check at Batches 3/6 (Gmail app + Outlook) — final proof.
