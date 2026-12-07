# Fixes applied (2026-12-07), uncommitted in working tree

Verified: full `npm run build` passes every gate; built pages checked in dist/.

## Fixed
- Twitter/X card tags now injected into every generated HTML page (derived from each page's own og tags) via the write hook in scripts/generateStaticPagesIncremental.js.
- 7 over-long article titles and 7 truncated or over-long article descriptions rewritten in src/data/seoOverrides.js (all titles now 60 chars or fewer, descriptions 160 or fewer). Medallion title and zero-copy description tightened.
- Certification, SQL Playground, Snowflake/Databricks/BigQuery/warehouse-comparison tools, cheat sheets hub, Python cheat sheet, refund policy and homepage descriptions shortened to under 160 chars.
- /articles/ now has one CollectionPage + ItemList JSON-LD (106 items) replacing the old slash-less CollectionPage.

## Audit findings that were wrong (corrected)
- /og-image.png 404: nothing references it; the real file is og-image.jpg.
- Homepage "no article block": it already has a Latest articles section (28 article links; the audit missed absolute URLs).
- Person sameAs: already present (LinkedIn, GitHub).
- Missing `loading` on 106 images: that is the hero image, which correctly uses fetchpriority="high". Body images are lazy and served as WebP via Photon.
- Cheat sheets hub already had CollectionPage and ItemList schema.

## Deliberately not done
- Slug typo renames (augumented, brekage, 2extract): slugs live in WordPress, and the roadmap says no URL changes or redirects until the AdSense decision. Revisit after approval.
- FAQ schema on the other 52 articles: adding FAQs only for schema would be thin content.
