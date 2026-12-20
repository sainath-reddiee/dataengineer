// Streaming window & watermark calculator (tumbling / sliding / session).
// Epoch-aligned windows, as Flink/Spark/Kafka Streams assign them by default.
const num = (x, d = 0) => { const n = Number(x); return Number.isFinite(n) ? n : d; };
export const fmtClock = (mins) => {
  const total = Math.round(mins * 60);
  const sign = total < 0 ? '-' : '';
  const a = Math.abs(total);
  return `${sign}${String(Math.floor(a / 3600)).padStart(2, '0')}:${String(Math.floor(a % 3600 / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
};
export function computeWindows(v) {
  const errors = [];
  const type = ['tumbling', 'sliding', 'session'].includes(v.windowType) ? v.windowType : 'tumbling';
  const size = num(v.sizeMinutes, 10), slide = num(v.slideMinutes, 5), gap = num(v.gapMinutes, 15);
  const watermarkDelay = num(v.watermarkMinutes, 2), lateness = num(v.latenessMinutes, 5);
  const eventAt = num(v.eventMinutes, 37); // minutes after midnight, illustrative
  const maxSeen = num(v.maxSeenMinutes, 45);
  if (type !== 'session' && size <= 0) errors.push('Window size must be above 0 minutes.');
  if (type === 'sliding' && (slide <= 0 || slide > size)) errors.push('Slide must be above 0 and no larger than the window size (a larger slide leaves gaps no window covers).');
  if (type === 'session' && gap <= 0) errors.push('Session gap must be above 0 minutes.');
  if (watermarkDelay < 0 || lateness < 0) errors.push('Watermark delay and allowed lateness cannot be negative.');
  if (errors.length) return { errors };
  let windows = [];
  if (type === 'tumbling') {
    const start = Math.floor(eventAt / size) * size;
    windows = [{ start, end: start + size }];
  } else if (type === 'sliding') {
    const lastStart = Math.floor(eventAt / slide) * slide;
    for (let s = lastStart; s + size > eventAt && s >= 0; s -= slide) windows.unshift({ start: s, end: s + size });
  } else {
    windows = [{ start: eventAt, end: eventAt + gap, note: 'extends with every event that lands within the gap' }];
  }
  const watermark = maxSeen - watermarkDelay;
  const stateRetention = type === 'session' ? gap + watermarkDelay + lateness
    : size + watermarkDelay + lateness;
  const firstWindow = windows[0];
  const firesAt = firstWindow.end + watermarkDelay; // in event-time terms: when watermark passes end
  const droppedAfter = firstWindow.end + watermarkDelay + lateness;
  const eventStatus = eventAt >= watermark ? 'on time (ahead of the watermark)'
    : eventAt >= watermark - lateness ? 'late, but inside allowed lateness — window re-fires/updates'
    : 'too late — dropped (or side-output, if you configured one)';
  const warnings = [];
  if (type === 'sliding' && size / slide >= 12)
    warnings.push(`${Math.round(size / slide)} windows per event — state and compute multiply by that factor. Incremental aggregation (Flink/Spark) helps; naive re-aggregation will hurt.`);
  if (lateness > 0 && type !== 'session')
    warnings.push('Allowed lateness keeps window state alive longer and re-emits results — downstream must handle updates/upserts, not append-only rows.');
  if (watermarkDelay === 0)
    warnings.push('Zero watermark delay means any out-of-order event is late. Real sources (mobile, CDC, cross-region) need minutes, not zero.');
  const code = {
    flink: type === 'session'
      ? `-- Flink SQL\nSELECT user_id, SESSION_START(ts, INTERVAL '${gap}' MINUTE) AS w_start,\n       COUNT(*) AS events\nFROM events\nGROUP BY user_id, SESSION(ts, INTERVAL '${gap}' MINUTE);`
      : `-- Flink SQL (${type})\nSELECT TUMBLE_START(ts, INTERVAL '${size}' MINUTE) AS w_start, COUNT(*) AS events\nFROM events\nGROUP BY TUMBLE(ts, INTERVAL '${size}' MINUTE);\n-- watermark: WATERMARK FOR ts AS ts - INTERVAL '${watermarkDelay}' MINUTE`,
    spark: `// Spark Structured Streaming\ndf.withWatermark("ts", "${watermarkDelay} minutes")\n  .groupBy(window(col("ts"), "${type === 'session' ? gap : size} minutes"${type === 'sliding' ? `, "${slide} minutes"` : ''}))\n  .count()\n// outputMode("append") emits only after the watermark passes window end`,
    kafkaStreams: type === 'session'
      ? `// Kafka Streams\nSessionWindows.ofInactivityGapWithNoGrace(Duration.ofMinutes(${gap}))\n// grace period = allowed lateness: .ofInactivityGapAndGrace(gap, Duration.ofMinutes(${lateness}))`
      : `// Kafka Streams\nTimeWindows.ofSizeAndGrace(Duration.ofMinutes(${size}), Duration.ofMinutes(${lateness}))${type === 'sliding' ? `\n  .advanceBy(Duration.ofMinutes(${slide}))` : ''}`,
  };
  if (type === 'sliding') code.flink = code.flink.replaceAll('TUMBLE', 'HOP').replace(
    `INTERVAL '${size}' MINUTE) AS w_start`, `INTERVAL '${slide}' MINUTE, INTERVAL '${size}' MINUTE) AS w_start`)
    .replace(`HOP(ts, INTERVAL '${size}' MINUTE)`, `HOP(ts, INTERVAL '${slide}' MINUTE, INTERVAL '${size}' MINUTE)`);
  return { errors, warnings, type, windows: windows.map((w) => ({ ...w, label: `[${fmtClock(w.start)}, ${fmtClock(w.end)})` })),
    windowsPerEvent: windows.length, watermark, watermarkLabel: fmtClock(watermark),
    stateRetention, firesAt, firesLabel: fmtClock(firesAt), droppedAfter, droppedLabel: fmtClock(droppedAfter),
    eventStatus, code,
    timeline: [
      { label: 'Event time', at: eventAt }, { label: 'Watermark now', at: watermark },
      { label: 'Window fires (event-time)', at: firesAt }, { label: 'Late data dropped after', at: droppedAfter },
    ] };
}
