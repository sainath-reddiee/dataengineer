// SQL pattern -> pandas / Polars / PySpark converter (Batch T2 · K3).
// HONEST SCOPE: this is a pattern picker, not a SQL parser. It covers the
// eight shapes that account for most "how do I do X in pandas" searches and
// generates idiomatic code for each. Arbitrary SQL (nested subqueries,
// correlated predicates, vendor functions) is deliberately out of scope —
// the page says so, and so does every generated file header.

export const PATTERNS = [
  { id: 'filter-select', label: 'SELECT columns WHERE filter', sql: 'SELECT cols FROM t WHERE col op value' },
  { id: 'groupby-agg', label: 'GROUP BY aggregate (+ HAVING)', sql: 'SELECT keys, AGG(col) FROM t GROUP BY keys HAVING …' },
  { id: 'join', label: 'JOIN two tables', sql: 'SELECT … FROM a JOIN b ON a.key = b.key' },
  { id: 'dedupe-latest', label: 'Dedupe: keep latest row per key (ROW_NUMBER / QUALIFY)', sql: 'QUALIFY ROW_NUMBER() OVER (PARTITION BY key ORDER BY ts DESC) = 1' },
  { id: 'case-when', label: 'CASE WHEN bucketing', sql: "CASE WHEN col >= x THEN 'a' ELSE 'b' END" },
  { id: 'window-lag', label: 'LAG / LEAD window', sql: 'LAG(col) OVER (PARTITION BY key ORDER BY ts)' },
  { id: 'pivot', label: 'PIVOT (rows to columns)', sql: 'PIVOT (SUM(val) FOR cat IN (…))' },
  { id: 'union-sort-limit', label: 'UNION ALL + ORDER BY + LIMIT (top N)', sql: 'SELECT … UNION ALL SELECT … ORDER BY col DESC LIMIT n' },
];

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
const py = (v) => JSON.stringify(String(v));
const pyList = (xs) => `[${xs.map(py).join(', ')}]`;

function checkIdents(errors, label, xs) {
  for (const x of xs) if (!IDENT.test(x)) errors.push(`${label}: "${x}" is not a plain column/table name (letters, digits, underscore; no spaces or dots). Rename it first, or adapt the generated code by hand.`);
}

export function validateConvertConfig(c = {}) {
  const errors = [];
  if (!PATTERNS.some((p) => p.id === c.pattern)) errors.push('Pick one of the supported patterns — arbitrary SQL is not parsed (see scope note).');
  if (!IDENT.test(c.table || '')) errors.push('Main table / DataFrame name must be a plain identifier, e.g. orders.');
  const cols = list(c.columns);
  if (['filter-select', 'join', 'union-sort-limit'].includes(c.pattern) && !cols.length) errors.push('List at least one column to select, comma-separated.');
  checkIdents(errors, 'Columns', cols);
  if (c.pattern === 'filter-select') {
    if (!IDENT.test(c.filterColumn || '')) errors.push('Filter column must be a plain identifier.');
    if (!['=', '!=', '>', '>=', '<', '<='].includes(c.filterOperator)) errors.push('Filter operator must be one of = != > >= < <=.');
    if (c.filterValue === '' || c.filterValue == null) errors.push('Filter value is required (quote text yourself, e.g. \'paid\', or give a number).');
  }
  if (c.pattern === 'groupby-agg') {
    if (!list(c.groupBy).length) errors.push('GROUP BY needs at least one key column.');
    checkIdents(errors, 'Group-by keys', list(c.groupBy));
    if (!['sum', 'count', 'avg', 'min', 'max', 'nunique'].includes(c.aggFunction)) errors.push('Aggregate must be sum, count, avg, min, max or nunique (COUNT DISTINCT).');
    if (c.aggFunction !== 'count' && !IDENT.test(c.aggColumn || '')) errors.push('Aggregate column must be a plain identifier.');
    if (c.havingValue !== '' && c.havingValue != null && !Number.isFinite(Number(c.havingValue))) errors.push('HAVING threshold must be a number.');
  }
  if (c.pattern === 'join') {
    if (!IDENT.test(c.table2 || '')) errors.push('Second table name must be a plain identifier.');
    if (!IDENT.test(c.joinKey || '')) errors.push('Join key must be a plain identifier (same name both sides; rename first if they differ).');
    if (!['inner', 'left', 'right', 'full', 'semi', 'anti'].includes(c.joinType)) errors.push('Join type must be inner, left, right, full, semi or anti.');
  }
  if (['dedupe-latest', 'window-lag'].includes(c.pattern)) {
    if (!list(c.partitionBy).length) errors.push('PARTITION BY needs at least one key column.');
    checkIdents(errors, 'Partition keys', list(c.partitionBy));
    if (!IDENT.test(c.orderBy || '')) errors.push('ORDER BY column must be a plain identifier (usually a timestamp).');
  }
  if (c.pattern === 'window-lag' && !IDENT.test(c.valueColumn || '')) errors.push('LAG/LEAD value column must be a plain identifier.');
  if (c.pattern === 'case-when') {
    if (!IDENT.test(c.caseColumn || '')) errors.push('CASE column must be a plain identifier.');
    if (!Number.isFinite(Number(c.caseThreshold)) || c.caseThreshold === '') errors.push('CASE threshold must be a number.');
    if (!c.caseThen || !c.caseElse) errors.push('CASE needs both a THEN label and an ELSE label.');
    if (!IDENT.test(c.caseAlias || '')) errors.push('New column name must be a plain identifier.');
  }
  if (c.pattern === 'pivot') {
    if (!list(c.groupBy).length) errors.push('Pivot needs at least one index (row) column.');
    checkIdents(errors, 'Pivot index', list(c.groupBy));
    if (!IDENT.test(c.pivotColumn || '')) errors.push('Pivot column (values become columns) must be a plain identifier.');
    if (!IDENT.test(c.aggColumn || '')) errors.push('Pivot value column must be a plain identifier.');
  }
  if (c.pattern === 'union-sort-limit') {
    if (!IDENT.test(c.table2 || '')) errors.push('Second table name must be a plain identifier.');
    if (!IDENT.test(c.orderBy || '')) errors.push('ORDER BY column must be a plain identifier.');
    const n = Number(c.limit);
    if (!Number.isInteger(n) || n < 1 || n > 1000000) errors.push('LIMIT must be a whole number between 1 and 1,000,000.');
  }
  return errors;
}

const HEADER = {
  pandas: '# Generated by DataEngineer Hub — pattern translation, not a SQL parser.\n# Assumes `df` is a pandas DataFrame with the columns named below.\nimport pandas as pd\n',
  polars: '# Generated by DataEngineer Hub — pattern translation, not a SQL parser.\n# Assumes `df` is a Polars DataFrame. Lazy variant: swap df for lf and add .collect().\nimport polars as pl\n',
  pyspark: '# Generated by DataEngineer Hub — pattern translation, not a SQL parser.\n# Assumes `df` is a Spark DataFrame (spark.read.…). Nothing runs until an action.\nfrom pyspark.sql import functions as F\nfrom pyspark.sql.window import Window\n',
};

function build(c) {
  const t = c.table, t2 = c.table2, cols = list(c.columns);
  const keys = list(c.groupBy), part = list(c.partitionBy);
  switch (c.pattern) {
    case 'filter-select': {
      const op = c.filterOperator === '=' ? '==' : c.filterOperator;
      const v = c.filterValue;
      return {
        sql: `SELECT ${cols.join(', ')}\nFROM ${t}\nWHERE ${c.filterColumn} ${c.filterOperator} ${v};`,
        pandas: `result = df.loc[df[${py(c.filterColumn)}] ${op} ${v}, ${pyList(cols)}]`,
        polars: `result = df.filter(pl.col(${py(c.filterColumn)}) ${op} ${v}).select(${cols.map(py).join(', ')})`,
        pyspark: `result = df.filter(F.col(${py(c.filterColumn)}) ${op} ${v}).select(${cols.map(py).join(', ')})`,
        notes: ['SQL `=` becomes `==` in all three. NULL semantics differ: SQL drops rows where the predicate is UNKNOWN; pandas keeps NaN comparisons False (same net effect for `=`/`>`, different for `!=` — test with nulls).'],
      };
    }
    case 'groupby-agg': {
      const fn = c.aggFunction, alias = c.aggAlias || `${fn}_${c.aggColumn || 'rows'}`;
      const having = c.havingValue !== '' && c.havingValue != null;
      const sqlAgg = fn === 'count' ? 'COUNT(*)' : fn === 'nunique' ? `COUNT(DISTINCT ${c.aggColumn})` : `${fn.toUpperCase()}(${c.aggColumn})`;
      const pdAgg = fn === 'count' ? `(${py('__rows')}, "size")` : `(${py(c.aggColumn)}, ${py(fn)})`;
      const plAgg = fn === 'count' ? `pl.len().alias(${py(alias)})` : fn === 'nunique' ? `pl.col(${py(c.aggColumn)}).n_unique().alias(${py(alias)})` : `pl.col(${py(c.aggColumn)}).${fn === 'avg' ? 'mean' : fn}().alias(${py(alias)})`;
      const spAgg = fn === 'count' ? `F.count("*").alias(${py(alias)})` : fn === 'nunique' ? `F.countDistinct(${py(c.aggColumn)}).alias(${py(alias)})` : `F.${fn}(${py(c.aggColumn)}).alias(${py(alias)})`;
      return {
        sql: `SELECT ${keys.join(', ')}, ${sqlAgg} AS ${alias}\nFROM ${t}\nGROUP BY ${keys.join(', ')}${having ? `\nHAVING ${sqlAgg} > ${c.havingValue}` : ''};`,
        pandas: `result = (\n    df.groupby(${pyList(keys)}, as_index=False)\n      .agg(${alias}=${pdAgg})${having ? `\n      .query("${alias} > ${c.havingValue}")  # HAVING` : ''}\n)`,
        polars: `result = (\n    df.group_by(${keys.map(py).join(', ')})\n      .agg(${plAgg})${having ? `\n      .filter(pl.col(${py(alias)}) > ${c.havingValue})  # HAVING` : ''}\n)`,
        pyspark: `result = (\n    df.groupBy(${keys.map(py).join(', ')})\n      .agg(${spAgg})${having ? `\n      .filter(F.col(${py(alias)}) > ${c.havingValue})  # HAVING` : ''}\n)`,
        notes: ['HAVING is a filter *after* aggregation in every engine. AVG is `mean` in Polars, `avg` in Spark/SQL. COUNT DISTINCT is exact in all three; at Spark scale consider approx_count_distinct if exactness is not required.'],
      };
    }
    case 'join': {
      const how = c.joinType;
      const sqlHow = { inner: 'INNER JOIN', left: 'LEFT JOIN', right: 'RIGHT JOIN', full: 'FULL OUTER JOIN', semi: 'LEFT SEMI JOIN (Snowflake/BigQuery: EXISTS)', anti: 'LEFT ANTI JOIN (Snowflake/BigQuery: NOT EXISTS)' }[how];
      const pdHow = { inner: 'inner', left: 'left', right: 'right', full: 'outer' }[how];
      const pandas = pdHow
        ? `result = df.merge(df2, on=${py(c.joinKey)}, how=${py(pdHow)})[${pyList(cols)}]`
        : how === 'semi'
          ? `result = df[df[${py(c.joinKey)}].isin(df2[${py(c.joinKey)}])][${pyList(cols)}]  # LEFT SEMI JOIN`
          : `result = df[~df[${py(c.joinKey)}].isin(df2[${py(c.joinKey)}])][${pyList(cols)}]  # LEFT ANTI JOIN — careful: NaN keys behave differently than SQL NULL`;
      return {
        sql: `SELECT ${cols.map((x) => `a.${x}`).join(', ')}\nFROM ${t} a\n${sqlHow} ${t2} b ON a.${c.joinKey} = b.${c.joinKey};`,
        pandas,
        polars: `result = df.join(df2, on=${py(c.joinKey)}, how=${py(how)}).select(${cols.map(py).join(', ')})`,
        pyspark: `result = df.join(df2, on=${py(c.joinKey)}, how=${py(how === 'full' ? 'full_outer' : how)}).select(${cols.map(py).join(', ')})`,
        notes: ['Duplicate keys multiply rows in every engine — check key uniqueness before joining, not after. Semi/anti joins never duplicate left rows; that is exactly why they are safer than IN / NOT IN with NULLs. Polars and Spark support semi/anti natively; pandas needs the isin pattern above.'],
      };
    }
    case 'dedupe-latest': {
      return {
        sql: `SELECT *\nFROM ${t}\nQUALIFY ROW_NUMBER() OVER (\n  PARTITION BY ${part.join(', ')}\n  ORDER BY ${c.orderBy} DESC\n) = 1;`,
        pandas: `result = (\n    df.sort_values(${py(c.orderBy)}, ascending=False)\n      .drop_duplicates(subset=${pyList(part)}, keep="first")\n)`,
        polars: `result = (\n    df.sort(${py(c.orderBy)}, descending=True)\n      .unique(subset=${pyList(part)}, keep="first")\n)`,
        pyspark: `w = Window.partitionBy(${part.map(py).join(', ')}).orderBy(F.col(${py(c.orderBy)}).desc())\nresult = (\n    df.withColumn("_rn", F.row_number().over(w))\n      .filter(F.col("_rn") == 1)\n      .drop("_rn")\n)`,
        notes: ['Ties on the ORDER BY column are non-deterministic everywhere — add a tiebreaker (ingest timestamp, sequence id) to the sort. QUALIFY is Snowflake/BigQuery/DuckDB syntax; other warehouses need the subquery form, which is what the PySpark version mirrors.'],
      };
    }
    case 'case-when': {
      return {
        sql: `SELECT *,\n  CASE WHEN ${c.caseColumn} >= ${c.caseThreshold} THEN ${py(c.caseThen).replaceAll('"', "'")}\n       ELSE ${py(c.caseElse).replaceAll('"', "'")} END AS ${c.caseAlias}\nFROM ${t};`,
        pandas: `import numpy as np\nresult = df.assign(\n    ${c.caseAlias}=np.where(df[${py(c.caseColumn)}] >= ${c.caseThreshold}, ${py(c.caseThen)}, ${py(c.caseElse)})\n)`,
        polars: `result = df.with_columns(\n    pl.when(pl.col(${py(c.caseColumn)}) >= ${c.caseThreshold})\n      .then(pl.lit(${py(c.caseThen)}))\n      .otherwise(pl.lit(${py(c.caseElse)}))\n      .alias(${py(c.caseAlias)})\n)`,
        pyspark: `result = df.withColumn(\n    ${py(c.caseAlias)},\n    F.when(F.col(${py(c.caseColumn)}) >= ${c.caseThreshold}, ${py(c.caseThen)})\n     .otherwise(${py(c.caseElse)}),\n)`,
        notes: ['Chain more branches with elif-style nesting (np.select in pandas, repeated .when in Polars/Spark). Rows where the column is NULL/NaN fall to ELSE in all four — if that is wrong for your data, handle nulls as an explicit first branch.'],
      };
    }
    case 'window-lag': {
      const alias = `prev_${c.valueColumn}`;
      return {
        sql: `SELECT *,\n  LAG(${c.valueColumn}) OVER (\n    PARTITION BY ${part.join(', ')}\n    ORDER BY ${c.orderBy}\n  ) AS ${alias}\nFROM ${t};`,
        pandas: `result = df.sort_values(${pyList([...part, c.orderBy])}).assign(\n    ${alias}=lambda d: d.groupby(${pyList(part)})[${py(c.valueColumn)}].shift(1)\n)`,
        polars: `result = df.sort(${[...part, c.orderBy].map(py).join(', ')}).with_columns(\n    pl.col(${py(c.valueColumn)}).shift(1).over(${part.map(py).join(', ')}).alias(${py(alias)})\n)`,
        pyspark: `w = Window.partitionBy(${part.map(py).join(', ')}).orderBy(${py(c.orderBy)})\nresult = df.withColumn(${py(alias)}, F.lag(${py(c.valueColumn)}, 1).over(w))`,
        notes: ['Sort order is the whole semantics: pandas/Polars need the explicit sort first, Spark carries it in the Window spec. First row per partition gets NULL/NaN — decide whether downstream should treat that as 0 or exclude it.'],
      };
    }
    case 'pivot': {
      const fn = c.aggFunction === 'avg' ? 'avg' : 'sum';
      return {
        sql: `-- Snowflake/BigQuery shape; value list must be known up front\nSELECT *\nFROM (SELECT ${keys.join(', ')}, ${c.pivotColumn}, ${c.aggColumn} FROM ${t})\nPIVOT (${fn.toUpperCase()}(${c.aggColumn}) FOR ${c.pivotColumn} IN ('A', 'B', 'C'));`,
        pandas: `result = df.pivot_table(\n    index=${pyList(keys)}, columns=${py(c.pivotColumn)},\n    values=${py(c.aggColumn)}, aggfunc=${py(fn)}, fill_value=0,\n).reset_index()`,
        polars: `result = df.pivot(\n    on=${py(c.pivotColumn)}, index=${pyList(keys)},\n    values=${py(c.aggColumn)}, aggregate_function=${py(fn === 'avg' ? 'mean' : fn)},\n).fill_null(0)`,
        pyspark: `result = (\n    df.groupBy(${keys.map(py).join(', ')})\n      .pivot(${py(c.pivotColumn)})  # pass explicit values list for performance\n      .agg(F.${fn}(${py(c.aggColumn)}))\n      .fillna(0)\n)`,
        notes: ['Pivot columns come from data values, so schema is data-dependent — fine for reports, risky for pipelines. Spark without an explicit value list runs an extra job to discover distinct values. Missing combinations become NULL (SQL/Spark) vs NaN (pandas) unless filled.'],
      };
    }
    case 'union-sort-limit': {
      const n = Number(c.limit);
      return {
        sql: `SELECT ${cols.join(', ')} FROM ${t}\nUNION ALL\nSELECT ${cols.join(', ')} FROM ${t2}\nORDER BY ${c.orderBy} DESC\nLIMIT ${n};`,
        pandas: `result = (\n    pd.concat([df[${pyList(cols)}], df2[${pyList(cols)}]], ignore_index=True)\n      .sort_values(${py(c.orderBy)}, ascending=False)\n      .head(${n})\n)`,
        polars: `result = (\n    pl.concat([df.select(${cols.map(py).join(', ')}), df2.select(${cols.map(py).join(', ')})])\n      .sort(${py(c.orderBy)}, descending=True)\n      .head(${n})\n)`,
        pyspark: `result = (\n    df.select(${cols.map(py).join(', ')}).unionByName(df2.select(${cols.map(py).join(', ')}))\n      .orderBy(F.col(${py(c.orderBy)}).desc())\n      .limit(${n})\n)`,
        notes: ['UNION ALL keeps duplicates; UNION (distinct) costs a shuffle/dedupe in every engine. Spark unionByName matches by column name — safer than positional union when schemas drift. ORDER BY + LIMIT without a tiebreaker can return different rows between runs.'],
      };
    }
    default:
      return null;
  }
}

export function convertPattern(c = {}) {
  const errors = validateConvertConfig(c);
  if (errors.length) return { errors };
  const out = build({ aggFunction: 'sum', ...c });
  return {
    errors: [],
    pattern: PATTERNS.find((p) => p.id === c.pattern),
    sql: out.sql,
    pandas: HEADER.pandas + '\n' + out.pandas + '\n',
    polars: HEADER.polars + '\n' + out.polars + '\n',
    pyspark: HEADER.pyspark + '\n' + out.pyspark + '\n',
    notes: out.notes,
    scope: 'Pattern translation only: this tool does not parse arbitrary SQL. Nested subqueries, correlated predicates, recursive CTEs and vendor functions need a real transpiler (sqlglot) or a hand rewrite — and a test with nulls and duplicate keys either way.',
  };
}
