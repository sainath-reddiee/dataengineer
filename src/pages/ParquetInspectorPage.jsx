// src/pages/ParquetInspectorPage.jsx
// H2 (Batch T1): drop a .parquet file -> schema, row groups, codecs,
// encodings, sizes and min/max/null statistics, parsed from the file
// footer in the browser. Honest limits, stated in the UI: footer
// metadata only — no row decoding, no data-page reading, no encrypted
// footers. The file is never uploaded.
import React, { useCallback, useState } from 'react';
import { FileSearch } from 'lucide-react';
import ToolShell, {
  CopyButton, DownloadButton, ErrorBox, WarningList,
  panelCls, sectionCls, btnCls,
} from './toolPageShared';
import { inspectParquet, buildSampleParquet, MAX_PARQUET_BYTES } from '../lib/parquetFooter';
import useToolExample from '@/hooks/useToolExample';

const MAX_MB = MAX_PARQUET_BYTES / 1048576;
const fmtBytes = (n) => (n == null ? '—'
  : n < 1024 ? `${n} B`
    : n < 1048576 ? `${(n / 1024).toFixed(1)} KB`
      : `${(n / 1048576).toFixed(2)} MB`);
const fmtNum = (n) => (n == null ? '—' : Number(n).toLocaleString());

const FAQ = [
  { q: 'Is my Parquet file uploaded?', a: `No. The file is read with the browser File API and parsed locally; nothing is sent to a server. That is the point of the tool — production Parquet often contains data you cannot paste into a website. Files up to ${MAX_MB} MB are accepted; above that, inspect a smaller file or a single row-group sample.` },
  { q: 'What exactly does it parse?', a: 'The Parquet footer: the Thrift-compact FileMetaData block at the end of the file. From it you get the schema tree (physical + logical types, repetition), row groups, per-column codec, encodings, compressed/uncompressed sizes, and min/max/null/distinct statistics where the writer recorded them.' },
  { q: 'Can it show me the rows?', a: 'No — and it says so rather than pretending. Decoding data pages needs every encoding (PLAIN, dictionary, DELTA_*, BYTE_STREAM_SPLIT) plus SNAPPY/GZIP/ZSTD/LZ4 decompression; that is a query engine (DuckDB, Spark, pyarrow), not a footer parser. Use this tool to answer "what is in this file and will pruning work?", then open rows in your engine.' },
  { q: 'Why do some columns have no min/max?', a: 'The writer did not record statistics for that column chunk, or recorded only legacy min/max fields. Without statistics, engines cannot skip row groups on predicates over that column — a common silent cause of full scans. Check the writer settings (for example Spark parquet.enable.summary-metadata and per-column statistics options).' },
  { q: 'What do the min/max values mean for pruning?', a: 'An engine compares your filter against each row group\'s min/max and skips groups that cannot match. Tight, sorted ranges (dates, ids) prune well; high-cardinality strings with wide ranges barely prune at all. If every row group spans the full date range, the file was not sorted/clustered on write — no reader can fix that.' },
  { q: 'The file is rejected — why?', a: `Causes the tool distinguishes: over the ${MAX_MB} MB cap, missing PAR1 magic (not Parquet, or a truncated download), a footer length that does not fit the file (truncation or an encrypted footer — encrypted footers cannot be inspected without keys), or corrupt Thrift metadata. The error message says which.` },
];

const RELATED = [
  { to: '/tools/parquet-storage-estimator', label: 'Parquet Storage Size Estimator', blurb: 'Estimate lake storage from rows/columns before you write the files.' },
  { to: '/tools/json-parquet-avro-converter', label: 'JSON / Parquet / Avro Converter', blurb: 'Convert between formats once you know what the file contains.' },
  { to: '/glossary/parquet', label: 'Glossary: Parquet', blurb: 'Columnar storage, row groups and predicate pushdown explained.' },
  { to: '/tools/s3-storage-cost-calculator', label: 'S3 Storage Cost Calculator', blurb: 'Price the lake these files live in.' },
];

function SchemaTree({ node, depth = 0 }) {
  if (!node) return null;
  return (
    <div className={depth ? 'ml-5 border-l border-border pl-3' : ''}>
      <div className="font-mono text-sm text-foreground py-0.5">
        <span className="font-semibold">{node.name}</span>
        {node.physicalType ? <span className="text-muted-foreground"> : {node.physicalType}</span> : null}
        {node.logicalType ? <span className="text-primary"> ({node.logicalType})</span> : null}
        {node.repetition ? <span className="text-muted-foreground"> {node.repetition}</span> : null}
        {node.typeLength ? <span className="text-muted-foreground"> [{node.typeLength}]</span> : null}
      </div>
      {node.children.map((c, i) => <SchemaTree key={c.name + i} node={c} depth={depth + 1} />)}
    </div>
  );
}

export default function ParquetInspectorPage() {
  const [result, setResult] = useState(null);
  const [fileName, setFileName] = useState('');
  const [dragging, setDragging] = useState(false);

  const inspect = useCallback(async (file) => {
    setFileName(file.name);
    if (file.size > MAX_PARQUET_BYTES) {
      setResult({ ok: false, error: `File is ${(file.size / 1048576).toFixed(1)} MB; the in-browser cap is ${MAX_MB} MB. Inspect a smaller file or one row-group sample.` });
      return;
    }
    const buffer = await file.arrayBuffer();
    setResult(inspectParquet(buffer));
  }, []);

  const loadSample = useCallback(() => {
    setFileName('sample-orders.parquet (synthetic, footer-only)');
    setResult(inspectParquet(buildSampleParquet()));
  }, []);

  const summary = result?.ok ? [
    `File: ${fileName} (${fmtBytes(result.fileBytes)}, footer ${fmtBytes(result.footerBytes)})`,
    `Rows: ${fmtNum(result.numRows)} · Row groups: ${result.rowGroups.length} · Codecs: ${result.codecs.join(', ')}`,
    `Created by: ${result.createdBy || 'unknown'}`,
    `Columns: ${result.leaves.map((l) => `${l.path} ${l.physicalType}${l.logicalType ? ` (${l.logicalType})` : ''}`).join('; ')}`,
  ].join('\n') : '';

  useToolExample('parquet-file-inspector', { sample: () => loadSample() });
  return (
    <ToolShell
      slug="parquet-file-inspector"
      title="Parquet File Inspector"
      metaTitle="Parquet File Inspector — View Schema, Row Groups & Statistics Online, No Upload"
      description="Drop a .parquet file to inspect schema, row groups, codecs, encodings and min/max statistics from its footer — entirely in your browser, no upload. 64 MB cap, honest limits stated."
      keywords="view parquet file online, parquet inspector, parquet metadata viewer, parquet schema reader, parquet statistics min max"
      icon={FileSearch}
      badge={`No upload · Footer parsed in your browser · ${MAX_MB} MB cap`}
      intro={(
        <>
          <p>Drop a <code>.parquet</code> file and see what is actually in it: schema tree, row groups, codecs, encodings, compressed vs uncompressed sizes, and the min/max/null statistics that decide whether predicate pushdown will prune anything.</p>
          <p><strong className="text-foreground">Honest limits:</strong> this parses the file <em>footer</em> (Thrift metadata) only. It does not decode data pages, so it cannot show rows, and it cannot read encrypted footers. In exchange, your file never leaves your machine — which is usually why you are inspecting it here instead of uploading it somewhere.</p>
        </>
      )}
      faq={FAQ}
      related={RELATED}
    >
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) inspect(f); }}
        className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${dragging ? 'border-primary bg-accent/60' : 'border-border bg-card'}`}
      >
        <p className="text-foreground font-medium mb-1">Drop a .parquet file here</p>
        <p className="text-sm text-muted-foreground mb-4">Parsed locally from the footer · max {MAX_MB} MB · never uploaded</p>
        <div className="flex flex-wrap justify-center gap-2">
          <label className={`${btnCls} cursor-pointer`}>
            Choose file
            <input type="file" accept=".parquet,.pq" className="hidden"
              onChange={(e) => { const f = e.target.files[0]; if (f) inspect(f); }} />
          </label>
          <button type="button" className={btnCls} onClick={loadSample}>
            Load synthetic sample
          </button>
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          The sample is a synthetic footer-only file generated in your browser (placeholder data pages) so you can see the output shape without a file handy.
        </p>
        {fileName ? <p className="text-sm text-foreground mt-3 font-mono">{fileName}</p> : null}
      </div>

      {result && !result.ok ? <ErrorBox errors={[result.error]} /> : null}

      {result?.ok ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              ['Rows', fmtNum(result.numRows)],
              ['Row groups', String(result.rowGroups.length)],
              ['Leaf columns', String(result.leaves.length)],
              ['Codecs', result.codecs.join(', ') || '—'],
              ['File size', fmtBytes(result.fileBytes)],
              ['Footer size', fmtBytes(result.footerBytes)],
              ['Column data (compressed)', fmtBytes(result.totalCompressed)],
              ['Column data (uncompressed)', fmtBytes(result.totalUncompressed)],
            ].map(([label, value]) => (
              <div key={label} className={panelCls}>
                <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
                <div className="text-lg font-semibold text-foreground mt-1 break-words">{value}</div>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground -mt-4">
            Created by: <span className="font-mono text-foreground">{result.createdBy || 'unknown'}</span>
            {' · '}Format version field: {result.version ?? '—'}
          </p>

          <WarningList warnings={result.warnings} title="What to check in this file" />

          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-foreground mb-3">Schema</h2>
            <SchemaTree node={result.schema} />
          </div>

          {result.rowGroups.map((rg) => (
            <div key={rg.index} className={panelCls}>
              <h2 className="font-serif text-xl font-semibold text-foreground mb-1">
                Row group {rg.index} — {fmtNum(rg.numRows)} rows
              </h2>
              <p className="text-xs text-muted-foreground mb-3">
                total_byte_size {fmtBytes(rg.totalByteSize)}
                {rg.totalCompressedSize != null ? ` · total_compressed_size ${fmtBytes(rg.totalCompressedSize)}` : ''}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-muted-foreground border-b border-border">
                      <th className="py-2 pr-3">Column</th><th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Codec</th><th className="py-2 pr-3">Encodings</th>
                      <th className="py-2 pr-3">Values</th><th className="py-2 pr-3">Compressed</th>
                      <th className="py-2 pr-3">Ratio</th><th className="py-2 pr-3">Min</th>
                      <th className="py-2 pr-3">Max</th><th className="py-2">Nulls</th>
                    </tr>
                  </thead>
                  <tbody className="[&_td]:py-1.5 [&_td]:pr-3 [&_td]:border-b [&_td]:border-border text-foreground font-mono">
                    {rg.columns.map((c) => (
                      <tr key={c.path}>
                        <td>{c.path}</td>
                        <td>{c.physicalType}</td>
                        <td>{c.codec}</td>
                        <td>{c.encodings.join(', ')}</td>
                        <td>{fmtNum(c.numValues)}</td>
                        <td>{fmtBytes(c.compressedBytes)}</td>
                        <td>{c.compressionRatio ? `${c.compressionRatio.toFixed(2)}×` : '—'}</td>
                        <td>{c.statistics?.min == null ? '—' : String(c.statistics.min)}</td>
                        <td>{c.statistics?.max == null ? '—' : String(c.statistics.max)}</td>
                        <td>{c.statistics?.nullCount == null ? '—' : fmtNum(c.statistics.nullCount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          {result.keyValues.length ? (
            <div className={panelCls}>
              <h2 className="font-serif text-xl font-semibold text-foreground mb-3">Key-value metadata</h2>
              <dl className="text-sm space-y-2">
                {result.keyValues.map((kv, i) => (
                  <div key={i} className="grid md:grid-cols-[220px_1fr] gap-2">
                    <dt className="font-mono text-foreground break-all">{kv.key}</dt>
                    <dd className="font-mono text-muted-foreground break-all max-h-32 overflow-auto">{kv.value ?? '(no value)'}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}

          <div className="flex gap-2">
            <CopyButton text={summary} label="Copy summary" />
            <DownloadButton filename="parquet-inspection.json"
              text={JSON.stringify(result, (k, v) => (typeof v === 'bigint' ? v.toString() : v), 2)}
              label="Download JSON" type="application/json" />
          </div>
        </>
      ) : null}

      <div className={sectionCls}>
        <h2 className="font-serif text-2xl font-semibold text-foreground mb-3">How to read this like a data engineer</h2>
        <div className="text-sm text-muted-foreground space-y-3 leading-relaxed">
          <p><strong className="text-foreground">Row-group size is a tuning knob, not trivia.</strong> Groups that are too small mean metadata overhead and poor compression; too large and pruning granularity coarsens while memory pressure grows. The usual landing zone is roughly 128–512 MB uncompressed per group for warehouse-scale files.</p>
          <p><strong className="text-foreground">Min/max ranges tell you if sorting worked.</strong> If a date column&apos;s range in every row group covers the whole dataset, filters on that date scan everything. Sorting or clustering on write is the fix; no reader setting compensates.</p>
          <p><strong className="text-foreground">Codec and encoding are compatibility facts.</strong> ZSTD and SNAPPY are safe defaults; LZO needs a separate library in many readers, and INT96 timestamps or legacy statistics mark files written by old engines that deserve a rewrite before they become the thing that breaks a migration.</p>
        </div>
      </div>
    </ToolShell>
  );
}
