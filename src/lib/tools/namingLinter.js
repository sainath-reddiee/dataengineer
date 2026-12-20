// Naming convention linter & converter. Pure functions, no I/O.
// dbt layer conventions (stg_/int_/fct_/dim_), snake_case, reserved words
// per dialect, length limits, boolean/timestamp suffix habits.
export const RESERVED = {
  common: ['select', 'from', 'where', 'group', 'order', 'table', 'user', 'users', 'date', 'timestamp', 'value', 'values', 'key', 'index', 'check', 'primary', 'foreign', 'references', 'current_date', 'current_timestamp', 'session', 'role', 'grant'],
  snowflake: ['account', 'cluster', 'connect', 'constraint', 'current_role', 'current_user', 'database', 'fail', 'file', 'format', 'function', 'ilike', 'increment', 'load', 'localtime', 'natural', 'pipe', 'qualify', 'regexp', 'return', 'sample', 'schema', 'share', 'show', 'stage', 'stream', 'task', 'top', 'try_cast', 'warehouse'],
  postgres: ['analyse', 'analyze', 'authorization', 'binary', 'collation', 'column', 'concurrently', 'current_catalog', 'current_schema', 'do', 'freeze', 'ilike', 'isnull', 'limit', 'localtime', 'localtimestamp', 'natural', 'notnull', 'offset', 'only', 'placing', 'returning', 'similar', 'symmetric', 'tablespace', 'variadic', 'verbose', 'window'],
  bigquery: ['array', 'assert_rows_modified', 'at', 'create', 'define', 'enum', 'except', 'exclude', 'fetch', 'following', 'for', 'full', 'hash', 'ignore', 'inner', 'intersect', 'interval', 'join', 'lateral', 'left', 'lookup', 'merge', 'new', 'no', 'nulls', 'of', 'outer', 'over', 'partition', 'preceding', 'proto', 'range', 'recursive', 'respect', 'right', 'rollup', 'rows', 'set', 'some', 'struct', 'system', 'tablesample', 'treat', 'unbounded', 'union', 'unnest', 'using', 'when', 'with'],
};
export const LAYER_PREFIXES = ['stg_', 'int_', 'fct_', 'dim_', 'mart_', 'rpt_', 'snap_', 'seed_', 'base_', 'src_'];
const MAX_LEN = { postgres: 63, snowflake: 255, bigquery: 1024, common: 63 };

export function toSnakeCase(name) {
  return String(name || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
}

export function lintNames(text, opts = {}) {
  const kind = ['model', 'table', 'column', 'auto'].includes(opts.kind) ? opts.kind : 'auto';
  const dialect = RESERVED[opts.dialect] ? opts.dialect : 'common';
  const reserved = new Set([...RESERVED.common, ...(RESERVED[dialect] || [])]);
  const raw = String(text ?? '');
  const names = raw.split('\n').map((l) => l.trim()).filter(Boolean)
    .map((l) => l.replace(/[,;]+$/, '').replace(/^["'`\[]|["'`\]]$/g, ''));
  if (!names.length) return { errors: ['Paste one name per line — models, tables or columns.'] };
  if (names.length > 1000) return { errors: [`${names.length} names is over the 1,000-line cap — lint in batches.`] };

  const seen = new Map();
  const results = names.map((name) => {
    const issues = [];
    const snake = toSnakeCase(name);
    const effectiveKind = kind !== 'auto' ? kind
      : LAYER_PREFIXES.some((p) => name.startsWith(p)) ? 'model'
        : /(_id|_at|_date|_amount|_count)$/.test(name) || /^(is|has)_/.test(name) ? 'column' : 'table';
    if (seen.has(name.toLowerCase())) issues.push({ severity: 'error', rule: 'duplicate', message: `Duplicate of line ${seen.get(name.toLowerCase())} (case-insensitive) — warehouses fold case differently, this will collide.` });
    else seen.set(name.toLowerCase(), resultsLength(seen));
    if (name !== snake) issues.push({ severity: 'error', rule: 'snake-case', message: `Not snake_case → "${snake}". Mixed case forces quoted identifiers forever.` });
    if (/^\d/.test(name)) issues.push({ severity: 'error', rule: 'leading-digit', message: 'Starts with a digit — needs quoting in every query.' });
    if (name.startsWith('_')) issues.push({ severity: 'warn', rule: 'leading-underscore', message: 'Leading underscore reads as private/temp; reserve it for loader metadata (_loaded_at).' });
    if (name.includes('__')) issues.push({ severity: 'warn', rule: 'double-underscore', message: 'Double underscore usually means a botched rename.' });
    if (reserved.has(snake)) issues.push({ severity: 'error', rule: 'reserved-word', message: `"${snake}" is a reserved word in ${dialect === 'common' ? 'most dialects' : dialect} — it will need quoting or fail outright.` });
    const max = MAX_LEN[dialect] || 63;
    if (name.length > max) issues.push({ severity: 'error', rule: 'too-long', message: `${name.length} chars exceeds the ${max}-char ${dialect} identifier limit — it will be truncated silently.` });
    else if (name.length > 50) issues.push({ severity: 'info', rule: 'long', message: `${name.length} chars — legal, but every query pays for it.` });
    if (effectiveKind === 'model' && !LAYER_PREFIXES.some((p) => snake.startsWith(p))) {
      issues.push({ severity: 'warn', rule: 'layer-prefix', message: `dbt model without a layer prefix (${LAYER_PREFIXES.join(' ')}) — layer should be readable from the name.` });
    }
    if (effectiveKind === 'column') {
      if (/^(flag|status_flag|active|deleted|valid)$/.test(snake)) issues.push({ severity: 'warn', rule: 'boolean-prefix', message: 'Boolean-looking column without is_/has_ prefix — readers must guess its type.' });
      if (/(^|_)(created|updated|deleted|loaded)$/.test(snake)) issues.push({ severity: 'warn', rule: 'timestamp-suffix', message: 'Timestamp column without _at suffix (created_at) — _date for dates, _at for timestamps.' });
      if (/(_dt|_dte|_amt|_qty|_cnt|_desc|_nm)$/.test(snake)) issues.push({ severity: 'info', rule: 'abbreviation', message: 'Cryptic abbreviation — spell it out (_amount, _count, _description); storage is cheap, confusion is not.' });
      if (snake === 'id') issues.push({ severity: 'warn', rule: 'bare-id', message: 'Bare "id" — name the entity (order_id) so joins read correctly.' });
    }
    if (effectiveKind === 'table' && /s$/.test(snake) && !/(status|address|business|analysis)$/.test(snake)) {
      issues.push({ severity: 'info', rule: 'plural', message: 'Plural table name — many teams standardise singular (fct_order) or plural; either is fine, mixing is not. Check your house style.' });
    }
    return { name, suggestion: snake, kind: effectiveKind, issues, ok: !issues.some((i) => i.severity === 'error') };
  });
  function resultsLength(map) { return map.size + 1; }

  const counts = { error: 0, warn: 0, info: 0 };
  results.forEach((r) => r.issues.forEach((i) => { counts[i.severity] += 1; }));
  const clean = results.filter((r) => r.issues.length === 0).length;
  return {
    errors: [], results, counts, clean, total: results.length,
    fixedList: results.map((r) => r.suggestion).join('\n'),
    score: Math.max(0, 100 - counts.error * 10 - counts.warn * 3 - counts.info),
    verdict: counts.error
      ? `${counts.error} error(s) across ${results.length} names — fix snake_case/reserved/duplicates before they reach the warehouse.`
      : `${clean}/${results.length} names fully clean${counts.warn ? `, ${counts.warn} warning(s) worth a look` : ''}.`,
  };
}
