/**
 * Concept wiring generator (Batch B, 23 Dec 2026).
 * For every /concepts/:slug/ node, pick at most one extra article, one
 * reference (how-to/compare/cheatsheet/reference) and one practical
 * (tool/error) link by title/slug token relevance (IDF-weighted), on top
 * of the existing primary/secondary links from atlasData.resolveNode.
 * Below-threshold matches are skipped honestly — no forced link spam.
 * Manual OVERRIDES fix audited odd links and known-good targets the
 * scorer cannot see. Output: src/data/conceptWiring.json (compact,
 * imported by ConceptsPage + the SSG generator; no catalog in bundle).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveNode } from '../src/components/concepts/atlasData.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = path.join(root, 'src', 'data');
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const readDir = (rel) => fs.readdirSync(path.join(data, 'pseo', rel))
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => readJson(path.join(data, 'pseo', rel, f)));

const { cheatsheets } = await import(path.join(data, 'cheatsheetData.js'));
const { routedTools } = await import(path.join(data, 'toolsCatalog.js'));

const pools = {
  articles: readJson(path.join(data, 'pseo', 'articles.json'))
    .map((a) => ({ slug: a.slug, title: a.title, url: `/articles/${a.slug}/`, kind: 'article' })),
  reference: [
    ...readDir('howto').map((a) => ({ slug: a.slug, title: a.title, url: `/how-to/${a.slug}/`, kind: 'how-to' })),
    ...readDir('comparisons').map((a) => ({ slug: a.slug, title: `${a.toolA} vs ${a.toolB}`, url: `/compare/${a.slug}/`, kind: 'compare' })),
    ...cheatsheets.map((a) => ({ slug: a.slug, title: a.title, url: `/cheatsheets/${a.slug}/`, kind: 'cheatsheets' })),
    ...readDir('reference').map((a) => ({ slug: a.slug, title: a.title || a.slug, url: `/reference/${a.slug}/`, kind: 'reference' })),
  ],
  practical: [
    ...routedTools().map((a) => ({ slug: a.slug, title: a.title, url: `/tools/${a.slug}/`, kind: 'tool' })),
    ...readDir('errors').map((a) => ({ slug: a.slug, title: a.title, url: `/errors/${a.slug}/`, kind: 'errors' })),
  ],
  glossary: readDir('glossary')
    .map((a) => ({ slug: a.slug, title: a.term, url: `/glossary/${a.slug}/`, kind: 'glossary' })),
};

// Audited odd links (23 Dec) + known-good targets. Values are URLs that
// must exist in a pool; the generator fails loudly if one does not.
const OVERRIDES = {
  oltp: { reference: '/glossary/olap/', practical: null },
  'cap-theorem': { reference: '/glossary/cap-theorem/', practical: null },
  'the-role-of-a-data-engineer': { reference: '/cheatsheets/data-engineering-interview-questions/', practical: null },
  'business-intelligence': { reference: '/compare/tableau-vs-power-bi/', practical: '/tools/bi-dashboard-query-cost-calculator/' },
  'data-governance': { article: '/articles/data-governance-operating-model-small-team/', reference: '/cheatsheets/snowflake-governance-interview/', practical: '/tools/snowflake-rbac-grant-generator/' },
  'medallion-architecture': { article: '/articles/medallion-architecture-reconsidered/', reference: null, practical: null },
  idempotency: { article: '/articles/idempotent-replay-design-reprocessing-without-duplicating-gold/', reference: '/how-to/how-to-load-files-idempotently-with-copy-into-in-snowflake/', practical: null },
  'retrieval-augmented-generation': { article: '/articles/cortex-search-rag-snowflake-warehouse-documents/', reference: null, practical: null },
  'data-vault': { article: '/articles/data-vault-vs-kimball-vs-one-big-table-modeling-style/', reference: null, practical: null },
  'dimensional-modeling': { reference: '/glossary/star-schema/', practical: '/tools/star-schema-generator/' },
  'data-lakehouse': { article: '/articles/build-data-lakehouse-on-azure/', reference: '/compare/delta-lake-vs-iceberg/', practical: null },
  'data-mesh': { article: '/articles/data-mesh-vs-central-platform-small-team/', reference: null, practical: null },
  denormalization: { article: '/articles/normalisation-vs-denormalisation-data-warehouse/', reference: '/glossary/star-schema/', practical: '/tools/star-schema-generator/' },
  granularity: { article: '/articles/grain-and-join-fanout-sql-duplicate-rows-metrics/', reference: null, practical: null },
  'reverse-etl': { article: '/articles/reverse-etl-hightouch-census-decision-guide/', reference: null, practical: null },
  'data-product': { article: '/articles/data-product-design-consumers-contracts/', reference: null, practical: null },
  dag: { article: null },
  'apache-airflow': { article: null },
  etl: { article: null },
  elt: { article: null },
  'data-modeling': { article: '/articles/dimensional-modeling-kimball-fact-dimension-bus-matrix/' },
  'master-data-management': { article: '/articles/master-data-management-golden-record/', reference: null, practical: null },
};

const STOP = new Set('data engineering engineer the a an of vs and or in on for to with how what is are explained guide tutorial production'.split(' '));
const toks = (s) => [...new Set(String(s).toLowerCase().split(/[^a-z0-9]+/).filter((t) => t && !STOP.has(t) && t.length > 1))];
const all = Object.values(pools).flat();
const df = new Map();
for (const item of all) for (const t of toks(`${item.slug} ${item.title}`)) df.set(t, (df.get(t) || 0) + 1);
const N = all.length;
function score(node, item) {
  const nt = toks(`${node.slug} ${node.name}`);
  const it = new Set(toks(`${item.slug} ${item.title}`));
  const inter = nt.filter((t) => it.has(t));
  if (!inter.length) return 0;
  let s = inter.reduce((sum, t) => sum + Math.log(N / (1 + df.get(t))), 0);
  if (item.title.toLowerCase().includes(node.name.toLowerCase()) || item.slug.includes(node.slug)) s += 6;
  if (inter.length >= 2) s += 2;
  return s;
}
const THRESHOLD = { articles: 7, reference: 7, practical: 8 };

const concepts = readJson(path.join(data, 'concepts.json'));
const byUrl = new Map(all.map((i) => [i.url, i]));
const wiring = {};
const counts = { article: 0, reference: 0, practical: 0, glossaryReciprocal: 0 };
const glossaryToConcept = {};

for (const node of concepts.nodes) {
  const { primary, secondary } = resolveNode(node, concepts.primers);
  const existing = new Set([primary.url, ...secondary.map((s) => s.url), `/concepts/${node.slug}/`]);
  const hasArticle = [primary, ...secondary].some((l) => l.kind === 'article');
  const entry = {};
  const ov = OVERRIDES[node.slug] || {};
  for (const [slot, poolName] of [['article', 'articles'], ['reference', 'reference'], ['practical', 'practical']]) {
    if (slot === 'article' && hasArticle && !ov.article) continue;
    if (ov[slot] === null) continue;
    let pick = null;
    if (ov[slot]) {
      pick = byUrl.get(ov[slot]);
      if (!pick) throw new Error(`Override target missing from pools: ${node.slug} -> ${ov[slot]}`);
    } else {
      const ranked = pools[poolName]
        .filter((i) => !existing.has(i.url))
        .map((i) => [score(node, i), i])
        .sort((a, b) => b[0] - a[0]);
      if (ranked[0] && ranked[0][0] >= THRESHOLD[poolName]) pick = ranked[0][1];
    }
    if (pick && !existing.has(pick.url)) {
      entry[slot] = { url: pick.url, title: pick.title, kind: pick.kind };
      existing.add(pick.url);
      counts[slot]++;
    }
  }
  if (Object.keys(entry).length) wiring[node.slug] = entry;

  // Reciprocal glossary -> concept: exact slug, primary glossary, or
  // glossary term equal to the concept name.
  const gloss = pools.glossary.find((g) => g.slug === node.slug)
    || pools.glossary.find((g) => g.url === primary.url)
    || pools.glossary.find((g) => g.title.toLowerCase() === node.name.toLowerCase());
  if (gloss && !glossaryToConcept[gloss.slug]) {
    glossaryToConcept[gloss.slug] = node.slug;
    counts.glossaryReciprocal++;
  }
}

const out = { wiring, glossaryToConcept };
fs.writeFileSync(path.join(data, 'conceptWiring.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(`conceptWiring.json: nodes=${concepts.nodes.length} wired=${Object.keys(wiring).length} ` +
  `article=${counts.article} reference=${counts.reference} practical=${counts.practical} ` +
  `glossaryReciprocal=${counts.glossaryReciprocal}`);
