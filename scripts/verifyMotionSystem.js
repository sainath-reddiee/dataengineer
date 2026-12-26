// Motion system guardrails: per-route JS budgets, single vibrate gate,
// exact patterns, OS reduced-motion guards, SSG parity, NO haptics/reduce-
// motion settings UI anywhere (owner, 24 Dec 2026: silent behaviour —
// haptics always on where supported, motion follows the OS setting).
// Wired into build:verify.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const fail = (m) => { console.error(`❌ ${m}`); failures += 1; };
const ok = (m) => console.log(`✅ ${m}`);
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(js|jsx)$/.test(e.name)) out.push(p);
  }
  return out;
}
// 1. Per-route budgets (source bytes a route actually loads).
// Buckets list REAL files, not just src/motion/*.js: the previous
// name-only buckets ('terminal', 'scrolly') matched no file on disk, so
// TerminalIde.jsx, ScrollyStory.jsx, the story JSON and the registry
// counted 0B and flagship reported the same total as a plain article.
// Every src/motion/*.js module must classify into a bucket
// (unclassified = fail), every bucket file must exist (missing = fail,
// never a silent 0), and a new route-specific motion component must be
// added to its bucket here. Scope is JS/JSON source bytes; CSS
// (terminal.css, scrolly.css, motion CSS) is not in this budget.
// ambient is core: main.jsx initAmbient() runs globally and eclipse /
// magnetic / skeleton serve every route. The scrolly registry is
// statically imported by ArticlePage, so every article pays for it; it
// is listed in both article and flagship and deduped per route. A
// flagship route loads exactly one story, so the largest story JSON
// counts (all stories are listed). Story-lite is per-template
// lazy, NOT core: storyLite.js + useStoryLite.js ship only with a
// template chunk that imports the hook (tools/practice/template
// routes below model an opted-in template; 'other' is a template
// that did not opt in and pays core only). ArticlePage imports
// initStoryLite directly (no hook), and queryMotion reuses its
// countUp, so article/flagship pay storyLite but not the hook.
// Caps are ceilings, not targets. Re-baselined 25 Dec 2026 to
// ~2-3% headroom over actuals (was ~10%, which hid drift): the
// growth since the last baseline is sync/focus/a11y hardening —
// boot-state init so aria-pressed never flips, diagram-host
// collapse on engine-load failure, beat-card Replay/Zoom wiring,
// strict chapter-target validation, scrollable-pane swipe guard,
// transitionDelay cleanup and below-fold count-up gating. Any
// further raise needs the same kind of named reason, not slack.
// Concept-8 (25 Dec 2026) honesty update: the H2 spine extractor
// (articleStory.js, statically imported by ArticlePage since the
// spine shipped) was previously uncounted — it is counted now,
// together with the auto-story extractor (articleAutoStory.js,
// static so the panel shell renders synchronously at body start;
// SSG bakes the identical shell). The panel morph engine
// (articleStoryPanel.js) is a lazy bucket: dynamic import after
// paint/idle, modulePreload-excluded, article routes only.
// Flagship cap raised deliberately 51000 -> 103500: Concept-8
// single sticky stage container + chapter-position activation +
// dot nav with full titles/numerals grew ScrollyStory.jsx, and
// the flagship route honestly pays the static extractors in the
// shared ArticlePage chunk even though the panel yields to it.
// Source bytes include comments; minified/gzip is far smaller —
// the cap guards growth, it is not a wire-size claim.
const BUCKETS = {
  core: ['src/motion/haptics.js', 'src/motion/ambient.js', 'src/motion/feedback.js'],
  home: ['src/motion/heroMotion.js', 'src/components/TerminalIde.jsx'],
  article: ['src/motion/queryMotion.js', 'src/data/scrolly/index.js'],
  flagship: ['src/components/scrolly/ScrollyStory.jsx', 'src/data/scrolly/index.js'],
  storyLite: ['src/motion/storyLite.js'],
  storyHook: ['src/hooks/useStoryLite.js'],
  // Static extractors every article pays (spine + auto-story).
  articleStory: ['src/utils/articleStory.js', 'src/utils/articleAutoStory.js'],
  // Lazy panel engine (dynamic import, never preloaded).
  autoPanel: ['src/motion/articleStoryPanel.js'],
  // Living Diagram engine (dynamic import on Diagram opt-in or
  // &diagram=1 only, never preloaded; its CSS rides the chunk).
  livingDiagram: ['src/motion/livingDiagram.js'],
};
const ROUTES = { other: [['core'], 4850],
  tools: [['core', 'storyLite', 'storyHook'], 19200],
  practice: [['core', 'storyLite', 'storyHook'], 19200],
  template: [['core', 'storyLite', 'storyHook'], 19200],
  home: [['core', 'home'], 33800],
  article: [['core', 'article', 'storyLite', 'articleStory'], 72500],
  // Living Diagram deliberate cap raises (25 Dec 2026): static
  // footprint is the ◈ Diagram button + hidden host + kill switch in
  // the extractor and the toggle/deeplink handler in the panel /
  // ScrollyStory; the atlas engine itself is the new lazy
  // livingDiagram bucket, paid only on opt-in/deeplink routes below.
  // article-auto-panel 92500 -> 104500, flagship 103500 -> 117000
  // (both ~10% headroom over actuals, same rule as every cap here).
  // Zoom-overlay UX raise (25 Dec 2026, owner screenshot): header
  // Close/Wrap + title in panel openZoom and scrolly zoom/map
  // overlays. article-auto-panel 105000 -> 109000, flagship
  // 121000 -> 124000, article-diagram 137500 -> 142000,
  // flagship-diagram 153500 -> 157000 (~2% headroom, same rule).
  'article-auto-panel': [['core', 'article', 'storyLite', 'articleStory', 'autoPanel'], 109000],
  flagship: [['core', 'article', 'storyLite', 'articleStory', 'flagship'], 124000],
  'article-diagram': [['core', 'article', 'storyLite', 'articleStory', 'autoPanel', 'livingDiagram'], 142000],
  'flagship-diagram': [['core', 'article', 'storyLite', 'articleStory', 'flagship', 'livingDiagram'], 157000] };
const fileBytes = new Map();
const bucketFiles = {};
for (const [bucket, files] of Object.entries(BUCKETS)) {
  bucketFiles[bucket] = [];
  for (const rel of files) {
    if (bucketFiles[bucket].includes(rel)) {
      fail(`${rel}: listed twice in bucket '${bucket}'`);
      continue;
    }
    if (!existsSync(join(root, rel))) {
      fail(`${rel}: budget file missing — update BUCKETS in verifyMotionSystem.js (never count 0B)`);
      continue;
    }
    const n = statSync(join(root, rel)).size;
    const shared = fileBytes.has(rel);
    fileBytes.set(rel, n);
    bucketFiles[bucket].push(rel);
    console.log(`   ${n}B  ${rel}  [${bucket}${shared ? ', shared — deduped per route' : ''}]`);
  }
}
const storyDir = join(root, 'src/data/scrolly');
const storyJson = existsSync(storyDir)
  ? readdirSync(storyDir).filter((n) => n.endsWith('.json')).sort() : [];
if (!storyJson.length)
  fail('no story JSON in src/data/scrolly — flagship budget would undercount');
let largestStory = null;
for (const name of storyJson) {
  const rel = `src/data/scrolly/${name}`, n = statSync(join(root, rel)).size;
  console.log(`   ${n}B  ${rel}  [flagship story]`);
  if (!largestStory || n > largestStory.n) largestStory = { rel, n };
}
if (largestStory) {
  fileBytes.set(largestStory.rel, largestStory.n);
  bucketFiles.flagship.push(largestStory.rel);
  console.log(`   counted story JSON (largest; one per flagship route): ${largestStory.rel} ${largestStory.n}B`);
}
const motionJs = readdirSync(join(root, 'src/motion'))
  .filter((n) => n.endsWith('.js')).map((n) => join(root, 'src/motion', n));
const classified = new Set(Object.values(BUCKETS).flat());
for (const f of motionJs) {
  const rel = f.replace(root + '/', '');
  if (!classified.has(rel))
    fail(`${rel}: unclassified motion module — add it to BUCKETS in verifyMotionSystem.js with a route budget`);
}
for (const [route, [buckets, cap]] of Object.entries(ROUTES)) {
  const files = [...new Set(buckets.flatMap((b) => bucketFiles[b]))];
  const total = files.reduce((a, rel) => a + fileBytes.get(rel), 0);
  const headroom = total ? ((cap / total - 1) * 100).toFixed(1) : '∞';
  if (total > cap) fail(`Motion JS route '${route}' ${total}B > ${cap}B (${buckets.join('+')})`);
  else ok(`Motion JS route '${route}': ${total}B / ${cap}B (${buckets.join('+')}, ${headroom}% headroom)`);
}
// 2. Single vibrate gate across ALL of src; exact patterns; default ON.
const srcFiles = walk(join(root, 'src'));
const vib = srcFiles.filter((f) => read(f).includes('navigator.vibrate'));
if (vib.length !== 1 || !vib[0].endsWith('src/motion/haptics.js'))
  fail(`navigator.vibrate must live only in src/motion/haptics.js, found: ${vib.join(', ') || 'none'}`);
else ok('Single vibrate gate: src/motion/haptics.js');
const gate = read(join(root, 'src/motion/haptics.js'));
const patBody = (gate.match(/HAPTIC_PATTERNS=\{([^}]*)\}/) || [])[1] || '';
const patKeys = [...patBody.matchAll(/(\w+):/g)].map((m) => m[1]).sort();
if (patKeys.join(',') !== 'copy,correct,theme,wrong')
  fail(`haptic patterns must be exactly {copy,correct,wrong,theme}, found {${patKeys.join(',')}}`);
for (const pat of ['copy:12', 'correct:[10,40,10]', 'wrong:[28,45,28]', 'theme:10'])
  if (!gate.includes(pat)) fail(`haptics pattern missing: ${pat}`);
if (!gate.includes("matchMedia('(prefers-reduced-motion: reduce)')"))
  fail('reduced motion must follow the OS prefers-reduced-motion setting');
if (/localStorage|deh-haptics'|deh-motion'/.test(gate))
  fail('gate must ignore stored deh-haptics/deh-motion toggle values (no settings UI to change them)');
// Pruned tier-1/2 surface must stay pruned (dead settings/coffee/VT
// wrappers, ring fallback whose 'complete' pattern is gone). Scoped to
// the gate + ambient; other modules import { haptic } directly.
const ambEarly = read(join(root, 'src/motion/ambient.js'));
for (const dead of ['getSettings', 'setSettings', 'setHaptics', 'hapticsOn',
  'initMotionSettings', 'setCoffeeLoading', 'startTransition', 'deh-haptic-ring'])
  if (gate.includes(dead) || ambEarly.includes(dead))
    fail(`pruned motion export '${dead}' must stay removed`);
if (/export default|\bbuzz\b/.test(gate) || /export default/.test(ambEarly))
  fail('pruned default/buzz exports must stay removed');
if (!gate.includes('deh-haptic-pop')) fail('haptic visual pop fallback missing from gate');
if (!/haptic\('theme',btn\)/.test(ambEarly))
  fail('eclipseToggle must pass its button to haptic() (iOS visual fallback)');
ok('Haptic patterns exact {copy,correct,wrong,theme}, silently ON, motion follows OS only');
// 3. Never vibrate on scroll/hover/load/reading.
for (const f of motionJs) {
  const s = read(f);
  for (const ev of ['scroll', 'pointermove', 'mousemove', 'mouseover', 'mouseenter', 'load']) {
    if (new RegExp(`addEventListener\\(\\s*['"]${ev}['"][\\s\\S]{0,300}?(haptic|buzz|vibrate)`).test(s))
      fail(`${f}: haptic reachable from '${ev}' listener`);
  }
  if (!/prefers-reduced-motion|motionOff/.test(s))
    fail(`${f}: no reduced-motion guard`);
}
const rpb = read(join(root, 'src/components/ReadingProgressBar.jsx'));
if (/\b(haptic|buzz)\s*\(|navigator\.vibrate/.test(rpb)) fail('ReadingProgressBar must never haptic (scroll)');
else ok('No haptics on scroll/hover/load/reading');
// 4. CSS guards + ambient contracts + no layout-property keyframes.
const cssFiles = ['src/motion.css', 'src/query-motion.css', 'src/story-lite.css', 'src/auto-story.css', 'src/ambient.css', 'src/motion/livingDiagram.css'];
let allCss = '';
for (const c of cssFiles) {
  const s = read(join(root, c)); allCss += s;
  if (!s) { fail(`${c} missing`); continue; }
  if (!s.includes('@media (prefers-reduced-motion')) fail(`${c}: missing OS reduced-motion block`);
  // Inverted guard: no settings UI exists, so a manual-off class can
  // never be set legitimately — its CSS is dead and must stay out.
  if (s.includes('deh-motion-off')) fail(`${c}: deh-motion-off is pruned (OS setting only) — remove it`);
  for (const dead of ['deh-haptic-ring', 'deh-coffee-loading', 'deh-eclipse-icon'])
    if (s.includes(dead)) fail(`${c}: pruned '${dead}' must stay removed`);
}
for (const [re, m] of [
  [/deh-eclipse-in 450ms/, 'eclipse 450ms'], [/clip-path:\s*circle/, 'eclipse clip-path'],
  // No dot-grid/coffee contracts: hero packets replace the dot-grid
  // (ambient.css copy may remain until Hero drops it) and the coffee
  // loading state was pruned with setCoffeeLoading.
  [/\.deh-skel[^{]*\{[^}]*(min-height)/, 'skeleton reserves height'],
  [/view-transition[^}]*300ms/, 'view transitions 300ms'],
  [/deh-haptic-pop 450ms/, 'haptic pop fallback 450ms'],
]) if (!re.test(allCss)) fail(`ambient contract: ${m}`);
for (const m of allCss.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
  let i = m.index + m[0].length, depth = 1, body = '';
  while (i < allCss.length && depth > 0) {
    const ch = allCss[i++];
    if (ch === '{') depth += 1; else if (ch === '}') depth -= 1;
    if (depth > 0) body += ch;
  }
  if (/(^|[;{])\s*(width|height|margin|padding|top|left|right|bottom)\s*:/.test(body))
    fail(`keyframe ${m[1]} animates a layout property`);
}
const amb = read(join(root, 'src/motion/ambient.js'));
if (!/Math\.max\(-4,\s*Math\.min\(4/.test(amb)) fail('magnetic clamp ±4px');
if (!/pointer:fine/.test(amb)) fail('magnetic pointer-fine only');
if (!/150/.test(amb)) fail('skeleton >150ms delay');
ok('CSS guards + ambient contracts checked');
// 5. No settings UI + SSG parity: the haptics/reduce-motion switches
// were removed from footer + mobile menu (owner, 24 Dec 2026) and must
// not come back in React, the static shell, or SSG templates. Internal
// code/comments may still mention haptics/reduced motion; user-facing
// labels and toggle hooks may not.
if (existsSync(join(root, 'src/components/MotionSettings.jsx')))
  fail('MotionSettings.jsx must stay deleted (no settings UI)');
for (const name of ['src/components/Footer.jsx', 'src/components/Header.jsx',
  'index.html', 'scripts/generateStaticPagesIncremental.js']) {
  const s = read(join(root, name));
  for (const token of ['MotionSettings', 'data-deh-haptics-toggle',
    'data-deh-motion-toggle', 'data-deh-motion-settings',
    'label="Haptics"', 'label="Reduce motion"', '>Haptics<', '>Reduce motion<'])
    if (s.includes(token)) fail(`${name}: settings-UI token '${token}' must be absent`);
}
const gen = read(join(root, 'scripts/generateStaticPagesIncremental.js'));
if (Number((gen.match(/PSEO_TEMPLATE_VERSION = ([0-9]+)/) || [])[1]) < 51)
  fail('PSEO_TEMPLATE_VERSION must be >= 33 (strip + toggle UI removal)');
if ((gen.match(/\$\{THEME_TOGGLE_HTML\}/g) || []).length !== 3)
  fail('THEME_TOGGLE_HTML must stay x3 in SSG templates');
ok('No haptics/reduce-motion settings UI; template version current');
// 6. Terminal IDE tabs are real controls, not decoration (25 Dec
// 2026: they were aria-hidden spans that did nothing, and the
// third tab was display:none on mobile). Guard the APG pattern,
// the aria restructure (no focusable inside aria-hidden), the
// mobile all-three-visible rule, and shell parity (non-focusable
// span tabs, same 562/518 geometry).
const termJsx = read(join(root, 'src/components/TerminalIde.jsx'));
const termCss = read(join(root, 'src/terminal.css'));
const shell = read(join(root, 'index.html'));
for (const name of ['pipeline.py', 'models/orders.sql', 'dags/orders_pipeline.py'])
  if (!termJsx.includes(`name: '${name}'`)) fail(`TerminalIde FILES missing ${name}`);
if ((termJsx.match(/^ {6}\[/gm) || []).length !== 21)
  fail('TerminalIde FILES must hold 3 files x 7 code lines (21 token lines)');
if (!termJsx.includes('copyText: plainText(file.lines)'))
  fail('TerminalIde copyText must derive from the displayed lines');
if (!termJsx.includes("import { copyText as copyToClipboard } from '../utils/copyText'"))
  fail('TerminalIde must import copyText as copyToClipboard from ../utils/copyText');
if (!/copyToClipboard\(file\.copyText\)/.test(termJsx))
  fail('Copy must copy the captured file (copyToClipboard(file.copyText))');
if (!termJsx.includes('aria-label={`Copy ${active.name}`}'))
  fail('Copy aria-label must name the active file');
if (!termJsx.includes('<span>{active.lang}</span>'))
  fail('status bar must echo the active file language');
if (!/useState\(1\)/.test(termJsx)
  || !(termJsx.indexOf("'pipeline.py'") < termJsx.indexOf("'models/orders.sql'")
    && termJsx.indexOf("'models/orders.sql'") < termJsx.indexOf("'dags/orders_pipeline.py'")))
  fail('default active tab must be models/orders.sql (FILES[1])');
if (!/<button[\s\S]{0,600}?role="tab"/.test(termJsx))
  fail('terminal tabs must be real <button role="tab"> elements');
if (/<span[^>]*deh-term-tab[ "']/.test(termJsx.replace(/deh-term-tab-(full|short)/g, '')))
  fail('terminal tab class must not return to a decorative span');
for (const token of ['role="tablist"', 'role="tabpanel"', 'aria-selected=',
  'aria-controls="deh-term-panel"', 'aria-labelledby={`deh-term-tab-${active.id}`}',
  'tabIndex={i === activeIdx ? 0 : -1}', "'ArrowRight'", "'ArrowLeft'",
  "'Home'", "'End'"])
  if (!termJsx.includes(token)) fail(`TerminalIde tab pattern missing: ${token}`);
// aria-hidden only on decorative chrome; never on the IDE root,
// and no button/tabIndex inside the titlebar or terminal pane.
const jsxHidden = [...termJsx.matchAll(/className="deh-term-([\w-]+)" aria-hidden="true"/g)]
  .map((m) => m[1]);
for (const cls of jsxHidden)
  if (!['title', 'gutter', 'pane', 'status', 'tab-full', 'tab-short'].includes(cls))
    fail(`TerminalIde aria-hidden on unexpected .deh-term-${cls}`);
for (const cls of ['title', 'pane', 'status'])
  if (!jsxHidden.includes(cls)) fail(`TerminalIde .deh-term-${cls} must be aria-hidden`);
if (/deh-term-ide" aria-hidden/.test(termJsx) || /deh-term-ide" aria-hidden/.test(shell))
  fail('IDE root must not be aria-hidden (tabs/panel/Copy live inside it)');
const seg = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
for (const [label, part] of [
  ['titlebar', seg(termJsx, 'className="deh-term-title"', 'className="deh-term-tabbar"')],
  ['terminal pane', seg(termJsx, 'className="deh-term-pane"', 'className="deh-term-status"')],
])
  if (/<button|tabIndex/.test(part))
    fail(`focusable element inside aria-hidden ${label}`);
if (/Problems 0|>Output</.test(termJsx) || /Problems 0|>Output</.test(shell))
  fail('pane head fake tabs (Problems/Output) must stay removed');
// CSS: button reset + touch + focus + crossfade + mobile flex.
for (const [re, m] of [
  [/\.deh-term-tab \{[^}]*appearance: none/, 'tab button reset'],
  [/\.deh-term-tab \{[^}]*cursor: pointer/, 'tab cursor pointer'],
  [/\.deh-term-tab \{[^}]*touch-action: manipulation/, 'tab touch-action'],
  [/\.deh-term-tab \{[^}]*min-height: 44px/, 'tab 44px hit area'],
  [/\.deh-term-tab:focus-visible/, 'tab focus-visible ring'],
  [/\.deh-term-tab:not\(\.deh-term-tab-on\):active/, 'tab active feedback'],
  [/deh-term-panel-in 140ms/, 'panel crossfade 140ms'],
  [/prefers-reduced-motion[\s\S]*data-tab-switched\] \.deh-term-code/,
    'crossfade reduced-motion guard'],
  [/\.deh-term-tab-full \{ display: none; \}/, 'mobile short labels'],
  [/\.deh-term-tab \{[^}]*flex: 1 1 0/, 'mobile tabs flex'],
]) if (!re.test(termCss)) fail(`terminal.css: ${m}`);
if (/deh-term-tab:last-child/.test(termCss) || /deh-term-tab:last-child/.test(shell))
  fail('mobile must not hide the last tab (deh-term-tab:last-child)');
// Shell parity: span tabs (non-focusable, no tab roles), short
// labels present, geometry unchanged at 562/588 in both files.
const shellTabbar = seg(shell, '<div class="deh-term-tabbar">', '<div class="deh-term-editor">');
if (/<button|tabindex|role="tab/.test(shellTabbar))
  fail('shell tabs must stay non-focusable spans (no button/tabindex/role)');
if ((shellTabbar.match(/<span class="deh-term-tab[ "]/g) || []).length !== 3)
  fail('shell must render exactly 3 span tabs');
for (const short of ['>orders.sql</span>', '>dag.py</span>'])
  if (!shellTabbar.includes(short)) fail(`shell tab short label missing: ${short}`);
for (const [label, s] of [['terminal.css', termCss], ['index.html shell', shell]])
  for (const geo of ['562px', '588px'])
    if (!s.includes(geo)) fail(`${label}: reserved geometry ${geo} missing`);
ok('Terminal tabs: real buttons, APG pattern, aria restructure, shell parity');
// 7. Auto-story panel wiring (Concept-8): extractor static (shell
// renders synchronously), engine lazy + preload-excluded, CSS
// imported after story-lite (geometry instant, CLS 0), SSG mirror.
const articlePageSrc = read(join(root, 'src/pages/ArticlePage.jsx'));
if (!/applyAutoStory\(storyHtml, \{[^}]*registeredStory: !!scrollyMeta/.test(articlePageSrc))
  fail('ArticlePage must applyAutoStory(storyHtml, {registeredStory: !!scrollyMeta}) — registry yield');
if (!/import\('@\/motion\/articleStoryPanel'\)/.test(articlePageSrc))
  fail('panel engine must be a dynamic import in ArticlePage');
if (/^\s*import\s[^;]*articleStoryPanel/m.test(articlePageSrc))
  fail('panel engine must NOT be statically imported (lazy bucket)');
if (!articlePageSrc.includes('auto-story-host'))
  fail('ArticlePage must render the shell host as a spread grid child');
if (!/!autoStory\.story && \(/.test(articlePageSrc))
  fail('beats strip must be superseded when the panel is present');
const mainSrc = read(join(root, 'src/main.jsx'));
if (!(mainSrc.indexOf("import '@/story-lite.css'") >= 0
  && mainSrc.indexOf("import '@/auto-story.css'") > mainSrc.indexOf("import '@/story-lite.css'")))
  fail('main.jsx must import auto-story.css after story-lite.css');
const viteSrc = read(join(root, 'vite.config.js'));
if (!viteSrc.includes("includes('articleStoryPanel')"))
  fail('vite modulePreload must exclude the articleStoryPanel chunk');
if (!gen.includes("from '../src/utils/articleAutoStory.js'")
  || !/auto\.shellHtml \+ AUTO_STORY_BOOT_SCRIPT_HTML \+ (?:applyMagazineBody\()?auto\.html\)?/.test(gen))
  fail('SSG must bake auto-story shell + tagged html (applyAutoStory)');
if (!gen.includes('.auto-story{--as-rust'))
  fail('SHELL_UX_CSS must mirror auto-story critical CSS');
if (Number((gen.match(/PSEO_TEMPLATE_VERSION = ([0-9]+)/) || [])[1]) < 51)
  fail('PSEO_TEMPLATE_VERSION must be >= 43 (auto-story panel bake)');
ok('Auto-story panel: static extractor, lazy engine, CSS order, SSG mirror, template v43');
// 8. Living Diagram wiring: lazy-only engine, kill switch, no-JS
// dead chrome, pan-y (never the mock's touch-action:none trap),
// Esc-before-Story, not persisted, template v51 + SHELL mirror.
const livingSrc = read(join(root, 'src/motion/livingDiagram.js'));
const livingCss = read(join(root, 'src/motion/livingDiagram.css'));
const panelSrc = read(join(root, 'src/motion/articleStoryPanel.js'));
const scrollySrc = read(join(root, 'src/components/scrolly/ScrollyStory.jsx'));
const extractorSrc = read(join(root, 'src/utils/articleAutoStory.js'));
if (!livingSrc.includes("import './livingDiagram.css'"))
  fail('livingDiagram.css must be imported with the lazy engine');
if (!panelSrc.includes("import('./livingDiagram.js')"))
  fail('panel must dynamic-import the living diagram engine');
if (!scrollySrc.includes("import('@/motion/livingDiagram')"))
  fail('ScrollyStory must dynamic-import the living diagram engine');
for (const [name, src] of [['ArticlePage', articlePageSrc], ['ScrollyStory', scrollySrc], ['panel', panelSrc]])
  if (src.split('\n').some((line) => line.trimStart().startsWith('import ') && line.includes('livingDiagram')))
    fail(`${name} must NOT statically import livingDiagram (lazy bucket)`);
if (!viteSrc.includes("includes('livingDiagram')"))
  fail('vite modulePreload must exclude the livingDiagram chunk');
if (!extractorSrc.includes('export const LIVING_DIAGRAM_ENABLED'))
  fail('LIVING_DIAGRAM_ENABLED kill switch missing from extractor');
if (!extractorSrc.includes('data-living-diagram-toggle') || !extractorSrc.includes('data-living-diagram-host'))
  fail('extractor shell must bake Diagram button + hidden host');
if (!scrollySrc.includes('data-living-diagram-toggle') || !scrollySrc.includes('data-living-diagram-host'))
  fail('ScrollyStory must render Diagram button + host (flagship/mini)');
if (!livingCss.includes('touch-action:pan-y') || livingCss.includes('touch-action:none'))
  fail('diagram pan surface must be touch-action:pan-y, never none (scroll trap)');
if (!livingSrc.includes("addEventListener('keydown', onEsc, true)") || !livingSrc.includes('stopPropagation'))
  fail('diagram Esc must be capture-phase + stopPropagation (closes before Story)');
if (/localStorage|sessionStorage/.test(livingSrc))
  fail('living diagram must not persist (no storage)');
if (!livingSrc.includes('diagram=1') && !panelSrc.includes("params.get('diagram') === '1'"))
  fail('&diagram=1 deeplink handling missing');
if (!gen.includes('.living-diagram-host{display:none}'))
  fail('SHELL_UX_CSS must mirror the hidden diagram host');
if (Number((gen.match(/PSEO_TEMPLATE_VERSION = ([0-9]+)/) || [])[1]) < 51)
  fail('PSEO_TEMPLATE_VERSION must be >= 51 (living diagram bake)');
if (!shell.includes('dehDiagramWanted') || !gen.includes('dehDiagramWanted'))
  fail('early-tap diagram delegation must exist in both bootstraps');
ok('Living Diagram: lazy engine+CSS, kill switch, pan-y, Esc-first, v51');
// Zoom overlay UX (25 Dec owner screenshot): clones live outside
// .article-content, so zoom/diagram CSS must carry its own dark
// code panel; Close/Wrap in a top header; scroll, never clip.
{
  const zoomCss = read(join(root, 'src/auto-story.css'));
  const scrollyCss = read(join(root, 'src/components/scrolly/scrolly.css'));
  const indexCss = read(join(root, 'src/index.css'));
  const need = (label, cond) => { if (!cond) fail(`zoom UX: ${label}`); };
  for (const [name, css, scope] of [
    ['auto-story zoom', zoomCss, '.auto-story-zoom-card'],
    ['living diagram card', livingCss, '.ld-card-artifact'],
  ]) {
    need(`${name} dark code panel`, css.includes(`${scope} pre{`) && css.includes('background:#181715;color:#ece6db'));
    need(`${name} code scrolls, compact 1.5 lines`,
      /overflow:auto!important/.test(css) && css.includes('line-height:1.5')
      && css.includes('.article-code-line{display:flex'));
    need(`${name} blank-row kill (code white-space:normal)`,
      css.includes('.article-code-pre code') && css.includes('white-space:normal'));
    need(`${name} narrow gutter`, /\.article-code-gutter\{[^}]*flex:0 0 2\.[24]rem/.test(css));
    need(`${name} is-long mask/fade removed`,
      css.includes('mask-image:none!important') && css.includes('.article-code.is-long::after{content:none!important}'));
    // AA contrast: every syntax token on the #181715 panel >= 4.5:1.
    const lum = (h) => {
      const rgb = [0, 2, 4].map((i) => parseInt(h.slice(1 + i, 3 + i), 16) / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    };
    const bg = lum('#181715');
    for (const tok of ['tok-kw', 'tok-var', 'tok-comment', 'tok-num', 'tok-key', 'tok-str', 'tok-flag']) {
      const m = css.match(new RegExp(`\\.${tok}\\{color:(#[0-9a-f]{6})`, 'i'));
      need(`${name} .${tok} present + AA on #181715`,
        Boolean(m) && (lum(m[1]) + 0.05) / (bg + 0.05) >= 4.5);
    }
  }
  need('zoom header Close/Wrap 44px at top',
    zoomCss.includes('.auto-story-zoom-head button{') && zoomCss.includes('min-height:44px;height:44px')
    && panelSrc.includes("head.className = 'auto-story-zoom-head'")
    && panelSrc.includes('card.append(head, body)'));
  need('zoom wrap toggle wired', panelSrc.includes("card.classList.toggle('is-wrap')")
    && zoomCss.includes('.auto-story-zoom-card.is-wrap .article-code-src'));
  need('zoom wrap OFF h-scroll outranks mirror', zoomCss.includes('.auto-story-zoom-card:not(.is-wrap) .article-code-src')
    && zoomCss.includes('.auto-story-zoom-card:not(.is-wrap) pre code'));
  need('companion clip fade+Expand reserve + whole-line clamp',
    zoomCss.includes('.auto-story-layer.is-clipped{padding-bottom:50px}')
    && zoomCss.includes('bottom:50px;height:40px')
    && zoomCss.includes('.auto-story-stage .auto-story-artifact .qm-schema{display:none!important}')
    && panelSrc.includes('data-auto-story-expand') && panelSrc.includes('syncStageClip')
    && /sr\.bottom-50/.test(panelSrc));
  need('terminal output wraps', termCss.includes('.deh-term-line') && termCss.includes('white-space: pre-wrap')
    && !termCss.includes('.deh-term-line{width:max-content'));
  need('zoom backdrop tap + Esc + focus trap kept',
    panelSrc.includes('if (e.target === zoomEl) closeZoom()')
    && panelSrc.includes("event.key !== 'Escape'") && panelSrc.includes("e.key !== 'Tab'"));
  need('zoom card max-height + body scroll',
    zoomCss.includes('max-height:calc(100svh - 24px)') && zoomCss.includes('.auto-story-zoom-body{flex:1 1 auto;min-height:0;overflow:auto'));
  need('scrolly zoom/map header Close 44px + body scroll',
    scrollyCss.includes('.deh-scrolly .ds-overlay-close{') && scrollyCss.includes('min-height:44px;height:44px')
    && scrollyCss.includes('.ds-overlay-body{flex:1 1 auto;min-height:0;overflow:auto')
    && (scrollySrc.match(/ds-overlay-head/g) || []).length >= 2
    && !scrollySrc.includes('>Close (Esc)</button>'));
  need('index code rules unscoped for clones + mobile scroll not wrap',
    indexCss.includes('.article-code .article-code-pre code,')
    && indexCss.includes('pre:not(.article-code-pre) { white-space: pre-wrap !important'));
  need('template version >= 56 (inlined scrolly.css)',
    Number((gen.match(/PSEO_TEMPLATE_VERSION = ([0-9]+)/) || [])[1]) >= 56);
  ok('Zoom overlays: dark AA code, compact gutter/lines, scroll+Wrap, top 44px Close');
}

console.log(`\nMotion system: ${failures} failure(s)`);
if (failures) process.exit(1);
console.log('✅ Motion system guardrails passed');
