// Shared client-side tabular parser for the Batch T2 data-quality tools
// (F4 profiler, F6 dedupe analyser). Dependency-free RFC 4180-style CSV
// plus JSON-array / NDJSON input. Everything runs in the browser: callers
// pass text they already hold, nothing is uploaded anywhere.
//
// Caps are stated, not silent: parsing stops at MAX_ROWS data rows and
// reports `truncated: true` so the UI can say the profile covers a prefix.

export const MAX_ROWS = 50000;
export const MAX_TEXT_CHARS = 10 * 1024 * 1024; // ~10 MB of pasted/dropped text

const DELIMITERS = [',', ';', '\t', '|'];

// Pick the delimiter that yields the most fields on the first non-empty
// line, counting only delimiters outside quotes. Ties prefer comma.
export function detectDelimiter(text) {
  const firstLine = String(text || '').split(/\r\n|\r|\n/).find((l) => l.trim() !== '') || '';
  let best = ',';
  let bestCount = 0;
  for (const d of DELIMITERS) {
    let count = 0;
    let inQuotes = false;
    for (let i = 0; i < firstLine.length; i += 1) {
      const ch = firstLine[i];
      if (ch === '"') {
        if (inQuotes && firstLine[i + 1] === '"') i += 1;
        else inQuotes = !inQuotes;
      } else if (ch === d && !inQuotes) count += 1;
    }
    if (count > bestCount) { best = d; bestCount = count; }
  }
  return best;
}

// Tokenise CSV text into rows of strings. Handles quoted fields, doubled
// quotes, CRLF/LF/CR, and newlines inside quotes. An unterminated quote is
// an error naming the row where the field started — never a silent guess.
function tokeniseCsv(text, delimiter) {
  const rows = [];
  const errors = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let fieldQuoted = false;
  let quoteStartRow = 1;
  let line = 1;
  const pushField = () => { row.push(field); field = ''; fieldQuoted = false; };
  const pushRow = () => { pushField(); rows.push(row); row = []; };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 1; }
        else inQuotes = false;
      } else {
        if (ch === '\n') line += 1;
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === '' && !fieldQuoted) {
      inQuotes = true;
      fieldQuoted = true;
      quoteStartRow = line;
    } else if (ch === delimiter) {
      pushField();
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      line += 1;
      pushRow();
    } else {
      field += ch;
    }
  }
  if (inQuotes) {
    errors.push(`Unterminated quoted field starting on line ${quoteStartRow} — check for a missing closing quote. The partial row was dropped.`);
    return { rows, errors };
  }
  if (field !== '' || row.length) pushRow();
  return { rows, errors };
}

function dedupeHeaders(rawHeaders, warnings) {
  const seen = new Map();
  return rawHeaders.map((h, idx) => {
    let name = String(h ?? '').trim();
    if (!name) {
      name = `column_${idx + 1}`;
      warnings.push(`Header ${idx + 1} was blank — renamed to "${name}".`);
    }
    const count = (seen.get(name.toLowerCase()) || 0) + 1;
    seen.set(name.toLowerCase(), count);
    if (count > 1) {
      warnings.push(`Duplicate header "${name}" — occurrence ${count} renamed to "${name}_${count}".`);
      return `${name}_${count}`;
    }
    return name;
  });
}

/**
 * Parse CSV text. Returns { headers, rows, errors, warnings, truncated,
 * delimiter, raggedRows } where rows are string arrays aligned to headers.
 * Ragged rows are padded/truncated to header width and counted, with the
 * first few line numbers named — malformed input is reported, not hidden.
 */
export function parseCsv(text, { delimiter = 'auto', maxRows = MAX_ROWS } = {}) {
  const warnings = [];
  const raw = String(text ?? '').replace(/^﻿/, '');
  if (!raw.trim()) {
    return { headers: [], rows: [], errors: ['No data — paste CSV text or drop a file first.'], warnings, truncated: false, delimiter: ',', raggedRows: 0 };
  }
  if (raw.length > MAX_TEXT_CHARS) {
    return { headers: [], rows: [], errors: [`Input is ${(raw.length / 1048576).toFixed(1)} MB; the in-browser cap is 10 MB. Profile a sample or split the file.`], warnings, truncated: false, delimiter: ',', raggedRows: 0 };
  }
  const delim = delimiter === 'auto' ? detectDelimiter(raw) : delimiter;
  const { rows: allRows, errors } = tokeniseCsv(raw, delim);
  // Drop fully-empty trailing/interior blank lines (single empty field).
  const nonBlank = allRows.filter((r) => !(r.length === 1 && r[0].trim() === ''));
  if (!nonBlank.length) {
    return { headers: [], rows: [], errors: [...errors, 'No rows found — the input looks empty.'], warnings, truncated: false, delimiter: delim, raggedRows: 0 };
  }
  const headers = dedupeHeaders(nonBlank[0], warnings);
  const width = headers.length;
  let dataRows = nonBlank.slice(1);
  let truncated = false;
  if (dataRows.length > maxRows) {
    truncated = true;
    warnings.push(`Row cap reached: profiled the first ${maxRows.toLocaleString()} of ${dataRows.length.toLocaleString()} data rows. Verdicts describe that prefix, not the whole file.`);
    dataRows = dataRows.slice(0, maxRows);
  }
  let raggedRows = 0;
  const raggedLines = [];
  const rows = dataRows.map((r, idx) => {
    if (r.length !== width) {
      raggedRows += 1;
      if (raggedLines.length < 5) raggedLines.push(idx + 2);
      const fixed = r.slice(0, width);
      while (fixed.length < width) fixed.push('');
      return fixed;
    }
    return r;
  });
  if (raggedRows) {
    warnings.push(`${raggedRows} row(s) did not have ${width} fields (first at line ${raggedLines.join(', ')}) — short rows were padded with blanks, long rows truncated. Check for unquoted delimiters.`);
  }
  if (!rows.length && !errors.length) {
    warnings.push('Only a header row was found — there are no data rows to profile.');
  }
  return { headers, rows, errors, warnings, truncated, delimiter: delim, raggedRows };
}

function cellToString(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/**
 * Parse a JSON array of objects, or NDJSON (one object per line), into the
 * same { headers, rows } shape as parseCsv. Keys are the union across
 * objects in first-seen order; nested objects/arrays stay as JSON text so
 * the profiler can flag them instead of silently flattening.
 */
export function parseJsonRows(text, { maxRows = MAX_ROWS } = {}) {
  const warnings = [];
  const raw = String(text ?? '').replace(/^﻿/, '').trim();
  if (!raw) {
    return { headers: [], rows: [], errors: ['No data — paste a JSON array or NDJSON first.'], warnings, truncated: false };
  }
  if (raw.length > MAX_TEXT_CHARS) {
    return { headers: [], rows: [], errors: [`Input is ${(raw.length / 1048576).toFixed(1)} MB; the in-browser cap is 10 MB.`], warnings, truncated: false };
  }
  let objects = null;
  const errors = [];
  if (raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) errors.push('Top-level JSON is not an array — paste an array of objects or NDJSON.');
      else objects = parsed;
    } catch (e) {
      errors.push(`Invalid JSON: ${e.message}. If this is NDJSON (one object per line), remove the surrounding brackets.`);
    }
  } else {
    objects = [];
    const lines = raw.split(/\r\n|\r|\n/).filter((l) => l.trim() !== '');
    lines.forEach((l, idx) => {
      try { objects.push(JSON.parse(l)); }
      catch { errors.push(`Line ${idx + 1} is not valid JSON — NDJSON needs one complete object per line.`); }
    });
    if (errors.length) objects = null;
  }
  if (!objects) return { headers: [], rows: [], errors, warnings, truncated: false };
  if (!objects.length) {
    return { headers: [], rows: [], errors: ['The JSON array is empty — there are no objects to profile.'], warnings, truncated: false };
  }
  const nonObjects = objects.filter((o) => o === null || typeof o !== 'object' || Array.isArray(o)).length;
  if (nonObjects === objects.length) {
    return { headers: [], rows: [], errors: ['Every element is a scalar/array, not an object — there are no fields to profile. Wrap rows as objects, e.g. [{"id": 1}].'], warnings, truncated: false };
  }
  if (nonObjects) warnings.push(`${nonObjects} element(s) were not objects and were skipped.`);
  const records = objects.filter((o) => o !== null && typeof o === 'object' && !Array.isArray(o));
  let truncated = false;
  let kept = records;
  if (records.length > maxRows) {
    truncated = true;
    warnings.push(`Row cap reached: profiled the first ${maxRows.toLocaleString()} of ${records.length.toLocaleString()} objects.`);
    kept = records.slice(0, maxRows);
  }
  const headers = [];
  const seen = new Set();
  for (const rec of kept) {
    for (const k of Object.keys(rec)) {
      if (!seen.has(k)) { seen.add(k); headers.push(k); }
    }
  }
  const nested = new Set();
  const rows = kept.map((rec) => headers.map((h) => {
    const v = rec[h];
    if (v !== null && typeof v === 'object') nested.add(h);
    return cellToString(v);
  }));
  if (nested.size) {
    warnings.push(`Nested object/array values kept as JSON text in: ${[...nested].join(', ')}. Flatten before loading — see the JSON Flattener tool.`);
  }
  return { headers, rows, errors, warnings, truncated };
}

// Sniff format from content: leading [ or { means JSON/NDJSON, else CSV.
export function parseTabular(text, opts = {}) {
  const head = String(text ?? '').replace(/^﻿/, '').trimStart();
  if (head.startsWith('[') || head.startsWith('{')) return { ...parseJsonRows(text, opts), format: 'json' };
  return { ...parseCsv(text, opts), format: 'csv' };
}
