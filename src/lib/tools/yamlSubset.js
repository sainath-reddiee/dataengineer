// Tolerant YAML subset parser — written in-house because the repo has no YAML
// dependency (checked package.json 20 Dec 2026: no yaml/js-yaml). Supports what
// dbt / Airflow / Kubernetes / SodaCL configs actually use: block mappings and
// sequences, flow [ ] { }, quoted/plain scalars, anchors/aliases/merge keys,
// block scalars | >, comments, multi-document ---, duplicate-key and tab errors.
// NOT supported (reported, not silently mangled): complex ? keys, sets, binary,
// custom-tag semantics (!!str etc. are stripped with a warning), sexagesimal numbers.

function stripComment(s) {
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q && s[i - 1] !== '\\') q = null; }
    else if (c === '"' || c === "'") q = c;
    else if (c === '#' && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i).replace(/\s+$/, '');
  }
  return s;
}
export function parseScalar(raw, ctx) {
  let s = raw.trim();
  if (s === '' || s === '~' || /^(null|Null|NULL)$/.test(s)) return null;
  if (/^(true|True|TRUE)$/.test(s)) return true;
  if (/^(false|False|FALSE)$/.test(s)) return false;
  if (/^"(?:[^"\\]|\\.)*"$/.test(s)) { try { return JSON.parse(s); } catch { ctx.errors.push(`Line ${ctx.line}: bad double-quoted string`); return s; } }
  if (/^'.*'$/.test(s)) return s.slice(1, -1).replace(/''/g, "'");
  if (/^-?(0|[1-9]\d*)$/.test(s)) return parseInt(s, 10);
  if (/^-?(\d+\.\d*|\.\d+)([eE][+-]?\d+)?$/.test(s) || /^-?\d+[eE][+-]?\d+$/.test(s)) return parseFloat(s);
  if (/^(yes|no|on|off)$/i.test(s)) ctx.warnings.push(`Line ${ctx.line}: "${s}" read as a string (YAML 1.2). Quote it or use true/false if a boolean was meant — a classic dbt/Airflow surprise.`);
  if (s.includes(': ') ) ctx.warnings.push(`Line ${ctx.line}: plain scalar contains ": " — quote it, or parsers may read it as a nested mapping.`);
  if (s.includes('{{')) ctx.warnings.push(`Line ${ctx.line}: unquoted Jinja {{ }} — in dbt YAML, quote values starting with { or the flow-mapping parser will choke.`);
  return s;
}
// Flow value: [a, b], {k: v}, nested, quoted strings.
function parseFlow(s, ctx) {
  let i = 0;
  const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };
  function value() {
    ws();
    if (s[i] === '[') { i++; const arr = []; ws(); if (s[i] === ']') { i++; return arr; }
      for (;;) { arr.push(value()); ws(); if (s[i] === ',') { i++; continue; } if (s[i] === ']') { i++; return arr; } ctx.errors.push(`Line ${ctx.line}: expected , or ] in flow sequence`); return arr; } }
    if (s[i] === '{') { i++; const obj = {}; ws(); if (s[i] === '}') { i++; return obj; }
      for (;;) { ws(); const k = scalarToken(); ws(); if (s[i] === ':') i++; obj[String(k)] = value(); ws();
        if (s[i] === ',') { i++; continue; } if (s[i] === '}') { i++; return obj; } ctx.errors.push(`Line ${ctx.line}: expected , or } in flow mapping`); return obj; } }
    return scalarToken();
  }
  function scalarToken() {
    ws();
    if (s[i] === '"' || s[i] === "'") { const q = s[i]; let j = i + 1;
      while (j < s.length && !(s[j] === q && s[j - 1] !== '\\')) j++;
      const tok = s.slice(i, j + 1); i = j + 1; return parseScalar(tok, ctx); }
    let j = i; while (j < s.length && !',]}:'.includes(s[j])) j++;
    const tok = s.slice(i, j).trim(); i = j; return parseScalar(tok, ctx);
  }
  const v = value(); ws();
  if (i < s.length) ctx.errors.push(`Line ${ctx.line}: trailing characters after flow value: "${s.slice(i)}"`);
  return v;
}

export function parseYaml(text) {
  const ctx = { errors: [], warnings: [], anchors: {} };
  const rawLines = String(text || '').split('\n');
  rawLines.forEach((l, idx) => {
    if (/^\t| \t/.test(l) && l.trim()) ctx.errors.push(`Line ${idx + 1}: tab indentation — YAML forbids tabs for indentation. Replace with spaces (the #1 dbt/Airflow YAML failure).`);
  });
  // Split documents on --- / ...
  const docs = [[]];
  rawLines.forEach((l, idx) => {
    if (/^---(\s|$)/.test(l)) { if (docs[docs.length - 1].length) docs.push([]); }
    else if (/^\.\.\.\s*$/.test(l)) docs.push([]);
    else docs[docs.length - 1].push({ raw: l, line: idx + 1 });
  });
  const parsed = docs.filter((d) => d.some((x) => stripComment(x.raw).trim()))
    .map((d) => parseDocument(d, ctx));
  return { value: parsed[0] ?? null, documents: parsed, errors: ctx.errors, warnings: ctx.warnings,
    anchors: Object.keys(ctx.anchors) };
}

function parseDocument(lines, ctx) {
  // Tokenise to {indent, content, line}, keeping raw for block scalars.
  let pos = 0;
  const peek = () => {
    let p = pos;
    while (p < lines.length) {
      const c = stripComment(lines[p].raw);
      if (c.trim()) return { indent: c.match(/^ */)[0].length, content: c.trim(), line: lines[p].line, idx: p };
      p++;
    }
    return null;
  };
  const advance = () => { const t = peek(); pos = t ? t.idx + 1 : lines.length; return t; };

  function blockScalar(header, parentIndent, lineNo) {
    const folded = header.startsWith('>');
    const chomp = header.includes('-') ? 'strip' : header.includes('+') ? 'keep' : 'clip';
    const collected = [];
    let blockIndent = null;
    while (pos < lines.length) {
      const raw = lines[pos].raw;
      if (raw.trim()) {
        const ind = raw.match(/^ */)[0].length;
        if (blockIndent === null) blockIndent = ind;
        if (ind < blockIndent || ind <= parentIndent) break;
        collected.push(raw.slice(blockIndent));
      } else collected.push('');
      pos++;
    }
    while (collected.length && collected[collected.length - 1] === '') collected.pop();
    let body = folded
      ? collected.join('\n').replace(/([^\n])\n(?=[^\n])/g, '$1 ')
      : collected.join('\n');
    if (chomp === 'clip' && body) body += '\n';
    if (!collected.length) ctx.warnings.push(`Line ${lineNo}: empty block scalar`);
    return body;
  }

  function inlineValue(rawVal, indent, lineNo) {
    let s = rawVal.trim();
    // Tag
    const tag = s.match(/^(!{1,2}[\w/-]+)\s+(.*)$/);
    if (tag) { ctx.warnings.push(`Line ${lineNo}: tag ${tag[1]} stripped — custom-tag semantics are not evaluated by this subset parser.`); s = tag[2]; }
    // Anchor
    let anchor = null;
    const am = s.match(/^&([\w-]+)\s*(.*)$/);
    if (am) { anchor = am[1]; s = am[2]; }
    let v;
    if (s === '') { const n = peek(); v = (n && n.indent > indent) ? parseBlock(n.indent) : null; }
    else if (/^[|>][+-]?\d*$/.test(s)) v = blockScalar(s, indent, lineNo);
    else if (s.startsWith('*')) {
      const name = s.slice(1).trim();
      if (!(name in ctx.anchors)) { ctx.errors.push(`Line ${lineNo}: alias *${name} has no matching anchor &${name}`); v = null; }
      else v = structuredCloneSafe(ctx.anchors[name]);
    } else if (s.startsWith('[') || s.startsWith('{')) v = parseFlow(s, { ...ctx, line: lineNo });
    else v = parseScalar(s, { ...ctx, line: lineNo });
    if (anchor) ctx.anchors[anchor] = v;
    return v;
  }

  function parseBlock(indent) {
    const first = peek();
    if (!first) return null;
    if (first.content.startsWith('- ') || first.content === '-') return parseSeq(indent);
    if (findKeyColon(first.content) >= 0) return parseMap(indent);
    const t = advance(); return inlineValue(t.content, indent - 1, t.line);
  }
  function findKeyColon(s) {
    let q = null, depth = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === q && s[i - 1] !== '\\') q = null; }
      else if (c === '"' || c === "'") q = c;
      else if ('[{'.includes(c)) depth++;
      else if (']}'.includes(c)) depth--;
      else if (c === ':' && depth === 0 && (i === s.length - 1 || s[i + 1] === ' ')) return i;
    }
    return -1;
  }
  function parseMap(indent) {
    const obj = {}; const seen = new Map();
    for (;;) {
      const t = peek();
      if (!t || t.indent < indent) break;
      if (t.indent > indent) { ctx.errors.push(`Line ${t.line}: unexpected indentation (${t.indent} spaces, expected ${indent}) — check the line above for a missing value or stray indent.`); advance(); continue; }
      if (t.content.startsWith('- ')) break;
      const ci = findKeyColon(t.content);
      if (ci < 0) { ctx.errors.push(`Line ${t.line}: expected "key: value", got "${t.content}"`); advance(); continue; }
      advance();
      let key = t.content.slice(0, ci).trim();
      if (key.startsWith('? ')) { ctx.errors.push(`Line ${t.line}: complex ? keys are outside this subset parser`); continue; }
      key = String(parseScalar(key, { ...ctx, line: t.line }));
      const rest = t.content.slice(ci + 1).trim();
      const val = inlineValue(rest, indent, t.line);
      if (key === '<<') { // merge key
        const sources = Array.isArray(val) ? val : [val];
        for (const src of sources.reverse()) if (src && typeof src === 'object')
          for (const [k, v] of Object.entries(src)) if (!(k in obj)) obj[k] = v;
        continue;
      }
      if (seen.has(key)) ctx.errors.push(`Line ${t.line}: duplicate key "${key}" (first defined line ${seen.get(key)}) — most parsers silently keep the last one, which is how a dbt config quietly loses a block.`);
      seen.set(key, t.line);
      obj[key] = val;
    }
    return obj;
  }
  function parseSeq(indent) {
    const arr = [];
    for (;;) {
      const t = peek();
      if (!t || t.indent !== indent || !(t.content.startsWith('- ') || t.content === '-')) break;
      advance();
      const rest = t.content === '-' ? '' : t.content.slice(2);
      if (rest === '') {
        const n = peek();
        arr.push(n && n.indent > indent ? parseBlock(n.indent) : null);
      } else if (findKeyColon(rest) >= 0 && !rest.startsWith('{')) {
        // "- key: value" — mapping whose indent is indent+2; rewind by injecting a virtual line.
        lines.splice(pos, 0, { raw: ' '.repeat(indent + 2) + rest, line: t.line });
        arr.push(parseMap(indent + 2));
      } else {
        arr.push(inlineValue(rest, indent, t.line));
      }
    }
    return arr;
  }
  const first = peek();
  if (!first) return null;
  const v = parseBlock(first.indent);
  const left = peek();
  if (left) ctx.errors.push(`Line ${left.line}: could not parse from here — indentation or structure problem above this line.`);
  return v;
}
const structuredCloneSafe = (v) => v === undefined ? v : JSON.parse(JSON.stringify(v));

// ---- Emitters ----
const needsQuote = (s) => s === '' || /[:#\[\]{}&*!|>'"%@`,]/.test(s) || /^\s|\s$/.test(s)
  || /^(true|false|null|yes|no|on|off|~)$/i.test(s) || /^-?[\d.]+$/.test(s) || s.startsWith('- ');
export function toYaml(v, indent = 0) {
  const pad = ' '.repeat(indent);
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'string') return needsQuote(v) ? JSON.stringify(v) : v;
  if (typeof v !== 'object') return String(v);
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    return v.map((item) => {
      if (item && typeof item === 'object') {
        const inner = toYaml(item, indent + 2);
        return `${pad}- ${inner.trimStart().replace(/\n/g, '\n')}`;
      }
      return `${pad}- ${toYaml(item, 0)}`;
    }).join('\n');
  }
  const entries = Object.entries(v);
  if (!entries.length) return '{}';
  return entries.map(([k, val]) => {
    if (val && typeof val === 'object' && Object.keys(val).length)
      return `${pad}${k}:\n${toYaml(val, indent + 2)}`;
    return `${pad}${k}: ${toYaml(val, 0)}`;
  }).join('\n');
}
const tomlVal = (v) => typeof v === 'string' ? JSON.stringify(v)
  : Array.isArray(v) ? `[${v.map(tomlVal).join(', ')}]`
  : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${k} = ${tomlVal(x)}`).join(', ')} }`
  : String(v);
export function toToml(v, path = '', out = []) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return `# TOML needs a table at the top level\nvalue = ${tomlVal(v)}`;
  const scalars = Object.entries(v).filter(([, x]) => !(x && typeof x === 'object' && !Array.isArray(x))
    && !(Array.isArray(x) && x.length && x.every((i) => i && typeof i === 'object' && !Array.isArray(i))));
  const tables = Object.entries(v).filter(([k]) => !scalars.some(([s]) => s === k));
  if (path) out.push(`\n[${path}]`);
  for (const [k, x] of scalars) out.push(`${k} = ${x === null ? '""  # TOML has no null — empty string substituted' : tomlVal(x)}`);
  for (const [k, x] of tables) {
    if (Array.isArray(x)) for (const item of x) { out.push(`\n[[${path ? path + '.' : ''}${k}]]`);
      for (const [ik, iv] of Object.entries(item)) if (!(iv && typeof iv === 'object' && !Array.isArray(iv))) out.push(`${ik} = ${iv === null ? '""' : tomlVal(iv)}`); }
    else toToml(x, path ? `${path}.${k}` : k, out);
  }
  return out.join('\n').trim() + '\n';
}

export function runYaml(v) {
  const text = String(v.input || '');
  if (!text.trim()) return { errors: ['Paste YAML (or JSON) to validate and convert.'] };
  let value, errors = [], warnings = [], anchors = [], documents = 1, sourceKind = 'yaml';
  const trimmed = text.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try { value = JSON.parse(trimmed); sourceKind = 'json'; }
    catch { /* maybe flow YAML — fall through */ }
  }
  if (sourceKind !== 'json') {
    const r = parseYaml(text);
    value = r.value; errors = r.errors; warnings = r.warnings; anchors = r.anchors; documents = r.documents.length;
    if (documents > 1) warnings.push(`${documents} documents found (--- separated). Conversion below shows document 1; validate each document before applying.`);
  }
  if (errors.length) return { errors, warnings, value, anchors, documents, sourceKind };
  const target = v.target || 'json';
  const output = target === 'json' ? JSON.stringify(value, null, 2)
    : target === 'toml' ? toToml(value) : toYaml(value) + '\n';
  const stats = countNodes(value);
  return { errors, warnings, value, output, target, anchors, documents, sourceKind, stats };
}
function countNodes(v, acc = { keys: 0, maxDepth: 0 }, depth = 0) {
  acc.maxDepth = Math.max(acc.maxDepth, depth);
  if (v && typeof v === 'object') {
    if (!Array.isArray(v)) acc.keys += Object.keys(v).length;
    for (const x of Object.values(v)) countNodes(x, acc, depth + 1);
  }
  return acc;
}
