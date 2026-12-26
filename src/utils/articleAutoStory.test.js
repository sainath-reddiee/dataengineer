// Run: node --test src/utils/articleAutoStory.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAutoStory,
  applyAutoStoryBootState,
  extractAutoStory,
  numericTokens,
  renderAutoStoryShellHtml,
  sanitizeStageHtml,
  stripAutoStory,
} from './articleAutoStory.js';
import { countArtifacts } from './articleStory.js';

const ARTICLE = `
<p>Intro before the chapters, long enough to be a real opening paragraph here.</p>
<h2 id="first">First chapter heading</h2>
<p>The pipeline moves rows every night and the team checks the result each morning.</p>
<figure class="article-code" data-lang="SQL" data-lines="4">
<figcaption class="article-code-bar"><span class="article-code-lang">SQL</span>
<span class="article-code-actions"><button type="button">Copy</button></span></figcaption>
<pre id="code-1"><code>SELECT a
FROM t
WHERE x = 1
GROUP BY a</code></pre></figure>
<h2>Second chapter with a table</h2>
<p>Some explanation text that is long enough to be a real paragraph for this chapter.</p>
<figure class="wp-block-table"><table><thead><tr><th>Key</th><th>Value</th></tr></thead>
<tbody><tr><td><a href="/alpha">alpha</a></td><td>10</td></tr>
<tr><td>beta</td><td>20</td></tr><tr><td>gamma</td><td>30</td></tr></tbody></table></figure>
<h2>Third chapter is plain prose</h2>
<p>This chapter explains the trade-off in plain words only. A second sentence follows.</p>
<p>More prose without any artifact at all in this particular chapter of the article.</p>
<h2>Fourth chapter with a list</h2>
<ul><li>First item with enough text</li><li>Second item with enough text</li>
<li>Third item with text</li><li>Fourth item with text</li></ul>
<h2>Fifth chapter by the numbers</h2>
<p>The run processed 1,200 rows in 45 seconds and cost $18 across 3 warehouses in total.</p>
<h2>Frequently Asked Questions</h2>
<table><tr><td>q</td><td>a</td></tr><tr><td>q2</td><td>a2</td></tr></table>`;

test('stage kinds are picked verbatim per chapter', () => {
  const { story } = applyAutoStory(ARTICLE);
  assert.equal(story.total, 5);
  assert.deepEqual(story.chapters.map((c) => c.stage.kind),
    ['code', 'table', 'beat', 'list', 'numbers']);
  // Fallback beat: heading + one complete verbatim sentence.
  assert.equal(story.chapters[2].stage.sentence,
    'This chapter explains the trade-off in plain words only.');
  // Numbers stage keeps the complete sentence and its verbatim tokens.
  assert.match(story.chapters[4].stage.sentence, /1,200 rows/);
  assert.ok(story.chapters[4].stage.numbers.includes('1,200 rows'));
});

test('shell is Read + Diagram + host only: no Story/aside/tools', () => {
  const { shellHtml, html } = applyAutoStory(ARTICLE);
  assert.match(shellHtml, /data-auto-mode-bar/);
  assert.match(shellHtml, /data-auto-mode="read" aria-pressed="true" class="is-on"/);
  assert.match(shellHtml, /data-living-diagram-toggle aria-pressed="false"/);
  assert.match(shellHtml, /<section class="living-diagram-host" data-living-diagram-host hidden/);
  assert.doesNotMatch(shellHtml, /data-auto-mode="story"|✦ Story|<aside|data-auto-story[ >]/);
  assert.doesNotMatch(shellHtml, /data-auto-story-(tick|goto|prev|next|replay|run|zoom|copy|share|exit|hide|collapse)/);
  assert.doesNotMatch(shellHtml, /auto-story-(stage|layer|artifact|tools|ticks)/);
  assert.doesNotMatch(shellHtml, /id="code-1"/);
  // Tagging: headings + artifact chapters only (beat chapter untagged).
  assert.equal((html.match(/data-auto-story-heading=/g) || []).length, 5);
  assert.deepEqual([...html.matchAll(/data-auto-story-stage="(\d)"/g)].map((m) => m[1]),
    ['1', '2', '4', '5']);
  assert.match(html, /data-auto-story-kind="numbers"/);
});

test('idempotent: re-applying to tagged HTML never doubles tags or shell', () => {
  const once = applyAutoStory(ARTICLE);
  const twice = applyAutoStory(once.shellHtml + once.html);
  assert.equal(twice.story.total, 5);
  assert.deepEqual(twice.story.chapters.map((c) => c.stage.kind),
    once.story.chapters.map((c) => c.stage.kind));
  assert.equal((twice.html.match(/data-auto-story-stage=/g) || []).length, 4);
  assert.doesNotMatch(twice.html, /<aside[^>]*data-auto-story/);
});

test('registry mini/flagship yields, announcements and short articles degrade', () => {
  assert.equal(extractAutoStory(ARTICLE, { registeredStory: true }), null);
  assert.equal(extractAutoStory(ARTICLE, { scrollyMeta: { slug: 'x' } }), null);
  assert.equal(extractAutoStory(`${ARTICLE}<section data-scrolly-story="x"></section>`), null);
  assert.equal(extractAutoStory(ARTICLE, { announcement: true }), null);
  assert.equal(extractAutoStory('<h2>Only one</h2><p>Text.</p>'), null);
  assert.equal(extractAutoStory(''), null);
  assert.equal(extractAutoStory(null), null);
  assert.equal(renderAutoStoryShellHtml(null), '');
});

test('kill switch strips shell and tags, returns plain article', () => {
  const once = applyAutoStory(ARTICLE);
  const off = applyAutoStory(once.shellHtml + once.html, { enabled: false });
  assert.equal(off.story, null);
  assert.equal(off.shellHtml, '');
  assert.doesNotMatch(off.html, /data-auto-story/);
  assert.equal(stripAutoStory(once.html).includes('data-auto-story'), false);
});

test('end-matter tail artifacts are not the last chapter stage', () => {
  const { story } = applyAutoStory(ARTICLE);
  const last = story.chapters.at(-1);
  assert.equal(last.heading, 'Fifth chapter by the numbers');
  assert.equal(last.stage.kind, 'numbers'); // not the FAQ table
});

test('sanitizeStageHtml unwraps links and drops interactive/unsafe bits', () => {
  const out = sanitizeStageHtml(
    '<div id="x" style="width:9px" onclick="go()"><a href="/y">keep me</a>'
    + '<button>Copy</button><script>alert(1)</script>'
    + '<img src="/i.png" loading="lazy" data-story="fade" alt="diagram"></div>',
  );
  assert.match(out, /keep me/);
  assert.doesNotMatch(out, /<a |<button|<script|id=|style=|onclick|loading=|data-story/);
  assert.match(out, /alt="diagram"/);
});

test('numericTokens ignores bare years, keeps metric tokens', () => {
  assert.deepEqual(numericTokens('In 2026 the run took 45 seconds at 98% success.'),
    ['45 seconds', '98%']);
});

test('countArtifacts: code/table figures are not figures', () => {
  const html = '<figure class="article-code"><pre><code>x</code></pre></figure>'
    + '<figure class="wp-block-table"><table><tr><td>1</td></tr></table></figure>'
    + '<figure class="wp-block-image"><img src="/a.png"></figure>'
    + '<img src="/standalone.png">';
  assert.deepEqual(countArtifacts(html), { code: 1, tables: 1, figures: 2 });
  assert.deepEqual(countArtifacts('<p>plain</p>'), { code: 0, tables: 0, figures: 0 });
});

test('boot state flips Diagram on / Read off (exactly one pressed), legacy Story ignored/stripped, idempotent', () => {
  const { shellHtml } = applyAutoStory(ARTICLE);
  const boot = applyAutoStoryBootState(shellHtml, { story: true, diagram: true });
  // Exactly one pressed: Diagram on => Read off; no Story chrome.
  assert.match(boot, /data-auto-mode="read" aria-pressed="false"(?! class="is-on")/);
  assert.doesNotMatch(boot, /data-auto-mode="story"|<aside/);
  assert.match(boot, /data-living-diagram-toggle aria-pressed="true" class="is-on"/);
  assert.match(boot, /<section class="living-diagram-host is-open" data-living-diagram-host aria-label/);
  assert.equal(applyAutoStoryBootState(boot, { story: true, diagram: true }), boot);
  assert.equal(applyAutoStoryBootState(shellHtml), shellHtml);
  // Diagram off normalises a booted shell back to hidden host.
  assert.equal(applyAutoStoryBootState(boot), shellHtml);
  // A legacy baked shell (Story button + companion aside + Story
  // hint) degrades to Read/Diagram, diagram request preserved.
  const legacy = '<div class="auto-mode-bar" data-auto-mode-bar>'
    + '<button type="button" data-auto-mode="read" aria-pressed="false">▤ Read</button>'
    + '<button type="button" data-auto-mode="story" aria-pressed="true" class="is-on">✦ Story</button>'
    + '<button type="button" data-living-diagram-toggle aria-pressed="false">◈ Diagram</button>'
    + '<span class="auto-mode-hint">Inline stages · Story pins a morphing stage</span></div>'
    + '<section class="living-diagram-host" data-living-diagram-host hidden></section>'
    + '<aside class="auto-story is-story-open" data-auto-story><p>companion</p></aside>';
  const degraded = applyAutoStoryBootState(legacy, { story: true, diagram: true });
  assert.doesNotMatch(degraded, /data-auto-mode="story"|<aside|Story pins/);
  assert.match(degraded, /data-auto-mode="read" aria-pressed="false"(?! class="is-on")/);
  assert.match(degraded, /data-living-diagram-toggle aria-pressed="true" class="is-on"/);
  assert.match(degraded, /living-diagram-host is-open/);
  // Parser boot script never survives a re-extract (idempotent SSG).
  const withScript = `${shellHtml}<script data-deh-boot-shell>flip()</script>`;
  assert.doesNotMatch(stripAutoStory(withScript), /data-deh-boot-shell/);
});
