// G5: Data dictionary generator. Takes parsed tables (from the T1
// src/lib/ddlParse.js parseDDL — injected by the page so this core stays
// pure and testable) and emits three artefacts from the same source:
// Markdown dictionary with description slots, CSV for spreadsheet/catalog
// import, and a dbt schema.yml skeleton with not_null/unique tests derived
// from the declared constraints. Column COMMENTs in the DDL become the
// descriptions; blank slots are marked TODO, never filled with invented
// business meaning.

const yamlString = (v) => {
  const s = String(v);
  return /[:#\-?,\[\]{}&*!|>'"%@`]|^\s|\s$/.test(s) || s === ''
    ? `'${s.replace(/'/g, "''")}'`
    : s;
};

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const mdCell = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

// Normalise one parsed table into dictionary rows.
export function dictionaryRows(table) {
  const fkByColumn = new Map();
  for (const fk of table.foreignKeys || []) {
    (fk.columns || []).forEach((c, i) => {
      fkByColumn.set(c.toLowerCase(), {
        refTable: fk.refTable,
        refColumn: (fk.refColumns || [])[i] || (fk.refColumns || [])[0] || '',
        inferred: Boolean(fk.inferred),
      });
    });
  }
  const pk = new Set((table.primaryKey || []).map((c) => c.toLowerCase()));
  return (table.columns || []).map((col) => {
    const fk = fkByColumn.get(col.name.toLowerCase()) || null;
    const keys = [];
    if (col.primaryKey || pk.has(col.name.toLowerCase())) keys.push('PK');
    if (fk) keys.push(fk.inferred ? 'FK (inferred)' : 'FK');
    if (col.unique && !keys.includes('PK')) keys.push('Unique');
    return {
      table: table.qualified || table.name,
      column: col.name,
      type: col.type || '',
      nullable: col.nullable === false ? 'No' : 'Yes',
      keys: keys.join(', '),
      references: fk ? `${fk.refTable}${fk.refColumn ? `.${fk.refColumn}` : ''}` : '',
      default: col.default ?? '',
      description: col.comment || '',
    };
  });
}

export function buildDictionary(tables) {
  const errors = [];
  const warnings = [];
  if (!tables?.length) {
    return { errors: ['No tables parsed — paste CREATE TABLE DDL first.'], warnings };
  }
  const allRows = tables.flatMap(dictionaryRows);
  const undocumented = allRows.filter((r) => !r.description).length;
  if (undocumented) {
    warnings.push(`${undocumented} of ${allRows.length} columns have no COMMENT in the DDL — their description slots are marked TODO. A dictionary with invented descriptions is worse than one with honest gaps.`);
  }
  const inferredFks = allRows.filter((r) => r.keys.includes('inferred')).length;
  if (inferredFks) {
    warnings.push(`${inferredFks} foreign key(s) were inferred from column naming, not declared in the DDL — labelled "(inferred)" everywhere. Verify before publishing.`);
  }

  const markdownParts = ['# Data dictionary', ''];
  for (const table of tables) {
    const rows = dictionaryRows(table);
    markdownParts.push(`## ${table.qualified || table.name}`, '');
    if ((table.primaryKey || []).length) {
      markdownParts.push(`Primary key: \`${table.primaryKey.join(', ')}\``, '');
    }
    markdownParts.push(
      '| Column | Type | Nullable | Keys | References | Default | Description |',
      '|---|---|---|---|---|---|---|',
      ...rows.map((r) => `| ${mdCell(r.column)} | ${mdCell(r.type)} | ${r.nullable} | ${mdCell(r.keys)} | ${mdCell(r.references)} | ${mdCell(r.default)} | ${mdCell(r.description || 'TODO')} |`),
      '',
    );
  }

  const csv = [
    'table,column,type,nullable,keys,references,default,description',
    ...allRows.map((r) => [r.table, r.column, r.type, r.nullable, r.keys, r.references, r.default, r.description]
      .map(csvCell).join(',')),
  ].join('\n');

  const yamlParts = ['version: 2', '', 'models:'];
  for (const table of tables) {
    const rows = dictionaryRows(table);
    yamlParts.push(`  - name: ${yamlString(table.name)}`);
    yamlParts.push(`    description: ${yamlString(`TODO: what one row of ${table.name} represents (the grain)`)}`);
    yamlParts.push('    columns:');
    for (const r of rows) {
      yamlParts.push(`      - name: ${yamlString(r.column)}`);
      yamlParts.push(`        description: ${yamlString(r.description || 'TODO')}`);
      const tests = [];
      if (r.nullable === 'No') tests.push('not_null');
      if (r.keys.includes('PK') && (table.primaryKey || []).length === 1) tests.push('unique');
      if (tests.length) {
        yamlParts.push('        tests:');
        tests.forEach((t) => yamlParts.push(`          - ${t}`));
      }
    }
  }
  if (tables.some((t) => (t.primaryKey || []).length > 1)) {
    warnings.push('Composite primary key present: dbt has no built-in multi-column unique test, so schema.yml only carries not_null for those columns — add dbt_utils.unique_combination_of_columns for the combination.');
  }

  return {
    errors, warnings,
    tableCount: tables.length,
    columnCount: allRows.length,
    undocumented,
    markdown: markdownParts.join('\n').trimEnd(),
    csv,
    dbtYaml: yamlParts.join('\n'),
    rows: allRows,
  };
}

export const DICTIONARY_EXAMPLE_DDL = `CREATE TABLE analytics.dim_customer (
  customer_id BIGINT PRIMARY KEY COMMENT 'Surrogate key, one row per customer version',
  customer_natural_id VARCHAR(50) NOT NULL COMMENT 'CRM account id',
  segment VARCHAR(30) COMMENT 'SMB / Mid-Market / Enterprise',
  region VARCHAR(30),
  account_manager_id BIGINT REFERENCES analytics.dim_employee (employee_id),
  valid_from TIMESTAMP NOT NULL,
  valid_to TIMESTAMP,
  is_current BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE analytics.fct_orders (
  order_id BIGINT NOT NULL,
  customer_id BIGINT NOT NULL REFERENCES analytics.dim_customer (customer_id),
  status VARCHAR(20) NOT NULL COMMENT 'placed / shipped / delivered / cancelled',
  amount NUMERIC(12,2) NOT NULL,
  ordered_at TIMESTAMP NOT NULL,
  PRIMARY KEY (order_id)
);`;
