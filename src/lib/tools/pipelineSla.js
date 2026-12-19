// D4 — Pipeline SLA / Freshness Deadline Calculator.
// Start + upstream lag + duration + buffer -> deadline, alert times,
// latest safe start for a target, and a cron line for an SLA checker.
// DST-correct via tzTime; optional business-hours roll-forward.
// Pure logic, no React/DOM.

import { addDays, fmtZoned, isValidTimeZone, parseDateStr, parseTimeStr, weekdayOf, zonedParts, zonedTimeToUtc, pad } from './tzTime.js';

export function computePipelineSla(input = {}) {
  const errors = [], warnings = [];
  const date = parseDateStr(input.date);
  const startTime = parseTimeStr(input.startTime || '');
  const timeZone = String(input.timeZone || 'UTC').trim();
  const lag = Number(input.upstreamLagMinutes ?? 0);
  const duration = Number(input.durationMinutes);
  const buffer = Number(input.bufferMinutes ?? 0);
  const alertLeads = String(input.alertLeadMinutes || '')
    .split(',').map((s) => s.trim()).filter(Boolean).map(Number);
  const targetTime = input.targetTime ? parseTimeStr(input.targetTime) : null;
  const businessOnly = !!input.businessHoursOnly;
  const bizStart = parseTimeStr(input.businessStart || '09:00');
  const bizEnd = parseTimeStr(input.businessEnd || '18:00');

  if (!date) errors.push('Date must be a real date as YYYY-MM-DD (the day the pipeline starts, in the chosen timezone).');
  if (!startTime) errors.push('Start time must be HH:MM (24-hour) in the chosen timezone.');
  if (!isValidTimeZone(timeZone)) errors.push(`"${timeZone}" is not an IANA timezone name (try America/New_York, Europe/London, Asia/Kolkata, UTC).`);
  if (!Number.isFinite(duration) || duration <= 0) errors.push('Pipeline duration must be positive minutes (use a p95 runtime, not the best day).');
  if (!Number.isFinite(lag) || lag < 0) errors.push('Upstream lag cannot be negative.');
  if (!Number.isFinite(buffer) || buffer < 0) errors.push('Buffer cannot be negative — it is the slack you defend, not time you borrow.');
  if (alertLeads.some((n) => !Number.isFinite(n) || n < 0)) errors.push('Alert lead times must be non-negative minutes, comma-separated (e.g. 60, 15).');
  if (input.targetTime && !targetTime) errors.push('Target deadline time must be HH:MM, or blank.');
  if (businessOnly && (!bizStart || !bizEnd)) errors.push('Business hours must be HH:MM start and end.');
  if (businessOnly && bizStart && bizEnd && (bizEnd.hour * 60 + bizEnd.minute) <= (bizStart.hour * 60 + bizStart.minute)) {
    errors.push('Business-hours end must be after its start (overnight windows are not modelled).');
  }
  if (errors.length) return { errors, warnings, summary: null, alerts: [], cron: '' };

  const startConv = zonedTimeToUtc({ ...date, ...startTime }, timeZone);
  if (startConv.kind === 'gap-shifted') warnings.push(`The start time does not exist on ${input.date} in ${timeZone} (spring-forward gap) — it is shifted to the first valid instant, ${fmtZoned(startConv.date, timeZone)}. A cron-triggered pipeline behaves the same way; a human expecting the wall time does not.`);
  if (startConv.kind === 'ambiguous-first') warnings.push(`The start time occurs twice on ${input.date} in ${timeZone} (fall-back). The first occurrence is used; make sure the scheduler does not also fire the second.`);
  const start = startConv.date;
  const readyAt = new Date(start.getTime() + lag * 60e3);
  const finishAt = new Date(readyAt.getTime() + duration * 60e3);
  let deadline = new Date(finishAt.getTime() + buffer * 60e3);

  // Business-hours roll-forward: a deadline nobody is awake for is not
  // a deadline. Roll to the next business window opening.
  let rolled = false;
  if (businessOnly) {
    for (let i = 0; i < 14; i++) {
      const p = zonedParts(deadline, timeZone);
      const wd = weekdayOf(p);
      const mins = p.hour * 60 + p.minute;
      const open = bizStart.hour * 60 + bizStart.minute;
      const close = bizEnd.hour * 60 + bizEnd.minute;
      if (wd >= 1 && wd <= 5 && mins >= open && mins <= close) break;
      rolled = true;
      const nextDay = (wd === 0 || wd === 6 || mins > close) ? addDays(p, 1) : p;
      deadline = zonedTimeToUtc({ ...nextDay, hour: bizStart.hour, minute: bizStart.minute }, timeZone).date;
    }
    if (rolled) warnings.push('The raw deadline falls outside business hours, so it rolls forward to the next business window opening. Say so in the SLA document — consumers planning around the raw time will be surprised.');
  }

  const alerts = [...new Set(alertLeads)].sort((a, b) => b - a).map((lead) => ({
    leadMinutes: lead,
    at: fmtZoned(new Date(deadline.getTime() - lead * 60e3), timeZone),
  }));
  if (alertLeads.some((lead) => lead > lag + duration + buffer)) {
    warnings.push('An alert lead time is longer than the whole pipeline window — that alert fires before the pipeline starts. It is a schedule check, not an SLA warning; label it as such.');
  }

  let latestStart = null, slackMinutes = null;
  if (targetTime) {
    let target = zonedTimeToUtc({ ...date, ...targetTime }, timeZone).date;
    if (target <= start) target = new Date(target.getTime() + 24 * 3600e3); // next-day target
    latestStart = fmtZoned(new Date(target.getTime() - (lag + duration + buffer) * 60e3), timeZone);
    slackMinutes = Math.round((target - deadline) / 60e3);
    if (slackMinutes < 0) warnings.push(`This plan misses the target by ${Math.abs(slackMinutes)} minutes even before anything goes wrong. Start earlier, cut duration, or renegotiate the target — do not quietly eat the buffer.`);
  }

  const dp = zonedParts(deadline, timeZone);
  const cron = `${dp.minute} ${dp.hour} * * *`;
  warnings.push(`Checker cron "${cron}" is in ${timeZone} wall time. Cron schedulers that run in UTC (many Airflow installs) need the converted hour, and the conversion changes across DST — prefer a timezone-aware scheduler (Airflow timetable with tz, or a checker that computes the deadline itself).`);

  return {
    errors, warnings, alerts, cron,
    summary: {
      startAt: fmtZoned(start, timeZone),
      upstreamReadyAt: fmtZoned(readyAt, timeZone),
      expectedFinishAt: fmtZoned(finishAt, timeZone),
      deadlineAt: fmtZoned(deadline, timeZone),
      deadlineUtc: deadline.toISOString(),
      totalWindowMinutes: lag + duration + buffer,
      rolledToBusinessHours: rolled,
      latestStart, slackMinutes,
      // Handoff to the dbt freshness generator (C4): warn at the
      // expected finish age, error at the deadline age.
      dbtWarnAfterMinutes: lag + duration,
      dbtErrorAfterMinutes: lag + duration + buffer,
      checkerCronLocal: `${cron}  # ${pad(dp.hour)}:${pad(dp.minute)} ${timeZone}`,
    },
  };
}
