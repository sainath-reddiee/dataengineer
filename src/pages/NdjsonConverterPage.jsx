// src/pages/NdjsonConverterPage.jsx (Batch T4 · H8)
import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { convertNdjson } from '@/lib/tools/ndjson';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'NDJSON vs JSON array — when does it matter?', a: 'NDJSON (one object per line) streams: a loader can process record by record, append safely, and a corrupt line kills one record, not the file. A JSON array must be parsed whole and one bad token invalidates everything. Kafka dumps, log exports and warehouse COPY inputs usually want NDJSON; APIs usually return arrays.' },
  { q: 'What happens to bad lines?', a: 'They are quarantined, not silently dropped: the report lists each bad line number with the parse error and a preview, and valid records still convert. In a real pipeline that report is your dead-letter queue — fix the producer or route those lines aside, but never let a converter quietly eat records.' },
  { q: 'How are nested objects and arrays handled in CSV?', a: 'Nested objects flatten to dot-path columns (user.name, user.address.city); arrays are written as JSON text in one cell, because CSV has no array type. If you need array elements as rows, that is an explode/FLATTEN step in the warehouse, not a format conversion.' },
  { q: 'Why do columns appear that only some rows have?', a: 'The CSV header is the union of keys across all records, in first-seen order; missing values are empty cells. The type/null table shows each column\u2019s presence and null percentage so you can spot schema drift inside one file before it reaches the loader.' },
  { q: 'Does CSV → NDJSON guess types?', a: 'Yes, conservatively: integers, decimals, true/false and empty-as-null are coerced; everything else stays a string. IDs with leading zeros stay strings only if they are not plain integers — check the output if your IDs look numeric.' },
  { q: 'How big a file can I paste?', a: 'This runs in your browser; tens of thousands of lines are fine, multi-megabyte dumps will get sluggish and the output preview is a single text block. For production files use jq, DuckDB (read_json_auto handles NDJSON natively) or your loader — this page is for inspection and one-off conversions.' },
];
const PRESETS = [
  { label: 'NDJSON → CSV (with a bad line)', v: { mode: 'ndjson-to-csv', flatten: 'on', input: '{"order_id":101,"user":{"name":"Asha","city":"Pune"},"total":49.5,"tags":["new"]}\n{"order_id":102,"user":{"name":"Ravi","city":"Hyd"},"total":12}\n{"order_id":103,"user": BROKEN\n{"order_id":104,"user":{"name":"Meera","city":"Pune"},"total":99.99,"coupon":"FEST10"}' } },
  { label: 'JSON array → NDJSON', v: { mode: 'json-to-ndjson', flatten: 'on', input: '[\n  {"event":"click","ts":1766000000},\n  {"event":"view","ts":1766000060}\n]' } },
  { label: 'CSV → NDJSON', v: { mode: 'csv-to-ndjson', flatten: 'on', input: 'order_id,customer,total,paid\n101,"Asha, A.",49.5,true\n102,Ravi,12,false' } },
];

export default function NdjsonConverterPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('ndjson-converter', { v: (patch) => setV((p) => ({ ...p, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => convertNdjson(v), [v]);
  return (
    <ToolPageShell slug="ndjson-converter" name="NDJSON ↔ JSON / CSV Converter"
      seoTitle="NDJSON to CSV / JSON Converter — Bad-Line Report Included"
      seoDescription="Convert NDJSON to CSV or a JSON array (and back, plus CSV to NDJSON) with nested flattening, type/null stats and a bad-line quarantine report with line numbers. Client-side."
      keywords="ndjson to csv converter, json lines converter, ndjson to json array, csv to ndjson"
      icon={ArrowLeftRight}
      intro="Convert between NDJSON, JSON arrays and CSV — with the part generic converters skip: bad lines are quarantined with line numbers instead of silently dropped, nested objects flatten to dot-path columns, and every column reports its types and null rate."
      guide={[
        { h: 'The bad-line report is the feature', p: [
          'Ingestion debugging rarely fails on the happy path; it fails on line 48,213 where a producer emitted a truncated record or a string with an unescaped quote. A converter that stops at the first error — or worse, skips it quietly — leaves you diffing row counts at midnight. Here every unparseable line is listed with its number and error while the valid records convert, which is exactly the dead-letter pattern you want in the real pipeline: quarantine, inspect, replay or discard deliberately.',
          'The column stats table earns its keep the same way. A column present in 60% of records with mixed types is schema drift inside one file; seeing that before the COPY INTO fails saves a load cycle.',
        ] },
        { h: 'Flattening rules, stated plainly', p: [
          'Objects flatten to dot-paths; arrays stay as JSON text in one CSV cell; the header is the union of keys in first-seen order. That is a presentation choice for spreadsheets and quick loads, not a modelling decision — if arrays need exploding or nested structs need their own table, do that in SQL where it is testable. CSV back to NDJSON coerces integers, decimals, booleans and empty-as-null, nothing cleverer.',
        ], list: [
          'NDJSON streams and appends; JSON arrays parse whole or not at all.',
          'Bad lines: quarantined with line numbers, never silently dropped.',
          'Browser-sized tool: use jq/DuckDB for multi-megabyte production files.',
          'Nothing is uploaded — records stay in your browser.',
        ] },
      ]} faq={FAQ}>
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Input</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Direction" value={v.mode} onChange={set('mode')}>
                <option value="ndjson-to-csv">NDJSON → CSV</option>
                <option value="ndjson-to-json">NDJSON → JSON array</option>
                <option value="json-to-ndjson">JSON array → NDJSON</option>
                <option value="json-to-csv">JSON array → CSV</option>
                <option value="csv-to-ndjson">CSV → NDJSON</option>
              </SelectField>
              <SelectField label="Flatten nested (CSV)" value={v.flatten} onChange={set('flatten')}>
                <option value="on">Flatten to dot-paths</option><option value="off">Top level only</option>
              </SelectField>
            </div>
            <textarea rows={14} className={`${inputCls} font-mono`} value={v.input} onChange={set('input')} spellCheck={false} />
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Output</h2>
            <ErrorBox errors={r.errors} />
            {r.warnings?.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
              {r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
            {!r.errors?.length && <>
              <p className="text-sm text-ink-muted">{r.count} record(s){r.columns?.length ? ` · ${r.columns.length} column(s)` : ''}
                {r.bad?.length ? ` · ${r.bad.length} bad line(s) quarantined` : ''}</p>
              {r.bad?.length > 0 && <div className="rounded-xl border border-rust-300 bg-rust-50 p-4 text-sm text-rust-700">
                <strong>Quarantined lines</strong>
                <ul className="mt-1 space-y-1 font-mono text-xs">
                  {r.bad.map((b) => <li key={b.line}>Line {b.line}: {b.error} — {b.preview}</li>)}
                </ul></div>}
              <CodeBlock code={r.output} filename={r.filename} />
              <h3 className="font-serif text-base font-semibold text-ink">Column types & nulls</h3>
              <ul className="space-y-1 font-mono text-xs text-ink-muted">
                {r.stats.map((s) => <li key={s.col}>{s.col} · {s.types} · present {s.presentPct}% · null {s.nullPct}%</li>)}
              </ul>
            </>}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/how-to/how-to-flatten-json-in-snowflake', label: 'Flatten JSON in Snowflake', why: 'explode nested payloads in SQL instead' },
          { href: '/tools/json-parquet-avro-converter', label: 'JSON / Parquet / Avro Converter', why: 'columnar formats for the lake' },
          { href: '/tools/csv-json-data-profiler', label: 'CSV/JSON Data Profiler', why: 'profile the converted file before loading' },
          { href: '/tools/csv-to-sql', label: 'CSV to SQL', why: 'DDL + inserts from the CSV output' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
