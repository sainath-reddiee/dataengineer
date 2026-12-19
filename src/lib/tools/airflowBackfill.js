// D3 — Airflow Backfill Planner.
// Enumerates the logical dates a backfill creates for a schedule in a
// timezone (DST-correct via tzTime), then estimates wall-clock from
// max_active_runs / pool parallelism and per-run duration.
// Pure logic, no React/DOM.

import { addDays, fmtDate, fmtZoned, isValidTimeZone, parseDateStr, parseTimeStr, weekdayOf, zonedTimeToUtc } from './tzTime.js';

export const BACKFILL_SCHEDULES = [
  ['daily', 'Daily at a set time'],
  ['hourly', 'Hourly (@hourly)'],
  ['every-n-hours', 'Every N hours'],
  ['weekly', 'Weekly (same weekday as start)'],
  ['monthly', 'Monthly (1st of month)'],
];
const MAX_RUNS = 100000;

export function planAirflowBackfill(input = {}) {
  const errors = [], warnings = [];
  const dagId = String(input.dagId || '').trim();
  const start = parseDateStr(input.startDate);
  const end = parseDateStr(input.endDate);
  const schedule = BACKFILL_SCHEDULES.some(([id]) => id === input.schedule) ? input.schedule : 'daily';
  const time = parseTimeStr(input.timeOfDay || '00:00');
  const everyNHours = Number(input.everyNHours);
  const timeZone = String(input.timeZone || 'UTC').trim();
  const maxActiveRuns = Number(input.maxActiveRuns);
  const poolSlots = input.poolSlots === '' || input.poolSlots == null ? null : Number(input.poolSlots);
  const runDuration = Number(input.runDurationMinutes);
  const targetHours = input.targetHours === '' || input.targetHours == null ? null : Number(input.targetHours);
  const resetDagRuns = !!input.resetDagRuns;
  const onlyFailed = !!input.onlyFailed;

  if (!/^[A-Za-z0-9_.\-]+$/.test(dagId)) errors.push('DAG id must be the exact dag_id (letters, digits, underscores, dots, dashes).');
  if (!start) errors.push('Start date must be a real date as YYYY-MM-DD — this is the first logical date, not when you press enter.');
  if (!end) errors.push('End date must be a real date as YYYY-MM-DD — the last logical date, inclusive.');
  if (start && end && fmtDate(end) < fmtDate(start)) errors.push('End date is before start date: a backfill range runs forward in logical time.');
  if (!time) errors.push('Time of day must be HH:MM (24-hour) in the DAG timezone.');
  if (!isValidTimeZone(timeZone)) errors.push(`"${timeZone}" is not an IANA timezone name (try America/New_York, Europe/London, Asia/Kolkata, UTC).`);
  if (schedule === 'every-n-hours' && (!Number.isInteger(everyNHours) || everyNHours < 1 || everyNHours > 168)) {
    errors.push('Every-N-hours must be a whole number between 1 and 168.');
  }
  if (!Number.isInteger(maxActiveRuns) || maxActiveRuns < 1) errors.push('max_active_runs must be a whole number of at least 1 — it is the hard ceiling on concurrent backfill runs.');
  if (poolSlots != null && (!Number.isInteger(poolSlots) || poolSlots < 1)) errors.push('Pool slots must be a whole number of at least 1, or blank if no pool constrains this DAG.');
  if (!Number.isFinite(runDuration) || runDuration <= 0) errors.push('Per-run duration must be positive minutes (critical path of one DAG run, not the sum of every task).');
  if (targetHours != null && (!Number.isFinite(targetHours) || targetHours <= 0)) errors.push('Target window must be positive hours, or blank.');
  if (errors.length) return { errors, warnings, runs: [], summary: null, cli: '' };

  // Enumerate logical dates. Daily/weekly/monthly anchor on wall time in
  // the DAG timezone; hourly steps are elapsed-time steps from the first
  // logical date (Airflow timetables step in the DAG tz, so a daily
  // 02:30 DAG has a 23h day at spring-forward and 25h at fall-back).
  const instants = [];
  let gapShifted = 0, ambiguous = 0;
  const push = (wall) => {
    const { date, kind } = zonedTimeToUtc(wall, timeZone);
    if (kind === 'gap-shifted') gapShifted++;
    if (kind === 'ambiguous-first') ambiguous++;
    instants.push(date);
  };
  if (schedule === 'hourly' || schedule === 'every-n-hours') {
    const stepH = schedule === 'hourly' ? 1 : everyNHours;
    const first = zonedTimeToUtc({ ...start, hour: time.hour, minute: time.minute }, timeZone).date;
    const last = zonedTimeToUtc({ ...end, hour: 23, minute: 59 }, timeZone).date;
    for (let t = first.getTime(); t <= last.getTime() && instants.length <= MAX_RUNS; t += stepH * 3600e3) {
      instants.push(new Date(t));
    }
  } else if (schedule === 'monthly') {
    let cur = { year: start.year, month: start.month, day: 1 };
    if (fmtDate(cur) < fmtDate(start)) cur = addDays({ year: cur.year, month: cur.month + 1, day: 1 }, 0);
    while (fmtDate(cur) <= fmtDate(end) && instants.length <= MAX_RUNS) {
      push({ ...cur, hour: time.hour, minute: time.minute });
      cur = cur.month === 12 ? { year: cur.year + 1, month: 1, day: 1 } : { year: cur.year, month: cur.month + 1, day: 1 };
    }
  } else {
    const step = schedule === 'weekly' ? 7 : 1;
    for (let cur = start; fmtDate(cur) <= fmtDate(end) && instants.length <= MAX_RUNS; cur = addDays(cur, step)) {
      push({ ...cur, hour: time.hour, minute: time.minute });
    }
  }
  if (!instants.length) errors.push('That range contains no logical dates for this schedule — widen the range or check the monthly anchor (1st of month).');
  if (instants.length > MAX_RUNS) errors.push(`That range creates more than ${MAX_RUNS.toLocaleString()} runs. Split the backfill into chunks; no scheduler thanks you for a six-figure backfill.`);
  if (errors.length) return { errors, warnings, runs: [], summary: null, cli: '' };

  if (gapShifted) warnings.push(`${gapShifted} logical date(s) fall in the spring-forward gap in ${timeZone} (that wall time does not exist). Airflow fires those runs at the first valid instant after the gap — shown shifted in the list. Check any task that assumes the exact wall time.`);
  if (ambiguous) warnings.push(`${ambiguous} logical date(s) fall in the fall-back repeated hour in ${timeZone}. The planner takes the first occurrence; a daily DAG must not double-fire, and neither should your backfill.`);
  if (schedule === 'weekly') warnings.push(`Weekly anchor: runs land on weekday ${weekdayOf(start)} (0=Sunday) because the range starts ${fmtDate(start)}. Airflow's @weekly is Sunday midnight — align the start date to your DAG's actual schedule.`);
  if (onlyFailed && !resetDagRuns) warnings.push('--only-failed without resetting only re-runs failed task instances inside existing runs; it does not create runs for logical dates that never ran.');

  const runCount = instants.length;
  const concurrency = Math.min(maxActiveRuns, poolSlots ?? Infinity);
  const waves = Math.ceil(runCount / concurrency);
  const wallClockMinutes = waves * runDuration;
  const totalRunMinutes = runCount * runDuration;
  let neededConcurrency = null;
  if (targetHours) {
    neededConcurrency = Math.max(1, Math.ceil(totalRunMinutes / (targetHours * 60)));
    if (neededConcurrency > concurrency) {
      warnings.push(`To finish in ${targetHours}h you need about ${neededConcurrency} concurrent runs, but max_active_runs/pool caps you at ${concurrency}. Raise the cap (and check the warehouse can take it) or accept ~${(wallClockMinutes / 60).toFixed(1)}h.`);
    }
  }
  if (concurrency > 1 && runCount > concurrency) {
    warnings.push('Concurrent backfill runs write overlapping partitions if your tasks are not idempotent per logical date. Verify each run only touches its own data interval before raising parallelism.');
  }

  const cliParts = ['airflow dags backfill', `-s ${fmtDate(start)}`, `-e ${fmtDate(end)}`,
    `--max-active-runs ${maxActiveRuns}`];
  if (resetDagRuns) cliParts.push('--reset-dag-runs');
  if (onlyFailed) cliParts.push('--only-failed');
  cliParts.push(dagId);

  const show = (d) => fmtZoned(d, timeZone);
  return {
    errors, warnings,
    runs: instants.slice(0, 5).map(show),
    lastRuns: instants.slice(-3).map(show),
    summary: {
      runCount, concurrency, waves, wallClockMinutes,
      wallClockLabel: wallClockMinutes >= 120 ? `${(wallClockMinutes / 60).toFixed(1)} hours` : `${Math.round(wallClockMinutes)} minutes`,
      totalRunMinutes, neededConcurrency,
      firstLogicalDate: show(instants[0]), lastLogicalDate: show(instants[instants.length - 1]),
      gapShifted, ambiguous,
    },
    cli: cliParts.join(' '),
  };
}
