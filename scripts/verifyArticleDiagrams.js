// Article diagram specs (src/data/articleDiagrams.js): every spec must
// point at a real article and carry a complete, steppable node chain.
// The package.json test:diagrams entry existed without this file, so the
// check silently never ran (found in the 24 Dec 2026 verifier sweep).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import DIAGRAMS, { getArticleDiagram } from '../src/data/articleDiagrams.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const check = (ok, msg) => {
  if (!ok) {
    console.error(`❌ ${msg}`);
    failed += 1;
  }
};

const articles = JSON.parse(readFileSync(join(root, 'src/data/pseo/articles.json'), 'utf8'));
const articleSlugs = new Set(articles.map((a) => a.slug));
const slugs = Object.keys(DIAGRAMS);
check(slugs.length > 0, 'at least one article diagram spec exists');

for (const slug of slugs) {
  const spec = DIAGRAMS[slug];
  check(articleSlugs.has(slug), `${slug}: diagram article must exist in articles.json`);
  check(getArticleDiagram(slug) === spec, `${slug}: getArticleDiagram returns the spec`);
  check(Boolean(spec.title?.trim()), `${slug}: diagram needs a title`);
  check(Array.isArray(spec.nodes) && spec.nodes.length >= 3, `${slug}: diagram needs >=3 nodes`);
  const ids = new Set();
  for (const node of spec.nodes || []) {
    check(Boolean(node.id && node.label?.trim() && node.detail?.trim()),
      `${slug}: every node needs id, label and detail`);
    check(!ids.has(node.id), `${slug}: duplicate node id ${node.id}`);
    ids.add(node.id);
  }
}
check(getArticleDiagram('no-such-article') === null, 'unknown slug returns null, not a throw');

// Both render paths must stay wired: React article page + SSG fallback.
check(readFileSync(join(root, 'src/pages/ArticlePage.jsx'), 'utf8').includes('getArticleDiagram'),
  'ArticlePage must render the diagram spec');
check(readFileSync(join(root, 'scripts/generateStaticPagesIncremental.js'), 'utf8').includes('getArticleDiagram'),
  'SSG generator must render the diagram static fallback');

if (failed > 0) {
  console.error(`\n❌ Article diagrams check failed (${failed})`);
  process.exit(1);
}
console.log(`✅ Article diagrams: ${slugs.length} specs, all on real articles with complete node chains`);
