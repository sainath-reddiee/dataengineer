// src/pages/RegexTesterPage.jsx
// Regex tester with data-engineering presets (logs, IPs, ISO dates, S3 paths).
import React, { useMemo, useState } from 'react';
import { Code2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';

const PRESETS = [
  {
    label: 'Nginx access log',
    pattern: '^(?<ip>\\S+) \\S+ \\S+ \\[(?<ts>[^\\]]+)\\] "(?<method>[A-Z]+) (?<path>\\S+) [^"]*" (?<status>\\d{3}) (?<bytes>\\d+)',
    flags: 'gm',
    text: '203.0.113.7 - - [08/Dec/2026:10:46:02 +0000] "GET /api/orders?id=42 HTTP/1.1" 200 5123\n198.51.100.23 - - [08/Dec/2026:10:46:05 +0000] "POST /api/login HTTP/1.1" 401 87',
  },
  {
    label: 'ISO 8601 timestamp',
    pattern: '(?<date>\\d{4}-\\d{2}-\\d{2})[T ](?<time>\\d{2}:\\d{2}:\\d{2})(?<ms>\\.\\d+)?(?<tz>Z|[+-]\\d{2}:?\\d{2})?',
    flags: 'g',
    text: 'created_at=2026-12-08T10:46:02.123Z updated_at=2026-12-08 11:00:00+05:30',
  },
  {
    label: 'S3 URI',
    pattern: 's3a?://(?<bucket>[a-z0-9.-]+)/(?<key>[^\\s"\']+)',
    flags: 'g',
    text: 'Reading s3://raw-events/2026/12/08/part-0001.parquet and s3a://curated/orders/dt=2026-12-08/',
  },
  {
    label: 'IPv4 address',
    pattern: '\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b',
    flags: 'g',
    text: 'src=10.0.0.12 dst=203.0.113.7 bad=999.1.1.1',
  },
  {
    label: 'Email address',
    pattern: '[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+',
    flags: 'g',
    text: 'Contact data-team@example.com or ops+alerts@example.co.uk',
  },
  {
    label: 'Key=value pairs',
    pattern: '(?<key>\\w+)=(?<value>"[^"]*"|\\S+)',
    flags: 'g',
    text: 'level=INFO job="daily load" rows=120345 status=ok',
  },
];

const FAQ = [
  {
    q: 'Which regex flavor does this tester use?',
    a: 'It uses the JavaScript (ECMAScript) regular expression engine built into your browser, including named groups, lookbehind and the unicode flag. Python, Java, Snowflake (REGEXP_*, which uses POSIX ERE style with some PCRE extensions) and Spark (Java regex) differ in details such as named group syntax, so verify in your target engine.',
  },
  {
    q: 'How do I use named groups in SQL?',
    a: 'Snowflake: REGEXP_SUBSTR(col, pattern, 1, 1, \'e\', 1) extracts the first capture group. BigQuery: REGEXP_EXTRACT(col, r\'pattern\') returns the first group. Spark SQL: regexp_extract(col, pattern, 1). PostgreSQL: substring(col from pattern). Test the capture logic here first, then translate the group syntax.',
  },
  {
    q: 'Why is my regex slow or freezing the page?',
    a: 'Nested quantifiers such as (a+)+ cause catastrophic backtracking on non-matching input. Use specific character classes, anchor the pattern, and avoid overlapping alternatives. The same pattern can stall a production pipeline, so fix it here before it ships.',
  },
  {
    q: 'Is my test data sent anywhere?',
    a: 'No. Matching runs in your browser; the pattern and test text never leave the page.',
  },
];

const FLAG_OPTS = [['g', 'global'], ['i', 'ignore case'], ['m', 'multiline'], ['s', 'dotAll'], ['u', 'unicode']];

export default function RegexTesterPage() {
  const [pattern, setPattern] = useState(PRESETS[0].pattern);
  const [flags, setFlags] = useState(PRESETS[0].flags);
  const [text, setText] = useState(PRESETS[0].text);
  const [replacement, setReplacement] = useState('');

  const result = useMemo(() => {
    if (!pattern) return { matches: [], error: null, parts: [{ t: text, hit: false }] };
    let re;
    try {
      re = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g');
    } catch (e) {
      return { matches: [], error: e.message, parts: [{ t: text, hit: false }] };
    }
    const matches = [];
    let m;
    let guard = 0;
    while ((m = re.exec(text)) !== null && guard < 2000) {
      matches.push({ index: m.index, text: m[0], groups: m.slice(1), named: m.groups || {} });
      if (m[0] === '') re.lastIndex++;
      guard++;
    }
    const shown = flags.includes('g') ? matches : matches.slice(0, 1);
    const parts = [];
    let last = 0;
    shown.forEach((x) => {
      if (x.index > last) parts.push({ t: text.slice(last, x.index), hit: false });
      if (x.text.length) parts.push({ t: x.text, hit: true });
      last = x.index + x.text.length;
    });
    parts.push({ t: text.slice(last), hit: false });
    return { matches: shown, error: null, parts };
  }, [pattern, flags, text]);

  const replaced = useMemo(() => {
    if (!replacement || result.error || !pattern) return '';
    try {
      return text.replace(new RegExp(pattern, flags), replacement);
    } catch {
      return '';
    }
  }, [pattern, flags, text, replacement, result.error]);

  const toggleFlag = (f) => setFlags((cur) => (cur.includes(f) ? cur.replace(f, '') : cur + f));
  const loadPreset = (p) => { setPattern(p.pattern); setFlags(p.flags); setText(p.text); setReplacement(''); };

  return (
    <ToolPageShell
      slug="regex-tester"
      name="Regex Tester for Data Engineers"
      seoTitle="Regex Tester 2026 - Test Log, Timestamp & S3 Path Patterns Online"
      seoDescription="Free online regex tester with data engineering presets: Nginx logs, ISO 8601 timestamps, S3 URIs, IPv4 and key=value. Live match highlighting, capture groups, named groups and replace preview."
      keywords="regex tester, regex tester online, regex for log parsing, regex named groups, regexp_extract tester, test regular expression"
      icon={Code2}
      intro="Test regular expressions against real data engineering inputs. See matches highlighted live, inspect capture and named groups, and preview replacements. Start from a preset for log lines, timestamps, S3 paths or IP addresses."
      guide={[
        {
          h: 'Using regex in pipelines',
          p: [
            'Regular expressions turn semi-structured text into columns: parsing web server logs during ingestion, pulling partition keys out of object store paths, masking emails before data reaches an analytics layer, or validating identifiers in a dbt test. Build and prove the pattern here, then move it into your engine.',
            'Engines disagree on syntax. This page runs the JavaScript engine, which supports named groups as (?<name>...). Snowflake, BigQuery, Spark and PostgreSQL each use their own function names and escaping rules, so keep patterns simple and test edge cases in the target engine.',
          ],
        },
        {
          h: 'Patterns that stay fast',
          p: ['Slow patterns become expensive at billions of rows.'],
          list: [
            'Anchor with ^ and $ whenever the full value should match.',
            'Prefer \\d{4} and [^"]* over .* and nested groups.',
            'Avoid nested quantifiers such as (a+)+ and overlapping alternations.',
            'Test a non-matching input as well as a matching one, because failures expose backtracking.',
          ],
        },
      ]}
      related={[
        { to: '/tools/sql-formatter', title: 'SQL Formatter', text: 'Tidy the query that wraps your regex.' },
        { to: '/tools/unix-timestamp-converter', title: 'Unix Timestamp Converter', text: 'Convert the timestamps you extract.' },
        { to: '/tools/csv-to-sql', title: 'CSV to SQL', text: 'Load parsed output into a table.' },
        { to: '/tools/json-to-sql-ddl', title: 'JSON to SQL DDL', text: 'Model nested payloads as tables.' },
      ]}
      faq={FAQ}
    >
      <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.label} onClick={() => loadPreset(p)} className="px-3 py-1.5 text-xs rounded-full bg-slate-900 border border-slate-700 hover:border-cyan-500 text-gray-200">
              {p.label}
            </button>
          ))}
        </div>

        <div>
          <label className="text-sm text-gray-300" htmlFor="rx-pattern">Pattern</label>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-gray-500 font-mono">/</span>
            <input
              id="rx-pattern"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              spellCheck={false}
              className="flex-1 bg-slate-900 border border-slate-700 rounded-lg text-cyan-200 px-3 py-2 font-mono text-sm"
            />
            <span className="text-gray-500 font-mono">/{flags}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-3">
            {FLAG_OPTS.map(([f, l]) => (
              <label key={f} className="inline-flex items-center gap-1 text-xs text-gray-300">
                <input type="checkbox" checked={flags.includes(f)} onChange={() => toggleFlag(f)} /> {f} <span className="text-gray-500">{l}</span>
              </label>
            ))}
          </div>
          {result.error && <p className="mt-2 text-sm text-red-400">Invalid pattern: {result.error}</p>}
        </div>

        <div>
          <label className="text-sm text-gray-300" htmlFor="rx-text">Test string</label>
          <textarea
            id="rx-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            spellCheck={false}
            className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-white px-3 py-2 font-mono text-xs"
          />
        </div>

        <div>
          <div className="text-sm text-gray-300 mb-1">Highlighted ({result.matches.length} match{result.matches.length === 1 ? '' : 'es'})</div>
          <pre className="bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs font-mono text-gray-300 whitespace-pre-wrap break-all">
            {result.parts.map((p, i) => p.hit ? <mark key={i} className="bg-cyan-500/30 text-cyan-100 rounded px-0.5">{p.t}</mark> : <span key={i}>{p.t}</span>)}
          </pre>
        </div>

        {result.matches.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left text-gray-300">
              <thead>
                <tr className="text-gray-400 border-b border-slate-700">
                  <th className="py-2 pr-3">#</th><th className="py-2 pr-3">Index</th><th className="py-2 pr-3">Match</th><th className="py-2">Groups</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {result.matches.slice(0, 50).map((m, i) => (
                  <tr key={i} className="border-b border-slate-800 align-top">
                    <td className="py-2 pr-3">{i + 1}</td>
                    <td className="py-2 pr-3">{m.index}</td>
                    <td className="py-2 pr-3 text-cyan-200 break-all">{m.text}</td>
                    <td className="py-2 break-all">
                      {Object.keys(m.named).length > 0
                        ? Object.entries(m.named).map(([k, v]) => <div key={k}><span className="text-gray-500">{k}:</span> {String(v)}</div>)
                        : m.groups.map((g, gi) => <div key={gi}><span className="text-gray-500">${gi + 1}:</span> {String(g)}</div>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div>
          <label className="text-sm text-gray-300" htmlFor="rx-repl">Replace with (use $1 or $&lt;name&gt;)</label>
          <input
            id="rx-repl"
            value={replacement}
            onChange={(e) => setReplacement(e.target.value)}
            spellCheck={false}
            className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-white px-3 py-2 font-mono text-sm"
          />
          {replaced && <pre className="mt-2 bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs font-mono text-green-300 whitespace-pre-wrap break-all">{replaced}</pre>}
        </div>
      </div>
    </ToolPageShell>
  );
}
