# SEO Audit: dataengineerhub.blog (2026-12-07)

Scope: all 130 URLs in sitemap.xml fetched live (100% HTTP 200), plus robots.txt, headers, llms.txt, AI discovery files. Business type: Publisher / technical blog with free tools and certification practice content.

Limitations: the claude-seo runtime reported "not ready" (needs `/seo setup`), so specialist subagents, rendered-page capture, screenshots and Google/backlink data were not run. PageSpeed Insights returned a quota error (429). Performance/CWV, backlinks, GSC indexation and visual checks are therefore NOT scored from real data. Analysis below is from raw HTML.

## Health score (estimate): 79 / 100

| Category | Score | Note |
|---|---|---|
| Technical SEO | 90 | Clean crawl, HTTPS/HSTS, canonicals, redirects correct |
| Content quality | 78 | Strong depth, but E-E-A-T and AdSense blockers per memory notes |
| On-page SEO | 74 | Title/description length issues, slug typos |
| Schema | 76 | Good Article/Breadcrumb; FAQ on only 54 pages; homepage lacks Blog/CollectionPage |
| Performance | n/a | Not measured (PSI quota). Estimated 70 pending data |
| AI search readiness | 92 | llms.txt, llms-full, ai-catalog, Content-Signal, speakable |
| Images | 82 | Alt text on all 467 imgs, dimensions set |

## What works
- 130/130 URLs return 200; no noindex leaks, canonicals self-referencing on every page, no duplicate titles or descriptions, exactly one H1 per sampled page.
- Non-slash URLs 308 to trailing-slash; www and http 301; proper 404 status for unknown paths.
- Security headers: HSTS, nosniff, frame-ancestors, referrer-policy, permissions-policy. Cloudflare HTTP/3.
- robots.txt is well-formed, sitemap index + llm-sitemap declared, ad crawlers named explicitly, junk params blocked.
- AI readiness: llms.txt, llms-full.txt, llm-sitemap.json, /.well-known/ai-catalog.json, api-catalog, openapi.json, Content-Signal header, SpeakableSpecification.
- Images: 467 total, all with alt and width; 
- ads.txt, rss.xml, favicon present.

## Findings

### High
1. **Over-long titles (7 pages)**: article titles of 102 and 120 characters (Airflow LLM cost, incremental processing), plus 85 (certification), 73, 70, 68, 66. Google will truncate and may rewrite. Target 50-60 characters.
2. **Meta descriptions truncated with "..." (5 articles) and over 160 chars (10 pages, up to 200)**. Truncated mid-sentence descriptions look unfinished in SERPs. Several are first-paragraph copies (e.g. the small-data post description starts with a hook sentence, not a summary).
3. **Twitter/X card tags missing on article pages** (only 1 on homepage). OG tags are present, so impact is limited to X previews.
4. **/og-image.png returns 404**. If any template or schema still references it, social/rich results lose the image. Verify references.

### Medium
5. **URL slug typos**: `rag-retrieval-augumented-generation...`, `data-contracts-schema-brekage-guide`, `2extract-web-scraping-python-mcp`. Rename with 301s; low cost, better keyword match and trust.
6. **FAQPage schema on only 54 of 106 articles** while Article schema is present on all. Google restricts FAQ rich results for most sites, so value is for AI citation, not SERP. Do not add FAQs just for schema; add only where real questions exist.
7. **Homepage JSON-LD** has WebSite/Organization/Person/SearchAction but no Blog/CollectionPage or ItemList. Hub pages (/articles/, /cheatsheets/, /tools/) have no JSON-LD at all.
8. **/about/ schema** is AboutPage + Person; add sameAs links (LinkedIn, GitHub), credentials (SnowPro) in Person schema for E-E-A-T.
9. **Short titles on thin utility pages** (Privacy, Terms, Disclaimer, Refund) are fine, but `dbt Commands Cheat Sheet` (24 chars) leaves room for intent keywords.
10. **Homepage has zero images and only 27 unique internal links**; add a featured/latest articles block with images to improve discovery and LCP-neutral visual engagement.
11. **106 images lack `loading` attribute** (about one per page). If this is the hero/LCP image that is correct (add `fetchpriority="high"`); otherwise add `loading="lazy"`.
12. **Images are PNG/JPG** (about 90% of local images). Serve WebP/AVIF via Cloudflare Polish or build step.

### Low
13. Meta descriptions on homepage (164) and a few tools slightly over 160.
14. `changefreq`/`priority` in sitemap are ignored by Google; harmless. Keep `lastmod` accurate (about page last 2026-03-01 is OK).
15. Sitemap lists 106 articles; articles page says "106", consistent.

## Strategic items (from project memory, not re-verified live)
- AdSense review not yet requested; community features are noindexed until approval. Resolve the remaining blockers in the memory file before reapplying.
- Editorial standards page exists (/editorial-standards/); link it from the footer and every article byline.

## Not measured
Core Web Vitals (LCP/INP/CLS), CrUX field data, GSC indexation and queries, backlink profile and referring domains, mobile screenshots, JS-rendered DOM. Run `/seo setup`, then re-run the audit, and connect GSC for real data.
