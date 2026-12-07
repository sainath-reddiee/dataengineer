// src/pages/admin/RewritePublishPage.jsx
// Rewrite a post with an AI model (or any model, via copy and paste), review it against
// guard rails, and push it to WordPress. Every push stores the Search Console baseline so
// the before/after CTR and impressions can be compared later.
//
// Secrets: the WordPress Application Password and any AI keys are typed at runtime and
// stay in this browser (sessionStorage / localStorage). They are never bundled.

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { PenLine, Loader2, AlertTriangle, CheckCircle2, Copy, Upload, Download, RefreshCw, Trash2 } from 'lucide-react';
import wordpressApi from '@/services/wordpressApi';
import aiService from '@/services/aiService';
import gscService from '@/services/gscService';
import patchStore from '@/data/contentPatches.json';
import { normalizePage } from '@/utils/moneyQueue';
import { buildRewritePrompt, checkRewrite, extractHtml, compareWindows } from '@/utils/articleRewrite';
import { addLogEntry, readLog, removeLogEntry, daysSince } from '@/utils/rewriteLog';

const WP_BASE = import.meta.env.DEV ? '' : 'https://app.dataengineerhub.blog';
const WP_API = `${WP_BASE}/wp-json/wp/v2`;
const SITE = 'https://dataengineerhub.blog';
// Same key as the Contributor Manager, so one sign-in per tab covers both pages.
const WP_AUTH_KEY = 'deh-wp-app-auth';

const readAuth = () => { try { return sessionStorage.getItem(WP_AUTH_KEY) || ''; } catch { return ''; } };
const saveAuth = (user, pass) => {
    const token = btoa(`${user.trim()}:${pass.trim()}`);
    try { sessionStorage.setItem(WP_AUTH_KEY, token); } catch { /* private mode */ }
};
const authHeader = () => (readAuth() ? { Authorization: `Basic ${readAuth()}` } : {});
const isoDaysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString().split('T')[0];
const pct = (v) => (v == null ? 'n/a' : `${v >= 0 ? '+' : ''}${(v * 100).toFixed(0)}%`);

/** Search Console totals for one post over [start, end]. */
async function pageWindow(slug, start, end) {
    const rows = await gscService.queryTopPages({ startDate: start, endDate: end, rowLimit: 1000 });
    const want = normalizePage(`${SITE}/articles/${slug}/`);
    const mine = rows.filter((r) => normalizePage(r.page.split('#')[0]) === want);
    const impressions = mine.reduce((s, r) => s + r.impressions, 0);
    const clicks = mine.reduce((s, r) => s + r.clicks, 0);
    const position = impressions ? mine.reduce((s, r) => s + r.position * r.impressions, 0) / impressions : 0;
    const days = Math.max(1, Math.round((new Date(end) - new Date(start)) / 86400000) + 1);
    return { days, impressions, clicks, position };
}

function download(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
}

export function RewritePublishPage() {
    const [params] = useSearchParams();
    const [posts, setPosts] = useState([]);
    const [slug, setSlug] = useState(params.get('slug') || '');
    const [post, setPost] = useState(null); // { id, title, html, canWrite }
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [hasAuth, setHasAuth] = useState(!!readAuth());
    const [user, setUser] = useState('');
    const [pass, setPass] = useState('');

    const [queries, setQueries] = useState(params.get('q') || '');
    const [goal, setGoal] = useState('');
    const [baseline, setBaseline] = useState(null);
    const [output, setOutput] = useState('');
    const [generating, setGenerating] = useState(false);
    const [reviewed, setReviewed] = useState(false);
    const [publishing, setPublishing] = useState(false);

    const [log, setLog] = useState(readLog());
    const [results, setResults] = useState({});
    const gscOn = gscService.isConnected();

    useEffect(() => {
        let alive = true;
        wordpressApi.getAllPosts(1, 100).then((d) => { if (alive) setPosts(d.posts || []); }).catch(() => {});
        return () => { alive = false; };
    }, []);

    useEffect(() => {
        if (!slug) { setPost(null); return undefined; }
        let alive = true;
        setLoading(true); setError(''); setNotice(''); setOutput(''); setReviewed(false); setBaseline(null);
        (async () => {
            try {
                const edit = readAuth();
                const url = `${WP_API}/posts?slug=${encodeURIComponent(slug)}&context=${edit ? 'edit' : 'view'}&_fields=id,title,content,status`;
                const res = await fetch(url, { headers: authHeader() });
                if (res.status === 401 || res.status === 403) throw new Error('WordPress rejected the Application Password. Sign in again below.');
                const list = await res.json();
                const p = Array.isArray(list) ? list[0] : null;
                if (!p) throw new Error('Post not found in WordPress.');
                const raw = p.content?.raw;
                if (alive) {
                    setPost({
                        id: p.id,
                        title: p.title?.raw || p.title?.rendered || slug,
                        html: raw ?? p.content?.rendered ?? '',
                        canWrite: typeof raw === 'string',
                    });
                }
                if (gscService.isConnected()) {
                    const kws = await gscService.queryTopKeywords({ url: `${SITE}/articles/${slug}/`, rowLimit: 8 }).catch(() => []);
                    if (alive && kws.length && !params.get('q')) setQueries(kws.slice(0, 5).map((k) => k.query).join('\n'));
                    const b = await pageWindow(slug, isoDaysAgo(31), isoDaysAgo(3)).catch(() => null);
                    if (alive) setBaseline(b);
                }
            } catch (e) {
                if (alive) { setError(e.message || String(e)); setPost(null); }
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slug, hasAuth]);

    const queryList = useMemo(() => queries.split('\n').map((q) => q.trim()).filter(Boolean), [queries]);
    const prompt = useMemo(() => (post ? buildRewritePrompt({ title: post.title, html: post.html, queries: queryList, goal }) : ''), [post, queryList, goal]);
    const review = useMemo(() => (post && output.trim() ? checkRewrite(post.html, extractHtml(output)) : null), [post, output]);
    const patchCount = (patchStore[slug]?.patches || []).length;

    const runModel = async () => {
        setGenerating(true); setError(''); setReviewed(false);
        try { setOutput(await aiService.generateRewrite(prompt)); } catch (e) { setError(e.message || String(e)); } finally { setGenerating(false); }
    };

    const copyPrompt = async () => {
        try { await navigator.clipboard.writeText(prompt); setNotice('Prompt copied. Paste it into any model, then paste the HTML it returns into the box below.'); }
        catch { setError('Could not copy. Select the prompt text and copy it by hand.'); }
    };

    const publish = async () => {
        if (!post?.canWrite || !review?.ok || !reviewed) return;
        if (!window.confirm(`Publish this rewrite of "${post.title}" to WordPress now?\n\nThe current version is saved as a WordPress revision and downloaded as a backup first.`)) return;
        setPublishing(true); setError(''); setNotice('');
        try {
            download(`backup-${slug}-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ slug, postId: post.id, title: post.title, content: post.html }, null, 2));
            const res = await fetch(`${WP_API}/posts/${post.id}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...authHeader() },
                body: JSON.stringify({ content: review.html }),
            });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(res.status === 401 || res.status === 403
                ? 'WordPress did not allow this edit. Use a fresh Application Password for an Administrator or Editor account.'
                : body.message || `WordPress returned ${res.status}.`);
            setLog(addLogEntry({ slug, postId: post.id, baseline: baseline || null, queries: queryList, note: goal }));
            setPost({ ...post, html: review.html });
            setOutput(''); setReviewed(false);
            setNotice('Published. The previous version is a WordPress revision (Edit post, Revisions) and a backup file was downloaded. The static site refreshes on the next deploy.');
        } catch (e) {
            setError(e.message || String(e));
        } finally {
            setPublishing(false);
        }
    };

    const refreshResult = async (entry) => {
        try {
            const start = new Date(new Date(entry.pushedAt).getTime() + 86400000).toISOString().split('T')[0];
            const end = isoDaysAgo(3);
            if (end <= start) throw new Error('Wait a few more days for Search Console data.');
            const after = await pageWindow(entry.slug, start, end);
            setResults((r) => ({ ...r, [entry.id ?? entry.pushedAt]: { cmp: compareWindows(entry.baseline || { days: 1 }, after), after } }));
        } catch (e) {
            setResults((r) => ({ ...r, [entry.id ?? entry.pushedAt]: { error: e.message || String(e) } }));
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-white flex items-center gap-3 mb-2">
                    <PenLine className="w-8 h-8 text-fuchsia-400" /> Rewrite and publish
                </h1>
                <p className="text-gray-400 max-w-3xl">
                    Rewrite a post with an AI model, review it, and push it to WordPress. Guard rails block a rewrite that drops links, code or images,
                    adds invented first-person claims, or leaves placeholder text. Each push records the Search Console baseline so you can compare CTR and impressions afterwards.
                </p>
            </div>

            {!hasAuth && (
                <form className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl flex flex-wrap items-end gap-3"
                    onSubmit={(e) => { e.preventDefault(); if (user && pass) { saveAuth(user, pass); setPass(''); setHasAuth(true); } }}>
                    <div className="text-sm text-amber-300 w-full">Read-only until you sign in. WP Admin, Users, your user, Application Passwords, Create. Kept in this tab only.</div>
                    <input value={user} onChange={(e) => setUser(e.target.value)} placeholder="WordPress login name" autoComplete="username" className="bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-3 py-2" />
                    <input value={pass} onChange={(e) => setPass(e.target.value)} type="password" placeholder="Application Password" autoComplete="off" className="bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-3 py-2" />
                    <button type="submit" className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm">Save for this tab</button>
                </form>
            )}

            <div className="flex flex-wrap items-center gap-3">
                <select value={slug} onChange={(e) => setSlug(e.target.value)} className="bg-slate-800 border border-slate-700 text-white text-sm rounded-lg px-3 py-2 max-w-full w-96" aria-label="Post">
                    <option value="">Choose a post</option>
                    {slug && !posts.some((p) => p.slug === slug) && <option value={slug}>{slug}</option>}
                    {posts.map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}
                </select>
                <span className="text-xs text-gray-500">Pick targets from the <Link to="/admin/money-queue" className="text-blue-400 hover:underline">Money Queue</Link>.</span>
            </div>

            {error && <div className="p-4 bg-rose-900/20 border border-rose-800/30 rounded-xl text-rose-300 text-sm flex gap-2"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />{error}</div>}
            {notice && <div className="p-4 bg-emerald-900/20 border border-emerald-800/30 rounded-xl text-emerald-300 text-sm flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />{notice}</div>}
            {loading && <div className="flex items-center gap-2 text-gray-400"><Loader2 className="w-5 h-5 animate-spin" /> Loading post...</div>}

            {post && !loading && (
                <div className="grid lg:grid-cols-2 gap-6">
                    <section className="space-y-4">
                        {!post.canWrite && <div className="p-3 bg-amber-900/20 border border-amber-800/30 rounded-lg text-xs text-amber-200">Public text loaded. Sign in above to load the editable source and enable publishing.</div>}
                        {patchCount > 0 && <div className="p-3 bg-sky-900/20 border border-sky-800/30 rounded-lg text-xs text-sky-200">{patchCount} repo patch(es) in Content Patches still apply on top of WordPress text for this post. Re-check them after publishing.</div>}
                        <div className="bg-slate-800/40 border border-slate-700 rounded-xl p-4 space-y-3">
                            <h2 className="text-white font-semibold">{post.title}</h2>
                            {baseline
                                ? <p className="text-xs text-gray-400">Baseline, last 28 days: {baseline.impressions.toLocaleString()} impressions, {baseline.clicks} clicks, {baseline.impressions ? ((baseline.clicks / baseline.impressions) * 100).toFixed(1) : '0.0'}% CTR, position {baseline.position.toFixed(1)}.</p>
                                : <p className="text-xs text-gray-500">{gscOn ? 'No Search Console data for this post yet.' : 'Connect Search Console (SEO Dashboard) to record a baseline for before/after tracking.'}</p>}
                            <label className="block text-xs text-gray-400">Queries to answer (one per line)
                                <textarea value={queries} onChange={(e) => setQueries(e.target.value)} rows={4} className="mt-1 w-full bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-3 py-2" />
                            </label>
                            <label className="block text-xs text-gray-400">Goal (optional)
                                <input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Lead with a verdict, add a learning-curve section" className="mt-1 w-full bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-3 py-2" />
                            </label>
                            <div className="flex flex-wrap gap-2">
                                <button onClick={runModel} disabled={generating} className="px-4 py-2 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-50 text-white text-sm flex items-center gap-2">
                                    {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <PenLine className="w-4 h-4" />} Rewrite with AI key (Gemini)
                                </button>
                                <button onClick={copyPrompt} className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-sm flex items-center gap-2"><Copy className="w-4 h-4" /> Copy prompt for any model</button>
                            </div>
                            <p className="text-xs text-gray-500">Other models: copy the prompt, run it in your model of choice, paste the HTML it returns on the right. The model never needs a key here.</p>
                        </div>
                    </section>

                    <section className="space-y-4">
                        <div className="bg-slate-800/40 border border-slate-700 rounded-xl p-4 space-y-3">
                            <h2 className="text-white font-semibold flex items-center gap-2"><Upload className="w-4 h-4" /> Rewritten HTML</h2>
                            <textarea value={output} onChange={(e) => { setOutput(e.target.value); setReviewed(false); }} rows={8} placeholder="Model output appears here, or paste it" className="w-full font-mono bg-slate-900 border border-slate-700 text-white text-xs rounded-lg px-3 py-2" />
                            {review && (
                                <div className="space-y-2 text-sm">
                                    <p className="text-xs text-gray-400">{review.stats.wordsBefore} to {review.stats.wordsAfter} words, H2 {review.stats.h2Before} to {review.stats.h2After}, internal links {review.stats.linksBefore} to {review.stats.linksAfter}.</p>
                                    {review.errors.map((m) => <div key={m} className="text-rose-300 text-xs flex gap-2"><AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />{m}</div>)}
                                    {review.warnings.map((m) => <div key={m} className="text-amber-300 text-xs">Check: {m}</div>)}
                                    {review.ok && <div className="text-emerald-300 text-xs">No blocking problems.</div>}
                                    <details className="text-xs text-gray-400"><summary className="cursor-pointer">Preview</summary>
                                        <div className="mt-2 p-3 bg-white text-slate-900 rounded-lg max-h-96 overflow-auto prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(review.html) }} />
                                    </details>
                                    <label className="flex items-start gap-2 text-xs text-gray-300">
                                        <input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} className="mt-0.5" />
                                        I read the whole rewrite, every claim is true, and any experience in it is mine.
                                    </label>
                                    <button onClick={publish} disabled={!post.canWrite || !review.ok || !reviewed || publishing} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm flex items-center gap-2">
                                        {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />} Publish to WordPress
                                    </button>
                                </div>
                            )}
                        </div>
                    </section>
                </div>
            )}

            <section className="bg-slate-800/40 border border-slate-700 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                    <h2 className="text-white font-semibold">Pushed rewrites</h2>
                    {log.length > 0 && <button onClick={() => download('rewrite-log.json', JSON.stringify(log, null, 2))} className="text-xs text-gray-400 hover:text-white flex items-center gap-1"><Download className="w-3.5 h-3.5" /> Export</button>}
                </div>
                {log.length === 0 && <p className="text-sm text-gray-500">Nothing pushed from here yet. Results show CTR and impressions per day, before against after.</p>}
                {log.map((e) => {
                    const r = results[e.id ?? e.pushedAt];
                    const d = daysSince(e.pushedAt);
                    return (
                        <div key={e.id ?? e.pushedAt} className="border border-slate-700 rounded-lg p-3 text-sm space-y-2">
                            <div className="flex flex-wrap items-center gap-3">
                                <a href={`/articles/${e.slug}/`} className="text-blue-300 hover:underline">{e.slug}</a>
                                <span className="text-xs text-gray-500">{d} day(s) ago</span>
                                {!e.baseline && <span className="text-xs text-amber-300">no baseline recorded</span>}
                                <button onClick={() => refreshResult(e)} className="ml-auto text-xs text-gray-300 hover:text-white flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" /> Compare</button>
                                <button onClick={() => setLog(removeLogEntry(e.id ?? e.pushedAt))} aria-label="Remove entry" className="text-gray-500 hover:text-rose-300"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                            {d < 14 && <p className="text-xs text-gray-500">Under 14 days since the push. Search results move slowly, so treat early numbers as noise.</p>}
                            {r?.error && <p className="text-xs text-rose-300">{r.error}</p>}
                            {r?.cmp && e.baseline && (
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                                    <div>Impressions/day <strong className="text-white">{r.cmp.impressionsPerDay.before.toFixed(1)} to {r.cmp.impressionsPerDay.after.toFixed(1)}</strong> ({pct(r.cmp.impressionsPerDay.change)})</div>
                                    <div>Clicks/day <strong className="text-white">{r.cmp.clicksPerDay.before.toFixed(2)} to {r.cmp.clicksPerDay.after.toFixed(2)}</strong> ({pct(r.cmp.clicksPerDay.change)})</div>
                                    <div>CTR <strong className="text-white">{(r.cmp.ctr.before * 100).toFixed(1)}% to {(r.cmp.ctr.after * 100).toFixed(1)}%</strong> ({pct(r.cmp.ctr.change)})</div>
                                    <div>Position <strong className="text-white">{r.cmp.position.before.toFixed(1)} to {r.cmp.position.after.toFixed(1)}</strong></div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </section>
        </div>
    );
}

export default RewritePublishPage;
