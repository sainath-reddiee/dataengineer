// src/pages/DateSpineGeneratorPage.jsx
// A6: start/end/grain -> date dimension SQL + fiscal columns + preview.
import { useMemo, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import useToolExample from '@/hooks/useToolExample';
import { buildDateSpine } from '@/lib/tools/sqlSnowflakeT2';
import {
  CheckField, Field, Messages, RelatedLinks, SqlOutput, Stat,
  inputCls, monoInputCls, panelCls,
} from '@/components/tools/SqlSnowflakeT2ToolUi';

const PRESETS = [
  { id: 'india-fy', label: 'India fiscal year (Apr start)', form: { dialect: 'snowflake', start: '2026-04-01', end: '2027-03-31', grain: 'day', fiscalStartMonth: 4, fiscalLabel: 'end', tableName: 'dim_date', includeFiscal: true, includeHoliday: true } },
  { id: 'calendar', label: 'Calendar 2026, BigQuery', form: { dialect: 'bigquery', start: '2026-01-01', end: '2026-12-31', grain: 'day', fiscalStartMonth: 1, fiscalLabel: 'end', tableName: 'dim_date', includeFiscal: true, includeHoliday: true } },
  { id: 'monthly', label: 'Monthly spine, Postgres', form: { dialect: 'postgres', start: '2024-01-01', end: '2026-12-31', grain: 'month', fiscalStartMonth: 4, fiscalLabel: 'start', tableName: 'dim_month', includeFiscal: true, includeHoliday: false } },
];

const FAQ = [
  {
    q: 'Why build a date dimension instead of extracting date parts inline?',
    a: 'Three reasons: fiscal calendars and holidays cannot be derived from a timestamp alone; a spine guarantees rows for days with no facts, so time-series charts show zeros instead of gaps; and one conformed dim_date stops every model inventing its own week and quarter definitions.',
  },
  {
    q: 'Fiscal year labelled by start year or end year?',
    a: 'Both conventions exist. India and many finance teams label April 2026-March 2027 as FY2026-27, often shortened to the year it ends; some companies label by the start year. The generator makes you choose and warns you to document it — the expensive bug is two teams choosing differently.',
  },
  {
    q: 'What range should the spine cover?',
    a: 'Start before your earliest fact (including late-arriving history) and end a few years past today so forecasts and future-dated rows still join. A century of days is only about 36,500 rows — storage is never the constraint; missing dates are.',
  },
  {
    q: 'How do holidays work?',
    a: 'The generated is_holiday/holiday_name columns are placeholders. Holidays are reference data, not arithmetic: load your country/region calendar into a small table and update or join. Never hard-code a holiday list into model SQL.',
  },
  {
    q: 'Day, week or month grain?',
    a: 'Day grain is the default dimension; week/month spines suit aggregated marts and gap-filling monthly series. Week grain here aligns to Monday (ISO). If your business week starts Sunday, shift the start date and document it.',
  },
  {
    q: 'Does the SQL run as-is?',
    a: 'It follows documented syntax per dialect (Snowflake GENERATOR, BigQuery GENERATE_DATE_ARRAY, Postgres/DuckDB generate_series/range) and the preview rows are computed independently in your browser so you can sanity-check fiscal math before running it. Test in dev first, as with any generated DDL.',
  },
];

export default function DateSpineGeneratorPage() {
  const [form, setForm] = useState(PRESETS[0].form);
  const [presetId, setPresetId] = useState('india-fy');
  useToolExample('date-spine-generator', {
    form: (patch) => setForm((s) => ({ ...s, ...patch })),
  });
  const set = (k) => (e) => { setPresetId(''); setForm((s) => ({ ...s, [k]: e.target.value })); };
  const setCheck = (k) => (v) => { setPresetId(''); setForm((s) => ({ ...s, [k]: v })); };
  const result = useMemo(() => buildDateSpine(form), [form]);
  const previewCols = result.preview[0] ? Object.keys(result.preview[0]) : [];

  return (
    <ToolPageShell
      slug="date-spine-generator"
      name="Date Spine / Calendar Table Generator — fiscal year included"
      seoTitle="Date Dimension SQL Generator 2026 - Date Spine with Fiscal Calendar Columns"
      seoDescription="Generate a date spine / dim_date table for Snowflake, BigQuery, Postgres or DuckDB with fiscal year, ISO week and holiday placeholder columns."
      keywords="date dimension sql generator, date spine snowflake generator, fiscal calendar table sql, generate_series date dimension, dim_date"
      icon={CalendarClock}
      intro="Start, end and grain in; a warehouse-ready date dimension out — date_key, ISO day-of-week, weekend flag, fiscal year/quarter/month for your fiscal calendar, and holiday placeholder columns."
      updated="December 2026"
      presets={PRESETS.map((p) => ({
        id: p.id, label: p.label, active: presetId === p.id,
        onSelect: () => { setPresetId(p.id); setForm(p.form); },
      }))}
      guide={[
        {
          h: 'The spine is the join target, not a convenience',
          p: [
            'Every fact table eventually needs to answer "show me every day, including the ones with no orders". Without a spine, that query becomes a generate_series buried in a model, re-derived with slightly different week definitions each time. A conformed dim_date fixes the definitions once: date_key as YYYYMMDD integer for cheap joins, ISO day-of-week (Monday 1 to Sunday 7) so weekend logic is unambiguous, month and day names for BI tools, and fiscal columns computed from your fiscal start month rather than the calendar year.',
            'Fiscal columns are where teams quietly diverge. An April-start fiscal year can be labelled by the year it starts or the year it ends, and both conventions are in production use; the generator forces the choice, computes fiscal month and quarter from it, and the preview rows let you verify the boundary months before a single row is created. January in an April-start, end-labelled calendar is fiscal month 10 of the fiscal year ending that March — if that sentence surprises anyone on the team, the documentation matters more than the SQL.',
          ],
        },
        {
          h: 'Range, grain and holidays',
          p: [
            'Cover more range than you need: start before the earliest fact you will ever backfill and end years ahead, because a future-dated row that fails to join dim_date disappears from reports without an error. Day grain is the default; week grain (Monday-aligned, ISO) and month grain suit aggregated marts and gap-filling. Each dialect gets its native spine mechanism — Snowflake GENERATOR with SEQ4, BigQuery GENERATE_DATE_ARRAY, Postgres generate_series, DuckDB range — so there is no recursive CTE to maintain.',
            'Holidays are deliberately placeholders. Public holidays, company shutdowns and regional calendars are reference data with owners and yearly updates; baking a list into generated SQL guarantees it goes stale. Load the calendar your business actually observes, join it onto the spine, and keep is_holiday honest. The same applies to fiscal period adjustments like 4-4-5 retail calendars: generate the spine here, then overlay the period mapping as data.',
          ],
          list: [
            'date_key YYYYMMDD joins cheaply and sorts correctly as an integer.',
            'State the fiscal labelling convention in the table comment, not just in code.',
            'Extend the range years beyond today; missing future dates fail silently.',
            'Holidays and 4-4-5 periods are reference data — join them, never hard-code them.',
          ],
        },
      ]}
      faq={FAQ}
      relatedReading={[
        { kind: 'Cheat sheet', title: 'Data Modeling', href: '/cheatsheets/data-modeling' },
        { kind: 'Glossary', title: 'Dimension Table', href: '/glossary/dimension-table' },
        { kind: 'Glossary', title: 'Star Schema', href: '/glossary/star-schema' },
      ]}
    >
      <div className={panelCls}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Dialect">
            <select value={form.dialect} onChange={set('dialect')} className={inputCls}>
              <option value="snowflake">Snowflake</option>
              <option value="bigquery">BigQuery</option>
              <option value="postgres">PostgreSQL</option>
              <option value="duckdb">DuckDB</option>
            </select>
          </Field>
          <Field label="Start date">
            <input type="date" value={form.start} onChange={set('start')} className={inputCls} />
          </Field>
          <Field label="End date">
            <input type="date" value={form.end} onChange={set('end')} className={inputCls} />
          </Field>
          <Field label="Grain">
            <select value={form.grain} onChange={set('grain')} className={inputCls}>
              <option value="day">Day</option>
              <option value="week">Week (Monday)</option>
              <option value="month">Month</option>
            </select>
          </Field>
          <Field label="Fiscal year starts (month)">
            <input type="number" min="1" max="12" value={form.fiscalStartMonth} onChange={set('fiscalStartMonth')} className={inputCls} />
          </Field>
          <Field label="Fiscal year labelled by">
            <select value={form.fiscalLabel} onChange={set('fiscalLabel')} className={inputCls}>
              <option value="end">Year it ends in</option>
              <option value="start">Year it starts in</option>
            </select>
          </Field>
          <Field label="Table name (blank = SELECT only)">
            <input value={form.tableName} onChange={set('tableName')} className={monoInputCls} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-4">
          <CheckField label="Fiscal columns" checked={form.includeFiscal} onChange={setCheck('includeFiscal')} />
          <CheckField label="Holiday placeholder columns" checked={form.includeHoliday} onChange={setCheck('includeHoliday')} />
        </div>
      </div>

      <Messages errors={result.errors} warnings={result.warnings} />

      {!result.errors.length && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Rows" value={result.rowCount.toLocaleString()} note={`${form.grain} grain`} />
            <Stat label="First date" value={result.startIso} />
            <Stat label="Last date" value={result.endIso} />
          </div>
          <div className="overflow-auto rounded-2xl border border-paper-500 bg-paper-50 p-4">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-ink">Preview (first {result.preview.length} rows, computed in-browser)</h2>
            <table className="w-full text-left font-mono text-[12px] text-ink">
              <thead><tr>{previewCols.map((c) => <th key={c} className="border-b border-paper-500 px-2 py-1">{c}</th>)}</tr></thead>
              <tbody>
                {result.preview.map((row) => (
                  <tr key={row.date_key}>
                    {previewCols.map((c) => (
                      <td key={c} className="border-b border-paper-500/50 px-2 py-1">
                        {row[c] === null ? <span className="italic text-ink-faint">NULL</span> : String(row[c])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <SqlOutput title="Date dimension SQL" sql={result.sql} />

      <RelatedLinks
        links={[
          { to: '/cheatsheets/data-modeling', label: 'Data Modeling cheat sheet', note: 'Grain, facts, dimensions and conformed dates.' },
          { to: '/glossary/dimension-table', label: 'Dimension Table (glossary)', note: 'What dim_date is doing in a star schema.' },
          { to: '/glossary/star-schema', label: 'Star Schema (glossary)', note: 'Where the date dimension joins the facts.' },
          { to: '/reference/snowflake-date-time-functions-reference', label: 'Snowflake Date/Time Functions', note: 'DATEADD, DATE_TRUNC and friends, referenced.' },
        ]}
      />
    </ToolPageShell>
  );
}
