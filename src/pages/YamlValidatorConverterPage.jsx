// src/pages/YamlValidatorConverterPage.jsx (Batch T4 · H6)
import { useMemo, useState } from 'react';
import { FileCode2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { runYaml } from '@/lib/tools/yamlSubset';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Why does dbt reject YAML that looks fine?', a: 'Usually one of four things: tab indentation (YAML forbids tabs — this validator flags the exact line), a duplicate key silently overwriting an earlier block, an unquoted value starting with { or containing ": ", or Jinja {{ }} that the YAML parser reads as a flow mapping. Quote values that contain colons or braces.' },
  { q: 'Is "yes" a boolean?', a: 'In YAML 1.2 (what dbt, Kubernetes and modern parsers use) only true/false are booleans; yes/no/on/off are strings. Older YAML 1.1 parsers read them as booleans. This tool follows 1.2 and warns when it sees yes/no/on/off so the ambiguity is a decision, not an accident.' },
  { q: 'What YAML does this validator not support?', a: 'It is a tolerant subset parser written for config files: block/flow mappings and sequences, anchors, aliases, merge keys, block scalars, comments and multi-document files. Complex ? keys, sets, binary data and custom-tag semantics (!!python/object and friends) are reported, not evaluated. If it passes here but your full parser disagrees, believe the full parser — and vice versa for duplicate keys, which full parsers often accept silently.' },
  { q: 'Do anchors survive conversion to JSON/TOML?', a: 'Anchors and merge keys are resolved to plain values — JSON and TOML have no anchor concept. Converting back to YAML gives normalised, anchor-free YAML. That is usually what you want when debugging what dbt/Airflow actually sees after resolution.' },
  { q: 'Why did my TOML output change nulls and nested lists?', a: 'TOML has no null; the converter substitutes an empty string and says so inline. Arrays of tables become [[table]] blocks. Deeply mixed nesting may not have a faithful TOML form — check the output before committing it as config.' },
  { q: 'Can I validate a multi-document Kubernetes file?', a: 'Yes — documents separated by --- are counted and each is parsed; conversion shows document 1. Fix errors document by document; a clean parse here still does not mean kubectl will accept the semantics.' },
];
const PRESETS = [
  { label: 'dbt schema.yml', v: { target: 'json', input: 'version: 2\nmodels:\n  - name: fct_orders\n    description: "Orders: one row per order"\n    columns:\n      - name: order_id\n        tests: [unique, not_null]\n      - name: status\n        tests:\n          - accepted_values:\n              values: [placed, paid, shipped]\n' } },
  { label: 'Anchors (Airflow/K8s style)', v: { target: 'json', input: 'defaults: &defaults\n  retries: 3\n  retry_delay: 300\n  owner: data-eng\ntasks:\n  extract:\n    <<: *defaults\n    retries: 5\n  load:\n    <<: *defaults\n' } },
  { label: 'Broken on purpose', v: { target: 'json', input: 'model:\n  name: fct_orders\n  name: fct_orders_v2\n  enabled: yes\n  sql: {{ ref("stg_orders") }}\n' } },
];

export default function YamlValidatorConverterPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('yaml-validator-converter', { v: (patch) => setV((p) => ({ ...p, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => runYaml(v), [v]);
  return (
    <ToolPageShell slug="yaml-validator-converter" name="YAML Validator & Config Converter"
      seoTitle="YAML Validator for dbt, Airflow & Kubernetes — Anchors Resolved, JSON/TOML Out"
      seoDescription="Validate dbt/Airflow/Kubernetes YAML with line-numbered errors for tabs, duplicate keys and unquoted Jinja; resolve anchors and convert to JSON, TOML or normalised YAML. Client-side."
      keywords="yaml validator, yaml to json converter, dbt schema.yml validator, yaml anchors merge key, yaml duplicate key"
      icon={FileCode2}
      intro="Paste the YAML your pipeline just choked on. You get line-numbered errors for the failures that actually happen in dbt, Airflow and Kubernetes configs — tabs, duplicate keys, unquoted Jinja, yes/no booleans — plus anchors resolved and conversion to JSON, TOML or normalised YAML."
      guide={[
        { h: 'The four YAML failures that eat afternoons', p: [
          'Tab indentation is the classic: YAML forbids tabs for indentation, editors insert them anyway, and the error message points at the wrong line. Duplicate keys are worse because most parsers accept them silently and keep the last value — a second models: block quietly deletes the first. Unquoted values containing ": " or starting with { get read as nested mappings, which is exactly what an unquoted Jinja expression in dbt YAML looks like to the parser. And yes/no/on/off are strings in YAML 1.2 but booleans in 1.1, so the same file means different things to different tools.',
          'This validator names each of those with a line number instead of a stack trace. Resolving anchors to JSON is the other debugging move: it shows the config your tool actually receives after merge keys expand, which is rarely what the file looks like at a glance.',
        ] },
        { h: 'Honest limits: a subset parser, on purpose', p: [
          'This page ships a small tolerant parser covering config-shaped YAML — block and flow collections, quoted/plain scalars, anchors, aliases, merge keys, block scalars, comments, multi-document files. It does not evaluate custom tags, complex ? keys, sets or binary values; those are reported rather than silently mangled. A clean result means “structurally sound config YAML”, not “dbt/Kubernetes will accept the semantics” — always run the real tool (dbt parse, kubectl --dry-run) before merging.',
        ], list: [
          'Duplicate keys are errors here even though many parsers accept them.',
          'Anchors/merge keys resolve to values in JSON/TOML output.',
          'TOML has no null — substitutions are marked inline.',
          'Paste JSON to convert the other way (JSON → YAML/TOML).',
        ] },
      ]} faq={FAQ}>
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Your YAML (or JSON)</h2>
            <textarea rows={16} className={`${inputCls} font-mono`} value={v.input} onChange={set('input')} spellCheck={false} />
            <SelectField label="Convert to" value={v.target} onChange={set('target')}>
              <option value="json">JSON (anchors resolved)</option>
              <option value="yaml">Normalised YAML</option>
              <option value="toml">TOML</option>
            </SelectField>
            <PrivacyNote>your config never leaves the browser — safe for files with internal hostnames (still, do not paste real secrets anywhere).</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Result</h2>
            <ErrorBox errors={r.errors} />
            {r.warnings?.length > 0 && <div className="rounded-xl border border-paper-500 bg-paper p-4 text-sm text-ink-muted">
              <strong className="text-ink">Warnings</strong>
              <ul className="mt-1 list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>}
            {!r.errors?.length && <>
              <p className="text-sm text-ink-muted">✓ Valid {r.sourceKind.toUpperCase()} · {r.documents} document(s)
                {r.anchors?.length ? ` · anchors: ${r.anchors.join(', ')}` : ''} · {r.stats.keys} keys · depth {r.stats.maxDepth}</p>
              <CodeBlock code={r.output} filename={r.target === 'json' ? 'converted.json' : r.target === 'toml' ? 'converted.toml' : 'converted.yaml'} />
            </>}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/glossary/schema-drift', label: 'Schema drift (glossary)', why: 'when config and warehouse disagree' },
          { href: '/tools/dbt-schema-generator', label: 'dbt Schema Generator', why: 'generate the schema.yml you are validating' },
          { href: '/tools/sodacl-checks-generator', label: 'SodaCL Checks Generator', why: 'another YAML config worth validating before CI' },
          { href: '/tools/airflow-dag-generator', label: 'Airflow DAG Generator', why: 'the Python side of the same pipeline' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
