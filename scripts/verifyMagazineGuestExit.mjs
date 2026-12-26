#!/usr/bin/env node
// scripts/verifyMagazineGuestExit.mjs — Magazine (Option C) + guest
// chip + Read/Diagram regression probe (26 Dec 2026; Story removal:
// companion/Exit checks replaced by Read+Diagram-only, legacy
// ?mode=story deeplink, and Read-closes-diagram checks).
// Against local dist/ (SSG shell + React hydration), mobile390 +
// desktop1440 x light + dark:
//   * magazine shell exactly once (deh-mag/mag-head/kicker/title/
//     byline, standfirst <=1) and opening not duplicated
//     (standfirst != body ¶1, title not repeated as deck/lede);
//   * guest chip POSITIVE on the sqlite guest article (exactly one
//     details.guest-disclosure, exact chip label, >=44px, expands to
//     the full disclosure) and NEGATIVE on an owner article (none);
//   * mode bar exact visible labels [Read, ◈ Diagram], >=44px, no
//     Story button/panel/scrolly anywhere (negative assertions);
//   * legacy ?mode=story&chapter=2&diagram=1 deeplink (plus a saved
//     deh-story-mode=story preference) lands Read with the diagram
//     open, URL normalised away from mode=story;
//   * Read tap closes the diagram: host hidden, no diagram= param,
//     aria-pressed/is-on/boot classes all agree;
//   * shaking: park deep in the article, then ±5/±9px reversals must
//     not flip data-header-hidden (hysteresis + dwell, Header.jsx);
//   * home rendered H1 exactly 1; article newsletter exactly 1 in the
//     hydrated DOM (React DarkNewsletterBlock .deh-newsletter +
//     any SSG .hybrid-newsletter leftover counted together; raw
//     SSG file must bake exactly 1 hybrid block).
// NOT in build:verify (headless browser). Run after a rebuild:
//   npm run build && node scripts/verifyMagazineGuestExit.mjs
// Env: MAG_DIST MAG_SHOTS (default ~/workspace/deh-fixorder-screenshots)
//      MAG_BASE_URL MAG_GUEST_PATH MAG_OWNER_PATH MAG_THEMES
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { answerWpRequest } from './lib/wpSeedMock.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = process.env.MAG_DIST || path.join(root, 'dist');
const SHOTS = process.env.MAG_SHOTS
  || path.resolve(root, '..', 'deh-fixorder-screenshots');
// Guest positive: Viorel Ciprian Brisc guest editorial (chip in SSG+React).
const GUEST = process.env.MAG_GUEST_PATH
  || '/articles/sqlite-import-checkpoint-duplicate-rows-unique-key-transaction/';
// Owner negative: flagship owner article, no guest disclosure.
const OWNER = process.env.MAG_OWNER_PATH
  || '/articles/grain-and-join-fanout-sql-duplicate-rows-metrics/';
const VIEWPORTS = [
  { name: 'mobile390', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: 'desktop1440', width: 1440, height: 900, isMobile: false, hasTouch: false },
];
// Mode bar (Read+Diagram only): exact visible labels, both widths.
const MODE_LABELS = ['▤ Read', '◈ Diagram'];

let puppeteer;
try { puppeteer = (await import('puppeteer')).default; } catch (err) {
  console.error(`❌ puppeteer not importable (${err.message})`); process.exit(2);
}
if (!process.env.MAG_BASE_URL && !fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('❌ missing dist/index.html — rebuild first'); process.exit(2);
}
fs.mkdirSync(SHOTS, { recursive: true });

let passed = 0; let failed = 0; const failures = [];
function check(scope, label, ok, detail = '') {
  console.log(`${ok ? '✅' : '❌'} [${scope}] ${label}${detail ? ` — ${detail}` : ''}`);
  if (ok) passed += 1; else { failed += 1; failures.push(`[${scope}] ${label} ${detail}`); }
  return ok;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(page, fn, arg, timeout = 20000) {
  try { await page.waitForFunction(fn, { timeout, polling: 100 }, arg); return true; }
  catch { return false; }
}
// Hydrated newsletter exactly once. Waiting on
// 'section.deh-newsletter, aside.hybrid-newsletter' was a race: the
// SSG hybrid block satisfied it instantly, then React parked the SSG
// shell and the lazy DarkNewsletterBlock chunk had not arrived within
// the fixed sleep -> blocks=0 (guest-mobile390-light flake). Wait for
// the React block specifically (1 section, 0 SSG leftover, 1 email
// input, laid out); if slow, scroll to the block's end of the page
// (any IO-gated lazy load gets its trigger) and wait again, then
// restore the top so opening checks/screenshots are unaffected.
async function waitForNewsletter(page) {
  const ready = () => {
    const react = document.querySelectorAll('section.deh-newsletter');
    const ssg = document.querySelectorAll('aside.hybrid-newsletter');
    return react.length === 1 && ssg.length === 0
      && react[0].querySelectorAll('input[type="email"]').length === 1
      && react[0].getClientRects().length > 0;
  };
  if (await waitFor(page, ready, null, 15000)) return true;
  for (let i = 0; i < 6; i += 1) {
    await page.evaluate(() => window.scrollTo(
      { top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await sleep(600);
    if (await waitFor(page, ready, null, 3000)) break;
  }
  const ok = await waitFor(page, ready, null, 5000);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await sleep(400);
  return ok;
}
async function shot(page, scope, stage) {
  const file = path.join(SHOTS, `${scope}-${stage}.png`);
  try { await page.screenshot({ path: file }); console.log(`📸 ${file}`); } catch { /* gone */ }
}

// --- Static SSG layer (raw baked HTML, no browser) -------------------
function staticChecks() {
  if (process.env.MAG_BASE_URL) return;
  const read = (route) => {
    const f = path.join(DIST, route, 'index.html');
    return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
  };
  const count = (html, re) => (html ? (html.match(re) || []).length : -1);
  const guest = read(GUEST); const owner = read(OWNER); const home = read('/');
  check('ssg', 'guest article baked', guest != null, GUEST);
  check('ssg', 'owner article baked', owner != null, OWNER);
  if (guest) {
    check('ssg', 'guest: one deh-mag article + mag-head + mag-byline',
      count(guest, /<article class="deh-mag"/g) === 1
      && count(guest, /<header class="mag-head"/g) === 1
      && count(guest, /class="mag-byline/g) === 1);
    check('ssg', 'guest: exactly one h1 + standfirst <=1',
      count(guest, /<h1\b/g) === 1
      && count(guest, /class="excerpt u2-standfirst mag-standfirst"/g) <= 1);
    check('ssg', 'guest chip baked exactly once',
      count(guest, /<details class="guest-disclosure">/g) === 1
      && guest.includes('Guest editorial · unpaid'));
    const baked = count(guest, /class="hybrid-newsletter"/g);
    check('ssg', 'guest: baked newsletter blocks exactly 1',
      baked === 1, `baked=${baked}`);
    check('ssg', 'guest: Read+Diagram baked once, no Story tokens',
      count(guest, /<button\b[^>]*\bdata-auto-mode="read"/g) === 1
      && count(guest, /<button[^>]*data-living-diagram-toggle/g) === 1
      && !/<button[^>]*data-auto-mode="story"|<aside[^>]*data-auto-story|classList\.add\([^)]*deh-boot-story/.test(guest));
  }
  if (owner) {
    check('ssg', 'owner: no guest chip baked',
      count(owner, /<details class="guest-disclosure">/g) === 0);
    check('ssg', 'owner: one deh-mag article + exactly one h1',
      count(owner, /<article class="deh-mag"/g) === 1
      && count(owner, /<h1\b/g) === 1);
    check('ssg', 'owner: Read+Diagram baked once, no Story tokens',
      count(owner, /<button\b[^>]*\bdata-auto-mode="read"/g) === 1
      && count(owner, /<button[^>]*data-living-diagram-toggle/g) === 1
      && !/<button[^>]*data-auto-mode="story"|<aside[^>]*data-auto-story|classList\.add\([^)]*deh-boot-story/.test(owner));
  }
  if (home) {
    check('ssg', 'home: exactly one baked h1', count(home, /<h1\b/g) === 1,
      `h1=${count(home, /<h1\b/g)}`);
  }
}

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

async function setupPage(page, vp, base, theme) {
  await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: 1 });
  await page.emulateMediaFeatures([
    { name: 'prefers-reduced-motion', value: 'no-preference' },
    { name: 'prefers-color-scheme', value: theme },
  ]);
  await page.evaluateOnNewDocument((t) => {
    try {
      localStorage.setItem('deh-theme', t);
      localStorage.removeItem('deh-story-mode'); // deterministic Read start
    } catch { /* ignore */ }
  }, theme);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (answerWpRequest(req)) return; // offline seed article payload
    if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) req.continue();
    else req.abort().catch(() => {});
  });
}

// Coordinate tap after centring + uncovering (sticky header
// covers targets; handle.click() would scroll back under it).
async function tapEl(page, vp, handle) {
  if (!handle) return false;
  await handle.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const centre = r.top + r.height / 2;
    if (centre < 140 || centre > innerHeight - 180) {
      window.scrollTo({ top: window.scrollY + centre - innerHeight * 0.4, behavior: 'instant' });
    }
  }).catch(() => {});
  await sleep(250);
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const covered = await handle.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return Boolean(hit && !el.contains(hit) && hit !== el);
    }).catch(() => false);
    if (!covered) break;
    const dy = attempt < 6 ? -160 : 160;
    await page.evaluate((d) => window.scrollTo({ top: window.scrollY + d, behavior: 'instant' }), dy);
    await sleep(250);
  }
  const centre = await handle.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2,
      inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth };
  }).catch(() => null);
  if (centre?.inView) {
    if (vp.isMobile) await page.touchscreen.tap(centre.x, centre.y);
    else await page.mouse.click(centre.x, centre.y);
  } else if (vp.isMobile) await handle.tap(); else await handle.click();
  return true;
}

// Magazine shell + opening + guest + newsletter snapshot (Read mode).
const openingState = (page) => page.evaluate(() => {
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const vis = (el) => !!el && el.getClientRects().length > 0
    && getComputedStyle(el).visibility !== 'hidden';
  const q = (s) => [...document.querySelectorAll(s)];
  const title = document.querySelector('.deh-mag .mag-title');
  const standfirst = document.querySelector('.deh-mag .mag-standfirst');
  const body = document.querySelector('.deh-mag .article-content, .deh-mag .article-body');
  const firstPara = body?.querySelector('p.mag-lede, p');
  const chip = document.querySelector('.guest-disclosure-chip');
  const details = document.querySelector('details.guest-disclosure');
  const newsBlocks = q('section.deh-newsletter, aside.hybrid-newsletter')
    .filter(vis);
  return {
    dark: document.documentElement.classList.contains('dark'),
    magArticle: q('article.deh-mag').length,
    magHead: q('.deh-mag .mag-head').length,
    magKicker: q('.deh-mag .mag-kicker').length,
    magTitle: q('.deh-mag .mag-title').length,
    h1Total: q('h1').length,
    h1Visible: q('h1').filter(vis).length,
    standfirst: q('.deh-mag .mag-standfirst').length,
    byline: q('.deh-mag .mag-byline').length,
    lede: q('.deh-mag p.mag-lede').length,
    titleText: norm(title?.textContent),
    standfirstText: norm(standfirst?.textContent),
    firstParaText: norm(firstPara?.textContent),
    guestDetails: q('details.guest-disclosure').length,
    // Join spans explicitly: JSX strips inter-element whitespace, so
    // raw textContent reads "unpaidDisclosure" in the React render.
    guestChipText: norm(chip
      ? [...chip.querySelectorAll('span')].map((s) => s.textContent).join(' ')
        || chip.textContent
      : ''),
    guestChipH: chip ? chip.getBoundingClientRect().height : 0,
    guestOpen: details ? details.open : null,
    guestBodyVisible: !!details?.open && vis(document.querySelector('.guest-disclosure-body')),
    guestBodyText: norm(document.querySelector('.guest-disclosure-body')?.textContent),
    newsletterBlocks: newsBlocks.length,
    newsletterEmailInputs: newsBlocks
      .reduce((n, b) => n + b.querySelectorAll('input[type="email"]').length, 0),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    storyBtn: !!document.querySelector('[data-auto-mode="story"]'),
    storyPanel: !!document.querySelector('aside[data-auto-story], .auto-story-tools'),
    readBtn: !!document.querySelector('[data-auto-mode="read"]'),
    diagramToggle: !!document.querySelector('[data-living-diagram-toggle]'),
  };
});

function checkOpening(scope, s, { guest }) {
  check(scope, 'magazine shell exactly once (article/head/kicker/title/byline)',
    s.magArticle === 1 && s.magHead === 1 && s.magKicker === 1
    && s.magTitle === 1 && s.byline === 1,
    `article=${s.magArticle} head=${s.magHead} kicker=${s.magKicker} title=${s.magTitle} byline=${s.byline}`);
  check(scope, 'exactly one rendered h1 (total + visible), standfirst/lede <=1',
    s.h1Total === 1 && s.h1Visible === 1 && s.standfirst <= 1 && s.lede <= 1,
    `h1=${s.h1Total}/${s.h1Visible} standfirst=${s.standfirst} lede=${s.lede}`);
  // Opening no-dup: deck must not repeat body ¶1 (equal or truncated
  // prefix either way) and neither deck nor ¶1 may just repeat title.
  const prefixDup = (a, b) => a.length > 40 && b.length > 40
    && (a.startsWith(b.slice(0, 80)) || b.startsWith(a.slice(0, 80)));
  check(scope, 'opening not duplicated (standfirst vs body ¶1 vs title)',
    !prefixDup(s.standfirstText, s.firstParaText)
    && s.standfirstText !== s.titleText && s.firstParaText !== s.titleText,
    `standfirst="${s.standfirstText.slice(0, 60)}" para="${s.firstParaText.slice(0, 60)}"`);
  if (guest) {
    check(scope, 'guest chip positive: exactly one, exact label, >=44px, closed',
      s.guestDetails === 1
      && s.guestChipText === 'guest editorial · unpaid disclosure'
      && s.guestChipH >= 44 && s.guestOpen === false && !s.guestBodyVisible,
      `n=${s.guestDetails} label="${s.guestChipText}" h=${Math.round(s.guestChipH)} open=${s.guestOpen}`);
  } else {
    check(scope, 'guest chip negative on owner article (none rendered)',
      s.guestDetails === 0, `n=${s.guestDetails}`);
  }
  check(scope, 'article newsletter exactly 1 rendered (React+SSG combined)',
    s.newsletterBlocks === 1 && s.newsletterEmailInputs === 1,
    `blocks=${s.newsletterBlocks} emailInputs=${s.newsletterEmailInputs}`);
  check(scope, 'no horizontal overflow', s.overflow <= 1, `overflow=${s.overflow}`);
  check(scope, 'Read+Diagram present, no Story button/panel',
    s.readBtn && s.diagramToggle && !s.storyBtn && !s.storyPanel,
    `read=${s.readBtn} diagram=${s.diagramToggle} storyBtn=${s.storyBtn} panel=${s.storyPanel}`);
}

// Read/Diagram state snapshot (+ Story negatives).
const modeState = (page) => page.evaluate(() => {
  const btn = (sel) => document.querySelector(sel);
  const pressed = (el) => (el ? {
    aria: el.getAttribute('aria-pressed'), isOn: el.classList.contains('is-on'),
  } : null);
  const host = btn('[data-living-diagram-host]');
  const panel = btn('[data-auto-story]');
  let pref = null;
  try { pref = localStorage.getItem('deh-story-mode'); } catch { /* ignore */ }
  const bar = document.querySelector('[data-auto-mode-bar]')
    || btn('[data-auto-mode="read"]')?.closest('div,nav,section');
  return {
    labels: bar ? [...bar.querySelectorAll('button')]
      .filter((b) => b.getClientRects().length)
      .map((b) => ({ label: b.textContent.trim(),
        h: b.getBoundingClientRect().height,
        ellipsized: b.scrollWidth > b.clientWidth + 1 })) : [],
    storyBtn: !!btn('[data-auto-mode="story"]'),
    panel: !!document.querySelector('aside[data-auto-story], .auto-story-tools'),
    url: window.location.href,
    modeParam: new URLSearchParams(location.search).get('mode'),
    diagramParam: new URLSearchParams(location.search).get('diagram'),
    read: pressed(btn('[data-auto-mode="read"]')),
    story: pressed(btn('[data-auto-mode="story"]')),
    diagramToggles: [...document.querySelectorAll('[data-living-diagram-toggle]')]
      .map((b) => pressed(b)),
    panelOpen: !!panel?.classList.contains('is-story-open'),
    panelVisible: !!panel && panel.getClientRects().length > 0
      && getComputedStyle(panel).display !== 'none',
    hostOpen: !!host && !host.hidden && host.classList.contains('is-open'),
    hostHidden: host ? host.hidden : null,
    nodes: document.querySelectorAll('.ld-node').length,
    bodyStory: document.body.classList.contains('deh-story-mode'),
    bodyDiagram: document.body.classList.contains('deh-diagram-open'),
    bootStory: document.documentElement.classList.contains('deh-boot-story'),
    bootDiagram: document.documentElement.classList.contains('deh-boot-diagram'),
    pref,
  };
});

async function runGuestReadDiagram(browser, base, vp, theme) {
  const scope = `guest-${vp.name}-${theme}`;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  try {
    await setupPage(page, vp, base, theme);
    await page.goto(base + GUEST, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const ready = await waitFor(page, () => !!document.querySelector('.deh-mag .mag-head')
      && !!document.querySelector('[data-auto-mode="read"]')
      && !!document.querySelector('[data-living-diagram-toggle]'));
    check(scope, 'magazine article + mode bar render', ready);
    // Newsletter is a lazy Suspense block below the article: wait
    // for the hydrated React block, not the SSG hybrid leftover.
    const newsReady = await waitForNewsletter(page);
    check(scope, 'hydrated newsletter exactly 1 (React, no SSG leftover)', newsReady);
    await sleep(800);
    let s = await openingState(page);
    check(scope, `html.dark matches theme=${theme}`, s.dark === (theme === 'dark'));
    checkOpening(scope, s, { guest: true });
    await shot(page, scope, 'magazine-opening');

    // Guest chip expands (native details) to the full disclosure.
    await tapEl(page, vp, await page.$('.guest-disclosure-chip'));
    await sleep(350);
    s = await openingState(page);
    check(scope, 'guest chip expands: open + body visible with disclosure text',
      s.guestOpen === true && s.guestBodyVisible
      && s.guestBodyText.includes('guest contributor')
      && s.guestBodyText.includes('not paid for'),
      `open=${s.guestOpen} body="${s.guestBodyText.slice(0, 80)}"`);
    await shot(page, scope, 'guest-chip-open');
    await tapEl(page, vp, await page.$('.guest-disclosure-chip'));
    await sleep(300);
    s = await openingState(page);
    check(scope, 'guest chip collapses again', s.guestOpen === false && !s.guestBodyVisible);

    // Mode bar: exact Read+Diagram labels, >=44px, no Story chrome.
    let m = await modeState(page);
    check(scope, 'mode bar exact labels [Read, ◈ Diagram], >=44px, no ellipsis',
      JSON.stringify(m.labels.map((l) => l.label)) === JSON.stringify(MODE_LABELS)
      && m.labels.every((l) => l.h >= 44 && !l.ellipsized),
      `labels=${JSON.stringify(m.labels)}`);
    check(scope, 'no Story button/panel/scrolly rendered',
      !m.storyBtn && !m.panel && !m.bootStory && !m.bodyStory
      && m.read?.aria === 'true' && !m.hostOpen,
      `storyBtn=${m.storyBtn} panel=${m.panel} boot=${m.bootStory} body=${m.bodyStory}`);
    await shot(page, scope, 'read-diagram-bar');

    // Diagram tap opens the atlas in Read; Esc closes it.
    await tapEl(page, vp, await page.$('[data-living-diagram-toggle]'));
    const diagramUp = await waitFor(page, () => document.querySelectorAll('.ld-node').length >= 3
      && !document.querySelector('[data-living-diagram-host]')?.hidden);
    m = await modeState(page);
    check(scope, 'tap Diagram opens atlas, URL diagram=1, still Read',
      diagramUp && m.hostOpen && m.diagramParam === '1' && m.modeParam !== 'story'
      && m.read?.aria === 'true' && !m.storyBtn && !m.panel,
      `host=${m.hostOpen} nodes=${m.nodes} url=${m.url}`);
    await shot(page, scope, 'diagram-open');
    await page.keyboard.press('Escape');
    await sleep(500);
    m = await modeState(page);
    check(scope, 'Esc closes diagram, Read stays, URL drops diagram=',
      !m.hostOpen && m.hostHidden === true && m.diagramParam == null
      && m.read?.aria === 'true' && !m.bodyDiagram && !m.bootDiagram,
      `hostOpen=${m.hostOpen} url=${m.url}`);

    // Legacy deeplink + saved Story preference: lands Read, diagram
    // open (diagram=1), URL normalised away from mode=story, and
    // the old preference cannot resurrect Story.
    await page.evaluate(() => {
      try { localStorage.setItem('deh-story-mode', 'story'); } catch { /* ignore */ }
    });
    await page.goto(`${base}${GUEST}?mode=story&chapter=2&diagram=1#chapter-2`,
      { waitUntil: 'domcontentloaded', timeout: 60000 });
    const relanded = await waitFor(page, () => document.querySelectorAll('.ld-node').length >= 3
      && !document.querySelector('[data-living-diagram-host]')?.hidden);
    await sleep(700);
    m = await modeState(page);
    check(scope, 'legacy ?mode=story&diagram=1 lands Read + diagram open',
      relanded && m.hostOpen && m.diagramParam === '1'
      && m.read?.aria === 'true' && !m.storyBtn && !m.panel
      && !m.bootStory && !m.bodyStory,
      `host=${m.hostOpen} nodes=${m.nodes} url=${m.url}`);
    check(scope, 'legacy deeplink URL normalised (no mode=story)',
      m.modeParam !== 'story', m.url);
    check(scope, 'saved deh-story-mode=story does not resurrect Story',
      m.pref !== 'story' || (!m.storyBtn && !m.panel && m.read?.aria === 'true'),
      `pref=${m.pref}`);
    await shot(page, scope, 'legacy-deeplink');

    // Read tap closes the diagram; aria/boot/body/URL all agree.
    await tapEl(page, vp, await page.$('[data-auto-mode="read"]'));
    const closed = await waitFor(page, () => {
      const q = new URLSearchParams(location.search);
      const host = document.querySelector('[data-living-diagram-host]');
      return q.get('diagram') == null && q.get('mode') !== 'story'
        && !!host && host.hidden && !host.classList.contains('is-open');
    }, null, 8000);
    await sleep(600);
    m = await modeState(page);
    check(scope, 'Read tap closes diagram: host hidden, body/boot diagram off',
      closed && !m.hostOpen && m.hostHidden === true
      && !m.bodyDiagram && !m.bootDiagram,
      `hostOpen=${m.hostOpen} hidden=${m.hostHidden} body=${m.bodyDiagram} boot=${m.bootDiagram}`);
    check(scope, 'Read tap: URL no diagram=/mode=story, aria Read on, Diagram off',
      m.diagramParam == null && m.modeParam !== 'story'
      && m.read?.aria === 'true' && m.read?.isOn === true
      && m.diagramToggles.length >= 1
      && m.diagramToggles.every((t) => t.aria === 'false' && t.isOn === false),
      `url=${m.url} read=${JSON.stringify(m.read)} diagram=${JSON.stringify(m.diagramToggles)}`);
    await shot(page, scope, 'after-read-close');

    // Shaking: park deep, then small reversals must not flip header.
    await page.evaluate(() => {
      window.__magFlips = 0;
      window.__magFlipLog = [];
      const rootEl = document.documentElement;
      window.__magObserver?.disconnect();
      window.__magObserver = new MutationObserver(() => {
        window.__magFlips += 1;
        window.__magFlipLog.push(rootEl.dataset.headerHidden);
      });
      window.__magObserver.observe(rootEl,
        { attributes: true, attributeFilter: ['data-header-hidden'] });
    });
    // Genuine scroll down in steps (accumulated > hide threshold).
    for (let y = 200; y <= 1400; y += 200) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
      await sleep(70);
    }
    await sleep(600); // dwell + settle; park state is the baseline
    const parked = await page.evaluate(() => ({
      hidden: document.documentElement.dataset.headerHidden,
      headerH: getComputedStyle(document.documentElement)
        .getPropertyValue('--deh-header-h').trim(),
      y: window.scrollY,
    }));
    await page.evaluate(() => { window.__magFlips = 0; window.__magFlipLog = []; });
    await sleep(800); // parked: no flip while still
    const parkFlips = await page.evaluate(() => window.__magFlips);
    check(scope, 'shaking: parked deep, header state stable (0 flips)',
      parked.y > 800 && parkFlips === 0,
      `y=${Math.round(parked.y)} hidden=${parked.hidden} headerH=${parked.headerH} flips=${parkFlips}`);
    for (const amp of [5, 9]) {
      await page.evaluate(() => { window.__magFlips = 0; window.__magFlipLog = []; });
      for (let i = 0; i < 12; i += 1) {
        await page.evaluate((dy) => window.scrollTo(
          { top: window.scrollY + dy, behavior: 'instant' }), i % 2 ? -amp : amp);
        await sleep(90);
      }
      await sleep(400);
      const rev = await page.evaluate(() => ({
        flips: window.__magFlips, log: window.__magFlipLog,
        hidden: document.documentElement.dataset.headerHidden,
        headerH: getComputedStyle(document.documentElement)
          .getPropertyValue('--deh-header-h').trim(),
      }));
      check(scope, `shaking: ±${amp}px reversals x6 -> no header flip`,
        rev.flips === 0 && rev.hidden === parked.hidden && rev.headerH === parked.headerH,
        `flips=${rev.flips} log=${JSON.stringify(rev.log)} hidden=${rev.hidden} headerH=${rev.headerH}`);
    }
    await page.evaluate(() => window.__magObserver?.disconnect());
    await shot(page, scope, 'shaking-park');
    check(scope, 'no page errors', pageErrors.length === 0,
      pageErrors.join(' | ').slice(0, 300));
  } catch (err) {
    check(scope, 'run completed', false, String(err).slice(0, 300));
    await shot(page, scope, 'failure');
  } finally {
    await context.close().catch(() => {});
  }
}

async function runOwnerAndHome(browser, base, vp, theme) {
  const scope = `owner-home-${vp.name}-${theme}`;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  try {
    await setupPage(page, vp, base, theme);
    await page.goto(base + OWNER, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const ready = await waitFor(page, () => !!document.querySelector('.deh-mag .mag-head'));
    check(scope, 'owner magazine article renders', ready);
    const newsReady = await waitForNewsletter(page);
    check(scope, 'hydrated newsletter exactly 1 (React, no SSG leftover)', newsReady);
    await sleep(800);
    const s = await openingState(page);
    check(scope, `html.dark matches theme=${theme}`, s.dark === (theme === 'dark'));
    checkOpening(scope, s, { guest: false });
    await shot(page, scope, 'owner-opening');

    await page.goto(`${base}/`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const homeReady = await waitFor(page, () => document.querySelectorAll('h1').length >= 1);
    await sleep(1000); // React replaces parked SSG; dup would show now
    const home = await page.evaluate(() => {
      const vis = (el) => el.getClientRects().length > 0
        && getComputedStyle(el).visibility !== 'hidden';
      const h1s = [...document.querySelectorAll('h1')];
      return { total: h1s.length, visible: h1s.filter(vis).length,
        text: h1s.map((h) => h.textContent.replace(/\s+/g, ' ').trim().slice(0, 60)),
        overflow: document.documentElement.scrollWidth - window.innerWidth };
    });
    check(scope, 'home rendered H1 exactly 1 (total + visible)',
      homeReady && home.total === 1 && home.visible === 1, JSON.stringify(home));
    check(scope, 'home no horizontal overflow', home.overflow <= 1,
      `overflow=${home.overflow}`);
    await shot(page, scope, 'home');
    check(scope, 'no page errors', pageErrors.length === 0,
      pageErrors.join(' | ').slice(0, 300));
  } catch (err) {
    check(scope, 'run completed', false, String(err).slice(0, 300));
    await shot(page, scope, 'failure');
  } finally {
    await context.close().catch(() => {});
  }
}

staticChecks();
const { server, base } = process.env.MAG_BASE_URL
  ? { server: null, base: process.env.MAG_BASE_URL.replace(/\/$/, '') }
  : await serveDist();
console.log(`verifyMagazineGuestExit: serving ${DIST} at ${base}`);
console.log(`screenshots -> ${SHOTS}`);
let browser;
try {
  browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
} catch (err) {
  console.error(`❌ puppeteer launch failed (${err.message})`);
  server?.close(); process.exit(2);
}
try {
  const themes = (process.env.MAG_THEMES || 'light,dark').split(',').map((t) => t.trim()).filter(Boolean);
  for (const theme of themes) {
    for (const vp of VIEWPORTS) {
      await runGuestReadDiagram(browser, base, vp, theme);
      await runOwnerAndHome(browser, base, vp, theme);
    }
  }
} finally {
  await browser.close().catch(() => {});
  server?.close();
}
console.log(`\nverifyMagazineGuestExit: ${passed} passed, ${failed} failed`);
if (failures.length) { console.log('Failures:'); failures.forEach((f) => console.log(`  ❌ ${f}`)); }
process.exit(failed ? 1 : 0);
