// SQL lineage extractor — a stated subset, parsed honestly.
// Supported: WITH/CTEs, CREATE TABLE|VIEW [AS], INSERT INTO ... SELECT,
// SELECT ... FROM/JOIN (incl. LEFT/RIGHT/FULL/CROSS/INNER), table aliases,
// qualified + bare column references, expressions/functions, UNION [ALL],
// subqueries in FROM (inner tables surfaced). Not supported: dynamic SQL,
// PIVOT, lateral joins, procedural blocks, macros (dbt Jinja is stripped of
// {{ }} wrappers only). Anything it cannot resolve is listed, never guessed.

const KEYWORDS = new Set(('select from where join left right full inner outer cross on group by order having limit offset union all distinct as and or not null case when then else end between in is like exists cast over partition window qualify fetch first rows only pivot unpivot lateral tablesample using natural semi anti').split(' '));
const FUNCTIONS = new Set(('count sum avg min max coalesce nullif cast try_cast upper lower trim length substring substr concat date_trunc datediff dateadd current_date current_timestamp now row_number rank dense_rank lag lead first_value last_value round abs ceil floor coalesce ifnull nvl decode to_char to_date extract year month day').split(' '));

function stripNoise(sql) {
  return String(sql || '')
    .replace(/\{\{[^}]*\}\}/g, (m) => { // dbt ref/source -> bare table name
      const ref = m.match(/(?:ref|source)\s*\(\s*'([^']+)'\s*(?:,\s*'([^']+)')?/);
      return ref ? (ref[2] || ref[1]) : ' jinja_expr ';
    })
    .replace(/--.*$/gm, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/'(?:[^']|'')*'/g, "''")
    .replace(/"([^"]+)"/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]/g, '$1');
}

function splitTopLevel(text, sep = ',') {
  const parts = []; let depth = 0; let cur = '';
  for (const ch of text) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === sep && depth === 0) { parts.push(cur); cur = ''; } else cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function balanced(text, start) { // start at '(' -> [inner, endIndex]
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === '(') depth++;
    if (text[i] === ')') { depth--; if (depth === 0) return [text.slice(start + 1, i), i]; }
  }
  return [text.slice(start + 1), text.length];
}

const IDENT = '[A-Za-z_][\\w$]*';
const TABLE_RE = new RegExp(`\\b(?:from|join)\\s+(${IDENT}(?:\\.${IDENT}){0,2})(?:\\s+(?:as\\s+)?(?!(?:join|left|right|full|inner|outer|cross|on|where|group|order|having|limit|union|qualify)\\b)(${IDENT}))?`, 'gi');

function parseSelectBlock(sql, cteNames, unresolved) {
  const sources = new Map(); // alias(lower) -> table
  // Subqueries in FROM/JOIN: recurse for their tables, alias maps to (subquery)
  const subRe = /\b(?:from|join)\s*\(/gi; let m;
  const subqueryTables = [];
  while ((m = subRe.exec(sql))) {
    const [inner] = balanced(sql, m.index + m[0].length - 1);
    const sub = parseSelectBlock(inner, cteNames, unresolved);
    subqueryTables.push(...sub.sources);
    const after = sql.slice(m.index + m[0].length + inner.length + 1);
    const alias = after.match(new RegExp(`^\\s*(?:as\\s+)?(${IDENT})`, 'i'));
    if (alias && !KEYWORDS.has(alias[1].toLowerCase())) {
      sources.set(alias[1].toLowerCase(), `(subquery: ${sub.sources.map((s) => s.table).join(', ') || 'unknown'})`);
    } else unresolved.push('Subquery in FROM without an alias — its output columns cannot be attributed.');
  }
  while ((m = TABLE_RE.exec(sql))) {
    const table = m[1];
    if (KEYWORDS.has(table.toLowerCase())) continue;
    const alias = m[2] && !KEYWORDS.has(m[2].toLowerCase()) ? m[2] : table.split('.').pop();
    sources.set(alias.toLowerCase(), table);
  }
  for (const s of subqueryTables) {
    if (![...sources.values()].includes(s.table)) sources.set(s.alias.toLowerCase(), s.table);
  }

  const selectMatch = sql.match(/\bselect\b([\s\S]*?)(?:\bfrom\b|$)/i);
  const columns = [];
  if (selectMatch) {
    let list = selectMatch[1].replace(/^\s*distinct\b/i, '').trim();
    for (const item of splitTopLevel(list)) {
      const aliasMatch = item.match(new RegExp(`^(.*?)\\s+(?:as\\s+)?(${IDENT})$`, 'is'));
      const isBareRef = new RegExp(`^${IDENT}(\\.${IDENT})?$`).test(item.trim());
      const output = isBareRef ? item.trim().split('.').pop()
        : aliasMatch && !KEYWORDS.has(aliasMatch[2].toLowerCase()) ? aliasMatch[2] : null;
      const expr = isBareRef ? item.trim() : aliasMatch ? aliasMatch[1].trim() : item.trim();
      if (expr === '*' || new RegExp(`^${IDENT}\\.\\*$`).test(expr)) {
        unresolved.push(`SELECT ${expr} — star expansion needs the table schema; columns not enumerated.`);
        columns.push({ output: expr, expression: expr, sources: [], unresolved: true });
        continue;
      }
      const refs = [];
      const qualRe = new RegExp(`\\b(${IDENT})\\.(${IDENT})\\b`, 'g'); let q;
      const qualifiedSpans = [];
      while ((q = qualRe.exec(expr))) {
        qualifiedSpans.push([q.index, q.index + q[0].length]);
        const table = sources.get(q[1].toLowerCase());
        if (table) refs.push({ table, column: q[2] });
        else unresolved.push(`Unknown alias "${q[1]}" in "${expr}" — no matching FROM/JOIN alias.`);
      }
      const bareRe = new RegExp(`\\b(${IDENT})\\b`, 'g'); let b;
      while ((b = bareRe.exec(expr))) {
        const name = b[1]; const low = name.toLowerCase();
        if (KEYWORDS.has(low) || FUNCTIONS.has(low)) continue;
        if (qualifiedSpans.some(([s, e]) => b.index >= s && b.index < e)) continue;
        if (expr[b.index + name.length] === '(') continue; // function call
        const distinctTables = [...new Set(sources.values())];
        if (distinctTables.length === 1) refs.push({ table: distinctTables[0], column: name });
        else if (distinctTables.length > 1) unresolved.push(`Bare column "${name}" in "${expr}" is ambiguous across ${distinctTables.length} sources — qualify it to resolve.`);
        else unresolved.push(`Column "${name}" has no source table (no FROM clause found).`);
      }
      const dedup = [...new Map(refs.map((r) => [`${r.table}.${r.column}`, r])).values()];
      columns.push({ output: output || expr, expression: expr, sources: dedup, unresolved: dedup.length === 0 });
    }
  }
  return {
    sources: [...sources.entries()].map(([alias, table]) => ({ alias, table, isCte: cteNames.has(table.toLowerCase()) })),
    columns,
  };
}

export function extractLineage(rawSql) {
  const errors = [];
  if (!String(rawSql || '').trim()) return { errors: ['Paste a SQL statement first.'] };
  let sql = stripNoise(rawSql).trim().replace(/;\s*$/, '');
  const unresolved = [];

  let target = null;
  const create = sql.match(new RegExp(`^create\\s+(?:or\\s+replace\\s+)?(?:temp(?:orary)?\\s+)?(?:table|view)\\s+(?:if\\s+not\\s+exists\\s+)?(${IDENT}(?:\\.${IDENT}){0,2})`, 'i'));
  const insert = sql.match(new RegExp(`^insert\\s+into\\s+(${IDENT}(?:\\.${IDENT}){0,2})\\s*(\\([^)]*\\))?`, 'i'));
  if (create) { target = create[1]; sql = sql.replace(/^[\s\S]*?\bas\b/i, ''); }
  else if (insert) {
    target = insert[1];
    sql = sql.slice(insert[0].length);
    if (!/^\s*(with|select)\b/i.test(sql)) {
      return { errors: [], target, sources: [], columns: [], ctes: [], unresolved: ['INSERT without a SELECT (VALUES list) has no source lineage.'], mermaid: '', edges: [] };
    }
  }

  // CTEs: name AS ( ... ) [, ...] main-select
  const ctes = [];
  const cteNames = new Set();
  const cteSources = [];
  if (/^\s*with\b/i.test(sql)) {
    let rest = sql.replace(/^\s*with\s+(recursive\s+)?/i, '');
    for (;;) {
      const head = rest.match(new RegExp(`^(${IDENT})\\s*(\\([^)]*\\))?\\s+as\\s*\\(`, 'i'));
      if (!head) break;
      const open = rest.indexOf('(', head[0].length - 1);
      const [inner, end] = balanced(rest, open);
      cteNames.add(head[1].toLowerCase());
      const parsed = parseSelectBlock(inner, cteNames, unresolved);
      ctes.push({ name: head[1], sources: parsed.sources, columns: parsed.columns });
      cteSources.push(...parsed.sources);
      rest = rest.slice(end + 1).replace(/^\s*,\s*/, '');
      if (!new RegExp(`^${IDENT}\\s*(\\([^)]*\\))?\\s+as\\s*\\(`, 'i').test(rest)) break;
    }
    sql = rest;
  }

  if (!/\bselect\b/i.test(sql)) {
    return { errors: ['No SELECT found. Supported: SELECT, WITH ... SELECT, CREATE TABLE/VIEW AS SELECT, INSERT INTO ... SELECT.'] };
  }

  // UNION branches: parse each, merge columns by position/name.
  const branches = sql.split(/\bunion\s+(?:all\s+|distinct\s+)?/i);
  const allSources = new Map(); const columnsByOutput = new Map();
  for (const branch of branches) {
    const parsed = parseSelectBlock(branch, cteNames, unresolved);
    for (const s of parsed.sources) allSources.set(`${s.alias}:${s.table}`, s);
    for (const col of parsed.columns) {
      const key = col.output.toLowerCase();
      if (!columnsByOutput.has(key)) columnsByOutput.set(key, { ...col, sources: [...col.sources] });
      else {
        const existing = columnsByOutput.get(key);
        for (const s of col.sources) {
          if (!existing.sources.some((x) => x.table === s.table && x.column === s.column)) existing.sources.push(s);
        }
        existing.unresolved = existing.sources.length === 0;
      }
    }
  }
  for (const s of cteSources) if (!s.isCte) allSources.set(`${s.alias}:${s.table}`, s);

  const sources = [...allSources.values()];
  const columns = [...columnsByOutput.values()];
  const edges = [];
  for (const s of sources) if (target && !s.isCte) edges.push({ from: s.table, to: target, kind: 'table' });
  for (const c of columns) for (const s of c.sources) {
    edges.push({ from: `${s.table}.${s.column}`, to: target ? `${target}.${c.output}` : c.output, kind: 'column' });
  }

  const nodeId = (n) => n.replace(/[^\w]/g, '_');
  const mermaidLines = ['flowchart LR'];
  const seenNode = new Set();
  const node = (n) => { if (!seenNode.has(n)) { seenNode.add(n); mermaidLines.push(`  ${nodeId(n)}["${n}"]`); } };
  for (const e of edges.filter((x) => x.kind === 'table')) { node(e.from); node(e.to); mermaidLines.push(`  ${nodeId(e.from)} --> ${nodeId(e.to)}`); }
  if (!target) for (const s of sources) node(s.table);

  return {
    errors, target, sources, columns, ctes, edges,
    unresolved: [...new Set(unresolved)],
    mermaid: mermaidLines.join('\n'),
  };
}
