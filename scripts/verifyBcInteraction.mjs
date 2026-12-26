#!/usr/bin/env node
// scripts/verifyBcInteraction.mjs — REPURPOSED (26 Dec 2026, Story
// removal; filename kept, snapshot push cannot delete files).
// Was the B+C hybrid proof; now the Read+Diagram article proof plus
// the salvaged chrome suite:
//
//   Articles (regular + former flagship) x mobile390/desktop1440:
//   Read default with inline stages in flow, exact mode-bar labels
//   [Read, ◈ Diagram], NO Story button/panel/scrolly (negative
//   assertions), Diagram tap opens / Read tap closes / Esc closes,
//   legacy ?mode=story#chapter-2 and ?chapter=2 deeplinks land in
//   Read at the chapter heading, saved deh-story-mode=story cannot
//   resurrect Story, inline Chapter1 table fit, stage width parity,
//   CLS approx, no horizontal overflow, console/page errors.
//   Chrome salvage: terminal tabs/Run/Copy, theme toggle persist,
//   Ctrl+K search, mobile menu / Sections nav Esc+focus, article
//   code copy. Regression routes render h1+main in both themes.
//
// NOT wired into build:verify — headless browser + static server is
// too heavy for every build. Run manually AFTER a rebuild (never
// against a stale dist):
//   npm run build && node scripts/verifyBcInteraction.mjs
// Env overrides: BC_DIST, BC_PORT, BC_SHOTS, BC_BASE_URL (skip the
// built-in static server), BC_REGULAR_PATH, BC_FLAGSHIP_PATH.
// Screenshots default to ../deh-bc-fix-screenshots. Exit 1 on any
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
    'src/motion/livingDiagram.js', 'src/utils/articleAutoStory.js',
    'src/pages/ArticlePage.jsx', 'src/magazine.css',
  ];
  const srcMtime = Math.max(...srcFiles
    .map((f) => { try { return fs.statSync(path.join(root, f)).mtimeMs; } catch { return 0; } }));
  if (srcMtime > distMtime) {
    console.log('⚠️  STALE? Read/Diagram sources are newer than dist article HTML — rebuild before trusting a pass');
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
// ---- article: Read + Diagram only ------------------------------------------
async function articleState(page) {
  return page.evaluate(() => {
    const bar = document.querySelector('[data-auto-mode-bar]')
      || document.querySelector('[data-auto-mode="read"]')?.closest('div,nav,section');
    const host = document.querySelector('[data-living-diagram-host]');
    return {
      hasBar: Boolean(bar),
      labels: bar ? [...bar.querySelectorAll('button')]
        .filter((b) => b.getClientRects().length)
        .map((b) => b.textContent.trim()) : [],
      readPressed: document.querySelector('[data-auto-mode="read"]')
        ?.getAttribute('aria-pressed'),
      diagramPressed: document.querySelector('[data-living-diagram-toggle]')
        ?.getAttribute('aria-pressed'),
      diagramToggles: document.querySelectorAll('[data-living-diagram-toggle]').length,
      storyChrome: !!document.querySelector(
        '[data-auto-mode="story"], aside[data-auto-story], .auto-story-tools')
        || document.body.classList.contains('deh-story-mode')
        || document.documentElement.classList.contains('deh-boot-story'),
      hostOpen: !!host && !host.hidden && host.classList.contains('is-open'),
      nodes: document.querySelectorAll('.ld-node').length,
      inlineStages: document.querySelectorAll('[data-inline-stage], .ds-stage').length,
      inlineBars: document.querySelectorAll('.inline-stage-bar').length,
      barPointerEvents: bar ? getComputedStyle(bar).pointerEvents : null,
      url: window.location.href,
      pref: (() => { try { return localStorage.getItem('deh-story-mode'); } catch { return null; } })(),
    };
  });
}

async function runArticle(browser, base, vp, surface, route) {
  const scope = `${surface}-${vp.name}`;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = collectErrors(page, base);
  try {
    await setupPage(page, vp, base);
    // A saved Story preference must not resurrect Story.
    await page.evaluateOnNewDocument(() => {
      try { localStorage.setItem('deh-story-mode', 'story'); } catch { /* ignore */ }
    });
    await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const ready = await waitFor(page, () => !!document.querySelector('[data-auto-mode="read"]')
      && !!document.querySelector('[data-living-diagram-toggle]'));
    await sleep(800);
    let s = await articleState(page);
    check(scope, 'mode bar present with exact labels [Read, ◈ Diagram]',
      ready && s.hasBar
      && JSON.stringify(s.labels) === JSON.stringify(['▤ Read', '◈ Diagram']),
      `labels=${JSON.stringify(s.labels)}`);
    check(scope, 'Read default: Read pressed, diagram closed, inline stages in flow',
      s.readPressed === 'true' && s.diagramPressed === 'false'
      && !s.hostOpen && s.inlineStages >= 1,
      `inlineStages=${s.inlineStages} bars=${s.inlineBars}`);
    check(scope, 'no Story chrome (button/panel/scrolly/boot) despite saved pref',
      !s.storyChrome && s.diagramToggles === 1,
      `storyChrome=${s.storyChrome} toggles=${s.diagramToggles} pref=${s.pref}`);
    check(scope, 'pointer-events: mode bar clickable', s.barPointerEvents !== 'none',
      `bar=${s.barPointerEvents}`);
    const landingCls = await cls(page);
    if (PRERENDERED) {
      check(scope, 'CLS approx on landing <= 0.25', landingCls <= 0.25, `cls=${landingCls.toFixed(3)}`);
    } else {
      console.log(`ℹ️  [${scope}] CLS approx SPA-fallback landing = ${landingCls.toFixed(3)} (prerender absent; shell CLS contract untestable here)`);
    }
    if (surface === 'regular') {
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
    }
    const stageFit = await page.evaluate(() => {
      const pairs = [...document.querySelectorAll('.inline-stage-bar')]
        .filter((bar) => !bar.parentElement?.classList.contains('inline-beat'))
        .map((bar) => {
          const stage = bar.nextElementSibling;
          if (!stage) return null;
          return { bar: bar.offsetWidth, stage: stage.offsetWidth,
            dl: Math.abs(bar.offsetLeft - stage.offsetLeft) };
        }).filter(Boolean);
      if (!pairs.length) {
        // Flagship worked example: chapter/stage grid pair widths.
        const chapter = document.querySelector('.ds-chapter');
        const stage = document.querySelector('.ds-stage');
        if (chapter && stage) pairs.push({ bar: chapter.offsetWidth, stage: stage.offsetWidth,
          dl: Math.abs(chapter.offsetLeft - stage.offsetLeft) });
      }
      return { pairs, docSW: document.documentElement.scrollWidth, iw: window.innerWidth };
    });
    check(scope, 'inline stage body width = header bar width',
      stageFit.pairs.length >= 1
        && stageFit.pairs.every((x) => Math.abs(x.bar - x.stage) <= 2 && x.dl <= 2),
      JSON.stringify(stageFit));
    await checkOverflow(page, scope, 'read');
    await shot(page, scope, 'read');

    // Diagram tap opens; Read tap closes; Esc closes.
    await tapOrClick(page, vp, await page.$('[data-living-diagram-toggle]'));
    const opened = await waitFor(page, () => document.querySelectorAll('.ld-node').length >= 3
      && !document.querySelector('[data-living-diagram-host]')?.hidden);
    s = await articleState(page);
    check(scope, 'tap Diagram opens atlas, Read unpressed (exactly one), URL diagram=1',
      opened && s.hostOpen && s.nodes >= 3 && s.url.includes('diagram=1')
      && s.readPressed === 'false' && s.diagramPressed === 'true' && !s.storyChrome,
      `nodes=${s.nodes} url=${s.url}`);
    await shot(page, scope, 'diagram');
    await tapOrClick(page, vp, await page.$('[data-auto-mode="read"]'));
    await sleep(600);
    s = await articleState(page);
    check(scope, 'tap Read closes diagram, URL drops diagram=',
      !s.hostOpen && !s.url.includes('diagram=') && s.readPressed === 'true'
      && s.diagramPressed === 'false', `url=${s.url}`);
    await tapOrClick(page, vp, await page.$('[data-living-diagram-toggle]'));
    await waitFor(page, () => document.querySelectorAll('.ld-node').length >= 3
      && !document.querySelector('[data-living-diagram-host]')?.hidden);
    await page.keyboard.press('Escape');
    await sleep(500);
    s = await articleState(page);
    check(scope, 'Esc closes diagram, Read stays',
      !s.hostOpen && s.readPressed === 'true' && !s.storyChrome);
    await checkOverflow(page, scope, 'diagram-close');

    // Legacy deeplinks land in Read at the chapter heading.
    for (const [label, qs] of [
      ['?mode=story#chapter-2', '?mode=story#chapter-2'],
      ['?chapter=2', '?chapter=2'],
    ]) {
      await page.goto(`${base}${route}${qs}`,
        { waitUntil: 'domcontentloaded', timeout: 60000 });
      await sleep(1500);
      s = await articleState(page);
      // Chapter-2 heading: flagship/mini chapters are .ds-chapter
      // blocks (heading is a <p>, id ds-<slug>-ch-2, #chapter-2
      // anchor inside) nested under a prose h2 section — the old
      // [...h2][1] fallback measured that section heading ~1.1k px
      // above the correctly landed chapter and reported a false
      // overshoot (-1165/-936 while the chapter block sat at
      // 68/78 and its heading at 152/173). Regular articles have
      // no .ds-chapter; their chapter 2 is the second h2.
      const landing = await page.evaluate(() => {
        const dsHeading = document.querySelector(
          '.ds-chapter[data-ds-index="1"] .ds-chapter-heading');
        const h = dsHeading || document.querySelector(
          '[data-chapter-heading="2"], [data-auto-story-heading="2"]')
          || [...document.querySelectorAll('h2')][1];
        const block = document.querySelector('.ds-chapter[data-ds-index="1"]');
        return {
          headingTop: h ? Math.round(h.getBoundingClientRect().top) : null,
          headingText: h ? h.textContent.trim().slice(0, 60) : null,
          chapterTop: block ? Math.round(block.getBoundingClientRect().top) : null,
        };
      });
      check(scope, `legacy ${label} lands Read at chapter 2, no Story, URL normalised`,
        s.readPressed === 'true' && !s.storyChrome && !s.hostOpen
        && !/[?&]mode=/.test(s.url)
        && landing.headingTop !== null
        && landing.headingTop >= 60 && landing.headingTop <= 200,
        `heading2Top=${landing.headingTop} chapterTop=${landing.chapterTop} `
        + `heading="${landing.headingText}" url=${s.url}`);
      await checkOverflow(page, scope, `deeplink ${label}`);
    }
    await shot(page, scope, 'legacy-deeplink');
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
    // them. Those are not Read/Diagram defects. The filter is label-scoped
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
    await runArticle(browser, base, vp, 'regular', REGULAR);
    await runArticle(browser, base, vp, 'flagship', FLAGSHIP);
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
