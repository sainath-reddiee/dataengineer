// src/pages/JsonFlattenerPage.jsx
// H1 (Batch T1): nested JSON -> flat preview + Snowflake FLATTEN /
// BigQuery UNNEST SQL. Array explosion is quantified from the sample
// (rows in -> rows out, worst record) before the user ships the SQL.
import useToolExample from '@/hooks/useToolExample';
import React, { useEffect, useMemo, useState } from 'react';
import { Braces } from 'lucide-react';
import ToolShell, {
  CopyButton, DownloadButton, ErrorBox, WarningList,
  inputCls, panelCls, sectionCls, btnCls,
} from './toolPageShared';
import {
  parseJsonRecords, analyzeJson, flattenRecords,
  snowflakeFlattenSql, bigqueryUnnestSql, rowsToCsv, MAX_JSON_CHARS, MAX_FLAT_ROWS,
} from '../lib/jsonFlatten';

const PRESETS = {
  'Orders with items': JSON.stringify([
    { order_id: 1001, customer: { name: 'alice', tier: 'pro' }, items: [{ sku: 'A-1', qty: 2, price: 19.99 }, { sku: 'B-2', qty: 1, price: 5.5 }], ordered_at: '2026-12-01T10:00:00Z' },
    { order_id: 1002, customer: { name: 'bob', tier: 'free' }, items: [{ sku: 'A-1', qty: 1, price: 19.99 }], ordered_at: '2026-12-02T11:30:00Z' },
    { order_id: 1003, customer: { name: 'carol', tier: 'pro' }, items: [], ordered_at: '2026-12-03T09:15:00Z' },
  ], null, 2),
  'API event (NDJSON)': [
    '{"event":"click","user":{"id":7,"plan":"pro"},"tags":["beta","mobile"],"ts":"2026-12-01T10:00:00Z"}',
    '{"event":"purchase","user":{"id":7,"plan":"pro"},"tags":[],"amount":49.0,"ts":"2026-12-01T10:05:00Z"}',
  ].join('\n'),
  'Sibling arrays (explosion demo)': JSON.stringify([
    { id: 1, colours: ['red', 'green', 'blue'], sizes: ['S', 'M'] },
  ], null, 2),
};

const FAQ = [
  { q: 'What does flattening do to nested objects?', a: 'Objects become dotted columns: customer.name becomes customer_name. That part is safe — one row in, one row out. Arrays are the dangerous part, which is why you choose per array whether to explode it into rows or keep it as JSON text in a single column.' },
  { q: 'What is array explosion and why the warning?', a: 'Exploding an array multiplies rows: an order with 3 items becomes 3 rows. Exploding two sibling arrays multiplies them together — 3 colours × 2 sizes = 6 rows for one record, usually not what anyone meant. The tool measures this on your actual sample (rows in → rows out, worst single record) so you see the multiplier before the warehouse bill does.' },
  { q: 'What happens to records with empty arrays?', a: 'They are kept, with the exploded columns null — the equivalent of Snowflake FLATTEN with OUTER => TRUE or BigQuery LEFT JOIN UNNEST. The generated SQL uses those forms and says so in comments; remove OUTER / use CROSS JOIN UNNEST if you actually want those parents dropped.' },
  { q: 'Snowflake FLATTEN vs BigQuery UNNEST — what differs?', a: 'Snowflake reads from a VARIANT column with colon paths (payload:customer:name) and LATERAL FLATTEN per array. BigQuery UNNEST assumes typed ARRAY<STRUCT<...>> columns; if your BigQuery table holds a JSON column instead, you need JSON_QUERY_ARRAY + UNNEST, which the generated SQL notes. Casts in both are inferred from the sample — tighten NUMBER precision before production.' },
  { q: 'How big a sample can I paste?', a: `Up to ${MAX_JSON_CHARS.toLocaleString()} characters (~500 KB) and ${MAX_FLAT_ROWS.toLocaleString()} flattened preview rows. That is deliberate: a representative sample proves the shape; the warehouse does the full-volume work. Single object, array of objects, and newline-delimited JSON are all accepted.` },
  { q: 'Is my JSON uploaded?', a: 'No. Parsing, flattening and SQL generation run entirely in your browser.' },
];

const RELATED = [
  { to: '/tools/json-to-sql-ddl', label: 'JSON → SQL DDL Generator', blurb: 'Infer the target CREATE TABLE from the same sample before you flatten into it.' },
  { to: '/tools/json-parquet-avro-converter', label: 'JSON / Parquet / Avro Converter', blurb: 'Convert the flattened result between file formats for the lake.' },
  { to: '/cheatsheets/snowflake-sql', label: 'Snowflake SQL Reference', blurb: 'VARIANT, FLATTEN and semi-structured access patterns in depth.' },
  { to: '/tools/ddl-dialect-converter', label: 'DDL Dialect Converter', blurb: 'Move the flattened table design between warehouses with loss warnings.' },
];

export default function JsonFlattenerPage() {
  const [input, setInput] = useState(PRESETS['Orders with items']);
  const [explode, setExplode] = useState(['items']);
  const [tab, setTab] = useState('snowflake');
  useToolExample('json-flattener', { input: setInput, explode: setExplode, tab: setTab });
  const { records, error } = useMemo(() => parseJsonRecords(input), [input]);
  const analysis = useMemo(() => (records.length ? analyzeJson(records) : []), [records]);
  const arrayPaths = analysis.filter((p) => p.isArray);
  // Keep the explode selection valid when the input changes shape.
  useEffect(() => {
    setExplode((prev) => {
      const valid = prev.filter((k) => arrayPaths.some((p) => p.key === k));
      return valid.length || !arrayPaths.length ? valid : [arrayPaths[0].key];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);
  const flat = useMemo(() => flattenRecords(records, explode), [records, explode]);
  const sql = tab === 'snowflake'
    ? snowflakeFlattenSql(analysis, explode)
    : bigqueryUnnestSql(analysis, explode);
  const warnings = [];
  if (flat.stats.multiplier > 1) {
    warnings.push(`Array explosion on this sample: ${flat.stats.inputRows} row(s) in → ${flat.stats.outputRows} row(s) out (${flat.stats.multiplier.toFixed(1)}×). Worst single record (#${flat.stats.worstRecord.index + 1}) produced ${flat.stats.worstRecord.rows} rows. At production volume, budget compute and downstream joins for that multiplier.`);
  }
  if (explode.length > 1) {
    warnings.push('You are exploding more than one array. Sibling arrays multiply each other (cross join semantics) unless one is nested inside the other — verify the row count is the grain you actually want.');
  }
  if (flat.truncated) warnings.push(`Preview truncated at ${MAX_FLAT_ROWS.toLocaleString()} rows — the sample explodes beyond the in-browser cap. The generated SQL has no such cap.`);
  if (flat.rows.some((r) => r.__empty_array)) {
    warnings.push('Some records have empty/missing arrays and were kept with null exploded columns (OUTER => TRUE / LEFT JOIN UNNEST semantics). See __empty_array in the preview.');
  }

  const toggle = (key) => setExplode((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  return (
    <ToolShell
      slug="json-flattener"
      title="JSON Flattener + Warehouse FLATTEN SQL"
      metaTitle="JSON Flattener — Flat Preview + Snowflake FLATTEN / BigQuery UNNEST SQL"
      description="Flatten nested JSON into rows, see the array-explosion multiplier on your sample, and get Snowflake LATERAL FLATTEN and BigQuery UNNEST SQL. Free, client-side, NDJSON supported."
      keywords="flatten nested json sql, snowflake flatten example, bigquery unnest json, json flattener online, lateral flatten outer"
      icon={Braces}
      badge="Client-side only · Explosion multiplier measured on your sample"
      intro={(
        <>
          <p>Paste nested JSON — an API response, a Kafka payload, a VARIANT sample — choose which arrays to explode, and get a flat table preview plus the warehouse SQL that does the same thing at scale: Snowflake <code>LATERAL FLATTEN</code> or BigQuery <code>UNNEST</code>.</p>
          <p>The part other flatteners hide: exploding arrays multiplies rows, and two sibling arrays multiply <em>each other</em>. This tool measures the multiplier on your sample and warns before you ship a cross join you did not intend.</p>
        </>
      )}
      faq={FAQ}
      related={RELATED}
    >
      <div className="flex flex-wrap gap-2">
        {Object.entries(PRESETS).map(([name, value]) => (
          <button key={name} type="button" className={btnCls} onClick={() => setInput(value)}>{name}</button>
        ))}
        <button type="button" className={btnCls} onClick={() => setInput('')}>Clear</button>
      </div>

      <div className={panelCls}>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">Nested JSON</h2>
          <span className="text-xs text-muted-foreground">{records.length} record(s) · cap {MAX_JSON_CHARS.toLocaleString()} chars</span>
        </div>
        <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={12}
          className={inputCls} spellCheck={false} placeholder='[{"order_id":1,"items":[{"sku":"A"}]}]' />
      </div>

      <ErrorBox errors={error ? [error] : []} />

      {arrayPaths.length ? (
        <div className={panelCls}>
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-2">Arrays — explode into rows?</h2>
          <div className="flex flex-wrap gap-4">
            {arrayPaths.map((p) => (
              <label key={p.key} className="inline-flex items-center gap-2 text-sm text-foreground">
                <input type="checkbox" checked={explode.includes(p.key)} onChange={() => toggle(p.key)} />
                <code>{p.key}</code>
                <span className="text-muted-foreground text-xs">max {p.maxLen} · avg {p.avgLen.toFixed(1)} per record</span>
              </label>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-2">Unchecked arrays stay as JSON text in one column.</p>
        </div>
      ) : null}

      <WarningList warnings={warnings} title="Row-count warnings" />

      {records.length ? (
        <>
          <div className={panelCls}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
                Flat preview — {flat.stats.inputRows} in → {flat.stats.outputRows} out
              </h2>
              <DownloadButton filename="flattened.csv" text={rowsToCsv(flat.columns, flat.rows)} label="Download CSV" type="text/csv" />
            </div>
            <div className="overflow-auto max-h-96 rounded-lg border border-border">
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="text-left bg-accent/60 text-foreground">
                    {flat.columns.map((c) => <th key={c} className="px-3 py-2 border-b border-border">{c}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {flat.rows.slice(0, 100).map((r, i) => (
                    <tr key={i} className="text-foreground">
                      {flat.columns.map((c) => (
                        <td key={c} className="px-3 py-1.5 border-b border-border">
                          {r[c] === null || r[c] === undefined ? <span className="text-muted-foreground">NULL</span> : String(r[c])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {flat.rows.length > 100 ? <p className="text-xs text-muted-foreground mt-2">Showing first 100 of {flat.rows.length} rows; CSV download has all of them.</p> : null}
          </div>

          <div className={panelCls}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex gap-2">
                {[['snowflake', 'Snowflake FLATTEN'], ['bigquery', 'BigQuery UNNEST']].map(([id, label]) => (
                  <button key={id} type="button" onClick={() => setTab(id)}
                    className={`${btnCls} ${tab === id ? 'border-primary text-primary font-semibold' : ''}`}>{label}</button>
                ))}
              </div>
              <div className="flex gap-2">
                <CopyButton text={sql} />
                <DownloadButton filename={`flatten-${tab}.sql`} text={sql} />
              </div>
            </div>
            <pre className="w-full max-h-96 bg-background border border-border rounded-lg text-foreground px-4 py-3 font-mono text-sm overflow-auto whitespace-pre">{sql}</pre>
          </div>

          <div className={sectionCls}>
            <h2 className="font-serif text-2xl font-semibold text-foreground mb-3">Flattening decisions that matter in production</h2>
            <div className="text-sm text-muted-foreground space-y-3 leading-relaxed">
              <p><strong className="text-foreground">Name the grain after flattening.</strong> “One row per order” becomes “one row per order line” the moment items explode. Every downstream join, aggregate and dbt test must be written against the new grain, or revenue doubles in exactly the way finance notices first.</p>
              <p><strong className="text-foreground">Empty arrays are a business rule.</strong> Keeping the parent (OUTER / LEFT JOIN) vs dropping it changes counts for cancelled orders, empty carts and missing tags. Pick deliberately and test it — the sample above includes an empty array precisely so you can see the difference.</p>
              <p><strong className="text-foreground">Flatten once, at ingest.</strong> Repeated FLATTEN/UNNEST in every query re-pays the explosion cost and re-decides the grain each time. Land a flattened, typed table (the DDL generator linked below infers it) and keep the raw VARIANT/JSON alongside for replay.</p>
            </div>
          </div>
        </>
      ) : null}
    </ToolShell>
  );
}
