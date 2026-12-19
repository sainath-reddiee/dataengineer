// F1: SodaCL checks generator — form to checks YAML + configuration skeleton.
import { useMemo, useState } from 'react';
import { FileCode2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { generateSodaChecks, generateSodaConfig, SODA_PRESETS } from '@/lib/tools/sodacl';
import { Field, PresetBar, ErrorBox, OutputBlock, RelatedLinks, cardClass, inputClass, labelClass } from './costDqShared';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'What is SodaCL and where do these checks run?', a: 'SodaCL is the YAML check language of Soda Core, the open-source data quality scanner. You point soda scan at a data source in configuration.yml and a checks file like the one generated here; it runs the checks as SQL against your warehouse and reports pass, warn or fail per check. The same checks file works in CI, in Airflow after a load, or on a schedule.' },
  { q: 'Which checks should every table have?', a: 'Four cover most silent failures: row_count above a floor (the load produced something), freshness on the load or event timestamp (the load is recent), missing_count = 0 on key columns (the grain is intact), and duplicate_count = 0 on the primary key (the grain is unique). Add a schema check on tables other teams depend on, so a renamed or retyped column fails loudly instead of breaking a dashboard.' },
  { q: 'How do I pick a freshness threshold?', a: 'From the pipeline\u2019s cadence plus observed lag, not from a round number. An hourly load that lands 20 minutes late on a bad day needs a threshold comfortably above 1 hour 20 minutes or it will page you for normal behaviour — and a check that cries wolf gets muted, which is worse than no check. Start loose, tighten as you learn the lag distribution.' },
  { q: 'What does the schema check actually verify?', a: 'Two things: that required columns still exist (warn level here, so a deliberate removal can be reviewed rather than paging), and that their types still match what downstream code expects (fail level, because a silent type change corrupts joins and aggregates). Type names are warehouse-specific — use the types your warehouse reports, for example varchar on Snowflake and string on BigQuery.' },
  { q: 'SodaCL or dbt tests — which should I use?', a: 'They overlap on not-null, unique and accepted-values checks. dbt tests live with the model and run inside dbt build; Soda scans any table, including ones dbt does not own, and adds freshness, schema and row-count-change checks with scan history. Many teams use dbt tests for model contracts and Soda for source and production monitoring. The Data Quality Rule to SQL generator on this site exports the same rule to both.' },
  { q: 'Are my table and column names uploaded anywhere?', a: 'No. Generation runs entirely in your browser; nothing you type leaves the page. The configuration skeleton uses environment-variable placeholders for credentials — keep real passwords out of git.' },
];

export default function SodaclChecksGeneratorPage() {
  const [values, setValues] = useState({ ...SODA_PRESETS.orders });
  useToolExample('sodacl-checks-generator', { values: (patch) => setValues((prev) => ({ ...prev, ...patch })) });
  const [dataSource, setDataSource] = useState({ name: 'my_warehouse', type: 'snowflake', schema: 'analytics' });
  const set = (k) => (e) => setValues((s) => ({ ...s, [k]: e.target.value }));

  const result = useMemo(() => generateSodaChecks(values), [values]);
  const config = useMemo(
    () => generateSodaConfig({ dataSourceName: dataSource.name, type: dataSource.type, schema: dataSource.schema }),
    [dataSource],
  );

  return (
    <ToolPageShell
      slug="sodacl-checks-generator"
      name="SodaCL Checks Generator — Freshness, Schema & Row-Count YAML"
      seoTitle="SodaCL Checks Generator — Soda Core YAML for Freshness, Schema, Duplicates"
      seoDescription="Generate SodaCL checks YAML from a form: row count, freshness, missing and duplicate counts, accepted values and schema checks, plus a configuration.yml skeleton. Presets for fact, staging and dimension tables."
      keywords="sodacl checks example, soda core yaml, soda freshness check, soda schema check, data quality checks yaml"
      icon={FileCode2}
      intro="Describe a table and the guardrails it needs; get a ready-to-run SodaCL checks file plus a configuration.yml skeleton. Presets cover the three shapes that matter most: a fact table, a raw staging table, and a dimension."
      guide={[
        {
          h: 'Why these five check types',
          p: [
            'Most production data incidents are not exotic. A load silently produces zero rows, lands six hours late, duplicates the grain after a retry, or a source renames a column and every downstream model keeps running on stale shape. Row count, freshness, missing count, duplicate count and schema checks map one-to-one onto those failure modes, which is why they are the presets here rather than the full SodaCL metric catalogue.',
            'The discipline is in the thresholds. A row-count floor should sit below the smallest legitimate load, not at yesterday\u2019s count. Freshness should reflect cadence plus observed lag. Accepted values should list what the business actually emits, including the ugly legacy statuses, or the check fails on correct data and teaches the team to ignore it.',
          ],
        },
        {
          h: 'Running the scan',
          p: [
            'Save the checks as checks.yml and the skeleton as configuration.yml, replace the environment-variable placeholders, install soda-core with your warehouse package, and run soda scan. In production, run it immediately after the load it guards — in the same Airflow DAG or CI job — so a failure stops promotion instead of being discovered by a dashboard reader. Keep warn-level checks for things a human should review and fail-level for things that must block.',
          ],
        },
        {
          h: 'What this generator does not do',
          p: ['It emits documented SodaCL metric syntax for the checks above; it does not invent thresholds from your data, because it never sees your data. Anomaly detection, distribution checks and custom failed-rows queries are worth adding once the basics are green — start from the generated file and extend it.'],
        },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <PresetBar
          presets={Object.entries(SODA_PRESETS).map(([id, p]) => ({ id, label: p.label, values: p }))}
          onPick={(p) => setValues({ ...p.values })}
        />
        <ErrorBox errors={result.errors} />
        <section className={`${cardClass} space-y-4`} aria-label="Check inputs">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Dataset (schema.table)" value={values.dataset} onChange={set('dataset')} />
            <Field label="Minimum row count (blank = skip)" type="number" min="0" value={values.rowCountMin} onChange={set('rowCountMin')} />
            <Field label="Freshness column" hint="Load or event timestamp; blank = skip" value={values.freshnessColumn} onChange={set('freshnessColumn')} />
            <Field label="Freshness limit" hint="SodaCL duration: 30m, 6h, 1d" value={values.freshnessMax} onChange={set('freshnessMax')} />
            <Field label="Not-null columns" hint="Comma-separated" value={values.notNullColumns} onChange={set('notNullColumns')} />
            <Field label="Unique columns" hint="Comma-separated; grain/key columns" value={values.uniqueColumns} onChange={set('uniqueColumns')} />
          </div>
          <label className={labelClass}>
            Accepted values (one per line: column: value, value)
            <textarea rows={2} value={values.acceptedValues} onChange={set('acceptedValues')} className={`${inputClass} font-mono`} />
          </label>
          <label className={labelClass}>
            Schema contract (one per line: column: type)
            <textarea rows={5} value={values.schemaColumns} onChange={set('schemaColumns')} className={`${inputClass} font-mono`} />
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={Boolean(values.warnRowCountDrop)} onChange={(e) => setValues((s) => ({ ...s, warnRowCountDrop: e.target.checked }))} />
            Warn when row count drops more than 50% versus the previous scan (needs scan history)
          </label>
          <div className="grid gap-3 border-t border-paper-500 pt-4 sm:grid-cols-3">
            <Field label="Data source name" value={dataSource.name} onChange={(e) => setDataSource((s) => ({ ...s, name: e.target.value }))} />
            <label className={labelClass}>
              Warehouse type
              <select value={dataSource.type} onChange={(e) => setDataSource((s) => ({ ...s, type: e.target.value }))} className={inputClass}>
                {['snowflake', 'bigquery', 'postgres', 'redshift', 'duckdb', 'spark'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <Field label="Default schema (optional)" value={dataSource.schema} onChange={(e) => setDataSource((s) => ({ ...s, schema: e.target.value }))} />
          </div>
        </section>
        <OutputBlock title="checks.yml" text={result.errors.length ? '' : result.checksYaml} filename="checks.yml" />
        <OutputBlock title="configuration.yml (skeleton)" text={config} filename="configuration.yml" />
        <RelatedLinks links={[
          { to: '/articles/sodacl-data-quality-checks-snowflake-dbt', label: 'SodaCL data quality checks with Snowflake and dbt', why: 'the full practitioner walkthrough' },
          { to: '/glossary/soda-core', label: 'Soda Core (glossary)', why: 'where SodaCL sits in the Soda stack' },
          { to: '/compare/great-expectations-vs-soda', label: 'Great Expectations vs Soda', why: 'choosing a data quality framework' },
          { to: '/tools/data-quality-rule-sql-generator', label: 'Data Quality Rule to SQL Generator', why: 'the same rules as failing-rows SQL, dbt tests or SodaCL' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
