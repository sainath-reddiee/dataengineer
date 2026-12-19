// F4: CSV/JSON data profiler — in-browser only, row cap stated up front.
import { useMemo, useState } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { FileSearch } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { parseTabular, MAX_ROWS } from '@/lib/tools/csvParse';
import { profileTable, profileCsvExport, SUGGESTED_SQL_TYPE, PROFILER_EXAMPLE } from '@/lib/tools/dataProfiler';
import { ErrorBox, WarningList, RelatedLinks, Stat, CopyButton, DownloadButton, cardClass, inputClass, labelClass } from './dqSchemaShared';

const FAQ = [
  { q: 'Is my file uploaded anywhere?', a: 'No. The file is read with the browser File API and profiled in page memory — there is no upload endpoint to send it to. That is the point of this tool: you can profile a production extract, a customer list or a finance file without it leaving your laptop. Close the tab and the data is gone.' },
  { q: 'What are the limits?', a: `Up to ${MAX_ROWS.toLocaleString()} data rows and 10 MB of text are profiled. Past the row cap the profile covers the first ${MAX_ROWS.toLocaleString()} rows and says so in a warning — verdicts then describe that prefix, so treat a "PK candidate" on a truncated file as unproven. For a bigger file, profile a representative sample (head plus a random slice beats head alone, which is usually sorted).` },
  { q: 'How is the type guessed?', a: 'Each non-null value is classified (integer, decimal, boolean, date, timestamp, UUID, string) and the dominant type wins if it covers at least 90% of values; otherwise the column is reported as "string (mixed)" with a verdict. Integers inside a decimal column count as decimal. Values with leading zeros like 01234 stay strings on purpose — they are usually zip codes or SKUs that a numeric cast would corrupt.' },
  { q: 'What counts as null?', a: 'Empty cells plus the tokens NULL, \\N, NA, N/A, none, nil and a lone dash, case-insensitively. If your feed uses a different sentinel (for example -999 or "UNKNOWN"), the null rate here will understate it — check the top values for a suspiciously frequent sentinel before trusting the percentage.' },
  { q: 'What does "PK candidate" actually prove?', a: 'Only that the column is unique and never null in the rows profiled. It does not prove the source guarantees uniqueness — a daily extract of a table with a composite grain often looks unique by accident. Confirm against the source system or a full-history duplicate check (the Dedupe Key Analyser generates that SQL) before building joins on it.' },
  { q: 'CSV or JSON — what formats are accepted?', a: 'CSV with comma, semicolon, tab or pipe delimiters (auto-detected), quoted fields and CRLF endings; a JSON array of objects; or NDJSON with one object per line. Nested JSON objects stay as JSON text and are flagged, because silently flattening them would hide the modelling decision you still have to make.' },
];

export default function CsvJsonDataProfilerPage() {
  const [text, setText] = useState(PROFILER_EXAMPLE);
  useToolExample('csv-json-data-profiler', { text: setText });
  const [fileName, setFileName] = useState('');
  const parsed = useMemo(() => parseTabular(text), [text]);
  const profile = useMemo(
    () => (parsed.headers.length && !parsed.errors.length ? profileTable(parsed.headers, parsed.rows) : null),
    [parsed],
  );

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setText(await file.text());
  };

  return (
    <ToolPageShell
      slug="csv-json-data-profiler"
      name="CSV/JSON Data Profiler — Nulls, Distinct, Types, No Upload"
      seoTitle="CSV/JSON Data Profiler Online — Profile a File in Your Browser, Nothing Uploaded"
      seoDescription={`Drop a CSV, JSON array or NDJSON file and get per-column null %, distinct count, type guess, min/max and top values, plus PK-candidate and constant-column verdicts. Runs 100% in your browser; ${MAX_ROWS.toLocaleString()}-row cap stated.`}
      keywords="profile csv online no upload, csv data profiler, json profiler, data profiling tool, null percentage distinct count"
      icon={FileSearch}
      intro={`Drop a file or paste data to see what you actually received: null rates, distinct counts, type guesses with confidence, ranges, top values — and verdicts on PK candidates, constant columns and mixed types. 100% client-side, nothing uploaded, first ${MAX_ROWS.toLocaleString()} rows profiled.`}
      guide={[
        {
          h: 'Profile before you model',
          p: [
            'Every ingestion bug report starts the same way: the feed was not what the spec said. The "unique" customer id repeats, the amount column contains the string "N/A" twice a week, the status field grew a new value nobody documented, and a column that was supposed to carry region has been constant since March. Five minutes of profiling before writing the staging model catches all four — after the model ships, the same discoveries arrive as dashboard incidents.',
            'Read the verdicts first, then the numbers. A PK candidate tells you where joins are probably safe. A constant or near-constant column is either a dead field or a broken extraction. High null rates on a column the business calls mandatory mean the contract is fiction. Mixed types predict cast failures on the first load that enforces types.',
          ],
        },
        {
          h: 'What a sample cannot tell you',
          p: [
            'A profile describes the rows it saw. Uniqueness in a day of data does not survive a month of retries; a type guess at 100% confidence still breaks on the one legacy row with a text amount; min/max from a sorted head-sample is just the sort order. Use the profile to write checks (not-null, unique, accepted values, freshness) and run those checks on the full table in the warehouse — the SodaCL and data-quality-rule generators on this site turn these verdicts into scheduled guardrails.',
            'Watch the sentinel problem too: feeds encode missing data as -999, 1900-01-01, "UNKNOWN" or a single space. The top-values list is where those show up — a value that is 40% of the column and semantically empty is a null wearing a costume, and your null rate is lying until you count it.',
          ],
        },
        {
          h: 'Privacy, stated plainly',
          p: ['Parsing and profiling run in this page. No file content, column name or value is sent to a server, stored, or put in the URL. The 10 MB / 50,000-row caps exist because browser memory is finite, not because a server is rationing you — and when a cap bites, the tool says so instead of quietly profiling a prefix.'],
        },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <section className={`${cardClass} space-y-4`} aria-label="Profiler inputs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="cursor-pointer rounded-lg bg-rust-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rust-600">
              Drop / choose a file
              <input type="file" accept=".csv,.tsv,.txt,.json,.ndjson" className="hidden" onChange={onFile} />
            </label>
            <button type="button" onClick={() => { setText(PROFILER_EXAMPLE); setFileName(''); }} className="rounded-lg border border-paper-600 bg-paper px-3 py-2 text-sm font-medium text-ink hover:border-rust-400">
              Load example
            </button>
            <span className="text-xs text-ink-muted">
              {fileName ? `${fileName} · ` : ''}In-browser only · max 10 MB · first {MAX_ROWS.toLocaleString()} rows
            </span>
          </div>
          <label className={labelClass}>
            …or paste CSV / JSON array / NDJSON
            <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} className={`${inputClass} font-mono`} spellCheck={false} />
          </label>
        </section>

        <ErrorBox errors={parsed.errors} />
        <WarningList warnings={parsed.warnings} title="Parsing notes" />

        {profile && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Rows profiled" value={profile.rowCount.toLocaleString()} sub={parsed.truncated ? 'row cap reached — prefix only' : 'all rows in input'} />
              <Stat label="Columns" value={profile.columnCount} />
              <Stat label="Exact duplicate rows" value={profile.duplicateRows.toLocaleString()} sub="full-row duplicates" />
              <Stat label="PK candidates" value={profile.pkCandidates.length ? profile.pkCandidates.join(', ') : 'none'} sub="unique + never null in sample" />
            </div>
            <section className={cardClass} aria-label="Column profiles">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-semibold text-ink">Column profiles</h2>
                <div className="flex gap-2">
                  <CopyButton text={profileCsvExport(profile)} label="Copy CSV" />
                  <DownloadButton text={profileCsvExport(profile)} filename="data-profile.csv" label="Download CSV" />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-paper-600 text-xs uppercase tracking-wide text-ink-muted">
                      <th className="py-2 pr-3">Column</th><th className="py-2 pr-3">Type guess</th>
                      <th className="py-2 pr-3">Null %</th><th className="py-2 pr-3">Distinct</th>
                      <th className="py-2 pr-3">Range / top value</th><th className="py-2">Verdicts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.columns.map((c) => (
                      <tr key={c.name} className="border-b border-paper-500 align-top">
                        <td className="py-2 pr-3 font-mono font-medium text-ink">{c.name}</td>
                        <td className="py-2 pr-3 text-ink-muted">{c.type} ({c.typeConfidence}%)<br /><span className="text-xs">→ {SUGGESTED_SQL_TYPE[c.type] || 'VARCHAR'}</span></td>
                        <td className="py-2 pr-3 tabular-nums">{c.nullPct}%</td>
                        <td className="py-2 pr-3 tabular-nums">{c.distinct.toLocaleString()} ({c.distinctPct}%)</td>
                        <td className="py-2 pr-3 text-ink-muted">
                          {c.numeric ? `${c.numeric.min} … ${c.numeric.max} · mean ${c.numeric.mean}` : c.minDate ? `${c.minDate} … ${c.maxDate}` : c.topValues[0] ? `"${c.topValues[0].value}" ×${c.topValues[0].count}` : '—'}
                        </td>
                        <td className="py-2 text-xs text-rust-600">{c.verdicts.map((v) => v.label).join(' · ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        <RelatedLinks links={[
          { to: '/articles/sodacl-data-quality-checks-snowflake-dbt', label: 'SodaCL data quality checks with Snowflake and dbt', why: 'turn these verdicts into scheduled checks' },
          { to: '/how-to/how-to-data-quality-checks-in-snowflake', label: 'How to run data quality checks in Snowflake', why: 'the warehouse-side follow-through' },
          { to: '/glossary/data-quality', label: 'Data quality (glossary)', why: 'the dimensions this profile measures' },
          { to: '/tools/dedupe-key-analyser', label: 'Dedupe Key Analyser', why: 'prove the grain and get keep-latest SQL' },
          { to: '/tools/csv-to-sql', label: 'CSV to SQL', why: 'turn the profiled file into a loadable table' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
