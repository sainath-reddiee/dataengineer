// src/pages/CloudEgressCostCalculatorPage.jsx (T3/T4 · E4) — staging, not yet integrated.
import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CopyButton, RelatedLinks, PrivacyNote, panelCls } from '@/components/tools/ToolWidgets';
import { computeEgress, EGRESS_STAMP } from '@/lib/tools/cloudEgress';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: "Why is egress charged when ingress is usually free?", a: "Providers price data leaving their network — to the internet or another region — while data coming in is typically unmetered, because egress is both a real network cost and a switching-cost lever. The practical consequence for data engineers: architecture decisions that move reads across boundaries have a meter running, decisions that move writes usually do not." },
  { q: "What counts as cross-region transfer?", a: "Replication between regions, cross-region reads of object storage, backup copies, and compute in one region querying storage in another. Same-region traffic between services is often free or cheap, which is why colocating compute with storage is the first fix to check before paying for replication tooling." },
  { q: "How do I find my real egress volume?", a: "Start with the billing export grouped by usage type for the last full month, then sanity-check against application logs: extract sizes multiplied by refresh frequency. Watch for the quiet multipliers — retries, full-refresh jobs that should be incremental, and dashboards auto-refreshing overnight for nobody." },
  { q: "When does replication beat paying egress?", a: "When read volume is high relative to change volume. The break-even line in the result is the egress volume where the two bills cross at your rates; comfortably above it, replicate, comfortably below it, pay per read. Freshness requirements can override the arithmetic — a replica that is an hour stale is wrong for some consumers at any price." },
  { q: "Does compression help?", a: "Yes, if you control both ends: transferring compressed Parquet instead of CSV or JSON can cut GB several-fold, and column pruning cuts it further. It does nothing for a consumer who insists on a full uncompressed extract, which is a contract conversation, not an engineering one." },
  { q: "Are these rates my provider’s current prices?", a: "No — they are editable starting points at list prices as of Dec 2026, and you should verify and overwrite them with your region pair, tier and any negotiated discount. The arithmetic is the product here; the rate card is yours." },
];

const PRESETS = [
  { label: "Partner feed", v: {"egressGb": "2000", "freeGb": "100", "egressRate": "0.09", "crossRegionGb": "500", "crossRegionRate": "0.02", "replicaGb": "0", "replicaStorageRate": "0.023", "syncGb": "0"} },
  { label: "Replica wins", v: {"egressGb": "20000", "freeGb": "100", "egressRate": "0.09", "crossRegionGb": "0", "crossRegionRate": "0.02", "replicaGb": "2000", "replicaStorageRate": "0.023", "syncGb": "300"} },
  { label: "Small cross-region", v: {"egressGb": "200", "freeGb": "100", "egressRate": "0.09", "crossRegionGb": "800", "crossRegionRate": "0.02", "replicaGb": "500", "replicaStorageRate": "0.023", "syncGb": "100"} },
];

const usd = (x) => '$' + Number(x).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function CloudEgressCostCalculatorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample("cloud-egress-cost-calculator", { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => computeEgress(v), [v]);
  const summary = r.errors?.length ? '' : `Cloud egress: ${v.egressGb} GB out + ${v.crossRegionGb} GB cross-region = ${usd(r.total)}/month (${usd(r.annual)}/year) at editable rates. ${r.verdict}`;

  return (
    <ToolPageShell
      slug="cloud-egress-cost-calculator"
      name="Cloud Egress & Cross-Region Transfer Calculator"
      seoTitle="Cloud Egress Cost Calculator — Replicate, Federate or Pay Transfer?"
      seoDescription="Price cloud egress and cross-region transfer with editable rates, then compare paying per read against replicating data near its consumers. Free, in-browser."
      keywords="cloud egress cost calculator, aws data transfer cost, cross region transfer cost, data egress pricing, replicate vs egress"
      icon={ArrowLeftRight}
      intro="Egress is the bill line nobody models until a dashboard, a partner feed or a second region starts reading across a boundary. Enter the GB you move and your editable rates; compare paying transfer on every read against keeping a replica near the consumers."
      guide={[
        { h: "Replicate, federate, or move the compute", p: ["Every cross-boundary read has three honest answers. Pay egress per read, which is fine at low volume and brutal when a BI tool refreshes the same extract every fifteen minutes. Replicate once and read locally, which trades a storage-plus-sync bill for transfer and adds a freshness question. Or move the compute to the data — query in place, share without copying, or run the job in the region where the data already lives. This calculator prices the first two so the third gets argued on numbers, not vibes.", "The input people understate is read volume, not data size. A 50 GB table read forty times a month by another region is 2 TB of transfer. Pull the number from your billing export or VPC/flow logs for a representative month, including retries and failed jobs, before trusting the verdict."], list: ["Reads are rare or one-off: pay egress, keep one copy of the truth.", "Reads are frequent and data changes slowly: replication usually wins.", "Reads are frequent and data changes fast: sync volume eats the saving — query in place.", "A partner or customer is the reader: egress is a pricing input, not an overhead."] },
        { h: "Rates are editable on purpose", p: ["Transfer pricing varies by cloud, region pair, direction, volume tier and negotiated discount, and it changes without much ceremony. The defaults here are starting points at list prices as of Dec 2026 — verify them against your provider pricing page and, better, your last bill, then type your real blended rate over them. A single blended $/GB from the bill is usually more truthful than reconstructing tiers."] }
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">What you move</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Egress to internet (GB/month)" type="number" min="0" step="any" value={v.egressGb} onChange={set("egressGb")} />
              <Field label="Free egress allowance (GB)" type="number" min="0" step="any" value={v.freeGb} onChange={set("freeGb")} hint="If your plan includes one" />
              <Field label="Egress rate ($/GB)" type="number" min="0" step="any" value={v.egressRate} onChange={set("egressRate")} hint="Editable — your region/plan" />
              <Field label="Cross-region transfer (GB/month)" type="number" min="0" step="any" value={v.crossRegionGb} onChange={set("crossRegionGb")} />
              <Field label="Cross-region rate ($/GB)" type="number" min="0" step="any" value={v.crossRegionRate} onChange={set("crossRegionRate")} hint="Editable" />
              <Field label="Replica size (GB, optional)" type="number" min="0" step="any" value={v.replicaGb} onChange={set("replicaGb")} hint="0 = no replica comparison" />
              <Field label="Replica storage ($/GB-month)" type="number" min="0" step="any" value={v.replicaStorageRate} onChange={set("replicaStorageRate")} hint="Editable" />
              <Field label="Replica sync (GB/month)" type="number" min="0" step="any" value={v.syncGb} onChange={set("syncGb")} hint="Change volume, at cross-region rate" />
            </div>
            <p className="text-xs text-ink-faint">{EGRESS_STAMP}</p>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Transfer bill</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                  <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Egress + cross-region</div>
                  <div className="font-serif text-4xl font-semibold text-ink">{usd(r.total)}<span className="text-base text-ink-muted"> / month</span></div>
                  <p className="mt-1 text-sm text-ink-muted">{r.verdict}</p>
                </div>
                <dl className="space-y-2 text-sm text-ink-muted">
                  <div className="flex justify-between"><dt>Billable egress</dt><dd className="font-mono text-ink">{`${r.billableEgressGb.toLocaleString()} GB · ${usd(r.egressCost)}`}</dd></div>
                  <div className="flex justify-between"><dt>Cross-region</dt><dd className="font-mono text-ink">{`${r.crossRegionGb.toLocaleString()} GB · ${usd(r.crossRegionCost)}`}</dd></div>
                  <div className="flex justify-between"><dt>Annualised</dt><dd className="font-mono text-ink">{usd(r.annual)}</dd></div>
                  <div className="flex justify-between"><dt>Effective cost per TB egress</dt><dd className="font-mono text-ink">{usd(r.costPerTbEgress)}</dd></div>
                  {r.replicaGb > 0 && <div className="flex justify-between"><dt>Replica alternative (storage + sync)</dt><dd className="font-mono text-ink">{usd(r.replicaTotal)}/mo</dd></div>}
                  {r.breakEvenEgressGb != null && <div className="flex justify-between"><dt>Replica break-even egress</dt><dd className="font-mono text-ink">{Math.round(r.breakEvenEgressGb).toLocaleString()} GB/mo</dd></div>}
                </dl>
                <CopyButton text={summary} label="Copy summary" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: "/glossary/secure-data-sharing", label: "Secure data sharing (glossary)", why: "share without copying — the third option" },
          { href: "/glossary/object-storage", label: "Object storage (glossary)", why: "where the replica would live" },
          { href: "/tools/s3-storage-cost-calculator", label: "S3 Storage Cost Calculator", why: "price the storage side properly" },
          { href: "/tools/pipeline-cost-per-run-calculator", label: "Pipeline Cost-per-Run Calculator", why: "fold transfer into true unit cost" },
        ]} />
      </div>
    </ToolPageShell>
  );
}
