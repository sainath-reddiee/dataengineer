# D Article — variables, Buttondown mapping, placeholder scan

**DataEngineer Hub · production template · 29 Dec 2026 · FLAG OFF — no send.**
Files: `D-article.html` (email only, chrome stripped) + `D-article.txt`
(hand-written plain-text part, same variables). Approved E+D+G mix;
sending system per QA-and-sending-spec §2.4–2.9 (approval gate, weekly-only
hard promise, coalescing, ledger). This file is the contract between the
template and whatever renders it.

## Inbox (from D notes, finalised here)
- **From:** `Sainath · DataEngineer Hub` — monitored inbox, never noreply.
- **Subject (default):** `New guide: {{article_title_short}}` — keep ≤ ~60 chars.
  Sample: “New guide: Snowflake clustering keys, priced honestly”.
  Variants: curiosity (“Clustering keys: the maintenance bill nobody shows
  you”) / labelled (“[Snowflake · Cost] When clustering burns credits”).
- **Preheader (`{{preheader}}`, ≤90 chars, never repeats the subject):**
  sample “When they pay, when they burn credits — plus 3 takeaways in 60
  seconds.” No merge-tag leakage: preheader is pre-rendered plain text.

## Rendering model — read this first
Buttondown templating is Django-based and its native variable list is short
(docs: https://docs.buttondown.com/templating — `unsubscribe_url`,
`manage_subscription_url`, `email.absolute_url`, `subscriber.metadata.*`,
`subscriber.email/tags/…`). It has **no** article/content variables, and
Django renders unknown variables as **blank, silently**. Therefore:

1. **Our renderer pre-renders every content variable** (candidate → HTML+TXT)
   before anything reaches Buttondown. Buttondown never sees them.
2. **Only the allowlisted Buttondown tags below survive** into the uploaded
   email (Naked mode, https://docs.buttondown.com/naked-mode — which itself
   requires `{{ unsubscribe_url }}` to be present).
3. **Placeholder scan (below) runs after pre-render and blocks the send**
   on anything else. A blank title/TL;DR/link in a sent email is the failure
   this prevents.

| Source placeholder (this template) | Becomes, at upload | Who resolves it |
|---|---|---|
| `{{first_name\|default:"there"}}` | `{{ subscriber.metadata.first_name\|default:"there" }}` | Buttondown, per subscriber. Metadata `first_name` must be collected at signup or synced; absent ⇒ “there”. |
| `{{unsubscribe_url}}` | unchanged — native | Buttondown, per subscriber. Also required in Naked mode. List-Unsubscribe/RFC 8058 header is provider-level; verify in test-send headers. |
| `{{preferences_url}}` | `{{ manage_subscription_url }}` | Buttondown, per subscriber. **Requires the Portal to be enabled** (docs) — verify in Batch 2 capability gate. If our own G-preferences page is used instead, this becomes a per-subscriber signed URL via `{{ subscriber.metadata.preferences_url }}`; pick one, never both. |
| `{{view_in_browser_url}}` | `{{ email.absolute_url }}` | Buttondown. |
| `{{friday_digest_url}}` | `{{ subscriber.metadata.friday_digest_url }}` | **Per-subscriber signed one-click frequency switch**, synced into metadata (or an equivalent token endpoint). It must actually switch frequency to Friday-digest, not open a form. **Blocker:** do not ship the link until that endpoint + the weekly-only dispatch re-filter exist. Never fake it by appending `?frequency=…` to a generic preferences URL. |
| Everything else (`{{article_*}}`, counts, sponsor, …) | literal text/URLs | Our pre-renderer, per campaign. |
| `{{postal_address}}` | literal real address | Owner-supplied constant. **Blocks first send until real.** |

## Variable inventory (all required unless marked optional)
Source key: **WP/seed** = article frontmatter or seed indexes · **Candidate**
= approval-gate record · **Owner** = constant/input · **Live count** =
re-verified at send time, passed as a formatted string (e.g. `1,995`).

| Variable | Source | Rules / sample |
|---|---|---|
| `preheader` | Candidate | ≤90 chars, plain text, no subject repeat |
| `version_tag` / `publish_date` | Candidate | `v2026.12.29` / `Tue 29 Dec 2026` |
| `article_label` | WP/seed | `New guide` or `Updated` (see label variants) |
| `topic_1` / `topic_2` | WP/seed | Chips, e.g. `Snowflake` / `Cost`; short — they wrap, but keep ≤14 chars |
| `reading_time` | WP/seed | `9 min` (template appends “read”) |
| `article_title` / `article_title_short` | WP/seed | Full title in email; short form feeds subject |
| `article_intro` | Candidate | 2–3 sentences, greeting is separate; TL;DR never merged into it |
| `article_url` | WP/seed | Absolute `https://`, **no query string** (template appends `?utm_…`) |
| `article_tldr` | WP/seed | Standalone paragraph; if it can't stand alone, no article email (thin mode) |
| `takeaway_1..3_title` / `_body` | Candidate (~10 min writing) | Title is the bold lead sentence, body 1–2 sentences |
| `fig_title`, `fig_label_1/2`, `fig_1/2_before/after_label`, `fig_caption`, `fig_aria_label` | Candidate | Labels wrap at 320px; keep short. `fig_aria_label` states the full point, no double quotes inside. Bar **widths % are hand-edited in the HTML copy** per guide; caption must say illustrative unless real measured data with source. No honest diagram ⇒ drop Fig. 1 block, don't invent one |
| `related_1..3_label` / `_reading_time` / `_title` / `_description` / `_url` | Seed indexes | Label `Updated`/`New guide`; verify each URL live before send |
| `tool_title` / `tool_description` / `tool_url` | Seed (Stackpile) | Absolute URL, no query string |
| `skill_title` / `skill_url` | Seed (DE skills) | Matching skill; template renders “— 1 of {{count_skills}} DE skills” |
| `practice_track` / `practice_topic` / `practice_question` / `practice_option_a..d` | Seed (practice) | Answer/explanation on site only, never hidden in email |
| `practice_url` / `practice_track_url` | Seed | No query string — template appends `?choice=a..d&utm_…` |
| `sponsor_headline` / `sponsor_body` / `sponsor_link_text` / `sponsor_url` | Sponsor record | Copy/URL only, **never sponsor HTML**. `rel="sponsored nofollow"` is hard-coded on the anchor in the template (the Outlook VML twin carries the same href; VML has no rel). Unsold ⇒ house-fill Stackpile/skills in the same card |
| `campaign` | Candidate | `article-<slug>` per spec §2.9, URL-safe, e.g. `article-snowflake-clustering-keys` |
| `count_tools` / `count_tool_categories` / `count_skills` / `count_practice_questions` / `count_practice_tracks` | **Live count** | Re-verify live at send time; never hard-code, never reuse last issue's numbers (dictionary was 251→311 in a day). Labelled by kind, formatted with commas |
| `first_name`, `preferences_url`, `unsubscribe_url`, `view_in_browser_url`, `friday_digest_url`, `postal_address` | See mapping table | Per-subscriber / owner constant |

Escaping: HTML-escape every text variable; URL variables must validate as
absolute `https://` with no query string and no PII; `campaign` is
`[a-z0-9-]` only. No shorteners/redirect chains; sponsor's own params only
if agreed in writing (ours stay).

## UTM (hard-coded in template, distinct `utm_content` per slot)
Every content link: `utm_source=newsletter&utm_medium=email&
utm_campaign={{campaign}}&utm_content=<slot>` with slots `article-primary`,
`article-save`, `related-1..3`, `tool-card`, `skill-card`, `practice-a..d`,
`practice-track`, `sponsored`, `friday-digest`. Footer compliance links
(preferences/unsubscribe/view-in-browser) carry **no UTMs**. Plain-text part
carries the identical URLs.

## Label variants (swap style + dot together, never gold text)
Template ships related-1/3 as UPDATED (outlined rust-dark label + gold dot)
and related-2 as NEW GUIDE (filled rust label + rust dot) — that arrangement
is sample shape, not a rule. Per guide: `Updated` ⇒ outlined label
(`color:#8F3C1E;border:1px solid #E7DCC9`) + gold dot `bgcolor="#C98A2D"`;
`New guide` ⇒ filled label (`background:#B5502A;color:#FFFDF8`) + rust dot.
Gold `#C98A2D` on paper/cream is 2.9:1 — decorative dot only, the text
label carries the meaning. Same swap for the top `article_label` chip.

## Thin / minor-post mode (from D notes — unchanged)
Full D only for flagship guides with a real standalone TL;DR, 3 honest
takeaways and a diagram worth plating. Minor posts: **no article email** —
fold into Friday digest as one changelog entry. Thin mode if a send is truly
warranted: masthead → label/chips → title → 2-sentence intro → TL;DR plate →
primary CTA → sign-off → Friday link → footer (drop 01–04, fig, related,
tool, practice, sponsor). Weekly-only readers never receive D at all
(dispatch re-filter, spec §2.5).

## Placeholder scan rule (pre-send gate — all must pass, any fail = block)
Run on the **pre-rendered** HTML + TXT + subject + preheader, after the
Buttondown translation above:

1. **Allowlist:** the only `{{ … }}` remaining are
   `{{ subscriber.metadata.first_name|default:"there" }}`,
   `{{ unsubscribe_url }}`, `{{ manage_subscription_url }}` (or the chosen
   metadata preferences URL), `{{ email.absolute_url }}`,
   `{{ subscriber.metadata.friday_digest_url }}`.
   Any other `{{` or any `{%` ⇒ **block**.
2. **No residue:** no `TBD`, `Lorem`, `example.com`, `{{postal_address}}`,
   empty `href=""`, `href="?"`, or `utm_campaign=&` / `utm_campaign={{`.
3. **Sponsor:** exactly one `rel="sponsored nofollow"`; SPONSORED label
   present in HTML and TXT.
4. **Links:** every content href absolute `https://`, carries its slot UTM;
   footer hrefs carry none; practice hrefs carry `choice=a..d`.
5. **Counts:** count variables replaced with values verified live that day,
   recorded in the candidate preview next to their source.
6. **Size:** rendered HTML ≤80 KB (Gmail clips ~102 KB); TXT present and
   carrying the same links/labels.

Reference check (adapt paths; exit non-zero blocks):

```bash
# after pre-render + Buttondown translation
grep -o '{{[^}]*}}' D-article.rendered.html D-article.rendered.txt | sort -u
# ^ output must be a subset of the allowlist above; anything else blocks.
grep -nE 'TBD|Lorem|example\.com|href=""|utm_campaign=(&|")' \
  D-article.rendered.html D-article.rendered.txt && echo BLOCK
grep -c 'rel="sponsored nofollow"' D-article.rendered.html  # must be 1
wc -c D-article.rendered.html                                # must be <= 81920
```

## Open blockers before any send (flag OFF until cleared)
Real `postal_address`; Buttondown account + Portal/capability verification
(tags, metadata, API, List-Unsubscribe) per spec §2.2 Batch 2; Friday-digest
one-click endpoint + weekly-only enforcement; approval gate live; owner seed
test sends (Gmail app dark, Outlook Windows/Outlook.com, Apple Mail) + his
phone check. Template alone keeps none of these promises.

## Full placeholder inventory (machine-checked against both files)

HTML carries 71 distinct placeholders; TXT carries the same set minus
`preheader` and `fig_aria_label` (HTML-only). Ranges above expand to:

- `{{article_intro}}`
- `{{article_label}}`
- `{{article_title}}`
- `{{article_tldr}}`
- `{{article_url}}`
- `{{campaign}}`
- `{{count_practice_questions}}`
- `{{count_practice_tracks}}`
- `{{count_skills}}`
- `{{count_tool_categories}}`
- `{{count_tools}}`
- `{{fig_1_after_label}}`
- `{{fig_1_before_label}}`
- `{{fig_2_after_label}}`
- `{{fig_2_before_label}}`
- `{{fig_aria_label}}`
- `{{fig_caption}}`
- `{{fig_label_1}}`
- `{{fig_label_2}}`
- `{{fig_title}}`
- `{{first_name|default:"there"}}`
- `{{friday_digest_url}}`
- `{{postal_address}}`
- `{{practice_option_a}}`
- `{{practice_option_b}}`
- `{{practice_option_c}}`
- `{{practice_option_d}}`
- `{{practice_question}}`
- `{{practice_topic}}`
- `{{practice_track}}`
- `{{practice_track_url}}`
- `{{practice_url}}`
- `{{preferences_url}}`
- `{{preheader}}`
- `{{publish_date}}`
- `{{reading_time}}`
- `{{related_1_description}}`
- `{{related_1_label}}`
- `{{related_1_reading_time}}`
- `{{related_1_title}}`
- `{{related_1_url}}`
- `{{related_2_description}}`
- `{{related_2_label}}`
- `{{related_2_reading_time}}`
- `{{related_2_title}}`
- `{{related_2_url}}`
- `{{related_3_description}}`
- `{{related_3_label}}`
- `{{related_3_reading_time}}`
- `{{related_3_title}}`
- `{{related_3_url}}`
- `{{skill_title}}`
- `{{skill_url}}`
- `{{sponsor_body}}`
- `{{sponsor_headline}}`
- `{{sponsor_link_text}}`
- `{{sponsor_url}}`
- `{{takeaway_1_body}}`
- `{{takeaway_1_title}}`
- `{{takeaway_2_body}}`
- `{{takeaway_2_title}}`
- `{{takeaway_3_body}}`
- `{{takeaway_3_title}}`
- `{{tool_description}}`
- `{{tool_title}}`
- `{{tool_url}}`
- `{{topic_1}}`
- `{{topic_2}}`
- `{{unsubscribe_url}}`
- `{{version_tag}}`
- `{{view_in_browser_url}}`
