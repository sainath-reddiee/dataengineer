// src/pages/AnomalyThresholdCalculatorPage.jsx (T3/T4 · F10) — staging, not yet integrated.
import { useMemo, useState } from 'react';
import { Sigma } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CopyButton, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { computeAnomalyThreshold } from '@/lib/tools/anomalyThreshold';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: "How many observations do I need?", a: "At least 5 to compute anything, 20 or more for a band worth alerting on, and ideally several full seasonal cycles. With a week of daily data you are estimating noise, not behaviour." },
  { q: "Z-score, IQR or MAD — which band?", a: "Z-score for clean, symmetric series where you want a known false-positive rate. IQR for a quick outlier fence. MAD-based robust band when the history already contains incidents or the metric is skewed — the common case in data quality monitoring." },
  { q: "What z threshold should I use?", a: "z=3 is a sane alert default; z=2 warns too often for paging but suits a dashboard annotation. Convert to false alarms at your check frequency before deciding: hourly checks at z=2 false-alarm roughly 2.3% of the time per side." },
  { q: "My metric grows every week. Now what?", a: "Threshold the change, not the level: paste week-over-week ratios or percentage changes, or compare against the same weekday last week. A fixed band around a growing mean eventually alerts on success." },
  { q: "What about one-sided alerts?", a: "Often right: row count collapsing matters, row count spiking may be a backfill. Use the low band for volume and freshness-style metrics, the high band for error rates, and both only where both directions are genuinely incidents." },
  { q: "Is my series uploaded?", a: "No. The statistics run in your browser; nothing you paste leaves the page." },
];

const PRESETS = [
  { label: "Daily row count", v: {"series": "102340\n99870\n101205\n104560\n100890\n67000\n68500\n103210\n102015\n101760\n105340\n100420\n99010\n102980", "zThreshold": "3", "iqrMultiplier": "1.5"} },
  { label: "Null % (skewed)", v: {"series": "0.4\n0.5\n0.3\n0.6\n0.4\n0.5\n4.8\n0.4\n0.3\n0.5\n0.6\n0.4\n0.5\n0.3", "zThreshold": "3", "iqrMultiplier": "1.5"} },
  { label: "Freshness minutes", v: {"series": "42\n38\n45\n51\n39\n44\n47\n120\n41\n43\n39\n46\n48\n40", "zThreshold": "2.5", "iqrMultiplier": "1.5"} },
];

export default function AnomalyThresholdCalculatorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample("anomaly-threshold-calculator", { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => computeAnomalyThreshold(v), [v]);

  return (
    <ToolPageShell
      slug="anomaly-threshold-calculator"
      name="Anomaly Threshold Calculator — Z-Score, IQR & MAD Bands"
      seoTitle="Anomaly Threshold Calculator — Z-Score and IQR Bands for Data Quality"
      seoDescription="Paste a metric series (row counts, null %, freshness) and get mean/std, median/IQR and robust MAD alert bands with a false-positive note. Free, in-browser."
      keywords="anomaly detection threshold calculator, z score threshold data quality, iqr outlier band, volume anomaly alert threshold"
      icon={Sigma}
      intro="Alert thresholds picked as round numbers either page constantly or sleep through real breaks. Paste the metric’s recent history and set the band from its actual distribution — three ways, with the false-positive cost stated."
      guide={[
        { h: "Three bands, three assumptions", p: ["The z-score band (mean plus or minus k standard deviations) assumes a roughly symmetric, well-behaved series — and it is corrupted by the very outliers you are hunting, because one huge day inflates the standard deviation and widens the band. The IQR band (quartiles plus or minus 1.5 times the interquartile range) ignores extremes by construction. The robust MAD band does the same with a scale estimate that behaves like a standard deviation on clean data. When mean and median disagree, this calculator says so and points at the robust band.", "Whichever band you choose, know its false-positive price. A z=3 band false-alarms on roughly 0.13% of normal observations per side — about once in 770 checks. Checked hourly, that is a false page every month from that one metric. Threshold choice is alert-budget choice."], list: ["Row counts: robust band; growth trends need detrending first.", "Null % / error rates: bounded metrics, watch the low side less.", "Freshness minutes: skewed by nature — median/MAD, not mean/std.", "Revenue-like metrics: seasonality first, statistics second."] },
        { h: "Seasonality will beat your statistics", p: ["A single band over a metric with weekly seasonality pages every Monday or sleeps through every Sunday. Paste a series that is already comparable — same weekday, or a ratio to expected — or set per-weekday thresholds from separate pastes. The same applies to growth: a steadily growing row count needs a band around the trend or a percentage-change series, not around a fixed mean. Statistics set the width; you supply the comparability."] }
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Metric history</h2>
            <label className="block"><span className="text-sm font-medium text-ink">Series (one number per line, or comma-separated)</span><textarea rows={10} value={v.series} onChange={set("series")} className={inputCls + " font-mono"} /></label>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Z threshold" type="number" value={v.zThreshold} onChange={set("zThreshold")} hint="3 = alert, 2 = warn" />
              <Field label="IQR multiplier" type="number" value={v.iqrMultiplier} onChange={set("iqrMultiplier")} hint="1.5 = standard fence" />
            </div>
            <p className="text-xs text-ink-faint">Paste comparable observations — same weekday, or detrended — or seasonality will dominate the band.</p>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Alert bands</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (<>
              <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Recommended warn band (robust)</div>
                <div className="font-serif text-3xl font-semibold text-ink">{r.recommended.warnLow.toFixed(2)} – {r.recommended.warnHigh.toFixed(2)}</div>
                <p className="mt-1 text-sm text-ink-muted">{r.verdict}</p>
              </div>
              <dl className="space-y-2 text-sm text-ink-muted">
                  <div className="flex justify-between"><dt>Observations</dt><dd className="font-mono text-ink">{r.n}</dd></div>
                  <div className="flex justify-between"><dt>Mean / std (population)</dt><dd className="font-mono text-ink">{`${r.mean.toFixed(2)} / ${r.stdPop.toFixed(2)}`}</dd></div>
                  <div className="flex justify-between"><dt>Median / IQR</dt><dd className="font-mono text-ink">{`${r.median.toFixed(2)} / ${r.iqr.toFixed(2)}`}</dd></div>
                  <div className="flex justify-between"><dt>Min – max</dt><dd className="font-mono text-ink">{`${r.min} – ${r.max}`}</dd></div>
                  <div className="flex justify-between"><dt>Z-score band</dt><dd className="font-mono text-ink">{`${r.bands.zLow.toFixed(2)} – ${r.bands.zHigh.toFixed(2)}`}</dd></div>
                  <div className="flex justify-between"><dt>IQR band</dt><dd className="font-mono text-ink">{`${r.bands.iqrLow.toFixed(2)} – ${r.bands.iqrHigh.toFixed(2)}`}</dd></div>
                  <div className="flex justify-between"><dt>Robust MAD band</dt><dd className="font-mono text-ink">{`${r.bands.robustLow.toFixed(2)} – ${r.bands.robustHigh.toFixed(2)}`}</dd></div>
                  <div className="flex justify-between"><dt>False-alarm rate per side</dt><dd className="font-mono text-ink">{`~${r.tailPct.toFixed(2)}% of normal checks`}</dd></div>
              </dl>
              {r.outliers.length > 0
                ? <p className="text-sm text-ink-muted">Outliers in history: <span className="font-mono text-ink">{r.outliers.map((o) => `#${o.index}=${o.value}`).join(', ')}</span></p>
                : <p className="text-sm text-ink-muted">No outliers in the pasted history at these thresholds.</p>}
              <CopyButton text={`Anomaly bands (n=${r.n}): warn ${r.recommended.warnLow.toFixed(2)}-${r.recommended.warnHigh.toFixed(2)} (robust), alert ${r.recommended.alertLow.toFixed(2)}-${r.recommended.alertHigh.toFixed(2)} (z).`} label="Copy thresholds" />
            </>)}
          </div>
        </div>
        <RelatedLinks links={[
          { href: "/glossary/anomaly-detection", label: "Anomaly detection (glossary)", why: "methods behind the bands" },
          { href: "/glossary/volume-anomaly", label: "Volume anomaly (glossary)", why: "the row-count case in depth" },
          { href: "/glossary/data-observability", label: "Data observability (glossary)", why: "where thresholds sit in monitoring" },
          { href: "/tools/freshness-sla-threshold-calculator", label: "Freshness SLA Threshold Calculator", why: "thresholds from observed lag" },
        ]} />
      </div>
    </ToolPageShell>
  );
}
