/* Replay/Zoom regression: census all articles + real tap geometry.
   Stages only code/table/figure, sequential numbering, delegated
   taps survive body swap, replay visibly restarts, zoom readable
   close/Esc. Mobile390 + desktop1440, light + dark. */
import fs from 'fs'; import http from 'http'; import path from 'path';
import { answerWpRequest } from './lib/wpSeedMock.mjs';
const DIST = path.resolve('dist');
const OUT = path.resolve('../deh-replay-zoom-screenshots');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '✓ ' : '✗ ') + m); };

// ---- Census: every article ----
const artRoot = path.join(DIST, 'articles');
const slugs = fs.readdirSync(artRoot).filter((d) =>
  fs.existsSync(path.join(artRoot, d, 'index.html')));
let bars = 0, generic = 0, gaps = 0, dupLabel = 0;
const kinds = {};
for (const slug of slugs) {
  const h = fs.readFileSync(path.join(artRoot, slug, 'index.html'), 'utf8');
  const seqs = [...h.matchAll(/data-inline-bar="(\d+)"/g)].map((m) => Number(m[1]));
  bars += seqs.length;
  seqs.forEach((n, i) => { if (n !== i + 1) gaps++; });
  for (const m of h.matchAll(/data-inline-stage="\d+"[^>]*data-auto-story-kind="([a-z]+)"/g)) {
    kinds[m[1]] = (kinds[m[1]] || 0) + 1;
    if (!['code', 'table', 'figure'].includes(m[1])) generic++;
  }
  if (/Stage \d+<button/.test(h)) dupLabel++;
}
console.log(`census: ${slugs.length} articles, ${bars} stage bars, kinds=${JSON.stringify(kinds)}`);
ok(generic === 0, `census: 0 generic list/numbers stage cards (got ${generic})`);
ok(gaps === 0, `census: stage numbering sequential 01..N every article (gaps ${gaps})`);
ok(dupLabel === 0, 'census: bars carry kind labels, not bare "Stage N"');

// ---- Browser taps ----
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
const samples = [
  ['pivot', '/articles/what-is-a-pivot-table/'],
  ['sqlite', '/articles/sqlite-import-checkpoint-duplicate-rows-unique-key-transaction/'],
  ['weekly', '/articles/data-stack-weekly-2-inventory-is-not-authority/'],
];
for (const vp of [
  { name: 'mobile390', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: 'desktop1440', width: 1440, height: 900 },
]) {
  for (const theme of ['light', 'dark']) {
    for (const [name, route] of samples) {
      const page = await browser.newPage();
      await page.setViewport(vp);
      await page.setRequestInterception(true);
      page.on('request', (req) => {
        if (answerWpRequest(req)) return;
        const u = req.url();
        (u.startsWith(base) || u.startsWith('data:')) ? req.continue() : req.abort().catch(() => {});
      });
      await page.evaluateOnNewDocument((t) => {
        try {
          localStorage.setItem('cookie_consent', 'accepted');
          localStorage.setItem('deh-theme', t);
        } catch { /* noop */ }
      }, theme);
      await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
      // Hydration can transiently duplicate bars; wait for stable count.
      let nStable = -1;
      for (let w = 0; w < 20; w++) {
        await new Promise((r) => setTimeout(r, 600));
        const c = await page.evaluate(() => document.querySelectorAll('[data-inline-replay]').length);
        if (c === nStable && c > 0) break;
        nStable = c;
      }
      const n = await page.evaluate(() => document.querySelectorAll('[data-inline-replay]').length);
      ok(n > 0, `${vp.name}/${theme}/${name}: ${n} stage bars`);
      for (let i = 0; i < n; i++) {
        const tap = async (sel) => {
          await page.evaluate((s, idx) => {
            document.querySelectorAll(s)[idx].scrollIntoView({ block: 'center' });
          }, sel, i);
          await new Promise((r) => setTimeout(r, 450));
          const box = await page.evaluate((s, idx) => {
            const el = document.querySelectorAll(s)[idx];
            const r = el.getBoundingClientRect();
            const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, self: top === el || el.contains(top) };
          }, sel, i);
          if (vp.isMobile) await page.touchscreen.tap(box.x, box.y);
          else await page.mouse.click(box.x, box.y);
          return box;
        };
        const kind = await page.evaluate((idx) =>
          document.querySelectorAll('[data-inline-stage]')[idx]?.dataset.autoStoryKind, i);
        const rbox = await tap('[data-inline-replay]');
        await new Promise((r) => setTimeout(r, 300));
        const replaying = await page.evaluate((idx) => {
          const s = document.querySelectorAll('[data-inline-stage]')[idx];
          const b = document.querySelectorAll('[data-inline-replay]')[idx];
          return Boolean(s?.classList.contains('is-replaying') || (b && /Replaying/.test(b.textContent)));
        }, i);
        ok(rbox.self && rbox.h >= 44 && replaying,
          `${vp.name}/${theme}/${name}[${i}] ${kind}: Replay tap ${Math.round(rbox.w)}x${Math.round(rbox.h)} top=self visible-restart=${replaying}`);
        await new Promise((r) => setTimeout(r, 900));
        const zbox = await tap('[data-inline-zoom]');
        await new Promise((r) => setTimeout(r, 700));
        const zoom = await page.evaluate(() => {
          const z = document.querySelector('.auto-story-zoom');
          if (!z) return null;
          const card = z.querySelector('.auto-story-zoom-card');
          const cs = getComputedStyle(card);
          return { text: z.innerText.trim().length, bg: cs.backgroundColor, w: card.getBoundingClientRect().width };
        });
        ok(zbox.self && zbox.h >= 44 && zoom && zoom.text > 10 && zoom.w <= vp.width,
          `${vp.name}/${theme}/${name}[${i}] ${kind}: Zoom tap opens readable card ${JSON.stringify(zoom)}`);
        if (i === 0) {
          await page.screenshot({ path: path.join(OUT, `${name}-${vp.name}-${theme}-zoom.png`) });
        }
        await page.keyboard.press('Escape');
        await new Promise((r) => setTimeout(r, 350));
        const closed = await page.evaluate(() => !document.querySelector('.auto-story-zoom'));
        ok(closed, `${vp.name}/${theme}/${name}[${i}] ${kind}: Esc closes zoom`);
      }
      // Body-swap survival: replace a stage bar with a fresh clone
      // (hydration) — delegated handler must still fire.
      const swapped = await page.evaluate(() => {
        const bar = document.querySelector('[data-inline-bar]');
        if (!bar) return false;
        const clone = bar.cloneNode(true);
        bar.replaceWith(clone);
        clone.querySelector('[data-inline-replay]').click();
        return true;
      });
      await new Promise((r) => setTimeout(r, 300));
      const swapWorks = await page.evaluate(() =>
        document.querySelector('[data-inline-stage]')?.classList.contains('is-replaying'));
      ok(swapped && swapWorks, `${vp.name}/${theme}/${name}: Replay works after body swap (delegation)`);
      await page.close();
    }
  }
}
await browser.close(); server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
