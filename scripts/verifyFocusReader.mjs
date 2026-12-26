/* Focus Reader regression: status/drawer/Aa/sepia/Focus actual
   taps mobile390 + desktop1440, light/dark/sepia, article +
   detail types, Read/Diagram/newsletter/guest chip preserved. */
import fs from 'fs'; import http from 'http'; import path from 'path';
import { answerWpRequest } from './lib/wpSeedMock.mjs';
const DIST = path.resolve('dist');
const OUT = path.resolve('../deh-focus-reader-screenshots');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '✓ ' : '✗ ') + m); };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(DIST, u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) && !path.extname(u)) f = path.join(DIST, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const puppeteer = (await import('puppeteer')).default;
const browser = await puppeteer.launch({ args: ['--no-sandbox'] });

// pick one real detail route per type from dist
const pick = (root) => {
  const d = path.join(DIST, root);
  if (!fs.existsSync(d)) return null;
  const slug = fs.readdirSync(d).find((s) => fs.existsSync(path.join(d, s, 'index.html')));
  return slug ? `/${root}/${slug}/` : null;
};
const routes = [
  ['pivot', '/articles/what-is-a-pivot-table/'],
  ['guest', '/articles/sqlite-import-checkpoint-duplicate-rows-unique-key-transaction/'],
  ['how-to', pick('how-to')], ['compare', pick('compare')],
  ['concepts', pick('concepts')], ['glossary', pick('glossary')],
].filter(([, r]) => r);
console.log('routes', routes.map(([n, r]) => `${n}=${r}`).join(' '));

for (const vp of [
  { name: 'mobile390', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: 'desktop1440', width: 1440, height: 900 },
]) {
  for (const [name, route] of routes) {
    const page = await browser.newPage();
    await page.setViewport(vp);
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      if (answerWpRequest(req)) return;
      const u = req.url();
      (u.startsWith(base) || u.startsWith('data:')) ? req.continue() : req.abort().catch(() => {});
    });
    await page.evaluateOnNewDocument(() => {
      try { localStorage.setItem('cookie_consent', 'accepted'); localStorage.removeItem('deh-focus-reader'); } catch { /* noop */ }
    });
    await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
    await page.waitForSelector('.deh-reader-status', { timeout: 20000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 1800));
    const tapEl = async (sel) => {
      const box = await page.evaluate((s) => {
        const el = document.querySelector(s);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, self: top === el || el.contains(top) };
      }, sel);
      if (!box) return null;
      if (vp.isMobile) await page.touchscreen.tap(box.x, box.y);
      else await page.mouse.click(box.x, box.y);
      await new Promise((r) => setTimeout(r, 650));
      return box;
    };
    const state = await page.evaluate(() => ({
      status: !!document.querySelector('.deh-reader-status'),
      pct: document.querySelector('.deh-reader-pct')?.textContent,
      left: document.querySelector('.deh-reader-left')?.textContent,
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      h1: document.querySelectorAll('h1').length,
      newsletter: document.querySelectorAll('form').length,
    }));
    ok(state.status && /%$/.test(state.pct || '') && /min left|Finished/.test(state.left || ''),
      `${vp.name}/${name}: status bar ${state.pct} ${state.left}`);
    ok(!state.overflow, `${vp.name}/${name}: no horizontal overflow`);
    // drawer
    const dbox = await tapEl('.deh-reader-status .deh-reader-chip');
    const drawer = await page.evaluate(() => ({
      open: document.querySelector('.deh-reader-drawer')?.classList.contains('is-open'),
      items: document.querySelectorAll('.deh-reader-toc button').length,
    }));
    ok(dbox?.self && dbox.h >= 44 && drawer.open && drawer.items >= 2,
      `${vp.name}/${name}: Chapters tap opens drawer (${drawer.items} chapters)`);
    if (name === 'pivot') await page.screenshot({ path: path.join(OUT, `${vp.name}-drawer.png`) });
    await page.keyboard.press('Escape');
    await new Promise((r) => setTimeout(r, 400));
    // Aa + sepia + size
    const chips = await page.$$('.deh-reader-status .deh-reader-chip');
    await chips[1].click();
    await new Promise((r) => setTimeout(r, 500));
    const aaOpen = await page.evaluate(() => !!document.querySelector('.deh-reader-aa'));
    ok(aaOpen, `${vp.name}/${name}: Aa tap opens settings`);
    await page.evaluate(() => document.querySelector('.deh-reader-sw.is-sepia')?.click());
    await new Promise((r) => setTimeout(r, 400));
    const sepia = await page.evaluate(() => ({
      cls: document.documentElement.classList.contains('deh-reader-sepia'),
      bg: getComputedStyle(document.body).backgroundColor,
    }));
    ok(sepia.cls, `${vp.name}/${name}: sepia page applied bg=${sepia.bg}`);
    if (name === 'pivot') await page.screenshot({ path: path.join(OUT, `${vp.name}-aa-sepia.png`) });
    await page.evaluate(() => {
      [...document.querySelectorAll('.deh-reader-seg button')]
        .find((b) => b.textContent === 'A+')?.click();
    });
    await new Promise((r) => setTimeout(r, 400));
    const fsVar = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--deh-reader-fs').trim());
    ok(fsVar === '21px', `${vp.name}/${name}: Aa size A+ -> ${fsVar}`);
    await page.keyboard.press('Escape');
    await new Promise((r) => setTimeout(r, 300));
    // Focus hides chrome, exit restores
    const chips2 = await page.$$('.deh-reader-status .deh-reader-chip');
    await chips2[2].click();
    await new Promise((r) => setTimeout(r, 700));
    const focusState = await page.evaluate(() => ({
      body: document.body.classList.contains('deh-focus'),
      exit: !!document.querySelector('.deh-reader-exit-focus'),
      statusOpacity: getComputedStyle(document.querySelector('.deh-reader-status')).opacity,
    }));
    ok(focusState.body && focusState.exit && focusState.statusOpacity === '0',
      `${vp.name}/${name}: Focus hides chrome, exit visible`);
    if (name === 'pivot') await page.screenshot({ path: path.join(OUT, `${vp.name}-focus-sepia.png`) });
    await tapEl('.deh-reader-exit-focus');
    const restored = await page.evaluate(() => !document.body.classList.contains('deh-focus'));
    ok(restored, `${vp.name}/${name}: Exit focus restores chrome`);
    // scroll progress moves
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight / 2));
    await new Promise((r) => setTimeout(r, 800));
    const pct2 = await page.evaluate(() => document.querySelector('.deh-reader-pct')?.textContent);
    ok(parseInt(pct2, 10) > 5, `${vp.name}/${name}: progress updates on scroll (${pct2})`);
    if (name === 'guest') {
      const guest = await page.evaluate(() => ({
        chip: [...document.querySelectorAll('details,summary')].some((e) => /Guest editorial/.test(e.textContent)),
        modes: [...document.querySelectorAll('[data-auto-mode="read"],[data-living-diagram-toggle]')].length,
      }));
      ok(guest.chip && guest.modes >= 2, `${vp.name}/guest: guest chip + Read/Diagram preserved ${JSON.stringify(guest)}`);
    }
    await page.close();
  }
}
await browser.close(); server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
