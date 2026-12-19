#!/usr/bin/env node
// Verify the tool <-> article deep-link registry against the real
// catalogs: every tool slug is routed, every article slug/title exists
// in articles.json, every example survives sanitisation unchanged,
// ?in= round-trips, and invalid params degrade to "no-op" instead of
// throwing. Also emits the full deep-link list as JSON on stdout with
// --list (used by the crawl test).
//
//   node scripts/verifyToolDeepLinks.js [--list]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// The registry imports via the @ alias; load the pure lib directly and
// evaluate the registry with the alias rewritten to a relative path.
const deepLink = await import(path.join(root, 'src/lib/tools/deepLink.js'));
const registry = await import(path.join(root, 'src/data/toolArticleLinks.js'));
const { TOOL_ARTICLE_LINKS, toolsForArticle, articlesForTool } = registry;
const { buildToolDeepLink, parseDeepLink, sanitizeToolState, encodeToolInput, decodeToolInput } = deepLink;

const articles = JSON.parse(readFileSync(path.join(root, 'src/data/pseo/articles.json'), 'utf8'));
const articleBySlug = new Map(articles.map((a) => [a.slug, a]));
const appSrc = readFileSync(path.join(root, 'src/App.jsx'), 'utf8');
const routedTools = new Set([...appSrc.matchAll(/path="tools\/([^"]+)"/g)].map((m) => m[1]));

const errors = [];
const links = [];
let articleLinks = 0;
let examples = 0;

for (const slug of routedTools) {
  if (!TOOL_ARTICLE_LINKS[slug]) errors.push(`routed tool missing from registry: ${slug}`);
}
for (const [slug, entry] of Object.entries(TOOL_ARTICLE_LINKS)) {
  if (!routedTools.has(slug)) errors.push(`registry tool not routed: ${slug}`);
  if (!entry.articles.length) errors.push(`${slug}: no articles`);
  if (!entry.examples.length) errors.push(`${slug}: no examples`);
  const seenArticles = new Set();
  for (const a of entry.articles) {
    articleLinks += 1;
    if (seenArticles.has(a.slug)) errors.push(`${slug}: duplicate article ${a.slug}`);
    seenArticles.add(a.slug);
    const real = articleBySlug.get(a.slug);
    if (!real) errors.push(`${slug}: article not in catalog: ${a.slug}`);
    else if (real.title !== a.title) errors.push(`${slug}: title drift for ${a.slug}`);
    links.push({ kind: 'tool->article', from: `/tools/${slug}`, href: `/articles/${a.slug}` });
  }
  const seenExamples = new Set();
  for (const ex of entry.examples) {
    examples += 1;
    if (seenExamples.has(ex.id)) errors.push(`${slug}: duplicate example ${ex.id}`);
    seenExamples.add(ex.id);
    // Curated state must survive its own sanitiser byte-for-byte.
    const clean = sanitizeToolState(ex.state, Object.keys(ex.state), ex.state);
    if (JSON.stringify(clean) !== JSON.stringify(ex.state)) {
      errors.push(`${slug}/${ex.id}: example state altered by sanitiser`);
    }
    // ?in= round-trip of the same state.
    const roundTripped = decodeToolInput(encodeToolInput(ex.state));
    if (JSON.stringify(roundTripped) !== JSON.stringify(ex.state)) {
      errors.push(`${slug}/${ex.id}: ?in= round-trip mismatch`);
    }
    links.push({ kind: 'example', from: `/tools/${slug}`, href: buildToolDeepLink(slug, { exampleId: ex.id }) });
  }
  // Article -> tool reverse links resolve back to this tool.
  for (const a of entry.articles) {
    const back = toolsForArticle(a.slug);
    if (!back.some((t) => t.toolSlug === slug)) errors.push(`${a.slug}: reverse link missing ${slug}`);
  }
  if (!articlesForTool(slug).length) errors.push(`${slug}: articlesForTool empty`);
}

// Invalid params must degrade, never throw.
const invalidCases = [
  '?ex=../../etc/passwd', '?ex=', '?ex=UPPER CASE', '?in=!!!not-base64!!!',
  '?in=' + 'A'.repeat(9000), '?in=' + encodeToolInput([1, 2, 3]),
  '?in=' + encodeToolInput({ input: '<script>alert(1)</script>', evil: 'x' }),
  '?from=https://evil.example/phish', '?from=' + 'a'.repeat(500),
];
for (const qs of invalidCases) {
  try {
    const parsed = parseDeepLink(new URLSearchParams(qs));
    if (parsed.from && parsed.from.includes('/')) errors.push(`from not sanitised: ${qs}`);
    const clean = sanitizeToolState(parsed.input || {}, ['input'], { input: '' });
    if (clean.evil !== undefined) errors.push(`undeclared key survived: ${qs}`);
  } catch (err) {
    errors.push(`parseDeepLink threw on ${qs}: ${err.message}`);
  }
}
// Hostile value types for declared keys.
const hostile = sanitizeToolState(
  { n: 'not-a-number', s: { nested: true }, b: 'yes', ok: 'fine' },
  ['n', 's', 'b', 'ok'],
  { n: 0, s: '', b: false, ok: '' },
);
if (JSON.stringify(hostile) !== JSON.stringify({ ok: 'fine' })) {
  errors.push(`hostile state not filtered: ${JSON.stringify(hostile)}`);
}

const coveredArticles = new Set(
  Object.values(TOOL_ARTICLE_LINKS).flatMap((e) => e.articles.map((a) => a.slug)),
);
const articleToolLinks = [...coveredArticles].reduce((n, s) => n + toolsForArticle(s).length, 0);

if (process.argv.includes('--list')) {
  const all = [...links];
  for (const s of coveredArticles) {
    for (const t of toolsForArticle(s)) {
      all.push({ kind: 'article->tool', from: `/articles/${s}`, href: t.href });
    }
  }
  console.log(JSON.stringify(all, null, 2));
} else {
  console.log(
    `tools=${Object.keys(TOOL_ARTICLE_LINKS).length}/${routedTools.size} ` +
    `tool->article=${articleLinks} examples=${examples} ` +
    `articles-covered=${coveredArticles.size}/${articles.length} ` +
    `article->tool=${articleToolLinks} invalid-cases=${invalidCases.length + 1}`,
  );
}
if (errors.length) {
  console.error(`FAIL (${errors.length}):\n` + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}
if (!process.argv.includes('--list')) console.log('verifyToolDeepLinks: OK');
