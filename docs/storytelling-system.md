# Storytelling system — Tier 1 / auto-panel / Tier 2 mini / Tier 3 flagship

Owner contract (24 Dec 2026), unchanged at every tier: **storytelling never
blocks reading or publishing.** Static content ships in the HTML, motion is
an enhancement, reduced motion is honoured from the OS setting only, scroll
is never jacked/snapped/locked, and any failure degrades to the plain
article. A story is additive to the prose — the article must be complete
and correct with the story deleted.

## The three tiers

| | Tier 1 — automatic | Tier 2 — mini-story | Tier 3 — flagship |
|---|---|---|---|
| What | Ambient motion (magnetic cards, view transitions, eclipse theme toggle, query/hero motion, tap feedback) **plus story-lite scroll reveal**: template-applied `[data-story]` units on every content type (`src/motion/storyLite.js`, `src/hooks/useStoryLite.js`, `src/story-lite.css`, SSG mirror in `generateStaticPagesIncremental.js`) | 2–3 stage before→after worked example inside one article | 4+ chapter scrollytelling spectacle |
| Opt-in | None — sitewide, no per-article work | Registry entry `tier: 'mini'` | Registry entry `tier: 'flagship'` |
| Authoring cost | Zero | One small JSON, numbers lifted from the article | One JSON + homepage strip copy |
| Placement | Everywhere, **plus the H2 story spine on every article** (below) | In-article only, after its anchor heading. **No** article-top signpost, **no** homepage strip; Interactive story chip on its anchor chapter (beats + kicker) | In-article + homepage story strip; Interactive story chip on its anchor chapter (beats + kicker). **No article-top signpost** (deleted 25 Dec — the chip replaced it) |
| Engine | `src/motion/*` | Same scrolly engine as Tier 3 (`src/components/scrolly/ScrollyStory.jsx`) | Same |
| Live examples | — | `sql-window-frames-rows-range-groups-exclude` (3 stages) | `grain-and-join-fanout-sql-duplicate-rows-metrics` (5 chapters) |

Tier 2 exists so a strong worked example can be *shown* morphing
(before → after) without flagship ceremony. If it needs a fourth stage,
a signpost, or homepage promotion, it is Tier 3 — promote it deliberately,
don't stretch a mini. A mini declared outside 2–3 chapters is an authoring
error: `getScrollyMeta` returns `null` and the article publishes plain
(degrade, never block).

## H2 story spine — visible storytelling on every article (25 Dec 2026)

Owner correction: articles were never broken, the storytelling was
invisible — SSG articles carried `data-story` only on end-matter
(ladder/related), in-body count 0, and the Tier 1 fade is unlabelled.
The spine makes the story visible in the body, derived from the
article as written. **No authoring, no invented copy**: headings and
sentences are verbatim from the article.

- **Layer A — chapter kickers.** Before every body `h2`:
  `Chapter NN/NN`, progress ticks (filled up to the current chapter),
  and an artifact chip counting what the chapter contains
  (`2 code · 1 table · 1 figure`, non-zero kinds only). The `h2`
  gains `data-story="section"` + `data-chapter`, so in-body reveal is
  labelled, not just end-matter. Exclusions: utility/end-matter
  headings (TL;DR, Key Takeaways, FAQ, Try it in the tool, Keep the
  reference open, related/keep-exploring/next-step, Cite this
  article, references, …), `data-story-spine="off"`, headings inside
  a scrolly section, and empty/<3-char headings. Conclusion *is* a
  chapter.
- **Layer B — the story in four beats**, replacing the TOC strip
  (superseded by the auto-panel below when it renders; the beats
  remain the fallback for panel-less articles):
  up to four evenly spaced chapters (first and last included), each
  the verbatim heading + verbatim first sentence of that chapter,
  anchored to the heading. `All N chapters` expands the full chapter
  list (React button / SSG `<details>`). The desktop rail lists the
  same chapters with the same numbers as the kickers.
- **Interactive story chip.** A registered Tier 2/3 story marks its
  anchor chapter with an `Interactive story: <title>` chip in the
  beats, the all-chapters list, and that chapter's kicker (kicker
  chip links to `#ds-<slug>`). This replaces the flagship
  article-top signpost, which is deleted.
- **One extractor, two renderers** — `src/utils/articleStory.js`
  (`extractArticleChapters` / `injectChapterKickers` /
  `renderStoryBeatsHtml`). SSG bakes kickers + beats into the article
  HTML (`generateStaticPagesIncremental.js`, template v42; beats sit
  after Key Takeaways, matching React); React runs the same functions
  on live or SSG HTML. Injection is idempotent (existing kickers are
  stripped first), so hydration never doubles them. CSS lives in
  `src/story-lite.css` with an inline SSG mirror in `SHELL_UX_CSS`.
- **Degrade + kill switch.** Fewer than 3 body chapters → plain
  article, legacy TOC strip/rail. Announcements stay plain.
  `ARTICLE_STORY_ENABLED = false` in `articleStory.js` reverts every
  article (kickers stripped even from SSG-baked HTML, no beats) —
  independent of the Tier 2/3 `SCROLLY_ENABLED` switch. Malformed
  input returns the article untouched; publishing never waits.
- **Coverage honesty.** `verifyStorytellingCoverage.mjs` counts
  in-body spine (`data-story-spine="chapter"`) as its own column,
  separate from lite/end-matter, and warns when zero articles carry
  it or when articles earn lite credit from end-matter only.

## Tier auto-panel — Concept-8 companion on every article (25 Dec 2026)

Owner direction: Concept-8 storytelling on **every** article, not
only registered flagships. The auto-panel is the automatic tier
between the spine and Tier 2: zero authoring, derived from the
article as written, and it yields to a registered story.

- **What it is.** A sticky companion panel at the start of the body:
  chapter ticks, `Chapter NN/NN`, the full wrapping chapter title, a
  stage-kind chip, and a stage that morphs (650ms crossfade/slide,
  transform/opacity only) as the reader crosses chapters. Prev/next,
  tick jumps, an all-chapters list, collapse and hide are built in.
  At >=1180px it is the sticky side companion in the right margin
  (TOC rail hidden — the panel carries the chapter list); below
  that it is a full-column sticky sheet under the header
  (<=640px capped at min(340px, 52dvh)), opaque so prose never
  slices through it. It supersedes the beats strip when present.
- **Stages are verbatim, never invented.** Each chapter's stage is
  the best artifact already in that chapter — code, table, figure,
  list, or a numbers sentence — cloned with ids/buttons/links
  stripped; headings and sentences are copied from the article.
  **Honest fallback:** in the 25 Dec corpus measurement, 307 of 321
  articles earned a panel, and 56.1% of chapter stages were the
  fallback beat (verbatim heading + one complete verbatim sentence,
  labelled "In brief") because the chapter had no usable artifact.
  The panel is therefore a chapter companion with real artifacts
  where they exist — not a claim that every chapter has a visual.
- **One extractor, two renderers** — `src/utils/articleAutoStory.js`
  (`applyAutoStory(bodyHtml, {registeredStory, interactive})` ->
  `{shellHtml, html, story}`; tagging `data-auto-story-heading` /
  `data-auto-story-stage`; idempotent, so SSG -> React hydration
  never doubles shell or tags). SSG bakes shell + tagged HTML at
  the start of the body (template v43, critical CSS mirrored in
  `SHELL_UX_CSS`); React runs the same function on the kickered
  body and renders the shell as a direct grid child of
  `.article-spread`. The extractor is static (the shell must render
  synchronously, final geometry, CLS 0); only the morph engine
  (`src/motion/articleStoryPanel.js`) is lazy — dynamic import
  after paint/idle, modulePreload-excluded, cleanup on route
  change. `src/auto-story.css` imports after `story-lite.css`.
- **Yield + exclusions.** A registered Tier 2 mini / Tier 3
  flagship owns the article's spectacle: the panel yields
  (`registeredStory: !!scrollyMeta`, or a baked
  `data-scrolly-story` section). Announcements and sponsored-tagged
  posts stay plain. Fewer than 3 body chapters degrades to the
  spine/beats article. Prose and story-lite dimming are untouched;
  the cloned stage figure is never armed by story-lite.
- **Degrade + kill switch.** No JS: the baked shell is complete
  (chapter 1 stage, tick/prev/next anchors, all-chapters list;
  collapse/hide stay hidden until enhanced). Engine chunk failure
  keeps the static shell and never trips the stale-chunk reload.
  Reduced motion: instant stage swaps, no smooth scroll, panel
  stays a working companion. `AUTO_STORY_ENABLED = false` in
  `articleAutoStory.js` (or the spine's `ARTICLE_STORY_ENABLED`)
  reverts every article — shell/tags stripped even from SSG-baked
  HTML — independent of `SCROLLY_ENABLED`.
- **Budgets.** `verifyMotionSystem.js` counts the static extractors
  (`articleStory.js` + `articleAutoStory.js`) on every article
  route and the panel engine as a lazy bucket
  (`article-auto-panel` route). Coverage:
  `verifyStorytellingCoverage.mjs` counts `data-auto-story` as its
  own column, separate from lite/spine/full.

## How a story reaches the reader (all tiers 2–3, one pipeline)

1. **Registry** — `src/data/scrolly/index.js`, metadata only. This is the
   opt-in list and the kill switch (`SCROLLY_ENABLED`). Articles live in
   WordPress and have **no frontmatter**, so the registry entry *is* the
   opt-in declaration; there is no WP field to set.
2. **SSG static stack** — `scripts/generateStaticPagesIncremental.js`
   (`loadScrollyStory` → `injectStaticScrolly`) inlines the full story as
   static figures after the anchor heading, with `scrolly.css` inlined.
   No-JS, SEO, reader mode and print readers get the
   complete story. Reduced-motion readers enhance to the same single
   sticky panel with instant swaps (no transitions/count-up). The story JSON rides `pageData` into the incremental
   cache hash, so editing a story rebuilds exactly that page.
3. **React gate** — `ScrollyGate` in `src/pages/ArticlePage.jsx` cuts the
   static section out of the article HTML and re-renders it verbatim, then
   lazily loads engine + story JSON (dynamic import + `import.meta.glob`)
   when the story is within 1200px of the viewport. Flagships also
   preload engine + JSON at idle after mount (shared cached import, so
   the enhancement is ready before arrival; minis stay near-viewport
   only) and mounts it. The near-viewport load fires immediately on
   every viewport (1200px rootMargin already keeps it off first paint).
   Non-story articles load zero scrolly JS
   beyond the registry.
4. **Engine** — Concept-8 single sticky stage container (stacked
   layers morph in place; active chapter from chapter positions, so
   it never freezes a chapter late), dot nav with numerals + full
   wrapping chapter title, KPI count-up. Reading-first: mobile starts
   as a slim peek bar (dots + chapter + Show visual), the sheet expands
   only on tap (<=36svh + dots), desktop side panel breaks out so the
   chapter column keeps a readable measure; Show/Hide preference is
   remembered (`deh-story-panel`, shared with the auto companion).
   Reduced motion = same panel, instant swaps. No
   `IntersectionObserver` / chunk failure → static stack stays. The
   gate never renders an empty div.

Mini-specific behaviour is only: no signpost, no homepage strip
(`selectHomepageStory` excludes `tier: 'mini'` even if strip fields are
present), and smaller reserved placeholder geometry on the live path
(`min(1350px, 200vh)` vs flagship `min(2200px, 300vh)`). Everything else —
SSG inject, gate, engine, stage vocabulary, checks — is shared. Adding a
mini needs **no** SSG, engine, CSS or ArticlePage change.

## Authoring a Tier 2 mini (checklist)

1. **Pick the article by its numbers, not its traffic.** A mini needs a
   before→after the article already computes: same input, two states, and
   arithmetic a reader can check by hand. If the article only states a
   formula (e.g. quarantine's `rows in = promoted + quarantined`) with no
   concrete worked numbers, it is not mini-ready — write the worked
   example into the article first, or pick another article. **Never invent
   numbers for the story**; every figure must already be in the article
   (or be a sum/difference of figures that are).
2. **Choose the anchor heading** — the exact `h2`/`h3` text the story sits
   under, normally the worked-example heading itself. Renaming that
   heading later degrades the article to plain and the validator warns;
   update the registry in the same change.
3. **Write `src/data/scrolly/<slug>.json`** (format below). 2–3 chapters,
   one stage each, stage types from the closed vocabulary
   `table | kpi | bars`. Keep the same rows/columns across stages where
   possible — the morph *is* the explanation. Include `provenance`
   (where each number comes from in the article; never rendered) and
   `checks` recomputing every number a stage displays.
4. **Register it** in `src/data/scrolly/index.js`: `slug`, `tier: 'mini'`,
   `title`, `anchorHeading`, `chapterCount`. No `kicker`/`standfirst`/
   `href` strip fields (those are flagship-only; the in-article header
   copy lives in the story JSON). Mind the bytes: the registry is
   statically imported by ArticlePage and counts against every article's
   motion budget (`scripts/verifyMotionSystem.js`, article route) — keep
   comments lean, put explanation here in docs.
5. **One spectacle per article.** If the slug is in
   `src/data/articleDiagrams.js`, the story takes precedence and the
   interactive diagram does not render. Don't register a mini on a
   diagram article without deciding which one the article keeps.
6. **Verify** (no build needed for the first two):
   `node scripts/verifyScrolly.mjs` (anchor exists in wp-seed, chapter
   count matches, every check recomputes, every KPI/bar number backed by
   a check) and `node scripts/verifyMotionSystem.js` (registry bytes,
   largest story JSON vs flagship budget). Then a normal build + phone
   check: static stack readable, sticky sheet visible on mobile,
   reduced-motion static, article complete with JS off.

## Story JSON format

Top level: `slug` (must match registry + filename), `tier`
(`'mini' | 'flagship'`, informational — registry is authoritative),
`title`, `kicker`, `standfirst` (in-article header), `provenance`
(optional, unrendered audit note), `chapters[]`, `checks[]`.

Chapter: `id`, `heading` (rendered as a styled `<p>`, never `h2`/`h3`, so
the TOC stays clean), `body[]` (paragraph strings, rendered as text —
no HTML), `stage`.

Stage (closed vocabulary — new types need engine + SSG + fallback +
validator changes, i.e. a Tier 3-sized decision):

- `table`: `title`, `columns[]`, `rows[]` of `{cells[], flag?, note?}`
  (`flag`: `dup | null | ok` row tint + note chip on first cell),
  `footer`, `caption`.
- `kpi`: `title`, `items[]` of `{label, value, display?, truth?,
  verdict?}` (`verdict`: `wrong | true | neutral`; `value` count-up
  animates to `display`), `caption`.
- `bars`: `title`, `items[]` of `{label, value, display?, verdict?}`,
  `max?` (defaults to largest value), `caption`.

Checks: `{id, label, op, values[], expect, tolerance?}` with
`op ∈ sum | count | avg | distinct | diff`. The validator recomputes each
one and warns (never gates) on mismatch; every numeric KPI/bar `value`
must appear in some check's `values` or `expect`.

### Example — Tier 2 mini skeleton

```json
{
  "slug": "my-article-slug",
  "tier": "mini",
  "title": "Same input, two answers",
  "kicker": "Mini story · topic",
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

Do **not** add a template/example `.json` file to `src/data/scrolly/`:
the lazy glob would chunk it and the motion budget counts the largest
story file. Examples live in this doc.

## Non-blocking rules (do not regress)

- **Publish path never waits on a story.** Missing/malformed JSON, wrong
  arithmetic, renamed anchor, invalid mini chapter count → warning +
  plain/static article, exit 0. Hard failures in `verifyScrolly.mjs` are
  reserved for wiring that would break every reader (registry carrying
  story data, engine statically imported, gate losing its IO/idle/catch/
  stale-chunk guards, preload exclusion lost).
- **Static first.** Full chapters + stage data in SSG HTML, reading order
  chapter→stage in the DOM (mobile animated order is CSS-only). Chapter
  headings are styled `<p>`, never `h2`/`h3`.
- **Lazy and local.** Engine + story JSON load only on story routes:
  flagship preloads at idle, minis load near the viewport (1200px
  gate; mobile loads immediately, desktop at idle); chunk failure is
  caught locally and must
  not trip the stale-chunk reload. `ScrollyStory` stays out of Vite
  `modulePreload`.
- **Motion is opt-out by OS.** `prefers-reduced-motion` → same single
  sticky panel with instant swaps, transitions/count-up off. No
  scroll-snap/lock, no nested scroll capture, text stays selectable,
  print is the stacked layout. Panels never block reading: Read is
  the default (inline stages, nothing pinned), Story is explicit
  opt-in, labelled Show/Hide, mode preference remembered.
- **Kill switch.** `SCROLLY_ENABLED = false` in the registry reverts
  every tier-2/3 article to plain (SSG injects nothing, React loads
  nothing, homepage strip hides). No content is lost. The H2 spine
  has its own switch, `ARTICLE_STORY_ENABLED` in
  `src/utils/articleStory.js`, and the auto-panel its own,
  `AUTO_STORY_ENABLED` in `src/utils/articleAutoStory.js`.
- **Budgets.** Registry bytes ship on every article; the largest story
  JSON counts against the flagship route. `verifyMotionSystem.js` caps
  both — a mini that outgrows the flagship JSON is a flagship, price it
  as one. The spine + auto-story extractors are counted static on
  article/flagship routes; the panel engine is a lazy bucket.
- **Honest numbers.** Story figures come from the article, `checks`
  recompute them, `provenance` says where they came from. No invented
  incidents, benchmarks or counts in story copy; no counts/SLA claims in
  public copy (standing blog rule).

## Known limits

- Article route only: concept/guide shells don't mount `ScrollyGate`, so
  a mini on a concept page needs that shell wired first (separate task).
- Anchor changes aren't in the SSG cache hash (story JSON is): renaming
  an anchor heading + registry entry needs a template-version bump or
  forced rebuild to re-inject at the new position.
- `verifyScrolly.mjs` validates all registered stories uniformly; it does
  not yet assert tier rules (mini = 2–3 chapters, no strip fields).
  Runtime enforcement is in `getScrollyMeta`/`selectHomepageStory`;
  adding validator asserts is a welcome follow-up.

## Edge-case matrix

Every case below is either covered by a test in the interaction/edge
harness run before the 25 Dec 2026 expansion push (Puppeteer against the
local `dist/` build; IDs in the right column) or degrades by construction
to the plain final-state page. The invariant behind all of them:
**markup hides nothing** — `[data-story]` alone is the finished page, JS
only arms below-fold units, and every failure path leaves final content
visible and selectable.

### Content

| Case | Behaviour | Evidence |
|---|---|---|
| No headings / code / tables in a unit | Plain paragraph units arm and reveal like any other | C1 fixture |
| Huge page (300 units) | Jump-to-bottom sweep settles every passed unit; below-fold units stay armed until reached (by design, never auto-revealed on a timer) | C2 fixture (300/300 done) |
| Malformed markup, unknown `data-story` variant, unclosed tags, table without `tbody` | Unknown variant reveals as rise; init never throws | C3 fixture |
| Invalid count target (`data-qm-count="abc"`) | Authored text left untouched — arming skips invalid targets instead of zeroing them | C3 fixture (fixed 25 Dec) |
| Missing / malformed story stage, missing JSON, renamed anchor | SSG `loadScrollyStory`/`injectStaticScrolly` warn and publish the plain article; engine `isValidStory` requires a known stage type per chapter or renders nothing extra | code + `verifyScrolly` warnings, exit 0 |
| Duplicate IDs | Reveal is class/attribute-based, never ID-based; both units reveal | C5 fixture |
| RTL text, 90-char unbroken word | No horizontal overflow at 390px; unit reveals | C6 fixture |
| Empty unit / empty stagger / empty root | Init and cleanup are no-ops, no throw (`initStoryLite(null/{}/undefined)` included) | C7 fixture |
| Guest / old / new content types | Template treatment is per content type, not per author or date: concepts, how-to, compare, tools, weekly, glossary, cheatsheets, articles reveal on scroll; practice = score count-up + heatmap stagger, interview = `details` reveal + mount cards (no scroll-armed units by design) | I-* per-type scroll tests |

### Runtime

| Case | Behaviour | Evidence |
|---|---|---|
| No JS | SSG static story + all lite content visible, nothing at opacity 0 | R1 (JS disabled, mini article) |
| Unrelated JS error on page | Content still reveals / stays final | R2 |
| No `IntersectionObserver` | `initStoryLite` returns a no-op; final state, no throw | R3b (IO deleted pre-import) |
| Reduced motion (OS) | Tier-1 never armed, count-ups settle instantly; Story/diagram engines still load on opt-in but swap instantly (no morph, packets, or camera animation) | R4 + CSS media query |
| Dark / light (`prefers-color-scheme`) | Both render and reveal; body-text contrast 6.6:1 light, 12.1:1 dark (sampled) | R5, A5 |
| 320px / 390px / short (390×400) / wide 1920px | No horizontal overflow; sticky stage visible at each size | R6, R7 |
| Resize mid-scroll (390→1280) | Nothing stuck armed at opacity 0 | R8 |
| Slow network / scrolly chunk fails | Static story and article remain complete; chunk failure is caught locally and never trips the stale-chunk reload | R9 (chunk aborted) |
| Hydration | Exactly one story section after React mount; title not duplicated | R10 |
| Back navigation / bfcache | In-view content visible on return; seen units (`data-story-done`) never re-hide | R11 |
| Tab hidden mid count-up | Settles on final text via `visibilitychange` (rAF pauses + timers throttle otherwise strand an intermediate number) | R12 (fixed 25 Dec) |
| Fast scroll / anchor jump | Scroll sweep settles units jumped past, instantly and without animation | R13, C2 |
| Copy / select | Revealed text is selectable (`user-select: auto`); nothing sets `user-select: none` on story content | R14 |
| Print | Armed/stagger/table-row states forced to final in `@media print`; story prints as stacked figures | CSS (story-lite + scrolly) |

### Accessibility

| Case | Behaviour | Evidence |
|---|---|---|
| Keyboard focus into a below-fold armed unit | `:focus-within` forces opacity 1 — focus never lands on invisible content | A1 fixture |
| Focus visibility | Native outline preserved on story links/tabs | A1 (outline `auto`) |
| ARIA | Story section carries `aria-label`; chapter headings are styled `<p>`, never `h2`/`h3` (TOC stays clean); terminal tabs are real `role=tab` with `aria-selected`, click + ArrowRight both work | A3, I11 |
| Tap targets | Terminal tabs 44px tall; story dots 44×44 | A4 |
| Contrast | See dark/light row above | A5 |

### Performance

| Case | Behaviour | Evidence |
|---|---|---|
| CLS, concept page scroll (390px) | 0.0013 local | P1a |
| CLS, story article, reading-speed scroll | ≤0.041 (mini) / 0.038 (flagship fast) local, incl. pre-existing hero/TOC load shift — enhancement lands offscreen via the 600px gate | CLS probe, slow scroll |
| CLS, story article, anchor jump / fast fling into the story (mobile) | Mobile stage/chapter reorder would shift the chapter ~0.27 if applied in view, so enhancement now defers until the story leaves the viewport; a reader already inside keeps the complete static story | CLS probe anchor/fast (fixed 25 Dec) |
| LCP (local, unthrottled) | ~140ms concept / ~590–910ms mini article across runs — local figures only, not field data | P1 |
| Motion budgets | `verifyMotionSystem.js` caps per-route motion JS incl. storyLite+hook (tools/practice/template 16,791B / 17,500B at the expansion build) | `build:verify` |
| SSG / sitemap | Static story + `data-story` in dist HTML; both story articles in sitemap, no duplicate page URLs | static checks |

### Publishing

| Case | Behaviour | Evidence |
|---|---|---|
| Validator coverage gaps | `verifyStorytellingCoverage.mjs` warns, never gates: lite counts `data-qm-*` **and** template `data-story="…"`; spine counts in-body `data-story-spine="chapter"` separately and warns at zero articles / end-matter-only lite; full counts `data-scrolly-story` (flagship + mini). Category/tag-archive/home rows may legitimately sit at/near zero | matrix in `build:verify` |
| Kill switch | `SCROLLY_ENABLED=false` reverts every tier-2/3 article to plain (SSG injects nothing, React loads nothing, strip hides); mini outside 2–3 chapters and unknown slugs resolve to `null` | registry unit check |
| Homepage strip | Flagship only; a mini never appears even with strip fields present, and a flagship already on the front page is excluded | registry unit check + I12 |
| Fallback | Missing JSON / renamed anchor / malformed story → warning + plain article, publish never blocked | SSG code paths above |

## B+C hybrid (owner pick, 25 Dec 2026)

Supersedes the always-on sticky panel and the collapsible-peek redesign:

- **B — Inline Chapter Stages (default everywhere).** Zero sticky panel.
  Each chapter's artifact is tagged `data-inline-stage` and renders as an
  inline stage card in the prose flow, animating once on enter (row/list
  stagger, replay + zoom per stage). 3px reading progress hairline;
  desktop margin TOC rail. Future posts inherit automatically from the
  extractor; prose is never covered, so the black-visual class of bug is
  eliminated in the default path.
- **C — Story/Read toggle (flagship/mini + auto-story articles).**
  ▤ Read is the clean default; ✦ Story is explicit opt-in and only then
  mounts the Concept-8 single sticky morphing stage. Esc exits with place
  preserved, `?mode=story#chapter-N` share links land in Story at that
  chapter, preference remembered (`deh-story-mode`), chapter map,
  prev/next, replay, zoom, copy/run and count-ups in Story.

## Living Diagram (concept-4, owner pick 25 Dec 2026)

Opt-in atlas beside Read/Story — orthogonal to mode, never the
default, never persisted:

- **Entry.** Visible `◈ Diagram` button beside the Read/Story mode
  bar on regular auto-story articles, and beside Read/Story plus in
  the tools row on flagship/mini. `&diagram=1` deeplink opens it in
  either mode (camera on `chapter=N`); share links are
  `?mode=story&chapter=N&diagram=1#chapter-N`. Esc closes the
  diagram before Story exit (capture-phase). Sponsored/announcement
  posts stay plain; future posts with ≥3 chapters inherit it.
- **Nodes are verbatim.** Derived from the chapter DOM: H2/registry
  heading, artifact kind, and row counts/numbers only where the
  chapter itself carries them — no invented numbers. 3–8 nodes;
  chapters past the cap merge into the last node (titles listed in
  its card). Flagship/mini nodes read the registry stage DOM (KPI
  counts, tables, bars). A dashed ghost node appears only where a
  chapter literally says duplicate/fanout.
- **View.** In-flow section below the mode bar (never covers prose),
  dotted atlas, zigzag nodes, labelled edges where data exists,
  CSS-dash packets. Type floor: smallest world type 14px, zoom
  floors at 0.8, so effective type never drops under 11px.
- **Interaction.** Tap node → chapter card (verbatim artifact clone
  or beat sentence, Copy code, Run (simulated) labelled as such,
  Share chapter, Read chapter). Pan is `touch-action: pan-y` —
  vertical page scroll always passes, horizontal drag pans, pinch
  zooms; +/−/reset are 44px, mini-map dots ≥24px select + pan,
  replay steps with camera follow and stops at the last node,
  keyboard arrows/+/-/0/Esc when focused, count-ups only on
  verbatim numbers, dark/light via the existing theme.
- **Cost.** Engine (`src/motion/livingDiagram.js`) + CSS are a lazy
  chunk imported only on opt-in/deeplink and excluded from Vite
  modulePreload; chunk failure leaves the article unchanged. Static
  footprint is the button + hidden host baked by the extractor
  (template v51, SHELL mirror, early-tap delegation in both
  bootstraps, `html.js`-only mode bar so no-JS sees no dead chrome).
  Budgets: new `livingDiagram` bucket with `article-diagram` /
  `flagship-diagram` routes in `verifyMotionSystem.js` (deliberate
  cap raises documented there). Kill switch:
  `LIVING_DIAGRAM_ENABLED` in `src/utils/articleAutoStory.js`.
- **Proof.** `scripts/verifyLivingInteraction.mjs` (regular +
  flagship × 390/1440: Read unchanged + no chunk before opt-in,
  tap/pan/zoom/replay/deeplink/Esc/scroll-through) after a rebuild;
  hard wiring asserts in `verifyMotionSystem.js` + `verifyScrolly.mjs`.

- **Phone defect fixes (v52).** Deeplink `&diagram=1` lands the diagram
  itself in view (not the chapter heading); while the diagram is open
  the pinned Story companion/dots pause non-sticky
  (`body.deh-diagram-open`) so nothing overlaps diagram
  toolbar/canvas/selected node or mode buttons/Hide; node/mini-map/
  replay select centres the node and toolbar/keyboard zoom centres the
  selected node; mini-map dots are true 44px circles; URL syncs
  mode/diagram/chapter on open/close/select/mode-switch; pre-paint boot
  classes (`deh-boot-story`/`deh-boot-diagram`) prevent the Read flash.
