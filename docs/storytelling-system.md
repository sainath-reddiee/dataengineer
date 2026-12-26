# Reading + diagram system — Read inline stages / worked examples / Living Diagram

Owner contract (24 Dec 2026), unchanged at every tier: **enhancement
never blocks reading or publishing.** Static content ships in the
HTML, motion is an enhancement, reduced motion is honoured from the
OS setting only, scroll is never jacked/snapped/locked, and any
failure degrades to the plain article. Every visual layer is
additive to the prose — the article must be complete and correct
with all of it deleted.

**Two reader modes only: Read + Diagram.** Read is the article
itself — inline chapter stages in the prose flow, nothing pinned,
nothing covering text. Diagram is the opt-in atlas beside Read.
There is no Story mode, no sticky companion panel, and no stored
mode preference. Legacy links degrade: `?mode=story` is dropped
pre-paint and the reader lands in Read (chapter/diagram/hash are
kept, so `?mode=story&chapter=N&diagram=1#chapter-N` still opens
the diagram at that chapter).

## The tiers

| | Tier 1 — automatic | Tier 2 — mini worked example | Tier 3 — flagship worked example |
|---|---|---|---|
| What | Ambient motion (magnetic cards, view transitions, eclipse theme toggle, query/hero motion, tap feedback) **plus story-lite scroll reveal**: template-applied `[data-story]` units on every content type (`src/motion/storyLite.js`, `src/hooks/useStoryLite.js`, `src/story-lite.css`, SSG mirror in `generateStaticPagesIncremental.js`) | 2–3 stage before→after worked example inside one article | 4+ chapter worked example |
| Opt-in | None — sitewide, no per-article work | Registry entry `tier: 'mini'` | Registry entry `tier: 'flagship'` |
| Authoring cost | Zero | One small JSON, numbers lifted from the article | One JSON + homepage strip copy |
| Placement | Everywhere, **plus the H2 chapter spine on every article** (below) | In-article only, after its anchor heading. **No** article-top signpost, **no** homepage strip; worked-example chip on its anchor chapter (beats + kicker) | In-article + homepage worked-example strip; worked-example chip on its anchor chapter (beats + kicker). **No article-top signpost** (deleted 25 Dec — the chip replaced it) |
| Engine | `src/motion/*` | Same scrolly engine as Tier 3 (`src/components/scrolly/ScrollyStory.jsx`), Read rendering | Same |
| Live examples | — | `sql-window-frames-rows-range-groups-exclude` (3 stages) | `grain-and-join-fanout-sql-duplicate-rows-metrics` (5 chapters) |

Tier 2 exists so a strong worked example can be *shown* changing
(before → after) without flagship ceremony. If it needs a fourth
stage, a signpost, or homepage promotion, it is Tier 3 — promote it
deliberately, don't stretch a mini. A mini declared outside 2–3
chapters is an authoring error: `getScrollyMeta` returns `null` and
the article publishes plain (degrade, never block).

Internal names (`scrolly`, story JSON, `data-scrolly-story`) are
code identifiers, not reader-facing modes; reader copy says
"worked example".

## H2 chapter spine — visible structure on every article (25 Dec 2026)

Owner correction: articles were never broken, the structure was
invisible — SSG articles carried `data-story` only on end-matter
(ladder/related), in-body count 0, and the Tier 1 fade is
unlabelled. The spine makes the chapters visible in the body,
derived from the article as written. **No authoring, no invented
copy**: headings and sentences are verbatim from the article.

- **Layer A — chapter kickers.** Before every body `h2`:
  `Chapter NN/NN`, progress ticks (filled up to the current
  chapter), and an artifact chip counting what the chapter
  contains (`2 code · 1 table · 1 figure`, non-zero kinds only).
  The `h2` gains `data-story="section"` + `data-chapter`, so
  in-body reveal is labelled, not just end-matter. Exclusions:
  utility/end-matter headings (TL;DR, Key Takeaways, FAQ, Try it
  in the tool, Keep the reference open, related/keep-exploring/
  next-step, Cite this article, references, …),
  `data-story-spine="off"`, headings inside a scrolly section, and
  empty/<3-char headings. Conclusion *is* a chapter.
- **Layer B — the article in four beats**, replacing the TOC strip
  (superseded by the Read + Diagram shell below when it renders;
  the beats remain the fallback for shell-less articles): up to
  four evenly spaced chapters (first and last included), each the
  verbatim heading + verbatim first sentence of that chapter,
  anchored to the heading. `All N chapters` expands the full
  chapter list (React button / SSG `<details>`). The desktop rail
  lists the same chapters with the same numbers as the kickers.
- **Worked-example chip.** A registered Tier 2/3 example marks its
  anchor chapter with a chip in the beats, the all-chapters list,
  and that chapter's kicker (kicker chip links to `#ds-<slug>`).
  This replaces the flagship article-top signpost, which is
  deleted.
- **One extractor, two renderers** — `src/utils/articleStory.js`
  (`extractArticleChapters` / `injectChapterKickers` /
  `renderStoryBeatsHtml`). SSG bakes kickers + beats into the
  article HTML (beats sit after Key Takeaways, matching React);
  React runs the same functions on live or SSG HTML. Injection is
  idempotent (existing kickers are stripped first), so hydration
  never doubles them. CSS lives in `src/story-lite.css` with an
  inline SSG mirror in `SHELL_UX_CSS`.
- **Degrade + kill switch.** Fewer than 3 body chapters → plain
  article, legacy TOC strip/rail. Announcements stay plain.
  `ARTICLE_STORY_ENABLED = false` in `articleStory.js` reverts
  every article (kickers stripped even from SSG-baked HTML, no
  beats) — independent of the Tier 2/3 `SCROLLY_ENABLED` switch.
  Malformed input returns the article untouched; publishing never
  waits.
- **Coverage honesty.** `verifyStorytellingCoverage.mjs` counts
  in-body spine (`data-story-spine="chapter"`) as its own column,
  separate from lite/end-matter, and warns when zero articles
  carry it or when articles earn lite credit from end-matter only.

## Read + Diagram shell — inline stages on every article

Zero authoring, derived from the article as written, and it yields
to a registered worked example. This replaces the former sticky
companion panel: the shell is **mode bar + diagram host only** —
no aside, no pinned stage, nothing that can cover prose.

- **Read (default, the whole article).** Each chapter's artifact
  is tagged `data-inline-stage` and renders as an inline stage
  card in the prose flow, animating once on enter (row/list/code
  stagger, replay + zoom per stage). 3px reading progress
  hairline; desktop margin TOC rail. Future posts inherit
  automatically from the extractor.
- **Mode bar.** `▤ Read` (always the state of the article) plus
  `◈ Diagram` (opt-in, below). The bar is `html.js`-only so no-JS
  readers see no dead chrome; inline stages and prose are
  complete without it.
- **Stages are verbatim, never invented.** Each chapter's stage
  is the best artifact already in that chapter — code, table,
  figure, list, or a numbers sentence — with headings and
  sentences copied from the article. **Honest fallback:** in the
  25 Dec corpus measurement, 307 of 321 articles earned a shell,
  and 56.1% of chapter stages were the fallback beat (verbatim
  heading + one complete verbatim sentence, labelled "In brief")
  because the chapter had no usable artifact.
- **One extractor, two renderers** — `src/utils/articleAutoStory.js`
  (`applyAutoStory(bodyHtml, {registeredStory, interactive})` ->
  `{shellHtml, html, …}`; tagging `data-auto-story-heading` /
  `data-inline-stage`; idempotent, so SSG -> React hydration never
  doubles shell or tags). SSG bakes shell (bar + host) + tagged
  HTML at the start of the body, critical CSS mirrored in
  `SHELL_UX_CSS`, followed by a parser boot script that flips a
  deeplinked diagram open before the rest of the article paints;
  React runs the same function on the kickered body. The extractor
  is static (the shell must render synchronously, final geometry,
  CLS 0); only the inline-stage/diagram engines are lazy.
  `src/auto-story.css` carries mode bar / inline / diagram-host /
  zoom rules only.
- **Boot is diagram-only.** `?diagram=1` sets
  `html.deh-boot-diagram` pre-paint (pressed toggle + host reserve,
  no closed flash) in both bootstraps (SSG
  `MOTION_BOOTSTRAP_HTML`, `index.html`). Early diagram taps
  register pre-engine. There is no boot-story class, no early
  Story tap, no exit handler, and no stored mode preference
  read or written. Legacy `?mode=story` is stripped and degrades
  to Read; cached pre-removal HTML's companion aside / Story
  button is hidden by an attribute-keyed CSS guard in
  `auto-story.css`, `scrolly.css`, the SSG shell mirror and the
  `index.html` boot style (never positional — Diagram is the
  second mode-bar button).
- **Yield + exclusions.** A registered Tier 2 mini / Tier 3
  flagship owns the article's spectacle: the shell yields
  (`registeredStory: !!scrollyMeta`, or a baked
  `data-scrolly-story` section); the worked example carries its
  own Read + Diagram bar. Announcements and sponsored-tagged posts
  stay plain. Fewer than 3 body chapters degrades to the
  spine/beats article.
- **Degrade + kill switch.** No JS: inline stages + prose are the
  finished article, mode bar hidden. Engine chunk failure leaves
  Read untouched and never trips the stale-chunk reload. Reduced
  motion: stages render final-state, no stagger. The extractor's
  kill switch (or the spine's `ARTICLE_STORY_ENABLED`) reverts
  every article — shell/tags stripped even from SSG-baked HTML —
  independent of `SCROLLY_ENABLED`.
- **Budgets.** `verifyMotionSystem.js` counts the static
  extractors (`articleStory.js` + `articleAutoStory.js`) on every
  article route and the diagram engine as a lazy bucket.
  Coverage: `verifyStorytellingCoverage.mjs` counts the shell as
  its own column, separate from lite/spine/full.

## How a worked example reaches the reader (tiers 2–3, one pipeline)

1. **Registry** — `src/data/scrolly/index.js`, metadata only. This
   is the opt-in list and the kill switch (`SCROLLY_ENABLED`).
   Articles live in WordPress and have **no frontmatter**, so the
   registry entry *is* the opt-in declaration; there is no WP
   field to set.
2. **SSG static stack** — `scripts/generateStaticPagesIncremental.js`
   (`loadScrollyStory` → `injectStaticScrolly`) inlines the full
   example as static figures after the anchor heading, with
   `scrolly.css` inlined, in Read geometry (`ds-read`). No-JS,
   SEO, reader mode and print readers get the complete example.
   The story JSON rides `pageData` into the incremental cache
   hash, so editing an example rebuilds exactly that page.
3. **React gate** — `ScrollyGate` in `src/pages/ArticlePage.jsx`
   cuts the static section out of the article HTML and re-renders
   it verbatim, then lazily loads engine + story JSON (dynamic
   import + `import.meta.glob`) when the example is within 1200px
   of the viewport. Flagships also preload engine + JSON at idle
   after mount (shared cached import, so the enhancement is ready
   before arrival; minis stay near-viewport only). Non-example
   articles load zero scrolly JS beyond the registry.
4. **Engine** — Read rendering: progress dots with numerals + full
   wrapping chapter title, chapters and inline stages in one
   reading column, per-stage tools (zoom, share, chapter map,
   Diagram), KPI count-up on enter. Nothing is pinned over prose;
   the dots bar is static. Reduced motion = final state, instant
   count-ups. No `IntersectionObserver` / chunk failure → static
   stack stays. The gate never renders an empty div.

Mini-specific behaviour is only: no signpost, no homepage strip
(`selectHomepageStory` excludes `tier: 'mini'` even if strip fields
are present), and smaller reserved placeholder geometry on the
live path. Everything else — SSG inject, gate, engine, stage
vocabulary, checks — is shared. Adding a mini needs **no** SSG,
engine, CSS or ArticlePage change.

The homepage strip (flagship only) is labelled "Interactive worked
example" with an "Open the worked example" CTA in both the SSG
homepage enhancement and React; the `deh-story-strip` class name is
unchanged.

## Authoring a Tier 2 mini (checklist)

1. **Pick the article by its numbers, not its traffic.** A mini
   needs a before→after the article already computes: same input,
   two states, and arithmetic a reader can check by hand. If the
   article only states a formula with no concrete worked numbers,
   it is not mini-ready — write the worked example into the
   article first, or pick another article. **Never invent numbers
   for the example**; every figure must already be in the article
   (or be a sum/difference of figures that are).
2. **Choose the anchor heading** — the exact `h2`/`h3` text the
   example sits under, normally the worked-example heading itself.
   Renaming that heading later degrades the article to plain and
   the validator warns; update the registry in the same change.
3. **Write `src/data/scrolly/<slug>.json`** (format below). 2–3
   chapters, one stage each, stage types from the closed
   vocabulary `table | kpi | bars`. Keep the same rows/columns
   across stages where possible — the change *is* the explanation.
   Include `provenance` (where each number comes from in the
   article; never rendered) and `checks` recomputing every number
   a stage displays.
4. **Register it** in `src/data/scrolly/index.js`: `slug`,
   `tier: 'mini'`, `title`, `anchorHeading`, `chapterCount`. No
   `kicker`/`standfirst`/`href` strip fields (those are
   flagship-only; the in-article header copy lives in the story
   JSON). Mind the bytes: the registry is statically imported by
   ArticlePage and counts against every article's motion budget
   (`scripts/verifyMotionSystem.js`, article route) — keep
   comments lean, put explanation here in docs.
5. **One spectacle per article.** If the slug is in
   `src/data/articleDiagrams.js`, the worked example takes
   precedence and the interactive diagram does not render. Don't
   register a mini on a diagram article without deciding which one
   the article keeps.
6. **Verify** (no build needed for the first two):
   `node scripts/verifyScrolly.mjs` (anchor exists in wp-seed,
   chapter count matches, every check recomputes, every KPI/bar
   number backed by a check) and
   `node scripts/verifyMotionSystem.js` (registry bytes, largest
   story JSON vs flagship budget). Then a normal build + phone
   check: static stack readable, Read column + dots on mobile,
   reduced-motion final state, article complete with JS off.

## Story JSON format

Top level: `slug` (must match registry + filename), `tier`
(`'mini' | 'flagship'`, informational — registry is
authoritative), `title`, `kicker`, `standfirst` (in-article
header), `provenance` (optional, unrendered audit note),
`chapters[]`, `checks[]`.

Chapter: `id`, `heading` (rendered as a styled `<p>`, never
`h2`/`h3`, so the TOC stays clean), `body[]` (paragraph strings,
rendered as text — no HTML), `stage`.

Stage (closed vocabulary — new types need engine + SSG + fallback
+ validator changes, i.e. a Tier 3-sized decision):

- `table`: `title`, `columns[]`, `rows[]` of
  `{cells[], flag?, note?}` (`flag`: `dup | null | ok` row tint +
  note chip on first cell), `footer`, `caption`.
- `kpi`: `title`, `items[]` of
  `{label, value, display?, truth?, verdict?}` (`verdict`:
  `wrong | true | neutral`; `value` count-up animates to
  `display`), `caption`.
- `bars`: `title`, `items[]` of
  `{label, value, display?, verdict?}`, `max?` (defaults to
  largest value), `caption`.

Checks: `{id, label, op, values[], expect, tolerance?}` with
`op ∈ sum | count | avg | distinct | diff`. The validator
recomputes each one and warns (never gates) on mismatch; every
numeric KPI/bar `value` must appear in some check's `values` or
`expect`.

### Example — Tier 2 mini skeleton

```json
{
  "slug": "my-article-slug",
  "tier": "mini",
  "title": "Same input, two answers",
  "kicker": "Mini worked example · topic",
  "standfirst": "One sentence: what changes between stage 1 and stage 3.",
  "provenance": "Numbers from the article's '<heading>' section: …",
  "chapters": [
    {
      "id": "before",
      "heading": "The input, as it arrives",
      "body": ["State the input and the total the reader can verify."],
      "stage": {
        "type": "table", "title": "input_table",
        "columns": ["key", "amount"],
        "rows": [{ "cells": ["a", "100"] }, { "cells": ["b", "50"] }],
        "footer": "SUM(amount) = 100 + 50 = 150",
        "caption": "What to notice before anything changes."
      }
    },
    {
      "id": "after",
      "heading": "After the transformation",
      "body": ["Same rows, new state; name what moved and what did not."],
      "stage": {
        "type": "kpi", "title": "Reported total",
        "items": [
          { "label": "Before", "value": 150, "display": "150", "verdict": "true" },
          { "label": "After", "value": 150, "display": "150", "verdict": "true" }
        ],
        "caption": "The reconciliation: both states agree on 150."
      }
    }
  ],
  "checks": [
    { "id": "total", "label": "SUM(amount) 100 + 50", "op": "sum",
      "values": [100, 50], "expect": 150 }
  ]
}
```

Registry entry for the same mini:

```js
{
  slug: 'my-article-slug',
  tier: 'mini',
  title: 'Same input, two answers',
  anchorHeading: 'Exact heading text from the article',
  chapterCount: 2,
},
```

Do **not** add a template/example `.json` file to
`src/data/scrolly/`: the lazy glob would chunk it and the motion
budget counts the largest story file. Examples live in this doc.

## Non-blocking rules (do not regress)

- **Publish path never waits on an example.** Missing/malformed
  JSON, wrong arithmetic, renamed anchor, invalid mini chapter
  count → warning + plain/static article, exit 0. Hard failures in
  `verifyScrolly.mjs` are reserved for wiring that would break
  every reader (registry carrying story data, engine statically
  imported, gate losing its IO/idle/catch/stale-chunk guards,
  preload exclusion lost).
- **Static first.** Full chapters + stage data in SSG HTML,
  reading order chapter→stage in the DOM. Chapter headings are
  styled `<p>`, never `h2`/`h3`.
- **Lazy and local.** Engine + story JSON load only on example
  routes: flagship preloads at idle, minis load near the viewport
  (1200px gate); chunk failure is caught locally and must not trip
  the stale-chunk reload. `ScrollyStory` stays out of Vite
  `modulePreload`.
- **Motion is opt-out by OS.** `prefers-reduced-motion` → final
  state everywhere, transitions/count-up off. No scroll-snap/lock,
  no nested scroll capture, text stays selectable, print is the
  stacked layout. Nothing pins over prose: Read is the article,
  Diagram is explicit opt-in, and no mode preference is stored.
- **Legacy degrade.** `?mode=story` (with or without
  `chapter`/`diagram`/hash) lands in Read, diagram preserved if
  requested; a stored preference from before the removal is never
  read. Cached companion aside / Story button markup is hidden by
  CSS guard until re-extracted/hydrated.
- **Kill switch.** `SCROLLY_ENABLED = false` in the registry
  reverts every tier-2/3 article to plain (SSG injects nothing,
  React loads nothing, homepage strip hides). No content is lost.
  The H2 spine has its own switch, `ARTICLE_STORY_ENABLED` in
  `src/utils/articleStory.js`, and the Read + Diagram shell its
  own in `src/utils/articleAutoStory.js`.
- **Budgets.** Registry bytes ship on every article; the largest
  story JSON counts against the flagship route.
  `verifyMotionSystem.js` caps both — a mini that outgrows the
  flagship JSON is a flagship, price it as one. The spine + shell
  extractors are counted static on article/flagship routes; the
  diagram engine is a lazy bucket.
- **Honest numbers.** Example figures come from the article,
  `checks` recompute them, `provenance` says where they came
  from. No invented incidents, benchmarks or counts in reader
  copy; no counts/SLA claims in public copy (standing blog rule).

## Known limits

- Article route only: concept/guide shells don't mount
  `ScrollyGate`, so a mini on a concept page needs that shell
  wired first (separate task).
- Anchor changes aren't in the SSG cache hash (story JSON is):
  renaming an anchor heading + registry entry needs a
  template-version bump or forced rebuild to re-inject at the new
  position.
- `verifyScrolly.mjs` validates all registered examples uniformly;
  it does not yet assert tier rules (mini = 2–3 chapters, no strip
  fields). Runtime enforcement is in
  `getScrollyMeta`/`selectHomepageStory`; adding validator asserts
  is a welcome follow-up.

## Edge-case matrix

Every case below is either covered by a test in the
interaction/edge harness run before the 25 Dec 2026 expansion push
(Puppeteer against the local `dist/` build; IDs in the right
column) or degrades by construction to the plain final-state page.
The invariant behind all of them: **markup hides nothing** —
`[data-story]` alone is the finished page, JS only arms below-fold
units, and every failure path leaves final content visible and
selectable.

### Content

| Case | Behaviour | Evidence |
|---|---|---|
| No headings / code / tables in a unit | Plain paragraph units arm and reveal like any other | C1 fixture |
| Huge page (300 units) | Jump-to-bottom sweep settles every passed unit; below-fold units stay armed until reached (by design, never auto-revealed on a timer) | C2 fixture (300/300 done) |
| Malformed markup, unknown `data-story` variant, unclosed tags, table without `tbody` | Unknown variant reveals as rise; init never throws | C3 fixture |
| Invalid count target (`data-qm-count="abc"`) | Authored text left untouched — arming skips invalid targets instead of zeroing them | C3 fixture (fixed 25 Dec) |
| Missing / malformed stage, missing JSON, renamed anchor | SSG `loadScrollyStory`/`injectStaticScrolly` warn and publish the plain article; engine `isValidStory` requires a known stage type per chapter or renders nothing extra | code + `verifyScrolly` warnings, exit 0 |
| Duplicate IDs | Reveal is class/attribute-based, never ID-based; both units reveal | C5 fixture |
| RTL text, 90-char unbroken word | No horizontal overflow at 390px; unit reveals | C6 fixture |
| Empty unit / empty stagger / empty root | Init and cleanup are no-ops, no throw (`initStoryLite(null/{}/undefined)` included) | C7 fixture |
| Guest / old / new content types | Template treatment is per content type, not per author or date: concepts, how-to, compare, tools, weekly, glossary, cheatsheets, articles reveal on scroll; practice = score count-up + heatmap stagger, interview = `details` reveal + mount cards (no scroll-armed units by design) | I-* per-type scroll tests |

### Runtime

| Case | Behaviour | Evidence |
|---|---|---|
| No JS | SSG static example + all lite content visible, nothing at opacity 0; mode bar hidden | R1 (JS disabled, mini article) |
| Unrelated JS error on page | Content still reveals / stays final | R2 |
| No `IntersectionObserver` | `initStoryLite` returns a no-op; final state, no throw | R3b (IO deleted pre-import) |
| Reduced motion (OS) | Tier-1 never armed, count-ups settle instantly; diagram engine still loads on opt-in but swaps instantly (no packets or camera animation) | R4 + CSS media query |
| Dark / light (`prefers-color-scheme`) | Both render and reveal; body-text contrast 6.6:1 light, 12.1:1 dark (sampled) | R5, A5 |
| 320px / 390px / short (390×400) / wide 1920px | No horizontal overflow; inline stages fit the column | R6, R7 |
| Resize mid-scroll (390→1280) | Nothing stuck armed at opacity 0 | R8 |
| Slow network / scrolly chunk fails | Static example and article remain complete; chunk failure is caught locally and never trips the stale-chunk reload | R9 (chunk aborted) |
| Hydration | Exactly one example section after React mount; title not duplicated; shell bar + host exactly once | R10 |
| Back navigation / bfcache | In-view content visible on return; seen units (`data-story-done`) never re-hide | R11 |
| Tab hidden mid count-up | Settles on final text via `visibilitychange` (rAF pauses + timers throttle otherwise strand an intermediate number) | R12 (fixed 25 Dec) |
| Fast scroll / anchor jump | Scroll sweep settles units jumped past, instantly and without animation | R13, C2 |
| Copy / select | Revealed text is selectable (`user-select: auto`); nothing sets `user-select: none` on article content | R14 |
| Print | Armed/stagger/table-row states forced to final in `@media print`; example prints as stacked figures; mode bar/diagram host hidden | CSS (story-lite + scrolly + auto-story) |
| Legacy `?mode=story` link | Param dropped pre-paint, lands in Read; `chapter`/`diagram`/hash preserved | boot code (SSG + index) |
| Cached pre-removal HTML | Companion aside / Story button hidden by CSS guard; Read + Diagram unaffected | CSS guard (auto-story/scrolly/shell/index) |

### Accessibility

| Case | Behaviour | Evidence |
|---|---|---|
| Keyboard focus into a below-fold armed unit | `:focus-within` forces opacity 1 — focus never lands on invisible content | A1 fixture |
| Focus visibility | Native outline preserved on links/tabs | A1 (outline `auto`) |
| ARIA | Example section carries `aria-label`; chapter headings are styled `<p>`, never `h2`/`h3` (TOC stays clean); terminal tabs are real `role=tab` with `aria-selected`, click + ArrowRight both work | A3, I11 |
| Tap targets | Terminal tabs 44px tall; example dots 44×44 (coarse) | A4 |
| Contrast | See dark/light row above | A5 |

### Performance

| Case | Behaviour | Evidence |
|---|---|---|
| CLS, concept page scroll (390px) | 0.0013 local | P1a |
| CLS, example article, reading-speed scroll | ≤0.041 (mini) / 0.038 (flagship fast) local, incl. pre-existing hero/TOC load shift — enhancement lands offscreen via the 600px gate | CLS probe, slow scroll |
| LCP (local, unthrottled) | ~140ms concept / ~590–910ms mini article across runs — local figures only, not field data | P1 |
| Motion budgets | `verifyMotionSystem.js` caps per-route motion JS incl. storyLite+hook (tools/practice/template 16,791B / 17,500B at the expansion build) | `build:verify` |
| SSG / sitemap | Static example + `data-story` in dist HTML; both example articles in sitemap, no duplicate page URLs | static checks |

### Publishing

| Case | Behaviour | Evidence |
|---|---|---|
| Validator coverage gaps | `verifyStorytellingCoverage.mjs` warns, never gates: lite counts `data-qm-*` **and** template `data-story="…"`; spine counts in-body `data-story-spine="chapter"` separately and warns at zero articles / end-matter-only lite; full counts `data-scrolly-story` (flagship + mini). Category/tag-archive/home rows may legitimately sit at/near zero | matrix in `build:verify` |
| Kill switch | `SCROLLY_ENABLED=false` reverts every tier-2/3 article to plain (SSG injects nothing, React loads nothing, strip hides); mini outside 2–3 chapters and unknown slugs resolve to `null` | registry unit check |
| Homepage strip | Flagship only, labelled "Interactive worked example"; a mini never appears even with strip fields present, and a flagship already on the front page is excluded | registry unit check + I12 |
| Fallback | Missing JSON / renamed anchor / malformed example → warning + plain article, publish never blocked | SSG code paths above |

## Living Diagram (concept-4, owner pick 25 Dec 2026)

Opt-in atlas beside Read — orthogonal to the article, never the
default, never persisted:

- **Entry.** Visible `◈ Diagram` button beside `▤ Read` in the
  mode bar on regular shell articles, and beside Read plus in the
  tools row on flagship/mini. `?diagram=1` deeplink opens it
  (camera on `chapter=N`); share links are
  `?chapter=N&diagram=1#chapter-N`. Esc closes the diagram.
  Sponsored/announcement posts stay plain; future posts with ≥3
  chapters inherit it.
- **Nodes are verbatim.** Derived from the chapter DOM: H2/registry
  heading, artifact kind, and row counts/numbers only where the
  chapter itself carries them — no invented numbers. 3–8 nodes;
  chapters past the cap merge into the last node (titles listed in
  its card). Flagship/mini nodes read the registry stage DOM (KPI
  counts, tables, bars). A dashed ghost node appears only where a
  chapter literally says duplicate/fanout.
- **View.** In-flow section below the mode bar (never covers
  prose), dotted atlas, zigzag nodes, labelled edges where data
  exists, CSS-dash packets. Type floor: smallest world type 14px,
  zoom floors at 0.8, so effective type never drops under 11px.
- **Interaction.** Tap node → chapter card (verbatim artifact
  clone or beat sentence, Copy code, Run (simulated) labelled as
  such, Share chapter, Read chapter). Pan is
  `touch-action: pan-y` — vertical page scroll always passes,
  horizontal drag pans, pinch zooms; +/−/reset are 44px, mini-map
  dots ≥24px select + pan, replay steps with camera follow and
  stops at the last node, keyboard arrows/+/-/0/Esc when focused,
  count-ups only on verbatim numbers, dark/light via the existing
  theme.
- **Cost.** Engine (`src/motion/livingDiagram.js`) + CSS are a
  lazy chunk imported only on opt-in/deeplink and excluded from
  Vite modulePreload; chunk failure leaves the article unchanged.
  Static footprint is the button + hidden host baked by the
  extractor (SHELL mirror, early-tap delegation in both
  bootstraps, `html.js`-only mode bar so no-JS sees no dead
  chrome). Budgets: `livingDiagram` bucket with
  `article-diagram` / `flagship-diagram` routes in
  `verifyMotionSystem.js` (deliberate cap raises documented
  there). Kill switch: `LIVING_DIAGRAM_ENABLED` in
  `src/utils/articleAutoStory.js`.
- **Proof.** `scripts/verifyLivingInteraction.mjs` (regular +
  flagship × 390/1440: Read unchanged + no chunk before opt-in,
  tap/pan/zoom/replay/deeplink/Esc/scroll-through) after a
  rebuild; hard wiring asserts in `verifyMotionSystem.js` +
  `verifyScrolly.mjs`.
- **Phone defect fixes (v52, retained).** Deeplink `&diagram=1`
  lands the diagram itself in view (not the chapter heading);
  node/mini-map/replay select centres the node and
  toolbar/keyboard zoom centres the selected node; mini-map dots
  are true 44px circles; URL syncs diagram/chapter on
  open/close/select; the pre-paint boot class
  (`deh-boot-diagram`, diagram-only) prevents the closed flash.
