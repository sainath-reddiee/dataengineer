// F2: data quality rule -> failing-rows SQL per dialect + dbt/Soda exports.
import { useMemo, useState } from 'react';
import { Database } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { DQ_DIALECTS, DQ_RULES, generateDqSql, generateDbtExport, generateSodaExport } from '@/lib/tools/dqRuleSql';
import { Field, PresetBar, ErrorBox, OutputBlock, RelatedLinks, cardClass, inputClass, labelClass } from './costDqShared';
import useToolExample from '@/hooks/useToolExample';

const PRESETS = [
  { id: 'dupes', label: 'Duplicate order IDs (Snowflake)', values: { dialect: 'snowflake', rule: 'unique', table: 'analytics.fct_orders', column: 'order_id' } },
  { id: 'orphans', label: 'Orphan customer keys (BigQuery)', values: { dialect: 'bigquery', rule: 'referential', table: 'analytics.fct_orders', column: 'customer_id', refTable: 'analytics.dim_customer', refColumn: 'customer_id' } },
  { id: 'fresh', label: 'Stale load check (Postgres)', values: { dialect: 'postgres', rule: 'freshness', table: 'raw.stg_events', column: '_loaded_at', maxAgeHours: '2' } },
  { id: 'status', label: 'Unexpected status values', values: { dialect: 'snowflake', rule: 'accepted_values', table: 'analytics.fct_orders', column: 'status', values: 'completed, pending, cancelled, refunded' } },
];

const FAQ = [
  { q: 'Why failing rows instead of a pass/fail count?', a: 'A count tells you something is wrong; the rows tell you what. Failing-rows queries are what you paste into a quarantine table, send to the source-system owner, or eyeball to decide whether the rule or the data is wrong. Every query here returns zero rows when the check passes, so it drops straight into a dbt singular test or a Soda failed-rows check.' },
  { q: 'Why do accepted-values and range checks also flag NULLs?', a: 'Because NOT IN and comparison operators return UNKNOWN for NULL, not TRUE — a naive WHERE status NOT IN (...) silently passes every NULL row. The generated SQL adds IS NULL explicitly. If NULL is genuinely acceptable for your column, delete that clause deliberately rather than inheriting the trap.' },
  { q: 'How does the referential check handle NULL keys?', a: 'It excludes them: a NULL foreign key means "no parent", which is legitimate in many models, while a non-NULL key with no parent row is an orphan. If your model requires every child to have a parent, pair this with a not-null check on the same column — the two failures have different fixes.' },
  { q: 'Which dialect differences actually matter here?', a: 'Identifier quoting (double quotes versus BigQuery backticks) and date arithmetic for freshness, which is spelled five different ways across Snowflake, BigQuery, Postgres, Redshift and DuckDB. The generator handles both; the logic of each rule is identical across dialects.' },
  { q: 'dbt generic test, singular test, or Soda check?', a: 'Use a dbt generic test when one exists (not_null, unique, accepted_values, relationships) — it is maintained, documented and shows in lineage. Freshness, range and row-count rules have no generic equivalent, so the export gives you a singular test SQL file instead. Choose Soda when the table is not dbt-owned or you want scan history and alerting outside dbt runs.' },
  { q: 'Can I run these on a schedule without a framework?', a: 'Yes — each query is plain SQL. Schedule it in Airflow, a Snowflake TASK or your orchestrator of choice and alert when it returns rows. Frameworks add history, severity and ownership metadata; the check itself needs none of that to start protecting a table today.' },
];

export default function DataQualityRuleSqlPage() {
  const [values, setValues] = useState({
    dialect: 'snowflake', rule: 'unique', table: 'analytics.fct_orders', column: 'order_id',
    values: 'completed, pending, cancelled, refunded', min: '0', max: '', maxAgeHours: '6',
    refTable: 'analytics.dim_customer', refColumn: 'customer_id', minRows: '1000',
  });
  useToolExample('data-quality-rule-sql-generator', { values: (patch) => setValues((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setValues((s) => ({ ...s, [k]: e.target.value }));

  const sql = useMemo(() => generateDqSql(values), [values]);
  const dbt = useMemo(() => generateDbtExport(values), [values]);
  const soda = useMemo(() => generateSodaExport(values), [values]);

  return (
    <ToolPageShell
      slug="data-quality-rule-sql-generator"
      name="Data Quality Rule to SQL Generator — Failing Rows, dbt & SodaCL"
      seoTitle="Data Quality Checks SQL Generator — Failing-Rows Queries + dbt/Soda Export"
      seoDescription="Turn a data quality rule (nulls, duplicates, accepted values, range, freshness, orphans, row count) into failing-rows SQL for Snowflake, BigQuery, Postgres, Redshift or DuckDB, with dbt test and SodaCL exports."
      keywords="data quality checks sql, failing rows query, duplicate check sql, referential integrity check sql, dbt singular test"
      icon={Database}
      intro="Pick a rule, get the exact SQL that returns the offending rows — not just a count — in your warehouse dialect, plus the same rule as a dbt test and a SodaCL check so it can live wherever your quality gates live."
      guide={[
        {
          h: 'The five-minute quality gate',
          p: [
            'You do not need a framework to start checking data; you need one query per rule that returns the bad rows. Duplicate keys after a retry, orphan foreign keys after a dimension reload, a status value nobody told you about, a load that stopped landing — each is a ten-line query, and each is generated here with the NULL semantics handled correctly, which is where hand-written checks usually go wrong.',
            'Start with the grain: unique and not-null on the primary key of every fact and dimension. Then referential checks from facts to dimensions, because warehouses do not enforce foreign keys and orphans silently drop out of inner joins, understating every metric built on them. Freshness and row-count checks guard the load itself. Accepted-values and range checks encode business rules that otherwise live only in someone\u2019s head.',
          ],
        },
        {
          h: 'From query to system',
          p: [
            'A query you run by hand protects nothing at 3 a.m. The exports exist so the same rule can graduate: into dbt as a generic or singular test that runs with the model, or into SodaCL as a scheduled scan with history. Keep the failing-rows form in both cases — when a check fires, the first question is always "show me the rows", and a framework that can only answer with a count slows the incident down.',
          ],
        },
        {
          h: 'Honest limits',
          p: ['These are structural and rule-based checks. They will not catch a plausible-but-wrong value — revenue that is 10% low, timestamps in the wrong timezone — which needs distribution or reconciliation checks against a trusted source. Treat this generator as the floor, not the ceiling.'],
        },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <PresetBar presets={PRESETS} onPick={(p) => setValues((s) => ({ ...s, ...p.values }))} />
        <ErrorBox errors={sql.errors} />
        <section className={`${cardClass} space-y-4`} aria-label="Rule inputs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelClass}>
              Rule
              <select value={values.rule} onChange={set('rule')} className={inputClass}>
                {DQ_RULES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
            </label>
            <label className={labelClass}>
              SQL dialect
              <select value={values.dialect} onChange={set('dialect')} className={inputClass}>
                {Object.entries(DQ_DIALECTS).map(([id, d]) => <option key={id} value={id}>{d.label}</option>)}
              </select>
            </label>
            <Field label="Table (schema.table)" value={values.table} onChange={set('table')} />
            {values.rule !== 'row_count' && <Field label="Column" value={values.column} onChange={set('column')} />}
            {values.rule === 'accepted_values' && <Field label="Accepted values" hint="Comma-separated; numbers stay unquoted" value={values.values} onChange={set('values')} />}
            {values.rule === 'range' && (
              <>
                <Field label="Minimum (blank = none)" type="number" value={values.min} onChange={set('min')} />
                <Field label="Maximum (blank = none)" type="number" value={values.max} onChange={set('max')} />
              </>
            )}
            {values.rule === 'freshness' && <Field label="Freshness SLA (hours)" type="number" min="0" value={values.maxAgeHours} onChange={set('maxAgeHours')} />}
            {values.rule === 'referential' && (
              <>
                <Field label="Parent table" value={values.refTable} onChange={set('refTable')} />
                <Field label="Parent key column" value={values.refColumn} onChange={set('refColumn')} />
              </>
            )}
            {values.rule === 'row_count' && <Field label="Expected minimum rows (exclusive)" type="number" min="0" value={values.minRows} onChange={set('minRows')} />}
          </div>
        </section>
        <OutputBlock title="Failing-rows SQL" text={sql.errors.length ? '' : sql.sql} filename="dq-check.sql" />
        <div className="grid gap-6 lg:grid-cols-2">
          <OutputBlock title="dbt export" text={dbt.errors?.length ? '' : dbt.yaml} filename="dbt-test.yml" />
          <OutputBlock title="SodaCL export" text={soda.errors?.length ? '' : soda.yaml} filename="checks.yml" />
        </div>
        <RelatedLinks links={[
          { to: '/how-to/how-to-data-quality-checks-in-snowflake', label: 'Data quality checks in Snowflake', why: 'the how-to behind these queries' },
          { to: '/tools/sodacl-checks-generator', label: 'SodaCL Checks Generator', why: 'a whole checks file for one table, with presets' },
          { to: '/tools/dbt-schema-generator', label: 'dbt Schema.yml Generator', why: 'scaffold the model these tests attach to' },
          { to: '/glossary/data-quality', label: 'Data quality (glossary)', why: 'dimensions and vocabulary' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
