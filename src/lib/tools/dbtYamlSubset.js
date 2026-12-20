// Minimal indentation-based YAML subset parser. Pure, no I/O, no deps.
// Supports what dbt schema.yml files actually use: nested maps, lists of
// scalars/maps, flow lists [a, b], flow maps {k: v}, quoted/plain scalars,
// numbers, booleans, null, comments, and block scalars (| and >).
// NOT supported (reported as parse errors, never guessed): anchors/aliases
// (&a / *a), merge keys (<<), tags (!!str), multi-document streams.

function stripComment(line) {
  let inS = false; let inD = false;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (c === "'" && !inD) inS = !inS;
    else if (c === '"' && !inS) inD = !inD;
    else if (c === '#' && !inS && !inD && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i);
  }
  return line;
}

export function parseYamlScalar(raw) {
  const s = String(raw).trim();
  if (s === '' || s === '~' || /^null$/i.test(s)) return null;
  if (/^(true|yes|on)$/i.test(s)) return true;
  if (/^(false|no|off)$/i.test(s)) return false;
  if (/^-?\d+$/.test(s)) return Number(s);
  if (/^-?\d*\.\d+$/.test(s)) return Number(s);
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return splitFlow(inner).map(parseYamlScalar);
  }
  if (s.startsWith('{') && s.endsWith('}')) {
    const inner = s.slice(1, -1).trim();
    const out = {};
    if (!inner) return out;
    for (const part of splitFlow(inner)) {
      const idx = part.indexOf(':');
      if (idx === -1) out[part.trim()] = null;
      else out[unquote(part.slice(0, idx).trim())] = parseYamlScalar(part.slice(idx + 1));
    }
    return out;
  }
  return unquote(s);
}

function splitFlow(inner) {
  const parts = []; let depth = 0; let inS = false; let inD = false; let cur = '';
  for (const c of inner) {
    if (c === "'" && !inD) inS = !inS;
    else if (c === '"' && !inS) inD = !inD;
    else if (!inS && !inD && (c === '[' || c === '{')) depth += 1;
    else if (!inS && !inD && (c === ']' || c === '}')) depth -= 1;
    if (c === ',' && depth === 0 && !inS && !inD) { parts.push(cur); cur = ''; } else cur += c;
  }
  if (cur.trim() !== '') parts.push(cur);
  return parts;
}

function unquote(s) {
  if (s.length >= 2 && s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1).replace(/''/g, "'");
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) {
    try { return JSON.parse(s); } catch { return s.slice(1, -1); }
  }
  return s;
}

export function parseYamlSubset(text) {
  const errors = [];
  const rawLines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  const lines = [];
  rawLines.forEach((raw, i) => {
    if (/\t/.test(raw)) errors.push(`Line ${i + 1}: tab indentation — YAML forbids tabs; use spaces.`);
    const noComment = stripComment(raw.replace(/\t/g, '  '));
    if (!noComment.trim() || noComment.trim() === '---') return;
    if (/[&*][A-Za-z0-9_-]+/.test(noComment) && /:\s*[&*]/.test(noComment)) {
      errors.push(`Line ${i + 1}: anchors/aliases are not supported by this parser — expand them before linting.`);
    }
    const indent = noComment.length - noComment.trimStart().length;
    lines.push({ indent, content: noComment.trim(), line: i + 1 });
  });
  if (!lines.length) return { value: null, errors: errors.length ? errors : ['Nothing to parse — paste a schema.yml first.'] };

  let pos = 0;
  function parseBlock(indent) {
    if (pos >= lines.length) return null;
    if (lines[pos].content.startsWith('- ') || lines[pos].content === '-') return parseList(indent);
    if (isMapLine(lines[pos].content)) return parseMap(indent);
    const v = parseYamlScalar(lines[pos].content); pos += 1; return v;
  }
  function isMapLine(c) { return /^[^:\[\]{},#]+:(\s|$)/.test(c) && !c.startsWith('- '); }
  function parseMap(indent) {
    const out = {};
    while (pos < lines.length && lines[pos].indent === indent && isMapLine(lines[pos].content)) {
      const { content, line } = lines[pos];
      const idx = content.indexOf(':');
      const key = unquote(content.slice(0, idx).trim());
      const rest = content.slice(idx + 1).trim();
      pos += 1;
      if (rest === '|' || rest === '>' || rest === '|-' || rest === '>-') {
        const parts = [];
        while (pos < lines.length && lines[pos].indent > indent) { parts.push(lines[pos].content); pos += 1; }
        out[key] = parts.join(rest.startsWith('>') ? ' ' : '\n');
      } else if (rest !== '') {
        out[key] = parseYamlScalar(rest);
      } else if (pos < lines.length && lines[pos].indent > indent) {
        out[key] = parseBlock(lines[pos].indent);
      } else if (pos < lines.length && lines[pos].indent === indent && (lines[pos].content.startsWith('- ') || lines[pos].content === '-')) {
        out[key] = parseList(indent); // YAML allows list items at parent indent
      } else {
        out[key] = null;
      }
      if (key === '<<') errors.push(`Line ${line}: merge keys (<<) are not supported by this parser.`);
    }
    return out;
  }
  function parseList(indent) {
    const out = [];
    while (pos < lines.length && lines[pos].indent === indent
      && (lines[pos].content.startsWith('- ') || lines[pos].content === '-')) {
      const { content } = lines[pos];
      const rest = content === '-' ? '' : content.slice(2).trim();
      if (rest === '') {
        pos += 1;
        out.push(pos < lines.length && lines[pos].indent > indent ? parseBlock(lines[pos].indent) : null);
      } else if (isMapLine(rest)) {
        // Rewrite "- key: value" as a map line at virtual indent+2.
        lines[pos] = { ...lines[pos], indent: indent + 2, content: rest };
        out.push(parseMap(indent + 2));
      } else {
        out.push(parseYamlScalar(rest));
        pos += 1;
      }
    }
    return out;
  }

  const value = parseBlock(lines[0].indent);
  if (pos < lines.length) {
    errors.push(`Line ${lines[pos].line}: could not parse from here — check indentation ("${lines[pos].content.slice(0, 60)}").`);
  }
  return { value, errors };
}
