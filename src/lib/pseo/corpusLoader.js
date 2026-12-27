// src/lib/pseo/corpusLoader.js
/**
 * Loads every pSEO corpus once (memoized, lazy chunks) and builds the
 * shared related-links graph, so React related sections match the SSG
 * graph exactly. Call after first paint — related links are below the fold.
 */
import { buildLinkGraph } from './relatedLinks.js';
import { curatedLinksFor, mergeCuratedRelated } from '../internalLinks.js';

const GLOSSARY_FILES = [
  'analytics', 'cloud-platforms', 'data-governance', 'data-integration',
  'data-modeling', 'data-observability', 'data-orchestration',
  'data-quality', 'data-warehousing', 'etl-elt', 'streaming', 'batch4',
];
const COMPARISON_FILES = [
  'analytics', 'cloud-platforms', 'data-integration', 'data-orchestration',
  'data-quality', 'data-transformation', 'data-warehousing', 'streaming', 'batch4',
];
const HOWTO_FILES = [
  'airflow', 'bigquery', 'databricks', 'dbt', 'duckdb', 'snowflake',
  'spark', 'trino', 'kafka', 'postgres', 'sql', 'aws', 'duckdb-batch4', 'spark-batch4', 'trino-batch4',
];

let graphPromise = null;

async function loadJsonChunks(kind, files) {
  const chunks = await Promise.all(
    files.map((f) =>
      import(`../../data/pseo/${kind}/${f}.json`)
        .then((m) => m.default)
        .catch(() => [])
    )
  );
  return chunks.flat();
}

export async function loadPseoCorpora() {
  const [glossary, comparisons, howto, errors, reference, cheatsheetMod, articlesMod, overridesMod] =
    await Promise.all([
      loadJsonChunks('glossary', GLOSSARY_FILES),
      loadJsonChunks('comparisons', COMPARISON_FILES),
      loadJsonChunks('howto', HOWTO_FILES),
      loadJsonChunks('errors', ['errors', 'batch4']),
      loadJsonChunks('reference', ['reference', 'batch4']),
      import('../../data/cheatsheetData.js').catch(() => ({ cheatsheets: [] })),
      import('../../data/pseo/articles.json').then((m) => m.default).catch(() => []),
      import('../../data/pseo/compareReferenceLinks.json').then((m) => m.default).catch(() => ({})),
    ]);
  return {
    corpora: {
      glossary,
      comparisons,
      'how-to': howto,
      errors,
      reference,
      cheatsheets: cheatsheetMod.cheatsheets || [],
    },
    articles: articlesMod,
    linkOptions: {
      extraLinks: overridesMod.extraLinks || {},
      suppressLinks: overridesMod.suppressLinks || {},
    },
  };
}

/** Memoized link graph: { linksById, indegree, nodes, stats } */
export function getLinkGraph() {
  if (!graphPromise) {
    graphPromise = Promise.all([
      loadPseoCorpora(),
      import('../../data/pseo/howtoErrorsLinks.js').catch(() => null),
    ]).then(([{ corpora, articles, linkOptions }, overlay]) => {
      const links = overlay?.HOWTO_ERRORS_LINKS;
      return buildLinkGraph(corpora, articles, {
        extraLinks: linkOptions?.extraLinks || {},
        suppressLinks: linkOptions?.suppressLinks || {},
        suppressEdges: new Set([
          ...(links?.suppressFiller || []),
          ...(links?.suppressSameTask || []),
        ]),
      });
    });
    graphPromise.catch(() => { graphPromise = null; });
  }
  return graphPromise;
}

/** Resolved related links for one page, [] until/unless graph loads. */
export async function getResolvedRelated(cluster, slug) {
  const graph = await getLinkGraph();
  const links = graph.linksById.get(`${cluster}:${slug}`) || [];
  if (cluster !== 'glossary') return links;
  // Curated cross-section links (2026-12-20 audit): same merge the SSG
  // script applies, so hydrated and prerendered rails match.
  try {
    const mod = await import('../../data/internalLinks.json');
    return mergeCuratedRelated(links, curatedLinksFor(mod.default, `/glossary/${slug}/`));
  } catch {
    return links;
  }
}
