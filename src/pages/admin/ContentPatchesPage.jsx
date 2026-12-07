// src/pages/admin/ContentPatchesPage.jsx
// Fix a post's body without opening WordPress: add an answer section after a
// heading, replace a sentence, add an intro. Patches are saved to
// src/data/contentPatches.json through the GitHub API and published by the next
// deploy. See src/utils/contentPatches.js for how they are applied.

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { FileEdit, Loader2, AlertTriangle, Trash2, Save, CheckCircle2 } from 'lucide-react';
import wordpressApi from '@/services/wordpressApi';
import { commitTextFile, hasGithubWriteToken } from '@/services/githubContentsService';
import patchStore from '@/data/contentPatches.json';
import {
    OPS, applyPatch, makePatchId, sanitizePatchHtml, upsertPatchInJson, removePatchFromJson,
} from '@/utils/contentPatches';

const PATCH_FILE = 'src/data/contentPatches.json';
const OP_HELP = {
    afterHeading: 'Right under a heading. Good for a direct answer to a search query.',
    endOfSection: 'At the end of a section, before the next heading. Good for an example or measurement.',
    beforeHeading: 'Just above a heading.',
    prepend: 'At the very top of the post, such as a short intro.',
    append: 'At the very bottom of the post.',
    replace: 'Swap the first occurrence of some text for new text.',
};
const NEEDS_HEADING = ['afterHeading', 'beforeHeading', 'endOfSection'];

function headingsOf(html) {
    if (!html || typeof DOMParser === 'undefined') return [];
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return [...doc.querySelectorAll('h2, h3')].map((h) => ({ level: h.tagName, text: h.textContent.trim() })).filter((h) => h.text);
}

function wordCount(html) {
    return sanitizePatchHtml(html).replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
}

export function ContentPatchesPage() {
    const [params] = useSearchParams();
    const [slug, setSlug] = useState(params.get('slug') || '');
    const [posts, setPosts] = useState([]);
    const [post, setPost] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [saved, setSaved] = useState('');
    const [saving, setSaving] = useState(false);
    const [store, setStore] = useState(patchStore);

    const [op, setOp] = useState('afterHeading');
    const [heading, setHeading] = useState('');
    const [html, setHtml] = useState('');
    const [find, setFind] = useState('');
    const [replaceWith, setReplaceWith] = useState('');
    const [editingId, setEditingId] = useState('');

    useEffect(() => {
        let alive = true;
        wordpressApi.getAllPosts(1, 100).then((d) => { if (alive) setPosts(d.posts || []); }).catch(() => {});
        return () => { alive = false; };
    }, []);

    useEffect(() => {
        if (!slug) { setPost(null); return undefined; }
        let alive = true;
        setLoading(true);
        setError('');
        wordpressApi.getPostBySlug(slug)
            .then((p) => { if (alive) setPost(p); })
            .catch((e) => { if (alive) { setPost(null); setError(e.message || 'Could not load the post'); } })
            .finally(() => { if (alive) setLoading(false); });
        return () => { alive = false; };
    }, [slug]);

    const headings = useMemo(() => headingsOf(post?.content), [post]);
    const existing = useMemo(() => store[slug]?.patches || [], [store, slug]);
    const draft = useMemo(() => {
        const base = { id: editingId || 'preview', op };
        if (op === 'replace') return { ...base, find, replace: replaceWith };
        return { ...base, heading, html };
    }, [op, heading, html, find, replaceWith, editingId]);

    const preview = useMemo(() => {
        if (!post?.content) return null;
        let out = post.content;
        for (const p of existing) if (p.id !== editingId) out = applyPatch(out, p).html;
        return applyPatch(out, draft);
    }, [post, existing, draft, editingId]);

    const ready = op === 'replace' ? Boolean(find) : Boolean(html.trim()) && (!NEEDS_HEADING.includes(op) || Boolean(heading));

    function resetForm() {
        setEditingId(''); setHtml(''); setFind(''); setReplaceWith(''); setSaved('');
    }

    function editPatch(p) {
        setEditingId(p.id); setOp(p.op); setHeading(p.heading || ''); setHtml(p.html || '');
        setFind(p.find || ''); setReplaceWith(p.replace || ''); setSaved('');
    }

    async function save() {
        setError(''); setSaved('');
        if (!hasGithubWriteToken()) {
            setError('GitHub token missing. Open Sponsor Manager and use Setup PAT Token (the same session token is reused here).');
            return;
        }
        setSaving(true);
        try {
            const patch = { ...draft, id: editingId || makePatchId(op) };
            if (op === 'replace') { delete patch.heading; delete patch.html; } else { patch.html = sanitizePatchHtml(html); delete patch.find; delete patch.replace; }
            if (!NEEDS_HEADING.includes(op)) delete patch.heading;
            let nextText = '';
            const result = await commitTextFile({
                path: PATCH_FILE,
                message: `Content patch for ${slug}: ${op}`,
                transform: (text) => { nextText = upsertPatchInJson(text, slug, patch); return nextText; },
            });
            setStore(JSON.parse(nextText));
            setSaved(`Saved${result.htmlUrl ? '. Commit: ' + result.htmlUrl : ''}. It goes live after the next deploy finishes.`);
            resetForm();
        } catch (e) {
            setError(e.message || 'Save failed');
        }
        setSaving(false);
    }

    async function remove(id) {
        if (!window.confirm('Remove this patch? The post goes back to its WordPress text after the next deploy.')) return;
        setError(''); setSaved('');
        try {
            let nextText = '';
            await commitTextFile({
                path: PATCH_FILE,
                message: `Remove content patch ${id} from ${slug}`,
                transform: (text) => { nextText = removePatchFromJson(text, slug, id); return nextText; },
            });
            setStore(JSON.parse(nextText));
            setSaved('Removed. It goes live after the next deploy finishes.');
        } catch (e) {
            setError(e.message || 'Remove failed');
        }
    }

    const words = op === 'replace' ? wordCount(replaceWith) : wordCount(html);
    const hasNumber = /[0-9]/.test(op === 'replace' ? replaceWith : html);

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl md:text-3xl font-bold text-white mb-2 flex items-center gap-2">
                    <FileEdit className="w-8 h-8 text-violet-400" /> Content Patches
                </h1>
                <p className="text-gray-400 max-w-3xl">
                    Fix a post's body without opening WordPress. Patches are saved to the repo and appear on the public
                    page after the next deploy. WordPress keeps its original text, so check a patch still fits if you
                    later edit the same passage there.
                </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
                <select value={slug} onChange={(e) => { setSlug(e.target.value); resetForm(); }} className="bg-slate-800 border border-slate-700 text-white text-sm rounded-lg px-3 py-2 max-w-full w-96" aria-label="Post">
                    <option value="">Choose a post</option>
                    {slug && !posts.some((p) => p.slug === slug) && <option value={slug}>{slug}</option>}
                    {posts.map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}
                </select>
                <span className="text-xs text-gray-500">
                    Not sure where to start? <Link to="/admin/money-queue" className="text-blue-400 hover:underline">Money Queue</Link> ranks posts by extra clicks.
                </span>
            </div>

            {params.get('q') && (
                <div className="p-3 bg-sky-900/20 border border-sky-800/30 rounded-lg text-sm text-sky-200">
                    Query to answer: <strong>{params.get('q')}</strong>. Write one short section that answers it directly, from something you ran or measured.
                </div>
            )}

            {error && <div className="p-4 bg-rose-900/20 border border-rose-800/30 rounded-xl text-rose-300 text-sm flex gap-2"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />{error}</div>}
            {saved && <div className="p-4 bg-emerald-900/20 border border-emerald-800/30 rounded-xl text-emerald-300 text-sm flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />{saved}</div>}
            {loading && <div className="flex items-center gap-2 text-gray-400"><Loader2 className="w-5 h-5 animate-spin" /> Loading post...</div>}

            {post && !loading && (
                <div className="grid lg:grid-cols-2 gap-6">
                    <section className="space-y-4">
                        <div className="bg-slate-800/40 border border-slate-700 rounded-xl p-4 space-y-3">
                            <h2 className="text-white font-semibold">{editingId ? 'Edit patch' : 'New patch'}</h2>
                            <label className="block text-xs text-gray-400">Where
                                <select value={op} onChange={(e) => setOp(e.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-3 py-2">
                                    {OPS.map((o) => <option key={o} value={o}>{o}</option>)}
                                </select>
                            </label>
                            <p className="text-xs text-gray-500">{OP_HELP[op]}</p>

                            {NEEDS_HEADING.includes(op) && (
                                <label className="block text-xs text-gray-400">Heading
                                    <select value={heading} onChange={(e) => setHeading(e.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-3 py-2">
                                        <option value="">Choose a heading</option>
                                        {headings.map((h, i) => <option key={i} value={h.text}>{h.level} {h.text}</option>)}
                                    </select>
                                </label>
                            )}

                            {op === 'replace' ? (
                                <>
                                    <label className="block text-xs text-gray-400">Text to find (exactly as it appears)
                                        <textarea value={find} onChange={(e) => setFind(e.target.value)} rows={2} className="mt-1 w-full bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-3 py-2" />
                                    </label>
                                    <label className="block text-xs text-gray-400">Replace with (HTML allowed)
                                        <textarea value={replaceWith} onChange={(e) => setReplaceWith(e.target.value)} rows={3} className="mt-1 w-full bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-3 py-2" />
                                    </label>
                                </>
                            ) : (
                                <label className="block text-xs text-gray-400">Content (HTML: p, h3, ul, a, code, pre, img)
                                    <textarea value={html} onChange={(e) => setHtml(e.target.value)} rows={9} placeholder="<p>Write what you ran or measured...</p>" className="mt-1 w-full font-mono bg-slate-900 border border-slate-700 text-white text-xs rounded-lg px-3 py-2" />
                                </label>
                            )}

                            <div className="text-xs text-gray-500 flex flex-wrap gap-x-4">
                                <span>{words} words</span>
                                <span className={hasNumber ? 'text-emerald-400' : 'text-amber-400'}>{hasNumber ? 'Has a number' : 'No number yet: add something you measured'}</span>
                                <span>Scripts, iframes and event handlers are stripped on save</span>
                            </div>

                            {preview && !preview.applied && ready && (
                                <div className="text-xs text-amber-300">This patch would not apply: {preview.reason}</div>
                            )}

                            <div className="flex gap-2">
                                <button onClick={save} disabled={!ready || saving || (preview && !preview.applied)} className="px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white text-sm rounded-lg flex items-center gap-2">
                                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save to repo
                                </button>
                                {editingId && <button onClick={resetForm} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-sm rounded-lg">Cancel edit</button>}
                            </div>
                            {!hasGithubWriteToken() && <p className="text-xs text-amber-300">No GitHub token in this session yet. Set it in Sponsor Manager (Setup PAT Token); it needs Contents read and write on this repository only.</p>}
                        </div>

                        <div className="bg-slate-800/40 border border-slate-700 rounded-xl p-4">
                            <h2 className="text-white font-semibold mb-2">Saved patches for this post ({existing.length})</h2>
                            {existing.length === 0 && <p className="text-sm text-gray-500">None yet.</p>}
                            <ul className="space-y-2">
                                {existing.map((p) => (
                                    <li key={p.id} className="flex items-start justify-between gap-3 text-sm">
                                        <button onClick={() => editPatch(p)} className="text-left text-gray-200 hover:text-white">
                                            <span className="text-violet-300">{p.op}</span>{p.heading ? ` · ${p.heading}` : ''}{p.find ? ` · "${p.find.slice(0, 40)}"` : ''}
                                        </button>
                                        <button onClick={() => remove(p.id)} className="p-1.5 rounded border bg-slate-800 border-slate-700 text-gray-400 hover:bg-rose-900/40" aria-label="Remove patch"><Trash2 className="w-3 h-3" /></button>
                                    </li>
                                ))}
                            </ul>
                            <p className="text-xs text-gray-500 mt-2">Patches only change the public site after a deploy. The build log lists any patch it had to skip.</p>
                        </div>
                    </section>

                    <section className="bg-slate-800/40 border border-slate-700 rounded-xl p-4 min-h-[20rem]">
                        <h2 className="text-white font-semibold mb-2">Preview of the post with this patch</h2>
                        <div className="max-h-[70vh] overflow-y-auto rounded-lg bg-white text-slate-900 p-4 text-sm leading-relaxed [&_h2]:text-lg [&_h2]:font-bold [&_h2]:mt-4 [&_h3]:font-semibold [&_h3]:mt-3 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_pre]:bg-slate-100 [&_pre]:p-2 [&_pre]:overflow-x-auto [&_div[data-deh-patch]]:bg-violet-100 [&_div[data-deh-patch]]:border-l-4 [&_div[data-deh-patch]]:border-violet-500 [&_div[data-deh-patch]]:pl-3">
                            <PreviewHtml html={preview?.html || post.content} />
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}

// The post HTML comes from your own WordPress; DOMPurify keeps the admin preview safe anyway.
function PreviewHtml({ html }) {
    const [safe, setSafe] = useState('');
    useEffect(() => {
        let alive = true;
        import('dompurify').then(({ default: purify }) => { if (alive) setSafe(purify.sanitize(html || '')); });
        return () => { alive = false; };
    }, [html]);
    return <div dangerouslySetInnerHTML={{ __html: safe }} />;
}

export default ContentPatchesPage;
