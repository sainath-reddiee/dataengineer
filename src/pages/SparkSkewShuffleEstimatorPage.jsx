// src/pages/SparkSkewShuffleEstimatorPage.jsx (Batch T3 · I4)
import { useMemo, useState } from 'react';
import { Gauge } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls } from '@/components/tools/ToolWidgets';
import { estimateSkew } from '@/lib/tools/sparkSkew';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'How do I measure the hottest key share?', a: 'Group by the join/group key and take the top count over the total: SELECT key, COUNT(*) c FROM t GROUP BY key ORDER BY c DESC LIMIT 10, or approx_count_distinct plus a sampled top-k on huge tables. The Spark UI also shows it indirectly — one task with 10× the shuffle read of the median is skew until proven otherwise.' },
  { q: 'AQE skew join or salting — which first?', a: 'AQE first, always, on Spark 3+: spark.sql.adaptive.skewJoin splits skewed partitions at runtime with no code change and no small-side explosion. Salt when AQE is unavailable, when the skew is in a groupBy aggregation it cannot split the same way, or when one key is so dominant that even split partitions stay hot.' },
  { q: 'How many shuffle partitions should I have?', a: 'Two constraints: partition size (aim ~64–256 MB of shuffle data per partition; 128 MB is the default target here) and parallelism (roughly 2–4 tasks per core so stragglers do not idle the cluster). Take the larger of the two. The old default of 200 is wrong in both directions — far too few for 200 GB, far too many for 200 MB.' },
  { q: 'When is a broadcast join the real fix?', a: 'When the small side genuinely fits executor memory (hundreds of MB, not GBs) after filtering. Broadcasting removes the shuffle — and therefore the skew — entirely. Raising autoBroadcastJoinThreshold blindly on a multi-GB side trades skew for executor OOM.' },
  { q: 'My distinct key count is lower than my partitions. Problem?', a: 'Yes: parallelism is capped by key count for a keyed shuffle. Fifty keys across 200 partitions means 150 empty tasks and a stage time set by the biggest key. No config fixes that; salting or a different aggregation strategy does.' },
  { q: 'How accurate is this estimator?', a: 'It is arithmetic on the numbers you give it, not a simulation: it cannot see compression, your DAG, spill, or AQE runtime coalescing. Use the Spark UI shuffle read/write of the skewed stage as the size input, not raw table size, and treat the verdict as triage — severe skew here means measure the top keys, not that salting is automatically correct.' },
];
const PRESETS = [
  { label: 'Hot customer join', v: { totalGB: '200', rowsMillions: '800', distinctKeys: '50000', hottestKeyPct: '35', shufflePartitions: '200', totalCores: '64', targetPartitionMB: '128', smallSideGB: '40' } },
  { label: 'Null-key pile-up', v: { totalGB: '60', rowsMillions: '300', distinctKeys: '120000', hottestKeyPct: '18', shufflePartitions: '200', totalCores: '32', targetPartitionMB: '128', smallSideGB: '2' } },
  { label: 'Healthy shuffle', v: { totalGB: '25', rowsMillions: '100', distinctKeys: '900000', hottestKeyPct: '0.4', shufflePartitions: '200', totalCores: '32', targetPartitionMB: '128', smallSideGB: '0.2' } },
];

export default function SparkSkewShuffleEstimatorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('spark-skew-shuffle-estimator', { v: (patch) => setV((p) => ({ ...p, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => estimateSkew(v), [v]);
  return (
    <ToolPageShell slug="spark-skew-shuffle-estimator" name="Spark Skew & Shuffle Estimator"
      seoTitle="Spark Data Skew Calculator — Salting Factor, Shuffle Partitions, AQE"
      seoDescription="Enter shuffle size, key cardinality and hottest-key share to get skew verdict, straggler factor, recommended shuffle partitions, salting factor and AQE/PySpark code. Client-side."
      keywords="spark data skew, spark salting, shuffle partitions calculator, adaptive query execution skew join"
      icon={Gauge}
      intro="One hot key can hold a whole stage hostage while 63 executors idle. Enter the skewed stage\u2019s shuffle size and the hottest key\u2019s share to see the straggler factor, the partition count the data actually needs, and whether AQE, broadcasting or salting is the honest fix — in that order."
      guide={[
        { h: 'Skew is a max problem, not an average problem', p: [
          'A stage finishes when its slowest task finishes. If one key holds 35% of 200 GB, that key\u2019s 70 GB lands on one task however many partitions you configure, because every row with the same key must meet in the same partition. Average partition size can look perfectly healthy while the stage runs 50× longer than the median task — which is why the estimator leads with the hottest-task-to-average ratio, not the average.',
          'The usual suspects are a default/null key absorbing unmatched rows, one giant customer or country, and a boolean or status column used as a join key. Measure the top keys before touching config; the fix for a null-key pile-up is often filtering or coalescing nulls, not salting.',
        ] },
        { h: 'Fix order: AQE, broadcast, partitions, salt', p: [
          'Adaptive Query Execution\u2019s skew-join handling splits skewed partitions at runtime and needs no code change — try it first on Spark 3+. If the small side fits memory, a broadcast join deletes the shuffle entirely. Partition count fixes average size, never the hot key. Salting — splitting the hot key N ways and exploding the small side N× — is the reliable last resort, and the estimator computes N from your target partition size so no salted slice stays hot.',
        ], list: [
          'Size input = Spark UI shuffle read/write of the skewed stage, not table size.',
          'Target ~128 MB per shuffle partition and 2–4 tasks per core.',
          'Distinct keys below partition count caps parallelism by construction.',
          'Heuristic triage, not a simulator — verify in the Spark UI.',
        ] },
      ]} faq={FAQ}>
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">The skewed stage</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Shuffle-side size (GB)" type="number" min="0" step="any" value={v.totalGB} onChange={set('totalGB')} hint="Spark UI shuffle read/write" />
              <Field label="Rows (millions, optional)" type="number" min="0" step="any" value={v.rowsMillions} onChange={set('rowsMillions')} />
              <Field label="Distinct keys" type="number" min="0" value={v.distinctKeys} onChange={set('distinctKeys')} />
              <Field label="Hottest key share %" type="number" min="0" max="100" step="any" value={v.hottestKeyPct} onChange={set('hottestKeyPct')} hint="Top key count ÷ total" />
              <Field label="Shuffle partitions now" type="number" min="1" value={v.shufflePartitions} onChange={set('shufflePartitions')} />
              <Field label="Total cores" type="number" min="1" value={v.totalCores} onChange={set('totalCores')} />
              <Field label="Target partition (MB)" type="number" min="16" value={v.targetPartitionMB} onChange={set('targetPartitionMB')} />
              <Field label="Small side (GB, optional)" type="number" min="0" step="any" value={v.smallSideGB} onChange={set('smallSideGB')} hint="For broadcast check" />
            </div>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Verdict</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && <>
              <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Skew: {r.verdict}</div>
                <p className="mt-1 text-sm text-ink">{r.stragglerNote}</p>
              </div>
              <dl className="space-y-2 text-sm text-ink-muted">
                <div className="flex justify-between"><dt>Hottest key size</dt><dd className="font-mono text-ink">{r.hottestMB.toFixed(0)} MB{r.hottestRows ? ` · ${(r.hottestRows / 1e6).toFixed(1)}M rows` : ''}</dd></div>
                <div className="flex justify-between"><dt>Average partition</dt><dd className="font-mono text-ink">{r.avgPartitionMB.toFixed(1)} MB</dd></div>
                <div className="flex justify-between"><dt>Straggler factor</dt><dd className="font-mono text-ink">{r.skewRatio.toFixed(1)}× average</dd></div>
                <div className="flex justify-between"><dt>Recommended shuffle partitions</dt><dd className="font-mono text-ink">{r.recommended.toLocaleString()} (size {r.bySize.toLocaleString()} · parallelism {r.byParallelism})</dd></div>
                <div className="flex justify-between"><dt>Salt factor if salting</dt><dd className="font-mono text-ink">{r.saltFactor}×</dd></div>
              </dl>
              <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                {r.advice.map((a) => <li key={a}>{a}</li>)}
              </ul>
              <CodeBlock code={r.code} filename="skew-fix.py" />
            </>}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/how-to/how-to-fix-skewed-joins-in-apache-spark', label: 'Fix skewed joins in Apache Spark', why: 'step-by-step beyond the estimate' },
          { href: '/glossary/data-skew', label: 'Data skew (glossary)', why: 'the definition behind the straggler' },
          { href: '/tools/spark-executor-sizing-calculator', label: 'Spark Executor Sizing Calculator', why: 'cores and memory once skew is fixed' },
          { href: '/tools/pyspark-snippet-generator', label: 'PySpark Snippet Generator', why: 'runnable patterns for the job around this join' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
