# Action Plan: dataengineerhub.blog

## Phase 1 (Week 1): High
- Shorten 7 over-long titles to 50-60 chars (two are 102 and 120 chars).
- Rewrite 5 truncated and 10 over-long meta descriptions to 140-155 chars, complete sentences.
- Add twitter:card (summary_large_image) + twitter:title/description/image to the article template.
- Find references to /og-image.png (404) and point to a real image.

## Phase 2 (Weeks 2-3): Medium
- Fix slug typos (augumented, brekage, 2extract) with 301 redirects in _redirects and update sitemap, internal links.
- Add Blog/CollectionPage + ItemList JSON-LD to homepage and /articles/; add sameAs and credentials to Person schema.
- Add latest-articles block with images to homepage; raise internal link count.
- Convert images to WebP/AVIF; set fetchpriority=high on LCP image, lazy on the rest.

## Phase 3 (Month 2): Content and authority
- Run /seo setup, then collect GSC + CrUX data; identify pages with impressions and CTR below 2%.
- Cluster articles into hubs (Snowflake, Airflow, CDC, interview prep) with pillar pages.
- Build backlinks via original benchmarks (e.g. LLM cost tracking, CDC handoff) and tool pages.

## Phase 4: Monitoring
- Baseline with seo-drift after fixes; re-audit monthly; track AdSense blockers.
