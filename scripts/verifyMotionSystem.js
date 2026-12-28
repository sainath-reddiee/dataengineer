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
// Story removal (26 Dec 2026): flagship/scrolly, companion panel and
// story-JSON buckets are gone — articles are Read + Diagram only.
// Buckets list REAL files; every src/motion/*.js module must
// classify into a bucket (unclassified = fail) and every bucket
// file must exist (missing = fail, never a silent 0), EXCEPT the
// removed Story modules: articleStoryPanel.js may remain only as a
// harmless stub (<=2KB, unimported — verifyScrolly.mjs guards the
// import side) and is never counted in a route. The article
// extractor bucket is discovered from ArticlePage's own imports
// (chapter/diagram/read utils) so a rename cannot silently drop it
// from the budget. Caps are ceilings with ~2-10% headroom, same
// rule as before; article cap is the pre-removal cap (removal must
// not grow the route), diagram cap drops the old panel bytes.
const BUCKETS = {
  core: ['src/motion/haptics.js', 'src/motion/ambient.js', 'src/motion/feedback.js'],
  home: ['src/motion/heroMotion.js', 'src/components/TerminalIde.jsx'],
  article: ['src/motion/queryMotion.js'],
  storyLite: ['src/motion/storyLite.js'],
  storyHook: ['src/hooks/useStoryLite.js'],
  // Living Diagram engine (dynamic import on Diagram opt-in or
  // &diagram=1 only, never preloaded; its CSS rides the chunk).
  livingDiagram: ['src/motion/livingDiagram.js'],
  // Slim Read+Diagram controller (legacy filename retained; companion
  // panel/morph/tools removed). Lazy with Diagram/inline stages.
  readDiagramController: ['src/motion/articleStoryPanel.js'],
};
// Discover extractor utils ArticlePage statically imports.
{
  const ap = read(join(root, 'src/pages/ArticlePage.jsx'));
  const utils = [...ap.matchAll(/from\s+['"](?:@\/utils\/|\.\.\/utils\/)([\w-]+)['"]/g)]
    .map((m) => m[1])
    .filter((n) => /(chapter|diagram|read|story)/i.test(n) && !/test/i.test(n));
  BUCKETS.articleExtractor = [...new Set(utils)].map((n) => `src/utils/${n}.js`);
  if (!BUCKETS.articleExtractor.length)
    fail('no chapter/diagram extractor import found in ArticlePage — budget would undercount');
}
const ROUTES = { other: [['core'], 4850],
  tools: [['core', 'storyLite', 'storyHook'], 19200],
  practice: [['core', 'storyLite', 'storyHook'], 19200],
  template: [['core', 'storyLite', 'storyHook'], 19200],
  home: [['core', 'home'], 36500], // 26 Dec Editorial Cinema: rule-draw reveals + lead parallax in heroMotion (+~1.9KB source, lazy home chunk only)
  article: [['core', 'article', 'storyLite', 'articleExtractor'], 72500],
  'article-diagram': [['core', 'article', 'storyLite', 'articleExtractor', 'readDiagramController', 'livingDiagram'], 136000] }; // 26 Dec defect batch: zoom Copy button + exactly-one-pressed Read/Diagram sync (lazy article chunk only)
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
// auto-story.css is removed with the companion; if a file remains
// it is checked too and must carry no Story panel selectors (below).
const cssFiles = ['src/motion.css', 'src/query-motion.css', 'src/story-lite.css', 'src/ambient.css', 'src/motion/livingDiagram.css',
  ...(existsSync(join(root, 'src/auto-story.css')) ? ['src/auto-story.css'] : [])];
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
  for (const dead of ['is-story-open', 'deh-boot-story', '.auto-story-tools', '.auto-story-stage', 'deh-scrolly', '.ds-stagewrap'])
    if (s.includes(dead)) fail(`${c}: Story-removal dead selector '${dead}' must stay removed`);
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
if ((gen.match(/\$\{THEME_TOGGLE_HTML\}/g) || []).length !== 1
  || (gen.match(/getSiteNavHTML\(\)/g) || []).length < 10)
  fail('THEME_TOGGLE_HTML must live once in getSiteNavHTML, used by every SSG shell (28 Dec 2026 nav dedup)');
ok('No haptics/reduce-motion settings UI; template version current');
// 6. Terminal IDE tabs are real controls, not decoration (25 Dec
// 2026: they were aria-hidden spans that did nothing, and the
// third tab was display:none on mobile). Guard the APG pattern,
// the aria restructure (no focusable inside aria-hidden), the
// mobile all-three-visible rule, and shell parity (non-focusable
// span tabs, same 500/538 geometry).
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
// labels present, geometry unchanged at 500/538 in both files.
const shellTabbar = seg(shell, '<div class="deh-term-tabbar">', '<div class="deh-term-editor">');
if (/<button|tabindex|role="tab/.test(shellTabbar))
  fail('shell tabs must stay non-focusable spans (no button/tabindex/role)');
if ((shellTabbar.match(/<span class="deh-term-tab[ "]/g) || []).length !== 3)
  fail('shell must render exactly 3 span tabs');
for (const short of ['>orders.sql</span>', '>dag.py</span>'])
  if (!shellTabbar.includes(short)) fail(`shell tab short label missing: ${short}`);
for (const [label, s] of [['terminal.css', termCss], ['index.html shell', shell]])
  for (const geo of ['500px', '538px'])
    if (!s.includes(geo)) fail(`${label}: reserved geometry ${geo} missing`);
ok('Terminal tabs: real buttons, APG pattern, aria restructure, shell parity');
// 7. Read+Diagram wiring (Story removal, 26 Dec 2026): extractor
// static (mode-bar shell renders synchronously, SSG bakes the same
// shell), diagram engine lazy + preload-excluded, no companion
// panel / scrolly gate anywhere, legacy ?mode=story lands in Read.
const articlePageSrc = read(join(root, 'src/pages/ArticlePage.jsx'));
const mainSrc = read(join(root, 'src/main.jsx'));
const viteSrc = read(join(root, 'vite.config.js'));
const extractorFiles = (BUCKETS.articleExtractor || [])
  .map((rel) => ({ rel, text: read(join(root, rel)) }));
const extractorSrc = extractorFiles.map((f) => f.text).join('\n');
for (const [label, src] of [['ArticlePage', articlePageSrc], ['extractor', extractorSrc],
  ['main.jsx', mainSrc], ['vite.config.js', viteSrc]]) {
  // Legacy filenames/selectors may remain only for cleanup of cached
  // shells; rendered Story chrome/state must not.
  for (const dead of ['is-story-open', 'aside.auto-story-panel', '>Story</button>'])
    if (src.includes(dead)) fail(`${label}: Story-removal dead token '${dead}' must stay removed`);
  if (/classList\.add\([^)]*deh-boot-story/.test(src))
    fail(`${label}: must not add deh-boot-story`);
}
if (!extractorSrc.includes('data-auto-mode="read"')
  && !extractorSrc.includes("data-auto-mode='read'"))
  fail('extractor shell must bake the Read button (data-auto-mode="read")');
if (!extractorSrc.includes('data-living-diagram-toggle')
  || !extractorSrc.includes('data-living-diagram-host'))
  fail('extractor shell must bake Diagram button + hidden host');
if (/>\s*Story\s*</.test(extractorSrc))
  fail('extractor mode bar must not render a Story button');
if (!gen.includes('data-living-diagram-host') && !gen.includes('living-diagram-host'))
  fail('SSG must bake/mirror the diagram host shell');
if (/classList\.add\([^)]*deh-boot-story|<button[^>]*data-auto-mode="story"/.test(gen))
  fail('SSG bootstrap/templates must not carry Story boot/button tokens');
const shellHtml = read(join(root, 'index.html'));
if (/classList\.add\([^)]*deh-boot-story|<button[^>]*data-auto-mode="story"/.test(shellHtml))
  fail('index.html bootstrap must not carry Story boot/button tokens');
if (!shellHtml.includes('dehDiagramWanted') || !gen.includes('dehDiagramWanted'))
  fail('early-tap diagram delegation must exist in both bootstraps');
// Legacy deeplink + saved preference: explicit normalisation to
// Read (strip mode / set mode=read / clear deh-story-mode) in at
// least one bootstrap surface; no surface may read the old
// preference back into a Story UI (section 7 token scan above).
const legacySurfaces = [shellHtml, gen, articlePageSrc];
if (!legacySurfaces.some((t) => /delete\(\s*['"]mode['"]\s*\)|set\(\s*['"]mode['"]\s*,\s*['"]read['"]\s*\)|removeItem\(\s*['"]deh-story-mode['"]\s*\)/.test(t)))
  fail('legacy ?mode=story / deh-story-mode must be normalised to Read or cleared in a bootstrap');
ok('Read+Diagram: static shell, no panel/scrolly, legacy deeplink normalised');

// 8. Living Diagram wiring: lazy-only engine, kill switch, no-JS
// dead chrome, pan-y (never the mock's touch-action:none trap),
// Esc closes the diagram, Read closes the diagram, not persisted,
// &diagram=1 deeplink, SHELL mirror of the hidden host.
const livingSrc = read(join(root, 'src/motion/livingDiagram.js'));
const livingCss = read(join(root, 'src/motion/livingDiagram.css'));
if (!livingSrc.includes("import './livingDiagram.css'"))
  fail('livingDiagram.css must be imported with the lazy engine');
const diagramImporters = [articlePageSrc, extractorSrc,
  ...walk(join(root, 'src')).map((f) => read(f))];
if (!diagramImporters.some((t) => /import\(\s*['"][^'"]*livingDiagram['"]\s*\)/.test(t)))
  fail('diagram engine must be dynamic-imported on opt-in/deeplink');
for (const f of walk(join(root, 'src'))) {
  const rel = f.replace(root + '/', '');
  if (rel === 'src/motion/livingDiagram.js') continue;
  const src = read(f);
  if (src.split('\n').some((line) => line.trimStart().startsWith('import ')
    && line.includes('livingDiagram') && !line.includes('livingDiagram.css')))
    fail(`${rel} must NOT statically import livingDiagram (lazy bucket)`);
}
if (!viteSrc.includes("includes('livingDiagram')"))
  fail('vite modulePreload must exclude the livingDiagram chunk');
if (!/LIVING_DIAGRAM_ENABLED|DIAGRAM_ENABLED/.test(extractorSrc + livingSrc))
  fail('diagram kill switch missing (extractor or engine)');
if (!livingCss.includes('touch-action:pan-y') || livingCss.includes('touch-action:none'))
  fail('diagram pan surface must be touch-action:pan-y, never none (scroll trap)');
if (!livingSrc.includes("addEventListener('keydown', onEsc, true)") || !livingSrc.includes('stopPropagation'))
  fail('diagram Esc must be capture-phase + stopPropagation');
if (/localStorage|sessionStorage/.test(livingSrc))
  fail('living diagram must not persist (no storage)');
if (!livingSrc.includes('diagram=1') && !/params\.get\('diagram'\) === '1'/.test(articlePageSrc + extractorSrc + livingSrc))
  fail('&diagram=1 deeplink handling missing');
if (/mode=story/.test(livingSrc))
  fail('diagram share links must never generate mode=story');
if (!gen.includes('.living-diagram-host{display:none}'))
  fail('SHELL_UX_CSS must mirror the hidden diagram host');
// Read closes the diagram: the Read button handler (wherever it now
// lives) must reach a diagram-close path. Static proof is a Read
// handler referencing diagram close/host in the same module.
const readCloseSurfaces = [articlePageSrc, extractorSrc, livingSrc,
  ...walk(join(root, 'src/motion')).map((f) => read(f))];
if (!readCloseSurfaces.some((t) => /data-auto-mode/.test(t)
  && /(closeDiagram|diagram.*close|host\.hidden\s*=\s*true|classList\.remove\('is-open'\))/.test(t)))
  fail('Read button must close the diagram (no Read handler reaches a diagram-close path)');
ok('Living Diagram: lazy engine+CSS, kill switch, pan-y, Esc/Read close, deeplink');

// Zoom overlay salvage (inline-stage + diagram card zoom survive
// Story removal): clones live outside .article-content, so zoom /
// diagram CSS must carry its own dark code panel; Close/Wrap in a
// top header; scroll, never clip. Companion-only clip/Expand
// checks are deleted with the companion.
{
  const indexCss = read(join(root, 'src/index.css'));
  const zoomCssFiles = ['src/auto-story.css', 'src/magazine.css', 'src/index.css',
    'src/motion/livingDiagram.css']
    .filter((rel) => existsSync(join(root, rel)))
    .map((rel) => read(join(root, rel))).join('\n');
  const need = (label, cond) => { if (!cond) fail(`zoom UX: ${label}`); };
  // Diagram card artifact keeps the dark AA code panel.
  need('living diagram card dark code panel',
    livingCss.includes('.ld-card-artifact pre{')
    && livingCss.includes('background:#181715;color:#ece6db'));
  need('living diagram card code scrolls, compact 1.5 lines',
    /overflow:auto!important/.test(livingCss) && livingCss.includes('line-height:1.5')
    && livingCss.includes('.article-code-line{display:flex'));
  need('living diagram card blank-row kill (code white-space:normal)',
    livingCss.includes('.article-code-pre code') && livingCss.includes('white-space:normal'));
  need('living diagram card narrow gutter',
    /\.article-code-gutter\{[^}]*flex:0 0 2\.[24]rem/.test(livingCss));
  const lum = (h) => {
    const rgb = [0, 2, 4].map((i) => parseInt(h.slice(1 + i, 3 + i), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };
  const bg = lum('#181715');
  for (const tok of ['tok-kw', 'tok-var', 'tok-comment', 'tok-num', 'tok-key', 'tok-str', 'tok-flag']) {
    const m = livingCss.match(new RegExp(`\\.${tok}\\{color:(#[0-9a-f]{6})`, 'i'));
    need(`living diagram card .${tok} present + AA on #181715`,
      Boolean(m) && (lum(m[1]) + 0.05) / (bg + 0.05) >= 4.5);
  }
  // Inline-stage zoom: a Zoom control in Read opens an overlay card
  // with top Close/Wrap (44px), Wrap toggle, backdrop/Esc close.
  const zoomSurfaces = [articlePageSrc, extractorSrc, livingSrc,
    ...walk(join(root, 'src/motion')).map((f) => read(f)),
    ...walk(join(root, 'src/components')).map((f) => read(f))].join('\n');
  need('inline stage Zoom control present', /data-inline-zoom|inline-zoom/.test(extractorSrc + zoomSurfaces));
  need('zoom overlay Wrap toggle wired', /is-wrap/.test(zoomSurfaces)
    && /\.is-wrap[^{]*\{[^}]*pre-wrap/.test(zoomCssFiles));
  need('zoom overlay Esc + backdrop close kept',
    /Escape/.test(zoomSurfaces) && /(target ===|backdrop)/.test(zoomSurfaces));
  need('zoom card max-height + body scroll',
    zoomCssFiles.includes('max-height:calc(100svh - 24px)'));
  need('terminal output wraps', termCss.includes('.deh-term-line') && termCss.includes('white-space: pre-wrap')
    && !termCss.includes('.deh-term-line{width:max-content'));
  need('index code rules unscoped for clones + mobile scroll not wrap',
    indexCss.includes('.article-code .article-code-pre code,')
    && indexCss.includes('pre:not(.article-code-pre) { white-space: pre-wrap !important'));
  ok('Zoom overlays: dark AA code, compact gutter/lines, scroll+Wrap, Esc/backdrop close');
}

console.log(`\nMotion system: ${failures} failure(s)`);
if (failures) process.exit(1);
console.log('✅ Motion system guardrails passed');
