// SodaCL checks generator: form state -> checks YAML + configuration.yml
// skeleton. Emits only documented SodaCL metric syntax; connection values
// are placeholders the user replaces, never invented credentials.

const IDENT = /^[A-Za-z_][A-Za-z0-9_$]*(\.[A-Za-z_][A-Za-z0-9_$]*){0,2}$/;
const COL = /^[A-Za-z_][A-Za-z0-9_$]*$/;
const DURATION = /^\d+(\.\d+)?(m|h|d)$/;

export const SODA_PRESETS = {
  orders: {
    label: 'Orders fact table (freshness + keys + schema)',
    dataset: 'analytics.fct_orders',
    rowCountMin: '1000',
    freshnessColumn: 'ordered_at',
    freshnessMax: '6h',
    notNullColumns: 'order_id, customer_id, ordered_at',
    uniqueColumns: 'order_id',
    acceptedValues: 'status: completed, pending, cancelled, refunded',
    schemaColumns: 'order_id: bigint\ncustomer_id: bigint\nordered_at: timestamp\namount: numeric\nstatus: varchar',
    warnRowCountDrop: false,
  },
  staging: {
    label: 'Raw staging table (load guardrails)',
    dataset: 'raw.stg_events',
    rowCountMin: '1',
    freshnessColumn: '_loaded_at',
    freshnessMax: '2h',
    notNullColumns: 'event_id, _loaded_at',
    uniqueColumns: '',
    acceptedValues: '',
    schemaColumns: 'event_id: varchar\n_loaded_at: timestamp',
    warnRowCountDrop: true,
  },
  dimension: {
    label: 'Dimension table (grain + completeness)',
    dataset: 'analytics.dim_customer',
    rowCountMin: '1',
    freshnessColumn: 'updated_at',
    freshnessMax: '1d',
    notNullColumns: 'customer_id, email',
    uniqueColumns: 'customer_id, email',
    acceptedValues: 'segment: free, pro, enterprise',
    schemaColumns: 'customer_id: bigint\nemail: varchar\nsegment: varchar\nupdated_at: timestamp',
    warnRowCountDrop: false,
  },
};

const splitList = (s) => String(s || '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean);

export function validateSodaInputs(i) {
  const errors = [];
  if (!IDENT.test(String(i.dataset || '').trim())) {
    errors.push('Dataset must be a table name like analytics.fct_orders (letters, digits, underscores; up to db.schema.table).');
  }
  if (i.rowCountMin !== '' && i.rowCountMin != null && !(Number(i.rowCountMin) >= 0)) {
    errors.push('Minimum row count must be a number of 0 or more, or left blank to skip the check.');
  }
  const freshCol = String(i.freshnessColumn || '').trim();
  if (freshCol && !COL.test(freshCol)) errors.push('Freshness column must be a single column name.');
  if (freshCol && !DURATION.test(String(i.freshnessMax || '').trim())) {
    errors.push('Freshness limit must look like 30m, 6h or 1d (SodaCL duration syntax).');
  }
  for (const [field, label] of [['notNullColumns', 'Not-null'], ['uniqueColumns', 'Unique']]) {
    for (const c of splitList(i[field])) {
      if (!COL.test(c)) errors.push(`${label} column "${c}" is not a valid column name.`);
    }
  }
  for (const line of String(i.acceptedValues || '').split('\n').map((x) => x.trim()).filter(Boolean)) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_$]*)\s*:\s*(.+)$/);
    if (!m) errors.push(`Accepted-values line "${line}" must look like: status: completed, pending`);
  }
  for (const line of String(i.schemaColumns || '').split('\n').map((x) => x.trim()).filter(Boolean)) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_$]*)\s*:\s*([A-Za-z][A-Za-z0-9_ ]*)$/);
    if (!m) errors.push(`Schema line "${line}" must look like: order_id: bigint`);
  }
  const hasAnyCheck =
    String(i.rowCountMin ?? '') !== '' || freshCol || splitList(i.notNullColumns).length ||
    splitList(i.uniqueColumns).length || String(i.acceptedValues || '').trim() ||
    String(i.schemaColumns || '').trim() || i.warnRowCountDrop;
  if (!hasAnyCheck) errors.push('Enable at least one check — an empty checks file passes everything and protects nothing.');
  return errors;
}

const yamlScalar = (v) => (/^[A-Za-z0-9_.\- ]+$/.test(v) ? v : JSON.stringify(v));

export function generateSodaChecks(i) {
  const errors = validateSodaInputs(i);
  if (errors.length) return { errors };
  const dataset = String(i.dataset).trim();
  const lines = [`checks for ${dataset}:`];

  if (String(i.rowCountMin ?? '') !== '') {
    lines.push(`  - row_count > ${Number(i.rowCountMin)}`);
  }
  if (i.warnRowCountDrop) {
    lines.push(
      '  - row_count:',
      '      warn: when change < -50%',
      '      # Compares against the previous scan; needs scan history in Soda Cloud or a local history store.',
    );
  }
  const freshCol = String(i.freshnessColumn || '').trim();
  if (freshCol) lines.push(`  - freshness(${freshCol}) < ${String(i.freshnessMax).trim()}`);
  for (const c of splitList(i.notNullColumns)) lines.push(`  - missing_count(${c}) = 0`);
  for (const c of splitList(i.uniqueColumns)) lines.push(`  - duplicate_count(${c}) = 0`);
  for (const line of String(i.acceptedValues || '').split('\n').map((x) => x.trim()).filter(Boolean)) {
    const [, col, rest] = line.match(/^([A-Za-z_][A-Za-z0-9_$]*)\s*:\s*(.+)$/);
    const values = rest.split(',').map((v) => v.trim()).filter(Boolean);
    lines.push(`  - invalid_count(${col}) = 0:`, '      valid values:', ...values.map((v) => `        - ${yamlScalar(v)}`));
  }
  const schema = String(i.schemaColumns || '').split('\n').map((x) => x.trim()).filter(Boolean)
    .map((line) => line.match(/^([A-Za-z_][A-Za-z0-9_$]*)\s*:\s*(.+)$/).slice(1));
  if (schema.length) {
    lines.push(
      '  - schema:',
      '      warn:',
      '        when required column missing:',
      ...schema.map(([c]) => `          - ${c}`),
      '      fail:',
      '        when wrong column type:',
      ...schema.map(([c, t]) => `          ${c}: ${t.trim().toLowerCase()}`),
    );
  }
  return { errors: [], checksYaml: lines.join('\n') + '\n' };
}

export function generateSodaConfig({ dataSourceName = 'my_warehouse', type = 'snowflake', schema = '' } = {}) {
  const name = /^[A-Za-z_][A-Za-z0-9_]*$/.test(dataSourceName) ? dataSourceName : 'my_warehouse';
  const known = ['snowflake', 'bigquery', 'postgres', 'redshift', 'duckdb', 'spark'];
  const t = known.includes(type) ? type : 'snowflake';
  return [
    '# configuration.yml — replace every ${...} placeholder with your own values.',
    '# Keep real credentials in environment variables, never in this file in git.',
    `data_source ${name}:`,
    `  type: ${t}`,
    '  connection:',
    '    host: ${WAREHOUSE_HOST}',
    '    username: ${WAREHOUSE_USER}',
    '    password: ${WAREHOUSE_PASSWORD}',
    ...(schema ? [`    schema: ${schema}`] : []),
    '',
    '# Run a scan with:',
    `#   soda scan -d ${name} -c configuration.yml checks.yml`,
    '',
  ].join('\n');
}
