// Timezone helpers shared by the Airflow backfill planner (D3) and the
// pipeline SLA calculator (D4). Pure JS on Intl — no dependencies.
//
// The hard part is converting a wall-clock time in an IANA zone to a UTC
// instant around DST transitions:
//  - Spring forward: some wall times do not exist (02:30 on the jump day).
//    We shift forward to the first valid instant and flag it, which is
//    what schedulers effectively do — the run fires late, never early.
//  - Fall back: some wall times occur twice (01:30). We take the FIRST
//    occurrence and flag it; a daily schedule must not double-fire.

const dtfCache = new Map();
function dtf(timeZone) {
  if (!dtfCache.has(timeZone)) {
    dtfCache.set(timeZone, new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }));
  }
  return dtfCache.get(timeZone);
}

export function isValidTimeZone(tz) {
  try { dtf(tz).format(0); return true; } catch { return false; }
}

/** Wall-clock parts of a UTC instant in `timeZone`. */
export function zonedParts(date, timeZone) {
  const parts = {};
  for (const p of dtf(timeZone).formatToParts(date)) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value);
  }
  return parts; // {year, month, day, hour, minute, second}
}

/** Offset (ms) of `timeZone` at instant `date`: wall = utc + offset. */
function offsetMs(date, timeZone) {
  const p = zonedParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/**
 * Convert wall-clock {year,month,day,hour,minute} in `timeZone` to a Date.
 * Returns { date, kind: 'exact' | 'gap-shifted' | 'ambiguous-first' }.
 */
export function zonedTimeToUtc(wall, timeZone) {
  const guess = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute || 0);
  // Two-pass offset refinement lands on a candidate; check what wall time
  // it actually maps back to.
  let candidate = guess - offsetMs(new Date(guess), timeZone);
  candidate = guess - offsetMs(new Date(candidate), timeZone);
  const back = zonedParts(new Date(candidate), timeZone);
  const matches = back.year === wall.year && back.month === wall.month &&
    back.day === wall.day && back.hour === wall.hour && back.minute === (wall.minute || 0);
  if (matches) {
    // Ambiguous (fall-back)? An instant 1h earlier/later with the same
    // wall time means this wall time occurs twice; keep the first.
    for (const delta of [-3600e3, 3600e3]) {
      const other = zonedParts(new Date(candidate + delta), timeZone);
      if (other.year === wall.year && other.month === wall.month && other.day === wall.day &&
          other.hour === wall.hour && other.minute === (wall.minute || 0)) {
        return { date: new Date(Math.min(candidate, candidate + delta)), kind: 'ambiguous-first' };
      }
    }
    return { date: new Date(candidate), kind: 'exact' };
  }
  // Gap (spring-forward): walk forward minute by minute (max 3h) to the
  // first instant whose wall time is at/after the requested one.
  let t = candidate;
  for (let i = 0; i < 180; i++) {
    t += 60e3;
    const p = zonedParts(new Date(t), timeZone);
    const wallMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    if (wallMs >= guess) return { date: new Date(t), kind: 'gap-shifted' };
  }
  return { date: new Date(candidate), kind: 'gap-shifted' };
}

/** Add calendar days to a {year,month,day} (UTC arithmetic, DST-free). */
export function addDays({ year, month, day }, n) {
  const d = new Date(Date.UTC(year, month - 1, day + n));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

export function parseDateStr(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
  if (!m) return null;
  const [, y, mo, d] = m.map(Number);
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return { year: y, month: mo, day: d };
}

export function parseTimeStr(s) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(s || '').trim());
  if (!m) return null;
  return { hour: Number(m[1]), minute: Number(m[2]) };
}

export const pad = (n) => String(n).padStart(2, '0');
export const fmtDate = ({ year, month, day }) => `${year}-${pad(month)}-${pad(day)}`;

/** "2026-03-08 03:00 America/New_York (UTC-4)" style label for an instant. */
export function fmtZoned(date, timeZone) {
  const p = zonedParts(date, timeZone);
  const off = offsetMs(date, timeZone) / 3600e3;
  const sign = off < 0 ? '-' : '+';
  const abs = Math.abs(off);
  const offLabel = Number.isInteger(abs) ? `${sign}${abs}` : `${sign}${abs.toFixed(2).replace(/0$/, '')}`;
  return `${fmtDate(p)} ${pad(p.hour)}:${pad(p.minute)} ${timeZone} (UTC${offLabel})`;
}

/** Weekday 0=Sunday for a calendar date (zone-independent). */
export function weekdayOf({ year, month, day }) {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}
