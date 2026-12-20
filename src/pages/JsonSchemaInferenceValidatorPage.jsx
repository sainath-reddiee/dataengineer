// src/pages/JsonSchemaInferenceValidatorPage.jsx (Batch T3 · H5)
import { useMemo, useState } from 'react';
import { Braces } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { runJsonSchema } from '@/lib/tools/jsonSchema';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'How does required vs optional get decided?', a: 'By frequency across your samples. At the default 100% threshold a field is required only if it appears in every sample; lower the threshold if your sample set includes known-partial records. Frequency is evidence, not truth — a field missing from 3 samples may still be contractually required, so review the optional list before publishing the schema.' },
  { q: 'Why did my integer become number, or my date become a format?', a: 'If a field is an integer in some samples and a float in others, the schema widens to number — the honest union. Strings that all match date-time, date, uuid, email or uri patterns get that format annotation; it is a heuristic, so a SKU that happens to look like a date will be labelled one. Turn format detection off if that bites.' },
  { q: 'Can I validate against my own edited schema?', a: 'Yes — paste your edited schema in the override box and the payload is checked against that instead of the inferred one. Validation covers type, required, properties, additionalProperties, items, enum, const, numeric bounds, minLength, pattern and advisory format checks. It does not resolve $ref or evaluate allOf/anyOf/oneOf; use a full validator (ajv, python jsonschema) in CI for those.' },
  { q: 'Should additionalProperties be false?', a: 'For a contract you control, false catches producer typos and unannounced fields early. For a third-party API you consume, false makes every additive change a breaking failure — allow additional properties and alert on new fields instead. The generator defaults to false so you make that choice deliberately.' },
  { q: 'How many samples do I need?', a: 'Enough to cover the variants: optional blocks, empty arrays, nulls, each enum value, error shapes. Ten boring happy-path samples infer a schema that rejects the eleventh real record. Sample across time and across producers, not from one batch.' },
  { q: 'Where does this fit in a pipeline?', a: 'Infer from landed samples, review, commit the schema to the repo, then enforce it at ingestion (Kafka Schema Registry JSON Schema, a dbt/Soda check on the raw table, or an API contract test). Inference is the starting draft; the committed schema is the contract.' },
];
const PRESETS = [
  { label: 'API orders', v: { samples: '{"order_id":101,"email":"a@example.com","total":49.5,"currency":"INR","items":[{"sku":"x1","qty":2}],"coupon":null}\n{"order_id":102,"email":"b@example.com","total":12,"currency":"INR","items":[{"sku":"y9","qty":1}]}\n{"order_id":103,"email":"c@example.com","total":99.99,"currency":"USD","items":[],"coupon":"FEST10"}', payload: '{"order_id":"104","email":"not-an-email","total":10,"currency":"INR","items":[],"surprise":true}', schemaOverride: '', requiredThreshold: '100', enumMax: '5', additionalProperties: 'deny', detectFormats: 'on', title: 'orders event' } },
  { label: 'CDC change event', v: { samples: '{"op":"c","ts_ms":1766000000000,"after":{"id":1,"status":"new"}}\n{"op":"u","ts_ms":1766000060000,"before":{"id":1,"status":"new"},"after":{"id":1,"status":"paid"}}\n{"op":"d","ts_ms":1766000120000,"before":{"id":1,"status":"paid"},"after":null}', payload: '{"op":"u","ts_ms":1766000180000,"after":{"id":2,"status":"paid"}}', schemaOverride: '', requiredThreshold: '100', enumMax: '5', additionalProperties: 'deny', detectFormats: 'on', title: 'cdc event' } },
  { label: 'Webhook (lenient)', v: { samples: '[{"event":"ping","id":"550e8400-e29b-41d4-a716-446655440000"},{"event":"pong","id":"550e8400-e29b-41d4-a716-446655440001","meta":{"attempt":2}}]', payload: '{"event":"ping","id":"550e8400-e29b-41d4-a716-446655440002","new_field":1}', schemaOverride: '', requiredThreshold: '50', enumMax: '0', additionalProperties: 'allow', detectFormats: 'on', title: 'webhook' } },
];

export default function JsonSchemaInferenceValidatorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('json-schema-inference-validator', { v: (patch) => setV((p) => ({ ...p, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => runJsonSchema(v), [v]);
  return (
    <ToolPageShell slug="json-schema-inference-validator" name="JSON Schema Inference & Validator"
      seoTitle="JSON Schema Generator — Infer from Samples, Validate Payloads"
      seoDescription="Paste JSON samples (object, array or NDJSON) to infer a JSON Schema with required/optional fields from frequency, then validate new payloads against it. Client-side."
      keywords="json schema generator, infer json schema from example, json schema validator, required optional fields"
      icon={Braces}
      intro="Producers rarely hand you a schema; they hand you payloads. Paste a representative set — one object, an array, or NDJSON lines — and get a draft JSON Schema where required means “present in (nearly) every sample”, then validate the next payload against it before it breaks your loader."
      guide={[
        { h: 'Inference is a draft, not a contract', p: [
          'A schema inferred from samples encodes what you have seen, not what the producer promises. Fields that never appeared do not exist in it; a field that was always a small integer may be a float next month; an enum inferred from three values will reject the legitimate fourth. Treat the output as the first draft of a contract: review the optional-field list, widen types you suspect, decide additionalProperties deliberately, then commit it and enforce it in CI or at ingestion.',
          'The frequency table is the most useful part. A field present in 40% of samples is either genuinely optional or a sign your samples mix two event versions — either way you want to know before the warehouse DDL is written. The same table is your handoff to a raw-table design: required fields become NOT NULL candidates, optional ones do not.',
        ] },
        { h: 'Honest limits of this validator', p: [
          'Validation here covers the subset most event schemas use: type, required, properties, additionalProperties, items, enum, const, numeric bounds, minLength, pattern, and advisory format checks. It does not resolve $ref, $defs, allOf/anyOf/oneOf or patternProperties — if your committed schema uses those, run ajv or python-jsonschema in the pipeline and use this page for drafting and quick payload checks.',
        ], list: [
          'Sample across producers and time, including error/empty variants.',
          'Enum inference is opt-in (max distinct values) — leave it off for open vocabularies.',
          'Format detection is pattern-matching, not semantics; verify date/uuid fields.',
          'Nothing is uploaded — samples stay in your browser.',
        ] },
      ]} faq={FAQ}>
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Samples</h2>
            <label className="block"><span className="text-sm font-medium text-ink">JSON samples (object, array, or NDJSON)</span>
              <textarea rows={9} className={inputCls} value={v.samples} onChange={set('samples')} /></label>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Required if present in ≥ %" type="number" min="0" max="100" value={v.requiredThreshold} onChange={set('requiredThreshold')} />
              <Field label="Infer enum if ≤ distinct (0 = off)" type="number" min="0" value={v.enumMax} onChange={set('enumMax')} />
              <SelectField label="Additional properties" value={v.additionalProperties} onChange={set('additionalProperties')}>
                <option value="deny">Deny (strict contract)</option><option value="allow">Allow (third-party API)</option>
              </SelectField>
              <SelectField label="Format detection" value={v.detectFormats} onChange={set('detectFormats')}>
                <option value="on">On (date, uuid, email…)</option><option value="off">Off</option>
              </SelectField>
            </div>
            <label className="block"><span className="text-sm font-medium text-ink">Payload to validate (optional)</span>
              <textarea rows={4} className={inputCls} value={v.payload} onChange={set('payload')} /></label>
            <label className="block"><span className="text-sm font-medium text-ink">Edited schema override (optional — validate against this instead)</span>
              <textarea rows={3} className={inputCls} value={v.schemaOverride} onChange={set('schemaOverride')} placeholder="Paste your reviewed schema JSON" /></label>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Inferred schema</h2>
            <ErrorBox errors={r.errors} />
            {r.warnings?.length > 0 && <ErrorBox errors={r.warnings} />}
            {!r.errors?.length && <>
              <p className="text-sm text-ink-muted">{r.sampleCount} sample(s) · {r.fields.length} field path(s)
                {r.optionalFields.length ? ` · optional: ${r.optionalFields.map((f) => `${f.path} (${Math.round(f.freq * 100)}%)`).join(', ')}` : ' · every field present in all samples'}</p>
              {r.validation && <div className="rounded-xl border border-rust-200 bg-rust-50 p-4 text-sm text-ink">
                <strong>{r.validation.valid ? '✓ Payload valid' : '✗ Payload invalid'}</strong> against the {v.schemaOverride ? 'edited' : 'inferred'} schema ({r.validation.checked} checked).
                {r.validation.issues.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5">{r.validation.issues.map((i) => <li key={i} className="font-mono text-xs">{i}</li>)}</ul>}
              </div>}
              <CodeBlock code={r.schemaText} filename="schema.json" />
            </>}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/how-to/how-to-flatten-json-in-snowflake', label: 'Flatten JSON in Snowflake', why: 'land the validated payload as columns' },
          { href: '/glossary/schema-registry', label: 'Schema registry (glossary)', why: 'enforce the schema at produce time' },
          { href: '/tools/json-to-sql-ddl', label: 'JSON to SQL DDL', why: 'turn the reviewed shape into a table' },
          { href: '/tools/api-response-profiler', label: 'API Response Profiler', why: 'field inventory + pagination shape from one page' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
