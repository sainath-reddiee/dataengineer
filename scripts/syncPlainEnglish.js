// syncPlainEnglish.js — import the content source into the repo data file.
// Source (first that exists): $TECHNICAL_DICTIONARY_TERMS, ./technical-dictionary-terms.json,
// ../technical-dictionary-terms.json (the dictionary working folder next to the clone).
// Source schema per term: slug,title,shelf,tldr,analogy,howItWorks,deExample,
// confusion,goDeeper (array, or { shelves, terms }). Merges by slug over
// src/data/plainEnglish.json so planned shelf entries survive a partial
// delivery; terms with tldr+analogy become published, the rest stay planned
// (chip-only, no page/sitemap/search entry). Run before build; prebuild
// generators then pick the result up. No source file = no-op, exit 0.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { normaliseTechnicalDictionaryData } from '../src/lib/plainEnglish.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(root, 'src', 'data', 'plainEnglish.json');
const candidates = [
  process.env.TECHNICAL_DICTIONARY_TERMS,
  path.join(root, 'technical-dictionary-terms.json'),
  path.join(root, '..', 'technical-dictionary-terms.json'),
].filter(Boolean);
const source = candidates.find((p) => fs.existsSync(p));
if (!source) {
  console.log(`technical-dictionary sync: no source found (${candidates.join(', ')}) — keeping src/data/plainEnglish.json as-is`);
  process.exit(0);
}

const incoming = normaliseTechnicalDictionaryData(JSON.parse(fs.readFileSync(source, 'utf8')));
const existing = fs.existsSync(target)
  ? normaliseTechnicalDictionaryData(JSON.parse(fs.readFileSync(target, 'utf8')))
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
    // Keep versioned art (batch-0 A-real heroes / diagram-v2) when the
    // content source does not carry it — normaliser defaults would
    // otherwise revert illustration/diagram to the shelf-motif SVGs.
    illustration: t.illustrationSrcSet ? t.illustration : (prior?.illustration || t.illustration),
    illustrationSrcSet: t.illustrationSrcSet || prior?.illustrationSrcSet || null,
    illustrationAlt: t.illustrationAlt || prior?.illustrationAlt || null,
    illustrativeScenario: t.illustrativeScenario || prior?.illustrativeScenario || false,
    diagram: prior?.diagram === null ? null : ((t.diagram && !t.diagram.endsWith('-diagram.svg')) ? t.diagram : (prior?.diagram || t.diagram)),
    diagramCaption: t.diagramCaption || prior?.diagramCaption || null,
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
    slug: 'technical-dictionary',
    name: 'Technical Dictionary',
    tagline: 'Tech words, explained like a friend would.',
    canonicalRule: 'Glossary = definition. Concepts = production decision. Technical Dictionary = analogy first, jargon last.',
  },
  shelves: incoming.shelves,
  terms,
}, null, 2)}\n`);
const live = terms.filter((t) => t.status === 'published').length;
console.log(`technical-dictionary sync: ${source} -> src/data/plainEnglish.json (${terms.length} terms, ${live} published, ${terms.length - live} planned)`);
