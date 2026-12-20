// src/pages/StorageLifecycleSavingsCalculatorPage.jsx (T3/T4 · E7) — staging, not yet integrated.
import { useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls } from '@/components/tools/ToolWidgets';
import { computeStorageLifecycle, LIFECYCLE_STAMP } from '@/lib/tools/storageLifecycle';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: "How do I estimate the age distribution?", a: "Use storage inventory or access-log analysis grouped by last-access or creation month. A quick proxy: partition sizes by month for date-partitioned data. If you cannot measure access, start conservative — tier only data you are confident is cold, then tighten." },
  { q: "What are minimum storage durations?", a: "Cheaper classes typically bill a minimum number of days per object even if you delete or move it earlier, and some bill a minimum object size. Small, short-lived objects in cold tiers are a classic way to pay more for less. Compact small files before tiering them." },
  { q: "When does tiering lose money?", a: "When retrieval is frequent, when objects churn before minimum durations, or when most data is actually hot. The calculator shows it directly: if the saving line is negative at your retrieval volume, the policy is wrong for that dataset." },
  { q: "Intelligent tiering or lifecycle rules?", a: "Automatic tiering suits unknown or changing access patterns and removes rule-writing, for a per-object monitoring fee. Explicit lifecycle rules are cheaper and more predictable when the pattern is known — which, for partitioned lake data, it usually is." },
  { q: "Should I expire old data instead of archiving it?", a: "Often, yes — the cheapest archive is deletion, where retention rules allow it. Set an expiry in the policy only with the data owner’s agreement and legal-hold checks; savings are not a retention policy." },
  { q: "Are these S3, GCS or Azure prices?", a: "They are editable starting points at list prices as of Dec 2026 — verify and overwrite with your cloud and region. The policy skeleton uses S3-style class names; map them before applying elsewhere." },
];

const PRESETS = [
  { label: "Typical lake", v: {"totalGb": "50000", "pctHot": "20", "pctWarm": "30", "pctCold": "30", "pctArchive": "20", "rateHot": "0.023", "rateWarm": "0.0125", "rateCold": "0.004", "rateArchive": "0.00099", "retrievalGb": "100", "retrievalRate": "0.01", "warmAfterDays": "30", "coldAfterDays": "90", "archiveAfterDays": "180", "expireAfterDays": "0"} },
  { label: "Mostly cold logs", v: {"totalGb": "100000", "pctHot": "5", "pctWarm": "15", "pctCold": "40", "pctArchive": "40", "rateHot": "0.023", "rateWarm": "0.0125", "rateCold": "0.004", "rateArchive": "0.00099", "retrievalGb": "50", "retrievalRate": "0.01", "warmAfterDays": "14", "coldAfterDays": "60", "archiveAfterDays": "120", "expireAfterDays": "2555"} },
  { label: "Retrieval trap", v: {"totalGb": "10000", "pctHot": "40", "pctWarm": "30", "pctCold": "20", "pctArchive": "10", "rateHot": "0.023", "rateWarm": "0.0125", "rateCold": "0.004", "rateArchive": "0.00099", "retrievalGb": "4000", "retrievalRate": "0.03", "warmAfterDays": "30", "coldAfterDays": "90", "archiveAfterDays": "180", "expireAfterDays": "0"} },
];

const usd = (x) => '$' + Number(x).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function StorageLifecycleSavingsCalculatorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample("storage-lifecycle-savings-calculator", { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => computeStorageLifecycle(v), [v]);
  const summary = r.errors?.length ? '' : `Storage lifecycle: ${v.totalGb} GB tiered = ${usd(r.total)}/month vs ${usd(r.allHot)} all-hot, saving ${usd(r.saving)}/month (${usd(r.annualSaving)}/year). Rates editable — verify.`;

  return (
    <ToolPageShell
      slug="storage-lifecycle-savings-calculator"
      name="Storage Lifecycle & Tiering Savings Calculator"
      seoTitle="Storage Lifecycle Savings Calculator — Tiering Policy + Retrieval Trap"
      seoDescription="Model hot/warm/cold/archive tiering savings from your age distribution with editable rates, retrieval fees included, plus an S3-style lifecycle policy skeleton."
      keywords="s3 lifecycle policy savings calculator, storage tiering calculator, glacier savings, archive storage cost, lifecycle policy json"
      icon={Layers}
      intro="Most lake data is written once and read rarely, but billed at hot prices forever. Describe how your data ages, keep the rates editable, include retrieval — and get the saving plus a lifecycle policy skeleton to apply it."
      guide={[
        { h: "Age is a proxy; access is the truth", p: ["Lifecycle rules move objects by age because age is what the storage system knows. Savings only materialise if age predicts access — usually true for raw landing zones, logs and snapshots, often false for reference data and slowly-changing dimensions that are old and read daily. Estimate your percentages from access logs or inventory reports for a representative month, not from partition dates alone, and keep genuinely hot reference data out of the policy with a prefix filter.", "The second trap is the exit fee in disguise: retrieval charges and minimum storage durations. Data tiered to archive and then read back monthly, or deleted before its minimum duration, can cost more than it saved. That is why retrieval volume is a first-class input here rather than a footnote — run the retrieval-trap preset to see a policy that loses money."], list: ["Raw/landing zones: tier aggressively, they are re-read rarely.", "Curated marts: tier by partition age, keep recent months hot.", "Reference/dimension data: exclude by prefix, however old it is.", "Anything with a legal hold: expiry rules need sign-off, not just savings."] },
        { h: "Applying the policy skeleton", p: ["The result includes an S3-style lifecycle JSON with your transition days. Map the storage-class names to your cloud (GCS and Azure Blob use different class names and minimums), scope the prefix to one dataset first, and watch transition request charges and retrieval on the first month’s bill before rolling it across the lake. Rates here are editable starting points at list prices as of Dec 2026 — verify for your region."] }
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Age distribution & rates</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Total storage (GB)" type="number" min="0" step="any" value={v.totalGb} onChange={set("totalGb")} />
              <Field label="% hot (recent, read often)" type="number" min="0" step="any" value={v.pctHot} onChange={set("pctHot")} />
              <Field label="% warm (infrequent access)" type="number" min="0" step="any" value={v.pctWarm} onChange={set("pctWarm")} />
              <Field label="% cold (instant archive)" type="number" min="0" step="any" value={v.pctCold} onChange={set("pctCold")} />
              <Field label="% archive (deep archive)" type="number" min="0" step="any" value={v.pctArchive} onChange={set("pctArchive")} />
              <Field label="Hot rate ($/GB-month)" type="number" min="0" step="any" value={v.rateHot} onChange={set("rateHot")} hint="Editable" />
              <Field label="Warm rate ($/GB-month)" type="number" min="0" step="any" value={v.rateWarm} onChange={set("rateWarm")} hint="Editable" />
              <Field label="Cold rate ($/GB-month)" type="number" min="0" step="any" value={v.rateCold} onChange={set("rateCold")} hint="Editable" />
              <Field label="Archive rate ($/GB-month)" type="number" min="0" step="any" value={v.rateArchive} onChange={set("rateArchive")} hint="Editable" />
              <Field label="Retrieved from cold tiers (GB/month)" type="number" min="0" step="any" value={v.retrievalGb} onChange={set("retrievalGb")} />
              <Field label="Retrieval rate ($/GB)" type="number" min="0" step="any" value={v.retrievalRate} onChange={set("retrievalRate")} hint="Editable" />
              <Field label="Move to warm after (days)" type="number" min="0" step="any" value={v.warmAfterDays} onChange={set("warmAfterDays")} />
              <Field label="Move to cold after (days)" type="number" min="0" step="any" value={v.coldAfterDays} onChange={set("coldAfterDays")} />
              <Field label="Move to archive after (days)" type="number" min="0" step="any" value={v.archiveAfterDays} onChange={set("archiveAfterDays")} />
              <Field label="Expire after (days, 0 = never)" type="number" min="0" step="any" value={v.expireAfterDays} onChange={set("expireAfterDays")} />
            </div>
            <p className="text-xs text-ink-faint">{LIFECYCLE_STAMP}</p>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Tiering saving</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                  <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Tiered total</div>
                  <div className="font-serif text-4xl font-semibold text-ink">{usd(r.total)}<span className="text-base text-ink-muted"> / month</span></div>
                  <p className="mt-1 text-sm text-ink-muted">{r.verdict}</p>
                </div>
                <dl className="space-y-2 text-sm text-ink-muted">
                  {r.tiers.map((t) => (<div key={t.id} className="flex justify-between"><dt>{t.label} ({t.pct}%)</dt><dd className="font-mono text-ink">{Math.round(t.gb).toLocaleString()} GB · {usd(t.cost)}</dd></div>))}
                  <div className="flex justify-between"><dt>Retrieval fees</dt><dd className="font-mono text-ink">{usd(r.retrieval)}</dd></div>
                  <div className="flex justify-between"><dt>All-hot equivalent</dt><dd className="font-mono text-ink">{`${usd(r.allHot)}/mo`}</dd></div>
                  <div className="flex justify-between"><dt>Saving</dt><dd className="font-mono text-ink">{`${usd(r.saving)}/mo (${r.savingPct.toFixed(0)}%)`}</dd></div>
                  <div className="flex justify-between"><dt>Annual saving</dt><dd className="font-mono text-ink">{usd(r.annualSaving)}</dd></div>
                </dl>
                <CopyButton text={summary} label="Copy summary" />
                <h3 className="font-serif text-lg font-semibold text-ink">Lifecycle policy skeleton (S3-style)</h3>
                <CodeBlock code={r.policyJson} filename="lifecycle-policy.json" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: "/how-to/how-to-optimize-storage-costs-in-snowflake", label: "Optimise storage costs (how-to)", why: "the warehouse side of the same bill" },
          { href: "/glossary/object-storage", label: "Object storage (glossary)", why: "classes, tiers and minimums" },
          { href: "/tools/s3-storage-cost-calculator", label: "S3 Storage Cost Calculator", why: "price each class in detail" },
          { href: "/tools/parquet-storage-estimator", label: "Parquet Storage Estimator", why: "shrink the data before tiering it" },
        ]} />
      </div>
    </ToolPageShell>
  );
}
