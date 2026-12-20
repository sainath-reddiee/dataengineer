// src/pages/AzureFabricCapacityCalculatorPage.jsx (T3/T4 · E5) — staging, not yet integrated.
import { useMemo, useState } from 'react';
import { Gauge } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CopyButton, RelatedLinks, PrivacyNote, panelCls } from '@/components/tools/ToolWidgets';
import { computeFabricCapacity, FABRIC_STAMP } from '@/lib/tools/fabricCapacity';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: "What is a capacity unit?", a: "A capacity unit (CU in Microsoft Fabric, DWU in Synapse dedicated SQL pools) is the vendor’s abstract bundle of compute. Bigger capacities have more units and run concurrent workloads with less throttling. Because the unit is abstract, the only honest price input is your rate per unit-hour — which is why it is an editable field here." },
  { q: "How much does pausing actually save?", a: "Exactly the hours you do not rent: pausing 12 of 24 hours on working days only can cut compute by well over half versus always-on. The result panel shows your number. Storage, and any per-query or serverless charges outside the capacity, do not pause with it." },
  { q: "What is smoothing or throttling, in plain terms?", a: "Capacity systems may let short bursts borrow against future capacity, then slow work down if you stay over budget — smoothing the bill but stretching query times. If refreshes miss their window after a resize, you may be throttled rather than underpowered in the classic sense; check the capacity metrics before buying more units." },
  { q: "Reserved capacity or pay-as-you-go?", a: "Reserved wins when the capacity runs most hours of most days for the commitment term; pay-as-you-go plus aggressive pausing wins when usage is bursty or still being discovered. Enter your real reserved discount to compare — and remember a reservation you cannot pause your way out of is a fixed cost." },
  { q: "Does storage pause when capacity pauses?", a: "No. Stored data keeps billing while compute is paused, which is why storage is a separate editable line in this calculator. For lakehouse-style storage the amount is often small next to compute, but at multi-TB scale it deserves its own check." },
  { q: "Are these Microsoft’s current prices?", a: "No. Rates are editable starting points at list prices as of Dec 2026 — verify against your region, SKU and agreement, then overwrite them. This tool does the arithmetic; it does not quote Microsoft." },
];

const PRESETS = [
  { label: "F64 business hours", v: {"units": "64", "ratePerUnitHour": "0.18", "activeHoursPerDay": "12", "daysPerMonth": "22", "reservedDiscountPct": "0", "storageGb": "2000", "storageRate": "0.023"} },
  { label: "F8 always on", v: {"units": "8", "ratePerUnitHour": "0.18", "activeHoursPerDay": "24", "daysPerMonth": "30", "reservedDiscountPct": "0", "storageGb": "500", "storageRate": "0.023"} },
  { label: "Reserved + paused", v: {"units": "32", "ratePerUnitHour": "0.18", "activeHoursPerDay": "14", "daysPerMonth": "26", "reservedDiscountPct": "30", "storageGb": "1000", "storageRate": "0.023"} },
];

const usd = (x) => '$' + Number(x).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function AzureFabricCapacityCalculatorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample("azure-fabric-capacity-calculator", { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => computeFabricCapacity(v), [v]);
  const summary = r.errors?.length ? '' : `Fabric/Synapse capacity: ${v.units} units x ${usd(r.ratePerUnitHour)}/unit-hr, ${r.activeHoursMonth} active hrs/month = ${usd(r.total)}/month. Pause saving vs always-on: ${usd(r.pauseSaving)}/month. Rates editable — verify.`;

  return (
    <ToolPageShell
      slug="azure-fabric-capacity-calculator"
      name="Azure Fabric / Synapse Capacity Calculator"
      seoTitle="Azure Fabric Capacity Calculator — CU Cost, Pause Savings, Reserved Discount"
      seoDescription="Estimate Microsoft Fabric or Synapse capacity cost from capacity units, active hours and an editable rate. See pause/resume savings and reserved-discount effect."
      keywords="fabric capacity pricing calculator, f64 cost, azure synapse dwh cost, capacity units calculator, fabric pause savings"
      icon={Gauge}
      intro="Capacity billing rewards one behaviour above all: not running when nobody is querying. Enter your capacity units, an editable rate per unit-hour, and the hours the capacity is genuinely active — then see what pausing nights and weekends is worth."
      guide={[
        { h: "Pause first, resize second, reserve third", p: ["Capacity units are rented by the hour whether or not a query runs, so the cheapest capacity is the hour you do not buy. A capacity active 12 hours on 22 working days rents 264 hours a month; the same capacity left on rents roughly 720. That gap usually dwarfs what a one-step resize or a reserved commitment saves, which is why the pause schedule is the first lever to model and the always-on equivalent is shown next to every estimate.", "Pausing is not free of consequences: resume takes time, background jobs and refreshes must fit inside the active window, and some workloads smooth or throttle consumption in ways that make a too-small capacity feel slower than the unit count suggests. Model the schedule you can actually operate — including month-end and the analyst who runs queries at 9pm — not the one in the architecture diagram."], list: ["Idle nights/weekends: schedule pause/resume before anything else.", "Steady 24x7 load: reserved capacity is where the saving lives.", "Spiky load: a larger capacity paused aggressively can beat a small always-on one.", "Storage keeps billing while paused — it is a separate line here on purpose."] },
        { h: "Why the rate is a field, not a fact", p: ["Per-unit prices differ by SKU family, region, agreement and reservation term, and vendors revise them. The default rate is a starting point at list prices as of Dec 2026 — verify it against your Azure pricing page or bill and overwrite it. The same applies to the reserved discount: enter the discount your commitment actually gives, not a headline number."] }
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Your capacity</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Capacity units (CU / DWU)" type="number" min="0" step="any" value={v.units} onChange={set("units")} />
              <Field label="Rate ($/unit-hour)" type="number" min="0" step="any" value={v.ratePerUnitHour} onChange={set("ratePerUnitHour")} hint="Editable — your SKU/region" />
              <Field label="Active hours per day" type="number" min="0" step="any" value={v.activeHoursPerDay} onChange={set("activeHoursPerDay")} hint="24 = never pauses" />
              <Field label="Days per month" type="number" min="0" step="any" value={v.daysPerMonth} onChange={set("daysPerMonth")} />
              <Field label="Reserved discount (%)" type="number" min="0" step="any" value={v.reservedDiscountPct} onChange={set("reservedDiscountPct")} hint="0 if pay-as-you-go" />
              <Field label="Storage (GB, optional)" type="number" min="0" step="any" value={v.storageGb} onChange={set("storageGb")} />
              <Field label="Storage rate ($/GB-month)" type="number" min="0" step="any" value={v.storageRate} onChange={set("storageRate")} hint="Editable" />
            </div>
            <p className="text-xs text-ink-faint">{FABRIC_STAMP}</p>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Monthly estimate</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                  <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Compute + storage</div>
                  <div className="font-serif text-4xl font-semibold text-ink">{usd(r.total)}<span className="text-base text-ink-muted"> / month</span></div>
                  <p className="mt-1 text-sm text-ink-muted">{r.verdict}</p>
                </div>
                <dl className="space-y-2 text-sm text-ink-muted">
                  <div className="flex justify-between"><dt>Active hours / month</dt><dd className="font-mono text-ink">{r.activeHoursMonth.toLocaleString()}</dd></div>
                  <div className="flex justify-between"><dt>Compute before discount</dt><dd className="font-mono text-ink">{usd(r.grossCompute)}</dd></div>
                  <div className="flex justify-between"><dt>Reserved discount</dt><dd className="font-mono text-ink">{`-${usd(r.discount)}`}</dd></div>
                  <div className="flex justify-between"><dt>Storage</dt><dd className="font-mono text-ink">{usd(r.storage)}</dd></div>
                  <div className="flex justify-between"><dt>Always-on equivalent</dt><dd className="font-mono text-ink">{`${usd(r.alwaysOnTotal)}/mo`}</dd></div>
                  <div className="flex justify-between"><dt>Pause saving</dt><dd className="font-mono text-ink">{`${usd(r.pauseSaving)}/mo (${r.pauseSavingPct.toFixed(0)}% of compute)`}</dd></div>
                  <div className="flex justify-between"><dt>Annualised</dt><dd className="font-mono text-ink">{usd(r.annual)}</dd></div>
                </dl>
                <CopyButton text={summary} label="Copy summary" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: "/compare/microsoft-fabric-vs-snowflake", label: "Microsoft Fabric vs Snowflake", why: "the platform decision behind the capacity" },
          { href: "/compare/snowflake-vs-synapse", label: "Snowflake vs Synapse", why: "compare billing models, not just features" },
          { href: "/compare/ssis-vs-azure-data-factory", label: "SSIS vs Azure Data Factory", why: "the migration decision behind Fabric capacity" },
          { href: "/glossary/microsoft-fabric", label: "Microsoft Fabric (glossary)", why: "what the capacity actually runs" },
          { href: "/tools/cloud-data-warehouse-cost-comparison", label: "Warehouse Cost Comparison", why: "price the same workload elsewhere" },
        ]} />
      </div>
    </ToolPageShell>
  );
}
