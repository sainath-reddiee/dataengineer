#!/usr/bin/env node
// scripts/verifyBcInteraction.mjs — B+C hybrid interaction proof.
//
// B = Read default: inline stages in the prose flow, NO sticky panel.
// C = Story opt-in: single sticky morphing stage, Esc exits, share
//     deep link ?mode=story#chapter-N, preference persisted.
//
// Covers both surfaces at mobile 390 + desktop 1440:
//   regular  /articles/sqlite-import-checkpoint-duplicate-rows-unique-key-transaction/
//   flagship /articles/grain-and-join-fanout-sql-duplicate-rows-metrics/
// Per surface x viewport: Read default (no sticky panel visible),
// Story toggle click/tap, morph chapter change on scroll, Share
// chapter (clipboard text, or — when headless clipboard permission
// leaves it empty — the exact ?mode=story#chapter URL in the
// toast/note; wrong/absent URL fails), Esc exit, preference
// persistence across reload (both ways), ?mode=story#chapter-2
// landing, no horizontal overflow, console/page errors (pageerrors
// never filtered; external WP API failures caused by this harness's
// own request blocking are filtered and counted), approximate CLS
// (layout-shift sum, user-input shifts excluded), screenshots.
//
// NOT wired into build:verify — headless browser + static server is
// too heavy for every build. Run manually AFTER a rebuild (never
// against a stale dist):
//   npm run build && node scripts/verifyBcInteraction.mjs
// Env overrides: BC_DIST, BC_PORT, BC_SHOTS, BC_BASE_URL (skip the
// built-in static server), BC_REGULAR_PATH, BC_FLAGSHIP_PATH.
// Screenshots default to ../deh-bc-fix-screenshots (~/workspace/
// deh-bc-fix-screenshots when run from this tree). Exit 1 on any
// failed check, 2 on setup errors (missing dist / puppeteer).
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { answerWpRequest } from './lib/wpSeedMock.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = process.env.BC_DIST || path.join(root, 'dist');
const SHOTS = process.env.BC_SHOTS || path.resolve(root, '..', 'deh-bc-fix-screenshots');
const REGULAR = process.env.BC_REGULAR_PATH
  || '/articles/sqlite-import-checkpoint-duplicate-rows-unique-key-transaction/';
const FLAGSHIP = process.env.BC_FLAGSHIP_PATH
  || '/articles/grain-and-join-fanout-sql-duplicate-rows-metrics/';
const VIEWPORTS = [
  { name: 'mobile390', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: 'desktop1440', width: 1440, height: 900, isMobile: false, hasTouch: false },
];

if (process.argv.includes('--help')) {
  console.log('Usage: npm run build && node scripts/verifyBcInteraction.mjs');
  console.log('Env: BC_DIST BC_PORT BC_SHOTS BC_BASE_URL BC_REGULAR_PATH BC_FLAGSHIP_PATH');
  process.exit(0);
}

let puppeteer;
try {
  puppeteer = (await import('puppeteer')).default;
} catch (err) {
  console.error(`❌ puppeteer not importable (${err.message}) — run from the repo with node_modules installed`);
  process.exit(2);
}
if (!process.env.BC_BASE_URL) {
  for (const p of [REGULAR, FLAGSHIP]) {
    const index = path.join(DIST, p, 'index.html');
    if (!fs.existsSync(index)) {
      if (!fs.existsSync(path.join(DIST, 'index.html'))) {
        console.error(`❌ missing ${index} and no SPA shell — rebuild first (npm run build)`);
        process.exit(2);
      }
      console.log(`⚠️  no prerendered ${p} — testing SPA fallback shell (prerender unavailable)`);
    }
  }
  // Stale-dist warning (not a failure: incremental SSG may legitimately
  // leave an unchanged article untouched). A pass on stale output is
  // not proof — rebuild if this prints.
  const distMtime = Math.min(...[REGULAR, FLAGSHIP]
    .map((p) => { try { return fs.statSync(path.join(DIST, p, 'index.html')).mtimeMs; } catch { return fs.statSync(path.join(DIST, 'index.html')).mtimeMs; } }));
  const srcFiles = [
    'src/motion/articleStoryPanel.js', 'src/utils/articleAutoStory.js',
    'src/auto-story.css', 'src/components/scrolly/ScrollyStory.jsx',
    'src/components/scrolly/scrolly.css', 'src/pages/ArticlePage.jsx',
  ];
  const srcMtime = Math.max(...srcFiles
    .map((f) => { try { return fs.statSync(path.join(root, f)).mtimeMs; } catch { return 0; } }));
  if (srcMtime > distMtime) {
    console.log('⚠️  STALE? B+C sources are newer than dist article HTML — rebuild before trusting a pass');
  }
}
fs.mkdirSync(SHOTS, { recursive: true });
const PRERENDERED = fs.existsSync(path.join(DIST, REGULAR, 'index.html'));

// ---- tiny static server for dist/ ------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon',
  '.xml': 'application/xml', '.txt': 'text/plain', '.wasm': 'application/wasm',
};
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
        res.writeHead(200, {
          'content-type': MIME[path.extname(file)] || 'application/octet-stream',
          'cache-control': 'no-store',
        });
        return fs.createReadStream(file).pipe(res);
      } catch {
        res.writeHead(500); return res.end();
      }
    });
    server.listen(Number(process.env.BC_PORT || 0), '127.0.0.1', () => {
      resolve({ server, base: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

// ---- check bookkeeping ------------------------------------------------------
let passed = 0;
let failed = 0;
const failures = [];
function check(scope, label, ok, detail = '') {
  console.log(`${ok ? '✅' : '❌'} [${scope}] ${label}${detail ? ` — ${detail}` : ''}`);
  if (ok) passed += 1;
  else { failed += 1; failures.push(`[${scope}] ${label}${detail ? ` — ${detail}` : ''}`); }
  return ok;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(page, fn, arg, timeout = 15000) {
  try {
    await page.waitForFunction(fn, { timeout, polling: 100 }, arg);
    return true;
  } catch { return false; }
}
async function shot(page, scope, stage) {
  const file = path.join(SHOTS, `${scope}-${stage}.png`);
  try { await page.screenshot({ path: file }); console.log(`📸 ${file}`); } catch { /* page gone */ }
}
async function overflowOk(page) {
  return page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    bw: document.body ? document.body.scrollWidth : 0,
    iw: window.innerWidth,
  }));
}
async function checkOverflow(page, scope, stage) {
  const o = await overflowOk(page);
  check(scope, `no horizontal overflow (${stage})`,
    o.sw <= o.iw + 1 && o.bw <= o.iw + 1, `scrollWidth=${o.sw}/${o.bw} innerWidth=${o.iw}`);
}
async function cls(page) {
  return page.evaluate(() => window.__bcCls || 0).catch(() => 0);
}
// Real tap on mobile, real click on desktop — hit-testing applies, so a
// pointer-events:none ancestor (the mode-bar trap) fails here, as it
// would for a reader. Never dispatch synthetic .click() on toggles.
async function tapOrClick(page, vp, handle) {
  await handle.evaluate((el) => { const r=el.getBoundingClientRect(); if(r.top<150||r.bottom>innerHeight||r.left<0||r.right>innerWidth) window.scrollTo({top:window.scrollY+r.top-innerHeight*0.5,behavior:'instant'}); });
  await sleep(300);
  // Uncover from sticky header/panel/cookie banner, then coordinate
  // tap (handle.tap scrolls target back under the covering surface).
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
  } else if (vp.isMobile) await handle.tap();
  else await handle.click();
}
async function findButton(page, selector, textRe) {
  const handles = await page.$$(selector);
  for (const h of handles) {
    const text = await h.evaluate((el) => (el.textContent || '').replace(/\s+/g, ' ').trim());
    if (textRe.test(text)) return h;
  }
  return null;
}
// Share-link proof: clipboard text when readable, else the toast/note
// itself must carry the exact chapter URL (a rejected headless
// clipboard write makes the app toast/note the raw URL). A toast that
// merely says "copied", or a URL for the wrong chapter, is not proof
// and fails. Regular anchors are #chapter-N; flagship anchors are
// #ds-<slug>-ch-N (a #chapter-N flagship link is also accepted, as
// before). The (?![0-9]) guard stops chapter-30 passing for chapter 3.
function shareLinkOk(text, chapter, flagship = false) {
  const anchor = flagship
    ? `(?:chapter-${chapter}|[^\\s#]*-ch-${chapter})`
    : `chapter-${chapter}`;
  return new RegExp(`\\?mode=story(?:&chapter=${chapter})?#${anchor}(?![0-9])`).test(text || '');
}

// ---- regular article (auto-story companion) --------------------------------
async function regularState(page) {
  return page.evaluate(() => {
    const panel = document.querySelector('[data-auto-story]');
    const bar = document.querySelector('[data-auto-mode-bar]');
    const btn = (m) => bar?.querySelector(`[data-auto-mode="${m}"]`);
    const cs = panel ? getComputedStyle(panel) : null;
    const rect = panel ? panel.getBoundingClientRect() : null;
    const layer = panel?.querySelector('.auto-story-layer.is-active');
    return {
      hasPanel: Boolean(panel), hasBar: Boolean(bar),
      panelDisplay: cs?.display || null, panelPosition: cs?.position || null,
      panelVisible: Boolean(panel && cs.display !== 'none' && rect.height > 0),
      storyOpen: panel?.classList.contains('is-story-open') || false,
      bodyStory: document.body.classList.contains('deh-story-mode'),
      readPressed: btn('read')?.getAttribute('aria-pressed'),
      storyPressed: btn('story')?.getAttribute('aria-pressed'),
      barPointerEvents: bar ? getComputedStyle(bar).pointerEvents : null,
      storyBtnPointerEvents: btn('story') ? getComputedStyle(btn('story')).pointerEvents : null,
      inlineStages: document.querySelectorAll('[data-inline-stage]').length,
      inlineEnhanced: document.querySelectorAll('.inline-stage .inline-stage-bar').length,
      current: Number(panel?.dataset.autoStoryCurrent || 0),
      layerChapter: Number(layer?.dataset.chapter || 0),
      layerTitle: layer?.querySelector('.auto-story-title')?.textContent?.trim() || '',
      pref: (() => { try { return localStorage.getItem('deh-story-mode'); } catch { return null; } })(),
    };
  });
}

async function runRegular(browser, base, vp) {
  const scope = `regular-${vp.name}`;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = collectErrors(page, base);
  try {
    await setupPage(page, vp, base);
    await page.goto(base + REGULAR, { waitUntil: 'domcontentloaded', timeout: 60000 });
    // Engine is lazy: inline-stage bars appear once it enhances.
    const enhanced = await waitFor(page, () => {
      const p = document.querySelector('[data-auto-story]');
      return p?.dataset.autoStoryInit === '1' || p?.classList.contains('is-enhanced');
    });
    let s = await regularState(page);
    check(scope, 'mode bar + panel shell present', s.hasBar && s.hasPanel);
    check(scope, 'engine enhanced inline stages', enhanced, `${s.inlineEnhanced}/${s.inlineStages} bars`);
    check(scope, 'Read default: no sticky panel visible',
      !s.panelVisible && s.panelDisplay === 'none' && !s.storyOpen && !s.bodyStory,
      `display=${s.panelDisplay} position=${s.panelPosition}`);
    check(scope, 'Read default: Read pressed, Story not, inline stages in flow',
      s.readPressed === 'true' && s.storyPressed === 'false' && s.inlineStages >= 1,
      `inlineStages=${s.inlineStages}`);
    check(scope, 'pointer-events: mode bar + Story button clickable',
      s.barPointerEvents !== 'none' && s.storyBtnPointerEvents !== 'none',
      `bar=${s.barPointerEvents} button=${s.storyBtnPointerEvents}`);
    const landingCls = await cls(page);
    if (PRERENDERED) {
      check(scope, 'CLS approx on landing <= 0.25', landingCls <= 0.25, `cls=${landingCls.toFixed(3)}`);
    } else {
      console.log(`ℹ️  [${scope}] CLS approx SPA-fallback landing = ${landingCls.toFixed(3)} (prerender absent; shell CLS contract untestable here)`);
    }
    const tableFit = await page.evaluate(() => {
      const t = document.querySelector('table[data-inline-stage="1"]');
      if (!t) return null;
      const tr = t.getBoundingClientRect();
      const last = t.querySelector('thead th:last-child')?.getBoundingClientRect();
      return { sw: t.scrollWidth, cw: t.clientWidth, left: Math.round(tr.left),
        right: Math.round(tr.right), lastRight: last ? Math.round(last.right) : null,
        lastText: t.querySelector('thead th:last-child')?.textContent.trim() };
    });
    check(scope, 'Read inline Chapter1 table fits, no clipped last column/internal scroll',
      Boolean(tableFit) && tableFit.sw <= tableFit.cw + 1
        && tableFit.lastRight !== null && tableFit.lastRight <= tableFit.right + 1,
      JSON.stringify(tableFit));
    await checkOverflow(page, scope, 'read');
    await shot(page, scope, 'read');

    // Story toggle (real tap/click).
    const storyBtn = await page.$('[data-auto-mode="story"]');
    check(scope, 'Story button found', Boolean(storyBtn));
    if (storyBtn) await tapOrClick(page, vp, storyBtn);
    const opened = await waitFor(page, () => {
      const p = document.querySelector('[data-auto-story]');
      return p?.classList.contains('is-story-open')
        && getComputedStyle(p).display !== 'none'
        && document.body.classList.contains('deh-story-mode');
    });
    s = await regularState(page);
    check(scope, 'Story toggle opens sticky morph panel', opened && s.panelVisible,
      `display=${s.panelDisplay} position=${s.panelPosition} pref=${s.pref}`);
    check(scope, 'Story toggle persists deh-story-mode=story', s.pref === 'story' && s.storyPressed === 'true');
    const toolsFit = await page.evaluate(() => {
      const panel = document.querySelector('[data-auto-story]');
      const pr = panel.getBoundingClientRect();
      const btns = [...panel.querySelectorAll('.auto-story-tools button')].filter(b=>b.getBoundingClientRect().height>0);
      return {
        n: btns.length,
        allInside: btns.every((b) => { const r = b.getBoundingClientRect();
          return r.left >= pr.left - 1 && r.right <= pr.right + 1 && r.height >= 44 && b.scrollWidth <= b.clientWidth + 1; }),
        labels: btns.map((b) => b.textContent.trim()).join(','),
        panelH: Math.round(pr.height), vh: window.innerHeight,
      };
    });
    check(scope, 'tools row fully visible inside panel (no hidden scroller)',
      toolsFit.n >= 5 && toolsFit.allInside, JSON.stringify(toolsFit));
    if (vp.width < 1180) check(scope, 'pinned phone panel <=45% viewport',
      toolsFit.panelH <= toolsFit.vh * 0.45, `panel=${toolsFit.panelH} vh=${toolsFit.vh}`);
    const stageFit = await page.evaluate(() => {
      const pairs = [...document.querySelectorAll('.inline-stage-bar')]
        .filter((bar) => !bar.parentElement?.classList.contains('inline-beat'))
        .map((bar) => {
          const stage = bar.nextElementSibling;
          if (!stage) return null;
          return { bar: bar.offsetWidth, stage: stage.offsetWidth,
            dl: Math.abs(bar.offsetLeft - stage.offsetLeft) };
        }).filter(Boolean);
      return { pairs, docSW: document.documentElement.scrollWidth, iw: window.innerWidth };
    });
    check(scope, 'inline stage body width = header bar width',
      stageFit.pairs.length >= 1
        && stageFit.pairs.every((x) => Math.abs(x.bar - x.stage) <= 2 && x.dl <= 2),
      JSON.stringify(stageFit));
    await sleep(700);
    await shot(page, scope, 'story');

    // Morph: scroll to chapter 3 heading, active layer must follow.
    const before = s.current;
    await page.evaluate(() => {
      const h = document.querySelector('[data-auto-story-heading="3"]');
      if (h) window.scrollTo({ top: h.getBoundingClientRect().top + window.scrollY - 80, behavior: 'instant' });
    });
    const morphed = await waitFor(page, () => {
      const p = document.querySelector('[data-auto-story]');
      const layer = p?.querySelector('.auto-story-layer.is-active');
      return Number(p?.dataset.autoStoryCurrent || 0) >= 3
        && Number(layer?.dataset.chapter || 0) >= 3;
    });
    await sleep(800); // morph transition settle
    s = await regularState(page);
    check(scope, 'morph chapter change on scroll', morphed && s.current > before,
      `chapter ${before} -> ${s.current}, layer=${s.layerChapter} "${s.layerTitle}"`);
    await checkOverflow(page, scope, 'story-morph');
    await shot(page, scope, 'morph');

    // Share chapter.
    const shareBtn = await page.$('[data-auto-story-share]');
    check(scope, 'Share chapter button found', Boolean(shareBtn));
    if (shareBtn) await tapOrClick(page, vp, shareBtn);
    const toasted = await waitFor(page, () => {
      const t = document.querySelector('.auto-story-toast.is-on');
      return Boolean(t && /mode=story|Chapter link copied/.test(t.textContent));
    }, null, 5000);
    const toastText = await page.evaluate(
      () => document.querySelector('.auto-story-toast')?.textContent?.trim() || '');
    const clip = await page.evaluate(async () => {
      try { return await navigator.clipboard.readText(); } catch { return ''; }
    });
    check(scope, 'Share chapter copies ?mode=story#chapter-N link',
      toasted && (clip
        ? shareLinkOk(clip, s.current)
        : shareLinkOk(toastText, s.current)),
      `toast="${toastText}" clipboard="${clip}"`
        + (clip ? '' : ' (clipboard empty — toast URL fallback)'));

    // Esc exits, place/pref updated.
    await page.keyboard.press('Escape');
    const exited = await waitFor(page, () => {
      const p = document.querySelector('[data-auto-story]');
      return p && getComputedStyle(p).display === 'none'
        && !document.body.classList.contains('deh-story-mode');
    });
    s = await regularState(page);
    check(scope, 'Esc exits Story to Read', exited && s.readPressed === 'true' && s.pref === 'read',
      `display=${s.panelDisplay} pref=${s.pref}`);
    await shot(page, scope, 'esc');

    // Preference persistence: Story survives reload, then Read does.
    const storyBtn2 = await page.$('[data-auto-mode="story"]');
    if (storyBtn2) await tapOrClick(page, vp, storyBtn2);
    await waitFor(page, () => document.querySelector('[data-auto-story]')?.classList.contains('is-story-open'));
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    const persistedStory = await waitFor(page, () => {
      const p = document.querySelector('[data-auto-story]');
      return p?.classList.contains('is-story-open') && getComputedStyle(p).display !== 'none';
    });
    check(scope, 'preference persists: Story reopened after reload', persistedStory);
    const readBtn = await page.$('[data-auto-mode="read"]');
    if (readBtn) await tapOrClick(page, vp, readBtn);
    await waitFor(page, () => {
      const p = document.querySelector('[data-auto-story]');
      return p && getComputedStyle(p).display === 'none';
    });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await waitFor(page, () => {
      const p = document.querySelector('[data-auto-story]');
      return p?.dataset.autoStoryInit === '1' || p?.classList.contains('is-enhanced');
    });
    s = await regularState(page);
    check(scope, 'preference persists: Read stays Read after reload',
      !s.panelVisible && s.panelDisplay === 'none' && s.pref === 'read');

    // Repeated toggle: visible state flips, toggle stays in view.
    for (let i = 0; i < 3; i += 1) {
      for (const m of ['story', 'read']) {
        const btn = await page.$(`[data-auto-mode="${m}"]`);
        if (btn) await tapOrClick(page, vp, btn);
        await sleep(500);
        const tv = await page.evaluate((mode) => {
          const bar = document.querySelector('[data-auto-mode-bar]');
          const r = bar?.getBoundingClientRect();
          const pressed = document.querySelector(`[data-auto-mode="${mode}"]`)?.getAttribute('aria-pressed');
          const panel = document.querySelector('[data-auto-story]');
          return { top: r ? Math.round(r.top) : null, bottom: r ? Math.round(r.bottom) : null,
            vh: window.innerHeight, pressed,
            storyOpen: panel?.classList.contains('is-story-open') };
        }, m);
        check(scope, `repeated toggle ${i + 1} -> ${m}: state flips, toggle in view`,
          tv.pressed === 'true' && tv.storyOpen === (m === 'story')
            && tv.top !== null && tv.bottom > 56 && tv.top < tv.vh,
          JSON.stringify(tv));
      }
    }
    await shot(page, scope, 'toggle-repeat');

    // Deep link landing (overrides Read preference).
    await page.goto(`${base}${REGULAR}?mode=story#chapter-2`,
      { waitUntil: 'domcontentloaded', timeout: 60000 });
    const landed = await waitFor(page, () => {
      const p = document.querySelector('[data-auto-story]');
      return p?.classList.contains('is-story-open')
        && Number(p?.dataset.autoStoryCurrent || 0) === 2;
    });
    await sleep(700);
    s = await regularState(page);
    const h2Top = await page.evaluate(() => {
      const h = document.querySelector('[data-auto-story-heading="2"]');
      return h ? Math.round(h.getBoundingClientRect().top) : null;
    });
    check(scope, '?mode=story#chapter-2 lands in Story at chapter 2',
      landed && s.panelVisible && h2Top !== null && h2Top > -300 && h2Top < vp.height,
      `current=${s.current} heading2Top=${h2Top}`);
    const codeVisible = await page.evaluate(() => {
      const art = document.querySelector('[data-auto-story] .auto-story-layer.is-active .auto-story-artifact');
      const fig = art?.querySelector('figure,.article-code,pre');
      const line = art?.querySelector('.article-code-line,.article-code-src,code');
      const op = (el) => (el ? getComputedStyle(el).opacity : null);
      return { text: (art?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 120),
        len: (art?.innerText || '').trim().length,
        figOpacity: op(fig), lineOpacity: op(line),
        armed: Boolean(art?.querySelector('.story-armed,.stage-armed,.qm-type')),
        h: art ? Math.round(art.getBoundingClientRect().height) : 0 };
    });
    check(scope, 'deeplink Chapter2 pinned Code renders final code immediately (no Replay)',
      codeVisible.len > 80 && codeVisible.figOpacity === '1'
        && codeVisible.lineOpacity === '1' && !codeVisible.armed && codeVisible.h > 40,
      JSON.stringify(codeVisible));
    await checkOverflow(page, scope, 'deeplink');
    await shot(page, scope, 'deeplink');
    await page.goto(`${base}${REGULAR}?chapter=2`,
      { waitUntil: 'domcontentloaded', timeout: 60000 });
    const landedQ = await waitFor(page, () => {
      const p = document.querySelector('[data-auto-story]');
      return p?.classList.contains('is-story-open')
        && Number(p?.dataset.autoStoryCurrent || 0) === 2;
    });
    await sleep(700);
    s = await regularState(page);
    check(scope, '?chapter=2 lands in Story at chapter 2',
      landedQ && s.panelVisible && s.current === 2, `current=${s.current}`);
    await shot(page, scope, 'deeplink-query');
    const totalCls = await cls(page);
    console.log(`ℹ️  [${scope}] CLS approx total (deeplink page) = ${totalCls.toFixed(3)}`);
  } catch (err) {
    check(scope, 'scenario completed without exception', false, err.message);
    await shot(page, scope, 'error');
  } finally {
    check(scope, 'no console/page errors', errors.length === 0, errorDetail(errors));
    await context.close().catch(() => {});
  }
}

// ---- flagship article (ScrollyStory) ---------------------------------------
async function flagshipState(page) {
  return page.evaluate(() => {
    const section = document.querySelector('.deh-scrolly');
    const wrap = section?.querySelector('.ds-stagewrap');
    const dots = section?.querySelector('.ds-dots');
    const activeLayer = wrap?.querySelector('.ds-stage-layer.ds-active');
    const modeBtns = [...(section?.querySelectorAll('.ds-mode button') || [])];
    const byText = (re) => modeBtns.find((b) => re.test(b.textContent || ''));
    return {
      hasSection: Boolean(section),
      hasModeBar: Boolean(section?.querySelector('.ds-mode')),
      isRead: section?.classList.contains('ds-read') || false,
      isAnim: section?.classList.contains('ds-anim') || false,
      hasStagewrap: Boolean(wrap),
      wrapVisible: Boolean(wrap && getComputedStyle(wrap).display !== 'none'
        && wrap.getBoundingClientRect().height > 0),
      wrapPosition: wrap ? getComputedStyle(wrap).position : null,
      dotsPosition: dots ? getComputedStyle(dots).position : null,
      inlineStages: section?.querySelectorAll('.ds-grid .ds-stage').length || 0,
      readPressed: byText(/Read/)?.getAttribute('aria-pressed'),
      storyPressed: byText(/Story/)?.getAttribute('aria-pressed'),
      activeIndex: activeLayer ? Number(activeLayer.dataset.dsIndex) : -1,
      progress: section?.querySelector('.ds-progress-count')?.textContent?.trim() || '',
      pref: (() => { try { return localStorage.getItem('deh-story-mode'); } catch { return null; } })(),
    };
  });
}

async function runFlagship(browser, base, vp) {
  const scope = `flagship-${vp.name}`;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = collectErrors(page, base);
  try {
    await setupPage(page, vp, base);
    await page.goto(base + FLAGSHIP, { waitUntil: 'domcontentloaded', timeout: 60000 });
    // Flagship preloads at idle; scroll the story into view to be sure
    // the gate has fired, then wait for the enhanced mode bar.
    await page.evaluate(() => document.querySelector('.deh-scrolly')
      ?.scrollIntoView({ block: 'start', behavior: 'instant' }));
    const enhanced = await waitFor(page,
      () => Boolean(document.querySelector('.deh-scrolly .ds-mode')));
    let s = await flagshipState(page);
    check(scope, 'flagship enhanced with Read/Story mode bar', enhanced && s.hasSection);
    check(scope, 'Read default: no sticky panel visible',
      s.isRead && !s.isAnim && !s.wrapVisible && s.dotsPosition === 'static',
      `ds-read=${s.isRead} stagewrap=${s.hasStagewrap} dots=${s.dotsPosition}`);
    check(scope, 'Read default: Read pressed, inline stages in flow',
      s.readPressed === 'true' && s.storyPressed === 'false' && s.inlineStages >= 3,
      `inlineStages=${s.inlineStages}`);
    const landingCls = await cls(page);
    if (PRERENDERED) {
      check(scope, 'CLS approx on landing <= 0.25', landingCls <= 0.25, `cls=${landingCls.toFixed(3)}`);
    } else {
      console.log(`ℹ️  [${scope}] CLS approx SPA-fallback landing = ${landingCls.toFixed(3)} (prerender absent; shell CLS contract untestable here)`);
    }
    await checkOverflow(page, scope, 'read');
    await shot(page, scope, 'read');

    const storyBtn = await findButton(page, '.deh-scrolly .ds-mode button', /Story/);
    check(scope, 'Story button found', Boolean(storyBtn));
    if (storyBtn) await tapOrClick(page, vp, storyBtn);
    const opened = await waitFor(page, () => {
      const sec = document.querySelector('.deh-scrolly');
      const wrap = sec?.querySelector('.ds-stagewrap');
      return sec?.classList.contains('ds-anim') && wrap
        && getComputedStyle(wrap).display !== 'none';
    });
    s = await flagshipState(page);
    check(scope, 'Story toggle opens sticky morph panel',
      opened && s.wrapVisible && s.wrapPosition === 'sticky',
      `position=${s.wrapPosition} pref=${s.pref}`);
    check(scope, 'Story toggle persists deh-story-mode=story',
      s.pref === 'story' && s.storyPressed === 'true');
    await sleep(700);
    await shot(page, scope, 'story');

    // Morph: scroll chapter 3 into the activation zone.
    const before = s.activeIndex;
    await page.evaluate(() => {
      const ch = document.querySelector('.ds-chapter[data-ds-index="2"]');
      if (ch) {
        window.scrollTo({
          top: ch.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.35,
          behavior: 'instant',
        });
      }
    });
    const morphed = await waitFor(page, () => {
      const layer = document.querySelector('.ds-stagewrap .ds-stage-layer.ds-active');
      return layer && Number(layer.dataset.dsIndex) >= 2;
    });
    await sleep(800);
    s = await flagshipState(page);
    check(scope, 'morph chapter change on scroll', morphed && s.activeIndex > before,
      `index ${before} -> ${s.activeIndex}, "${s.progress}"`);
    await checkOverflow(page, scope, 'story-morph');
    await shot(page, scope, 'morph');

    const pinned = await page.evaluate(() => {
      const wrap = document.querySelector('.ds-stagewrap');
      const dots = document.querySelector('.ds-dots');
      return { wrapH: wrap ? Math.round(wrap.getBoundingClientRect().height) : 0,
        dotsH: dots ? Math.round(dots.getBoundingClientRect().height) : 0,
        vh: window.innerHeight };
    });
    if (vp.width < 900) check(scope, 'pinned flagship dots+sheet <=45% viewport',
      pinned.wrapH + pinned.dotsH <= pinned.vh * 0.45, JSON.stringify(pinned));
    const toolsBtn = await findButton(page, '.deh-scrolly .ds-tools-btn', /Tools/);
    check(scope, 'Tools toggle visible', Boolean(toolsBtn));
    if (toolsBtn) await tapOrClick(page, vp, toolsBtn);
    let toolsOpened = await waitFor(page,
      () => document.querySelectorAll('.deh-scrolly .ds-tools button').length >= 5, null, 3000);
    if (!toolsOpened && toolsBtn) {
      await tapOrClick(page, vp, toolsBtn);
      toolsOpened = await waitFor(page,
        () => document.querySelectorAll('.deh-scrolly .ds-tools button').length >= 5, null, 3000);
    }
    await sleep(300);
    s = await flagshipState(page); // chapter may settle after tools scroll
    const dsToolsFit = await page.evaluate(() => {
      const sec = document.querySelector('.deh-scrolly');
      const sr = sec.getBoundingClientRect();
      const btns = [...sec.querySelectorAll('.ds-tools button')];
      return { n: btns.length,
        allInside: btns.every((b) => { const r = b.getBoundingClientRect();
          return r.left >= sr.left - 1 && r.right <= sr.right + 1 && r.height >= 44 && b.scrollWidth <= b.clientWidth + 1; }),
        labels: btns.map((b) => b.textContent.trim()).join(',') };
    });
    check(scope, 'flagship tools fully visible (no hidden scroller)',
      dsToolsFit.n >= 5 && dsToolsFit.allInside, JSON.stringify(dsToolsFit));
    s = await flagshipState(page); // chapter settles after tools scroll
    const shareBtn = await findButton(page, '.deh-scrolly .ds-tools button', /Share/);
    check(scope, 'Share chapter button found', Boolean(shareBtn));
    if (shareBtn) await tapOrClick(page, vp, shareBtn);
    const noted = await waitFor(page, () => {
      const n = document.querySelector('.ds-share-note');
      return Boolean(n && /mode=story|Chapter link copied/.test(n.textContent));
    }, null, 5000);
    const noteText = await page.evaluate(
      () => document.querySelector('.ds-share-note')?.textContent?.trim() || '');
    const clip = await page.evaluate(async () => {
      try { return await navigator.clipboard.readText(); } catch { return ''; }
    });
    const liveChapter = (await flagshipState(page)).activeIndex + 1;
    check(scope, 'Share chapter copies ?mode=story#chapter-N link',
      noted && (clip
        ? shareLinkOk(clip, liveChapter, true)
        : shareLinkOk(noteText, liveChapter, true)),
      `note="${noteText}" clipboard="${clip}"`
        + (clip ? '' : ' (clipboard empty — note URL fallback)'));

    await page.keyboard.press('Escape');
    const exited = await waitFor(page, () => {
      const sec = document.querySelector('.deh-scrolly');
      return sec?.classList.contains('ds-read') && !sec.querySelector('.ds-stagewrap');
    });
    s = await flagshipState(page);
    check(scope, 'Esc exits Story to Read', exited && s.readPressed === 'true' && s.pref === 'read',
      `ds-read=${s.isRead} pref=${s.pref}`);
    await shot(page, scope, 'esc');

    // Preference persistence both ways.
    const storyBtn2 = await findButton(page, '.deh-scrolly .ds-mode button', /Story/);
    if (storyBtn2) await tapOrClick(page, vp, storyBtn2);
    await waitFor(page, () => document.querySelector('.deh-scrolly')?.classList.contains('ds-anim'));
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.evaluate(() => document.querySelector('.deh-scrolly')
      ?.scrollIntoView({ block: 'start', behavior: 'instant' }));
    const persistedStory = await waitFor(page, () => {
      const sec = document.querySelector('.deh-scrolly');
      const wrap = sec?.querySelector('.ds-stagewrap');
      return sec?.classList.contains('ds-anim') && wrap
        && getComputedStyle(wrap).display !== 'none';
    });
    check(scope, 'preference persists: Story reopened after reload', persistedStory);
    const readBtn = await findButton(page, '.deh-scrolly .ds-mode button', /Read/);
    if (readBtn) await tapOrClick(page, vp, readBtn);
    await waitFor(page, () => document.querySelector('.deh-scrolly')?.classList.contains('ds-read'));
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.evaluate(() => document.querySelector('.deh-scrolly')
      ?.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await waitFor(page, () => Boolean(document.querySelector('.deh-scrolly .ds-mode')));
    s = await flagshipState(page);
    check(scope, 'preference persists: Read stays Read after reload',
      s.isRead && !s.wrapVisible && s.pref === 'read');

    for (let i = 0; i < 3; i += 1) {
      for (const m of ['Story', 'Read']) {
        const btn = await findButton(page, '.deh-scrolly .ds-mode button', new RegExp(m));
        if (btn) await tapOrClick(page, vp, btn);
        await sleep(500);
        const tv = await page.evaluate((label) => {
          const bar = document.querySelector('.deh-scrolly .ds-mode');
          const r = bar?.getBoundingClientRect();
          const btns = [...document.querySelectorAll('.deh-scrolly .ds-mode button')];
          const pressed = btns.find((b) => b.textContent.includes(label))?.getAttribute('aria-pressed');
          return { top: r ? Math.round(r.top) : null, bottom: r ? Math.round(r.bottom) : null,
            vh: window.innerHeight, pressed,
            ds: document.querySelector('.deh-scrolly')?.className };
        }, m);
        check(scope, `repeated toggle ${i + 1} -> ${m}: state flips, toggle in view`,
          tv.pressed === 'true'
            && (m === 'Story' ? /ds-anim/.test(tv.ds) : /ds-read/.test(tv.ds))
            && tv.top !== null && tv.bottom > 56 && tv.top < tv.vh,
          JSON.stringify(tv));
      }
    }
    await shot(page, scope, 'toggle-repeat');

    // Deep link landing (overrides Read preference).
    await page.goto(`${base}${FLAGSHIP}?mode=story#chapter-2`,
      { waitUntil: 'domcontentloaded', timeout: 60000 });
    const landed = await waitFor(page, () => {
      const sec = document.querySelector('.deh-scrolly');
      const layer = sec?.querySelector('.ds-stagewrap .ds-stage-layer.ds-active');
      return sec?.classList.contains('ds-anim') && layer
        && Number(layer.dataset.dsIndex) === 1;
    }, null, 20000);
    await sleep(800);
    s = await flagshipState(page);
    const ch2Top = await page.evaluate(() => {
      const ch = document.querySelector('.ds-chapter[data-ds-index="1"]');
      return ch ? Math.round(ch.getBoundingClientRect().top) : null;
    });
    check(scope, '?mode=story#chapter-2 lands in Story at chapter 2',
      landed && s.wrapVisible && ch2Top !== null && ch2Top > -400 && ch2Top < vp.height,
      `activeIndex=${s.activeIndex} chapter2Top=${ch2Top} "${s.progress}"`);
    await checkOverflow(page, scope, 'deeplink');
    await shot(page, scope, 'deeplink');
    await page.goto(`${base}${FLAGSHIP}?chapter=2`,
      { waitUntil: 'domcontentloaded', timeout: 60000 });
    const landedQ = await waitFor(page, () => {
      const sec = document.querySelector('.deh-scrolly');
      const layer = sec?.querySelector('.ds-stagewrap .ds-stage-layer.ds-active');
      return sec?.classList.contains('ds-anim') && layer
        && Number(layer.dataset.dsIndex) === 1;
    }, null, 20000);
    await sleep(800);
    s = await flagshipState(page);
    check(scope, '?chapter=2 lands in Story at chapter 2',
      landedQ && s.activeIndex === 1, `activeIndex=${s.activeIndex} "${s.progress}"`);
    await shot(page, scope, 'deeplink-query');
    const totalCls = await cls(page);
    console.log(`ℹ️  [${scope}] CLS approx total (deeplink page) = ${totalCls.toFixed(3)}`);
  } catch (err) {
    check(scope, 'scenario completed without exception', false, err.message);
    await shot(page, scope, 'error');
  } finally {
    check(scope, 'no console/page errors', errors.length === 0, errorDetail(errors));
    await context.close().catch(() => {});
  }
}


// ---- chrome: terminal / theme / code copy / search / nav -------------------
async function runChrome(browser, base, vp, theme) {
  const scope = `chrome-${vp.name}-${theme}`;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = collectErrors(page, base);
  try {
    await setupPage(page, vp, base, theme);
    await page.goto(`${base}/`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const termReady = await waitFor(page, () => document.querySelectorAll('.deh-term-tab').length >= 2);
    check(scope, 'terminal tabs present', termReady);
    check(scope, `html.dark matches theme=${theme}`,
      await page.evaluate(() => document.documentElement.classList.contains('dark')) === (theme === 'dark'));
    await page.evaluate(() => document.querySelector('.deh-term-tab')
      ?.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await sleep(400);
    const tabs = await page.$$('.deh-term-tabbar .deh-term-tab');
    // Two terminals may render on home; scope assertions to the
    // first tablist's tabs (aria-selected set), tap its 2nd tab.
    const firstBarTabs = await page.evaluateHandle(() => {
      const bar = [...document.querySelectorAll('.deh-term-tabbar')]
        .find((b) => b.querySelector('.deh-term-tab[aria-selected]'));
      return bar ? [...bar.querySelectorAll('.deh-term-tab')] : [];
    });
    const scopedTabs = await firstBarTabs.getProperties()
      .then((props) => [...props.values()].map((h) => h.asElement()).filter(Boolean));
    const panelBefore = await page.evaluate(() => {
      const bar = [...document.querySelectorAll('.deh-term-tabbar')]
        .find((b) => b.querySelector('.deh-term-tab[aria-selected]'));
      const panel = bar?.closest('.deh-term-ide')?.querySelector('#deh-term-panel')
        || document.querySelector('#deh-term-panel');
      return panel?.textContent?.slice(0, 400);
    });
    // Terminal may auto-rotate; tap a tab that is not already selected.
    const targetIdx = await page.evaluate(() => {
      const bar = [...document.querySelectorAll('.deh-term-tabbar')]
        .find((b) => b.querySelector('.deh-term-tab[aria-selected]'));
      const tabs2 = [...bar.querySelectorAll('.deh-term-tab')];
      const cur = tabs2.findIndex((t) => t.getAttribute('aria-selected') === 'true');
      return (cur + 1) % tabs2.length;
    });
    await tapOrClick(page, vp, scopedTabs[targetIdx] || tabs[1]);
    await sleep(500);
    const tabState = await page.evaluate(() => ({
      selected: [...[...document.querySelectorAll('.deh-term-tabbar')]
        .find((b) => b.querySelector('.deh-term-tab[aria-selected]'))
        .querySelectorAll('.deh-term-tab')].map((t) => t.getAttribute('aria-selected')),
      panel: (() => {
        const bar = [...document.querySelectorAll('.deh-term-tabbar')]
          .find((b) => b.querySelector('.deh-term-tab[aria-selected]'));
        const panel = bar?.closest('.deh-term-ide')?.querySelector('#deh-term-panel')
          || document.querySelector('#deh-term-panel');
        return panel?.textContent?.slice(0, 400);
      })(),
      label: document.querySelector('.deh-term-tab[aria-selected="true"]')?.getAttribute('aria-label'),
    }));
    check(scope, 'terminal tab switch selects + swaps panel',
      tabState.selected[targetIdx] === 'true'
        && tabState.selected.filter((v) => v === 'true').length === 1
        && tabState.panel !== panelBefore,
      JSON.stringify(tabState.selected) + ` ${tabState.label} target=${targetIdx}`);
    // Arrow-key tab navigation.
    await page.evaluate(() => document.querySelector('.deh-term-tab[aria-selected="true"]')?.focus());
    await page.keyboard.press('ArrowRight');
    await sleep(400);
    const arrowState = await page.evaluate(() => ({
      selectedIdx: [...[...document.querySelectorAll('.deh-term-tabbar')]
        .find((b) => b.querySelector('.deh-term-tab[aria-selected]'))
        .querySelectorAll('.deh-term-tab')]
        .findIndex((t) => t.getAttribute('aria-selected') === 'true'),
      focused: document.activeElement?.classList.contains('deh-term-tab'),
    }));
    check(scope, 'terminal ArrowRight moves tab + focus',
      arrowState.selectedIdx === (targetIdx + 1) % 3 && arrowState.focused, JSON.stringify(arrowState));
    // Run replay: button flips to Stop or Done, terminal lines appear.
    const runBtn = await findButton(page, 'button', /^(▶\s*)?Run$|Run /);
    const runHandle = await page.$('button[aria-label^="Run "]');
    check(scope, 'terminal Run button found', Boolean(runHandle || runBtn));
    if (runHandle) await tapOrClick(page, vp, runHandle);
    const ran = await waitFor(page, () => {
      const btn = document.querySelector('button[aria-label^="Stop "], button[aria-label^="Run "]');
      const pane = document.querySelector('.deh-term-pane');
      return /Stop|Done/.test(btn?.textContent || '')
        || (pane && pane.textContent.trim().length > 0);
    }, null, 6000);
    await sleep(600);
    const runState = await page.evaluate(() => ({
      btn: document.querySelector('button[aria-label^="Stop "], button[aria-label^="Run "]')?.textContent?.trim(),
      pane: document.querySelector('.deh-term-pane')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 160),
      sr: document.querySelector('.deh-term-sr')?.textContent?.trim(),
    }));
    check(scope, 'terminal Run replays (Stop/Done + output lines)',
      ran && (runState.pane?.length > 0 || /Stop|Done/.test(runState.btn || '')),
      JSON.stringify(runState));
    const stopHandle = await page.$('button[aria-label^="Stop "]');
    if (stopHandle) { await tapOrClick(page, vp, stopHandle); await sleep(400); }
    // Copy tab file.
    const copyHandle = await page.$('button[aria-label^="Copy "]');
    check(scope, 'terminal Copy button found', Boolean(copyHandle));
    if (copyHandle) await tapOrClick(page, vp, copyHandle);
    await sleep(600);
    const copyState = await page.evaluate(async () => ({
      btn: document.querySelector('button[aria-label^="Copy "]')?.textContent?.trim(),
      clip: await navigator.clipboard.readText().catch(() => ''),
    }));
    check(scope, 'terminal Copy reports Copied (clipboard when readable)',
      /Copied/.test(copyState.btn || '') && copyState.clip.length > 0,
      `btn="${copyState.btn}" clipLen=${copyState.clip.length}`);
    await shot(page, scope, 'terminal');

    // Theme toggle flips + persists.
    const themeBtn = await page.evaluateHandle(() => [...document.querySelectorAll('[data-deh-theme-toggle-react], button[aria-label^="Switch to"]')]
      .find((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden'
        && b.getBoundingClientRect().width > 0) || null)
      .then((h) => h.asElement());
    check(scope, 'theme toggle found', Boolean(themeBtn));
    const darkBefore = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    if (themeBtn) await tapOrClick(page, vp, themeBtn);
    await sleep(900); // eclipse transition settles
    const darkAfter = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    check(scope, 'theme toggle flips html.dark', darkAfter === !darkBefore,
      `${darkBefore} -> ${darkAfter}`);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(1200);
    check(scope, 'theme choice persists across reload',
      await page.evaluate(() => document.documentElement.classList.contains('dark')) === darkAfter);
    // Restore requested theme for search/nav shots.
    await page.evaluate((t) => { try { localStorage.setItem('deh-theme', t); } catch { /* ignore */ } }, theme);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(1200);

    // Search Ctrl+K opens, input focused, Esc closes + focus returns.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.keyboard.down('Control');
    await page.keyboard.press('k');
    await page.keyboard.up('Control');
    const searchOpen = await waitFor(page, () => {
      const dlg = document.querySelector('[role="dialog"] input, input[type="search"], [class*="search"] input');
      return Boolean(dlg && dlg.getClientRects().length);
    }, null, 6000);
    await sleep(500);
    const searchState = await page.evaluate(() => ({
      focusedTag: document.activeElement?.tagName,
      focusedType: document.activeElement?.getAttribute('type'),
      placeholder: document.activeElement?.getAttribute('placeholder'),
    }));
    check(scope, 'Ctrl+K opens search with input focused',
      searchOpen && searchState.focusedTag === 'INPUT', JSON.stringify(searchState));
    await shot(page, scope, 'search');
    await page.keyboard.press('Escape');
    await sleep(600);
    const searchClosed = await page.evaluate(() => {
      const inputs = [...document.querySelectorAll('[role="dialog"] input')];
      return inputs.every((i) => !i.getClientRects().length);
    });
    check(scope, 'Esc closes search', searchClosed);

    // Nav: mobile menu / desktop Sections, Esc closes + focus returns.
    if (vp.isMobile) {
      const menuBtn = await page.$('button[aria-label="Open menu"]');
      check(scope, 'mobile menu button found', Boolean(menuBtn));
      if (menuBtn) await tapOrClick(page, vp, menuBtn);
      await sleep(600);
      const open = await page.evaluate(() => ({
        expanded: document.querySelector('button[aria-controls="mobile-menu"]')?.getAttribute('aria-expanded'),
        panel: Boolean(document.querySelector('#mobile-menu')),
      }));
      check(scope, 'mobile menu opens (aria-expanded)', open.expanded === 'true' && open.panel,
        JSON.stringify(open));
      await shot(page, scope, 'nav');
      await page.keyboard.press('Escape');
      await sleep(600);
      const closed = await page.evaluate(() => ({
        panel: Boolean(document.querySelector('#mobile-menu')),
        focusLabel: document.activeElement?.getAttribute('aria-label'),
      }));
      check(scope, 'Esc closes mobile menu, focus returns to menu button',
        !closed.panel && /menu/i.test(closed.focusLabel || ''), JSON.stringify(closed));
    } else {
      const sectionsBtn = await findButton(page, 'header button', /^Sections/);
      check(scope, 'desktop Sections button found', Boolean(sectionsBtn));
      if (sectionsBtn) await tapOrClick(page, vp, sectionsBtn);
      await sleep(600);
      const open = await page.evaluate(() => ({
        expanded: document.querySelector('button[aria-controls="sections-panel"]')?.getAttribute('aria-expanded'),
        panel: Boolean(document.querySelector('#sections-panel')),
      }));
      check(scope, 'Sections panel opens (aria-expanded)', open.expanded === 'true' && open.panel,
        JSON.stringify(open));
      await shot(page, scope, 'nav');
      await page.keyboard.press('Escape');
      await sleep(600);
      const closed = await page.evaluate(() => ({
        panel: Boolean(document.querySelector('#sections-panel')),
        focusText: document.activeElement?.textContent?.trim().slice(0, 30),
      }));
      check(scope, 'Esc closes Sections, focus returns to Sections button',
        !closed.panel && /Sections/.test(closed.focusText || ''), JSON.stringify(closed));
    }

    // Code copy on the regular article.
    await page.goto(`${base}${REGULAR}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const codeBtnReady = await waitFor(page,
      () => Boolean(document.querySelector('button[aria-label="Copy code to clipboard"]')), null, 25000);
    check(scope, 'article code copy button present', codeBtnReady);
    if (codeBtnReady) {
      const codeBtn = await page.$('button[aria-label="Copy code to clipboard"]');
      await tapOrClick(page, vp, codeBtn);
      await sleep(700);
      const codeCopy = await page.evaluate(async () => ({
        clip: await navigator.clipboard.readText().catch(() => ''),
        labels: [...document.querySelectorAll('button')]
          .map((b) => b.textContent.trim()).filter((t) => /Copied|Copy/.test(t)).slice(0, 4),
      }));
      check(scope, 'code copy writes code to clipboard',
        codeCopy.clip.length > 20, `clipLen=${codeCopy.clip.length} labels=${codeCopy.labels.join(',')}`);
    }
    await checkOverflow(page, scope, 'article');
  } catch (err) {
    check(scope, 'chrome scenario completed', false, err.message);
    await shot(page, scope, 'error');
  } finally {
    check(scope, 'no console/page errors', errors.length === 0, errorDetail(errors));
    await context.close().catch(() => {});
  }
}

// ---- regression surfaces ----------------------------------------------------
const REGRESSION_ROUTES = [
  ['home', '/'], ['tools', '/tools/'], ['article', REGULAR],
  ['flagship', FLAGSHIP], ['interview', '/interview-prep/'],
  ['practice', '/practice/'], ['compare', '/compare/'], ['how-to', '/how-to/'],
];
async function runRegression(browser, base, vp, theme) {
  for (const [name, route] of REGRESSION_ROUTES) {
    const scope = `regression-${name}-${vp.name}-${theme}`;
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    const errors = collectErrors(page, base);
    try {
      await setupPage(page, vp, base, theme);
      await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 60000 });
      let mainReady = await waitFor(page, () => (document.querySelector('main')?.innerText || '').trim().length > 200,
        null, 25000);
      if (!mainReady) {
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
        mainReady = await waitFor(page, () => (document.querySelector('main')?.innerText || '').trim().length > 200,
          null, 25000);
      }
      await sleep(1200);
      const info = await page.evaluate(() => ({
        title: document.title,
        h1: document.querySelector('h1')?.textContent?.trim().slice(0, 80) || '',
        mainText: (document.querySelector('main')?.innerText || '').trim().length,
        dark: document.documentElement.classList.contains('dark'),
        errorPage: /Error Loading|Page Not Found|404/.test(document.querySelector('h1')?.textContent || ''),
      }));
      check(scope, 'renders content (h1 + main, not error page)',
        info.h1.length > 0 && info.mainText > 200 && !info.errorPage,
        `h1="${info.h1}" mainLen=${info.mainText}`);
      check(scope, `html.dark matches theme=${theme}`, info.dark === (theme === 'dark'));
      await checkOverflow(page, scope, 'load');
      await shot(page, scope, 'load');
    } catch (err) {
      check(scope, 'regression load completed', false, err.message);
      await shot(page, scope, 'error');
    } finally {
      check(scope, 'no console/page errors', errors.length === 0, errorDetail(errors));
      await context.close().catch(() => {});
    }
  }
}

// ---- page setup / error collection -----------------------------------------
function collectErrors(page, base) {
  const errors = [];
  errors.filteredNoise = 0;
  // Pageerrors are never filtered: a thrown B+C defect must fail.
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    const url = msg.location()?.url || '';
    if (/favicon/.test(url)) return;
    // External noise this harness creates itself: setupPage aborts
    // every non-local request, so the app's WordPress API calls
    // (app.dataengineerhub.blog/wp-json/...) always fail here, and
    // the wordpressApi / related-posts / categories handlers log
    // them. Those are not B+C defects. The filter is label-scoped
    // to those WP network failures (plus browser-level failed
    // resource loads for external / wp-json URLs, e.g. fonts or
    // analytics blocked offline); every other console error, local
    // or not, still fails the check. Filtered lines are counted and
    // reported in the check detail, not silently dropped.
    const wpApiNoise = /API Request failed:/.test(text)
      || /Error fetching related posts|Could not fetch related posts/.test(text)
      || /Error fetching categories|Category resolution failed|Error getting category ID/.test(text)
      || (/Failed to load resource/.test(text)
        && (url.includes('/wp-json/') || text.includes('/wp-json/')
          || (url && !url.startsWith(base))));
    if (wpApiNoise) { errors.filteredNoise += 1; return; }
    errors.push(`console: ${text}${url ? ` (${url})` : ''}`);
  });
  return errors;
}
function errorDetail(errors) {
  const parts = errors.slice(0, 3);
  if (errors.filteredNoise) {
    parts.push(`filtered ${errors.filteredNoise} external WP API console error(s)`);
  }
  return parts.join(' | ');
}
async function setupPage(page, vp, base, theme = 'light') {
  await page.setViewport({
    width: vp.width, height: vp.height,
    isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: 1,
  });
  await page.emulateMediaFeatures([
    { name: 'prefers-reduced-motion', value: 'no-preference' },
    { name: 'prefers-color-scheme', value: theme },
  ]);
  await page.evaluateOnNewDocument((t) => {
    try { if (!localStorage.getItem('deh-theme')) localStorage.setItem('deh-theme', t); } catch { /* ignore */ }
  }, theme);
  // Deterministic + fast: only the local dist origin may load.
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (answerWpRequest(req)) return; // offline seed article payload
    if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) req.continue();
    else req.abort().catch(() => {});
  });
  await page.evaluateOnNewDocument(() => {
    window.__bcCls = 0;
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) window.__bcCls += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch { /* CLS approx unavailable */ }
  });
  try {
    await page.browserContext().overridePermissions(base, ['clipboard-read', 'clipboard-write']);
  } catch { /* share check falls back to toast/note text */ }
}

// ---- main --------------------------------------------------------------------
const { server, base } = process.env.BC_BASE_URL
  ? { server: null, base: process.env.BC_BASE_URL.replace(/\/$/, '') }
  : await serveDist();
console.log(`verifyBcInteraction: serving ${DIST} at ${base}`);
console.log(`screenshots -> ${SHOTS}`);
let browser;
try {
  browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });
} catch (err) {
  console.error(`❌ puppeteer launch failed (${err.message})`);
  server?.close();
  process.exit(2);
}
try {
  for (const vp of VIEWPORTS) {
    await runRegular(browser, base, vp);
    await runFlagship(browser, base, vp);
  }
  const themes = (process.env.BC_THEMES || 'light,dark').split(',');
  for (const theme of themes) {
    for (const vp of VIEWPORTS) {
      await runChrome(browser, base, vp, theme);
      await runRegression(browser, base, vp, theme);
    }
  }
} finally {
  await browser.close().catch(() => {});
  server?.close();
}
console.log(`\nverifyBcInteraction: ${passed} passed, ${failed} failed`);
if (failures.length) {
  console.log('Failures:');
  for (const f of failures) console.log(`  ❌ ${f}`);
}
process.exit(failed ? 1 : 0);
