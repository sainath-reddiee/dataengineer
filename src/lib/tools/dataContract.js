// Data contract generator (T3 · F9): schema + owner + SLA + quality rules
// -> ODCS-style contract YAML plus dbt and Soda enforcement stubs. The
// contract is only useful if something enforces it, so all three ship.
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const list = (s) => String(s || '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
const yamlStr = (s) => (/^[A-Za-z0-9_.\- ]+$/.test(s) ? s : JSON.stringify(s));

export function generateDataContract(v = {}) {
  const errors = [];
  const name = String(v.name || '').trim();
  const owner = String(v.owner || '').trim();
  const table = String(v.table || '').trim();
  const version = String(v.version || '1.0.0').trim();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) errors.push('Contract name must be kebab-case (e.g. orders-daily).');
  if (!owner) errors.push('Owner is required — a contract without an owner is a wish.');
  if (!/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)?$/.test(table)) errors.push('Table must be table or schema.table using plain identifiers.');
  if (!/^\d+\.\d+\.\d+$/.test(version)) errors.push('Version must be semver-like, e.g. 1.0.0.');
  const freshness = v.freshnessSlaHours === '' || v.freshnessSlaHours == null ? null : Number(v.freshnessSlaHours);
  const rowMin = v.rowCountMin === '' || v.rowCountMin == null ? null : Number(v.rowCountMin);
  if (freshness != null && !(freshness > 0)) errors.push('Freshness SLA must be above zero hours, or blank.');
  if (rowMin != null && !(rowMin >= 0)) errors.push('Minimum row count must be 0 or more, or blank.');

  const columns = [];
  for (const line of String(v.schemaColumns || '').split('\n').map((x) => x.trim()).filter(Boolean)) {
    const parts = line.split(':').map((x) => x.trim());
    if (parts.length < 2 || !IDENT.test(parts[0]) || !parts[1]) { errors.push(`Schema line must be "column: type" or "column: type: required" — got "${line}".`); continue; }
    columns.push({ name: parts[0], type: parts[1], required: /^required$/i.test(parts[2] || '') });
  }
  if (!columns.length && !errors.length) errors.push('Add at least one schema column (one per line: column: type).');
  const notNull = list(v.notNullColumns); const unique = list(v.uniqueColumns);
  for (const c of [...notNull, ...unique]) if (!IDENT.test(c)) errors.push(`"${c}" is not a plain column identifier.`);
  const consumers = list(v.consumers);
  if (errors.length) return { errors };

  const model = table.split('.').pop();
  const contract = [
    '# ODCS-style data contract — adapt field names to your contract standard/tooling.',
    'apiVersion: v3.0.0',
    'kind: DataContract',
    `id: ${name}`,
    `name: ${name}`,
    `version: ${version}`,
    'status: active',
    `domain: ${yamlStr(String(v.domain || 'analytics').trim() || 'analytics')}`,
    'owner:',
    `  team: ${yamlStr(owner)}`,
    ...(consumers.length ? ['consumers:', ...consumers.map((c) => `  - ${yamlStr(c)}`)] : []),
    'schema:',
    `  - name: ${model}`,
    `    physicalName: ${table}`,
    '    properties:',
    ...columns.flatMap((c) => [
      `      - name: ${c.name}`,
      `        logicalType: ${yamlStr(c.type)}`,
      `        required: ${c.required || notNull.includes(c.name)}`,
      ...(unique.includes(c.name) ? ['        unique: true'] : []),
    ]),
    'slaProperties:',
    ...(freshness != null ? [`  - property: freshness`, `    value: ${freshness}`, '    unit: hours'] : []),
    ...(rowMin != null ? [`  - property: rowCountMin`, `    value: ${rowMin}`] : []),
    `classification: ${yamlStr(String(v.classification || 'internal').trim() || 'internal')}`,
    '',
  ].join('\n');

  const dbt = [
    '# dbt stub — paste under models: in schema.yml',
    'models:',
    `  - name: ${model}`,
    '    config:',
    '      contract:',
    '        enforced: true',
    '    columns:',
    ...columns.flatMap((c) => [
      `      - name: ${c.name}`,
      `        data_type: ${c.type}`,
      ...((notNull.includes(c.name) || unique.includes(c.name)) ? [
        '        tests:',
        ...(notNull.includes(c.name) ? ['          - not_null'] : []),
        ...(unique.includes(c.name) ? ['          - unique'] : []),
      ] : []),
    ]),
    '',
  ].join('\n');

  const soda = [
    `checks for ${table}:`,
    ...(rowMin != null ? [`  - row_count >= ${rowMin}`] : []),
    ...(freshness != null ? [`  # freshness: set your timestamp column, e.g.`, `  # - freshness(updated_at) < ${freshness}h`] : []),
    ...notNull.map((c) => `  - missing_count(${c}) = 0`),
    ...unique.map((c) => `  - duplicate_count(${c}) = 0`),
    '  - schema:',
    '      fail:',
    '        when required column missing:',
    ...columns.filter((c) => c.required).map((c) => `          - ${c.name}`),
    '',
  ].join('\n');
  return { errors: [], name, table, columnCount: columns.length, contractYaml: contract, dbtYaml: dbt, sodaYaml: soda };
}
