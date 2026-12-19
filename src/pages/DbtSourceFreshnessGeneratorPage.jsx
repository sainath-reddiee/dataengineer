// C4 — dbt Source Freshness Config Generator. Thresholds derived from
// cadence + lag. 100% client-side; URL params prefill the form.
import { useMemo } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { Timer } from 'lucide-react';
import ToolPageShell, { ToolWorkbench, ToolOutputPanel, CopyTextButton } from '@/components/tools/ToolPageShell';
import { TextField, NumberField, Messages, StatGrid, usePrefilledState } from '@/components/tools/DbtAirflowCostToolBits';
import { generateDbtFreshness } from '@/lib/tools/dbtFreshness';

const DEFAULTS = {
  sourceName: 'raw', tableName: 'orders', database: '', schema: 'raw',
  loadedAtField: '_loaded_at', loadedAtQuery: '', filter: '',
  cadenceMinutes: '60', upstreamLagMinutes: '15',
  warnAfterMinutes: '', errorAfterMinutes: '',
};
const PRESETS = [
  { id: 'hourly', label: 'Hourly source', values: DEFAULTS },
  { id: 'daily', label: 'Daily vendor drop', values: { ...DEFAULTS, sourceName: 'vendor', tableName: 'daily_sales', schema: 'landing', loadedAtField: 'ingested_at', cadenceMinutes: '1440', upstreamLagMinutes: '360' } },
  { id: 'stream', label: 'Near-real-time (5 min)', values: { ...DEFAULTS, sourceName: 'events', tableName: 'clickstream', loadedAtField: 'event_ts', cadenceMinutes: '5', upstreamLagMinutes: '2' } },
];
const FAQ = [
  { q: 'What do warn_after and error_after actually compare against?', a: 'dbt runs max(loaded_at_field) on the source table and compares its age to your thresholds at check time. Younger than warn_after is a pass, between warn and error is a warning, older than error_after fails. It measures the newest row you have, not whether the pipeline ran — a loader that runs on time but loads zero rows still goes stale, which is exactly the failure you want caught.' },
  { q: 'How should I pick thresholds without guessing?', a: 'Derive them from the cadence. If data lands hourly with about 15 minutes of upstream lag, the newest row is normally under 75 minutes old, so warn at 75 minutes and error one full cycle later at 135. Round numbers like "warn 12 hours, error 24" on an hourly source mean you detect a dead pipeline half a day late.' },
  { q: 'loaded_at_field or loaded_at_query?', a: 'Prefer loaded_at_field: a real ingestion timestamp column is cheap to max() and unambiguous. Use loaded_at_query when the signal lives elsewhere — a load-audit table, a file-name date, or max(updated_at) across partitions. The query must return exactly one timestamp. Avoid business timestamps like order_date: a quiet Sunday with no orders looks like a broken pipeline.' },
  { q: 'Why does freshness pass but the data is still wrong?', a: 'Freshness only proves recency, not completeness or correctness. A partial load, a duplicated batch, or a schema change all pass freshness. Pair it with row-count/volume checks and dbt tests on grain and accepted values; freshness is the smoke alarm, not the fire investigation.' },
  { q: 'How often should dbt source freshness run?', a: 'At least twice per cadence, or the check interval becomes your detection lag. An hourly source checked every 6 hours has a 6-hour blind spot no threshold can fix. Schedule it in the orchestrator next to the load, and alert on error_after, ticket on warn_after.' },
  { q: 'What does the freshness filter do, and when is it dangerous?', a: 'The filter adds a WHERE clause to the max(loaded_at) scan, which saves cost on huge partitioned tables. It is dangerous when the filter window is narrower than error_after: the newest partition falls outside the filter, max() returns an old timestamp, and dbt reports stale data that is actually fresh. Keep the window comfortably wider than error_after.' },
];

export default function DbtSourceFreshnessGeneratorPage() {
  const [form, setForm] = usePrefilledState(DEFAULTS);
  useToolExample('dbt-source-freshness-config-generator', { form: (patch) => setForm((s) => ({ ...s, ...patch })) });
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const result = useMemo(() => generateDbtFreshness(form), [form]);
  const s = result.summary;
  return (
    <ToolPageShell
      slug="dbt-source-freshness-config-generator"
      name="dbt Source Freshness Config Generator"
      seoTitle="dbt Source Freshness Generator — warn_after & error_after from Cadence"
      seoDescription="Generate the dbt sources.yml freshness block with warn_after and error_after derived from pipeline cadence and upstream lag, not guessed. Free, in-browser."
      keywords="dbt source freshness, warn_after error_after, loaded_at_field, dbt freshness sla, sources.yml freshness"
      icon={Timer}
      intro="Freshness thresholds copied from a blog post detect outages hours late. This generator derives warn_after and error_after from how often your source actually lands and how late it normally is, then emits the sources.yml block and the command to check it."
      presets={PRESETS.map((p) => ({ id: p.id, label: p.label, active: false, onSelect: () => setForm(p.values) }))}
      guide={[
        { h: 'The task moment: a dashboard is stale and nobody was paged', p: [
          'Source freshness is the cheapest data-quality check in dbt and the one most often configured by vibes. Someone copies warn_after 12 hours, error_after 24 hours from the docs example onto an hourly source, and the first real outage is discovered by a stakeholder, not an alert. The thresholds were not wrong as YAML; they were wrong as arithmetic, because they ignored the cadence of the pipeline they guarded.',
          'The derivation here is deliberately boring. If data lands every 60 minutes and typically arrives 15 minutes after the hour, the newest row is normally at most 75 minutes old — that is warn_after. One more missed cycle, 135 minutes, is error_after: the pipeline has now failed twice, which is a page, not a ticket. Change the cadence to daily with a six-hour vendor lag and the same logic gives warn at 30 hours, error at 54 — numbers no round-number guess would produce, and numbers you can defend in an SLA review.',
        ] },
        { h: 'Choosing the loaded-at signal', p: [
          'Freshness is only as honest as its timestamp. An ingestion column written by your loader (_loaded_at, ingested_at) measures arrival. A business timestamp (order_date, event_ts) measures activity, and conflates a quiet day with a broken pipeline. If no ingestion column exists, loaded_at_query can read a load-audit table or a manifest — but treat adding the column as the real fix, because every downstream freshness and incremental decision gets easier with it.',
        ], list: [
          'Warn = cadence + typical lag; error = warn + one cadence. Override only with observed lag data.',
          'Run the check at least twice per cadence, or detection lag swallows the thresholds.',
          'Alert on error, ticket on warn — paging on warn trains people to ignore both.',
          'Pair freshness with volume and grain tests; recency is not correctness.',
        ] },
        { h: 'When not to use source freshness', p: [
          'If the source is append-only with backfills rewriting old partitions, max(loaded_at) can look fresh while history is being silently restated — you need reconciliation checks, not freshness. And if upstream has no reliable cadence at all (ad-hoc file drops), a threshold is theatre: monitor arrival events instead and set the SLA on the consumer side with the pipeline SLA calculator.',
        ] },
      ]}
      formula={{ title: 'Threshold derivation', code: 'warn_after  = cadence + typical upstream lag\nerror_after = warn_after + cadence   (one extra missed cycle)\n\nexample: 60m cadence + 15m lag -> warn 75m, error 135m', note: 'Worst-case data age when error trips is error_after + cadence, because the newest row describes the previous cycle.' }}
      assumptions={[
        { label: 'Cadence', defaultValue: '60 minutes', changeWhen: 'Your upstream lands on a different schedule — this is the single most important input.' },
        { label: 'Upstream lag', defaultValue: '15 minutes', changeWhen: 'You have observed arrival times; use a p90, not the average.' },
        { label: 'Overrides', defaultValue: 'Blank (derived)', changeWhen: 'A contractual SLA fixes the thresholds regardless of cadence.' },
      ]}
      examples={[
        { tag: 'Hourly', title: 'Orders landing hourly, 15m lag', body: 'Cadence 60m, lag 15m.', result: 'warn 75m, error 135m', resultNote: 'A dead loader pages within about two cycles.' },
        { tag: 'Daily', title: 'Vendor drop, 6h lag', body: 'Cadence 1440m, lag 360m.', result: 'warn 30h, error 54h', resultNote: 'Emitted as count/period pairs dbt accepts (30 hour / 54 hour).' },
        { tag: 'Streaming-ish', title: '5-minute micro-batch', body: 'Cadence 5m, lag 2m.', result: 'warn 7m, error 12m', resultNote: 'Check freshness every 2–3 minutes or detection lags the threshold.' },
      ]}
      faq={FAQ}
      relatedReading={[
        { kind: 'Article', title: 'Data Freshness SLAs That People Trust', href: '/articles/data-freshness-sla-alert-design', meta: 'Thresholds & alert fatigue' },
        { kind: 'How-to', title: 'How to Configure Source Freshness in dbt', href: '/how-to/how-to-configure-source-freshness-in-dbt' },
        { kind: 'Glossary', title: 'Freshness SLA', href: '/glossary/freshness-sla' },
        { kind: 'Errors', title: 'dbt Source Freshness Failure', href: '/errors/dbt-source-freshness-failure' },
      ]}
    >
      <ToolWorkbench
        inputTitle="Your source"
        inputs={<>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Source name" value={form.sourceName} onChange={set('sourceName')} mono />
            <TextField label="Table name" value={form.tableName} onChange={set('tableName')} mono />
            <TextField label="Database (optional)" value={form.database} onChange={set('database')} mono />
            <TextField label="Schema (optional)" value={form.schema} onChange={set('schema')} mono />
            <TextField label="loaded_at_field" hint="Ingestion timestamp column." value={form.loadedAtField} onChange={set('loadedAtField')} mono />
            <TextField label="loaded_at_query (instead of field)" value={form.loadedAtQuery} onChange={set('loadedAtQuery')} mono placeholder="select max(loaded_at) from audit.loads" />
            <NumberField label="Cadence (minutes)" hint="How often upstream lands data." value={form.cadenceMinutes} onChange={set('cadenceMinutes')} min="1" />
            <NumberField label="Typical upstream lag (minutes)" value={form.upstreamLagMinutes} onChange={set('upstreamLagMinutes')} min="0" />
            <NumberField label="warn_after override (minutes, optional)" value={form.warnAfterMinutes} onChange={set('warnAfterMinutes')} min="1" />
            <NumberField label="error_after override (minutes, optional)" value={form.errorAfterMinutes} onChange={set('errorAfterMinutes')} min="1" />
          </div>
          <TextField label="Freshness filter (optional)" hint="WHERE clause for the max() scan; keep wider than error_after." value={form.filter} onChange={set('filter')} mono placeholder="_loaded_at > current_date - 3" />
          <Messages errors={result.errors} warnings={result.warnings} />
        </>}
        output={
          <ToolOutputPanel
            title="sources.yml freshness block"
            headline={s ? `warn ${s.warnLabel} · error ${s.errorLabel}` : 'Fix the inputs'}
            subline={s ? (s.derived ? 'Derived from cadence + lag.' : 'Using your overrides.') : undefined}
            actions={<>
              <CopyTextButton label="Copy YAML" getText={() => result.yaml} />
              <CopyTextButton label="Copy check command" getText={() => result.command} />
            </>}
          >
            {s && <StatGrid stats={[
              { value: s.warnLabel, label: 'warn_after — newest row older than this warns' },
              { value: s.errorLabel, label: 'error_after — older than this fails the check' },
              { value: `${s.maxDataAgeAtErrorMinutes} min`, label: 'Worst-case data age when error trips (error + cadence)' },
            ]} />}
            {s && <p className="text-sm text-[#B8B0A0]">{s.checkAdvice}</p>}
            <pre className="max-h-96 overflow-auto whitespace-pre rounded-xl bg-black/30 p-4 font-mono text-xs leading-relaxed text-[#EDE6D6]">{result.yaml || '# Fix the errors and the YAML will appear here.'}</pre>
            {result.command && <pre className="overflow-auto whitespace-pre rounded-xl bg-black/30 p-4 font-mono text-xs text-[#EDE6D6]">{result.command}</pre>}
          </ToolOutputPanel>
        }
      />
    </ToolPageShell>
  );
}
