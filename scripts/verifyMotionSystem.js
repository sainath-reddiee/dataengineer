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
// counts (all stories are listed). Caps are ceilings, not targets:
// ~10% headroom over actuals on 25 Dec 2026 (core-only 4472B,
// home 26055B, article 18742B, flagship 35716B).
const BUCKETS = {
  core: ['src/motion/haptics.js', 'src/motion/ambient.js', 'src/motion/feedback.js'],
  home: ['src/motion/heroMotion.js', 'src/components/TerminalIde.jsx'],
  article: ['src/motion/queryMotion.js', 'src/data/scrolly/index.js'],
  flagship: ['src/components/scrolly/ScrollyStory.jsx', 'src/data/scrolly/index.js'],
};
const ROUTES = { other: [['core'], 5000], tools: [['core'], 5000],
  practice: [['core'], 5000], home: [['core', 'home'], 29000],
  article: [['core', 'article'], 20500],
  flagship: [['core', 'article', 'flagship'], 39500] };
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
const cssFiles = ['src/motion.css', 'src/query-motion.css', 'src/ambient.css'];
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
if (Number((gen.match(/PSEO_TEMPLATE_VERSION = (\d+)/) || [])[1]) < 33)
  fail('PSEO_TEMPLATE_VERSION must be >= 33 (strip + toggle UI removal)');
if ((gen.match(/\$\{THEME_TOGGLE_HTML\}/g) || []).length !== 3)
  fail('THEME_TOGGLE_HTML must stay x3 in SSG templates');
ok('No haptics/reduce-motion settings UI; template version current');
console.log(`\nMotion system: ${failures} failure(s)`);
if (failures) process.exit(1);
console.log('✅ Motion system guardrails passed');
