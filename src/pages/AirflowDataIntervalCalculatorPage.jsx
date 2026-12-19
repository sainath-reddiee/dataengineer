// src/pages/AirflowDataIntervalCalculatorPage.jsx
// Airflow timetable semantics made visible: logical date, data interval,
// trigger time, next runs and the catchup list, with DST cases flagged.
import { useMemo, useState } from 'react';
import { Clock } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import {
  PANEL, INPUT, TextField, NumberField, SelectField, CheckField,
  PresetButtons, Messages, RelatedLinks,
} from '@/components/tools/DbtAirflowToolBits';
import { calculateDataIntervals, formatInZone } from '@/lib/tools/dbtAirflowTools';
import useToolExample from '@/hooks/useToolExample';

const TIMEZONES = ['UTC', 'Asia/Kolkata', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Europe/London', 'Europe/Berlin', 'Australia/Sydney', 'Asia/Singapore', 'Asia/Tokyo'];

const PRESETS = [
  {
    label: 'Daily 02:00 IST',
    values: { scheduleType: 'cron', schedule: '0 2 * * *', timedeltaHours: '6', timezone: 'Asia/Kolkata', startDateTime: '2026-01-01T00:00', referenceDateTime: '', catchup: false },
  },
  {
    label: 'Weekday 09:00 UTC',
    values: { scheduleType: 'cron', schedule: '0 9 * * 1-5', timedeltaHours: '6', timezone: 'UTC', startDateTime: '2026-01-01T00:00', referenceDateTime: '', catchup: true },
  },
  {
    label: 'DST spring forward (New York)',
    values: { scheduleType: 'cron', schedule: '@daily', timedeltaHours: '6', timezone: 'America/New_York', startDateTime: '2026-03-06T00:00', referenceDateTime: '2026-03-10T12:00', catchup: true },
  },
  {
    label: 'Every 6 hours (timedelta)',
    values: { scheduleType: 'timedelta', schedule: '@daily', timedeltaHours: '6', timezone: 'UTC', startDateTime: '2026-01-01T00:00', referenceDateTime: '', catchup: false },
  },
];

const FAQ = [
  {
    q: 'Why did my daily DAG run a day "late"?',
    a: 'It did not: Airflow schedules data intervals, not clock times. With schedule=@daily, the run whose logical date is 2026-01-04 covers the interval [2026-01-04 00:00, 2026-01-05 00:00) and is created after 2026-01-05 00:00, when that interval is complete. If you expected the run at the start of Jan 4, you were thinking of cron; Airflow thinks in intervals so a run never processes a half-finished day.',
  },
  {
    q: 'What is the logical date, and what should I use it for?',
    a: 'The logical date (execution_date in Airflow 1.x) is the start of the data interval a run is responsible for. Use data_interval_start and data_interval_end, or the logical date, for partition keys, file paths and query filters. Never derive them from the wall clock: a backfill run executed today for last March must write March partitions, and only the interval variables know that.',
  },
  {
    q: 'catchup=True vs False: how many runs get created?',
    a: 'With catchup=False, deploying or unpausing a DAG creates one run, for the latest completed interval; earlier intervals are skipped. With catchup=True, Airflow creates a run for every completed interval since start_date, which is a deliberate backfill or an accidental storm depending on the start_date. This calculator lists exactly which intervals each setting creates for your schedule.',
  },
  {
    q: 'What happens across daylight-saving changes?',
    a: 'Cron timetables stay pinned to local wall-clock time, so a "daily" interval is 23 hours on spring-forward day and 25 hours on fall-back day in zones like America/New_York. A scheduled local time inside the spring-forward gap (02:30 on that Sunday) never happens, and a fall-back time happens twice. Timedelta timetables behave oppositely: anchored to start_date in absolute time, so the local clock time drifts across DST. Scheduling in UTC avoids both classes of surprise.',
  },
  {
    q: 'My start_date is mid-interval. What is the first run?',
    a: 'For cron timetables the first data interval is the one containing start_date, so its logical date can be before start_date itself: a daily DAG with start_date Jan 1 12:00 first processes [Jan 1 00:00, Jan 2 00:00). That surprises people into thinking Airflow ran early. Align start_date to a schedule tick (midnight for @daily) to make the first interval obvious.',
  },
  {
    q: 'Weekday-only schedule: what interval does Friday\u2019s run cover?',
    a: 'With 0 9 * * 1-5, ticks exist only on weekday mornings, so Friday 09:00\u2019s interval runs until Monday 09:00: a 72-hour interval covering the weekend. That is correct if weekend data should land in Friday\u2019s partition, and a bug if you expected Friday to cover Friday only. The interval table below shows the real durations so you can decide before deploying.',
  },
];

function IntervalTable({ title, rows, timezone, emptyText }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-paper-500 bg-paper-50">
      <h2 className="border-b border-paper-500 px-4 py-3 font-serif text-xl font-semibold text-ink">{title}</h2>
      {rows.length === 0 ? (
        <p className="px-4 py-4 text-sm text-ink-muted">{emptyText}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-paper-500 text-xs uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-2 font-semibold">Logical date (= interval start)</th>
                <th className="px-4 py-2 font-semibold">Interval end</th>
                <th className="px-4 py-2 font-semibold">Run created</th>
                <th className="px-4 py-2 font-semibold">Duration</th>
                <th className="px-4 py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((iv) => (
                <tr key={iv.logicalDateMs} className="border-b border-paper-500/60 last:border-0">
                  <td className="px-4 py-2 font-mono text-xs text-ink">{formatInZone(iv.logicalDateMs, timezone)}</td>
                  <td className="px-4 py-2 font-mono text-xs text-ink-muted">{formatInZone(iv.intervalEndMs, timezone)}</td>
                  <td className="px-4 py-2 font-mono text-xs text-ink-muted">{formatInZone(iv.triggerMs, timezone)}</td>
                  <td className="px-4 py-2 text-ink">
                    {Number.isInteger(iv.durationHours) ? `${iv.durationHours}h` : `${iv.durationHours.toFixed(2)}h`}
                    {iv.dstAffected ? <span className="ml-2 rounded-full border border-rust-300 bg-rust-50 px-2 py-0.5 text-[11px] font-semibold text-rust-700">DST</span> : null}
                  </td>
                  <td className="px-4 py-2 text-ink-muted">{iv.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function AirflowDataIntervalCalculatorPage() {
  const [form, setForm] = useState(PRESETS[0].values);
  useToolExample('airflow-data-interval-calculator', { form: (patch) => setForm((prev) => ({ ...prev, ...patch })) });
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const result = useMemo(
    () => calculateDataIntervals({ ...form, timedeltaHours: Number(form.timedeltaHours), nextCount: 5 }),
    [form],
  );
  const ok = !result.errors?.length;

  return (
    <ToolPageShell
      slug="airflow-data-interval-calculator"
      name="Airflow Data-Interval Calculator"
      seoTitle="Airflow Data Interval Calculator - logical date, trigger time & catchup runs"
      seoDescription="Free Airflow data-interval calculator. Enter a cron, preset or timedelta schedule with a time zone and see logical dates, data intervals, trigger times, next runs and the catchup list, including DST cases. 100% client-side."
      keywords="airflow data interval, airflow logical date, airflow schedule not running, airflow catchup backfill, airflow timetable cron dst, data_interval_start data_interval_end"
      icon={Clock}
      intro="The number one Airflow confusion, made visible: a run is created after its data interval ends, and its logical date is the interval start. Enter your schedule and time zone to see the exact intervals, trigger times and catchup runs Airflow will create, including the daylight-saving cases."
      guide={[
        {
          h: 'Intervals, not clock times',
          p: [
            'Cron answers "when does the job fire?" Airflow answers a different question: "which slice of data is this run responsible for?" Every scheduled run owns a data interval [start, end), is created once that interval is complete, and carries the interval start as its logical date. That design is what makes backfills, retries and catchup coherent: re-running March in June processes March, because the interval travels with the run instead of being read off the wall clock.',
            'Most "my DAG is a day late" reports are this model working as designed. A daily DAG\u2019s Jan 4 run appearing just after midnight on Jan 5 is not late; it is the first moment Jan 4 was fully observable. If the business truly needs a run at 02:00 covering data up to 02:00, the schedule is still daily, but the interval is [02:00 yesterday, 02:00 today), which the table above shows explicitly.',
          ],
        },
        {
          h: 'Catchup is a backfill decision, not a default',
          p: [
            'When a DAG is deployed or unpaused, Airflow looks at every completed interval since start_date. catchup=False creates only the latest run and skips the rest; catchup=True creates all of them. Neither is "correct" in the abstract: catchup=True with an old start_date and non-idempotent tasks is how warehouses get duplicate partitions and surprise compute bills, while catchup=False on a DAG that must process every day silently leaves holes. Count the runs here first, throttle with max_active_runs, and backfill deliberately.',
          ],
        },
        {
          h: 'Time zones and daylight saving',
          p: ['Cron timetables follow local wall-clock time; timedelta timetables follow absolute time. Across a DST change those choices produce different runs:'],
          list: [
            'Spring forward: the daily interval is 23 hours; a 02:30 schedule falls in a gap that never happens.',
            'Fall back: the daily interval is 25 hours; 01:30 happens twice, and the boundary uses the first occurrence.',
            'Asia/Kolkata and UTC never shift, which is why UTC schedules are the boring, correct default.',
            'Partition keys from the logical date stay right in all cases; code assuming 24-hour days does not.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className={PANEL}>
        <PresetButtons presets={PRESETS} onPick={setForm} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Schedule type"
            value={form.scheduleType}
            onChange={set('scheduleType')}
            options={[['cron', 'Cron expression or preset (@daily)'], ['timedelta', 'Timedelta (every N hours)']]}
          />
          {form.scheduleType === 'cron' ? (
            <TextField label="Schedule" value={form.schedule} onChange={set('schedule')} mono hint="5-field cron or @hourly/@daily/@weekly/@monthly/@yearly." />
          ) : (
            <NumberField label="Every N hours" value={form.timedeltaHours} onChange={set('timedeltaHours')} min="0" hint="Anchored to start_date, in absolute time." />
          )}
          <SelectField
            label="Time zone"
            value={form.timezone}
            onChange={set('timezone')}
            options={TIMEZONES.map((tz) => [tz, tz])}
            hint="The zone the schedule is evaluated in (the DAG start_date zone)."
          />
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-sm font-medium text-ink">Start date</span>
              <input type="datetime-local" value={form.startDateTime} onChange={(e) => set('startDateTime')(e.target.value)} className={INPUT} />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-ink">Reference &ldquo;now&rdquo; (optional)</span>
              <input type="datetime-local" value={form.referenceDateTime} onChange={(e) => set('referenceDateTime')(e.target.value)} className={INPUT} />
              <span className="mt-1 block text-xs text-ink-muted">Empty means the real current time. Set it to reproduce a past deploy.</span>
            </label>
          </div>
          <CheckField
            label="catchup=True"
            hint="List every completed interval as a run Airflow would create."
            checked={form.catchup}
            onChange={set('catchup')}
          />
        </div>
        <Messages errors={result.errors || []} warnings={result.warnings || []} />
      </div>

      {ok && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-paper-500 bg-paper-50 p-5">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Latest completed interval</p>
              <p className="mt-2 font-mono text-sm text-ink">
                {result.latestCompleted ? formatInZone(result.latestCompleted.logicalDateMs, form.timezone) : 'None yet'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                {result.latestCompleted
                  ? `Run created ${formatInZone(result.latestCompleted.triggerMs, form.timezone)}`
                  : 'No interval has ended by the reference time.'}
              </p>
            </div>
            <div className="rounded-2xl border border-paper-500 bg-paper-50 p-5">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Completed intervals</p>
              <p className="mt-2 font-serif text-3xl font-semibold text-ink">{result.completedCount}</p>
              <p className="mt-1 text-xs text-ink-muted">Since start_date, by the reference time.</p>
            </div>
            <div className="rounded-2xl border border-paper-500 bg-paper-50 p-5">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Runs created on deploy</p>
              <p className="mt-2 font-serif text-3xl font-semibold text-ink">{result.catchupCount}</p>
              <p className="mt-1 text-xs text-ink-muted">With catchup={form.catchup ? 'True' : 'False'}.</p>
            </div>
          </div>

          <IntervalTable
            title={form.catchup ? 'Catchup runs (every completed interval)' : 'Run created on deploy (catchup=False: latest only)'}
            rows={result.catchupRuns}
            timezone={form.timezone}
            emptyText="No completed interval yet, so Airflow would create no run at the reference time."
          />
          {result.catchupTruncated && (
            <p className="text-sm text-ink-muted">Showing the most recent 50 of {result.catchupCount} catchup runs.</p>
          )}
          <IntervalTable
            title="Next 5 runs"
            rows={result.nextRuns}
            timezone={form.timezone}
            emptyText="No future intervals could be derived from these inputs."
          />
          <p className="text-xs leading-relaxed text-ink-muted">
            Model: cron timetables pin interval boundaries to local wall-clock ticks in the chosen
            zone (day-of-month/day-of-week use the standard cron OR rule); the first interval is the
            one containing start_date. Nonexistent local times in a spring-forward gap produce no
            boundary, and ambiguous fall-back times use the first occurrence; exact gap behaviour
            varies by Airflow/croniter version, which is one more reason to schedule in UTC.
          </p>
        </>
      )}

      <RelatedLinks
        links={[
          { to: '/tools/airflow-dag-generator', label: 'Airflow DAG Generator', blurb: 'Generate the DAG whose schedule you just verified, TaskFlow or classic.' },
          { to: '/tools/cron-expression-builder', label: 'Cron Expression Builder', blurb: 'Build the cron expression and preview plain next-fire times.' },
          { to: '/tools/cron-schedule-converter', label: 'Cron Schedule Converter', blurb: 'The same schedule in Snowflake TASK, EventBridge, Kubernetes and Quartz syntax.' },
          { to: '/how-to/how-to-control-catchup-and-backfill-behaviour-in-airflow', label: 'How to control catchup and backfill in Airflow', blurb: 'catchup, max_active_runs and deliberate backfills in practice.' },
          { to: '/errors/airflow-scheduler-does-not-appear-to-be-running', label: 'Error: Airflow scheduler does not appear to be running', blurb: 'When the problem is the scheduler, not the timetable.' },
          { to: '/cheatsheets/airflow-essentials', label: 'Airflow Essentials Cheat Sheet', blurb: 'Scheduling, operators, XCom and CLI commands on one page.' },
        ]}
      />
    </ToolPageShell>
  );
}
