// Date format code converter (Batch T2 · L1): Python strftime <-> Snowflake
// <-> BigQuery <-> Postgres, with a live rendered example.
// The mapping table is the asset; every token that cannot cross engines
// cleanly produces a warning instead of a silent wrong answer — the classic
// traps are MM (month) vs MI (minutes, Snowflake/Postgres), %M (minutes,
// strftime/BigQuery), and FF/MS/US fractional seconds.

export const SYSTEMS = [
  { id: 'strftime', label: 'Python strftime' },
  { id: 'snowflake', label: 'Snowflake' },
  { id: 'bigquery', label: 'BigQuery' },
  { id: 'postgres', label: 'Postgres' },
];

// canonical -> per-system code (null = no clean equivalent)
export const TOKENS = [
  { id: 'year4', label: 'Year, 4-digit', codes: { strftime: '%Y', snowflake: 'YYYY', bigquery: '%Y', postgres: 'YYYY' } },
  { id: 'year2', label: 'Year, 2-digit', codes: { strftime: '%y', snowflake: 'YY', bigquery: '%y', postgres: 'YY' } },
  { id: 'month2', label: 'Month, 2-digit', codes: { strftime: '%m', snowflake: 'MM', bigquery: '%m', postgres: 'MM' } },
  { id: 'monthAbbr', label: 'Month name, abbreviated', codes: { strftime: '%b', snowflake: 'MON', bigquery: '%b', postgres: 'Mon' } },
  { id: 'monthFull', label: 'Month name, full', codes: { strftime: '%B', snowflake: 'MMMM', bigquery: '%B', postgres: 'Month' } },
  { id: 'day2', label: 'Day of month, 2-digit', codes: { strftime: '%d', snowflake: 'DD', bigquery: '%d', postgres: 'DD' } },
  { id: 'dayPad', label: 'Day of month, space/no pad', codes: { strftime: '%e', snowflake: null, bigquery: '%e', postgres: 'FMDD' }, note: 'Snowflake has no unpadded-day element; DD always zero-pads. Postgres FMDD suppresses padding; strftime %e is platform-dependent (glibc).' },
  { id: 'weekdayAbbr', label: 'Weekday, abbreviated', codes: { strftime: '%a', snowflake: 'DY', bigquery: '%a', postgres: 'Dy' } },
  { id: 'weekdayFull', label: 'Weekday, full', codes: { strftime: '%A', snowflake: 'DAY', bigquery: '%A', postgres: 'Day' } },
  { id: 'hour24', label: 'Hour 00–23', codes: { strftime: '%H', snowflake: 'HH24', bigquery: '%H', postgres: 'HH24' } },
  { id: 'hour12', label: 'Hour 01–12', codes: { strftime: '%I', snowflake: 'HH12', bigquery: '%I', postgres: 'HH12' } },
  { id: 'minute', label: 'Minutes', codes: { strftime: '%M', snowflake: 'MI', bigquery: '%M', postgres: 'MI' }, note: 'The big trap: %M is minutes in strftime/BigQuery, but MM is month in Snowflake/Postgres, where minutes are MI.' },
  { id: 'second', label: 'Seconds', codes: { strftime: '%S', snowflake: 'SS', bigquery: '%S', postgres: 'SS' } },
  { id: 'ampm', label: 'AM/PM', codes: { strftime: '%p', snowflake: 'AM', bigquery: '%p', postgres: 'AM' } },
  { id: 'millis', label: 'Milliseconds (3 digits)', codes: { strftime: null, snowflake: 'FF3', bigquery: '%E3S', postgres: 'MS' }, note: 'strftime has no millisecond code (%f is microseconds). BigQuery %E3S includes the seconds digits — "SS.FF3" in Snowflake becomes "%S.%E3S" would double-print seconds; use %E3S alone where seconds+millis are wanted.' },
  { id: 'micros', label: 'Microseconds (6 digits)', codes: { strftime: '%f', snowflake: 'FF6', bigquery: '%E6S', postgres: 'US' }, note: 'BigQuery %E6S includes seconds; Snowflake FF6 / Postgres US are fractional-only.' },
  { id: 'dayOfYear', label: 'Day of year (001–366)', codes: { strftime: '%j', snowflake: null, bigquery: '%j', postgres: 'DDD' }, note: 'Snowflake has no day-of-year format element — compute DAYOFYEAR(col) instead.' },
  { id: 'isoWeek', label: 'ISO week number', codes: { strftime: '%V', snowflake: 'IW', bigquery: '%V', postgres: 'IW' }, note: 'Pair with the ISO year (%G / IYYY), not the calendar year, or year-boundary weeks land in the wrong year.' },
  { id: 'isoYear', label: 'ISO week-numbering year', codes: { strftime: '%G', snowflake: null, bigquery: '%G', postgres: 'IYYY' }, note: 'Snowflake exposes ISO year via YEAROFWEEKISO(), not a format element.' },
  { id: 'tzOffset', label: 'Timezone offset ±HH:MM', codes: { strftime: '%z', snowflake: 'TZH:TZM', bigquery: '%z', postgres: null }, note: 'Postgres offset rendering needs OF/TZ patterns and depends on the value type (timestamptz). strftime %z prints +HHMM without the colon on most platforms.' },
];

// Extra source-only aliases recognised when parsing.
const ALIASES = {
  strftime: { '%h': 'monthAbbr', '%F': null, '%T': null },
  snowflake: { HH: 'hour12', FF: 'micros', 'AM': 'ampm', 'PM': 'ampm' },
  bigquery: { '%F': null, '%T': null, '%E*S': 'micros' },
  postgres: { HH: 'hour12', 'PM': 'ampm', FMMonth: 'monthFull', FMMon: 'monthAbbr', FMDay: 'weekdayFull' },
};
// Composite codes expanded before tokenising.
const COMPOSITES = {
  strftime: { '%F': '%Y-%m-%d', '%T': '%H:%M:%S' },
  bigquery: { '%F': '%Y-%m-%d', '%T': '%H:%M:%S' },
  snowflake: {},
  postgres: {},
};

function codeIndex(system) {
  const idx = [];
  for (const t of TOKENS) if (t.codes[system]) idx.push({ code: t.codes[system], token: t });
  for (const [code, id] of Object.entries(ALIASES[system] || {})) {
    if (id) idx.push({ code, token: TOKENS.find((t) => t.id === id) });
  }
  // Longest first so HH24 beats HH, MMMM beats MM, FMDD beats DD.
  return idx.sort((a, b) => b.code.length - a.code.length);
}

// Tokenise a format string into canonical tokens + literals.
// Quoted literals: "..." in Snowflake/BigQuery/Postgres; %% in strftime/BigQuery.
export function parseFormat(system, format) {
  const warnings = [];
  let s = String(format || '');
  for (const [code, expansion] of Object.entries(COMPOSITES[system] || {})) {
    if (s.includes(code)) { warnings.push(`${code} expanded to ${expansion} before conversion.`); s = s.split(code).join(expansion); }
  }
  const idx = codeIndex(system);
  const parts = [];
  let i = 0, literal = '';
  const flush = () => { if (literal) { parts.push({ literal }); literal = ''; } };
  while (i < s.length) {
    const ch = s[i];
    if (ch === '"' && system !== 'strftime') {
      const end = s.indexOf('"', i + 1);
      if (end === -1) { warnings.push('Unterminated quoted literal — closing " not found.'); literal += s.slice(i + 1); break; }
      literal += s.slice(i + 1, end); i = end + 1; continue;
    }
    if (ch === '%' && (system === 'strftime' || system === 'bigquery') && s[i + 1] === '%') { literal += '%'; i += 2; continue; }
    const hit = idx.find(({ code }) => {
      const slice = s.slice(i, i + code.length);
      // Snowflake/Postgres elements are case-insensitive-ish (Postgres output
      // case follows the pattern); match case-insensitively for word codes.
      return system === 'strftime' || system === 'bigquery' ? slice === code : slice.toUpperCase() === code.toUpperCase();
    });
    if (hit) { flush(); parts.push({ token: hit.token }); i += hit.code.length; continue; }
    if (ch === '%' && (system === 'strftime' || system === 'bigquery')) {
      warnings.push(`Unknown ${system} code "${s.slice(i, i + 2)}" left as literal text — check it against the table below.`);
    }
    literal += ch; i++;
  }
  flush();
  return { parts, warnings };
}

function emitLiteral(system, lit) {
  if (!lit) return '';
  if (system === 'strftime' || system === 'bigquery') return lit.replaceAll('%', '%%');
  // Quote literal runs containing letters in Snowflake/Postgres so e.g. the
  // "T" in ISO formats is not read as a format element.
  return /[A-Za-z]/.test(lit) ? `"${lit.replaceAll('"', '')}"` : lit;
}

export function convertFormat(from, to, format) {
  const errors = [];
  if (!SYSTEMS.some((s) => s.id === from)) errors.push('Choose a source system.');
  if (!SYSTEMS.some((s) => s.id === to)) errors.push('Choose a target system.');
  if (!String(format || '').trim()) errors.push('Enter a format string, e.g. %Y-%m-%d %H:%M:%S or YYYY-MM-DD HH24:MI:SS.');
  if (errors.length) return { errors };
  const { parts, warnings } = parseFormat(from, format);
  let out = '';
  const used = [];
  for (const p of parts) {
    if (p.literal !== undefined) { out += emitLiteral(to, p.literal); continue; }
    const code = p.token.codes[to];
    used.push(p.token);
    if (!code) {
      warnings.push(`No ${to} equivalent for ${p.token.label} (${p.token.codes[from]}). ${p.token.note || ''}`.trim());
      out += `[${p.token.label}]`;
    } else {
      if (p.token.note && (p.token.id === 'minute' || p.token.id === 'millis' || p.token.id === 'micros' || p.token.id === 'tzOffset')) warnings.push(p.token.note);
      out += code;
    }
  }
  return { errors: [], output: out, warnings: [...new Set(warnings)], tokensUsed: used.map((t) => t.id) };
}

export function convertAll(from, format) {
  const results = {};
  for (const s of SYSTEMS) results[s.id] = s.id === from ? { output: format, warnings: [] } : convertFormat(from, s.id, format);
  return results;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (n, w = 2) => String(n).padStart(w, '0');

function isoWeekParts(d) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - day + 3);
  const isoYear = date.getUTCFullYear();
  const firstThu = new Date(Date.UTC(isoYear, 0, 4));
  const fday = (firstThu.getUTCDay() + 6) % 7;
  firstThu.setUTCDate(firstThu.getUTCDate() - fday + 3);
  return { week: 1 + Math.round((date - firstThu) / 6048e5), year: isoYear };
}

// Render a sample datetime through canonical tokens, so every system's
// format can be shown producing (or failing to produce) the same string.
export function renderExample(from, format, sampleIso) {
  const d = new Date(sampleIso);
  if (Number.isNaN(d.getTime())) return { error: 'Sample datetime is not parseable — use e.g. 2026-12-19T14:05:09.' };
  const { parts } = parseFormat(from, format);
  const doy = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5);
  const iso = isoWeekParts(d);
  const vals = {
    year4: String(d.getFullYear()), year2: pad(d.getFullYear() % 100),
    month2: pad(d.getMonth() + 1), monthAbbr: MONTHS[d.getMonth()].slice(0, 3), monthFull: MONTHS[d.getMonth()],
    day2: pad(d.getDate()), dayPad: String(d.getDate()),
    weekdayAbbr: DAYS[d.getDay()].slice(0, 3), weekdayFull: DAYS[d.getDay()],
    hour24: pad(d.getHours()), hour12: pad(d.getHours() % 12 || 12),
    minute: pad(d.getMinutes()), second: pad(d.getSeconds()),
    ampm: d.getHours() < 12 ? 'AM' : 'PM',
    millis: pad(d.getMilliseconds(), 3), micros: pad(d.getMilliseconds(), 3) + '000',
    dayOfYear: pad(doy, 3), isoWeek: pad(iso.week), isoYear: String(iso.year),
    tzOffset: '+05:30 (sample zone)',
  };
  return { rendered: parts.map((p) => (p.literal !== undefined ? p.literal : vals[p.token.id])).join('') };
}

export const PRESETS = [
  { label: 'ISO timestamp', from: 'strftime', format: '%Y-%m-%d %H:%M:%S' },
  { label: 'Snowflake load format', from: 'snowflake', format: 'YYYY-MM-DD HH24:MI:SS.FF3' },
  { label: 'US report date', from: 'bigquery', format: '%m/%d/%Y' },
  { label: 'Postgres verbose', from: 'postgres', format: 'Dy, DD Mon YYYY HH12:MI AM' },
  { label: 'Partition path', from: 'strftime', format: 'year=%Y/month=%m/day=%d' },
];
