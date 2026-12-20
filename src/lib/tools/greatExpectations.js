// Great Expectations suite generator (T3 · F7): form -> expectation suite
// JSON + checkpoint skeleton + SodaCL equivalent for comparison intent.
// Emits documented expectation types only; thresholds are the user's.
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const list = (s) => String(s || '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
function parsePairs(text, errors, label) {
  const out = [];
  for (const line of String(text || '').split('\n').map((x) => x.trim()).filter(Boolean)) {
    const i = line.indexOf(':');
    if (i < 0) { errors.push(`${label}: each line must be "column: values" — got "${line}".`); continue; }
    out.push({ column: line.slice(0, i).trim(), rest: line.slice(i + 1).trim() });
  }
  return out;
}

export function generateGreatExpectations(v = {}) {
  const errors = [];
  const suiteName = String(v.suiteName || '').trim();
  const table = String(v.table || '').trim();
  if (!/^[A-Za-z0-9_.-]+$/.test(suiteName)) errors.push('Suite name is required (letters, numbers, _ . -).');
  if (!/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)?$/.test(table)) errors.push('Table must be table or schema.table using plain identifiers.');
  const notNull = list(v.notNullColumns); const unique = list(v.uniqueColumns);
  for (const c of [...notNull, ...unique]) if (!IDENT.test(c)) errors.push(`"${c}" is not a plain column identifier.`);
  const schema = parsePairs(v.schemaColumns, errors, 'Schema');
  for (const s of schema) if (!IDENT.test(s.column)) errors.push(`Schema column "${s.column}" is not a plain identifier.`);
  const accepted = parsePairs(v.acceptedValues, errors, 'Accepted values');
  const ranges = parsePairs(v.ranges, errors, 'Ranges');
  const rowMin = v.rowCountMin === '' || v.rowCountMin == null ? null : Number(v.rowCountMin);
  const rowMax = v.rowCountMax === '' || v.rowCountMax == null ? null : Number(v.rowCountMax);
  if ((rowMin != null && !(rowMin >= 0)) || (rowMax != null && !(rowMax >= 0))) errors.push('Row-count bounds must be numbers of 0 or more.');
  if (rowMin != null && rowMax != null && rowMax < rowMin) errors.push('Row-count maximum is below the minimum.');
  if (errors.length) return { errors };

  const expectations = [];
  const add = (expectation_type, kwargs, note) => expectations.push({ expectation_type, kwargs, meta: { notes: note } });
  if (rowMin != null || rowMax != null) add('expect_table_row_count_to_be_between', { min_value: rowMin, max_value: rowMax }, 'Load produced a plausible number of rows');
  for (const s of schema) add('expect_column_to_exist', { column: s.column }, `Schema contract (${s.rest})`);
  for (const c of notNull) add('expect_column_values_to_not_be_null', { column: c }, 'Grain/key column must be populated');
  for (const c of unique) add('expect_column_values_to_be_unique', { column: c }, 'Grain must not duplicate');
  for (const a of accepted) {
    const values = a.rest.split(',').map((x) => x.trim()).filter(Boolean)
      .map((x) => (/^-?\d+(\.\d+)?$/.test(x) ? Number(x) : x.replace(/^'(.*)'$/, '$1')));
    if (!values.length) { errors.push(`Accepted values for ${a.column} are empty.`); continue; }
    add('expect_column_values_to_be_in_set', { column: a.column, value_set: values }, 'Domain values only');
  }
  for (const r of ranges) {
    const m = r.rest.match(/^(-?[\d.]+)\s*(?:-|to)\s*(-?[\d.]+)$/);
    if (!m) { errors.push(`Range for ${r.column} must look like "0-100" — got "${r.rest}".`); continue; }
    add('expect_column_values_to_be_between', { column: r.column, min_value: Number(m[1]), max_value: Number(m[2]) }, 'Plausible value range');
  }
  if (errors.length) return { errors };
  if (!expectations.length) return { errors: ['Add at least one check: row count, schema, not-null, unique, accepted values or a range.'] };

  const suite = { expectation_suite_name: suiteName, data_asset_type: null, expectations, meta: { generated_by: 'DataEngineer Hub Great Expectations Suite Generator', table } };
  const checkpoint = [
    '# Checkpoint skeleton — adapt datasource/asset names to your GX context.',
    '# Names vary by Great Expectations version; verify against your installed docs.',
    'name: ' + suiteName + '_checkpoint',
    'validations:',
    '  - batch_request:',
    '      datasource_name: my_datasource',
    '      data_asset_name: ' + table.split('.').pop(),
    '    expectation_suite_name: ' + suiteName,
    '',
  ].join('\n');
  const soda = ['checks for ' + table + ':'];
  if (rowMin != null) soda.push(`  - row_count >= ${rowMin}`);
  for (const c of notNull) soda.push(`  - missing_count(${c}) = 0`);
  for (const c of unique) soda.push(`  - duplicate_count(${c}) = 0`);
  for (const a of accepted) soda.push(`  - invalid_count(${a.column}) = 0:`, '      valid values: [' + a.rest + ']');
  return {
    errors: [], suiteName, table, expectationCount: expectations.length,
    suiteJson: JSON.stringify(suite, null, 2), checkpointYaml: checkpoint,
    sodaYaml: soda.join('\n') + '\n',
  };
}
