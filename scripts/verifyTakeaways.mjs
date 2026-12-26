/**
 * Unit + seed verification for the TL;DR extractor upgrade.
 * Run: node scripts/verifyTakeaways.mjs
 *
 * Covers the inline wall form (<p><strong>TL;DR:</strong> …</p> and
 * <p class="tldr">…</p>) with its 5-bullet / 90-word display cap, the
 * label-only and heading guest-list paths, announcement safety, and
 * no-double-extraction. Seed section runs against src/data/wp-seed when
 * present and is skipped (loudly) when it is not.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  analyzeKeyTakeaways,
  stripKeyTakeawaysSection,
  extractKeyTakeaways,
  isElevatedTakeawaysSource,
  capTakeawaysItems,
  splitTakeawaySentences,
  countTakeawayWords,
  TAKEAWAYS_MAX_ITEMS,
  TAKEAWAYS_MAX_WORDS,
} from '../src/utils/articleTakeaways.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let checks = 0;
function assert(condition, message) {
  checks += 1;
  if (!condition) {
    console.error(`❌ ${message}`);
    process.exit(1);
  }
}
const words = (s) => countTakeawayWords(s);
const sentence = (n, word) => `${Array.from({ length: n }, () => word).join(' ')}.`;

/* ---------------- inline wall: basic forms ---------------- */

const wall = `
<p>Intro stays.</p>
<p><strong>TL;DR:</strong> Warehouses bill while they run, not while they store. Suspend idle warehouses after sixty seconds of inactivity. Track credit burn per workload every single week. Right-size before you add more clusters to the account.</p>
<h2>Sizing</h2><p>Body section remains here.</p>`;
const wallA = analyzeKeyTakeaways(wall);
assert(wallA.source === 'paragraph' && wallA.variant === 'inline', `inline wall source/variant, got ${wallA.source}/${wallA.variant}`);
assert(isElevatedTakeawaysSource(wallA.source), 'inline wall must elevate via existing source check');
assert(wallA.label === 'TL;DR', 'inline wall label');
assert(wallA.items.length >= 3 && wallA.items.length <= TAKEAWAYS_MAX_ITEMS, `inline bullets 3-5, got ${wallA.items.length}`);
assert(wallA.wordCount <= TAKEAWAYS_MAX_WORDS, 'inline word cap');
assert(!wallA.html.includes('Warehouses bill while they run'), 'extracted wall removed from body');
assert(wallA.html.includes('Intro stays') && wallA.html.includes('Body section remains'), 'surrounding body kept');
assert(wallA.truncated === false && wallA.overflowText === '', 'short wall not truncated');
assert(wallA.totalWordCount === wallA.wordCount + wallA.omittedWordCount, 'metadata counts reconcile');

for (const [name, html] of [
  ['strong, colon outside', '<p><strong>TL;DR</strong>: Alpha beta gamma delta epsilon zeta. Eta theta iota kappa lambda mu.</p><p>Body.</p>'],
  ['plain label', '<p>TL;DR: Alpha beta gamma delta epsilon zeta. Eta theta iota kappa lambda mu.</p><p>Body.</p>'],
  ['plain TLDR no punctuation', '<p>TLDR Alpha beta gamma delta epsilon zeta eta. Theta iota kappa lambda mu nu.</p><p>Body.</p>'],
  ['whole wall bold', '<p><strong>TL;DR: Alpha beta gamma delta epsilon zeta. Eta theta iota kappa lambda mu.</strong></p><p>Body.</p>'],
  ['class tldr, no label', '<p class="tldr">Alpha beta gamma delta epsilon zeta. Eta theta iota kappa lambda mu.</p><p>Body.</p>'],
  ['class tldr with label', '<p class="wp-block-paragraph tldr"><strong>TL;DR:</strong> Alpha beta gamma delta epsilon zeta. Eta theta iota kappa lambda mu.</p><p>Body.</p>'],
  ['summary inline', '<p><strong>Summary:</strong> Alpha beta gamma delta epsilon zeta. Eta theta iota kappa lambda mu.</p><p>Body.</p>'],
]) {
  const a = analyzeKeyTakeaways(html);
  assert(a.variant === 'inline' && a.items.length >= 1, `${name} recognised as inline, got ${a.variant}`);
  assert(!a.html.includes('Alpha beta gamma'), `${name} removed from body`);
  assert(a.html.includes('Body.'), `${name} keeps following body`);
}

// A normal paragraph that merely starts with the word Summary is not a marker.
const falsePositive = '<p>Summary statistics show the median warehouse idles most of the day.</p>';
const fpA = analyzeKeyTakeaways(falsePositive);
assert(fpA.variant !== 'inline' && fpA.html === falsePositive, 'Summary statistics paragraph must not be captured');

// Throwaway inline label stays in prose.
const throwaway = '<p><strong>TL;DR:</strong> Yes.</p><p>Real body follows here.</p>';
assert(analyzeKeyTakeaways(throwaway).variant !== 'inline', 'one-word TL;DR must not elevate');

/* ---------------- cap, truncation, overflow ---------------- */

const longWall = `<p><strong>TL;DR:</strong> ${sentence(30, 'alpha')} ${sentence(30, 'bravo')} ${sentence(30, 'charlie')} ${sentence(30, 'delta')} ${sentence(30, 'echo')}</p><p>Body after wall.</p>`;
const longA = analyzeKeyTakeaways(longWall);
assert(longA.items.length <= 5 && longA.wordCount <= 90, `long wall capped, got ${longA.items.length} items/${longA.wordCount}w`);
assert(longA.wordCount === 90, `sentence-boundary prefix fills cap exactly here, got ${longA.wordCount}`);
assert(longA.truncated && longA.overflowText.includes('delta') && longA.overflowText.includes('echo'), 'overflow carries truncated sentences verbatim');
assert(!longA.html.includes('alpha') && !longA.html.includes('delta'), 'whole extracted paragraph removed from body exactly once');
assert(longA.html.includes('Body after wall'), 'body after long wall kept');
assert(longA.totalWordCount === 150 && longA.omittedWordCount === 60, 'long wall metadata counts');

const preserved = analyzeKeyTakeaways(longWall, { preserveOverflow: true });
assert(preserved.html.includes('class="takeaways-overflow"') && preserved.html.includes('delta'), 'preserveOverflow keeps remainder in body');
assert(!preserved.html.includes('alpha'), 'preserveOverflow still removes displayed part');
assert(analyzeKeyTakeaways(preserved.html).variant !== 'inline', 'preserved overflow is not re-extracted');

// One sentence over the cap: clause split, never a mid-word cut.
const oneSentence = `<p class="tldr">${sentence(1, 'Start')} ${Array.from({ length: 40 }, () => 'alpha').join(' ')}; ${Array.from({ length: 40 }, () => 'bravo').join(' ')}; ${Array.from({ length: 40 }, () => 'charlie').join(' ')}.</p><p>Body.</p>`;
const oneA = analyzeKeyTakeaways(oneSentence);
assert(oneA.items.length >= 2 && oneA.items.length <= 5 && oneA.wordCount <= 90, 'single long sentence clause-packed within cap');
assert(oneA.truncated && oneA.overflowText.length > 0, 'single long sentence overflow reported');
assert(oneA.items.every((item) => !/\w…$/.test(item) || item.endsWith('…')), 'no mid-word truncation marker misuse');

// Many short sentences: merged into <=5 bullets, nothing truncated.
const shortSentences = Array.from({ length: 7 }, (_, i) => `Point ${i} matters for production pipelines today.`).join(' ');
const shortA = analyzeKeyTakeaways(`<p><strong>TL;DR:</strong> ${shortSentences}</p>`);
assert(shortA.items.length <= 5 && !shortA.truncated, 'short sentences merged, not truncated');
assert(words(shortA.items) === words(shortSentences), 'merged bullets keep every word');

// One semicolon sentence under the cap splits to a scannable 3 bullets,
// word-for-word verbatim (capitalisation aside).
const semi = 'Land data safely in Bronze; model it at a declared grain in Silver; gate quality before anything reaches Gold.';
const semiA = analyzeKeyTakeaways(`<p><strong>TL;DR:</strong> ${semi}</p>`);
assert(semiA.items.length === 3, `semicolon wall becomes 3 bullets, got ${semiA.items.length}`);
assert(
  semiA.items.join(' ').toLowerCase().replace(/[;.]/g, '') === semi.toLowerCase().replace(/[;.]/g, ''),
  'clause bullets are verbatim',
);

// Arrow and <br> separated walls.
const arrowA = analyzeKeyTakeaways('<p><strong>TL;DR</strong> → First point stands on its own here. → Second point also stands alone. → Third point closes the summary.</p>');
assert(arrowA.variant === 'inline' && arrowA.items.length === 3 && arrowA.items.every((i) => !i.includes('→')), 'arrow wall splits without typed markers');
const brA = analyzeKeyTakeaways('<p class="tldr">First line of the summary here.<br>Second line of the summary here.<br>Third line of the summary here.</p>');
assert(brA.variant === 'inline' && brA.items.length === 3, '<br> wall splits into lines');

// Sentence splitter guards.
const guarded = splitTakeawaySentences('Use e.g. dbt tests vs. manual checks. Cost fell 40.8% to $706.50 a month. U.S. teams saw it first.');
assert(guarded.length === 3, `abbreviation/decimal sentence split, got ${guarded.length}: ${guarded.join(' | ')}`);

/* ---------------- label-only / heading / comment (guest paths) ---------------- */

const guestList = `
<p><strong>TL;DR</strong></p>
<ul><li>→ Clones share micro-partitions with the source table.</li><li>→ Dropping the source keeps storage billed.</li></ul>
<hr class="wp-block-separator"/>
<p>${'Body prose about cloning behaviour in production. '.repeat(10)}</p>`;
const guestA = analyzeKeyTakeaways(guestList);
assert(guestA.source === 'paragraph' && guestA.variant === 'label' && guestA.items.length === 2, 'label-only guest list still elevated');
assert(guestA.items.every((i) => !i.startsWith('→')), 'guest list typed markers stripped');
assert(guestA.html.includes('Body prose about cloning'), 'guest body after <hr> kept');

const headingList = '<h2>⚡ TL;DR (Too Long; Didn\'t Read)</h2><ul><li>Cut warehouse size first.</li><li>Suspend idle warehouses fast.</li><li>Track credit burn weekly.</li></ul><h2>How</h2><p>Body.</p>';
const headingA = analyzeKeyTakeaways(headingList);
assert(headingA.source === 'heading' && headingA.variant === 'heading' && headingA.items.length === 3, 'heading list still elevated');
assert(!headingA.html.includes('Cut warehouse size') && headingA.html.includes('Body.'), 'heading section stripped, body kept');

const commentA = analyzeKeyTakeaways('<!-- key-takeaways --><ul><li>First authored takeaway here.</li><li>Second authored takeaway here.</li></ul><!-- /key-takeaways --><p>Body.</p>');
assert(commentA.source === 'comment' && commentA.items.length === 2 && commentA.html.includes('Body.'), 'comment block still elevated');

// Inline wall inside a heading section contributes sentences, not silence.
const headingInline = '<h2>Key Takeaways</h2><p><strong>TL;DR:</strong> Alpha beta gamma delta epsilon zeta eta theta. Iota kappa lambda mu nu xi omicron pi.</p><h2>Next</h2><p>Body.</p>';
const headingInlineA = analyzeKeyTakeaways(headingInline);
assert(headingInlineA.variant === 'heading' && headingInlineA.items.length >= 1, 'heading section with inline wall yields items');
assert(!headingInlineA.html.includes('Alpha beta gamma'), 'inline wall inside heading section removed with section');

/* ---------------- precedence, double extraction, announcements ---------------- */

// Earliest explicit marker wins: inline at top beats a later Summary section,
// which stays in the body as its own section instead of duplicating the box.
const both = `<p><strong>TL;DR:</strong> Alpha beta gamma delta epsilon zeta. Eta theta iota kappa lambda mu.</p><p>Intro.</p><h2>Summary</h2><ul><li>Later summary point one.</li><li>Later summary point two.</li></ul>`;
const bothA = analyzeKeyTakeaways(both);
assert(bothA.variant === 'inline', 'earliest marker wins');
assert(bothA.html.includes('Later summary point one'), 'later Summary section remains in body, not double-boxed');

// Re-analysing the stripped body never reproduces the same box.
const again = analyzeKeyTakeaways(wallA.html);
assert(again.items.join(' ') !== wallA.items.join(' '), 'no double extraction of the same wall');
assert(stripKeyTakeawaysSection(wallA.html) === wallA.html, 'second strip is a no-op');
assert(stripKeyTakeawaysSection(wall) === wallA.html, 'strip and analyze agree on the body');

// A rendered box fed back in is never re-extracted from its own kicker/list.
const rendered = '<aside class="key-takeaways article-tldr u2-pullquote" aria-label="TL;DR"><p class="article-tldr-kicker">TL;DR</p><ul><li>Boxed point one here.</li><li>Boxed point two here.</li></ul></aside><p>Body prose.</p>';
const renderedA = analyzeKeyTakeaways(rendered);
assert(!isElevatedTakeawaysSource(renderedA.source) && renderedA.html === rendered, 'rendered takeaways box is not re-extracted');

// Quoted / listed TL;DRs are content, not the article summary.
for (const [name, html] of [
  ['blockquote', '<blockquote><p><strong>TL;DR:</strong> Alpha beta gamma delta epsilon zeta eta.</p></blockquote>'],
  ['list item', '<ul><li><p><strong>TL;DR:</strong> Alpha beta gamma delta epsilon zeta eta.</p></li></ul>'],
]) {
  assert(analyzeKeyTakeaways(html).variant !== 'inline', `${name} TL;DR not extracted`);
}

// Announcements: caller-flagged, nothing extracted or stripped.
const announcement = analyzeKeyTakeaways(wall, { isAnnouncement: true });
assert(announcement.source === 'none' && announcement.variant === 'announcement' && announcement.items.length === 0, 'announcement yields no box');
assert(announcement.html === wall && stripKeyTakeawaysSection(wall, { isAnnouncement: true }) === wall, 'announcement body untouched');
assert(extractKeyTakeaways(wall, { isAnnouncement: true }).length === 0, 'extract helper honours announcement flag');

// Empty / invalid input and synthetic fallback keep their old shape.
for (const bad of ['', null, undefined]) {
  const a = analyzeKeyTakeaways(bad);
  assert(a.source === 'none' && a.items.length === 0 && a.truncated === false, 'empty input shape');
}
const synthetic = analyzeKeyTakeaways('<h2>Costs</h2><p>First sentence about cost controls that is long enough to keep.</p>');
assert(synthetic.source === 'synthetic' && synthetic.html.includes('Costs'), 'synthetic path unchanged, body not stripped');

// capTakeawaysItems: opt-in magazine cap for authored lists.
const capped = capTakeawaysItems(Array.from({ length: 8 }, (_, i) => sentence(20, `word${i}`)));
assert(capped.items.length <= 5 && capped.wordCount <= 90 && capped.truncated && capped.omittedItems.length > 0, 'capTakeawaysItems caps authored list with overflow');

// Component hooks the CSS/SSG agents rely on.
const component = fs.readFileSync(path.join(root, 'src/components/KeyTakeaways.jsx'), 'utf8');
for (const hook of ['article-tldr u2-pullquote', 'u2-takeaways-grid', 'article-tldr--magazine', 'data-truncated', 'article-tldr-more']) {
  assert(component.includes(hook), `KeyTakeaways keeps hook: ${hook}`);
}

console.log(`✅ synthetic takeaways checks passed (${checks} assertions)`);

/* ---------------- seed corpus ---------------- */

const seedDir = path.join(root, 'src/data/wp-seed');
const seedFiles = fs.existsSync(seedDir)
  ? fs.readdirSync(seedDir).filter((f) => /^posts-\d+\.json$/.test(f)).sort()
  : [];
if (!seedFiles.length) {
  console.log('⚠️  wp-seed not present — seed checks skipped');
} else {
  const posts = seedFiles.flatMap((f) => JSON.parse(fs.readFileSync(path.join(seedDir, f), 'utf8')).posts || []);
  const byVariant = {};
  let inlineTruncated = 0;
  let inlineOverflowWords = 0;
  for (const post of posts) {
    const a = analyzeKeyTakeaways(post.content?.rendered || '');
    byVariant[a.variant] = (byVariant[a.variant] || 0) + 1;
    assert(a.totalWordCount === a.wordCount + a.omittedWordCount, `seed ${post.slug}: metadata reconciles`);
    assert(a.truncated === Boolean(a.overflowText), `seed ${post.slug}: truncated iff overflow`);
    if (a.variant === 'inline') {
      assert(a.items.length >= 1 && a.items.length <= TAKEAWAYS_MAX_ITEMS, `seed ${post.slug}: inline bullets <=5, got ${a.items.length}`);
      assert(a.wordCount <= TAKEAWAYS_MAX_WORDS, `seed ${post.slug}: inline words <=90, got ${a.wordCount}`);
      assert(!/<p[^>]*>\s*<strong[^>]*>\s*TL;?DR/i.test(a.html), `seed ${post.slug}: inline label paragraph removed`);
      if (a.truncated) { inlineTruncated += 1; inlineOverflowWords += a.omittedWordCount; }
    }
  }
  assert(posts.length >= 300, `seed corpus size, got ${posts.length}`);
  assert(byVariant.inline >= 180, `seed inline walls elevated, got ${byVariant.inline}`);
  assert(byVariant.label >= 10, `seed label-only lists still elevated, got ${byVariant.label}`);
  assert(byVariant.heading >= 40, `seed heading sections still elevated, got ${byVariant.heading}`);
  console.log(`✅ seed: ${posts.length} posts, variants ${JSON.stringify(byVariant)}`);
  console.log(`   inline truncated ${inlineTruncated}/${byVariant.inline} (overflow ${inlineOverflowWords} words in metadata, avg ${Math.round(inlineOverflowWords / Math.max(inlineTruncated, 1))}w/article)`);
}
console.log('✅ TL;DR extractor verification complete');
