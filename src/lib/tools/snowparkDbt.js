// Snowpark / dbt Python model generator. Pure functions, no I/O.
// One operation form, two warehouse-native Python outputs. Generated code is
// a skeleton with the operation wired correctly — connection/session setup
// differs per project and is shown as the standard entry point, not guessed.

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
const pyList = (arr) => `[${arr.map((x) => `"${x}"`).join(', ')}]`;

export const OPERATIONS = ['filter-select', 'join', 'aggregate', 'dedupe', 'window-rank'];

export function generateSnowparkDbt(input = {}) {
  const errors = [];
  const warnings = [];
  const target = input.target === 'dbt' ? 'dbt' : 'snowpark';
  const operation = OPERATIONS.includes(input.operation) ? input.operation : 'filter-select';
  const source = String(input.source || '').trim();
  const modelName = String(input.modelName || 'my_model').trim();
  if (!IDENT.test(modelName)) errors.push('Model name must be a plain identifier (letters, digits, underscores).');
  if (target === 'snowpark' && !/^[A-Za-z_][\w.]*$/.test(source)) errors.push('Source table is required, e.g. ANALYTICS.RAW.ORDERS.');
  if (target === 'dbt' && !IDENT.test(source)) errors.push('For dbt, give the ref() model name (plain identifier), e.g. stg_orders.');
  const columns = list(input.columns);
  const badCols = columns.filter((c) => !IDENT.test(c));
  if (badCols.length) errors.push(`Column names must be plain identifiers: ${badCols.join(', ')}.`);
  const condition = String(input.condition || '').trim();
  const groupBy = list(input.groupBy);
  const aggColumn = String(input.aggColumn || '').trim();
  const aggFunc = ['sum', 'count', 'avg', 'min', 'max'].includes(input.aggFunc) ? input.aggFunc : 'sum';
  const joinSource = String(input.joinSource || '').trim();
  const joinKey = String(input.joinKey || '').trim();
  const joinType = ['inner', 'left', 'right', 'full'].includes(input.joinType) ? input.joinType : 'left';
  const partitionBy = list(input.partitionBy);
  const orderBy = String(input.orderBy || '').trim();
  if (operation === 'aggregate' && (!groupBy.length || !aggColumn)) errors.push('Aggregate needs group-by columns and a column to aggregate.');
  if (operation === 'join' && (!joinSource || !joinKey)) errors.push('Join needs the other table/model and the join key column.');
  if ((operation === 'dedupe' || operation === 'window-rank') && (!partitionBy.length || !orderBy)) {
    errors.push('Dedupe / rank needs partition-by columns and an order-by column (latest wins).');
  }
  if (errors.length) return { errors, warnings };

  const materialized = ['table', 'view', 'incremental'].includes(input.materialized) ? input.materialized : 'table';
  if (target === 'dbt' && materialized === 'incremental') {
    warnings.push('Incremental Python models need a unique_key and an is_incremental() filter — both are stubbed in the output; set them before the first run.');
  }
  if (operation === 'dedupe') warnings.push('Dedupe keeps one row per key by the order-by column. Ties are arbitrary — add a tiebreaker column if ties are possible.');

  // Operation body shared by both targets; `df` is the source DataFrame and
  // the snippet must leave the result in `result` (Snowpark) / return it (dbt).
  const body = [];
  const selectLine = columns.length ? `df = df.select(${pyList(columns)})` : null;
  if (operation === 'filter-select') {
    if (condition) body.push(`df = df.filter(${condition.includes('col(') ? condition : `col("${condition.split(/\s+/)[0]}")  # TODO: finish the condition — you typed: ${condition}`})`);
    if (selectLine) body.push(selectLine);
    body.push('result = df');
  } else if (operation === 'join') {
    body.push(target === 'dbt'
      ? `other = dbt.ref("${joinSource}")`
      : `other = session.table("${joinSource.toUpperCase()}")`);
    body.push(`result = df.join(other, df["${joinKey}"] == other["${joinKey}"], join_type="${joinType}")`);
    if (columns.length) body.push(`result = result.select(${pyList(columns)})`);
    warnings.push('Joining on a same-named key keeps both copies of the key column in Snowpark; select the columns you need to drop the duplicate.');
  } else if (operation === 'aggregate') {
    body.push(`result = (`);
    body.push(`    df.group_by(${pyList(groupBy)})`);
    body.push(`      .agg(F.${aggFunc}(col("${aggColumn}")).alias("${aggFunc}_${aggColumn}"))`);
    body.push(')');
  } else if (operation === 'dedupe') {
    body.push('window = Window.partition_by(' + pyList(partitionBy) + `).order_by(col("${orderBy}").desc())`);
    body.push('result = (');
    body.push('    df.with_column("rn", F.row_number().over(window))');
    body.push('      .filter(col("rn") == 1)');
    body.push('      .drop("rn")');
    body.push(')');
  } else {
    body.push('window = Window.partition_by(' + pyList(partitionBy) + `).order_by(col("${orderBy}").desc())`);
    body.push('result = df.with_column("rank_in_group", F.rank().over(window))');
  }

  let code;
  if (target === 'dbt') {
    const config = materialized === 'incremental'
      ? `dbt.config(materialized="incremental", unique_key="${partitionBy[0] || 'id'}")  # TODO: real unique_key`
      : `dbt.config(materialized="${materialized}")`;
    code = [
      `# models/${modelName}.py — dbt Python model (Snowflake adapter)`,
      'from snowflake.snowpark.functions import col',
      'from snowflake.snowpark import functions as F',
      'from snowflake.snowpark.window import Window',
      '',
      '',
      'def model(dbt, session):',
      `    ${config}`,
      `    df = dbt.ref("${source}")`,
      ...(materialized === 'incremental'
        ? ['    if dbt.is_incremental():', `        df = df.filter(col("${orderBy || 'updated_at'}") > dbt.this.select(F.max(col("${orderBy || 'updated_at'}"))))  # TODO: watermark column`]
        : []),
      ...body.slice(0, -1).map((l) => `    ${l}`),
      `    return ${body[body.length - 1].replace(/^result = /, '')}`,
    ].join('\n');
  } else {
    code = [
      `# ${modelName}.py — Snowpark DataFrame job`,
      'from snowflake.snowpark import Session',
      'from snowflake.snowpark.functions import col',
      'from snowflake.snowpark import functions as F',
      'from snowflake.snowpark.window import Window',
      '',
      '# Connection parameters come from your environment / secret store, never hard-coded.',
      'session = Session.builder.configs(connection_parameters).create()',
      '',
      `df = session.table("${source.toUpperCase()}")`,
      ...body,
      '',
      '# Inspect before writing: result.show() / result.count()',
      `result.write.mode("overwrite").save_as_table("${modelName.toUpperCase()}")`,
    ].join('\n');
  }
  return { errors: [], warnings, code, filename: `${modelName}.py` };
}
