// src/pages/GrokLogPatternBuilderPage.jsx (Batch T3 · L2)
import { useMemo, useState } from 'react';
import { ScanSearch } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { buildGrok } from '@/lib/tools/grokPattern';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'What is a Grok pattern?', a: 'Grok is Logstash\'s named-regex shorthand: %{IPORHOST:client_ip} means "match an IP or hostname and call it client_ip". Patterns compose from a library (TIMESTAMP_ISO8601, LOGLEVEL, QUOTEDSTRING, GREEDYDATA), which makes log parsing readable where a raw regex is not.' },
  { q: 'Why also generate a plain regex and Snowflake SQL?', a: 'Because logs increasingly land in the warehouse before anyone parses them. The named-group regex works in Python, Vector, Fluent Bit and most collectors; the REGEXP_EXTRACT version parses lines already sitting in a Snowflake raw table. Same field names across all three, so downstream models do not care which layer parsed.' },
  { q: 'How does auto-detect work?', a: 'It scans one sample line for timestamps, IPs, log levels, quoted strings and numbers, turns them into named captures, and keeps the rest literal. It is a starting draft: rename field_N captures, then verify against a second line with different values before shipping.' },
  { q: 'Why did my pattern not match the sample?', a: 'Usually a literal: a dash, bracket or space in the template that your line does not have, or a field type too strict for the value (INT where the log prints "-"). The builder tests the pattern against your sample and shows extracted fields only when it truly matches.' },
  { q: 'DATA vs GREEDYDATA — which for the message?', a: 'GREEDYDATA (.*) for the final message field, since nothing follows it. DATA (.*?) is lazy and only correct when a literal anchor follows; using it at end-of-line captures as little as possible, often empty.' },
  { q: 'What about JSON logs?', a: 'Do not Grok them. Parse JSON with your collector\'s JSON filter or Snowflake PARSE_JSON and flatten the fields. Grok is for the unstructured text logs — access logs, app logs, syslog — that still make up most of the estate.' },
];

const PRESETS = [
  { label: 'Apache combined', v: { template: 'apache', sample: '203.0.113.7 - alice [20/Dec/2026:10:15:00 +0530] "GET /orders?page=2 HTTP/1.1" 200 4312 "-" "curl/8.0"' } },
  { label: 'App log', v: { template: 'app', sample: '2026-12-20T10:15:00.123Z ERROR orders.loader - failed to load batch 42: duplicate key' } },
  { label: 'Auto-detect a custom line', v: { template: 'auto', sample: '2026-12-20T10:15:00Z WARN 198.51.100.23 retry 3 of 5 for shard orders-eu' } },
];

export default function GrokLogPatternBuilderPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('grok-log-pattern-builder', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const r = useMemo(() => buildGrok(v), [v]);

  return (
    <ToolPageShell
      slug="grok-log-pattern-builder"
      name="Grok / Log Pattern Builder"
      seoTitle="Grok Pattern Builder — Log Parsing + Snowflake REGEXP_EXTRACT"
      seoDescription="Paste a log line, pick a template or auto-detect fields, and get the Grok pattern, named-group regex and Snowflake REGEXP_EXTRACT SQL — tested against your sample."
      keywords="grok pattern generator, log parsing regex, logstash grok apache, snowflake regexp_extract log"
      icon={ScanSearch}
      intro="One sample line in, three parsers out: the Grok pattern for Logstash, the named-group regex for everything else, and Snowflake REGEXP_EXTRACT SQL for logs that already landed raw in the warehouse. The pattern is tested against your line, so the fields shown are the fields it actually captures."
      guide={[
        { h: 'Parse where the logs already are', p: [
          'The classic pipeline parses at the collector with Grok, and that is still right when you control the agent. But data teams increasingly inherit raw log tables — landed by a connector, a Snowpipe, or an S3 export — where the parsing decision happens in SQL. Generating both from one field definition keeps names consistent: client_ip means the same thing in Logstash, in Python and in the warehouse model, instead of three near-identical regexes drifting apart.',
          'The Snowflake output extracts each field independently, which carries a caveat the SQL comments state plainly: an unanchored pattern can match earlier text than intended. When a field could appear twice in a line, anchor its extract with the surrounding literals from the full pattern.',
        ] },
        { h: 'Templates, auto-detect, and honest matching', p: [
          'Access logs, app logs, syslog and key=value lines cover most estates, so they are templates with correct literals baked in. Auto-detect handles the rest by recognising timestamps, IPs, levels, quoted strings and numbers in your sample — a draft to rename and verify, not a finished parser. Either way the builder runs the regex against your line and reports a non-match as a non-match, because a pattern that fails silently in production drops exactly the error lines you needed.',
        ], list: [
          'Verify against a second line with different values before shipping.',
          'GREEDYDATA only for the final message field.',
          'Status/bytes as INT breaks when logs print "-" — check your format.',
          'JSON logs: parse JSON, do not Grok.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Sample log line</h2>
            <SelectField label="Template" value={v.template} onChange={(e) => setV((s) => ({ ...s, template: e.target.value }))}>
              <option value="auto">Auto-detect fields</option>
              <option value="apache">Apache / nginx combined</option>
              <option value="app">App log (timestamp LEVEL logger - message)</option>
              <option value="syslog">Syslog-ish</option>
              <option value="kv">Key=value pairs</option>
            </SelectField>
            <label className="block">
              <span className="text-sm font-medium text-ink">One real line (redact anything sensitive)</span>
              <textarea className={inputCls} rows={5} value={v.sample} onChange={(e) => setV((s) => ({ ...s, sample: e.target.value }))} spellCheck={false} />
            </label>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Pattern</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                {r.warnings?.length > 0 && (
                  <div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted">
                    <ul className="list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
                  </div>
                )}
                <h3 className="font-serif text-lg font-semibold text-ink">Grok</h3>
                <CodeBlock code={r.grok} />
                <h3 className="font-serif text-lg font-semibold text-ink">Named-group regex</h3>
                <CodeBlock code={r.regex} />
                <h3 className="font-serif text-lg font-semibold text-ink">Extracted from your sample</h3>
                {r.matched ? (
                  <dl className="space-y-1 text-sm text-ink-muted">
                    {Object.entries(r.extracted).map(([k, val]) => (
                      <div key={k} className="flex justify-between gap-4"><dt className="font-mono text-ink">{k}</dt><dd className="break-all text-right font-mono">{val}</dd></div>
                    ))}
                  </dl>
                ) : <p className="text-sm text-ink-muted">No match — adjust the template or literals and watch this panel.</p>}
                <h3 className="font-serif text-lg font-semibold text-ink">Snowflake REGEXP_EXTRACT</h3>
                <CodeBlock code={r.snowflake} filename="parse_logs.sql" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/regex-tester', label: 'Regex Tester', why: 'iterate on the generated regex with more lines' },
          { href: '/tools/date-format-code-converter', label: 'Date Format Code Converter', why: 'parse the extracted timestamp in SQL' },
          { href: '/glossary/data-governance', label: 'Data governance (glossary)', why: 'retention and access for raw log tables' },
          { href: '/tools/pii-scanner', label: 'PII Scanner', why: 'check parsed logs for identifiers before sharing' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
