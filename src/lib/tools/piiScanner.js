// PII scanner — runs entirely in the browser; input never leaves the page.
// Detectors use pattern + checksum where one exists (Aadhaar Verhoeff,
// card Luhn) so lookalike numbers are reported as "pattern only", not hits.

const VERHOEFF_D = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
const VERHOEFF_P = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
export function verhoeffValid(digits) {
  let c = 0;
  const rev = String(digits).split('').reverse();
  for (let i = 0; i < rev.length; i++) c = VERHOEFF_D[c][VERHOEFF_P[i % 8][Number(rev[i])]];
  return c === 0;
}
export function luhnValid(digits) {
  let sum = 0; let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n; alt = !alt;
  }
  return digits.length >= 13 && sum % 10 === 0;
}
const PAN_HOLDER = { P: 'individual', C: 'company', H: 'HUF', F: 'firm', A: 'AOP', T: 'trust', B: 'BOI', L: 'local authority', J: 'juridical person', G: 'government' };

export function redact(value) {
  const v = String(value);
  if (v.includes('@')) { const [u, d] = v.split('@'); return `${u.slice(0, 2)}•••@${d}`; }
  const digits = v.replace(/\D/g, '');
  if (digits.length >= 7) return `•••${digits.slice(-4)}`;
  return `${v.slice(0, 2)}•••`;
}

// Scan one string; returns [{type, value, confidence, detail}]
export function scanValue(raw) {
  const text = String(raw ?? '');
  const hits = []; const claimed = [];
  const claim = (start, end) => claimed.push([start, end]);
  const overlaps = (s, e) => claimed.some(([a, b]) => s < b && e > a);
  const add = (type, m, confidence, detail) => {
    if (overlaps(m.index, m.index + m[0].length)) return;
    claim(m.index, m.index + m[0].length);
    hits.push({ type, value: m[0], redacted: redact(m[0]), confidence, detail });
  };
  for (const m of text.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) add('email', m, 'high', 'email pattern');
  for (const m of text.matchAll(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g)) {
    const holder = PAN_HOLDER[m[0][3]];
    add('pan', m, holder ? 'high' : 'medium', holder ? `PAN, holder type: ${holder}` : 'PAN-shaped; 4th character is not a known holder type');
  }
  for (const m of text.matchAll(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g)) add('ifsc', m, 'high', 'IFSC bank branch code');
  // Cards: 13-19 digits grouped or plain, Luhn decides.
  for (const m of text.matchAll(/\b(?:\d[ -]?){12,18}\d\b/g)) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) continue;
    const brand = /^4/.test(digits) ? 'Visa' : /^(5[1-5]|2[2-7])/.test(digits) ? 'Mastercard' : /^3[47]/.test(digits) ? 'Amex' : /^(60|65|81|82|508)/.test(digits) ? 'RuPay' : 'card';
    if (luhnValid(digits)) add('card', m, 'high', `${brand}, Luhn checksum valid`);
    else if (digits.length >= 15) add('card-like', m, 'low', `${brand}-shaped, Luhn checksum FAILED`);
  }
  // Aadhaar: 12 digits, starts 2-9, optionally grouped 4-4-4. Checksum decides.
  for (const m of text.matchAll(/\b[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}\b/g)) {
    const digits = m[0].replace(/\D/g, '');
    if (verhoeffValid(digits)) add('aadhaar', m, 'high', 'Aadhaar pattern + Verhoeff checksum valid');
    else add('aadhaar-like', m, 'low', '12-digit number, Verhoeff checksum FAILED — likely not Aadhaar');
  }
  // Indian mobile (+91 optional, starts 6-9) and generic international.
  for (const m of text.matchAll(/(?:\+91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}\b/g)) add('phone', m, 'high', 'Indian mobile pattern');
  for (const m of text.matchAll(/\+\d{1,3}[\s-]?\d{6,12}\b/g)) add('phone', m, 'medium', 'international phone pattern');
  return hits;
}

export function parseCsv(text) {
  const rows = []; let row = []; let field = ''; let quoted = false;
  const src = String(text).replace(/\r\n/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

const HEADER_HINTS = [
  [/e-?mail/i, 'email'], [/phone|mobile|contact|whatsapp/i, 'phone'],
  [/aadhaar|aadhar|uid/i, 'aadhaar'], [/\bpan\b|pan_?no|pan_?card/i, 'pan'],
  [/card|cc_?num|credit/i, 'card'], [/ifsc/i, 'ifsc'],
  [/name|address|dob|birth|gender|salary|passport|voter/i, 'personal'],
];

export function scanData(text, format = 'auto') {
  const errors = [];
  const src = String(text || '').trim();
  if (!src) return { errors: ['Paste CSV, JSON or SQL first — it is scanned locally, nothing is uploaded.'] };
  let fmt = format;
  if (fmt === 'auto') fmt = /^[[{]/.test(src) ? 'json' : /\b(insert\s+into|create\s+table|select)\b/i.test(src) ? 'sql' : 'csv';

  let columns = []; // {name, values[]}
  if (fmt === 'json') {
    try {
      const data = JSON.parse(src);
      const records = Array.isArray(data) ? data : [data];
      const keys = [...new Set(records.flatMap((r) => (r && typeof r === 'object' ? Object.keys(r) : ['value'])))];
      columns = keys.map((k) => ({ name: k, values: records.map((r) => (r && typeof r === 'object' ? r[k] : r)) }));
    } catch (e) { return { errors: [`JSON parse failed: ${e.message}`] }; }
  } else if (fmt === 'csv') {
    const rows = parseCsv(src);
    if (!rows.length) return { errors: ['No CSV rows found.'] };
    const header = rows[0];
    const looksHeader = header.some((h) => /[A-Za-z_]/.test(h) && scanValue(h).length === 0);
    const names = looksHeader ? header.map((h, i) => h.trim() || `col_${i + 1}`) : header.map((_, i) => `col_${i + 1}`);
    const body = looksHeader ? rows.slice(1) : rows;
    columns = names.map((name, i) => ({ name, values: body.map((r) => r[i] ?? '') }));
  } else { // sql / free text: one pseudo-column, plus column names from INSERT list
    const insertCols = src.match(/insert\s+into\s+[\w.]+\s*\(([^)]*)\)/i);
    columns = [{ name: insertCols ? `(${insertCols[1].trim()})` : 'sql_text', values: [src] }];
  }

  const report = columns.map((col) => {
    const byType = {}; let hitRows = 0; const samples = [];
    for (const v of col.values) {
      if (v == null || v === '') continue;
      const hits = scanValue(typeof v === 'object' ? JSON.stringify(v) : v);
      if (hits.length) hitRows++;
      for (const h of hits) {
        byType[h.type] = byType[h.type] || { count: 0, confidence: h.confidence, detail: h.detail };
        byType[h.type].count++;
        if (samples.length < 3 && h.confidence !== 'low') samples.push(h.redacted);
      }
    }
    const hint = HEADER_HINTS.find(([re]) => re.test(col.name))?.[1] || null;
    const total = col.values.filter((v) => v != null && v !== '').length;
    const confirmed = Object.entries(byType).filter(([t]) => !t.endsWith('-like'));
    const risk = confirmed.length && hitRows / Math.max(total, 1) > 0.5 ? 'high'
      : confirmed.length ? 'medium' : hint ? 'review' : 'low';
    return { name: col.name, rows: total, hitRows, byType, hint, risk, samples: [...new Set(samples)] };
  });

  return { errors, format: fmt, columns: report, maskingSql: buildMaskingSql(report) };
}

export function buildMaskingSql(report, table = 'your_table') {
  const risky = report.filter((c) => c.risk === 'high' || c.risk === 'medium' || c.hint);
  if (!risky.length) return '-- No confirmed PII columns: no masking SQL generated.';
  const expr = (col) => {
    const types = Object.keys(col.byType);
    const t = types.find((x) => !x.endsWith('-like')) || col.hint;
    switch (t) {
      case 'email': return `REGEXP_REPLACE(${col.name}, '^[^@]+', '***')`;
      case 'phone': case 'aadhaar': case 'card':
        return `'***' || RIGHT(REGEXP_REPLACE(${col.name}::STRING, '[^0-9]', ''), 4)`;
      case 'pan': case 'ifsc': return `LEFT(${col.name}, 2) || '***' || RIGHT(${col.name}, 1)`;
      default: return `'***MASKED***'`;
    }
  };
  const lines = risky.map((c) => `  ${expr(c)} AS ${c.name}  -- ${c.risk} risk${c.hint ? `, header hints ${c.hint}` : ''}`);
  return `-- Snowflake-style masking projection for ${table}.\n-- Adapt casts/functions for Postgres/BigQuery; prefer a masking POLICY for governance.\nSELECT\n${lines.join(',\n')}\nFROM ${table};`;
}
