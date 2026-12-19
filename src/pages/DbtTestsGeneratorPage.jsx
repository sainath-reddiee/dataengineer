// src/pages/DbtTestsGeneratorPage.jsx
// Generate dbt generic tests (schema.yml) + singular SQL tests, with
// severity and store_failures wiring. 100% client-side.
import { useMemo, useState } from 'react';
import { FileCode2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import {
  PANEL, MONO_INPUT, TextField, SelectField, CheckField,
  PresetButtons, Messages, OutputPanel, RelatedLinks,
} from '@/components/tools/DbtAirflowToolBits';
import { generateDbtTests, SINGULAR_TEMPLATES } from '@/lib/tools/dbtAirflowTools';
import useToolExample from '@/hooks/useToolExample';

const ORDERS_SPEC = [
  '# one column per line: name: test, test',
  'order_id: unique, not_null',
  'status: accepted_values(placed|shipped|cancelled|refunded)',
  'customer_id: relationships(dim_customers.customer_id), not_null',
  'amount: not_null, accepted_range(0|100000)',
  'model: unique_combination_of_columns(order_id|line_no)',
].join('\n');

const PRESETS = [
  {
    label: 'Orders fact',
    values: {
      modelName: 'fct_orders', columnSpec: ORDERS_SPEC, dataTestsKey: 'data_tests',
      singularIds: ['duplicate-grain', 'negative-amount', 'future-timestamp'],
      singularParams: { keyColumns: 'order_id', amountColumn: 'amount', timestampColumn: 'ordered_at', dateColumn: 'order_date', fkColumn: 'customer_id', fkModel: 'dim_customers', fkField: 'customer_id' },
      singularSeverity: 'error', singularStoreFailures: false,
    },
  },
  {
    label: 'Dimension with warn-only checks',
    values: {
      modelName: 'dim_customers',
      columnSpec: ['customer_id: unique, not_null', 'email: not_null(severity=warn, store_failures=true)', 'plan: accepted_values(free|pro|enterprise)'].join('\n'),
      dataTestsKey: 'data_tests', singularIds: ['orphan-fk'],
      singularParams: { keyColumns: 'customer_id', amountColumn: 'amount', timestampColumn: 'created_at', dateColumn: 'created_date', fkColumn: 'account_id', fkModel: 'dim_accounts', fkField: 'account_id' },
      singularSeverity: 'warn', singularStoreFailures: true,
    },
  },
  {
    label: 'Minimal grain tests',
    values: {
      modelName: 'stg_events', columnSpec: 'event_id: unique, not_null\nevent_at: not_null',
      dataTestsKey: 'tests', singularIds: [],
      singularParams: { keyColumns: 'event_id', amountColumn: 'amount', timestampColumn: 'event_at', dateColumn: 'event_date', fkColumn: 'user_id', fkModel: 'dim_users', fkField: 'user_id' },
      singularSeverity: 'error', singularStoreFailures: false,
    },
  },
];

const FAQ = [
  {
    q: 'What is the difference between generic and singular dbt tests?',
    a: 'Generic tests are parameterised checks declared in schema.yml (unique, not_null, accepted_values, relationships) that dbt compiles into SQL for you. Singular tests are hand-written SQL files in tests/ that fail when the query returns any rows. Reach for generic tests first because they are declarative and reusable; write a singular test when the rule spans columns or tables in a way no generic test expresses, like "no order total is negative" or "yesterday\u2019s volume did not collapse".',
  },
  {
    q: 'data_tests or tests in schema.yml?',
    a: 'dbt 1.8 renamed the schema.yml key from tests to data_tests to distinguish data tests from unit tests; both spellings work in 1.8+, and older versions only understand tests. This generator defaults to data_tests and can emit the legacy key for older projects. The test definitions themselves are identical either way.',
  },
  {
    q: 'When should severity be warn instead of error?',
    a: 'Error (the default) fails dbt build and blocks downstream models, which is right for grain and referential integrity: bad data should stop the line. Warn reports the failure without blocking, which suits checks you are still calibrating, known-dirty upstream fields, or thresholds that page a human rather than halt a pipeline. A warn test nobody reads is decoration; route warn results somewhere visible or promote the test to error.',
  },
  {
    q: 'What does store_failures do?',
    a: 'With store_failures: true, dbt writes the failing rows to a table in your warehouse (in a schema derived from your target, commonly dbt_test__audit) instead of only reporting a count. That turns "relationships test failed with 412 rows" into a queryable list of the actual orphan keys. It costs storage and can retain sensitive values, so enable it where debugging value is high and retention is acceptable.',
  },
  {
    q: 'Which tests does every model need at minimum?',
    a: 'Pin the grain: unique (or unique_combination_of_columns) plus not_null on the primary key, so duplicate or keyless rows cannot pass silently. Add relationships on foreign keys that must resolve, accepted_values on status-like enums so new upstream values surface immediately, and range checks on amounts that should never be negative. Beyond that, test the assumptions your downstream models actually make, not every column equally.',
  },
  {
    q: 'Do accepted_range and unique_combination_of_columns need a package?',
    a: 'Yes, both come from dbt_utils, so dbt_utils must be in packages.yml and installed with dbt deps. The four built-in generic tests (unique, not_null, accepted_values, relationships) need no package. The generator flags dbt_utils usage in its warnings so the dependency is a deliberate choice, not a surprise at compile time.',
  },
];

export default function DbtTestsGeneratorPage() {
  const [form, setForm] = useState(PRESETS[0].values);
  useToolExample('dbt-tests-generator', { form: (patch) => setForm((prev) => ({ ...prev, ...patch })) });
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const setParam = (key) => (value) =>
    setForm((f) => ({ ...f, singularParams: { ...f.singularParams, [key]: value } }));
  const toggleSingular = (id) => (checked) =>
    setForm((f) => ({
      ...f,
      singularIds: checked ? [...f.singularIds, id] : f.singularIds.filter((x) => x !== id),
    }));
  const result = useMemo(() => generateDbtTests(form), [form]);

  return (
    <ToolPageShell
      slug="dbt-tests-generator"
      name="dbt Tests Generator"
      seoTitle="dbt Tests Generator - schema.yml generic tests + singular SQL tests"
      seoDescription="Free dbt tests generator. Declare columns and rules, get schema.yml generic tests (unique, not_null, accepted_values, relationships) with severity and store_failures, plus singular SQL tests. 100% client-side."
      keywords="dbt tests example, dbt unique not_null relationships accepted_values, dbt singular test example, dbt data_tests schema.yml, dbt store_failures severity warn"
      icon={FileCode2}
      intro="Write the test contract for a model in one pass: generic tests in schema.yml for grain, enums, ranges and foreign keys, plus singular SQL tests for the rules generic tests cannot express, with severity and store_failures wired the way production projects actually use them."
      guide={[
        {
          h: 'Tests are the contract your downstream models rely on',
          p: [
            'A dbt model without tests is a promise nobody checks. The tests that earn their keep are the ones encoding assumptions other models silently make: this key is unique, so joins will not fan out; this status only takes four values, so the CASE statement is exhaustive; this foreign key resolves, so the inner join does not drop revenue. Declaring those assumptions as generic tests turns a tribal-knowledge review comment into a build failure the day upstream breaks them.',
            'This generator takes a compact column spec, one column per line, and emits the schema.yml block with correct nesting for test arguments and config. accepted_values quotes string values and leaves numbers bare, relationships points at ref() and field, and severity or store_failures can be set per test, because a warn-only email check and a build-blocking grain check should not share one global setting.',
          ],
        },
        {
          h: 'Singular tests for the rules between columns',
          p: [
            'Generic tests see one column at a time. Real data quality rules often span columns or time: amounts are never negative, timestamps are never in the future, yesterday\u2019s load was not half the usual volume, every order\u2019s customer exists after filtering to completed orders. Those are singular tests: a SQL file in tests/ that returns the offending rows and fails if it returns any. The templates here cover the five rules that recur across projects, parameterised to your model and columns, with the same severity and store_failures options as the generic tests.',
            'Keep singular tests few and sharp. Each one is SQL someone must maintain, so a singular test should encode a business rule with a named owner, not re-implement a generic test in longer form.',
          ],
        },
        {
          h: 'Making failures actionable',
          p: ['A failing test that only reports a count sends the on-call engineer back to ad-hoc SQL. Two settings fix that:'],
          list: [
            'store_failures: true keeps the failing rows in the warehouse for inspection.',
            'severity: warn for checks still being calibrated, error for grain and integrity.',
            'Run tests in the same dbt build as the models so failures block downstream work.',
            'Name singular test files assert_<model>_<rule>.sql so failures read as sentences.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className={PANEL}>
        <PresetButtons presets={PRESETS} onPick={setForm} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Model name" value={form.modelName} onChange={set('modelName')} mono />
          <SelectField
            label="schema.yml key"
            value={form.dataTestsKey}
            onChange={set('dataTestsKey')}
            options={[['data_tests', 'data_tests (dbt 1.8+)'], ['tests', 'tests (older dbt)']]}
          />
        </div>
        <label className="block">
          <span className="text-sm font-medium text-ink">Column tests, one column per line</span>
          <textarea
            value={form.columnSpec}
            onChange={(e) => set('columnSpec')(e.target.value)}
            rows={7}
            spellCheck={false}
            className={MONO_INPUT}
            placeholder={'order_id: unique, not_null\nstatus: accepted_values(placed|shipped)'}
          />
          <span className="mt-1 block text-xs leading-relaxed text-ink-muted">
            Syntax: unique, not_null, accepted_values(a|b|c), relationships(dim_model.field),
            accepted_range(min|max). Add (severity=warn, store_failures=true) to any test.
            Model-level: model: unique_combination_of_columns(a|b).
          </span>
        </label>
        <div>
          <p className="mb-2 text-sm font-medium text-ink">Singular SQL tests</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {SINGULAR_TEMPLATES.map((t) => (
              <CheckField
                key={t.id}
                label={t.label}
                checked={form.singularIds.includes(t.id)}
                onChange={toggleSingular(t.id)}
              />
            ))}
          </div>
        </div>
        {form.singularIds.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Grain key column(s)" value={form.singularParams.keyColumns} onChange={setParam('keyColumns')} mono />
            <TextField label="Amount column" value={form.singularParams.amountColumn} onChange={setParam('amountColumn')} mono />
            <TextField label="Timestamp column" value={form.singularParams.timestampColumn} onChange={setParam('timestampColumn')} mono />
            <TextField label="Date column (volume)" value={form.singularParams.dateColumn} onChange={setParam('dateColumn')} mono />
            <TextField label="FK column" value={form.singularParams.fkColumn} onChange={setParam('fkColumn')} mono />
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Parent model" value={form.singularParams.fkModel} onChange={setParam('fkModel')} mono />
              <TextField label="Parent field" value={form.singularParams.fkField} onChange={setParam('fkField')} mono />
            </div>
            <SelectField
              label="Singular severity"
              value={form.singularSeverity}
              onChange={set('singularSeverity')}
              options={[['error', 'error - fail the build'], ['warn', 'warn - report only']]}
            />
            <CheckField
              label="Store singular failures"
              hint="Keep failing rows in the warehouse."
              checked={form.singularStoreFailures}
              onChange={set('singularStoreFailures')}
            />
          </div>
        )}
        <Messages errors={result.errors} warnings={result.warnings} />
      </div>

      <OutputPanel title="schema.yml" filename="models/schema.yml" code={result.schemaYml} />
      {result.singular.map((s) => (
        <OutputPanel key={s.file} title={s.file} filename={s.file} code={s.sql} />
      ))}

      <RelatedLinks
        links={[
          { to: '/tools/dbt-schema-generator', label: 'dbt Schema.yml Generator', blurb: 'Generate the full schema.yml, staging model and sources.yml from a CREATE TABLE.' },
          { to: '/how-to/how-to-data-quality-checks-in-dbt', label: 'How to do data quality checks in dbt', blurb: 'Generic, singular and package tests in a real project layout.' },
          { to: '/glossary/data-quality', label: 'Glossary: Data Quality', blurb: 'Accuracy, completeness, freshness and the other dimensions tests defend.' },
          { to: '/compare/dbt-tests-vs-soda', label: 'dbt Tests vs Soda', blurb: 'Where dbt tests stop and a dedicated DQ tool like SodaCL takes over.' },
          { to: '/tools/dbt-incremental-model-generator', label: 'dbt Incremental Model Generator', blurb: 'Generate the model, then pin its grain with the tests from this page.' },
          { to: '/cheatsheets/dbt-commands', label: 'dbt Commands Cheat Sheet', blurb: 'dbt test, dbt build and selection syntax for running these checks.' },
        ]}
      />
    </ToolPageShell>
  );
}
