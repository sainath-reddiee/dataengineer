// src/pages/admin/ContentRadarPage.jsx
// What the wider data engineering community published recently (Medium tags,
// DEV, Hacker News, Databricks blog) next to what we already cover.
// Data comes from `npm run radar:fetch` (scripts/fetchIndustryRadar.js).
// It holds titles and links only. Use it to pick topics, never to copy text.

import { useEffect, useMemo, useState } from 'react';
import { Radar, ExternalLink, Copy, Check, X, AlertTriangle } from 'lucide-react';
import radar from '@/data/industryRadar.json';

const STATUS_LABEL = { gap: 'No close post', related: 'Related post exists', covered: 'We cover this' };
const STATUS_STYLE = {
    gap: 'bg-emerald-900/30 text-emerald-300 border-emerald-800/40',
    related: 'bg-amber-900/30 text-amber-300 border-amber-800/40',
    covered: 'bg-slate-700/40 text-gray-300 border-slate-600/40',
};
const STORE_KEY = 'deh_content_radar_marks';

function loadMarks() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch { return {}; }
}

function daysAgo(iso) {
    const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    return d <= 0 ? 'today' : d === 1 ? '1 day ago' : `${d} days ago`;
}

function briefFor(item) {
    return [
        `Topic seen on ${item.source}: "${item.title}"`,
        `Link (read for context only, do not paraphrase): ${item.url}`,
        item.match ? `Our nearest post: ${item.match.title} (${item.match.url})` : 'Our nearest post: none',
        '',
        'Our angle (fill in before writing):',
        '- What did I run, measure or break on this topic myself?',
        '- What number, screenshot or query profile only I have?',
        '- Who is this for, and what do they do differently after reading?',
    ].join('\n');
}

export function ContentRadarPage() {
    const [topic, setTopic] = useState('all');
    const [source, setSource] = useState('all');
    const [status, setStatus] = useState('gap');
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState('recent');
    const [marks, setMarks] = useState({});
    const [copied, setCopied] = useState('');

    useEffect(() => { setMarks(loadMarks()); }, []);

    const ageDays = Math.floor((Date.now() - new Date(radar.fetchedAt).getTime()) / 86400000);
    const sources = useMemo(() => ['all', ...new Set(radar.items.map((i) => i.source))], []);
    const failed = radar.sources.filter((s) => !s.ok);

    const items = useMemo(() => {
        const q = query.trim().toLowerCase();
        const list = radar.items.filter((i) =>
            marks[i.url] !== 'skip' &&
            (topic === 'all' || i.topics.includes(topic)) &&
            (source === 'all' || i.source === source) &&
            (status === 'all' || i.status === status) &&
            (!q || i.title.toLowerCase().includes(q))
        );
        return list.sort((a, b) =>
            sort === 'score'
                ? b.score - a.score
                : new Date(b.published) - new Date(a.published)
        );
    }, [topic, source, status, query, sort, marks]);

    function mark(url, value) {
        const next = { ...marks };
        if (next[url] === value) delete next[url]; else next[url] = value;
        setMarks(next);
        try { localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    }

    async function copyBrief(item) {
        try {
            await navigator.clipboard.writeText(briefFor(item));
            setCopied(item.url);
            setTimeout(() => setCopied(''), 1500);
        } catch { /* clipboard blocked */ }
    }

    const planned = radar.items.filter((i) => marks[i.url] === 'plan');
    const maxExternal = Math.max(1, ...radar.demand.map((d) => d.external));

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl md:text-3xl font-bold text-white mb-2 flex items-center gap-2">
                    <Radar className="w-8 h-8 text-sky-400" />
                    Content Radar
                </h1>
                <p className="text-gray-400 max-w-3xl">
                    What data engineers are publishing right now on Medium, DEV, Hacker News and the Databricks blog,
                    compared with your own posts. Use it to choose topics and angles. Your posts must come from your
                    own work: read for context, do not paraphrase.
                </p>
            </div>

            <div className={`p-4 rounded-xl border text-sm flex items-start gap-2 ${ageDays > 3 ? 'bg-amber-900/10 border-amber-800/30 text-amber-300' : 'bg-slate-800/40 border-slate-700 text-gray-300'}`}>
                {ageDays > 3 && <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
                <div>
                    Snapshot taken {daysAgo(radar.fetchedAt)} ({radar.items.length} items from the last {radar.windowDays} days, compared
                    with your {radar.ourArticleCount} articles). To refresh, run <code className="bg-slate-900 px-1.5 py-0.5 rounded">npm run radar:fetch</code>,
                    then reload this page (dev) or redeploy.
                    {failed.length > 0 && (
                        <div className="mt-1 text-xs text-gray-500">Skipped sources: {failed.map((f) => f.id).join(', ')}</div>
                    )}
                </div>
            </div>

            <section className="bg-slate-800/40 border border-slate-700 rounded-xl p-4">
                <h2 className="text-white font-semibold mb-1">Topic demand vs your coverage</h2>
                <p className="text-xs text-gray-500 mb-3">
                    "Open angles" counts recent community posts with no close match among your titles. A topic with many
                    open angles and few of your posts is the best next article. Click a row to filter the list below.
                </p>
                <div className="space-y-1">
                    {radar.demand.filter((d) => d.external > 0).map((d) => (
                        <button
                            key={d.topic}
                            onClick={() => { setTopic(topic === d.topic ? 'all' : d.topic); setStatus('gap'); }}
                            className={`w-full grid grid-cols-12 gap-2 items-center text-left px-2 py-1.5 rounded ${topic === d.topic ? 'bg-slate-700/60' : 'hover:bg-slate-800/60'}`}
                        >
                            <div className="col-span-3 text-sm text-gray-200">{d.topic}</div>
                            <div className="col-span-5">
                                <div className="h-2 rounded bg-slate-900 overflow-hidden">
                                    <div className="h-full bg-sky-500/70" style={{ width: `${(d.external / maxExternal) * 100}%` }} />
                                </div>
                            </div>
                            <div className="col-span-2 text-xs text-gray-400">{d.external} seen</div>
                            <div className="col-span-1 text-xs text-gray-400">{d.ours} yours</div>
                            <div className="col-span-1 text-xs text-emerald-400 text-right">{d.gaps} open</div>
                        </button>
                    ))}
                </div>
            </section>

            <section className="space-y-3">
                <div className="flex flex-wrap gap-2 items-center">
                    <input
                        value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search titles"
                        className="bg-slate-800 border border-slate-700 text-white text-sm rounded-lg px-3 py-2 w-56"
                        aria-label="Search titles"
                    />
                    <Select label="Topic" value={topic} onChange={setTopic} options={['all', ...radar.demand.map((d) => d.topic)]} />
                    <Select label="Source" value={source} onChange={setSource} options={sources} />
                    <Select label="Match" value={status} onChange={setStatus} options={['all', 'gap', 'related', 'covered']} format={(v) => (v === 'all' ? 'all' : STATUS_LABEL[v])} />
                    <Select label="Sort" value={sort} onChange={setSort} options={['recent', 'score']} format={(v) => (v === 'recent' ? 'Most recent' : 'Most upvoted')} />
                    <span className="text-xs text-gray-500">{items.length} shown</span>
                </div>

                <div className="bg-slate-800/40 border border-slate-700 rounded-xl divide-y divide-slate-700/50">
                    {items.length === 0 && <div className="p-6 text-sm text-gray-400">Nothing matches these filters.</div>}
                    {items.slice(0, 80).map((item) => (
                        <div key={item.url} className={`p-4 space-y-2 ${marks[item.url] === 'plan' ? 'bg-emerald-900/10' : ''}`}>
                            <div className="flex items-start justify-between gap-3">
                                <a href={item.url} target="_blank" rel="noreferrer noopener" className="text-sm text-gray-100 hover:text-white font-medium flex items-start gap-1.5">
                                    {item.title} <ExternalLink className="w-3 h-3 mt-1 shrink-0 text-gray-500" />
                                </a>
                                <div className="flex items-center gap-1 shrink-0">
                                    <button onClick={() => mark(item.url, 'plan')} className={`px-2 py-1 text-xs rounded border ${marks[item.url] === 'plan' ? 'bg-emerald-600 text-white border-emerald-500' : 'bg-slate-800 text-gray-300 border-slate-700 hover:bg-slate-700'}`}>
                                        {marks[item.url] === 'plan' ? 'Planned' : 'Plan'}
                                    </button>
                                    <button onClick={() => mark(item.url, 'skip')} title="Hide this item" className="p-1.5 rounded border bg-slate-800 border-slate-700 text-gray-400 hover:bg-slate-700" aria-label="Skip">
                                        <X className="w-3 h-3" />
                                    </button>
                                    <button onClick={() => copyBrief(item)} title="Copy a blank brief to fill with your own angle" className="p-1.5 rounded border bg-slate-800 border-slate-700 text-gray-400 hover:bg-slate-700" aria-label="Copy brief">
                                        {copied === item.url ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                                    </button>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                                <span>{item.source}</span>
                                {item.author && <span>by {item.author}</span>}
                                <span>{daysAgo(item.published)}</span>
                                {item.score > 0 && <span>{item.score} points</span>}
                                <span className={`px-2 py-0.5 rounded-full border ${STATUS_STYLE[item.status]}`}>{STATUS_LABEL[item.status]}</span>
                                {item.topics.map((t) => <span key={t} className="px-2 py-0.5 rounded-full bg-slate-900 text-gray-400">{t}</span>)}
                            </div>
                            {item.match && (
                                <div className="text-xs text-gray-500">
                                    Nearest post of yours:{' '}
                                    <a href={item.match.url} target="_blank" rel="noreferrer noopener" className="text-sky-400 hover:underline">{item.match.title}</a>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </section>

            {planned.length > 0 && (
                <section className="bg-slate-800/40 border border-slate-700 rounded-xl p-4">
                    <h2 className="text-white font-semibold mb-2">Your planned posts ({planned.length})</h2>
                    <ul className="text-sm text-gray-300 space-y-1 list-disc pl-5">
                        {planned.map((p) => <li key={p.url}>{p.title}</li>)}
                    </ul>
                    <p className="text-xs text-gray-500 mt-2">Saved in this browser only.</p>
                </section>
            )}

            <section className="bg-slate-800/40 border border-slate-700 rounded-xl p-4 text-sm text-gray-300 space-y-2">
                <h2 className="text-white font-semibold">A weekly rhythm that keeps the site active</h2>
                <ol className="list-decimal pl-5 space-y-1 text-gray-400">
                    <li>Monday: run <code className="bg-slate-900 px-1 rounded">npm run radar:fetch</code>, pick one topic with many open angles.</li>
                    <li>Write one post from something you actually ran or measured that week. Add a screenshot or number only you have.</li>
                    <li>Once a week, refresh an older post that the <a className="text-sky-400 hover:underline" href="/admin/money-queue">Money Queue</a> ranks highest, and update its date.</li>
                    <li>Friday: share the new post in the newsletter and on your profiles.</li>
                </ol>
                <p className="text-xs text-gray-500">
                    One strong post a week beats five thin ones. Posts written to match what others published, without
                    your own evidence, are what AdSense calls low value content.
                </p>
            </section>
        </div>
    );
}

function Select({ label, value, onChange, options, format }) {
    return (
        <label className="flex items-center gap-1.5 text-xs text-gray-400">
            {label}
            <select value={value} onChange={(e) => onChange(e.target.value)} className="bg-slate-800 border border-slate-700 text-white text-sm rounded-lg px-2 py-2">
                {options.map((o) => <option key={o} value={o}>{format ? format(o) : o}</option>)}
            </select>
        </label>
    );
}

export default ContentRadarPage;
