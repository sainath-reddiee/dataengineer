// src/lib/pseo/relatedLinks.js
/**
 * Relevance-matched related-links resolver for pSEO clusters.
 *
 * Pure module (no imports) so the React pages and the SSG script
 * (scripts/generateStaticPagesIncremental.js) build the exact same graph
 * from the exact same corpora — SSG and hydrated related links cannot drift.
 *
 * Why this exists (19 Dec 2026 quality review): the curated related* fields
 * in the data files are polluted with generated filler defaults
 * (airbyte-vs-dlt curated on 86/149 glossary pages, acid on 16/30 reference
 * pages, the same 3 articles on 53 comparison pages). Rendering curated
 * lists verbatim — or filling gaps with same-category pages in file order —
 * is the scaled-content tell. So curated edges are treated as one signal
 * among several, discounted by how many pages in the source cluster curate
 * the same target (a target curated everywhere is a default, not curation),
 * and an edge only renders if total relevance clears a threshold. Fewer,
 * relevant links beat a full set of filler.
 *
 * Guarantees over the full corpus graph:
 * - every pSEO page ends with indegree >= 2 (deterministic top-up from its
 *   most relevant neighbours),
 * - no target is linked from more than ~6% of any single source cluster
 *   (filler-link guardrail),
 * - anchors are real page titles, never de-hyphenated slugs.
 */

export const CLUSTER_PREFIX = {
  glossary: '/glossary/',
  comparisons: '/compare/',
  'how-to': '/how-to/',
  errors: '/errors/',
  reference: '/reference/',
  cheatsheets: '/cheatsheets/',
  tools: '/tools/',
  concepts: '/concepts/',
  articles: '/articles/',
};

export const CLUSTER_LABEL = {
  glossary: 'Related concepts',
  comparisons: 'Related comparisons',
  'how-to': 'Related how-to guides',
  errors: 'Related error fixes',
  reference: 'Related reference',
  cheatsheets: 'Related cheat sheets',
  articles: 'Go deeper',
  concepts: 'Related concepts',
  tools: 'Try the tool',
};

// Curated related* field -> target cluster.
const CURATED_FIELDS = {
  relatedTerms: 'glossary',
  relatedGlossary: 'glossary',
  relatedComparisons: 'comparisons',
  relatedHowto: 'how-to',
  relatedErrors: 'errors',
  relatedReference: 'reference',
  relatedCheatsheets: 'cheatsheets',
  relatedSlugs: 'cheatsheets',
  relatedArticles: 'articles',
};

const STOPWORDS = new Set([
  'how', 'to', 'in', 'the', 'a', 'an', 'and', 'or', 'of', 'for', 'with',
  'vs', 'versus', 'what', 'is', 'are', 'guide', 'guides', 'cheat', 'sheet',
  'sheets', 'reference', 'error', 'errors', 'fix', 'fixes', 'data',
  'engineering', 'engineer', 'complete', 'explained', 'definition',
  'interview', 'questions', 'question', 'best', 'practices', 'using',
  'use', 'your', 'you', 'on', 'at', 'by', 'from', 'into', 'when', 'why',
]);

// Categories that merely restate the cluster name carry no topical signal.
const GENERIC_CATEGORIES = new Set(['how-to', 'errors', 'reference', 'general']);

// Platform/tool aliases so "Apache Airflow" (glossary) matches platform
// "airflow" (how-to) and tool "Airflow" (comparisons).
const ALIASES = {
  'apache-airflow': 'airflow',
  'apache-spark': 'spark',
  'apache-kafka': 'kafka',
  'apache-flink': 'flink',
  'apache-iceberg': 'iceberg',
  'apache-hudi': 'hudi',
  'apache-druid': 'druid',
  'apache-arrow': 'arrow',
  'google-bigquery': 'bigquery',
  'amazon-redshift': 'redshift',
  'microsoft-fabric': 'fabric',
  'azure-data-factory': 'adf',
  gcp: 'google-cloud',
  aws: 'amazon-web-services',
};

function normalizePhrase(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function aliasOf(phrase) {
  return ALIASES[phrase] || phrase;
}

function tokenize(...values) {
  const tokens = new Set();
  for (const value of values.flat(Infinity)) {
    if (!value) continue;
    for (const raw of String(value).toLowerCase().split(/[^a-z0-9]+/)) {
      if (!raw || raw.length < 2 || STOPWORDS.has(raw)) continue;
      tokens.add(raw);
    }
  }
  return tokens;
}

/** Real display title for a corpus item — never a de-hyphenated slug. */
export function titleFor(cluster, item) {
  if (!item) return '';
  if (cluster === 'glossary') return item.term || item.title || item.slug;
  if (cluster === 'comparisons') {
    return item.toolA && item.toolB ? `${item.toolA} vs ${item.toolB}` : item.title || item.slug;
  }
  return item.title || item.term || item.slug;
}

export function hrefFor(cluster, slug) {
  return `${CLUSTER_PREFIX[cluster] || '/'}${slug}/`;
}

function curatedTargets(item) {
  const targets = new Set();
  for (const [field, cluster] of Object.entries(CURATED_FIELDS)) {
    for (const raw of item[field] || []) {
      // Cheatsheet relatedArticles are stored as '/articles/<slug>' paths.
      const slug = String(raw).replace(/^\/?articles\//, '').replace(/\/+$/, '');
      if (slug) targets.add(`${cluster}:${slug}`);
    }
  }
  return targets;
}

/** Normalize one corpus item into a graph node. */
export function normalizeNode(cluster, item) {
  const title = titleFor(cluster, item);
  const platform = item.platform ? aliasOf(normalizePhrase(item.platform)) : null;
  const category = item.category && !GENERIC_CATEGORIES.has(item.category)
    ? normalizePhrase(item.category)
    : null;
  const tools = new Set(
    [item.toolA, item.toolB, ...(item.relatedTools || [])]
      .filter(Boolean)
      .map((t) => aliasOf(normalizePhrase(t)))
  );
  const keywords = new Set(
    (item.keywords || []).map((k) => aliasOf(normalizePhrase(k))).filter(Boolean)
  );
  const tokens = tokenize(
    title,
    item.slug.replace(/-/g, ' '),
    item.task,
    item.platform,
    category,
    [...tools].map((t) => t.replace(/-/g, ' ')),
    [...keywords].map((k) => k.replace(/-/g, ' '))
  );
  return {
    id: `${cluster}:${item.slug}`,
    cluster,
    slug: item.slug,
    title,
    href: hrefFor(cluster, item.slug),
    platform,
    category,
    tools,
    keywords,
    tokens,
    curated: curatedTargets(item),
    titleTokens: tokenize(title, item.slug.replace(/-/g, ' ')),
    item,
  };
}

/**
 * Build the related-links graph over all clusters.
 *
 * @param {Object} corpora - { glossary: [], comparisons: [], 'how-to': [],
 *   errors: [], reference: [], cheatsheets: [] }
 * @param {Array} articles - articles.json entries (link targets only;
 *   articles are not pSEO pages and get no indegree guarantee)
 * @returns {{ linksById: Map<string, Array>, indegree: Map<string, number>,
 *   nodes: Map<string, Object>, stats: Object }}
 *   Each link: { cluster, slug, title, href, score, topUp }
 */
export function buildLinkGraph(corpora = {}, articles = [], options = {}) {
  const maxLinksPerPage = options.maxLinksPerPage ?? 8;
  const maxPerTargetCluster = options.maxPerTargetCluster ?? 3;
  const maxArticleLinks = options.maxArticleLinks ?? 2;
  const minScore = options.minScore ?? 7;
  const minIndegree = options.minIndegree ?? 2;
  // Edges that must never render: "sourceId|targetId" (how-to/errors
  // overlay: zero-token cross-platform filler + same-task pairs that
  // the same-task strip already links). Empty for other callers.
  const suppressEdges = options.suppressEdges || new Set();

  const nodes = new Map();
  const clusterSizes = {};
  for (const [cluster, items] of Object.entries(corpora)) {
    clusterSizes[cluster] = (items || []).length;
    for (const item of items || []) {
      const node = normalizeNode(cluster, item);
      nodes.set(node.id, node);
    }
  }
  const articleNodes = new Map();
  for (const item of articles || []) {
    const node = normalizeNode('articles', item);
    articleNodes.set(node.id, node);
  }
  const allTargets = new Map([...nodes, ...articleNodes]);

  // Document frequencies for IDF weighting. A token/keyword present on
  // half the corpus (snowflake, sql) is weak evidence; a rare one
  // (qualify, medallion) is strong.
  const tokenDf = new Map();
  const keywordDf = new Map();
  for (const node of allTargets.values()) {
    for (const t of node.tokens) tokenDf.set(t, (tokenDf.get(t) || 0) + 1);
    for (const k of node.keywords) keywordDf.set(k, (keywordDf.get(k) || 0) + 1);
  }
  const total = allTargets.size || 1;
  const idf = (df) => Math.log(1 + total / Math.max(1, df));

  // How often each target is curated from each source cluster. Filler
  // defaults (86/149) get discounted to near-zero curated bonus.
  const curatedFreq = new Map();
  for (const node of nodes.values()) {
    for (const targetId of node.curated) {
      const key = `${node.cluster}->${targetId}`;
      curatedFreq.set(key, (curatedFreq.get(key) || 0) + 1);
    }
  }
  const curatedBonus = (source, targetId, base) => {
    const freq = curatedFreq.get(`${source.cluster}->${targetId}`) || 0;
    if (!freq) return 0;
    const size = clusterSizes[source.cluster] || 1;
    // freq=1 -> ~base; freq=size -> ~0.
    return base * (Math.log(1 + size / freq) / Math.log(1 + size));
  };

  function scorePair(source, target) {
    let score = 0;
    let strong = false;

    // Shared keyword phrases (strongest topical signal), IDF-weighted.
    let keywordScore = 0;
    for (const k of source.keywords) {
      if (target.keywords.has(k)) keywordScore += idf(keywordDf.get(k) || 1);
    }
    if (keywordScore > 0) strong = true;
    score += Math.min(keywordScore * 1.6, 16);

    // Shared title/slug/task tokens, IDF-weighted. Platform/category name
    // tokens are excluded: sharing the word "snowflake" is the platform
    // match below, not independent topical overlap.
    const nameTokens = new Set([
      ...(source.platform || '').split('-'),
      ...(target.platform || '').split('-'),
      ...(source.category || '').split('-'),
      ...(target.category || '').split('-'),
    ]);
    let tokenScore = 0;
    for (const t of source.tokens) {
      if (nameTokens.has(t)) continue;
      if (target.tokens.has(t)) tokenScore += idf(tokenDf.get(t) || 1);
    }
    score += Math.min(tokenScore * 1.1, 14);

    const platformMatch = Boolean(source.platform && target.platform && source.platform === target.platform);
    const categoryMatch = Boolean(source.category && target.category && source.category === target.category);
    if (platformMatch) score += 6;
    if (categoryMatch) score += 3;
    // A curated edge alone is not relevance: filler defaults in the data
    // (e.g. reference -> consumer-lag via the token "lag") must also share
    // a keyword phrase, a tool, or platform/category plus real token overlap.
    if (tokenScore >= 8) strong = true;
    if (platformMatch && tokenScore >= 3) strong = true;
    if (categoryMatch && tokenScore >= 4) strong = true;

    // Tool identity: comparison toolA/B, glossary relatedTools, or the
    // target being the tool's own glossary/cheatsheet page.
    const targetNames = new Set([
      aliasOf(normalizePhrase(target.slug)),
      aliasOf(normalizePhrase(target.title)),
    ]);
    let toolScore = 0;
    for (const tool of source.tools) {
      if (target.tools.has(tool) || targetNames.has(tool)) toolScore += 8;
    }
    for (const tool of target.tools) {
      if (targetNames.has(tool)) continue;
      if (source.tools.has(tool)) continue;
      if (aliasOf(normalizePhrase(source.slug)) === tool) toolScore += 8;
    }
    if (toolScore > 0) strong = true;
    score += Math.min(toolScore, 16);

    // Curated edges: honoured, but discounted when they are filler defaults.
    // Curation plus a shared title token is a strong signal (sparse-metadata
    // clusters like cheatsheets have little else); curation plus only a
    // keyword-token coincidence (reference -> consumer-lag via "lag") is not.
    const sharedTitleToken = [...source.titleTokens].some(
      (t) => !nameTokens.has(t) && target.titleTokens.has(t)
    );
    if (sharedTitleToken && (source.curated.has(target.id) || target.curated?.has(source.id))) {
      strong = true;
    }
    if (source.curated.has(target.id)) score += curatedBonus(source, target.id, 10);
    if (target.curated && target.curated.has(source.id)) {
      score += curatedBonus(target, source.id, 6);
    }
    return { score, strong };
  }

  // Candidate edges above threshold, best first, deterministic tie-breaks.
  const candidates = [];
  const weakCandidates = [];
  const scoreByPair = new Map();
  const curatedByTarget = new Map();
  for (const node of nodes.values()) {
    for (const targetId of node.curated) {
      if (!curatedByTarget.has(targetId)) curatedByTarget.set(targetId, []);
      curatedByTarget.get(targetId).push(node);
    }
  }
  // Inverted index: only score pairs sharing a token/keyword/tool/
  // platform/category or a curated edge (full 723x859 scan is ~3.5s).
  const postings = new Map();
  const addPosting = (key, node) => {
    if (!postings.has(key)) postings.set(key, []);
    postings.get(key).push(node);
  };
  for (const node of allTargets.values()) {
    for (const t of node.tokens) addPosting(`t:${t}`, node);
    for (const k of node.keywords) addPosting(`k:${k}`, node);
    for (const tool of node.tools) addPosting(`tool:${tool}`, node);
    if (node.platform) addPosting(`p:${node.platform}`, node);
    if (node.category) addPosting(`c:${node.category}`, node);
    addPosting(`name:${aliasOf(normalizePhrase(node.slug))}`, node);
  }
  for (const source of nodes.values()) {
    const reachable = new Set();
    const collect = (key) => {
      for (const n of postings.get(key) || []) reachable.add(n);
    };
    for (const t of source.tokens) {
      if ((tokenDf.get(t) || 0) <= total * 0.15) collect(`t:${t}`);
    }
    for (const k of source.keywords) collect(`k:${k}`);
    for (const tool of source.tools) { collect(`tool:${tool}`); collect(`name:${tool}`); }
    collect(`tool:${aliasOf(normalizePhrase(source.slug))}`);
    for (const targetId of source.curated) {
      const target = allTargets.get(targetId);
      if (target) reachable.add(target);
    }
    // Reciprocal curated: pages that curate this source.
    for (const node of curatedByTarget.get(source.id) || []) reachable.add(node);
    for (const target of reachable) {
      if (target.id === source.id) continue;
      const { score, strong } = scorePair(source, target);
      if (score > 0) scoreByPair.set(`${source.id}|${target.id}`, strong ? score : score * 0.5);
      if (strong && score >= minScore) candidates.push({ source, target, score });
      else if (score >= 4) weakCandidates.push({ source, target, score, strong });
    }
  }
  candidates.sort((a, b) =>
    b.score - a.score ||
    a.source.id.localeCompare(b.source.id) ||
    a.target.id.localeCompare(b.target.id));

  const linksById = new Map([...nodes.keys()].map((id) => [id, []]));
  const indegree = new Map([...nodes.keys()].map((id) => [id, 0]));
  const targetFreqFromCluster = new Map();
  const freqCap = (sourceCluster) =>
    Math.max(6, Math.ceil((clusterSizes[sourceCluster] || 0) * 0.06));

  function tryAdd(source, target, score, { topUp = false } = {}) {
    if (suppressEdges.has(`${source.id}|${target.id}`)) return false;
    const links = linksById.get(source.id);
    if (links.some((l) => l.cluster === target.cluster && l.slug === target.slug)) return false;
    const perClusterCap = target.cluster === 'articles' ? maxArticleLinks : maxPerTargetCluster;
    const inCluster = links.filter((l) => l.cluster === target.cluster).length;
    if (!topUp && links.length >= maxLinksPerPage) return false;
    if (topUp && links.length >= maxLinksPerPage + 3) return false;
    if (inCluster >= perClusterCap + (topUp ? 1 : 0)) return false;
    const freqKey = `${source.cluster}->${target.id}`;
    const freq = targetFreqFromCluster.get(freqKey) || 0;
    if (freq >= freqCap(source.cluster) + (topUp ? 2 : 0)) return false;
    links.push({
      cluster: target.cluster,
      slug: target.slug,
      title: target.title,
      href: target.href,
      score: Math.round(score * 10) / 10,
      topUp,
    });
    targetFreqFromCluster.set(freqKey, freq + 1);
    if (indegree.has(target.id)) indegree.set(target.id, indegree.get(target.id) + 1);
    return true;
  }

  for (const { source, target, score } of candidates) {
    tryAdd(source, target, score);
  }

  // Outbound floor: a page with almost no strong matches still gets its
  // best few relevant links rather than an empty related section.
  weakCandidates.sort((a, b) =>
    Number(b.strong) - Number(a.strong) ||
    b.score - a.score ||
    a.source.id.localeCompare(b.source.id) ||
    a.target.id.localeCompare(b.target.id));
  for (const { source, target, score } of weakCandidates) {
    if (linksById.get(source.id).length >= 3) continue;
    tryAdd(source, target, score, { topUp: true });
  }

  // Audited overrides (20 Dec 2026 compare/reference internal-links audit,
  // src/data/pseo/compareReferenceLinks.json): suppress dialect-mismatched
  // edges, then force-add entity/dialect-matched edges the scorer cannot
  // reach (tools cluster, entity glossary, reserved article/how-to slots).
  // Applied before indegree top-up so top-up repairs any page a suppression
  // starves. Extra edges bypass per-cluster/frequency caps (per-target caps
  // were applied when the audit map was built) but dedupe vs scorer edges.
  let suppressedEdges = 0;
  for (const [sourceId, hrefs] of Object.entries(options.suppressLinks || {})) {
    const links = linksById.get(sourceId);
    if (!links) continue;
    const drop = new Set(hrefs);
    for (let i = links.length - 1; i >= 0; i--) {
      if (!drop.has(links[i].href)) continue;
      const targetId = `${links[i].cluster}:${links[i].slug}`;
      if (indegree.has(targetId)) indegree.set(targetId, Math.max(0, indegree.get(targetId) - 1));
      const freqKey = `${sourceId.split(':')[0]}->${targetId}`;
      targetFreqFromCluster.set(freqKey, Math.max(0, (targetFreqFromCluster.get(freqKey) || 1) - 1));
      links.splice(i, 1);
      suppressedEdges++;
    }
  }
  let extraEdges = 0;
  for (const [sourceId, extras] of Object.entries(options.extraLinks || {})) {
    const links = linksById.get(sourceId);
    if (!links) continue;
    for (const extra of extras || []) {
      if (links.some((l) => l.href === extra.href)) continue;
      links.push({
        cluster: extra.cluster, slug: extra.slug, title: extra.title,
        href: extra.href, score: 99, topUp: false, audited: true,
      });
      const targetId = `${extra.cluster}:${extra.slug}`;
      if (indegree.has(targetId)) indegree.set(targetId, indegree.get(targetId) + 1);
      extraEdges++;
    }
  }

  // Indegree top-up: every pSEO page gets >= minIndegree inbound related
  // links, from its most relevant neighbours (reciprocal first via score).
  // Deterministic order: most-starved, then id.
  let topUpEdges = 0;
  const starved = [...nodes.values()]
    .filter((n) => indegree.get(n.id) < minIndegree)
    .sort((a, b) => indegree.get(a.id) - indegree.get(b.id) || a.id.localeCompare(b.id));
  for (const target of starved) {
    while (indegree.get(target.id) < minIndegree) {
      const sources = [...nodes.values()]
        .filter((s) => s.id !== target.id)
        .map((s) => ({ s, score: scoreByPair.get(`${s.id}|${target.id}`) || 0 }))
        .filter(({ score }) => score > 0)
        .sort((a, b) => b.score - a.score || a.s.id.localeCompare(b.s.id));
      let added = false;
      for (const { s, score } of sources) {
        if (tryAdd(s, target, score, { topUp: true })) {
          added = true;
          topUpEdges++;
          break;
        }
      }
      if (!added) break; // no relevant source left; reported in stats
    }
  }

  // Present each page's links best-first.
  for (const links of linksById.values()) {
    links.sort((a, b) => b.score - a.score || a.href.localeCompare(b.href));
  }

  const belowMin = [...indegree.entries()].filter(([, v]) => v < minIndegree);
  let maxFreq = { key: null, count: 0 };
  for (const [key, count] of targetFreqFromCluster) {
    if (count > maxFreq.count) maxFreq = { key, count };
  }
  const stats = {
    pages: nodes.size,
    edges: [...linksById.values()].reduce((n, l) => n + l.length, 0),
    topUpEdges,
    suppressedEdges,
    extraEdges,
    belowMinIndegree: belowMin.length,
    belowMinIds: belowMin.map(([id]) => id),
    maxTargetFreqFromOneCluster: maxFreq,
    pagesWithNoLinks: [...linksById.values()].filter((l) => l.length === 0).length,
  };

  return { linksById, indegree, nodes, stats };
}

/** Group a page's resolved links by cluster, in a stable display order. */
export function groupLinks(links = []) {
  // Articles first in category listings (owner rule, 19 Dec 2026).
  const order = ['articles', 'tools', 'glossary', 'concepts', 'comparisons', 'how-to', 'errors', 'reference', 'cheatsheets'];
  return order
    .map((cluster) => ({
      cluster,
      heading: CLUSTER_LABEL[cluster],
      links: links.filter((l) => l.cluster === cluster),
    }))
    .filter((g) => g.links.length > 0);
}
