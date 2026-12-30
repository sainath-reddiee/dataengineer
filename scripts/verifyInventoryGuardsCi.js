// CI/local entry point for inventory guards (Hostinger-exit Phase 1).
// Wired from package.json lifecycle hooks so guards run even though
// .github/workflows/deploy.yml cannot be edited by the GitHub App (403).
// Stages: pre (prebuild:vite) | verify (end of build:verify) |
//         ship (postpages:prepare, dist-pages/)
// Fail-closed in CI: guard failure exits non-zero, nothing deploys.
// Residual gap: content-only CI path skipping build:vite + build:verify
// and invoking prepareCloudflarePages.js directly does not fire hooks;
// in-generator/prune floors still bind there. prepare/committed stage
// deliberately NOT wired: CI cache restore overwrites public/sitemap.xml
// before npm ci, so a committed-stage check would false-fire.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IN_CI = process.env.GITHUB_ACTIONS === 'true' || process.env.CI === 'true';
const CHILDREN = [
  'sitemap-articles.xml', 'sitemap-interview.xml', 'sitemap-practice.xml',
  'sitemap-tools.xml', 'sitemap-concepts-glossary.xml',
  'sitemap-howto-compare-errors-reference-cheatsheets.xml',
  'sitemap-tags-categories.xml', 'sitemap-core.xml',
  'sitemap-index.xml', 'sitemap.xml',
];

const i = process.argv.indexOf('--stage');
const stage = i >= 0 ? process.argv[i + 1] : '';
if (!['pre', 'verify', 'ship'].includes(stage)) {
  console.error(`verifyInventoryGuardsCi: bad --stage "${stage}"`);
  process.exit(2);
}

// Baseline = committed sitemap at HEAD (pre-generation inventory in CI).
// Same-push committed shrink is invisible to delta; floors still catch it.
function extractBaseline() {
  const dir = path.join(ROOT, '.inventory', 'baseline');
  fs.mkdirSync(dir, { recursive: true });
  for (const name of CHILDREN) {
    const out = execFileSync('git', ['show', `HEAD:public/${name}`], {
      cwd: ROOT, maxBuffer: 64 * 1024 * 1024,
    });
    fs.writeFileSync(path.join(dir, name), out);
  }
  return dir;
}

let baselineDir = null;
try {
  baselineDir = extractBaseline();
} catch (e) {
  if (IN_CI) {
    console.error(`verifyInventoryGuardsCi: baseline extraction failed in CI: ${e.message}`);
    process.exit(1);
  }
  console.log(`::warning::verifyInventoryGuardsCi: no baseline (${e.message}); delta guard skipped locally`);
}

const dir = stage === 'ship' ? 'dist-pages' : 'public';
if (stage === 'ship' && !fs.existsSync(path.join(ROOT, dir))) {
  console.error(`verifyInventoryGuardsCi: ship dir ${dir}/ missing — failing closed`);
  process.exit(1);
}

const args = [
  path.join(ROOT, 'scripts', 'verifyInventoryGuards.js'),
  '--dir', dir, '--stage', stage,
  '--llm', 'public/llm-sitemap.json',
  '--articles-json', 'public/articles.json',
  '--home-counts', 'src/data/homeCounts.json',
];
if (baselineDir) args.push('--baseline-dir', baselineDir);

const res = spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit' });
if (res.error) throw res.error;
process.exit(res.status === null ? 1 : res.status);
