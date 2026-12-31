// IST semantics computed in the Worker; D1 stores UTC ISO only (P3-1 §1).
// Asia/Kolkata is UTC+05:30 year-round (no DST), so fixed-offset math is exact.
const IST_MS = 330 * 60 * 1000;
export const iso = (d) => new Date(d).toISOString().replace(/\.\d{3}Z$/, 'Z');
export const addMs = (d, ms) => new Date(new Date(d).getTime() + ms);

// Wall-clock IST parts for a UTC instant.
export function istParts(d) {
  const t = new Date(new Date(d).getTime() + IST_MS);
  return { y: t.getUTCFullYear(), mo: t.getUTCMonth(), day: t.getUTCDate(),
    h: t.getUTCHours(), mi: t.getUTCMinutes(), dow: t.getUTCDay() }; // dow 0=Sun
}
// UTC instant of an IST wall time.
export function istToUtc(y, mo, day, h = 0, mi = 0) {
  return new Date(Date.UTC(y, mo, day, h, mi) - IST_MS);
}
export function istDayStart(d) { const p = istParts(d); return istToUtc(p.y, p.mo, p.day); }
export function istWeekStart(d) { // ISO week: Monday 00:00 IST
  const p = istParts(d);
  const sinceMon = (p.dow + 6) % 7;
  return addMs(istToUtc(p.y, p.mo, p.day), -sinceMon * 86400000);
}
export function isQuiet(d, start = 22, end = 7) {
  const h = istParts(d).h;
  return start > end ? (h >= start || h < end) : (h >= start && h < end);
}
// Push an instant out of quiet hours to quiet_end:00 IST.
export function nextAllowed(d, start = 22, end = 7) {
  const t = new Date(d);
  if (!isQuiet(t, start, end)) return t;
  const p = istParts(t);
  const todayEnd = istToUtc(p.y, p.mo, p.day, end);
  return t < todayEnd ? todayEnd : addMs(todayEnd, 86400000);
}
export function nextDay0800Ist(d) { return addMs(istDayStart(d), 86400000 + 8 * 3600000); }
export function istDateKey(d) {
  const p = istParts(d);
  return `${p.y}-${String(p.mo + 1).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}
