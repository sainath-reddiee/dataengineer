// src/pages/AirflowDagGeneratorPage.jsx
// Generate a runnable Airflow DAG: TaskFlow or classic operators,
// Airflow 2.x or 3.x imports, retries / SLA / catchup explained inline.
import { useMemo, useState } from 'react';
import { Code2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import {
  PANEL, MONO_INPUT, TextField, NumberField, SelectField, CheckField,
  PresetButtons, Messages, OutputPanel, RelatedLinks,
} from '@/components/tools/DbtAirflowToolBits';
import { generateAirflowDag } from '@/lib/tools/dbtAirflowTools';
import useToolExample from '@/hooks/useToolExample';

const PRESETS = [
  {
    label: 'Daily ELT (TaskFlow, Airflow 3.x)',
    values: {
      dagId: 'daily_orders_pipeline', style: 'taskflow', version: '3', schedule: '0 2 * * *',
      startDate: '2026-01-01', timezone: 'UTC', catchup: false, maxActiveRuns: '1',
      owner: 'data-engineering', retries: '2', retryDelayMinutes: '5', slaMinutes: '0',
      tags: 'orders, daily',
      taskSpec: ['extract_orders | python |', 'load_warehouse | sql | extract_orders', 'notify_done | bash | load_warehouse'].join('\n'),
    },
  },
  {
    label: 'Classic operators (Airflow 2.x, SLA)',
    values: {
      dagId: 'hourly_clickstream_load', style: 'classic', version: '2', schedule: '@hourly',
      startDate: '2026-01-01', timezone: 'Asia/Kolkata', catchup: true, maxActiveRuns: '2',
      owner: 'data-engineering', retries: '3', retryDelayMinutes: '10', slaMinutes: '120',
      tags: 'clickstream, hourly',
      taskSpec: ['wait_for_files | empty |', 'ingest | python | wait_for_files', 'transform | sql | ingest', 'publish | python | transform'].join('\n'),
    },
  },
  {
    label: 'Manually triggered backfill DAG',
    values: {
      dagId: 'manual_backfill_orders', style: 'taskflow', version: '3', schedule: 'None',
      startDate: '2026-01-01', timezone: 'UTC', catchup: false, maxActiveRuns: '1',
      owner: 'data-engineering', retries: '0', retryDelayMinutes: '5', slaMinutes: '0',
      tags: 'backfill, manual',
      taskSpec: ['backfill_range | python |', 'validate_counts | sql | backfill_range'].join('\n'),
    },
  },
];

const FAQ = [
  {
    q: 'TaskFlow or classic operators: which style should a new DAG use?',
    a: 'TaskFlow (@dag and @task) is the modern default for Python tasks: dependencies are wired by passing return values, and the code reads like ordinary Python. Classic operators (PythonOperator, BashOperator, SQLExecuteQueryOperator) remain the right tool for provider operators and for teams with large existing DAG estates. Real DAGs mix both, which is why this generator lets TaskFlow DAGs include bash, SQL and empty operators alongside @task functions.',
  },
  {
    q: 'What actually changes between Airflow 2.x and 3.x in generated code?',
    a: 'Imports move: airflow.decorators becomes airflow.sdk for @dag/@task, and the standard operators move under airflow.providers.standard.operators. The per-task sla argument was removed in Airflow 3.0, so an SLA set here becomes an explanatory comment on 3.x output instead of code that would break DAG parsing; deadline alerts and failure callbacks are the replacement. schedule=, catchup, retries and pendulum start_dates work the same in both.',
  },
  {
    q: 'Why does my DAG not run at the schedule time?',
    a: 'Because Airflow schedules data intervals, not clock times. A run for the interval [02:00 yesterday, 02:00 today) is created after 02:00 today, with a logical date of 02:00 yesterday. The generated file comments this at the top, and the Airflow Data-Interval Calculator shows the exact logical dates, intervals and trigger times for your schedule and time zone before you deploy.',
  },
  {
    q: 'What does catchup=True do on first deploy?',
    a: 'Airflow creates a DAG run for every completed data interval between start_date and now. With a start_date months in the past that is hundreds of runs arriving at once, throttled only by max_active_runs. That is sometimes exactly what you want for a backfill, and a production incident when it is a surprise. Default to catchup=False, and backfill deliberately with the CLI when you need history.',
  },
  {
    q: 'How many retries should a task have?',
    a: 'Retries absorb transient failures: a warehouse blip, a rate-limited API, a spot instance reclaim. Two or three retries with a few minutes of delay cover most of those. Retries do not fix deterministic failures (bad SQL, missing table, schema change), they only delay the alert, so pair them with alerting on final failure and make every task idempotent: a retried task must be safe to run twice for the same data interval.',
  },
  {
    q: 'Should start_date be in UTC or local time?',
    a: 'UTC unless the business genuinely thinks in local time. A pendulum start_date with a named time zone makes cron schedules evaluate in that zone, which is correct for "02:00 IST every day" and a source of 23/25-hour interval surprises across daylight-saving changes in zones that observe DST. Whatever you choose, write it explicitly in the DAG, as this generator does, rather than inheriting the scheduler\u2019s default.',
  },
];

export default function AirflowDagGeneratorPage() {
  const [form, setForm] = useState(PRESETS[0].values);
  useToolExample('airflow-dag-generator', { form: (patch) => setForm((prev) => ({ ...prev, ...patch })) });
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const result = useMemo(
    () => generateAirflowDag({
      ...form,
      maxActiveRuns: Number(form.maxActiveRuns),
      retries: Number(form.retries),
      retryDelayMinutes: Number(form.retryDelayMinutes),
      slaMinutes: Number(form.slaMinutes),
    }),
    [form],
  );

  return (
    <ToolPageShell
      slug="airflow-dag-generator"
      name="Airflow DAG Generator"
      seoTitle="Airflow DAG Generator - TaskFlow & classic DAGs for Airflow 2.x and 3.x"
      seoDescription="Free Airflow DAG generator. Describe tasks and dependencies, pick TaskFlow or classic operators and Airflow 2.x or 3.x, and get a runnable DAG with schedule, retries, SLA and catchup explained inline. 100% client-side."
      keywords="airflow dag example, airflow dag generator, taskflow api example, airflow 3 dag, airflow schedule catchup retries sla, pythonoperator bashoperator example"
      icon={Code2}
      intro="Describe the tasks and their dependencies, and get a runnable Airflow DAG in the style and version you actually run. Schedule, catchup, retries and SLA defaults are written into the file as comments, so the next engineer inherits the reasoning, not just the code."
      guide={[
        {
          h: 'A DAG file is configuration that executes',
          p: [
            'Airflow parses DAG files on a loop, so everything at module level runs constantly: keep imports light, never query a database or call an API while defining the DAG, and put real work inside tasks. The generator follows that discipline: imports, default_args, task definitions and dependency edges, with TODO markers where your logic goes. Dependencies are validated before generation, including cycle detection, because a cyclic DAG fails to load and takes its schedule down with it.',
            'Version labelling matters more than it used to. Airflow 3 moved the TaskFlow decorators to airflow.sdk, relocated the standard operators under a provider package, and removed the per-task sla argument. Code generated for the wrong major version fails at parse time in production; here the version is an explicit input and the output header states which one it targets.',
          ],
        },
        {
          h: 'Defaults that decide whether 3 a.m. is quiet',
          p: ['Four settings cause most first-week Airflow incidents, and all four are explicit inputs here rather than inherited defaults.'],
          list: [
            'catchup: off by default, so deploying does not unleash a backfill storm since start_date.',
            'max_active_runs: caps concurrent runs of the same DAG when catchup or backfills do happen.',
            'retries with a real delay: absorb transient failures without hammering a struggling downstream.',
            'start_date with an explicit time zone: schedules mean what the file says they mean.',
          ],
        },
        {
          h: 'After generating',
          p: [
            'Drop the file in your dags folder, run airflow dags list-import-errors (or check the UI import error banner), then trigger one manual run for a known data interval and verify the outputs before unpausing the schedule. Replace the SQL connection id and bash placeholders, keep task return values small (paths and ids via XCom, not dataframes), and make each task idempotent for its interval so retries and backfills are safe.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className={PANEL}>
        <PresetButtons presets={PRESETS} onPick={setForm} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="dag_id" value={form.dagId} onChange={set('dagId')} mono />
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Style" value={form.style} onChange={set('style')} options={[['taskflow', 'TaskFlow (@dag/@task)'], ['classic', 'Classic operators']]} />
            <SelectField label="Airflow version" value={form.version} onChange={set('version')} options={[['3', '3.x'], ['2', '2.x']]} />
          </div>
          <TextField label="Schedule (cron, @daily, or None)" value={form.schedule} onChange={set('schedule')} mono hint="Runs are created after each data interval ends, not at the cron time." />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Start date (YYYY-MM-DD)" value={form.startDate} onChange={set('startDate')} mono />
            <TextField label="Time zone (IANA)" value={form.timezone} onChange={set('timezone')} mono />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <NumberField label="Retries" value={form.retries} onChange={set('retries')} min="0" step="1" />
            <NumberField label="Retry delay (min)" value={form.retryDelayMinutes} onChange={set('retryDelayMinutes')} min="0" />
            <NumberField label="SLA (min, 0 = off)" value={form.slaMinutes} onChange={set('slaMinutes')} min="0" hint="2.x only; removed in 3.0." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="max_active_runs" value={form.maxActiveRuns} onChange={set('maxActiveRuns')} min="1" step="1" />
            <TextField label="Owner" value={form.owner} onChange={set('owner')} />
          </div>
          <TextField label="Tags (comma-separated)" value={form.tags} onChange={set('tags')} />
          <CheckField
            label="catchup"
            hint="Create runs for every missed interval since start_date. Off is the safe default."
            checked={form.catchup}
            onChange={set('catchup')}
          />
        </div>
        <label className="block">
          <span className="text-sm font-medium text-ink">Tasks, one per line</span>
          <textarea
            value={form.taskSpec}
            onChange={(e) => set('taskSpec')(e.target.value)}
            rows={5}
            spellCheck={false}
            className={MONO_INPUT}
            placeholder={'extract | python |\nload | sql | extract'}
          />
          <span className="mt-1 block text-xs leading-relaxed text-ink-muted">
            Format: task_id | type | upstream task ids. Types: python, bash, sql, empty.
            Example: load_warehouse | sql | extract_orders
          </span>
        </label>
        <Messages errors={result.errors} warnings={result.warnings} />
      </div>

      <OutputPanel title="DAG file" filename={`dags/${(form.dagId || 'dag').replace(/[^A-Za-z0-9_]/g, '_')}.py`} code={result.output} />

      <RelatedLinks
        links={[
          { to: '/tools/airflow-data-interval-calculator', label: 'Airflow Data-Interval Calculator', blurb: 'See the logical dates and trigger times this schedule will actually produce.' },
          { to: '/cheatsheets/airflow-essentials', label: 'Airflow Essentials Cheat Sheet', blurb: 'Scheduling, operators, XCom and CLI commands on one page.' },
          { to: '/how-to/how-to-use-taskflow-api-in-airflow', label: 'How to use the TaskFlow API in Airflow', blurb: 'The @dag/@task patterns behind the TaskFlow output.' },
          { to: '/tools/cron-expression-builder', label: 'Cron Expression Builder', blurb: 'Build and preview the cron schedule before pasting it into the DAG.' },
          { to: '/compare/airflow-vs-dagster', label: 'Airflow vs Dagster', blurb: 'Orchestrator trade-offs if you are still choosing the platform.' },
          { to: '/compare/airflow-vs-prefect', label: 'Airflow vs Prefect', blurb: 'Scheduling models, deployment shapes and where each one fits.' },
        ]}
      />
    </ToolPageShell>
  );
}
