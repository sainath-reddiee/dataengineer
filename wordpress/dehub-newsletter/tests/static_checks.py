#!/usr/bin/env python3
"""Static checks for dehub-newsletter (no PHP runtime in this environment).
Run: python3 tests/static_checks.py   (exit 1 on any failure)"""
import re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PHP = sorted(ROOT.rglob("*.php"))
failures = []

def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))
    if not ok:
        failures.append(name)

src = {p: p.read_text() for p in PHP}
all_src = "\n".join(src.values())

check("plugin header present", "Plugin Name:" in src[ROOT / "dehub-newsletter.php"])
_main = src[ROOT / "dehub-newsletter.php"]
_hv = re.search(r"^\s*\*\s*Version:\s*(\S+)", _main, re.M)
_dv = re.search(r"DEHUB_NL2_VERSION',\s*'([^']+)'", _main)
check("header version == DEHUB_NL2_VERSION",
      bool(_hv and _dv) and _hv.group(1) == _dv.group(1))
check("no Buttondown/Jetpack code", not re.search(r"buttondown|jetpack", all_src, re.I))
check("all classes Dehub_NL2_*", all(
    m.startswith("Dehub_NL2_") for m in re.findall(r"^class\s+(\w+)", all_src, re.M)))
check("no bare global functions defined", not re.findall(r"^function\s+\w+", all_src, re.M))
check("REST namespace dehub-nl2/v1 + legacy aliases only", "dehub-nl2/v1" in all_src and "register_legacy_aliases" in all_src)

# Collision check against legacy functions.php if the snapshot is present.
legacy = Path.home() / "workspace/newsletter-production-2026-12-29/integrator/repo/functions.php"
if legacy.exists():
    legacy_fns = set(re.findall(r"^function\s+(\w+)", legacy.read_text(), re.M))
    plugin_fns = set(re.findall(r"function\s+(\w+)", all_src))
    # Method names may repeat legacy function names harmlessly (class scope);
    # what must not repeat is a global function, and none are defined.
    check("no global-function collision with functions.php",
          not re.findall(r"^function\s+\w+", all_src, re.M),
          f"legacy defines {len(legacy_fns)} globals")
    check("legacy auto-send superseded, not scheduled", "wp_schedule_single_event" not in all_src or "dehub_newsletter_send_batch" not in all_src.split("supersede_legacy_autosend")[0])
else:
    print("SKIP legacy collision check (snapshot absent)")

for needle, label in [
    ("dbDelta", "dbDelta migration"),
    ("UNIQUE KEY subscriber_item_type (subscriber_id, item_key, type)", "ledger unique key"),
    ("UNIQUE KEY candidate_subscriber", "queue unique key"),
    ("UNIQUE KEY email_hash", "suppressions unique key"),
    ("DEFAULT 'weekly_only'", "weekly_only default"),
    ("confirm_expires", "confirm expiry column"),
    ("suppressed_at", "suppression columns"),
    ("OPT_IN_META", "post opt-in meta"),
    ("no-newsletter", "no-newsletter tag exclusion"),
    ("announcements", "announcements exclusion"),
    ("WP_IMPORTING", "import/bulk exclusion"),
    ("48 * HOUR_IN_SECONDS", "backfill exclusion"),
    ("hash_hmac", "HMAC seed auth"),
    ("manage_options", "capability seed auth"),
    ("dehub_nl2_seed_secret_hash", "hashed bearer seed auth"),
    ("TRANSITIONS", "gate state machine"),
    ("segment_counts", "segment counts"),
    ("frequency_allows", "weekly-only fail-closed gate"),
    ("topics_match", "topics match"),
    ("PER_DAY_CAP = 1", "1/day cap"),
    ("PER_WEEK_CAP = 3", "3/week cap"),
    ("FRIDAY_THRESHOLD = 5", ">5 Friday rule"),
    ("COALESCE_HOURS = 4", "4h coalesce"),
    ("is_quiet_hours", "quiet hours IST"),
    ("assemble_friday", "Friday assembly"),
    ("DEHUB_NL2_BATCH', 40", "batch 40"),
    ("DEHUB_NL2_DAILY_CAP', 250", "daily cap 250"),
    ("ledger_claim", "ledger dedupe claim"),
    ("placeholder_scan", "placeholder scan"),
    ("'mode' => 'test'", "test mode default"),
    ("LIVE send blocked until a real postal address", "postal live blocker"),
    ("TEST_POSTAL_PLACEHOLDER", "test postal placeholder"),
    ("postal_is_placeholder", "postal placeholder guard"),
    ("postal_for_footer", "postal footer"),
    ("LIVE blocked: postal address", "live flip refusal"),
    ("admin_post_dehub_nl2_seed_test", "seed test action"),
    ("check_admin_referer('dehub_nl2_seed_test')", "seed test nonce"),
    ("send_seed_test", "seed send method"),
    ("test1.", "signed test token"),
    ("seed_test", "seed ledger type"),
    ("List-Unsubscribe-Post: List-Unsubscribe=One-Click", "RFC 8058 header"),
    ("friday_digest", "Friday-digest one-click switch"),
    ("admin_notices", "legacy-page notice hook"),
    ("tools_page_dehub-newsletter-subscribers", "notice scoped to legacy screen"),
    ("legacy_page_notice", "legacy-page notice method"),
    ("Legacy auto-send superseded by DataEngineer Hub Newsletter plugin", "legacy notice wording"),
    ("pre_schedule_event", "legacy schedule block"),
    ("pre_reschedule_event", "legacy reschedule block"),
    ("block_legacy_schedule", "legacy schedule blocker"),
    ("dehub_newsletter_process_forward_queue", "legacy retry callback removed"),
    ("after_setup_theme", "supersede after theme load"),
]:
    check(label, needle in all_src)

check("no stale cutover header", "MUST still be removed" + " at cutover" not in all_src)
check("header documents supersede + test default",
      "reflection-removes the theme" in all_src and "mode=test (admin-only)" in all_src)
templates_all = "\n".join(p.read_text() for p in sorted((ROOT / "templates").glob("*")))
check("templates plain vars only (no filter syntax)",
      ("|def" + "ault:") not in templates_all and ("|def" + "ault:") not in all_src)
check("plain first_name in templates", templates_all.count("{{first_name}}") >= 4)
check("renderer supplies first_name default", "'first_name' => 'there'" in all_src)
check("version pinned 0.1.6", bool(_hv and _dv) and _hv.group(1) == "0.1.6" == _dv.group(1))
check("no stale version constant", "DEHUB_NL2_VERSION', '0.1.2'" not in all_src)  # v0.1.2 seed comment is history
check("postal default empty", "'postal_address' => ''" in all_src)
check("no hardcoded gmail seed", "bugbuster09" not in all_src)

# Balance check per file, ignoring strings and comments (approximation).
def strip_php(s):
    """Remove comments and string literals with a single-pass scanner
    (regex order breaks on quotes inside other quotes, e.g. SQL)."""
    out, i, n = [], 0, len(s)
    while i < n:
        two = s[i:i + 2]
        if two == "/*":
            j = s.find("*/", i + 2)
            i = n if j < 0 else j + 2
        elif two == "//" or s[i] == "#":
            j = s.find("\n", i)
            i = n if j < 0 else j
        elif s[i] in "'\"":
            quote, i = s[i], i + 1
            while i < n:
                if s[i] == "\\":
                    i += 2
                    continue
                if s[i] == quote:
                    i += 1
                    break
                i += 1
            out.append("''")
        else:
            out.append(s[i])
            i += 1
    return "".join(out)

for p, s in src.items():
    t = strip_php(s)
    ok = all(t.count(a) == t.count(b) for a, b in [("{", "}"), ("(", ")"), ("[", "]")])
    check(f"balanced delimiters {p.relative_to(ROOT)}", ok)

# Templates shipped and placeholder inventory is non-trivial.
for name in ["E-weekly.html", "E-weekly.txt", "D-article.html", "D-article.txt",
             "G-confirm.html", "G-confirm.txt", "G-welcome.html", "G-welcome.txt",
             "G-preferences.html"]:
    f = ROOT / "templates" / name
    check(f"template {name}", f.exists() and f.stat().st_size > 500)
e_html = (ROOT / "templates/E-weekly.html").read_text()
check("E template under 80KB budget", len(e_html.encode()) <= 81920, str(len(e_html.encode())))

# View-in-browser (agent4): hosted route, scoped tokens, sanitised copy.
for needle, label in [
    ("'/view'", "view route registered"),
    ("function view_page", "view handler"),
    ("make_view_token", "scoped view token mint"),
    ("view_token_data", "scoped view token verify"),
    ("'view1.'", "view1 token prefix"),
    ("render_hosted", "sanitised hosted render"),
    ("hosted_wrap", "hosted banner/meta wrap"),
    ("noindex,nofollow,noarchive", "hosted noindex meta"),
    ("X-Robots-Tag", "X-Robots-Tag header"),
    ("private, no-store, max-age=0", "no-store cache header"),
    ("Referrer-Policy", "referrer policy header"),
    ("canonical_url", "D canonical URL"),
    ("'/weekly/'", "archive defaults to /weekly/"),
    ("'view_in_browser_url'), true", "payload cannot forge view URL"),
]:
    check(label, needle in all_src)
check("no generic view-in-browser default",
      "array('view_in_browser_url', 'archive_url', 'forward_url')" not in all_src)
check("preferences template has no dead view link",
      "{{view_in_browser_url}}" not in (ROOT / "templates/G-preferences.html").read_text())
for name in ["E-weekly.html", "D-article.html", "G-confirm.html", "G-welcome.html"]:
    check(f"{name} keeps view-in-browser link",
          "{{view_in_browser_url}}" in (ROOT / "templates" / name).read_text())

# Phase 1 links (integrator merge): preferences/unsubscribe/friday/TEST copies.
for needle, label in [
    ("rest_pre_serve_request", "raw HTML serve hook"),
    ("function serve_html_pages", "serve_html_pages"),
    ("'/view'", "serve hook covers view route"),
    ('name="topic[]"', "topic[] checkboxes"),
    ("NOTICE:START", "preferences notice block"),
    ("TEST preview — nothing was saved", "seed prefs no-write copy"),
    ("function unsubscribe_html", "unsubscribe HTML page"),
    ("unsuppress_unsubscribe_only", "resubscribe clears unsubscribe suppression only"),
    ("suppression_reason", "suppression reason lookup"),
    ("'/newsletter/?frequency=' . $state", "friday honest redirect states"),
    ("/newsletter/?frequency=", "friday slash redirect"),
    ("/newsletter/?confirmed=1", "confirm slash redirect"),
    ("Double query string", "double-? scan rule"),
    ("function welcome_vars", "welcome vars defaults"),
    ("function payload_defaults", "payload builder defaults"),
    ("make_test_token((string) get_option('admin_email'), $candidate->type)", "preview seed token"),
    ("add_query_arg('token'", "token URLs via add_query_arg"),
]:
    check(label, needle in all_src or needle in templates_all)
check("D has no friday block", "{{friday_digest_url}}" not in (ROOT / "templates/D-article.html").read_text())
check("no double-? friday link anywhere", "{{friday_digest_url}}?utm_" not in templates_all)
check("no /newsletter? redirect without slash", "/newsletter?" not in all_src)
check("no preview-token assignment", "'token' => 'preview-token'" not in all_src)
check("E no Share/forward", ">Share<" not in (ROOT / "templates/E-weekly.html").read_text())
check("footer brand once E txt footer", (ROOT / "templates/E-weekly.txt").read_text().rsplit("DataEngineer Hub",1)[0].count("----")>=1)
check("no tagline in E footer", "vendor documentation" not in (ROOT / "templates/E-weekly.txt").read_text().split("----")[-1])
check("sponsor rel E", 'rel="sponsored nofollow"' in (ROOT / "templates/E-weekly.html").read_text())
check("brand-free TEST postal", "[TEST ONLY" in all_src)


# Editorial rich v0.1.5 pins
for name in ["E-weekly.html","D-article.html","G-confirm.html","G-welcome.html"]:
    t=(ROOT/"templates"/name).read_text()
    check(f"{name} postal var once", t.count("{{postal_address}}")==1)
    check(f"{name} footer anchor", 'class="footer"' in t)
    check(f"{name} no TEST postal literal", "[TEST ONLY" not in t)
    check(f"{name} dark media", "prefers-color-scheme:dark" in t)
check("E 5 reads vars", all("{{item_%d_title}}"%i in (ROOT/"templates/E-weekly.html").read_text() for i in range(1,6)))
check("E editor take shelf practice", all(v in (ROOT/"templates/E-weekly.html").read_text() for v in ["{{editor_take_body}}","{{shelf_dictionary_term}}","{{practice_question}}"]))
check("D TLDR takeaways passes related3", all(v in (ROOT/"templates/D-article.html").read_text() for v in ["{{article_tldr}}","{{takeaway_5}}","{{pass_3_body}}","{{related_3_title}}"]))
check("welcome count vars", all(v in (ROOT/"templates/G-welcome.html").read_text() for v in ["{{count_guides}}","{{count_practice}}","{{counts_verified_label}}"]))
check("optional markers", "OPTIONAL:sponsor:START" in (ROOT/"templates/E-weekly.html").read_text() and "OPTIONAL:tool:START" in (ROOT/"templates/D-article.html").read_text())
check("VML present", "v:roundrect" in templates_all)
check("no house-fill sponsor", "House note, not a paid sponsor" not in all_src)
check("assembly 5 reads", "LIMIT 5" in all_src and "5-read minimum" in all_src)
check("related 3", "'posts_per_page' => 3" in all_src)
check("sponsor rel D", 'rel="sponsored nofollow"' in (ROOT/"templates/D-article.html").read_text())

# Legacy subscribe cutover v0.1.6 pins
for needle, label in [
    ("register_legacy_aliases", "legacy alias registration"),
    ("'wp/v2', '/newsletter/subscribe'", "legacy subscribe alias"),
    ("'dehub/v1', '/newsletter/confirm'", "legacy confirm alias"),
    ("'dehub/v1', '/newsletter/unsubscribe'", "legacy unsubscribe alias"),
    ("register_newsletter_endpoint", "legacy named removal"),
    ("dehub_nl2_paused", "paused subscribe error"),
    ("confirm=paused", "paused confirm redirect"),
    ("HTTP_CF_CONNECTING_IP", "CF-aware client IP"),
    ("purge_expired_pendings", "pending purge"),
    ("postal_is_placeholder()) {\n            return new WP_Error('dehub_nl2_blocked'", "transactional postal block"),
]:
    check(label, needle in all_src)

print(f"\n{len(failures)} failure(s)" if failures else "\nALL CHECKS PASSED")
sys.exit(1 if failures else 0)
