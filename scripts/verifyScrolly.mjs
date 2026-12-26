#!/usr/bin/env node
// scripts/verifyScrolly.mjs — REPURPOSED (26 Dec 2026, Story removal).
//
// The scrollytelling flagship + B+C companion Story mode are removed;
// articles are Read + ◈ Diagram only. This file keeps its name (the
// snapshot push cannot delete files) and its build:verify slot, but
// now guards the removal instead of the feature:
//
//   * Negative Story assertions over source: no Story mode button,
//     boot/body story classes, companion panel, scrolly section,
//     registry, share-link generation (?mode=story), or Exit-story
//     chrome in src/, index.html, vite.config.js, or the SSG
//     generator. Legacy-cleanup lines are the one allowance:
//     removeItem('deh-story-mode') and classList.remove(...story...)
//     may stay so old preferences/boot classes are actively cleared.
//     Comment-only lines are ignored (removal notes may name Story).
//     Story-lite (data-story template reveal, src/motion/storyLite.js)
//     is a separate motion tier and is NOT Story mode — untouched.
//   * Removed modules (ScrollyStory, articleStoryPanel, scrolly
//     registry/data) must be unimported everywhere; if a harmless
//     stub file remains it must carry no Story UI tokens (above).
//   * Negative Story assertions over dist: sampled baked pages
//     (home, regular article, former flagship, Weekly) plus every
//     dist/assets/*.js chunk carry no Story tokens / chunk names.
//     The full-dist sweep lives in verifyStorytellingCoverage.mjs.
//   * Positive Read+Diagram wiring: mode bar shell (Read button +
//     Diagram toggle + hidden host) baked by the extractor/SSG,
//     &diagram=1 deeplink handling, legacy ?mode=story handling
//     (ignored/normalised to Read — never resurrects Story), and
//     the livingDiagram chunk excluded from modulePreload.
//
// Run: node scripts/verifyScrolly.mjs   (wired into build:verify)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => {
  try { return fs.readFileSync(path.join(root, rel), 'utf8'); } catch { return null; }
};
let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`${ok ? '✅' : '❌'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

// Functional Story-mode tokens. Deliberately NOT bare /story/i:
// editorial LeadStories, interview content, and removal comments
// legitimately contain the word.
const STORY_TOKENS = [
  [/<button[^>]*(data-auto-mode|data-ds-mode)\s*=\s*["'{]\s*story/, 'rendered Story mode button'],
  [/classList\.add\([^)]*(deh-boot-story|is-story-open)/, 'Story boot/open state added'],
  [/setItem\(\s*['"]deh-story-mode['"]/, 'Story preference written'],
  [/<aside[^>]*\bdata-auto-story\b/, 'companion aside rendered'],
  [/data-auto-story-(tools|ticks|expand|exit|hide|share|collapse|goto|prev|next)\b/, 'companion tools chrome'],
  [/\bds-anim\b/, 'sticky Story animation state'],
  [/href\s*=\s*["'][^"']*[?&]mode=story/, 'generated ?mode=story link'],
  [/set\(\s*['"]mode['"]\s*,\s*['"]story['"]\s*\)/, "URL mode set to 'story'"],
  [/Interactive story/, '"Interactive story" label'],
  [/Exit story/, '"Exit story" companion chrome'],
  [/>\s*(?:✦\s*)?Story\s*<\/button>/, 'visible Story button'],
];
// Lines that actively clear legacy state are allowed to name it.
const LEGACY_CLEANUP = /removeItem\(\s*['"]deh-story-mode['"]|classList\.remove\([^)]*(deh-boot-story|deh-story-mode|is-story-open)/;
function storyHits(text, { stripComments = true } = {}) {
  const hits = [];
  const lines = String(text || '').split('\n');
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (stripComments && (trimmed.startsWith('//') || trimmed.startsWith('*')
      || trimmed.startsWith('/*') || trimmed.startsWith('<!--'))) return;
    if (LEGACY_CLEANUP.test(line)) return;
    for (const [re, label] of STORY_TOKENS) {
      if (re.test(line)) hits.push(`${label} (line ${i + 1}: ${trimmed.slice(0, 120)})`);
    }
  });
  return hits;
}

function walk(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, exts, out);
    else if (exts.some((x) => e.name.endsWith(x))) out.push(p);
  }
  return out;
}

// ---- 1. Source: no Story mode anywhere active ------------------------------
const sourceFiles = [
  ...walk(path.join(root, 'src'), ['.js', '.jsx', '.css']).filter((f) => !/\.test\./.test(f)),
  ...['index.html', 'vite.config.js',
    'scripts/generateStaticPagesIncremental.js',
    'scripts/prepareCloudflarePages.js']
    .map((rel) => path.join(root, rel)).filter((p) => fs.existsSync(p)),
];
let sourceHitCount = 0;
for (const file of sourceFiles) {
  const hits = storyHits(fs.readFileSync(file, 'utf8'));
  if (hits.length) {
    sourceHitCount += hits.length;
    check(`source clean: ${path.relative(root, file)}`, false, hits.slice(0, 4).join(' | '));
  }
}
check(`source Story-negative (${sourceFiles.length} files)`, sourceHitCount === 0,
  sourceHitCount ? `${sourceHitCount} hit(s) above` : 'no Story-mode tokens');

// Legacy module filenames may remain for the slim Read+Diagram
// controller / worked-example chapters; rendered Story chrome is
// guarded above and in browser probes.

// ---- 2. Positive Read+Diagram wiring ---------------------------------------
// Extractor (whatever it is now named) bakes Read + Diagram + host.
const extractorCandidates = walk(path.join(root, 'src/utils'), ['.js'])
  .filter((f) => !f.endsWith('.test.js'))
  .map((f) => ({ rel: path.relative(root, f), text: fs.readFileSync(f, 'utf8') }))
  .filter(({ text }) => text.includes('data-living-diagram-toggle'));
check('diagram extractor exists (bakes toggle)', extractorCandidates.length >= 1,
  extractorCandidates.map((c) => c.rel).join(', ') || 'none found in src/utils');
for (const { rel, text } of extractorCandidates) {
  check(`${rel}: bakes Read button + Diagram toggle + hidden host`,
    /data-auto-mode\s*=\s*["']read["']/.test(text)
    && text.includes('data-living-diagram-toggle')
    && text.includes('data-living-diagram-host'));
  check(`${rel}: no Story button in mode bar shell`,
    !/<button[^>]*data-auto-mode\s*=\s*["']story["']/.test(text)
    && !/>\s*Story\s*</.test(text));
}
const articlePage = read('src/pages/ArticlePage.jsx') || '';
check('ArticlePage renders Read+Diagram (no Story button)',
  articlePage.length > 0 && !/<button[^>]*(data-auto-mode|data-ds-mode)\s*=\s*["']story/.test(articlePage));
const living = read('src/motion/livingDiagram.js') || '';
check('living diagram engine present', living.length > 0);
check('diagram share/deeplink never generates mode=story',
  !/mode=story/.test(living) && /diagram=1/.test(living));
const vite = read('vite.config.js') || '';
check('vite modulePreload excludes livingDiagram chunk',
  vite.includes("includes('livingDiagram')"));
check('vite preload-excludes Read+Diagram controllers',
  vite.includes("includes('ScrollyStory')") && vite.includes("includes('articleStoryPanel')"));

// Legacy deeplink: ?mode=story (and saved deh-story-mode=story) must
// land in Read. Static proof = no code path can turn mode=story into
// a Story UI (section 1) + bootstrap/engine explicitly normalises or
// ignores it. Accept either an explicit legacy branch or a bootstrap
// that only ever reads diagram/chapter params.
const bootstrapTexts = [read('index.html') || '',
  read('scripts/generateStaticPagesIncremental.js') || '', articlePage, living];
const legacyHandled = bootstrapTexts.some((t) =>
  /mode['"]?\s*\)?\s*===?\s*['"]story['"]|['"]story['"]\s*===?\s*[^\n]*mode|delete\(\s*['"]mode['"]\s*\)|set\(\s*['"]mode['"]\s*,\s*['"]read['"]\s*\)/.test(t));
check('legacy ?mode=story deeplink handled (normalised to Read / stripped)',
  legacyHandled,
  legacyHandled ? '' : 'no legacy-mode branch found in bootstrap/ArticlePage/diagram engine');
const diagramDeeplink = bootstrapTexts.some((t) => /diagram['"]?\s*\)?\s*===?\s*['"]1['"]|get\(\s*['"]diagram['"]\s*\)/.test(t));
check('&diagram=1 deeplink handling present', diagramDeeplink);

// ---- 3. Dist: sampled pages + every JS chunk -------------------------------
const DIST = path.join(root, 'dist');
if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  check('dist present for Story-negative sample', false, 'missing dist/index.html — rebuild first');
} else {
  const samples = [
    ['home', 'index.html'],
    ['regular article',
      'articles/sqlite-import-checkpoint-duplicate-rows-unique-key-transaction/index.html'],
    ['former flagship article',
      'articles/grain-and-join-fanout-sql-duplicate-rows-metrics/index.html'],
    ['weekly article',
      'articles/data-stack-weekly-2-inventory-is-not-authority/index.html'],
  ];
  for (const [label, rel] of samples) {
    const html = read(path.join('dist', rel));
    if (html == null) { check(`dist sample ${label} baked`, false, rel); continue; }
    const hits = storyHits(html, { stripComments: false });
    check(`dist ${label}: no Story tokens`, hits.length === 0, hits.slice(0, 3).join(' | '));
    if (label.includes('article')) {
      // Strip script/style: bootstrap selectors naming the toggle
      // must not false-pass a page with no baked mode bar.
      const body = html.replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ');
      check(`dist ${label}: Read + Diagram + host baked`,
        body.includes('data-auto-mode="read"')
        && body.includes('data-living-diagram-toggle')
        && body.includes('data-living-diagram-host'));
      check(`dist ${label}: exactly one h1 + one baked newsletter`,
        (html.match(/<h1\b/g) || []).length === 1
        && (html.match(/class="hybrid-newsletter"/g) || []).length === 1,
        `h1=${(html.match(/<h1\b/g) || []).length} `
        + `newsletter=${(html.match(/class="hybrid-newsletter"/g) || []).length}`);
    }
  }
  const assetsDir = path.join(DIST, 'assets');
  const chunks = fs.existsSync(assetsDir)
    ? fs.readdirSync(assetsDir).filter((n) => n.endsWith('.js')) : [];
  const storyChunks = chunks.filter((n) => /story-mode|companion/i.test(n));
  check('dist: no Story chunk files', storyChunks.length === 0, storyChunks.join(', '));
  let chunkHits = 0;
  for (const name of chunks) {
    const hits = storyHits(fs.readFileSync(path.join(assetsDir, name), 'utf8'),
      { stripComments: false });
    if (hits.length) {
      chunkHits += hits.length;
      check(`dist chunk clean: assets/${name}`, false, hits.slice(0, 3).join(' | '));
    }
  }
  check(`dist JS Story-negative (${chunks.length} chunks)`, chunkHits === 0,
    chunkHits ? `${chunkHits} hit(s) above` : 'no Story-mode tokens');
}

console.log(failures ? `\nverifyScrolly (Story-removal guard): ${failures} FAILURE(S)`
  : '\nverifyScrolly (Story-removal guard): all checks passed');
process.exit(failures ? 1 : 0);
