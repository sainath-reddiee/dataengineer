// dbt Jinja macro playground engine — a DOCUMENTED SUBSET renderer.
// Pure functions, no eval(), no I/O. It is deliberately not Jinja2:
// supported syntax is listed in SUPPORTED below and anything else fails
// loudly with the construct named, instead of rendering something wrong.
// dbt context stubs: ref(), source(), config(), var(), env_var(),
// is_incremental(), this. No adapter, no graph, no warehouse.

export const JINJA_MAX_CHARS = 50000;
export const SUPPORTED_FILTERS = ['upper', 'lower', 'title', 'capitalize', 'trim', 'replace', 'default', 'join', 'length', 'first', 'last', 'sort', 'unique', 'int', 'float', 'string', 'round', 'abs', 'list'];
export const SUPPORTED = {
  statements: ['if / elif / else', 'for / endfor (loop.index, loop.first, loop.last, loop.length)', 'set', 'macro / endmacro + calls', 'raw', 'comments {# #}', 'whitespace trim {{- -}} {%- -%}'],
  expressions: ['variables + dotted/indexed access', 'string/number/bool/none literals', 'lists and dicts', '+ - * / // % and ~ concatenation', '== != < <= > >=, in / not in, and / or / not', 'is defined / is not defined'],
  filters: SUPPORTED_FILTERS,
  dbtStubs: ["ref('model')", "source('src', 'table')", 'config(...) (renders empty, recorded)', "var('name', default)", "env_var('NAME', default)", 'is_incremental()', 'this'],
  notSupported: ['import / from / include / extends / block', 'namespace()', 'do, filter blocks, call blocks, with', 'adapter.* and graph/context objects', 'tests other than defined (is odd, is string, ...)', 'macro varargs/kwargs magic', 'Python methods (.split(), .items(), ...)'],
};

const UNDEFINED = (name) => ({ __undefined: name });
const isUndef = (v) => v && typeof v === 'object' && '__undefined' in v;

function truthy(v) {
  if (isUndef(v) || v == null || v === false) return false;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string' || Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') return Object.keys(v).length > 0;
  return true;
}
export function jinjaStringify(v) {
  if (isUndef(v)) throw new Error(`'${v.__undefined}' is undefined — define it in the context JSON or guard with | default(...) / is defined.`);
  if (v == null) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (Array.isArray(v)) return `[${v.map((x) => (typeof x === 'string' ? `'${x}'` : jinjaStringify(x))).join(', ')}]`;
  if (typeof v === 'object') return `{${Object.entries(v).map(([k, x]) => `'${k}': ${typeof x === 'string' ? `'${x}'` : jinjaStringify(x)}`).join(', ')}}`;
  return String(v);
}

// ---------- tokenizer ----------
function tokenizeTemplate(src) {
  const tokens = []; let i = 0; let line = 1;
  const pushText = (text, trimLeft) => {
    let t = text;
    if (trimLeft) t = t.replace(/^\s+/, '');
    if (t) tokens.push({ type: 'text', value: t, line });
    line += (text.match(/\n/g) || []).length;
  };
  let trimNextLeft = false;
  while (i < src.length) {
    const starts = ['{{', '{%', '{#'].map((s) => src.indexOf(s, i)).filter((x) => x !== -1);
    if (!starts.length) { pushText(src.slice(i), trimNextLeft); break; }
    const start = Math.min(...starts);
    let text = src.slice(i, start);
    const kind = src.slice(start, start + 2);
    const trimPrev = src[start + 2] === '-';
    if (trimPrev) text = text.replace(/\s+$/, '');
    pushText(text, trimNextLeft); trimNextLeft = false;
    const close = kind === '{{' ? '}}' : kind === '{%' ? '%}' : '#}';
    const end = src.indexOf(close, start + 2);
    if (end === -1) throw new Error(`Line ${line}: unclosed ${kind} — missing ${close}.`);
    let inner = src.slice(start + 2 + (trimPrev ? 1 : 0), end);
    if (inner.endsWith('-')) { trimNextLeft = true; inner = inner.slice(0, -1); }
    const tokLine = line;
    line += (src.slice(start, end + 2).match(/\n/g) || []).length;
    if (kind === '{{') tokens.push({ type: 'expr', value: inner.trim(), line: tokLine });
    else if (kind === '{%') tokens.push({ type: 'stmt', value: inner.trim(), line: tokLine });
    i = end + 2;
  }
  return tokens;
}

// ---------- expression parser ----------
function lexExpr(src, line) {
  const toks = []; let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i += 1; continue; }
    if (c === "'" || c === '"') {
      let j = i + 1; let out = '';
      while (j < src.length && src[j] !== c) {
        if (src[j] === '\\' && j + 1 < src.length) { out += src[j + 1] === 'n' ? '\n' : src[j + 1] === 't' ? '\t' : src[j + 1]; j += 2; }
        else { out += src[j]; j += 1; }
      }
      if (j >= src.length) throw new Error(`Line ${line}: unterminated string.`);
      toks.push({ t: 'str', v: out }); i = j + 1; continue;
    }
    if (/[0-9]/.test(c)) {
      const m = src.slice(i).match(/^\d+(\.\d+)?/); toks.push({ t: 'num', v: Number(m[0]) }); i += m[0].length; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      const m = src.slice(i).match(/^[A-Za-z_][A-Za-z0-9_]*/); toks.push({ t: 'name', v: m[0] }); i += m[0].length; continue;
    }
    const two = src.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '//'].includes(two)) { toks.push({ t: 'op', v: two }); i += 2; continue; }
    if ('+-*/%~<>()[],.:|={}'.includes(c)) { toks.push({ t: 'op', v: c }); i += 1; continue; }
    throw new Error(`Line ${line}: unexpected character "${c}" in expression.`);
  }
  toks.push({ t: 'eof', v: '' });
  return toks;
}

class ExprParser {
  constructor(src, line) { this.toks = lexExpr(src, line); this.pos = 0; this.line = line; }
  peek() { return this.toks[this.pos]; }
  next() { const t = this.toks[this.pos]; this.pos += 1; return t; }
  expect(v) { const t = this.next(); if (t.v !== v) throw new Error(`Line ${this.line}: expected "${v}", got "${t.v || 'end'}".`); }
  parse() { const e = this.parseOr(); if (this.peek().t !== 'eof') throw new Error(`Line ${this.line}: trailing "${this.peek().v}" in expression.`); return e; }
  parseOr() { let l = this.parseAnd(); while (this.peek().v === 'or') { this.next(); l = { k: 'or', l, r: this.parseAnd() }; } return l; }
  parseAnd() { let l = this.parseNot(); while (this.peek().v === 'and') { this.next(); l = { k: 'and', l, r: this.parseNot() }; } return l; }
  parseNot() { if (this.peek().v === 'not') { this.next(); return { k: 'not', v: this.parseNot() }; } return this.parseCompare(); }
  parseCompare() {
    let l = this.parseAdd();
    for (;;) {
      const p = this.peek();
      if (['==', '!=', '<', '<=', '>', '>='].includes(p.v)) { this.next(); l = { k: 'cmp', op: p.v, l, r: this.parseAdd() }; }
      else if (p.v === 'in') { this.next(); l = { k: 'in', l, r: this.parseAdd(), neg: false }; }
      else if (p.v === 'not' && this.toks[this.pos + 1]?.v === 'in') { this.next(); this.next(); l = { k: 'in', l, r: this.parseAdd(), neg: true }; }
      else if (p.v === 'is') {
        this.next(); let neg = false;
        if (this.peek().v === 'not') { this.next(); neg = true; }
        const test = this.next();
        if (test.v !== 'defined') throw new Error(`Line ${this.line}: test "is ${test.v}" is not supported — only "is defined" / "is not defined".`);
        l = { k: 'defined', v: l, neg };
      } else break;
    }
    return l;
  }
  parseAdd() {
    let l = this.parseMul();
    while (['+', '-', '~'].includes(this.peek().v)) { const op = this.next().v; l = { k: 'bin', op, l, r: this.parseMul() }; }
    return l;
  }
  parseMul() {
    let l = this.parseUnary();
    while (['*', '/', '//', '%'].includes(this.peek().v)) { const op = this.next().v; l = { k: 'bin', op, l, r: this.parseUnary() }; }
    return l;
  }
  parseUnary() { if (this.peek().v === '-') { this.next(); return { k: 'neg', v: this.parseUnary() }; } return this.parsePostfix(); }
  parsePostfix() {
    let e = this.parsePrimary();
    for (;;) {
      const p = this.peek();
      if (p.v === '.') { this.next(); const attr = this.next(); if (attr.t !== 'name') throw new Error(`Line ${this.line}: expected attribute after ".".`); e = { k: 'attr', obj: e, attr: attr.v }; }
      else if (p.v === '[') { this.next(); const idx = this.parseOr(); this.expect(']'); e = { k: 'index', obj: e, idx }; }
      else if (p.v === '(') { e = { k: 'call', fn: e, ...this.parseArgs() }; }
      else if (p.v === '|') {
        this.next(); const f = this.next();
        if (f.t !== 'name') throw new Error(`Line ${this.line}: expected filter name after "|".`);
        if (!SUPPORTED_FILTERS.includes(f.v)) throw new Error(`Line ${this.line}: filter "${f.v}" is not in the supported subset (${SUPPORTED_FILTERS.join(', ')}).`);
        const args = this.peek().v === '(' ? this.parseArgs() : { args: [], kwargs: {} };
        e = { k: 'filter', name: f.v, v: e, ...args };
      } else break;
    }
    return e;
  }
  parseArgs() {
    this.expect('('); const args = []; const kwargs = {};
    if (this.peek().v !== ')') {
      for (;;) {
        if (this.peek().t === 'name' && this.toks[this.pos + 1]?.v === '=') {
          const key = this.next().v; this.next(); kwargs[key] = this.parseOr();
        } else args.push(this.parseOr());
        if (this.peek().v === ',') { this.next(); if (this.peek().v === ')') break; continue; }
        break;
      }
    }
    this.expect(')');
    return { args, kwargs };
  }
  parsePrimary() {
    const t = this.next();
    if (t.t === 'num' || t.t === 'str') return { k: 'lit', v: t.v };
    if (t.t === 'name') {
      if (['true', 'True'].includes(t.v)) return { k: 'lit', v: true };
      if (['false', 'False'].includes(t.v)) return { k: 'lit', v: false };
      if (['none', 'None'].includes(t.v)) return { k: 'lit', v: null };
      return { k: 'name', v: t.v };
    }
    if (t.v === '(') { const e = this.parseOr(); this.expect(')'); return e; }
    if (t.v === '[') {
      const items = [];
      if (this.peek().v !== ']') { for (;;) { items.push(this.parseOr()); if (this.peek().v === ',') { this.next(); if (this.peek().v === ']') break; continue; } break; } }
      this.expect(']'); return { k: 'list', items };
    }
    if (t.v === '{') {
      const pairs = [];
      if (this.peek().v !== '}') {
        for (;;) { const key = this.parseOr(); this.expect(':'); pairs.push([key, this.parseOr()]); if (this.peek().v === ',') { this.next(); continue; } break; }
      }
      this.expect('}'); return { k: 'dict', pairs };
    }
    throw new Error(`Line ${this.line}: unexpected "${t.v || 'end of expression'}".`);
  }
}
const parseExpr = (src, line) => new ExprParser(src, line).parse();

// ---------- statement parser ----------
const UNSUPPORTED_STMTS = ['extends', 'import', 'from', 'include', 'block', 'endblock', 'filter', 'endfilter', 'do', 'call', 'endcall', 'with', 'endwith', 'autoescape'];
function parseNodes(tokens, state, stopWords) {
  const nodes = [];
  while (state.pos < tokens.length) {
    const tok = tokens[state.pos];
    if (tok.type === 'text') { nodes.push(tok); state.pos += 1; continue; }
    if (tok.type === 'expr') { nodes.push({ type: 'output', expr: parseExpr(tok.value, tok.line), line: tok.line }); state.pos += 1; continue; }
    const word = tok.value.split(/\s+/)[0];
    if (stopWords.includes(word)) return nodes;
    state.pos += 1;
    if (UNSUPPORTED_STMTS.includes(word)) {
      throw new Error(`Line ${tok.line}: "{% ${word} %}" is not in the supported subset — this playground renders one template, with no imports/includes/blocks.`);
    }
    if (word === 'if') {
      const branches = [{ cond: parseExpr(tok.value.slice(2).trim(), tok.line), body: null }];
      branches[0].body = parseNodes(tokens, state, ['elif', 'else', 'endif']);
      let elseBody = null;
      while (state.pos < tokens.length && tokens[state.pos].value.startsWith('elif')) {
        const et = tokens[state.pos]; state.pos += 1;
        const b = { cond: parseExpr(et.value.slice(4).trim(), et.line), body: null };
        b.body = parseNodes(tokens, state, ['elif', 'else', 'endif']);
        branches.push(b);
      }
      if (state.pos < tokens.length && tokens[state.pos].value === 'else') {
        state.pos += 1; elseBody = parseNodes(tokens, state, ['endif']);
      }
      if (state.pos >= tokens.length) throw new Error(`Line ${tok.line}: {% if %} without {% endif %}.`);
      state.pos += 1;
      nodes.push({ type: 'if', branches, elseBody, line: tok.line });
    } else if (word === 'for') {
      const m = tok.value.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+(.+)$/s);
      if (!m) throw new Error(`Line ${tok.line}: expected "{% for item in items %}" (tuple unpacking is not supported).`);
      const body = parseNodes(tokens, state, ['else', 'endfor']);
      let elseBody = null;
      if (state.pos < tokens.length && tokens[state.pos].value === 'else') { state.pos += 1; elseBody = parseNodes(tokens, state, ['endfor']); }
      if (state.pos >= tokens.length) throw new Error(`Line ${tok.line}: {% for %} without {% endfor %}.`);
      state.pos += 1;
      nodes.push({ type: 'for', varName: m[1], iter: parseExpr(m[2], tok.line), body, elseBody, line: tok.line });
    } else if (word === 'set') {
      const m = tok.value.match(/^set\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/s);
      if (!m) throw new Error(`Line ${tok.line}: only "{% set name = expression %}" is supported (block set / namespace are not).`);
      nodes.push({ type: 'set', name: m[1], expr: parseExpr(m[2], tok.line), line: tok.line });
    } else if (word === 'macro') {
      const m = tok.value.match(/^macro\s+([A-Za-z_][A-Za-z0-9_]*)\s*\((.*)\)$/s);
      if (!m) throw new Error(`Line ${tok.line}: expected "{% macro name(arg, arg2=default) %}".`);
      const params = m[2].trim() ? m[2].split(',').map((p) => {
        const [n, d] = p.split('=').map((s) => s.trim());
        return { name: n, defaultExpr: d ? parseExpr(d, tok.line) : null };
      }) : [];
      const body = parseNodes(tokens, state, ['endmacro']);
      if (state.pos >= tokens.length) throw new Error(`Line ${tok.line}: {% macro %} without {% endmacro %}.`);
      state.pos += 1;
      nodes.push({ type: 'macro', name: m[1], params, body, line: tok.line });
    } else if (word === 'raw') {
      const parts = [];
      while (state.pos < tokens.length && tokens[state.pos].value !== 'endraw') {
        const t = tokens[state.pos];
        parts.push(t.type === 'text' ? t.value : t.type === 'expr' ? `{{ ${t.value} }}` : `{% ${t.value} %}`);
        state.pos += 1;
      }
      if (state.pos >= tokens.length) throw new Error(`Line ${tok.line}: {% raw %} without {% endraw %}.`);
      state.pos += 1;
      nodes.push({ type: 'text', value: parts.join(''), line: tok.line });
    } else {
      throw new Error(`Line ${tok.line}: statement "{% ${word} %}" is not supported. Supported: if/elif/else, for, set, macro, raw.`);
    }
  }
  return nodes;
}

// ---------- evaluator ----------
function applyFilter(name, value, args, line) {
  if (name === 'default') return isUndef(value) || value == null ? (args[0] ?? '') : value;
  if (isUndef(value)) throw new Error(`Line ${line}: filter "${name}" on undefined '${value.__undefined}'.`);
  const s = () => jinjaStringify(value);
  switch (name) {
    case 'upper': return s().toUpperCase();
    case 'lower': return s().toLowerCase();
    case 'title': return s().replace(/\b\w/g, (c) => c.toUpperCase());
    case 'capitalize': return s().charAt(0).toUpperCase() + s().slice(1).toLowerCase();
    case 'trim': return s().trim();
    case 'replace': return s().split(String(args[0] ?? '')).join(String(args[1] ?? ''));
    case 'join': return (Array.isArray(value) ? value : [value]).map(jinjaStringify).join(String(args[0] ?? ''));
    case 'length': return (typeof value === 'string' || Array.isArray(value)) ? value.length : Object.keys(value || {}).length;
    case 'first': return Array.isArray(value) || typeof value === 'string' ? value[0] : undefined;
    case 'last': return Array.isArray(value) || typeof value === 'string' ? value[value.length - 1] : undefined;
    case 'sort': return [...(Array.isArray(value) ? value : [])].sort();
    case 'unique': return [...new Set(Array.isArray(value) ? value : [])];
    case 'int': return Math.trunc(Number(value)) || 0;
    case 'float': return Number(value) || 0;
    case 'string': return s();
    case 'round': { const p = 10 ** (args[0] ?? 0); return Math.round(Number(value) * p) / p; }
    case 'abs': return Math.abs(Number(value));
    case 'list': return typeof value === 'string' ? [...value] : Array.isArray(value) ? value : Object.keys(value || {});
    default: throw new Error(`Line ${line}: filter "${name}" is not supported.`);
  }
}

export function renderDbtJinja(template, context = {}, opts = {}) {
  const src = String(template ?? '');
  if (!src.trim()) return { errors: ['Paste a macro or model SQL template, or load a preset.'], output: '' };
  if (src.length > JINJA_MAX_CHARS) return { errors: [`Template is ${src.length.toLocaleString()} chars — over the ${JINJA_MAX_CHARS.toLocaleString()} playground cap.`], output: '' };
  const notes = []; const usedStubs = new Set();
  const database = opts.database || 'analytics';
  const schema = opts.schema || 'dbt_dev';
  const vars = (context && context.vars) || {};
  const env = (context && context.env) || {};

  const rootScope = { ...(context || {}) };
  delete rootScope.vars; delete rootScope.env;
  const macros = new Map();
  let iterations = 0;

  const stubs = {
    ref: (name) => { usedStubs.add('ref'); return `"${database}"."${schema}"."${name}"`; },
    source: (a, b) => { usedStubs.add('source'); return `"${database}"."${a}"."${b}"`; },
    config: () => { usedStubs.add('config'); notes.push('config() rendered as empty — in dbt it sets materialization/tags and emits no SQL.'); return ''; },
    var: (name, dflt) => { usedStubs.add('var'); if (name in vars) return vars[name]; if (dflt !== undefined) return dflt; throw new Error(`var('${name}') has no value — add it under "vars" in the context JSON or pass a default.`); },
    env_var: (name, dflt) => { usedStubs.add('env_var'); if (name in env) return env[name]; if (dflt !== undefined) return dflt; throw new Error(`env_var('${name}') has no value — add it under "env" in the context JSON or pass a default.`); },
    is_incremental: () => { usedStubs.add('is_incremental'); return Boolean(context?.is_incremental); },
  };

  function lookup(scope, name) {
    for (let s = scope; s; s = s.__parent) if (name in s) return s[name];
    if (name === 'this') { usedStubs.add('this'); return `"${database}"."${schema}"."this_model"`; }
    return UNDEFINED(name);
  }

  function evalExpr(e, scope, line) {
    switch (e.k) {
      case 'lit': return e.v;
      case 'name': return lookup(scope, e.v);
      case 'list': return e.items.map((x) => evalExpr(x, scope, line));
      case 'dict': return Object.fromEntries(e.pairs.map(([k, v]) => [jinjaStringify(evalExpr(k, scope, line)), evalExpr(v, scope, line)]));
      case 'attr': {
        const o = evalExpr(e.obj, scope, line);
        if (isUndef(o)) return UNDEFINED(`${o.__undefined}.${e.attr}`);
        if (o && typeof o === 'object' && e.attr in o) return o[e.attr];
        return UNDEFINED(e.attr);
      }
      case 'index': {
        const o = evalExpr(e.obj, scope, line); const idx = evalExpr(e.idx, scope, line);
        if (isUndef(o)) return o;
        const v = o?.[idx];
        return v === undefined ? UNDEFINED(String(idx)) : v;
      }
      case 'not': return !truthy(evalExpr(e.v, scope, line));
      case 'and': { const l = evalExpr(e.l, scope, line); return truthy(l) ? evalExpr(e.r, scope, line) : l; }
      case 'or': { const l = evalExpr(e.l, scope, line); return truthy(l) ? l : evalExpr(e.r, scope, line); }
      case 'defined': { const d = !isUndef(evalExpr(e.v, scope, line)); return e.neg ? !d : d; }
      case 'neg': return -Number(evalExpr(e.v, scope, line));
      case 'cmp': {
        const l = evalExpr(e.l, scope, line); const r = evalExpr(e.r, scope, line);
        if (isUndef(l) || isUndef(r)) throw new Error(`Line ${line}: comparison with undefined value — guard with is defined.`);
        return { '==': l === r, '!=': l !== r, '<': l < r, '<=': l <= r, '>': l > r, '>=': l >= r }[e.op];
      }
      case 'in': {
        const l = evalExpr(e.l, scope, line); const r = evalExpr(e.r, scope, line);
        const found = Array.isArray(r) ? r.includes(l) : typeof r === 'string' ? r.includes(String(l)) : r && typeof r === 'object' ? l in r : false;
        return e.neg ? !found : found;
      }
      case 'bin': {
        const l = evalExpr(e.l, scope, line); const r = evalExpr(e.r, scope, line);
        if (e.op === '~') return jinjaStringify(l) + jinjaStringify(r);
        if (e.op === '+' && (typeof l === 'string' || typeof r === 'string')) return jinjaStringify(l) + jinjaStringify(r);
        const a = Number(l); const b = Number(r);
        if (Number.isNaN(a) || Number.isNaN(b)) throw new Error(`Line ${line}: "${e.op}" needs numbers (use ~ to concatenate strings).`);
        return { '+': a + b, '-': a - b, '*': a * b, '/': a / b, '//': Math.floor(a / b), '%': a % b }[e.op];
      }
      case 'filter': {
        const args = e.args.map((a) => evalExpr(a, scope, line));
        return applyFilter(e.name, evalExpr(e.v, scope, line), args, line);
      }
      case 'call': {
        if (e.fn.k !== 'name') throw new Error(`Line ${line}: only named calls are supported — macros you define here, plus ref/source/config/var/env_var/is_incremental. Python methods and adapter.* are not.`);
        const fname = e.fn.v;
        const args = e.args.map((a) => evalExpr(a, scope, line));
        const kwargs = Object.fromEntries(Object.entries(e.kwargs).map(([k, v]) => [k, evalExpr(v, scope, line)]));
        if (macros.has(fname)) {
          const macro = macros.get(fname);
          const local = { __parent: rootScope };
          macro.params.forEach((p, idx) => {
            if (idx < args.length) local[p.name] = args[idx];
            else if (p.name in kwargs) local[p.name] = kwargs[p.name];
            else if (p.defaultExpr) local[p.name] = evalExpr(p.defaultExpr, rootScope, line);
            else throw new Error(`Line ${line}: macro ${fname}() is missing argument "${p.name}".`);
          });
          const extra = Object.keys(kwargs).filter((k) => !macro.params.some((p) => p.name === k));
          if (extra.length) throw new Error(`Line ${line}: macro ${fname}() got unknown argument(s) ${extra.join(', ')} — kwargs magic is not supported.`);
          return renderNodes(macro.body, local);
        }
        if (stubs[fname]) {
          if (fname === 'config') { notes.push(`config(${[...Object.entries(kwargs).map(([k, v]) => `${k}=${jinjaStringify(v)}`)].join(', ')}) recorded, rendered empty.`); usedStubs.add('config'); return ''; }
          return stubs[fname](...args);
        }
        if (fname === 'namespace') throw new Error(`Line ${line}: namespace() is not supported — restructure with set outside the loop, or test in dbt compile.`);
        throw new Error(`Line ${line}: "${fname}(...)" is not defined here. Define it as a macro in this template, or use a dbt stub (${Object.keys(stubs).join(', ')}).`);
      }
      default: throw new Error(`Line ${line}: unsupported expression.`);
    }
  }

  function renderNodes(nodes, scope) {
    let out = '';
    for (const node of nodes) {
      if (node.type === 'text') out += node.value;
      else if (node.type === 'output') out += jinjaStringify(evalExpr(node.expr, scope, node.line));
      else if (node.type === 'set') scope[node.name] = evalExpr(node.expr, scope, node.line);
      else if (node.type === 'macro') macros.set(node.name, node);
      else if (node.type === 'if') {
        const branch = node.branches.find((b) => truthy(evalExpr(b.cond, scope, node.line)));
        out += renderNodes(branch ? branch.body : (node.elseBody || []), scope);
      } else if (node.type === 'for') {
        const items = evalExpr(node.iter, scope, node.line);
        if (isUndef(items)) throw new Error(`Line ${node.line}: cannot loop over undefined '${items.__undefined}'.`);
        const list = Array.isArray(items) ? items : typeof items === 'string' ? [...items] : items && typeof items === 'object' ? Object.keys(items) : null;
        if (!list) throw new Error(`Line ${node.line}: for loop needs a list, string or dict.`);
        if (!list.length && node.elseBody) out += renderNodes(node.elseBody, scope);
        list.forEach((item, idx) => {
          iterations += 1;
          if (iterations > 10000) throw new Error('Loop iteration cap (10,000) hit — this playground will not render unbounded templates.');
          const child = { __parent: scope, [node.varName]: item, loop: { index: idx + 1, index0: idx, first: idx === 0, last: idx === list.length - 1, length: list.length } };
          out += renderNodes(node.body, child);
        });
      }
      if (out.length > 200000) throw new Error('Rendered output cap (200,000 chars) hit.');
    }
    return out;
  }

  try {
    const tokens = tokenizeTemplate(src);
    const nodes = parseNodes(tokens, { pos: 0 }, []);
    const output = renderNodes(nodes, rootScope);
    return { errors: [], output, notes: [...new Set(notes)], usedStubs: [...usedStubs], macrosDefined: [...macros.keys()] };
  } catch (e) {
    return { errors: [e.message], output: '', notes, usedStubs: [...usedStubs] };
  }
}

export function parseContextJson(text) {
  const raw = String(text || '').trim();
  if (!raw) return { value: {}, errors: [] };
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return { value: {}, errors: ['Context must be a JSON object, e.g. {"columns": ["a","b"], "vars": {"days": 7}}.'] };
    return { value: v, errors: [] };
  } catch (e) {
    return { value: {}, errors: [`Context JSON is invalid: ${e.message}`] };
  }
}
