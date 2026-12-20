// src/pages/StreamingWindowWatermarkCalculatorPage.jsx (Batch T4 · I7)
import { useMemo, useState } from 'react';
import { Timer } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls } from '@/components/tools/ToolWidgets';
import { computeWindows, fmtClock } from '@/lib/tools/streamingWindow';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Tumbling, sliding or session — which do I want?', a: 'Tumbling: fixed non-overlapping buckets (per-10-minute counts) — the default. Sliding/hopping: overlapping windows for moving averages, at size÷slide windows per event of state. Session: activity bursts separated by a gap, for user sessions where the end is defined by inactivity, not the clock.' },
  { q: 'What exactly is a watermark?', a: 'A declaration that event time has progressed to T: events with timestamps before T are late. It is usually max-event-time-seen minus a delay you choose from observed lateness. Windows fire when the watermark passes their end — not when wall-clock time does — which is why a stalled source stalls window output.' },
  { q: 'Allowed lateness vs watermark delay — difference?', a: 'Watermark delay is how long you wait before calling data late; allowed lateness (grace period) is how long after firing you still accept updates to the window, re-emitting results. Delay shifts firing later for everyone; lateness keeps state alive and produces corrections downstream must handle.' },
  { q: 'Why is my streaming output always N minutes behind?', a: 'By construction: a 10-minute tumbling window with a 2-minute watermark emits its final result only after event time passes window end + delay. That is the price of correctness under out-of-order data. Early/accumulating triggers (Flink) or update output mode (Spark) trade finality for freshness — decide which your consumers need.' },
  { q: 'How much state does this keep?', a: 'Roughly window size + watermark delay + allowed lateness of event time per key, multiplied by windows-per-event for sliding windows and by key cardinality. The calculator shows the retention span; multiply by your key count and per-key aggregate size before blaming the state backend.' },
  { q: 'Do Flink, Spark and Kafka Streams assign windows the same way?', a: 'Epoch-aligned tumbling/hopping assignment is the same arithmetic in all three, which is what this calculator shows. Defaults differ around triggers, grace and late handling — the generated snippets use each system\u2019s native terms (watermark, withWatermark, grace period) for the same numbers.' },
];
const PRESETS = [
  { label: 'Tumbling 10m', v: { windowType: 'tumbling', sizeMinutes: '10', slideMinutes: '5', gapMinutes: '15', watermarkMinutes: '2', latenessMinutes: '5', eventMinutes: '37', maxSeenMinutes: '45' } },
  { label: 'Sliding 10m / 5m', v: { windowType: 'sliding', sizeMinutes: '10', slideMinutes: '5', gapMinutes: '15', watermarkMinutes: '2', latenessMinutes: '0', eventMinutes: '37', maxSeenMinutes: '45' } },
  { label: 'Session gap 15m', v: { windowType: 'session', sizeMinutes: '10', slideMinutes: '5', gapMinutes: '15', watermarkMinutes: '5', latenessMinutes: '10', eventMinutes: '37', maxSeenMinutes: '52' } },
];

export default function StreamingWindowWatermarkCalculatorPage() {
  const [v, setV] = useState(PRESETS[1].v);
  useToolExample('streaming-window-watermark-calculator', { v: (patch) => setV((p) => ({ ...p, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => computeWindows(v), [v]);
  return (
    <ToolPageShell slug="streaming-window-watermark-calculator" name="Streaming Window & Watermark Calculator"
      seoTitle="Tumbling vs Sliding vs Session Windows — Watermark & Lateness Calculator"
      seoDescription="Assign an event to tumbling/sliding/session windows, see watermark, firing time, late-data cutoff and state retention, with Flink, Spark and Kafka Streams code. Client-side."
      keywords="tumbling vs sliding window, watermark calculator, allowed lateness, session window gap, spark structured streaming watermark"
      icon={Timer}
      intro="Windows, watermarks and lateness are three numbers that decide when streaming results appear and which late events survive. Set them here and see exactly which windows an event lands in, when they fire, when late data is dropped, and the equivalent Flink, Spark and Kafka Streams code."
      guide={[
        { h: 'Event time is the only clock that matters', p: [
          'A window fires when the watermark — max event time seen minus your delay — passes its end. Wall-clock time is irrelevant: if the source stalls, output stalls, correctly. That single fact explains most “streaming is late” incidents, which are usually watermark delay plus window size doing exactly what was configured. The timeline below puts event, watermark, firing and drop-after on one axis so the trade-off is visible before it is deployed.',
          'Sliding windows multiply everything: a 10-minute window sliding every 5 minutes puts each event in 2 windows; sliding every minute puts it in 10, with state and compute to match. Session windows invert the definition — the gap of inactivity ends the window — so their state retention is gap plus delay plus lateness, per key, for as long as activity continues.',
        ] },
        { h: 'Choosing delay and lateness from data, not vibes', p: [
          'Measure lateness: event timestamp versus arrival timestamp, p95/p99 by source. Watermark delay near p95 keeps most data on time without holding every window hostage to the slowest device. Allowed lateness then covers the tail you are willing to correct, at the cost of re-emitted results — downstream must upsert, not append. Zero delay is a claim that your source is perfectly ordered; mobile, CDC and cross-region sources never are.',
        ], list: [
          'Windows are epoch-aligned [start, end) in Flink, Spark and Kafka Streams.',
          'State span ≈ size + watermark delay + allowed lateness, per key.',
          'Late-but-allowed data re-fires windows — plan for updates downstream.',
          'Illustrative clock times are minutes after midnight, UTC-naive.',
        ] },
      ]} faq={FAQ}>
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Window & watermark</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Window type" value={v.windowType} onChange={set('windowType')}>
                <option value="tumbling">Tumbling</option><option value="sliding">Sliding / hopping</option>
                <option value="session">Session</option>
              </SelectField>
              <Field label="Window size (min)" type="number" min="0" step="any" value={v.sizeMinutes} onChange={set('sizeMinutes')} />
              <Field label="Slide (min, sliding)" type="number" min="0" step="any" value={v.slideMinutes} onChange={set('slideMinutes')} />
              <Field label="Session gap (min)" type="number" min="0" step="any" value={v.gapMinutes} onChange={set('gapMinutes')} />
              <Field label="Watermark delay (min)" type="number" min="0" step="any" value={v.watermarkMinutes} onChange={set('watermarkMinutes')} hint="Max event time − delay" />
              <Field label="Allowed lateness (min)" type="number" min="0" step="any" value={v.latenessMinutes} onChange={set('latenessMinutes')} hint="Grace period after firing" />
              <Field label="Sample event (min after midnight)" type="number" step="any" value={v.eventMinutes} onChange={set('eventMinutes')} />
              <Field label="Max event time seen (min)" type="number" step="any" value={v.maxSeenMinutes} onChange={set('maxSeenMinutes')} />
            </div>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Assignment & timeline</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && <>
              <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">
                  Event at {fmtClock(Number(v.eventMinutes))} → {r.windowsPerEvent} window(s)</div>
                <p className="mt-1 font-mono text-sm text-ink">{r.windows.map((w) => w.label).join('  ')}</p>
                <p className="mt-1 text-sm text-ink-muted">Status vs watermark {r.watermarkLabel}: {r.eventStatus}.</p>
              </div>
              <dl className="space-y-2 text-sm text-ink-muted">
                <div className="flex justify-between"><dt>Watermark now</dt><dd className="font-mono text-ink">{r.watermarkLabel}</dd></div>
                <div className="flex justify-between"><dt>First window fires (event-time)</dt><dd className="font-mono text-ink">{r.firesLabel}</dd></div>
                <div className="flex justify-between"><dt>Late data dropped after</dt><dd className="font-mono text-ink">{r.droppedLabel}</dd></div>
                <div className="flex justify-between"><dt>State retention span / key</dt><dd className="font-mono text-ink">{r.stateRetention} min of event time</dd></div>
              </dl>
              {r.warnings.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                {r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
              <CodeBlock code={`${r.code.flink}\n\n${r.code.spark}\n\n${r.code.kafkaStreams}`} filename="windows.txt" />
            </>}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/how-to/how-to-set-watermarks-in-spark-structured-streaming', label: 'Set watermarks in Spark Structured Streaming', why: 'apply these numbers in Spark' },
          { href: '/glossary/watermark', label: 'Watermark (glossary)', why: 'event-time progress in one page' },
          { href: '/compare/flink-vs-spark-streaming', label: 'Flink vs Spark Streaming', why: 'engine choice behind the snippets' },
          { href: '/tools/kafka-consumer-lag-calculator', label: 'Kafka Consumer Lag Calculator', why: 'when the stream itself falls behind' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
