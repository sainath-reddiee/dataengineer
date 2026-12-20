// KubernetesPodOperator resource calculator. Pure functions, no I/O.
// Requests are what the scheduler reserves; limits are the kill/throttle
// ceiling. The calculator sizes both, totals them across concurrent pods,
// and checks how many pods fit on one node.
export function formatCpu(cores) {
  return cores < 1 ? `${Math.round(cores * 1000)}m` : `${Number(cores.toFixed(3))}`;
}
export function formatMemGi(gib) {
  return gib < 1 ? `${Math.round(gib * 1024)}Mi` : `${Number(gib.toFixed(2))}Gi`;
}

export function computeK8sPodOperator(input = {}) {
  const errors = []; const warnings = [];
  const num = (key, { min = 0, integer = false, required = true } = {}) => {
    const raw = input[key];
    if (raw === '' || raw == null) { if (required) errors.push(`${key} is required.`); return null; }
    const v = Number(raw);
    if (!Number.isFinite(v)) { errors.push(`${key} must be a number.`); return null; }
    if (v < min) errors.push(`${key} must be at least ${min}.`);
    return integer ? Math.round(v) : v;
  };
  const cpuRequest = num('cpuRequest', { min: 0.01 });
  const memRequestGi = num('memRequestGi', { min: 0.05 });
  const cpuLimitMult = num('cpuLimitMult', { min: 1 });
  const memLimitMult = num('memLimitMult', { min: 1 });
  const concurrentPods = num('concurrentPods', { min: 1, integer: true });
  const durationMin = num('durationMin', { min: 0.1 });
  const nodeCpu = num('nodeCpu', { required: false });
  const nodeMemGi = num('nodeMemGi', { required: false });
  const ephemeralGi = num('ephemeralGi', { required: false });
  const image = String(input.image || '').trim() || 'my-registry/etl:latest';
  const namespace = String(input.namespace || '').trim() || 'airflow';
  const serviceAccount = String(input.serviceAccount || '').trim() || 'airflow-worker';
  const taskId = String(input.taskId || '').trim() || 'run_etl';
  if (!/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/.test(namespace)) errors.push('Namespace must be lowercase DNS-label style (a-z, 0-9, -).');
  if (errors.length) return { errors, warnings };

  const cpuLimit = cpuRequest * cpuLimitMult;
  const memLimitGi = memRequestGi * memLimitMult;
  const totalCpuRequest = cpuRequest * concurrentPods;
  const totalMemRequestGi = memRequestGi * concurrentPods;

  let podsPerNode = null; let nodesNeeded = null;
  if (nodeCpu && nodeMemGi) {
    // Reserve ~10% of the node for kubelet/system daemons.
    podsPerNode = Math.max(0, Math.min(Math.floor((nodeCpu * 0.9) / cpuRequest), Math.floor((nodeMemGi * 0.9) / memRequestGi)));
    nodesNeeded = podsPerNode > 0 ? Math.ceil(concurrentPods / podsPerNode) : null;
    if (podsPerNode === 0) warnings.push('One pod does not fit on one node at these requests — it will sit Pending forever. Shrink requests or use a bigger node pool.');
  }
  if (cpuLimitMult > 4) warnings.push('CPU limit >4x request: fine for bursty work, but a noisy neighbour can starve co-located pods. Consider no CPU limit + honest requests (common practice) instead.');
  if (memLimitMult > 2) warnings.push('Memory limit >2x request invites OOM-kills of neighbours: memory is incompressible, unlike CPU. Keep mem limit close to request.');
  if (memRequestGi < 0.5) warnings.push('Under 512Mi request: Python + pandas rarely fits. Watch for OOMKilled (exit 137) in pod events.');
  if (image.endsWith(':latest')) warnings.push('Image tag :latest — pods may run different code across retries. Pin an immutable tag or digest.');
  if (durationMin < 2) warnings.push('Under ~2 minutes of work: pod startup + image pull can rival the task itself. A Celery/local executor task may be cheaper.');

  const snippet = [
    'from airflow.providers.cncf.kubernetes.operators.pod import KubernetesPodOperator',
    'from kubernetes.client import models as k8s',
    '',
    `${taskId} = KubernetesPodOperator(`,
    `    task_id="${taskId}",`,
    `    namespace="${namespace}",`,
    `    image="${image}",`,
    `    service_account_name="${serviceAccount}",`,
    '    container_resources=k8s.V1ResourceRequirements(',
    `        requests={"cpu": "${formatCpu(cpuRequest)}", "memory": "${formatMemGi(memRequestGi)}"${ephemeralGi ? `, "ephemeral-storage": "${formatMemGi(ephemeralGi)}"` : ''}},`,
    `        limits={"cpu": "${formatCpu(cpuLimit)}", "memory": "${formatMemGi(memLimitGi)}"},`,
    '    ),',
    '    get_logs=True,',
    '    is_delete_operator_pod=True,',
    ')',
  ].join('\n');

  const checklist = [
    `ServiceAccount "${serviceAccount}" exists in namespace "${namespace}" (the operator does not create it).`,
    'RBAC: the Airflow worker identity can create/get/list/watch/delete pods + get pod logs in that namespace.',
    'Image pull secret configured if the registry is private (image_pull_secrets=...).',
    'Secrets via env_from / secrets backend — never baked into the image or DAG code.',
    'is_delete_operator_pod=True in prod, False while debugging a failing pod.',
    'Node pool labels/taints match node_selector/tolerations if you pin heavy tasks.',
  ];

  return {
    errors: [], warnings, snippet, checklist,
    cpuRequest, memRequestGi, cpuLimit, memLimitGi,
    cpuRequestLabel: formatCpu(cpuRequest), cpuLimitLabel: formatCpu(cpuLimit),
    memRequestLabel: formatMemGi(memRequestGi), memLimitLabel: formatMemGi(memLimitGi),
    totalCpuRequest, totalMemRequestGi, concurrentPods, podsPerNode, nodesNeeded,
    podMinutes: concurrentPods * durationMin,
    verdict: `${concurrentPods} concurrent pod(s) reserve ${formatCpu(totalCpuRequest)} CPU and ${formatMemGi(totalMemRequestGi)} memory`
      + (nodesNeeded ? ` — about ${nodesNeeded} node(s) at ${podsPerNode} pod(s)/node.` : '.'),
  };
}
