// src/pages/ParquetStorageEstimatorPage.jsx
// Estimates Parquet, CSV and NDJSON size from a schema sketch. Heuristic, shows ranges.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileCode2, Plus, Trash2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import useToolExample from '@/hooks/useToolExample';

// Per value, in bytes. csv/json are average text widths including the delimiter.
// plain is the Parquet PLAIN-encoded width before dictionary/RLE and codec.
const TYPES = {
  int32: { label: 'INT32', csv: 8, json: 8, plain: 4 },
  int64: { label: 'INT64', csv: 12, json: 12, plain: 8 },
  float64: { label: 'DOUBLE', csv: 13, json: 13, plain: 8 },
  decimal: { label: 'DECIMAL(18,x)', csv: 10, json: 10, plain: 8 },
  boolean: { label: 'BOOLEAN', csv: 5, json: 5, plain: 0.125 },
  date: { label: 'DATE', csv: 10, json: 12, plain: 4 },
  timestamp: { label: 'TIMESTAMP', csv: 19, json: 21, plain: 8 },
  string: { label: 'STRING', csv: 0, json: 2, plain: 4 },
};
const CARD = { low: 0.15, medium: 0.5, high: 1 };
const CODECS = [
  { id: 'none', label: 'Uncompressed', factor: 1 },
  { id: 'snappy', label: 'Snappy', factor: 0.7 },
  { id: 'gzip', label: 'Gzip', factor: 0.58 },
  { id: 'zstd', label: 'Zstd (level 3)', factor: 0.52 },
];
const KEY_LEN = 10; // average JSON key name width plus quotes and colon

const FAQ = [
  {
    q: 'How accurate is a Parquet size estimate?',
    a: 'Within roughly plus or minus 30 percent for typical analytics tables. Real size depends on value distribution, sort order, dictionary hit rate and the writer (Spark, DuckDB, pyarrow). Write a 100,000 row sample with your real writer settings, measure it, and scale linearly for a firm number. Use this tool to compare options and plan capacity before you have data.',
  },
  {
    q: 'Why is Parquet so much smaller than CSV?',
    a: 'Parquet stores each column contiguously in binary, so repeated values collapse through dictionary and run-length encoding, numbers use fixed widths instead of text digits, and a general-purpose codec compresses well on similar adjacent values. CSV repeats every string in full and spends one byte per digit.',
  },
  {
    q: 'What file size should I target for Parquet on S3?',
    a: 'Between 128 MB and 1 GB per file is the common guidance for Spark, Trino, Athena and Snowflake external tables. Smaller files increase S3 request costs, listing time and task overhead. If your average file is under 64 MB, compact them with OPTIMIZE (Delta), rewrite_data_files (Iceberg) or a coalesce step.',
  },
  {
    q: 'Snappy, Zstd or Gzip?',
    a: 'Snappy is the default in most engines and decompresses fastest. Zstd usually gives 20 to 30 percent smaller files than Snappy with similar read speed and is a good default for cold or large tables. Gzip compresses well but decodes slower and is rarely the best choice today.',
  },
  {
    q: 'Does sorting data change the size?',
    a: 'Yes, often substantially. Sorting by a low-cardinality or time column groups equal values together, which improves run-length and delta encoding and tightens min/max statistics for pruning. A sorted table can be 20 to 50 percent smaller than the same rows in random order. This estimator assumes typical, unsorted data; choose Low cardinality for columns you sort on.',
  },
];

const fmt = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1000)), units.length - 1);
  const v = bytes / 1000 ** i;
  return `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)} ${units[i]}`;
};
const num = (v, d = 0) => {
  const n = parseFloat(v);
  return Number.isFinite(n) && n >= 0 ? n : d;
};

let nextId = 10;
const DEFAULT_COLS = [
  { id: 1, type: 'int64', count: 2, avgLen: 12, card: 'high' },
  { id: 2, type: 'int32', count: 3, avgLen: 12, card: 'low' },
  { id: 3, type: 'string', count: 4, avgLen: 14, card: 'medium' },
  { id: 4, type: 'timestamp', count: 2, avgLen: 12, card: 'high' },
  { id: 5, type: 'float64', count: 3, avgLen: 12, card: 'high' },
  { id: 6, type: 'boolean', count: 1, avgLen: 12, card: 'low' },
];

export default function ParquetStorageEstimatorPage() {
  const [rows, setRows] = useState('500000000');
  const [cols, setCols] = useState(DEFAULT_COLS);
  const [codec, setCodec] = useState('snappy');
  const [nullPct, setNullPct] = useState('5');
  const [targetMb, setTargetMb] = useState('256');
  useToolExample('parquet-storage-estimator', { rows: setRows, codec: setCodec, nullPct: setNullPct, targetMb: setTargetMb });

  const update = (id, patch) => setCols((c) => c.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const r = useMemo(() => {
    const R = num(rows);
    const nullFrac = Math.min(num(nullPct) / 100, 0.95);
    let csvPer = 0;
    let jsonPer = 0;
    let encodedPer = 0;
    let colCount = 0;
    cols.forEach((c) => {
      const t = TYPES[c.type];
      const n = Math.floor(num(c.count));
      const len = num(c.avgLen);
      const isStr = c.type === 'string';
      const csv = isStr ? len + 1 : t.csv + 1;
      const json = (isStr ? len + t.json : t.json) + KEY_LEN + 2;
      const plain = isStr ? len + t.plain : t.plain;
      const factor = c.type === 'boolean' ? 1 : CARD[c.card];
      colCount += n;
      csvPer += csv * n;
      jsonPer += json * n;
      encodedPer += (plain * factor * (1 - nullFrac) + 0.125) * n;
    });
    const overhead = 1.015;
    const encodedTotal = encodedPer * R * overhead;
    const byCodec = CODECS.map((c) => {
      const typical = encodedTotal * c.factor;
      return { ...c, low: typical * 0.7, typical, high: typical * 1.3 };
    });
    const chosen = byCodec.find((c) => c.id === codec) || byCodec[1];
    const csvTotal = csvPer * R + 0; // CSV drops null values to empty text
    const csvAdj = csvTotal * (1 - nullFrac * 0.6);
    const jsonTotal = jsonPer * R * (1 - nullFrac * 0.3);
    const target = Math.max(num(targetMb, 256), 1) * 1e6;
    const files = Math.max(Math.ceil(chosen.typical / target), 1);
    return { R, colCount, csv: csvAdj, json: jsonTotal, byCodec, chosen, files, avgFile: chosen.typical / files };
  }, [rows, cols, codec, nullPct, targetMb]);

  const gbTypical = r.chosen.typical / 1073741824; // S3 bills in binary GB

  return (
    <ToolPageShell
      slug="parquet-storage-estimator"
      name="Parquet Storage Size Estimator"
      seoTitle="Parquet File Size Estimator 2026 - Parquet vs CSV vs JSON Storage Calculator"
      seoDescription="Free Parquet size estimator. Describe your columns and row count to estimate Parquet size under Snappy, Zstd or Gzip, compare with CSV and JSON, and get a file count and S3 cost estimate."
      keywords="parquet file size estimator, parquet vs csv size, parquet compression calculator, estimate parquet size, parquet storage calculator, snappy vs zstd parquet"
      icon={FileCode2}
      intro="Estimate how large a table will be as Parquet, CSV and newline-delimited JSON before you write it. Describe column types, cardinality and row count, pick a codec, and get a size range, a file count for your target file size, and a one-click S3 cost estimate."
      guide={[
        {
          h: 'How the estimate works',
          p: [
            'Each column is sized three ways. Text formats (CSV and NDJSON) use the average printed width of a value, plus a delimiter, or a key name and punctuation for JSON. Parquet starts from the PLAIN binary width of the type (4 bytes for INT32, 8 for INT64 and DOUBLE, length plus 4 for strings), then scales by a cardinality factor that stands in for dictionary and run-length encoding: 0.15 for low, 0.5 for medium, 1.0 for high cardinality.',
            'Nulls cost almost nothing in Parquet (a bit in the definition levels), so the null percentage reduces encoded bytes. A codec factor then models Snappy (0.70), Gzip (0.58) or Zstd (0.52) applied to the encoded pages, and 1.5 percent is added for page headers and the footer. The headline number is the typical value; the range is typical times 0.7 to 1.3.',
          ],
        },
        {
          h: 'From estimate to decision',
          p: ['Use the output to plan, then confirm with a sample.'],
          list: [
            'Write 100,000 representative rows with your real writer and settings, then scale the measured size by rows.',
            'Aim for 128 MB to 1 GB files. The file count above shows whether your target size is realistic for the data volume.',
            'Sort by your most common filter column to improve compression and row group pruning.',
            'Carry the size into the S3 Storage Cost Calculator to see the monthly bill by storage class.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 bg-slate-800/50 rounded-2xl border border-slate-700 p-5 space-y-4">
          <h2 className="text-lg font-semibold text-white">Schema</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <label className="block col-span-2">
              <span className="text-sm text-gray-300">Row count</span>
              <input type="number" min="0" value={rows} onChange={(e) => setRows(e.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-white px-3 py-2 text-sm font-mono" />
              <span className="text-xs text-gray-500">{num(rows).toLocaleString()} rows, {r.colCount} columns</span>
            </label>
            <label className="block">
              <span className="text-sm text-gray-300">Null values (%)</span>
              <input type="number" min="0" max="95" value={nullPct} onChange={(e) => setNullPct(e.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-white px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="text-sm text-gray-300">Codec</span>
              <select value={codec} onChange={(e) => setCodec(e.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-white px-3 py-2 text-sm">
                {CODECS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
          </div>

          <div className="space-y-2">
            <div className="hidden md:grid grid-cols-12 gap-2 text-xs text-gray-400 px-1">
              <span className="col-span-4">Type</span><span className="col-span-2">Columns</span><span className="col-span-2">Avg chars</span><span className="col-span-3">Cardinality</span>
            </div>
            {cols.map((c) => (
              <div key={c.id} className="grid grid-cols-12 gap-2 items-center">
                <select aria-label="Column type" value={c.type} onChange={(e) => update(c.id, { type: e.target.value })} className="col-span-6 md:col-span-4 bg-slate-900 border border-slate-700 rounded-lg text-white px-2 py-2 text-sm">
                  {Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
                </select>
                <input aria-label="Number of columns" type="number" min="1" value={c.count} onChange={(e) => update(c.id, { count: e.target.value })} className="col-span-3 md:col-span-2 bg-slate-900 border border-slate-700 rounded-lg text-white px-2 py-2 text-sm" />
                <input aria-label="Average string length" type="number" min="1" disabled={c.type !== 'string'} value={c.type === 'string' ? c.avgLen : ''} placeholder={c.type === 'string' ? '' : 'n/a'} onChange={(e) => update(c.id, { avgLen: e.target.value })} className="col-span-3 md:col-span-2 bg-slate-900 border border-slate-700 rounded-lg text-white px-2 py-2 text-sm disabled:opacity-40" />
                <select aria-label="Cardinality" value={c.card} onChange={(e) => update(c.id, { card: e.target.value })} className="col-span-9 md:col-span-3 bg-slate-900 border border-slate-700 rounded-lg text-white px-2 py-2 text-sm">
                  <option value="low">Low (flags, status, enums)</option>
                  <option value="medium">Medium (country, product)</option>
                  <option value="high">High (ids, amounts, free text)</option>
                </select>
                <button type="button" aria-label="Remove column group" onClick={() => setCols((x) => x.filter((y) => y.id !== c.id))} className="col-span-3 md:col-span-1 inline-flex justify-center text-gray-400 hover:text-red-400">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <button type="button" onClick={() => setCols((x) => [...x, { id: nextId++, type: 'string', count: 1, avgLen: 12, card: 'medium' }])} className="inline-flex items-center gap-1 text-sm text-cyan-300 hover:text-cyan-200">
              <Plus className="w-4 h-4" /> Add column group
            </button>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-5">
            <h2 className="text-lg font-semibold text-white mb-3">Estimated size</h2>
            <div className="rounded-xl bg-slate-900/70 border border-cyan-700/50 p-4">
              <div className="text-xs text-gray-400 uppercase tracking-wider">Parquet, {r.chosen.label}</div>
              <div className="text-3xl font-bold text-cyan-300">{fmt(r.chosen.typical)}</div>
              <div className="text-xs text-gray-500 mt-1">Likely range {fmt(r.chosen.low)} to {fmt(r.chosen.high)}</div>
            </div>
            <dl className="mt-3 text-sm text-gray-300 space-y-2">
              <div className="flex justify-between"><dt>CSV (uncompressed)</dt><dd className="font-mono text-cyan-200">{fmt(r.csv)}</dd></div>
              <div className="flex justify-between"><dt>NDJSON (uncompressed)</dt><dd className="font-mono text-cyan-200">{fmt(r.json)}</dd></div>
              <div className="flex justify-between"><dt>Parquet vs CSV</dt><dd className="font-mono text-cyan-200">{r.chosen.typical > 0 ? `${(r.csv / r.chosen.typical).toFixed(1)}x smaller` : 'n/a'}</dd></div>
            </dl>
          </div>

          <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-5">
            <h2 className="text-lg font-semibold text-white mb-3">Files on object storage</h2>
            <label className="block mb-3">
              <span className="text-sm text-gray-300">Target file size (MB)</span>
              <input type="number" min="1" value={targetMb} onChange={(e) => setTargetMb(e.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-white px-3 py-2 text-sm" />
            </label>
            <div className="text-sm text-gray-300 flex justify-between"><span>Files</span><span className="font-mono text-cyan-200">{r.files.toLocaleString()}</span></div>
            <div className="text-sm text-gray-300 flex justify-between"><span>Average file</span><span className="font-mono text-cyan-200">{fmt(r.avgFile)}</span></div>
            {r.avgFile < 64e6 && <p className="mt-2 text-xs text-amber-300">Files under 64 MB add request and planning overhead. Raise the target or write fewer, larger files.</p>}
            <Link
              to={`/tools/s3-storage-cost-calculator?gb=${Math.max(gbTypical, 0).toFixed(2)}`}
              className="mt-4 block text-center px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium"
            >
              Estimate S3 cost for {fmt(r.chosen.typical)} &rarr;
            </Link>
          </div>
        </div>
      </div>

      <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-5">
        <h2 className="text-lg font-semibold text-white mb-3">Codec comparison</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-gray-300">
            <thead>
              <tr className="text-gray-400 border-b border-slate-700">
                <th className="py-2 pr-4">Codec</th><th className="py-2 pr-4">Low</th><th className="py-2 pr-4">Typical</th><th className="py-2">High</th>
              </tr>
            </thead>
            <tbody className="font-mono text-xs">
              {r.byCodec.map((c) => (
                <tr key={c.id} className="border-b border-slate-800">
                  <td className="py-2 pr-4 font-sans text-sm">{c.label}</td>
                  <td className="py-2 pr-4">{fmt(c.low)}</td>
                  <td className="py-2 pr-4 text-cyan-200">{fmt(c.typical)}</td>
                  <td className="py-2">{fmt(c.high)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          Sizes use decimal units (1 GB = 10^9 bytes). These are planning estimates; measure a real sample before committing to capacity or budget.
        </p>
      </div>
    </ToolPageShell>
  );
}
