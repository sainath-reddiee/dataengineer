// src/pages/KubernetesPodOperatorCalculatorPage.jsx (Batch T4 · D8)
import { useMemo, useState } from 'react';
import { Cloud } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls } from '@/components/tools/ToolWidgets';
import { computeK8sPodOperator, formatCpu, formatMemGi } from '@/lib/tools/k8sPodOperator';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Requests vs limits — what actually happens?', a: 'Requests are what the scheduler reserves: the pod only lands on a node with that much unreserved CPU/memory, and totals across concurrent pods are your real cluster footprint. Limits are ceilings: CPU over limit gets throttled, memory over limit gets the container OOM-killed (exit 137). Size requests honestly; treat limits as guardrails.' },
  { q: 'Should CPU limit equal request?', a: 'Often you should set no CPU limit at all and let bursty work use idle node capacity — throttling a batch ETL job to protect neighbours that do not exist just makes it slower. Memory is different: it is incompressible, so keep the memory limit close to the request or one pod can OOM its neighbours.' },
  { q: 'How do I pick the request numbers?', a: 'Measure, do not guess: run the task, read peak memory and sustained CPU from kubectl top / metrics-server / your observability stack, set request near p95, memory limit ~1.2–1.5× that. Python + pandas rarely fits under 512Mi; Spark drivers and dbt builds want multiple Gi.' },
  { q: 'KubernetesPodOperator vs KubernetesExecutor?', a: 'KubernetesExecutor runs every Airflow task in its own pod — isolation everywhere, pod startup overhead everywhere. KubernetesPodOperator runs specific heavy/custom-image tasks as pods while the rest run on Celery/local executors. Pick per task weight: under ~2 minutes of work, pod startup can rival the task itself.' },
  { q: 'What RBAC does the operator need?', a: 'The Airflow worker identity needs create/get/list/watch/delete on pods and get on pods/log in the target namespace, plus a ServiceAccount for the task pods themselves (this operator does not create it) and an image pull secret for private registries. The checklist in the output covers the usual misses.' },
  { q: 'Why is my pod Pending forever?', a: 'Usually requests larger than any node can satisfy, a taint without a matching toleration, or a node_selector pointing at a pool with no capacity. The pods-per-node check here catches the first one before you deploy.' },
];

const PRESETS = [
  { label: 'dbt build pod', v: { taskId: 'dbt_build', image: 'my-registry/dbt:1.8.2', namespace: 'airflow', serviceAccount: 'airflow-worker', cpuRequest: '1', memRequestGi: '2', cpuLimitMult: '2', memLimitMult: '1.5', concurrentPods: '4', durationMin: '25', nodeCpu: '8', nodeMemGi: '32', ephemeralGi: '5' } },
  { label: 'Heavy Spark driver', v: { taskId: 'spark_driver', image: 'my-registry/spark:3.5.1', namespace: 'data', serviceAccount: 'spark-driver', cpuRequest: '4', memRequestGi: '16', cpuLimitMult: '1.5', memLimitMult: '1.25', concurrentPods: '2', durationMin: '90', nodeCpu: '16', nodeMemGi: '64', ephemeralGi: '20' } },
  { label: 'Tiny API poller (questionable)', v: { taskId: 'poll_api', image: 'my-registry/poller:latest', namespace: 'airflow', serviceAccount: 'airflow-worker', cpuRequest: '0.25', memRequestGi: '0.25', cpuLimitMult: '4', memLimitMult: '2', concurrentPods: '10', durationMin: '1', nodeCpu: '4', nodeMemGi: '16', ephemeralGi: '' } },
];

export default function KubernetesPodOperatorCalculatorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('kubernetes-pod-operator-calculator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => computeK8sPodOperator(v), [v]);
  const summary = r.errors?.length ? '' : `KubernetesPodOperator ${v.taskId}: request ${r.cpuRequestLabel} CPU / ${r.memRequestLabel}, limit ${r.cpuLimitLabel} / ${r.memLimitLabel}, ${r.concurrentPods} concurrent pods reserve ${formatCpu(r.totalCpuRequest)} CPU / ${formatMemGi(r.totalMemRequestGi)}${r.nodesNeeded ? ` (~${r.nodesNeeded} nodes)` : ''}.`;

  return (
    <ToolPageShell
      slug="kubernetes-pod-operator-calculator"
      name="KubernetesPodOperator Resource Calculator"
      seoTitle="KubernetesPodOperator Resources Calculator — Requests, Limits, Snippet"
      seoDescription="Size KubernetesPodOperator CPU/memory requests and limits, total them across concurrent pods, check pods-per-node fit, and generate the operator snippet with an RBAC checklist."
      keywords="kubernetes pod operator resources example, container_resources requests limits airflow, V1ResourceRequirements, airflow kubernetes pod sizing"
      icon={Cloud}
      intro="Requests decide where pods land and what your cluster really costs; limits decide what gets throttled or OOM-killed. Size both, total them across concurrent pods, check they fit your nodes, and take the operator snippet plus the RBAC checklist."
      guide={[
        { h: 'Requests are the budget, limits are the guardrail', p: [
          'The scheduler places pods by requests, so requests × concurrent pods is the capacity you are actually buying — the number this calculator totals first. Limits only act at runtime: CPU over limit throttles, memory over limit kills. That asymmetry drives the sizing advice: generous or absent CPU limits for bursty batch work, memory limits kept close to requests because memory cannot be compressed and one greedy pod OOM-kills its neighbours.',
          'Measure before you size. Peak memory and sustained CPU from a real run (kubectl top, metrics-server, your observability stack) beat any rule of thumb; request near p95, memory limit 1.2–1.5×. The pods-per-node check reserves 10% of the node for kubelet and system daemons, because a pod that fits on paper and pends forever is a classic.',
        ] },
        { h: 'When a pod is the wrong tool', p: [
          'KubernetesPodOperator earns its keep for heavy tasks, custom images and hard isolation. For a 60-second API poll, pod startup plus image pull can rival the task, and a Celery or local executor task is cheaper and simpler. The calculator flags short durations and :latest tags — the two smells that most often accompany pods chosen by default rather than by need.',
        ], list: [
          'Exit 137 = OOM-killed: memory limit too low, or a leak. Check pod events first.',
          'Pending forever = requests fit no node, or taint/selector mismatch.',
          'Pin image tags/digests — retries must run the same code as attempt one.',
          'is_delete_operator_pod=False while debugging, True in production.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Task pod profile</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Task ID" value={v.taskId} onChange={set('taskId')} />
              <Field label="Image" value={v.image} onChange={set('image')} />
              <Field label="Namespace" value={v.namespace} onChange={set('namespace')} />
              <Field label="Service account" value={v.serviceAccount} onChange={set('serviceAccount')} />
              <Field label="CPU request (cores)" type="number" min="0" step="any" value={v.cpuRequest} onChange={set('cpuRequest')} hint="0.5 = 500m" />
              <Field label="Memory request (Gi)" type="number" min="0" step="any" value={v.memRequestGi} onChange={set('memRequestGi')} />
              <Field label="CPU limit × request" type="number" min="1" step="any" value={v.cpuLimitMult} onChange={set('cpuLimitMult')} />
              <Field label="Memory limit × request" type="number" min="1" step="any" value={v.memLimitMult} onChange={set('memLimitMult')} />
              <Field label="Concurrent pods" type="number" min="1" step="1" value={v.concurrentPods} onChange={set('concurrentPods')} />
              <Field label="Task duration (minutes)" type="number" min="0" step="any" value={v.durationMin} onChange={set('durationMin')} />
              <Field label="Node CPU (cores, optional)" type="number" min="0" step="any" value={v.nodeCpu} onChange={set('nodeCpu')} />
              <Field label="Node memory (Gi, optional)" type="number" min="0" step="any" value={v.nodeMemGi} onChange={set('nodeMemGi')} />
              <Field label="Ephemeral storage (Gi, optional)" type="number" min="0" step="any" value={v.ephemeralGi} onChange={set('ephemeralGi')} />
            </div>
            <PrivacyNote>Sizing arithmetic in your browser — cluster details go nowhere.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Sizing</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                  <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Per pod request → limit</div>
                  <div className="font-serif text-4xl font-semibold text-ink">{r.cpuRequestLabel} CPU · {r.memRequestLabel}</div>
                  <p className="mt-1 text-sm text-ink-muted">Limits {r.cpuLimitLabel} CPU · {r.memLimitLabel}. {r.verdict}</p>
                  <p className="mt-1 text-sm text-ink-muted">{r.podMinutes.toLocaleString()} pod-minutes per run at full concurrency.</p>
                </div>
                {r.warnings.length > 0 && (
                  <ul className="list-disc space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-4 pl-8 text-sm text-amber-800">
                    {r.warnings.map((w) => <li key={w}>{w}</li>)}
                  </ul>
                )}
                <CodeBlock code={r.snippet} />
                <h3 className="text-sm font-semibold text-ink">Namespace / RBAC checklist</h3>
                <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                  {r.checklist.map((c) => <li key={c}>{c}</li>)}
                </ul>
                <CopyButton text={summary} label="Copy sizing summary" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/airflow-dag-generator', label: 'Airflow DAG Generator', why: 'the DAG this pod task plugs into' },
          { href: '/tools/spark-executor-sizing-calculator', label: 'Spark Executor Sizing Calculator', why: 'size the Spark job running inside the pod' },
          { href: '/how-to/how-to-choose-celery-or-kubernetes-executor-in-airflow', label: 'Choose Celery or Kubernetes executor', why: 'executor choice before pod sizing' },
          { href: '/glossary/apache-airflow', label: 'Apache Airflow (glossary)', why: 'orchestration basics' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
