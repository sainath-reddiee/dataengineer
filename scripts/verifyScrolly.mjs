#!/usr/bin/env node
// scripts/verifyScrolly.mjs — Phase 3 scrollytelling validator.
//
// Owner non-blocking contract: story data must never gate publishing.
// Missing/malformed story JSON, wrong arithmetic, a renamed anchor
// heading — all WARNINGS, exit 0; the article publishes plain/static.
// Hard failures (exit 1) are reserved for wiring that would break the
// contract for every reader:
//   - registry carrying story data instead of metadata only
//   - engine/story statically imported (would load on non-flagship pages)
//   - gate missing IO gating, local catch, or stale-chunk-reload guard
//   - scrolly chunk missing from the Vite modulePreload exclusion list
//   - SSG inject not try/catch-wrapped, or template version not bumped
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
const warn = (label, ok) => {
  console.log(`${ok ? '✅' : '⚠️  WARN'} ${label}`);
  if (!ok) warnings += 1;
};

// ---- Registry: metadata only + kill switch -------------------------------
const registry = read('src/data/scrolly/index.js');
hard('registry exists', Boolean(registry));
if (registry) {
  hard('registry exports SCROLLY_ENABLED kill switch', /export const SCROLLY_ENABLED\s*=/.test(registry));
  hard('registry imports no story JSON', !/\.json/.test(registry) && !/^\s*import\s/m.test(registry));
  hard(
    'registry carries no chapter/stage data',
    !/chapters\s*:|stage\s*:|checks\s*:|body\s*:/.test(registry)
  );
}

let stories = [];
try {
  const mod = await import(path.join(root, 'src/data/scrolly/index.js'));
  stories = mod.SCROLLY_STORIES || [];
  console.log(`ℹ️  SCROLLY_ENABLED=${mod.SCROLLY_ENABLED}, ${stories.length} flagship stor${stories.length === 1 ? 'y' : 'ies'} registered`);
} catch (err) {
  hard(`registry imports cleanly (${err.message})`, false);
}

// ---- Chunk wiring: ArticlePage gate --------------------------------------
const articlePage = read('src/pages/ArticlePage.jsx') || '';
hard('ArticlePage imports registry metadata', /from '@\/data\/scrolly'/.test(articlePage));
hard(
  'ArticlePage does NOT statically import the scrolly engine',
  !/^\s*import\s[^;]*components\/scrolly/m.test(articlePage)
);
hard(
  'ArticlePage does NOT statically import story JSON',
  !/^\s*import\s[^;]*data\/scrolly\/[^'"]*\.json/m.test(articlePage)
);
hard(
  'engine is a gated dynamic import',
  /import\('@\/components\/scrolly\/ScrollyStory'\)/.test(articlePage)
);
hard('story JSON loads via lazy glob loaders', /import\.meta\.glob\('\.\.\/data\/scrolly\/\*\.json'\)/.test(articlePage));
hard('gate observes with rootMargin 1200px', /rootMargin:\s*'1200px/.test(articlePage));
hard('gate defers to idle', /requestIdleCallback/.test(articlePage));
hard(
  'chunk failure caught locally (no rethrow into stale-chunk reload)',
  /\[scrolly\] story failed to load/.test(articlePage) && /setFailed\(true\)/.test(articlePage)
);
hard(
  'stale-chunk reload held off during scrolly import',
  /chunk_reload_at/.test(articlePage)
);
hard(
  'reduced-motion enhances to single sticky panel (instant swaps, no static stack)',
  /deh-story-panel/.test(articlePage) === false && /ds-reduced/.test(read('src/components/scrolly/ScrollyStory.jsx') || '') && !/reduced && staticHtml/.test(articlePage)
);

// ---- Chunk wiring: Vite modulePreload exclusion ---------------------------
const viteConfig = read('vite.config.js') || '';
hard(
  'vite modulePreload excludes scrolly chunk',
  /modulePreload/.test(viteConfig) && /includes\('ScrollyStory'\)/.test(viteConfig)
);

// ---- SSG wiring ------------------------------------------------------------
const ssg = read('scripts/generateStaticPagesIncremental.js') || '';
const templateVersion = Number((ssg.match(/PSEO_TEMPLATE_VERSION = (\d+)/) || [])[1] || 0);
hard(`SSG template version >= 44 (found ${templateVersion || 'none'})`, templateVersion >= 44);
hard('SSG imports registry meta', /from '\.\.\/src\/data\/scrolly\/index\.js'/.test(ssg));
hard('SSG inject is try/catch-wrapped', /function injectStaticScrolly[\s\S]{0,200}try \{/.test(ssg));
hard('SSG story JSON rides pageData into cache hash', /scrollyStory:/.test(ssg));
hard(
  'SSG chapter headings are styled <p>, not h2/h3',
  /ds-chapter-heading/.test(ssg) && !/<h[23][^>]*class="ds-/.test(ssg)
);

// ---- Engine component -------------------------------------------------------
const engine = read('src/components/scrolly/ScrollyStory.jsx') || '';
hard('engine exists with closed stage vocabulary', /new Set\(\['table', 'kpi', 'bars'\]\)/.test(engine));
hard(
  'engine chapter headings are styled <p>, not h2/h3',
  /ds-chapter-heading/.test(engine) && !/<h[23][\s>]/.test(engine)
);
const css = read('src/components/scrolly/scrolly.css') || '';
hard('css caps mobile sheet at 46svh incl. dots', /46svh/.test(css));
hard('css honours prefers-reduced-motion', /prefers-reduced-motion: reduce/.test(css));
hard('css has print stacked layout', /@media print/.test(css));
hard('css has no scroll-snap/lock', !/scroll-snap|overflow:\s*hidden[^}]*body/.test(css));

// ---- Mobile animated order (stage before its chapter, ≤899px) -------------
// Root cause of the never-seen sticky sheet: DOM chapter→stage meant the
// observer activated chapter i+1 while stage i+1 was still offscreen
// below it, fading the pinned stage i to a blank sheet. The fix is
// CSS-led flex order from an inline --ds-i on BOTH nodes. Assert the
// wiring end to end and simulate the resulting visual sequence.
const mobileBlock = (() => {
  const start = css.indexOf('@media (max-width: 899px)');
  if (start < 0) return '';
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(start, i + 1);
    }
  }
  return '';
})();
hard('css has a ≤899px block', mobileBlock.length > 0);
hard(
  'mobile grid is flex column (static=anim geometry)',
  /\.deh-scrolly \.ds-grid\s*\{[^}]*display:\s*flex[^}]*flex-direction:\s*column/.test(mobileBlock)
);
const stageOrder = mobileBlock.match(
  /\.deh-scrolly \.ds-stage\s*\{\s*order:\s*calc\(var\(--ds-i,\s*0\)\s*\*\s*(\d+)\)/
);
const chapterOrder = mobileBlock.match(
  /\.deh-scrolly \.ds-chapter\s*\{\s*order:\s*calc\(var\(--ds-i,\s*0\)\s*\*\s*(\d+)\s*\+\s*(\d+)\)/
);
hard('mobile animated stage order = --ds-i * 2', Boolean(stageOrder) && stageOrder[1] === '2');
hard(
  'mobile animated chapter order = --ds-i * 2 + 1',
  Boolean(chapterOrder) && chapterOrder[1] === '2' && chapterOrder[2] === '1'
);
// Simulate: visual sequence must be stage0, chapter0, stage1, chapter1…
// (each sheet immediately before its chapter, sheets ascending so the
// sticky crossfade stack works), for a 5-chapter story.
if (stageOrder && chapterOrder) {
  const seq = [];
  for (let i = 0; i < 5; i += 1) {
    seq.push({ kind: 'stage', i, order: i * Number(stageOrder[1]) });
    seq.push({ kind: 'chapter', i, order: i * Number(chapterOrder[1]) + Number(chapterOrder[2]) });
  }
  const visual = [...seq].sort((a, b) => a.order - b.order)
    .map((n) => `${n.kind[0]}${n.i}`).join(' ');
  hard(
    `simulated mobile visual order is s0 c0 s1 c1 s2 c2 s3 c3 s4 c4 (got ${visual})`,
    visual === 's0 c0 s1 c1 s2 c2 s3 c3 s4 c4'
  );
}
// The reorder must be animated-only and mobile-only: static reading
// order (chapter→stage) is the no-JS/reduced-motion/print contract.
hard(
  'order rules exist only inside the ≤899px block',
  (css.match(/order:\s*calc\(var\(--ds-i/g) || []).length === 2 &&
    (mobileBlock.match(/order:\s*calc\(var\(--ds-i/g) || []).length === 2
);
hard(
  'static order = anim order (in-view enhance, CLS 0)',
  /\.deh-scrolly \.ds-stage\s*\{\s*order:/.test(css)
);
hard(
  'print resets order to DOM sequence',
  /@media print[\s\S]*order:\s*0/.test(css)
);
// --ds-i must be set inline on both nodes by BOTH renderers, or the
// calc() falls back to 0 and every pair collapses to order 0/1.
hard(
  'engine sets --ds-i on chapter and stage',
  (engine.match(/'--ds-i': i/g) || []).length >= 2
);
hard(
  'SSG renderStaticScrolly sets --ds-i on chapter and stage',
  (ssg.match(/--ds-i:\$\{i\}/g) || []).length >= 2
);

// ---- Live-path static fallback + signpost ----------------------------------
// Reduced motion / no-IO / failed load with no SSG static HTML must
// render story content (JSON only, never the engine), never an empty div.
hard('ArticlePage has a static fallback renderer', /function ScrollyStaticFallback/.test(articlePage));
hard(
  'fallback renders closed stage vocabulary table|kpi|bars',
  /stage\.type === 'table'/.test(articlePage) &&
    /stage\.type === 'kpi'/.test(articlePage) &&
    /stage\.type === 'bars'/.test(articlePage)
);
hard(
  'gate never returns an empty div',
  !/return <div ref=\{hostRef\} \/>/.test(articlePage)
);
hard(
  'fallback loads story JSON without the engine',
  /loadFallback/.test(articlePage) && /setFallbackStory\(story\)/.test(articlePage)
);
hard(
  'story chip links to gate host anchor, no signpost section',
  /const hostId = `ds-\$\{meta\.slug\}`/.test(articlePage)
);

// ---- Concept-8 flagship architecture (single sticky container) -----------
// One sticky stage container with stacked layers; active chapter from
// chapter positions; dot nav activates + scrolls the chapter (never a
// sticky element); full wrapping titles + numerals; mobile pinned
// stack <=42svh. Static stack remains the no-JS/reduced-motion form.
hard('engine renders single sticky stage container (ds-stagewrap)', /ds-stagewrap/.test(engine));
hard('engine layers carry ds-stage-layer + active/was/next states',
  /ds-stage-layer/.test(engine) && /ds-active/.test(engine) && /ds-was/.test(engine));
hard('dot nav buttons carry numerals + full chapter title label',
  /ds-dot-num/.test(engine) && /ds-progress-title/.test(engine) && /aria-label=\{`Chapter \$\{i \+ 1\}/.test(engine));
hard('css mobile pinned stack budgeted at 42svh', /42svh/.test(css));
hard('css stagewrap is sticky in animated mode',
  /\.deh-scrolly\.ds-anim \.ds-stagewrap\s*\{[^}]*position:\s*sticky/.test(css));

// ---- Auto-story companion panel (every non-registry article) -------------
const autoExtractor = read('src/utils/articleAutoStory.js') || '';
const autoEngine = read('src/motion/articleStoryPanel.js') || '';
const autoCss = read('src/auto-story.css') || '';
hard('auto-story extractor exists with kill switch', /export const AUTO_STORY_ENABLED\s*=/.test(autoExtractor));
hard('auto-story extractor yields to registered story + announcements',
  /registeredStory/.test(autoExtractor) && /opts\.announcement/.test(autoExtractor));
hard('auto-story shell is a labelled aside with ticks/prev/next/all-chapters',
  /data-auto-story/.test(autoExtractor) && /auto-story-tick/.test(autoExtractor)
  && /auto-story-prev/.test(autoExtractor) && /auto-story-all/.test(autoExtractor));
hard('panel engine exports initArticleStoryPanel with cleanup',
  /export function initArticleStoryPanel/.test(autoEngine));
hard('ArticlePage applies auto-story with registry yield',
  /applyAutoStory\(storyHtml, \{[^}]*registeredStory: !!scrollyMeta/.test(articlePage));
hard('ArticlePage excludes announcements/sponsored from the panel',
  /isAnnouncement \|\| isSponsoredTagged/.test(articlePage));
hard('panel engine is lazy (dynamic import, no static import)',
  /import\('@\/motion\/articleStoryPanel'\)/.test(articlePage)
  && !/^\s*import\s[^;]*articleStoryPanel/m.test(articlePage));
hard('beats strip superseded when panel present', /!autoStory\.story && \(/.test(articlePage));
hard('vite modulePreload excludes articleStoryPanel chunk',
  /includes\('articleStoryPanel'\)/.test(viteConfig));
hard('SSG bakes shell + tagged html and supersedes beats',
  /applyAutoStory\(crawlerBody/.test(ssg) && /auto\.shellHtml \+ auto\.html/.test(ssg)
  && /tocHtml = '';/.test(ssg));
hard('SSG SHELL_UX_CSS mirrors auto-story critical CSS', /\.auto-story\{--as-rust/.test(ssg));
hard('auto-story css: sticky sheet + >=1180 side companion + host reserve',
  /position:\s*sticky/.test(autoCss) && /min-width: 1180px/.test(autoCss)
  && /auto-story-host/.test(autoCss) && /pointer-events: none/.test(autoCss));
hard('auto-story css honours reduced motion + print',
  /prefers-reduced-motion: reduce/.test(autoCss) && /@media print/.test(autoCss));
// Extractor behaviour, synthetic article: panel derives, registry
// yields, re-apply is idempotent (no duplicate shell/tags).
try {
  const autoMod = await import(path.join(root, 'src/utils/articleAutoStory.js'));
  const sample = [1, 2, 3].map((n) =>
    `<h2 id="ch-${n}">Chapter heading ${n}</h2><p>Sentence ${n} explains the step clearly for the reader.</p><pre><code>select ${n} from t;</code></pre>`
  ).join('');
  const once = autoMod.applyAutoStory(sample, {});
  const twice = autoMod.applyAutoStory(once.shellHtml + once.html, {});
  hard('extractor derives a panel from a 3-chapter article',
    Boolean(once.story) && once.shellHtml.includes('data-auto-story'));
  hard('extractor yields to a registered story',
    autoMod.applyAutoStory(sample, { registeredStory: true }).story === null);
  hard('extractor is idempotent (one shell, tags not doubled)',
    (twice.shellHtml.match(/data-auto-story(?![-\w])/g) || []).length === 1
    && (twice.html.match(/data-auto-story-heading=/g) || []).length === 3);
} catch (err) {
  hard(`auto-story extractor imports/runs (${err.message})`, false);
}

// ---- Story data: warnings only, never gates --------------------------------
const STAGE_TYPES = new Set(['table', 'kpi', 'bars']);
const recompute = (check) => {
  const values = (check.values || []).map(Number);
  switch (check.op) {
    case 'sum': return values.reduce((a, b) => a + b, 0);
    case 'count': return values.length;
    case 'avg': return values.length ? values.reduce((a, b) => a + b, 0) / values.length : NaN;
    case 'distinct': return new Set(values).size;
    case 'diff': return values.length >= 2 ? values[0] - values[1] : NaN;
    default: return NaN;
  }
};

for (const meta of stories) {
  console.log(`\n— story: ${meta.slug}`);
  const raw = read(`src/data/scrolly/${meta.slug}.json`);
  warn('story JSON present', Boolean(raw));
  if (!raw) continue;
  let story = null;
  try {
    story = JSON.parse(raw);
  } catch (err) {
    warn(`story JSON parses (${err.message})`, false);
    continue;
  }
  warn('story slug matches registry', story.slug === meta.slug);
  const chapters = Array.isArray(story.chapters) ? story.chapters : [];
  warn(
    `chapter count matches registry (${chapters.length} vs ${meta.chapterCount})`,
    chapters.length === meta.chapterCount
  );
  chapters.forEach((chapter, i) => {
    warn(
      `chapter ${i + 1} "${chapter.heading || '?'}" stage type in closed vocabulary (${chapter.stage?.type})`,
      STAGE_TYPES.has(chapter.stage?.type)
    );
  });

  // Arithmetic: recompute every checks[] claim.
  const checks = Array.isArray(story.checks) ? story.checks : [];
  warn('story carries checks[] arithmetic', checks.length > 0);
  const covered = new Set();
  for (const check of checks) {
    const got = recompute(check);
    const tolerance = typeof check.tolerance === 'number' ? check.tolerance : 1e-9;
    const ok = Number.isFinite(got) && Math.abs(got - Number(check.expect)) <= tolerance;
    warn(`check ${check.id}: ${check.label} = ${got} (expect ${check.expect})`, ok);
    (check.values || []).forEach((v) => covered.add(Number(v)));
    covered.add(Number(check.expect));
  }
  // Every KPI/bar number on a stage should be backed by a check.
  for (const chapter of chapters) {
    const stage = chapter.stage || {};
    if (stage.type === 'kpi' || stage.type === 'bars') {
      for (const item of stage.items || []) {
        if (typeof item.value === 'number') {
          const backed = [...covered].some((v) => Math.abs(v - item.value) <= 0.01);
          warn(`stage number ${item.label}=${item.value} backed by checks[]`, backed);
        }
      }
    }
  }

  // Anchor heading must exist in the seed article (SSG degrades + warns
  // at build if WordPress renamed it; this catches drift early).
  const seedDir = path.join(root, 'src/data/wp-seed');
  let anchorFound = false;
  let articleFound = false;
  try {
    for (const file of fs.readdirSync(seedDir).filter((f) => f.startsWith('posts-'))) {
      const data = JSON.parse(fs.readFileSync(path.join(seedDir, file), 'utf-8'));
      const posts = Array.isArray(data) ? data : data.posts || [];
      const post = posts.find((p) => p.slug === meta.slug);
      if (!post) continue;
      articleFound = true;
      const html = post.content?.rendered || '';
      const headings = [...html.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)]
        .map((m) => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
      anchorFound = headings.includes(meta.anchorHeading);
      break;
    }
  } catch (err) {
    warn(`seed lookup for anchor (${err.message})`, false);
  }
  warn('flagship article present in wp-seed', articleFound);
  warn(`anchor heading "${meta.anchorHeading}" present in article`, anchorFound);
}

console.log(
  `\nverifyScrolly: ${hardFailures} hard failure(s), ${warnings} warning(s)` +
  (warnings ? ' — warnings degrade to plain/static article, deploy not gated' : '')
);
process.exit(hardFailures ? 1 : 0);
