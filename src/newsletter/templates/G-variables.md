# G templates — variables & wiring (Agent 3/6, 29 Dec 2026)

**Flag OFF, no send.** Production templates split from the approved E+D+G mock
(`newsletter-mix-2026-12-29/G-welcome.html` + `G-preferences.html`), preview chrome
stripped. Nothing here sends until the owner enables the sending system and every
variable below is wired. **Pre-send rule (QA §1.4/§2.9): any unresolved `{{…}}`
in the rendered output blocks the send** — including inside HTML comments
(`{{from_email}}`, `{{…}}` scan note), so strip comments or resolve them at build.

## ⚠️ Owner decision pending — confirm expiry: 48 hours vs 7 days
Round 1 rules say 48h; the G mock copy said 7 days (QA §2.8: "pick one, make copy
+ code agree"). Copy therefore uses **`{{confirm_expiry_label}}`** in
`G-confirm.html` + `G-confirm.txt` ("The link expires in {{confirm_expiry_label}}.")
and unconfirmed-address deletion is worded "after the link expires". Set exactly
one value — `"48 hours"` or `"7 days"` — matching the provider's actual token
lifetime and unconfirmed-address retention, before any send. Do not hard-code
either number back into the template.

## Files
| File | Kind | Subject / title | Preheader |
|---|---|---|---|
| `G-confirm.html` + `G-confirm.txt` | Transactional double opt-in email (multipart/alternative) | `Confirm your subscription — one click` | `One click to confirm. Ignore this if it was not you.` |
| `G-welcome.html` + `G-welcome.txt` | Welcome letter, sent immediately after confirmation | `You're in — here's what happens next` | `Friday Weekly by default. Set your topics in a minute.` |
| `G-preferences.html` | **Web page — never email this file** | `Your preferences — DataEngineer Hub` | n/a |

From (both emails): `Sainath · DataEngineer Hub <{{from_email}}>`; Reply-To
monitored by Sainath, never noreply (copy promises replies reach him).
Alternate subject/preheader options: `G-notes.md` in the mock folder.

## Variables by file
### Shared (confirm + welcome, HTML + txt)
| Variable | Source / rule |
|---|---|
| `{{first_name\|default:"there"}}` | Subscriber field; translate to provider merge syntax, keep "there" fallback — never blank/raw |
| `{{preferences_url}}` | Signed per-subscriber token link, no login. **No UTM** (token link) |
| `{{unsubscribe_url}}` | One-click, immediate, no exit survey. **No UTM.** Pair with RFC 8058 `List-Unsubscribe` + `List-Unsubscribe-Post` headers at send level (QA §2.8) |
| `{{view_in_browser_url}}` | Hosted copy of that email. No UTM |
| `{{postal_address}}` | Real postal address, owner-supplied, identical footer across E/D/G. Required before first send |
| `{{from_email}}` | Comment/header only; authenticated sending domain/subdomain |

### G-confirm only
| Variable | Source / rule |
|---|---|
| `{{confirm_url}}` | Single-use, signed, expiring token. Button (anchor + VML), fallback link, and txt line. **No UTM / no tracking params** — can break token validation. Fallback link is `word-break:break-all` so a long token cannot force phone overflow |
| `{{confirm_expiry_label}}` | `"48 hours"` **or** `"7 days"` — owner decision above; must equal provider token lifetime |

Confirm carries **no sponsor, no UTM anywhere, no marketing cross-sell**
(transactional hygiene, G-notes). The only "sponsor" string in the file is the
header comment saying so.

### G-welcome only
| Variable | Source / rule |
|---|---|
| `{{guides_url}}`, `{{tools_url}}`, `{{practice_url}}` | Real live slugs, confirm at wiring — not guessed. Template appends `?utm_source=newsletter&utm_medium=email&utm_campaign=welcome&utm_content=…`; if a URL already contains `?`, join with `&` instead |
| `{{count_pages}}` `{{count_tools}}` `{{count_tool_categories}}` `{{count_dictionary_terms}}` `{{count_practice_questions}}` `{{count_practice_tracks}}` | Re-verify live at send time, never hard-code stale counts (QA §2.9). 29 Dec 2026 values: 4,340 / 120 / 12 / 311 / 1,995 / 15 |
| `{{sponsor_name}}` `{{sponsor_one_line}}` `{{sponsor_url}}` `{{sponsor_link_text}}` | One labelled slot allowed in Welcome only, `rel="sponsored nofollow"` hard-coded. **If unsold, delete the whole `SPONSOR:START…END` block** (HTML + txt) — placeholder sponsor text must never reach a send. No metrics claimed |

Dictionary link is the known live URL
`https://dataengineerhub.blog/technical-dictionary/` + welcome UTM.
UTM pattern (content links only): `utm_source=newsletter&utm_medium=email&
utm_campaign=welcome&utm_content=start-here-guides|start-here-tools|
start-here-dictionary|start-here-practice|ps-practice`. No UTM on token links
(preferences/unsubscribe/view-in-browser) or the sponsor URL (sponsor's own
params only if agreed).

### G-preferences (web page)
| Variable | Source / rule |
|---|---|
| `{{email}}`, `{{current_frequency_label}}` | Subscriber address + current setting, from the signed token |
| `{{preferences_token}}` | Hidden form field; server validates the signed token on GET **and** POST. No password |
| `{{preferences_form_action}}` | POST endpoint (provider or signed-token endpoint). Native form, works with **zero JavaScript** — no script tags in file |
| `{{checked_weekly_only}}` `{{checked_every_article}}` `{{checked_both}}` | Emit `checked` on exactly one, `""` on the others, from saved state. **New-subscriber default = `weekly_only`** (Friday Weekly only) |
| `{{checked_topic_snowflake\|dbt\|airflow\|sql\|spark\|kafka\|aws}}` | Emit `checked`/`""` per saved topics. 7 topics; none picked = editor's choice / all topics (stated on page) |
| `{{saved_message}}` | Render the `SAVED:START…END` block **only** after a successful save; omit it on first load |
| `{{unsubscribe_url}}` | "Unsubscribe from everything" below the form + footer: one click, immediate, no exit survey, separate from the save form |
| `{{preferences_url}}`, `{{view_in_browser_url}}`, `{{postal_address}}` | Shared footer, identical text across E/D/G |

Frequency values posted: `weekly_only` (default) / `every_article` / `both`
(deduplicated). Topic values posted: `topic=snowflake|dbt|airflow|sql|spark|kafka|aws`
(repeated field). Semantics + fail-closed weekly-only enforcement: QA §2.5 —
weekly-only readers must never receive article emails; queue-build **and**
dispatch-time filtering.

## Rendering contract (all files)
- Fluid: `width:100%;max-width:600px` paper + `@media ≤640px` `width:100%!important`,
  padding 52→24px (≤380px: 20px, H1 26px), full-width button, masthead meta hidden.
  Verified substituted at 390 + 320 (see checkpoint.md).
- Dark complete: every text node classed (`ink`/`bodytext`/`muted`/`rusttext`/`link`),
  `prefers-color-scheme:dark` palette **plus `[data-ogsc]`/`[data-ogsb]` mirrors**
  for Outlook.com/app in both emails; preferences page dark via media query.
- Outlook (Windows): MSO ghost table (600px) + VML `v:roundrect` button fallback;
  non-MSO anchor hidden from Outlook via conditional comments.
- Zero images, zero JS in emails; inline CSS carries the design, `<style>` is
  media/dark progressive enhancement only. `color-scheme` + `supported-color-schemes`
  meta `light dark`.
- Gold `#C98A2D` carries **no text** anywhere in G (2.9:1 on paper fails, QA §1.2);
  rust `#B5502A` / rust-dark `#8F3C1E` only. Footer links padded
  (`display:inline-block;padding:4px 2px`, line-height 1.9) for tap targets (QA §1.2).
- Sizes ≤80KB budget (QA §1.4): confirm 8,949 B · welcome 16,214 B ·
  preferences 10,359 B · txt 1,099 / 3,078 B. Well under Gmail ~102KB clipping.
- Plain-text parts are hand-written mirrors: button URLs on their own lines,
  confirm fallback URL + expiry/ignore lines verbatim, sponsor block marked for
  deletion when unsold. Always send multipart/alternative.
