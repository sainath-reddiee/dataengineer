// C4 — dbt Source Freshness Config Generator.
// Thresholds are DERIVED from pipeline cadence + observed upstream lag,
// not guessed round numbers:
//   warn_after  = cadence + typical lag   (one cycle is late)
//   error_after = warn + cadence          (a whole extra cycle missed)
// Either can be overridden explicitly. Pure logic, no React/DOM.

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function normalizePeriod(minutes) {
  if (minutes % 1440 === 0) return { count: minutes / 1440, period: 'day' };
  if (minutes % 60 === 0) return { count: minutes / 60, period: 'hour' };
  return { count: minutes, period: 'minute' };
}

const fmtDur = (min) => {
  const { count, period } = normalizePeriod(min);
  return `${count} ${period}${count === 1 ? '' : 's'}`;
};

export function generateDbtFreshness(input = {}) {
  const errors = [], warnings = [];
  const sourceName = String(input.sourceName || '').trim();
  const tableName = String(input.tableName || '').trim();
  const database = String(input.database || '').trim();
  const schema = String(input.schema || '').trim();
  const loadedAtField = String(input.loadedAtField || '').trim();
  const loadedAtQuery = String(input.loadedAtQuery || '').trim();
  const filter = String(input.filter || '').trim();
  const cadence = Number(input.cadenceMinutes);
  const lag = Number(input.upstreamLagMinutes ?? 0);
  const warnOverride = input.warnAfterMinutes === '' || input.warnAfterMinutes == null
    ? null : Number(input.warnAfterMinutes);
  const errorOverride = input.errorAfterMinutes === '' || input.errorAfterMinutes == null
    ? null : Number(input.errorAfterMinutes);

  if (!IDENT.test(sourceName)) errors.push('Source name must be a valid identifier (letters, digits, underscores; not starting with a digit) — it becomes {{ source(\'name\', \'table\') }}.');
  if (!IDENT.test(tableName)) errors.push('Table name must be a valid identifier.');
  if (database && !IDENT.test(database)) errors.push('Database must be a valid identifier, or leave it blank to inherit the target database.');
  if (schema && !IDENT.test(schema)) errors.push('Schema must be a valid identifier, or leave it blank.');
  if (!loadedAtField && !loadedAtQuery) {
    errors.push('Freshness needs a loaded-at signal: give loaded_at_field (a timestamp column) or a loaded_at_query that returns one timestamp. Without either, dbt cannot check freshness.');
  }
  if (loadedAtField && loadedAtQuery) warnings.push('Both loaded_at_field and loaded_at_query are set — dbt prefers the query. Drop one so the next reader knows which signal is authoritative.');
  if (loadedAtField && !/^[A-Za-z_][A-Za-z0-9_]*(\s*::\s*[A-Za-z]+)?$/.test(loadedAtField)) {
    warnings.push('loaded_at_field looks unusual. It should be a timestamp column (a cast like loaded_at::timestamp is fine); expressions belong in loaded_at_query.');
  }
  if (!Number.isFinite(cadence) || cadence <= 0) errors.push('Cadence must be a positive number of minutes (how often the upstream pipeline lands data).');
  if (!Number.isFinite(lag) || lag < 0) errors.push('Upstream lag cannot be negative.');
  if (warnOverride != null && (!Number.isFinite(warnOverride) || warnOverride <= 0)) errors.push('warn_after override must be a positive number of minutes, or blank to derive it.');
  if (errorOverride != null && (!Number.isFinite(errorOverride) || errorOverride <= 0)) errors.push('error_after override must be a positive number of minutes, or blank to derive it.');

  const warnMinutes = warnOverride ?? (cadence + lag);
  const errorMinutes = errorOverride ?? (warnMinutes + cadence);
  if (Number.isFinite(warnMinutes) && Number.isFinite(errorMinutes) && errorMinutes <= warnMinutes) {
    errors.push(`error_after (${fmtDur(errorMinutes)}) must be greater than warn_after (${fmtDur(warnMinutes)}) — otherwise the warning can never fire before the error.`);
  }
  if (Number.isFinite(lag) && Number.isFinite(cadence) && lag >= cadence && cadence > 0) {
    warnings.push(`Typical lag (${fmtDur(lag)}) is at least one full cadence (${fmtDur(cadence)}): this source is structurally a cycle behind. Freshness thresholds will look generous — fix the upstream schedule or document the lag as the SLA.`);
  }
  if (filter) warnings.push('A freshness filter restricts the max(loaded_at) scan to recent partitions — good for cost on huge tables, but if the filter excludes the newest partition the check reports stale data that is actually fresh. Keep the filter window wider than error_after.');

  if (errors.length) return { errors, warnings, yaml: '', command: '', summary: null };

  const warn = normalizePeriod(Math.round(warnMinutes));
  const error = normalizePeriod(Math.round(errorMinutes));
  const lines = ['version: 2', '', 'sources:', `  - name: ${sourceName}`];
  if (database) lines.push(`    database: ${database}`);
  if (schema) lines.push(`    schema: ${schema}`);
  lines.push('    tables:', `      - name: ${tableName}`);
  if (loadedAtQuery) lines.push(`        loaded_at_query: "${loadedAtQuery.replace(/"/g, '\\"')}"`);
  else lines.push(`        loaded_at_field: ${loadedAtField}`);
  lines.push(
    '        freshness:',
    `          warn_after: {count: ${warn.count}, period: ${warn.period}}`,
    `          error_after: {count: ${error.count}, period: ${error.period}}`,
  );
  if (filter) lines.push(`          filter: "${filter.replace(/"/g, '\\"')}"`);

  return {
    errors, warnings,
    yaml: lines.join('\n') + '\n',
    command: `dbt source freshness --select source:${sourceName}.${tableName}`,
    summary: {
      warnMinutes: Math.round(warnMinutes),
      errorMinutes: Math.round(errorMinutes),
      warnLabel: fmtDur(Math.round(warnMinutes)),
      errorLabel: fmtDur(Math.round(errorMinutes)),
      derived: warnOverride == null && errorOverride == null,
      // How stale data can be, worst case, when each level trips:
      // the newest row is warn/error old, and it describes data from
      // one cadence earlier still.
      maxDataAgeAtWarnMinutes: Math.round(warnMinutes + cadence),
      maxDataAgeAtErrorMinutes: Math.round(errorMinutes + cadence),
      checkAdvice: `Run dbt source freshness at least every ${fmtDur(Math.max(1, Math.round(cadence / 2)))} (half the cadence) or the check itself becomes the detection lag.`,
    },
  };
}
