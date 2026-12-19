// scripts/verifyPseoGuardrails.js
// pSEO generation guardrails (quality review 2026-12-19, fix-first item 6).
// These checks exist so Batch 4 cannot scale the defects found at b53d660:
// filler related-links, orphan pages, repeated filler sentences/step titles,
// thin prerendered HTML, over-length title/meta, unsourced error strings.
//
// Run:
//   node scripts/verifyPseoGuardrails.js              report only, exit 0
//   node scripts/verifyPseoGuardrails.js --strict     exit 1 on any failure
//   node scripts/verifyPseoGuardrails.js --strict --strict-meta
//   node scripts/verifyPseoGuardrails.js --dist dist  prerendered-HTML checks
//   node scripts/verifyPseoGuardrails.js --verbose    list every offender
//   node scripts/verifyPseoGuardrails.js --json       machine-readable summary
//   node scripts/verifyPseoGuardrails.js --self-test  synthetic clean/dirty sets
//
// Wired into `npm run build:verify` with --strict (dist/ exists there, so the
// SSG word floor checks real prerendered HTML, not data).
//
// Title/meta policy (documented choice): FAIL for new, REPORT for legacy.
// An explicit seoTitle/metaTitle/metaDescription field in the data is the new
// contract and must satisfy title <= 60 / meta <= 155. Legacy template-
// generated titles/metas are counted as warnings until the template fix
// lands; then flip them to failures with --strict-meta in build:verify.
// When dist/ is available the actual prerendered <title>/meta are measured
// (labelled SSG) under the same legacy-warning policy.
//
// Link graph model: rendered related links, not raw data fields. Glossary
// relatedTerms and comparison relatedComparisons go through
// src/lib/pseo/linkingEngine.js (explicit first, category/keyword fill);
// cheatsheets go through getRelatedCheatSheets (relatedSlugs OR same
// category, array order, slice 3) and their relatedArticles are not rendered
// by CheatSheetPage, so they do not count. Comparison relatedTerms are
// curated in data but ignored by ComparisonPage, so they do not count.
// In-body markdown/HTML internal links DO count. Hub pages are never link
// sources, so a hub listing alone cannot satisfy the indegree floor.
// Keep the two replicated renderers below in sync if the templates change.

import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { cheatsheets } from '../src/data/cheatsheetData.js';
import { optimizeMetaDescription } from '../src/lib/metaDescriptionOptimizer.js';
import { buildLinkGraph } from '../src/lib/pseo/relatedLinks.js';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = {
    strict: argv.includes('--strict'),
    strictMeta: argv.includes('--strict-meta'),
    verbose: argv.includes('--verbose'),
    json: argv.includes('--json'),
    selfTest: argv.includes('--self-test'),
    noDist: argv.includes('--no-dist'),
    dist: null,
};
const distIdx = argv.indexOf('--dist');
if (distIdx !== -1) opt.dist = argv[distIdx + 1];

// ---------------------------------------------------------------------------
// Thresholds (single place to tune; changes need a reason in the PR/commit)
// ---------------------------------------------------------------------------
const FILLER_MAX_SHARE = 0.10;      // same target on >10% of a cluster = filler
const MIN_INDEGREE = 2;             // distinct pSEO source pages per page
const REPEAT_MAX_SHARE = 0.025;      // repeated sentence/step-title ceiling
const REPEAT_MIN_PAGES = 4;         // ...but never flag <=3 pages as systemic
const WITHIN_PAGE_REPEAT_MAX = 2;   // same sentence 3+ times on one page fails
const SENTENCE_MIN_WORDS = 8;
const TITLE_MAX = 60;
const META_MAX = 155;
// Word floors are for prerendered HTML (nav/footer included, so lenient) and
// for the labelled data-word fallback (prose fields only, code excluded).
const WORD_FLOOR = { glossary: 700, comparisons: 700, howto: 600, errors: 600, reference: 600, cheatsheets: 600 };
// Legitimately ubiquitous targets may be allowlisted per source cluster with
// a justification comment. Empty on purpose: at b53d660 every >10% target
// was filler. Format: { howto: ['/glossary/snowflake'] }
const FILLER_ALLOWLIST = {};

const CLUSTERS = {
    glossary:    { dir: 'glossary',    route: '/glossary/' },
    comparisons: { dir: 'comparisons', route: '/compare/' },
    howto:       { dir: 'howto',       route: '/how-to/' },
    errors:      { dir: 'errors',      route: '/errors/' },
    reference:   { dir: 'reference',   route: '/reference/' },
    cheatsheets: { dir: null,          route: '/cheatsheets/' },
};
const FIELD_ROUTE = {
    relatedTerms: '/glossary/', relatedGlossary: '/glossary/',
    relatedComparisons: '/compare/', relatedHowto: '/how-to/',
    relatedErrors: '/errors/', relatedCheatsheets: '/cheatsheets/',
    relatedArticles: '/articles/',
};
// Fields that are not prose: excluded from sentence/word extraction.
const NON_PROSE_KEYS = new Set([
    'slug', 'id', 'category', 'keywords', 'externalLinks', 'lastUpdated',
    'code', 'language', 'url', 'errorMessage', 'errorMessageSource', 'source',
    'sourceUrl', 'docsUrl', 'referenceUrl', 'difficulty', 'winner', 'platform',
    'task', 'term', 'toolA', 'toolB', 'title', 'seoTitle', 'metaTitle',
    'metaDescription', 'relatedTools', 'reviewNote', 'sources',
]);
const isRelatedKey = (k) => k.startsWith('related');
// Platform/tool tokens blanked during repetition normalisation so templated
// filler with the platform swapped in still collides.
const PLATFORM_TOKENS = new Set(('snowflake dbt airflow bigquery databricks duckdb spark kafka ' +
    'postgres postgresql mysql redshift fivetran airbyte prefect dagster iceberg delta parquet ' +
    'python sql aws azure gcp gcs s3').split(' '));

// ---------------------------------------------------------------------------
// Loading + normalisation into page objects
// ---------------------------------------------------------------------------
function loadClusterJson(dir) {
    const full = path.join(repoRoot, 'src', 'data', 'pseo', dir);
    const out = [];
    for (const file of fs.readdirSync(full).filter((f) => f.endsWith('.json')).sort()) {
        const data = JSON.parse(fs.readFileSync(path.join(full, file), 'utf8'));
        out.push(...(Array.isArray(data) ? data : [data]));
    }
    return out;
}

function proseTexts(value, out = []) {
    if (typeof value === 'string') { out.push(value); return out; }
    if (Array.isArray(value)) { value.forEach((v) => proseTexts(v, out)); return out; }
    if (value && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) {
            if (NON_PROSE_KEYS.has(k) || isRelatedKey(k)) continue;
            proseTexts(v, out);
        }
    }
    return out;
}

const wordCount = (texts) => texts.reduce((s, t) => s + (t.match(/[\w']+/g) || []).length, 0);

function inBodyLinks(texts) {
    const links = new Set();
    const prefixes = [...Object.values(CLUSTERS).map((c) => c.route), '/articles/'];
    for (const t of texts) {
        for (const m of t.matchAll(/\]\((\/[^)\s]+)\)|href="(\/[^"]+)"/g)) {
            const raw = (m[1] || m[2]).split(/[?#]/)[0];
            const route = raw.endsWith('/') ? raw : `${raw}/`;
            if (prefixes.some((p) => route.startsWith(p) && route.length > p.length)) links.add(route);
        }
    }
    return links;
}

// Replicates getRelatedGlossaryTerms(slug, 5) in linkingEngine.js.
function renderedGlossaryRelated(term, allTerms) {
    const limit = 5;
    const explicit = (term.relatedTerms || [])
        .map((slug) => allTerms.find((t) => t.slug === slug)).filter(Boolean).slice(0, limit);
    if (explicit.length >= limit) return explicit.map((t) => t.slug);
    const kw = new Set((term.keywords || []).map((k) => k.toLowerCase()));
    const scored = allTerms
        .filter((t) => t.slug !== term.slug && !explicit.some((r) => r.slug === t.slug))
        .map((t) => {
            let score = t.category === term.category ? 3 : 0;
            score += (t.keywords || []).filter((k) => kw.has(k.toLowerCase())).length * 2;
            return { t, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit - explicit.length);
    return [...explicit, ...scored.map((x) => x.t)].map((t) => t.slug);
}

// Replicates getRelatedComparisons(slug, 3) in linkingEngine.js.
function renderedComparisonRelated(comp, allComps) {
    const limit = 3;
    const explicit = (comp.relatedComparisons || [])
        .map((slug) => allComps.find((c) => c.slug === slug)).filter(Boolean);
    if (explicit.length >= limit) return explicit.slice(0, limit).map((c) => c.slug);
    const fill = allComps
        .filter((c) => c.slug !== comp.slug && c.category === comp.category &&
            !explicit.some((r) => r.slug === c.slug))
        .slice(0, limit - explicit.length);
    return [...explicit, ...fill].map((c) => c.slug);
}

// Replicates getRelatedCheatSheets(slug) (limit 3) in cheatsheetData.js.
function renderedCheatsheetRelated(sheet, allSheets) {
    return allSheets
        .filter((cs) => cs.slug !== sheet.slug &&
            (sheet.relatedSlugs?.includes(cs.slug) || cs.category === sheet.category))
        .slice(0, 3).map((cs) => cs.slug);
}

function stepTitlesOf(cluster, e) {
    const titles = [];
    // steps/causes/fixes only: cheatsheet section titles and comparison
    // feature dimensions are structural taxonomy, not filler steps.
    for (const key of ['steps', 'causes', 'fixes']) {
        for (const item of e[key] || []) if (item?.title) titles.push(item.title);
    }
    return titles;
}

function titleMetaOf(cluster, e) {
    const explicitTitle = e.seoTitle || e.metaTitle || null;
    const explicitMeta = e.metaDescription || null;
    let title; let meta;
    if (cluster === 'glossary') {
        title = `What is ${e.term}? Definition & Guide`;
        meta = optimizeMetaDescription({ title: e.term, excerpt: e.shortDefinition, category: 'Glossary', tags: (e.keywords || []).slice(0, 3), readTime: 5 });
    } else if (cluster === 'comparisons') {
        title = `${e.toolA} vs ${e.toolB}: Key Differences & Winner (2026)`;
        meta = optimizeMetaDescription({ title: `${e.toolA} vs ${e.toolB}`, excerpt: e.shortVerdict, category: 'Comparison', tags: [e.toolA, e.toolB, 'comparison', e.category], readTime: 8 });
    } else if (cluster === 'cheatsheets') {
        title = `${e.title} — Free Reference Guide`;
        meta = e.shortDescription || '';
    } else { // howto / errors / reference: PseoGuidePage passes title + shortAnswer raw
        title = e.title || '';
        meta = e.shortAnswer || '';
    }
    return {
        title: explicitTitle || title, meta: explicitMeta || meta,
        titleExplicit: Boolean(explicitTitle), metaExplicit: Boolean(explicitMeta),
    };
}

function toPage(cluster, e, links) {
    const texts = proseTexts(e);
    const allLinks = new Set([...links, ...inBodyLinks(texts)]);
    allLinks.delete(`${CLUSTERS[cluster].route}${e.slug}/`);
    return {
        cluster, slug: e.slug, route: `${CLUSTERS[cluster].route}${e.slug}/`,
        links: allLinks, texts, dataWords: wordCount(texts),
        stepTitles: stepTitlesOf(cluster, e),
        ownTokens: new Set([e.platform, e.term, e.toolA, e.toolB]
            .filter(Boolean).flatMap((s) => String(s).toLowerCase().split(/[^a-z0-9]+/)).filter(Boolean)),
        ...titleMetaOf(cluster, e),
        errorMessage: e.errorMessage || null,
        errorSource: e.errorMessageSource || e.sourceUrl || e.docsUrl || e.referenceUrl || e.source || null,
    };
}

function loadPages() {
    const raw = {};
    for (const [cluster, cfg] of Object.entries(CLUSTERS)) {
        raw[cluster] = cfg.dir ? loadClusterJson(cfg.dir) : cheatsheets;
    }
    // Rendered related links come from the shared resolver (same graph as
    // React + SSG), not raw curated fields — curated filler defaults are
    // discounted there, so measuring raw fields would flag fixed pages.
    let articles = [];
    try { articles = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/data/pseo/articles.json'), 'utf-8')) || []; } catch {}
    const graph = buildLinkGraph({
        glossary: raw.glossary, comparisons: raw.comparisons,
        'how-to': raw.howto, errors: raw.errors,
        reference: raw.reference, cheatsheets: raw.cheatsheets,
    }, articles);
    const graphLinks = (cluster, slug) => (graph.linksById.get(`${cluster}:${slug}`) || [])
        .map((l) => l.href || l.url || l.route).filter(Boolean);
    const pages = [];
    for (const cluster of Object.keys(CLUSTERS)) {
        const graphCluster = cluster === 'howto' ? 'how-to' : cluster;
        for (const e of raw[cluster]) pages.push(toPage(cluster, e, graphLinks(graphCluster, e.slug)));
    }
    return pages;
}

// ---------------------------------------------------------------------------
// Checks. Each returns { failures: [], warnings: [], detail: [] } with
// deterministic (sorted) output. Failure counts are the headline numbers.
// ---------------------------------------------------------------------------
const byCluster = (pages) => {
    const map = new Map();
    for (const p of pages) {
        if (!map.has(p.cluster)) map.set(p.cluster, []);
        map.get(p.cluster).push(p);
    }
    return map;
};
const pct = (n, d) => `${((100 * n) / d).toFixed(1)}%`;

// (1) Filler-link detector: same related target on >10% of a cluster.
function checkFillerLinks(pages) {
    const failures = []; const detail = [];
    for (const [cluster, clusterPages] of [...byCluster(pages)].sort()) {
        const sources = new Map(); // target -> Set of source slugs
        for (const p of clusterPages) {
            for (const target of p.links) {
                if (!sources.has(target)) sources.set(target, new Set());
                sources.get(target).add(p.slug);
            }
        }
        const allow = new Set(FILLER_ALLOWLIST[cluster] || []);
        const offenders = [...sources.entries()]
            .map(([target, srcs]) => ({ target, count: srcs.size }))
            .filter((o) => o.count > FILLER_MAX_SHARE * clusterPages.length && o.count > 5 && !allow.has(o.target))
            .sort((a, b) => b.count - a.count || a.target.localeCompare(b.target));
        for (const o of offenders) {
            failures.push(`${cluster}: ${o.target} linked from ${o.count}/${clusterPages.length} pages (${pct(o.count, clusterPages.length)} > 10%)`);
        }
        detail.push(`${cluster}: ${offenders.length} filler target(s)`);
    }
    return { failures, warnings: [], detail };
}

// (2) Indegree >= 2 per pSEO page; hub links never count (hubs aren't sources).
function checkIndegree(pages) {
    const failures = []; const detail = [];
    const inbound = new Map(pages.map((p) => [p.route, new Set()]));
    for (const p of pages) {
        for (const target of p.links) {
            if (inbound.has(target) && target !== p.route) inbound.get(target).add(p.route);
        }
    }
    for (const [cluster, clusterPages] of [...byCluster(pages)].sort()) {
        const weak = clusterPages
            .map((p) => ({ slug: p.slug, n: inbound.get(p.route).size }))
            .filter((x) => x.n < MIN_INDEGREE)
            .sort((a, b) => a.n - b.n || a.slug.localeCompare(b.slug));
        for (const w of weak) failures.push(`${cluster}/${w.slug}: indegree ${w.n} (< ${MIN_INDEGREE})`);
        detail.push(`${cluster}: ${weak.length}/${clusterPages.length} below indegree ${MIN_INDEGREE} ` +
            `(${weak.filter((w) => w.n === 0).length} with zero)`);
    }
    return { failures, warnings: [], detail };
}

// (3) Repeated sentence / step-title detector across a cluster.
function normalizeText(text, ownTokens) {
    return text.toLowerCase()
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/).filter(Boolean)
        .map((w) => (/^\d+$/.test(w) || PLATFORM_TOKENS.has(w) || ownTokens.has(w)) ? '#' : w)
        .join(' ');
}
function sentencesOf(page) {
    const out = [];
    for (const text of page.texts) {
        for (const chunk of text.split(/\n+/)) {
            for (const raw of chunk.split(/(?<=[.!?])\s+/)) {
                const clean = raw.replace(/^[#>*\-\s]+/, '').trim();
                if ((clean.match(/[={};()<>]/g) || []).length > 3) continue; // code-ish
                const norm = normalizeText(clean, page.ownTokens);
                if (norm.split(' ').filter((w) => w !== '#').length >= SENTENCE_MIN_WORDS) out.push(norm);
            }
        }
    }
    return out;
}
function checkRepetition(pages) {
    const failures = []; const detail = [];
    for (const [cluster, clusterPages] of [...byCluster(pages)].sort()) {
        const threshold = Math.max(REPEAT_MIN_PAGES, Math.floor(REPEAT_MAX_SHARE * clusterPages.length) + 1);
        let clusterFailures = 0;
        // Sentences: cross-page spread + within-page repeats.
        const sentencePages = new Map();
        for (const p of clusterPages) {
            const counts = new Map();
            for (const s of sentencesOf(p)) counts.set(s, (counts.get(s) || 0) + 1);
            for (const [s, n] of counts) {
                if (!sentencePages.has(s)) sentencePages.set(s, new Set());
                sentencePages.get(s).add(p.slug);
                if (n > WITHIN_PAGE_REPEAT_MAX) {
                    failures.push(`${cluster}/${p.slug}: sentence repeated ${n}x on one page: "${s.slice(0, 90)}…"`);
                    clusterFailures += 1;
                }
            }
        }
        const repeatedSentences = [...sentencePages.entries()]
            // Dated factual status notices (e.g. merger/licence changes checked
            // on a named date) legitimately repeat across affected pages.
            .filter(([s]) => !s.includes('status check'))
            .filter(([, srcs]) => srcs.size >= threshold)
            .sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]));
        for (const [s, srcs] of repeatedSentences) {
            failures.push(`${cluster}: sentence on ${srcs.size}/${clusterPages.length} pages (${pct(srcs.size, clusterPages.length)}): "${s.slice(0, 90)}…"`);
            clusterFailures += 1;
        }
        // Step/section/feature titles.
        const titlePages = new Map();
        for (const p of clusterPages) {
            for (const t of new Set(p.stepTitles.map((x) => normalizeText(x, p.ownTokens)))) {
                if (!t || t.split(' ').every((w) => w === '#')) continue;
                if (!titlePages.has(t)) titlePages.set(t, new Set());
                titlePages.get(t).add(p.slug);
            }
        }
        const repeatedTitles = [...titlePages.entries()]
            .filter(([, srcs]) => srcs.size >= threshold)
            .sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]));
        for (const [t, srcs] of repeatedTitles) {
            failures.push(`${cluster}: step title "${t}" on ${srcs.size}/${clusterPages.length} pages (${pct(srcs.size, clusterPages.length)})`);
            clusterFailures += 1;
        }
        detail.push(`${cluster}: ${clusterFailures} repetition failure(s) (threshold >= ${threshold} pages)`);
    }
    return { failures, warnings: [], detail };
}

// (4) Word floor: prerendered HTML when dist/ is available, else labelled
// data-word fallback. Also returns SSG title/meta when dist/ is available.
function readDistPage(distDir, route) {
    const file = path.join(distDir, route, 'index.html');
    if (!fs.existsSync(file)) return null;
    const html = fs.readFileSync(file, 'utf8');
    const title = (html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1]?.trim() || '';
    const meta = (html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i) ||
        html.match(/<meta[^>]+content="([^"]*)"[^>]+name="description"/i) || [])[1] || '';
    const text = html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&[a-z#0-9]+;/gi, ' ');
    return { title, meta, words: (text.match(/[\w']+/g) || []).length };
}
function checkWordFloor(pages, distDir) {
    const failures = []; const detail = [];
    const ssgMeta = new Map();
    const mode = distDir ? `SSG prerendered HTML (${path.relative(repoRoot, distDir) || distDir})`
        : 'DATA-WORD FALLBACK (no dist/ — prose fields only, NOT SSG-verified)';
    for (const [cluster, clusterPages] of [...byCluster(pages)].sort()) {
        let weak = 0; let missing = 0;
        for (const p of clusterPages) {
            let words = p.dataWords;
            if (distDir) {
                const ssg = readDistPage(distDir, p.route);
                if (!ssg) {
                    failures.push(`${cluster}/${p.slug}: no prerendered HTML at dist${p.route}index.html`);
                    missing += 1; continue;
                }
                words = ssg.words;
                ssgMeta.set(p.route, ssg);
            }
            p._checkedWords = words;
            if (words < WORD_FLOOR[cluster]) {
                failures.push(`${cluster}/${p.slug}: ${words} words < floor ${WORD_FLOOR[cluster]} [${distDir ? 'SSG' : 'data'}]`);
                weak += 1;
            }
        }
        const sorted = clusterPages.map((p) => p._checkedWords).filter((w) => w != null).sort((a, b) => a - b);
        const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
        detail.push(`${cluster}: ${weak} below floor ${WORD_FLOOR[cluster]}${missing ? `, ${missing} missing prerender` : ''}` +
            ` (min ${sorted[0] ?? 0}, median ${median})`);
    }
    return { failures, warnings: [], detail, mode, ssgMeta };
}

// (5) Title <= 60 / meta <= 155. Explicit fields fail; legacy generated
// values warn (report mode) unless --strict-meta. SSG values, when present,
// are what is measured and are labelled as such.
function checkTitleMeta(pages, ssgMeta) {
    const failures = []; const warnings = []; const detail = [];
    for (const [cluster, clusterPages] of [...byCluster(pages)].sort()) {
        let titleOver = 0; let metaOver = 0;
        for (const p of clusterPages) {
            const ssg = ssgMeta?.get(p.route);
            const title = ssg ? ssg.title : p.title;
            const meta = ssg ? ssg.meta : p.meta;
            const source = ssg ? 'SSG' : (p.titleExplicit || p.metaExplicit) ? 'explicit' : 'generated';
            const titleFails = p.titleExplicit || opt.strictMeta;
            const metaFails = p.metaExplicit || opt.strictMeta;
            if (title.length > TITLE_MAX) {
                titleOver += 1;
                (titleFails ? failures : warnings).push(
                    `${cluster}/${p.slug}: title ${title.length} chars > ${TITLE_MAX} [${source}] "${title.slice(0, 70)}…"`);
            }
            if (meta.length > META_MAX) {
                metaOver += 1;
                (metaFails ? failures : warnings).push(
                    `${cluster}/${p.slug}: meta ${meta.length} chars > ${META_MAX} [${source}]`);
            }
            if (!meta) warnings.push(`${cluster}/${p.slug}: empty meta description [${source}]`);
        }
        detail.push(`${cluster}: ${titleOver} title(s) > ${TITLE_MAX}, ${metaOver} meta(s) > ${META_MAX}` +
            (opt.strictMeta ? ' (failing: --strict-meta)' : ' (legacy = warning; explicit fields fail)'));
    }
    return { failures, warnings, detail };
}

// (6) Errors: verbatim errorMessage + a source field proving where the
// string came from (errorMessageSource / sourceUrl / docsUrl /
// referenceUrl / source). Presence only — verbatim accuracy is editorial.
function checkErrorSources(pages) {
    const failures = []; const detail = [];
    const errors = pages.filter((p) => p.cluster === 'errors');
    let noMessage = 0; let noSource = 0;
    for (const p of errors) {
        if (!p.errorMessage || p.errorMessage.trim().length < 8) {
            failures.push(`errors/${p.slug}: missing/short errorMessage`);
            noMessage += 1;
        }
        if (!p.errorSource || !String(p.errorSource).trim()) {
            failures.push(`errors/${p.slug}: no errorMessage source field (add errorMessageSource with the docs/log source of the verbatim string)`);
            noSource += 1;
        }
    }
    detail.push(`errors: ${noMessage} missing errorMessage, ${noSource}/${errors.length} missing source field`);
    return { failures, warnings: [], detail };
}

// ---------------------------------------------------------------------------
// Self-test: synthetic clean inventory must pass, dirty must trip every check
// ---------------------------------------------------------------------------
const SYNTH_WORDS = ('alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november ' +
    'oscar papa quebec romeo sierra tango uniform victor whiskey xray yankee zulu amber birch cedar dune ember').split(' ');
function syntheticPage(cluster, slug, links, extra = {}) {
    const seed = [...slug].reduce((s, ch) => s + ch.charCodeAt(0), 0);
    const unique = Array.from({ length: 12 }, (_, i) => SYNTH_WORDS[(seed + i * 7) % SYNTH_WORDS.length]).join(' ');
    return {
        cluster, slug, route: `${CLUSTERS[cluster].route}${slug}/`,
        links: new Set(links), texts: extra.texts || [`${unique} explained with care.`],
        dataWords: extra.dataWords ?? 900, stepTitles: extra.stepTitles || [`Handle ${unique.split(' ').slice(0, 3).join(' ')}`],
        ownTokens: new Set(), title: extra.title ?? `Title ${slug}`, meta: extra.meta ?? `Meta for ${slug}`,
        titleExplicit: Boolean(extra.titleExplicit), metaExplicit: Boolean(extra.metaExplicit),
        errorMessage: extra.errorMessage ?? null, errorSource: extra.errorSource ?? null,
    };
}
function runSelfTest() {
    // Clean: 20 glossary + 20 errors, each in a ring (indegree 2, no target
    // on >10% of its source cluster), errors sourced.
    const clean = [];
    for (let i = 0; i < 20; i += 1) {
        clean.push(syntheticPage('glossary', `term-${i}`,
            [`/glossary/term-${(i + 1) % 20}/`, `/glossary/term-${(i + 2) % 20}/`]));
        clean.push(syntheticPage('errors', `err-${i}`,
            [`/errors/err-${(i + 1) % 20}/`, `/errors/err-${(i + 2) % 20}/`],
            { errorMessage: `Exact vendor error string number ${i} verbatim.`, errorSource: 'https://docs.example.com/errors' }));
    }
    const cleanResults = [
        checkFillerLinks(clean), checkIndegree(clean), checkRepetition(clean),
        checkWordFloor(clean, null), checkTitleMeta(clean, null), checkErrorSources(clean),
    ];
    const cleanFailures = cleanResults.flatMap((r) => r.failures);
    console.log(`self-test clean inventory: ${cleanFailures.length} failure(s) (expect 0)`);
    cleanFailures.forEach((f) => console.log('  UNEXPECTED:', f));

    // Dirty: filler target, orphans, repeated sentence + step title, thin
    // page, explicit over-length title/meta, unsourced error.
    const dirty = [];
    for (let i = 0; i < 20; i += 1) {
        dirty.push(syntheticPage('glossary', `term-${i}`, ['/compare/airbyte-vs-dlt/'], {
            texts: ['This exact filler sentence appears on every single page of the cluster without change.'],
            stepTitles: ['Validate the pipeline end to end'],
            ...(i === 0 ? { dataWords: 100, title: 'x'.repeat(80), titleExplicit: true, meta: 'y'.repeat(200), metaExplicit: true } : {}),
        }));
    }
    dirty.push(syntheticPage('errors', 'err-x', [], { errorMessage: 'Some error text here.' }));
    const dirtyChecks = {
        filler: checkFillerLinks(dirty), indegree: checkIndegree(dirty),
        repetition: checkRepetition(dirty), wordFloor: checkWordFloor(dirty, null),
        titleMeta: checkTitleMeta(dirty, null), errorSources: checkErrorSources(dirty),
    };
    let ok = cleanFailures.length === 0;
    for (const [name, r] of Object.entries(dirtyChecks)) {
        console.log(`self-test dirty ${name}: ${r.failures.length} failure(s) (expect >= 1)`);
        if (r.failures.length === 0) ok = false;
    }
    // SSG mode: temp dist with one thin + one missing prerender.
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pseo-guardrails-'));
    try {
        fs.mkdirSync(path.join(tmp, 'glossary', 'term-0'), { recursive: true });
        fs.writeFileSync(path.join(tmp, 'glossary', 'term-0', 'index.html'),
            `<html><head><title>${'t'.repeat(70)}</title><meta name="description" content="${'m'.repeat(200)}"></head><body>tiny page</body></html>`);
        const ssg = checkWordFloor(clean.slice(0, 2), tmp);
        console.log(`self-test SSG word floor: ${ssg.failures.length} failure(s) (expect 2: thin + missing), mode: ${ssg.mode}`);
        if (ssg.failures.length !== 2) ok = false;
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    console.log(ok ? 'self-test PASS' : 'self-test FAIL');
    process.exit(ok ? 0 : 1);
}

// ---------------------------------------------------------------------------
function main() {
    if (opt.selfTest) runSelfTest();
    const pages = loadPages();
    let distDir = null;
    if (!opt.noDist) {
        const candidate = opt.dist ? path.resolve(repoRoot, opt.dist) : path.join(repoRoot, 'dist');
        if (fs.existsSync(candidate)) distDir = candidate;
        else if (opt.dist) { console.error(`--dist ${opt.dist}: not found`); process.exit(2); }
    }
    const wordFloor = checkWordFloor(pages, distDir);
    const checks = [
        ['1 filler-links (>10% of cluster)', checkFillerLinks(pages)],
        ['2 indegree >= 2 (hub links excluded)', checkIndegree(pages)],
        ['3 repeated sentences / step titles', checkRepetition(pages)],
        [`4 word floor [${wordFloor.mode}]`, wordFloor],
        ['5 title <= 60 / meta <= 155', checkTitleMeta(pages, wordFloor.ssgMeta)],
        ['6 errorMessage + source field', checkErrorSources(pages)],
    ];
    const counts = Object.fromEntries([...byCluster(pages)].map(([c, ps]) => [c, ps.length]));
    const totalFailures = checks.reduce((s, [, r]) => s + r.failures.length, 0);
    const totalWarnings = checks.reduce((s, [, r]) => s + r.warnings.length, 0);

    if (opt.json) {
        console.log(JSON.stringify({
            inventory: counts, totalPages: pages.length, distMode: wordFloor.mode,
            strict: opt.strict, strictMeta: opt.strictMeta, totalFailures, totalWarnings,
            checks: checks.map(([name, r]) => ({
                name, failures: r.failures.length, warnings: r.warnings.length,
                detail: r.detail, failureList: r.failures, warningList: r.warnings,
            })),
        }, null, 2));
    } else {
        console.log(`pSEO guardrails: ${pages.length} pages ` +
            `(${Object.entries(counts).sort().map(([c, n]) => `${c} ${n}`).join(', ')})`);
        console.log(`word-floor mode: ${wordFloor.mode}`);
        for (const [name, r] of checks) {
            console.log(`\n[${r.failures.length ? 'FAIL' : 'PASS'}] ${name}: ` +
                `${r.failures.length} failure(s), ${r.warnings.length} warning(s)`);
            r.detail.forEach((d) => console.log(`  ${d}`));
            const show = opt.verbose ? r.failures : r.failures.slice(0, 15);
            show.forEach((f) => console.log(`  - ${f}`));
            if (!opt.verbose && r.failures.length > show.length) {
                console.log(`  … and ${r.failures.length - show.length} more (use --verbose)`);
            }
            if (opt.verbose) r.warnings.forEach((w) => console.log(`  ! ${w}`));
        }
        console.log(`\nTOTAL: ${totalFailures} failure(s), ${totalWarnings} warning(s)` +
            (opt.strict ? '' : ' (report mode; add --strict to fail the build)'));
    }
    if (opt.strict && totalFailures > 0) process.exit(1);
}

main();
