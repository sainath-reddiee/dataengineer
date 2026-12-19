// src/pages/ApiResponseProfilerPage.jsx (Batch T2 · K4)
import { useMemo, useState } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { useSearchParams } from 'react-router-dom';
import { FileJson } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Presets, ErrorBox, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { profileApiResponse } from '@/lib/tools/apiProfiler';

const FAQ = [
  { q: 'What does the profiler detect?', a: 'Four things: the records array inside the envelope, every field path with its types, null percentage and example values, the pagination shape (cursor, page-number, offset/limit, next-URL or Link-header), and — if you paste response headers — auth scheme, rate-limit and Retry-After hints. It finishes with a flatten plan: scalar columns, arrays to explode, nested objects to extract.' },
  { q: 'Is my API payload uploaded anywhere?', a: 'No. Profiling runs entirely in your browser, and example values for sensitive-looking fields (tokens, emails, cards, API keys) are redacted in the report. Still, prefer a sandbox or trimmed page over a full production extract — the tool caps input at 2 MB for exactly that reason.' },
  { q: 'How do I know which pagination style an API uses?', a: 'Read the envelope, not the docs alone. A next_cursor / after / page_token field means cursor pagination; total_pages means page numbers; offset+limit+total means offset pagination; a next URL or a Link header with rel="next" means follow-the-URL. The profiler scans for all of these and names the style, because choosing wrong — offsetting through a cursor API — is how records get skipped or duplicated.' },
  { q: 'What is a flatten plan and why do I need one?', a: 'Warehouse tables are flat; API records often are not. The plan separates scalar fields (direct columns) from arrays (explode into a child table with the parent key repeated) and nested objects (extract into prefixed columns or a dimension). Deciding this before writing ingestion code prevents the classic one-giant-JSON-column landing zone that every downstream query then re-parses.' },
  { q: 'Why does it warn about mixed types and big integers?', a: 'Both break loads silently. A field that is sometimes a string and sometimes a number has no single warehouse column type — land it as JSON/VARIANT or cast deliberately. Integers beyond JavaScript\'s safe range (2^53) lose precision in most JSON parsers, which corrupts large IDs; string IDs or a bigint-aware parser are the fix.' },
  { q: 'What do I do after profiling?', a: 'Feed the pagination style and records path into the API Ingestion Code Generator to get the Python pipeline, land raw pages first, then flatten per the plan. Keep one captured page as a test fixture — when the API changes shape, the fixture is what catches it.' },
];

const SAMPLES = [
  { label: 'Cursor-paginated orders', body: JSON.stringify({ data: [{ id: 101, customer: { id: 7, email: 'a@example.com' }, amount: 249.5, status: 'paid', updated_at: '2026-12-19T10:15:00Z', items: [{ sku: 'A1', qty: 2 }] }, { id: 102, customer: { id: 8, email: 'b@example.com' }, amount: null, status: 'pending', updated_at: '2026-12-19T11:02:00Z', items: [] }], next_cursor: 'eyJpZCI6MTAyfQ', has_more: true }, null, 2), headers: 'x-ratelimit-remaining: 842\nx-ratelimit-reset: 1766145600' },
  { label: 'Offset/limit users', body: JSON.stringify({ results: [{ id: 1, name: 'Asha', score: 91 }, { id: 2, name: 'Ravi', score: '88' }], total: 1240, offset: 0, limit: 100 }, null, 2), headers: '' },
  { label: 'Link-header (GitHub-style)', body: JSON.stringify([{ id: 55, name: 'repo-a', private: false }, { id: 56, name: 'repo-b', private: true }], null, 2), headers: 'Link: <https://api.example.com/repos?page=2>; rel="next", <https://api.example.com/repos?page=9>; rel="last"\nWWW-Authenticate: Bearer' },
];

export default function ApiResponseProfilerPage() {
  const [params] = useSearchParams();
  const initial = SAMPLES[Number(params.get('sample'))] || SAMPLES[0];
  const [body, setBody] = useState(initial.body);
  useToolExample('api-response-profiler', { body: setBody });
  const [headers, setHeaders] = useState(initial.headers);
  const r = useMemo(() => profileApiResponse(body, headers), [body, headers]);

  return (
    <ToolPageShell
      slug="api-response-profiler"
      name="API Response Profiler"
      seoTitle="API Response Profiler — Pagination Shape, Field Types & Flatten Plan from JSON"
      seoDescription="Paste a JSON API response to detect cursor/page/offset/Link-header pagination, inventory field paths and types, and get a warehouse flatten plan. 100% client-side, secrets redacted."
      keywords="inspect api json response, api pagination cursor offset detection, json flatten plan, api response structure"
      icon={FileJson}
      intro="Before writing ingestion code, know what the API actually returns. Paste one response page (headers optional) and get the records path, a field-by-field type inventory, the pagination shape with its evidence, and a flatten plan for the warehouse. Everything runs in your browser; sensitive examples are redacted."
      guide={[
        { h: 'Profile first, ingest second', p: [
          'Most API ingestion bugs are shape assumptions made before looking at a real payload: the records are nested under data, the cursor field is called after, amount arrives as a string on refunds, updated_at has no timezone. Ten minutes profiling one page prevents the 2 a.m. version of each. The inventory here — every path, its types, null rate and range — is the contract you code against, and the captured page becomes your regression fixture when the vendor quietly changes shape.',
          'Pagination deserves the same evidence-based treatment. Docs describe the style the API team intended; the envelope shows the style that shipped. Cursor fields, total_pages, offset/limit pairs, next URLs and Link headers each imply a different loop, a different termination condition and a different failure mode when data changes mid-scan. The profiler names the style from the signals present so the ingestion generator downstream gets the right one.',
        ] },
        { h: 'From profile to pipeline', p: [
          'Land raw pages before flattening anything — replay from bronze beats re-calling an API whose rate limit you have already spent. Then apply the flatten plan: scalars become columns, arrays explode into child tables keyed by the parent, nested objects extract to prefixed columns. Mixed-type fields and oversized integer IDs are flagged here because both corrupt loads silently if they reach the warehouse unexamined.',
        ], list: [
          'Profile a non-empty page; an empty page proves nothing about types.',
          'Keep the captured page as a test fixture in the repo (redacted).',
          'Honour Retry-After and rate-limit headers from day one, not after the first 429 storm.',
          'Prefer cursor pagination when the API offers a choice — offsets shift under inserts.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={SAMPLES} onPick={(s) => { setBody(s.body); setHeaders(s.headers); }} />
        <div className={panelCls}>
          <h2 className="font-serif text-xl font-semibold text-ink">Paste one response page</h2>
          <label className="block">
            <span className="text-sm font-medium text-ink">JSON response body</span>
            <textarea className={`${inputCls} font-mono`} rows={12} value={body} onChange={(e) => setBody(e.target.value)} spellCheck={false} />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-ink">Response headers (optional — enables Link-header &amp; rate-limit detection)</span>
            <textarea className={`${inputCls} font-mono`} rows={3} value={headers} onChange={(e) => setHeaders(e.target.value)} spellCheck={false} placeholder={'Link: <https://api.example.com/items?page=2>; rel="next"'} />
          </label>
          <PrivacyNote>profiling is local and sensitive-looking examples are redacted. Still prefer a trimmed or sandbox page over a full production extract.</PrivacyNote>
        </div>
        <ErrorBox errors={r.errors} />
        {!r.errors?.length && (
          <>
            <div className={panelCls} aria-live="polite">
              <h2 className="font-serif text-xl font-semibold text-ink">Verdict</h2>
              <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                <li>Root: <strong className="text-ink">{r.rootType}</strong>{r.envelopeKeys.length ? <> · envelope keys: <code className="text-ink">{r.envelopeKeys.join(', ')}</code></> : null} · max depth {r.maxDepth}</li>
                <li>Records: {r.records ? <><code className="text-ink">{r.records.path}</code> ({r.records.length} in this page)</> : 'no array-of-objects found — single-object response?'}</li>
                <li>Pagination: <strong className="text-ink">{r.pagination.style}</strong></li>
                {r.pagination.signals.map((s) => <li key={s.detail}>{s.detail}</li>)}
                {r.headerHints.map((h) => <li key={h}>{h}</li>)}
              </ul>
              {r.warnings.length > 0 && (
                <>
                  <h3 className="font-serif text-lg font-semibold text-ink">Warnings</h3>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-rust-700">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
                </>
              )}
            </div>
            {r.flatten && (
              <div className={panelCls}>
                <h2 className="font-serif text-xl font-semibold text-ink">Flatten plan</h2>
                <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                  <li>Scalar columns: <code className="text-ink">{r.flatten.scalarColumns.join(', ') || '—'}</code></li>
                  <li>Explode arrays: <code className="text-ink">{r.flatten.explodeArrays.join(', ') || 'none'}</code></li>
                  <li>Extract objects: <code className="text-ink">{r.flatten.extractObjects.join(', ') || 'none'}</code></li>
                  {r.flatten.advice.map((a) => <li key={a}>{a}</li>)}
                </ul>
              </div>
            )}
            <div className={panelCls}>
              <h2 className="font-serif text-xl font-semibold text-ink">Field inventory ({r.fields.length} paths)</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead><tr className="border-b border-paper-600 text-ink">
                    <th className="py-2 pr-3">Path</th><th className="py-2 pr-3">Types</th><th className="py-2 pr-3">Null %</th><th className="py-2 pr-3">Example</th><th className="py-2">Range / size</th>
                  </tr></thead>
                  <tbody>
                    {r.fields.map((f) => (
                      <tr key={f.path} className="border-b border-paper-500 text-ink-muted">
                        <td className="py-1.5 pr-3 font-mono text-xs text-ink">{f.path}</td>
                        <td className="py-1.5 pr-3">{f.types}</td>
                        <td className="py-1.5 pr-3">{f.nullPct}%</td>
                        <td className="py-1.5 pr-3 font-mono text-xs">{f.example}</td>
                        <td className="py-1.5">{f.arrayLen || f.range}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
        <RelatedLinks links={[
          { href: '/articles/automated-etl-airflow-python', label: 'Automated ETL with Airflow & Python (article)', why: 'the pipeline this profile feeds' },
          { href: '/how-to/how-to-ingest-rest-api-data-in-airflow', label: 'Ingest REST API data in Airflow', why: 'schedule the ingestion once the shape is known' },
          { href: '/glossary/api-ingestion', label: 'API ingestion (glossary)', why: 'pagination, watermarks, idempotency' },
          { href: '/tools/api-ingestion-code-generator', label: 'API Ingestion Code Generator', why: 'turn the detected pagination style into Python' },
          { href: '/how-to/how-to-flatten-json-in-snowflake', label: 'Flatten JSON in Snowflake', why: 'execute the flatten plan warehouse-side' },
          { href: '/tools/json-to-sql-ddl', label: 'JSON to SQL DDL', why: 'DDL for the flattened shape' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
