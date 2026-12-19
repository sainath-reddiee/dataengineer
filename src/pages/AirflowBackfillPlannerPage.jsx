// D3 — Airflow Backfill Planner. DST-correct logical-date enumeration.
// 100% client-side; URL params prefill the form.
import { useMemo } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { CalendarClock } from 'lucide-react';
import ToolPageShell, { ToolWorkbench, ToolOutputPanel, CopyTextButton } from '@/components/tools/ToolPageShell';
import { TextField, NumberField, SelectField, CheckField, Messages, StatGrid, usePrefilledState } from '@/components/tools/DbtAirflowCostToolBits';
import { planAirflowBackfill, BACKFILL_SCHEDULES } from '@/lib/tools/airflowBackfill';

const DEFAULTS = {
  dagId: 'orders_daily', startDate: '2026-12-01', endDate: '2026-12-31',
  schedule: 'daily', timeOfDay: '02:00', everyNHours: '6', timeZone: 'UTC',
  maxActiveRuns: '4', poolSlots: '', runDurationMinutes: '30', targetHours: '',
  resetDagRuns: false, onlyFailed: false,
};
const PRESETS = [
  { id: 'dec', label: 'Daily DAG, one month', values: DEFAULTS },
  { id: 'dst', label: 'DST spring-forward week (New York)', values: { ...DEFAULTS, startDate: '2026-03-06', endDate: '2026-03-10', timeOfDay: '02:30', timeZone: 'America/New_York', maxActiveRuns: '2' } },
  { id: 'hourly', label: 'Hourly DAG, one week', values: { ...DEFAULTS, dagId: 'events_hourly', startDate: '2026-12-01', endDate: '2026-12-07', schedule: 'hourly', timeOfDay: '00:00', maxActiveRuns: '8', runDurationMinutes: '12' } },
];
const FAQ = [
  { q: 'Are backfill start and end dates logical dates or run dates?', a: 'Logical dates (formerly execution dates): the start of each data interval the run processes. A daily DAG backfilled from Dec 1 to Dec 31 creates 31 runs whose logical dates are Dec 1–31, even though the Dec 31 interval only completes on Jan 1. Confusing logical date with wall-clock run time is the classic off-by-one that backfills the wrong month.' },
  { q: 'What limits backfill parallelism?', a: 'The smallest of max_active_runs on the DAG, pool slots for pooled tasks, worker capacity, and whatever downstream system you are hammering. This planner takes min(max_active_runs, pool slots) as concurrency and divides runs into waves. Raising max_active_runs without checking warehouse concurrency just moves the queue.' },
  { q: 'How does DST affect a daily backfill?', a: 'A daily 02:30 DAG in America/New_York has no 02:30 on spring-forward day; Airflow fires that run at the first valid instant after the gap. On fall-back day 01:30 happens twice, and the DAG must fire once, not twice. The planner enumerates logical dates in the DAG timezone and flags both cases so you can check tasks that assume exact wall times.' },
  { q: 'Should I use --reset-dag-runs or --only-failed?', a: '--reset-dag-runs clears existing runs in the range so they re-run from scratch — right when logic changed. --only-failed re-runs failed task instances inside existing runs — right after a transient outage. Neither creates runs for logical dates that never existed; a plain backfill over the range does that.' },
  { q: 'How long will my backfill actually take?', a: 'Roughly waves × per-run critical-path duration, where waves = ceil(runs ÷ concurrency). It ignores scheduler overhead, retries, and downstream contention, so treat it as a floor. If the estimate says 8 hours and your window is 2, the planner shows the concurrency you would need — then decide whether the warehouse can take it.' },
  { q: 'Is it safe to backfill with high parallelism?', a: 'Only if each run is idempotent for its own data interval: partition-scoped deletes/inserts, merge on keys, no append-to-shared-table. Concurrent runs writing overlapping partitions corrupt data quietly. Verify idempotency on one logical date before raising max_active_runs.' },
];

export default function AirflowBackfillPlannerPage() {
  const [form, setForm] = usePrefilledState(DEFAULTS);
  useToolExample('airflow-backfill-planner', { form: (patch) => setForm((s) => ({ ...s, ...patch })) });
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const result = useMemo(() => planAirflowBackfill(form), [form]);
  const s = result.summary;
  return (
    <ToolPageShell
      slug="airflow-backfill-planner"
      name="Airflow Backfill Planner"
      seoTitle="Airflow Backfill Planner — Run Count, Wall-Clock & CLI"
      seoDescription="Plan an Airflow backfill: enumerate logical dates DST-correctly, estimate wall-clock from max_active_runs and pool limits, and get the exact backfill CLI. Free, in-browser."
      keywords="airflow backfill, airflow dags backfill cli, max_active_runs, airflow logical date backfill, backfill how long"
      icon={CalendarClock}
      intro="Before you backfill a quarter of a daily DAG, know how many runs you are creating, how long they will take at your parallelism cap, and which logical dates DST is about to move. This planner enumerates the runs in the DAG timezone and emits the CLI."
      presets={PRESETS.map((p) => ({ id: p.id, label: p.label, active: false, onSelect: () => setForm(p.values) }))}
      guide={[
        { h: 'The task moment: "just backfill it" meets arithmetic', p: [
          'A backfill request sounds small — rerun December — until you multiply it out. Thirty-one daily runs at 30 minutes each is 15.5 run-hours; at max_active_runs of 4 it finishes in about 4 hours of wall clock, at 1 it takes most of a day and collides with tonight\'s scheduled run. Hourly DAGs are worse: one week is 168 runs, and a quarter is over two thousand. The planner does this multiplication before the scheduler does it for you, including the pool-slot cap people forget is the real ceiling.',
          'It also enumerates logical dates in the DAG\'s timezone, which is where backfills quietly go wrong. A daily 02:30 DAG in New York has a nonexistent logical date every spring-forward and a repeated hour every fall-back. Airflow handles both — firing after the gap, firing once in the repeated hour — but tasks that partition by wall-clock assumptions may not, so those dates are flagged by name.',
        ] },
        { h: 'Reading the estimate honestly', p: [
          'Wall-clock here is waves times per-run critical-path duration: a floor, not a promise. Retries, scheduler lag, a shared warehouse queue, and one pathological logical date with ten times the data all stretch it. Use the target-window field in reverse — give it your maintenance window and it tells you the concurrency required, which is the number to take to the warehouse owner before, not after, you raise max_active_runs.',
        ], list: [
          'Logical dates, not run dates: Dec 1–31 daily = 31 runs, last interval ends Jan 1.',
          'Concurrency = min(max_active_runs, pool slots, downstream capacity).',
          'Idempotency per data interval is a precondition for parallel backfill, not a nicety.',
          'Chunk huge backfills; a six-figure run count is a migration, not a backfill.',
        ] },
        { h: 'When not to backfill', p: [
          'If only the final state matters and the transformation is a full refresh, one run beats ninety. If the bug is in source data that has since been overwritten, backfilling reprocesses the new data under old logical dates and manufactures history that never happened. And if downstream consumers cannot tolerate restated partitions, coordinate the backfill as a data correction, not a scheduler command.',
        ] },
      ]}
      formula={{ title: 'Wall-clock estimate', code: 'concurrency = min(max_active_runs, pool slots)\nwaves = ceil(run count / concurrency)\nwall-clock ≈ waves × per-run critical-path duration\n\nexample: 31 runs, concurrency 4, 30m/run -> 8 waves -> ~4 hours', note: 'Logical dates are enumerated in the DAG timezone; DST gap/ambiguous dates are flagged, never double-counted.' }}
      assumptions={[
        { label: 'Per-run duration', defaultValue: '30 minutes', changeWhen: 'Use a p95 critical-path runtime, not the sum of task durations.' },
        { label: 'Pool slots', defaultValue: 'Blank (no pool cap)', changeWhen: 'Tasks run in a pool smaller than max_active_runs.' },
        { label: 'Schedule anchor', defaultValue: 'Daily at 02:00 UTC', changeWhen: 'Match the DAG timetable and timezone exactly, including the weekly anchor day.' },
      ]}
      examples={[
        { tag: 'Monthly', title: 'Daily DAG, December', body: '31 logical dates, max_active_runs 4, 30m per run.', result: '31 runs, 8 waves, ~4 hours', resultNote: 'Sequential would be 15.5 hours.' },
        { tag: 'DST', title: '02:30 New York, spring-forward week', body: 'Mar 6–10 2026, daily 02:30 America/New_York.', result: '5 runs, 1 shifted to 03:00 EDT', resultNote: 'Mar 8 02:30 does not exist; flagged, not skipped.' },
        { tag: 'Hourly', title: 'Hourly DAG, one week', body: 'Dec 1–7 hourly, concurrency 8, 12m per run.', result: '168 runs, 21 waves, ~4.2 hours', resultNote: 'Hourly backfills grow 24× faster than intuition.' },
      ]}
      faq={FAQ}
      relatedReading={[
        { kind: 'Article', title: 'Orchestrating Snowflake dbt Projects with Airflow', href: '/articles/snowflake-dbt-projects-airflow-orchestration' },
        { kind: 'How-to', title: 'How to Backfill a Pipeline in Airflow', href: '/how-to/how-to-backfill-pipeline-in-airflow' },
        { kind: 'How-to', title: 'How to Control Catchup and Backfill Behaviour in Airflow', href: '/how-to/how-to-control-catchup-and-backfill-behaviour-in-airflow' },
        { kind: 'Glossary', title: 'Backfill', href: '/glossary/backfill' },
      ]}
    >
      <ToolWorkbench
        inputTitle="Your backfill"
        inputs={<>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="DAG id" value={form.dagId} onChange={set('dagId')} mono />
            <SelectField label="Schedule" value={form.schedule} onChange={set('schedule')} options={BACKFILL_SCHEDULES} />
            <TextField label="Start logical date" value={form.startDate} onChange={set('startDate')} mono placeholder="2026-12-01" />
            <TextField label="End logical date (inclusive)" value={form.endDate} onChange={set('endDate')} mono placeholder="2026-12-31" />
            <TextField label="Time of day (HH:MM, DAG tz)" value={form.timeOfDay} onChange={set('timeOfDay')} mono />
            <TextField label="Timezone (IANA)" value={form.timeZone} onChange={set('timeZone')} mono placeholder="America/New_York" />
            {form.schedule === 'every-n-hours' && <NumberField label="Every N hours" value={form.everyNHours} onChange={set('everyNHours')} min="1" />}
            <NumberField label="max_active_runs" value={form.maxActiveRuns} onChange={set('maxActiveRuns')} min="1" />
            <NumberField label="Pool slots (optional cap)" value={form.poolSlots} onChange={set('poolSlots')} min="1" />
            <NumberField label="Per-run duration (minutes, critical path)" value={form.runDurationMinutes} onChange={set('runDurationMinutes')} min="1" />
            <NumberField label="Target window (hours, optional)" value={form.targetHours} onChange={set('targetHours')} min="0" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <CheckField label="--reset-dag-runs" hint="Clear existing runs in range and re-run." checked={form.resetDagRuns} onChange={set('resetDagRuns')} />
            <CheckField label="--only-failed" hint="Re-run failed task instances only." checked={form.onlyFailed} onChange={set('onlyFailed')} />
          </div>
          <Messages errors={result.errors} warnings={result.warnings} />
        </>}
        output={
          <ToolOutputPanel
            title="Backfill plan"
            headline={s ? `${s.runCount} runs · ~${s.wallClockLabel}` : 'Fix the inputs'}
            subline={s ? `Concurrency ${s.concurrency}, ${s.waves} waves. First ${s.firstLogicalDate}; last ${s.lastLogicalDate}.` : undefined}
            actions={<CopyTextButton label="Copy CLI" getText={() => result.cli} />}
          >
            {s && <StatGrid stats={[
              { value: String(s.runCount), label: 'DAG runs created (logical dates)' },
              { value: String(s.concurrency), label: 'Effective concurrency (min of caps)' },
              { value: `~${s.wallClockLabel}`, label: 'Estimated wall-clock (floor, excl. retries)' },
            ]} />}
            {result.cli && <pre className="overflow-auto whitespace-pre rounded-xl bg-black/30 p-4 font-mono text-xs text-[#EDE6D6]">{result.cli}</pre>}
            {s && <div className="text-sm leading-relaxed text-[#B8B0A0]">
              <p className="mb-1 font-semibold text-[#EDE6D6]">First logical dates</p>
              {result.runs.map((r) => <p key={r} className="font-mono text-xs">{r}</p>)}
              <p className="mb-1 mt-3 font-semibold text-[#EDE6D6]">Last logical dates</p>
              {result.lastRuns.map((r) => <p key={r} className="font-mono text-xs">{r}</p>)}
            </div>}
          </ToolOutputPanel>
        }
      />
    </ToolPageShell>
  );
}
