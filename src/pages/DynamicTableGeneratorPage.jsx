// src/pages/DynamicTableGeneratorPage.jsx
// B4: query + target lag + warehouse -> CREATE DYNAMIC TABLE + cost range.
import { useMemo, useState } from 'react';
import { Repeat } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import useToolExample from '@/hooks/useToolExample';
import { buildDynamicTable } from '@/lib/tools/sqlSnowflakeT2';
import {
  CheckField, Field, Messages, RelatedLinks, SqlOutput, Stat,
  inputCls, monoInputCls, panelCls,
} from '@/components/tools/SqlSnowflakeT2ToolUi';

const QUERY = `SELECT
  DATE_TRUNC('day', order_ts) AS order_date,
  customer_id,
  COUNT(*) AS orders,
  SUM(amount) AS revenue
FROM raw_orders
GROUP BY 1, 2`;

const PRESETS = [
  { id: 'near-real-time', label: '5-minute lag', form: { name: 'dt_orders_daily', query: QUERY, targetLagValue: 5, targetLagUnit: 'minutes', downstream: false, warehouse: 'transform_wh', refreshMode: 'AUTO', initialize: 'ON_CREATE', clusterBy: 'order_date', creditsPerHour: 2, creditPrice: 2, refreshSeconds: 45, baseChangesPerDay: 96, activeHoursPerDay: 24 } },
  { id: 'hourly', label: 'Hourly reporting', form: { name: 'dt_orders_daily', query: QUERY, targetLagValue: 1, targetLagUnit: 'hours', downstream: false, warehouse: 'transform_wh', refreshMode: 'AUTO', initialize: 'ON_CREATE', clusterBy: 'order_date', creditsPerHour: 2, creditPrice: 2, refreshSeconds: 45, baseChangesPerDay: 24, activeHoursPerDay: 24 } },
  { id: 'chain', label: 'Chained (DOWNSTREAM)', form: { name: 'dt_orders_enriched', query: QUERY, targetLagValue: 5, targetLagUnit: 'minutes', downstream: true, warehouse: 'transform_wh', refreshMode: 'AUTO', initialize: 'ON_SCHEDULE', clusterBy: '', creditsPerHour: 4, creditPrice: 2, refreshSeconds: 90, baseChangesPerDay: 96, activeHoursPerDay: 24 } },
];

const FAQ = [
  {
    q: 'Dynamic table or dbt incremental model?',
    a: 'Dynamic tables trade control for automation: Snowflake owns refresh scheduling and incremental computation, you declare target lag. dbt incremental gives you explicit merge logic, tests, lineage and portability, at the cost of owning the schedule and watermark logic. Many teams use dynamic tables for near-real-time aggregates and dbt for modelled marts — the linked article walks through the decision.',
  },
  {
    q: 'What does TARGET_LAG actually guarantee?',
    a: 'It is a freshness target Snowflake schedules refreshes against, not a hard SLA: refresh starts are driven by base-table changes and warehouse availability. The minimum is 1 minute. DOWNSTREAM means "as fresh as the dynamic tables that consume me need", which is the right setting for intermediate tables in a chain.',
  },
  {
    q: 'AUTO vs FULL vs INCREMENTAL refresh?',
    a: 'AUTO lets Snowflake choose; INCREMENTAL processes only changed base data where the query shape allows; FULL recomputes everything each refresh. FULL is simple and always correct but cost scales with table size. If your query uses constructs incremental refresh cannot handle, Snowflake falls back — check refresh history rather than assuming.',
  },
  {
    q: 'How accurate is the cost range?',
    a: 'It is an estimate from your editable assumptions: refreshes per day are bounded by lag windows and by how often base tables actually change, each refresh costs warehouse credits for its duration. The low end assumes refresh only on change; the high end assumes every lag window refreshes. Calibrate refresh seconds from DYNAMIC_TABLE_REFRESH_HISTORY after a trial, and replace the example credit price with your contracted rate.',
  },
  {
    q: 'Why is my dynamic table not refreshing?',
    a: 'Usual causes: it is suspended, the warehouse is suspended or undersized so refreshes queue, base tables have not changed (no change, no refresh — that is correct behaviour), or the query broke after a base schema change. The generated checks query refresh history and scheduling state.',
  },
  {
    q: 'Can I cluster a dynamic table?',
    a: 'Yes — CLUSTER BY in the DDL, and automatic clustering maintains it as refreshes land. Cluster on the columns downstream queries filter by (usually the date), and remember clustering itself consumes credits.',
  },
];

const money = (n) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`;

export default function DynamicTableGeneratorPage() {
  const [form, setForm] = useState(PRESETS[0].form);
  const [presetId, setPresetId] = useState('near-real-time');
  useToolExample('dynamic-table-generator', {
    form: (patch) => setForm((s) => ({ ...s, ...patch })),
  });
  const set = (k) => (e) => { setPresetId(''); setForm((s) => ({ ...s, [k]: e.target.value })); };
  const result = useMemo(() => buildDynamicTable(form), [form]);
  const num = (label, key, hint) => (
    <Field label={label} hint={hint}>
      <input type="number" min="0" step="any" value={form[key]} onChange={set(key)} className={inputCls} />
    </Field>
  );

  return (
    <ToolPageShell
      slug="dynamic-table-generator"
      name="Dynamic Table DDL + Target-Lag Estimator"
      seoTitle="Snowflake Dynamic Table Generator 2026 - TARGET_LAG DDL and Refresh Cost Estimate"
      seoDescription="Generate CREATE DYNAMIC TABLE DDL with target lag, refresh mode and clustering, plus a labelled refresh-cost range from editable assumptions."
      keywords="dynamic table snowflake target lag, create dynamic table example, dynamic table refresh cost, downstream target lag"
      icon={Repeat}
      intro="Your query, a freshness target and a warehouse in; CREATE DYNAMIC TABLE DDL, refresh-history checks, and an honest cost range for the lag you picked out."
      updated="December 2026"
      presets={PRESETS.map((p) => ({
        id: p.id, label: p.label, active: presetId === p.id,
        onSelect: () => { setPresetId(p.id); setForm(p.form); },
      }))}
      guide={[
        {
          h: 'Target lag is a budget decision disguised as a freshness setting',
          p: [
            'A dynamic table inverts the usual pipeline contract: instead of scheduling a job, you declare how stale the result may be and Snowflake schedules refreshes against base-table changes. That makes TARGET_LAG the most consequential number in the DDL. Five minutes on a base table that changes every minute keeps a warehouse refreshing almost continuously; the same five minutes on a base table loaded hourly costs almost nothing, because no change means no refresh. Lag alone does not determine cost — lag multiplied by change frequency and refresh duration does, which is exactly what the estimator models.',
            'The range matters more than a point estimate. The low end assumes refreshes happen only when base data changed; the high end assumes every lag window refreshes. Where you land depends on upstream behaviour you may not control, so budget against the high end and treat the low end as the optimisation target. Replace the example credit price with your contracted rate before quoting either number, and calibrate refresh duration from refresh history after a trial week.',
          ],
        },
        {
          h: 'Chains, refresh modes and the dbt question',
          p: [
            'Intermediate dynamic tables in a chain should usually declare TARGET_LAG = DOWNSTREAM, letting the final consumer-facing table set the freshness budget for the whole chain instead of every hop independently racing to be fresh. Refresh mode deserves the same deliberation: AUTO is the sane default, INCREMENTAL is worth forcing only when you have verified the query shape supports it, and FULL recompute is a correctness fallback whose cost scales with table size, not change size.',
            'Versus dbt incremental models, the trade is control for automation. Dynamic tables remove watermark logic, merge statements and scheduling from your codebase; dbt keeps explicit logic, tests, documentation and portability. The failure modes differ too: a dynamic table that cannot keep up runs back-to-back refreshes and still misses its lag target, which the estimator warns about when assumed refresh duration exceeds the lag window. Generate the DDL here, then read the comparison article before committing a mart to either approach.',
          ],
          list: [
            'Minimum target lag is 1 minute; sub-minute needs streaming ingestion, not a dynamic table.',
            'DOWNSTREAM for intermediate tables; explicit lag only where consumers read.',
            'No base change, no refresh — quiet tables are cheap tables.',
            'Verify incremental refresh actually happens in refresh history; do not assume it.',
          ],
        },
      ]}
      faq={FAQ}
      relatedReading={[
        { kind: 'Article', title: 'Snowflake Dynamic Tables vs dbt Incremental Models: How I Choose', href: '/articles/snowflake-dynamic-tables-vs-dbt-incremental-models' },
        { kind: 'Article', title: 'Snowflake Dynamic Tables: Complete Guide & Examples', href: '/articles/snowflake-dynamic-tables-complete-guide-2025' },
        { kind: 'How-to', title: 'How to Tune Dynamic Table Target Lag in Snowflake', href: '/how-to/how-to-tune-dynamic-table-target-lag-in-snowflake' },
      ]}
    >
      <div className={panelCls}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Dynamic table name">
            <input value={form.name} onChange={set('name')} className={monoInputCls} />
          </Field>
          <Field label="Warehouse">
            <input value={form.warehouse} onChange={set('warehouse')} className={monoInputCls} />
          </Field>
          <Field label="Cluster by (optional, comma list)">
            <input value={form.clusterBy} onChange={set('clusterBy')} className={monoInputCls} />
          </Field>
          {num('Target lag value', 'targetLagValue')}
          <Field label="Target lag unit">
            <select value={form.targetLagUnit} onChange={set('targetLagUnit')} className={inputCls}>
              <option value="seconds">seconds</option>
              <option value="minutes">minutes</option>
              <option value="hours">hours</option>
              <option value="days">days</option>
            </select>
          </Field>
          <Field label="Refresh mode">
            <select value={form.refreshMode} onChange={set('refreshMode')} className={inputCls}>
              <option value="AUTO">AUTO</option>
              <option value="INCREMENTAL">INCREMENTAL</option>
              <option value="FULL">FULL</option>
            </select>
          </Field>
          <Field label="Initialize">
            <select value={form.initialize} onChange={set('initialize')} className={inputCls}>
              <option value="ON_CREATE">ON_CREATE</option>
              <option value="ON_SCHEDULE">ON_SCHEDULE</option>
            </select>
          </Field>
          {num('Warehouse credits / hour', 'creditsPerHour', 'XS=1, S=2, M=4, L=8, XL=16.')}
          {num('Assumed refresh seconds', 'refreshSeconds', 'From refresh history, or estimate.')}
          {num('Base-table changes / day', 'baseChangesPerDay', 'How often upstream data actually changes.')}
          {num('Active hours / day', 'activeHoursPerDay')}
          {num('Credit price (USD, editable)', 'creditPrice', 'Example rate only — verify against your contract.')}
        </div>
        <CheckField
          label="TARGET_LAG = DOWNSTREAM (intermediate table in a chain)"
          checked={form.downstream}
          onChange={(v) => { setPresetId(''); setForm((s) => ({ ...s, downstream: v })); }}
        />
        <Field label="Defining query (SELECT / WITH)">
          <textarea rows={7} value={form.query} onChange={set('query')} className={monoInputCls} spellCheck={false} />
        </Field>
        <p className="text-xs text-ink-faint">
          Cost figures are estimates from editable example assumptions, not quoted prices.
          Verify your contracted credit rate before budgeting. Assumptions checked December 2026.
        </p>
      </div>

      <Messages errors={result.errors} warnings={result.warnings} />

      {result.estimate && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Lag windows / day" value={result.estimate.windowsPerDay ?? '—'} note={form.downstream ? 'Driven by downstream tables' : 'Upper bound on refreshes'} />
            <Stat label="Effective refreshes / day" value={result.estimate.effectiveRefreshesPerDay} note="Bounded by base changes" />
            <Stat label="Monthly cost (low)" value={money(result.estimate.monthlyCostLow)} note="Refresh only on change" />
            <Stat label="Monthly cost (high)" value={money(result.estimate.monthlyCostHigh)} note="Every lag window refreshes" />
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">{result.estimate.note}</p>
        </>
      )}

      <SqlOutput title="CREATE DYNAMIC TABLE" sql={result.ddl} />
      <SqlOutput title="Refresh checks & suspend/resume" sql={result.checks} />

      <RelatedLinks
        links={[
          { to: '/articles/snowflake-dynamic-tables-vs-dbt-incremental-models', label: 'Dynamic Tables vs dbt Incremental', note: 'How to choose, from production use of both.' },
          { to: '/compare/snowflake-dynamic-tables-vs-dbt-incremental-models', label: 'Compare: Dynamic Tables vs dbt', note: 'Side-by-side capability comparison.' },
          { to: '/how-to/how-to-tune-dynamic-table-target-lag-in-snowflake', label: 'Tune Target Lag', note: 'Lag, warehouse sizing and refresh history in practice.' },
          { to: '/errors/snowflake-dynamic-table-refresh-error', label: 'Dynamic Table Refresh Errors', note: 'Diagnose failed or stuck refreshes.' },
        ]}
      />
    </ToolPageShell>
  );
}
