// Airflow retry / timeout / SLA arithmetic. Pure functions, no I/O.
// Airflow semantics modelled: retries = extra attempts after the first,
// retry_delay is the base wait, retry_exponential_backoff doubles it per
// retry, max_retry_delay caps it, execution_timeout kills a single attempt.
export function formatMinutes(min) {
  if (!Number.isFinite(min)) return '—';
  if (min < 1) return `${Math.round(min * 60)}s`;
  if (min < 60) return `${Number(min.toFixed(1))} min`;
  const h = Math.floor(min / 60); const m = Math.round(min % 60);
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function computeAirflowRetry(input = {}) {
  const errors = []; const warnings = [];
  const num = (key, { min = 0, integer = false, required = true } = {}) => {
    const raw = input[key];
    if (raw === '' || raw == null) { if (required) errors.push(`${key} is required.`); return null; }
    const v = Number(raw);
    if (!Number.isFinite(v)) { errors.push(`${key} must be a number.`); return null; }
    if (v < min) errors.push(`${key} must be at least ${min}.`);
    return integer ? Math.round(v) : v;
  };
  const retries = num('retries', { integer: true });
  const retryDelayMin = num('retryDelayMin');
  const taskDurationMin = num('taskDurationMin', { min: 0.01 });
  const executionTimeoutMin = num('executionTimeoutMin', { required: false });
  const maxRetryDelayMin = num('maxRetryDelayMin', { required: false });
  const slaMin = num('slaMin', { required: false });
  const failProbPct = num('failProbPct', { required: false });
  const backoff = Boolean(input.exponentialBackoff);
  if (retries > 20) errors.push('retries above 20 is a paging strategy, not a retry strategy — cap it and fix the task.');
  if (failProbPct != null && failProbPct > 100) errors.push('failProbPct cannot exceed 100.');
  if (errors.length) return { errors, warnings };

  const attemptRunMin = executionTimeoutMin != null
    ? Math.min(taskDurationMin, executionTimeoutMin) : taskDurationMin;
  const attempts = [];
  let clock = 0;
  for (let i = 0; i <= retries; i += 1) {
    const start = clock;
    const end = start + attemptRunMin;
    let waitAfter = 0;
    if (i < retries) {
      waitAfter = backoff ? retryDelayMin * 2 ** i : retryDelayMin;
      if (maxRetryDelayMin != null) waitAfter = Math.min(waitAfter, maxRetryDelayMin);
    }
    attempts.push({ attempt: i + 1, startMin: start, endMin: end, waitAfterMin: waitAfter });
    clock = end + waitAfter;
  }
  const worstCaseMin = attempts[attempts.length - 1].endMin;
  const totalWaitMin = attempts.reduce((s, a) => s + a.waitAfterMin, 0);

  let successProb = null;
  if (failProbPct != null) {
    const p = failProbPct / 100;
    successProb = 1 - p ** (retries + 1);
  }

  if (executionTimeoutMin != null && executionTimeoutMin < taskDurationMin) {
    warnings.push(`execution_timeout (${formatMinutes(executionTimeoutMin)}) is shorter than a normal run (${formatMinutes(taskDurationMin)}) — every attempt gets killed, retries included. Raise the timeout or speed up the task.`);
  }
  if (executionTimeoutMin == null) {
    warnings.push('No execution_timeout: one hung attempt can hold a worker slot forever. Set it to ~2–3x the normal duration.');
  }
  if (slaMin != null && worstCaseMin > slaMin) {
    warnings.push(`Worst case ${formatMinutes(worstCaseMin)} blows the ${formatMinutes(slaMin)} SLA by ${formatMinutes(worstCaseMin - slaMin)} — the SLA miss is baked into the retry config. Cut retries/delay, or move the SLA.`);
  }
  if (retries >= 5 && !backoff) warnings.push('5+ retries with a flat delay hammers a struggling downstream. Enable retry_exponential_backoff with a max_retry_delay cap.');
  if (backoff && maxRetryDelayMin == null && retries >= 4) {
    warnings.push(`Exponential backoff without max_retry_delay: the last wait alone is ${formatMinutes(retryDelayMin * 2 ** (retries - 1))}. Cap it.`);
  }
  if (retryDelayMin === 0 && retries > 0) warnings.push('retry_delay of 0 retries instantly — fine for a flaky socket, useless for a rate limit or a restarting database.');

  const snippet = [
    'from datetime import timedelta',
    '',
    'default_args = {',
    `    "retries": ${retries},`,
    `    "retry_delay": timedelta(minutes=${retryDelayMin}),`,
    ...(backoff ? ['    "retry_exponential_backoff": True,'] : []),
    ...(maxRetryDelayMin != null ? [`    "max_retry_delay": timedelta(minutes=${maxRetryDelayMin}),`] : []),
    ...(executionTimeoutMin != null ? [`    "execution_timeout": timedelta(minutes=${executionTimeoutMin}),`] : []),
    ...(slaMin != null ? [`    "sla": timedelta(minutes=${slaMin}),  # needs sla_miss_callback to alert`] : []),
    '}',
  ].join('\n');

  return {
    errors: [], warnings, attempts, worstCaseMin, worstCaseLabel: formatMinutes(worstCaseMin),
    totalWaitMin, attemptRunMin, successProb, snippet,
    verdict: slaMin != null
      ? (worstCaseMin <= slaMin
        ? `Worst case ${formatMinutes(worstCaseMin)} fits inside the ${formatMinutes(slaMin)} SLA with ${formatMinutes(slaMin - worstCaseMin)} to spare.`
        : `Worst case ${formatMinutes(worstCaseMin)} misses the ${formatMinutes(slaMin)} SLA — see warnings.`)
      : `Worst case: ${retries + 1} attempts over ${formatMinutes(worstCaseMin)} (${formatMinutes(totalWaitMin)} of it waiting between retries).`,
  };
}
