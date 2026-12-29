# E Weekly — variables & Buttondown merge mapping

**29 Dec 2026 · Production template behind flag OFF. No email sent, no provider
signup, no production change.** Files: `E-weekly.html` (55,440 B) +
`E-weekly.txt` (plain-text part, same variables except `{{preheader}}`).

## The blocking rule

**Any unresolved `{{…}}` in the rendered HTML *or* text part blocks the send.**
No exceptions, no "send anyway and fix next week" — a leaked merge tag in a
footer unsubscribe link is a broken unsubscribe. Pre-send scan on the final
rendered pair (not the template):

```
grep -n '{{' rendered.html rendered.txt   # must print nothing
```

Also block on: empty sponsor fields with the sponsor card still present,
counts not re-verified live that week, and any content URL that already
contains a `?` (see UTM rule below).

## Buttondown mapping — verify before first send

The `{{…}}` names below are this template's placeholder convention. **Exact
Buttondown merge syntax is NOT verified** (QA spec §2.2/§2.9 capability gate:
confirm in Buttondown docs/account before building on assumptions). At Batch 2,
map each row to the real Buttondown token or to the renderer that runs in
front of Buttondown, and record the mapping here. Do not paste this template
into Buttondown and assume the tags resolve.

| Variable | Source | Buttondown / renderer mapping (to verify) |
|---|---|---|
| `{{first_name\|default:"there"}}` | Subscriber field | Buttondown subscriber metadata; if no default-filter support, renderer supplies `there` when empty. Never render a blank greeting. |
| `{{unsubscribe_url}}` | Per-subscriber | Buttondown unsubscribe token. No UTM. Must match the `List-Unsubscribe` / RFC 8058 one-click header target. |
| `{{preferences_url}}` | Per-subscriber | Signed-token preference-centre URL (G-preferences page). No UTM, no password. |
| `{{view_in_browser_url}}` | Per-send | Buttondown archive/web version URL. No UTM. |
| `{{issue_number}}` | Issue record | Renderer constant per issue (also in `<title>` and Reply subject). |
| `{{issue_date}}` | Issue record | Human date, e.g. `Fri 2 Jan 2027`. |
| `{{campaign}}` | Issue record | `weekly-YYYY-MM-DD` (send date). Used in every UTM string. No PII, ever. |
| `{{preheader}}` | Issue record | ≤90 chars, no merge-tag leakage, compresses the cover lines. HTML only — not in the text part. |
| `{{reply_address}}` | Owner constant | Monitored mailbox on the Hub domain, never `noreply@`. Same mailbox as Reply-To so the Reply button and mail-client Reply agree. |
| `{{postal_address}}` | Owner constant | Real postal address, legally required in every footer before any send. Owner supplies; home-vs-business privacy call is his. |
| `{{item_1_url}}` … `{{item_6_url}}` | Issue assembly | Bare article URLs (no query string — template appends UTM). Verify each live before send. |
| `{{tools_url}}`, `{{dictionary_url}}`, `{{skills_url}}`, `{{practice_url}}`, `{{practice_question_url}}` | Seed indexes | Bare URLs, verified live at send time. |
| `{{forward_url}}`, `{{archive_url}}` | Provider/site | Bare URLs; archive = past-issues page. |
| `{{sponsor_headline}}`, `{{sponsor_body}}`, `{{sponsor_cta}}`, `{{sponsor_url}}` | Sponsor record | Plain text only — **never sponsor-supplied HTML**. `rel="sponsored nofollow"` is hard-coded on the CTA in the template and must stay. |
| `{{count_tools}}`, `{{count_tool_categories}}`, `{{count_dictionary_terms}}`, `{{count_skills}}`, `{{count_practice_questions}}`, `{{count_practice_tracks}}` | Live site counts | **Re-verify live at send time; never copy last issue's numbers** (dictionary was 251, then 311, a day apart). Counts labelled by kind; no subscriber count anywhere. |

Send-level fields (not in the body): From name `Sainath · Data Stack Weekly`
(stable once chosen), From/Reply-To = monitored mailbox, Subject = cover
headline/theme (e.g. `No. {{issue_number}} — Check the bill before you
cluster`), preheader as above. Subject options are in
`newsletter-mix-2026-12-29/E-weekly-notes.md`.

## UTM scheme (hard-coded in template)

Content links only:
`?utm_source=newsletter&utm_medium=email&utm_campaign={{campaign}}&utm_content=<section>`
with sections `item-1-read`, `item-2`/`item-2-read` … `item-6`/`item-6-read`,
`shelf-tools`, `shelf-dictionary`, `shelf-skills`, `shelf-practice`,
`practice-question`, `sponsor`, `forward`, `archive`.
No UTM on unsubscribe/preferences/view-in-browser/reply. No PII in URLs, no
shorteners or redirect chains. **Supplied URLs must be bare** — if a URL
already has a query string, the template's `?utm_…` breaks it; fix the URL or
change that link's `?` to `&` deliberately, never ship both.

## Per-issue editorial replacement (not variables)

The body copy in both files is the worked sample issue (clustering cover,
items 01–06, shelf, practice question). Per issue, replace in **both** files:
cover headline/deck, 4 cover lines (must match real items + p. numbers),
editor note, each item's eyebrow/headline/summary/"My take" (owner's take
required per item), practice question + options. Keep HTML and text parts in
sync — same items, same links, same counts.

Short-issue mode (3–4 items): 2 cover lines at larger type, node strip shows
only the real count, issue band reads the real read count, editor note names
it a short issue. Below 3 items, skip the week. The band's "6 reads" and the
node strip 01–06 are copy, not variables — change them with the item count.

Unsold sponsor slot: remove the whole sponsor card/section, or replace with
honest founding-sponsor house copy. Never send empty `{{sponsor_*}}` fields
and never claim reach/clicks that have not happened.
