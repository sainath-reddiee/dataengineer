// SQL Pivot / Unpivot generator. Pure, no I/O.
// Snowflake & BigQuery get native PIVOT/UNPIVOT; Postgres (and the
// portable fallback) gets conditional aggregation / UNION ALL, which
// works everywhere and is what most dbt models end up shipping.

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/;
const AGGS = ['SUM', 'COUNT', 'AVG', 'MIN', 'MAX'];

export function parseList(text) {
  return String(text ?? '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
}

function quoteIdent(name, dialect) {
  const q = dialect === 'bigquery' ? '`' : '"';
  return name.split('.').map((p) => `${q}${p}${q}`).join('.');
}
function sqlLiteral(v) {
  if (/^-?\d+(\.\d+)?$/.test(v)) return v;
  return `'${v.replace(/'/g, "''")}'`;
}
function aliasFor(v) {
  return v.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'value';
}

export function generatePivot(input = {}) {
  const errors = [];
  const warnings = [];
  const mode = input.mode === 'unpivot' ? 'unpivot' : 'pivot';
  const dialect = ['snowflake', 'bigquery', 'postgres'].includes(input.dialect) ? input.dialect : 'snowflake';
  const table = String(input.table ?? '').trim();
  const rowKeys = parseList(input.rowKeys);
  const agg = AGGS.includes(String(input.agg ?? '').toUpperCase()) ? String(input.agg).toUpperCase() : 'SUM';
  if (!IDENT.test(table)) errors.push('Source table must be a plain identifier (schema.table is fine).');
  rowKeys.forEach((k) => { if (!IDENT.test(k)) errors.push(`Row key "${k}" is not a plain column name.`); });

  if (mode === 'pivot') {
    const pivotColumn = String(input.pivotColumn ?? '').trim();
    const valueColumn = String(input.valueColumn ?? '').trim();
    const values = parseList(input.values);
    if (!IDENT.test(pivotColumn)) errors.push('Pivot column must be a plain column name.');
    if (agg !== 'COUNT' && !IDENT.test(valueColumn)) errors.push('Value column must be a plain column name.');
    if (!values.length) errors.push('List at least one pivot value (e.g. Q1, Q2, Q3, Q4).');
    if (values.length > 50) warnings.push(`${values.length} pivot values means ${values.length} output columns — check the consumer really wants a column per value; a long table plus BI-side pivot is often kinder.`);
    if (new Set(values.map(aliasFor)).size !== values.length) errors.push('Two pivot values collapse to the same column alias after sanitising — rename one.');
    if (errors.length) return { errors, warnings };
    warnings.push('PIVOT value lists are static in every dialect here: a new category in the data will not appear as a column until you add it. That is a feature for contracts, a bug for exploration.');
    const measure = agg === 'COUNT' ? 'COUNT(*)' : `${agg}(${valueColumn})`;
    let sql;
    if (dialect === 'postgres') {
      const cols = values.map((v) => `  ${agg === 'COUNT' ? `COUNT(*) FILTER (WHERE ${pivotColumn} = ${sqlLiteral(v)})` : `${agg}(${valueColumn}) FILTER (WHERE ${pivotColumn} = ${sqlLiteral(v)})`} AS ${aliasFor(v)}`);
      sql = `SELECT\n${[...rowKeys.map((k) => `  ${k}`), ...cols].join(',\n')}\nFROM ${table}\n${rowKeys.length ? `GROUP BY ${rowKeys.join(', ')}\nORDER BY ${rowKeys.join(', ')}` : ''};`;
    } else if (dialect === 'bigquery') {
      sql = `SELECT *\nFROM (\n  SELECT ${[...rowKeys, pivotColumn, valueColumn || '1 AS _n'].join(', ')}\n  FROM ${table}\n)\nPIVOT (${measure} FOR ${pivotColumn} IN (${values.map((v) => `${sqlLiteral(v)} AS ${aliasFor(v)}`).join(', ')}))\n${rowKeys.length ? `ORDER BY ${rowKeys.join(', ')}` : ''};`;
    } else {
      sql = `SELECT ${[...rowKeys, ...values.map(aliasFor)].join(', ')}\nFROM ${table}\nPIVOT (${measure} FOR ${pivotColumn} IN (${values.map(sqlLiteral).join(', ')}))\n  AS p (${[...rowKeys, ...values.map(aliasFor)].join(', ')})\n${rowKeys.length ? `ORDER BY ${rowKeys.join(', ')}` : ''};`;
    }
    // Portable CASE fallback, always offered: it is the version that
    // survives a dialect migration and reads well in dbt.
    const caseCols = values.map((v) => `  ${agg}(CASE WHEN ${pivotColumn} = ${sqlLiteral(v)} THEN ${agg === 'COUNT' ? '1' : valueColumn} END) AS ${aliasFor(v)}`);
    const caseSql = `SELECT\n${[...rowKeys.map((k) => `  ${k}`), ...caseCols].join(',\n')}\nFROM ${table}\n${rowKeys.length ? `GROUP BY ${rowKeys.join(', ')}\nORDER BY ${rowKeys.join(', ')}` : ''};`;
    const dbtSql = `{# dbt_utils.pivot — column list can be queried at compile time with get_column_values #}\nSELECT\n  ${rowKeys.join(',\n  ')}${rowKeys.length ? ',' : ''}\n  {{ dbt_utils.pivot('${pivotColumn}', dbt_utils.get_column_values(ref('your_model'), '${pivotColumn}'), agg='${agg.toLowerCase()}', then_value='${agg === 'COUNT' ? '1' : valueColumn}') }}\nFROM {{ ref('your_model') }}\n${rowKeys.length ? `GROUP BY ${rowKeys.join(', ')}` : ''}`;
    return { errors, warnings, sql, caseSql, dbtSql, outputColumns: [...rowKeys, ...values.map(aliasFor)] };
  }

  // UNPIVOT
  const valueColumns = parseList(input.valueColumns);
  const nameColumn = String(input.nameColumn ?? 'metric').trim() || 'metric';
  const valueName = String(input.valueName ?? 'value').trim() || 'value';
  valueColumns.forEach((c) => { if (!IDENT.test(c)) errors.push(`Value column "${c}" is not a plain column name.`); });
  if (valueColumns.length < 2) errors.push('List at least two value columns to unpivot.');
  if (!IDENT.test(nameColumn) || !IDENT.test(valueName)) errors.push('Name/value output columns must be plain identifiers.');
  if (errors.length) return { errors, warnings };
  warnings.push('UNPIVOT drops rows where the value is NULL in Snowflake and BigQuery (BigQuery: INCLUDE NULLS keeps them). Decide which you want before someone reconciles totals.');
  let sql;
  if (dialect === 'snowflake') {
    sql = `SELECT ${[...rowKeys, nameColumn, valueName].join(', ')}\nFROM ${table}\nUNPIVOT (${valueName} FOR ${nameColumn} IN (${valueColumns.join(', ')}))\n${rowKeys.length ? `ORDER BY ${rowKeys.join(', ')}, ${nameColumn}` : ''};`;
  } else if (dialect === 'bigquery') {
    sql = `SELECT ${[...rowKeys, nameColumn, valueName].join(', ')}\nFROM ${table}\nUNPIVOT (${valueName} FOR ${nameColumn} IN (${valueColumns.join(', ')}))\n${rowKeys.length ? `ORDER BY ${rowKeys.join(', ')}, ${nameColumn}` : ''};`;
  } else {
    sql = valueColumns.map((c) => `SELECT ${[...rowKeys, `'${c}' AS ${nameColumn}`, `${c} AS ${valueName}`].join(', ')} FROM ${table} WHERE ${c} IS NOT NULL`).join('\nUNION ALL\n') + ';';
  }
  return { errors, warnings, sql, caseSql: null, dbtSql: `{# dbt_utils.unpivot #}\n{{ dbt_utils.unpivot(ref('your_model'), cast_to='numeric', exclude=[${rowKeys.map((k) => `'${k}'`).join(', ')}]) }}` , outputColumns: [...rowKeys, nameColumn, valueName] };
}
