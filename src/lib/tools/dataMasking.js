// Data masking SQL generator — pure engine.
// Column list + strategy per column -> masking SELECT expressions per dialect,
// plus Snowflake CREATE MASKING POLICY DDL with role-conditional unmasking
// and the ALTER TABLE ... SET MASKING POLICY wiring. Hashing is labelled
// honestly: unsalted hashes of low-entropy values are reversible by lookup.

export const MASKING_STRATEGIES = [
  { id: 'hash', label: 'Hash (SHA-256, joinable)' },
  { id: 'partial-email', label: 'Partial — email (a***@domain)' },
  { id: 'partial-phone', label: 'Partial — phone (last 4)' },
  { id: 'partial', label: 'Partial — keep first/last char' },
  { id: 'redact', label: 'Redact (constant ***)' },
  { id: 'nullify', label: 'Nullify' },
  { id: 'date-year', label: 'Date — truncate to year' },
  { id: 'numeric-bucket', label: 'Numeric — round to bucket' },
];
export const MASKING_DIALECTS = ['snowflake', 'bigquery', 'postgres', 'duckdb', 'redshift'];

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const QUALIFIED = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*){0,2}$/;

export function parseMaskingColumns(text) {
  const errors = []; const columns = [];
  String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).forEach((line, i) => {
    const parts = line.split(/[,:]/).map((p) => p.trim());
    const [name, type = 'string', strategy = 'hash'] = parts;
    if (!IDENT.test(name || '')) { errors.push(`Line ${i + 1}: "${name}" is not a plain column name.`); return; }
    if (!MASKING_STRATEGIES.some((s) => s.id === strategy)) {
      errors.push(`Line ${i + 1}: unknown strategy "${strategy}" for ${name}. Use one of: ${MASKING_STRATEGIES.map((s) => s.id).join(', ')}.`);
      return;
    }
    columns.push({ name, type: type.toLowerCase(), strategy });
  });
  if (!columns.length && !errors.length) errors.push('Give at least one column, one per line: name, type, strategy.');
  return { columns, errors };
}

function expression(col, dialect, salt) {
  const c = col.name;
  const str = (x) => (dialect === 'bigquery' ? `CAST(${x} AS STRING)` : `CAST(${x} AS VARCHAR)`);
  const saltExpr = salt ? `'${salt.replace(/'/g, "''")}' || ` : '';
  switch (col.strategy) {
    case 'hash':
      if (dialect === 'snowflake') return `SHA2(${saltExpr}${str(c)}, 256)`;
      if (dialect === 'bigquery') return `TO_HEX(SHA256(${salt ? `CONCAT('${salt.replace(/'/g, "''")}', ` : ''}${str(c)}${salt ? ')' : ''}))`;
      if (dialect === 'postgres' || dialect === 'duckdb') return `encode(sha256((${saltExpr}${str(c)})::bytea), 'hex')`;
      return `SHA2(${saltExpr}${str(c)}, 256)`; // redshift
    case 'partial-email':
      if (dialect === 'bigquery') return `CONCAT(LEFT(${c}, 1), '***@', SPLIT(${c}, '@')[SAFE_OFFSET(1)])`;
      return `LEFT(${c}, 1) || '***@' || SPLIT_PART(${c}, '@', 2)`;
    case 'partial-phone':
      return `'***-***-' || RIGHT(REGEXP_REPLACE(${str(c)}, '[^0-9]', ''), 4)`;
    case 'partial':
      return `LEFT(${str(c)}, 1) || '***' || RIGHT(${str(c)}, 1)`;
    case 'redact':
      return col.type.includes('int') || col.type.includes('number') || col.type === 'numeric' ? '0' : `'***'`;
    case 'nullify':
      return 'NULL';
    case 'date-year':
      if (dialect === 'bigquery') return `DATE_TRUNC(${c}, YEAR)`;
      if (dialect === 'postgres' || dialect === 'duckdb') return `date_trunc('year', ${c})`;
      return `DATE_TRUNC('YEAR', ${c})`;
    case 'numeric-bucket':
      return `ROUND(${c} / 1000) * 1000`;
    default:
      return c;
  }
}

const SNOWFLAKE_TYPE = (t) => {
  if (/int/.test(t)) return 'NUMBER';
  if (/number|numeric|decimal|float|double/.test(t)) return 'NUMBER';
  if (/date/.test(t) && !/time/.test(t)) return 'DATE';
  if (/timestamp|datetime/.test(t)) return 'TIMESTAMP_NTZ';
  if (/bool/.test(t)) return 'BOOLEAN';
  return 'STRING';
};

export function generateMasking(input = {}) {
  const v = {
    table: 'analytics.customers', dialect: 'snowflake',
    columnsText: 'email, string, partial-email\nphone, string, partial-phone\naadhaar_no, string, hash\ndate_of_birth, date, date-year\nannual_income, number, numeric-bucket',
    unmaskRoles: 'PII_UNMASK', salt: '', policySchema: 'governance', ...input,
  };
  const errors = []; const warnings = [];
  if (!QUALIFIED.test(String(v.table || '').trim())) errors.push('Table must be a plain (optionally qualified) identifier, e.g. analytics.customers.');
  if (!MASKING_DIALECTS.includes(v.dialect)) errors.push(`Dialect must be one of: ${MASKING_DIALECTS.join(', ')}.`);
  const { columns, errors: colErrors } = parseMaskingColumns(v.columnsText);
  errors.push(...colErrors);
  const roles = String(v.unmaskRoles || '').split(',').map((r) => r.trim().toUpperCase()).filter(Boolean);
  roles.forEach((r) => { if (!IDENT.test(r)) errors.push(`Role "${r}" is not a plain role name.`); });
  if (v.dialect === 'snowflake' && !roles.length) warnings.push('No unmask role given: the policy masks for everyone, including you. Add the role that may see raw values (granted sparingly, audited).');
  if (errors.length) return { errors, warnings };

  const table = String(v.table).trim();
  const salt = String(v.salt || '').trim();
  const exprs = columns.map((col) => ({ ...col, expr: expression(col, v.dialect, salt) }));
  const selectSql = [
    '-- Masked projection (ad-hoc / view definition).',
    '-- Replace the * with your non-sensitive columns, or list them explicitly.',
    'SELECT',
    '  * EXCLUDE (' + columns.map((c) => c.name).join(', ') + '),',
    exprs.map((e) => `  ${e.expr} AS ${e.name}`).join(',\n'),
    `FROM ${table};`,
  ].join('\n');
  const selectNote = v.dialect === 'snowflake' || v.dialect === 'duckdb'
    ? '* EXCLUDE is supported in Snowflake and DuckDB.'
    : `* EXCLUDE is Snowflake/DuckDB syntax — in ${v.dialect}, list the non-sensitive columns explicitly instead of the * EXCLUDE line.`;

  let policyDdl = null;
  if (v.dialect === 'snowflake') {
    const schema = QUALIFIED.test(String(v.policySchema || '')) ? String(v.policySchema).trim() : 'governance';
    const roleCheck = roles.length
      ? roles.map((r) => `IS_ROLE_IN_SESSION('${r}')`).join(' OR ')
      : 'FALSE';
    const blocks = exprs.map((e) => {
      const sfType = SNOWFLAKE_TYPE(e.type);
      const policy = `${schema}.mask_${e.name}`;
      // Policy body must return the column type: wrap string masks for non-string columns.
      const masked = sfType === 'STRING' || e.strategy === 'nullify' || e.strategy === 'date-year' || e.strategy === 'numeric-bucket' || e.strategy === 'redact'
        ? e.expr.replace(new RegExp(`\\b${e.name}\\b`, 'g'), 'val')
        : `CAST(${e.expr.replace(new RegExp(`\\b${e.name}\\b`, 'g'), 'val')} AS ${sfType})`;
      return [
        `CREATE OR REPLACE MASKING POLICY ${policy} AS (val ${sfType}) RETURNS ${sfType} ->`,
        `  CASE WHEN ${roleCheck} THEN val`,
        `       ELSE ${masked}`,
        '  END;',
        `ALTER TABLE ${table} ALTER COLUMN ${e.name} SET MASKING POLICY ${policy};`,
      ].join('\n');
    });
    policyDdl = [
      '-- Snowflake dynamic masking: policy + column wiring.',
      '-- The policy return type must match the column type exactly.',
      '-- IS_ROLE_IN_SESSION checks primary AND secondary roles; CURRENT_ROLE()',
      '-- would miss a user who activated the unmask role as a secondary role.',
      '',
      blocks.join('\n\n'),
      '',
      '-- Verify who sees what (run as each role):',
      `-- SELECT ${columns[0].name} FROM ${table} LIMIT 5;`,
      '-- Remove with: ALTER TABLE ' + table + ' ALTER COLUMN <col> UNSET MASKING POLICY;',
    ].join('\n');
  }

  if (columns.some((c) => c.strategy === 'hash') && !salt) {
    warnings.push('Unsalted SHA-256 of low-entropy values (phone, Aadhaar, email) is reversible by dictionary lookup — anyone can hash candidate values and match. Add a secret salt held outside the warehouse, or use a keyed tokenisation service. Hashing still helps joins/dedup without exposing raw values in reports.');
  }
  if (salt) warnings.push('Salt is embedded in the generated SQL as a literal. In production, inject it from a secret store / session variable and never commit it with the DDL.');
  if (columns.some((c) => c.strategy.startsWith('partial'))) {
    warnings.push('Partial masking leaks structure (domain, last 4 digits, first letter). Combined with other columns it can re-identify people in small groups — check k-anonymity before sharing extracts.');
  }
  warnings.push('Masking is presentation-layer protection: anyone with access to the raw table, a clone, Time Travel or the underlying files still sees real values. Pair it with RBAC, row-access policies and audit logging.');

  return {
    errors: [], warnings, columns: exprs, selectSql, selectNote, policyDdl,
    dialectNote: {
      snowflake: 'Snowflake masking policies evaluate at query time per role — the stored data is untouched.',
      bigquery: 'BigQuery equivalent is column-level security with policy tags + data masking policies in Dataplex; the expressions below are for views/exports.',
      postgres: 'Postgres has no native column masking policy: put these expressions in a view and revoke SELECT on the base table.',
      duckdb: 'DuckDB: use the masked projection as a view for sharing; there is no role-based policy layer.',
      redshift: 'Redshift dynamic data masking policies exist (CREATE MASKING POLICY); syntax differs from Snowflake — the expressions below are portable, the policy wrapper is not generated here.',
    }[v.dialect],
  };
}

export const MASKING_PRESETS = [
  { label: 'Customer PII (Snowflake policy)', v: { table: 'analytics.customers', dialect: 'snowflake', unmaskRoles: 'PII_UNMASK', salt: '', policySchema: 'governance', columnsText: 'email, string, partial-email\nphone, string, partial-phone\naadhaar_no, string, hash\ndate_of_birth, date, date-year\nannual_income, number, numeric-bucket' } },
  { label: 'Shareable extract (hash + redact)', v: { table: 'analytics.orders', dialect: 'snowflake', unmaskRoles: '', salt: '', policySchema: 'governance', columnsText: 'customer_email, string, hash\ncustomer_name, string, redact\ndelivery_address, string, redact' } },
  { label: 'Postgres view masking', v: { table: 'public.users', dialect: 'postgres', unmaskRoles: '', salt: '', policySchema: 'governance', columnsText: 'email, string, partial-email\nssn, string, hash\nsalary, number, numeric-bucket' } },
];
