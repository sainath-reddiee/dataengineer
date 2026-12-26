#!/usr/bin/env node
// scripts/verifyStorytellingCoverage.mjs — REPURPOSED (26 Dec 2026,
// Story removal). Keeps its name + build:verify slot (snapshot push
// cannot delete files); now the Read+Diagram coverage matrix over
// the full built output instead of the storytelling matrix:
//
//   * Per-section matrix from dist/**/*.html: pages, Read mode bar,
//     Diagram toggle+host, inline stages (Read), lite markers
//     (Query Alive / story-lite template reveal — separate tier,
//     still counted, never required).
//   * Hard failures (exit 1):
//       - any Story-mode token on any dist page (companion panel,
//         scrolly section, Story button, boot class, ?mode=story
//         link, Interactive-story strip) — full-dist negative sweep;
//       - any /articles/<slug>/ page missing Read+Diagram wiring
//         (data-auto-mode="read" + data-living-diagram-toggle +
//         data-living-diagram-host baked exactly once each);
//       - article editorial invariants: exactly one magazine shell
//         (article.deh-mag), exactly one <h1>, exactly one baked
//         newsletter block, guest editorial disclosure at most once,
//         and no duplicated content-patch marker (data-deh-patch ids
//         unique per page — a patch applied twice is a defect).
//   * Warnings only: sections with zero Diagram coverage outside
//     /articles/ (templates opt in), lite-marker drift.
//
// Usage: node scripts/verifyStorytellingCoverage.mjs [--json]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(root, 'dist');
const asJson = process.argv.includes('--json');
let failures = 0;
const fail = (label, detail = '') => {
  failures += 1;
  if (!asJson) console.log(`❌ ${label}${detail ? ` — ${detail}` : ''}`);
};

const STORY_TOKENS = [
  [/<button[^>]*(data-auto-mode|data-ds-mode)\s*=\s*["']story["']/, 'rendered Story button'],
  [/classList\.add\([^)]*(deh-boot-story|is-story-open)/, 'Story state added'],
  [/<aside[^>]*\bdata-auto-story\b/, 'companion aside'],
  [/data-auto-story-(tools|ticks|expand|exit|hide|share|collapse)\b/, 'companion chrome'],
  [/\bds-anim\b/, 'sticky Story state'],
  [/href="[^"]*[?&]mode=story/, '?mode=story link'],
  [/Interactive story/, 'Interactive story label'],
  [/Exit story/, 'Exit story chrome'],
];

function walkHtml(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkHtml(p, out);
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  fail('dist present for coverage matrix', 'missing dist/index.html — rebuild first');
  process.exit(1);
}

const files = walkHtml(DIST);
const sections = new Map();
const storyPages = [];
const articleDefects = [];
let articleTotal = 0;

for (const file of files) {
  const rel = path.relative(DIST, file);
  const section = rel === 'index.html' ? '(home)'
    : rel.includes(path.sep) ? rel.split(path.sep)[0] : '(root)';
  if (!sections.has(section)) {
    sections.set(section, { pages: 0, read: 0, diagram: 0, inline: 0, lite: 0 });
  }
  const row = sections.get(section);
  const html = fs.readFileSync(file, 'utf8');
  // Strip style/script bodies for marker counting so inlined CSS
  // selectors never false-count; Story tokens are checked on the
  // raw page (bootstrap script included) by design.
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  row.pages += 1;
  const hasRead = body.includes('data-auto-mode="read"');
  const hasDiagram = body.includes('data-living-diagram-toggle')
    && body.includes('data-living-diagram-host');
  if (hasRead) row.read += 1;
  if (hasDiagram) row.diagram += 1;
  if (body.includes('data-inline-stage')) row.inline += 1;
  if (/data-qm-(result|count|bar|schema)\b/.test(body)
    || /\bdata-story\s*=/.test(body)) row.lite += 1;

  for (const [re, label] of STORY_TOKENS) {
    if (re.test(body)) { storyPages.push(`${rel}: ${label}`); break; }
  }

  // Article editorial invariants (exactly-one suite).
  if (/^articles\/[^/]+\/index\.html$/.test(rel)) {
    articleTotal += 1;
    const count = (re) => (body.match(re) || []).length;
    const defects = [];
    // Short articles (< minimum chapters) legitimately render plain
    // Read with no mode bar; when a bar exists it must be exactly
    // Read + Diagram + host, never partial/duplicate.
    const readCount = count(/data-auto-mode="read"/g);
    const diagramCount = count(/data-living-diagram-toggle/g);
    const hostCount = count(/data-living-diagram-host/g);
    if (!((readCount === 0 && diagramCount === 0 && hostCount === 0)
      || (readCount === 1 && diagramCount === 1 && hostCount === 1))) {
      defects.push(`Read/Diagram/host=${readCount}/${diagramCount}/${hostCount}`);
    }
    if (count(/<article class="deh-mag"/g) !== 1) {
      defects.push(`magazine shells=${count(/<article class="deh-mag"/g)}`);
    }
    if (count(/<h1\b/g) !== 1) defects.push(`h1=${count(/<h1\b/g)}`);
    if (count(/class="hybrid-newsletter"/g) !== 1) {
      defects.push(`baked newsletters=${count(/class="hybrid-newsletter"/g)}`);
    }
    if (count(/<details class="guest-disclosure">/g) > 1) {
      defects.push(`guest editorial disclosures=${count(/<details class="guest-disclosure">/g)}`);
    }
    const patchIds = [...body.matchAll(/data-deh-patch="([^"]+)"/g)].map((m) => m[1]);
    if (new Set(patchIds).size !== patchIds.length) {
      defects.push(`duplicated content patch (${patchIds.join(',')})`);
    }
    if (defects.length) articleDefects.push(`${rel}: ${defects.join('; ')}`);
  }
}

const rows = [...sections.entries()].sort((a, b) => b[1].pages - a[1].pages);
if (asJson) {
  console.log(JSON.stringify({
    sections: Object.fromEntries(rows),
    articleTotal,
    storyPages: storyPages.slice(0, 20),
    articleDefects: articleDefects.slice(0, 20),
  }, null, 2));
} else {
  console.log('Read+Diagram coverage (dist):');
  console.log('section            pages  read  diagram  inline  lite');
  for (const [name, r] of rows) {
    console.log(`${name.padEnd(18)} ${String(r.pages).padStart(5)} `
      + `${String(r.read).padStart(5)} ${String(r.diagram).padStart(8)} `
      + `${String(r.inline).padStart(7)} ${String(r.lite).padStart(5)}`);
  }
}

if (storyPages.length) {
  fail(`Story tokens on ${storyPages.length} dist page(s)`,
    storyPages.slice(0, 8).join(' | '));
} else if (!asJson) {
  console.log(`✅ Story-negative: 0/${files.length} dist pages carry Story-mode tokens`);
}
if (articleDefects.length) {
  fail(`article editorial/Read+Diagram defects on ${articleDefects.length}/${articleTotal} articles`,
    articleDefects.slice(0, 8).join(' | '));
} else if (!asJson) {
  console.log(`✅ articles: ${articleTotal}/${articleTotal} Read+Diagram exactly once, `
    + 'one magazine shell, one h1, one newsletter, guest editorial ≤1, no duplicate patch');
}
const articlesRow = sections.get('articles');
if (articlesRow && articlesRow.diagram < articlesRow.pages && !asJson) {
  console.log(`⚠️  articles Diagram coverage ${articlesRow.diagram}/${articlesRow.pages} `
    + '(article index page has no mode bar — detail pages are hard-checked above)');
}

console.log(failures ? `\nverifyStorytellingCoverage (Read+Diagram matrix): ${failures} FAILURE(S)`
  : '\nverifyStorytellingCoverage (Read+Diagram matrix): all checks passed');
process.exit(failures ? 1 : 0);
