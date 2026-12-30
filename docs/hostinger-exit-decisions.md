# Hostinger exit — decisions D1–D7

**Status: decided · 30 Dec 2026**

Owner approval, verbatim: **"Approve defaults D1-D7, push workflow hook"**,
with risk approval. This records the audit defaults as decided.
It does not execute them.

## Execution gates

- No spend, signup, DNS/MX change, freeze, export, deletion, or production
  flip is authorised by this record alone. Each needs a separate approved
  execution batch, with on-screen verification and the owner's phone check
  where applicable.
- Owner-only steps remain owner-only: billing clicks (D2), Workspace
  signup/GST (D3), backup key custody (D1).
- Costs are Dec 2026 list figures from the audit; re-verify at checkout.
  No secret values, keys, or payment details belong in this file.
- Numbering is this slice's D1–D7. Separately numbered parity decisions
  (renewal timing, SES, Dodo, WP freeze) are **not** settled by this approval.

## Decisions

| # | Decision | Decided default | Gate / trigger before execution |
|---|---|---|---|
| D1 | Encrypted backup | Copy A: private R2 bucket, `age`-encrypted before upload. Copy B: owner-local/external drive, off-Cloudflare. Key in vault + one offline copy. Never Git, public link, or agent workspace. | Owner names destination + confirms key custody; Phase 0 exit = two encrypted off-Hostinger copies in different failure domains + passed isolated restore reconciled to census. Plaintext deleted only after both copies verify. |
| D2 | Workers Paid | Buy Workers Paid, $5/mo account-wide (Stackpile + Hub). Trigger met on 27–28 Dec alert evidence. | Separate batch; owner billing click; billing alerts same batch; verify on-screen. Hub incremental ~$0–1/mo vs $0–2/mo — both retained, not blended. |
| D3 | Human mail | Google Workspace, 1 seat — Business Base if eligible, else Starter; aliases on the one seat. Base ₹116.82/mo incl. GST; Starter ₹318.60/mo incl. GST (promo; renewal unconfirmed). | Separate Phase 4 batch, separate day from Phase 3 flip/Weekly. Owner signup/GST. Provision/test/reconcile history before MX move; Hostinger mailbox untouched until then. |
| D4 | Drifted-2 posts | Accept WP-live per slug (`snowflake-cost-optimization-techniques-2026`, `snowpro-specialty-gen-ai-practice-exams`), conditional on diff. | Diff shows deliberate refresh, no truncation/lost headings/images/links/placeholder; overlay recorded per slug. Accidental-edit signs → keep seed. Loser recoverable. |
| D5 | Media variants | Sibling keys, full filename + `-<W>w.webp`; ladder 400/768/1200, never upscale; `-v2` on re-encode. OG/RSS keep originals. | Confirm media hostname before generation. Sample gate + owner phone verdict before bulk. ≤1,830 variants expected. |
| D6 | Stackpile tracking | Keep "no click tracking" promise; build no beacon now. | Revisit at first signed sponsor or written prospect request. Reversal needs own approval (copy updates, Access, approximate labelling). |
| D7 | Admin keep/retire | KEEP 3 + STATIC 22 ceiling + RETIRE 17, behind Cloudflare Access. STATIC unnamed in ~90 days → RETIRE. Retired slugs redirect to `/admin`. | Owner 90-day naming pass; Access proven before hash auth removal; pre-retire exports; bundle grep + phone check. After runtime static JSON exists. |

## Still open

Parity renewal/SES/Dodo/WP-freeze decisions; access-gated facts; every
execution batch above. Readiness unchanged by this record.

## Seed-canonical merge (30 Dec 2026)
- Profile struck: `current-4340` (74 tag + 13 category archives frozen in
  `src/data/archiveTaxonomy.json`); 4 dist-only tags stay metadata-only.
- WP census 136 = 127 unchanged + 2 modified 27 Dec + 7 excluded; 0 WP-only.
  Drift accepted D4: cost slug WP body (title claim removed, 2,544→2,727
  words, headings/links unchanged); snowpro body identical, excerpt refreshed.
- Author/featured/terms embeds backfilled from WP export into seed.
- `DEHUB_SEED_CANONICAL=1`: generators skip WordPress, full seed 323,
  sitemap 4,340/8 children byte-identical, RSS 316, articles 316.
