// syncPlainEnglish.js — import the content source into the repo data file.
// Source (first that exists): $PLAIN_ENGLISH_TERMS, ./plain-english-terms.json,
// ../plain-english-terms.json (the dictionary working folder next to the clone).
// Source schema per term: slug,title,shelf,tldr,analogy,howItWorks,deExample,
// confusion,goDeeper (array, or { shelves, terms }). Merges by slug over
// src/data/plainEnglish.json so planned shelf entries survive a partial
// delivery; terms with tldr+analogy become published, the rest stay planned
// (chip-only, no page/sitemap/search entry). Run before build; prebuild
// generators then pick the result up. No source file = no-op, exit 0.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { normalisePlainEnglishData } from '../src/lib/plainEnglish.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(root, 'src', 'data', 'plainEnglish.json');
const candidates = [
  process.env.PLAIN_ENGLISH_TERMS,
  path.join(root, 'plain-english-terms.json'),
  path.join(root, '..', 'plain-english-terms.json'),
].filter(Boolean);
const source = candidates.find((p) => fs.existsSync(p));
if (!source) {
  console.log(`plain-english sync: no source found (${candidates.join(', ')}) — keeping src/data/plainEnglish.json as-is`);
  process.exit(0);
}

const incoming = normalisePlainEnglishData(JSON.parse(fs.readFileSync(source, 'utf8')));
const existing = fs.existsSync(target)
  ? normalisePlainEnglishData(JSON.parse(fs.readFileSync(target, 'utf8')))
  : { shelves: incoming.shelves, terms: [] };

const bySlug = new Map(existing.terms.map((t) => [t.slug, t]));
for (const t of incoming.terms) {
  const prior = bySlug.get(t.slug);
  bySlug.set(t.slug, {
    ...prior, ...t,
    // Keep hand-wired extras the content source may not carry.
    related: t.related.length ? t.related : (prior?.related || []),
    // goDeeper is source-authoritative: an empty set is deliberate
    // (false-friend terms like compaction must not regain a stale link).
    goDeeper: t.goDeeper,
    aliases: t.aliases.length ? t.aliases : (prior?.aliases || []),
    status: t.live ? 'published' : 'planned',
  });
}
// Shelf order first, then title — stable prev/next + hub order.
const shelfOrder = new Map(incoming.shelves.map((s, i) => [s.id, i]));
const terms = [...bySlug.values()]
  .map((t) => { const copy = { ...t }; delete copy.live; return copy; })
  .sort((a, b) => (shelfOrder.get(a.shelf) ?? 99) - (shelfOrder.get(b.shelf) ?? 99)
    || a.title.localeCompare(b.title));

fs.writeFileSync(target, `${JSON.stringify({
  section: {
    slug: 'plain-english',
    name: 'Plain English',
    tagline: 'Tech words, explained like a friend would.',
    canonicalRule: 'Glossary = definition. Concepts = production decision. Plain English = analogy first, jargon last.',
  },
  shelves: incoming.shelves,
  terms,
}, null, 2)}\n`);
const live = terms.filter((t) => t.status === 'published').length;
console.log(`plain-english sync: ${source} -> src/data/plainEnglish.json (${terms.length} terms, ${live} published, ${terms.length - live} planned)`);
