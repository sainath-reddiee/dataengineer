// src/pages/CsvDelimiterEncodingDetectorPage.jsx (Batch T2 · H4)
import { useMemo, useState } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { useSearchParams } from 'react-router-dom';
import { FileSpreadsheet } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { CodeBlock, CopyButton, ErrorBox, Field, PrivacyNote, SelectField, btnCls, downloadText, inputCls, panelCls } from '@/components/tools/ToolWidgets';
import { CSV_PRESETS, analyzeCsv } from '@/lib/tools/csvRepair';
import { prefillUrl, readPrefill } from '@/lib/tools/toolUrlPrefill';

const FAQ = [
  { q: 'Why does my CSV load as one giant column?', a: 'The file is almost certainly not comma-delimited. Excel in decimal-comma locales (much of Europe and Latin America) exports semicolon-delimited files, because the comma is busy being the decimal separator. A loader assuming commas sees no delimiter and lands every row as a single string column. This detector sniffs the real delimiter quote-aware, so semicolons inside quoted text do not fool it.' },
  { q: 'What is the BOM and why is my first column named "\\ufeffid"?', a: 'The byte-order mark is a three-byte UTF-8 signature (EF BB BF) that Excel writes so it can recognise its own files. Loaders that do not strip it glue it onto the first header name, and every downstream reference to "id" fails. The repair strips it; in Snowflake, file formats handle it, but MATCH_BY_COLUMN_NAME still trips on it in some paths.' },
  { q: 'What are decimal commas and why do amounts corrupt?', a: 'In the same locales, 1.234,56 means 1234.56 — dot for thousands, comma for decimals. If you fix the delimiter to semicolon but load amounts as numbers without converting, you get errors or silently wrong values. When this tool detects semicolons plus decimal-comma numbers, the repair converts them to decimal points (and removes thousand dots) in the same pass.' },
  { q: 'What causes ragged rows?', a: 'Rows with a different field count than the header. The usual cause is an unquoted delimiter inside free text — a customer note containing a comma in a comma file. Strict loaders reject the file; lenient ones shift values into the wrong columns, which is worse. The repair pads short rows and reports long ones; long rows need a human look, because only you know which field absorbed the extra delimiter.' },
  { q: 'Can it fix mojibake like JosÃ©?', a: 'Common cases, yes. Mojibake happens when UTF-8 bytes are decoded as Windows-1252: é becomes Ã©, a right quote becomes â€™. The repair reverses the frequent sequences. What it cannot do is recover characters already destroyed into replacement characters (�) — that data was lost in an earlier bad decode and only the source file can restore it.' },
  { q: 'How big a file can I check?', a: 'Up to about 1 MB of text or 20,000 rows, entirely in your browser — nothing is uploaded. For a dialect verdict that is plenty: the delimiter, encoding and header problems show up in the first rows. Detect on a sample here, then apply the same settings (delimiter, encoding, header handling) in your loader for the full file.' },
];

export default function CsvDelimiterEncodingDetectorPage() {
  const [params] = useSearchParams();
  const pre = readPrefill(params.toString(), ['preset', 'out']);
  const startIdx = Math.min(Math.max(parseInt(pre.preset, 10) || 0, 0), CSV_PRESETS.length - 1);
  const [text, setText] = useState(CSV_PRESETS[startIdx].text);
  useToolExample('csv-delimiter-encoding-detector', { text: setText });
  const [bytes, setBytes] = useState(null);
  const [fileName, setFileName] = useState('');
  const [active, setActive] = useState(startIdx);
  const [outDelim, setOutDelim] = useState(['comma', 'semicolon', 'tab', 'pipe'].includes(pre.out) ? pre.out : 'comma');
  const [ragged, setRagged] = useState('pad');
  const delimChar = { comma: ',', semicolon: ';', tab: '\t', pipe: '|' }[outDelim];
  const r = useMemo(
    () => analyzeCsv(bytes || text, { outputDelimiter: delimChar, ragged }),
    [bytes, text, delimChar, ragged],
  );
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setBytes(new Uint8Array(await file.arrayBuffer()));
    setActive(-1);
  };

  return (
    <ToolPageShell
      slug="csv-delimiter-encoding-detector"
      name="CSV Delimiter / Encoding Detector & Repair"
      seoTitle="CSV Delimiter & Encoding Detector — Diagnose and Repair Messy CSV"
      seoDescription="Paste or drop a messy CSV to detect its real delimiter and encoding (BOM, Excel semicolons, decimal commas, mojibake, ragged rows) and download a repaired file. In-browser."
      keywords="csv delimiter detection, csv encoding bom, excel semicolon csv, decimal comma, ragged rows, mojibake fix"
      icon={FileSpreadsheet}
      intro="The file that loads as one column, the header with an invisible character, the amounts that changed value — paste or drop the CSV and see its actual dialect, every ingestion-breaking defect, and a repaired file you can download."
      minutes={1}
      presets={CSV_PRESETS.map((p, i) => ({
        id: String(i), label: p.label, active: active === i,
        onSelect: () => { setText(p.text); setBytes(null); setFileName(''); setActive(i); },
      }))}
      guide={[
        { h: 'Why CSV ingestion fails in the same five ways', p: [
          'CSV is not a format, it is a family of dialects that share a file extension. The failures repeat because the producers repeat: Excel writes semicolons and a BOM in decimal-comma locales, hand-rolled exports forget to quote free text, a Windows-1252 file gets read as UTF-8 and every accented name turns to mojibake, and a trailing delimiter invents a phantom column. Each one surfaces downstream as a loader error, a one-column table, or — worst — silently shifted values.',
          'This tool sniffs rather than assumes. Delimiter detection parses the first rows quote-aware for each candidate (comma, semicolon, tab, pipe, caret, tilde) and scores consistency of column counts, so a semicolon inside a quoted note does not outvote the real comma delimiter. Encoding detection works on the dropped file\u2019s bytes when you give it a file — BOM signatures, UTF-16 patterns, invalid UTF-8 sequences — and on mojibake patterns when you paste text.',
        ] },
        { h: 'Repair, with the receipts', p: [
          'The repaired output applies the fixes that are safe to automate and lists every one: BOM stripped, delimiter converted, decimal commas turned into decimal points (thousand dots removed), blank rows dropped, short rows padded, duplicate and blank headers made unique and named, common mojibake reversed, line endings normalised, quoting minimised. Long ragged rows are kept whole by default — truncating them would silently delete data, and only you can tell which field swallowed an unquoted delimiter.',
        ], list: [
          'Semicolon + decimal commas → convert both, or amounts corrupt.',
          'Duplicate headers → renamed amount, amount_2; check which one is real.',
          'Padded cells (" IN" vs "IN") → trimmed, so joins and GROUP BY agree.',
          'Unbalanced quotes → flagged, not guessed; find the stray quote at the source.',
        ] },
        { h: 'From diagnosis to loader settings', p: [
          'Use the verdict to set your loader once, correctly: delimiter, encoding, header row, quote handling, and what to do on error. In Snowflake that is the file format object; in DuckDB, read_csv with explicit delim and encoding instead of trusting the sniffer that just failed you. Keep the repaired file for one-off loads and fix the producer for recurring ones — a repair step you run every week is a contract nobody signed.',
        ] },
      ]}
      formula={{
        title: 'How detection scores a delimiter',
        code: 'For each candidate delimiter ( , ; TAB | ^ ~ ):\n  parse first 50 non-blank lines, quote-aware\n  score = consistency of column count x min(columns - 1, 12)\nHighest score wins; confidence from consistency + margin.',
        note: 'Quote-aware parsing is the point: delimiters inside quoted fields never count.',
      }}
      assumptions={[
        { label: 'Input cap', defaultValue: '~1 MB text / 20,000 rows', changeWhen: 'Bigger files: sample the head here, apply the settings in your loader.' },
        { label: 'Header', defaultValue: 'First row treated as header', changeWhen: 'Headerless files: the verdict warns when row 1 does not look like a header.' },
        { label: 'Long ragged rows', defaultValue: 'Kept whole (pad mode)', changeWhen: 'Only truncate when you have confirmed the extra fields are junk.' },
        { label: 'Encoding from paste', defaultValue: 'Pattern-based (BOM/mojibake)', changeWhen: 'Drop the file instead of pasting to check the actual bytes.' },
      ]}
      examples={[
        { tag: 'Excel export', title: 'Semicolons, BOM, decimal commas', body: 'order_id;customer;amount with 1.234,56 amounts and a BOM on the first header.', result: 'Semicolon detected, amount repaired to 1234.56', resultNote: 'Comma-assuming loaders land this as one column.' },
        { tag: 'Hand-rolled export', title: 'Ragged rows, duplicate header', body: 'A note field containing an unquoted comma, a short row, amount twice in the header, a blank row.', result: '3 breaking issues named; headers amount / amount_2', resultNote: 'Long row kept whole for human review.' },
        { tag: 'Encoding', title: 'TSV with mojibake names', body: 'Tab-delimited, padded cells, José stored as JosÃ©.', result: 'Tab detected, names repaired, cells trimmed', resultNote: 'UTF-8 read as Windows-1252 upstream.' },
      ]}
      faq={FAQ}
      relatedReading={[
        { kind: 'Article', title: 'How to load data into Snowflake: stages and file formats', href: '/articles/load-data-into-snowflake', meta: 'Read first' },
        { kind: 'How-to', title: 'How to read Parquet and CSV files in DuckDB', href: '/how-to/how-to-read-parquet-and-csv-files-in-duckdb' },
        { kind: 'Errors', title: 'DuckDB CSV sniffer invalid input error: fix', href: '/errors/duckdb-csv-sniffer-invalid-input-error' },
      ]}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className={panelCls}>
          <h2 className="font-serif text-xl font-semibold text-ink">Your CSV</h2>
          <textarea aria-label="CSV text" className={`${inputCls} font-mono`} rows={12} value={bytes ? '' : text}
            placeholder={bytes ? `Analysing dropped file: ${fileName}` : 'Paste CSV text…'}
            onChange={(e) => { setText(e.target.value); setBytes(null); setFileName(''); setActive(-1); }} spellCheck={false} />
          <Field label="…or drop / choose a file (bytes checked for encoding)" type="file" accept=".csv,.tsv,.txt,text/csv" onChange={onFile} />
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Repaired delimiter" value={outDelim} onChange={(e) => setOutDelim(e.target.value)}>
              <option value="comma">Comma</option><option value="semicolon">Semicolon</option>
              <option value="tab">Tab</option><option value="pipe">Pipe</option>
            </SelectField>
            <SelectField label="Ragged rows" value={ragged} onChange={(e) => setRagged(e.target.value)}>
              <option value="pad">Pad short, keep long</option>
              <option value="truncate">Pad short, truncate long</option>
              <option value="keep">Keep as-is</option>
            </SelectField>
          </div>
          <CopyButton text={`${window.location.origin}${prefillUrl(window.location.pathname, { preset: active >= 0 ? active : '', out: outDelim })}`} label="Copy link to this setup" />
          <PrivacyNote>Your file never leaves the browser — detection and repair run locally. URL prefill carries only preset and output settings, never file contents.</PrivacyNote>
        </div>
        <div className={panelCls} aria-live="polite">
          <h2 className="font-serif text-xl font-semibold text-ink">Diagnosis</h2>
          <ErrorBox errors={r.errors} />
          {!r.errors?.length && (
            <>
              <dl className="space-y-2 text-sm text-ink-muted">
                <div className="flex justify-between gap-4"><dt>Delimiter</dt><dd className="font-mono text-ink">{r.detected.delimiterLabel} · {r.detected.confidence} confidence</dd></div>
                <div className="flex justify-between gap-4"><dt>Encoding</dt><dd className="font-mono text-ink">{r.detected.encoding}</dd></div>
                <div className="flex justify-between gap-4"><dt>Shape</dt><dd className="font-mono text-ink">{r.detected.columns} columns × {r.detected.rows} data rows</dd></div>
                <div className="flex justify-between gap-4"><dt>Line endings</dt><dd className="font-mono text-ink">{r.detected.lineEnding}</dd></div>
                <div className="flex justify-between gap-4"><dt>Header row</dt><dd className="font-mono text-ink">{r.detected.headerLooksReal ? 'looks real' : 'check it'}</dd></div>
              </dl>
              {r.detected.scores.length > 1 && (
                <p className="text-xs text-ink-muted">Candidates: {r.detected.scores.map((s) => `${s.label} → ${s.modalColumns} cols (${s.consistency}% consistent)`).join(' · ')}</p>
              )}
              {r.issues.length > 0 ? (
                <ul className="space-y-1 text-sm text-ink-muted">
                  {r.issues.map((i, idx) => (
                    <li key={idx}><span className={i.severity === 'breaking' ? 'font-semibold text-rust-600' : 'font-semibold'}>{i.severity}</span> — {i.message}</li>
                  ))}
                </ul>
              ) : <p className="text-sm text-ink-muted">No defects found — this file should load cleanly with the detected settings.</p>}
              {r.repairs.length > 0 && <p className="text-sm text-ink-muted"><strong className="text-ink">Repairs applied:</strong> {r.repairs.join('; ')}.</p>}
              <div className="overflow-auto rounded-xl border border-paper-600">
                <table className="min-w-full text-left text-xs text-ink">
                  <tbody>
                    {r.preview.map((row, i) => (
                      <tr key={i} className={i === 0 ? 'bg-paper font-semibold' : ''}>
                        {row.map((c, j) => <td key={j} className="border-t border-paper-500 px-2 py-1">{c}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={btnCls} onClick={() => downloadText('repaired.csv', r.repairedCsv, 'text/csv')}>Download repaired.csv</button>
                <CopyButton text={r.repairedCsv} label="Copy repaired CSV" />
              </div>
              <CodeBlock code={r.repairedCsv.split('\n').slice(0, 12).join('\n')} />
            </>
          )}
        </div>
      </div>
    </ToolPageShell>
  );
}
