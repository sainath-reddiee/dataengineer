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
import { answerWpRequest } from './lib/wpSeedMock.mjs';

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
      // SPA dist (vite chunks built, prerender unavailable e.g. libXtst):
      // static server falls back to dist/index.html and the router renders
      // the article client-side. Only fatal when even the shell is absent.
      if (!fs.existsSync(path.join(DIST, 'index.html'))) {
        console.error(`❌ missing dist ${p} and no SPA shell — rebuild first`); process.exit(2);
      }
      console.log(`⚠️  no prerendered ${p} — testing SPA fallback shell`);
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
async function setupPage(page, vp, base, requests, theme = 'light', blockRe = null) {
  await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: 1 });
  await page.emulateMediaFeatures([
    { name: 'prefers-reduced-motion', value: 'no-preference' },
    { name: 'prefers-color-scheme', value: theme },
  ]);
  await page.evaluateOnNewDocument((t) => {
    try { localStorage.setItem('deh-theme', t); } catch { /* ignore */ }
  }, theme);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    requests.push(url);
    if (blockRe && blockRe.test(url)) { req.abort().catch(() => {}); return; }
    if (answerWpRequest(req)) return; // offline seed article payload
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
      window.scrollTo({ top: window.scrollY + centre - innerHeight * 0.4, behavior: 'instant' });
    }
  });
  await sleep(250);
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const covered = await handle.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return Boolean(hit && !el.contains(hit) && hit !== el);
    }).catch(() => false);
    if (!covered) break;
    // Sticky panel covers from above: scroll up so target drops
    // below it; after 6 tries scroll down (bottom banners).
    const dy = attempt < 6 ? -160 : 160;
    await page.evaluate((d) => window.scrollTo({ top: window.scrollY + d, behavior: 'instant' }), dy);
    await sleep(250);
  }
  // Coordinate tap/click: handle.tap()/click() scrolls the target
  // back under the sticky panel we just cleared it from.
  const centre = await handle.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2,
      inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth };
  }).catch(() => null);
  if (centre?.inView) {
    if (vp.isMobile) await page.touchscreen.tap(centre.x, centre.y);
    else await page.mouse.click(centre.x, centre.y);
  } else if (vp.isMobile) await handle.tap(); else await handle.click();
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
    dark: document.documentElement.classList.contains('dark'),
    diagramChapter: (() => {
      const m = sel?.getAttribute('aria-label')?.match(/^Chapter (\d+):/);
      return m ? Number(m[1]) : null;
    })(),
    companionChapter: (() => {
      const panel = document.querySelector('[data-auto-story]');
      if (panel) return Number(panel.dataset.autoStoryCurrent || 0) || null;
      const layer = document.querySelector('.ds-stagewrap .ds-stage-layer.ds-active');
      return layer ? Number(layer.dataset.dsIndex) + 1 : null;
    })(),
    urlChapter: (() => {
      const q = new URLSearchParams(location.search).get('chapter');
      return q == null ? null : Number(q);
    })(),
    togglePressed: document.querySelector('[data-living-diagram-toggle]')
      ?.getAttribute('aria-pressed'),
    toggles: [...document.querySelectorAll('[data-living-diagram-toggle]')].map((b) => ({
      pressed: b.getAttribute('aria-pressed'),
      isOn: b.classList.contains('is-on'),
      bg: getComputedStyle(b).backgroundColor,
      visible: b.getClientRects().length > 0,
    })),
    hostHidden: host ? host.hidden : null,
    hostIsOpen: !!host?.classList.contains('is-open'),
    bodyDiagramOpen: document.body.classList.contains('deh-diagram-open'),
    urlDiagram: new URLSearchParams(location.search).get('diagram'),
    wanted: !!window.__dehDiagramWanted,
    toggleBg: (() => {
      const b = document.querySelector('[data-living-diagram-toggle]');
      return b ? getComputedStyle(b).backgroundColor : null;
    })(),
    panelH: (() => {
      const panel = document.querySelector('[data-auto-story].is-story-open')
        || document.querySelector('.ds-stagewrap');
      return panel ? Math.round(panel.getBoundingClientRect().height) : 0;
    })(),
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
const RUST_FILL = /rgb\(166, 61, \d+\)|rgb\(180, 68, 31\)|rgb\(226, 164, 135\)/;
async function checkTrio(page, scope, label, expected = null) {
  const s = await state(page);
  const trio = [s.companionChapter, s.diagramChapter, s.urlChapter];
  const ok = trio.every((v) => v != null && v === trio[0])
    && (expected == null || trio[0] === expected);
  check(scope, `companion==diagram==URL ${label}`, ok,
    `companion=${trio[0]} diagram=${trio[1]} url=${trio[2]}${expected ? ` expected=${expected}` : ''}`);
  return s;
}
async function findZoomButton(page) {
  const find = () => page.evaluateHandle(() => [...document.querySelectorAll('.ds-tools button, .ds-stage-tools button')]
    .find((b) => /Zoom/.test(b.textContent)) || null);
  let handle = await find();
  if (!(await handle.evaluate((el) => Boolean(el)))) {
    const tools = await page.evaluateHandle(() => [...document.querySelectorAll('button')]
      .find((b) => /^Tools/.test(b.textContent.trim())) || null);
    if (await tools.evaluate((el) => Boolean(el))) {
      await tools.asElement().click().catch(() => {});
      await sleep(500);
      handle = await find();
    }
  }
  return handle.asElement();
}
// Toggle parity: EVERY Diagram toggle (mode bar + tools row) agrees
// with host/boot/body/URL — is-on rust fill + aria-pressed=true when
// open, plain + false when closed. Owner defect: button not
// disabling/enabling like Read/Story.
async function checkToggleParity(page, scope, label, open) {
  const s = await state(page);
  const visible = s.toggles.filter((t) => t.visible);
  const ok = s.toggles.length >= 1 && visible.length >= 1
    && s.toggles.every((t) => t.pressed === String(open) && t.isOn === open)
    && visible.every((t) => RUST_FILL.test(t.bg) === open)
    && s.hostOpen === open && s.hostHidden === !open && s.hostIsOpen === open
    && s.bootDiagram === open && s.bodyDiagramOpen === open
    && (open ? s.urlDiagram === '1' : s.urlDiagram == null);
  check(scope, `toggle parity ${label} -> ${open ? 'ON filled' : 'OFF plain'}`, ok,
    `toggles=${JSON.stringify(s.toggles)} hostOpen=${s.hostOpen} hidden=${s.hostHidden} `
    + `boot=${s.bootDiagram} body=${s.bodyDiagramOpen} hostIsOpen=${s.hostIsOpen} urlDiagram=${s.urlDiagram} url=${s.url}`);
  return s;
}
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

async function runSurface(browser, base, vp, surface, route, theme = 'light') {
  const scope = `${surface}-${vp.name}-${theme}`;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const requests = [];
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  try {
    await setupPage(page, vp, base, requests, theme);
    await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const toggleSel = surface === 'regular'
      ? '[data-auto-mode-bar] [data-living-diagram-toggle]'
      : '.ds-mode [data-living-diagram-toggle]';
    const toggleReady = await waitFor(page, (sel) => !!document.querySelector(sel), toggleSel);
    check(scope, 'Diagram button present beside Read/Story', toggleReady);
    check(scope, `html.dark matches theme=${theme}`,
      (await state(page)).dark === (theme === 'dark'));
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
    // Companion syncs only in Story; in Read the URL+diagram pair is
    // authoritative (companion hidden). Trio asserted in runSync.
    s = await state(page);
    check(scope, 'node tap: diagram==URL chapter 2',
      s.diagramChapter === 2 && s.urlChapter === 2,
      `diagram=${s.diagramChapter} url=${s.urlChapter}`);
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
    s = await state(page);
    check(scope, 'replay: diagram==URL after advance/stop',
      s.diagramChapter != null && s.diagramChapter === s.urlChapter && s.diagramChapter >= 2,
      `diagram=${s.diagramChapter} url=${s.urlChapter}`);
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
      !s.geom.companionOverlapsDiagram, JSON.stringify(s.geom));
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


// Cold-load deeplink first-paint frames + full companion/diagram/URL
// sync trio + close paths + mode-switch place + invalid chapter.
async function runSync(browser, base, vp, surface, route, theme) {
  const scope = `sync-${surface}-${vp.name}-${theme}`;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const requests = [];
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  try {
    await setupPage(page, vp, base, requests, theme);
    // Frame recorder installed before any page script paints controls.
    await page.evaluateOnNewDocument(() => {
      window.__ldFrames = [];
      const record = () => {
        const bar = document.querySelector('[data-auto-mode-bar], .ds-mode');
        if (bar && window.__ldFrames.length < 900) {
          const btn = (sel) => bar.querySelector(sel);
          const read = btn('[data-auto-mode="read"]') || bar.querySelector('button');
          const story = btn('[data-auto-mode="story"]') || bar.querySelectorAll('button')[1];
          const diagram = btn('[data-living-diagram-toggle]');
          const panel = document.querySelector('[data-auto-story]')
            || document.querySelector('.ds-stagewrap');
          const host = document.querySelector('[data-living-diagram-host]');
          window.__ldFrames.push({
            readPressed: read?.getAttribute('aria-pressed'),
            storyPressed: story?.getAttribute('aria-pressed'),
            diagramPressed: diagram?.getAttribute('aria-pressed'),
            readBg: read ? getComputedStyle(read).backgroundColor : null,
            storyBg: story ? getComputedStyle(story).backgroundColor : null,
            diagramBg: diagram ? getComputedStyle(diagram).backgroundColor : null,
            panelH: panel && getComputedStyle(panel).display !== 'none'
              ? Math.round(panel.getBoundingClientRect().height) : 0,
            hostH: host ? Math.round(host.getBoundingClientRect().height) : 0,
            bootStory: document.documentElement.classList.contains('deh-boot-story'),
            bootDiagram: document.documentElement.classList.contains('deh-boot-diagram'),
          });
        }
        if (!window.__ldStopFrames) requestAnimationFrame(record);
      };
      requestAnimationFrame(record);
    });
    await page.goto(`${base}${route}?mode=story&chapter=2&diagram=1#chapter-2`,
      { waitUntil: 'domcontentloaded', timeout: 60000 });
    const landed = await waitFor(page, () => document.querySelectorAll('.ld-node').length >= 3
      && document.querySelector('.ld-node.is-selected')?.getAttribute('aria-label')?.startsWith('Chapter 2:'));
    await sleep(1200); // landing retries + sweep settle
    const frames = await page.evaluate(() => {
      window.__ldStopFrames = true;
      return window.__ldFrames || [];
    });
    check(scope, 'cold deeplink lands diagram chapter 2', landed);
    check(scope, 'first-paint frames captured', frames.length >= 3, `frames=${frames.length}`);
    const readFlash = frames.filter((f) => f.readPressed === 'true'
      && RUST_FILL.test(f.readBg || ''));
    check(scope, 'no Read flash (aria+filled) in any first-paint frame',
      readFlash.length === 0, `flashFrames=${readFlash.length}/${frames.length}`);
    const storyUnfilled = frames.filter((f) => f.storyBg && !RUST_FILL.test(f.storyBg)
      && f.storyPressed !== 'true');
    check(scope, 'Story filled/pressed from first control frame',
      frames.length > 0 && storyUnfilled.length === 0,
      `unfilled=${storyUnfilled.length}/${frames.length} first=${JSON.stringify(frames[0])}`);
    const panelHeights = [...new Set(frames.map((f) => f.panelH).filter((h) => h > 0))];
    check(scope, 'panel height stable first-paint -> settled (no jump)',
      panelHeights.length >= 1
        && Math.max(...panelHeights) - Math.min(...panelHeights) <= 2,
      `heights=${panelHeights.join(',')}`);
    if (surface === 'regular') {
      const expected = vp.width >= 1180 ? 600 : Math.min(375, Math.round(vp.height * 0.445));
      check(scope, 'desktop/mobile panel final height (not 375 desktop squeeze)',
        panelHeights.every((h) => Math.abs(h - expected) <= 2),
        `heights=${panelHeights.join(',')} expected~${expected}`);
    }
    await checkTrio(page, scope, 'after cold deeplink', 2);
    await shot(page, scope, 'deeplink');

    // Node tap -> 3, minimap -> 1, arrows -> 2 then 1.
    await tapEl(page, vp, (await page.$$('.ld-node'))[2]);
    await sleep(600);
    await checkTrio(page, scope, 'after node tap', 3);
    await tapEl(page, vp, (await page.$$('.ld-dot'))[0]);
    await sleep(600);
    await checkTrio(page, scope, 'after minimap select', 1);
    await page.evaluate(() => document.querySelector('[data-ld-viewport]')?.focus());
    await page.keyboard.press('ArrowRight');
    await sleep(600);
    await checkTrio(page, scope, 'after ArrowRight', 2);
    await page.keyboard.press('ArrowLeft');
    await sleep(600);
    await checkTrio(page, scope, 'after ArrowLeft', 1);
    // Replay advances trio together.
    await tapEl(page, vp, await page.$('[data-ld-replay]'));
    const replayed = await waitFor(page, () => {
      const sel = document.querySelector('.ld-node.is-selected')?.getAttribute('aria-label') || '';
      return !sel.startsWith('Chapter 1:');
    }, null, 6000);
    await sleep(300);
    let s = await checkTrio(page, scope, 'during replay');
    check(scope, 'replay advanced past chapter 1', replayed && s.diagramChapter >= 2,
      `diagram=${s.diagramChapter}`);
    if (s.replayLabel.includes('Stop')) await tapEl(page, vp, await page.$('[data-ld-replay]'));
    await sleep(400);
    await checkTrio(page, scope, 'after replay stop');

    // Companion prev/next/tick (regular) or dots+tools (flagship).
    if (surface === 'regular') {
      await page.evaluate(() => document.querySelector('[data-auto-story]')
        ?.scrollIntoView({ block: 'start', behavior: 'instant' }));
      await sleep(400);
      const cur = (await state(page)).companionChapter;
      await tapEl(page, vp, await page.$('[data-auto-story-next]'));
      await sleep(1200);
      await checkTrio(page, scope, 'after companion Next', Math.min(cur + 1, 99) === cur + 1 ? cur + 1 : cur);
      await tapEl(page, vp, await page.$('[data-auto-story-prev]'));
      await sleep(1200);
      await checkTrio(page, scope, 'after companion Prev', cur);
      await tapEl(page, vp, (await page.$$('[data-auto-story-tick]'))[3]);
      await sleep(1200);
      await checkTrio(page, scope, 'after companion tick 4', 4);
      // Scroll prose to chapter 2 heading: sweep drives trio.
      await page.evaluate(() => {
        const h = document.querySelector('[data-auto-story-heading="2"]');
        window.scrollTo({ top: h.getBoundingClientRect().top + window.scrollY - 80, behavior: 'instant' });
      });
      await sleep(1000);
      await checkTrio(page, scope, 'after companion scroll to ch2', 2);
    } else {
      await tapEl(page, vp, (await page.$$('.ds-dot'))[2]);
      await sleep(1200);
      await checkTrio(page, scope, 'after flagship dot 3', 3);
      await page.evaluate(() => {
        const ch = document.querySelector('.ds-chapter[data-ds-index="1"]');
        window.scrollTo({ top: ch.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.35, behavior: 'instant' });
      });
      await sleep(1000);
      await checkTrio(page, scope, 'after flagship scroll to ch2', 2);
    }

    // Mode switch at deep chapter keeps place (heading delta).
    const headingSel = surface === 'regular'
      ? '[data-auto-story-heading="2"]' : '.ds-chapter[data-ds-index="1"]';
    const readSel = surface === 'regular' ? '[data-auto-mode="read"]' : '.ds-mode button';
    // Bring the mode bar into view BEFORE measuring: tapEl's own
    // scroll-to-control is not a mode-switch layout shift.
    await page.evaluate((sel) => document.querySelector(sel)
      ?.scrollIntoView({ block: 'center', behavior: 'instant' }), readSel);
    await sleep(500);
    const topBefore = await page.evaluate((sel) => document.querySelector(sel)
      ?.getBoundingClientRect().top, headingSel);
    await tapEl(page, vp, await page.$(readSel));
    await sleep(800);
    const topAfter = await page.evaluate((sel) => document.querySelector(sel)
      ?.getBoundingClientRect().top, headingSel);
    s = await state(page);
    check(scope, 'mode switch to Read at deep chapter keeps heading place',
      topBefore != null && topAfter != null && Math.abs(topAfter - topBefore) <= 90,
      `headingTop ${Math.round(topBefore)} -> ${Math.round(topAfter)}`);
    check(scope, 'diagram+URL chapter survive Read switch',
      s.hostOpen && s.diagramChapter === 2 && s.urlChapter === 2,
      `diagram=${s.diagramChapter} url=${s.urlChapter} open=${s.hostOpen}`);
    const storySel = surface === 'regular' ? '[data-auto-mode="story"]' : '.ds-mode button:nth-child(2)';
    await tapEl(page, vp, await page.$(storySel));
    await sleep(800);
    await checkTrio(page, scope, 'after mode switch back to Story', 2);


    // Code/stage zoom modal: readable contrast, sane line-height,
    // nothing clipped by card/gutter (owner 17:19 screenshot).
    const zoomBtn = surface === 'regular'
      ? await page.$('[data-auto-story-zoom]')
      : await findZoomButton(page);
    check(scope, 'zoom button found', Boolean(zoomBtn));
    if (zoomBtn) {
      await tapEl(page, vp, zoomBtn);
      await sleep(700);
      const zoom = await page.evaluate(() => {
        const dlg = document.querySelector('.auto-story-zoom, .ds-overlay[aria-label="Stage zoom"]');
        const card = dlg?.querySelector('.auto-story-zoom-card, .ds-zoom-card') || dlg;
        if (!dlg || !card) return { open: false };
        const parse = (c) => {
          const m = String(c).match(/rgba?\(([^)]+)\)/);
          if (!m) return null;
          const [r, g, b, a = 1] = m[1].split(',').map(Number);
          return { r, g, b, a };
        };
        const effBg = (el) => {
          let node = el;
          while (node) {
            const bg = parse(getComputedStyle(node).backgroundColor);
            if (bg && bg.a > 0.85) return bg;
            node = node.parentElement;
          }
          return { r: 255, g: 255, b: 255, a: 1 };
        };
        const lum = ({ r, g, b }) => {
          const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
          return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
        };
        const ratio = (fg, bg) => {
          const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
          return (hi + 0.05) / (lo + 0.05);
        };
        const codeEls = [...card.querySelectorAll('pre, code, .article-code-line, td, p')]
          .filter((el) => el.textContent.trim().length > 2 && el.getClientRects().length);
        const samples = codeEls.slice(0, 40).map((el) => ({
          ratio: ratio(parse(getComputedStyle(el).color), effBg(el)),
          color: getComputedStyle(el).color,
          bg: getComputedStyle(el).backgroundColor,
          text: el.textContent.trim().slice(0, 30),
        })).filter((x) => Number.isFinite(x.ratio));
        const ratios = samples.map((x) => x.ratio).sort((a, b) => a - b);
        const pre = card.querySelector('pre, .article-code-pre');
        const lines = [...card.querySelectorAll('.article-code-line')];
        const cardR = card.getBoundingClientRect();
        const lineInfo = lines.slice(0, 12).map((el) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return {
            left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height),
            lhRatio: parseFloat(cs.lineHeight) / parseFloat(cs.fontSize),
          };
        });
        const cs = pre ? getComputedStyle(pre) : null;
        return {
          open: true,
          minRatio: ratios[0] || 0,
          medianRatio: ratios[Math.floor(ratios.length / 2)] || 0,
          worst: samples.sort((a, b) => a.ratio - b.ratio)[0] || null,
          samples: samples.length,
          preLhRatio: cs ? parseFloat(cs.lineHeight) / parseFloat(cs.fontSize) : null,
          preScrollW: pre?.scrollWidth, preClientW: pre?.clientWidth,
          cardScrollW: card.scrollWidth, cardClientW: card.clientWidth,
          preOverflowX: pre ? getComputedStyle(pre).overflowX : null,
          gutter: (() => { const g = card.querySelector('.article-code-gutter');
            if (!g) return null; const r = g.getBoundingClientRect();
            return { left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width) }; })(),
          cardLeft: Math.round(cardR.left), cardRight: Math.round(cardR.right),
          lines: lineInfo,
          textLen: card.innerText.trim().length,
        };
      });
      check(scope, 'zoom modal opens with stage content', zoom.open && zoom.textLen > 40,
        JSON.stringify(zoom).slice(0, 240));
      check(scope, 'zoom text contrast readable (median >= 4.5, min >= 3)',
        zoom.medianRatio >= 4.5 && zoom.minRatio >= 3,
        `median=${zoom.medianRatio?.toFixed(2)} min=${zoom.minRatio?.toFixed(2)} worst=${JSON.stringify(zoom.worst)}`);
      check(scope, 'zoom code line-height sane (<= 1.75x font)',
        (zoom.preLhRatio == null || zoom.preLhRatio <= 1.75)
          && zoom.lines.every((l) => !Number.isFinite(l.lhRatio) || l.lhRatio <= 1.75),
        `preLh=${zoom.preLhRatio} lines=${JSON.stringify(zoom.lines.slice(0, 3))}`);
      check(scope, 'zoom code not clipped (fits or scrolls, gutter visible in card)',
        zoom.cardScrollW <= zoom.cardClientW + 1
          && (zoom.preScrollW == null || zoom.preScrollW <= zoom.preClientW + 1
            || /auto|scroll/.test(zoom.preOverflowX || ''))
          && zoom.lines.every((l) => l.left >= zoom.cardLeft - 1)
          && (!zoom.gutter || (zoom.gutter.w >= 24
            && zoom.gutter.left >= zoom.cardLeft - 1 && zoom.gutter.right <= zoom.cardRight + 1)),
        `card ${zoom.cardScrollW}/${zoom.cardClientW} pre ${zoom.preScrollW}/${zoom.preClientW} overflowX=${zoom.preOverflowX} gutter=${JSON.stringify(zoom.gutter)} cardX=${zoom.cardLeft}-${zoom.cardRight}`);
      await shot(page, scope, 'zoom');
      await page.keyboard.press('Escape');
      await sleep(500);
      check(scope, 'Esc closes zoom, diagram+story stay',
        await page.evaluate(() => !document.querySelector('.auto-story-zoom, .ds-overlay[aria-label="Stage zoom"]'))
          && (await state(page)).hostOpen);
    }

    // Close paths: Close button, Esc, toggle — toggle unfilled after.
    const toggleSel = '[data-living-diagram-toggle]';
    await page.evaluate(() => document.querySelector('[data-living-diagram-host]')
      ?.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await sleep(400);
    await tapEl(page, vp, await page.$('[data-ld-close]'));
    await sleep(500);
    s = await state(page);
    check(scope, 'Diagram Close button closes + toggle unfilled/unpressed',
      !s.hostOpen && s.togglePressed === 'false' && !RUST_FILL.test(s.toggleBg || '')
        && !s.url.includes('diagram='),
      `pressed=${s.togglePressed} bg=${s.toggleBg} url=${s.url}`);
    await checkToggleParity(page, scope, 'after Close button', false);
    await tapEl(page, vp, await page.$(toggleSel));
    await waitFor(page, () => document.querySelectorAll('.ld-node').length >= 3);
    await sleep(500);
    await checkToggleParity(page, scope, 'reopen after Close button', true);
    await page.keyboard.press('Escape');
    await sleep(500);
    s = await state(page);
    check(scope, 'Esc closes diagram, Story stays, toggle unfilled',
      !s.hostOpen && s.storyOpen && s.togglePressed === 'false'
        && !RUST_FILL.test(s.toggleBg || ''),
      `pressed=${s.togglePressed} bg=${s.toggleBg}`);
    await checkToggleParity(page, scope, 'after Esc', false);
    await tapEl(page, vp, await page.$(toggleSel));
    await waitFor(page, () => document.querySelectorAll('.ld-node').length >= 3);
    await sleep(500);
    await checkToggleParity(page, scope, 'reopen after Esc', true);
    await tapEl(page, vp, await page.$(toggleSel));
    await sleep(500);
    s = await state(page);
    check(scope, 'toggle button closes diagram + unfilled',
      !s.hostOpen && s.togglePressed === 'false' && !RUST_FILL.test(s.toggleBg || ''),
      `pressed=${s.togglePressed} bg=${s.toggleBg}`);
    await checkToggleParity(page, scope, 'after toggle close', false);
    // Repeated Diagram tap toggles on/off like Read/Story (owner
    // screenshot): 5 sequential taps from closed, full parity +
    // companion trio every tap, then 5 rapid-fire clicks.
    for (let tap = 1; tap <= 5; tap += 1) {
      const wantOpen = tap % 2 === 1;
      await tapEl(page, vp, await page.$(toggleSel));
      await waitFor(page, (open) => {
        const host = document.querySelector('[data-living-diagram-host]');
        return !!host && host.hidden === !open
          && host.classList.contains('is-open') === open;
      }, wantOpen);
      await sleep(400);
      await checkToggleParity(page, scope, `tap ${tap}/5`, wantOpen);
      await checkTrio(page, scope, `after tap ${tap}/5`);
    }
    // Rapid-fire: 5 clicks with no settle between (async import /
    // queue must not drop or double a tap) — open -> closed.
    await page.evaluate((sel) => {
      const btn = document.querySelector(sel);
      for (let i = 0; i < 5; i += 1) btn.click();
    }, toggleSel);
    await sleep(900);
    await checkToggleParity(page, scope, 'rapid-fire 5 clicks', false);
    await checkTrio(page, scope, 'after rapid-fire close');
    if (surface === 'flagship') {
      // Tools-row Diagram: same fill/aria parity, toggles both ways.
      let toolsToggle = await page.$('.ds-tools [data-living-diagram-toggle]');
      for (let attempt = 0; attempt < 3 && !toolsToggle; attempt += 1) {
        const toolsBtn = await page.$('.ds-tools-btn');
        if (toolsBtn) await tapEl(page, vp, toolsBtn);
        await sleep(500);
        toolsToggle = await page.$('.ds-tools [data-living-diagram-toggle]');
      }
      check(scope, 'tools-row Diagram toggle present', !!toolsToggle);
      if (toolsToggle) {
        await tapEl(page, vp, toolsToggle);
        await sleep(600);
        await checkToggleParity(page, scope, 'tools-row tap open', true);
        await checkTrio(page, scope, 'after tools-row open');
        await tapEl(page, vp, await page.$('.ds-tools [data-living-diagram-toggle]'));
        await sleep(600);
        await checkToggleParity(page, scope, 'tools-row tap close', false);
      }
    }
    // Rapid-fire taps: 5 quick toggles land ON, one more lands OFF,
    // pressed/visual/URL/host never desync mid-flight.
    for (let i = 0; i < 5; i += 1) {
      await tapEl(page, vp, await page.$(toggleSel));
      await sleep(120);
    }
    await sleep(900);
    s = await state(page);
    check(scope, 'diagram rapid 5x taps land ON in sync',
      s.hostOpen && s.togglePressed === 'true' && RUST_FILL.test(s.toggleBg || '')
        && s.url.includes('diagram=1'),
      `pressed=${s.togglePressed} bg=${s.toggleBg} url=${s.url}`);
    await tapEl(page, vp, await page.$(toggleSel));
    await sleep(600);
    s = await state(page);
    check(scope, 'diagram rapid sequence final tap OFF in sync',
      !s.hostOpen && s.togglePressed === 'false' && !RUST_FILL.test(s.toggleBg || '')
        && !s.url.includes('diagram='),
      `pressed=${s.togglePressed} bg=${s.toggleBg} url=${s.url}`);
    await shot(page, scope, 'closed');

    // Invalid chapter values: no crash, sane chapter, no bogus URL sync.
    for (const bad of ['abc', '0']) {
      await page.goto(`${base}${route}?mode=story&chapter=${bad}&diagram=1`,
        { waitUntil: 'domcontentloaded', timeout: 60000 });
      const ok = await waitFor(page, () => document.querySelectorAll('.ld-node').length >= 3);
      await sleep(900);
      s = await state(page);
      check(scope, `invalid chapter=${bad}: diagram opens at chapter 1, trio sane`,
        ok && s.hostOpen && s.diagramChapter === 1 && s.companionChapter === 1,
        `diagram=${s.diagramChapter} companion=${s.companionChapter} url=${s.url}`);
    }
    await page.evaluate(() => { try { localStorage.removeItem('deh-story-mode'); } catch { /* ignore */ } });
    await page.goto(`${base}${route}?chapter=abc`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(1800);
    s = await state(page);
    check(scope, 'chapter=abc without mode: Read default, diagram closed',
      !s.storyOpen && !s.hostOpen, `story=${s.storyOpen} diagram=${s.hostOpen}`);
    check(scope, 'no horizontal overflow', s.overflow <= 1, `overflow=${s.overflow}`);
    check(scope, 'no page errors', pageErrors.length === 0,
      pageErrors.join(' | ').slice(0, 300));
  } catch (err) {
    check(scope, 'sync run completed', false, String(err).slice(0, 300));
    await shot(page, scope, 'failure');
  } finally {
    await context.close().catch(() => {});
  }
}

// Pre-engine bootstrap parity (regular shell): panel chunk blocked,
// deeplink diagram=1 paints ON; first tap must DISABLE (flipping
// the undefined __dehDiagramWanted alone stayed on + left the blank
// host reserve), and every tap after flips fill/aria/host/URL.
async function runBootstrap(browser, base, vp, route) {
  const scope = `bootstrap-regular-${vp.name}`;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const requests = [];
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  try {
    await setupPage(page, vp, base, requests, 'light', /articleStoryPanel/);
    await page.goto(`${base}${route}?mode=story&chapter=2&diagram=1#chapter-2`,
      { waitUntil: 'domcontentloaded', timeout: 60000 });
    const ready = await waitFor(page,
      () => !!document.querySelector('[data-auto-mode-bar] [data-living-diagram-toggle]'));
    check(scope, 'shell Diagram button present pre-engine', ready);
    await sleep(1000); // React shell flips boot state; panel blocked
    check(scope, 'panel engine really blocked (bootstrap owns toggle)',
      await page.evaluate(() => !document.querySelector('[data-auto-story-init]')));
    await checkToggleParity(page, scope, 'deeplink boot', true);
    for (let tap = 1; tap <= 5; tap += 1) {
      const wantOpen = tap % 2 === 0; // from ON: off,on,off,on,off
      await tapEl(page, vp,
        await page.$('[data-auto-mode-bar] [data-living-diagram-toggle]'));
      await sleep(350);
      const s = await checkToggleParity(page, scope, `early tap ${tap}/5`, wantOpen);
      check(scope, `early tap ${tap}/5 wanted flag syncs`, s.wanted === wantOpen,
        `wanted=${s.wanted}`);
    }
    check(scope, 'no page errors', pageErrors.length === 0,
      pageErrors.join(' | ').slice(0, 300));
  } catch (err) {
    check(scope, 'bootstrap run completed', false, String(err).slice(0, 300));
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
  const themes = (process.env.LD_THEMES || 'light,dark').split(',');
  for (const theme of themes) {
    for (const vp of VIEWPORTS) {
      await runSurface(browser, base, vp, 'regular', REGULAR, theme);
      await runSurface(browser, base, vp, 'flagship', FLAGSHIP, theme);
      await runSync(browser, base, vp, 'regular', REGULAR, theme);
      await runSync(browser, base, vp, 'flagship', FLAGSHIP, theme);
      if (theme === 'light') await runBootstrap(browser, base, vp, REGULAR);
    }
  }
} finally {
  await browser.close().catch(() => {});
  server?.close();
}
console.log(`\nverifyLivingInteraction: ${passed} passed, ${failed} failed`);
if (failures.length) { console.log('Failures:'); failures.forEach((f) => console.log(`  ❌ ${f}`)); }
process.exit(failed ? 1 : 0);
