// src/pages/UuidUlidGeneratorPage.jsx (Batch T4 · L5)
import { useMemo, useState } from 'react';
import { KeyRound } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, btnCls } from '@/components/tools/ToolWidgets';
import { decodeUlid, encodeUlid, parseUuid, sqlEquivalents, uuidV4FromBytes, uuidV7FromBytes } from '@/lib/tools/uuidUlid';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'UUID v4, UUID v7 or ULID for warehouse keys?', a: 'For new sortable keys, UUID v7 or ULID: both embed a millisecond timestamp, so inserts append at the end of indexes and cluster keys instead of scattering like random v4. ULIDs are shorter and URL-safe (26 Crockford characters); v7 fits existing UUID columns and tooling. v4 remains fine where sortability does not matter.' },
  { q: 'Are these generated securely?', a: 'Randomness comes from crypto.getRandomValues, the browser CSPRNG — the same source as password generators. Encoding (version/variant bits, Crockford base32) is pure code with unit tests, and nothing is sent to a server.' },
  { q: 'Why do sortable IDs help warehouse performance?', a: 'Time-ordered keys correlate with ingestion order, so B-tree indexes, clustering keys and partition pruning see append-mostly writes and range scans that touch fewer pages or micro-partitions. Random v4 keys defeat that locality on every insert.' },
  { q: 'Can I generate these in SQL instead?', a: 'v4 everywhere (UUID_STRING, gen_random_uuid, GENERATE_UUID). v7 in Postgres 18+ and DuckDB. Snowflake and BigQuery have no native v7/ULID yet, so mint sortable keys in the loader — the SQL equivalents panel shows the current state per warehouse.' },
  { q: 'What does the inspector tell me?', a: 'Paste any UUID or ULID to see its version and variant, and for v7/ULID the embedded timestamp. Useful when debugging whether a key was minted when the row claims, or which system generated an ID you inherited.' },
  { q: 'Do ULIDs leak creation time?', a: 'Yes, by design — the first 10 characters are the millisecond timestamp, readable by anyone. The same is true of UUID v7. If creation time must stay private, use v4 and accept the index locality cost.' },
];

const PRESETS = [
  { label: '10 × UUID v7 (sortable)', v: { kind: 'uuid-v7', count: '10', uppercase: false, inspect: '' } },
  { label: '10 × ULID', v: { kind: 'ulid', count: '10', uppercase: false, inspect: '' } },
  { label: 'Inspect an ID', v: { kind: 'uuid-v4', count: '5', uppercase: false, inspect: '019b3f79-b720-7707-8707-070707070707' } },
];

function generate(kind, count, uppercase) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    let id;
    if (kind === 'ulid') id = encodeUlid(Date.now(), bytes.slice(0, 10));
    else if (kind === 'uuid-v7') id = uuidV7FromBytes(Date.now(), bytes);
    else id = uuidV4FromBytes(bytes);
    out.push(uppercase ? id.toUpperCase() : id);
  }
  return out;
}

export default function UuidUlidGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  const [nonce, setNonce] = useState(0);
  useToolExample('uuid-ulid-generator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const count = Math.min(100, Math.max(1, Number(v.count) || 1));
  // nonce forces regeneration on demand; crypto RNG lives in the page, the
  // encode helpers it feeds are pure and unit-tested.
  const ids = useMemo(() => generate(v.kind, count, v.uppercase), [v.kind, count, v.uppercase, nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  const inspected = useMemo(() => {
    const s = v.inspect.trim();
    if (!s) return null;
    const asUuid = parseUuid(s);
    if (asUuid.valid) return { type: 'UUID', ...asUuid };
    const asUlid = decodeUlid(s);
    if (asUlid.valid) return { type: 'ULID', ...asUlid };
    return { type: null, valid: false };
  }, [v.inspect]);

  return (
    <ToolPageShell
      slug="uuid-ulid-generator"
      name="UUID / ULID Generator"
      seoTitle="UUID v7 & ULID Generator — Sortable IDs + SQL Equivalents"
      seoDescription="Generate UUID v4, time-ordered UUID v7 or ULIDs with crypto-grade randomness, inspect any ID's embedded timestamp, and see warehouse SQL equivalents."
      keywords="uuid v7 generator, ulid generator, sortable uuid, uuid_string snowflake, gen_random_uuid"
      icon={KeyRound}
      intro="Random UUIDs scatter inserts across every index page they touch. Generate time-ordered UUID v7 or ULID keys instead — crypto-grade randomness, timestamp-prefixed so warehouse indexes and clustering see append-mostly writes — plus an inspector for IDs you inherited and the SQL equivalents for minting them in-warehouse."
      guide={[
        { h: 'Sortable keys are a warehouse decision', p: [
          'A v4 UUID is 122 random bits: perfect uniqueness, zero locality. Every insert lands on a random index page, clustering keys cannot prune by it, and "recent rows" cannot be range-scanned by key. UUID v7 and ULID spend their first 48 bits on a millisecond timestamp, so keys sort in creation order while keeping 74–80 random bits against collision. For event tables, ingestion keys and surrogate keys that double as a rough timeline, that locality is free performance.',
          'The cost is information: anyone holding the key can read its creation millisecond. For internal warehouse keys that is usually a feature (debugging, backfill scoping); for public-facing identifiers it may not be. Choose per key, not per platform.',
        ] },
        { h: 'ULID vs UUID v7', p: [
          'Both embed the same 48-bit timestamp. ULID encodes to 26 Crockford base32 characters — shorter, URL-safe, case-insensitive, no hyphens. UUID v7 fits existing UUID columns, drivers and warehouse types, and Postgres 18+/DuckDB can mint it in SQL. Snowflake and BigQuery still generate only v4 natively, so sortable keys there are minted in the loader; the equivalents panel states this per warehouse instead of implying support that does not exist.',
        ], list: [
          'Existing UUID column: v7. New string key: ULID is shorter to move around.',
          'Bulk generation in one millisecond still sorts by timestamp, then randomness.',
          'Inspector decodes version, variant and embedded time for inherited IDs.',
          'Public IDs where creation time is sensitive: stay on v4.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => { setV(p.v); setNonce((n) => n + 1); }} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Generate</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="ID type" value={v.kind} onChange={set('kind')}>
                <option value="uuid-v7">UUID v7 (sortable)</option>
                <option value="ulid">ULID (sortable)</option>
                <option value="uuid-v4">UUID v4 (random)</option>
              </SelectField>
              <Field label="Count (1–100)" type="number" min="1" max="100" value={v.count} onChange={set('count')} />
            </div>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={!!v.uppercase} onChange={(e) => setV((s) => ({ ...s, uppercase: e.target.checked }))} />
              Uppercase
            </label>
            <button type="button" className={btnCls} onClick={() => setNonce((n) => n + 1)}>Regenerate</button>
            <Field label="Inspect an existing UUID / ULID" value={v.inspect} onChange={set('inspect')} hint="Decodes version, variant and embedded timestamp" />
            {inspected && (
              inspected.valid ? (
                <p className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted">
                  <strong className="text-ink">{inspected.type}</strong>
                  {inspected.version ? ` · version ${inspected.version}` : ''}
                  {inspected.variant ? ` · variant ${inspected.variant}` : ''}
                  {inspected.timestampIso ? ` · created ${inspected.timestampIso}` : ' · no embedded timestamp'}
                </p>
              ) : <ErrorBox errors={['That is neither a valid UUID nor a valid ULID (26 Crockford characters).']} />
            )}
            <PrivacyNote>IDs are generated with crypto.getRandomValues on your device.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">{count} × {v.kind === 'ulid' ? 'ULID' : v.kind === 'uuid-v7' ? 'UUID v7' : 'UUID v4'}</h2>
            <CodeBlock code={ids.join('\n')} filename="ids.txt" />
            <h3 className="font-serif text-lg font-semibold text-ink">Mint them in SQL</h3>
            <CodeBlock code={sqlEquivalents(v.kind)} />
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/synthetic-test-data-generator', label: 'Synthetic Test Data Generator', why: 'sortable keys inside FK-consistent fixtures' },
          { href: '/tools/dedupe-key-analyser', label: 'Dedupe Key Analyser', why: 'check key uniqueness before trusting it' },
          { href: '/glossary/data-lineage', label: 'Data lineage (glossary)', why: 'keys as the join points lineage follows' },
          { href: '/tools/jwt-base64-decoder', label: 'JWT / Base64 Decoder', why: 'the other identifier you paste while debugging' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
