// src/pages/admin/LinkManagerPage.jsx
// Control internal links from the panel. Pick a post that needs inbound links; the
// page finds plain-prose mentions of its topic in your other posts and adds the
// links as content patches (src/data/contentPatches.json), with no WordPress edit.
// Links appear after the next deploy.

import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Link2, Loader2, AlertTriangle, CheckCircle2, Save } from 'lucide-react';
import wordpressApi from '@/services/wordpressApi';
import { commitTextFile, hasGithubWriteToken } from '@/services/githubContentsService';
import patchStore from '@/data/contentPatches.json';
import {
    applyContentPatches, findLinkAnchor, phrasesFromTitle, linksToArticle, makePatchId, upsertPatchInJson,
} from '@/utils/contentPatches';

const PATCH_FILE = 'src/data/contentPatches.json';
const MAX_PER_SAVE = 15;
const MANY_LINKS = 25;

async function loadAllPosts() {
    const all = [];
    for (let page = 1; page <= 5; page += 1) {
        const data = await wordpressApi.getAllPosts(page, 100);
        const batch = data.posts || [];
        all.push(...batch);
        if (batch.length < 100) break;
    }
    return all;
}

function countArticleLinks(html) {
    const found = new Set();
    for (const m of String(html || '').matchAll(/href=["'][^"']*\/articles\/([a-z0-9-]+)/gi)) found.add(m[1]);
    return found;
}

export function LinkManagerPage() {
    const [params] = useSearchParams();
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [saved, setSaved] = useState('');
    const [saving, setSaving] = useState(false);
    const [store, setStore] = useState(patchStore);
    const [target, setTarget] = useState(params.get('slug') || '');
    const [picked, setPicked] = useState({});
    const [extraPhrase, setExtraPhrase] = useState(params.get('q') || '');

    useEffect(() => {
        let alive = true;
        loadAllPosts()
            .then((p) => { if (alive) setPosts(p); })
            .catch((e) => { if (alive) setError(e.message || 'Could not load posts'); })
            .finally(() => { if (alive) setLoading(false); });
        return () => { alive = false; };
    }, []);

    // Current HTML of every post, with saved patches applied, so new links respect existing ones.
    const current = useMemo(
        () => posts.map((p) => ({ slug: p.slug, title: p.title, html: applyContentPatches(p.content || '', p.slug, store) })),
        [posts, store]
    );

    const stats = useMemo(() => {
        const inbound = {};
        const outbound = {};
        for (const p of current) { inbound[p.slug] = inbound[p.slug] || 0; }
        for (const p of current) {
            const links = countArticleLinks(p.html);
            links.delete(p.slug);
            outbound[p.slug] = links.size;
            for (const t of links) if (t in inbound) inbound[t] += 1;
        }
        return { inbound, outbound };
    }, [current]);

    const needsLinks = useMemo(
        () => [...current].sort((a, b) => stats.inbound[a.slug] - stats.inbound[b.slug]).slice(0, 15),
        [current, stats]
    );

    const targetPost = current.find((p) => p.slug === target);

    const suggestions = useMemo(() => {
        if (!targetPost) return [];
        const phrases = [...phrasesFromTitle(targetPost.title), extraPhrase.trim()].filter(Boolean);
        const out = [];
        for (const p of current) {
            if (p.slug === targetPost.slug) continue;
            if (linksToArticle(p.html, targetPost.slug)) continue;
            const hit = findLinkAnchor(p.html, phrases, targetPost.slug);
            if (hit) out.push({ slug: p.slug, title: p.title, hit, outbound: stats.outbound[p.slug] || 0 });
        }
        return out.sort((a, b) => b.hit.phrase.split(' ').length - a.hit.phrase.split(' ').length || a.outbound - b.outbound);
    }, [targetPost, current, extraPhrase, stats]);

    const chosen = suggestions.filter((s) => picked[s.slug]);

    function toggle(slug) {
        setPicked((prev) => {
            const next = { ...prev };
            if (next[slug]) delete next[slug]; else next[slug] = true;
            return next;
        });
    }

    async function save() {
        setError(''); setSaved('');
        if (!hasGithubWriteToken()) {
            setError('GitHub token missing. Open Sponsor Manager and use Setup PAT Token (the same session token is reused here).');
            return;
        }
        if (chosen.length === 0 || chosen.length > MAX_PER_SAVE) {
            setError(`Choose between 1 and ${MAX_PER_SAVE} links per save.`);
            return;
        }
        setSaving(true);
        try {
            let nextText = '';
            const result = await commitTextFile({
                path: PATCH_FILE,
                message: `Add ${chosen.length} internal link(s) to ${target}`,
                transform: (text) => {
                    let out = text;
                    for (const s of chosen) {
                        out = upsertPatchInJson(out, s.slug, { id: makePatchId('link'), op: 'link', find: s.hit.matched, to: target });
                    }
                    nextText = out;
                    return out;
                },
            });
            setStore(JSON.parse(nextText));
            setPicked({});
            setSaved(`Saved ${chosen.length} link(s)${result.htmlUrl ? '. Commit: ' + result.htmlUrl : ''}. They go live after the next deploy finishes.`);
        } catch (e) {
            setError(e.message || 'Save failed');
        }
        setSaving(false);
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl md:text-3xl font-bold text-white mb-2 flex items-center gap-2">
                    <Link2 className="w-8 h-8 text-teal-400" /> Link Manager
                </h1>
                <p className="text-gray-400 max-w-3xl">
                    Add internal links without opening WordPress. Choose a post that needs inbound links, then pick
                    the mentions in your other posts to turn into links. Only plain sentences are linked, never
                    headings, code or existing links, and each post links to a target at most once.
                </p>
            </div>

            {error && <div className="p-4 bg-rose-900/20 border border-rose-800/30 rounded-xl text-rose-300 text-sm flex gap-2"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />{error}</div>}
            {saved && <div className="p-4 bg-emerald-900/20 border border-emerald-800/30 rounded-xl text-emerald-300 text-sm flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />{saved}</div>}
            {loading && <div className="flex items-center gap-2 text-gray-400"><Loader2 className="w-5 h-5 animate-spin" /> Loading posts...</div>}

            {!loading && posts.length > 0 && (
                <div className="grid lg:grid-cols-5 gap-6">
                    <section className="lg:col-span-2 bg-slate-800/40 border border-slate-700 rounded-xl p-4">
                        <h2 className="text-white font-semibold mb-1">Posts with the fewest inbound links</h2>
                        <p className="text-xs text-gray-500 mb-3">
                            Counts links from other posts' own text. The auto-generated "More articles" lists are not counted.
                            Across your {posts.length} posts the median is {medianOf(stats.inbound)} inbound link(s).
                        </p>
                        <ul className="space-y-1">
                            {needsLinks.map((p) => (
                                <li key={p.slug}>
                                    <button onClick={() => { setTarget(p.slug); setPicked({}); setSaved(''); }} className={`w-full text-left px-2 py-1.5 rounded flex items-center justify-between gap-2 text-sm ${target === p.slug ? 'bg-slate-700/60 text-white' : 'text-gray-300 hover:bg-slate-800/60'}`}>
                                        <span className="truncate">{p.title}</span>
                                        <span className={`text-xs font-mono ${stats.inbound[p.slug] === 0 ? 'text-rose-400' : 'text-amber-400'}`}>{stats.inbound[p.slug]}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <label className="block text-xs text-gray-400 mt-3">Or any post
                            <select value={target} onChange={(e) => { setTarget(e.target.value); setPicked({}); setSaved(''); }} className="mt-1 w-full bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-3 py-2">
                                <option value="">Choose a post</option>
                                {current.map((p) => <option key={p.slug} value={p.slug}>{p.title} ({stats.inbound[p.slug]})</option>)}
                            </select>
                        </label>
                    </section>

                    <section className="lg:col-span-3 space-y-3">
                        {!targetPost && <div className="p-6 bg-slate-800/40 border border-slate-700 rounded-xl text-sm text-gray-400">Choose a target post on the left.</div>}
                        {targetPost && (
                            <>
                                <div className="bg-slate-800/40 border border-slate-700 rounded-xl p-4 space-y-2">
                                    <div className="text-white font-semibold">{targetPost.title}</div>
                                    <div className="text-xs text-gray-500">{stats.inbound[targetPost.slug]} inbound link(s) now. Matching on phrases from its title{extraPhrase ? ' and your extra phrase' : ''}.</div>
                                    <label className="block text-xs text-gray-400">Extra phrase to link on (for example the search query)
                                        <input value={extraPhrase} onChange={(e) => setExtraPhrase(e.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-3 py-2" placeholder="airflow vs prefect" />
                                    </label>
                                </div>

                                <div className="flex items-center justify-between gap-3 flex-wrap">
                                    <span className="text-sm text-gray-300">{suggestions.length} place(s) can link to it. {chosen.length} selected.</span>
                                    <div className="flex gap-2">
                                        <button onClick={() => setPicked(Object.fromEntries(suggestions.slice(0, 8).map((s) => [s.slug, true])))} className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs rounded-lg">Select best 8</button>
                                        <button onClick={save} disabled={!chosen.length || saving} className="px-4 py-2 bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white text-sm rounded-lg flex items-center gap-2">
                                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Add {chosen.length || ''} link{chosen.length === 1 ? '' : 's'}
                                        </button>
                                    </div>
                                </div>
                                {!hasGithubWriteToken() && <p className="text-xs text-amber-300">No GitHub token in this session yet. Set it in Sponsor Manager (Setup PAT Token); it needs Contents read and write on this repository only.</p>}

                                <div className="bg-slate-800/40 border border-slate-700 rounded-xl divide-y divide-slate-700/50">
                                    {suggestions.length === 0 && <div className="p-4 text-sm text-gray-400">No post mentions this topic in plain text without already linking to it. Add a sentence with a Content Patch instead, then link it here.</div>}
                                    {suggestions.map((s) => (
                                        <label key={s.slug} className="flex gap-3 p-3 cursor-pointer hover:bg-slate-800/60">
                                            <input type="checkbox" checked={Boolean(picked[s.slug])} onChange={() => toggle(s.slug)} className="mt-1" />
                                            <div className="min-w-0">
                                                <div className="text-sm text-gray-200 truncate">{s.title}</div>
                                                <div className="text-xs text-gray-400 mt-1">
                                                    ...{s.hit.before}<mark className="bg-teal-500/30 text-teal-100 px-0.5 rounded">{s.hit.matched}</mark>{s.hit.after}...
                                                </div>
                                                {s.outbound >= MANY_LINKS && <div className="text-[11px] text-amber-400 mt-1">This post already has {s.outbound} internal links. Consider skipping it.</div>}
                                            </div>
                                        </label>
                                    ))}
                                </div>
                                <p className="text-xs text-gray-500">
                                    Want to add a sentence first? <Link className="text-violet-300 hover:underline" to={`/admin/content-patches?slug=${encodeURIComponent(targetPost.slug)}`}>Content Patches</Link>.
                                    Remove a link later from the source post's Content Patches list.
                                </p>
                            </>
                        )}
                    </section>
                </div>
            )}
        </div>
    );
}

function medianOf(map) {
    const v = Object.values(map).sort((a, b) => a - b);
    return v.length ? v[Math.floor(v.length / 2)] : 0;
}

export default LinkManagerPage;
