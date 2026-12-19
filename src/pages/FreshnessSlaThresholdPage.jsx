// F5: Freshness SLA threshold calculator — thresholds from observed lag.
import { useMemo } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { Clock } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { computeFreshnessSla, formatMinutes, FRESHNESS_PRESETS } from '@/lib/tools/freshnessSla';
import { Field, PresetBar, ErrorBox, WarningList, OutputBlock, RelatedLinks, Stat, cardClass, inputClass, labelClass, usePrefill } from './dqSchemaShared';

const FAQ = [
  { q: 'Why not just set freshness to "2 hours" for an hourly pipeline?', a: 'Because a round number encodes no knowledge of your pipeline. If the upstream file lands 50 minutes after the hour on a normal day, a 2-hour threshold fires constantly and the team learns to ignore it; if it normally lands in 5 minutes, the same threshold lets a genuinely broken load hide for nearly two hours. Cadence plus observed lag percentile is the smallest formula that knows both facts.' },
  { q: 'What exactly is a "lag sample"?', a: 'For each run, the minutes between when the data should exist (period end, or the event timestamp of the newest record) and when it actually landed in the table. Pull them from your orchestrator history or from loaded_at minus period end in the warehouse. Paste at least 20; a month of daily runs or a few days of hourly runs is a good start.' },
  { q: 'Which percentiles should warn and error use?', a: 'p90 warn / p99 error is the sane default: warn fires on the worst 10% of normal runs (a "look when you get a chance" signal), error on the worst 1% (a page). The calculator converts those into expected alerts per month at your cadence — if warn would fire daily on a healthy pipeline, raise the percentile or require consecutive breaches before notifying anyone.' },
  { q: 'How are percentiles calculated?', a: 'Linear interpolation between closest ranks — the same method as Excel PERCENTILE.INC and numpy\'s default — so you can reproduce every number in a spreadsheet. Thresholds are then cadence + lag percentile, scaled by your buffer, and rounded up to an increment a human would configure (5 minutes at hourly scale, an hour at daily scale).' },
  { q: 'Should incident runs be in the samples?', a: 'Usually not. One six-hour outage in 24 samples drags p99 to "six hours is fine", which disables the alert for the next real incident. The tool warns when the worst lag is over 5× the median; exclude known incidents, set thresholds from normal behaviour, and let the error level catch the next outage.' },
  { q: 'dbt freshness or SodaCL — which output should I use?', a: 'dbt source freshness if the table is a dbt source and you want warn/error inside dbt build; SodaCL if the table is monitored outside dbt or you already run Soda scans. Both outputs here carry the same thresholds — the error level becomes the SodaCL freshness limit, since SodaCL checks are pass/fail unless you add warn thresholds in Soda Cloud.' },
];

export default function FreshnessSlaThresholdPage() {
  const [values, setValues] = usePrefill({ ...FRESHNESS_PRESETS.hourlyOrders });
  useToolExample('freshness-sla-threshold-calculator', { values: (patch) => setValues((s) => ({ ...s, ...patch })) });
  const set = (k) => (e) => setValues((s) => ({ ...s, [k]: e.target.value }));
  const result = useMemo(() => computeFreshnessSla(values), [values]);
  const ok = !result.errors.length;

  return (
    <ToolPageShell
      slug="freshness-sla-threshold-calculator"
      name="Freshness SLA Threshold Calculator — From Observed Lag, Not Round Numbers"
      seoTitle="Data Freshness SLA Threshold Calculator — Warn/Error From Lag Percentiles"
      seoDescription="Paste observed upstream lag samples plus pipeline cadence and get warn/error freshness thresholds from lag percentiles, an alert-fatigue check, and dbt source-freshness + SodaCL config."
      keywords="data freshness sla threshold, dbt source freshness warn_after error_after, freshness check threshold how to set, sodacl freshness"
      icon={Clock}
      intro="Set freshness thresholds from evidence: your cadence plus the lag your upstream actually exhibits, at percentiles you choose — with the expected alerts-per-month spelled out so the check does not cry wolf. Emits dbt source-freshness YAML and a SodaCL snippet."
      guide={[
        {
          h: 'The two numbers every threshold needs',
          p: [
            'A freshness check answers "how old is the newest data?" and pages when the answer crosses a line. That line only means something relative to two facts: how often data is supposed to arrive (cadence), and how late it normally is when it does (lag). An hourly pipeline whose file lands 10 minutes after the hour has a healthy data age oscillating between 10 and 70 minutes; a threshold below 70 minutes pages on schedule, and one at 4 hours notices a dead pipeline half a morning late.',
            'So the formula is cadence + lag percentile. The percentile is a policy choice about how much normal variation you tolerate before a human looks: p90 for a warn that lands in a channel, p99 for an error that pages. The buffer percentage is your explicit safety margin on top — visible and debatable, unlike the silent margin inside a round number.',
          ],
        },
        {
          h: 'Alert fatigue is arithmetic, not vibes',
          p: [
            'Percentiles have a price. Warn at p90 on a 15-minute pipeline means roughly 288 warn alerts a month from a perfectly healthy pipeline — the channel gets muted within a week, and the one real incident drowns in the noise it trained everyone to ignore. This calculator shows expected alerts per month before you ship the threshold; if the number embarrasses you, raise the percentile, warn on consecutive breaches only, or make warn a dashboard tile instead of a notification.',
            'The opposite failure is just as common: thresholds set from a month that included a major outage, so "error" means "worse than the worst day we have ever had". Exclude known incidents from the samples. Thresholds should describe normal behaviour tightly enough that abnormal behaviour is unmistakable.',
          ],
        },
        {
          h: 'After you set it',
          p: ['Re-measure quarterly, or after any upstream change — lag distributions drift as source systems grow. Track how often warn fires versus the predicted rate; a warn rate climbing above prediction is itself a signal that the upstream is degrading, weeks before it breaches error. And pair freshness with a row-count check: a load that lands on time with zero rows is fresh and useless.'],
        },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <PresetBar
          presets={Object.entries(FRESHNESS_PRESETS).map(([id, p]) => ({ id, label: p.label, values: p }))}
          onPick={(p) => setValues({ ...p.values })}
        />
        <ErrorBox errors={result.errors} />
        <section className={`${cardClass} space-y-4`} aria-label="Freshness inputs">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Cadence (minutes)" hint="60 hourly · 1440 daily · 15 for quarter-hourly" type="number" min="1" value={values.cadenceMinutes} onChange={set('cadenceMinutes')} />
            <Field label="Warn percentile" type="number" min="1" max="99" value={values.warnPercentile} onChange={set('warnPercentile')} />
            <Field label="Error percentile" type="number" min="1" max="100" value={values.errorPercentile} onChange={set('errorPercentile')} />
            <Field label="Buffer %" hint="Safety margin on cadence + lag" type="number" min="0" max="200" value={values.bufferPct} onChange={set('bufferPct')} />
            <Field label="Table (for generated config)" value={values.table} onChange={set('table')} />
            <Field label="Timestamp column" value={values.timestampColumn} onChange={set('timestampColumn')} />
          </div>
          <label className={labelClass}>
            Observed lag samples (minutes; suffixes m/h/d allowed, comma or space separated)
            <textarea rows={3} value={values.lagSamples} onChange={set('lagSamples')} className={`${inputClass} font-mono`} spellCheck={false} />
          </label>
        </section>

        {ok && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Warn after" value={formatMinutes(result.warnThreshold)} sub={`p${result.warnPercentile} lag ${formatMinutes(result.warnLag)} + cadence`} />
              <Stat label="Error after" value={formatMinutes(result.errorThreshold)} sub={`p${result.errorPercentile} lag ${formatMinutes(result.errorLag)} + cadence`} />
              <Stat label="Expected warns / month" value={`~${result.expectedWarnPerMonth < 10 ? result.expectedWarnPerMonth.toFixed(1) : Math.round(result.expectedWarnPerMonth)}`} sub="from normal variation alone" />
              <Stat label="Lag p50 / p95 / max" value={`${formatMinutes(result.stats.p50)} / ${formatMinutes(result.stats.p95)} / ${formatMinutes(result.stats.max)}`} sub={`${result.stats.count} samples`} />
            </div>
            <WarningList warnings={result.warnings} />
            <OutputBlock title="dbt source freshness (sources.yml)" text={result.dbtYaml} filename="sources-freshness.yml" />
            <OutputBlock title="SodaCL freshness check" text={result.sodaYaml} filename="checks-freshness.yml" />
          </>
        )}

        <RelatedLinks links={[
          { to: '/articles/data-freshness-sla-alert-design', label: 'Data freshness SLA & alert design', why: 'the practitioner essay behind this calculator' },
          { to: '/how-to/how-to-configure-source-freshness-in-dbt', label: 'How to configure source freshness in dbt', why: 'wiring the generated YAML into a project' },
          { to: '/glossary/freshness-sla', label: 'Freshness SLA (glossary)', why: 'definitions: cadence, lag, warn vs error' },
          { to: '/tools/sodacl-checks-generator', label: 'SodaCL Checks Generator', why: 'the full checks file around this threshold' },
          { to: '/tools/data-quality-rule-sql-generator', label: 'Data Quality Rule to SQL Generator', why: 'the same rule as failing-rows SQL' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
