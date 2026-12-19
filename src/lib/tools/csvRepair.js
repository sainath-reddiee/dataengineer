// CSV delimiter / encoding detector & repair — pure engine.
// Sniffs the dialect from the actual bytes/text (quote-aware), reports the
// ingestion-breaking defects a warehouse loader would hit (BOM, Excel
// semicolons + decimal commas, ragged rows, duplicate/blank headers,
// mojibake, unbalanced quotes), and emits a repaired CSV. Nothing uploads.

export const CSV_MAX_CHARS = 1000000;
export const CSV_MAX_ROWS = 20000;

const DELIMITERS = [
  { ch: ',', label: 'comma (,)' },
  { ch: ';', label: 'semicolon (;) — Excel in decimal-comma locales' },
  { ch: '\t', label: 'tab (\\t) — TSV' },
  { ch: '|', label: 'pipe (|)' },
  { ch: '^', label: 'caret (^)' },
  { ch: '~', label: 'tilde (~)' },
];

// Quote-aware CSV parser (RFC 4180): "" escapes, embedded delimiters/newlines.
export function parseCsv(text, delimiter = ',', quote = '"') {
  const rows = []; let row = []; let cell = ''; let inQuotes = false;
  let unbalanced = false;
  const s = String(text);
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (inQuotes) {
      if (c === quote) {
        if (s[i + 1] === quote) { cell += quote; i += 1; }
        else inQuotes = false;
      } else cell += c;
    } else if (c === quote && cell === '') {
      inQuotes = true;
    } else if (c === delimiter) {
      row.push(cell); cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i += 1;
      row.push(cell); cell = ''; rows.push(row); row = [];
    } else cell += c;
  }
  if (inQuotes) unbalanced = true;
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return { rows, unbalanced };
}

function scoreDelimiter(lines, ch) {
  const counts = lines.map((l) => parseCsv(l, ch).rows[0]?.length - 1 || 0);
  const positive = counts.filter((c) => c > 0);
  if (!positive.length) return { ch, score: 0, modal: 0, consistency: 0 };
  const freq = new Map();
  positive.forEach((c) => freq.set(c, (freq.get(c) || 0) + 1));
  const [modal, modalHits] = [...freq.entries()].sort((a, b) => b[1] - a[1])[0];
  const consistency = modalHits / lines.length;
  // Prefer consistent multi-column parses; a delimiter inside every row at
  // the same count beats one that appears often but raggedly.
  return { ch, modal, consistency, score: consistency * Math.min(modal, 12) };
}

export function detectEncoding(input) {
  if (input instanceof Uint8Array) {
    const b = input;
    if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return { encoding: 'UTF-8 with BOM', bom: true, note: 'The EF BB BF byte-order mark becomes part of the first column name in most loaders (\\ufeffid) unless stripped.' };
    if (b[0] === 0xff && b[1] === 0xfe) return { encoding: 'UTF-16LE with BOM', bom: true, note: 'Excel "Unicode text" export. Decode as UTF-16LE and re-save as UTF-8 before loading.' };
    if (b[0] === 0xfe && b[1] === 0xff) return { encoding: 'UTF-16BE with BOM', bom: true, note: 'Decode as UTF-16BE and re-save as UTF-8 before loading.' };
    let replacement = 0; let nul = 0;
    const sample = b.subarray(0, 65536);
    try {
      const decoded = new TextDecoder('utf-8', { fatal: false }).decode(sample);
      replacement = (decoded.match(/\uFFFD/g) || []).length;
    } catch { /* TextDecoder unavailable: fall through */ }
    for (const byte of sample) if (byte === 0) nul += 1;
    if (nul > sample.length / 8) return { encoding: 'Probably UTF-16 without BOM', bom: false, note: 'Many NUL bytes — typical of UTF-16 text read as bytes. Re-export as UTF-8.' };
    if (replacement > 0) return { encoding: 'Not valid UTF-8 (likely Windows-1252 / Latin-1)', bom: false, note: `${replacement} byte sequence(s) are invalid UTF-8 in the sample — smart quotes and accented names from Excel are the usual cause. Transcode from Windows-1252.` };
    return { encoding: 'UTF-8 (no BOM)', bom: false, note: 'Clean UTF-8 in the sampled bytes.' };
  }
  const s = String(input || '');
  if (s.startsWith('\uFEFF')) return { encoding: 'UTF-8 with BOM', bom: true, note: 'A BOM character prefixes the first header — strip it or the first column is named "\\ufeff…" downstream.' };
  if (s.includes('\u0000')) return { encoding: 'Contains NUL characters (UTF-16 pasted as text?)', bom: false, note: 'NULs break most CSV loaders; re-export the file as UTF-8.' };
  const mojibake = (s.match(/Ã.|â€|Â./g) || []).length;
  if (mojibake >= 2) return { encoding: 'Mojibake: UTF-8 decoded as Windows-1252', bom: false, note: `${mojibake} mojibake sequences (Ã©, â€™…) — the file was UTF-8 but something read it as Latin-1. The repair below reverses the common cases.` };
  if (s.includes('\uFFFD')) return { encoding: 'Contains replacement characters (�)', bom: false, note: 'Some bytes were already lost in a bad decode; those characters cannot be recovered from this text — go back to the source file.' };
  return { encoding: 'UTF-8 / ASCII-compatible text', bom: false, note: 'No BOM, NULs or mojibake detected in the pasted text. (Paste cannot prove the original file encoding — drop the file to check its bytes.)' };
}

const MOJIBAKE_FIXES = [
  [/â€™/g, '\u2019'], [/â€˜/g, '\u2018'], [/â€œ/g, '\u201C'], [/â€\u009D/g, '\u201D'],
  [/â€“/g, '\u2013'], [/â€”/g, '\u2014'], [/Ã©/g, 'é'], [/Ã¨/g, 'è'], [/Ã±/g, 'ñ'],
  [/Ã¼/g, 'ü'], [/Ã¶/g, 'ö'], [/Ã¤/g, 'ä'], [/Ã§/g, 'ç'], [/Â£/g, '£'], [/Â /g, ' '],
];
export function fixMojibake(s) {
  let out = String(s); let fixed = 0;
  for (const [re, rep] of MOJIBAKE_FIXES) {
    const hits = (out.match(re) || []).length;
    if (hits) { fixed += hits; out = out.replace(re, rep); }
  }
  return { text: out, fixed };
}

function serializeCsv(rows, delimiter) {
  const esc = (v) => {
    const s = String(v ?? '');
    return /["\n\r]/.test(s) || s.includes(delimiter) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(esc).join(delimiter)).join('\n') + '\n';
}

const isNumeric = (v) => v !== '' && !Number.isNaN(Number(String(v).replace(/,/g, ''))) && /^-?[\d.,]+$/.test(String(v).trim());

export function analyzeCsv(input, options = {}) {
  const opts = {
    outputDelimiter: ',', trim: true, dropBlankRows: true,
    ragged: 'pad', // pad | truncate | keep
    fixHeaders: true, stripBom: true, fixMojibake: true,
    decimalCommaToDot: null, // null = auto when semicolon-delimited
    ...options,
  };
  let text = input;
  let byteEncoding = null;
  if (input instanceof Uint8Array) {
    byteEncoding = detectEncoding(input);
    const label = byteEncoding.encoding.startsWith('UTF-16LE') ? 'utf-16le'
      : byteEncoding.encoding.startsWith('UTF-16BE') ? 'utf-16be' : 'utf-8';
    try { text = new TextDecoder(label).decode(input); }
    catch { return { errors: ['Could not decode the dropped file in this browser.'] }; }
  }
  text = String(text ?? '');
  if (!text.trim()) return { errors: ['Paste CSV text or drop a .csv/.tsv file first.'] };
  if (text.length > CSV_MAX_CHARS) return { errors: [`Input is over the ${(CSV_MAX_CHARS / 1000000)} MB in-browser cap — sample the head of the file; the dialect verdict from 5,000 rows is the same.`] };

  const encoding = byteEncoding || detectEncoding(text);
  const lineEnding = text.includes('\r\n') ? 'CRLF (Windows)' : text.includes('\r') ? 'CR (old Mac)' : 'LF (Unix)';
  const sampleLines = text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/).filter((l) => l.trim() !== '').slice(0, 50);
  const scores = DELIMITERS.map((d) => ({ ...d, ...scoreDelimiter(sampleLines, d.ch) }))
    .sort((a, b) => b.score - a.score);
  const best = scores[0];
  const delimiter = options.delimiter || (best.score > 0 ? best.ch : ',');
  const delimLabel = DELIMITERS.find((d) => d.ch === delimiter)?.label || delimiter;
  const confidence = best.score === 0 ? 'none — single column?'
    : best.consistency >= 0.95 && (scores[1]?.score || 0) < best.score * 0.6 ? 'high'
      : best.consistency >= 0.8 ? 'medium' : 'low — check the preview';

  const { rows: rawRows, unbalanced } = parseCsv(text.replace(/^\uFEFF/, ''), delimiter);
  if (rawRows.length > CSV_MAX_ROWS) return { errors: [`More than ${CSV_MAX_ROWS.toLocaleString()} rows — over the in-browser repair cap. Detect on a sample, then apply the same settings in your loader.`] };

  const issues = [];
  if (encoding.bom) issues.push({ severity: 'breaking', message: `Encoding: ${encoding.encoding}. ${encoding.note}` });
  else if (/mojibake|replacement|NUL|Not valid/i.test(encoding.encoding)) issues.push({ severity: 'warning', message: `Encoding: ${encoding.encoding}. ${encoding.note}` });
  if (delimiter === ';') issues.push({ severity: 'warning', message: 'Semicolon-delimited: classic Excel export from a decimal-comma locale. A loader assuming commas reads every row as one column.' });
  if (unbalanced) issues.push({ severity: 'breaking', message: 'Unbalanced quotes: a quoted field never closes, so the rest of the file collapses into one cell in strict parsers. Find the row with the stray quote.' });

  const nonBlank = rawRows.filter((r) => r.some((c) => c.trim() !== ''));
  const blankRows = rawRows.length - nonBlank.length;
  if (blankRows) issues.push({ severity: 'warning', message: `${blankRows} blank row(s) — some loaders error, others load all-NULL rows.` });

  const widthFreq = new Map();
  nonBlank.forEach((r) => widthFreq.set(r.length, (widthFreq.get(r.length) || 0) + 1));
  const modalWidth = [...widthFreq.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 0;
  const raggedRows = nonBlank.map((r, i) => ({ i, n: r.length })).filter((r) => r.n !== modalWidth);
  if (raggedRows.length) {
    issues.push({ severity: 'breaking', message: `${raggedRows.length} ragged row(s) differ from the modal width ${modalWidth} (first at data row ${raggedRows[0].i + 1} with ${raggedRows[0].n} fields). Unquoted delimiters inside free text are the usual cause.` });
  }
  const trailing = nonBlank.filter((r) => r[r.length - 1] === '' && r.length === modalWidth + 1).length;
  if (trailing) issues.push({ severity: 'warning', message: `${trailing} row(s) end with a trailing delimiter, creating a phantom empty column.` });

  // Header heuristics: first row all non-numeric + distinct, while data has numerics.
  const header = nonBlank[0] || [];
  const dataRows = nonBlank.slice(1);
  const headerLooksReal = header.length > 0
    && header.every((h) => h.trim() !== '' && !isNumeric(h))
    && new Set(header.map((h) => h.trim().toLowerCase())).size === header.length;
  const dupHeaders = header.filter((h, i) => header.findIndex((x) => x.trim().toLowerCase() === h.trim().toLowerCase()) !== i);
  const blankHeaders = header.filter((h) => h.trim() === '').length;
  if (dupHeaders.length) issues.push({ severity: 'breaking', message: `Duplicate header name(s): ${[...new Set(dupHeaders)].join(', ')}. Warehouse loaders reject or silently rename these.` });
  if (blankHeaders) issues.push({ severity: 'breaking', message: `${blankHeaders} blank header cell(s) — unnamed columns break MATCH_BY_COLUMN_NAME and most schema inference.` });
  if (!headerLooksReal && dataRows.length) issues.push({ severity: 'warning', message: 'First row does not look like a clean header (numeric, blank or duplicate cells). Confirm whether the file has a header before loading with HEADER = TRUE.' });

  const decimalComma = delimiter === ';'
    && dataRows.some((r) => r.some((c) => /^-?(\d+|\d{1,3}(\.\d{3})+),\d+$/.test(c.trim())));
  if (decimalComma) issues.push({ severity: 'warning', message: 'Decimal commas detected (1,23 means 1.23). Converting the delimiter without converting decimals corrupts amounts.' });

  const paddedCells = dataRows.flat().filter((c) => c !== c.trim() && c.trim() !== '').length;
  if (paddedCells) issues.push({ severity: 'warning', message: `${paddedCells} cell(s) have leading/trailing spaces — joins and GROUP BY treat " IN" and "IN" as different values.` });

  // Repair.
  const doDecimal = opts.decimalCommaToDot ?? decimalComma;
  let repaired = (opts.dropBlankRows ? nonBlank : rawRows).map((r) => [...r]);
  let mojibakeFixed = 0;
  repaired = repaired.map((r, ri) => r.map((c) => {
    let v = c;
    if (opts.stripBom && ri === 0) v = v.replace(/^\uFEFF/, '');
    if (opts.fixMojibake) { const f = fixMojibake(v); mojibakeFixed += f.fixed; v = f.text; }
    if (opts.trim) v = v.trim();
    if (doDecimal && ri > 0 && /^-?(\d+|\d{1,3}(\.\d{3})+),\d+$/.test(v)) v = v.replace(/\./g, '').replace(',', '.');
    return v;
  }));
  if (opts.fixHeaders && repaired.length) {
    const seen = new Map();
    repaired[0] = repaired[0].map((h, i) => {
      let name = h.trim() || `column_${i + 1}`;
      const key = name.toLowerCase();
      const n = (seen.get(key) || 0) + 1; seen.set(key, n);
      if (n > 1) name = `${name}_${n}`;
      return name;
    });
  }
  if (opts.ragged !== 'keep') {
    repaired = repaired.map((r) => {
      if (r.length === modalWidth) return r;
      if (r.length < modalWidth) return [...r, ...Array(modalWidth - r.length).fill('')];
      return opts.ragged === 'truncate' ? r.slice(0, modalWidth) : r;
    });
  }
  const repairedCsv = serializeCsv(repaired, opts.outputDelimiter);
  return {
    errors: [],
    detected: {
      delimiter, delimiterLabel: delimLabel, confidence,
      scores: scores.filter((s) => s.score > 0).map((s) => ({ label: s.label, modalColumns: s.modal + 1, consistency: Math.round(s.consistency * 100) })),
      encoding: encoding.encoding, encodingNote: encoding.note, lineEnding,
      columns: modalWidth, rows: dataRows.length, headerLooksReal, decimalComma,
    },
    issues,
    header: repaired[0] || [],
    preview: repaired.slice(0, 8),
    repairedCsv,
    repairs: [
      encoding.bom && opts.stripBom ? 'stripped BOM' : null,
      delimiter !== opts.outputDelimiter ? `delimiter ${JSON.stringify(delimiter)} → ${JSON.stringify(opts.outputDelimiter)}` : null,
      doDecimal ? 'decimal commas → decimal points' : null,
      blankRows && opts.dropBlankRows ? `dropped ${blankRows} blank row(s)` : null,
      raggedRows.length && opts.ragged === 'pad' ? 'padded short rows with empty fields (long rows kept whole — inspect them)' : null,
      raggedRows.length && opts.ragged === 'truncate' ? 'truncated long rows to modal width' : null,
      (dupHeaders.length || blankHeaders) && opts.fixHeaders ? 'made headers unique and non-blank' : null,
      mojibakeFixed ? `fixed ${mojibakeFixed} mojibake sequence(s)` : null,
      'normalised line endings to LF, minimal quoting',
    ].filter(Boolean),
  };
}

export const CSV_PRESETS = [
  {
    label: 'Excel semicolon + decimal commas',
    text: '\uFEFForder_id;customer;amount;city\n1001;Asha Rao;1.234,56;Hyderabad\n1002;José Lima;89,90;São Paulo\n1003;Mei Chen;2.000,00;Singapore\n',
  },
  {
    label: 'Ragged rows + duplicate header',
    text: 'id,name,amount,amount\n1,Asha,10.50,10.50\n2,Ben,20\n3,Cid,note, with comma,30,30\n4,,40,40\n\n5,Eli,50,50\n',
  },
  {
    label: 'TSV with padded cells + mojibake',
    text: 'id\tname\tcity\n1\t JosÃ© \tSÃ£o Paulo\n2\tAsha\tHyderabad\n3\tRenÃ©e\tMontrÃ©al\n',
  },
  {
    label: 'Clean comma CSV',
    text: 'order_id,customer,amount\n1001,"Rao, Asha",1234.56\n1002,"Lima, José",89.90\n',
  },
];
