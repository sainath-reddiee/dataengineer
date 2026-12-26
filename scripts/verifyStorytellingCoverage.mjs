#!/usr/bin/env node
// scripts/verifyStorytellingCoverage.mjs — storytelling coverage matrix.
//
// Regenerates, on every build:verify run, a coverage matrix by content
// type: pages carrying lite storytelling markers, pages carrying a full
// scrolly story, and total pages. Nothing is hardcoded per type or per
// slug — the matrix is derived from the built output, so future content
// is auto-counted: a new page under an existing section increments that
// row, and a brand-new top-level section appears as a new row.
//
// Sources:
//   - dist/**/*.html is the matrix source (what readers/crawlers get).
//     Content type = first path segment (articles, how-to, concepts, …);
//     the root index.html is "(home)", other root HTML is "(root)".
//   - src/data/wp-seed/posts-*.json is cross-checked against dist:
//     lite markers authored in WordPress content that never reached the
//     built page (stale dist / stripped markup) warn. If dist is
//     missing/empty the matrix falls back to a seed-only articles row
//     so coverage still regenerates instead of erroring.
//
// Marker vocabulary (authored markup only; <style>/<script> bodies are
// stripped before scanning so inlined CSS selectors never false-count):
//   - lite:  data-qm-result | data-qm-count | data-qm-bar |
//            data-qm-schema   (Query Alive markers, src/motion/queryMotion.js;
//            runtime-added data-qm-counted and modifier attrs such as
//            data-qm-decimals do not count on their own)
//            OR data-story="…" (Tier 1 story-lite template treatment,
//            src/motion/storyLite.js + SSG mirror; the exact attribute
//            only — runtime/structural data-story-child/-details/-root/
//            -done do not count on their own). Template-applied lite is
//            real coverage: the reveal arms from that attribute, so a
//            page carrying it is not "uncovered" just because no author
//            hand-wrote a Query Alive marker into it.
//   - full:  data-scrolly-story="…"  (SSG-injected static story section;
//            the React gate host's data-scrolly-placeholder is not a story)
//   - auto:  data-auto-story (Concept-8 companion panel shell baked at
//            body start; registered mini/flagship articles yield and
//            carry full instead, announcements/sponsored stay plain)
//   - spine: data-story-spine="chapter" (H2 story spine in-body chapter
//            kickers, src/utils/articleStory.js). Counted SEPARATELY from
//            lite: end-matter-only data-story (ladder/related) made
//            articles look covered while the body carried nothing —
//            that invisibility is what the spine fixes, so in-body
//            coverage is its own column and zero in-body articles warn.
//
// Owner non-blocking contract (same as verifyScrolly.mjs): coverage is
// opt-in and must never gate publishing. Zero coverage, a registered
// story missing from dist, seed/dist drift — all WARNINGS, exit 0.
// Hard failures (exit 1) are reserved for a broken registry or broken
// kill-switch wiring, which would break the contract for every reader:
//   - registry missing/unimportable, SCROLLY_ENABLED not a boolean,
//     SCROLLY_STORIES not an array, duplicate/missing slugs
//   - registry carrying story data instead of metadata only
//   - getScrollyMeta/selectHomepageStory not honouring the kill switch
//   - ArticlePage / SSG / HomePage no longer wired through the registry
//
// Usage: node scripts/verifyStorytellingCoverage.mjs [--json]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => {
  try {
    return fs.readFileSync(path.join(root, rel), 'utf-8');
  } catch {
    return null;
  }
};

let hardFailures = 0;
let warnings = 0;
const hard = (label, ok) => {
  console.log(`${ok ? '✅' : '❌ HARD'} ${label}`);
  if (!ok) hardFailures += 1;
};
const warn = (label) => {
  console.log(`⚠️  WARN ${label}`);
  warnings += 1;
};

const LITE_MARKER = /\bdata-qm-(?:result|count|bar|schema)\b|\bdata-story\s*=/;
const FULL_MARKER = /\bdata-scrolly-story\s*=\s*["']([^"']*)["']/;
const SPINE_MARKER = /\bdata-story-spine\s*=\s*["']chapter["']/;
const AUTO_MARKER = /\bdata-auto-story(?![-\w])/;
const END_MATTER_MARKER = /\bdata-story\s*=\s*["'](?:ladder|related)["']/;
const stripStyleScript = (html) =>
  html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');

// Classify one HTML document. Fast path: most pages carry neither
// marker string at all, so skip the strip/regex work for them.
function classify(html) {
  if (!html.includes('data-qm-') && !html.includes('data-story') && !html.includes('data-scrolly-story') && !html.includes('data-auto-story')) {
    return { lite: false, fullSlug: null, spine: false, auto: false, endMatterOnly: false };
  }
  const body = stripStyleScript(html);
  const full = body.match(FULL_MARKER);
  const spine = SPINE_MARKER.test(body);
  return {
    lite: LITE_MARKER.test(body),
    fullSlug: full ? full[1] : null,
    spine,
    auto: AUTO_MARKER.test(body),
    // Lite credit earned only at the end of the article (ladder/related)
    // with no in-body chapter kickers — the pre-spine failure mode.
    endMatterOnly: !spine && END_MATTER_MARKER.test(body),
  };
}

// ---- Registry + kill-switch wiring: the only hard failures ---------------
const registrySrc = read('src/data/scrolly/index.js');
hard('registry exists (src/data/scrolly/index.js)', Boolean(registrySrc));
if (registrySrc) {
  hard('registry is metadata-only (imports no story JSON)', !/\.json/.test(registrySrc) && !/^\s*import\s/m.test(registrySrc));
  hard('registry carries no chapter/stage data', !/chapters\s*:|stage\s*:|checks\s*:|body\s*:/.test(registrySrc));
}

let enabled = null;
let stories = [];
try {
  const mod = await import(path.join(root, 'src/data/scrolly/index.js'));
  enabled = mod.SCROLLY_ENABLED;
  stories = mod.SCROLLY_STORIES;
  hard(`SCROLLY_ENABLED kill switch is a boolean (=${enabled})`, typeof enabled === 'boolean');
  hard('SCROLLY_STORIES is an array', Array.isArray(stories));
  if (Array.isArray(stories)) {
    const slugs = stories.map((s) => s && s.slug);
    hard('every registered story has a slug', slugs.every((s) => typeof s === 'string' && s.length > 0));
    hard('registered slugs are unique', new Set(slugs).size === slugs.length);
  }
  hard('getScrollyMeta is exported', typeof mod.getScrollyMeta === 'function');
  hard('selectHomepageStory is exported', typeof mod.selectHomepageStory === 'function');
  if (typeof mod.getScrollyMeta === 'function' && Array.isArray(stories) && stories.length) {
    const first = stories[0].slug;
    hard(
      enabled
        ? 'kill switch ON: registered slug resolves, unknown slug does not'
        : 'kill switch OFF: registered slug resolves to null (plain article)',
      enabled
        ? mod.getScrollyMeta(first)?.slug === first && mod.getScrollyMeta('__no_such_slug__') === null
        : mod.getScrollyMeta(first) === null
    );
  }
  if (!enabled && typeof mod.selectHomepageStory === 'function') {
    hard('kill switch OFF: homepage story strip selects nothing', mod.selectHomepageStory([]) === null);
  }
} catch (err) {
  hard(`registry imports cleanly (${err.message})`, false);
  stories = [];
}
const registeredSlugs = new Set((Array.isArray(stories) ? stories : []).map((s) => s.slug));

// Consumers must go through the registry, or the kill switch is a lie.
const articlePage = read('src/pages/ArticlePage.jsx') || '';
hard(
  'ArticlePage wired through registry (getScrollyMeta from @/data/scrolly)',
  /import\s*\{[^}]*getScrollyMeta[^}]*\}\s*from\s*'@\/data\/scrolly'/.test(articlePage) &&
    /getScrollyMeta\(slug\)/.test(articlePage)
);
const ssg = read('scripts/generateStaticPagesIncremental.js') || '';
hard(
  'SSG wired through registry (getScrollyMeta from ../src/data/scrolly/index.js)',
  /import\s*\{[^}]*getScrollyMeta[^}]*\}\s*from\s*'\.\.\/src\/data\/scrolly\/index\.js'/.test(ssg)
);
// H2 story spine wiring: extractor exists, kill switch is a boolean,
// SSG + React both run the same module, flagship signpost stays deleted
// (the Interactive story chip on the registered chapter replaces it).
const spineSrc = read('src/utils/articleStory.js');
hard('article story spine exists (src/utils/articleStory.js)', Boolean(spineSrc));
let spineEnabled = null;
try {
  const spineMod = await import(path.join(root, 'src/utils/articleStory.js'));
  spineEnabled = spineMod.ARTICLE_STORY_ENABLED;
  hard(`ARTICLE_STORY_ENABLED kill switch is a boolean (=${spineEnabled})`, typeof spineEnabled === 'boolean');
  hard('spine extractor/injector/beats exported',
    ['extractArticleChapters', 'injectChapterKickers', 'renderStoryBeatsHtml']
      .every((name) => typeof spineMod[name] === 'function'));
} catch (err) {
  hard(`article story spine imports cleanly (${err.message})`, false);
}
hard(
  'SSG wired through spine extractor (../src/utils/articleStory.js)',
  /from\s*'\.\.\/src\/utils\/articleStory\.js'/.test(ssg) && /injectChapterKickers\(crawlerBody/.test(ssg)
);
hard(
  'ArticlePage wired through spine extractor (@/utils/articleStory)',
  /from\s*'@\/utils\/articleStory'/.test(articlePage) && /injectChapterKickers\(processedHtml/.test(articlePage)
);
hard(
  'flagship article-top signpost deleted (chip replaces it)',
  !/jump straight to it/.test(articlePage)
);
// Auto-story panel wiring: extractor + kill switch, SSG bake, React
// apply with registry yield, lazy engine.
const autoSrc = read('src/utils/articleAutoStory.js');
hard('auto-story extractor exists (src/utils/articleAutoStory.js)', Boolean(autoSrc));
try {
  const autoMod = await import(path.join(root, 'src/utils/articleAutoStory.js'));
  hard(`AUTO_STORY_ENABLED kill switch is a boolean (=${autoMod.AUTO_STORY_ENABLED})`,
    typeof autoMod.AUTO_STORY_ENABLED === 'boolean');
  hard('applyAutoStory exported', typeof autoMod.applyAutoStory === 'function');
} catch (err) {
  hard(`auto-story extractor imports cleanly (${err.message})`, false);
}
hard(
  'SSG wired through auto-story extractor (shell bake + tagged html)',
  /from\s*'\.\.\/src\/utils\/articleAutoStory\.js'/.test(ssg) && /auto\.shellHtml \+ (?:AUTO_STORY_BOOT_SCRIPT_HTML \+ )?(?:applyMagazineBody\()?auto\.html\)?/.test(ssg)
);
hard(
  'ArticlePage wired through auto-story extractor with registry yield',
  /from\s*'@\/utils\/articleAutoStory'/.test(articlePage)
    && /registeredStory: !!scrollyMeta/.test(articlePage)
    && /import\('@\/motion\/articleStoryPanel'\)/.test(articlePage)
);

const homePage = read('src/pages/HomePage.jsx') || '';
hard(
  'HomePage strip wired through registry (selectHomepageStory from @/data/scrolly)',
  /import\s*\{[^}]*selectHomepageStory[^}]*\}\s*from\s*'@\/data\/scrolly'/.test(homePage)
);

// ---- Seed cross-check data (warnings only) --------------------------------
const seedDir = path.join(root, 'src/data/wp-seed');
const seedPosts = [];
try {
  for (const file of fs.readdirSync(seedDir).filter((f) => /^posts-.*\.json$/.test(f)).sort()) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(seedDir, file), 'utf-8'));
      seedPosts.push(...(Array.isArray(data) ? data : data.posts || []));
    } catch (err) {
      warn(`seed chunk ${file} unreadable (${err.message}) — skipped in cross-check`);
    }
  }
} catch {
  warn('wp-seed directory missing — seed cross-check skipped');
}
const seedSlugs = new Set(seedPosts.map((p) => p.slug).filter(Boolean));
const seedLiteSlugs = seedPosts
  .filter((p) => p.slug && LITE_MARKER.test(p.content?.rendered || ''))
  .map((p) => p.slug);

// ---- Coverage matrix from dist (seed fallback if dist is absent) ----------
function walkHtml(dir, base = dir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, base, out);
    else if (entry.isFile() && entry.name.endsWith('.html')) out.push(path.relative(base, full));
  }
  return out;
}

const distDir = path.join(root, 'dist');
const distPages = walkHtml(distDir);
const rows = new Map(); // type -> { total, lite, spine, full, any }
const rowFor = (type) => {
  if (!rows.has(type)) rows.set(type, { type, total: 0, lite: 0, spine: 0, auto: 0, endMatterOnly: 0, full: 0, any: 0 });
  return rows.get(type);
};
const distFullSlugs = new Set();
const distLiteArticleSlugs = new Set();
let matrixSource = 'dist';

if (distPages.length) {
  for (const rel of distPages) {
    const parts = rel.split(path.sep);
    const type = parts.length === 1 ? (parts[0] === 'index.html' ? '(home)' : '(root)') : parts[0];
    const row = rowFor(type);
    row.total += 1;
    let html = '';
    try {
      html = fs.readFileSync(path.join(distDir, rel), 'utf-8');
    } catch (err) {
      warn(`dist page ${rel} unreadable (${err.message}) — counted in total, markers unknown`);
      continue;
    }
    const { lite, fullSlug, spine, auto, endMatterOnly } = classify(html);
    if (spine) row.spine += 1;
    if (auto) row.auto += 1;
    if (endMatterOnly) row.endMatterOnly += 1;
    if (lite) {
      row.lite += 1;
      if (type === 'articles' && parts.length >= 3) distLiteArticleSlugs.add(parts[1]);
    }
    if (fullSlug !== null) {
      row.full += 1;
      if (fullSlug) distFullSlugs.add(fullSlug);
    }
    if (lite || fullSlug !== null || auto) row.any += 1;
  }
} else {
  // No build output (e.g. build:verify run standalone): regenerate what
  // we can from the seed instead of failing — coverage never blocks.
  matrixSource = 'seed (dist missing/empty)';
  warn('dist/ missing or has no HTML — matrix regenerated from wp-seed only; run a build for the full matrix');
  const row = rowFor('articles');
  row.total = seedPosts.length;
  row.lite = seedLiteSlugs.length;
  row.spine = 0; // spine is template-injected at SSG time, never in seed
  row.auto = 0; // auto panel likewise SSG-baked, never in seed
  row.full = enabled ? [...registeredSlugs].filter((s) => seedSlugs.has(s)).length : 0;
  row.any = new Set([...seedLiteSlugs, ...(enabled ? [...registeredSlugs].filter((s) => seedSlugs.has(s)) : [])]).size;
}

const sortedRows = [...rows.values()].sort((a, b) => b.total - a.total || a.type.localeCompare(b.type));
const totals = sortedRows.reduce(
  (acc, r) => ({
    total: acc.total + r.total, lite: acc.lite + r.lite, spine: acc.spine + r.spine, auto: acc.auto + r.auto,
    endMatterOnly: acc.endMatterOnly + r.endMatterOnly, full: acc.full + r.full, any: acc.any + r.any,
  }),
  { total: 0, lite: 0, spine: 0, auto: 0, endMatterOnly: 0, full: 0, any: 0 }
);
const pct = (n, d) => (d ? `${((n / d) * 100).toFixed(1)}%` : '—');

console.log(`\nStorytelling coverage matrix (source: ${matrixSource}, SCROLLY_ENABLED=${enabled})`);
console.log('  lite = pages with data-qm-result/count/bar/schema or data-story="…" (Tier 1 template treatment) · spine = pages with in-body chapter kickers (data-story-spine="chapter") · auto = pages with data-auto-story companion panel · full = pages with data-scrolly-story (flagship + mini)');
const w = Math.max('content type'.length, ...sortedRows.map((r) => r.type.length), 'TOTAL'.length);
const line = (type, r) =>
  `  ${type.padEnd(w)}  ${String(r.lite).padStart(6)}  ${String(r.spine).padStart(6)}  ${String(r.auto).padStart(6)}  ${String(r.full).padStart(6)}  ${String(r.any).padStart(6)}  ${String(r.total).padStart(6)}  ${pct(r.any, r.total).padStart(6)}`;
console.log(`  ${'content type'.padEnd(w)}  ${'lite'.padStart(6)}  ${'spine'.padStart(6)}  ${'auto'.padStart(6)}  ${'full'.padStart(6)}  ${'any'.padStart(6)}  ${'total'.padStart(6)}  ${'cover'.padStart(6)}`);
for (const r of sortedRows) console.log(line(r.type, r));
console.log(line('TOTAL', totals));

// ---- Coverage warnings (never block) ---------------------------------------
const zeroTypes = sortedRows.filter((r) => r.any === 0).map((r) => r.type);
if (zeroTypes.length) {
  warn(`no storytelling coverage yet in: ${zeroTypes.join(', ')} (opt-in — add lite markers or register a story; publishing not gated)`);
}
const articleRow = rows.get('articles');
if (matrixSource === 'dist' && articleRow && articleRow.total > 0 && articleRow.auto === 0) {
  warn('zero articles carry the auto-story companion panel (data-auto-story) — check SSG bake + template version v43 (publishing not gated)');
}
if (matrixSource === 'dist' && spineEnabled && articleRow && articleRow.total > 0 && articleRow.spine === 0) {
  warn('zero articles carry in-body story spine kickers (data-story-spine="chapter") — storytelling is end-matter only again; check SSG inject + template version (publishing not gated)');
}
if (matrixSource === 'dist' && articleRow && articleRow.endMatterOnly > 0) {
  warn(`${articleRow.endMatterOnly} article(s) earn lite coverage from end-matter only (ladder/related, no in-body kickers) — likely <3 chapters, announcements, or a stale build`);
}
if (totals.lite === 0) {
  warn('zero pages carry lite markers (data-qm-result/count/bar/schema or data-story) — lite coverage has not started');
}
for (const slug of registeredSlugs) {
  if (!fs.existsSync(path.join(root, 'src/data/scrolly', `${slug}.json`))) {
    warn(`registered story "${slug}" has no src/data/scrolly/${slug}.json — article publishes plain`);
  }
  if (!seedSlugs.has(slug)) {
    warn(`registered story "${slug}" not found in wp-seed — check the slug`);
  }
  if (matrixSource === 'dist') {
    if (enabled && !distFullSlugs.has(slug)) {
      warn(`registered story "${slug}" has no data-scrolly-story section in dist — anchor drift or stale build; article publishes plain`);
    }
    if (!enabled && distFullSlugs.has(slug)) {
      warn(`kill switch is OFF but dist still contains the story section for "${slug}" — rebuild to revert to plain article`);
    }
  }
}
for (const slug of distFullSlugs) {
  if (!registeredSlugs.has(slug)) {
    warn(`dist contains a full story for unregistered slug "${slug}" — register it or remove the markup`);
  }
}
if (matrixSource === 'dist' && seedLiteSlugs.length) {
  const missing = seedLiteSlugs.filter((s) => !distLiteArticleSlugs.has(s));
  if (missing.length) {
    const shown = missing.slice(0, 10).join(', ');
    warn(
      `${missing.length} seed article(s) author lite markers that are absent from their dist page (stale build or stripped markup): ${shown}${missing.length > 10 ? ', …' : ''}`
    );
  }
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ source: matrixSource, scrollyEnabled: enabled, rows: sortedRows, totals, warnings, hardFailures }));
}

console.log(
  `\nverifyStorytellingCoverage: ${hardFailures} hard failure(s), ${warnings} warning(s)` +
    (warnings ? ' — coverage gaps warn only, deploy not gated' : '')
);
process.exit(hardFailures ? 1 : 0);
