// src/pages/admin/MoneyQueuePage.jsx
// One ranked to-do list: which posts to edit first for the most extra clicks.
// Combines striking-distance, CTR-gap and cannibalization signals from
// Search Console page+query data. Scoring lives in src/utils/moneyQueue.js.

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DollarSign, Loader2, AlertTriangle, RefreshCw, Download, ChevronDown, ChevronRight } from 'lucide-react';
import gscService from '@/services/gscService';
import { buildMoneyQueue, OPPORTUNITY } from '@/utils/moneyQueue';
import redirects from '@/data/redirects.json';

const TYPE_LABEL = {
    [OPPORTUNITY.STRIKING]: 'Striking distance',
    [OPPORTUNITY.CTR_GAP]: 'CTR gap',
    [OPPORTUNITY.CANNIBAL]: 'Cannibalization',
};
const TYPE_STYLE = {
    [OPPORTUNITY.STRIKING]: 'bg-amber-900/30 text-amber-300 border-amber-800/40',
    [OPPORTUNITY.CTR_GAP]: 'bg-blue-900/30 text-blue-300 border-blue-800/40',
    [OPPORTUNITY.CANNIBAL]: 'bg-rose-900/30 text-rose-300 border-rose-800/40',
};

function isoDaysAgo(days) {
    return new Date(Date.now() - days * 86400000).toISOString().split('T')[0];
}

function toCsv(opportunities) {
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const head = ['page', 'query', 'type', 'position', 'impressions', 'clicks', 'extra_clicks', 'action'];
    const lines = opportunities.map((o) =>
        [o.page, o.query, o.type, o.position.toFixed(1), o.impressions, o.clicks, o.uplift, o.action].map(esc).join(',')
    );
    return [head.join(','), ...lines].join('\n');
}

export function MoneyQueuePage() {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [rows, setRows] = useState([]);
    const [days, setDays] = useState(90);
    const [rpm, setRpm] = useState(3);
    const [typeFilter, setTypeFilter] = useState('all');
    const [open, setOpen] = useState(null);

    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { loadData(); }, [days]);

    async function loadData() {
        setLoading(true);
        setError('');
        try {
            if (!gscService.isConfigured()) {
                setError('Search Console is not configured. Set VITE_GSC_CLIENT_ID in .env and rebuild.');
                setRows([]);
            } else if (!gscService.isConnected()) {
                setError('Connect Google Search Console to load your queries.');
                setRows([]);
            } else {
                const data = await gscService.queryPageQueryRows({
                    startDate: isoDaysAgo(days + 3),
                    endDate: isoDaysAgo(3),
                    rowLimit: 2000,
                });
                setRows(data);
            }
        } catch (e) {
            setError(e.message || 'Failed to load Search Console data');
        }
        setLoading(false);
    }

    const queue = useMemo(() => buildMoneyQueue(rows, { rpm, redirects }), [rows, rpm]);

    const pages = useMemo(() => {
        if (typeFilter === 'all') return queue.pages;
        return queue.pages.filter((p) => p.types.includes(typeFilter));
    }, [queue, typeFilter]);

    function downloadCsv() {
        const blob = new Blob([toCsv(queue.opportunities)], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `money-queue-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }

    const perMonth = 30 / days;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-white mb-2 flex items-center gap-2">
                        <DollarSign className="w-8 h-8 text-emerald-400" />
                        Money Queue
                    </h1>
                    <p className="text-gray-400 max-w-2xl">
                        The posts to edit first, ranked by extra clicks. Combines striking-distance queries,
                        titles that underperform for their position, and posts competing for the same query.
                    </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <select
                        value={days}
                        onChange={(e) => setDays(Number(e.target.value))}
                        className="bg-slate-800 border border-slate-700 text-white text-sm rounded-lg px-3 py-2"
                        aria-label="Date range"
                    >
                        <option value={28}>Last 28 days</option>
                        <option value={90}>Last 90 days</option>
                    </select>
                    <button onClick={loadData} disabled={loading} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-sm rounded-lg flex items-center gap-2">
                        <RefreshCw className="w-4 h-4" /> Refresh
                    </button>
                    <button onClick={downloadCsv} disabled={!queue.opportunities.length} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white text-sm rounded-lg flex items-center gap-2">
                        <Download className="w-4 h-4" /> CSV
                    </button>
                </div>
            </div>

            {error && (
                <div className="p-4 bg-amber-900/10 border border-amber-800/30 rounded-xl flex items-center justify-between gap-3 text-amber-300 text-sm">
                    <span className="flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {error}</span>
                    {gscService.isConfigured() && !gscService.isConnected() && (
                        <button onClick={() => gscService.startOAuth()} className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs">
                            Connect Search Console
                        </button>
                    )}
                </div>
            )}

            {loading && (
                <div className="flex items-center justify-center h-40">
                    <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
                    <span className="ml-3 text-gray-400">Loading Search Console data...</span>
                </div>
            )}

            {!loading && !error && (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                        <Stat label="Posts to edit" value={queue.pages.length} tone="text-white" />
                        <Stat label={`Extra clicks per ${days} days`} value={`+${queue.totals.extraClicks.toLocaleString()}`} tone="text-emerald-400" />
                        <Stat label="Extra clicks per month" value={`+${Math.round(queue.totals.extraClicks * perMonth).toLocaleString()}`} tone="text-emerald-400" />
                        <div className="p-4 bg-slate-800/40 border border-slate-700 rounded-xl">
                            <div className="text-2xl font-bold text-amber-400">
                                ${(queue.totals.extraRevenue * perMonth).toFixed(2)}
                            </div>
                            <div className="text-xs text-gray-400 flex items-center gap-2 mt-1">
                                Est. AdSense per month at RPM $
                                <input
                                    type="number" min="0" step="0.5" value={rpm}
                                    onChange={(e) => setRpm(Math.max(0, Number(e.target.value) || 0))}
                                    className="w-14 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-white"
                                    aria-label="RPM in USD"
                                />
                            </div>
                        </div>
                    </div>

                    <p className="text-xs text-gray-500">
                        Estimates assume each post reaches position 3 for striking-distance queries and earns the
                        average click-through rate for its current position on CTR-gap queries. They are a ranking
                        aid, not a forecast. RPM is your own number; there is no AdSense data here until the account is approved.
                    </p>

                    <div className="flex items-center gap-2 flex-wrap">
                        {['all', ...Object.values(OPPORTUNITY)].map((t) => (
                            <button
                                key={t}
                                onClick={() => setTypeFilter(t)}
                                className={`px-3 py-1.5 text-xs rounded-full border ${typeFilter === t ? 'bg-white text-slate-900 border-white' : 'bg-slate-800 text-gray-300 border-slate-700 hover:bg-slate-700'}`}
                            >
                                {t === 'all' ? 'All' : TYPE_LABEL[t]}
                            </button>
                        ))}
                    </div>

                    {pages.length === 0 ? (
                        <div className="p-6 bg-slate-800/40 border border-slate-700 rounded-xl text-sm text-gray-400">
                            No opportunities found for this range. This is normal while the site has little search data.
                        </div>
                    ) : (
                        <div className="bg-slate-800/40 border border-slate-700 rounded-xl overflow-hidden">
                            <div className="grid grid-cols-12 gap-2 px-4 py-2 border-b border-slate-700 text-[10px] text-gray-500 uppercase tracking-wider">
                                <div className="col-span-1">#</div>
                                <div className="col-span-6">Post</div>
                                <div className="col-span-3">Signals</div>
                                <div className="col-span-2 text-right">Extra clicks</div>
                            </div>
                            {pages.map((p, i) => (
                                <PageRow key={p.page} index={i + 1} p={p} expanded={open === p.page} onToggle={() => setOpen(open === p.page ? null : p.page)} />
                            ))}
                        </div>
                    )}

                    <div className="text-xs text-gray-500">
                        Next step for any post: <Link to="/admin/article-optimizer" className="text-blue-400 hover:underline">Article Optimizer</Link>,{' '}
                        <Link to="/admin/ctr-fixer" className="text-blue-400 hover:underline">CTR Fixer</Link>,{' '}
                        <Link to="/admin/cannibalization" className="text-blue-400 hover:underline">Cannibalization</Link>.
                    </div>
                </>
            )}
        </div>
    );
}

function Stat({ label, value, tone }) {
    return (
        <div className="p-4 bg-slate-800/40 border border-slate-700 rounded-xl">
            <div className={`text-2xl font-bold ${tone}`}>{value}</div>
            <div className="text-xs text-gray-400 mt-1">{label}</div>
        </div>
    );
}

function PageRow({ index, p, expanded, onToggle }) {
    return (
        <div className="border-b border-slate-700/50 last:border-0">
            <button onClick={onToggle} className="w-full grid grid-cols-12 gap-2 px-4 py-3 items-center hover:bg-slate-800/60 text-left">
                <div className="col-span-1 text-xs text-gray-500 flex items-center gap-1">
                    {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}{index}
                </div>
                <div className="col-span-6 text-sm text-gray-200 truncate">{p.slug}</div>
                <div className="col-span-3 flex gap-1 flex-wrap">
                    {p.types.map((t) => (
                        <span key={t} className={`px-2 py-0.5 text-[10px] rounded-full border ${TYPE_STYLE[t]}`}>{TYPE_LABEL[t]}</span>
                    ))}
                </div>
                <div className="col-span-2 text-right text-sm text-emerald-400 font-mono">+{p.uplift.toLocaleString()}</div>
            </button>
            {expanded && (
                <div className="px-6 pb-4 bg-slate-900/40 space-y-3">
                    <div className="pt-3 text-sm text-gray-300">
                        <span className="text-gray-500">Do first: </span>{p.topAction}
                    </div>
                    <div className="space-y-1">
                        {p.queries.map((q) => (
                            <div key={q.query} className="grid grid-cols-12 gap-2 text-xs text-gray-400">
                                <div className="col-span-6 text-gray-200 truncate">{q.query}</div>
                                <div className="col-span-2">#{q.position.toFixed(1)}</div>
                                <div className="col-span-2">{q.impressions.toLocaleString()} impr.</div>
                                <div className="col-span-2 text-right text-emerald-400">+{q.uplift}</div>
                            </div>
                        ))}
                    </div>
                    <div className="flex gap-4">
                        <Link to={`/admin/link-manager?slug=${encodeURIComponent(p.slug)}&q=${encodeURIComponent(p.queries[0].query)}`} className="text-xs text-teal-300 hover:underline">Add internal links</Link>
                        <Link to={`/admin/content-patches?slug=${encodeURIComponent(p.slug)}&q=${encodeURIComponent(p.queries[0].query)}`} className="text-xs text-violet-300 hover:underline">Edit post body</Link>
                        <Link to={`/admin/rewrite?slug=${encodeURIComponent(p.slug)}&q=${encodeURIComponent(p.queries[0].query)}`} className="text-xs text-fuchsia-300 hover:underline">Rewrite with AI</Link>
                        <a href={p.page} target="_blank" rel="noreferrer" className="text-xs text-blue-400 hover:underline">Open post</a>
                    </div>
                </div>
            )}
        </div>
    );
}

export default MoneyQueuePage;
