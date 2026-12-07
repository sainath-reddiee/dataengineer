// src/utils/rewriteLog.js
// Browser-local record of every rewrite pushed to WordPress, with the Search Console
// numbers at push time, so the before/after CTR and impressions can be compared later.
// Stored in localStorage (this browser only). Export it from the page to keep a copy.

const KEY = 'deh-rewrite-log';
const MAX_ENTRIES = 200;

const store = () => (typeof localStorage === 'undefined' ? null : localStorage);

export function readLog(storage = store()) {
    try {
        const raw = storage?.getItem(KEY);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

/**
 * @param {{slug:string, postId:number, pushedAt?:string, baseline:object, queries?:string[], note?:string}} entry
 * baseline = { days, impressions, clicks, position } for the window before the push.
 */
export function addLogEntry(entry, storage = store()) {
    const list = readLog(storage);
    const row = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, pushedAt: new Date().toISOString(), queries: [], note: '', ...entry };
    const next = [row, ...list].slice(0, MAX_ENTRIES);
    try { storage?.setItem(KEY, JSON.stringify(next)); } catch { /* quota or private mode */ }
    return next;
}

/** Remove by id (older entries without an id fall back to pushedAt). */
export function removeLogEntry(id, storage = store()) {
    const next = readLog(storage).filter((e) => (e.id ?? e.pushedAt) !== id);
    try { storage?.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
    return next;
}

/** Whole days between the push and now. */
export function daysSince(iso, now = Date.now()) {
    return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 86400000));
}
