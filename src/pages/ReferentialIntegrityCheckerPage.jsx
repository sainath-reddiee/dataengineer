// src/pages/ReferentialIntegrityCheckerPage.jsx (T3/T4 · F8) — staging, not yet integrated.
import { useMemo, useState } from 'react';
import { Network } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { checkReferentialIntegrity, MAX_ROWS } from '@/lib/tools/referentialIntegrity';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: "What is an orphan record?", a: "A child row whose foreign key value does not exist in the parent table — an order pointing at a customer that was never loaded, for example. In warehouses without enforced foreign keys, nothing stops these rows existing; only checks like this one find them." },
  { q: "Why check both directions?", a: "Child-to-parent orphans break joins and totals. Parent-to-child unreferenced rows are usually legitimate (a customer with no orders) but a sudden change signals a child load problem. Seeing both stops you fixing the wrong side." },
  { q: "How are keys compared?", a: "As trimmed text, exactly. That is deliberate: \"00123\" versus \"123\", trailing spaces and case differences are real orphan causes in production, and normalising them away here would hide the bug. Null and empty keys are counted separately, not treated as orphans." },
  { q: "What are the limits?", a: "Up to 50,000 data rows per CSV, parsed in your browser; truncation is reported, never silent. For full tables, run the generated anti-join SQL in the warehouse instead." },
  { q: "How do I enforce this permanently?", a: "Add a dbt relationships test on the child model, a Soda or Great Expectations check, or a scheduled anti-join query with an alert threshold. The generated SQL includes the dbt equivalent as a comment to start from." },
  { q: "Is my data uploaded?", a: "No. Both CSVs are parsed and joined in your browser. Nothing is sent to a server — which is the point, since extracts often contain real keys." },
];

const PRESETS = [
  { label: "Orders vs customers", v: {"parentTable": "customers", "childTable": "orders", "parentKey": "customer_id", "childKey": "customer_id", "parentCsv": "customer_id,name\n1,Ada\n2,Grace\n3,Linus", "childCsv": "order_id,customer_id,amount\n101,1,50\n102,2,75\n103,99,20\n104,,10"} },
  { label: "Clean reference", v: {"parentTable": "products", "childTable": "order_items", "parentKey": "sku", "childKey": "sku", "parentCsv": "sku,title\nA1,Widget\nB2,Gadget", "childCsv": "order_id,sku\n1,A1\n2,B2\n3,A1"} },
  { label: "Duplicate parents", v: {"parentTable": "dim_store", "childTable": "sales", "parentKey": "store_id", "childKey": "store_id", "parentCsv": "store_id,city\n10,Pune\n10,Pune\n20,Goa", "childCsv": "sale_id,store_id\n1,10\n2,30"} },
];

export default function ReferentialIntegrityCheckerPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample("referential-integrity-checker", { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => checkReferentialIntegrity(v), [v]);

  return (
    <ToolPageShell
      slug="referential-integrity-checker"
      name="Referential Integrity Checker — Orphan Keys Both Ways"
      seoTitle="Referential Integrity Checker — Find Orphan Foreign Keys in Two CSVs"
      seoDescription="Paste parent and child CSVs, pick the key columns, and get orphan keys in both directions plus anti-join SQL and the dbt relationships test equivalent. In-browser."
      keywords="referential integrity checker, orphan records foreign key check, anti join sql orphans, dbt relationships test"
      icon={Network}
      intro="Warehouses rarely enforce foreign keys, so orphan rows accumulate silently until a join drops revenue. Paste both sides, pick the keys, and see orphans in both directions — with the anti-join SQL to run it properly in the warehouse."
      guide={[
        { h: "Orphans are join bugs waiting for a dashboard", p: ["A child row whose foreign key has no parent does not error anywhere. It simply vanishes from inner joins, inflates nulls in left joins, and makes two dashboards disagree by exactly the orphan amount. Checking before load — or on extracts, where this tool works — catches the broken parent load, the late-arriving dimension, or the key-format mismatch (leading zeros, case, whitespace) while it is still cheap. Note that keys here are compared as trimmed text, which is precisely how format mismatches surface.", "The reverse direction matters less but is not useless: unreferenced parents are normal for dimensions, yet a sudden spike means a child load shrank. Duplicate parent keys are flagged separately, because they turn every join into a row multiplier."], list: ["Orphan child keys: fix the parent load or quarantine the rows.", "Unreferenced parents: usually fine; watch the trend, not the count.", "Duplicate parent keys: dedupe before joining, always.", "Null child keys: counted separately — decide if they are allowed."] },
        { h: "From paste to pipeline", p: ["The paste check is for triage and pre-load validation on extracts, capped at 50,000 rows per side and stated when truncated. For production, run the generated anti-join SQL in the warehouse, or encode the same rule as a dbt relationships test so it fails the build instead of a dashboard. Either way, alert on the orphan count trend: a slow leak and a sudden break need different responses."] }
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Parent and child</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Parent table name" type="text" value={v.parentTable} onChange={set("parentTable")} />
              <Field label="Child table name" type="text" value={v.childTable} onChange={set("childTable")} />
              <Field label="Parent key column" type="text" value={v.parentKey} onChange={set("parentKey")} />
              <Field label="Child key column" type="text" value={v.childKey} onChange={set("childKey")} />
            </div>
            <label className="block"><span className="text-sm font-medium text-ink">Parent CSV (header + rows)</span><textarea rows={6} value={v.parentCsv} onChange={set("parentCsv")} className={inputCls + " font-mono"} /></label>
            <label className="block"><span className="text-sm font-medium text-ink">Child CSV (header + rows)</span><textarea rows={6} value={v.childCsv} onChange={set("childCsv")} className={inputCls + " font-mono"} /></label>
            <p className="text-xs text-ink-faint">Cap: {MAX_ROWS.toLocaleString()} data rows per side, truncation reported. Keys compared as trimmed text.</p>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Integrity verdict</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (<>
              <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Orphan child rows</div>
                <div className="font-serif text-4xl font-semibold text-ink">{r.orphanRows.toLocaleString()}</div>
                <p className="mt-1 text-sm text-ink-muted">{r.verdict}</p>
              </div>
              <dl className="space-y-2 text-sm text-ink-muted">
                  <div className="flex justify-between"><dt>Parent / child rows</dt><dd className="font-mono text-ink">{`${r.parentRows.toLocaleString()} / ${r.childRows.toLocaleString()}`}</dd></div>
                  <div className="flex justify-between"><dt>Distinct parent / child keys</dt><dd className="font-mono text-ink">{`${r.distinctParentKeys.toLocaleString()} / ${r.distinctChildKeys.toLocaleString()}`}</dd></div>
                  <div className="flex justify-between"><dt>Orphan keys</dt><dd className="font-mono text-ink">{r.orphanKeys.length.toLocaleString()}</dd></div>
                  <div className="flex justify-between"><dt>Unreferenced parent keys</dt><dd className="font-mono text-ink">{r.unreferencedKeys.length.toLocaleString()}</dd></div>
                  <div className="flex justify-between"><dt>Null keys (parent / child)</dt><dd className="font-mono text-ink">{`${r.parentNulls} / ${r.childNulls}`}</dd></div>
                  <div className="flex justify-between"><dt>Duplicate parent keys</dt><dd className="font-mono text-ink">{r.duplicateParentKeys.length.toLocaleString()}</dd></div>
              </dl>
              {r.truncated && <p className="text-sm text-rust-700">Input truncated at the row cap — results cover a prefix. Use the SQL below for the full tables.</p>}
              {r.orphanSample.length > 0 && <p className="text-sm text-ink-muted">Orphan key sample: <span className="font-mono text-ink">{r.orphanSample.join(', ')}</span></p>}
              {r.unreferencedSample.length > 0 && <p className="text-sm text-ink-muted">Unreferenced sample: <span className="font-mono text-ink">{r.unreferencedSample.join(', ')}</span></p>}
              <CodeBlock code={r.sql} filename="referential-integrity.sql" />
            </>)}
          </div>
        </div>
        <RelatedLinks links={[
          { href: "/errors/postgres-foreign-key-violation-23503", label: "Foreign key violation 23503 (error guide)", why: "when the database does enforce it" },
          { href: "/glossary/data-quality", label: "Data quality (glossary)", why: "where integrity sits among the dimensions" },
          { href: "/tools/join-visualiser", label: "JOIN Visualiser", why: "see what orphans do to each join type" },
          { href: "/tools/dbt-tests-generator", label: "dbt Tests Generator", why: "encode this as a relationships test" },
        ]} />
      </div>
    </ToolPageShell>
  );
}
