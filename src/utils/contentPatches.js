// src/utils/contentPatches.js
// Content patches: edit what a post says on the public site without touching
// WordPress. Patches live in src/data/contentPatches.json and are applied to the
// article HTML in two places that must stay in step:
//   - scripts/generateStaticPagesIncremental.js (static HTML that crawlers read)
//   - src/pages/ArticlePage.jsx (client render path)
// Applying is idempotent: running it on already patched HTML changes nothing.
//
// Store shape:
//   { "<slug>": { "updatedAt": "ISO date", "patches": [ { id, op, ... } ] } }
//
// Operations:
//   prepend, append              html
//   afterHeading, beforeHeading  heading (text of a heading, case-insensitive), html
//   endOfSection                 heading, html  (before the next heading of the same or higher level)
//   replace                      find, replace  (first occurrence, plain text inside the HTML)
//   link                         find (anchor text in the prose), to (slug of an article)

export const OPS = ['prepend', 'append', 'afterHeading', 'beforeHeading', 'endOfSection', 'replace', 'link'];

const HEADING_RE = /<h([1-6])([^>]*)>([\s\S]*?)<\/h\1>/gi;

/** Remove anything that can run code. Patches are written by the site owner, but a leaked token must not become script injection. */
export function sanitizePatchHtml(html) {
    return String(html ?? '')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<(iframe|object|embed|style|form)[\s\S]*?<\/\1>/gi, '')
        .replace(/<\/?(iframe|object|embed|style|form|link|meta|base)[^>]*>/gi, '')
        .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1=$2#$2');
}

function plainText(htmlFragment) {
    return String(htmlFragment)
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&').replace(/&#038;/g, '&').replace(/&nbsp;/g, ' ')
        .replace(/&#8217;|&rsquo;/g, "'")
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
}

function findHeading(html, headingText) {
    const wanted = plainText(headingText);
    if (!wanted) return null;
    const matches = [];
    HEADING_RE.lastIndex = 0;
    let m;
    while ((m = HEADING_RE.exec(html)) !== null) {
        matches.push({ level: Number(m[1]), start: m.index, end: m.index + m[0].length, text: plainText(m[3]) });
    }
    const hit = matches.find((h) => h.text === wanted) || matches.find((h) => h.text.includes(wanted));
    return hit ? { all: matches, hit } : null;
}

function wrap(patch) {
    const body = sanitizePatchHtml(patch.html);
    return '<div data-deh-patch="' + patch.id + '">' + body + '</div>';
}

/**
 * Apply one patch. Returns { html, applied, reason }.
 */
export function applyPatch(html, patch) {
    if (!patch || !patch.id || !OPS.includes(patch.op)) return { html, applied: false, reason: 'invalid patch' };
    if (patch.op !== 'replace' && html.includes('data-deh-patch="' + patch.id + '"')) {
        return { html, applied: false, reason: 'already applied' };
    }

    switch (patch.op) {
        case 'prepend':
            return { html: wrap(patch) + html, applied: true };
        case 'append':
            return { html: html + wrap(patch), applied: true };
        case 'link':
            return applyLink(html, patch);
        case 'replace': {
            if (!patch.find) return { html, applied: false, reason: 'missing find text' };
            const idx = html.indexOf(patch.find);
            if (idx === -1) return { html, applied: false, reason: 'text not found (already replaced or post changed)' };
            const safe = sanitizePatchHtml(patch.replace);
            return { html: html.slice(0, idx) + safe + html.slice(idx + patch.find.length), applied: true };
        }
        default: {
            const found = findHeading(html, patch.heading);
            if (!found) return { html, applied: false, reason: 'heading not found: ' + patch.heading };
            const { all, hit } = found;
            let at;
            if (patch.op === 'afterHeading') at = hit.end;
            else if (patch.op === 'beforeHeading') at = hit.start;
            else {
                const next = all.find((h) => h.start > hit.start && h.level <= hit.level);
                at = next ? next.start : html.length;
            }
            return { html: html.slice(0, at) + wrap(patch) + html.slice(at), applied: true };
        }
    }
}

/**
 * Apply every patch stored for a slug. Never throws: a broken patch is skipped.
 * @returns {string} patched HTML
 */
// Batch C canonical wiring: the 101-concepts article items link their names
// to the glossary (definition). Where the same concept has a Production
// Atlas page (production decision), append that link after the item name.
// The article's 101 items are its own taxonomy; 40 map to Atlas concepts.
// Unmapped items keep glossary + go-deeper links only — never force a match.
const CONCEPT_101_MAP = {
  etl: 'etl', elt: 'elt', 'reverse-etl': 'reverse-etl', 'stream-processing': 'stream-processing',
  'data-warehouse': 'data-warehouse', 'data-lake': 'data-lake', 'data-lakehouse': 'data-lakehouse',
  'medallion-architecture': 'medallion-architecture', oltp: 'oltp', olap: 'olap',
  cdc: 'change-data-capture', 'apache-kafka': 'apache-kafka', 'schema-registry': 'schema-registry',
  parquet: 'apache-parquet', avro: 'apache-avro', 'apache-iceberg': 'apache-iceberg',
  'delta-lake': 'delta-lake', 'table-format': 'data-lake-table-format', 'time-travel': 'time-travel',
  'data-modeling': 'data-modeling', 'dimensional-modeling': 'dimensional-modeling',
  'fact-table': 'fact-table', 'dimension-table': 'dimensions', grain: 'granularity',
  scd: 'slowly-changing-dimension', denormalization: 'denormalization', 'data-vault': 'data-vault',
  dbt: 'dbt', 'materialized-view': 'materialized-views', 'apache-airflow': 'apache-airflow',
  dag: 'dag', backfill: 'backfill', idempotency: 'idempotency', 'data-contracts': 'data-contracts',
  'schema-drift': 'schema-drift', 'data-lineage': 'data-lineage', 'data-governance': 'data-governance',
  'data-catalog': 'data-catalog', 'semantic-layer': 'semantic-layer', rag: 'retrieval-augmented-generation',
};

const CONCEPT_101_NAMES = {
  ETL: 'etl', ELT: 'elt', 'Reverse ETL': 'reverse-etl', 'Stream processing': 'stream-processing',
  'Data warehouse': 'data-warehouse', 'Data lake': 'data-lake', 'Data lakehouse': 'data-lakehouse',
  'Medallion architecture': 'medallion-architecture', OLTP: 'oltp', OLAP: 'olap',
  'Change data capture (CDC)': 'change-data-capture', 'Schema registry': 'schema-registry',
  Parquet: 'apache-parquet', Avro: 'apache-avro', 'Table format': 'data-lake-table-format',
  'Time travel': 'time-travel', 'Data modeling': 'data-modeling', 'Dimensional modeling': 'dimensional-modeling',
  'Fact table': 'fact-table', 'Dimension table': 'dimensions', Grain: 'granularity',
  'Slowly changing dimensions (SCD)': 'slowly-changing-dimension', Denormalization: 'denormalization',
  'Data vault': 'data-vault', dbt: 'dbt', 'Materialised view': 'materialized-views',
  DAG: 'dag', Backfill: 'backfill', Idempotency: 'idempotency', 'Data contracts': 'data-contracts',
  'Schema drift': 'schema-drift', 'Data lineage': 'data-lineage', 'Data governance': 'data-governance',
  'Data catalog': 'data-catalog', 'Semantic layer': 'semantic-layer',
  'Retrieval-augmented generation (RAG)': 'retrieval-augmented-generation',
  'Apache Kafka': 'apache-kafka', 'Apache Iceberg': 'apache-iceberg',
  'Delta Lake': 'delta-lake', 'Apache Airflow': 'apache-airflow',
  'Data modelling': 'data-modeling', 'Dimensional modelling': 'dimensional-modeling',
  Denormalisation: 'denormalization', 'Data Vault': 'data-vault',
};

export function wire101ConceptLinks(html, slug) {
    if (slug !== '101-data-engineering-concepts-production-edition') return html;
    // Live WP markup may carry item names unlinked (glossary links stripped
    // upstream); wire those by exact item name as well.
    const named = String(html).replace(
        /(<li><strong>([^<]+)<\/strong>)(?!\s*<a href="\/concepts\/)/g,
        (m, head, name) => {
            const concept = CONCEPT_101_NAMES[name.trim()];
            return concept ? head + ' <a href="/concepts/' + concept + '/">Production concept</a>' : m;
        }
    );
    return named.replace(
        /(<li><strong><a href="\/glossary\/([a-z0-9-]+)\/">[^<]+<\/a><\/strong>)(?!\s*<a href="\/concepts\/)/g,
        (m, head, glossarySlug) => {
            const concept = CONCEPT_101_MAP[glossarySlug];
            return concept ? head + ' <a href="/concepts/' + concept + '/">Production concept</a>' : m;
        }
    );
}

export function applyContentPatches(html, slug, store) {
    const entry = store && store[slug];
    if (!entry || !Array.isArray(entry.patches) || !entry.patches.length) return wire101ConceptLinks(html, slug);
    let out = html;
    for (const patch of entry.patches) {
        try {
            out = applyPatch(out, patch).html;
        } catch {
            // keep going; the admin page reports problems through reportPatches()
        }
    }
    return wire101ConceptLinks(out, slug);
}

/** For the admin page and the build log: what would happen to each patch on this HTML. */
export function reportPatches(html, slug, store) {
    const entry = store && store[slug];
    const patches = (entry && entry.patches) || [];
    let out = html;
    return patches.map((p) => {
        const r = applyPatch(out, p);
        out = r.html;
        return { id: p.id, op: p.op, applied: r.applied, reason: r.reason || '' };
    });
}


// ---- internal links -------------------------------------------------------

const BLOCKED_TAGS = ['a', 'pre', 'code', 'script', 'style', 'button', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
const OPEN_TAG = /^<([a-z0-9]+)(?:[ />]|$)/i;
const CLOSE_TAG = /^<\/([a-z0-9]+)\s*>/i;
const isWordChar = (c) => Boolean(c) && /[A-Za-z0-9_]/.test(c);

export function linksToArticle(html, slug) {
    if (!/^[a-z0-9-]+$/i.test(String(slug))) return false;
    return new RegExp('href=[^>]*/articles/' + slug + '(?![a-z0-9-])', 'i').test(html);
}

/**
 * Walk the HTML and call visit(text, index) for every text node that is plain prose:
 * not inside a link, heading, code block, script or style.
 * visit returns replacement text to stop and use, or null to continue.
 */
function walkProse(html, visit) {
    const parts = html.split(/(<[^>]*>)/);
    const depth = Object.fromEntries(BLOCKED_TAGS.map((t) => [t, 0]));
    for (let i = 0; i < parts.length; i += 1) {
        const part = parts[i];
        if (part.startsWith('<')) {
            const close = part.match(CLOSE_TAG);
            if (close && close[1].toLowerCase() in depth) { depth[close[1].toLowerCase()] = Math.max(0, depth[close[1].toLowerCase()] - 1); continue; }
            const open = part.match(OPEN_TAG);
            if (open && open[1].toLowerCase() in depth && !part.endsWith('/>')) depth[open[1].toLowerCase()] += 1;
            continue;
        }
        if (!part.trim() || Object.values(depth).some((d) => d > 0)) continue;
        const replaced = visit(part, i);
        if (replaced !== null) { parts[i] = replaced; return parts.join(''); }
    }
    return null;
}

function indexOfWord(text, phrase) {
    const hay = text.toLowerCase();
    const needle = phrase.toLowerCase();
    let from = 0;
    for (;;) {
        const at = hay.indexOf(needle, from);
        if (at === -1) return -1;
        if (!isWordChar(text[at - 1]) && !isWordChar(text[at + needle.length])) return at;
        from = at + 1;
    }
}

function applyLink(html, patch) {
    if (!patch.find || !patch.to) return { html, applied: false, reason: 'link needs anchor text and a target article' };
    if (linksToArticle(html, patch.to)) return { html, applied: false, reason: 'post already links to that article' };
    const href = '/articles/' + patch.to + '/';
    const out = walkProse(html, (text) => {
        const at = indexOfWord(text, patch.find);
        if (at === -1) return null;
        const matched = text.slice(at, at + patch.find.length);
        const anchor = '<a href="' + href + '" data-deh-patch="' + patch.id + '">' + matched + '</a>';
        return text.slice(0, at) + anchor + text.slice(at + patch.find.length);
    });
    return out === null ? { html, applied: false, reason: 'anchor text not found in plain prose' } : { html: out, applied: true };
}

/**
 * Find where any of the phrases appears as plain prose in a post that does not yet link to toSlug.
 * Phrases are tried longest first. Returns { phrase, matched, before, after } or null.
 */
export function findLinkAnchor(html, phrases, toSlug) {
    if (!html || linksToArticle(html, toSlug)) return null;
    const ordered = [...phrases].filter(Boolean).sort((a, b) => b.length - a.length);
    for (const phrase of ordered) {
        let hit = null;
        walkProse(html, (text) => {
            const at = indexOfWord(text, phrase);
            if (at === -1) return null;
            hit = {
                phrase,
                matched: text.slice(at, at + phrase.length),
                before: text.slice(Math.max(0, at - 70), at),
                after: text.slice(at + phrase.length, at + phrase.length + 70),
            };
            return text;
        });
        if (hit) return hit;
    }
    return null;
}

const TITLE_STOP = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'how', 'why', 'what', 'is', 'are', 'your', 'you', 'from', 'by', 'at', 'as', 'it', 'this', 'that', 'vs', 'into', 'using', 'use', 'guide', 'complete', 'tutorial', 'best']);

/** Candidate anchor phrases from a title: 2 to 4 word windows that start and end on a real word. */
export function phrasesFromTitle(title) {
    const words = String(title || '').replace(/&[a-z#0-9]+;/gi, ' ').replace(/[^A-Za-z0-9+._ -]+/g, ' ').split(/\s+/).filter(Boolean);
    const out = new Set();
    for (let n = 4; n >= 2; n -= 1) {
        for (let i = 0; i + n <= words.length; i += 1) {
            const w = words.slice(i, i + n);
            if (TITLE_STOP.has(w[0].toLowerCase()) || TITLE_STOP.has(w[n - 1].toLowerCase())) continue;
            if (/^[0-9]+$/.test(w.join(''))) continue;
            out.add(w.join(' '));
        }
    }
    return [...out];
}

export function makePatchId(op) {
    return op + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/** Add or replace one patch for a slug in the store JSON text, returning new JSON text. */
export function upsertPatchInJson(jsonText, slug, patch) {
    const store = jsonText && jsonText.trim() ? JSON.parse(jsonText) : {};
    const entry = store[slug] || { patches: [] };
    const i = entry.patches.findIndex((p) => p.id === patch.id);
    if (i === -1) entry.patches.push(patch); else entry.patches[i] = patch;
    entry.updatedAt = new Date().toISOString();
    store[slug] = entry;
    return JSON.stringify(store, null, 2) + '\n';
}

export function removePatchFromJson(jsonText, slug, patchId) {
    const store = jsonText && jsonText.trim() ? JSON.parse(jsonText) : {};
    if (!store[slug]) return JSON.stringify(store, null, 2) + '\n';
    store[slug].patches = store[slug].patches.filter((p) => p.id !== patchId);
    if (!store[slug].patches.length) delete store[slug];
    else store[slug].updatedAt = new Date().toISOString();
    return JSON.stringify(store, null, 2) + '\n';
}
