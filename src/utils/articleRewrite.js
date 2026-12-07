// src/utils/articleRewrite.js
// Pure helpers for the admin "Rewrite and publish" tool: build the prompt, clean the
// model output, and check a rewrite before it can be pushed to WordPress.
// No browser or network code, so scripts/verifyArticleRewrite.js covers it.

import { sanitizePatchHtml } from './contentPatches.js';

// Claims of personal experience a model may invent. Same idea as scripts/verifyPseoContent.js.
const FIRST_PERSON = /(?<![A-Za-z])I(?:'ve|'d|'m|'ll)?(?= [a-z])|\b(?:we|We|my|My|our|Our)\b/g;
const PLACEHOLDER = /\[(?:ADD YOUR OWN|TODO|TBD|INSERT|PLACEHOLDER)[^\]]*\]|lorem ipsum/i;

const text = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const count = (html, re) => (String(html || '').match(re) || []).length;
const words = (html) => (text(html).match(/\w+/g) || []).length;

/** Hrefs that point at other posts on this site, as slugs. */
export function internalSlugs(html) {
    const out = new Set();
    for (const m of String(html || '').matchAll(/href=["'][^"']*\/articles\/([a-z0-9-]+)\/?["']/gi)) out.add(m[1].toLowerCase());
    return out;
}

/** Models wrap output in ``` fences and add a preamble; keep only the HTML. */
export function extractHtml(output) {
    let s = String(output || '').trim();
    const fenced = s.match(/```(?:html)?\s*\n([\s\S]*?)\n```/i);
    if (fenced) s = fenced[1].trim();
    const firstTag = s.search(/<(?:p|h[1-6]|ul|ol|div|pre|table|figure|!--)/i);
    if (firstTag > 0) s = s.slice(firstTag);
    return s.trim();
}

/**
 * @param {{title:string, html:string, queries?:string[], goal?:string}} p
 */
export function buildRewritePrompt({ title, html, queries = [], goal = '' }) {
    const q = queries.filter(Boolean).slice(0, 8);
    return [
        'You are editing an existing technical article on a data engineering blog written by one author. Rewrite it to be clearer, better structured and more useful to a reader who searched for the queries below.',
        '',
        `Article title: ${title}`,
        q.length ? `Search queries this article should answer well:\n${q.map((x) => `- ${x}`).join('\n')}` : '',
        goal ? `Editor goal: ${goal}` : '',
        '',
        'Hard rules:',
        '1. Keep every fact, number, code block, image and internal link (/articles/...) that is already in the article. Do not delete code or images.',
        '2. Do NOT invent experience, results, benchmarks, customers, quotes, statistics or dates. Do not write first-person claims (I, we, my, our) that are not already in the original. If you think the article needs the author\'s own evidence, say so in an HTML comment like <!-- NEEDS AUTHOR: what to add --> and nothing else.',
        '3. Do not add placeholders such as [ADD YOUR OWN] or TODO text in the visible article.',
        '4. Put a 2 to 3 sentence direct answer near the top, then a clear H2/H3 structure. Add a short FAQ at the end only if the article has none. Use H2 for sections and H3 for subsections.',
        '5. Plain professional prose. No em-dashes or en-dashes. No filler openers, no hype.',
        '6. Preserve WordPress block comments (<!-- wp:... -->) around blocks if the original has them.',
        '7. Output ONLY the full article body as HTML. No explanation, no markdown fences, no <html> or <body> tags, no title H1.',
        '',
        'Original article HTML:',
        html,
    ].filter((l) => l !== '').join('\n');
}

/**
 * Checks a rewrite against the original.
 * errors block publishing, warnings need a human look.
 */
export function checkRewrite(originalHtml, newHtml) {
    const errors = [];
    const warnings = [];
    const cleanNew = sanitizePatchHtml(newHtml);

    if (!text(cleanNew)) errors.push('The rewrite is empty.');
    if (cleanNew.length < String(newHtml).length - 5) warnings.push('Script, iframe or inline event code was stripped from the rewrite.');
    if (PLACEHOLDER.test(text(cleanNew))) errors.push('Visible placeholder text is in the rewrite (for example [ADD YOUR OWN]). Fill it with your own evidence or remove it.');

    const wOld = words(originalHtml);
    const wNew = words(cleanNew);
    if (wOld && wNew < wOld * 0.6) errors.push(`The rewrite is much shorter (${wNew} words vs ${wOld}). Content was probably dropped.`);
    if (wOld && wNew > wOld * 1.6) warnings.push(`The rewrite is much longer (${wNew} words vs ${wOld}). Check for padding.`);

    const fpOld = count(text(originalHtml), FIRST_PERSON);
    const fpNew = count(text(cleanNew), FIRST_PERSON);
    if (fpNew > fpOld) errors.push(`The rewrite adds ${fpNew - fpOld} first-person claim(s) (I, we, my, our) that were not in the original. Remove invented experience.`);

    const lost = [...internalSlugs(originalHtml)].filter((s) => !internalSlugs(cleanNew).has(s));
    if (lost.length) errors.push(`Internal links lost: ${lost.map((s) => `/articles/${s}/`).join(', ')}.`);

    if (count(cleanNew, /<pre[\s>]/gi) < count(originalHtml, /<pre[\s>]/gi)) errors.push('One or more code blocks were removed.');
    if (count(cleanNew, /<img[\s>]/gi) < count(originalHtml, /<img[\s>]/gi)) errors.push('One or more images were removed.');
    if (!/<h2[\s>]/i.test(cleanNew)) warnings.push('No H2 headings in the rewrite.');
    if (/<h1[\s>]/i.test(cleanNew)) warnings.push('The rewrite contains an H1. The post title is already the H1.');
    if (/[—–]/.test(text(cleanNew))) warnings.push('Em-dashes or en-dashes are present.');
    if (/<!--\s*wp:/.test(originalHtml) && !/<!--\s*wp:/.test(cleanNew)) warnings.push('The original used WordPress blocks and the rewrite does not. The editor will show it as a single Classic/HTML block.');
    const needs = String(cleanNew).match(/<!--\s*NEEDS AUTHOR:[^>]*-->/gi) || [];
    if (needs.length) warnings.push(`${needs.length} "NEEDS AUTHOR" note(s) for you to resolve before publishing.`);

    return {
        ok: errors.length === 0,
        errors,
        warnings,
        stats: {
            wordsBefore: wOld,
            wordsAfter: wNew,
            h2Before: count(originalHtml, /<h2[\s>]/gi),
            h2After: count(cleanNew, /<h2[\s>]/gi),
            linksBefore: internalSlugs(originalHtml).size,
            linksAfter: internalSlugs(cleanNew).size,
        },
        html: cleanNew,
    };
}

/** Per-day comparison of a page before and after a rewrite. Inputs are totals for a window. */
export function compareWindows(before, after) {
    const perDay = (w) => {
        const d = Math.max(1, w.days || 1);
        return { impressions: (w.impressions || 0) / d, clicks: (w.clicks || 0) / d };
    };
    const b = perDay(before);
    const a = perDay(after);
    const ctr = (w) => (w.impressions ? w.clicks / w.impressions : 0);
    const pct = (x, y) => (y ? (x - y) / y : null);
    return {
        impressionsPerDay: { before: b.impressions, after: a.impressions, change: pct(a.impressions, b.impressions) },
        clicksPerDay: { before: b.clicks, after: a.clicks, change: pct(a.clicks, b.clicks) },
        ctr: { before: ctr(before), after: ctr(after), change: pct(ctr(after), ctr(before)) },
        position: { before: before.position || 0, after: after.position || 0, change: (after.position || 0) - (before.position || 0) },
    };
}
