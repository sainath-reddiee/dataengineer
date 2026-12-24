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
// 1. Per-route budgets (bytes of src/motion/*.js a route loads).
// Every module must classify into a bucket; unclassified = fail, so a
// new motion file forces an explicit route/budget decision here.
// ambient is core: main.jsx initAmbient() runs globally and eclipse /
// magnetic / skeleton serve every route. Route = buckets it loads:
// practice uses core feedback only; flagship is an
// article-class longform plus scrolly. Caps are ceilings, not targets.
const BUCKETS = { core: ['haptics', 'ambient', 'feedback'], home: ['heroMotion', 'terminal'],
  article: ['queryMotion'], flagship: ['scrolly'] };
const ROUTES = { other: [['core'], 5000], tools: [['core'], 6000],
  practice: [['core'], 8000], home: [['core', 'home'], 18000],
  article: [['core', 'article'], 17000],
  flagship: [['core', 'article', 'flagship'], 21000] };
const norm = (n) => n.replace(/\.js$/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const bucketOf = {};
for (const [b, names] of Object.entries(BUCKETS))
  for (const n of names) bucketOf[norm(n)] = b;
const motionJs = readdirSync(join(root, 'src/motion'))
  .filter((n) => n.endsWith('.js')).map((n) => join(root, 'src/motion', n));
const bucketBytes = Object.fromEntries(Object.keys(BUCKETS).map((b) => [b, 0]));
for (const f of motionJs) {
  const n = statSync(f).size, name = f.split('/').pop(), b = bucketOf[norm(name)];
  console.log(`   ${n}B  ${f.replace(root + '/', '')}  [${b || 'UNCLASSIFIED'}]`);
  if (!b) fail(`${name}: unclassified motion module — add it to BUCKETS in verifyMotionSystem.js with a route budget`);
  else bucketBytes[b] += n;
}
for (const [route, [buckets, cap]] of Object.entries(ROUTES)) {
  const total = buckets.reduce((a, b) => a + bucketBytes[b], 0);
  if (total > cap) fail(`Motion JS route '${route}' ${total}B > ${cap}B (${buckets.join('+')})`);
  else ok(`Motion JS route '${route}': ${total}B / ${cap}B (${buckets.join('+')})`);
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
