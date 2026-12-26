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
  'order rules exist only inside ≤899px blocks',
  (() => {
    // Anim + ds-read + static(:not(.ds-anim)) pairs = 6 rules, every
    // one mobile-only: strip all ≤899px blocks, none may remain.
    let rest = css;
    for (;;) {
      const start = rest.search(/@media \(max-width:\s*899px\)/);
      if (start < 0) break;
      let depth = 0; let end = rest.length;
      for (let i = rest.indexOf('{', start); i < rest.length; i += 1) {
        if (rest[i] === '{') depth += 1;
        else if (rest[i] === '}' && (depth -= 1) === 0) { end = i + 1; break; }
      }
      rest = rest.slice(0, start) + rest.slice(end);
    }
    return (css.match(/order:\s*calc\(var\(--ds-i/g) || []).length === 6
      && !/order:\s*calc\(var\(--ds-i/.test(rest);
  })()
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
  /applyAutoStory\(crawlerBody/.test(ssg)
  && /auto\.shellHtml \+ AUTO_STORY_BOOT_SCRIPT_HTML \+ (?:applyMagazineBody\()?auto\.html\)?/.test(ssg)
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

// ---- B+C hybrid: Read default inline, Story opt-in sticky morph ----------
// Owner pick 25 Dec. B = inline stages in the prose flow (nothing
// pinned, reading never blocked). C = opt-in Story mode: the single
// sticky morphing stage. Contract asserted statically here for BOTH
// surfaces (regular auto-story companion + flagship ScrollyStory);
// the live interaction proof (tap/click, morph-on-scroll, Esc,
// deep link, persistence, overflow, console, CLS, screenshots) is
// scripts/verifyBcInteraction.mjs — deliberately NOT in build:verify
// (headless browser + static server is too heavy for every build).
// Run it after a rebuild:  node scripts/verifyBcInteraction.mjs
hard('B: extractor tags inline stages (data-inline-stage)',
  /data-inline-stage="\$\{chapter\.number\}"/.test(autoExtractor));
hard('B: shell carries Read/Story mode bar (data-auto-mode)',
  /data-auto-mode-bar/.test(autoExtractor)
  && /data-auto-mode="read"/.test(autoExtractor)
  && /data-auto-mode="story"/.test(autoExtractor));
hard('B: engine enhances inline stages in place (bar + is-inview reveal)',
  /\$\$\(doc, '\[data-inline-stage\], \[data-inline-beat\]'\)/.test(autoEngine)
  && /inline-stage-bar/.test(autoEngine) && /is-inview/.test(autoEngine));
hard('B: inline-stage card CSS + armed reveal + reduced-motion instant',
  /\.inline-stage\{/.test(autoCss) && /\.inline-stage\.stage-armed/.test(autoCss)
  && /prefers-reduced-motion: reduce\)\{\.inline-stage/.test(autoCss));
hard('B: SSG critical CSS mirrors [data-inline-stage] card (no shift on enhance)',
  /\[data-inline-stage\]\{[^}]*border:/.test(ssg));
hard('C: Read is default — panel display:none until Story (auto-story.css)',
  /(?:html\.js )?\.auto-story:not\(\.is-story-open\)\{display:none\}/.test(autoCss));
hard('C: Read display:none mirrored in SSG critical CSS (no pre-hydration panel)',
  /\.auto-story:not\(\.is-story-open\)[^{]*\{display:none\}/.test(ssg));
hard('C: mode bar only with JS (html.js), never a dead no-JS toggle',
  /\.auto-mode-bar\{display:none/.test(autoCss)
  && /html\.js \.auto-mode-bar\{display:flex\}/.test(autoCss)
  && /html\.js \.auto-mode-bar\{display:flex\}/.test(ssg));
// The mode bar renders inside .auto-story-host (pointer-events:none so
// the host never blocks prose); only `> .auto-story` re-enables events.
// Without an explicit auto rule for the bar the Read/Story toggle is
// visible but unclickable in the React path — assert it end to end.
hard('C: pointer-events — mode bar clickable inside pointer-events:none host',
  /\.auto-story-host\s*\{[^}]*pointer-events:\s*none/.test(autoCss)
  && /\.auto-story-host\s*>\s*\.auto-mode-bar[^{]*\{[^}]*pointer-events:\s*auto/.test(autoCss));
hard('C: ?mode=story + #chapter-N deep link parsed (regular)',
  /params\.get\('mode'\) === 'story'/.test(autoEngine)
  && /\^#chapter-\(\.\+\)\$/.test(autoEngine)
  && /\^\[1-9\]\\d\*\$/.test(autoEngine));
hard('C: deh-story-mode preference persisted + body class (regular)',
  /localStorage\.getItem\('deh-story-mode'\)/.test(autoEngine)
  && /localStorage\.setItem\('deh-story-mode', next\)/.test(autoEngine)
  && /classList\.toggle\('deh-story-mode'/.test(autoEngine));
hard('C: Escape exits Story to Read, place preserved (regular)',
  /event\.key !== 'Escape'/.test(autoEngine)
  && /applyMode\('read', \{[^}]*preserve: true/.test(autoEngine));
hard('C: Share chapter copies ?mode=story#chapter-N (regular)',
  /data-auto-story-share/.test(autoExtractor) && /Share chapter/.test(autoExtractor)
  && /\?mode=story&chapter=\$\{(?:current|n)\}#chapter-\$\{(?:current|n)\}/.test(autoEngine));
// Flagship surface: same contract in ScrollyStory + scrolly.css.
hard('B+C flagship: mode init from boot/URL (read default), Read/Story toggle rendered',
  /useState\(bootStoryMode\)/.test(engine)
  && /deh-boot-story/.test(engine) && /return 'read';/.test(engine)
  && /useState\(bootDiagramOpen\)/.test(engine)
  && /className="ds-mode"/.test(engine)
  && /aria-pressed=\{mode === 'read'\}/.test(engine)
  && /aria-pressed=\{mode === 'story'\}/.test(engine));
hard('B flagship: Read = inline ds-grid stages, no sticky stagewrap, dots static',
  /ds-read/.test(engine) && /\{storyActive \? \(/.test(engine)
  && /\.ds-read \.ds-dots\{position:static\}/.test(css)
  && /\.ds-read \.ds-grid \.ds-stage\.(?:is-inview|ds-pre)/.test(css));
hard('C flagship: ?mode=story + #chapter-N deep link parsed',
  /urlMode === 'story'/.test(engine)
  && /#\(\?:chapter-\|ds-\[\^#\]\*-ch-\)\(\\d\+\)/.test(engine));
hard('C flagship: deh-story-mode preference persisted',
  /localStorage\.getItem\('deh-story-mode'\)/.test(engine)
  && /localStorage\.setItem\('deh-story-mode', next\)/.test(engine));
hard('C flagship: Escape exits Story (overlays close first)',
  /event\.key !== 'Escape'/.test(engine) && /else exitStory\(\)/.test(engine));
hard('C flagship: Share chapter copies ?mode=story + chapter anchor',
  /Share chapter/.test(engine)
  && /\?mode=story&chapter=\$\{n\}#chapter-\$\{n\}/.test(engine));
hard('C flagship: ds-mode bar is not pointer-events:none',
  /\.ds-mode\{[^}]*display:flex/.test(css) && !/\.ds-mode\{[^}]*pointer-events:\s*none/.test(css));
// Extractor behaviour, synthetic article: B+C shell + inline tags derive.
try {
  const autoMod = await import(path.join(root, 'src/utils/articleAutoStory.js'));
  const sample = [1, 2, 3].map((n) =>
    `<h2 id="ch-${n}">Chapter heading ${n}</h2><p>Sentence ${n} explains the step clearly for the reader with enough detail to matter.</p><table><thead><tr><th>id</th><th>amount</th></tr></thead><tbody><tr><td>${n}</td><td>100</td></tr><tr><td>${n + 1}</td><td>200</td></tr></tbody></table>`
  ).join('');
  const out = autoMod.applyAutoStory(sample, {});
  hard('B+C extractor: shell has mode bar + Share chapter, body has data-inline-stage',
    out.shellHtml.includes('data-auto-mode-bar')
    && out.shellHtml.includes('data-auto-mode="story"')
    && out.shellHtml.includes('Share chapter')
    && /data-inline-stage="1"/.test(out.html));
} catch (err) {
  hard(`B+C extractor imports/runs (${err.message})`, false);
}
// Interaction script: present, covers both surfaces/viewports, and is
// intentionally not wired into build:verify (heavy browser run).
const bcInteraction = read('scripts/verifyBcInteraction.mjs') || '';
const packageJson = read('package.json') || '';
hard('verifyBcInteraction.mjs exists (puppeteer, sqlite regular + grain flagship, 390+1440)',
  /puppeteer/.test(bcInteraction)
  && /sqlite-import-checkpoint/.test(bcInteraction)
  && /grain-and-join-fanout/.test(bcInteraction)
  && /390/.test(bcInteraction) && /1440/.test(bcInteraction));
hard('verifyBcInteraction NOT in build:verify (documented manual run after rebuild)',
  !/build:verify[^"]*verifyBcInteraction/.test(packageJson));

// ---- Living Diagram (concept-4): opt-in atlas, both surfaces -------
// Hard asserts: wiring that would break reading (scroll trap, dead
// no-JS chrome, eager engine, Esc order, persistence) gates the build.
const livingEngine = read('src/motion/livingDiagram.js') || '';
const livingCss = read('src/motion/livingDiagram.css') || '';
hard('Living: Diagram button + hidden host baked in regular shell',
  autoExtractor.includes('data-living-diagram-toggle')
  && autoExtractor.includes('data-living-diagram-host')
  && autoExtractor.includes('LIVING_DIAGRAM_ENABLED'));
hard('Living: flagship/mini Diagram button (mode bar + tools) + host',
  (engine.match(/data-living-diagram-toggle/g) || []).length >= 2
  && engine.includes('data-living-diagram-host')
  && engine.includes('LIVING_DIAGRAM_ENABLED'));
hard('Living: engine lazy-imported on both surfaces, never static',
  autoEngine.includes("import('./livingDiagram.js')")
  && engine.includes("import('@/motion/livingDiagram')")
  && !engine.split('\n').some((l) => l.trimStart().startsWith('import ') && l.includes('livingDiagram')));
hard('Living: pan-y surface, no scroll trap, reduced-motion + print',
  livingCss.includes('touch-action:pan-y')
  && !livingCss.includes('touch-action:none')
  && livingCss.includes('prefers-reduced-motion:reduce')
  && livingCss.includes('@media print'));
hard('Living: Esc capture closes diagram before Story exit',
  livingEngine.includes("addEventListener('keydown', onEsc, true)")
  && livingEngine.includes('stopPropagation'));
hard('Living: not persisted, &diagram=1 orthogonal deeplink',
  !livingEngine.includes('localStorage')
  && autoEngine.includes("params.get('diagram') === '1'")
  && engine.includes("params.get('diagram') === '1'"));
hard('Living: share link carries mode+chapter+diagram',
  livingEngine.includes('?mode=story&chapter=')
  && livingEngine.includes('&diagram=1#chapter-'));
hard('Living: nodes capped 3-8, ghost only on verbatim keyword',
  livingEngine.includes('LIVING_DIAGRAM_MAX_NODES = 8')
  && livingEngine.includes('duplicate|fanout|fan-out'));
hard('Living phone defects: deeplink lands diagram, companion pauses, centre/zoom-selected, URL+boot sync',
  livingEngine.includes('deh-diagram-open') && livingEngine.includes('zoomSelected')
  && livingEngine.includes('syncUrl') && livingEngine.includes('landDiagram')
  && livingCss.includes('aspect-ratio:1')
  && autoEngine.includes("params.get('diagram') !== '1'")
  && engine.includes("get('diagram') === '1'")
  && (read('src/auto-story.css') || '').includes('body.deh-diagram-open')
  && (read('src/components/scrolly/scrolly.css') || '').includes('body.deh-diagram-open')
  && (read('index.html') || '').includes('deh-boot-story')
  && ssg.includes('deh-boot-diagram'));
hard('Living: verifyLivingInteraction.mjs exists (390+1440, both surfaces)',
  (() => { const h = read('scripts/verifyLivingInteraction.mjs') || '';
    return h.includes('puppeteer') && h.includes('390') && h.includes('1440')
      && h.includes('sqlite-import-checkpoint') && h.includes('grain-and-join-fanout'); })());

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
