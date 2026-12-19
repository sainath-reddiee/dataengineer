// src/pages/SnowflakeTaskGeneratorPage.jsx
// B2: CREATE TASK generator (cron / interval / AFTER graph / stream WHEN)
// with resume-order and TASK_HISTORY operations SQL.
import useToolExample from '@/hooks/useToolExample';
import { useMemo, useState } from 'react';
import { Clock } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { buildTask } from '@/lib/tools/sqlSnowflake';
import {
  Field, CheckField, SqlOutput, Messages, RelatedLinks,
  inputCls, monoInputCls, panelCls, presetBtnCls,
} from '@/components/tools/SqlSnowflakeToolUi';

const PRESETS = [
  {
    label: 'Daily cron task (IST)',
    state: { name: 'load_orders_task', scheduleType: 'cron', cron: '0 6 * * *', timezone: 'Asia/Kolkata', whenStream: '', body: 'CALL load_orders();' },
  },
  {
    label: 'Stream-triggered CDC task',
    state: { name: 'apply_customer_cdc', scheduleType: 'interval', intervalMinutes: 5, whenStream: 'customer_stream', body: 'MERGE INTO dim_customer AS tgt\nUSING customer_stream AS src\nON tgt.customer_id = src.customer_id\nWHEN MATCHED THEN UPDATE SET name = src.name\nWHEN NOT MATCHED THEN INSERT (customer_id, name) VALUES (src.customer_id, src.name);' },
  },
  {
    label: 'Child task in a graph (AFTER)',
    state: { name: 'build_daily_mart', scheduleType: 'after', afterTasks: 'load_orders_task, load_customers_task', whenStream: '', body: 'CALL build_daily_mart();' },
  },
];

const FAQ = [
  {
    q: 'Why is my Snowflake task not running after CREATE TASK?',
    a: 'Tasks are created in a suspended state, deliberately: nothing runs until you ALTER TASK ... RESUME. The same applies after CREATE OR REPLACE, which also suspends the graph below a replaced root. Resume child tasks first and the root last, or use SYSTEM$TASK_DEPENDENTS_ENABLE on the root to resume the whole graph in the right order. The operations SQL this page generates includes that sequence.',
  },
  {
    q: 'What cron format does Snowflake TASK use?',
    a: 'Standard 5-field cron (minute hour day-of-month month day-of-week) plus a mandatory time zone: SCHEDULE = \'USING CRON 0 6 * * * Asia/Kolkata\'. There is no seconds field and no year field, unlike Quartz or EventBridge, and day-of-week runs 0-6 with 0 as Sunday. When both day-of-month and day-of-week are restricted, Snowflake follows Vixie cron semantics: the task runs when either matches.',
  },
  {
    q: 'How do task graphs with AFTER work?',
    a: 'Only the root task carries a SCHEDULE. Child tasks declare AFTER parent_task (multiple parents allowed) and run when all parents finish successfully; if a parent fails or is skipped, the child does not run for that graph execution. A task cannot have both SCHEDULE and AFTER. Resume order matters: children first, root last, otherwise the root can fire before children are listening and that run is lost.',
  },
  {
    q: 'What does WHEN SYSTEM$STREAM_HAS_DATA do?',
    a: 'It gates execution on the stream containing unconsumed change data. On each schedule tick Snowflake checks the stream; if it is empty the task is skipped without consuming the stream offset or starting the warehouse for the body. It turns a polling schedule into an event-driven pipeline: schedule every few minutes, pay only when data actually arrived. The stream offset advances only when a DML statement in the task consumes the stream.',
  },
  {
    q: 'Warehouse task or serverless task?',
    a: 'A warehouse task runs on a warehouse you size and monitor, sharing it with other work and its resource monitors. A serverless task uses Snowflake-managed compute billed per run, with an initial warehouse size hint; it suits small, frequent tasks and removes warehouse babysitting, but gives up multi-cluster scaling and warehouse-level controls. Heavy ETL usually stays on a warehouse; lightweight CDC applies are good serverless candidates. Measure both before committing.',
  },
  {
    q: 'What happens if a task run overruns its schedule?',
    a: 'By default ALLOW_OVERLAPPING_EXECUTION is FALSE, so the next scheduled run is skipped rather than queued or run concurrently. For an hourly load that occasionally takes 70 minutes, that silently drops an hour of schedule. Either allow overlapping execution (only if the body is safe to run concurrently), widen the interval, or alert on TASK_HISTORY gaps so a skipped run is noticed the same day.',
  },
];

export default function SnowflakeTaskGeneratorPage() {
  const [name, setName] = useState('load_orders_task');
  const [warehouse, setWarehouse] = useState('etl_wh');
  const [serverless, setServerless] = useState(false);
  const [scheduleType, setScheduleType] = useState('cron');
  const [cron, setCron] = useState('0 6 * * *');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [intervalMinutes, setIntervalMinutes] = useState(60);
  const [afterTasks, setAfterTasks] = useState('');
  const [whenStream, setWhenStream] = useState('');
  useToolExample('snowflake-task-generator', { name: setName, warehouse: setWarehouse, scheduleType: setScheduleType, cron: setCron, timezone: setTimezone, whenStream: setWhenStream });
  const [body, setBody] = useState('CALL load_orders();');
  const [suspendAfterFailures, setSuspendAfterFailures] = useState(0);
  const [allowOverlap, setAllowOverlap] = useState(false);

  const result = useMemo(
    () => buildTask({
      name, warehouse, serverless, scheduleType, cron, timezone,
      intervalMinutes: Number(intervalMinutes), afterTasks, whenStream, body,
      suspendAfterFailures: Number(suspendAfterFailures) || 0, allowOverlap,
    }),
    [name, warehouse, serverless, scheduleType, cron, timezone, intervalMinutes,
      afterTasks, whenStream, body, suspendAfterFailures, allowOverlap],
  );

  const applyPreset = (p) => {
    setName(p.state.name);
    setScheduleType(p.state.scheduleType);
    if (p.state.cron) setCron(p.state.cron);
    if (p.state.timezone) setTimezone(p.state.timezone);
    if (p.state.intervalMinutes) setIntervalMinutes(p.state.intervalMinutes);
    setAfterTasks(p.state.afterTasks || '');
    setWhenStream(p.state.whenStream || '');
    setBody(p.state.body);
  };

  return (
    <ToolPageShell
      slug="snowflake-task-generator"
      name="Snowflake TASK DDL Generator — schedule, AFTER graphs & stream WHEN"
      seoTitle="Create Task Snowflake Generator 2026 - Schedule, AFTER, Stream WHEN Examples"
      seoDescription="Generate Snowflake CREATE TASK DDL with cron or interval schedule, AFTER task-graph dependencies and WHEN SYSTEM$STREAM_HAS_DATA, plus the correct resume order and TASK_HISTORY checks."
      keywords="create task snowflake schedule example, snowflake task cron timezone, snowflake task after graph, system$stream_has_data when clause, alter task resume order"
      icon={Clock}
      intro="Generate the CREATE TASK statement and the operations SQL around it — because a task that is created suspended, resumed in the wrong order, or silently skipping runs is a pipeline that looks configured and does nothing."
      guide={[
        {
          h: 'Root, children, and the resume-order gotcha',
          p: [
            'A Snowflake task graph has exactly one root: the task with the SCHEDULE. Every other task names its parents with AFTER and runs when they complete successfully. That split is enforced — a child cannot carry its own schedule — and it shapes operations. Tasks are created suspended, and CREATE OR REPLACE on a root suspends the whole graph, so deploys that "just replace the task" stop the pipeline until someone resumes it. Resume children first and the root last; resume the root first and it can fire before children are listening, losing that run entirely. SYSTEM$TASK_DEPENDENTS_ENABLE(root) resumes a graph in the correct order in one call, and suspending is the mirror image: root first, then children.',
            'Failure behaviour follows the graph too. If a parent fails, children are skipped for that execution rather than running on partial data — usually what you want, but it means a flaky root task starves the whole downstream mart while each child looks healthy in isolation. SUSPEND_TASK_AFTER_NUM_FAILURES stops a task that keeps failing from burning credits on schedule, and TASK_HISTORY is where skipped, failed and overlong runs become visible. The generator emits those checks alongside the DDL so they land in the same runbook.',
          ],
        },
        {
          h: 'Schedules, streams and the cost of waking up',
          p: [
            'Cron schedules in Snowflake are five fields plus an explicit time zone — no seconds, no year, and no guessing: USING CRON 0 6 * * * Asia/Kolkata means 06:00 IST every day, through daylight-saving changes in zones that have them. Interval schedules (SCHEDULE = \'5 MINUTE\') suit polling patterns. Pair either with WHEN SYSTEM$STREAM_HAS_DATA(\'my_stream\') and the task becomes event-driven in effect: it wakes on schedule, checks the stream cheaply, and only starts real work when change data exists. The stream offset advances only when the task body consumes the stream in a DML statement, so a skipped run loses nothing.',
            'Two defaults deserve a conscious decision. ALLOW_OVERLAPPING_EXECUTION is FALSE, so a run that overruns its interval causes the next run to be skipped, not queued — an hourly load that takes 70 minutes once will silently drop the following hour. And warehouse versus serverless is a billing and control trade: serverless removes warehouse management for small frequent tasks but also removes warehouse resource monitors and multi-cluster scaling. Pick per task, measure with TASK_HISTORY and warehouse metering, and revisit when the data volume changes.',
          ],
          list: [
            'Only the root task has a SCHEDULE; children use AFTER and cannot have both.',
            'Resume children first, root last — or SYSTEM$TASK_DEPENDENTS_ENABLE on the root.',
            'WHEN SYSTEM$STREAM_HAS_DATA makes polling cheap; the offset only moves when DML consumes the stream.',
            'Alert on TASK_HISTORY gaps: skipped runs from overlap rules or failed parents are silent otherwise.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className={panelCls}>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => applyPreset(p)} className={presetBtnCls}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Task name">
            <input value={name} onChange={(e) => setName(e.target.value)} className={monoInputCls} />
          </Field>
          <Field label="Warehouse" hint={serverless ? 'Ignored for serverless tasks.' : 'Runs the task body.'}>
            <input value={warehouse} onChange={(e) => setWarehouse(e.target.value)} disabled={serverless} className={monoInputCls} />
          </Field>
          <Field label="Trigger">
            <select value={scheduleType} onChange={(e) => setScheduleType(e.target.value)} className={inputCls}>
              <option value="cron">Cron schedule (root task)</option>
              <option value="interval">Interval schedule (root task)</option>
              <option value="after">AFTER parent task(s) (child)</option>
            </select>
          </Field>
          {scheduleType === 'cron' && (
            <>
              <Field label="Cron (5 fields)" hint="minute hour day-of-month month day-of-week">
                <input value={cron} onChange={(e) => setCron(e.target.value)} className={monoInputCls} />
              </Field>
              <Field label="Time zone">
                <input value={timezone} onChange={(e) => setTimezone(e.target.value)} className={monoInputCls} placeholder="UTC" />
              </Field>
            </>
          )}
          {scheduleType === 'interval' && (
            <Field label="Interval (minutes)">
              <input type="number" min="1" value={intervalMinutes} onChange={(e) => setIntervalMinutes(e.target.value)} className={inputCls} />
            </Field>
          )}
          {scheduleType === 'after' && (
            <Field label="Parent task(s)" hint="Comma-separated; runs after all succeed.">
              <input value={afterTasks} onChange={(e) => setAfterTasks(e.target.value)} className={monoInputCls} />
            </Field>
          )}
          <Field label="WHEN stream (optional)" hint="SYSTEM$STREAM_HAS_DATA gate.">
            <input value={whenStream} onChange={(e) => setWhenStream(e.target.value)} className={monoInputCls} placeholder="customer_stream" />
          </Field>
          <Field label="Suspend after N failures" hint="0 = never auto-suspend.">
            <input type="number" min="0" value={suspendAfterFailures} onChange={(e) => setSuspendAfterFailures(e.target.value)} className={inputCls} />
          </Field>
        </div>
        <Field label="Task body (SQL it runs)">
          <textarea
            value={body} onChange={(e) => setBody(e.target.value)} rows={4} spellCheck={false}
            className={monoInputCls}
          />
        </Field>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <CheckField label="Serverless (managed compute)" checked={serverless} onChange={setServerless} />
          <CheckField label="Allow overlapping execution" checked={allowOverlap} onChange={setAllowOverlap} />
        </div>
      </div>

      <Messages errors={result.errors} warnings={result.warnings} />
      <SqlOutput title="CREATE TASK DDL" sql={result.sql} />
      <SqlOutput title="Resume order & history checks" sql={result.opsSql} />

      <RelatedLinks
        links={[
          { to: '/articles/snowflake-streams-offset-how-they-work', label: 'How Snowflake Streams Actually Work', note: 'The offset contract behind WHEN SYSTEM$STREAM_HAS_DATA.' },
          { to: '/how-to/how-to-build-cdc-with-streams-and-tasks-in-snowflake', label: 'Build CDC with Streams and Tasks', note: 'End-to-end change data capture on the pattern generated here.' },
          { to: '/articles/snowflake-streams-tasks-pipeline-guide', label: 'Snowflake Streams & Tasks: SCD2 Pipeline Guide', note: 'A full pipeline built from streams, tasks and merges.' },
          { to: '/tools/cron-expression-builder', label: 'Cron Expression Builder', note: 'Preview the next run times of your cron expression before deploying.' },
        ]}
      />
    </ToolPageShell>
  );
}
