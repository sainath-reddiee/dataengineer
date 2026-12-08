// src/pages/SparkExecutorSizingPage.jsx
// Spark executor cores / memory / shuffle partition calculator.
import React, { useMemo, useState } from 'react';
import { Gauge, Copy, Check } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';

const FAQ = [
  {
    q: 'How many cores should each Spark executor have?',
    a: 'Around 4 to 5 cores per executor is the common sweet spot. More than 5 concurrent tasks per executor tends to hit HDFS or object store client throughput limits and causes long garbage collection pauses; one core per executor wastes memory on duplicated JVM overhead and broadcast copies.',
  },
  {
    q: 'Why leave one core and some memory per node?',
    a: 'The operating system, node daemons (YARN NodeManager, kubelet) and monitoring agents need resources. The usual practice is to reserve 1 core and 1 GB per node. On YARN, also leave room for the ApplicationMaster, which is why one executor is subtracted from the total.',
  },
  {
    q: 'What is spark.executor.memoryOverhead?',
    a: 'Off-heap memory for JVM overheads, interned strings, native libraries and, for PySpark, the Python worker processes. The default is the larger of 384 MB and 10 percent of executor memory. PySpark jobs with heavy UDFs or pandas often need 15 to 25 percent.',
  },
  {
    q: 'How do I choose spark.sql.shuffle.partitions?',
    a: 'The default of 200 is rarely right. Aim for shuffle partitions of roughly 100 to 200 MB each, and at least 2 to 3 times the total executor cores so every core stays busy across waves. With Adaptive Query Execution enabled (default since Spark 3.2) you can set a higher starting value and let AQE coalesce small partitions.',
  },
  {
    q: 'Does this apply to Databricks and EMR Serverless?',
    a: 'Databricks manages executor layout for you, so you mostly pick node type and worker count and tune shuffle partitions. The sizing arithmetic still helps you pick a node type. On EMR on EC2, YARN and Kubernetes the numbers map directly to spark-submit flags.',
  },
];

const n = (v, d) => {
  const x = parseFloat(v);
  return Number.isFinite(x) && x > 0 ? x : d;
};

function Field({ label, value, onChange, hint }) {
  return (
    <label className="block">
      <span className="text-sm text-gray-300">{label}</span>
      <input
        type="number"
        min="1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-white px-3 py-2 text-sm"
      />
      {hint && <span className="text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

export default function SparkExecutorSizingPage() {
  const [nodes, setNodes] = useState('10');
  const [cores, setCores] = useState('16');
  const [mem, setMem] = useState('64');
  const [coresPerExec, setCoresPerExec] = useState('5');
  const [overheadPct, setOverheadPct] = useState('10');
  const [reserveYarn, setReserveYarn] = useState(true);
  const [copied, setCopied] = useState(false);

  const r = useMemo(() => {
    const N = Math.floor(n(nodes, 1));
    const C = Math.floor(n(cores, 1));
    const M = n(mem, 1);
    const cpe = Math.min(Math.floor(n(coresPerExec, 5)), Math.max(C - 1, 1));
    const usableCores = Math.max(C - 1, 1);
    const usableMem = Math.max(M - 1, 1);
    const perNode = Math.max(Math.floor(usableCores / cpe), 1);
    const total = Math.max(N * perNode - (reserveYarn ? 1 : 0), 1);
    const memPerSlot = usableMem / perNode;
    const ovh = Math.max(0.384, (memPerSlot * n(overheadPct, 10)) / 100 / (1 + n(overheadPct, 10) / 100));
    const execMem = Math.floor((memPerSlot - ovh) * 1024) / 1024;
    const totalCores = total * cpe;
    const shufflePartitions = Math.max(totalCores * 3, 8);
    return { N, perNode, total, cpe, execMem, ovh, totalCores, shufflePartitions, wasted: C - 1 - perNode * cpe };
  }, [nodes, cores, mem, coresPerExec, overheadPct, reserveYarn]);

  const flags = [
    `--num-executors ${r.total}`,
    `--executor-cores ${r.cpe}`,
    `--executor-memory ${Math.max(Math.floor(r.execMem), 1)}g`,
    `--conf spark.executor.memoryOverhead=${Math.ceil(r.ovh * 1024)}m`,
    `--conf spark.sql.shuffle.partitions=${r.shufflePartitions}`,
  ].join(' \\\n  ');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`spark-submit \\\n  ${flags}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* ignore */ }
  };

  return (
    <ToolPageShell
      slug="spark-executor-sizing-calculator"
      name="Spark Executor Sizing Calculator"
      seoTitle="Spark Executor Sizing Calculator 2026 - Cores, Memory & Shuffle Partitions"
      seoDescription="Free Spark executor calculator. Enter node count, cores and memory to get executor cores, executor memory, memoryOverhead, number of executors and shuffle partitions as spark-submit flags."
      keywords="spark executor calculator, spark executor memory calculator, spark cluster sizing, spark-submit executor cores, spark shuffle partitions calculator"
      icon={Gauge}
      intro="Turn a cluster shape into Spark settings. Enter nodes, cores and memory per node and get executor count, cores per executor, executor memory, memory overhead and shuffle partitions, ready to paste into spark-submit."
      guide={[
        {
          h: 'How the numbers are derived',
          p: [
            'Start with the resources one node actually offers Spark: subtract 1 core and 1 GB for the operating system and node agents. Divide the remaining cores by the cores you want per executor to get executors per node, then split the remaining memory evenly among them.',
            'From each executor slice, set aside memory overhead (default 10 percent, minimum 384 MB) and give the rest to spark.executor.memory. On YARN one executor slot is reserved for the ApplicationMaster, so the total is one fewer than nodes times executors per node.',
          ],
        },
        {
          h: 'Rules of thumb that hold up',
          p: ['Treat the output as a starting point and confirm in the Spark UI.'],
          list: [
            '4 to 5 cores per executor balances I/O throughput against JVM overhead.',
            'Keep executor memory under about 32 GB to stay within compressed object pointers and avoid long GC pauses.',
            'Watch the Stages tab for spill to disk; if it appears, raise memory per core or shuffle partitions.',
            'Use dynamic allocation for shared clusters, and a fixed executor count for predictable batch jobs.',
          ],
        },
      ]}
      related={[
        { to: '/tools/databricks-cost-calculator', title: 'Databricks Cost Calculator', text: 'Price the cluster you just sized.' },
        { to: '/tools/kafka-partition-calculator', title: 'Kafka Partition Calculator', text: 'Match partitions to executor parallelism.' },
        { to: '/tools/warehouse-cost-estimator', title: 'Warehouse Cost Estimator', text: 'Compare Spark against a cloud warehouse.' },
        { to: '/tools/json-parquet-avro-converter', title: 'JSON / Parquet / Avro Converter', text: 'Check file formats before the job reads them.' },
      ]}
      faq={FAQ}
    >
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-5 space-y-4">
          <h2 className="text-lg font-semibold text-white">Cluster</h2>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Worker nodes" value={nodes} onChange={setNodes} />
            <Field label="Cores per node" value={cores} onChange={setCores} />
            <Field label="Memory per node (GB)" value={mem} onChange={setMem} />
            <Field label="Cores per executor" hint="4 to 5 recommended" value={coresPerExec} onChange={setCoresPerExec} />
            <Field label="Memory overhead (%)" hint="PySpark: 15 to 25" value={overheadPct} onChange={setOverheadPct} />
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input type="checkbox" checked={reserveYarn} onChange={(e) => setReserveYarn(e.target.checked)} />
            Reserve one slot for the YARN ApplicationMaster
          </label>
        </div>

        <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-5 space-y-3">
          <h2 className="text-lg font-semibold text-white">Recommended settings</h2>
          <dl className="text-sm text-gray-300 space-y-2">
            <div className="flex justify-between"><dt>Executors per node</dt><dd className="font-mono text-cyan-200">{r.perNode}</dd></div>
            <div className="flex justify-between"><dt>Total executors</dt><dd className="font-mono text-cyan-200">{r.total}</dd></div>
            <div className="flex justify-between"><dt>Cores per executor</dt><dd className="font-mono text-cyan-200">{r.cpe}</dd></div>
            <div className="flex justify-between"><dt>Executor memory</dt><dd className="font-mono text-cyan-200">{r.execMem.toFixed(1)} GB</dd></div>
            <div className="flex justify-between"><dt>Memory overhead</dt><dd className="font-mono text-cyan-200">{Math.ceil(r.ovh * 1024)} MB</dd></div>
            <div className="flex justify-between"><dt>Total task slots</dt><dd className="font-mono text-cyan-200">{r.totalCores}</dd></div>
            <div className="flex justify-between"><dt>Shuffle partitions (3x slots)</dt><dd className="font-mono text-cyan-200">{r.shufflePartitions}</dd></div>
          </dl>
          {r.wasted > 0 && (
            <p className="text-xs text-amber-300">{r.wasted} core(s) per node are left unused with this cores-per-executor choice.</p>
          )}
          <div className="relative">
            <pre className="bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs text-gray-100 font-mono overflow-x-auto whitespace-pre">{`spark-submit \\\n  ${flags}`}</pre>
            <button onClick={copy} className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 text-xs bg-slate-700/60 hover:bg-slate-700 border border-slate-600 rounded text-gray-200">
              {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />} Copy
            </button>
          </div>
        </div>
      </div>
    </ToolPageShell>
  );
}
