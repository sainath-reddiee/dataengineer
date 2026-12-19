// src/pages/SnowpipeCostCalculatorPage.jsx
// B6: files/day + size + latency -> pipe cost estimate + sizing advice.
import { useMemo, useState } from 'react';
import { Gauge } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import useToolExample from '@/hooks/useToolExample';
import { estimateSnowpipe } from '@/lib/tools/sqlSnowflakeT2';
import {
  Field, Messages, RelatedLinks, Stat,
  inputCls, panelCls,
} from '@/components/tools/SqlSnowflakeT2ToolUi';

const BASE = {
  creditPrice: 2, creditsPer1000Files: 0.06, creditsPerGB: 0.5,
  creditsPerMillionRows: 0.5, rowsPerDay: 5000000, targetFileMB: 150,
  daysPerMonth: 30.44, copyWarehouseCreditsPerHour: 2,
  copyMinutesPerLoad: 4, copyLoadsPerDay: 24,
};
const PRESETS = [
  { id: 'small-files', label: 'Many small files', form: { ...BASE, filesPerDay: 288, avgFileMB: 8, latencyMinutes: 5, mode: 'auto-ingest' } },
  { id: 'well-sized', label: 'Well-sized files', form: { ...BASE, filesPerDay: 24, avgFileMB: 150, latencyMinutes: 30, mode: 'auto-ingest' } },
  { id: 'streaming', label: 'Snowpipe Streaming', form: { ...BASE, filesPerDay: 288, avgFileMB: 8, latencyMinutes: 1, mode: 'streaming', rowsPerDay: 10000000 } },
];

const FAQ = [
  {
    q: 'How does Snowpipe billing actually work?',
    a: 'Snowpipe runs on Snowflake-managed serverless compute, billed in credits for the compute used to load, with a per-file overhead component. There is no warehouse to size or suspend. Because rates and your contracted credit price vary, this calculator exposes every rate as an editable assumption — calibrate against SNOWFLAKE.ACCOUNT_USAGE.PIPE_USAGE_HISTORY after a trial.',
  },
  {
    q: 'What file size should I aim for?',
    a: 'The usual guidance is roughly 100-250 MB compressed per file. Much smaller and per-file overhead plus metadata churn dominate; much larger and load parallelism drops while a single bad file becomes expensive to retry. If your producer emits small files, consolidate upstream or land them and merge on a schedule.',
  },
  {
    q: 'Auto-ingest, REST API, or Snowpipe Streaming?',
    a: 'Auto-ingest when files already land in cloud storage and event notifications can trigger loads — least code. REST inserts when producers cannot write files, accepting that you own client retry and idempotency. Streaming when latency must be seconds and data arrives as rows via SDK, with cost following row throughput and channel count.',
  },
  {
    q: 'When is scheduled COPY INTO cheaper than Snowpipe?',
    a: 'When latency tolerance is an hour or more and loads are predictable. A warehouse you control, resumed for a few minutes per load and suspended after, often beats always-on serverless for batch shapes. The calculator estimates both from your assumptions so the comparison is explicit.',
  },
  {
    q: 'Why did my pipe cost spike without more data?',
    a: 'Usually file count, not bytes: a producer change that splits the same data into ten times as many files multiplies per-file overhead and load metadata. Watch files/day and average file size in PIPE_USAGE_HISTORY alongside credits.',
  },
  {
    q: 'Are the default rates Snowflake list prices?',
    a: 'No — they are editable example assumptions, stamped December 2026, chosen to make the arithmetic visible. Replace them with rates calibrated from your own pipe usage history and your contracted credit price before budgeting.',
  },
];

const money = (n) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`;

export default function SnowpipeCostCalculatorPage() {
  const [form, setForm] = useState(PRESETS[0].form);
  const [presetId, setPresetId] = useState('small-files');
  useToolExample('snowpipe-cost-calculator', {
    form: (patch) => setForm((s) => ({ ...s, ...patch })),
  });
  const set = (k) => (e) => { setPresetId(''); setForm((s) => ({ ...s, [k]: e.target.value })); };
  const result = useMemo(() => estimateSnowpipe(form), [form]);
  const est = result.estimate;
  const num = (label, key, hint) => (
    <Field label={label} hint={hint}>
      <input type="number" min="0" step="any" value={form[key]} onChange={set(key)} className={inputCls} />
    </Field>
  );

  return (
    <ToolPageShell
      slug="snowpipe-cost-calculator"
      name="Snowpipe File-Sizing & Cost Calculator"
      seoTitle="Snowpipe Cost Calculator 2026 - File Size, Per-File Overhead, COPY Comparison"
      seoDescription="Estimate Snowpipe cost from files per day and average file size, get consolidation advice, and compare against scheduled COPY INTO. Editable rates."
      keywords="snowpipe cost calculator, snowpipe file size 100mb, snowpipe per file overhead, snowpipe vs copy into cost, snowpipe streaming cost"
      icon={Gauge}
      intro="Files per day, average size and latency need in; a labelled Snowpipe cost estimate, file-consolidation advice, and the scheduled COPY INTO comparison out."
      updated="December 2026"
      presets={PRESETS.map((p) => ({
        id: p.id, label: p.label, active: presetId === p.id,
        onSelect: () => { setPresetId(p.id); setForm(p.form); },
      }))}
      guide={[
        {
          h: 'File size is the cost lever nobody budgets for',
          p: [
            'Snowpipe charges for serverless compute to load your data, with a per-file overhead on top — which makes file shape a pricing decision. The same 2 GB arriving as 288 eight-megabyte files costs materially more, and loads with more metadata churn, than the same bytes in a few dozen well-sized files. The usual guidance range is roughly 100-250 MB compressed per file: large enough that overhead is noise, small enough that loads parallelise and a corrupt file is cheap to retry. The calculator quantifies both shapes from your numbers so consolidation work can be justified in currency, not taste.',
            'Latency decides whether a pipe is even the right tool. Sub-five-minute freshness is Snowpipe territory; an hourly tolerance usually belongs to scheduled COPY INTO on a warehouse that resumes, loads and suspends under your control. The comparison estimate makes that explicit, because "we already have a pipe" is not an architecture. And if the requirement is genuinely seconds with row-level arrival, Snowpipe Streaming removes files from the picture entirely — cost then follows row throughput and channel count, and idle channels become the waste to watch.',
          ],
        },
        {
          h: 'Calibrate, do not trust defaults',
          p: [
            'Every rate on this page is an editable example assumption, stamped December 2026 — deliberately not presented as Snowflake list pricing, because contracted credit prices and workload shapes vary too much for a web page to quote your bill. The honest workflow is a trial week: run the pipe, read credits, files and bytes from PIPE_USAGE_HISTORY, solve for your effective per-file and per-GB rates, and put those back into the calculator. Then the consolidation and COPY comparisons are your numbers, defensible in a budget review.',
            'Watch the failure mode that spikes bills without more data: a producer change that splits output into many more, smaller files. Bytes stay flat, file count multiplies, overhead follows. Alerting on files per day and average file size catches it before the invoice does. The same discipline applies at the other extreme — multi-hundred-megabyte files reduce parallelism and make retries expensive, so splitting at source is sometimes the cheaper shape.',
          ],
          list: [
            'Aim for roughly 100-250 MB compressed files; consolidate small-file producers.',
            'Hour-plus latency: price scheduled COPY INTO before committing to a pipe.',
            'Seconds latency, row arrival: evaluate Snowpipe Streaming, watch idle channels.',
            'Calibrate rates from PIPE_USAGE_HISTORY; defaults here are examples, not quotes.',
          ],
        },
      ]}
      faq={FAQ}
      relatedReading={[
        { kind: 'How-to', title: 'How to Automate Ingestion with Snowpipe in Snowflake', href: '/how-to/how-to-automate-ingestion-with-snowpipe-in-snowflake' },
        { kind: 'Compare', title: 'Snowpipe vs Fivetran', href: '/compare/snowpipe-vs-fivetran' },
        { kind: 'Glossary', title: 'Snowpipe', href: '/glossary/snowpipe' },
      ]}
    >
      <div className={panelCls}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Mode">
            <select value={form.mode} onChange={set('mode')} className={inputCls}>
              <option value="auto-ingest">Snowpipe auto-ingest (files)</option>
              <option value="rest">Snowpipe REST inserts</option>
              <option value="streaming">Snowpipe Streaming (rows)</option>
            </select>
          </Field>
          {num('Files per day', 'filesPerDay')}
          {num('Average file size (MB, compressed)', 'avgFileMB')}
          {num('Latency requirement (minutes)', 'latencyMinutes', 'How fresh must loaded data be?')}
          {num('Rows per day (Streaming)', 'rowsPerDay')}
          {num('Target file size (MB)', 'targetFileMB', 'Consolidation target; 100-250 is the usual range.')}
          {num('Per-file overhead (credits / 1,000 files, editable)', 'creditsPer1000Files')}
          {num('Load compute (credits / GB, editable)', 'creditsPerGB')}
          {num('Streaming (credits / million rows, editable)', 'creditsPerMillionRows')}
          {num('Credit price (USD, editable)', 'creditPrice', 'Example rate only — verify against your contract.')}
          {num('COPY comparison: warehouse credits / hour', 'copyWarehouseCreditsPerHour')}
          {num('COPY comparison: minutes per load', 'copyMinutesPerLoad')}
          {num('COPY comparison: loads per day', 'copyLoadsPerDay')}
        </div>
        <p className="text-xs text-ink-faint">
          Rates are editable example assumptions, not quoted Snowflake list prices.
          Calibrate from PIPE_USAGE_HISTORY and verify your contracted credit rate.
          Assumptions checked December 2026.
        </p>
      </div>

      <Messages errors={result.errors} warnings={result.warnings} />

      {est && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Data volume" value={`${est.gbPerDay.toFixed(2)} GB/day`} note={`${est.filesPerMonth.toLocaleString()} files/month`} />
            <Stat label="Estimated monthly cost" value={money(est.monthlyCost)} note={`${est.monthlyCredits.toFixed(1)} credits/month`} />
            <Stat label="If consolidated" value={money(est.consolidatedMonthlyCost)} note={`~${est.consolidatedFilesPerDay.toLocaleString()} files/day at ${form.targetFileMB} MB`} />
            <Stat label="Scheduled COPY estimate" value={money(est.copyMonthlyCost)} note={`${est.copyCreditsPerDay.toFixed(2)} credits/day on your warehouse`} />
          </div>
          <div className="rounded-2xl border border-paper-500 bg-paper-50 p-5">
            <h2 className="mb-2 font-serif text-xl font-semibold text-ink">Cost breakdown (assumptions)</h2>
            <ul className="space-y-1 text-sm text-ink-muted">
              {est.breakdown.map((b) => (
                <li key={b.label}>{b.label}: {money(b.monthlyCost)}/month</li>
              ))}
            </ul>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">{est.note}</p>
          </div>
          {result.advice.length > 0 && (
            <div className="rounded-2xl border border-rust-200 bg-rust-50 p-5">
              <h2 className="font-serif text-xl font-semibold text-rust-700">Sizing & mode advice</h2>
              <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-muted">
                {result.advice.map((a) => <li key={a}>{a}</li>)}
              </ul>
            </div>
          )}
        </>
      )}

      <RelatedLinks
        links={[
          { to: '/how-to/how-to-automate-ingestion-with-snowpipe-in-snowflake', label: 'Automate Ingestion with Snowpipe', note: 'Stages, notifications and pipe setup step by step.' },
          { to: '/tools/snowflake-copy-into-generator', label: 'Snowflake COPY INTO Generator', note: 'The scheduled-batch alternative, generated.' },
          { to: '/tools/snowflake-cost-calculator', label: 'Snowflake Cost Calculator', note: 'Whole-account compute, storage and services estimate.' },
          { to: '/compare/snowpipe-vs-fivetran', label: 'Snowpipe vs Fivetran', note: 'Build-vs-buy ingestion, compared.' },
        ]}
      />
    </ToolPageShell>
  );
}
