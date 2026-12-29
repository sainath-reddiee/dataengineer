#!/usr/bin/env node
// Design A guard: cream shelves hubs, featured slugs = popularity ranks 1-2,
// practice totals census vs JSON bank, no eager AdSense in generator.
import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const fail = (m) => { console.error('verifyHubsDesignA FAIL:', m); process.exit(1); };
const visuals = read('src/lib/hubVisuals.js');
if (!visuals.includes("'snowflake-cost-calculator', 'sql-playground'")) fail('featured tool slugs drifted');
const catalog = read('src/data/toolsCatalog.js');
for (const [slug, rank] of [['snowflake-cost-calculator', 1], ['sql-playground', 2]]) {
  const i = catalog.indexOf(`slug: '${slug}'`);
  if (i < 0 || !catalog.slice(i, i + 2500).includes(`popularityRank: ${rank}`)) fail(`${slug} not rank ${rank}`);
}
let tracks = 0, topics = 0, questions = 0;
for (const d of fs.readdirSync(path.join(root, 'src/data/practice'), { withFileTypes: true })) {
  if (!d.isDirectory()) continue;
  const base = path.join(root, 'src/data/practice', d.name);
  if (!fs.existsSync(path.join(base, 'metadata.json'))) continue;
  tracks++;
  topics += JSON.parse(fs.readFileSync(path.join(base, 'topics.json'), 'utf8')).length;
  questions += JSON.parse(fs.readFileSync(path.join(base, 'questions.json'), 'utf8')).length;
}
if (tracks !== 15 || topics !== 73 || questions !== 1995) fail(`practice census ${tracks}/${topics}/${questions} != 15/73/1995`);
const gen = read('scripts/generateStaticPagesIncremental.js');
if (gen.includes('<script async src="https://pagead2')) fail('eager AdSense tag back in generator');
if (!gen.includes('ADSENSE_LOADER_HTML')) fail('deferred AdSense loader missing');
for (const f of ['src/pages/ToolsHubPage.jsx', 'src/pages/PracticeHubPage.jsx']) {
  const s = read(f);
  if (!s.includes('hub-cream') || !s.includes('hub-tile') || !s.includes('hub-stats')) fail(`${f} missing Design A classes`);
}
console.log(`verifyHubsDesignA OK — practice ${tracks} tracks/${topics} topics/${questions} questions`);
