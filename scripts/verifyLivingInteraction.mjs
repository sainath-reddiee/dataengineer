#!/usr/bin/env node
// scripts/verifyLivingInteraction.mjs — Living Diagram interaction proof.
// Regular + flagship x mobile390 + desktop1440 against local dist/:
// Read unchanged + no engine chunk before opt-in, Diagram tap opens
// in-flow atlas (3-8 verbatim nodes, >=11px effective type, pan-y),
// node tap card, horizontal pan, zoom/reset, mini-map select, replay
// play/stop, vertical scroll passes through, Esc closes diagram
// before Story, &diagram=1 deeplink lands selected, no overflow.
// NOT in build:verify (headless browser). Run after a rebuild:
//   npm run build && node scripts/verifyLivingInteraction.mjs
// Env: LD_DIST LD_SHOTS LD_BASE_URL LD_REGULAR_PATH LD_FLAGSHIP_PATH
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = process.env.LD_DIST || path.join(root, 'dist');
const SHOTS = process.env.LD_SHOTS || path.resolve(root, '..', 'deh-living-diagram-screenshots');
const REGULAR = process.env.LD_REGULAR_PATH
  || '/articles/sqlite-import-checkpoint-duplicate-rows-unique-key-transaction/';
const FLAGSHIP = process.env.LD_FLAGSHIP_PATH
  || '/articles/grain-and-join-fanout-sql-duplicate-rows-metrics/';
const VIEWPORTS = [
  { name: 'mobile390', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: 'desktop1440', width: 1440, height: 900, isMobile: false, hasTouch: false },
];
let puppeteer;
try { puppeteer = (await import('puppeteer')).default; } catch (err) {
  console.error(`❌ puppeteer not importable (${err.message})`); process.exit(2);
}
if (!process.env.LD_BASE_URL) {
  for (const p of [REGULAR, FLAGSHIP]) {
    if (!fs.existsSync(path.join(DIST, p, 'index.html'))) {
      console.error(`❌ missing dist ${p} — rebuild first`); process.exit(2);
    }
  }
}
fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain', '.wasm': 'application/wasm' };
function serveDist() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      try {
        const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        let file = path.join(DIST, urlPath);
        if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
        if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
        if (!fs.existsSync(file) && !path.extname(urlPath)) {
          const nested = path.join(DIST, urlPath, 'index.html');
          file = fs.existsSync(nested) ? nested : path.join(DIST, 'index.html');
        }
        if (!fs.existsSync(file)) { res.writeHead(404); return res.end('not found'); }
        res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
        return fs.createReadStream(file).pipe(res);
      } catch { res.writeHead(500); return res.end(); }
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` }));
  });
}
let passed = 0; let failed = 0; const failures = [];
function check(scope, label, ok, detail = '') {
  console.log(`${ok ? '✅' : '❌'} [${scope}] ${label}${detail ? ` — ${detail}` : ''}`);
  if (ok) passed += 1; else { failed += 1; failures.push(`[${scope}] ${label} ${detail}`); }
  return ok;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(page, fn, arg, timeout = 20000) {
  try { await page.waitForFunction(fn, { timeout, polling: 100 }, arg); return true; } catch { return false; }
}
async function shot(page, scope, stage) {
  const file = path.join(SHOTS, `${scope}-${stage}.png`);
  try { await page.screenshot({ path: file }); console.log(`📸 ${file}`); } catch { /* gone */ }
}
async function setupPage(page, vp, base, requests) {
  await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: 1 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    requests.push(url);
    if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) req.continue();
    else req.abort().catch(() => {});
  });
  try { await page.browserContext().overridePermissions(base, ['clipboard-read', 'clipboard-write']); } catch { /* status fallback */ }
}
async function tapEl(page, vp, handle) {
  await handle.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const centre = r.top + r.height / 2;
    // Centre the target: below-fold/cookie-banner tap points missed
    // node/mini-map taps even though controls were reachable.
    if (centre < 140 || centre > innerHeight - 180) {
      window.scrollBy({ top: centre - innerHeight * 0.4, behavior: 'instant' });
    }
  });
  await sleep(250);
  if (vp.isMobile) await handle.tap(); else await handle.click();
}
const state = (page) => page.evaluate(() => {
  const host = document.querySelector('[data-living-diagram-host]');
  const world = document.querySelector('[data-ld-world]');
  const viewport = document.querySelector('[data-ld-viewport]');
  const sel = document.querySelector('.ld-node.is-selected');
  const title = document.querySelector('.ld-node-title');
  const scale = Number(document.querySelector('.ld')?.dataset.ldScale || 0);
  return {
    hostOpen: !!host && !host.hidden && host.classList.contains('is-open'),
    nodes: document.querySelectorAll('.ld-node').length,
    dots: [...document.querySelectorAll('.ld-dot')].map((d) => Math.min(d.getBoundingClientRect().width, d.getBoundingClientRect().height)),
    controls: [...document.querySelectorAll('.ld-bar button')].map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)),
    transform: world?.style.transform || '',
    scale,
    effectiveTitle: title ? parseFloat(getComputedStyle(title).fontSize) * scale : 0,
    touchAction: viewport ? getComputedStyle(viewport).touchAction : null,
    selectedLabel: sel?.getAttribute('aria-label') || '',
    cardKicker: document.querySelector('.ld-card-kicker')?.textContent || '',
    cardTitle: document.querySelector('.ld-card-title')?.textContent || '',
    replayLabel: document.querySelector('[data-ld-replay]')?.textContent.trim() || '',
    storyOpen: document.body.classList.contains('deh-story-mode')
      || !!document.querySelector('.deh-scrolly.ds-anim'),
    scrollY: window.scrollY,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    url: window.location.href,
    bootStory: document.documentElement.classList.contains('deh-boot-story'),
    bootDiagram: document.documentElement.classList.contains('deh-boot-diagram'),
    dotWH: [...document.querySelectorAll('.ld-dot')].map((d) => {
      const r = d.getBoundingClientRect(); return [r.width, r.height];
    }),
    geom: (() => {
      const rect = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right,
          width: r.width, height: r.height };
      };
      const overlaps = (a, b) => !!a && !!b && a.left < b.right && b.left < a.right
        && a.top < b.bottom && b.top < a.bottom;
      const hostR = rect(host);
      const vpR = rect(viewport);
      const barR = rect(document.querySelector('.ld-bar'));
      const selR = rect(sel);
      const companionR = rect(document.querySelector('.auto-story.is-story-open')
        || document.querySelector('.deh-scrolly.ds-anim .ds-stagewrap'));
      const dotsR = rect(document.querySelector('.deh-scrolly.ds-anim .ds-dots'));
      const hideR = rect(document.querySelector('.auto-story-collapse')
        || [...document.querySelectorAll('.ds-tools .ds-toggle')]
          .find((b) => /^(Hide|Show)$/.test(b.textContent.trim())));
      const modeBtns = [...document.querySelectorAll('[data-auto-mode], .ds-mode button')]
        .map(rect).filter(Boolean);
      return {
        host: hostR, viewport: vpR, bar: barR, sel: selR,
        selCentreDelta: selR && vpR
          ? Math.abs((selR.left + selR.right) / 2 - (vpR.left + vpR.right) / 2) : 9999,
        selInside: !!selR && !!vpR && selR.left >= vpR.left - 1 && selR.right <= vpR.right + 1
          && selR.top >= vpR.top - 1 && selR.bottom <= vpR.bottom + 1,
        companionOverlapsDiagram: overlaps(companionR, barR) || overlaps(companionR, vpR)
          || overlaps(dotsR, barR) || overlaps(dotsR, vpR),
        modeOverlapsHide: modeBtns.some((r) => overlaps(r, hideR)),
        hideWH: hideR ? [hideR.width, hideR.height] : null,
      };
    })(),
  };
});
async function swipe(page, x1, y1, x2, y2) {
  const client = await page.createCDPSession();
  const pts = (x, y) => [{ x, y, id: 1 }];
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(x1, y1) });
  for (let i = 1; i <= 8; i += 1) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: pts(x1 + ((x2 - x1) * i) / 8, y1 + ((y2 - y1) * i) / 8),
    });
    await sleep(30);
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await client.detach().catch(() => {});
}

async function runSurface(browser, base, vp, surface, route) {
  const scope = `${surface}-${vp.name}`;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const requests = [];
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  try {
    await setupPage(page, vp, base, requests);
    await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const toggleSel = surface === 'regular'
      ? '[data-auto-mode-bar] [data-living-diagram-toggle]'
      : '.ds-mode [data-living-diagram-toggle]';
    const toggleReady = await waitFor(page, (sel) => !!document.querySelector(sel), toggleSel);
    check(scope, 'Diagram button present beside Read/Story', toggleReady);
    await sleep(1200); // panel/scrolly enhance; diagram must stay unloaded
    let s = await state(page);
    check(scope, 'Read unchanged: diagram closed, no nodes', !s.hostOpen && s.nodes === 0);
    check(scope, 'no livingDiagram chunk before opt-in',
      !requests.some((u) => u.includes('livingDiagram')),
      requests.filter((u) => u.includes('livingDiagram')).join(','));
    const toggle = await page.$(toggleSel);
    await tapEl(page, vp, toggle);
    const opened = await waitFor(page, () => document.querySelectorAll('.ld-node').length >= 3
      && !document.querySelector('[data-living-diagram-host]')?.hidden);
    s = await state(page);
    check(scope, 'tap Diagram opens atlas, 3-8 nodes', opened && s.nodes >= 3 && s.nodes <= 8, `nodes=${s.nodes}`);
    check(scope, 'engine chunk loaded on opt-in', requests.some((u) => u.includes('livingDiagram')));
    check(scope, 'effective node type >= 11px', s.effectiveTitle >= 11, `${s.effectiveTitle.toFixed(1)}px scale=${s.scale}`);
    check(scope, 'pan surface touch-action pan-y (no scroll trap)', s.touchAction === 'pan-y', s.touchAction);
    check(scope, 'mini-map dots >= 24px tap targets', s.dots.length === s.nodes && Math.min(...s.dots) >= 24, `min=${Math.min(...s.dots)}`);
    check(scope, 'bar controls >= 44px', Math.min(...s.controls) >= 44, `min=${Math.min(...s.controls)}`);
    check(scope, 'mini-map dots square circles (no ovals)',
      s.dotWH.every(([w, h]) => Math.abs(w - h) <= 1 && w >= 40),
      JSON.stringify(s.dotWH));
    check(scope, 'URL syncs diagram=1 on open', s.url.includes('diagram=1'), s.url);
    await shot(page, scope, 'diagram-open');
    // Node tap -> chapter card.
    const node2 = (await page.$$('.ld-node'))[1];
    const node2Title = await node2.evaluate((el) => el.querySelector('.ld-node-title').textContent);
    await tapEl(page, vp, node2);
    await sleep(300);
    s = await state(page);
    check(scope, 'tap node 2 opens its chapter card', s.cardTitle === node2Title, s.cardKicker);
    await sleep(700); // camera animation settles
    s = await state(page);
    check(scope, 'selected node centred + fully inside canvas',
      s.geom.selInside && s.geom.selCentreDelta <= 12,
      `delta=${Math.round(s.geom.selCentreDelta)} inside=${s.geom.selInside}`);
    await shot(page, scope, 'node-card');
    // Horizontal pan.
    const vpBox = await (await page.$('[data-ld-viewport]')).boundingBox();
    const beforePan = s.transform;
    if (vp.isMobile) {
      await swipe(page, vpBox.x + vpBox.width * 0.75, vpBox.y + 120, vpBox.x + vpBox.width * 0.3, vpBox.y + 124);
    } else {
      await page.mouse.move(vpBox.x + vpBox.width * 0.7, vpBox.y + 120);
      await page.mouse.down();
      await page.mouse.move(vpBox.x + vpBox.width * 0.35, vpBox.y + 120, { steps: 10 });
      await page.mouse.up();
    }
    await sleep(300);
    s = await state(page);
    check(scope, 'horizontal drag pans camera', s.transform !== beforePan, `${beforePan} -> ${s.transform}`);
    // Zoom + reset.
    const scaleBefore = s.scale;
    await tapEl(page, vp, await page.$('[data-ld-zoom-in]'));
    await sleep(200);
    s = await state(page);
    check(scope, 'zoom + increases scale', s.scale > scaleBefore, `${scaleBefore} -> ${s.scale}`);
    await sleep(700);
    s = await state(page);
    check(scope, 'zoom centres selected node', s.geom.selInside && s.geom.selCentreDelta <= 12,
      `delta=${Math.round(s.geom.selCentreDelta)} inside=${s.geom.selInside}`);
    await tapEl(page, vp, await page.$('[data-ld-reset]'));
    await sleep(200);
    // Mini-map select chapter 3.
    await tapEl(page, vp, (await page.$$('.ld-dot'))[2]);
    await sleep(400);
    s = await state(page);
    check(scope, 'mini-map dot selects chapter 3', s.selectedLabel.startsWith('Chapter 3:'), s.selectedLabel);
    check(scope, 'mini-map select centres node + URL chapter sync',
      s.geom.selInside && s.geom.selCentreDelta <= 12 && s.url.includes('chapter=3'),
      `delta=${Math.round(s.geom.selCentreDelta)} url=${s.url}`);
    // Replay from chapter 1: advances, stop resets label.
    await tapEl(page, vp, (await page.$$('.ld-dot'))[0]);
    await sleep(300);
    await tapEl(page, vp, await page.$('[data-ld-replay]'));
    const advanced = await waitFor(page, () => !document.querySelector('.ld-node.is-selected')
      ?.getAttribute('aria-label')?.startsWith('Chapter 1:'), null, 5000);
    s = await state(page);
    check(scope, 'replay advances with camera follow', advanced, s.selectedLabel);
    if (s.replayLabel.includes('Stop')) await tapEl(page, vp, await page.$('[data-ld-replay]'));
    await sleep(200);
    s = await state(page);
    check(scope, 'replay stop resets label', s.replayLabel.includes('Replay'), s.replayLabel);
    // Vertical scroll passes through the diagram.
    await page.evaluate(() => document.querySelector('[data-ld-viewport]')
      .scrollIntoView({ block: 'center', behavior: 'instant' }));
    await sleep(300);
    const box2 = await (await page.$('[data-ld-viewport]')).boundingBox();
    const yBefore = (await state(page)).scrollY;
    if (vp.isMobile) {
      await swipe(page, box2.x + box2.width / 2, box2.y + box2.height * 0.75,
        box2.x + box2.width / 2, box2.y + box2.height * 0.25);
    } else {
      await page.mouse.move(box2.x + box2.width / 2, box2.y + box2.height / 2);
      await page.mouse.wheel({ deltaY: 600 });
    }
    await sleep(500);
    s = await state(page);
    check(scope, 'vertical scroll passes through diagram', s.scrollY > yBefore + 40, `${yBefore} -> ${s.scrollY}`);
    // Esc closes diagram before Story exit.
    const storySel = surface === 'regular' ? '[data-auto-mode="story"]' : '.ds-mode button:nth-child(2)';
    const storyBtn = await page.$(storySel);
    if (storyBtn) await tapEl(page, vp, storyBtn);
    await sleep(600);
    s = await state(page);
    check(scope, 'Story + diagram both open (orthogonal)', s.storyOpen && s.hostOpen,
      `story=${s.storyOpen} diagram=${s.hostOpen}`);
    check(scope, 'URL syncs mode=story', s.url.includes('mode=story'), s.url);
    await page.evaluate(() => document.querySelector('[data-living-diagram-host]')
      ?.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await sleep(400);
    s = await state(page);
    check(scope, 'companion/dots never overlap diagram toolbar/canvas',
      !s.geom.companionOverlapsDiagram, JSON.stringify(s.geom.companionOverlapsDiagram));
    check(scope, 'mode buttons never overlap Hide', !s.geom.modeOverlapsHide);
    await shot(page, scope, 'story-diagram-stacking');
    await page.keyboard.press('Escape');
    await sleep(300);
    s = await state(page);
    check(scope, 'Esc closes diagram first, Story stays', !s.hostOpen && s.storyOpen);
    check(scope, 'URL removes diagram on close', !s.url.includes('diagram='), s.url);
    await page.keyboard.press('Escape');
    await sleep(300);
    s = await state(page);
    check(scope, 'second Esc exits Story', !s.storyOpen);
    check(scope, 'URL syncs mode=read on exit', s.url.includes('mode=read'), s.url);
    check(scope, 'no horizontal overflow', s.overflow <= 1, `overflow=${s.overflow}`);
    // Deeplink: diagram + chapter 2 in Story.
    await page.goto(`${base}${route}?mode=story&chapter=2&diagram=1#chapter-2`,
      { waitUntil: 'domcontentloaded', timeout: 60000 });
    const deep = await waitFor(page, () => document.querySelectorAll('.ld-node').length >= 3
      && document.querySelector('.ld-node.is-selected')?.getAttribute('aria-label')?.startsWith('Chapter 2:'));
    s = await state(page);
    check(scope, 'deeplink &diagram=1 opens selected chapter 2', deep && s.hostOpen, s.selectedLabel);
    await sleep(900); // land retries settle; NO manual scroll here
    s = await state(page);
    check(scope, 'deeplink lands diagram in view (not heading)',
      s.geom.host && s.geom.host.top >= -4 && s.geom.host.top < 844
      && s.geom.bar && s.geom.bar.top >= 0 && s.geom.bar.bottom <= 900,
      `hostTop=${Math.round(s.geom.host?.top ?? -999)} barTop=${Math.round(s.geom.bar?.top ?? -999)}`);
    check(scope, 'boot state Story+Diagram (no Read flash)', s.bootStory && s.bootDiagram);
    check(scope, 'deeplink selected node centred + inside',
      s.geom.selInside && s.geom.selCentreDelta <= 12,
      `delta=${Math.round(s.geom.selCentreDelta)} inside=${s.geom.selInside}`);
    await shot(page, scope, 'deeplink');
    // Close in Read + reload must not resurrect Story/Diagram.
    await page.keyboard.press('Escape');
    await sleep(300);
    await page.keyboard.press('Escape');
    await sleep(300);
    s = await state(page);
    check(scope, 'close syncs URL mode=read, no diagram', s.url.includes('mode=read') && !s.url.includes('diagram='), s.url);
    await page.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(1500);
    s = await state(page);
    check(scope, 'reload after close stays Read, diagram closed', !s.storyOpen && !s.hostOpen);
    check(scope, 'no page errors', pageErrors.length === 0, pageErrors.join(' | ').slice(0, 300));
  } catch (err) {
    check(scope, 'run completed', false, String(err).slice(0, 300));
    await shot(page, scope, 'failure');
  } finally {
    await context.close().catch(() => {});
  }
}

const { server, base } = process.env.LD_BASE_URL
  ? { server: null, base: process.env.LD_BASE_URL.replace(/\/$/, '') }
  : await serveDist();
console.log(`verifyLivingInteraction: serving ${DIST} at ${base}`);
console.log(`screenshots -> ${SHOTS}`);
let browser;
try {
  browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
} catch (err) {
  console.error(`❌ puppeteer launch failed (${err.message})`);
  server?.close(); process.exit(2);
}
try {
  for (const vp of VIEWPORTS) {
    await runSurface(browser, base, vp, 'regular', REGULAR);
    await runSurface(browser, base, vp, 'flagship', FLAGSHIP);
  }
} finally {
  await browser.close().catch(() => {});
  server?.close();
}
console.log(`\nverifyLivingInteraction: ${passed} passed, ${failed} failed`);
if (failures.length) { console.log('Failures:'); failures.forEach((f) => console.log(`  ❌ ${f}`)); }
process.exit(failed ? 1 : 0);
