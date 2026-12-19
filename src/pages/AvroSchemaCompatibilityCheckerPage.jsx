// src/pages/AvroSchemaCompatibilityCheckerPage.jsx (Batch T2 · H3)
import { useMemo, useState } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { useSearchParams } from 'react-router-dom';
import { Braces } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { CopyButton, ErrorBox, PrivacyNote, btnCls, inputCls, panelCls } from '@/components/tools/ToolWidgets';
import { AVRO_PRESETS, checkAvroCompatibility } from '@/lib/tools/avroCompat';
import { prefillUrl, readPrefill } from '@/lib/tools/toolUrlPrefill';

const FAQ = [
  { q: 'What do BACKWARD, FORWARD and FULL actually mean?', a: 'BACKWARD: the new schema can read data written with the old one — you can upgrade consumers first, which is why it is the Schema Registry default. FORWARD: the old schema can read data written with the new one — producers can move first. FULL: both directions work, so upgrade order stops mattering. The names describe the reader\u2019s view, which is why they feel backwards the first time.' },
  { q: 'Why did adding a field break compatibility?', a: 'Almost always because the new field has no default. A reader using the new schema meets old records that simply do not contain the field, and Avro has nothing to fill in. Add a default (even null with a ["null", type] union) and the same change becomes backward compatible. Deleting a field is the mirror image: it is safe only if the old field had a default, so old readers can fill it in when reading new data.' },
  { q: 'Can I rename a field?', a: 'Not by just renaming it — to Avro that is a delete plus an add, and it breaks both directions unless defaults save you. The supported path is an alias: give the new field "aliases": ["old_name"] so new readers find the value in old records, keep a default for safety, and only drop the alias once no old data remains.' },
  { q: 'Which type changes are safe?', a: 'Widening along Avro\u2019s promotion ladder: int → long → float → double, and string ↔ bytes. Narrowing (long → int, double → float) breaks backward compatibility because old values may not fit. Changing kind entirely (long → string) breaks both directions. Wrapping a type in a union with null makes it nullable and is backward compatible; removing the null is not.' },
  { q: 'What is transitive compatibility, and do I need it?', a: 'The plain modes check the new schema against the latest registered version only. Transitive modes (BACKWARD_TRANSITIVE and friends) check against every previous version, which matters when consumers may still read very old records — long retention, replay from the beginning, or a lake copy of the topic. This checker compares one pair; for a transitive verdict, run it against your oldest live version too.' },
  { q: 'Schema Registry rejected my schema with 409 — what now?', a: 'A 409 means the registered compatibility mode refused the change. Paste the current registered schema as "old" and your candidate as "new" here: the breaking fields list names exactly what to fix — usually a missing default, a removed enum symbol, or a narrowed type. If the change is genuinely breaking, version the subject (orders-value-v2) and migrate consumers deliberately instead of forcing it.' },
];

export default function AvroSchemaCompatibilityCheckerPage() {
  const [params] = useSearchParams();
  const pre = readPrefill(params.toString(), ['preset']);
  const start = AVRO_PRESETS[Math.min(Math.max(parseInt(pre.preset, 10) || 0, 0), AVRO_PRESETS.length - 1)];
  const [oldText, setOldText] = useState(start.old);
  useToolExample('avro-schema-compatibility-checker', { oldText: setOldText, newText: setNewText });
  const [newText, setNewText] = useState(start.new);
  const [active, setActive] = useState(AVRO_PRESETS.indexOf(start));
  const r = useMemo(() => checkAvroCompatibility(oldText, newText), [oldText, newText]);
  const summary = r.errors?.length ? '' : `Avro compatibility: ${r.mode} (backward ${r.backwardOk ? 'yes' : 'no'}, forward ${r.forwardOk ? 'yes' : 'no'}). ${r.verdict}`;
  const issueList = (title, issues) => issues.length > 0 && (
    <div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <ul className="mt-1 space-y-1 text-sm text-ink-muted">
        {issues.map((i, idx) => (
          <li key={idx}><span className={i.severity === 'breaking' ? 'font-semibold text-rust-600' : 'font-semibold'}>{i.severity}</span>{i.path ? ` · ${i.path}` : ''} — {i.message}</li>
        ))}
      </ul>
    </div>
  );

  return (
    <ToolPageShell
      slug="avro-schema-compatibility-checker"
      name="Avro Schema Compatibility Checker"
      seoTitle="Avro Schema Compatibility Checker — Backward, Forward, Full"
      seoDescription="Paste old and new Avro schemas and get the BACKWARD / FORWARD / FULL verdict with the exact breaking fields, defaults and enum symbols named. Runs in your browser."
      keywords="avro schema compatibility, backward forward full, schema registry 409, avro schema evolution, breaking change"
      icon={Braces}
      intro="Before Schema Registry rejects your deploy with a 409, check the change here: paste the registered schema and your candidate, and get the compatibility mode the pair actually satisfies — with every breaking field named, not just a red cross."
      minutes={1}
      presets={AVRO_PRESETS.map((p, i) => ({
        id: String(i), label: p.label, active: active === i,
        onSelect: () => { setOldText(p.old); setNewText(p.new); setActive(i); },
      }))}
      guide={[
        { h: 'The deploy this prevents', p: [
          'The classic incident is boring: someone adds a field to an Avro schema, CI is green, and the producer deploy fails at registration — or worse, registration succeeds under a lenient mode and a consumer that was not upgraded starts throwing deserialisation errors on the new records. Both failures come from the same gap: nobody checked which direction the change is compatible in.',
          'Compatibility is a statement about readers. BACKWARD means a reader with the new schema can read records written with the old one, so consumers upgrade first. FORWARD is the producer-first mirror. FULL means either order works. This checker applies Avro\u2019s actual resolution rules — field matching by name and alias, defaults filling gaps, the int→long→float→double promotion ladder, union branch matching, enum symbols with reader defaults — and reports the verdict per direction.',
        ] },
        { h: 'Reading the result like an operator', p: [
          'A FULL verdict needs no coordination. BACKWARD-only means: ship consumers, wait until every consumer group is on the new schema, then let producers write it. FORWARD-only usually means a new field without a default — the cheapest fix in schema evolution is adding that default and turning the change FULL. NONE means the change cannot ride the same subject: fix the named fields, or version the subject and plan a migration with dual-write or a translation consumer.',
        ], list: [
          'Added field without a default → breaks BACKWARD. Add a default.',
          'Removed field that had no default → breaks FORWARD. Old readers cannot invent it.',
          'Removed enum symbol → breaks BACKWARD unless the reader enum declares a default.',
          'Narrowed numeric type (long → int) → breaks BACKWARD; old values may overflow.',
          'Renamed field → delete + add. Use aliases on the new field instead.',
        ] },
        { h: 'Limits, stated plainly', p: [
          'This is a pairwise check, like the non-transitive registry modes. It does not fetch your registry, and it cannot know about consumers pinned to ancient versions — for long-retention topics, also check against the oldest schema still being read. Logical-type changes (timestamp-millis → timestamp-micros, decimal scale changes) resolve at the byte level, so they are reported as warnings: the data reads fine and means something different, which is its own class of bug.',
        ] },
      ]}
      formula={{
        title: 'The resolution rules applied',
        code: 'BACKWARD  = new schema (reader) reads old data (writer)\nFORWARD   = old schema (reader) reads new data (writer)\nFULL      = both\n\nReader field missing in writer  -> default required\nWriter field missing in reader  -> ignored\nint -> long -> float -> double  -> promotion allowed\nstring <-> bytes                -> allowed\nEnum symbol missing in reader   -> reader enum default required',
        note: 'Confluent Schema Registry naming. Transitive modes apply the same rules against every prior version.',
      }}
      assumptions={[
        { label: 'Comparison scope', defaultValue: 'One old/new pair', changeWhen: 'Your registry uses a transitive mode or consumers read very old records — re-run against the oldest live version.' },
        { label: 'Schema size cap', defaultValue: '200,000 characters each', changeWhen: 'Generated schemas with huge enums may exceed it; check the record that changed.' },
        { label: 'Logical types', defaultValue: 'Changes are warnings', changeWhen: 'Your consumers treat logical types strictly (decimal scale, timestamp precision) — treat the warning as breaking.' },
      ]}
      examples={[
        { tag: 'Safe add', title: 'Currency field with a default', body: 'Order gains currency: string with default "INR". New readers fill the default for old records; old readers ignore the unknown field.', result: 'FULL', resultNote: 'Upgrade in any order.' },
        { tag: 'Classic break', title: 'Currency field without a default', body: 'Same change, no default. New readers meet old records missing currency and cannot proceed.', result: 'FORWARD only', resultNote: 'One default turns this FULL.' },
        { tag: 'Enum growth', title: 'New payment method COD', body: 'Method enum gains COD. New readers handle old values; old readers meet COD with no symbol and no enum default.', result: 'BACKWARD only', resultNote: 'Upgrade consumers before producers emit COD.' },
      ]}
      faq={FAQ}
      relatedReading={[
        { kind: 'Article', title: 'Someone renamed a column. Your pipeline died. Here\u2019s the fix', href: '/articles/data-contracts-schema-brekage-guide', meta: 'Read first' },
        { kind: 'How-to', title: 'How to evolve an Avro schema in Kafka safely', href: '/how-to/how-to-evolve-avro-schema-in-kafka' },
        { kind: 'Glossary', title: 'Schema Registry', href: '/glossary/schema-registry' },
        { kind: 'Errors', title: 'Kafka Schema Registry 409 incompatible schema', href: '/errors/kafka-schema-registry-incompatible-schema-409' },
      ]}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className={panelCls}>
          <h2 className="font-serif text-xl font-semibold text-ink">Old schema (registered)</h2>
          <textarea aria-label="Old Avro schema" className={`${inputCls} font-mono`} rows={14} value={oldText}
            onChange={(e) => { setOldText(e.target.value); setActive(-1); }} spellCheck={false} />
          <h2 className="font-serif text-xl font-semibold text-ink">New schema (candidate)</h2>
          <textarea aria-label="New Avro schema" className={`${inputCls} font-mono`} rows={14} value={newText}
            onChange={(e) => { setNewText(e.target.value); setActive(-1); }} spellCheck={false} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnCls} onClick={() => { setOldText(newText); setNewText(oldText); }}>Swap old / new</button>
            <CopyButton text={`${window.location.origin}${prefillUrl(window.location.pathname, { preset: active >= 0 ? active : '' })}`} label="Copy link to this preset" />
          </div>
          <PrivacyNote>Schemas are checked locally — nothing is sent to a registry or a server. URL prefill carries only the preset number, never your schema text.</PrivacyNote>
        </div>
        <div className={panelCls} aria-live="polite">
          <h2 className="font-serif text-xl font-semibold text-ink">Verdict</h2>
          <ErrorBox errors={r.errors} />
          {!r.errors?.length && (
            <>
              <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Compatibility mode</div>
                <div className="font-serif text-4xl font-semibold text-ink">{r.mode}</div>
                <p className="mt-1 text-sm text-ink-muted">{r.verdict}</p>
              </div>
              <dl className="space-y-2 text-sm text-ink-muted">
                <div className="flex justify-between"><dt>Backward (new reads old)</dt><dd className="font-mono text-ink">{r.backwardOk ? 'yes' : 'no'}</dd></div>
                <div className="flex justify-between"><dt>Forward (old reads new)</dt><dd className="font-mono text-ink">{r.forwardOk ? 'yes' : 'no'}</dd></div>
              </dl>
              {issueList('Backward issues (new reader, old data)', r.backwardIssues)}
              {issueList('Forward issues (old reader, new data)', r.forwardIssues)}
              {r.changes.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-ink">What changed</h3>
                  <ul className="mt-1 space-y-1 text-sm text-ink-muted">
                    {r.changes.map((c, i) => <li key={i}><span className="font-mono text-ink">{c.field}</span> — {c.detail}</li>)}
                  </ul>
                </div>
              )}
              <p className="text-sm text-ink-muted">{r.registryHint}</p>
              <CopyButton text={summary} label="Copy verdict for the PR" />
            </>
          )}
        </div>
      </div>
    </ToolPageShell>
  );
}
