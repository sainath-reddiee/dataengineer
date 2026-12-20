// src/pages/AirflowRetryTimeoutCalculatorPage.jsx (Batch T3 · D5)
import { useMemo, useState } from 'react';
import { Timer } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls, btnCls } from '@/components/tools/ToolWidgets';
import { computeAirflowRetry, formatMinutes } from '@/lib/tools/airflowRetry';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Does retries=3 mean 3 attempts or 4?', a: 'Four: the first attempt plus 3 retries. This calculator always shows attempts = retries + 1, because worst-case runtime math done with the wrong count is how SLAs get missed.' },
  { q: 'How does retry_exponential_backoff actually space attempts?', a: 'The wait starts at retry_delay and doubles per retry: delay, 2×, 4×, 8×… until max_retry_delay caps it. With retry_delay=5min and 4 retries uncapped, the last wait alone is 40 minutes. The timeline here shows every attempt start/end so the total is never a surprise.' },
  { q: 'execution_timeout vs sla — what is the difference?', a: 'execution_timeout kills a single attempt that runs too long. sla is a deadline for the task (relative to the DAG run start) that triggers sla_miss_callback — it alerts, it does not kill. You want both: timeout stops hung tasks eating worker slots, SLA tells humans the promise is broken.' },
  { q: 'What timeout should I set?', a: 'Roughly 2–3× the normal duration. Shorter than a normal run and every attempt gets killed, retries included — the calculator flags that. No timeout at all means one hung attempt holds a slot forever.' },
  { q: 'How many retries is reasonable?', a: '2–3 for transient network/API failures, with backoff. More than that usually means retrying a deterministic bug — bad SQL fails identically 10 times, just slower. Fix the cause, or make the task idempotent and let the next scheduled run recover.' },
  { q: 'What does the success probability mean?', a: 'If each attempt independently fails with probability p, success across retries+1 attempts is 1 − p^(retries+1). Independence is the catch: a down database fails every attempt, so treat the number as a best case for flaky, uncorrelated failures.' },
];

const PRESETS = [
  { label: 'Sensible API task', v: { retries: '3', retryDelayMin: '5', exponentialBackoff: true, maxRetryDelayMin: '30', taskDurationMin: '10', executionTimeoutMin: '30', slaMin: '120', failProbPct: '20' } },
  { label: 'SLA already broken', v: { retries: '5', retryDelayMin: '15', exponentialBackoff: true, maxRetryDelayMin: '', taskDurationMin: '45', executionTimeoutMin: '60', slaMin: '180', failProbPct: '' } },
  { label: 'Flat delay, no timeout', v: { retries: '2', retryDelayMin: '1', exponentialBackoff: false, maxRetryDelayMin: '', taskDurationMin: '20', executionTimeoutMin: '', slaMin: '', failProbPct: '50' } },
];

export default function AirflowRetryTimeoutCalculatorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('airflow-retry-timeout-calculator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => computeAirflowRetry(v), [v]);
  const summary = r.errors?.length ? '' : `Airflow retries: ${Number(v.retries) + 1} attempts, worst case ${r.worstCaseLabel} (${formatMinutes(r.totalWaitMin)} waiting). ${r.verdict}`;

  return (
    <ToolPageShell
      slug="airflow-retry-timeout-calculator"
      name="Airflow Retry & Timeout Calculator"
      seoTitle="Airflow Retries Calculator — Backoff Timeline, Worst Case vs SLA"
      seoDescription="Enter retries, retry_delay, exponential backoff, task duration, execution_timeout and SLA to get the attempt-by-attempt timeline, worst-case runtime and a default_args snippet."
      keywords="airflow retries exponential backoff calculator, retry_delay max_retry_delay, airflow execution_timeout sla, default_args retries"
      icon={Timer}
      intro="retries=3 with backoff sounds harmless until you add it up: four attempts, doubling waits, and an SLA missed by design. Enter your config and see the attempt timeline, the worst case, and whether it fits the promise you made downstream."
      guide={[
        { h: 'Worst case is the only case your SLA cares about', p: [
          'Retry config is usually chosen by vibes — three retries, five minutes apart, sounds reasonable. The arithmetic is less forgiving: attempts are retries + 1, exponential backoff doubles the wait each time, and a 45-minute task with 5 retries and 15-minute base delay can occupy over six hours before it finally fails. If the SLA is three hours, the miss was baked in when the config was written, not when the task failed.',
          'This calculator lays out every attempt — start, end, wait after — caps waits at max_retry_delay, truncates attempts at execution_timeout, and compares the worst case against your SLA. Warnings call out the classic traps: timeout shorter than a normal run, backoff without a cap, flat delays hammering a struggling downstream.',
        ] },
        { h: 'Retries are for transients, not bugs', p: [
          'A retry fixes a dropped connection, a rate limit, a restarting database. It does nothing for bad SQL or a schema change except fail slower. Two to three retries with backoff covers genuine transients; beyond that, invest in idempotency and alerting instead. And always pair retries with execution_timeout — without it, one hung attempt holds a worker slot while its retries queue behind it.',
        ], list: [
          'retries=3 → 4 attempts. Always do worst-case math with retries + 1.',
          'Backoff without max_retry_delay: last wait = delay × 2^(retries−1).',
          'execution_timeout ≈ 2–3× normal duration; sla alerts, timeout kills.',
          'Success probability assumes independent failures — a down DB fails them all.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Retry config</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Retries (extra attempts)" type="number" min="0" step="1" value={v.retries} onChange={set('retries')} />
              <Field label="Retry delay (minutes)" type="number" min="0" step="any" value={v.retryDelayMin} onChange={set('retryDelayMin')} />
              <Field label="Task duration (minutes)" type="number" min="0" step="any" value={v.taskDurationMin} onChange={set('taskDurationMin')} hint="One normal attempt" />
              <Field label="Execution timeout (min, optional)" type="number" min="0" step="any" value={v.executionTimeoutMin} onChange={set('executionTimeoutMin')} />
              <Field label="Max retry delay (min, optional)" type="number" min="0" step="any" value={v.maxRetryDelayMin} onChange={set('maxRetryDelayMin')} />
              <Field label="SLA (minutes, optional)" type="number" min="0" step="any" value={v.slaMin} onChange={set('slaMin')} hint="Deadline from DAG run start" />
              <Field label="Failure chance per attempt % (optional)" type="number" min="0" max="100" step="any" value={v.failProbPct} onChange={set('failProbPct')} />
            </div>
            <button type="button" className={btnCls} onClick={() => setV((s) => ({ ...s, exponentialBackoff: !s.exponentialBackoff }))}>
              Exponential backoff: {v.exponentialBackoff ? 'on' : 'off'}
            </button>
            <PrivacyNote>Arithmetic in your browser — your DAG config goes nowhere.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Attempt timeline</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                  <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Worst-case runtime</div>
                  <div className="font-serif text-4xl font-semibold text-ink">{r.worstCaseLabel}</div>
                  <p className="mt-1 text-sm text-ink-muted">{r.verdict}</p>
                  {r.successProb != null && <p className="mt-1 text-sm text-ink-muted">Success chance across all attempts: {(r.successProb * 100).toFixed(1)}% (independent failures assumed)</p>}
                </div>
                <dl className="space-y-2 text-sm text-ink-muted">
                  {r.attempts.map((a) => (
                    <div key={a.attempt} className="flex justify-between">
                      <dt>Attempt {a.attempt}</dt>
                      <dd className="font-mono text-ink">{formatMinutes(a.startMin)} → {formatMinutes(a.endMin)}{a.waitAfterMin ? ` · wait ${formatMinutes(a.waitAfterMin)}` : ''}</dd>
                    </div>
                  ))}
                </dl>
                {r.warnings.length > 0 && (
                  <ul className="list-disc space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-4 pl-8 text-sm text-amber-800">
                    {r.warnings.map((w) => <li key={w}>{w}</li>)}
                  </ul>
                )}
                <CodeBlock code={r.snippet} />
                <CopyButton text={summary} label="Copy summary" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/airflow-dag-generator', label: 'Airflow DAG Generator', why: 'generate the DAG this default_args belongs in' },
          { href: '/tools/pipeline-sla-freshness-deadline-calculator', label: 'Pipeline SLA Calculator', why: 'derive the SLA deadline this worst case must fit' },
          { href: '/how-to/how-to-configure-retries-and-backoff-in-airflow', label: 'Configure retries and backoff in Airflow', why: 'the config surface in depth' },
          { href: '/cheatsheets/airflow-essentials', label: 'Airflow essentials cheatsheet', why: 'default_args and operator parameters at a glance' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
