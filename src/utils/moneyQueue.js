// src/utils/moneyQueue.js
// Pure scoring logic for the admin "Money Queue": turns Search Console
// page+query rows into a ranked list of posts to edit first.
//
// No browser or network code lives here, so it is covered by
// scripts/verifyMoneyQueue.js.

// Rough organic CTR by average position (positions 1-10), then a page-2 tail.
const CTR_CURVE = [0, 0.28, 0.15, 0.11, 0.08, 0.06, 0.045, 0.035, 0.03, 0.025, 0.02];

export function expectedCtr(position) {
    if (!Number.isFinite(position) || position < 1) return CTR_CURVE[1];
    const rounded = Math.round(position);
    if (rounded <= 10) return CTR_CURVE[rounded];
    if (rounded <= 20) return 0.01;
    return 0.005;
}

export const OPPORTUNITY = {
    STRIKING: 'striking-distance',
    CTR_GAP: 'ctr-gap',
    CANNIBAL: 'cannibalization',
};

const ACTIONS = {
    [OPPORTUNITY.STRIKING]:
        'Add a section that answers this query directly, put it in an H2, add 2 to 3 internal links to this post, and add your own measured example.',
    [OPPORTUNITY.CTR_GAP]:
        'Rewrite the title and meta description for this query: lead with the outcome or number, keep the title under 60 characters.',
    [OPPORTUNITY.CANNIBAL]:
        'Two posts compete for this query. Pick one winner, merge the other into it and 301 it, or retarget the weaker post to a different query.',
};

export function slugFromUrl(url) {
    try {
        const u = new URL(url);
        const m = u.pathname.match(/^\/articles\/([^/]+)\/?$/);
        return m ? m[1] : null;
    } catch {
        return null;
    }
}

/** Strip #fragment and ?query, force one trailing slash, so one post is one key. */
export function normalizePage(url) {
    try {
        const u = new URL(url);
        const path = u.pathname.replace(/\/+$/, '') + '/';
        return u.origin + path;
    } catch {
        return url;
    }
}

const DEFAULT_BRAND_TERMS = ['dataengineerhub', 'data engineer hub', 'dataengineer hub'];

/**
 * Search Console returns one row per URL variant (#section anchors, trailing slash,
 * old redirected URLs). Fold them into one row per post+query, and drop branded queries.
 * @param {Object} [redirects] map of old path to new path, e.g. src/data/redirects.json
 */
export function cleanRows(rows, { redirects = {}, brandTerms = DEFAULT_BRAND_TERMS } = {}) {
    const merged = new Map();
    for (const r of rows || []) {
        if (!r || !r.page || !r.query) continue;
        const q = r.query.toLowerCase();
        if (brandTerms.some((b) => q.includes(b))) continue;
        let page = normalizePage(r.page);
        try {
            const u = new URL(page);
            const target = redirects[u.pathname.replace(/\/+$/, '')] || redirects[u.pathname];
            if (target) page = u.origin + target.replace(/\/+$/, '') + '/';
        } catch { /* keep page as is */ }
        const key = page + ' ' + r.query;
        const m = merged.get(key);
        if (!m) {
            merged.set(key, { page, query: r.query, impressions: r.impressions, clicks: r.clicks, posWeighted: r.position * r.impressions });
        } else {
            m.impressions += r.impressions;
            m.clicks += r.clicks;
            m.posWeighted += r.position * r.impressions;
        }
    }
    return [...merged.values()].map((m) => ({
        page: m.page,
        query: m.query,
        impressions: m.impressions,
        clicks: m.clicks,
        ctr: m.impressions ? m.clicks / m.impressions : 0,
        position: m.impressions ? m.posWeighted / m.impressions : 0,
    }));
}

/**
 * @param {Array<{page:string, query:string, impressions:number, clicks:number, ctr:number, position:number}>} rows
 * @param {{minImpressions?:number, targetPosition?:number, rpm?:number, articlesOnly?:boolean}} [opts]
 *   rpm = AdSense revenue per 1000 page views in USD, used only for the revenue estimate.
 * @returns {{opportunities:Array, pages:Array, totals:{extraClicks:number, extraRevenue:number, impressions:number}}}
 */
export function buildMoneyQueue(rows, opts = {}) {
    const { minImpressions = 20, targetPosition = 3, rpm = 3, articlesOnly = true, redirects = {}, brandTerms } = opts;
    const usable = cleanRows(rows, { redirects, ...(brandTerms ? { brandTerms } : {}) }).filter(
        (r) =>
            r && r.page && r.query &&
            r.impressions >= minImpressions &&
            (!articlesOnly || slugFromUrl(r.page))
    );

    // Queries answered by more than one page.
    const pagesByQuery = new Map();
    for (const r of usable) {
        if (!pagesByQuery.has(r.query)) pagesByQuery.set(r.query, []);
        pagesByQuery.get(r.query).push(r);
    }

    const opportunities = [];
    for (const r of usable) {
        const competitors = pagesByQuery.get(r.query);
        const targetClicks = r.impressions * expectedCtr(targetPosition);
        const expectedAtPosition = r.impressions * expectedCtr(r.position);
        let type = null;
        let uplift = 0;

        if (competitors.length > 1 && r.position > 3 && r.position <= 30) {
            // Only the weaker URL is flagged; the strongest keeps the query.
            const best = competitors.reduce((a, b) => (b.position < a.position ? b : a));
            if (best.page !== r.page && best.position <= 30) {
                type = OPPORTUNITY.CANNIBAL;
                uplift = Math.max(0, targetClicks - r.clicks) * 0.5;
            }
        }
        if (!type && r.position >= 8 && r.position <= 20) {
            type = OPPORTUNITY.STRIKING;
            uplift = Math.max(0, targetClicks - r.clicks);
        }
        if (!type && r.position < 8 && r.clicks < expectedAtPosition * 0.6) {
            type = OPPORTUNITY.CTR_GAP;
            uplift = Math.max(0, expectedAtPosition - r.clicks);
        }
        if (!type || uplift < 1) continue;

        opportunities.push({
            page: r.page,
            slug: slugFromUrl(r.page),
            query: r.query,
            type,
            position: r.position,
            impressions: r.impressions,
            clicks: r.clicks,
            ctr: r.ctr,
            uplift: Math.round(uplift),
            action: ACTIONS[type],
        });
    }
    opportunities.sort((a, b) => b.uplift - a.uplift);

    const byPage = new Map();
    for (const o of opportunities) {
        if (!byPage.has(o.page)) {
            byPage.set(o.page, { page: o.page, slug: o.slug, uplift: 0, impressions: 0, types: new Set(), queries: [] });
        }
        const p = byPage.get(o.page);
        p.uplift += o.uplift;
        p.impressions += o.impressions;
        p.types.add(o.type);
        p.queries.push(o);
    }
    const pages = [...byPage.values()]
        .map((p) => ({
            ...p,
            types: [...p.types],
            queries: p.queries.slice(0, 5),
            extraRevenue: (p.uplift / 1000) * rpm,
            // First thing to do on this page: the biggest single opportunity.
            topAction: p.queries[0].action,
        }))
        .sort((a, b) => b.uplift - a.uplift);

    const extraClicks = pages.reduce((s, p) => s + p.uplift, 0);
    return {
        opportunities,
        pages,
        totals: {
            extraClicks,
            extraRevenue: (extraClicks / 1000) * rpm,
            impressions: usable.reduce((s, r) => s + r.impressions, 0),
        },
    };
}
