// src/pages/KafkaTopicConfigGeneratorPage.jsx (Batch T2 · I2)
import { useMemo, useState } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { useSearchParams } from 'react-router-dom';
import { Workflow } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { CodeBlock, CopyButton, ErrorBox, Field, PrivacyNote, SelectField, panelCls } from '@/components/tools/ToolWidgets';
import { KAFKA_TOPIC_PRESETS, generateKafkaTopic } from '@/lib/tools/kafkaTopic';
import { prefillUrl, readPrefill } from '@/lib/tools/toolUrlPrefill';

const KEYS = ['topic', 'partitions', 'replicationFactor', 'brokers', 'retentionHours', 'segmentMB', 'cleanupPolicy', 'minInsyncReplicas', 'acks', 'messagesPerSec', 'avgMessageKB', 'maxMessageKB', 'compression', 'compressionRatio'];

export default function KafkaTopicConfigGeneratorPage() {
  const [params] = useSearchParams();
  const pre = readPrefill(params.toString(), [...KEYS, 'preset']);
  const startIdx = Math.min(Math.max(parseInt(pre.preset, 10) || 0, 0), KAFKA_TOPIC_PRESETS.length - 1);
  const [v, setV] = useState({ ...KAFKA_TOPIC_PRESETS[startIdx].v, ...pre });
  useToolExample('kafka-topic-config-generator', { v: (patch) => setV((s) => ({ ...s, ...patch })) });
  const [active, setActive] = useState(startIdx);
  const set = (k) => (e) => { setV((s) => ({ ...s, [k]: e.target.value })); setActive(-1); };
  const r = useMemo(() => generateKafkaTopic(v), [v]);

  return (
    <ToolPageShell
      slug="kafka-topic-config-generator"
      name="Kafka Topic Config Generator"
      seoTitle="Kafka Topic Config Generator — Retention, Replication, min ISR"
      seoDescription="Turn throughput, retention and durability needs into a kafka-topics.sh command with retention.ms, segment.bytes, min.insync.replicas and matching producer acks — plus the durability traps flagged."
      keywords="kafka topic config generator, retention.ms example, min.insync.replicas, kafka-topics.sh create, acks all durability"
      icon={Workflow}
      intro="Topic settings are where durability is decided and where it is quietly lost. Describe the traffic and how much loss you can tolerate; get the create command, the topic properties, the producer settings that must match, and warnings when the combination only looks durable."
      minutes={2}
      presets={KAFKA_TOPIC_PRESETS.map((p, i) => ({
        id: String(i), label: p.label, active: active === i,
        onSelect: () => { setV(p.v); setActive(i); },
      }))}
      guide={[
        { h: 'Durability is a pair of settings, not one', p: [
          'The most common Kafka durability bug is acks=all on the producer with min.insync.replicas=1 on the topic. It reads as "wait for everyone" and behaves as "wait for the leader": if the leader acknowledges and then dies before followers replicate, acknowledged messages are gone and a new leader is elected without them. The setting that gives acks=all its meaning is min.insync.replicas — with replication factor 3 and min ISR 2, a write is acknowledged only when two replicas hold it, so any single broker can die without losing acknowledged data.',
          'Push min ISR to 3 and the trade flips: maximum durability, but losing any replica makes produces fail until it returns. RF-1 is the standard balance for orders and payments; clickstream and metrics often accept acks=1 or even 0 because the data is replayable or disposable. This generator makes you choose explicitly and flags the combinations that only look safe, including unclean.leader.election.enable=false, which refuses to elect an out-of-sync replica and trade data loss for availability.',
        ] },
        { h: 'Retention, segments and the disk bill', p: [
          'retention.ms is a promise that segment.bytes can break: Kafka deletes closed segments, so if a segment takes longer to fill than the retention window, data lives past retention. The estimate here multiplies your throughput by retention, replication factor and compression ratio to size the topic, and checks segment roll time per partition against retention. Compaction is a different contract entirely — cleanup.policy=compact keeps the latest value per key indefinitely, retention.ms stops applying to keyed records, and the topic sizes by distinct keys rather than time. That is right for CDC changelogs and state topics, wrong for event history.',
        ], list: [
          'Partitions cap consumer parallelism; size for incident catch-up, not steady state.',
          'max.message.bytes over 1 MB needs matching broker, producer and consumer limits.',
          'Topic names: lowercase, dotted, versioned (orders.events.v1); never mix "." and "_".',
          'Changing partitions later breaks key ordering guarantees — choose once, generously.',
        ] },
      ]}
      formula={{
        title: 'The arithmetic',
        code: 'retention.ms   = retention hours x 3,600,000\nsegment.bytes  = segment MB x 1,048,576\nstorage (est.) = msgs/sec x avg KB x compression ratio\n                 x retention seconds x replication factor',
        note: 'Storage is an estimate from your inputs; indexes and segment overhead add a few percent, compacted topics size by distinct keys.',
      }}
      assumptions={[
        { label: 'Compression ratio', defaultValue: '0.35 (JSON + lz4)', changeWhen: 'Avro/Protobuf payloads compress less; measure stored ÷ raw on an existing topic.' },
        { label: 'Throughput', defaultValue: 'Steady messages/sec you enter', changeWhen: 'Peak-heavy traffic: size retention storage on average, partitions on peak.' },
        { label: 'Broker count', defaultValue: 'Used for RF validation + per-broker storage', changeWhen: 'Tiered storage or rack awareness change placement, not these numbers.' },
      ]}
      examples={[
        { tag: 'Durable', title: 'Orders: RF 3, min ISR 2, acks=all', body: '12 partitions, 7-day retention, 5,000 msgs/sec at 2 KB. Acknowledged writes survive one broker loss.', result: 'retention.ms=604800000', resultNote: 'Consumers upgrade against a 7-day replay window.' },
        { tag: 'Trap', title: 'Payments with min ISR 1', body: 'acks=all looks strict, but the leader alone can acknowledge. One leader crash can lose acknowledged payments.', result: 'Warning: durability theatre', resultNote: 'Fix is min.insync.replicas=2, not more retries.' },
        { tag: 'Compacted', title: 'CDC changelog, infinite retention', body: 'cleanup.policy=compact keeps the latest row per customer key; tombstones expire via delete.retention.ms.', result: 'retention.ms=-1 + compaction', resultNote: 'Sizes by distinct keys, not by time.' },
      ]}
      faq={[
        { q: 'What retention.ms should I use?', a: 'Long enough to replay after your worst realistic consumer outage plus deploy time — 7 days (604800000) is the common default for event topics. Retention is also your recovery window: once a record ages out, only the lake/warehouse copy can rebuild state. Short retention with slow incident response is how "we will just replay" becomes data loss.' },
        { q: 'How many partitions do I need?', a: 'At least the consumer parallelism you need during catch-up, because one partition feeds at most one consumer per group. Beyond that, partitions are ordered logs: more partitions raise throughput and metadata/rebalance cost. Increasing partitions later is possible but breaks the key-to-partition mapping, so ordering per key is only guaranteed within the old layout. Choose generously once.' },
        { q: 'acks=all vs min.insync.replicas — which one protects me?', a: 'Both, together. acks=all makes the producer wait for all in-sync replicas; min.insync.replicas defines how many replicas must be in sync for that wait to succeed. With min ISR 1, "all in-sync" can be just the leader. RF 3 + min ISR 2 + acks=all is the standard durable trio; add enable.idempotence=true to avoid duplicates on retry.' },
        { q: 'Delete vs compact cleanup policy?', a: 'Delete removes segments older than retention — right for event history. Compact keeps the newest value per key forever — right for changelogs, CDC and state topics where the current value matters. delete,compact does both: compacted, with a retention bound. Compacted topics need keys on every record; null-key records are never compacted away.' },
        { q: 'Why is my topic using more disk than retention suggests?', a: 'Deletion happens per closed segment. If segment.bytes is large relative to per-partition throughput, the active segment holds data well past retention.ms. Lower segment.bytes or set segment.ms so segments roll on time as well as size. Replication multiplies everything: storage = data × RF, spread across brokers.' },
        { q: 'Can I change these settings on an existing topic?', a: 'Most topic configs can be altered live with kafka-configs.sh (the generator emits that command too). Partitions can only increase, replication factor changes need partition reassignment, and cleanup.policy changes apply going forward. Retention decreases take effect quickly — check no consumer still needs the data you are about to expire.' },
      ]}
      relatedReading={[
        { kind: 'Article', title: 'Lock-free CDC snapshot-to-binlog handoff: architecture & Python guide', href: '/articles/cdc-snapshot-to-binlog-handoff-watermark-architecture', meta: 'Read first' },
        { kind: 'How-to', title: 'How to choose a partition count for a Kafka topic', href: '/how-to/how-to-choose-partition-count-for-kafka-topic' },
        { kind: 'How-to', title: 'How to configure an exactly-once producer in Kafka', href: '/how-to/how-to-configure-exactly-once-producer-in-kafka' },
        { kind: 'Glossary', title: 'Apache Kafka', href: '/glossary/apache-kafka' },
      ]}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className={panelCls}>
          <h2 className="font-serif text-xl font-semibold text-ink">Topic shape</h2>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Topic name" value={v.topic} onChange={set('topic')} hint="Lowercase, dotted, versioned" />
            <Field label="Partitions" type="number" min="1" step="1" value={v.partitions} onChange={set('partitions')} />
            <Field label="Replication factor" type="number" min="1" step="1" value={v.replicationFactor} onChange={set('replicationFactor')} />
            <Field label="Brokers in cluster" type="number" min="1" step="1" value={v.brokers} onChange={set('brokers')} />
            <Field label="Retention (hours, -1 = infinite)" type="number" step="any" value={v.retentionHours} onChange={set('retentionHours')} />
            <Field label="Segment size (MB)" type="number" min="1" step="any" value={v.segmentMB} onChange={set('segmentMB')} />
            <SelectField label="Cleanup policy" value={v.cleanupPolicy} onChange={set('cleanupPolicy')}>
              <option value="delete">delete (time-based)</option>
              <option value="compact">compact (latest per key)</option>
              <option value="delete,compact">delete,compact (both)</option>
            </SelectField>
            <Field label="min.insync.replicas" type="number" min="1" step="1" value={v.minInsyncReplicas} onChange={set('minInsyncReplicas')} hint="RF-1 is the usual balance" />
            <SelectField label="Producer acks" value={v.acks} onChange={set('acks')}>
              <option value="all">all (durable with min ISR ≥ 2)</option>
              <option value="1">1 (leader only)</option>
              <option value="0">0 (fire-and-forget)</option>
            </SelectField>
            <SelectField label="Compression" value={v.compression} onChange={set('compression')}>
              <option value="lz4">lz4</option><option value="zstd">zstd</option>
              <option value="snappy">snappy</option><option value="gzip">gzip</option>
              <option value="none">none</option>
            </SelectField>
            <Field label="Messages / sec" type="number" min="0" step="any" value={v.messagesPerSec} onChange={set('messagesPerSec')} />
            <Field label="Average message (KB)" type="number" min="0" step="any" value={v.avgMessageKB} onChange={set('avgMessageKB')} />
            <Field label="Max message (KB)" type="number" min="1" step="any" value={v.maxMessageKB} onChange={set('maxMessageKB')} />
            <Field label="Compression ratio (stored ÷ raw)" type="number" min="0.01" max="1" step="0.01" value={v.compressionRatio} onChange={set('compressionRatio')} hint="0.35 typical for JSON + lz4" />
          </div>
          <CopyButton text={`${window.location.origin}${prefillUrl(window.location.pathname, Object.fromEntries(KEYS.map((k) => [k, v[k]])))}`} label="Copy link with these settings" />
          <PrivacyNote>Config generation runs locally; the share link carries only these settings as URL parameters.</PrivacyNote>
        </div>
        <div className={panelCls} aria-live="polite">
          <h2 className="font-serif text-xl font-semibold text-ink">Generated config</h2>
          <ErrorBox errors={r.errors} />
          {!r.errors?.length && (
            <>
              <p className="text-sm text-ink-muted"><strong className="text-ink">Durability:</strong> {r.durability}</p>
              {r.warnings.length > 0 && (
                <ul className="space-y-1 text-sm text-ink-muted">
                  {r.warnings.map((w, i) => <li key={i}><span className="font-semibold text-rust-600">warning</span> — {w}</li>)}
                </ul>
              )}
              <dl className="space-y-2 text-sm text-ink-muted">
                <div className="flex justify-between"><dt>Raw throughput</dt><dd className="font-mono text-ink">{r.estimates.rawMBps} MB/s</dd></div>
                <div className="flex justify-between"><dt>Stored throughput</dt><dd className="font-mono text-ink">{r.estimates.storedMBps} MB/s</dd></div>
                <div className="flex justify-between"><dt>Storage at retention (× RF)</dt><dd className="font-mono text-ink">{r.estimates.storageGB == null ? 'key-bound (compacted)' : `${r.estimates.storageGB.toLocaleString()} GB`}</dd></div>
                {r.estimates.storagePerBrokerGB != null && <div className="flex justify-between"><dt>Per broker (even spread)</dt><dd className="font-mono text-ink">{r.estimates.storagePerBrokerGB.toLocaleString()} GB</dd></div>}
                {r.estimates.segmentRollHours != null && <div className="flex justify-between"><dt>Segment roll per partition</dt><dd className="font-mono text-ink">~{r.estimates.segmentRollHours} h</dd></div>}
              </dl>
              <h3 className="text-sm font-semibold text-ink">Create the topic</h3>
              <CodeBlock code={r.createCommand} filename="create-topic.sh" />
              <h3 className="text-sm font-semibold text-ink">Topic properties</h3>
              <CodeBlock code={r.topicProperties} filename="topic.properties" />
              <h3 className="text-sm font-semibold text-ink">Matching producer settings</h3>
              <CodeBlock code={r.producerProperties} filename="producer.properties" />
              <h3 className="text-sm font-semibold text-ink">Alter an existing topic instead</h3>
              <CodeBlock code={r.alterCommand} />
              <p className="text-xs text-ink-muted">{r.estimates.note}</p>
            </>
          )}
        </div>
      </div>
    </ToolPageShell>
  );
}
