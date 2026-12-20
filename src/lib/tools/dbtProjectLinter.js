// dbt schema.yml linter. Pure functions, no I/O.
// Practitioner rules a generic YAML validator cannot know: grain tests on
// *_id columns, descriptions, layer-prefix naming, source freshness,
// relationships wiring, tests vs data_tests consistency.
import { parseYamlSubset } from './dbtYamlSubset.js';

export const LAYER_PREFIXES = ['stg_', 'int_', 'fct_', 'dim_', 'mart_', 'rpt_', 'snap_', 'seed_', 'base_'];
const SNAKE = /^[a-z][a-z0-9_]*$/;

function testNames(tests) {
  if (!Array.isArray(tests)) return [];
  return tests.map((t) => (typeof t === 'string' ? t : Object.keys(t || {})[0])).filter(Boolean);
}
function testConfig(tests, name) {
  if (!Array.isArray(tests)) return null;
  const hit = tests.find((t) => t && typeof t === 'object' && name in t);
  return hit ? hit[name] : null;
}

export function lintDbtProject(text, opts = {}) {
  const requireDescriptions = opts.requireDescriptions !== false;
  const requireFreshness = opts.requireFreshness !== false;
  const { value, errors: parseErrors } = parseYamlSubset(text);
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { errors: parseErrors.length ? parseErrors : ['Top level must be a YAML map with models:/sources: keys.'], findings: [] };
  }
  const findings = [];
  const add = (severity, rule, path, message, fix) => findings.push({ severity, rule, path, message, fix });
  parseErrors.forEach((e) => add('error', 'yaml-parse', '(file)', e, 'Fix the YAML, then re-lint — rules below ran on what parsed.'));

  const models = Array.isArray(value.models) ? value.models : [];
  const sources = Array.isArray(value.sources) ? value.sources : [];
  const exposures = Array.isArray(value.exposures) ? value.exposures : [];
  if (!models.length && !sources.length && !exposures.length) {
    add('error', 'empty-file', '(file)', 'No models:, sources: or exposures: found — is this a dbt schema.yml?', 'Paste the contents of a models/**/*.yml file.');
  }
  if (value.version == null) add('warn', 'missing-version', '(file)', 'No version: 2 at the top — dbt assumes it, but explicit beats assumed.', 'Add "version: 2" as the first line.');

  let sawTestsKey = false; let sawDataTestsKey = false;
  const modelNames = new Set();
  let columnCount = 0; let testedColumns = 0;

  for (const model of models) {
    const name = model?.name || '(unnamed model)';
    const path = `models.${name}`;
    if (!model?.name) { add('error', 'model-no-name', path, 'Model entry without a name.', 'Add name: <model_name> matching the .sql file.'); continue; }
    if (modelNames.has(name)) add('error', 'duplicate-model', path, `Model "${name}" is declared twice — dbt will fail parsing.`, 'Remove or rename one declaration.');
    modelNames.add(name);
    if (!SNAKE.test(name)) add('error', 'model-naming', path, `Model name "${name}" is not snake_case.`, `Rename to "${name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase().replace(/[^a-z0-9]+/g, '_')}".`);
    else if (!LAYER_PREFIXES.some((p) => name.startsWith(p))) {
      add('warn', 'model-layer-prefix', path, `Model "${name}" has no layer prefix (${LAYER_PREFIXES.join(' ')}) — readers cannot tell its layer from the name.`, 'Prefix by layer, e.g. stg_ for staging, fct_/dim_ for marts.');
    }
    if (requireDescriptions && !String(model.description || '').trim()) {
      add('warn', 'model-no-description', path, `Model "${name}" has no description — it will be blank in dbt docs and lineage tools.`, 'Add one sentence: grain + what one row represents.');
    }
    const cols = Array.isArray(model.columns) ? model.columns : [];
    if (!cols.length) add('warn', 'model-no-columns', path, `Model "${name}" documents no columns.`, 'List at least the key columns with tests.');
    const colNames = new Set();
    let idCols = 0;
    for (const col of cols) {
      columnCount += 1;
      const cname = col?.name || '(unnamed column)';
      const cpath = `${path}.${cname}`;
      if (colNames.has(cname)) add('error', 'duplicate-column', cpath, `Column "${cname}" declared twice on ${name}.`, 'Merge the two entries.');
      colNames.add(cname);
      if (!SNAKE.test(cname)) add('warn', 'column-naming', cpath, `Column "${cname}" is not snake_case.`, 'Rename in the model SQL and here, together.');
      if (requireDescriptions && !String(col?.description || '').trim()) {
        add('info', 'column-no-description', cpath, `Column "${cname}" has no description.`, 'Describe meaning + units, not just the name repeated.');
      }
      if (Array.isArray(col?.tests)) sawTestsKey = true;
      if (Array.isArray(col?.data_tests)) sawDataTestsKey = true;
      const tests = [...testNames(col?.tests), ...testNames(col?.data_tests)];
      if (tests.length) testedColumns += 1;
      const isId = /_id$/.test(cname) || cname === 'id';
      if (isId) {
        idCols += 1;
        const missing = ['unique', 'not_null'].filter((t) => !tests.includes(t));
        // Only the first *_id is assumed grain; later ones are FKs (not_null + relationships).
        if (idCols === 1 && missing.length) {
          add('error', 'grain-tests', cpath, `Grain column "${cname}" is missing ${missing.join(' + ')} — duplicates/nulls here silently fan out every downstream join.`, `Add data_tests: [unique, not_null] to ${cname}.`);
        } else if (idCols > 1 && !tests.includes('relationships') && !tests.includes('not_null')) {
          add('warn', 'fk-tests', cpath, `Foreign-key-looking column "${cname}" has neither relationships nor not_null.`, 'Add a relationships test to the parent model, or not_null if orphans are impossible.');
        }
      }
      const rel = testConfig(col?.data_tests, 'relationships') || testConfig(col?.tests, 'relationships');
      if (rel && (!rel.to || !rel.field)) {
        add('error', 'relationships-wiring', cpath, 'relationships test is missing to: and/or field: — dbt cannot compile it.', "Use to: ref('parent_model') and field: parent_key.");
      }
      const av = testConfig(col?.data_tests, 'accepted_values') || testConfig(col?.tests, 'accepted_values');
      if (av && (!Array.isArray(av.values) || !av.values.length)) {
        add('error', 'accepted-values-empty', cpath, 'accepted_values test has no values list.', 'List every allowed value, or drop the test.');
      }
      if (/(^|_)is_|(^|_)has_/.test(cname) && tests.length === 0) {
        add('info', 'boolean-untested', cpath, `Boolean-looking column "${cname}" has no accepted_values [true, false] guard.`, 'Optional, but cheap insurance against 0/1 creep.');
      }
    }
    const modelTests = [...testNames(model.data_tests), ...testNames(model.tests)];
    if (cols.length && !modelTests.length && cols.every((c) => !testNames(c?.tests).length && !testNames(c?.data_tests).length)) {
      add('error', 'model-no-tests', path, `Model "${name}" has zero tests anywhere — a bad load ships silently.`, 'Start with unique + not_null on the grain column.');
    }
  }

  for (const source of sources) {
    const sname = source?.name || '(unnamed source)';
    const spath = `sources.${sname}`;
    if (requireDescriptions && !String(source?.description || '').trim()) {
      add('warn', 'source-no-description', spath, `Source "${sname}" has no description — who owns this feed?`, 'Name the producing system + owner team.');
    }
    const tables = Array.isArray(source?.tables) ? source.tables : [];
    if (!tables.length) add('warn', 'source-no-tables', spath, `Source "${sname}" declares no tables.`, 'List each table you ref via source().');
    for (const table of tables) {
      const tpath = `${spath}.${table?.name || '(unnamed table)'}`;
      const freshness = table?.freshness || source?.freshness;
      const loadedAt = table?.loaded_at_field || source?.loaded_at_field;
      if (requireFreshness && !freshness) {
        add('warn', 'source-no-freshness', tpath, `Source table "${table?.name}" has no freshness block — a stalled loader looks identical to a quiet day.`, 'Add loaded_at_field + freshness warn_after/error_after from the loader cadence.');
      } else if (freshness && !loadedAt) {
        add('error', 'freshness-no-loaded-at', tpath, 'freshness is set but loaded_at_field is missing — dbt source freshness cannot run.', 'Set loaded_at_field to the ingestion timestamp column.');
      }
      if (freshness && freshness.warn_after && freshness.error_after
        && Number(freshness.warn_after.count) >= Number(freshness.error_after.count)
        && freshness.warn_after.period === freshness.error_after.period) {
        add('error', 'freshness-thresholds', tpath, 'warn_after is not earlier than error_after — the warning can never fire first.', 'Make warn_after strictly smaller than error_after.');
      }
    }
  }

  for (const exp of exposures) {
    const ename = exp?.name || '(unnamed exposure)';
    const epath = `exposures.${ename}`;
    if (!exp?.owner?.name && !exp?.owner?.email) add('error', 'exposure-no-owner', epath, `Exposure "${ename}" has no owner — nobody gets paged when it breaks.`, 'Add owner: {name: ..., email: ...}.');
    if (!Array.isArray(exp?.depends_on) || !exp.depends_on.length) add('error', 'exposure-no-depends-on', epath, `Exposure "${ename}" has no depends_on — it floats outside the DAG.`, "Add depends_on: [ref('model_name')].");
    if (!exp?.type) add('warn', 'exposure-no-type', epath, `Exposure "${ename}" has no type (dashboard/application/analysis/ml/notebook).`, 'Set type: so docs render it correctly.');
  }

  if (sawTestsKey && sawDataTestsKey) {
    add('warn', 'tests-key-mixed', '(file)', 'Both tests: (pre-1.8) and data_tests: (1.8+) appear — pick one so reviewers stop guessing.', 'Standardise on data_tests: if you are on dbt >= 1.8.');
  }

  const counts = { error: 0, warn: 0, info: 0 };
  findings.forEach((f) => { counts[f.severity] += 1; });
  const score = Math.max(0, 100 - counts.error * 12 - counts.warn * 4 - counts.info * 1);
  const order = { error: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity] || a.path.localeCompare(b.path));
  return {
    errors: [], findings, counts, score,
    stats: { models: models.length, sources: sources.length, exposures: exposures.length, columns: columnCount, testedColumns },
    verdict: counts.error
      ? `${counts.error} error(s) to fix before this file is trustworthy.`
      : counts.warn ? 'No errors. Warnings are the difference between parsed and production-grade.'
        : 'Clean — grain tests, descriptions and freshness all present.',
  };
}

export const SAMPLE_SCHEMA_YML = `version: 2

models:
  - name: fct_orders
    description: One row per order line, from the Shopify loader.
    columns:
      - name: order_id
        description: Order identifier from Shopify.
        data_tests: [unique, not_null]
      - name: customer_id
        description: Buyer, joins to dim_customers.
        data_tests:
          - not_null
          - relationships:
              to: ref('dim_customers')
              field: customer_id
      - name: status
        data_tests:
          - accepted_values:
              values: [placed, shipped, cancelled]
      - name: amount
        description: Line total in INR, tax included.

  - name: OrdersDaily
    columns:
      - name: order_date
      - name: total_amount

sources:
  - name: shopify_raw
    description: Raw Shopify extract, owned by ingestion.
    tables:
      - name: orders
        loaded_at_field: _loaded_at
        freshness:
          warn_after: {count: 12, period: hour}
          error_after: {count: 24, period: hour}
      - name: refunds
`;
