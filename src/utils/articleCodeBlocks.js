/**
 * Reader-facing article code blocks.
 *
 * Every article <pre> is wrapped the same way (React + SSG), so crawlers
 * and humans read identical code blocks.
 */
import { detectCodeLanguage } from './adsenseCodeRatio.js';

export const CODE_EXPAND_LINE_THRESHOLD = 16;

const LEDES = {
  SQL: 'SQL statement — review schema and warehouse context before executing.',
  Python: 'Python implementation — review dependencies and connection parameters.',
  PySpark: 'PySpark transformation — verify catalog and DataFrame schema before running.',
  YAML: 'YAML configuration — verify indentation and target profile keys.',
  JSON: 'JSON document — structured configuration or API payload.',
  JavaScript: 'JavaScript module — verify runtime environment and imports.',
  TypeScript: 'TypeScript module — verify type definitions and imports.',
  shell: 'Terminal commands — run in your shell or CI/CD runner.',
  Snippet: 'Configuration snippet — adapt parameters to your environment.',
};

const KEYWORDS = {
  SQL: /\b(SELECT|FROM|WHERE|AND|OR|JOIN|LEFT|RIGHT|INNER|OUTER|FULL|ON|GROUP|BY|ORDER|LIMIT|WITH|AS|INSERT|INTO|VALUES|CREATE|ALTER|DROP|REPLACE|TABLE|VIEW|DATABASE|SCHEMA|WAREHOUSE|ROLE|GRANT|REVOKE|STAGE|STREAM|TASK|PROJECT|DBT|EXECUTE|QUALIFY|HAVING|UNION|ALL|CASE|WHEN|THEN|ELSE|END|NOT|NULL|IN|EXISTS|DISTINCT|OVER|PARTITION|COPY|MERGE|UPDATE|DELETE|SET|USING|CLONE|IFF|COALESCE|DATEADD|DATEDIFF|CURRENT_TIMESTAMP|CURRENT_DATE|COUNT|SUM|AVG|MIN|MAX|ROW_NUMBER|RANK|DENSE_RANK|LAG|LEAD|LATERAL|FLATTEN|PARSE_JSON)\b/gi,
  Python: /\b(def|class|import|from|return|if|elif|else|for|while|in|not|and|or|None|True|False|yield|async|await|try|except|finally|with|as|lambda|pass|raise|self)\b/g,
  PySpark: /\b(def|class|import|from|return|if|else|for|in|None|True|False|with|as|spark|DataFrame)\b/g,
  JavaScript: /\b(const|let|var|function|return|if|else|for|while|of|in|await|async|import|from|export|class|new|this)\b/g,
  TypeScript: /\b(const|let|var|function|return|if|else|for|while|of|in|await|async|import|from|export|class|new|this|type|interface)\b/g,
  shell: /\b(cd|snow|dbt|git|docker|pip|npm|npx|curl|export|source|echo|cat|grep|mkdir|rm|chmod|sudo|aws|gcloud|az|kubectl|terraform|python|python3|pytest|uv|ollama)\b/g,
};

const NON_TABLE_TOKENS = new Set([
  'table', 'lateral', 'flatten', 'unnest', 'values', 'select', 'where', 'set',
  'only', 'exists', 'not', 'null', 'temp', 'temporary', 'external', 'replace',
  'if', 'the', 'a', 'an', 'stdin', 'stdout', 'dual', 'json', 'parquet', 'csv',
]);

export function decodeEntities(value) {
  let out = String(value || '');
  // Unwrap double-encoded entities from WordPress (e.g. &amp;#91; or &amp;gt;)
  for (let i = 0; i < 2; i += 1) {
    out = out
      .replace(/&amp;/gi, '&')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&quot;/gi, '"')
      .replace(/&#0*39;|&apos;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&mdash;/gi, '—')
      .replace(/&ndash;/gi, '–')
      .replace(/&#(\d+);/g, (_, dec) => {
        const code = Number(dec);
        return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : _;
      })
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
        const code = parseInt(hex, 16);
        return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : _;
      });
  }
  return out;
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function preText(block) {
  let text = String(block || '')
    .replace(/\n(?=<span class="article-code-line")/g, '')
    .replace(/^<pre\b[^>]*>/i, '')
    .replace(/<\/pre>$/i, '')
    .replace(/<span class="article-code-gutter"[^>]*>[\s\S]*?<\/span>/gi, '')
    .replace(/<span class="article-code-line"[^>]*>/gi, '\n')
    .replace(/<\/?code\b[^>]*>/gi, '')
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n')
    .replace(/<\/?p\b[^>]*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  return decodeEntities(text)
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function alreadyWrapped(html, offset) {
  const before = html.slice(0, offset);
  const start = before.lastIndexOf('<figure');
  if (start === -1) return false;
  const window = before.slice(start);
  if (window.includes('</figure>')) return false;
  return /article-code/.test(window);
}

function extractCleanSqlTable(raw) {
  // Match FROM / INTO / UPDATE / CLONE / JOIN / TABLE followed by an identifier
  const regex = /\b(?:FROM|INTO|UPDATE|CLONE|JOIN|TABLE)\s+([a-zA-Z_][a-zA-Z0-9_$.]{2,48})/gi;
  let match;
  while ((match = regex.exec(raw)) !== null) {
    const candidate = match[1].replace(/[();,]/g, '');
    const lower = candidate.toLowerCase();
    if (NON_TABLE_TOKENS.has(lower)) continue;
    if (/\.(py|js|ts|tsx|json|ya?ml|sh|md|txt|env)$/i.test(candidate)) continue;
    return candidate;
  }
  return '';
}

/**
 * Generates an authentic, snippet-specific engineering caption from the code's
 * actual comments, SQL objects, Python symbols, JSON/YAML keys, or CLI commands.
 */
export function deriveCodeLede(text, language) {
  const raw = String(text || '').trim();
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const langLabel =
    language === 'Snippet'
      ? 'Config'
      : language === 'shell'
      ? 'CLI'
      : language;

  if (lines.length === 0) return LEDES[language] || LEDES.Snippet;

  // A leading comment is already the first line of the block. Repeating it
  // in the caption is the duplicated line readers see above the code.
  // Only a filename comment is worth a caption, because it names the file.
  const firstComment = lines[0].match(/^(?:--|#|\/\/)\s*(.{3,88})$/);
  if (firstComment) {
    const cleaned = firstComment[1].replace(/^[-=#*\s]+|[-=#*\s]+$/g, '').trim();
    if (/^[a-zA-Z0-9_./-]+\.[a-zA-Z0-9]+(\s*\([^)]+\))?$/i.test(cleaned) || /^dockerfile$/i.test(cleaned)) {
      return `${langLabel} file (${cleaned}) — review parameters before deploying.`;
    }
  }

  // 2. SQL statement inspection
  if (language === 'SQL') {
    if (/\bEXECUTE\s+DBT\s+PROJECT\b/i.test(raw)) {
      return 'Snowflake native dbt command — executes the versioned DBT PROJECT object in the warehouse.';
    }
    if (/\bINFORMATION_SCHEMA\b|\bACCOUNT_USAGE\b/i.test(raw)) {
      return 'Snowflake metadata query — inspects execution history, storage, or credit telemetry.';
    }
    const table = extractCleanSqlTable(raw);
    if (/^\s*CREATE\s+[\s\S]*?\bCLONE\b/i.test(raw)) {
      return table
        ? `SQL zero-copy clone (${table}) — creates a metadata pointer without duplicating micro-partitions.`
        : 'SQL zero-copy clone — creates an instant metadata pointer to existing micro-partitions.';
    }
    if (/\bALTER\s+ACCOUNT\b/i.test(raw) && /\b(?:SET|UNSET)\b/i.test(raw)) {
      return /\bUNSET\b/i.test(raw)
        ? 'SQL account parameter — clears an account-level setting and restores the default.'
        : 'SQL account parameter — sets an account-level limit for every user.';
    }
    if (/\bALTER\s+USER\b/i.test(raw) && /\b(?:SET|UNSET)\b/i.test(raw)) {
      return /\bUNSET\b/i.test(raw)
        ? 'SQL user parameter — removes one user override so the account default applies.'
        : 'SQL user parameter — overrides the account default for one user.';
    }
    if (/^\s*(?:CREATE|ALTER|DROP|GRANT|REVOKE)\b/i.test(raw)) {
      const objMatch = raw.match(/\b(?:RESOURCE\s+MONITOR|WAREHOUSE|DATABASE|SCHEMA|DYNAMIC\s+TABLE|ICEBERG\s+TABLE|TABLE|VIEW|TASK|STREAM|MASKING\s+POLICY|ROW\s+ACCESS\s+POLICY|STAGE|ROLE|USER|GIT\s+REPOSITORY|DBT\s+PROJECT)\b/i);
      const objType = objMatch ? objMatch[0].toUpperCase() : 'DDL';
      return table
        ? `SQL ${objType} definition (${table}) — review object privileges and warehouse parameters.`
        : `SQL ${objType} statement — review object names and account permissions before running.`;
    }
    if (/^\s*(?:WITH\b[\s\S]+)?SELECT\b/i.test(raw)) {
      const clauses = [];
      if (/\bJOIN\b/i.test(raw)) clauses.push('joins relations');
      if (/\bWHERE\b/i.test(raw)) clauses.push('filters rows');
      if (/\bGROUP\s+BY\b/i.test(raw)) clauses.push('aggregates groups');
      if (/\bOVER\s*\(/i.test(raw) || /\bQUALIFY\b/i.test(raw)) clauses.push('evaluates window frames');
      const action = clauses.length > 0 ? clauses.slice(0, 2).join(' and ') : 'projects columns';
      return table
        ? `SQL query on ${table} — ${action} (use Run SQL to test in the Playground).`
        : `SQL query — ${action} (use Run SQL to test in the Playground).`;
    }
    if (/^\s*(?:MERGE|INSERT|COPY|UPDATE|DELETE)\b/i.test(raw)) {
      const verb = (raw.match(/^\s*(MERGE|INSERT|COPY|UPDATE|DELETE)\b/i)?.[1] || 'DML').toUpperCase();
      return table
        ? `SQL ${verb} step targeting ${table} — verify staging keys and transaction scope.`
        : `SQL ${verb} operation — verify target table and warehouse context before executing.`;
    }
  }

  // 3. Python / PySpark inspection
  if (language === 'Python' || language === 'PySpark') {
    if (/\bDAG\b|SQLExecuteQueryOperator|PythonOperator|@dag|@task/i.test(raw)) {
      const opMatch = raw.match(/\b(SQLExecuteQueryOperator|PythonOperator|BranchPythonOperator|SnowflakeOperator|CopyFromExternalStageToSnowflake|@task(?:\.[a-z_]+)?)\b/);
      const opLabel = opMatch ? ` (${opMatch[1]})` : '';
      return `${language} orchestration DAG${opLabel} — verify connection IDs and retry arguments.`;
    }
    const fnMatch = raw.match(/\b(?:def|class)\s+([a-zA-Z_][a-zA-Z0-9_]*)/);
    if (fnMatch) {
      return `${language} definition (${fnMatch[1]}) — review input types and error handling.`;
    }
    const assignMatch = raw.match(/^([A-Z_][A-Z0-9_]{2,})\s*=/m) || raw.match(/^([a-z_][a-z0-9_]{2,})\s*=/m);
    if (assignMatch) {
      return `${language} configuration (${assignMatch[1]}) — adapt values to your runtime environment.`;
    }
    const importMatch = raw.match(/\b(?:from|import)\s+([a-zA-Z_][a-zA-Z0-9_.]*)/);
    if (importMatch) {
      return `${language} script (${importMatch[1]}) — verify package version and credentials.`;
    }
  }

  // 4. JSON inspection
  if (language === 'JSON') {
    const keys = [...raw.matchAll(/"([a-zA-Z0-9_$-]{2,28})"\s*:/g)]
      .map((m) => m[1])
      .filter((k, i, arr) => arr.indexOf(k) === i)
      .slice(0, 3);
    if (keys.length > 0) {
      return `JSON payload — defines ${keys.join(', ')}.`;
    }
  }

  // 5. YAML inspection
  if (language === 'YAML') {
    const keys = [...raw.matchAll(/^([a-zA-Z0-9_-]{2,28})\s*:/gm)]
      .map((m) => m[1])
      .filter((k, i, arr) => arr.indexOf(k) === i)
      .slice(0, 3);
    if (keys.length > 0) {
      return `YAML configuration — sets ${keys.join(', ')}.`;
    }
  }

  // 6. Shell / CLI: never quote the first line. It is already in the block, and
  // a snippet that opens with a comment (-- or #) would be quoted as a command.
  if (language === 'shell') {
    return 'CLI command, run it in a terminal with your own credentials and environment.';
  }

  // Do not paste the first statement into the caption. That line is already
  // in the block, and a truncated copy reads as a duplicated snippet.
  return LEDES[language] || LEDES.Snippet;
}

// Tokenizer runs on the RAW line and escapes each token as it emits it.
// (The old version escaped first, so " became &quot; and double-quoted
// strings never matched; comment splitting also fired inside strings.)
const HASH_COMMENT_LANGS = new Set(['Python', 'PySpark', 'YAML', 'shell', 'Snippet']);
const SLASH_COMMENT_LANGS = new Set(['JavaScript', 'TypeScript']);
const BOOL_WORDS = /^(?:true|false|null|yes|no|on|off|True|False|None)$/;

function isKeyword(word, language) {
  if ((language === 'YAML' || language === 'JSON') && BOOL_WORDS.test(word)) return true;
  const pattern = KEYWORDS[language];
  if (!pattern) return false;
  pattern.lastIndex = 0;
  const m = pattern.exec(word);
  return Boolean(m && m[0] === word);
}

function highlightLine(raw, language) {
  const line = String(raw || '');
  let out = '';
  let i = 0;
  const emit = (cls, text) => { out += cls ? `<span class="${cls}">${escapeHtml(text)}</span>` : escapeHtml(text); };
  while (i < line.length) {
    const rest = line.slice(i);
    const prev = i === 0 ? '' : line[i - 1];
    // Comments — only outside strings (strings are consumed whole below).
    if (HASH_COMMENT_LANGS.has(language) && line[i] === '#' && (i === 0 || /\s/.test(prev))) {
      emit('tok-comment', rest); break;
    }
    if ((language === 'SQL' || language === 'Snippet') && rest.startsWith('--')
        && (i === 0 || /\s/.test(prev)) && (rest.length === 2 || /\s/.test(rest[2]))) {
      emit('tok-comment', rest); break;
    }
    if (SLASH_COMMENT_LANGS.has(language) && rest.startsWith('//')) {
      emit('tok-comment', rest); break;
    }
    // YAML key at line start: `key:` / `- key:` (value highlighted after).
    if (language === 'YAML' && /^\s*(?:-\s+)?$/.test(line.slice(0, i))) {
      const km = rest.match(/^(\+?[A-Za-z0-9_.-]+)(\s*:)(?=\s|$)/);
      if (km) { emit('tok-key', km[1]); emit('', km[2]); i += km[0].length; continue; }
    }
    // Quoted strings (single/double/backtick). SQL '' is an escaped quote.
    const q = line[i];
    if (q === '"' || q === "'" || q === '`') {
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === '\\' && q !== "'") { j += 2; continue; }
        if (line[j] === q) {
          if (q === "'" && line[j + 1] === "'") { j += 2; continue; }
          j += 1; break;
        }
        j += 1;
      }
      const str = line.slice(i, j);
      const isKey = (language === 'JSON' || language === 'YAML')
        && /^\s*:/.test(line.slice(j));
      emit(isKey ? 'tok-key' : 'tok-str', str);
      i = j; continue;
    }
    // CLI flags (--target prod, -v) — shell only, never a comment.
    if (language === 'shell' || language === 'Snippet') {
      const fm = rest.match(/^--[A-Za-z0-9][A-Za-z0-9_-]*|^-[A-Za-z0-9](?=\s|$)/);
      if (fm && (i === 0 || /\s/.test(prev))) { emit('tok-flag', fm[0]); i += fm[0].length; continue; }
    }
    // @variables (SQL stages) and Python decorators.
    if (line[i] === '@') {
      const vm = rest.match(/^@[A-Za-z_][A-Za-z0-9_$.]*/);
      if (vm) { emit('tok-var', vm[0]); i += vm[0].length; continue; }
    }
    // Numbers.
    const nm = rest.match(/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
    if (nm && (i === 0 || /[^A-Za-z0-9_$.]/.test(prev))) {
      emit('tok-num', nm[0]); i += nm[0].length; continue;
    }
    // Words: keywords vs plain identifiers.
    const wm = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (wm) {
      emit(isKeyword(wm[0], language) ? 'tok-kw' : '', wm[0]);
      i += wm[0].length; continue;
    }
    emit('', line[i]);
    i += 1;
  }
  return out;
}

export function renderHighlightedCode(text, language) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  // Real newline text nodes between line rows so manual select-copy
  // pastes separate lines (gutter is user-select:none). CSS sets
  // white-space:normal on the <code> so they add no visual blank row;
  // each .article-code-src keeps white-space:pre for indentation.
  return lines.map((line, index) => {
    const highlighted = highlightLine(line, language);
    return `<span class="article-code-line"><span class="article-code-gutter" aria-hidden="true">${index + 1}</span><span class="article-code-src">${highlighted || ' '}</span></span>`;
  }).join('\n');
}

/* ---- Query Alive schema chips (hybrid: authored override, else derived) ----
   Authored: <pre data-schema="orders|one row / order; customers|one row /
   customer|join on customer_id"> — entries split by ';', fields by '|'
   (name | grain caption | connector label before this chip). 2–3 entries.
   data-schema="off" suppresses chips. Authored always wins; a malformed
   authored value yields no chips rather than a derived guess.
   Derived (SQL only): 2–3 clean distinct tables, every JOIN carrying an
   explicit ON with a qualified equality, no subqueries/CTEs/unions/comma
   joins/templates/self-joins. Anything else: no chips, never a guess.
   Grain captions are editorial and are never derived. */
const SCHEMA_KEYWORDS = new Set([
  'where', 'join', 'left', 'right', 'inner', 'outer', 'full', 'cross', 'on',
  'group', 'order', 'having', 'qualify', 'limit', 'union', 'window', 'using',
  'natural', 'pivot', 'unpivot', 'tablesample', 'as', 'and', 'or',
]);

function attrFromTags(block, name) {
  // Only the <figure>/<pre> opening tags count — code text that merely
  // mentions the attribute must not author chips. <pre> wins over <figure>
  // so authored attrs survive the refresh pass in enhanceArticleCodeBlocks.
  const tags = [
    String(block || '').match(/<pre\b[^>]*>/i)?.[0] || '',
    String(block || '').match(/<figure\b[^>]*>/i)?.[0] || '',
  ];
  for (const tag of tags) {
    const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
    if (m) return decodeEntities(m[1] ?? m[2] ?? '');
  }
  return null;
}

function parseAuthoredSchema(value) {
  const raw = String(value || '').trim();
  if (!raw || /^(off|none)$/i.test(raw)) return null;
  const entries = raw.split(';').map((e) => e.trim()).filter(Boolean);
  if (entries.length < 2 || entries.length > 3) return null;
  const chips = [];
  for (const entry of entries) {
    const [name = '', grain = '', joinLabel = ''] = entry.split('|').map((s) => s.trim());
    if (!/^[A-Za-z_][\w$.-]{0,63}$/.test(name)) return null;
    if (grain.length > 48 || joinLabel.length > 40) return null;
    chips.push({ name, grain, joinLabel });
  }
  return chips;
}

export function deriveSchemaChips(text, language) {
  if (language !== 'SQL') return null;
  const sql = String(text || '')
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/'(?:[^']|'')*'/g, "''")
    .trim()
    .replace(/;\s*$/, '');
  if (!sql || sql.includes(';')) return null; // single statement only
  if (/\{\{|{%|\bref\s*\(|\bsource\s*\(/i.test(sql)) return null; // templated
  if (/\b(?:UNION|INTERSECT|EXCEPT)\b/i.test(sql)) return null;
  if (/\b(?:FROM|JOIN)\s*\(/i.test(sql)) return null; // subquery / table fn
  if (/\bFROM\s+[\w$.]+(?:\s+(?:AS\s+)?[A-Za-z_]\w*)?\s*,/i.test(sql)) return null; // comma join

  const cteNames = new Set(
    [...sql.matchAll(/(?:\bWITH|,)\s+([A-Za-z_]\w*)\s+AS\s*\(/gi)].map((m) => m[1].toLowerCase()),
  );
  const refs = [];
  const refRe = /\b(FROM|JOIN)\s+([A-Za-z_][\w$]*(?:\.[A-Za-z_][\w$]*){0,2})(\s*\()?/gi;
  let m;
  while ((m = refRe.exec(sql)) !== null) {
    if (m[3]) return null; // table-valued function
    const name = m[2];
    const base = name.split('.').pop().toLowerCase();
    // 'a'/'an'/'the' are excluded for lede extraction, but FROM a JOIN b is
    // a real (if terse) table pair once explicit ON equalities check out.
    if ((NON_TABLE_TOKENS.has(base) && !['a', 'an', 'the'].includes(base))
      || SCHEMA_KEYWORDS.has(base)) return null;
    if (cteNames.has(base)) return null; // chips would name the CTE, not a table
    refs.push(name);
  }
  const joins = (sql.match(/\bJOIN\b/gi) || []).length;
  if (joins < 1 || refs.length !== joins + 1) return null;
  if (refs.length < 2 || refs.length > 3) return null;
  const bases = refs.map((r) => r.split('.').pop().toLowerCase());
  if (new Set(bases).size !== refs.length) return null; // self-join / repeat

  // Every JOIN needs an explicit ON with a qualified equality (a.col = b.col).
  const onClauses = [...sql.matchAll(
    /\bON\b([\s\S]*?)(?=\b(?:LEFT|RIGHT|INNER|FULL|CROSS|JOIN|WHERE|GROUP|ORDER|HAVING|QUALIFY|LIMIT|WINDOW)\b|$)/gi,
  )];
  if (onClauses.length !== joins) return null;
  const labels = [];
  for (const [, clause] of onClauses) {
    const eq = clause.match(/([A-Za-z_]\w*)\.([A-Za-z_]\w*)\s*=\s*([A-Za-z_]\w*)\.([A-Za-z_]\w*)/);
    if (!eq) return null;
    labels.push(eq[2].toLowerCase() === eq[4].toLowerCase()
      ? `join on ${eq[2]}`
      : `join on ${eq[2]} = ${eq[4]}`);
  }
  return refs.map((name, i) => ({ name, grain: '', joinLabel: i === 0 ? '' : labels[i - 1] }));
}

function schemaChipsHtml(chips) {
  if (!chips) return '';
  const summary = chips.map((c, i) => (i === 0 ? c.name : `${c.joinLabel || 'joined to'} ${c.name}`)).join(', ');
  const parts = chips.map((chip, i) => {
    const join = i === 0 ? '' : `<span class="qm-join" style="--qm-i:${i}"><span class="qm-join-line"></span>${chip.joinLabel ? `<span class="qm-join-label">${escapeHtml(chip.joinLabel)}</span>` : ''}</span>`;
    const grain = chip.grain ? `<small>${escapeHtml(chip.grain)}</small>` : '';
    return `${join}<span class="qm-chip" style="--qm-i:${i}"><b title="${escapeHtml(chip.name)}">${escapeHtml(chip.name)}</b>${grain}</span>`;
  }).join('');
  return `<div class="qm-schema" role="img" aria-label="Schema: ${escapeHtml(summary)}"><span class="qm-schema-inner" aria-hidden="true">${parts}</span></div>`;
}

function buildCodeFigure(block, text) {
  const detected = detectCodeLanguage(block, text);
  const language = detected === 'code' ? 'Snippet' : detected;
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const lineCount = lines.length;
  const longClass = lineCount >= CODE_EXPAND_LINE_THRESHOLD ? ' is-long' : '';
  const lede = deriveCodeLede(text, language);
  const highlighted = renderHighlightedCode(text, language);
  const authoredSchema = attrFromTags(block, 'data-schema');
  const chips = authoredSchema !== null
    ? parseAuthoredSchema(authoredSchema)
    : deriveSchemaChips(text, language);
  // Preserve authored motion attrs through the refresh regex: data-schema
  // (so re-enhancing keeps the override), data-qm-rows (authored result row
  // count for the status pill — never derived), data-qm-type (force/off).
  const qmRows = attrFromTags(block, 'data-qm-rows');
  const qmType = attrFromTags(block, 'data-qm-type');
  const preserved = [
    authoredSchema !== null ? ` data-schema="${escapeHtml(authoredSchema)}"` : '',
    qmRows && /^\d{1,6}$/.test(qmRows.trim()) ? ` data-qm-rows="${qmRows.trim()}"` : '',
    qmType && /^(force|off)$/i.test(qmType.trim()) ? ` data-qm-type="${qmType.trim().toLowerCase()}"` : '',
  ].join('');

  return `<figure class="article-code${longClass}" data-lang="${escapeHtml(language)}" data-lines="${lineCount}"${preserved}>
      <figcaption class="article-code-bar">
        <span class="article-code-lang">${escapeHtml(language)}</span>
        <span class="article-code-meta">${lineCount} line${lineCount === 1 ? '' : 's'}</span>
        <span class="article-code-actions"></span>
      </figcaption>
      <p class="article-code-lede">${escapeHtml(lede)}</p>
      ${schemaChipsHtml(chips)}
      <pre class="article-code-pre"><code class="language-${escapeHtml(String(language).toLowerCase())}">${highlighted}</code></pre>
      ${lineCount >= CODE_EXPAND_LINE_THRESHOLD
        ? `<button type="button" class="article-code-expand compact-control">Show all ${lineCount} lines</button>`
        : ''}
    </figure>`;
}

export function enhanceArticleCodeBlocks(html) {
  const source = String(html || '');
  if (!source) return source;

  // Upgrade any pre-wrapped <figure class="article-code"> blocks so stale SSG
  // captions or double-encoded entities are refreshed identically.
  const refreshed = source.replace(
    /<figure\s+class="article-code[^"]*"[^>]*>[\s\S]*?(<pre\b[\s\S]*?<\/pre>)[\s\S]*?<\/figure>/gi,
    (fullFigure, innerPre) => {
      const text = preText(innerPre);
      if (!text.trim()) return fullFigure;
      return buildCodeFigure(fullFigure, text);
    }
  );

  return refreshed.replace(/<pre\b[\s\S]*?<\/pre>/gi, (block, offset) => {
    if (alreadyWrapped(refreshed, offset)) return block;
    if (/article-code/.test(block)) return block;

    const text = preText(block);
    if (!text.trim()) return block;

    return buildCodeFigure(block, text);
  });
}
