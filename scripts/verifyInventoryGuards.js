// Inventory guards (Hostinger-exit Phase 1): no deploy ships fewer than
// census floors 316 guides / 4,340 sitemap URLs, or silently fewer than
// baseline. Override SITEMAP_SHRINK_OK=1+REASON bypasses DELTA only.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { CHILD_FLOORS, CHILDREN, TOTAL_FLOOR, GUIDES_FLOOR, INDEX_CHILD_COUNT, REQUIRED_HUB_PATHS, DELTA_LIMITS } from './lib/sitemapFloors.js';

const parseLocs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim().replace(/&amp;/g, '&'));
const toPath = (u) => { try { return new URL(u).pathname; } catch { return u; } };

function readChildren(dir, errors) {
  const by = {};
  for (const c of CHILDREN) {
    const f = path.join(dir, c);
    if (!fs.existsSync(f)) { errors.push(`MISSING child ${c} in ${dir}`); by[c] = []; continue; }
    by[c] = parseLocs(fs.readFileSync(f, 'utf8'));
    if (!by[c].length) errors.push(`EMPTY child ${c}`);
  }
  if (fs.existsSync(dir)) for (const n of fs.readdirSync(dir)) {
    if (/^sitemap-.*\.xml$/.test(n) && n !== 'sitemap-index.xml' && !CHILDREN.includes(n))
      errors.push(`ORPHAN sitemap file ${n} in ${dir}`);
  }
  return by;
}

export function checkInventory(opts) {
  const errors = [], warnings = [], rows = [];
  const by = readChildren(opts.dir, errors);
  // index integrity
  const idx = path.join(opts.dir, 'sitemap-index.xml'), alias = path.join(opts.dir, 'sitemap.xml');
  if (!fs.existsSync(idx)) errors.push('MISSING sitemap-index.xml');
  else {
    const listed = parseLocs(fs.readFileSync(idx, 'utf8')).map(u => path.posix.basename(toPath(u)));
    if (listed.length !== INDEX_CHILD_COUNT) errors.push(`INDEX lists ${listed.length}, must be ${INDEX_CHILD_COUNT}`);
    for (const c of CHILDREN) if (!listed.includes(c)) errors.push(`INDEX missing ${c}`);
    for (const n of listed) if (!CHILDREN.includes(n)) errors.push(`INDEX unknown ${n}`);
    if (!fs.existsSync(alias)) errors.push('MISSING sitemap.xml alias');
    else if (!fs.readFileSync(alias).equals(fs.readFileSync(idx))) errors.push('sitemap.xml != sitemap-index.xml bytes');
  }
  const seen = new Map(), allPaths = new Set(); let total = 0;
  for (const c of CHILDREN) {
    const urls = by[c]; total += urls.length;
    rows.push([c, CHILD_FLOORS[c], urls.length]);
    if (urls.length < CHILD_FLOORS[c]) errors.push(`FLOOR ${c}: ${urls.length} < ${CHILD_FLOORS[c]}`);
    if (urls.length > CHILD_FLOORS[c] + 25) warnings.push(`RATCHET-DUE ${c}: ${urls.length} > floor+25`);
    for (const u of urls) {
      const p = toPath(u); allPaths.add(p);
      if (p !== '/' && !p.endsWith('/')) errors.push(`URL-FORM ${u} not trailing-slash`);
      if (seen.has(u)) errors.push(`DUPLICATE ${u} in ${c} and ${seen.get(u)}`); else seen.set(u, c);
    }
  }
  rows.push(['TOTAL', TOTAL_FLOOR, total]);
  if (total < TOTAL_FLOOR) errors.push(`FLOOR total: ${total} < ${TOTAL_FLOOR}`);
  const artPaths = by['sitemap-articles.xml'].map(toPath);
  const hub = artPaths.filter(p => p === '/articles/').length;
  if (hub !== 1) errors.push(`HUB /articles/ x${hub}, must be 1`);
  const guides = artPaths.length - hub;
  rows.push(['guides', GUIDES_FLOOR, guides]);
  if (guides < GUIDES_FLOOR) errors.push(`FLOOR guides: ${guides} < ${GUIDES_FLOOR}`);
  for (const h of REQUIRED_HUB_PATHS) if (!allPaths.has(h)) errors.push(`HUB missing ${h}`);
  // delta vs baseline
  if (opts.baselineDir) {
    const be = [], base = readChildren(opts.baselineDir, be);
    if (be.length) errors.push(`BASELINE unreadable: ${be.join('; ')}`);
    else {
      let removedTotal = 0; const removedAll = [];
      for (const c of CHILDREN) {
        const now = new Set(by[c]), removed = base[c].filter(u => !now.has(u));
        removedTotal += removed.length; removedAll.push(...removed);
        console.log(`delta ${c}: -${removed.length}`);
        if (removed.length > DELTA_LIMITS.perChildRemoved) errors.push(`DELTA ${c} removed ${removed.length} > ${DELTA_LIMITS.perChildRemoved}`);
      }
      if (removedTotal > DELTA_LIMITS.totalRemoved) errors.push(`DELTA total removed ${removedTotal} > ${DELTA_LIMITS.totalRemoved}`);
      const basePaths = new Set(CHILDREN.flatMap(c => base[c].map(toPath)));
      for (const h of REQUIRED_HUB_PATHS) if (basePaths.has(h) && !allPaths.has(h)) errors.push(`DELTA hub removed ${h}`);
      removedAll.slice(0, 50).forEach(u => console.log(`  - ${u}`));
      if (process.env.SITEMAP_SHRINK_OK === '1') {
        if (!process.env.SITEMAP_SHRINK_REASON) errors.push('OVERRIDE without SITEMAP_SHRINK_REASON');
        else {
          for (let i = errors.length - 1; i >= 0; i--) if (errors[i].startsWith('DELTA')) errors.splice(i, 1);
          warnings.push(`OVERRIDE delta bypassed: ${process.env.SITEMAP_SHRINK_REASON}`);
        }
      }
    }
  }
  // cross-surface
  const readJson = (p, label) => {
    if (!p) return null;
    if (!fs.existsSync(p)) { errors.push(`CROSS missing ${label}`); return null; }
    try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { errors.push(`CROSS ${label}: ${e.message}`); return null; }
  };
  const llm = readJson(opts.llmPath, 'llm-sitemap.json');
  if (llm) {
    if (llm.totalPages !== total) errors.push(`CROSS llm totalPages ${llm.totalPages} != ${total}`);
    if (llm.totalArticles !== guides) errors.push(`CROSS llm totalArticles ${llm.totalArticles} != ${guides}`);
  }
  const aj = readJson(opts.articlesJsonPath, 'articles.json');
  if (aj && aj.totalArticles !== guides) errors.push(`CROSS articles.json ${aj.totalArticles} != ${guides}`);
  const hc = readJson(opts.homeCountsPath, 'homeCounts.json');
  if (hc && hc.articles !== guides) errors.push(`CROSS homeCounts articles ${hc.articles} != guides ${guides}`);
  return { errors, warnings, rows, total, guides };
}

function fixture(dir, mutate) {
  fs.mkdirSync(dir, { recursive: true });
  const by = {};
  for (const c of CHILDREN) {
    const urls = [];
    if (c === 'sitemap-articles.xml') urls.push('https://dataengineerhub.blog/articles/');
    if (c === 'sitemap-core.xml') for (const h of REQUIRED_HUB_PATHS) if (h !== '/articles/') urls.push(`https://dataengineerhub.blog${h}`);
    let i = 0;
    while (urls.length < CHILD_FLOORS[c]) urls.push(`https://dataengineerhub.blog/fixture/${c}/${i++}/`);
    by[c] = urls;
  }
  const extra = { llmTotal: TOTAL_FLOOR, home: GUIDES_FLOOR };
  if (mutate) mutate(by, extra);
  for (const c of CHILDREN) fs.writeFileSync(path.join(dir, c), `<urlset>\n${by[c].map(u => `<url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
  const idx = `<sitemapindex>\n${CHILDREN.map(c => `<sitemap><loc>https://dataengineerhub.blog/${c}</loc></sitemap>`).join('\n')}\n</sitemapindex>\n`;
  fs.writeFileSync(path.join(dir, 'sitemap-index.xml'), idx);
  fs.writeFileSync(path.join(dir, 'sitemap.xml'), idx);
  fs.writeFileSync(path.join(dir, 'llm.json'), JSON.stringify({ totalPages: extra.llmTotal, totalArticles: GUIDES_FLOOR }));
  fs.writeFileSync(path.join(dir, 'articles.json'), JSON.stringify({ totalArticles: GUIDES_FLOOR }));
  fs.writeFileSync(path.join(dir, 'home.json'), JSON.stringify({ articles: extra.home }));
  return dir;
}

function selfTest() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'inv-guards-'));
  let pass = 0, fail = 0;
  const run = (name, mutate, expectFail, env = {}) => {
    const dir = fixture(path.join(root, name.replace(/\W+/g, '-')), mutate);
    const saved = { ...process.env }; Object.assign(process.env, env);
    const r = checkInventory({ dir, llmPath: path.join(dir, 'llm.json'), articlesJsonPath: path.join(dir, 'articles.json'), homeCountsPath: path.join(dir, 'home.json'), baselineDir: env.__base });
    process.env = saved;
    const ok = expectFail ? r.errors.length > 0 : r.errors.length === 0;
    console.log(`${ok ? 'ok' : 'FAIL'} - ${name}${ok ? '' : ': ' + r.errors.join('; ')}`);
    ok ? pass++ : fail++;
  };
  run('exact census passes', null, false);
  run('guide -1 fails', b => b['sitemap-articles.xml'].pop(), true);
  run('hub removed fails', b => b['sitemap-articles.xml'].shift(), true);
  run('duplicate fails', b => { b['sitemap-tools.xml'][0] = b['sitemap-core.xml'][0]; }, true);
  run('homeCounts 314 drift fails', (b, x) => { x.home = 314; }, true);
  run('llm off by one fails', (b, x) => { x.llmTotal -= 1; }, true);
  run('empty child fails', b => { b['sitemap-tags-categories.xml'] = []; }, true);
  run('total -1 fails', b => b['sitemap-core.xml'].pop(), true);
  const base = fixture(path.join(root, 'baseline'), b => { for (let i = 0; i < 11; i++) b['sitemap-practice.xml'].push(`https://dataengineerhub.blog/fixture/extra/${i}/`); });
  run('delta -11 fails', null, true, { __base: base });
  run('delta override+reason passes', null, false, { __base: base, SITEMAP_SHRINK_OK: '1', SITEMAP_SHRINK_REASON: 'self-test' });
  run('override never bypasses floor', b => b['sitemap-articles.xml'].pop(), true, { __base: base, SITEMAP_SHRINK_OK: '1', SITEMAP_SHRINK_REASON: 'self-test' });
  run('override without reason fails', null, true, { __base: base, SITEMAP_SHRINK_OK: '1' });
  run('empty-WP shrink fails', b => { b['sitemap-articles.xml'] = b['sitemap-articles.xml'].slice(0, 188); }, true);
  console.log(`self-test: ${pass} passed, ${fail} failed`);
  fs.rmSync(root, { recursive: true, force: true });
  return fail ? 1 : 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const a = process.argv.slice(2), opts = { dir: 'public', stage: 'local' };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--self-test') process.exit(selfTest());
    else if (a[i] === '--dir') opts.dir = a[++i];
    else if (a[i] === '--baseline-dir') opts.baselineDir = a[++i];
    else if (a[i] === '--llm') opts.llmPath = a[++i];
    else if (a[i] === '--articles-json') opts.articlesJsonPath = a[++i];
    else if (a[i] === '--home-counts') opts.homeCountsPath = a[++i];
    else if (a[i] === '--stage') opts.stage = a[++i];
    else { console.error(`unknown arg ${a[i]}`); process.exit(2); }
  }
  const r = checkInventory(opts);
  console.log(`## Inventory guards (${opts.stage})`);
  r.rows.forEach(([s, f, v]) => console.log(`${s}: ${v} (floor ${f})`));
  r.warnings.forEach(w => console.log(`::warning::${w}`));
  r.errors.forEach(e => console.log(`ERROR: ${e}`));
  console.log(r.errors.length ? 'RESULT: FAIL' : 'RESULT: PASS');
  process.exit(r.errors.length ? 1 : 0);
}
