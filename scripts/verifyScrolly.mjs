#!/usr/bin/env node
// scripts/verifyScrolly.mjs — Phase 3 scrollytelling validator.
//
// Owner non-blocking contract: story data must never gate publishing.
// Missing/malformed story JSON, wrong arithmetic, a renamed anchor
// heading — all WARNINGS, exit 0; the article publishes plain/static.
// Hard failures (exit 1) are reserved for wiring that would break the
// contract for every reader:
//   - registry carrying story data instead of metadata only
//   - engine/story statically imported (would load on non-flagship pages)
//   - gate missing IO gating, local catch, or stale-chunk-reload guard
//   - scrolly chunk missing from the Vite modulePreload exclusion list
//   - SSG inject not try/catch-wrapped, or template version not bumped
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => {
  try {
    return fs.readFileSync(path.join(root, rel), 'utf-8');
  } catch {
    return null;
  }
};

let hardFailures = 0;
let warnings = 0;
const hard = (label, ok) => {
  console.log(`${ok ? '✅' : '❌ HARD'} ${label}`);
  if (!ok) hardFailures += 1;
};
const warn = (label, ok) => {
  console.log(`${ok ? '✅' : '⚠️  WARN'} ${label}`);
  if (!ok) warnings += 1;
};

// ---- Registry: metadata only + kill switch -------------------------------
const registry = read('src/data/scrolly/index.js');
hard('registry exists', Boolean(registry));
if (registry) {
  hard('registry exports SCROLLY_ENABLED kill switch', /export const SCROLLY_ENABLED\s*=/.test(registry));
  hard('registry imports no story JSON', !/\.json/.test(registry) && !/^\s*import\s/m.test(registry));
  hard(
    'registry carries no chapter/stage data',
    !/chapters\s*:|stage\s*:|checks\s*:|body\s*:/.test(registry)
  );
}

let stories = [];
try {
  const mod = await import(path.join(root, 'src/data/scrolly/index.js'));
  stories = mod.SCROLLY_STORIES || [];
  console.log(`ℹ️  SCROLLY_ENABLED=${mod.SCROLLY_ENABLED}, ${stories.length} flagship stor${stories.length === 1 ? 'y' : 'ies'} registered`);
} catch (err) {
  hard(`registry imports cleanly (${err.message})`, false);
}

// ---- Chunk wiring: ArticlePage gate --------------------------------------
const articlePage = read('src/pages/ArticlePage.jsx') || '';
hard('ArticlePage imports registry metadata', /from '@\/data\/scrolly'/.test(articlePage));
hard(
  'ArticlePage does NOT statically import the scrolly engine',
  !/^\s*import\s[^;]*components\/scrolly/m.test(articlePage)
);
hard(
  'ArticlePage does NOT statically import story JSON',
  !/^\s*import\s[^;]*data\/scrolly\/[^'"]*\.json/m.test(articlePage)
);
hard(
  'engine is a gated dynamic import',
  /import\('@\/components\/scrolly\/ScrollyStory'\)/.test(articlePage)
);
hard('story JSON loads via lazy glob loaders', /import\.meta\.glob\('\.\.\/data\/scrolly\/\*\.json'\)/.test(articlePage));
hard('gate observes with rootMargin 600px', /rootMargin:\s*'600px/.test(articlePage));
hard('gate defers to idle', /requestIdleCallback/.test(articlePage));
hard(
  'chunk failure caught locally (no rethrow into stale-chunk reload)',
  /\[scrolly\] story failed to load/.test(articlePage) && /setFailed\(true\)/.test(articlePage)
);
hard(
  'stale-chunk reload held off during scrolly import',
  /chunk_reload_at/.test(articlePage)
);
hard(
  'reduced-motion + static HTML never loads engine',
  /reduced && staticHtml/.test(articlePage)
);

// ---- Chunk wiring: Vite modulePreload exclusion ---------------------------
const viteConfig = read('vite.config.js') || '';
hard(
  'vite modulePreload excludes scrolly chunk',
  /modulePreload/.test(viteConfig) && /includes\('ScrollyStory'\)/.test(viteConfig)
);

// ---- SSG wiring ------------------------------------------------------------
const ssg = read('scripts/generateStaticPagesIncremental.js') || '';
const templateVersion = Number((ssg.match(/PSEO_TEMPLATE_VERSION = (\d+)/) || [])[1] || 0);
hard(`SSG template version >= 38 (found ${templateVersion || 'none'})`, templateVersion >= 38);
hard('SSG imports registry meta', /from '\.\.\/src\/data\/scrolly\/index\.js'/.test(ssg));
hard('SSG inject is try/catch-wrapped', /function injectStaticScrolly[\s\S]{0,200}try \{/.test(ssg));
hard('SSG story JSON rides pageData into cache hash', /scrollyStory:/.test(ssg));
hard(
  'SSG chapter headings are styled <p>, not h2/h3',
  /ds-chapter-heading/.test(ssg) && !/<h[23][^>]*class="ds-/.test(ssg)
);

// ---- Engine component -------------------------------------------------------
const engine = read('src/components/scrolly/ScrollyStory.jsx') || '';
hard('engine exists with closed stage vocabulary', /new Set\(\['table', 'kpi', 'bars'\]\)/.test(engine));
hard(
  'engine chapter headings are styled <p>, not h2/h3',
  /ds-chapter-heading/.test(engine) && !/<h[23][\s>]/.test(engine)
);
const css = read('src/components/scrolly/scrolly.css') || '';
hard('css caps mobile sheet at 52svh incl. dots', /52svh/.test(css));
hard('css honours prefers-reduced-motion', /prefers-reduced-motion: reduce/.test(css));
hard('css has print stacked layout', /@media print/.test(css));
hard('css has no scroll-snap/lock', !/scroll-snap|overflow:\s*hidden[^}]*body/.test(css));

// ---- Story data: warnings only, never gates --------------------------------
const STAGE_TYPES = new Set(['table', 'kpi', 'bars']);
const recompute = (check) => {
  const values = (check.values || []).map(Number);
  switch (check.op) {
    case 'sum': return values.reduce((a, b) => a + b, 0);
    case 'count': return values.length;
    case 'avg': return values.length ? values.reduce((a, b) => a + b, 0) / values.length : NaN;
    case 'distinct': return new Set(values).size;
    case 'diff': return values.length >= 2 ? values[0] - values[1] : NaN;
    default: return NaN;
  }
};

for (const meta of stories) {
  console.log(`\n— story: ${meta.slug}`);
  const raw = read(`src/data/scrolly/${meta.slug}.json`);
  warn('story JSON present', Boolean(raw));
  if (!raw) continue;
  let story = null;
  try {
    story = JSON.parse(raw);
  } catch (err) {
    warn(`story JSON parses (${err.message})`, false);
    continue;
  }
  warn('story slug matches registry', story.slug === meta.slug);
  const chapters = Array.isArray(story.chapters) ? story.chapters : [];
  warn(
    `chapter count matches registry (${chapters.length} vs ${meta.chapterCount})`,
    chapters.length === meta.chapterCount
  );
  chapters.forEach((chapter, i) => {
    warn(
      `chapter ${i + 1} "${chapter.heading || '?'}" stage type in closed vocabulary (${chapter.stage?.type})`,
      STAGE_TYPES.has(chapter.stage?.type)
    );
  });

  // Arithmetic: recompute every checks[] claim.
  const checks = Array.isArray(story.checks) ? story.checks : [];
  warn('story carries checks[] arithmetic', checks.length > 0);
  const covered = new Set();
  for (const check of checks) {
    const got = recompute(check);
    const tolerance = typeof check.tolerance === 'number' ? check.tolerance : 1e-9;
    const ok = Number.isFinite(got) && Math.abs(got - Number(check.expect)) <= tolerance;
    warn(`check ${check.id}: ${check.label} = ${got} (expect ${check.expect})`, ok);
    (check.values || []).forEach((v) => covered.add(Number(v)));
    covered.add(Number(check.expect));
  }
  // Every KPI/bar number on a stage should be backed by a check.
  for (const chapter of chapters) {
    const stage = chapter.stage || {};
    if (stage.type === 'kpi' || stage.type === 'bars') {
      for (const item of stage.items || []) {
        if (typeof item.value === 'number') {
          const backed = [...covered].some((v) => Math.abs(v - item.value) <= 0.01);
          warn(`stage number ${item.label}=${item.value} backed by checks[]`, backed);
        }
      }
    }
  }

  // Anchor heading must exist in the seed article (SSG degrades + warns
  // at build if WordPress renamed it; this catches drift early).
  const seedDir = path.join(root, 'src/data/wp-seed');
  let anchorFound = false;
  let articleFound = false;
  try {
    for (const file of fs.readdirSync(seedDir).filter((f) => f.startsWith('posts-'))) {
      const data = JSON.parse(fs.readFileSync(path.join(seedDir, file), 'utf-8'));
      const posts = Array.isArray(data) ? data : data.posts || [];
      const post = posts.find((p) => p.slug === meta.slug);
      if (!post) continue;
      articleFound = true;
      const html = post.content?.rendered || '';
      const headings = [...html.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)]
        .map((m) => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
      anchorFound = headings.includes(meta.anchorHeading);
      break;
    }
  } catch (err) {
    warn(`seed lookup for anchor (${err.message})`, false);
  }
  warn('flagship article present in wp-seed', articleFound);
  warn(`anchor heading "${meta.anchorHeading}" present in article`, anchorFound);
}

console.log(
  `\nverifyScrolly: ${hardFailures} hard failure(s), ${warnings} warning(s)` +
  (warnings ? ' — warnings degrade to plain/static article, deploy not gated' : '')
);
process.exit(hardFailures ? 1 : 0);
