# src/data/scrolly — worked-example registry + story data

Full guide: [`docs/storytelling-system.md`](../../../docs/storytelling-system.md)
(Read + Diagram modes, tiers, authoring checklist, JSON format,
non-blocking rules).

- `index.js` — metadata-only registry + kill switch. `tier: 'mini'`
  (Tier 2, 2–3 chapters, in-article only) or `tier: 'flagship'`
  (Tier 3, 4+ chapters, worked-example chip + homepage
  worked-example strip). Every byte ships on every article — keep
  it lean. Reader modes are Read + Diagram only; legacy
  `?mode=story` links degrade to Read.
- `<slug>.json` — one story per registered slug, loaded lazily only
  on that article. Closed stage vocabulary: `table | kpi | bars`.
  `checks[]` must recompute every displayed number; `provenance`
  records where the article's numbers came from. Never invent
  figures.
- No example/template `.json` in this directory (the lazy glob
  would chunk it; the motion budget counts the largest story
  file). The example skeleton is in the docs.

Verify after any change:

```sh
node scripts/verifyScrolly.mjs
node scripts/verifyMotionSystem.js
```
