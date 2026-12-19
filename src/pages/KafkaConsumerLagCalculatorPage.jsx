// src/pages/KafkaConsumerLagCalculatorPage.jsx (Batch T1 · I1)
import { useMemo, useState } from 'react';
import { Gauge } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CopyButton, RelatedLinks, PrivacyNote, panelCls } from '@/components/tools/ToolWidgets';
import { computeKafkaLag, formatDuration } from '@/lib/tools/kafkaLag';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'How long will my Kafka consumer group take to catch up?', a: 'Catch-up time is lag divided by the net drain rate: total consume rate minus produce rate. If producers add 1,000 msgs/sec and your consumers drain 2,000 msgs/sec, a lag of 3.6 million messages clears in one hour. If consume rate is at or below produce rate, the group never catches up — lag grows until something changes.' },
  { q: 'Why does adding consumers stop helping?', a: 'Within one consumer group, each partition is assigned to at most one consumer. Once consumer count reaches partition count, extra instances get no partitions and sit idle. Past that ceiling your levers are faster per-consumer processing (batching, async writes, fewer round-trips), more partitions, or slower production.' },
  { q: 'How do I measure per-consumer throughput honestly?', a: 'Measure one consumer doing its real work — deserialise, transform, write to the sink, commit offsets — over a few minutes at steady state. A consumer that only polls can read 10x faster than one that writes row-by-row to a warehouse, so benchmark the sink path, including its slowest downstream call.' },
  { q: 'What if one partition holds most of the lag?', a: 'Then the group catch-up time is set by that partition, not the average: it still gets exactly one consumer. This usually means a hot key. Short-term, that consumer is your bottleneck; long-term, revisit the partition key so load spreads, and check for a poison-pill record repeatedly failing on that partition.' },
  { q: 'Should I just reset offsets to skip the lag?', a: 'Only if the skipped data is genuinely disposable or replayable from another source. Resetting offsets trades lag for data loss. Prefer scaling consumers to the partition ceiling first, then decide with the data owner whether the backlog still has value — for example, stale clickstream may not, orders always do.' },
  { q: 'Where do I get lag and rates?', a: 'kafka-consumer-groups.sh --describe shows per-partition lag for a group; Burrow, AKHQ, Confluent Control Center and Prometheus kafka_exporter expose the same. Produce rate is the topic ingress rate; consume rate is records-consumed-rate per instance from consumer metrics.' },
];

const PRESETS = [
  { label: 'Deploy backlog', v: { lag: '3600000', produceRate: '1000', perConsumerRate: '500', consumers: '4', partitions: '12', targetHours: '1', hottestPartitionLag: '' } },
  { label: 'Never catching up', v: { lag: '500000', produceRate: '3000', perConsumerRate: '500', consumers: '4', partitions: '6', targetHours: '2', hottestPartitionLag: '' } },
  { label: 'Hot partition', v: { lag: '1000000', produceRate: '600', perConsumerRate: '500', consumers: '12', partitions: '12', targetHours: '', hottestPartitionLag: '800000' } },
];

export default function KafkaConsumerLagCalculatorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('kafka-consumer-lag-calculator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => computeKafkaLag(v), [v]);
  const summary = r.errors?.length ? '' : `Kafka lag: ${Number(v.lag).toLocaleString()} msgs, produce ${v.produceRate}/s, ${r.effectiveConsumers} effective consumers x ${v.perConsumerRate}/s, net drain ${r.netDrainRate.toLocaleString()}/s, catch-up ${r.catchUpLabel}.`;

  return (
    <ToolPageShell
      slug="kafka-consumer-lag-calculator"
      name="Kafka Consumer Lag & Catch-Up Calculator"
      seoTitle="Kafka Consumer Lag Calculator — How Long to Catch Up?"
      seoDescription="Free Kafka consumer lag calculator. Enter lag, produce and per-consumer rates, consumers and partitions to get catch-up time, required parallelism and the partition ceiling."
      keywords="kafka consumer lag calculator, kafka lag catch up time, consumer group lag, kafka scaling consumers partitions"
      icon={Gauge}
      intro="Lag is only scary until you divide it by the net drain rate. Enter your group's lag, how fast producers write, and how fast one consumer really drains — including its sink writes — and get the catch-up time, the parallelism a deadline needs, and whether partitions cap you before consumers do."
      guide={[
        { h: 'The arithmetic behind the alert', p: [
          'Every lag alert reduces to one subtraction: consume rate minus produce rate. A group draining 2,000 messages a second against 1,000 a second of production clears a million-message backlog in about 17 minutes. The same backlog against 1,900 a second of production takes nearly three hours, and at parity it never clears at all. That is why two incidents with identical lag graphs can have completely different severities — the slope matters more than the height.',
          'The input people get wrong is per-consumer rate. It is not what Kafka can deliver; it is what your consumer finishes, end to end, including deserialisation, enrichment calls, sink writes and offset commits. Measure it from records-consumed-rate on a single instance during steady state, not from a load test of an empty poll loop.',
        ] },
        { h: 'The partition ceiling, stated plainly', p: [
          'Parallelism in a consumer group is capped by partition count. Twelve partitions means at most twelve busy consumers, however many instances you deploy. When the calculator says a one-hour deadline needs 20 consumers on a 12-partition topic, no autoscaling policy fixes that — you need more partitions (with the key-ordering caveat that brings), a faster consumer, or a longer deadline. Sizing partitions for the consumer parallelism you will need during an incident, not just steady state, is the lesson most teams learn exactly once.',
        ], list: [
          'Consumers below partitions: scale out first — it is the cheapest lever.',
          'Consumers at partitions and still growing: profile the sink path before touching Kafka.',
          'One partition dominating lag: suspect a hot key or a poison-pill record, not capacity.',
          'Lag flat but high: you are at parity; any deploy or rebalance pushes you backwards.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Your consumer group</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Current lag (messages)" type="number" min="0" value={v.lag} onChange={set('lag')} />
              <Field label="Produce rate (msgs/sec)" type="number" min="0" value={v.produceRate} onChange={set('produceRate')} hint="Topic ingress right now" />
              <Field label="Per-consumer rate (msgs/sec)" type="number" min="0" value={v.perConsumerRate} onChange={set('perConsumerRate')} hint="One instance, real sink work included" />
              <Field label="Consumers in group" type="number" min="1" step="1" value={v.consumers} onChange={set('consumers')} />
              <Field label="Topic partitions" type="number" min="1" step="1" value={v.partitions} onChange={set('partitions')} hint="The parallelism ceiling" />
              <Field label="Catch up within (hours, optional)" type="number" min="0" step="any" value={v.targetHours} onChange={set('targetHours')} />
              <Field label="Hottest partition lag (optional)" type="number" min="0" value={v.hottestPartitionLag} onChange={set('hottestPartitionLag')} hint="From --describe, if skewed" />
            </div>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Catch-up</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                  <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Time to catch up</div>
                  <div className="font-serif text-4xl font-semibold text-ink">{r.catchUpLabel}</div>
                  <p className="mt-1 text-sm text-ink-muted">{r.verdict}</p>
                </div>
                <dl className="space-y-2 text-sm text-ink-muted">
                  <div className="flex justify-between"><dt>Effective consumers</dt><dd className="font-mono text-ink">{r.effectiveConsumers} of {r.consumers}{r.idleConsumers ? ` (${r.idleConsumers} idle)` : ''}</dd></div>
                  <div className="flex justify-between"><dt>Total consume rate</dt><dd className="font-mono text-ink">{r.totalConsumeRate.toLocaleString()}/s</dd></div>
                  <div className="flex justify-between"><dt>Net drain rate</dt><dd className="font-mono text-ink">{r.netDrainRate.toLocaleString()}/s</dd></div>
                  <div className="flex justify-between"><dt>Lag after 1 hour</dt><dd className="font-mono text-ink">{Math.round(r.lagAfterOneHour).toLocaleString()}</dd></div>
                  {r.required && <div className="flex justify-between"><dt>Consumers for {r.required.targetHours}h deadline</dt><dd className="font-mono text-ink">{r.required.requiredConsumers}{r.required.feasibleWithPartitions ? '' : ` — needs ${r.required.partitionsNeeded} partitions`}</dd></div>}
                  {r.hottest && <div className="flex justify-between"><dt>Hottest partition ({r.hottest.shareOfLagPct.toFixed(0)}% of lag)</dt><dd className="font-mono text-ink">{formatDuration(r.hottest.catchUpSeconds)}{r.hottest.dominates ? ' — dominates' : ''}</dd></div>}
                </dl>
                <CopyButton text={summary} label="Copy summary for the incident thread" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/kafka-partition-calculator', label: 'Kafka Partition Calculator', why: 'size partitions before lag teaches you the ceiling' },
          { href: '/glossary/consumer-lag', label: 'Consumer lag (glossary)', why: 'the definition behind the metric' },
          { href: '/how-to/how-to-diagnose-consumer-lag-in-kafka', label: 'Diagnose consumer lag in Kafka', why: 'step-by-step when the number keeps growing' },
          { href: '/how-to/how-to-choose-partition-count-for-kafka-topic', label: 'Choose partition count for a Kafka topic', why: 'headroom for incident parallelism' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
