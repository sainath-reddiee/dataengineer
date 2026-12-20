#!/usr/bin/env python3
"""Generate the how-to/errors internal-links overlay from the audit fix map.

Reads (never executes) the audit JSON + repo data files, validates every
endpoint exists, and writes two generated JS modules:

  src/data/pseo/howtoErrorsLinks.js   in-body / related / same-task / suppress
  src/data/articleGuideRescue.js      article -> how-to/error rescue links

Usage:
  generate_overlay.py --audit howto-errors.json --repo ~/workspace/dehub-internal-links
  generate_overlay.py --audit howto-errors.json --repo <repo> --out-dir generated/

Without --out-dir the modules are written into the repo tree (that is what
apply_patch.py does). With --out-dir they land flat in that directory for
review. Deterministic: sorted keys, stable ordering, no timestamps in output
beyond the audit date.
"""
import argparse
import collections
import json
import pathlib
import re
import sys

# URL section -> graph cluster name used by src/lib/pseo/relatedLinks.js
CLUSTER = {
    "how-to": "how-to", "errors": "errors", "glossary": "glossary",
    "compare": "comparisons", "reference": "reference",
    "articles": "articles", "tools": "tools", "cheatsheets": "cheatsheets",
}
# Slug platform suffixes, longest first so apache-spark wins over spark.
PLATFORMS = ["apache-spark", "apache-kafka", "google-bigquery", "snowflake",
             "bigquery", "databricks", "airflow", "duckdb", "spark",
             "trino", "kafka", "postgres", "dbt", "python"]
PLATFORM_LABEL = {"snowflake": "Snowflake", "bigquery": "BigQuery",
                  "databricks": "Databricks", "airflow": "Airflow",
                  "duckdb": "DuckDB", "spark": "Spark", "apache-spark": "Spark",
                  "trino": "Trino", "kafka": "Kafka", "apache-kafka": "Kafka",
                  "postgres": "Postgres", "dbt": "dbt", "python": "Python",
                  "google-bigquery": "BigQuery"}
# Redirecting article slugs -> final slug (audit broken_or_redirecting).
# articles.json carries BOTH entries; the overlay must point at the final one.
REDIRECTS = {
    "/articles/dbt-state-skip-unchanged-nodes/": "/articles/dbt-state-skip-unchanged-models/",
    "/articles/snowflake-aiceberg-v3-migration-guide/": "/articles/native-tables-to-dynamic-iceberg-v3-snowflake/",
    "/articles/snowflake-cortex-token-usage-monitoring/": "/articles/snowflake-cortex-ai-hidden-token-costs/",
}


def split_href(href):
    sec, slug = href.strip("/").split("/", 1)
    return sec, slug


def page_id(href):
    sec, slug = split_href(href)
    return f"{CLUSTER[sec]}:{slug}"


def load_repo_slugs(repo):
    known = {}
    pseo = repo / "src/data/pseo"
    for sec, sub in [("how-to", "howto"), ("errors", "errors"),
                     ("glossary", "glossary"), ("compare", "comparisons"),
                     ("reference", "reference")]:
        slugs = set()
        for f in sorted((pseo / sub).glob("*.json")):
            slugs |= {i["slug"] for i in json.loads(f.read_text())}
        known[sec] = slugs
    known["articles"] = {a["slug"] for a in json.loads((pseo / "articles.json").read_text())}
    catalog = (repo / "src/data/toolsCatalog.js").read_text(errors="ignore")
    known["tools"] = set(re.findall(r'"slug":\s*"([^"]+)"', catalog)) | \
        set(re.findall(r"slug:\s*'([^']+)'", catalog))
    howto = []
    for f in sorted((pseo / "howto").glob("*.json")):
        howto += json.loads(f.read_text())
    return known, howto


def slug_task(slug):
    """Canonical same-task key from the slug. The `task` field diverges on
    28 audit edges (e.g. postgres delete-duplicates vs
    delete-duplicates-keep-latest), so the slug is the source of truth."""
    s = slug.removeprefix("how-to-")
    for p in PLATFORMS:
        if s.endswith("-in-" + p):
            return s[: -(len(p) + 4)], p
    return s, None


def build(audit, repo):
    known, howto = load_repo_slugs(repo)
    errors = []

    def check(href, where):
        href = REDIRECTS.get(href, href)
        sec, slug = split_href(href)
        if sec not in known or slug not in known[sec]:
            errors.append(f"{where}: unknown endpoint {href}")
        return href

    by_page = collections.defaultdict(lambda: {"inBody": [], "related": [], "sameTask": []})
    seen = set()  # (from_href, to_href) already emitted anywhere in overlay

    def emit(bucket, entry, link):
        key = (entry["from"], link["href"])
        if key in seen:
            return False
        seen.add(key)
        by_page[page_id(entry["from"])][bucket].append(link)
        return True

    # 1) Additions: tools/articles in-body, the rest related-block.
    for e in audit["additions"]:
        to = check(e["to"], "additions")
        check(e["from"], "additions")
        link = {"href": to, "anchor": e["anchor"], "cluster": CLUSTER[e["to_section"]]}
        emit("inBody" if e["placement"] == "in-body" else "related", e, link)

    # 2) Same-task strip: FULL sibling sets (522 directed), not just the 156
    #    missing edges, so the strip is complete in SSG too (SSG has no strip
    #    today). Audit additions must be a subset — asserted below.
    groups = collections.defaultdict(list)
    for h in howto:
        task, platform = slug_task(h["slug"])
        if platform:
            groups[task].append((h, platform))
    full_pairs = set()
    for task, members in sorted(groups.items()):
        if len(members) < 2:
            continue
        for src, _ in members:
            for dst, dst_platform in sorted(members, key=lambda m: m[0]["slug"]):
                if dst["slug"] == src["slug"]:
                    continue
                frm, to = f"/how-to/{src['slug']}/", f"/how-to/{dst['slug']}/"
                full_pairs.add((frm, to))
                emit("sameTask", {"from": frm},
                     {"href": to, "anchor": dst["title"],
                      "platform": PLATFORM_LABEL.get(dst_platform, dst_platform),
                      "cluster": "how-to"})
    audit_same = {(e["from"], e["to"]) for e in audit["same_task_additions"]}
    if not audit_same <= full_pairs:
        errors.append(f"same_task_additions not subset of slug groups: "
                      f"{sorted(audit_same - full_pairs)[:5]}")

    # 3) Inbound rescue: 39 from articles (separate module), 11 related-block
    #    from how-to/errors, 26 with no candidate (skipped, content gap).
    article_rescue = collections.defaultdict(list)
    for e in audit["inbound_rescue"]:
        if not e.get("from"):
            continue
        to = check(e["to"], "inbound_rescue")
        check(e["from"], "inbound_rescue")
        if e["from_section"] == "articles":
            _, slug = split_href(REDIRECTS.get(e["from"], e["from"]))
            if (e["from"], to) not in seen:
                seen.add((e["from"], to))
                article_rescue[slug].append({"href": to, "anchor": e["anchor"]})
        else:
            emit("related", e, {"href": to, "anchor": e["anchor"],
                                "cluster": CLUSTER[e["to_section"]]})

    # 4) Suppression: 200 zero-token cross-platform filler edges, plus every
    #    same-task pair so the related graph does not duplicate the strip
    #    (frees related slots for the next-best relevant target).
    suppress_filler = sorted(
        f"{page_id(e['from'])}|{page_id(check(e['to'], 'review_remove_filler'))}"
        for e in audit["review_remove_filler"])
    suppress_same = sorted(f"{page_id(a)}|{page_id(b)}" for a, b in full_pairs)
    if set(suppress_filler) & set(suppress_same):
        errors.append("filler and same-task suppression overlap")

    if errors:
        raise SystemExit("VALIDATION FAILED:\n  " + "\n  ".join(errors))

    overlay = {
        "version": 1,
        "source": "howto-errors.json audit 2026-12-20 (impl-howto/generate_overlay.py)",
        "byPage": {k: {b: v for b, v in sorted(page.items()) if v}
                   for k, page in sorted(by_page.items())},
        "suppressFiller": suppress_filler,
        "suppressSameTask": suppress_same,
    }
    counts = {
        "inBody": sum(len(p.get("inBody", [])) for p in overlay["byPage"].values()),
        "related": sum(len(p.get("related", [])) for p in overlay["byPage"].values()),
        "sameTask": sum(len(p.get("sameTask", [])) for p in overlay["byPage"].values()),
        "articleRescue": sum(len(v) for v in article_rescue.values()),
        "suppressFiller": len(suppress_filler),
        "suppressSameTask": len(suppress_same),
        "pages": len(overlay["byPage"]),
    }
    return overlay, dict(sorted(article_rescue.items())), counts


HEADER = ("// GENERATED by scripts/generateHowtoErrorsLinks.py from the 2026-12-20\n"
          "// how-to/errors internal-link audit. Do not hand-edit; regenerate.\n")


def render_overlay(overlay):
    return (HEADER +
            "// byPage: in-body tool/article callouts, related-block additions and\n"
            "// the complete same-task sibling strip per how-to/error page.\n"
            "// suppress*: graph edges the related resolver must not render\n"
            "// (zero-token cross-platform filler + same-task pairs the strip owns).\n"
            "export const HOWTO_ERRORS_LINKS = " +
            json.dumps(overlay, indent=1, ensure_ascii=False) + ";\n")


def render_rescue(rescue):
    return (HEADER +
            "// Article slug -> hands-on how-to/error guides (inbound rescue for\n"
            "// near-orphan pages; articles previously linked to none of them).\n"
            "export const ARTICLE_GUIDE_RESCUE = " +
            json.dumps(rescue, indent=1, ensure_ascii=False) + ";\n")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--audit", required=True)
    ap.add_argument("--repo", required=True)
    ap.add_argument("--out-dir", help="write flat here instead of into the repo")
    args = ap.parse_args()
    audit = json.loads(pathlib.Path(args.audit).expanduser().read_text())
    repo = pathlib.Path(args.repo).expanduser()
    overlay, rescue, counts = build(audit, repo)
    if args.out_dir:
        out = pathlib.Path(args.out_dir).expanduser()
        out.mkdir(parents=True, exist_ok=True)
        (out / "howtoErrorsLinks.js").write_text(render_overlay(overlay))
        (out / "articleGuideRescue.js").write_text(render_rescue(rescue))
    else:
        (repo / "src/data/pseo/howtoErrorsLinks.js").write_text(render_overlay(overlay))
        (repo / "src/data/articleGuideRescue.js").write_text(render_rescue(rescue))
    print(json.dumps(counts, indent=1))
    # related 62 = 55 additions + 11 rescue - 4 rescue edges already in the
    # same-task strip (deduped). Unique new edges: 407+156+50-4 = 609.
    expected = {"inBody": 352, "related": 62, "sameTask": 522,
                "articleRescue": 39, "suppressFiller": 200, "suppressSameTask": 522}
    drift = {k: (counts[k], v) for k, v in expected.items() if counts[k] != v}
    if drift:
        print(f"WARNING counts drift vs audit baseline: {drift}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
