// scripts/verifyArticleRewrite.js
// Tests for the rewrite guard rails and the rewrite log. Run: node scripts/verifyArticleRewrite.js

import assert from 'assert';
import { buildRewritePrompt, checkRewrite, extractHtml, compareWindows, internalSlugs } from '../src/utils/articleRewrite.js';
import { addLogEntry, readLog, removeLogEntry, daysSince } from '../src/utils/rewriteLog.js';

const para = (n) => `<p>${'Pipelines move data from sources to a warehouse on a schedule. '.repeat(n)}</p>`;
const original = `<!-- wp:paragraph -->${para(12)}<!-- /wp:paragraph --><h2>Setup</h2>${para(8)}<pre><code>select 1</code></pre><img src="a.png" alt="a"><p>See <a href="https://dataengineerhub.blog/articles/airflow-vs-prefect/">the comparison</a>.</p>`;

// extractHtml
assert.strictEqual(extractHtml('Here you go:\n```html\n<p>Hi</p>\n```\nDone'), '<p>Hi</p>');
assert.strictEqual(extractHtml('Sure. <h2>A</h2><p>b</p>'), '<h2>A</h2><p>b</p>');

// a faithful rewrite passes
const good = `<!-- wp:paragraph -->${para(12)}<!-- /wp:paragraph --><h2>Setup steps</h2>${para(9)}<pre><code>select 1</code></pre><img src="a.png" alt="a"><p>See <a href="/articles/airflow-vs-prefect/">the comparison</a>.</p>`;
const r1 = checkRewrite(original, good);
assert.ok(r1.ok, r1.errors.join('; '));

// each guard fires
const must = (label, html, re) => {
    const r = checkRewrite(original, html);
    assert.ok(!r.ok, `${label} should block`);
    assert.ok(r.errors.some((e) => re.test(e)), `${label}: got ${r.errors}`);
};
must('placeholder', good + '<p>[ADD YOUR OWN: screenshot]</p>', /placeholder/i);
must('shorter', '<h2>x</h2><p>short</p><pre>select 1</pre><img src="a.png"><a href="/articles/airflow-vs-prefect/">c</a>', /shorter/);
must('first person', good + '<p>I ran this in production and we saw our costs fall.</p>', /first-person/);
must('lost link', good.replace(/<a [^>]*>the comparison<\/a>/, 'the comparison'), /Internal links lost/);
must('lost code', good.replace(/<pre>[\s\S]*<\/pre>/, ''), /code block/);
must('lost image', good.replace(/<img[^>]*>/, ''), /image/);
must('empty', '', /empty/);

// warnings do not block
const w = checkRewrite(original, good + '<p>Fast — and simple.</p><h1>Title</h1>');
assert.ok(w.ok && w.warnings.length >= 2, w.warnings.join('; '));

// scripts are stripped from the cleaned html
const s = checkRewrite(original, good + '<script>alert(1)</script><p onclick="x()">hi</p>');
assert.ok(!/<script|onclick/i.test(s.html), 'script and handlers removed');

// original first-person text is allowed to stay
const fpOriginal = original + '<p>I tested this on a small cluster.</p>';
assert.ok(checkRewrite(fpOriginal, good + '<p>I tested this on a small cluster.</p>').ok);

// prompt carries the rules, queries and the article
const p = buildRewritePrompt({ title: 'T', html: '<p>body</p>', queries: ['prefect vs airflow'], goal: 'win the query' });
assert.ok(/Do NOT invent experience/.test(p) && /prefect vs airflow/.test(p) && /<p>body<\/p>/.test(p) && /win the query/.test(p));
assert.ok(!/[—–]/.test(p.replace(/<p>body<\/p>/, '')), 'prompt itself has no dashes');
assert.deepStrictEqual([...internalSlugs(original)], ['airflow-vs-prefect']);

// before/after comparison
const c = compareWindows({ days: 28, impressions: 2800, clicks: 28, position: 7 }, { days: 14, impressions: 2100, clicks: 42, position: 5 });
assert.strictEqual(Math.round(c.impressionsPerDay.before), 100);
assert.strictEqual(Math.round(c.impressionsPerDay.after), 150);
assert.ok(c.ctr.after > c.ctr.before && c.position.change === -2);
assert.strictEqual(compareWindows({ days: 1 }, { days: 1 }).ctr.change, null);

// log round trip with a fake storage
const mem = new Map();
const storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) };
addLogEntry({ slug: 'a', postId: 1, baseline: { days: 28 } }, storage);
addLogEntry({ slug: 'b', postId: 2, baseline: { days: 28 } }, storage);
assert.deepStrictEqual(readLog(storage).map((e) => e.slug), ['b', 'a']);
removeLogEntry(readLog(storage)[0].id, storage);
assert.deepStrictEqual(readLog(storage).map((e) => e.slug), ['a']);
// two entries in the same millisecond must stay separate
const ids = new Set(readLog(storage).map((e) => e.id));
addLogEntry({ slug: 'c', baseline: null }, storage); addLogEntry({ slug: 'd', baseline: null }, storage);
assert.strictEqual(new Set(readLog(storage).map((e) => e.id)).size, ids.size + 2);
assert.deepStrictEqual(readLog({ getItem: () => 'not json' }), []);
assert.strictEqual(daysSince('2026-12-01T00:00:00Z', Date.parse('2026-12-08T12:00:00Z')), 7);

console.log('article rewrite checks passed');
