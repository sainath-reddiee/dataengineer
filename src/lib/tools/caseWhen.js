// CASE WHEN generator. Pure, no I/O.
// Rules are "condition => label" lines. For numeric band conditions
// (x >= a AND x < b, x BETWEEN a AND b) it checks overlaps and gaps —
// heuristic text analysis, labelled as such; it cannot evaluate
// arbitrary predicates.

export function parseRules(text) {
  return String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
    const idx = line.indexOf('=>');
    if (idx === -1) return { raw: line, condition: line, label: '' };
    return { raw: line, condition: line.slice(0, idx).trim(), label: line.slice(idx + 2).trim() };
  });
}

function bandOf(condition) {
  let m = condition.match(/>=\s*(-?\d+(?:\.\d+)?)\s+AND\s+\S+\s*<\s*(-?\d+(?:\.\d+)?)/i)
    || condition.match(/BETWEEN\s+(-?\d+(?:\.\d+)?)\s+AND\s+(-?\d+(?:\.\d+)?)/i);
  if (m) return { lo: Number(m[1]), hi: Number(m[2]), hiInclusive: /BETWEEN/i.test(condition) };
  m = condition.match(/<\s*(-?\d+(?:\.\d+)?)/);
  if (m && !/>/.test(condition)) return { lo: -Infinity, hi: Number(m[1]), hiInclusive: false };
  m = condition.match(/>=\s*(-?\d+(?:\.\d+)?)/);
  if (m && !/</.test(condition)) return { lo: Number(m[1]), hi: Infinity, hiInclusive: true };
  return null;
}

function evalNumeric(condition, x) {
  // Only the band shapes above; anything else returns null (unknown).
  const band = bandOf(condition);
  if (band) return x >= band.lo && (band.hiInclusive ? x <= band.hi : x < band.hi);
  let m = condition.match(/^[\w.]+\s*=\s*(-?\d+(?:\.\d+)?)$/);
  if (m) return x === Number(m[1]);
  m = condition.match(/^[\w.]+\s*>\s*(-?\d+(?:\.\d+)?)$/);
  if (m) return x > Number(m[1]);
  m = condition.match(/^[\w.]+\s*<=\s*(-?\d+(?:\.\d+)?)$/);
  if (m) return x <= Number(m[1]);
  return null;
}

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

export function generateCaseWhen(input = {}) {
  const errors = [];
  const warnings = [];
  const mode = input.mode === 'simple' ? 'simple' : 'searched';
  const subject = String(input.subject ?? '').trim();
  const alias = String(input.alias ?? 'category').trim() || 'category';
  const elseLabel = String(input.elseLabel ?? '').trim();
  const rules = parseRules(input.rules);
  if (mode === 'simple' && !subject) errors.push('Simple CASE needs a subject expression (e.g. status).');
  if (!rules.length) errors.push('Add at least one rule line: condition => label.');
  rules.forEach((r, i) => {
    if (!r.condition) errors.push(`Rule ${i + 1} has no condition.`);
    if (!r.label) errors.push(`Rule ${i + 1} ("${r.raw}") has no label — use condition => label.`);
  });
  if (!/^[A-Za-z_][\w]*$/.test(alias)) errors.push('Output alias must be a plain identifier.');
  if (errors.length) return { errors, warnings, rules };

  if (!elseLabel) warnings.push('No ELSE: unmatched rows return NULL. That is sometimes right (unknown stays unknown) and sometimes a silent data-loss bug — decide on purpose.');

  // Overlap / gap check on numeric bands (heuristic).
  const bands = rules.map((r, i) => ({ ...bandOf(r.condition), i, label: r.label })).filter((b) => b.lo !== undefined);
  if (bands.length >= 2 && bands.length === rules.length) {
    const sorted = [...bands].sort((a, b) => a.lo - b.lo);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1]; const cur = sorted[i];
      if (cur.lo < prev.hi || (cur.lo === prev.hi && prev.hiInclusive)) {
        warnings.push(`Overlap (heuristic): "${prev.label}" and "${cur.label}" both match around ${cur.lo}. CASE takes the first match, so rule order decides — make sure that is the intent.`);
      } else if (cur.lo > prev.hi) {
        warnings.push(`Gap (heuristic): values between ${prev.hi} and ${cur.lo} match neither "${prev.label}" nor "${cur.label}" and fall to ${elseLabel ? `ELSE '${elseLabel}'` : 'NULL'}.`);
      }
    }
  }

  const lines = rules.map((r) => mode === 'simple'
    ? `  WHEN ${r.condition} THEN ${q(r.label)}`
    : `  WHEN ${r.condition} THEN ${q(r.label)}`);
  const sql = `CASE${mode === 'simple' ? ` ${subject}` : ''}\n${lines.join('\n')}${elseLabel ? `\n  ELSE ${q(elseLabel)}` : ''}\nEND AS ${alias}`;

  // Test rows: evaluate numeric test values against searched rules.
  const testValues = String(input.testValues ?? '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  const testRows = testValues.map((tv) => {
    const x = Number(tv);
    if (!Number.isFinite(x) || mode === 'simple') return { value: tv, result: null, note: mode === 'simple' ? 'simple CASE: compare subject to each WHEN value' : 'not numeric — evaluate by hand' };
    for (const r of rules) {
      const hit = evalNumeric(r.condition, x);
      if (hit === true) return { value: tv, result: r.label, note: `matches: ${r.condition}` };
      if (hit === null) return { value: tv, result: null, note: `cannot evaluate "${r.condition}" as a numeric band` };
    }
    return { value: tv, result: elseLabel || 'NULL', note: 'no rule matched' };
  });
  const testCase = subject && mode === 'searched'
    ? sql.replace(new RegExp(`\\b${subject.replace(/[.*+?^${'{}'}()|[\\]\\\\]/g, '\\$&')}\\b`, 'g'), 'v')
    : sql;
  const testSql = testValues.length && mode === 'searched'
    ? `SELECT v AS test_value,\n${testCase.replace(/^/gm, '  ')}\nFROM (VALUES ${testValues.map((v) => `(${Number.isFinite(Number(v)) ? v : q(v)})`).join(', ')}) AS t(v);`
    : null;
  return { errors, warnings, rules, sql, testRows, testSql };
}
