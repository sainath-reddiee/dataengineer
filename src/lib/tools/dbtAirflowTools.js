// src/lib/tools/dbtAirflowTools.js
// Pure client-side logic for the dbt + Airflow tool batch (Batch T1, C1-C3, D1-D2).
// No React, no DOM, no network: every function takes plain inputs and returns
// { output / outputs, errors, warnings } so the same code is unit-testable in
// Node (see dbtAirflowTools.test.mjs in the staging folder) and reusable from
// the page components. Nothing here executes user code or SQL.

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function isIdentifier(value) {
  return IDENT_RE.test(String(value || '').trim());
}

export function parseColumnList(value) {
  return String(value || '')
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);
}

function validateColumns(columns, label, errors) {
  const seen = new Set();
  for (const col of columns) {
    if (!isIdentifier(col)) errors.push(`${label}: "${col}" is not a valid column name (letters, digits and underscores, not starting with a digit).`);
    if (seen.has(col.toLowerCase())) errors.push(`${label}: "${col}" is listed twice.`);
    seen.add(col.toLowerCase());
  }
}

// A dbt relation reference: ref('model'), source('raw', 'table') or a raw
// dotted table name. Returns the Jinja/SQL fragment plus a short label.
export function relationFragment(kind, a, b) {
  const left = String(a || '').trim();
  const right = String(b || '').trim();
  if (kind === 'source') {
    return { fragment: `{{ source('${left}', '${right}') }}`, label: `${left}.${right}`, yaml: `source('${left}', '${right}')` };
  }
  if (kind === 'raw') {
    return { fragment: left, label: left, yaml: left };
  }
  return { fragment: `{{ ref('${left}') }}`, label: left, yaml: `ref('${left}')` };
}

function validateRelation(kind, a, b, errors) {
  const left = String(a || '').trim();
  const right = String(b || '').trim();
  if (kind === 'source') {
    if (!isIdentifier(left)) errors.push('Source name must be a valid identifier, for example raw.');
    if (!isIdentifier(right)) errors.push('Source table must be a valid identifier, for example orders.');
  } else if (kind === 'raw') {
    if (!/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*){0,2}$/.test(left)) {
      errors.push('Raw table must be a dotted name like database.schema.table (1 to 3 parts).');
    }
  } else if (!isIdentifier(left)) {
    errors.push('Upstream model name must be a valid dbt model name, for example stg_orders.');
  }
}

// ---------------------------------------------------------------------------
// C1. dbt Incremental Model Generator
// ---------------------------------------------------------------------------

export const INCREMENTAL_STRATEGIES = ['merge', 'delete+insert', 'append'];

export function generateDbtIncremental(input = {}) {
  const {
    modelName = 'fct_orders',
    relationKind = 'ref',
    relationA = 'stg_orders',
    relationB = '',
    strategy = 'merge',
    uniqueKey = 'order_id',
    watermarkColumn = 'updated_at',
    lookbackValue = 3,
    lookbackUnit = 'day',
    onSchemaChange = 'append_new_columns',
    partitionBy = '',
    clusterBy = '',
    mergeUpdateColumns = '',
    dedupeLatest = true,
  } = input;

  const errors = [];
  const warnings = [];

  if (!isIdentifier(modelName)) errors.push('Model name must be a valid dbt model name (snake_case, for example fct_orders).');
  validateRelation(relationKind, relationA, relationB, errors);
  if (!INCREMENTAL_STRATEGIES.includes(strategy)) errors.push(`Strategy must be one of: ${INCREMENTAL_STRATEGIES.join(', ')}.`);
  if (!['ignore', 'append_new_columns', 'sync_all_columns', 'fail'].includes(onSchemaChange)) {
    errors.push('on_schema_change must be ignore, append_new_columns, sync_all_columns or fail.');
  }
  if (!['minute', 'hour', 'day'].includes(lookbackUnit)) errors.push('Lookback unit must be minute, hour or day.');

  const keys = parseColumnList(uniqueKey);
  validateColumns(keys, 'unique_key', errors);
  if ((strategy === 'merge' || strategy === 'delete+insert') && keys.length === 0) {
    errors.push(`The ${strategy} strategy needs a unique_key: without one dbt cannot match incoming rows to existing rows (merge silently degrades to append on some adapters).`);
  }
  if (strategy === 'append' && keys.length > 0) {
    warnings.push('unique_key is ignored by the append strategy, so it is left out of the config. Append never updates or deletes existing rows: re-running the same batch duplicates it.');
  }

  const watermark = String(watermarkColumn || '').trim();
  if (!isIdentifier(watermark)) errors.push('Watermark column must be a valid column name, for example updated_at. It should be the column that changes whenever a row changes.');

  const lookback = Number(lookbackValue);
  if (!Number.isFinite(lookback) || lookback < 0 || !Number.isInteger(lookback)) {
    errors.push('Lookback must be a whole number of minutes, hours or days (0 or more).');
  } else if (lookback === 0) {
    warnings.push('Lookback is 0, so the filter is watermark >= max(watermark) in the target. Rows that arrive late with an older watermark are never picked up. A small lookback (for example 3 days) plus merge/delete+insert is the usual late-arriving-data guard.');
  }

  const updateCols = parseColumnList(mergeUpdateColumns);
  validateColumns(updateCols, 'merge_update_columns', errors);
  if (updateCols.length && strategy !== 'merge') {
    warnings.push('merge_update_columns only applies to the merge strategy, so it is left out.');
  }
  if (updateCols.some((c) => keys.includes(c))) {
    warnings.push('merge_update_columns includes a unique_key column. Updating the key itself is almost never what you want; dbt will still generate it if you insist.');
  }

  const partition = String(partitionBy || '').trim();
  if (partition && !isIdentifier(partition)) errors.push('partition_by must be a single column name (BigQuery style). Leave it empty on Snowflake/Postgres unless your adapter uses it.');
  const clusterCols = parseColumnList(clusterBy);
  validateColumns(clusterCols, 'cluster_by', errors);

  if (errors.length) return { output: '', errors, warnings };

  const rel = relationFragment(relationKind, relationA, relationB);
  const configLines = [
    "    materialized='incremental'",
    `    incremental_strategy='${strategy}'`,
  ];
  if (strategy !== 'append') {
    configLines.push(keys.length === 1 ? `    unique_key='${keys[0]}'` : `    unique_key=[${keys.map((k) => `'${k}'`).join(', ')}]`);
  }
  configLines.push(`    on_schema_change='${onSchemaChange}'`);
  if (partition) configLines.push(`    partition_by={'field': '${partition}', 'data_type': 'timestamp'}`);
  if (clusterCols.length) configLines.push(`    cluster_by=[${clusterCols.map((c) => `'${c}'`).join(', ')}]`);
  if (strategy === 'merge' && updateCols.length) {
    configLines.push(`    merge_update_columns=[${updateCols.map((c) => `'${c}'`).join(', ')}]`);
  }

  const watermarkFilter = lookback > 0
    ? `where ${watermark} >= (\n            select {{ dbt.dateadd('${lookbackUnit}', -${lookback}, 'max(${watermark})') }}\n            from {{ this }}\n        )`
    : `where ${watermark} >= (select max(${watermark}) from {{ this }})`;

  const dedupeBlock = dedupeLatest && strategy !== 'append'
    ? `,

deduped as (

    -- ${strategy} fails (or double-counts) when one batch contains the same
    -- unique_key twice, so keep only the newest row per key first.
    select *
    from filtered
    qualify row_number() over (
        partition by ${keys.join(', ')}
        order by ${watermark} desc
    ) = 1

)`
    : '';
  const finalSelect = dedupeBlock ? 'select * from deduped' : 'select * from filtered';
  if (dedupeLatest && strategy === 'append') {
    warnings.push('Dedupe-latest needs a unique_key to partition by, so it is skipped for append. Dedupe upstream or switch strategy if the source can repeat rows.');
  }

  const output = `-- models/${modelName}.sql
-- Incremental ${strategy} model. First run (or --full-refresh) builds the
-- whole table; later runs only process rows at or after the watermark
-- already in the target${lookback > 0 ? `, minus a ${lookback}-${lookbackUnit} lookback so late-arriving` : ''}${lookback > 0 ? '\n-- updates are re-merged instead of being missed forever.' : '.'}
{{ config(
${configLines.join(',\n')}
) }}

with source as (

    select * from ${rel.fragment}

),

filtered as (

    select *
    from source
    {% if is_incremental() %}
        -- is_incremental() is true only when the target table exists and
        -- this is not a --full-refresh run, so {{ this }} is safe to read.
        ${watermarkFilter}
    {% endif %}

)${dedupeBlock}

${finalSelect}
`;
  return { output, errors, warnings };
}

// ---------------------------------------------------------------------------
// C2. dbt Snapshot (SCD Type 2) Generator
// ---------------------------------------------------------------------------

export function generateDbtSnapshot(input = {}) {
  const {
    snapshotName = 'customers_snapshot',
    relationKind = 'source',
    relationA = 'raw',
    relationB = 'customers',
    uniqueKey = 'customer_id',
    strategy = 'timestamp',
    updatedAt = 'updated_at',
    checkCols = 'status, plan, email',
    targetSchema = 'snapshots',
    targetDatabase = '',
    invalidateHardDeletes = true,
    format = 'yaml',
  } = input;

  const errors = [];
  const warnings = [];

  if (!isIdentifier(snapshotName)) errors.push('Snapshot name must be a valid identifier, for example customers_snapshot.');
  validateRelation(relationKind, relationA, relationB, errors);
  if (!['timestamp', 'check'].includes(strategy)) errors.push('Strategy must be timestamp or check.');
  if (!['yaml', 'sql'].includes(format)) errors.push('Format must be yaml (dbt 1.9+) or sql (legacy snapshot block).');
  if (!isIdentifier(targetSchema)) errors.push('Target schema must be a valid schema name, for example snapshots.');
  if (targetDatabase && !isIdentifier(targetDatabase)) errors.push('Target database must be a valid identifier or empty.');

  const keys = parseColumnList(uniqueKey);
  validateColumns(keys, 'unique_key', errors);
  if (keys.length === 0) errors.push('unique_key is required: it is the business key whose history the snapshot tracks (one row per key per version).');

  const updated = String(updatedAt || '').trim();
  const checksRaw = String(checkCols || '').trim();
  const checkAll = checksRaw.toLowerCase() === 'all';
  const checks = checkAll ? [] : parseColumnList(checksRaw);
  if (strategy === 'timestamp') {
    if (!isIdentifier(updated)) errors.push('The timestamp strategy needs an updated_at column: dbt closes the previous version when this value moves forward.');
    if (checksRaw) warnings.push('check_cols is only used by the check strategy, so it is left out.');
  } else {
    if (!checkAll && checks.length === 0) errors.push('The check strategy needs check_cols (the columns whose change creates a new version), or "all".');
    validateColumns(checks, 'check_cols', errors);
    if (checkAll) warnings.push('check_cols="all" versions a row when ANY column changes, including noisy ones like last_login_at or load timestamps. Name the columns that matter unless you really want every change kept.');
    if (updated) warnings.push('updated_at is not used by the check strategy. dbt stamps dbt_valid_from with the snapshot run time instead, so history is only as precise as your snapshot schedule.');
  }
  if (checks.some((c) => keys.includes(c))) {
    warnings.push('check_cols includes the unique_key. The key identifies the row, so it should not also be a tracked attribute.');
  }
  if (!invalidateHardDeletes) {
    warnings.push('invalidate_hard_deletes is off: rows deleted from the source stay "current" (dbt_valid_to is null) in the snapshot forever. Turn it on if the source hard-deletes and downstream queries filter on dbt_valid_to is null.');
  }

  if (errors.length) return { output: '', errors, warnings };

  const rel = relationFragment(relationKind, relationA, relationB);
  const keyYaml = keys.length === 1 ? keys[0] : `[${keys.join(', ')}]`;
  const keySql = keys.length === 1 ? `'${keys[0]}'` : `[${keys.map((k) => `'${k}'`).join(', ')}]`;

  if (format === 'yaml') {
    const lines = [
      '# snapshots/' + snapshotName + '.yml  (YAML snapshot definition, dbt 1.9+)',
      '# Run with: dbt snapshot --select ' + snapshotName,
      'snapshots:',
      `  - name: ${snapshotName}`,
      `    relation: ${rel.yaml}`,
      '    config:',
      `      strategy: ${strategy}`,
      `      unique_key: ${keyYaml}`,
    ];
    if (strategy === 'timestamp') lines.push(`      updated_at: ${updated}`);
    else lines.push(checkAll ? '      check_cols: all' : `      check_cols: [${checks.join(', ')}]`);
    if (targetDatabase) lines.push(`      target_database: ${targetDatabase}`);
    lines.push(`      target_schema: ${targetSchema}`);
    lines.push(`      invalidate_hard_deletes: ${invalidateHardDeletes ? 'true' : 'false'}`);
    lines.push(
      '',
      '# dbt adds dbt_scd_id, dbt_updated_at, dbt_valid_from and dbt_valid_to.',
      '# Current row per key:  where dbt_valid_to is null',
      '# As-of a date:         where dbt_valid_from <= :as_of',
      '#                          and (dbt_valid_to is null or dbt_valid_to > :as_of)',
    );
    return { output: lines.join('\n') + '\n', errors, warnings };
  }

  const configLines = [
    `        target_schema='${targetSchema}'`,
    ...(targetDatabase ? [`        target_database='${targetDatabase}'`] : []),
    `        unique_key=${keySql}`,
    `        strategy='${strategy}'`,
    strategy === 'timestamp'
      ? `        updated_at='${updated}'`
      : `        check_cols=${checkAll ? "'all'" : `[${checks.map((c) => `'${c}'`).join(', ')}]`}`,
    `        invalidate_hard_deletes=${invalidateHardDeletes ? 'true' : 'false'}`,
  ];
  const output = `-- snapshots/${snapshotName}.sql  (legacy SQL snapshot block, dbt < 1.9 style;
-- still supported in 1.9+, but new snapshots are usually defined in YAML)
-- Run with: dbt snapshot --select ${snapshotName}
{% snapshot ${snapshotName} %}

    {{
        config(
${configLines.join(',\n')}
        )
    }}

    select * from ${rel.fragment}

{% endsnapshot %}
`;
  return { output, errors, warnings };
}

// ---------------------------------------------------------------------------
// C3. dbt Tests Generator (generic schema.yml tests + singular SQL tests)
// ---------------------------------------------------------------------------

// Column spec DSL, one column per line:
//   order_id: unique, not_null
//   status: accepted_values(placed|shipped|cancelled)
//   customer_id: relationships(dim_customers.customer_id), not_null
//   amount: not_null(severity=warn, store_failures=true), accepted_range(0|100000)
// Model-level line:
//   model: unique_combination_of_columns(order_id|line_no)
// Blank lines and lines starting with # are ignored.

const SIMPLE_TESTS = ['unique', 'not_null'];
const KNOWN_TESTS = [...SIMPLE_TESTS, 'accepted_values', 'relationships', 'accepted_range', 'unique_combination_of_columns'];

function splitTopLevel(text, separator) {
  const parts = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === separator && depth === 0) {
      parts.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function parseTestToken(token, errors, where) {
  const m = token.match(/^([A-Za-z_][A-Za-z0-9_.]*)\s*(?:\((.*)\))?$/s);
  if (!m) {
    errors.push(`${where}: cannot parse test "${token}". Use forms like unique, accepted_values(a|b), relationships(dim_customers.customer_id).`);
    return null;
  }
  const name = m[1];
  const argText = (m[2] || '').trim();
  if (!KNOWN_TESTS.includes(name)) {
    errors.push(`${where}: unknown test "${name}". Supported here: ${KNOWN_TESTS.join(', ')}. Other dbt_utils tests can be added by hand in the same shape.`);
    return null;
  }
  // Trailing key=value options (severity, store_failures) may follow the
  // positional args, separated by commas: accepted_values(a|b, severity=warn)
  const args = [];
  const options = {};
  for (const piece of splitTopLevel(argText, ',')) {
    const kv = piece.match(/^(severity|store_failures)\s*=\s*(.+)$/);
    if (kv) options[kv[1]] = kv[2].trim();
    else args.push(piece);
  }
  if (options.severity && !['error', 'warn'].includes(options.severity)) {
    errors.push(`${where}: severity must be error or warn, not "${options.severity}".`);
  }
  if (options.store_failures && !['true', 'false'].includes(options.store_failures)) {
    errors.push(`${where}: store_failures must be true or false.`);
  }
  return { name, args, options };
}

function yamlScalar(value) {
  const v = String(value).trim();
  if (/^-?\d+(\.\d+)?$/.test(v)) return v;
  if (/^(true|false)$/i.test(v)) return v.toLowerCase();
  return `'${v.replace(/'/g, "''")}'`;
}

function renderTestYaml(test, indent, errors, where) {
  const pad = ' '.repeat(indent);
  const configLines = [];
  if (test.options.severity && test.options.severity !== 'error') configLines.push(`${pad}    severity: ${test.options.severity}`);
  if (test.options.store_failures === 'true') configLines.push(`${pad}    store_failures: true`);
  const withConfig = (head, bodyLines) => {
    if (!bodyLines.length && !configLines.length) return [`${pad}- ${head}`];
    const lines = [`${pad}- ${head}:`, ...bodyLines];
    if (configLines.length) lines.push(`${pad}  config:`, ...configLines.map((l) => l.replace(`${pad}    `, `${pad}    `)));
    return lines;
  };

  if (SIMPLE_TESTS.includes(test.name)) {
    if (test.args.length) errors.push(`${where}: ${test.name} takes no arguments.`);
    return withConfig(test.name, []);
  }
  if (test.name === 'accepted_values') {
    const values = (test.args[0] || '').split('|').map((v) => v.trim()).filter(Boolean);
    if (!values.length) {
      errors.push(`${where}: accepted_values needs values, for example accepted_values(placed|shipped|cancelled).`);
      return [];
    }
    const allNumeric = values.every((v) => /^-?\d+(\.\d+)?$/.test(v));
    const body = [`${pad}  values: [${values.map(yamlScalar).join(', ')}]`];
    if (!allNumeric) body.push(`${pad}  quote: true`);
    return withConfig('accepted_values', body);
  }
  if (test.name === 'relationships') {
    const target = (test.args[0] || '').trim();
    const m = target.match(/^([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)$/);
    if (!m) {
      errors.push(`${where}: relationships needs a target like relationships(dim_customers.customer_id).`);
      return [];
    }
    return withConfig('relationships', [`${pad}  to: ref('${m[1]}')`, `${pad}  field: ${m[2]}`]);
  }
  if (test.name === 'accepted_range') {
    const [min, max] = (test.args[0] || '').split('|').map((v) => v.trim());
    if (!min && !max) {
      errors.push(`${where}: accepted_range needs bounds, for example accepted_range(0|100000) or accepted_range(0|) for no upper bound.`);
      return [];
    }
    const body = [];
    if (min) body.push(`${pad}  min_value: ${yamlScalar(min)}`);
    if (max) body.push(`${pad}  max_value: ${yamlScalar(max)}`);
    body.push(`${pad}  inclusive: true`);
    return withConfig('dbt_utils.accepted_range', body);
  }
  return [];
}

export const SINGULAR_TEMPLATES = [
  {
    id: 'duplicate-grain',
    label: 'Duplicate grain (one row per key)',
    needs: 'keyColumns',
    build: (model, p) => ({
      file: `tests/assert_${model}_unique_grain.sql`,
      sql: `-- Fails when ${model} has more than one row per (${p.keyColumns.join(', ')}).\n-- Singular tests fail when the query returns any rows.\nselect\n    ${p.keyColumns.join(',\n    ')},\n    count(*) as row_count\nfrom {{ ref('${model}') }}\ngroup by ${p.keyColumns.map((_, i) => i + 1).join(', ')}\nhaving count(*) > 1\n`,
    }),
  },
  {
    id: 'negative-amount',
    label: 'Negative amount',
    needs: 'amountColumn',
    build: (model, p) => ({
      file: `tests/assert_${model}_${p.amountColumn}_non_negative.sql`,
      sql: `-- Fails when ${p.amountColumn} is negative. Refunds/credits belong in a\n-- separate signed column or an explicit status, not a negative amount.\nselect *\nfrom {{ ref('${model}') }}\nwhere ${p.amountColumn} < 0\n`,
    }),
  },
  {
    id: 'future-timestamp',
    label: 'Future timestamp',
    needs: 'timestampColumn',
    build: (model, p) => ({
      file: `tests/assert_${model}_${p.timestampColumn}_not_future.sql`,
      sql: `-- Fails when ${p.timestampColumn} is in the future (clock skew, bad\n-- timezone conversion or test data leaking into production).\nselect *\nfrom {{ ref('${model}') }}\nwhere ${p.timestampColumn} > current_timestamp\n`,
    }),
  },
  {
    id: 'orphan-fk',
    label: 'Orphan foreign key (anti-join)',
    needs: 'fk',
    build: (model, p) => ({
      file: `tests/assert_${model}_${p.fkColumn}_has_parent.sql`,
      sql: `-- Fails when ${p.fkColumn} has no matching row in ${p.fkModel}.\n-- Same check as a relationships test, written out so you can add\n-- filters (for example only completed orders must have a customer).\nselect child.*\nfrom {{ ref('${model}') }} as child\nleft join {{ ref('${p.fkModel}') }} as parent\n    on child.${p.fkColumn} = parent.${p.fkField}\nwhere child.${p.fkColumn} is not null\n    and parent.${p.fkField} is null\n`,
    }),
  },
  {
    id: 'row-count-drop',
    label: 'Row count collapsed vs yesterday',
    needs: 'dateColumn',
    build: (model, p) => ({
      file: `tests/assert_${model}_daily_volume.sql`,
      sql: `-- Fails when yesterday's row count is under half the previous day's.\n-- A blunt volume guard: tune the 0.5 factor to your real variance and\n-- skip weekends if the source is business-days only.\nwith daily as (\n    select\n        cast(${p.dateColumn} as date) as load_date,\n        count(*) as row_count\n    from {{ ref('${model}') }}\n    group by 1\n)\nselect *\nfrom daily\nwhere load_date = cast({{ dbt.dateadd('day', -1, 'current_date') }} as date)\n    and row_count < 0.5 * (\n        select row_count from daily\n        where load_date = cast({{ dbt.dateadd('day', -2, 'current_date') }} as date)\n    )\n`,
    }),
  },
];

export function generateDbtTests(input = {}) {
  const {
    modelName = 'fct_orders',
    columnSpec = '',
    dataTestsKey = 'data_tests',
    singularIds = [],
    singularParams = {},
    singularSeverity = 'error',
    singularStoreFailures = false,
  } = input;

  const errors = [];
  const warnings = [];
  if (!isIdentifier(modelName)) errors.push('Model name must be a valid dbt model name, for example fct_orders.');
  if (!['data_tests', 'tests'].includes(dataTestsKey)) errors.push('Use data_tests (dbt 1.8+) or tests (older dbt).');
  if (!['error', 'warn'].includes(singularSeverity)) errors.push('Singular test severity must be error or warn.');

  const columns = [];
  const modelTests = [];
  const seenColumns = new Set();
  const lines = String(columnSpec || '').split('\n');
  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) return;
    const where = `Line ${idx + 1}`;
    const colon = line.indexOf(':');
    if (colon < 0) {
      errors.push(`${where}: expected "column_name: test, test" but found "${line}".`);
      return;
    }
    const name = line.slice(0, colon).trim();
    const tokens = splitTopLevel(line.slice(colon + 1), ',');
    if (!tokens.length) {
      errors.push(`${where}: no tests listed for "${name}".`);
      return;
    }
    const tests = tokens.map((t) => parseTestToken(t, errors, where)).filter(Boolean);
    if (name === 'model') {
      for (const test of tests) {
        if (test.name !== 'unique_combination_of_columns') {
          errors.push(`${where}: only unique_combination_of_columns is a model-level test here; put ${test.name} on a column line.`);
        } else {
          const cols = (test.args[0] || '').split('|').map((c) => c.trim()).filter(Boolean);
          if (cols.length < 2) errors.push(`${where}: unique_combination_of_columns needs at least two columns, for example unique_combination_of_columns(order_id|line_no).`);
          validateColumns(cols, `${where} unique_combination_of_columns`, errors);
          modelTests.push({ ...test, cols });
        }
      }
      return;
    }
    if (!isIdentifier(name)) {
      errors.push(`${where}: "${name}" is not a valid column name.`);
      return;
    }
    if (seenColumns.has(name.toLowerCase())) errors.push(`${where}: column "${name}" appears twice; merge its tests onto one line.`);
    seenColumns.add(name.toLowerCase());
    for (const test of tests) {
      if (test.name === 'unique_combination_of_columns') {
        errors.push(`${where}: unique_combination_of_columns is model-level; write it as "model: unique_combination_of_columns(a|b)".`);
      }
    }
    columns.push({ name, tests: tests.filter((t) => t.name !== 'unique_combination_of_columns') });
  });

  if (!columns.length && !modelTests.length && !singularIds.length) {
    errors.push('Add at least one column line, for example "order_id: unique, not_null".');
  }
  const hasGrainTest = columns.some((c) => c.tests.some((t) => t.name === 'unique')) || modelTests.length > 0;
  if (columns.length && !hasGrainTest) {
    warnings.push('No unique / unique_combination_of_columns test: nothing here pins the grain of the model, so duplicate rows would pass every test. Add unique on the primary key (or the combination that makes a row unique).');
  }
  if (columns.some((c) => c.tests.some((t) => t.name === 'accepted_range'))) {
    warnings.push('accepted_range comes from the dbt_utils package: make sure dbt_utils is in packages.yml and run dbt deps.');
  }
  if (modelTests.length) {
    warnings.push('unique_combination_of_columns comes from the dbt_utils package: make sure dbt_utils is in packages.yml and run dbt deps.');
  }

  // Singular tests
  const singular = [];
  const p = {
    keyColumns: parseColumnList(singularParams.keyColumns || ''),
    amountColumn: String(singularParams.amountColumn || '').trim(),
    timestampColumn: String(singularParams.timestampColumn || '').trim(),
    dateColumn: String(singularParams.dateColumn || '').trim(),
    fkColumn: String(singularParams.fkColumn || '').trim(),
    fkModel: String(singularParams.fkModel || '').trim(),
    fkField: String(singularParams.fkField || '').trim(),
  };
  for (const id of singularIds) {
    const tpl = SINGULAR_TEMPLATES.find((t) => t.id === id);
    if (!tpl) {
      errors.push(`Unknown singular test template "${id}".`);
      continue;
    }
    if (tpl.needs === 'keyColumns' && !p.keyColumns.length) errors.push('Duplicate-grain singular test needs key column(s).');
    if (tpl.needs === 'amountColumn' && !isIdentifier(p.amountColumn)) errors.push('Negative-amount singular test needs an amount column.');
    if (tpl.needs === 'timestampColumn' && !isIdentifier(p.timestampColumn)) errors.push('Future-timestamp singular test needs a timestamp column.');
    if (tpl.needs === 'dateColumn' && !isIdentifier(p.dateColumn)) errors.push('Volume singular test needs a date column.');
    if (tpl.needs === 'fk' && (!isIdentifier(p.fkColumn) || !isIdentifier(p.fkModel) || !isIdentifier(p.fkField))) {
      errors.push('Orphan-FK singular test needs a FK column, parent model and parent field.');
    }
    validateColumns(p.keyColumns, 'Singular key columns', errors);
    if (errors.length) continue;
    const built = tpl.build(modelName, p);
    const config = singularSeverity === 'warn' || singularStoreFailures
      ? `{{ config(severity='${singularSeverity}'${singularStoreFailures ? ', store_failures=true' : ''}) }}\n\n`
      : '';
    singular.push({ file: built.file, sql: config + built.sql });
  }

  if (errors.length) return { schemaYml: '', singular, errors, warnings };

  const out = ['version: 2', '', 'models:', `  - name: ${modelName}`];
  if (modelTests.length) {
    out.push(`    ${dataTestsKey}:`);
    for (const test of modelTests) {
      out.push('      - dbt_utils.unique_combination_of_columns:');
      out.push(`          combination_of_columns: [${test.cols.join(', ')}]`);
      const cfg = [];
      if (test.options.severity && test.options.severity !== 'error') cfg.push(`            severity: ${test.options.severity}`);
      if (test.options.store_failures === 'true') cfg.push('            store_failures: true');
      if (cfg.length) out.push('          config:', ...cfg);
    }
  }
  if (columns.length) {
    out.push('    columns:');
    for (const col of columns) {
      out.push(`      - name: ${col.name}`);
      if (col.tests.length) {
        out.push(`        ${dataTestsKey}:`);
        for (const test of col.tests) out.push(...renderTestYaml(test, 10, errors, `Column ${col.name}`));
      }
    }
  }
  if (errors.length) return { schemaYml: '', singular: [], errors, warnings };
  return { schemaYml: out.join('\n') + '\n', singular, errors, warnings };
}

// ---------------------------------------------------------------------------
// D1. Airflow DAG Generator (TaskFlow + classic, Airflow 2.x / 3.x)
// ---------------------------------------------------------------------------

// Task spec DSL, one task per line:
//   extract_orders | python |
//   load_warehouse | sql | extract_orders
//   notify_done | bash | load_warehouse
// Types: python, bash, sql, empty. Third field lists upstream task ids.

export const DAG_TASK_TYPES = ['python', 'bash', 'sql', 'empty'];

export function parseTaskSpec(spec) {
  const tasks = [];
  const errors = [];
  String(spec || '')
    .split('\n')
    .forEach((raw, idx) => {
      const line = raw.trim();
      if (!line || line.startsWith('#')) return;
      const parts = line.split('|').map((s) => s.trim());
      const [id, type = 'python', deps = ''] = parts;
      if (parts.length > 3) errors.push(`Line ${idx + 1}: expected "task_id | type | upstream_ids" (3 fields separated by |).`);
      if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(id || '')) {
        errors.push(`Line ${idx + 1}: task_id "${id}" must start with a letter/underscore and contain only letters, digits, underscores, dots or hyphens.`);
        return;
      }
      if (!DAG_TASK_TYPES.includes(type)) {
        errors.push(`Line ${idx + 1}: unknown task type "${type}". Supported: ${DAG_TASK_TYPES.join(', ')}.`);
        return;
      }
      tasks.push({ id, type, deps: parseColumnList(deps.replace(/\s+/g, ',')) });
    });
  return { tasks, errors };
}

function findCycle(tasks) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const state = new Map(); // 0 unvisited, 1 in stack, 2 done
  const stack = [];
  let cycle = null;
  const visit = (id) => {
    if (cycle) return;
    state.set(id, 1);
    stack.push(id);
    for (const dep of byId.get(id).deps) {
      if (!byId.has(dep)) continue;
      if (state.get(dep) === 1) {
        cycle = [...stack.slice(stack.indexOf(dep)), dep];
        return;
      }
      if (!state.get(dep)) visit(dep);
      if (cycle) return;
    }
    stack.pop();
    state.set(id, 2);
  };
  for (const t of tasks) {
    if (!state.get(t.id)) visit(t.id);
    if (cycle) break;
  }
  return cycle;
}

const pyIdent = (id) => id.replace(/[^A-Za-z0-9_]/g, '_');
const pyStr = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

export function generateAirflowDag(input = {}) {
  const {
    dagId = 'daily_orders_pipeline',
    style = 'taskflow',
    version = '3',
    schedule = '0 2 * * *',
    startDate = '2026-01-01',
    timezone = 'UTC',
    catchup = false,
    maxActiveRuns = 1,
    owner = 'data-engineering',
    retries = 2,
    retryDelayMinutes = 5,
    slaMinutes = 0,
    tags = 'orders, daily',
    taskSpec = '',
  } = input;

  const errors = [];
  const warnings = [];
  if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(String(dagId).trim())) errors.push('dag_id must start with a letter/underscore and contain only letters, digits, underscores, dots or hyphens.');
  if (!['taskflow', 'classic'].includes(style)) errors.push('Style must be taskflow or classic.');
  if (!['2', '3'].includes(String(version))) errors.push('Version must be 2 (Airflow 2.x) or 3 (Airflow 3.x).');

  const sched = String(schedule || '').trim();
  const isPreset = ['@once', '@hourly', '@daily', '@weekly', '@monthly', '@yearly', '@annually', '@continuous'].includes(sched);
  const isNone = sched === '' || sched.toLowerCase() === 'none';
  if (!isNone && !isPreset && sched.split(/\s+/).length !== 5) {
    errors.push('Schedule must be a 5-field cron expression (for example "0 2 * * *"), a preset like @daily, or None for a manually triggered DAG.');
  }
  if (sched === '@continuous' && String(version) === '2') warnings.push('@continuous exists in Airflow 2.6+, but check your exact 2.x version supports it before deploying.');

  const startMatch = String(startDate).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!startMatch) errors.push('Start date must be YYYY-MM-DD.');
  else {
    const d = new Date(Date.UTC(+startMatch[1], +startMatch[2] - 1, +startMatch[3]));
    if (d.getUTCFullYear() !== +startMatch[1] || d.getUTCMonth() !== +startMatch[2] - 1 || d.getUTCDate() !== +startMatch[3]) {
      errors.push(`Start date ${startDate} is not a real calendar date.`);
    }
  }
  try {
    Intl.DateTimeFormat('en-US', { timeZone: timezone });
  } catch {
    errors.push(`"${timezone}" is not a valid IANA time zone name (for example UTC, Asia/Kolkata, America/New_York).`);
  }
  const retriesN = Number(retries);
  const delayN = Number(retryDelayMinutes);
  const slaN = Number(slaMinutes);
  const maxRunsN = Number(maxActiveRuns);
  if (!Number.isInteger(retriesN) || retriesN < 0 || retriesN > 10) errors.push('Retries must be a whole number from 0 to 10.');
  if (!Number.isFinite(delayN) || delayN < 0) errors.push('Retry delay must be 0 minutes or more.');
  if (!Number.isFinite(slaN) || slaN < 0) errors.push('SLA must be 0 minutes (off) or more.');
  if (!Number.isInteger(maxRunsN) || maxRunsN < 1) errors.push('max_active_runs must be a whole number of at least 1.');
  if (retriesN > 0 && delayN === 0) warnings.push('Retries with a 0-minute delay hammer a failing downstream immediately. A few minutes of delay (with exponential backoff for APIs) is usually kinder.');
  if (catchup) warnings.push('catchup=True: when this DAG is first deployed (or unpaused after downtime), Airflow creates a run for every data interval since start_date. With an old start_date that can be hundreds of runs at once; max_active_runs throttles how many execute together.');

  const { tasks, errors: taskErrors } = parseTaskSpec(taskSpec);
  errors.push(...taskErrors);
  if (!tasks.length && !taskErrors.length) errors.push('Add at least one task line, for example "extract_orders | python |".');
  const ids = new Set();
  for (const t of tasks) {
    if (ids.has(t.id)) errors.push(`Task "${t.id}" is defined twice.`);
    ids.add(t.id);
  }
  for (const t of tasks) {
    for (const dep of t.deps) {
      if (dep === t.id) errors.push(`Task "${t.id}" depends on itself.`);
      else if (!ids.has(dep)) errors.push(`Task "${t.id}" depends on unknown task "${dep}".`);
    }
  }
  const fnNames = new Map();
  for (const t of tasks) {
    const fn = pyIdent(t.id);
    if (fnNames.has(fn) && fnNames.get(fn) !== t.id) errors.push(`Task ids "${fnNames.get(fn)}" and "${t.id}" both become the Python name "${fn}"; rename one.`);
    fnNames.set(fn, t.id);
  }
  if (!errors.length) {
    const cycle = findCycle(tasks);
    if (cycle) errors.push(`Dependency cycle detected: ${cycle.join(' -> ')}. Airflow refuses to load a DAG with a cycle.`);
  }
  const orphans = tasks.filter((t) => !t.deps.length && !tasks.some((o) => o.deps.includes(t.id)));
  if (tasks.length > 1 && orphans.length) {
    warnings.push(`Task(s) with no dependencies either way: ${orphans.map((t) => t.id).join(', ')}. They run as soon as the DAG run starts, in parallel with everything else.`);
  }
  if (errors.length) return { output: '', errors, warnings };

  const v3 = String(version) === '3';
  const tagList = parseColumnList(tags);
  const schedulePy = isNone ? 'None' : pyStr(sched);
  const slaComment = slaN > 0
    ? v3
      ? `# NOTE: the old per-task "sla" argument was removed in Airflow 3.0,\n# so the ${slaN}-minute SLA is NOT set below. Use deadline alerts /\n# on_failure_callback (or your alerting on task duration) instead.\n`
      : ''
    : '';
  const slaArg = slaN > 0 && !v3 ? `    'sla': timedelta(minutes=${slaN}),  # alert if the task is not done this long after the interval end\n` : '';

  const header = `# dags/${pyIdent(dagId)}.py
# Generated for Airflow ${v3 ? '3.x' : '2.x'} (${style === 'taskflow' ? 'TaskFlow API' : 'classic operators'}).
# A run for a data interval is created only AFTER that interval ends:
# with schedule=${isNone ? 'None' : `"${sched}"`} the logical date is the interval start, not
# the wall-clock time the run starts. Use data_interval_start/end (or the
# logical date) for partition keys, never datetime.now().
from datetime import timedelta

import pendulum
`;
  const imports = style === 'taskflow'
    ? v3
      ? `from airflow.sdk import dag, task\n`
      : `from airflow.decorators import dag, task\n`
    : v3
      ? `from airflow.sdk import DAG\nfrom airflow.providers.standard.operators.bash import BashOperator\nfrom airflow.providers.standard.operators.empty import EmptyOperator\nfrom airflow.providers.standard.operators.python import PythonOperator\n`
      : `from airflow import DAG\nfrom airflow.operators.bash import BashOperator\nfrom airflow.operators.empty import EmptyOperator\nfrom airflow.operators.python import PythonOperator\n`;
  const sqlImport = tasks.some((t) => t.type === 'sql')
    ? 'from airflow.providers.common.sql.operators.sql import SQLExecuteQueryOperator\n'
    : '';
  const classicExtraImports = style === 'taskflow'
    ? [
        tasks.some((t) => t.type === 'bash')
          ? (v3 ? 'from airflow.providers.standard.operators.bash import BashOperator\n' : 'from airflow.operators.bash import BashOperator\n')
          : '',
        tasks.some((t) => t.type === 'empty')
          ? (v3 ? 'from airflow.providers.standard.operators.empty import EmptyOperator\n' : 'from airflow.operators.empty import EmptyOperator\n')
          : '',
      ].join('')
    : '';

  const defaultArgs = `default_args = {
    'owner': ${pyStr(owner || 'data-engineering')},
    'retries': ${retriesN},  # retry a failed task this many times before marking it failed
    'retry_delay': timedelta(minutes=${delayN}),
${slaArg}}
`;

  const dagKwargs = [
    `    dag_id=${pyStr(dagId)},`,
    `    schedule=${schedulePy},  # ${isNone ? 'manual / externally triggered only' : 'cron is evaluated in the start_date time zone; the run starts after the interval ends'}`,
    `    start_date=pendulum.datetime(${+startMatch[1]}, ${+startMatch[2]}, ${+startMatch[3]}, tz=${pyStr(timezone)}),`,
    `    catchup=${catchup ? 'True' : 'False'},  # ${catchup ? 'backfill every missed interval since start_date' : 'only the latest completed interval runs on deploy/unpause'}`,
    `    max_active_runs=${maxRunsN},`,
    `    tags=[${tagList.map(pyStr).join(', ')}],`,
  ].join('\n');

  const taskBody = (t) => {
    if (t.type === 'bash') return `echo "TODO: replace with the real command for ${t.id}"`;
    if (t.type === 'sql') return `SELECT 1 -- TODO: replace with the real SQL for ${t.id}`;
    return null;
  };

  let body = '';
  if (style === 'taskflow') {
    const defs = tasks.map((t) => {
      const fn = pyIdent(t.id);
      if (t.type === 'python') {
        return `    @task(task_id=${pyStr(t.id)})\n    def ${fn}():\n        # TODO: implement ${t.id}. Return values are passed via XCom;\n        # keep them small (paths/ids, not dataframes).\n        print(${pyStr(`running ${t.id}`)})\n`;
      }
      if (t.type === 'bash') return `    ${fn} = BashOperator(task_id=${pyStr(t.id)}, bash_command=${pyStr(taskBody(t))})\n`;
      if (t.type === 'empty') return `    ${fn} = EmptyOperator(task_id=${pyStr(t.id)})\n`;
      return `    ${fn} = SQLExecuteQueryOperator(\n        task_id=${pyStr(t.id)},\n        conn_id='warehouse_default',  # TODO: your Airflow connection id\n        sql=${pyStr(taskBody(t))},\n    )\n`;
    }).join('\n');
    const calls = tasks.filter((t) => t.type === 'python').map((t) => `    ${pyIdent(t.id)}_run = ${pyIdent(t.id)}()\n`).join('');
    const varOf = (t) => (t.type === 'python' ? `${pyIdent(t.id)}_run` : pyIdent(t.id));
    const edges = tasks.flatMap((t) => t.deps.map((dep) => {
      const up = tasks.find((x) => x.id === dep);
      return `    ${varOf(up)} >> ${varOf(t)}`;
    }));
    body = `${slaComment}@dag(\n${dagKwargs}\n    default_args=default_args,\n)\ndef ${pyIdent(dagId)}():\n${defs}${calls ? `\n${calls}` : ''}${edges.length ? `\n${edges.join('\n')}\n` : ''}\n\n${pyIdent(dagId)}()\n`;
  } else {
    const fns = tasks.filter((t) => t.type === 'python').map((t) => `def ${pyIdent(t.id)}_fn(**context):\n    # TODO: implement ${t.id}. context['data_interval_start'] /\n    # context['data_interval_end'] give the interval being processed.\n    print(${pyStr(`running ${t.id}`)})\n`).join('\n');
    const defs = tasks.map((t) => {
      const fn = pyIdent(t.id);
      if (t.type === 'python') return `    ${fn} = PythonOperator(task_id=${pyStr(t.id)}, python_callable=${fn}_fn)`;
      if (t.type === 'bash') return `    ${fn} = BashOperator(task_id=${pyStr(t.id)}, bash_command=${pyStr(taskBody(t))})`;
      if (t.type === 'empty') return `    ${fn} = EmptyOperator(task_id=${pyStr(t.id)})`;
      return `    ${fn} = SQLExecuteQueryOperator(\n        task_id=${pyStr(t.id)},\n        conn_id='warehouse_default',  # TODO: your Airflow connection id\n        sql=${pyStr(taskBody(t))},\n    )`;
    }).join('\n');
    const edges = tasks.flatMap((t) => t.deps.map((dep) => `    ${pyIdent(dep)} >> ${pyIdent(t.id)}`));
    body = `${fns ? `${fns}\n` : ''}${slaComment}with DAG(\n${dagKwargs}\n    default_args=default_args,\n) as dag:\n${defs}\n${edges.length ? `\n${edges.join('\n')}\n` : ''}`;
  }

  return { output: `${header}${imports}${classicExtraImports}${sqlImport}\n${defaultArgs}\n${body}`, errors, warnings };
}

// ---------------------------------------------------------------------------
// D2. Airflow Data-Interval Calculator (cron / preset / timedelta timetable)
// ---------------------------------------------------------------------------

export const SCHEDULE_PRESETS = {
  '@hourly': '0 * * * *',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@weekly': '0 0 * * 0',
  '@monthly': '0 0 1 * *',
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
};

const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DOW_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function expandCronField(expr, min, max, names, label) {
  const values = new Set();
  for (const part of expr.split(',')) {
    const [rangePart, stepPart, ...rest] = part.split('/');
    if (rest.length) throw new Error(`Invalid ${label} field "${expr}".`);
    const step = stepPart === undefined ? 1 : Number(stepPart);
    if (!Number.isInteger(step) || step < 1) throw new Error(`Invalid step in ${label} field "${expr}" (step must be a positive whole number).`);
    const parseToken = (tok) => {
      if (/^\d+$/.test(tok)) return Number(tok);
      if (names) {
        const idx = names.indexOf(tok.toLowerCase().slice(0, 3));
        if (idx >= 0) return idx + min;
      }
      throw new Error(`Invalid value "${tok}" in ${label} field.`);
    };
    let start;
    let end;
    if (rangePart === '*') {
      start = min;
      end = max;
    } else if (rangePart.includes('-')) {
      const [a, b] = rangePart.split('-');
      start = parseToken(a);
      end = parseToken(b);
    } else {
      start = parseToken(rangePart);
      end = stepPart === undefined ? start : max;
    }
    if (start < min || end > max || start > end) {
      throw new Error(`${label} value "${rangePart}" is out of range (${min}-${max}).`);
    }
    for (let v = start; v <= end; v += step) values.add(v);
  }
  return [...values].sort((a, b) => a - b);
}

export function parseCronExpression(expr) {
  const raw = String(expr || '').trim().replace(/\s+/g, ' ');
  const resolved = SCHEDULE_PRESETS[raw.toLowerCase()] || raw;
  const parts = resolved.split(' ');
  if (parts.length !== 5) {
    throw new Error(`Expected a 5-field cron expression (minute hour day-of-month month day-of-week) or a preset like @daily; found ${parts.length} field(s).`);
  }
  const [m, h, dom, mo, dow] = parts;
  return {
    expression: resolved,
    minutes: expandCronField(m, 0, 59, null, 'minute'),
    hours: expandCronField(h, 0, 23, null, 'hour'),
    daysOfMonth: expandCronField(dom, 1, 31, null, 'day-of-month'),
    months: expandCronField(mo, 1, 12, MONTH_NAMES, 'month'),
    // Cron day-of-week: 0 and 7 are both Sunday.
    daysOfWeek: [...new Set(expandCronField(dow, 0, 7, DOW_NAMES, 'day-of-week').map((d) => d % 7))].sort(),
    domRestricted: dom !== '*',
    dowRestricted: dow !== '*',
  };
}

function cronDayMatches(parsed, year, month, day) {
  if (!parsed.months.includes(month)) return false;
  const domMatch = parsed.daysOfMonth.includes(day);
  const dowMatch = parsed.daysOfWeek.includes(new Date(Date.UTC(year, month - 1, day)).getUTCDay());
  // Standard cron OR rule: when both day fields are restricted, a day
  // matches if EITHER matches. Airflow (via croniter) follows this.
  if (parsed.domRestricted && parsed.dowRestricted) return domMatch || dowMatch;
  return domMatch && dowMatch;
}

// --- Time-zone helpers (Intl only, no library) ------------------------------

const dtfCache = new Map();
function formatter(timeZone) {
  if (!dtfCache.has(timeZone)) {
    dtfCache.set(timeZone, new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }));
  }
  return dtfCache.get(timeZone);
}

export function wallPartsInZone(instantMs, timeZone) {
  const parts = {};
  for (const p of formatter(timeZone).formatToParts(new Date(instantMs))) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value);
  }
  return { year: parts.year, month: parts.month, day: parts.day, hour: parts.hour % 24, minute: parts.minute, second: parts.second };
}

// Offset of the zone at an instant: wallClockAsUTC - instant.
function zoneOffsetMs(instantMs, timeZone) {
  const w = wallPartsInZone(instantMs, timeZone);
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second) - Math.floor(instantMs / 1000) * 1000;
}

// Convert a wall-clock time in a zone to a UTC instant.
// Returns { ms, kind } where kind is 'exact', 'gap' (spring-forward: the wall
// time never happens) or 'overlap' (fall-back: it happens twice; ms is the
// FIRST occurrence).
export function wallTimeToUtc({ year, month, day, hour = 0, minute = 0 }, timeZone) {
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  let guess = wallAsUtc - zoneOffsetMs(wallAsUtc, timeZone);
  guess = wallAsUtc - zoneOffsetMs(guess, timeZone);
  const roundTrip = wallPartsInZone(guess, timeZone);
  const matches = roundTrip.year === year && roundTrip.month === month && roundTrip.day === day
    && roundTrip.hour === hour && roundTrip.minute === minute;
  if (!matches) return { ms: guess, kind: 'gap' };
  // Ambiguous if shifting by the offset difference lands on the same wall time.
  const offsetHere = zoneOffsetMs(guess, timeZone);
  const offsetLater = zoneOffsetMs(guess + 3 * 3600 * 1000, timeZone);
  if (offsetLater !== offsetHere) {
    const second = wallAsUtc - offsetLater;
    const rt2 = wallPartsInZone(second, timeZone);
    if (second !== guess && rt2.year === year && rt2.month === month && rt2.day === day && rt2.hour === hour && rt2.minute === minute) {
      return { ms: Math.min(guess, second), kind: 'overlap' };
    }
  }
  return { ms: guess, kind: 'exact' };
}

export function formatInZone(instantMs, timeZone) {
  const w = wallPartsInZone(instantMs, timeZone);
  const pad = (n) => String(n).padStart(2, '0');
  const offsetMin = Math.round(zoneOffsetMs(instantMs, timeZone) / 60000);
  const sign = offsetMin < 0 ? '-' : '+';
  const abs = Math.abs(offsetMin);
  return `${w.year}-${pad(w.month)}-${pad(w.day)} ${pad(w.hour)}:${pad(w.minute)} ${timeZone} (UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)})`;
}

function parseLocalDateTime(value, label, errors) {
  const m = String(value || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})$/);
  if (!m) {
    errors.push(`${label} must be a date-time like 2026-01-01T00:00.`);
    return null;
  }
  const wall = { year: +m[1], month: +m[2], day: +m[3], hour: +m[4], minute: +m[5] };
  const check = new Date(Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute));
  if (check.getUTCFullYear() !== wall.year || check.getUTCMonth() !== wall.month - 1 || check.getUTCDate() !== wall.day
    || wall.hour > 23 || wall.minute > 59) {
    errors.push(`${label} "${value}" is not a real calendar date-time.`);
    return null;
  }
  return wall;
}

// Generate cron ticks (interval boundaries) as UTC instants whose wall-clock
// time in the zone matches the cron expression. Gap ticks (nonexistent local
// times) are skipped and reported; overlap ticks use the first occurrence.
function cronTicksBetween(parsed, timeZone, fromWall, toMs, maxTicks, gapWindowEndMs) {
  const ticks = [];
  const skippedGapTicks = [];
  const startDay = Date.UTC(fromWall.year, fromWall.month - 1, fromWall.day) - 2 * 86400000;
  // Scan wall-clock days until the last tick is safely past toMs.
  for (let dayMs = startDay; dayMs < toMs + 3 * 86400000; dayMs += 86400000) {
    const d = new Date(dayMs);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    const day = d.getUTCDate();
    if (!cronDayMatches(parsed, year, month, day)) continue;
    for (const hour of parsed.hours) {
      for (const minute of parsed.minutes) {
        const conv = wallTimeToUtc({ year, month, day, hour, minute }, timeZone);
        if (conv.kind === 'gap') {
          if (conv.ms <= gapWindowEndMs) skippedGapTicks.push({ year, month, day, hour, minute });
          continue;
        }
        ticks.push({ ms: conv.ms, kind: conv.kind });
        if (ticks.length > maxTicks) return { ticks, skippedGapTicks, overflow: true };
      }
    }
    const last = ticks[ticks.length - 1];
    if (last && last.ms > toMs && dayMs > toMs) break;
  }
  ticks.sort((a, b) => a.ms - b.ms);
  // Dedupe (can a wall tick repeat across scanned days? No, but be safe).
  const deduped = ticks.filter((t, i) => i === 0 || t.ms !== ticks[i - 1].ms);
  return { ticks: deduped, skippedGapTicks, overflow: false };
}

export function calculateDataIntervals(input = {}) {
  const {
    scheduleType = 'cron', // 'cron' | 'timedelta'
    schedule = '@daily',
    timedeltaHours = 6,
    timezone = 'UTC',
    startDateTime = '2026-01-01T00:00',
    referenceDateTime = '', // empty = now; wall time in `timezone`
    catchup = false,
    nextCount = 5,
  } = input;

  const errors = [];
  const warnings = [];
  try {
    Intl.DateTimeFormat('en-US', { timeZone: timezone });
  } catch {
    errors.push(`"${timezone}" is not a valid IANA time zone name (for example UTC, Asia/Kolkata, America/New_York).`);
  }
  const startWall = parseLocalDateTime(startDateTime, 'Start date', errors);
  const refWall = referenceDateTime ? parseLocalDateTime(referenceDateTime, 'Reference time ("now")', errors) : null;
  if (errors.length) return { errors, warnings };

  const startConv = wallTimeToUtc(startWall, timezone);
  if (startConv.kind === 'gap') warnings.push('The start date falls in a daylight-saving gap (that local time never happens), so it is treated as the instant after the jump. Prefer a UTC start_date for pipelines.');
  const startMs = startConv.ms;
  const refMs = refWall ? wallTimeToUtc(refWall, timezone).ms : Date.now();

  let ticks = [];
  let skippedGapTicks = [];
  if (scheduleType === 'timedelta') {
    const hours = Number(timedeltaHours);
    if (!Number.isFinite(hours) || hours <= 0) {
      errors.push('Timedelta schedule must be a positive number of hours (fractions allowed, for example 0.5).');
      return { errors, warnings };
    }
    const stepMs = Math.round(hours * 3600000);
    const horizon = Math.max(refMs, startMs) + (nextCount + 2) * stepMs;
    const count = Math.floor((horizon - startMs) / stepMs) + 2;
    if (count > 20000) {
      errors.push(`That timedelta from that start date creates over 20,000 intervals before the reference time. Move the start date closer or increase the timedelta to inspect it here.`);
      return { errors, warnings };
    }
    for (let i = 0; i < count; i += 1) ticks.push({ ms: startMs + i * stepMs, kind: 'exact' });
    warnings.push('Timedelta timetables are anchored to start_date and run in absolute time: a 24-hour timedelta across a DST change fires at a different local clock time. Cron timetables stay pinned to local wall-clock time instead.');
  } else {
    let parsed;
    try {
      parsed = parseCronExpression(schedule);
    } catch (e) {
      errors.push(e.message);
      return { errors, warnings };
    }
    const horizon = Math.max(refMs, startMs) + 40 * 86400000;
    const result = cronTicksBetween(parsed, timezone, startWall, horizon, 20000, Math.max(refMs, startMs) + 7 * 86400000);
    if (result.overflow) {
      errors.push('That schedule from that start date creates over 20,000 intervals before the reference time (for example every minute for months). Move the start date closer to inspect it here.');
      return { errors, warnings };
    }
    ticks = result.ticks;
    skippedGapTicks = result.skippedGapTicks;
    if (skippedGapTicks.length) {
      warnings.push(`Daylight-saving gap: ${skippedGapTicks.length} scheduled local time(s) near the reference window never happen (spring forward), so no interval boundary exists there. Airflow/croniter behaviour around gaps varies by version; scheduling in UTC avoids the question entirely.`);
    }
  }

  // Intervals are [tick[i], tick[i+1]); logical date = interval start; the
  // run is created at/after the interval end. First interval is the one
  // containing start_date (its start tick may be before start_date for cron
  // timetables; for timedelta the first tick is start_date itself).
  let firstIdx = ticks.findIndex((t) => t.ms > startMs);
  if (firstIdx < 0) firstIdx = ticks.length - 1;
  if (scheduleType === 'cron' && firstIdx > 0) firstIdx -= 1;
  if (scheduleType === 'timedelta') firstIdx = 0;

  const intervals = [];
  for (let i = firstIdx; i + 1 < ticks.length; i += 1) {
    const start = ticks[i].ms;
    const end = ticks[i + 1].ms;
    intervals.push({
      logicalDateMs: start,
      intervalStartMs: start,
      intervalEndMs: end,
      triggerMs: end,
      durationHours: (end - start) / 3600000,
      dstAffected: ticks[i].kind === 'overlap' || ticks[i + 1].kind === 'overlap',
      status: end <= refMs ? 'completed' : start <= refMs ? 'current (not yet triggered)' : 'future',
    });
  }
  if (!intervals.length) {
    errors.push('No data intervals could be derived from those inputs. Check the schedule and start date.');
    return { errors, warnings };
  }

  const completed = intervals.filter((iv) => iv.intervalEndMs <= refMs);
  const latestCompleted = completed[completed.length - 1] || null;
  const nextRuns = intervals.filter((iv) => iv.intervalEndMs > refMs).slice(0, nextCount);
  const catchupRuns = catchup ? completed : latestCompleted ? [latestCompleted] : [];

  if (startMs > refMs) warnings.push('Start date is after the reference time, so no interval has completed yet. The next runs below are what Airflow will create once time catches up.');
  if (!catchup && completed.length > 1) {
    warnings.push(`catchup=False: of the ${completed.length} completed intervals since start_date, Airflow creates only the latest one when the DAG is deployed/unpaused. The earlier intervals are skipped, not backfilled.`);
  }
  if (catchup && completed.length > 1) {
    warnings.push(`catchup=True: Airflow creates a run for all ${completed.length} completed intervals. Throttle with max_active_runs and make tasks idempotent before enabling this on an old start_date.`);
  }
  const dstIntervals = intervals.filter((iv) => iv.dstAffected || (scheduleType === 'cron' && Math.abs(iv.durationHours - Math.round(iv.durationHours)) > 0.001));
  if (dstIntervals.length) {
    warnings.push('Some intervals below cross a daylight-saving change, so their real duration is not the nominal one (a "daily" interval can be 23 or 25 hours). Partition keys derived from the logical date stay correct; anything assuming 24 hours does not.');
  }

  return {
    errors,
    warnings,
    timezone,
    referenceMs: refMs,
    startMs,
    firstInterval: intervals[0],
    latestCompleted,
    nextRuns,
    catchupCount: catchupRuns.length,
    catchupRuns: catchupRuns.slice(-50),
    catchupTruncated: catchupRuns.length > 50,
    completedCount: completed.length,
  };
}
