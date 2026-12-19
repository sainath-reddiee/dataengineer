// D4 — Pipeline SLA / Freshness Deadline Calculator. DST-correct,
// business-hours aware. 100% client-side; URL params prefill.
import { useMemo } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { Gauge } from 'lucide-react';
import ToolPageShell, { ToolWorkbench, ToolOutputPanel, CopyTextButton } from '@/components/tools/ToolPageShell';
import { TextField, NumberField, CheckField, Messages, StatGrid, usePrefilledState } from '@/components/tools/DbtAirflowCostToolBits';
import { computePipelineSla } from '@/lib/tools/pipelineSla';

const DEFAULTS = {
  date: '2026-12-21', startTime: '05:00', timeZone: 'Asia/Kolkata',
  upstreamLagMinutes: '30', durationMinutes: '90', bufferMinutes: '30',
  alertLeadMinutes: '60, 15', targetTime: '08:00',
  businessHoursOnly: false, businessStart: '09:00', businessEnd: '18:00',
};
const PRESETS = [
  { id: 'morning', label: 'Morning batch (IST)', values: DEFAULTS },
  { id: 'dst', label: 'DST spring-forward start (New York)', values: { ...DEFAULTS, date: '2026-03-08', startTime: '02:30', timeZone: 'America/New_York', upstreamLagMinutes: '0', durationMinutes: '60', bufferMinutes: '15', targetTime: '' } },
  { id: 'biz', label: 'Business-hours SLA (weekend roll)', values: { ...DEFAULTS, date: '2026-12-19', businessHoursOnly: true, targetTime: '' } },
];
const FAQ = [
  { q: 'What should the buffer actually cover?', a: 'Normal variance: a slow upstream day, one retry, warehouse queueing. Size it from observed p95 finish times minus median, not from optimism. A buffer that is consumed every day is not a buffer, it is an understated duration — move it into the duration and re-derive the deadline honestly.' },
  { q: 'Deadline or freshness threshold — which do I publish?', a: 'Publish the deadline to consumers ("data ready by 07:30 IST") and enforce it with freshness thresholds internally. The calculator hands off both: warn_after at the expected-finish age and error_after at the deadline age, ready to paste into the dbt freshness generator. Consumers plan around clock times; systems alert on ages.' },
  { q: 'How do alert lead times avoid alert fatigue?', a: 'One early warning while recovery is still possible (60 minutes out: check upstream), one late warning when the deadline is at risk (15 minutes: notify consumers). Alerting at the deadline itself only documents the miss. If an alert fires weekly without action, the threshold or the pipeline is wrong — fix one of them.' },
  { q: 'Why does my checker cron drift twice a year?', a: 'Because cron hours are wall-clock in the scheduler timezone, and many schedulers run UTC. A 07:30 America/New_York deadline is 11:30 UTC in summer and 12:30 UTC in winter. Either run the checker in a timezone-aware scheduler (Airflow timetables accept a tz) or have the checker compute the deadline from the date instead of hard-coding an hour.' },
  { q: 'What happens when the start time falls in a DST gap?', a: 'On spring-forward day, 02:30 does not exist in New York; schedulers fire at the first valid instant after the gap, effectively 03:00 EDT. The calculator shifts the same way and warns, so the deadline you publish matches the run that actually happens. On fall-back day the repeated hour is taken once, at its first occurrence.' },
  { q: 'Should deadlines roll to business hours?', a: 'Only if consumers genuinely do not act outside them, and say so in the SLA. A Saturday 07:30 deadline that silently means Monday 09:00 will burn trust the first weekend someone does care. Rolling is a policy decision; the calculator makes its effect visible before you commit to it.' },
];

export default function PipelineSlaDeadlineCalculatorPage() {
  const [form, setForm] = usePrefilledState(DEFAULTS);
  useToolExample('pipeline-sla-freshness-deadline-calculator', { form: (patch) => setForm((s) => ({ ...s, ...patch })) });
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const result = useMemo(() => computePipelineSla(form), [form]);
  const s = result.summary;
  return (
    <ToolPageShell
      slug="pipeline-sla-freshness-deadline-calculator"
      name="Pipeline SLA / Freshness Deadline Calculator"
      seoTitle="Pipeline SLA Calculator — Freshness Deadline, Alerts & Checker Cron"
      seoDescription="Turn start time, upstream lag, duration and buffer into a defensible pipeline SLA deadline with alert times, latest safe start and checker cron. DST and business-hours aware."
      keywords="data pipeline sla calculator, freshness deadline, pipeline sla alert, data freshness sla threshold, airflow sla"
      icon={Gauge}
      intro="An SLA deadline is arithmetic, not aspiration: start, plus upstream lag, plus honest duration, plus buffer. This calculator does that arithmetic in the right timezone — DST included — and gives you alert times, the latest safe start, and the freshness thresholds to enforce it."
      presets={PRESETS.map((p) => ({ id: p.id, label: p.label, active: false, onSelect: () => setForm(p.values) }))}
      guide={[
        { h: 'The task moment: "data by 8am" — says who, based on what?', p: [
          'Most pipeline SLAs are negotiated backwards from a stakeholder\'s meeting time, with no arithmetic connecting the promise to the pipeline. Then the first slow upstream day breaks a deadline that was never achievable, and the team learns to ignore SLA alerts entirely. The fix is to derive the deadline forwards: when the pipeline starts, how long upstream normally takes to land, how long the pipeline runs at p95, and how much buffer variance honestly needs. If that sum lands after the meeting, you have a scheduling conversation, not an alerting one.',
          'The reverse calculation matters just as much. Given a target deadline, the latest safe start tells you whether moving the schedule earlier actually buys safety or just moves the idle waiting. Slack is shown explicitly, including negative slack, because a plan that misses its target before anything goes wrong should say so in red, not in a post-mortem.',
        ] },
        { h: 'Timezones and DST are where deadlines go to die', p: [
          'A 05:00 IST start with a 150-minute window is a 07:30 IST deadline and a 02:00 UTC deadline — until the pipeline moves to a US region and DST starts moving the UTC equivalent twice a year. Start times inside the spring-forward gap do not exist; repeated fall-back hours exist twice. The calculator resolves both the way schedulers do, flags them, and warns that a hard-coded checker cron in UTC will drift across DST unless the scheduler is timezone-aware.',
        ], list: [
          'Duration = p95 runtime. Median-based SLAs breach every other week by construction.',
          'Two alerts: one while recovery is possible, one when consumers must be told.',
          'Publish clock-time deadlines to consumers; enforce age thresholds in dbt freshness.',
          'Business-hours rolling is policy — publish it, never hide it.',
        ] },
        { h: 'When a deadline is the wrong promise', p: [
          'Streaming and micro-batch pipelines should promise freshness age ("data at most 15 minutes old"), not a daily clock deadline. Ad-hoc sources with no cadence cannot promise either; promise a notification on arrival instead. A deadline calculator cannot rescue an SLA whose inputs nobody controls — it can only make that visible early, which is the point.',
        ] },
      ]}
      formula={{ title: 'Deadline arithmetic', code: 'deadline = start + upstream lag + duration (p95) + buffer\nlatest safe start = target - (lag + duration + buffer)\n\nexample: 05:00 IST + 30m lag + 90m run + 30m buffer = 07:30 IST', note: 'All arithmetic is elapsed-time correct across DST; wall-clock labels are shown in the chosen timezone with UTC offset.' }}
      assumptions={[
        { label: 'Duration', defaultValue: '90 minutes', changeWhen: 'Replace with your observed p95 runtime.' },
        { label: 'Buffer', defaultValue: '30 minutes', changeWhen: 'Size from p95-minus-median finish variance.' },
        { label: 'Business hours', defaultValue: 'Off (24×7 deadline)', changeWhen: 'Consumers only act in business windows — and the SLA says so.' },
      ]}
      examples={[
        { tag: 'Morning batch', title: '05:00 IST start, 08:00 target', body: '30m lag, 90m duration, 30m buffer.', result: 'Deadline 07:30 IST, 30m slack', resultNote: 'Latest safe start 05:30 IST.' },
        { tag: 'DST', title: '02:30 New York, spring-forward', body: 'Mar 8 2026 start inside the gap, 60m run, 15m buffer.', result: 'Starts 03:00 EDT, deadline 04:15 EDT', resultNote: 'Shifted and flagged, like the scheduler.' },
        { tag: 'Weekend', title: 'Saturday deadline, business-hours SLA', body: 'Dec 19 2026 (Saturday) morning batch.', result: 'Rolls to Monday 09:00', resultNote: 'Only valid if the published SLA says so.' },
      ]}
      faq={FAQ}
      relatedReading={[
        { kind: 'Article', title: 'Data Freshness SLAs That People Trust', href: '/articles/data-freshness-sla-alert-design', meta: 'Thresholds & alert fatigue' },
        { kind: 'How-to', title: 'How to Set SLAs and Alerts in Airflow', href: '/how-to/how-to-set-slas-and-alerts-in-airflow' },
        { kind: 'Glossary', title: 'Freshness SLA', href: '/glossary/freshness-sla' },
        { kind: 'How-to', title: 'How to Configure Source Freshness in dbt', href: '/how-to/how-to-configure-source-freshness-in-dbt' },
      ]}
    >
      <ToolWorkbench
        inputTitle="Your pipeline window"
        inputs={<>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Start date" value={form.date} onChange={set('date')} mono placeholder="2026-12-21" />
            <TextField label="Start time (HH:MM)" value={form.startTime} onChange={set('startTime')} mono />
            <TextField label="Timezone (IANA)" value={form.timeZone} onChange={set('timeZone')} mono placeholder="Asia/Kolkata" />
            <TextField label="Target deadline time (optional HH:MM)" value={form.targetTime} onChange={set('targetTime')} mono />
            <NumberField label="Upstream lag (minutes)" value={form.upstreamLagMinutes} onChange={set('upstreamLagMinutes')} min="0" />
            <NumberField label="Duration (minutes, p95)" value={form.durationMinutes} onChange={set('durationMinutes')} min="1" />
            <NumberField label="Buffer (minutes)" value={form.bufferMinutes} onChange={set('bufferMinutes')} min="0" />
            <TextField label="Alert lead times (minutes, comma-separated)" value={form.alertLeadMinutes} onChange={set('alertLeadMinutes')} mono />
          </div>
          <CheckField label="Business-hours SLA (roll deadline forward)" checked={form.businessHoursOnly} onChange={set('businessHoursOnly')} />
          {form.businessHoursOnly && (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Business start (HH:MM)" value={form.businessStart} onChange={set('businessStart')} mono />
              <TextField label="Business end (HH:MM)" value={form.businessEnd} onChange={set('businessEnd')} mono />
            </div>
          )}
          <Messages errors={result.errors} warnings={result.warnings} />
        </>}
        output={
          <ToolOutputPanel
            title="SLA deadline"
            headline={s ? s.deadlineAt : 'Fix the inputs'}
            subline={s ? `Expected finish ${s.expectedFinishAt} · UTC ${s.deadlineUtc}` : undefined}
            actions={<CopyTextButton label="Copy checker cron" getText={() => s?.checkerCronLocal || ''} />}
          >
            {s && <StatGrid stats={[
              { value: `${s.totalWindowMinutes} min`, label: 'Total window (lag + duration + buffer)' },
              { value: s.slackMinutes == null ? '—' : `${s.slackMinutes} min`, label: 'Slack vs target deadline' },
              { value: s.latestStart || '—', label: 'Latest safe start for the target' },
            ]} />}
            {result.alerts.length > 0 && (
              <div className="text-sm leading-relaxed text-[#B8B0A0]">
                <p className="mb-1 font-semibold text-[#EDE6D6]">Alert times</p>
                {result.alerts.map((a) => <p key={a.leadMinutes} className="font-mono text-xs">{a.leadMinutes} min before deadline → {a.at}</p>)}
              </div>
            )}
            {s && <pre className="overflow-auto whitespace-pre rounded-xl bg-black/30 p-4 font-mono text-xs text-[#EDE6D6]">{`checker cron: ${s.checkerCronLocal}\ndbt freshness handoff: warn_after ${s.dbtWarnAfterMinutes}m, error_after ${s.dbtErrorAfterMinutes}m`}</pre>}
          </ToolOutputPanel>
        }
      />
    </ToolPageShell>
  );
}
