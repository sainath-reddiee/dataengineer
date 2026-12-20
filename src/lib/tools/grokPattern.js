// Grok / log pattern builder. Pure functions, no I/O.
// Builds a Grok pattern, the equivalent named-group regex, and Snowflake
// REGEXP_EXTRACT SQL, then tests the regex against the sample line so the
// extracted fields you see are the fields the pattern actually captures.

export const GROK_PATTERNS = {
  TIMESTAMP_ISO8601: { regex: '\\d{4}-\\d{2}-\\d{2}[T ]\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?(?:Z|[+-]\\d{2}:?\\d{2})?', label: 'ISO-8601 timestamp' },
  HTTPDATE: { regex: '\\d{2}/[A-Za-z]{3}/\\d{4}:\\d{2}:\\d{2}:\\d{2} [+-]\\d{4}', label: 'Apache date' },
  IPORHOST: { regex: '(?:\\d{1,3}\\.){3}\\d{1,3}|[A-Za-z0-9][A-Za-z0-9.-]*', label: 'IP or hostname' },
  WORD: { regex: '\\b\\w+\\b', label: 'Word' },
  LOGLEVEL: { regex: '(?:TRACE|DEBUG|INFO|WARN|WARNING|ERROR|FATAL|CRITICAL)', label: 'Log level' },
  NUMBER: { regex: '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)', label: 'Number' },
  INT: { regex: '[+-]?\\d+', label: 'Integer' },
  URIPATHPARAM: { regex: '(?:/[A-Za-z0-9$.+!*\'(),;:@&=~#%_-]*)+(?:\\?[^\\s]*)?', label: 'URL path + query' },
  QUOTEDSTRING: { regex: '"(?:\\\\.|[^"\\\\])*"', label: 'Quoted string' },
  DATA: { regex: '.*?', label: 'Any text (lazy)' },
  GREEDYDATA: { regex: '.*', label: 'Rest of line' },
  NOTSPACE: { regex: '\\S+', label: 'Non-space token' },
  USERNAME: { regex: '[A-Za-z0-9._-]+', label: 'Username' },
};

// Segment: {pattern, field} or {literal}
const seg = (pattern, field) => ({ pattern, field });
const lit = (literal) => ({ literal });

export const TEMPLATES = {
  apache: {
    label: 'Apache / nginx combined access log',
    segments: [seg('IPORHOST', 'client_ip'), lit(' - '), seg('USERNAME', 'user'), lit(' ['), seg('HTTPDATE', 'timestamp'), lit('] '),
      seg('QUOTEDSTRING', 'request'), lit(' '), seg('INT', 'status'), lit(' '), seg('INT', 'bytes'), lit(' '),
      seg('QUOTEDSTRING', 'referrer'), lit(' '), seg('QUOTEDSTRING', 'user_agent')],
  },
  app: {
    label: 'App log: timestamp LEVEL logger - message',
    segments: [seg('TIMESTAMP_ISO8601', 'timestamp'), lit(' '), seg('LOGLEVEL', 'level'), lit(' '),
      seg('NOTSPACE', 'logger'), lit(' - '), seg('GREEDYDATA', 'message')],
  },
  syslog: {
    label: 'Syslog-ish: timestamp host process[pid]: message',
    segments: [seg('TIMESTAMP_ISO8601', 'timestamp'), lit(' '), seg('IPORHOST', 'host'), lit(' '),
      seg('WORD', 'process'), lit('['), seg('INT', 'pid'), lit(']: '), seg('GREEDYDATA', 'message')],
  },
  kv: {
    label: 'Key=value pairs (level=.. service=.. duration_ms=..)',
    segments: [seg('TIMESTAMP_ISO8601', 'timestamp'), lit(' level='), seg('LOGLEVEL', 'level'),
      lit(' service='), seg('NOTSPACE', 'service'), lit(' duration_ms='), seg('NUMBER', 'duration_ms'),
      lit(' '), seg('GREEDYDATA', 'message')],
  },
};

// Guess a pattern from one sample line: timestamps, IPs, levels, quoted
// strings, numbers and words become fields; everything else stays literal.
export function autoDetectSegments(line) {
  const s = String(line || '');
  const rules = [
    [/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/, 'TIMESTAMP_ISO8601', 'timestamp'],
    [/^(?:\d{1,3}\.){3}\d{1,3}\b/, 'IPORHOST', 'client_ip'],
    [/^(?:TRACE|DEBUG|INFO|WARN|WARNING|ERROR|FATAL|CRITICAL)\b/, 'LOGLEVEL', 'level'],
    [/^"(?:\\.|[^"\\])*"/, 'QUOTEDSTRING', null],
    [/^[+-]?\d+\.\d+\b/, 'NUMBER', null],
    [/^[+-]?\d+\b/, 'INT', null],
    [/^\S+/, 'NOTSPACE', null],
  ];
  const segments = [];
  const used = {};
  let rest = s;
  let fieldN = 0;
  while (rest.length) {
    const ws = rest.match(/^\s+/);
    if (ws) { segments.push(lit(ws[0])); rest = rest.slice(ws[0].length); continue; }
    let matched = false;
    for (const [re, pattern, baseName] of rules) {
      const m = rest.match(re);
      if (!m) continue;
      fieldN++;
      let name = baseName || `field_${fieldN}`;
      if (used[name]) name = `${name}_${used[name] + 1}`;
      used[baseName || name] = (used[baseName || name] || 0) + 1;
      segments.push(seg(pattern, name));
      rest = rest.slice(m[0].length);
      matched = true;
      break;
    }
    if (!matched) { segments.push(lit(rest[0])); rest = rest.slice(1); }
  }
  // A trailing NOTSPACE field usually wants to be the message.
  const lastField = [...segments].reverse().find((x) => x.field);
  if (lastField && lastField.pattern === 'NOTSPACE' && segments.length > 3) {
    lastField.pattern = 'GREEDYDATA';
    if (!used.message) lastField.field = 'message';
  }
  return segments;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function buildGrok(input = {}) {
  const sample = String(input.sample || '').trim();
  if (!sample) return { errors: ['Paste one sample log line.'] };
  const template = input.template || 'auto';
  const segments = template === 'auto' ? autoDetectSegments(sample)
    : TEMPLATES[template]?.segments;
  if (!segments) return { errors: [`Unknown template "${template}".`] };

  const grok = segments.map((s) => (s.literal != null ? s.literal : `%{${s.pattern}:${s.field}}`)).join('');
  const regexSource = '^' + segments.map((s) => (s.literal != null
    ? escapeRe(s.literal)
    : `(?<${s.field}>${GROK_PATTERNS[s.pattern].regex})`)).join('') + '$';
  let extracted = null; let matched = false;
  try {
    const m = sample.match(new RegExp(regexSource));
    if (m) { matched = true; extracted = { ...m.groups }; }
  } catch { /* regex shown to user; match failure reported below */ }

  const fields = segments.filter((s) => s.field).map((s) => s.field);
  const snowflake = [
    '-- Snowflake: one REGEXP_EXTRACT per field (group 1), or REGEXP_SUBSTR_ALL for repeats.',
    'SELECT',
    ...fields.map((f, i) => {
      const segDef = segments.find((s) => s.field === f);
      const pat = GROK_PATTERNS[segDef.pattern].regex.replace(/\(\?:/g, '(').replace(/'/g, "''");
      return `    REGEXP_EXTRACT(log_line, '(${pat})', 1, 1, 'c', 1) AS ${f}${i < fields.length - 1 ? ',' : ''}`;
    }),
    'FROM raw_logs;',
    '-- Note: each extract searches independently, so anchor with surrounding',
    '-- literals from the pattern above when a field could match earlier text.',
  ].join('\n');

  const warnings = [];
  if (!matched) warnings.push('The pattern does not match your sample line. Check literals (spaces, brackets, dashes) or try Auto-detect, then rename fields.');
  if (template === 'auto') warnings.push('Auto-detect guesses field types from one line. Rename field_N captures and verify against a second, different line before shipping.');
  return { errors: [], warnings, grok, regex: regexSource, snowflake, fields, extracted, matched, template };
}
