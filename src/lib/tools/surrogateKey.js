// Surrogate / hash key SQL generator. Pure, no I/O.
// NULL-safety and concatenation ambiguity are handled explicitly:
// COALESCE to a sentinel (collision risk stated) and a separator
// between parts, with an optional length-prefix mode.

const DIALECTS = {
  snowflake: { cast: (c) => `CAST(${c} AS VARCHAR)`, md5: (e) => `MD5(${e})`, sha256: (e) => `SHA2(${e}, 256)`, concat: (p) => p.join(' || '), len: (c) => `LENGTH(${c})` },
  bigquery: { cast: (c) => `CAST(${c} AS STRING)`, md5: (e) => `TO_HEX(MD5(${e}))`, sha256: (e) => `TO_HEX(SHA256(${e}))`, concat: (p) => `CONCAT(${p.join(', ')})`, len: (c) => `LENGTH(${c})` },
  postgres: { cast: (c) => `CAST(${c} AS TEXT)`, md5: (e) => `MD5(${e})`, sha256: (e) => `ENCODE(SHA256(CONVERT_TO(${e}, 'UTF8')), 'hex')`, concat: (p) => p.join(' || '), len: (c) => `LENGTH(${c})` },
  duckdb: { cast: (c) => `CAST(${c} AS VARCHAR)`, md5: (e) => `MD5(${e})`, sha256: (e) => `SHA256(${e})`, concat: (p) => p.join(' || '), len: (c) => `LENGTH(${c})` },
  spark: { cast: (c) => `CAST(${c} AS STRING)`, md5: (e) => `MD5(${e})`, sha256: (e) => `SHA2(${e}, 256)`, concat: (p) => `CONCAT(${p.join(', ')})`, len: (c) => `LENGTH(${c})` },
};

export function generateSurrogateKey(input = {}) {
  const errors = [];
  const warnings = [];
  const dialect = DIALECTS[input.dialect] ? input.dialect : 'snowflake';
  const d = DIALECTS[dialect];
  const algorithm = input.algorithm === 'sha256' ? 'sha256' : 'md5';
  const columns = String(input.columns ?? '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  const separator = String(input.separator ?? '|');
  const sentinel = String(input.sentinel ?? '<NULL>');
  const alias = String(input.alias ?? 'surrogate_key').trim() || 'surrogate_key';
  const lengthPrefix = Boolean(input.lengthPrefix);
  const trimLower = Boolean(input.trimLower);
  if (!columns.length) errors.push('List at least one natural-key column.');
  columns.forEach((c) => { if (!/^[A-Za-z_][\w]*(\.[A-Za-z_][\w]*)?$/.test(c)) errors.push(`Column "${c}" is not a plain identifier.`); });
  if (!/^[A-Za-z_][\w]*$/.test(alias)) errors.push('Alias must be a plain identifier.');
  if (separator.length > 3) errors.push('Separator should be 1–3 characters.');
  if (errors.length) return { errors, warnings };

  const q = (s) => `'${s.replace(/'/g, "''")}'`;
  const part = (c) => {
    let expr = d.cast(c);
    if (trimLower) expr = `LOWER(TRIM(${expr}))`;
    const safe = `COALESCE(${expr}, ${q(sentinel)})`;
    return lengthPrefix ? d.concat([d.len(safe), q(':'), safe]) : safe;
  };
  const joined = columns.length === 1 && !lengthPrefix
    ? part(columns[0])
    : d.concat(columns.flatMap((c, i) => (i === 0 ? [part(c)] : [q(separator), part(c)])));
  const expression = `${d[algorithm](joined)} AS ${alias}`;

  if (sentinel) warnings.push(`NULLs become '${sentinel}' before hashing. If a real value can equal '${sentinel}', a NULL and that value collide — pick a sentinel your source cannot produce, or filter NULL keys upstream.`);
  if (!lengthPrefix && columns.length > 1) warnings.push(`Separator '${separator}' prevents most concatenation collisions (('ab','c') vs ('a','bc')), but not if values themselves contain '${separator}'. Enable length-prefixing for bulletproof part boundaries.`);
  if (algorithm === 'md5') warnings.push('MD5 here is a key hash, not security: 128-bit collisions are negligible at warehouse scale, but never use it for passwords or PII masking.');
  warnings.push('Hash keys are deterministic across loads only if input formatting is stable — trailing spaces, case and timestamp formats must be normalised the same way in every pipeline that mints this key.');

  const dbtSql = `{{ dbt_utils.generate_surrogate_key([${columns.map((c) => `'${c.split('.').pop()}'`).join(', ')}]) }} AS ${alias}`;
  const testSql = `-- Collision / NULL check after building (expect 0 rows)
SELECT ${alias}, COUNT(*) AS n
FROM your_model
GROUP BY ${alias}
HAVING COUNT(*) > 1;`;
  return { errors, warnings, expression, dbtSql, testSql, columns };
}
