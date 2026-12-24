// Verify the curated glossary/concepts/articles internal-links data and
// its guardrails: gate untouched, sitemap unchanged, no self/duplicate
// links, concept goDeeper populated. Run: npm run test:internal-links-gca
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf-8');
const fail = (msg) => { console.error(`FAIL: ${msg}`); process.exitCode = 1; };

const data = JSON.parse(read('src/data/internalLinks.json'));
const sources = Object.entries(data.bySource || {});
let links = 0;
for (const [source, rows] of sources) {
  const seen = new Set();
  for (const [href, title, section] of rows) {
    links += 1;
    if (!href.startsWith('/') || !href.endsWith('/')) fail(`bad href ${href} on ${source}`);
    if (href === source) fail(`self link on ${source}`);
    if (seen.has(href)) fail(`duplicate ${href} on ${source}`);
    if (!title || title.length < 3) fail(`thin anchor "${title}" on ${source}`);
    if (!section) fail(`missing section for ${href} on ${source}`);
    seen.add(href);
  }
}
if (links < 1000) fail(`expected >=1000 curated detail links, got ${links}`);

const concepts = JSON.parse(read('src/data/concepts.json'));
const goDeeper = concepts.nodes.filter((n) => n.goDeeper && n.goDeeper.url);
if (goDeeper.length < 75) fail(`expected >=75 concept goDeeper nodes, got ${goDeeper.length}`);
for (const n of goDeeper) {
  if (!n.goDeeper.title) fail(`goDeeper without title on ${n.slug}`);
}

// AdSense gate + sitemap must be untouched by this change.
const gate = read('src/data/adsenseQualityGate.js');
if (!/ADSENSE_REVIEW_MODE = false/.test(gate)) fail('AdSense gate should be lifted (false) since 23 Dec 2026');
for (const p of ['/concepts', '/glossary', '/how-to', '/errors', '/reference', '/compare']) {
  if (!gate.includes(`path === '${p}'`)) fail(`gate no longer covers ${p}`);
}
// Per-section children (WS4 P0-1); gate lifted 23 Dec 2026, so formerly
// gated sections belong in the sitemap now.
const sitemap = fs.readdirSync(path.join(root, 'public'))
  .filter((n) => /^sitemap-[a-z-]+\.xml$/.test(n) && n !== 'sitemap-index.xml')
  .map((n) => read(`public/${n}`))
  .join('\n');
const locs = (sitemap.match(/<loc>/g) || []).length;
if (locs < 2000) fail(`sitemap children must list >2000 URLs, got ${locs}`);
if (!/dataengineerhub\.blog\/(glossary|concepts)\//.test(sitemap)) {
  fail('glossary/concepts URLs missing from sitemap children');
}

if (!process.exitCode) {
  console.log(`internal-links-gca OK: ${links} detail links on ${sources.length} sources, ` +
    `${goDeeper.length}/${concepts.nodes.length} concept goDeeper nodes, gate lifted, sitemap ${locs}`);
}
