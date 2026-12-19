// src/pages/SnowflakeCopyIntoGeneratorPage.jsx
// B1: COPY INTO generator (stage / file format / pattern / ON_ERROR)
// plus LIST, VALIDATION_MODE, VALIDATE and COPY_HISTORY follow-ups.
import useToolExample from '@/hooks/useToolExample';
import { useMemo, useState } from 'react';
import { Database } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { buildCopyInto } from '@/lib/tools/sqlSnowflake';
import {
  Field, CheckField, SqlOutput, Messages, RelatedLinks,
  inputCls, monoInputCls, panelCls, presetBtnCls,
} from '@/components/tools/SqlSnowflakeToolUi';

const PRESETS = [
  {
    label: 'CSV from an external stage',
    state: { target: 'raw_orders', stage: '@s3_raw_stage', path: 'orders/2026/12/', formatType: 'csv', formatName: '', pattern: '.*orders.*\\.csv\\.gz', onError: 'abort_statement' },
  },
  {
    label: 'Parquet with MATCH_BY_COLUMN_NAME',
    state: { target: 'raw_events', stage: '@lake_stage', path: 'events/dt=2026-12-19/', formatType: 'parquet', formatName: '', pattern: '', onError: 'abort_statement', matchByColumnName: true },
  },
  {
    label: 'JSON array files, keep going on errors',
    state: { target: 'raw_api_payloads', stage: '@api_stage', path: 'payloads/', formatType: 'json', formatName: '', pattern: '', onError: 'continue', stripOuterArray: true },
  },
  {
    label: 'Named file format object',
    state: { target: 'raw_customers', stage: '@raw_stage', path: 'customers/', formatType: 'csv', formatName: 'csv_with_header', pattern: '', onError: 'skip_file' },
  },
];

const FAQ = [
  {
    q: 'What is the difference between COPY INTO and Snowpipe?',
    a: 'COPY INTO is a statement you run (or schedule) that loads files from a stage in bulk, using a warehouse you control. Snowpipe is a serverless, event-driven service that loads files continuously as they land, billed per file plus compute. COPY INTO suits scheduled batch loads and backfills; Snowpipe suits near-real-time trickle ingestion. The file format, stage and error-handling concepts are shared between them.',
  },
  {
    q: 'Why did COPY INTO load zero rows and report success?',
    a: 'Usually load history: Snowflake remembers files it has already loaded into a table (for 64 days) and skips them on re-run, which is idempotency working as designed. Other causes are a PATTERN that matches nothing, a stage path with no files under it, or SKIP_HEADER eating the only row. LIST the stage path first, check COPY_HISTORY, and use FORCE = TRUE only when you genuinely intend to reload and have a dedupe plan.',
  },
  {
    q: 'Which ON_ERROR setting should I use?',
    a: 'ABORT_STATEMENT (the default) stops the load on the first bad row and loads nothing from that statement: safest for curated pipelines where partial data is worse than no data. CONTINUE loads good rows and skips bad ones, which suits messy external feeds if — and only if — you inspect rejects with VALIDATE afterwards. SKIP_FILE discards an entire file for one bad row, which can silently drop a day of data. The generated validation queries below cover the follow-up checks for each choice.',
  },
  {
    q: 'When should I use a named file format object?',
    a: 'When more than one load shares the format. A CREATE FILE FORMAT object centralises delimiter, header, null handling and quoting rules so ten COPY statements cannot drift apart, and a format change is one ALTER instead of ten edits. Inline FILE_FORMAT options are fine for one-off loads and exploration. This generator supports both; enter a format name to switch to the object form.',
  },
  {
    q: 'What does MATCH_BY_COLUMN_NAME do, and why not for CSV?',
    a: 'For Parquet, Avro, ORC and JSON, column names travel inside the file, so MATCH_BY_COLUMN_NAME maps file columns to table columns by name (case-insensitively if you ask) instead of by position. That makes loads resilient to column reordering and added columns. CSV has no embedded schema — a header row is just text — so CSV always loads positionally and column order in the file must match the table.',
  },
  {
    q: 'How do I test a COPY INTO without loading data?',
    a: 'Add VALIDATION_MODE = RETURN_ERRORS to parse every file and report errors without inserting rows, or RETURN_n_ROWS to preview parsed rows. The validation block this page generates includes that dry-run plus LIST to confirm the stage path, VALIDATE to inspect rejected rows after a CONTINUE load, and a COPY_HISTORY query for per-file row counts.',
  },
];

export default function SnowflakeCopyIntoGeneratorPage() {
  const [target, setTarget] = useState('raw_orders');
  const [stage, setStage] = useState('@s3_raw_stage');
  const [path, setPath] = useState('orders/2026/12/');
  const [formatType, setFormatType] = useState('csv');
  const [formatName, setFormatName] = useState('');
  const [skipHeader, setSkipHeader] = useState(1);
  const [fieldDelimiter, setFieldDelimiter] = useState(',');
  const [nullIf, setNullIf] = useState('NULL, null, \\N');
  const [pattern, setPattern] = useState('');
  const [onError, setOnError] = useState('abort_statement');
  useToolExample('snowflake-copy-into-generator', { target: setTarget, stage: setStage, path: setPath, formatType: setFormatType, skipHeader: setSkipHeader, onError: setOnError });
  const [validationMode, setValidationMode] = useState('return_errors');
  const [matchByColumnName, setMatchByColumnName] = useState(false);
  const [stripOuterArray, setStripOuterArray] = useState(false);
  const [emptyFieldAsNull, setEmptyFieldAsNull] = useState(true);
  const [purge, setPurge] = useState(false);
  const [force, setForce] = useState(false);

  const result = useMemo(
    () => buildCopyInto({
      target, stage, path, formatType, formatName, skipHeader: Number(skipHeader) || 0,
      fieldDelimiter, nullIf, emptyFieldAsNull, stripOuterArray, matchByColumnName,
      pattern, onError, purge, force, validationMode,
    }),
    [target, stage, path, formatType, formatName, skipHeader, fieldDelimiter, nullIf,
      emptyFieldAsNull, stripOuterArray, matchByColumnName, pattern, onError, purge, force, validationMode],
  );

  const applyPreset = (p) => {
    setTarget(p.state.target);
    setStage(p.state.stage);
    setPath(p.state.path);
    setFormatType(p.state.formatType);
    setFormatName(p.state.formatName);
    setPattern(p.state.pattern);
    setOnError(p.state.onError);
    setMatchByColumnName(Boolean(p.state.matchByColumnName));
    setStripOuterArray(Boolean(p.state.stripOuterArray));
    setPurge(false);
    setForce(false);
  };

  return (
    <ToolPageShell
      slug="snowflake-copy-into-generator"
      name="Snowflake COPY INTO Generator — stage, file format & error handling"
      seoTitle="Snowflake COPY INTO Generator 2026 - Stage, File Format, ON_ERROR Examples"
      seoDescription="Generate a Snowflake COPY INTO statement from stage, path, file format, pattern and ON_ERROR settings, with LIST, VALIDATION_MODE dry-run, VALIDATE and COPY_HISTORY follow-up queries."
      keywords="copy into snowflake example generator, snowflake copy into csv, copy into on_error continue, match_by_column_name, snowflake validation_mode return_errors"
      icon={Database}
      intro="Build the COPY INTO statement and, just as important, the checks around it: LIST the stage first, dry-run with VALIDATION_MODE, then prove what loaded with VALIDATE and COPY_HISTORY."
      guide={[
        {
          h: 'A load is a contract: stage, format, error policy',
          p: [
            'COPY INTO looks like one statement but encodes three decisions. The stage and path say which files are in scope — a named external stage over S3/GCS/Azure, an internal stage, a table stage (@%table) or your user stage (@~). The file format says how bytes become rows: delimiter, header handling, quoting, which strings mean NULL. The ON_ERROR policy says what a bad row costs you. Most load incidents trace back to one of these being implicit: a pattern that matched last month\'s files too, a header row loaded as data, an ON_ERROR = CONTINUE quietly discarding rows nobody ever inspected.',
            'Two habits prevent most of it. First, treat the file format as shared configuration: once a second load uses the same CSV shape, promote it to a CREATE FILE FORMAT object so delimiter and NULL rules cannot drift between statements. Second, never let CONTINUE or SKIP_FILE be the end of the story — pair them with the VALIDATE and COPY_HISTORY queries this page generates, so rejected rows and skipped files show up in a check someone actually reads.',
          ],
        },
        {
          h: 'Idempotency, patterns and the reload trap',
          p: [
            'Snowflake tracks load history per table for 64 days and skips files it has already loaded, which makes re-running a COPY safe by default. The flip side confuses people during backfills: the statement succeeds, loads zero rows, and looks broken. FORCE = TRUE overrides the history and reloads — correct for a deliberate reprocess into a truncated or deduped target, a duplicate-generator everywhere else. PURGE is the other sharp edge: it deletes staged files after a successful load, which on an external stage can destroy the only copy of the raw data.',
            'PATTERN deserves respect because it is a regular expression over the full staged path, not a shell glob: .*\\.csv\\.gz, not *.csv.gz. Anchor it to the folder structure you mean, and always LIST the stage with the same path before the first real load. For Parquet, Avro, ORC and JSON, add MATCH_BY_COLUMN_NAME so column order in the file stops mattering; CSV has no embedded schema and always loads positionally, which is why a reordered CSV export breaks loads that a reordered Parquet file survives.',
          ],
          list: [
            'Dry-run first with VALIDATION_MODE = RETURN_ERRORS; it parses without inserting.',
            'NULL_IF should list the actual sentinel strings your source emits (NULL, \\N, N/A), not guesses.',
            'EMPTY_FIELD_AS_NULL decides whether ,, means NULL or empty string — downstream models care.',
            'Check COPY_HISTORY row_parsed vs row_count per file; a gap is rejected rows, not a rounding error.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className={panelCls}>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => applyPreset(p)} className={presetBtnCls}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Target table">
            <input value={target} onChange={(e) => setTarget(e.target.value)} className={monoInputCls} />
          </Field>
          <Field label="Stage" hint="@named_stage, @%table_stage or @~">
            <input value={stage} onChange={(e) => setStage(e.target.value)} className={monoInputCls} />
          </Field>
          <Field label="Path under stage">
            <input value={path} onChange={(e) => setPath(e.target.value)} className={monoInputCls} />
          </Field>
          <Field label="File format type">
            <select value={formatType} onChange={(e) => setFormatType(e.target.value)} className={inputCls}>
              <option value="csv">CSV</option>
              <option value="json">JSON</option>
              <option value="parquet">Parquet</option>
              <option value="avro">Avro</option>
              <option value="orc">ORC</option>
              <option value="xml">XML</option>
            </select>
          </Field>
          <Field label="Named format object (optional)" hint="Blank = inline FILE_FORMAT options.">
            <input value={formatName} onChange={(e) => setFormatName(e.target.value)} className={monoInputCls} placeholder="csv_with_header" />
          </Field>
          <Field label="ON_ERROR">
            <select value={onError} onChange={(e) => setOnError(e.target.value)} className={inputCls}>
              <option value="abort_statement">ABORT_STATEMENT (default, safest)</option>
              <option value="continue">CONTINUE (skip bad rows)</option>
              <option value="skip_file">SKIP_FILE (drop whole file)</option>
              <option value="skip_statement">SKIP_STATEMENT</option>
            </select>
          </Field>
          {formatType === 'csv' && !formatName && (
            <>
              <Field label="Skip header rows">
                <input type="number" min="0" value={skipHeader} onChange={(e) => setSkipHeader(e.target.value)} className={inputCls} />
              </Field>
              <Field label="Field delimiter">
                <input value={fieldDelimiter} onChange={(e) => setFieldDelimiter(e.target.value)} className={monoInputCls} />
              </Field>
            </>
          )}
          <Field label="NULL_IF values" hint="Comma-separated sentinel strings.">
            <input value={nullIf} onChange={(e) => setNullIf(e.target.value)} className={monoInputCls} />
          </Field>
          <Field label="PATTERN (regex, optional)" hint="Matched against the full staged path.">
            <input value={pattern} onChange={(e) => setPattern(e.target.value)} className={monoInputCls} placeholder=".*\.csv\.gz" />
          </Field>
          <Field label="Dry-run validation mode">
            <select value={validationMode} onChange={(e) => setValidationMode(e.target.value)} className={inputCls}>
              <option value="return_errors">RETURN_ERRORS</option>
              <option value="return_all_errors">RETURN_ALL_ERRORS</option>
              <option value="return_10_rows">RETURN_10_ROWS</option>
            </select>
          </Field>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <CheckField label="MATCH_BY_COLUMN_NAME" checked={matchByColumnName} onChange={setMatchByColumnName} />
          {formatType === 'json' && (
            <CheckField label="STRIP_OUTER_ARRAY (JSON)" checked={stripOuterArray} onChange={setStripOuterArray} />
          )}
          {formatType === 'csv' && (
            <CheckField label="EMPTY_FIELD_AS_NULL (CSV)" checked={emptyFieldAsNull} onChange={setEmptyFieldAsNull} />
          )}
          <CheckField label="PURGE after load" checked={purge} onChange={setPurge} />
          <CheckField label="FORCE reload" checked={force} onChange={setForce} />
        </div>
      </div>

      <Messages errors={result.errors} warnings={result.warnings} />
      <SqlOutput title="COPY INTO statement" sql={result.sql} />
      <SqlOutput title="Validation & follow-up queries" sql={result.validationSql} />

      <RelatedLinks
        links={[
          { to: '/reference/snowflake-copy-into-command-reference', label: 'Snowflake COPY INTO Reference', note: 'Every clause and file-format option, with load-performance notes.' },
          { to: '/how-to/how-to-load-files-idempotently-with-copy-into-in-snowflake', label: 'Load Files Idempotently with COPY INTO', note: 'Load history, FORCE, and safe re-runs explained.' },
          { to: '/how-to/how-to-create-an-external-stage-on-s3-in-snowflake', label: 'Create an External Stage on S3', note: 'Storage integration and stage setup before the first COPY.' },
          { to: '/errors/snowflake-copy-into-multiple-errors-encountered-during-load', label: 'COPY INTO: Multiple Errors During Load', note: 'Reading the error, finding the bad rows, fixing the format.' },
        ]}
      />
    </ToolPageShell>
  );
}
