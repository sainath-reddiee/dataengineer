// src/pages/KafkaPartitionCalculatorPage.jsx
// Kafka partition count + retention storage calculator.
import React, { useMemo, useState } from 'react';
import { Database } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';

const FAQ = [
  {
    q: 'How many partitions should a Kafka topic have?',
    a: 'A widely used rule of thumb is partitions = max(T/p, T/c), where T is the target throughput, p is what one partition can sustain on the producer side and c is what one partition can sustain on the consumer side. Measure p and c on your own hardware with kafka-producer-perf-test and a realistic consumer, then add 20 to 50 percent headroom for growth.',
  },
  {
    q: 'Can I add partitions to a topic later?',
    a: 'You can increase the partition count but never decrease it. Adding partitions changes the key-to-partition mapping for new records, so ordering guarantees per key are broken across the change. For keyed topics, size generously up front instead of resizing.',
  },
  {
    q: 'Is there a downside to too many partitions?',
    a: 'Yes. Each partition adds open file handles, memory on brokers and clients, longer leader election and recovery time, and more end-to-end latency when replication is bottlenecked. Clusters on KRaft handle far more partitions than ZooKeeper clusters did, but keep partitions per broker in the low thousands unless you have tested higher.',
  },
  {
    q: 'How does replication factor affect storage?',
    a: 'Every byte is stored replication-factor times. A topic receiving 50 MB/s with a 7 day retention and replication factor 3 stores roughly 50 x 86,400 x 7 x 3 = about 90 TB on disk. Compression reduces this, so apply your observed compression ratio to the producer rate.',
  },
  {
    q: 'Does the number of consumers have to match the number of partitions?',
    a: 'Within one consumer group each partition is read by at most one consumer, so consumers beyond the partition count sit idle. It is fine to have fewer consumers than partitions; each consumer then handles several partitions.',
  },
];

const num = (v, d = 0) => {
  const n = parseFloat(v);
  return Number.isFinite(n) && n >= 0 ? n : d;
};

function Field({ label, hint, value, onChange, step = 'any' }) {
  return (
    <label className="block">
      <span className="text-sm text-gray-300">{label}</span>
      <input
        type="number"
        min="0"
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-white px-3 py-2 text-sm"
      />
      {hint && <span className="text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

export default function KafkaPartitionCalculatorPage() {
  const [mode, setMode] = useState('mbps');
  const [mbps, setMbps] = useState('100');
  const [msgsPerSec, setMsgsPerSec] = useState('50000');
  const [msgKb, setMsgKb] = useState('2');
  const [prodRate, setProdRate] = useState('10');
  const [consRate, setConsRate] = useState('20');
  const [headroom, setHeadroom] = useState('30');
  const [rf, setRf] = useState('3');
  const [retention, setRetention] = useState('7');
  const [compression, setCompression] = useState('1');

  const r = useMemo(() => {
    const raw = mode === 'mbps' ? num(mbps) : (num(msgsPerSec) * num(msgKb)) / 1024;
    const target = raw * (1 + num(headroom) / 100);
    const p = Math.max(num(prodRate, 1), 0.001);
    const c = Math.max(num(consRate, 1), 0.001);
    const byProducer = Math.ceil(target / p);
    const byConsumer = Math.ceil(target / c);
    const partitions = Math.max(byProducer, byConsumer, 1);
    const factor = Math.max(num(compression, 1), 0.1);
    const rfN = Math.max(Math.round(num(rf, 1)), 1);
    const onDiskMBps = (raw / factor) * rfN;
    const storageTB = (onDiskMBps * 86400 * num(retention)) / 1e6;
    const replicationNet = (raw / factor) * (rfN - 1);
    return { raw, target, byProducer, byConsumer, partitions, storageTB, replicationNet, rfN };
  }, [mode, mbps, msgsPerSec, msgKb, prodRate, consRate, headroom, rf, retention, compression]);

  const nextPow2 = 2 ** Math.ceil(Math.log2(r.partitions));

  return (
    <ToolPageShell
      slug="kafka-partition-calculator"
      name="Kafka Partition Calculator"
      seoTitle="Kafka Partition Calculator 2026 - How Many Partitions Do I Need?"
      seoDescription="Free Kafka partition calculator. Enter throughput, per-partition producer and consumer rates, replication factor and retention to get the partition count and disk storage you need."
      keywords="kafka partition calculator, how many kafka partitions, kafka topic sizing, kafka partition count, kafka storage calculator"
      icon={Database}
      intro="Work out how many partitions a Kafka topic needs and how much disk its retention window will consume. Enter your target throughput and what one partition can sustain, and the calculator applies the standard max(T/p, T/c) sizing rule with headroom."
      guide={[
        {
          h: 'The sizing rule',
          p: [
            'Partition count is the unit of parallelism in Kafka. The throughput of a topic is bounded by the slowest side: how fast producers can write to a single partition, and how fast one consumer can read and process a single partition. Dividing the target throughput by each rate and taking the larger result gives the minimum partition count.',
            'Per-partition rates depend heavily on message size, compression, batching, acks and what the consumer does with each record. A plain consumer that only forwards bytes can read far faster than one that writes to a warehouse, so measure with your real consumer logic before trusting the defaults of 10 MB/s and 20 MB/s used here.',
          ],
        },
        {
          h: 'Choosing the final number',
          p: ['Round up, leave growth headroom, and prefer a number with many divisors so consumer groups can scale evenly.'],
          list: [
            'Keyed topics: size for the next 12 to 24 months because increasing partitions later breaks per-key ordering.',
            'Unkeyed topics: you can start smaller and add partitions as load grows.',
            'Pick a count divisible by the consumer instance counts you expect to run (for example 12, 24, 48 or 96).',
            'Keep total partitions per broker modest; thousands per broker is common, tens of thousands needs testing.',
          ],
        },
      ]}
      related={[
        { to: '/tools/json-parquet-avro-converter', title: 'JSON / Parquet / Avro Converter', text: 'Inspect Avro payloads from your topics.' },
        { to: '/tools/spark-executor-sizing-calculator', title: 'Spark Executor Sizing Calculator', text: 'Size the consumers that process the stream.' },
        { to: '/tools/cron-expression-builder', title: 'Cron Expression Builder', text: 'Schedule the batch jobs that read from Kafka.' },
        { to: '/tools/unix-timestamp-converter', title: 'Unix Timestamp Converter', text: 'Decode record timestamps and offsets.' },
      ]}
      faq={FAQ}
    >
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-5 space-y-4">
          <h2 className="text-lg font-semibold text-white">Inputs</h2>
          <div className="flex gap-2">
            {[['mbps', 'I know MB/s'], ['msgs', 'I know msgs/s']].map(([k, l]) => (
              <button
                key={k}
                onClick={() => setMode(k)}
                className={`px-3 py-1.5 rounded-lg text-sm border ${mode === k ? 'bg-cyan-600 border-cyan-500 text-white' : 'bg-slate-900 border-slate-700 text-gray-300'}`}
              >
                {l}
              </button>
            ))}
          </div>
          {mode === 'mbps' ? (
            <Field label="Target throughput (MB/s)" value={mbps} onChange={setMbps} />
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Messages per second" value={msgsPerSec} onChange={setMsgsPerSec} />
              <Field label="Avg message size (KB)" value={msgKb} onChange={setMsgKb} />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Producer MB/s per partition" hint="Measured p" value={prodRate} onChange={setProdRate} />
            <Field label="Consumer MB/s per partition" hint="Measured c" value={consRate} onChange={setConsRate} />
            <Field label="Growth headroom (%)" value={headroom} onChange={setHeadroom} />
            <Field label="Compression ratio" hint="1 = none, 3 = 3x smaller" value={compression} onChange={setCompression} />
            <Field label="Replication factor" value={rf} onChange={setRf} step="1" />
            <Field label="Retention (days)" value={retention} onChange={setRetention} />
          </div>
        </div>

        <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-5 space-y-3">
          <h2 className="text-lg font-semibold text-white">Result</h2>
          <div className="rounded-xl bg-slate-900/70 border border-cyan-700/50 p-4">
            <div className="text-xs text-gray-400 uppercase tracking-wider">Minimum partitions</div>
            <div className="text-4xl font-bold text-cyan-300">{r.partitions}</div>
            <div className="text-xs text-gray-500 mt-1">Nearest power of two: {nextPow2}</div>
          </div>
          <dl className="text-sm text-gray-300 space-y-2">
            <div className="flex justify-between"><dt>Throughput with headroom</dt><dd className="font-mono text-cyan-200">{r.target.toFixed(1)} MB/s</dd></div>
            <div className="flex justify-between"><dt>Needed for producers</dt><dd className="font-mono text-cyan-200">{r.byProducer}</dd></div>
            <div className="flex justify-between"><dt>Needed for consumers</dt><dd className="font-mono text-cyan-200">{r.byConsumer}</dd></div>
            <div className="flex justify-between"><dt>Disk for retention (all replicas)</dt><dd className="font-mono text-cyan-200">{r.storageTB.toFixed(2)} TB</dd></div>
            <div className="flex justify-between"><dt>Replication traffic</dt><dd className="font-mono text-cyan-200">{r.replicationNet.toFixed(1)} MB/s</dd></div>
          </dl>
          <p className="text-xs text-gray-500">
            Bottleneck: {r.byProducer >= r.byConsumer ? 'producer side' : 'consumer side'}. Storage uses decimal terabytes and excludes index files and overhead (add roughly 10 percent).
          </p>
        </div>
      </div>
    </ToolPageShell>
  );
}
