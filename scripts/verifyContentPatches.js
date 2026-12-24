#!/usr/bin/env node
// Checks for src/utils/contentPatches.js and the shipped src/data/contentPatches.json.
//   node scripts/verifyContentPatches.js
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {
    applyContentPatches, applyPatch, reportPatches, sanitizePatchHtml,
    upsertPatchInJson, removePatchFromJson, OPS, findLinkAnchor, phrasesFromTitle, linksToArticle,
} from '../src/utils/contentPatches.js';

const HTML = '<p>Intro.</p><h2 id="a">What is dbt state?</h2><p>A</p><h3>Detail</h3><p>D</p><h2>Next steps</h2><p>N</p>';
const store = (patches) => ({ post: { patches } });

// afterHeading / beforeHeading / endOfSection / prepend / append
let out = applyContentPatches(HTML, 'post', store([{ id: 'p1', op: 'afterHeading', heading: 'what is dbt state', html: '<p>NEW</p>' }]));
assert.ok(out.indexOf('NEW') > out.indexOf('What is dbt state?') && out.indexOf('NEW') < out.indexOf('<p>A</p>'));

out = applyContentPatches(HTML, 'post', store([{ id: 'p2', op: 'endOfSection', heading: 'What is dbt state', html: '<p>END</p>' }]));
assert.ok(out.indexOf('END') > out.indexOf('<p>D</p>') && out.indexOf('END') < out.indexOf('Next steps'), 'section end includes h3 children');

out = applyContentPatches(HTML, 'post', store([{ id: 'p3', op: 'beforeHeading', heading: 'Next steps', html: '<p>B4</p>' }]));
assert.ok(out.indexOf('B4') < out.indexOf('Next steps') && out.indexOf('B4') > out.indexOf('<p>D</p>'));

out = applyContentPatches(HTML, 'post', store([{ id: 'p4', op: 'prepend', html: '<p>TOP</p>' }, { id: 'p5', op: 'append', html: '<p>BOTTOM</p>' }]));
assert.ok(out.indexOf('TOP') < out.indexOf('Intro') && out.endsWith('</div>'));

// replace is first-occurrence plain text
out = applyContentPatches('<p>old old</p>', 'post', store([{ id: 'r1', op: 'replace', find: 'old', replace: 'new' }]));
assert.equal(out, '<p>new old</p>');

// replaceAll / removeSection / replaceSection (SEO refresh tranche 1)
out = applyContentPatches('<p>old old</p>', 'post', store([{ id: 'ra1', op: 'replaceAll', find: 'old', replace: 'new' }]));
assert.equal(out, '<p>new new</p>');
out = applyContentPatches(HTML, 'post', store([{ id: 'rs1', op: 'removeSection', heading: 'What is dbt state?' }]));
assert.ok(!out.includes('What is dbt state?') && !out.includes('<p>D</p>') && out.includes('Next steps'), 'removeSection drops heading, body and h3 children');
assert.equal(applyContentPatches(out, 'post', store([{ id: 'rs1', op: 'removeSection', heading: 'What is dbt state?' }])), out, 'removeSection idempotent');
out = applyContentPatches(HTML, 'post', store([{ id: 'rp1', op: 'replaceSection', heading: 'What is dbt state?', html: '<h2>Fresh</h2><p>F</p>' }]));
assert.ok(out.includes('<h2>Fresh</h2>') && !out.includes('<p>A</p>') && out.includes('Next steps'), 'replaceSection swaps whole section');
assert.equal(applyContentPatches(out, 'post', store([{ id: 'rp1', op: 'replaceSection', heading: 'What is dbt state?', html: '<h2>Fresh</h2><p>F</p>' }])), out, 'replaceSection idempotent via marker');

// idempotent: applying twice equals applying once
const patches = store([
    { id: 'i1', op: 'afterHeading', heading: 'Detail', html: '<p>X</p>' },
    { id: 'i2', op: 'replace', find: 'Intro.', replace: 'Intro, rewritten.' },
]);
const once = applyContentPatches(HTML, 'post', patches);
assert.equal(applyContentPatches(once, 'post', patches), once);

// problems are reported, not thrown
const rep = reportPatches(HTML, 'post', store([
    { id: 'm1', op: 'afterHeading', heading: 'Missing heading', html: '<p>x</p>' },
    { id: 'm2', op: 'replace', find: 'nope', replace: 'x' },
    { id: 'm3', op: 'bogus' },
]));
assert.deepEqual(rep.map((r) => r.applied), [false, false, false]);
assert.equal(applyContentPatches(HTML, 'other', patches), HTML);

// sanitizer
const dirty = '<p onclick="x()">ok</p><script>alert(1)</script><a href="javascript:alert(1)">l</a><iframe src="x"></iframe><img src=x onerror=alert(1)>';
const clean = sanitizePatchHtml(dirty);
assert.ok(!/script|onclick|onerror|javascript:|iframe/i.test(clean), clean);
assert.ok(clean.includes('ok'));

assert.equal(sanitizePatchHtml('<p>a</p><style>body{display:none}</style><form action="x"><input></form><p>b</p>'), '<p>a</p><p>b</p>');

// ---- link operation ----
const link = (find, to = 'target-post') => ({ id: 'l-' + find.length, op: 'link', find, to });
const L = (html, p) => applyContentPatches(html, 'post', store([p]));

let lk = L('<p>We use dbt state to skip work.</p>', link('dbt state'));
assert.equal(lk, '<p>We use <a href="/articles/target-post/" data-deh-patch="l-9">dbt state</a> to skip work.</p>');

// keeps the page's own capitalisation
lk = L('<p>DBT State is useful.</p>', link('dbt state'));
assert.ok(lk.includes('>DBT State</a>'));

// never inside headings, code, or an existing link
for (const blocked of [
    '<h2>dbt state</h2>',
    '<pre><code>dbt state</code></pre>',
    '<p><code>dbt state</code></p>',
    '<p><a href="/x/">dbt state</a></p>',
]) {
    assert.equal(L(blocked, link('dbt state')), blocked, blocked);
}

// skips blocked text and links the first real prose mention
lk = L('<h2>dbt state</h2><p>about dbt state here</p>', link('dbt state'));
assert.ok(lk.includes('<h2>dbt state</h2>') && lk.includes('about <a href'));

// whole words only
assert.equal(L('<p>redbt stately</p>', link('dbt state')), '<p>redbt stately</p>');

// one link per target, and a post that already links there is left alone
const has = '<p>see <a href="/articles/target-post/">it</a> and dbt state</p>';
assert.equal(L(has, link('dbt state')), has);
assert.ok(linksToArticle('<a href="https://dataengineerhub.blog/articles/target-post">x</a>', 'target-post'));
assert.ok(!linksToArticle('<a href="/articles/target-post-2/">x</a>', 'target-post'));

// idempotent
const p1 = link('dbt state');
const first = L('<p>dbt state</p>', p1);
assert.equal(L(first, p1), first);

// reports a missing anchor
assert.equal(reportPatches('<p>nothing</p>', 'post', store([link('dbt state')]))[0].applied, false);

// finder + title phrases
const hit = findLinkAnchor('<h2>dbt state</h2><p>We tried dbt state selectors today.</p>', ['dbt state', 'state selectors'], 'target-post');
assert.equal(hit.phrase, 'state selectors'.length > 'dbt state'.length ? 'state selectors' : 'dbt state');
assert.ok(hit.before.endsWith('tried dbt state ') || hit.before.endsWith('dbt '));
assert.equal(findLinkAnchor('<p>dbt state</p>', ['dbt state'], 'target-post').matched, 'dbt state');
assert.equal(findLinkAnchor('<p><a href="/articles/target-post/">x</a> dbt state</p>', ['dbt state'], 'target-post'), null);
const ph = phrasesFromTitle('Airflow vs Prefect: 2026 Comparison Guide');
assert.ok(ph.includes('Airflow vs Prefect'));
assert.ok(ph.every((x) => !/^(vs|guide)|( vs| guide| comparison)$/i.test(x) || /comparison$/i.test(x)));
assert.ok(ph.every((x) => x.split(' ').length >= 2));
assert.ok(phrasesFromTitle('Snowflake Cortex Sense: The Context Runtime').includes('Snowflake Cortex Sense'));

// JSON helpers
let json = upsertPatchInJson('{}', 'post', { id: 'a', op: 'append', html: '<p>1</p>' });
json = upsertPatchInJson(json, 'post', { id: 'a', op: 'append', html: '<p>2</p>' });
assert.equal(JSON.parse(json).post.patches.length, 1);
assert.equal(JSON.parse(json).post.patches[0].html, '<p>2</p>');
assert.deepEqual(JSON.parse(removePatchFromJson(json, 'post', 'a')), {});
assert.equal(applyPatch('<p/>', { id: 'z', op: 'nope' }).applied, false);

// The shipped store must be valid.
const shipped = JSON.parse(fs.readFileSync(new URL('../src/data/contentPatches.json', import.meta.url), 'utf8'));
for (const [slug, entry] of Object.entries(shipped)) {
    assert.ok(Array.isArray(entry.patches), slug + ' needs patches[]');
    const ids = new Set();
    for (const p of entry.patches) {
        assert.ok(p.id && !ids.has(p.id), slug + ': patch id missing or duplicated');
        ids.add(p.id);
        assert.ok(OPS.includes(p.op), slug + ': unknown op ' + p.op);
    }
}

console.log('✅ content patch checks passed (' + Object.keys(shipped).length + ' patched posts shipped)');
