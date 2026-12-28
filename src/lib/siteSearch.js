/**
 * Site search engine for the ⌘K modal. Pure, dependency-free, unit-tested
 * (scripts/verifySiteSearch.js). The index itself is prebuilt at build time
 * by scripts/generate-site-search-index.js and lazy-loaded on first open —
 * searching never touches the network or the WordPress API.
 *
 * Ranking, in order of weight: title > keywords > headings > excerpt/body,
 * with an exact-phrase bonus, a coverage multiplier when every query term
 * matches somewhere, and a per-section boost that puts Articles first
 * (owner priority) without letting a weak article beat an exact title match
 * elsewhere — phrase/exact bonuses are added after the section multiplier.
 */

export const SECTIONS = [
  { id: 'all', label: 'All' },
  { id: 'article', label: 'Articles' },
  { id: 'tool', label: 'Tools' },
  { id: 'howto', label: 'How-to' },
  { id: 'concept', label: 'Concepts' },
  { id: 'glossary', label: 'Glossary' },
  { id: 'technicaldictionary', label: 'Technical Dictionary' },
  { id: 'compare', label: 'Compare' },
  { id: 'cheatsheet', label: 'Cheatsheets' },
  { id: 'reference', label: 'Reference' },
  { id: 'errors', label: 'Errors' },
  { id: 'practice', label: 'Practice' },
  { id: 'interview', label: 'Interview' },
  { id: 'weekly', label: 'Weekly' },
];

export const SECTION_LABEL = Object.fromEntries(SECTIONS.map((s) => [s.id, s.label]));

// Group display order when no filter chip is selected. Articles first.
export const GROUP_ORDER = ['article', 'interview', 'concept', 'tool', 'howto', 'glossary', 'technicaldictionary', 'compare', 'cheatsheet', 'reference', 'errors', 'practice', 'weekly'];

export const SECTION_BASE = {
  article: '/articles',
  weekly: '/articles',
  concept: '/concepts',
  glossary: '/glossary',
  technicaldictionary: '/technical-dictionary',
  compare: '/compare',
  howto: '/how-to',
  errors: '/errors',
  reference: '/reference',
  cheatsheet: '/cheatsheets',
  tool: '/tools',
  practice: '/practice',
  interview: '/interview-prep',
};

const SECTION_BOOST = {
  article: 1.35,
  weekly: 1.2,
  tool: 1.15,
  howto: 1.0,
  compare: 0.92,
  cheatsheet: 0.95,
  reference: 0.9,
  errors: 0.9,
  concept: 0.9,
  glossary: 0.85,
  technicaldictionary: 0.85,
  // 498 question pages would otherwise flood generic queries; exact
  // question-title matches still win via the post-boost phrase bonus.
  practice: 0.8,
  interview: 1.1,
};

const FIELD_WEIGHT = { title: 10, keywords: 6, headings: 5, excerpt: 2.5, body: 1.6 };
const FIELD_LIST = Object.entries(FIELD_WEIGHT);

// Query-term expansions: the words people type vs the words pages use.
const SYNONYMS = {
  pricing: ['price', 'cost', 'credits'],
  price: ['pricing', 'cost'],
  cost: ['pricing', 'price'],
  sodacl: ['soda'],
  soda: ['sodacl'],
  flatten: ['flattener', 'flat'],
  flattener: ['flatten'],
  lag: ['backlog'],
  cheatsheet: ['cheat'],
  vs: ['versus'],
  versus: ['vs'],
  scd: ['slowly', 'changing', 'dimension'],
  cdc: ['change', 'data', 'capture'],
  elt: ['etl'],
  interview: ['prep', 'questions', 'drill'],
  drill: ['interview', 'mock', 'practice'],
  mock: ['interview', 'drill'],
  ctc: ['india', 'offer', 'salary', 'in-hand'],
  notice: ['india', 'offer', 'resign'],
  salary: ['india', 'offer', 'ctc'], 
  etl: ['elt'],
};

const STOPWORDS = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'for', 'on', 'with', 'how', 'what', 'is', 'are', 'do', 'does', 'i', 'my', 'me']);

export function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9+#]+/g, ' ')
    .trim();
}

export function tokenizeQuery(query) {
  const tokens = normalize(query).split(' ').filter(Boolean);
  const meaningful = tokens.filter((t) => !STOPWORDS.has(t));
  return meaningful.length ? meaningful : tokens;
}

/** Light stemming: enough for snapshots/snapshot, pricing/price-ish pairs. */
const stemCache = new Map();
export function stem(token) {
  if (stemCache.has(token)) return stemCache.get(token);
  let t = token;
  if (t.length > 5 && t.endsWith('ing')) t = t.slice(0, -3);
  else if (t.length > 4 && t.endsWith('ies')) t = `${t.slice(0, -3)}y`;
  else if (t.length > 4 && t.endsWith('es')) t = t.slice(0, -2);
  else if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) t = t.slice(0, -1);
  if (t.length > 4 && t.endsWith('e')) t = t.slice(0, -1);
  stemCache.set(token, t);
  return t;
}

const expandCache = new Map();
function expandTerm(term) {
  if (expandCache.has(term)) return expandCache.get(term);
  const variants = new Map([[term, 1]]);
  const stemmed = stem(term);
  if (stemmed !== term) variants.set(stemmed, Math.max(variants.get(stemmed) || 0, 0.9));
  for (const syn of SYNONYMS[term] || []) variants.set(syn, Math.max(variants.get(syn) || 0, 0.8));
  const list = [...variants.entries()].map(([variant, weight]) => [variant, weight, stem(variant)]);
  expandCache.set(term, list);
  return list;
}

/**
 * Best match quality (0..1) of one query term against a field's token set.
 * Exact > stem-equal > prefix (type-ahead) > substring of a longer token.
 */
function termQuality(variants, fieldTokens, fieldTokenSet, fieldStems, scan = false) {
  let best = 0;
  for (const [variant, weight, variantStem] of variants) {
    if (fieldTokenSet.has(variant)) best = Math.max(best, weight);
    else if (fieldStems.has(variantStem)) best = Math.max(best, weight * 0.88);
    else if (scan && variant.length >= 3) {
      for (const token of fieldTokens) {
        if (token.startsWith(variant)) {
          best = Math.max(best, weight * 0.72);
          break;
        }
        if (token.length > variant.length + 2 && token.includes(variant)) {
          best = Math.max(best, weight * 0.5);
        }
      }
    }
    if (best >= 1) break;
  }
  return best;
}

function prepareField(text, preNormalized = false) {
  const normalized = preNormalized ? String(text || '') : normalize(text);
  const tokens = normalized.split(' ').filter(Boolean);
  return { tokens, set: new Set(tokens), stems: new Set(tokens.map(stem)), text: normalized };
}

/** Decode index tuples once; cache on the payload object. */
export function prepareIndex(payload) {
  if (payload.__prepared) return payload.__prepared;
  const docs = (payload.docs || []).map(([section, slug, title, excerpt, headings, keywords, body]) => ({
    section,
    href: slug.startsWith('/') ? slug : `${SECTION_BASE[section] || ''}/${slug}`,
    title,
    excerpt,
    fields: {
      title: prepareField(title),
      keywords: prepareField(keywords),
      headings: prepareField(headings),
      excerpt: prepareField(excerpt),
      body: prepareField(body, true),
    },
  }));
  // Inverted prefilter: token/stem -> doc indices, plus the title+keywords
  // vocabulary for prefix (type-ahead) matching. Scoring then runs only on
  // candidate docs instead of the whole corpus per keystroke.
  const inverted = new Map();
  const scanVocab = new Map();
  docs.forEach((doc, index) => {
    const seen = new Set();
    for (const [field] of FIELD_LIST) {
      for (const token of doc.fields[field].tokens) {
        for (const key of [token, stem(token)]) {
          if (seen.has(key)) continue;
          seen.add(key);
          if (!inverted.has(key)) inverted.set(key, []);
          inverted.get(key).push(index);
        }
        if (field === 'title' || field === 'keywords') {
          if (!scanVocab.has(token)) scanVocab.set(token, []);
          if (scanVocab.get(token).at(-1) !== index) scanVocab.get(token).push(index);
        }
      }
    }
  });
  const prepared = { docs, counts: payload.counts || {}, inverted, scanVocab };
  Object.defineProperty(payload, '__prepared', { value: prepared, enumerable: false });
  return prepared;
}

export function scoreDoc(doc, queryTokens, phrase) {
  let score = 0;
  let matchedTerms = 0;
  for (const term of queryTokens) {
    const variants = expandTerm(term);
    // Diminishing returns across fields: a term in title+keywords+headings
    // should not triple-count against a doc matching more query terms.
    const contributions = FIELD_LIST.map(([field, weight]) => {
      const f = doc.fields[field];
      return weight * termQuality(variants, f.tokens, f.set, f.stems, field === 'title' || field === 'keywords');
    }).sort((a, b) => b - a);
    const termScore = contributions.reduce(
      (sum, value, i) => sum + value * [1, 0.5, 0.3, 0.2, 0.15][i],
      0
    );
    if (termScore > 0) matchedTerms += 1;
    score += termScore;
  }
  if (!matchedTerms) return 0;

  // Coverage: matching every term beats matching one term repeatedly.
  const coverage = matchedTerms / queryTokens.length;
  score *= 0.3 + 0.7 * coverage;
  if (coverage === 1 && queryTokens.length > 1) score *= 1.35;

  score *= SECTION_BOOST[doc.section] ?? 1;

  // Phrase / exact bonuses land after the section boost so an exact title
  // in a lower-boost section still wins its own query.
  if (phrase) {
    if (doc.fields.title.text === phrase) score += 60;
    else if (doc.fields.title.text.startsWith(phrase)) score += 34;
    else if (doc.fields.title.text.includes(phrase)) score += 26;
    if (doc.fields.headings.text.includes(phrase)) score += 12;
    if (doc.fields.keywords.text.includes(phrase)) score += 10;
    if (doc.fields.excerpt.text.includes(phrase)) score += 5;
  }
  return score;
}

/**
 * Search the prepared index.
 * Returns { total, countsBySection, groups, flat } where `flat` is the
 * keyboard-navigation order (grouped when section === 'all', plain ranked
 * list when a filter chip is active).
 */
export function searchIndex(payload, query, { section = 'all', limit = 30 } = {}) {
  const { docs, inverted, scanVocab } = prepareIndex(payload);
  const queryTokens = tokenizeQuery(query);
  if (!queryTokens.length) return { total: 0, countsBySection: {}, groups: [], flat: [] };
  const phrase = queryTokens.length > 1 ? queryTokens.join(' ') : '';

  const candidateIds = new Set();
  for (const term of queryTokens) {
    for (const [variant, , variantStem] of expandTerm(term)) {
      for (const id of inverted.get(variant) || []) candidateIds.add(id);
      for (const id of inverted.get(variantStem) || []) candidateIds.add(id);
      if (variant.length >= 3) {
        for (const [token, ids] of scanVocab) {
          if (token.startsWith(variant) || (token.length > variant.length + 2 && token.includes(variant))) {
            for (const id of ids) candidateIds.add(id);
          }
        }
      }
    }
  }

  const scored = [];
  const countsBySection = {};
  for (const id of candidateIds) {
    const doc = docs[id];
    const score = scoreDoc(doc, queryTokens, phrase);
    if (score <= 0) continue;
    countsBySection[doc.section] = (countsBySection[doc.section] || 0) + 1;
    scored.push({ ...doc, score });
  }
  scored.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));

  // Drop tail junk (a lone body-token hit) so counts and groups stay honest.
  const floor = Math.max(1.5, (scored[0]?.score || 0) * 0.05);
  const kept = scored.filter((d) => d.score >= floor);
  for (const key of Object.keys(countsBySection)) delete countsBySection[key];
  for (const doc of kept) countsBySection[doc.section] = (countsBySection[doc.section] || 0) + 1;

  const total = kept.length;
  if (section !== 'all') {
    const flat = kept.filter((d) => d.section === section).slice(0, limit);
    return { total, countsBySection, groups: flat.length ? [{ section, items: flat }] : [], flat };
  }

  const perGroupCap = { article: 5, tool: 4 };
  // Groups are ordered by their best item, with a small ordering bonus for
  // Articles: strong articles lead, but a junk article match never sits
  // above an exact tool/how-to hit.
  const groupOrder = [...GROUP_ORDER].sort((a, b) => {
    const best = (section) => kept.find((d) => d.section === section)?.score || 0;
    const key = (section) => best(section) * (section === 'article' ? 1.3 : 1);
    return key(b) - key(a) || GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b);
  });
  const groups = [];
  let shown = 0;
  for (const groupSection of groupOrder) {
    if (shown >= limit) break;
    const items = kept
      .filter((d) => d.section === groupSection)
      .slice(0, Math.min(perGroupCap[groupSection] || 3, limit - shown));
    if (items.length) {
      groups.push({ section: groupSection, items });
      shown += items.length;
    }
  }
  return { total, countsBySection, groups, flat: groups.flatMap((g) => g.items) };
}

/**
 * Split `text` into [{text, hit}] segments for <mark> highlighting.
 * Highlights whole query terms and their stems, case-insensitively.
 */
export function highlightSegments(text, query) {
  const source = String(text || '');
  const terms = tokenizeQuery(query).filter((t) => t.length >= 2);
  if (!source || !terms.length) return [{ text: source, hit: false }];
  const pattern = new RegExp(
    `(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'gi'
  );
  const parts = source.split(pattern).filter((p) => p !== '');
  const termSet = new Set(terms);
  return parts.map((part) => ({ text: part, hit: termSet.has(part.toLowerCase()) }));
}

/** Curated idle-state shortcuts. Hrefs are asserted by the verify script. */
export const POPULAR = [
  { href: '/tools/snowflake-cost-calculator', label: 'Snowflake Cost Calculator' },
  { href: '/tools/sql-playground', label: 'SQL Playground' },
  { href: '/articles/dbt-snapshots-scd-type-2-snowflake-pitfalls', label: 'dbt snapshots & SCD Type 2' },
  { href: '/tools/json-flattener', label: 'JSON Flattener' },
  { href: '/tools/kafka-consumer-lag-calculator', label: 'Kafka Consumer Lag Calculator' },
  { href: '/weekly', label: 'Data Stack Weekly' },
];

export const POPULAR_QUERIES = ['snowflake pricing', 'dbt snapshots', 'dynamic tables', 'flatten json', 'kafka lag', 'sodacl'];

// --- Lazy index loading (browser only; no-ops under Node tests) ---
let indexPromise = null;
export function loadSiteSearchIndex() {
  if (!indexPromise) {
    indexPromise = import('@/data/siteSearchIndex.json').then((mod) => {
      const payload = mod.default || mod;
      prepareIndex(payload);
      return payload;
    });
    // A failed chunk fetch (offline, stale deploy) must not poison retries.
    indexPromise.catch(() => {
      indexPromise = null;
    });
  }
  return indexPromise;
}

/** Call on search-button hover/focus so ⌘K feels instant. */
export function prefetchSiteSearchIndex() {
  loadSiteSearchIndex().catch(() => {});
}
