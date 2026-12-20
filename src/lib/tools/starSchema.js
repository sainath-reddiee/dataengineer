// Star schema / dimensional model generator. Pure, no I/O.
// Grain is a required input on purpose: declaring "one row per ___"
// before columns exist is the modelling lesson this tool teaches.

export function parseMeasures(text) {
  return String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
    const [name = '', type = 'numeric', agg = 'sum'] = line.split(',').map((s) => s.trim());
    return { name, type: type.toLowerCase(), agg: agg.toLowerCase() };
  });
}
export function parseDimensions(text) {
  // name: attr1, attr2, attr3   (one dimension per line)
  return String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
    const idx = line.indexOf(':');
    const name = (idx === -1 ? line : line.slice(0, idx)).trim();
    const attrs = idx === -1 ? [] : line.slice(idx + 1).split(',').map((s) => s.trim()).filter(Boolean);
    return { name, attrs };
  });
}

const TYPES = {
  snowflake: { numeric: 'NUMBER(18,2)', integer: 'NUMBER(18,0)', string: 'VARCHAR', date: 'DATE', timestamp: 'TIMESTAMP_NTZ', boolean: 'BOOLEAN', key: 'NUMBER(18,0)' },
  postgres: { numeric: 'NUMERIC(18,2)', integer: 'BIGINT', string: 'TEXT', date: 'DATE', timestamp: 'TIMESTAMP', boolean: 'BOOLEAN', key: 'BIGINT' },
  bigquery: { numeric: 'NUMERIC', integer: 'INT64', string: 'STRING', date: 'DATE', timestamp: 'TIMESTAMP', boolean: 'BOOL', key: 'INT64' },
};
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function generateStarSchema(input = {}) {
  const errors = [];
  const warnings = [];
  const dialect = TYPES[input.dialect] ? input.dialect : 'snowflake';
  const t = TYPES[dialect];
  const factName = String(input.factName ?? '').trim();
  const grain = String(input.grain ?? '').trim();
  const measures = parseMeasures(input.measures);
  const dimensions = parseDimensions(input.dimensions);
  if (!IDENT.test(factName)) errors.push('Fact table name must be a plain identifier (e.g. fct_orders).');
  if (!grain) errors.push('Declare the grain first: "one row per …" (e.g. one row per order line). Every measure and dimension must be true at that grain.');
  if (!measures.length) errors.push('Add at least one measure, one per line: name, type, aggregation (e.g. revenue, numeric, sum).');
  if (!dimensions.length) errors.push('Add at least one dimension: name: attr1, attr2 (e.g. customer: customer_name, segment, country).');
  measures.forEach((m) => {
    if (!IDENT.test(m.name)) errors.push(`Measure "${m.name}" is not a plain identifier.`);
    if (!['sum', 'count', 'avg', 'min', 'max', 'none'].includes(m.agg)) errors.push(`Measure ${m.name}: aggregation must be sum/count/avg/min/max/none.`);
    if (m.agg === 'avg') warnings.push(`${m.name} is an average — store numerator and denominator (sum + count) in the fact and divide at query time, or rollups will average averages.`);
    if (m.agg === 'none') warnings.push(`${m.name} is non-additive (agg=none) — document which dimensions it can and cannot roll up across.`);
  });
  dimensions.forEach((d) => {
    if (!IDENT.test(d.name)) errors.push(`Dimension "${d.name}" is not a plain identifier.`);
    d.attrs.forEach((a) => { if (!IDENT.test(a)) errors.push(`Attribute "${a}" on ${d.name} is not a plain identifier.`); });
  });
  if (dimensions.length > 15) warnings.push(`${dimensions.length} dimensions is a lot — check for degenerate/flag dimensions that belong as fact columns or a junk dimension.`);
  if (errors.length) return { errors, warnings };

  const dimTable = (d) => `dim_${d.name}`;
  const dimDdl = dimensions.map((d) => `CREATE TABLE ${dimTable(d)} (
  ${d.name}_key ${t.key} NOT NULL,          -- surrogate key
  ${d.name}_id ${t.string} NOT NULL,        -- natural/business key
${d.attrs.map((a) => `  ${a} ${t.string},`).join('\n')}
  effective_from ${t.date} NOT NULL,
  effective_to ${t.date},
  is_current ${t.boolean} NOT NULL
);`).join('\n\n');
  const factDdl = `-- Grain: one row per ${grain}
CREATE TABLE ${factName} (
${dimensions.map((d) => `  ${d.name}_key ${t.key} NOT NULL,`).join('\n')}
  date_key ${t.integer} NOT NULL,           -- YYYYMMDD into dim_date
${measures.map((m) => `  ${m.name} ${t[m.type] ?? t.numeric},`).join('\n')}
  loaded_at ${t.timestamp} NOT NULL
);`;
  const ddl = `${dimDdl}\n\n${factDdl}\n\n-- Unknown-member rows so fact FKs never dangle:\n${dimensions.map((d) => `INSERT INTO ${dimTable(d)} (${d.name}_key, ${d.name}_id, effective_from, is_current) VALUES (-1, 'UNKNOWN', DATE '1900-01-01', TRUE);`).join('\n')}`;
  const dbtYaml = `version: 2\nmodels:\n  - name: ${factName}\n    description: "Grain: one row per ${grain}"\n    columns:\n${dimensions.map((d) => `      - name: ${d.name}_key\n        tests: [not_null, { relationships: { to: ref('${dimTable(d)}'), field: ${d.name}_key } }]`).join('\n')}\n${measures.map((m) => `      - name: ${m.name}\n        description: "Measure, default aggregation: ${m.agg}"`).join('\n')}\n${dimensions.map((d) => `  - name: ${dimTable(d)}\n    columns:\n      - name: ${d.name}_key\n        tests: [unique, not_null]`).join('\n')}`;
  const exampleQuery = `SELECT d.${dimensions[0].attrs[0] ?? `${dimensions[0].name}_id`},\n       ${measures.filter((m) => m.agg !== 'none').map((m) => `${m.agg.toUpperCase()}(f.${m.name}) AS ${m.name}`).join(',\n       ') || 'COUNT(*) AS rows'}\nFROM ${factName} f\nJOIN ${dimTable(dimensions[0])} d ON d.${dimensions[0].name}_key = f.${dimensions[0].name}_key\nGROUP BY 1\nORDER BY 2 DESC;`;
  return { errors, warnings, ddl, dbtYaml, exampleQuery, measures, dimensions };
}
