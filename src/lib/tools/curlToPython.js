// curl -> Python requests converter, redaction-first. Pure functions, no I/O.
// Secrets (auth headers, cookies, -u passwords, sensitive JSON/query keys)
// never appear in the output: they become os.environ[...] lookups and are
// listed by NAME only in `redacted`, so the generated code is safe to commit.

const SENSITIVE_HEADER = /^(authorization|cookie|x-api-key|api-key|x-auth-token|x-access-token|proxy-authorization)$/i;
const SENSITIVE_KEY = /(token|secret|password|passwd|api[_-]?key|access[_-]?key|private[_-]?key|client[_-]?secret)/i;

export function tokenizeShell(s) {
  const tokens = [];
  let cur = '', quote = null, started = false;
  const str = String(s || '').replace(/\\\r?\n/g, ' ');
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (quote === "'") { if (c === "'") quote = null; else cur += c; }
    else if (quote === '"') {
      if (c === '"') quote = null;
      else if (c === '\\' && i + 1 < str.length) cur += str[++i];
      else cur += c;
    } else if (c === "'" || c === '"') { quote = c; started = true; }
    else if (c === '\\' && i + 1 < str.length) { cur += str[++i]; started = true; }
    else if (/\s/.test(c)) { if (started || cur) { tokens.push(cur); cur = ''; started = false; } }
    else { cur += c; started = true; }
  }
  if (quote) return { error: 'Unbalanced quote in the curl command.' };
  if (started || cur) tokens.push(cur);
  return { tokens };
}

const pyStr = (v) => JSON.stringify(String(v));
function pyValue(v) {
  if (v === null) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return pyStr(v);
  if (Array.isArray(v)) return `[${v.map(pyValue).join(', ')}]`;
  if (v && v.__env) return `os.environ[${pyStr(v.__env)}]`;
  const items = Object.entries(v).map(([k, val]) => `${pyStr(k)}: ${pyValue(val)}`);
  return `{${items.join(', ')}}`;
}
const envName = (raw) => raw.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'SECRET';

export function convertCurlToPython(input) {
  const { tokens, error } = tokenizeShell(input);
  if (error) return { errors: [error] };
  if (!tokens.length || tokens[0] !== 'curl') return { errors: ['Paste a command starting with curl.'] };
  const redacted = [];
  const warnings = [];
  let method = null, url = null, auth = null, verify = true, followRedirects = true;
  const headers = {}; const dataParts = []; const formParts = []; let jsonBody = null; let urlencode = [];
  let getWithData = false;
  const args = tokens.slice(1);
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const next = () => args[++i];
    if (a === '-X' || a === '--request') method = (next() || '').toUpperCase();
    else if (a === '-H' || a === '--header') {
      const h = next() || ''; const idx = h.indexOf(':');
      if (idx < 0) { warnings.push(`Ignored malformed header "${h.slice(0, 40)}".`); continue; }
      const name = h.slice(0, idx).trim(); const value = h.slice(idx + 1).trim();
      if (SENSITIVE_HEADER.test(name) || SENSITIVE_KEY.test(name)) {
        const env = envName(name);
        // Keep a Bearer prefix readable: "Bearer " + os.environ[...]
        const bearer = /^Bearer\s+/i.test(value);
        headers[name] = bearer ? { __raw: `"Bearer " + os.environ[${pyStr(env)}]` } : { __env: env };
        redacted.push(`${name} header -> ${env}`);
      } else headers[name] = value;
    }
    else if (a === '-u' || a === '--user') {
      const cred = next() || ''; const idx = cred.indexOf(':');
      const user = idx < 0 ? cred : cred.slice(0, idx);
      auth = { user };
      if (idx >= 0) { redacted.push('Basic-auth password -> API_PASSWORD'); }
      else warnings.push('curl -u without a password prompts interactively; the Python version reads API_PASSWORD.');
    }
    else if (a === '-b' || a === '--cookie') { next(); headers.Cookie = { __env: 'COOKIE' }; redacted.push('Cookie -> COOKIE'); }
    else if (['-d', '--data', '--data-raw', '--data-binary', '--data-ascii'].includes(a)) dataParts.push(next() || '');
    else if (a === '--data-urlencode') urlencode.push(next() || '');
    else if (a === '--json') { jsonBody = next() || ''; headers['Content-Type'] = headers['Content-Type'] || 'application/json'; }
    else if (a === '-F' || a === '--form') formParts.push(next() || '');
    else if (a === '-G' || a === '--get') getWithData = true;
    else if (a === '-k' || a === '--insecure') { verify = false; warnings.push('-k disables TLS verification. Kept as verify=False — remove it once the certificate is fixed.'); }
    else if (a === '-L' || a === '--location') followRedirects = true;
    else if (a === '--compressed' || a === '-s' || a === '--silent' || a === '-i' || a === '-v' || a === '--verbose') { /* no requests equivalent needed */ }
    else if (a === '--url') url = next();
    else if (a.startsWith('-') && a.length > 1) {
      warnings.push(`Flag ${a} was not converted — check whether it matters.`);
      // Swallow a following value for common value-flags so it is not read as the URL.
      if (/^--(max-time|connect-timeout|retry|output|o|cert|key|cacert|proxy)$/.test(a)) next();
    }
    else if (!url) url = a;
    else warnings.push(`Extra argument "${a.slice(0, 40)}" ignored.`);
  }
  if (!url) return { errors: ['No URL found in the curl command.'] };

  // Redact sensitive query parameters in the URL itself.
  let params = null;
  try {
    const u = new URL(url);
    const entries = [...u.searchParams.entries()];
    if (entries.some(([k]) => SENSITIVE_KEY.test(k))) {
      params = {};
      for (const [k, v] of entries) {
        if (SENSITIVE_KEY.test(k)) { params[k] = { __env: envName(k) }; redacted.push(`Query parameter ${k} -> ${envName(k)}`); }
        else params[k] = v;
      }
      u.search = ''; url = u.toString();
    }
  } catch { warnings.push('URL did not parse as absolute — copied as-is.'); }

  const redactJson = (obj) => {
    if (Array.isArray(obj)) return obj.map(redactJson);
    if (obj && typeof obj === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(obj)) {
        if (SENSITIVE_KEY.test(k) && typeof v === 'string') { out[k] = { __env: envName(k) }; redacted.push(`JSON field ${k} -> ${envName(k)}`); }
        else out[k] = redactJson(v);
      }
      return out;
    }
    return obj;
  };

  let bodyArg = null;
  const rawData = jsonBody ?? (dataParts.length ? dataParts.join('&') : null);
  if (rawData != null && rawData !== '') {
    let parsed = null;
    try { parsed = JSON.parse(rawData); } catch { /* form or raw */ }
    if (parsed && typeof parsed === 'object') bodyArg = ['json', redactJson(parsed)];
    else if (/^[^=&\s]+=[^&]*(&[^=&\s]+=[^&]*)*$/.test(rawData)) {
      const form = {};
      for (const pair of rawData.split('&')) {
        const idx = pair.indexOf('=');
        const k = decodeURIComponent(pair.slice(0, idx).replace(/\+/g, ' '));
        const v = decodeURIComponent(pair.slice(idx + 1).replace(/\+/g, ' '));
        if (SENSITIVE_KEY.test(k)) { form[k] = { __env: envName(k) }; redacted.push(`Form field ${k} -> ${envName(k)}`); }
        else form[k] = v;
      }
      bodyArg = [getWithData ? 'params' : 'data', form];
    } else bodyArg = ['data', rawData];
  }
  if (urlencode.length) {
    const form = {};
    for (const pair of urlencode) {
      const idx = pair.indexOf('=');
      const k = idx < 0 ? pair : pair.slice(0, idx);
      const v = idx < 0 ? '' : pair.slice(idx + 1);
      if (SENSITIVE_KEY.test(k)) { form[k] = { __env: envName(k) }; redacted.push(`Form field ${k} -> ${envName(k)}`); }
      else form[k] = v;
    }
    bodyArg = [getWithData ? 'params' : 'data', { ...(bodyArg?.[1] && typeof bodyArg[1] === 'object' ? bodyArg[1] : {}), ...form }];
  }
  let files = null;
  if (formParts.length) {
    files = {};
    for (const part of formParts) {
      const idx = part.indexOf('=');
      const k = idx < 0 ? part : part.slice(0, idx);
      const v = idx < 0 ? '' : part.slice(idx + 1);
      if (v.startsWith('@')) { files[k] = { __raw: `open(${pyStr(v.slice(1))}, "rb")` }; }
      else if (SENSITIVE_KEY.test(k)) { files[k] = { __env: envName(k) }; redacted.push(`Multipart field ${k} -> ${envName(k)}`); }
      else files[k] = v;
    }
  }
  if (!method) method = (bodyArg || files) && !getWithData ? 'POST' : 'GET';
  if (getWithData) method = 'GET';

  const renderVal = (v) => (v && v.__raw ? v.__raw : pyValue(v));
  const renderDict = (obj) => `{${Object.entries(obj).map(([k, v]) => `${pyStr(k)}: ${renderVal(v)}`).join(', ')}}`;
  const callArgs = [pyStr(url)];
  if (Object.keys(headers).length) callArgs.push(`headers=${renderDict(headers)}`);
  if (params) callArgs.push(`params=${renderDict(params)}`);
  if (bodyArg) callArgs.push(`${bodyArg[0]}=${typeof bodyArg[1] === 'object' ? renderDict(bodyArg[1]) : pyStr(bodyArg[1])}`);
  if (files) callArgs.push(`files=${renderDict(files)}`);
  if (auth) callArgs.push(`auth=(${pyStr(auth.user)}, os.environ["API_PASSWORD"])`);
  if (!verify) callArgs.push('verify=False');
  if (!followRedirects) callArgs.push('allow_redirects=False');
  callArgs.push('timeout=30');

  const needsOs = redacted.length > 0 || !!auth;
  const code = [
    ...(needsOs ? ['import os'] : []),
    'import requests',
    '',
    `response = requests.${method.toLowerCase()}(`,
    ...callArgs.map((a) => `    ${a},`),
    ')',
    'response.raise_for_status()',
    'print(response.status_code)',
    'print(response.text[:1000])',
  ].join('\n');
  return { errors: [], code, method, url, redacted, warnings };
}

// Modest reverse for the common literal shape:
// requests.post("url", headers={...}, json={...}) with string/number/bool
// literals only. Anything dynamic is reported, not guessed.
export function convertPythonToCurl(input) {
  const s = String(input || '');
  const m = s.match(/requests\.(get|post|put|patch|delete|head)\s*\(/);
  if (!m) return { errors: ['Paste a requests.get/post/put/patch/delete(...) call.'] };
  const method = m[1].toUpperCase();
  const urlM = s.match(/requests\.\w+\s*\(\s*(?:url\s*=\s*)?["']([^"']+)["']/);
  if (!urlM) return { errors: ['Could not find a literal URL string in the call.'] };
  let url = urlM[1];
  const redacted = [];
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) {
      if (SENSITIVE_KEY.test(k)) { u.searchParams.set(k, `$${envName(k)}`); redacted.push(`Query parameter ${k} -> $${envName(k)}`); }
    }
    url = u.toString();
  } catch { /* keep as-is */ }
  const dictArg = (name) => {
    const dm = s.match(new RegExp(`${name}\\s*=\\s*(\\{[\\s\\S]*?\\})\\s*(?:,|\\))`));
    if (!dm) return null;
    try { return JSON.parse(dm[1].replace(/'/g, '"').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null')); }
    catch { return null; }
  };
  const parts = [`curl -X ${method} ${pyStr(url).replace(/"/g, "'")}`];
  const headers = dictArg('headers') || {};
  for (const [k, v] of Object.entries(headers)) {
    if (SENSITIVE_HEADER.test(k) || SENSITIVE_KEY.test(k)) { parts.push(`-H '${k}: $${envName(k)}'`); redacted.push(`${k} header -> $${envName(k)}`); }
    else parts.push(`-H '${k}: ${v}'`);
  }
  const json = dictArg('json');
  const data = dictArg('data');
  if (json) {
    const clean = { ...json };
    for (const k of Object.keys(clean)) if (SENSITIVE_KEY.test(k)) { clean[k] = `$${envName(k)}`; redacted.push(`JSON field ${k} -> $${envName(k)}`); }
    if (!Object.keys(headers).some((h) => h.toLowerCase() === 'content-type')) parts.push(`-H 'Content-Type: application/json'`);
    parts.push(`-d '${JSON.stringify(clean)}'`);
  } else if (data) {
    const qs = Object.entries(data).map(([k, v]) => SENSITIVE_KEY.test(k) ? `${k}=$${envName(k)}` : `${k}=${encodeURIComponent(v)}`).join('&');
    parts.push(`-d '${qs}'`);
  }
  return { errors: [], code: parts.join(' \\\n  '), method, url, redacted, warnings: [] };
}
