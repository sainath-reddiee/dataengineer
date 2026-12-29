#!/usr/bin/env node
/**
 * Guards the 29 Dec 2026 practice bank split: no practice page may
 * download the whole 1,995-question bank again.
 *
 * 1. Manifest/index must not statically import questions.json/topics.json.
 * 2. loadTrack must lazy-load per track (import.meta.glob), never static.
 * 3. trackStats.json must exactly match the bank on disk (counts, topic
 *    counts, AI-pending, ids) — regenerate with `npm run practice:stats`.
 * 4. Registry order in manifest.js == generator TRACK_ORDER == stats keys.
 * 5. Per-track gzip budget: a single track chunk stays a small fraction
 *    of the full bank.
 * 6. No src file outside loadTrack statically imports a questions.json.
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { TRACK_ORDER, buildTrackStats } from './generatePracticeStats.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? 'ok' : 'FAIL'}  ${label}`);
  if (!ok) failures += 1;
};

const manifest = read('src/data/practice/manifest.js');
const index = read('src/data/practice/index.js');
const loadTrack = read('src/data/practice/loadTrack.js');

check(!/questions\.json|topics\.json/.test(manifest.replace(/\/\/[^\n]*/g, '')),
  'manifest.js imports metadata + stats only (no questions/topics)');
check(!/from\s+['"][^'"]*(questions|topics)\.json/.test(index),
  'practice/index.js does not import the bank');
check(loadTrack.includes("import.meta.glob('./*/questions.json')")
  && loadTrack.includes("import.meta.glob('./*/topics.json')"),
  'loadTrack.js lazy-loads per-track chunks via import.meta.glob');
check(!/^import\s+\w+\s+from\s+['"][^'"]*questions\.json/m.test(loadTrack),
  'loadTrack.js has no static questions.json import');

// Registry order parity: manifest object keys, in source order.
const manifestOrder = [...manifest.matchAll(/^\s+'([a-z0-9-]+)':\s+\w+Meta,/gm)].map((m) => m[1]);
check(JSON.stringify(manifestOrder) === JSON.stringify(TRACK_ORDER),
  `manifest registry order == TRACK_ORDER (${manifestOrder.length} tracks)`);

// Stats freshness: exact deep equality with a fresh build from the bank.
const stats = JSON.parse(read('src/data/practice/trackStats.json'));
const fresh = buildTrackStats();
check(JSON.stringify(stats) === JSON.stringify(fresh),
  'trackStats.json matches bank exactly (run npm run practice:stats if not)');
const total = Object.values(stats).reduce((n, s) => n + s.questionCount, 0);
check(total === 1995, `stats question total is 1,995 (got ${total})`);
const topicTotal = Object.values(stats).reduce((n, s) => n + s.topics.length, 0);
check(topicTotal === 73, `stats topic total is 73 (got ${topicTotal})`);

// No other runtime file statically imports a track questions.json.
const offenders = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(js|jsx)$/.test(entry.name)) {
      const rel = path.relative(ROOT, full);
      if (rel === 'src/data/practice/loadTrack.js') continue;
      if (/from\s+['"][^'"]*practice\/[^'"]*questions\.json/.test(fs.readFileSync(full, 'utf8'))) {
        offenders.push(rel);
      }
    }
  }
};
walk(path.join(ROOT, 'src'));
check(offenders.length === 0,
  `no static questions.json imports outside loadTrack${offenders.length ? `: ${offenders.join(', ')}` : ''}`);

// Per-track gzip budget vs the whole bank.
let bankGzip = 0;
let worst = { slug: null, gzip: 0 };
for (const slug of TRACK_ORDER) {
  const raw = fs.readFileSync(path.join(ROOT, 'src/data/practice', slug, 'questions.json'));
  const gz = zlib.gzipSync(raw, { level: 9 }).length;
  bankGzip += gz;
  if (gz > worst.gzip) worst = { slug, gzip: gz };
}
check(worst.gzip < 120 * 1024,
  `largest track chunk ${worst.slug} ${(worst.gzip / 1024).toFixed(1)} KB gzip < 120 KB (full bank ${(bankGzip / 1024).toFixed(0)} KB gzip)`);
const statsGzip = zlib.gzipSync(read('src/data/practice/trackStats.json'), { level: 9 }).length;
check(statsGzip < 16 * 1024, `trackStats.json ${(statsGzip / 1024).toFixed(1)} KB gzip < 16 KB`);

// Positional option references ("Both b and c") are unanswerable once
// options shuffle and no letter labels render (spc-092, fixed 29 Dec).
const positional = [];
for (const slug of TRACK_ORDER) {
  const questions = JSON.parse(read(`src/data/practice/${slug}/questions.json`));
  for (const q of questions) {
    for (const o of q.options) {
      if (/^both\s+[a-e]\s+and\s+[a-e]\b/i.test(o.text.trim())) positional.push(`${q.id}: "${o.text}"`);
    }
  }
}
check(positional.length === 0,
  `no positional option references${positional.length ? `: ${positional.join('; ')}` : ''}`);

if (failures) {
  console.error(`\nverifyPracticeBankSplit: ${failures} failure(s)`);
  process.exit(1);
}
console.log('\nverifyPracticeBankSplit: all checks passed');
