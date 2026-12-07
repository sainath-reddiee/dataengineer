#!/usr/bin/env node
// Content Radar: snapshot of what the wider data engineering community is
// publishing right now, compared with what DataEngineer Hub already covers.
//
//   npm run radar:fetch
//
// Writes src/data/industryRadar.json, which the admin page /admin/content-radar reads.
//
// Rules this script follows:
//   - Only public RSS feeds and public JSON APIs (Medium tag feeds, dev.to, Hacker News,
//     the Databricks blog). It never bypasses a block: sites that answer with a
//     challenge page (403, 404 or a "Just a moment" page) are skipped and reported.
//   - It stores titles, links, authors, dates and tags only. No article text is copied.
//   - It is a reading list and a gap finder, not a source of text for our posts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'src/data/industryRadar.json');
const UA = 'Mozilla/5.0 (compatible; DataEngineerHubRadar/1.0; reading-list)';
const MAX_AGE_DAYS = 21;
// Training-institute ads and similar posts that flood the Medium tag feeds.
const SPAM = /(^|[^a-z])(course|courses|institute|academy|bootcamp|coaching)([^a-z]|$)/i;

// Topic buckets: a keyword list per topic. Used for demand-vs-coverage counting.
export const TOPICS = {
    snowflake: ['snowflake', 'snowpark', 'cortex', 'snowpipe', 'streamlit'],
    databricks: ['databricks', 'unity catalog', 'delta lake', 'lakeflow', 'delta live'],
    airflow: ['airflow', 'dag', 'orchestrat', 'dagster', 'prefect'],
    dbt: ['dbt', 'data build tool', 'sqlmesh'],
    spark: ['spark', 'pyspark'],
    iceberg: ['iceberg', 'lakehouse', 'hudi', 'open table format'],
    streaming: ['kafka', 'flink', 'streaming', 'real-time', 'realtime', 'cdc', 'debezium'],
    'ai-agents': ['llm', 'agent', 'rag', 'genai', 'gen ai', 'mcp', 'embedding', 'vector', 'ai '],
    sql: ['sql', 'window function', 'query', 'duckdb', 'postgres'],
    python: ['python', 'pandas', 'polars'],
    quality: ['data quality', 'data contract', 'observability', 'testing', 'lineage', 'great expectations'],
    cost: ['cost', 'finops', 'bill', 'pricing', 'optimi'],
    career: ['career', 'interview', 'salary', 'certification', 'junior', 'roadmap'],
    cloud: ['aws', 'azure', 'gcp', 'bigquery', 'redshift', 'fabric', 's3'],
};

const SOURCES = [
    ...['data-engineering', 'snowflake', 'apache-airflow', 'dbt', 'apache-spark', 'databricks', 'apache-iceberg'].map((tag) => ({
        id: `medium:${tag}`, label: 'Medium', kind: 'rss', url: `https://medium.com/feed/tag/${tag}`,
    })),
    ...['dataengineering', 'snowflake', 'airflow', 'dbt'].map((tag) => ({
        id: `devto:${tag}`, label: 'DEV', kind: 'devto', url: `https://dev.to/api/articles?tag=${tag}&per_page=30`,
    })),
    ...['data engineering', 'snowflake', 'dbt', 'apache iceberg', 'airflow', 'databricks'].map((q) => ({
        id: `hn:${q}`, label: 'Hacker News', kind: 'hn',
        url: `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=30`,
    })),
    { id: 'databricks-blog', label: 'Databricks blog', kind: 'rss', url: 'https://www.databricks.com/feed' },
];

const decodeEntities = (s) =>
    s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
        .replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

const tag = (block, name) => {
    const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'));
    return m ? decodeEntities(m[1]) : '';
};

function parseRss(xml, source) {
    const items = [];
    for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
        const block = m[1];
        const url = tag(block, 'link').split('?')[0];
        const title = tag(block, 'title');
        if (!title || !url) continue;
        items.push({
            title,
            url,
            source: source.label,
            author: tag(block, 'dc:creator') || tag(block, 'author'),
            published: new Date(tag(block, 'pubDate') || Date.now()).toISOString(),
            tags: [...block.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)].map((c) => decodeEntities(c[1])).slice(0, 6),
            score: 0,
        });
    }
    return items;
}

async function get(url) {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' }, signal: AbortSignal.timeout(25000) });
    const text = await res.text();
    // A challenge page is a block, not data. Report it and move on.
    if (!res.ok || /just a moment|cf-challenge|attention required/i.test(text.slice(0, 2000))) {
        throw new Error(`blocked or unavailable (HTTP ${res.status})`);
    }
    return text;
}

async function fetchSource(source) {
    const body = await get(source.url);
    if (source.kind === 'rss') return parseRss(body, source);
    const json = JSON.parse(body);
    if (source.kind === 'devto') {
        return json.map((a) => ({
            title: a.title, url: a.url.split('?')[0], source: source.label,
            author: a.user?.name || '', published: new Date(a.published_at).toISOString(),
            tags: a.tag_list || [], score: a.public_reactions_count || 0,
        }));
    }
    return (json.hits || []).filter((h) => h.title && (h.url || h.objectID)).map((h) => ({
        title: h.title,
        url: h.url ? h.url.split('?')[0] : `https://news.ycombinator.com/item?id=${h.objectID}`,
        source: source.label, author: h.author || '',
        published: new Date(h.created_at).toISOString(), tags: [], score: h.points || 0,
    }));
}

const STOP = new Set('the a an and or of to in on for with how why what is are your you we i from by at as it this that vs into using use guide new best'.split(' '));
const tokens = (s) =>
    new Set(s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));

function topicsOf(text) {
    const t = ` ${text.toLowerCase()} `;
    return Object.entries(TOPICS)
        .filter(([, words]) => words.some((w) => t.includes(w.endsWith(' ') ? ` ${w}` : w)))
        .map(([k]) => k);
}

function loadOurPages() {
    const j = JSON.parse(fs.readFileSync(path.join(root, 'public/llm-sitemap.json'), 'utf8'));
    return (j.pages || []).map((p) => ({
        url: p.url, title: p.title, topics: topicsOf(`${p.title} ${p.summary || ''}`), tok: tokens(p.title),
    }));
}

function coverage(item, ours) {
    const tok = tokens(item.title);
    let best = null; let bestScore = 0;
    for (const p of ours) {
        const inter = [...tok].filter((w) => p.tok.has(w)).length;
        const score = inter / (new Set([...tok, ...p.tok]).size || 1);
        if (score > bestScore) { bestScore = score; best = p; }
    }
    const status = bestScore >= 0.3 ? 'covered' : bestScore >= 0.15 ? 'related' : 'gap';
    return { status, match: status === 'gap' ? null : { title: best.title, url: best.url } };
}

async function main() {
    const ours = loadOurPages();
    const cutoff = Date.now() - MAX_AGE_DAYS * 86400000;
    const results = await Promise.allSettled(SOURCES.map(fetchSource));
    const report = [];
    const byUrl = new Map();

    results.forEach((r, i) => {
        const src = SOURCES[i];
        if (r.status === 'fulfilled') {
            report.push({ id: src.id, ok: true, items: r.value.length });
            for (const it of r.value) {
                const prev = byUrl.get(it.url);
                if (!prev || it.score > prev.score) byUrl.set(it.url, { ...it, tags: [...new Set([...(prev?.tags || []), ...it.tags])] });
            }
        } else {
            report.push({ id: src.id, ok: false, error: String(r.reason?.message || r.reason) });
        }
    });

    const items = [...byUrl.values()]
        .filter((it) => new Date(it.published).getTime() >= cutoff)
        .filter((it) => !SPAM.test(it.title))
        .map((it) => {
            const topics = topicsOf(`${it.title} ${it.tags.join(' ')}`);
            return { ...it, topics, ...coverage(it, ours) };
        })
        .filter((it) => it.topics.length > 0)
        .sort((a, b) => new Date(b.published) - new Date(a.published));

    const demand = Object.keys(TOPICS).map((topic) => ({
        topic,
        external: items.filter((i) => i.topics.includes(topic)).length,
        ours: ours.filter((p) => p.topics.includes(topic)).length,
        gaps: items.filter((i) => i.topics.includes(topic) && i.status === 'gap').length,
    })).sort((a, b) => b.gaps - a.gaps);

    const out = {
        fetchedAt: new Date().toISOString(),
        windowDays: MAX_AGE_DAYS,
        ourArticleCount: ours.length,
        sources: report,
        demand,
        items,
    };
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
    const failed = report.filter((r) => !r.ok);
    console.log(`Content Radar: ${items.length} recent items from ${report.length - failed.length}/${report.length} sources -> src/data/industryRadar.json`);
    for (const f of failed) console.log(`  skipped ${f.id}: ${f.error}`);
    if (!items.length) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exit(1); });
