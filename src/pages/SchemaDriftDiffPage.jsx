// F3: schema drift diff — two DDL/JSON schemas, breaking-change verdict.
import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { diffSchemas } from '@/lib/tools/schemaDrift';
import { PresetBar, ErrorBox, CopyButton, RelatedLinks, cardClass, inputClass, labelClass } from './costDqShared';
import useToolExample from '@/hooks/useToolExample';

const BEFORE = `CREATE TABLE analytics.fct_orders (
  order_id BIGINT PRIMARY KEY,
  customer_id BIGINT NOT NULL,
  status VARCHAR(20),
  amount NUMERIC(12,2),
  ordered_at TIMESTAMP,
  legacy_flag BOOLEAN
);`;
const AFTER_BREAKING = `CREATE TABLE analytics.fct_orders (
  order_id BIGINT PRIMARY KEY,
  customer_id BIGINT NOT NULL,
  status VARCHAR(10) NOT NULL,
  amount NUMERIC(12,2),
  ordered_at TIMESTAMP,
  discount NUMERIC(5,2)
);`;
const AFTER_SAFE = `CREATE TABLE analytics.fct_orders (
  order_id BIGINT PRIMARY KEY,
  customer_id BIGINT NOT NULL,
  status VARCHAR(50),
  amount NUMERIC(14,2),
  ordered_at TIMESTAMP,
  legacy_flag BOOLEAN,
  region VARCHAR(10)
);`;
const AFTER_JSON = JSON.stringify({
  type: 'object',
  required: ['order_id', 'customer_id'],
  properties: {
    order_id: { type: 'integer' },
    customer_id: { type: 'integer' },
    status: { type: ['string', 'null'] },
    amount: { type: 'number' },
    ordered_at: { type: 'string', format: 'date-time' },
  },
}, null, 2);

const PRESETS = [
  { id: 'breaking', label: 'Breaking change (removed + narrowed + NOT NULL)', values: { before: BEFORE, after: AFTER_BREAKING } },
  { id: 'safe', label: 'Safe evolution (widened + nullable add)', values: { before: BEFORE, after: AFTER_SAFE } },
  { id: 'json', label: 'DDL vs JSON Schema (API contract)', values: { before: BEFORE, after: AFTER_JSON } },
];

const FAQ = [
  { q: 'What makes a schema change "breaking"?', a: 'Existing readers or writers can fail, or data can be silently lost. Removing a column breaks every query that selects it. Narrowing a type (bigint to integer, varchar(50) to varchar(10)) overflows or truncates real values. Tightening a column to NOT NULL breaks writers that send NULL. Adding a NOT NULL column with no default breaks every writer that does not know about it yet. Everything else is a warning or safe.' },
  { q: 'Is adding a column always safe?', a: 'Adding a nullable column, or one with a default, is safe for existing code. The exception is consumers that select star into a positional target, or strict contract tests that snapshot the full column list — those break on any addition, which is an argument for explicit column lists in production models.' },
  { q: 'How do I tell a rename from a remove-plus-add?', a: 'From the schemas alone, you cannot — they look identical, and this tool reports them as a removal (breaking) plus an addition. That is the safe reading: if it really is a rename, downstream code referencing the old name still breaks until it is updated. Confirm intent with the producer before approving.' },
  { q: 'Which input formats are supported?', a: 'CREATE TABLE DDL (column types, NOT NULL, PRIMARY KEY inline or table-level, DEFAULT detection), JSON Schema with properties and required, and a JSON array of {"name", "type", "nullable"} objects. The two sides can be different formats, which is the common case when an API contract meets a warehouse table. Nested struct expansion and foreign keys are not parsed.' },
  { q: 'Type widened from integer to bigint — why is that only a warning?', a: 'No data is lost and writers keep working, but downstream artefacts typed from the old schema — dbt model contracts, BI extracts, typed clients — may reject or silently cast the wider type. Warnings mean "verify the consumers", not "ignore".' },
  { q: 'Where should this check live in a pipeline?', a: 'At the contract boundary: in CI for the producer\u2019s migration, and as a scheduled drift check on source tables you do not own. A breaking verdict should require a version bump and a consumer migration plan, exactly like an API breaking change — because that is what it is.' },
];

const SEVERITY_STYLE = {
  breaking: 'border-red-300 bg-red-50 text-red-800',
  warning: 'border-amber-300 bg-amber-50 text-amber-800',
  safe: 'border-emerald-300 bg-emerald-50 text-emerald-800',
};

export default function SchemaDriftDiffPage() {
  const [values, setValues] = useState({ before: BEFORE, after: AFTER_BREAKING });
  useToolExample('schema-drift-diff', { values: (patch) => setValues((prev) => ({ ...prev, ...patch })) });
  const result = useMemo(() => diffSchemas(values.before, values.after), [values]);
  const report = result.errors.length
    ? ''
    : [`Verdict: ${result.verdict.toUpperCase()} (${result.counts.breaking} breaking, ${result.counts.warning} warning, ${result.counts.safe} safe)`,
       ...result.changes.map((c) => `[${c.severity}] ${c.detail}`)].join('\n') + '\n';

  return (
    <ToolPageShell
      slug="schema-drift-diff"
      name="Schema Drift Diff — Breaking-Change Verdict for DDL & JSON Schemas"
      seoTitle="Schema Drift Diff — Compare Two Schemas, Get a Breaking-Change Verdict"
      seoDescription="Paste before/after CREATE TABLE DDL or JSON schemas and see added, removed and type-changed columns classified as breaking, warning or safe for downstream consumers."
      keywords="schema drift, schema change breaking, compare ddl, json schema diff, data contract breaking change"
      icon={ArrowLeftRight}
      intro="Paste the schema before and after — DDL, JSON Schema, or a column list, in any combination — and get every change classified by what it does to downstream consumers: breaking, warning, or safe."
      guide={[
        {
          h: 'Schema change is an API change',
          p: [
            'A table other people query is an interface, and it deserves the same discipline as a REST endpoint: additive changes are free, removals and narrowings are breaking, and "we just renamed it" is a breaking change wearing a friendly hat. Most schema incidents follow the same script — a producer ships a change that is harmless inside their service, and three dbt models, a dashboard and a reverse-ETL sync discover it at different times over the next day.',
            'The classification here is deliberately conservative. Removed columns, narrowed types, NOT NULL tightening and default-less NOT NULL additions are breaking because each one has a concrete failure mode for existing code. Widened types and loosened nullability are warnings: data survives, but typed consumers and NULL-assuming logic need a look. Nullable additions are safe, and an identical schema says so plainly.',
          ],
        },
        {
          h: 'Using the verdict',
          p: ['Treat breaking as a version bump: new table or column alongside the old, consumers migrated, old shape removed in a later release. Treat warnings as a checklist to run against known consumers before merging. And when a removal and an addition appear together, ask the producer whether it was a rename before anyone writes migration code.'],
          list: [
            'Run it in CI on migration files so the verdict lands on the pull request, not in production.',
            'Run it on a schedule against source tables you do not own; drift you detect is an incident you choose the timing of.',
            'Pair it with a schema check in SodaCL or a dbt model contract so the runtime gate matches the review gate.',
          ],
        },
        {
          h: 'Parser scope, honestly',
          p: ['The parser handles flat column lists: types with length and precision, NOT NULL, primary keys and defaults in DDL; properties, required and nullable unions in JSON Schema. It does not expand nested structs, resolve views, or follow foreign keys — for those, diff the flattened contract your consumers actually read.'],
        },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <PresetBar presets={PRESETS} onPick={(p) => setValues(p.values)} />
        <ErrorBox errors={result.errors} />
        <div className="grid gap-6 lg:grid-cols-2">
          {[['before', 'Before schema'], ['after', 'After schema']].map(([key, label]) => (
            <label key={key} className={labelClass}>
              {label} (DDL or JSON)
              <textarea
                rows={14}
                spellCheck={false}
                value={values[key]}
                onChange={(e) => setValues((s) => ({ ...s, [key]: e.target.value }))}
                className={`${inputClass} font-mono text-xs`}
              />
            </label>
          ))}
        </div>
        {!result.errors.length && (
          <section className={cardClass} aria-label="Diff result">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Verdict:{' '}
                <span className={`rounded-full border px-3 py-1 text-sm font-bold uppercase ${SEVERITY_STYLE[result.verdict]}`}>{result.verdict}</span>
              </h2>
              <CopyButton text={report} label="Copy report" />
            </div>
            <p className="mb-4 text-sm text-ink-muted">
              {result.beforeCount} columns before, {result.afterCount} after · {result.counts.breaking} breaking, {result.counts.warning} warning, {result.counts.safe} safe.
            </p>
            {result.changes.length === 0 ? (
              <p className="text-sm text-ink">No differences. The schemas are equivalent under type-alias normalisation (for example int and integer).</p>
            ) : (
              <ul className="space-y-2">
                {result.changes.map((c) => (
                  <li key={`${c.column}-${c.kind}`} className={`rounded-xl border p-3 text-sm ${SEVERITY_STYLE[c.severity]}`}>
                    <span className="font-bold uppercase">{c.severity}</span> · <span className="font-mono">{c.column}</span> ({c.kind}) — {c.detail}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        <RelatedLinks links={[
          { to: '/glossary/schema-drift', label: 'Schema drift (glossary)', why: 'definition and failure modes' },
          { to: '/glossary/data-contracts', label: 'Data contracts (glossary)', why: 'the agreement this diff enforces' },
          { to: '/errors/dbt-model-contract-enforcement-type-mismatch', label: 'dbt model contract type mismatch', why: 'what a breaking type change looks like in dbt' },
          { to: '/tools/sodacl-checks-generator', label: 'SodaCL Checks Generator', why: 'turn the contract into a runtime schema check' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
