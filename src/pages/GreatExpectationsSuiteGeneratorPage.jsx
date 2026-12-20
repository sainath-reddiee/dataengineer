// src/pages/GreatExpectationsSuiteGeneratorPage.jsx (T3/T4 · F7) — staging, not yet integrated.
import { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { generateGreatExpectations } from '@/lib/tools/greatExpectations';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: "What is an expectation suite?", a: "A named JSON collection of expectations — assertions about a dataset, such as a column being unique or values falling in a set. A checkpoint runs a suite against a batch of data and reports which expectations passed, which is the unit you wire into CI or a pipeline." },
  { q: "Which expectations should every table have?", a: "Row-count bounds, not-null and unique on the grain/key columns, accepted values on status-like columns, and column-existence for anything downstream depends on. Add range checks on amounts and counts where impossible values would otherwise sail through." },
  { q: "How do I choose row-count bounds?", a: "From history, not hope: below the smallest legitimate load and above the largest plausible one, with headroom for growth. Bounds that are too tight fail on good data; too loose and a half-load passes. Revisit them as volume grows." },
  { q: "Great Expectations or Soda?", a: "Both express the core checks; they differ in ecosystem and workflow. Great Expectations suits Python-centric teams wanting rich validation results and data docs; Soda suits SQL-first scanning of tables you may not own. This page emits both from one form so you can compare on your own table." },
  { q: "Will the checkpoint skeleton run as-is?", a: "It is a skeleton: datasource and asset names must match your Great Expectations context, and field names vary by version. Treat it as the shape to adapt, verified against your installed version’s docs, not a guaranteed runnable file." },
  { q: "Is anything uploaded?", a: "No. Generation runs entirely in your browser; table and column names never leave the page." },
];

const PRESETS = [
  { label: "Orders fact", v: {"suiteName": "orders_suite", "table": "analytics.orders", "rowCountMin": "1000", "rowCountMax": "", "notNullColumns": "order_id, customer_id, ordered_at", "uniqueColumns": "order_id", "schemaColumns": "order_id: bigint\ncustomer_id: bigint\nstatus: varchar\namount: decimal", "acceptedValues": "status: placed, paid, shipped, cancelled", "ranges": "amount: 0-100000"} },
  { label: "Staging load", v: {"suiteName": "staging_events_suite", "table": "staging.events", "rowCountMin": "1", "rowCountMax": "", "notNullColumns": "event_id, received_at", "uniqueColumns": "", "schemaColumns": "event_id: varchar\nreceived_at: timestamp", "acceptedValues": "", "ranges": ""} },
  { label: "Dimension", v: {"suiteName": "dim_customer_suite", "table": "analytics.dim_customer", "rowCountMin": "100", "rowCountMax": "10000000", "notNullColumns": "customer_id", "uniqueColumns": "customer_id", "schemaColumns": "customer_id: bigint\nsegment: varchar", "acceptedValues": "segment: retail, wholesale, partner", "ranges": ""} },
];

export default function GreatExpectationsSuiteGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample("great-expectations-suite-generator", { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => generateGreatExpectations(v), [v]);

  return (
    <ToolPageShell
      slug="great-expectations-suite-generator"
      name="Great Expectations Suite Generator"
      seoTitle="Great Expectations Suite Generator — Expectation Suite JSON + Checkpoint"
      seoDescription="Generate a Great Expectations expectation suite JSON from columns and rules, with a checkpoint skeleton and the SodaCL equivalent side by side. Free, in-browser."
      keywords="great expectations suite example, expectation suite json, great expectations checkpoint, data quality expectations generator"
      icon={ShieldCheck}
      intro="Describe the guardrails a table needs and get a ready-to-save expectation suite JSON, a checkpoint skeleton to run it, and the SodaCL equivalent — so the framework choice stays a choice, not a rewrite."
      guide={[
        { h: "Start with the five checks that catch real incidents", p: ["Most data incidents are boring: a load produces zero rows, the grain duplicates after a retry, a key column goes null, a status column grows a value nobody told downstream about, or a column quietly disappears. Row-count bounds, uniqueness, not-null, accepted values and column-existence expectations map one-to-one onto those failures. That is the set this generator emits — deliberately, because a suite of fifty exotic expectations nobody maintains protects less than five that run on every load.", "Thresholds are yours to set from evidence: row-count bounds below the smallest legitimate load, accepted values including the ugly legacy statuses the business really emits. A suite that fails on correct data teaches the team to ignore it, which is worse than no suite."], list: ["Row count: catches empty and partial loads.", "Unique + not-null on the grain: catches retry duplicates and broken joins.", "Accepted values: catches upstream enum drift.", "Column exists: catches renames before dashboards do."] },
        { h: "Running it, and the SodaCL equivalent", p: ["Save the JSON as your expectation suite, adapt the checkpoint skeleton’s datasource and asset names to your Great Expectations context — names vary by version, so verify against your installed docs — and run it immediately after the load it guards, in CI or the same DAG. The SodaCL block expresses the same checks in Soda’s YAML; if your estate is mixed, keeping both in sync from one form beats maintaining two hand-written files that drift apart."] }
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Table and rules</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Suite name" type="text" value={v.suiteName} onChange={set("suiteName")} />
              <Field label="Table (schema.table)" type="text" value={v.table} onChange={set("table")} />
              <Field label="Min row count (blank = skip)" type="number" value={v.rowCountMin} onChange={set("rowCountMin")} />
              <Field label="Max row count (blank = skip)" type="number" value={v.rowCountMax} onChange={set("rowCountMax")} />
              <Field label="Not-null columns" type="text" value={v.notNullColumns} onChange={set("notNullColumns")} hint="Comma-separated" />
              <Field label="Unique columns" type="text" value={v.uniqueColumns} onChange={set("uniqueColumns")} hint="Grain/key columns" />
            </div>
            <label className="block"><span className="text-sm font-medium text-ink">Schema (one per line: column: type)</span><textarea rows={4} value={v.schemaColumns} onChange={set("schemaColumns")} className={inputCls + " font-mono"} /></label>
            <label className="block"><span className="text-sm font-medium text-ink">Accepted values (one per line: column: a, b, c)</span><textarea rows={2} value={v.acceptedValues} onChange={set("acceptedValues")} className={inputCls + " font-mono"} /></label>
            <label className="block"><span className="text-sm font-medium text-ink">Ranges (one per line: column: min-max)</span><textarea rows={2} value={v.ranges} onChange={set("ranges")} className={inputCls + " font-mono"} /></label>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Generated suite</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (<>
              <p className="text-sm text-ink-muted">{r.expectationCount} expectations for <span className="font-mono text-ink">{r.table}</span>.</p>
              <CodeBlock code={r.suiteJson} filename={r.suiteName + '.json'} />
              <h3 className="font-serif text-lg font-semibold text-ink">Checkpoint skeleton</h3>
              <CodeBlock code={r.checkpointYaml} filename="checkpoint.yml" />
              <h3 className="font-serif text-lg font-semibold text-ink">SodaCL equivalent</h3>
              <CodeBlock code={r.sodaYaml} filename="checks.yml" />
            </>)}
          </div>
        </div>
        <RelatedLinks links={[
          { href: "/compare/great-expectations-vs-soda", label: "Great Expectations vs Soda", why: "pick the framework with eyes open" },
          { href: "/glossary/great-expectations", label: "Great Expectations (glossary)", why: "the concepts behind the suite" },
          { href: "/tools/sodacl-checks-generator", label: "SodaCL Checks Generator", why: "the same guardrails, Soda-native" },
          { href: "/tools/data-quality-rule-sql-generator", label: "Data Quality Rule to SQL Generator", why: "failing-rows SQL for any rule" },
        ]} />
      </div>
    </ToolPageShell>
  );
}
