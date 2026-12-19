// Data quality rule -> failing-rows SQL per dialect, plus dbt test and
// SodaCL exports of the same rule. Failing-rows (not counts) is the point:
// you can see exactly which records to fix or quarantine.

export const DQ_DIALECTS = {
  snowflake: { label: 'Snowflake', quote: (c) => `"${c}"` },
  bigquery: { label: 'BigQuery', quote: (c) => `\`${c}\`` },
  postgres: { label: 'PostgreSQL', quote: (c) => `"${c}"` },
  redshift: { label: 'Redshift', quote: (c) => `"${c}"` },
  duckdb: { label: 'DuckDB', quote: (c) => `"${c}"` },
};

export const DQ_RULES = [
  { id: 'not_null', label: 'Not null — rows where the column is NULL' },
  { id: 'unique', label: 'Unique — duplicate keys with their row counts' },
  { id: 'accepted_values', label: 'Accepted values — rows outside an allowed list' },
  { id: 'range', label: 'Numeric range — rows below min or above max' },
  { id: 'freshness', label: 'Freshness — latest timestamp older than the SLA' },
  { id: 'referential', label: 'Referential — child keys with no parent row (orphans)' },
  { id: 'row_count', label: 'Row count — table below an expected minimum' },
];

const IDENT = /^[A-Za-z_][A-Za-z0-9_$]*(\.[A-Za-z_][A-Za-z0-9_$]*){0,2}$/;
const COL = /^[A-Za-z_][A-Za-z0-9_$]*$/;
const isNum = (v) => v !== '' && v != null && Number.isFinite(Number(v));

export function validateDqInputs(i) {
  const errors = [];
  if (!DQ_DIALECTS[i.dialect]) errors.push('Choose a SQL dialect.');
  if (!DQ_RULES.some((r) => r.id === i.rule)) errors.push('Choose a rule type.');
  if (!IDENT.test(String(i.table || '').trim())) errors.push('Table must look like analytics.fct_orders.');
  const needsColumn = ['not_null', 'unique', 'accepted_values', 'range', 'freshness', 'referential'].includes(i.rule);
  if (needsColumn && !COL.test(String(i.column || '').trim())) errors.push('Column must be a single column name.');
  if (i.rule === 'accepted_values' && !String(i.values || '').split(',').map((v) => v.trim()).filter(Boolean).length) {
    errors.push('List at least one accepted value, comma-separated.');
  }
  if (i.rule === 'range') {
    if (!isNum(i.min) && !isNum(i.max)) errors.push('Give a minimum, a maximum, or both.');
    if (isNum(i.min) && isNum(i.max) && Number(i.min) > Number(i.max)) errors.push('Minimum is greater than maximum — every row would fail.');
  }
  if (i.rule === 'freshness' && !(Number(i.maxAgeHours) > 0)) errors.push('Freshness SLA must be a positive number of hours.');
  if (i.rule === 'referential') {
    if (!IDENT.test(String(i.refTable || '').trim())) errors.push('Parent table must look like analytics.dim_customer.');
    if (!COL.test(String(i.refColumn || '').trim())) errors.push('Parent key column must be a single column name.');
  }
  if (i.rule === 'row_count' && !(Number(i.minRows) >= 0)) errors.push('Minimum rows must be a number of 0 or more.');
  return errors;
}

const sqlString = (v) => `'${String(v).replace(/'/g, "''")}'`;

function freshnessPredicate(dialect, col, hours) {
  switch (dialect) {
    case 'snowflake': return `MAX(${col}) < DATEADD(hour, -${hours}, CURRENT_TIMESTAMP())`;
    case 'bigquery': return `MAX(${col}) < TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL ${hours} HOUR)`;
    case 'postgres':
    case 'redshift': return `MAX(${col}) < CURRENT_TIMESTAMP - INTERVAL '${hours} hours'`;
    case 'duckdb': return `MAX(${col}) < CURRENT_TIMESTAMP - INTERVAL ${hours} HOUR`;
    default: return '';
  }
}

export function generateDqSql(i) {
  const errors = validateDqInputs(i);
  if (errors.length) return { errors };
  const q = DQ_DIALECTS[i.dialect].quote;
  const table = String(i.table).trim();
  const col = String(i.column || '').trim();
  const qc = col ? q(col) : '';
  const head = `-- Failing rows for rule "${i.rule}" on ${table} (${DQ_DIALECTS[i.dialect].label}).\n-- Zero rows returned = check passes.`;
  let sql;
  switch (i.rule) {
    case 'not_null':
      sql = `SELECT *\nFROM ${table}\nWHERE ${qc} IS NULL;`;
      break;
    case 'unique':
      sql = `SELECT ${qc}, COUNT(*) AS row_count\nFROM ${table}\nGROUP BY ${qc}\nHAVING COUNT(*) > 1\nORDER BY row_count DESC;`;
      break;
    case 'accepted_values': {
      const values = String(i.values).split(',').map((v) => v.trim()).filter(Boolean);
      const list = values.map((v) => (isNum(v) ? String(Number(v)) : sqlString(v))).join(', ');
      sql = `SELECT *\nFROM ${table}\nWHERE ${qc} IS NULL OR ${qc} NOT IN (${list});`;
      break;
    }
    case 'range': {
      const parts = [];
      if (isNum(i.min)) parts.push(`${qc} < ${Number(i.min)}`);
      if (isNum(i.max)) parts.push(`${qc} > ${Number(i.max)}`);
      sql = `SELECT *\nFROM ${table}\nWHERE ${qc} IS NULL OR ${parts.join(' OR ')};`;
      break;
    }
    case 'freshness':
      sql = `SELECT MAX(${qc}) AS latest_value,\n       CURRENT_TIMESTAMP AS checked_at\nFROM ${table}\nHAVING ${freshnessPredicate(i.dialect, qc, Number(i.maxAgeHours))} OR MAX(${qc}) IS NULL;`;
      break;
    case 'referential': {
      const refTable = String(i.refTable).trim();
      const refCol = q(String(i.refColumn).trim());
      sql = `SELECT child.*\nFROM ${table} AS child\nLEFT JOIN ${refTable} AS parent\n  ON child.${qc} = parent.${refCol}\nWHERE child.${qc} IS NOT NULL\n  AND parent.${refCol} IS NULL;`;
      break;
    }
    case 'row_count':
      sql = `SELECT COUNT(*) AS row_count\nFROM ${table}\nHAVING COUNT(*) <= ${Number(i.minRows)};`;
      break;
    default:
      sql = '';
  }
  return { errors: [], sql: `${head}\n${sql}\n` };
}

// dbt export: generic tests where dbt has one, a singular test otherwise.
export function generateDbtExport(i) {
  const errors = validateDqInputs(i);
  if (errors.length) return { errors };
  const model = String(i.table).trim().split('.').pop();
  const col = String(i.column || '').trim();
  const generic = (testYaml) =>
    `# schema.yml (merge into your model's columns block)\nmodels:\n  - name: ${model}\n    columns:\n      - name: ${col}\n        tests:\n${testYaml}\n`;
  switch (i.rule) {
    case 'not_null': return { errors: [], yaml: generic('          - not_null') };
    case 'unique': return { errors: [], yaml: generic('          - unique') };
    case 'accepted_values': {
      const values = String(i.values).split(',').map((v) => v.trim()).filter(Boolean);
      return { errors: [], yaml: generic(`          - accepted_values:\n              values: [${values.map((v) => (isNum(v) ? Number(v) : sqlString(v))).join(', ')}]`) };
    }
    case 'referential': {
      const refModel = String(i.refTable).trim().split('.').pop();
      return { errors: [], yaml: generic(`          - relationships:\n              to: ref('${refModel}')\n              field: ${String(i.refColumn).trim()}`) };
    }
    default: {
      const { sql } = generateDqSql(i);
      const body = sql.replace(/^--.*$/gm, '').trim().replace(new RegExp(`\\b${String(i.table).trim().replace(/\./g, '\\.')}\\b`), `{{ ref('${model}') }}`);
      return {
        errors: [],
        yaml: `# No generic dbt test for "${i.rule}" — save as tests/${model}_${i.rule}.sql\n# dbt fails the test if this query returns any rows.\n${body}\n`,
      };
    }
  }
}

export function generateSodaExport(i) {
  const errors = validateDqInputs(i);
  if (errors.length) return { errors };
  const table = String(i.table).trim();
  const col = String(i.column || '').trim();
  let check;
  switch (i.rule) {
    case 'not_null': check = `  - missing_count(${col}) = 0`; break;
    case 'unique': check = `  - duplicate_count(${col}) = 0`; break;
    case 'accepted_values': {
      const values = String(i.values).split(',').map((v) => v.trim()).filter(Boolean);
      check = `  - invalid_count(${col}) = 0:\n      valid values:\n${values.map((v) => `        - ${v}`).join('\n')}`;
      break;
    }
    case 'range': {
      const parts = [];
      if (isNum(i.min)) parts.push(`  - min(${col}) >= ${Number(i.min)}`);
      if (isNum(i.max)) parts.push(`  - max(${col}) <= ${Number(i.max)}`);
      check = parts.join('\n');
      break;
    }
    case 'freshness': {
      const h = Number(i.maxAgeHours);
      const dur = h % 24 === 0 ? `${h / 24}d` : `${h}h`;
      check = `  - freshness(${col}) < ${dur}`;
      break;
    }
    case 'row_count': check = `  - row_count > ${Number(i.minRows)}`; break;
    case 'referential':
      return { errors: [], yaml: `# SodaCL has no built-in referential check; use a failed-rows query check:\nchecks for ${table}:\n  - failed rows:\n      name: Orphan ${col} values\n      fail query: |\n        SELECT child.* FROM ${table} AS child\n        LEFT JOIN ${String(i.refTable).trim()} AS parent\n          ON child.${col} = parent.${String(i.refColumn).trim()}\n        WHERE child.${col} IS NOT NULL AND parent.${String(i.refColumn).trim()} IS NULL\n` };
    default: check = '';
  }
  return { errors: [], yaml: `checks for ${table}:\n${check}\n` };
}
