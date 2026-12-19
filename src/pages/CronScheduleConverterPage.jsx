// src/pages/CronScheduleConverterPage.jsx
// Converts a standard 5-field cron expression into the syntax each scheduler expects.
import { useMemo, useState } from 'react';
import { Clock, Copy, Check, AlertTriangle } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import useToolExample from '@/hooks/useToolExample';

const PRESETS = {
  '@hourly': '0 * * * *',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@weekly': '0 0 * * 0',
  '@monthly': '0 0 1 * *',
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
};
const AIRFLOW_PRESET_BY_CRON = {
  '0 * * * *': '@hourly',
  '0 0 * * *': '@daily',
  '0 0 * * 0': '@weekly',
  '0 0 1 * *': '@monthly',
  '0 0 1 1 *': '@yearly',
};
const QUICK = [
  ['Every 15 minutes', '*/15 * * * *'],
  ['Hourly at :30', '30 * * * *'],
  ['Daily 02:00', '0 2 * * *'],
  ['Weekdays 09:00', '0 9 * * 1-5'],
  ['Mondays 06:00', '0 6 * * 1'],
  ['First of month 03:00', '0 3 1 * *'],
];

const FIELD_RE = /^[\w*?,/\-LW#]+$/i;

// Standard cron day-of-week is 0-7 (0 and 7 are Sunday). Quartz and EventBridge use 1-7 with 1 = Sunday.
function dowToOneBased(expr) {
  const mapNum = (tok) => {
    if (/^\d+$/.test(tok)) {
      const n = Number(tok);
      if (n < 0 || n > 7) throw new Error(`Day of week ${tok} is out of range (0-7)`);
      return String((n % 7) + 1);
    }
    return tok.toUpperCase();
  };
  return expr
    .split(',')
    .map((part) => {
      const [base, step] = part.split('/');
      const mapped = base === '*' ? '*' : base.split('-').map(mapNum).join('-');
      return step ? `${mapped}/${step}` : mapped;
    })
    .join(',');
}

function convert(input) {
  let raw = input.trim().replace(/\s+/g, ' ');
  if (!raw) return { error: 'Enter a cron expression.' };
  if (PRESETS[raw.toLowerCase()]) raw = PRESETS[raw.toLowerCase()];
  const parts = raw.split(' ');
  if (parts.length !== 5) {
    return { error: `Expected 5 fields (minute hour day-of-month month day-of-week), found ${parts.length}.` };
  }
  for (const p of parts) {
    if (!FIELD_RE.test(p)) return { error: `Unsupported characters in field "${p}".` };
  }
  const [m, h, dom, mo, dow] = parts;
  const std = parts.join(' ');
  const warnings = [];
  const domAny = dom === '*' || dom === '?';
  const dowAny = dow === '*' || dow === '?';

  // Minimum interval warning for GitHub Actions.
  const everyMinute = m === '*' || /^\*\/([1-4])$/.test(m);
  if (everyMinute) warnings.push('GitHub Actions does not run schedules more often than every 5 minutes, and scheduled runs can be delayed under load.');
  if (!domAny && !dowAny) {
    warnings.push('Both day-of-month and day-of-week are set. Vixie cron, Airflow, Kubernetes and Snowflake run when either matches; EventBridge and Quartz cannot express this, so those outputs are omitted.');
  }

  let eventBridge = null;
  let quartz = null;
  let quartzNote = null;
  if (domAny || dowAny) {
    const domOut = domAny && dowAny ? '*' : domAny ? '?' : dom;
    const dowOut = domAny && dowAny ? '?' : dowAny ? '?' : dowToOneBased(dow);
    const domFinal = !domAny ? dom : domOut;
    try {
      eventBridge = `cron(${m} ${h} ${domFinal} ${mo} ${dowOut} *)`;
      quartz = `0 ${m} ${h} ${domFinal} ${mo} ${dowOut}`;
    } catch (e) {
      warnings.push(e.message);
    }
    quartzNote = 'Quartz and EventBridge require ? in either day-of-month or day-of-week, and number weekdays 1 to 7 starting at Sunday.';
  }

  // Spring accepts 0-7 for day of week with Sunday as 0 or 7, so only seconds are prepended.
  const spring = `0 ${std}`;
  const preset = AIRFLOW_PRESET_BY_CRON[std];

  const outputs = [
    { id: 'std', label: 'Standard cron (Linux crontab, Vixie)', value: std, note: 'Five fields. Time zone is the system time zone of the host.' },
    {
      id: 'airflow',
      label: 'Apache Airflow',
      value: `schedule="${std}"`,
      note: `Airflow 2.4+ uses schedule; older versions use schedule_interval. ${preset ? `Equivalent preset: "${preset}". ` : ''}Runs in UTC unless the DAG start_date is timezone-aware. A run starts after its data interval ends.`,
    },
    {
      id: 'snowflake',
      label: 'Snowflake TASK',
      value: `SCHEDULE = 'USING CRON ${std} UTC'`,
      note: 'Snowflake requires a time zone name after the expression (for example America/Los_Angeles). Replace UTC with yours; daylight saving shifts are handled by the zone.',
    },
    {
      id: 'k8s',
      label: 'Kubernetes CronJob',
      value: `schedule: "${std}"`,
      note: 'Add spec.timeZone (stable since Kubernetes 1.27) to run in a named zone; otherwise the controller manager time zone applies.',
    },
    {
      id: 'gha',
      label: 'GitHub Actions',
      value: `on:\n  schedule:\n    - cron: '${std}'`,
      note: 'Always UTC. Minimum interval is 5 minutes. Scheduled workflows run only on the default branch.',
    },
    { id: 'spring', label: 'Spring @Scheduled', value: `@Scheduled(cron = "${spring}")`, note: 'Six fields with seconds first. Add zone = "UTC" to pin the time zone.' },
  ];
  if (eventBridge) {
    outputs.push({ id: 'eb', label: 'AWS EventBridge (rule or Scheduler)', value: eventBridge, note: `${quartzNote} Evaluated in UTC for rules; EventBridge Scheduler also accepts a time zone.` });
    outputs.push({ id: 'quartz', label: 'Quartz', value: quartz, note: 'Six fields with seconds first. Quartz uses the JVM time zone unless set on the trigger.' });
  }
  return { std, outputs, warnings, expandedPreset: input.trim().startsWith('@') };
}

const FAQ = [
  {
    q: 'Why does the same cron expression behave differently across tools?',
    a: 'Cron is a family of dialects, not one standard. Linux crontab, Airflow, Kubernetes and Snowflake use five fields. Quartz and Spring add a seconds field. AWS EventBridge adds a year field, requires a question mark in either day-of-month or day-of-week, and numbers weekdays 1 to 7 starting at Sunday. The time zone also differs: GitHub Actions and EventBridge rules run in UTC, while crontab uses the host zone.',
  },
  {
    q: 'What happens when both day-of-month and day-of-week are set?',
    a: 'In Vixie cron and the tools that follow it (Airflow through croniter, Kubernetes, Snowflake), the job runs when either field matches, so 0 9 1 * 1 runs on the 1st of the month and on every Monday. Quartz and EventBridge reject the combination. If you want the intersection, schedule daily and check the condition inside the job.',
  },
  {
    q: 'Does Airflow run at the cron time or at the end of the interval?',
    a: 'A DAG run for a data interval is triggered after that interval ends. A daily schedule at midnight with logical date 2026-12-07 starts at 00:00 UTC on 2026-12-08. In Airflow 2.x and 3.x the logical date and data_interval_start/end variables expose the interval; do not use the wall clock for partition keys.',
  },
  {
    q: 'How do I handle daylight saving time?',
    a: 'Schedule in UTC when you can, because UTC has no daylight saving jumps. If the business needs a local time, use a named time zone (Snowflake USING CRON ... America/New_York, Kubernetes timeZone, Airflow timezone-aware pendulum start_date) and expect a skipped or repeated run on the changeover night for times between 01:00 and 03:00.',
  },
  {
    q: 'Does this tool check that a schedule is sensible?',
    a: 'It validates the field count and characters and flags well-known limits, but it does not compute run times. Use the Cron Expression Builder to preview the next runs of the expression before you deploy it.',
  },
];

export default function CronScheduleConverterPage() {
  const [input, setInput] = useState('0 9 * * 1-5');
  useToolExample('cron-schedule-converter', { input: setInput });
  const [copied, setCopied] = useState('');
  const result = useMemo(() => convert(input), [input]);

  const copy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(''), 1500);
    } catch { /* ignore */ }
  };

  return (
    <ToolPageShell
      slug="cron-schedule-converter"
      name="Cron Schedule Converter"
      seoTitle="Cron Converter 2026 - Cron to Airflow, Snowflake TASK, EventBridge, Kubernetes, GitHub Actions"
      seoDescription="Free cron expression converter. Paste a 5-field cron and get the exact syntax for Airflow, Snowflake TASK, AWS EventBridge, Kubernetes CronJob, GitHub Actions, Spring and Quartz, with time zone and day-of-week warnings."
      keywords="cron converter, cron to eventbridge, cron to airflow, snowflake task cron, kubernetes cronjob schedule, github actions cron, quartz cron converter, cron expression converter"
      icon={Clock}
      intro="Write a schedule once and get the right syntax for every scheduler. Paste a standard 5-field cron expression or a preset like @daily and see how Airflow, Snowflake TASK, AWS EventBridge, Kubernetes, GitHub Actions, Spring and Quartz each expect it, with the time zone and day-of-week traps called out."
      guide={[
        {
          h: 'Where cron dialects differ',
          p: [
            'Most schedulers accept the classic five fields: minute, hour, day of month, month, day of week. The differences are at the edges. Quartz and Spring prepend a seconds field. AWS EventBridge appends a year, requires a question mark in whichever day field you are not using, and numbers weekdays from 1 (Sunday) to 7 (Saturday), so a standard 1-5 for Monday to Friday becomes 2-6.',
            'Time zones are the second source of bugs. GitHub Actions and EventBridge rules evaluate in UTC, Snowflake requires an explicit zone in the TASK definition, Kubernetes needs spec.timeZone, and plain crontab follows the server. Always state the zone in the schedule or the documentation next to it.',
          ],
        },
        {
          h: 'Checklist before deploying a schedule',
          p: ['A schedule is configuration that quietly drives cost and freshness, so review it like code.'],
          list: [
            'Preview the next runs in the Cron Expression Builder.',
            'Prefer UTC for pipelines; use a named zone only when the business needs local time.',
            'Avoid the 00:00 UTC peak when many jobs start together; offset by a few minutes.',
            'Estimate what the frequency costs in warehouse or cluster hours before shipping it.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-5 space-y-4">
        <label className="block">
          <span className="text-sm text-gray-300">Cron expression (5 fields or a preset such as @daily)</span>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-cyan-200 px-3 py-2 font-mono text-base"
          />
          <span className="text-xs text-gray-500">minute hour day-of-month month day-of-week</span>
        </label>
        <div className="flex flex-wrap gap-2">
          {QUICK.map(([label, expr]) => (
            <button key={expr} onClick={() => setInput(expr)} className="px-3 py-1.5 text-xs rounded-full bg-slate-900 border border-slate-700 hover:border-cyan-500 text-gray-200">
              {label}
            </button>
          ))}
        </div>
        {result.error && <p className="text-sm text-red-400">{result.error}</p>}
        {!result.error && result.warnings.map((w) => (
          <p key={w} className="flex gap-2 text-xs text-amber-300"><AlertTriangle className="w-4 h-4 shrink-0" />{w}</p>
        ))}
      </div>

      {!result.error && (
        <div className="grid md:grid-cols-2 gap-4">
          {result.outputs.map((o) => (
            <div key={o.id} className="bg-slate-800/50 rounded-2xl border border-slate-700 p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h2 className="text-sm font-semibold text-white">{o.label}</h2>
                <button onClick={() => copy(o.id, o.value)} aria-label={`Copy ${o.label}`} className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-slate-700/50 hover:bg-slate-700 border border-slate-600 rounded text-gray-300">
                  {copied === o.id ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
              <pre className="bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs font-mono text-cyan-100 overflow-x-auto whitespace-pre">{o.value}</pre>
              <p className="mt-2 text-xs text-gray-400 leading-relaxed">{o.note}</p>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-gray-500">
        Conversions follow each tool's documented syntax. Day-of-week numbers 0 and 7 both mean Sunday in standard cron. Verify the result in your scheduler before relying on it in production.
      </p>
    </ToolPageShell>
  );
}
