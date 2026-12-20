// src/pages/DataContractGeneratorPage.jsx (T3/T4 · F9) — staging, not yet integrated.
import { useMemo, useState } from 'react';
import { FileCode2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { generateDataContract } from '@/lib/tools/dataContract';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: "What is a data contract?", a: "An explicit agreement between a data producer and its consumers: schema, semantics, quality and freshness promises, owner, and what happens when things change. It moves breaking-change detection from consumer dashboards to the producer’s pipeline." },
  { q: "What is ODCS?", a: "The Open Data Contract Standard is one community specification for expressing contracts in YAML. This generator emits an ODCS-style shape; if your organisation has adopted a specific spec version or tool, verify field names against it before standardising." },
  { q: "How is this different from a dbt schema.yml?", a: "A dbt model contract enforces column names and types at build time inside dbt. A data contract is the broader agreement — owner, SLA, consumers, classification — that can span tools. This page generates both, linked by the same schema." },
  { q: "What counts as a breaking change?", a: "Removing or renaming a column, changing its type or meaning, tightening accepted values, or weakening freshness. Adding a nullable column is usually safe. When in doubt, bump the major version and tell consumers before, not after." },
  { q: "Who should own the contract?", a: "The producing team — the people who can actually stop a breaking change shipping. Consumers should be listed so impact analysis and change notices have somewhere to go." },
  { q: "Is anything uploaded?", a: "No. The contract and stubs are generated in your browser from what you type." },
];

const PRESETS = [
  { label: "Orders daily", v: {"name": "orders-daily", "version": "1.0.0", "owner": "commerce-data", "domain": "commerce", "table": "analytics.orders", "freshnessSlaHours": "6", "rowCountMin": "1000", "classification": "internal", "consumers": "finance-reporting, growth-analytics", "schemaColumns": "order_id: bigint: required\ncustomer_id: bigint: required\nstatus: varchar: required\namount: decimal\nordered_at: timestamp: required", "notNullColumns": "order_id, customer_id", "uniqueColumns": "order_id"} },
  { label: "Events stream", v: {"name": "product-events", "version": "2.1.0", "owner": "platform-data", "domain": "product", "table": "events.product_events", "freshnessSlaHours": "1", "rowCountMin": "10000", "classification": "confidential", "consumers": "product-analytics", "schemaColumns": "event_id: varchar: required\nevent_name: varchar: required\noccurred_at: timestamp: required", "notNullColumns": "event_id, event_name", "uniqueColumns": "event_id"} },
  { label: "Reference data", v: {"name": "country-codes", "version": "1.0.0", "owner": "reference-data", "domain": "reference", "table": "ref.country_codes", "freshnessSlaHours": "", "rowCountMin": "200", "classification": "public", "consumers": "", "schemaColumns": "code: varchar: required\nname: varchar: required", "notNullColumns": "code", "uniqueColumns": "code"} },
];

export default function DataContractGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample("data-contract-generator", { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => generateDataContract(v), [v]);

  return (
    <ToolPageShell
      slug="data-contract-generator"
      name="Data Contract Generator — YAML + Enforcement Stubs"
      seoTitle="Data Contract Generator — ODCS-Style YAML, dbt Contract & Soda Stubs"
      seoDescription="Generate an ODCS-style data contract YAML from schema, owner, SLA and quality rules — plus dbt contract and Soda enforcement stubs, not just the document."
      keywords="data contract yaml example, data contract template, odcs data contract, dbt contract enforced, data contract generator"
      icon={FileCode2}
      intro="A data contract that nothing enforces is documentation with ambitions. Generate the ODCS-style YAML and the dbt and Soda stubs that actually fail a build when the contract is broken."
      guide={[
        { h: "A contract is schema plus owner plus consequences", p: ["The schema is the easy part. What makes a contract a contract is the named owner who answers when it breaks, the freshness and volume promises consumers can plan around, the classification that says how the data may be handled, and a version that changes when the shape does. This generator requires an owner for exactly that reason — contracts without one are wishes filed in YAML.", "Versioning discipline matters more than format: additive columns are usually a minor bump, removed or retyped columns are breaking and need consumer notice, and the enforcement stubs below are what turn that policy from a wiki page into a failed CI job."], list: ["Owner: a team that can be paged, not a person who might leave.", "Freshness SLA: in hours, from the consumer’s point of view.", "Required columns: the ones whose removal breaks people.", "Version: bump it when shape or semantics change."] },
        { h: "Enforcement stubs, not just the document", p: ["The dbt stub enables contract enforcement on the model with column types and not-null/unique tests; the Soda stub checks row count, missing and duplicate counts, and required-column presence against the published table. Run at least one of them in the pipeline that publishes the data. Adapt field names to your contract standard or tooling — ODCS-style here means the shape, verified against your adopted spec before you standardise on it."] }
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Contract terms</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Contract name (kebab-case)" type="text" value={v.name} onChange={set("name")} />
              <Field label="Version" type="text" value={v.version} onChange={set("version")} />
              <Field label="Owner team" type="text" value={v.owner} onChange={set("owner")} />
              <Field label="Domain" type="text" value={v.domain} onChange={set("domain")} />
              <Field label="Table (schema.table)" type="text" value={v.table} onChange={set("table")} />
              <Field label="Classification" type="text" value={v.classification} onChange={set("classification")} />
              <Field label="Freshness SLA (hours)" type="number" value={v.freshnessSlaHours} onChange={set("freshnessSlaHours")} />
              <Field label="Min row count" type="number" value={v.rowCountMin} onChange={set("rowCountMin")} />
              <Field label="Not-null columns" type="text" value={v.notNullColumns} onChange={set("notNullColumns")} hint="Comma-separated" />
              <Field label="Unique columns" type="text" value={v.uniqueColumns} onChange={set("uniqueColumns")} hint="Comma-separated" />
            </div>
            <Field label="Consumers" type="text" value={v.consumers} onChange={set("consumers")} hint="Comma-separated teams/systems" />
            <label className="block"><span className="text-sm font-medium text-ink">Schema (one per line: column: type: required)</span><textarea rows={6} value={v.schemaColumns} onChange={set("schemaColumns")} className={inputCls + " font-mono"} /></label>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Contract + stubs</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (<>
              <p className="text-sm text-ink-muted">{r.columnCount} columns contracted on <span className="font-mono text-ink">{r.table}</span>.</p>
              <CodeBlock code={r.contractYaml} filename={r.name + '.contract.yml'} />
              <h3 className="font-serif text-lg font-semibold text-ink">dbt enforcement stub</h3>
              <CodeBlock code={r.dbtYaml} filename="schema.yml" />
              <h3 className="font-serif text-lg font-semibold text-ink">Soda enforcement stub</h3>
              <CodeBlock code={r.sodaYaml} filename="checks.yml" />
            </>)}
          </div>
        </div>
        <RelatedLinks links={[
          { href: "/how-to/how-to-enforce-model-contracts-in-dbt", label: "Enforce model contracts in dbt (how-to)", why: "the dbt stub, in depth" },
          { href: "/glossary/data-contracts", label: "Data contracts (glossary)", why: "concepts and vocabulary" },
          { href: "/tools/schema-drift-diff", label: "Schema Drift Diff", why: "detect the change the contract forbids" },
          { href: "/tools/dbt-schema-generator", label: "dbt Schema Generator", why: "scaffold the full schema.yml" },
        ]} />
      </div>
    </ToolPageShell>
  );
}
