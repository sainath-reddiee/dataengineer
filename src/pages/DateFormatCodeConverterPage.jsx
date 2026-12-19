// src/pages/DateFormatCodeConverterPage.jsx (Batch T2 · L1)
import { useMemo, useState } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { useSearchParams } from 'react-router-dom';
import { Clock } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CopyButton, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { SYSTEMS, TOKENS, convertAll, renderExample, PRESETS } from '@/lib/tools/dateFormat';

const FAQ = [
  { q: 'What is the Snowflake equivalent of Python %Y-%m-%d %H:%M:%S?', a: 'YYYY-MM-DD HH24:MI:SS. The trap is minutes: strftime %M becomes MI in Snowflake and Postgres, because MM already means month there. Every conversion in this tool is token-by-token through a canonical table, so that class of mistake is structurally impossible rather than merely warned about.' },
  { q: 'Why does MM sometimes mean month and sometimes minutes?', a: 'It never means minutes — that is the confusion. In Snowflake and Postgres, MM is month and MI is minutes. In Python strftime and BigQuery, %m is month and %M is minutes. Code copied between the two families without conversion parses January as :01 minutes or worse, silently. If a converted format contains MI, it came from %M, and vice versa.' },
  { q: 'How do fractional seconds convert?', a: 'Snowflake FF3/FF6 and Postgres MS/US are fractional-only; Python %f is microseconds; BigQuery %E3S/%E6S include the seconds digits, so SS.FF3 does not become %S.%E3S (that would print seconds twice) — the tool warns where this applies. strftime has no millisecond code at all; use %f and truncate, or format in Python with an f-string.' },
  { q: 'What happens to literal text like the T in ISO timestamps?', a: 'Letters in literals are quoted for Snowflake/Postgres output ("T") so they are not read as format elements, and % is escaped as %% for strftime/BigQuery. Quoted literals in the source are unquoted, converted around, and re-quoted as needed — partition paths like year=%Y/month=%m/day=%d round-trip cleanly.' },
  { q: 'Which tokens have no equivalent?', a: 'A few, and the tool says so instead of guessing: Snowflake has no day-of-year or ISO-year format element (use DAYOFYEAR() / YEAROFWEEKISO()), no unpadded day, and Postgres timezone-offset rendering depends on timestamptz patterns. Unsupported tokens appear as [bracketed placeholders] with the workaround in the warnings.' },
  { q: 'Can I deep-link a conversion?', a: 'Yes: ?from=snowflake&format=YYYY-MM-DD%20HH24%3AMI%3ASS prefills source system and format, and ?sample=2026-01-05T09:07:03 sets the live example datetime — handy in runbooks that document a load format.' },
];

export default function DateFormatCodeConverterPage() {
  const [params] = useSearchParams();
  const [from, setFrom] = useState(SYSTEMS.some((s) => s.id === params.get('from')) ? params.get('from') : 'strftime');
  useToolExample('date-format-code-converter', { sample: setSample });
  const [format, setFormat] = useState(params.get('format') || '%Y-%m-%d %H:%M:%S');
  const [sample, setSample] = useState(params.get('sample') || '2026-12-19T14:05:09');
  const results = useMemo(() => convertAll(from, format), [from, format]);
  const example = useMemo(() => renderExample(from, format, sample), [from, format, sample]);
  const warnings = [...new Set(Object.values(results).flatMap((r) => r.warnings || []))];
  const errors = results[from]?.errors || (format.trim() ? [] : ['Enter a format string.']);

  return (
    <ToolPageShell
      slug="date-format-code-converter"
      name="Date Format Code Converter"
      seoTitle="Date Format Code Converter — strftime ↔ Snowflake ↔ BigQuery ↔ Postgres"
      seoDescription="Convert date/time format codes between Python strftime, Snowflake, BigQuery and Postgres token by token, with a live rendered example and warnings for MM/MI, fractional seconds and missing equivalents."
      keywords="snowflake date format to_char equivalent python, strftime snowflake format, bigquery format_date postgres to_char, hh24 mi ss"
      icon={Clock}
      intro="The same timestamp, four format languages. Enter a format in Python strftime, Snowflake, BigQuery or Postgres and get the other three — converted token by token through a canonical table, rendered live against a sample datetime, with the MM-vs-MI trap and every missing equivalent called out instead of silently mistranslated."
      guide={[
        { h: 'Why format codes break loads quietly', p: [
          'Date format strings are the highest-risk copy-paste in data engineering because wrong ones often still parse. MM where MI belonged turns minutes into months; a 12-hour HH without AM/PM folds afternoon into morning; FF3 pasted into BigQuery produces a literal or an error depending on context. The load succeeds, the timestamps are wrong, and the bug surfaces weeks later in a report. Token-by-token conversion through a canonical table — rather than find-and-replace — is what makes the MM/MI class of error structurally impossible.',
          'The live example is the second line of defence. A converted format that renders 2026-12-19 14:05:09 identically in all four systems is very likely right; one that renders 2026-12-19 02:12:09 has told you exactly what is wrong. Change the sample to a single-digit day, a midnight, and a year-boundary date before shipping a format into a COPY INTO or a partition path.',
        ] },
        { h: 'Where each family is used', p: [
          'strftime codes appear in Python ingestion, Airflow templates and BigQuery FORMAT_DATE/TIMESTAMP (BigQuery deliberately mirrors strftime). Snowflake and Postgres share the Oracle-derived element family — YYYY, MM, MI, SS, HH24 — which is why they convert between themselves almost mechanically and why both clash with strftime on minutes. When a pipeline crosses families (Python writes partition paths, Snowflake reads them), this conversion belongs in the design doc, not in someone\'s memory.',
        ], list: [
          'Minutes: %M (strftime/BigQuery) = MI (Snowflake/Postgres). Month: %m = MM.',
          'BigQuery %E3S/%E6S include seconds; Snowflake FF3/FF6 do not.',
          'ISO week (%V/IW) pairs with ISO year (%G/IYYY), not calendar year.',
          'Quote literal letters for Snowflake/Postgres; escape % as %% for strftime/BigQuery.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => { setFrom(p.from); setFormat(p.format); }} />
        <div className={panelCls}>
          <h2 className="font-serif text-xl font-semibold text-ink">Convert a format</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField label="Source system" value={from} onChange={(e) => setFrom(e.target.value)}>
              {SYSTEMS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </SelectField>
            <Field label="Sample datetime (live example)" type="datetime-local" step="1" value={sample} onChange={(e) => setSample(e.target.value)} />
          </div>
          <label className="block">
            <span className="text-sm font-medium text-ink">Format string</span>
            <input className={`${inputCls} font-mono`} value={format} onChange={(e) => setFormat(e.target.value)} spellCheck={false} />
          </label>
          <PrivacyNote>conversion is local; format strings never leave your browser.</PrivacyNote>
        </div>
        <ErrorBox errors={errors} />
        {!errors.length && (
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">All four systems</h2>
            <div className="space-y-3">
              {SYSTEMS.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center gap-3">
                  <span className="w-36 text-sm font-medium text-ink">{s.label}{s.id === from ? ' (source)' : ''}</span>
                  <code className="rounded-lg border border-paper-600 bg-paper px-3 py-1.5 font-mono text-sm text-ink">{results[s.id].output}</code>
                  <CopyButton text={results[s.id].output} />
                </div>
              ))}
            </div>
            <p className="text-sm text-ink-muted">
              Live example: <code className="text-ink">{example.error || example.rendered}</code>
              {!example.error && ' — every system above should render this same string for the sample datetime.'}
            </p>
            {warnings.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-sm text-rust-700">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
            )}
          </div>
        )}
        <div className={panelCls}>
          <h2 className="font-serif text-xl font-semibold text-ink">The mapping table</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-paper-600 text-ink">
                <th className="py-2 pr-3">Meaning</th>{SYSTEMS.map((s) => <th key={s.id} className="py-2 pr-3">{s.label}</th>)}
              </tr></thead>
              <tbody>
                {TOKENS.map((t) => (
                  <tr key={t.id} className="border-b border-paper-500 text-ink-muted">
                    <td className="py-1.5 pr-3">{t.label}</td>
                    {SYSTEMS.map((s) => <td key={s.id} className="py-1.5 pr-3 font-mono text-xs text-ink">{t.codes[s.id] || '—'}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/reference/snowflake-date-time-functions-reference', label: 'Snowflake date & time functions (reference)', why: 'TO_CHAR / TO_TIMESTAMP in context' },
          { href: '/reference/bigquery-date-functions-reference', label: 'BigQuery date functions (reference)', why: 'FORMAT_DATE and friends' },
          { href: '/reference/postgres-date-time-functions-reference', label: 'Postgres date & time functions (reference)', why: 'to_char pattern elements' },
          { href: '/errors/snowflake-date-not-recognized-error', label: 'Snowflake “date not recognized” error', why: 'when a format mismatch fails the load' },
          { href: '/tools/unix-timestamp-converter', label: 'Unix Timestamp Converter', why: 'epoch seconds/millis to human time' },
          { href: '/tools/sql-dialect-translator', label: 'SQL Dialect Translator', why: 'convert the whole query, not just the format' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
