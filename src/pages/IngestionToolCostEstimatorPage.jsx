// src/pages/IngestionToolCostEstimatorPage.jsx (T3/T4 · E6) — staging, not yet integrated.
import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CopyButton, RelatedLinks, PrivacyNote, panelCls } from '@/components/tools/ToolWidgets';
import { computeIngestionCost, INGESTION_STAMP } from '@/lib/tools/ingestionCost';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: "What is a monthly active row?", a: "In row-based ingestion pricing, roughly a distinct row that was inserted, updated or deleted in a month and therefore synced. The exact definition — deduplication, deletes, re-syncs — is vendor-specific and materially changes the bill, so read your contract definition before comparing quotes." },
  { q: "Why does my bill grow faster than my data?", a: "Because active rows track change, not size. A small table updated constantly, or a full-refresh sync re-sending everything daily, generates active rows far beyond its stored size. Incremental sync on a reliable updated-at column is usually the single biggest lever." },
  { q: "What engineer hours should I honestly enter for DIY?", a: "Setup plus a maintenance allowance: schema changes, API version bumps, backfill requests and incidents. A useful floor is a few hours per connector per month once in production, more for hostile APIs. If you enter zero, you are not comparing costs, you are comparing a bill against a hope." },
  { q: "Self-hosted open source vs fully DIY code?", a: "Self-hosting an open-source ingestion tool moves cost from licence to infrastructure and operations, which this calculator models as the DIY column. Fully hand-rolled pipelines add connector-building hours per source. Both belong on the same page as the managed quote." },
  { q: "When is managed worth it even if it costs more?", a: "When the connector is hard (complex auth, CDC, rate limits), when schema drift is frequent, or when the team’s hours are worth more elsewhere. Paying a premium for reliability is rational; paying it unknowingly is not." },
  { q: "Are these Fivetran or Airbyte prices?", a: "No. No named vendor’s price is asserted here. Rates are editable starting points at list prices as of Dec 2026 — verify and enter your quote or contract rate." },
];

const PRESETS = [
  { label: "Small team, few sources", v: {"marMillions": "5", "ratePerMillionMar": "120", "connectors": "8", "perConnectorMonthly": "0", "infraMonthly": "150", "engineerHoursMonth": "10", "hourlyRate": "60", "setupHours": "80", "amortiseMonths": "12"} },
  { label: "High volume", v: {"marMillions": "200", "ratePerMillionMar": "60", "connectors": "40", "perConnectorMonthly": "0", "infraMonthly": "800", "engineerHoursMonth": "30", "hourlyRate": "60", "setupHours": "200", "amortiseMonths": "12"} },
  { label: "Connector-heavy", v: {"marMillions": "20", "ratePerMillionMar": "100", "connectors": "60", "perConnectorMonthly": "25", "infraMonthly": "300", "engineerHoursMonth": "16", "hourlyRate": "55", "setupHours": "120", "amortiseMonths": "18"} },
];

const usd = (x) => '$' + Number(x).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function IngestionToolCostEstimatorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample("ingestion-tool-cost-estimator", { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => computeIngestionCost(v), [v]);
  const summary = r.errors?.length ? '' : `Ingestion cost: managed ${usd(r.managed)}/month vs DIY ${usd(r.diy)}/month at ${v.marMillions}M MAR and ${v.connectors} connectors. Break-even ~${r.breakEvenMarMillions?.toFixed(1)}M MAR. Rates editable — verify.`;

  return (
    <ToolPageShell
      slug="ingestion-tool-cost-estimator"
      name="Ingestion Tool Cost Estimator — Managed vs DIY"
      seoTitle="Ingestion Tool Cost Estimator — MAR Pricing vs Self-Hosted Pipelines"
      seoDescription="Compare managed ingestion pricing (monthly active rows + connectors) against self-hosted/DIY pipeline cost including engineer hours. Editable rates, break-even volume."
      keywords="fivetran pricing calculator, monthly active rows cost, airbyte self hosted cost, ingestion tool cost, elt connector pricing"
      icon={ArrowLeftRight}
      intro="Managed ingestion is priced on rows and connectors; DIY ingestion is priced in engineer hours, which is exactly the column vendor calculators leave out. Put both on one page with editable rates and see where the lines cross."
      guide={[
        { h: "The DIY column vendors never show", p: ["A managed connector bill is easy to see and easy to resent; the DIY alternative looks free because its costs hide in salaries. Honest comparison needs the hours: building the first version, then the long tail of schema drift, API changes, backfills, retries and the 2am page when a source changes its pagination. Enter those hours at a loaded rate and amortise setup over the period you will actually run the pipeline. If DIY still wins, it wins for real.", "Volume is the other trap. Row-based pricing punishes wide, chatty sources and full-refresh syncs; a source that re-sends its entire table daily can cost more than the warehouse it feeds. Before renegotiating, check whether incremental sync, column pruning or a lower sync frequency cuts active rows — that is often a bigger saving than switching vendors."], list: ["Few sources, low volume: managed usually wins once hours are counted.", "High volume, stable schemas: DIY or self-hosted usually wins.", "Long-tail sources with no connector: DIY is not a choice, it is the job.", "Regulated data that cannot leave your cloud: self-hosting may be mandatory."] },
        { h: "Monthly active rows is a defined term — yours may differ", p: ["Each vendor defines billable rows differently: deduplication windows, deleted rows, and what counts as \"active\" all vary, and rate cards change. Nothing here asserts a named vendor’s current price. Defaults are starting points at list prices as of Dec 2026 — verify, then enter your contracted rate and your vendor’s row definition."] }
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Volume and rates</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Monthly active rows (millions)" type="number" min="0" step="any" value={v.marMillions} onChange={set("marMillions")} />
              <Field label="Rate ($/1M active rows)" type="number" min="0" step="any" value={v.ratePerMillionMar} onChange={set("ratePerMillionMar")} hint="Editable — your contract" />
              <Field label="Connectors" type="number" min="0" step="any" value={v.connectors} onChange={set("connectors")} />
              <Field label="Per-connector fee ($/month)" type="number" min="0" step="any" value={v.perConnectorMonthly} onChange={set("perConnectorMonthly")} hint="0 if usage-only" />
              <Field label="DIY infra ($/month)" type="number" min="0" step="any" value={v.infraMonthly} onChange={set("infraMonthly")} hint="Compute, storage, orchestration" />
              <Field label="DIY engineer hours / month" type="number" min="0" step="any" value={v.engineerHoursMonth} onChange={set("engineerHoursMonth")} hint="Maintenance, incidents, schema drift" />
              <Field label="Loaded engineer rate ($/hour)" type="number" min="0" step="any" value={v.hourlyRate} onChange={set("hourlyRate")} />
              <Field label="DIY setup hours (one-off)" type="number" min="0" step="any" value={v.setupHours} onChange={set("setupHours")} />
              <Field label="Amortise setup over (months)" type="number" min="0" step="any" value={v.amortiseMonths} onChange={set("amortiseMonths")} />
            </div>
            <p className="text-xs text-ink-faint">{INGESTION_STAMP}</p>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Managed vs DIY</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                  <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Managed model</div>
                  <div className="font-serif text-4xl font-semibold text-ink">{usd(r.managed)}<span className="text-base text-ink-muted"> / month</span></div>
                  <p className="mt-1 text-sm text-ink-muted">{r.verdict}</p>
                </div>
                <dl className="space-y-2 text-sm text-ink-muted">
                  <div className="flex justify-between"><dt>Managed usage</dt><dd className="font-mono text-ink">{usd(r.managedUsage)}</dd></div>
                  <div className="flex justify-between"><dt>Managed connector fees</dt><dd className="font-mono text-ink">{usd(r.managedConnectors)}</dd></div>
                  <div className="flex justify-between"><dt>DIY run cost (infra + hours)</dt><dd className="font-mono text-ink">{usd(r.diyRun)}</dd></div>
                  <div className="flex justify-between"><dt>DIY setup, amortised</dt><dd className="font-mono text-ink">{usd(r.diySetupMonthly)}</dd></div>
                  <div className="flex justify-between"><dt>DIY total</dt><dd className="font-mono text-ink">{`${usd(r.diy)}/mo`}</dd></div>
                  <div className="flex justify-between"><dt>Difference (managed - DIY)</dt><dd className="font-mono text-ink">{usd(r.diff)}</dd></div>
                  {r.breakEvenMarMillions != null && <div className="flex justify-between"><dt>Break-even volume</dt><dd className="font-mono text-ink">{r.breakEvenMarMillions.toFixed(1)}M MAR</dd></div>}
                  <div className="flex justify-between"><dt>Annual managed / DIY</dt><dd className="font-mono text-ink">{`${usd(r.annualManaged)} / ${usd(r.annualDiy)}`}</dd></div>
                </dl>
                <CopyButton text={summary} label="Copy summary" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: "/compare/fivetran-vs-airbyte", label: "Fivetran vs Airbyte", why: "managed vs open-source, side by side" },
          { href: "/glossary/elt", label: "ELT (glossary)", why: "the pattern both models serve" },
          { href: "/glossary/fivetran", label: "Fivetran (glossary)", why: "what the managed model includes" },
          { href: "/tools/api-ingestion-code-generator", label: "API Ingestion Code Generator", why: "the DIY column, generated" },
        ]} />
      </div>
    </ToolPageShell>
  );
}
