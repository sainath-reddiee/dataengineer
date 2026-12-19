// src/pages/ApiIngestionCodeGeneratorPage.jsx (Batch T1 · K1)
import { useMemo, useState } from 'react';
import { FileCode2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls } from '@/components/tools/ToolWidgets';
import { generateApiIngestionPython } from '@/lib/tools/apiIngestion';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'What does the generated Python pipeline handle?', a: 'The production parts generic snippets skip: pagination (cursor, page, offset or Link header), auth from environment variables, retries with exponential backoff and jitter on 429/5xx, Retry-After handling, timeouts, an incremental watermark persisted atomically, and optional dedupe on a primary key. Output is newline-delimited JSON ready to land in a raw layer.' },
  { q: 'How does the incremental watermark work?', a: 'State is stored in ingestion_state.json. Each run sends the saved watermark as the updated_since parameter (names are configurable), tracks the maximum watermark field seen, and only advances state after every record is written. If a run dies halfway, the next run re-reads from the old watermark and downstream dedupe absorbs the overlap — at-least-once delivery that behaves like exactly-once.' },
  { q: 'Which pagination style should I choose?', a: 'Use whatever the API documents. Cursor pagination is the most robust for changing data because inserts do not shift page boundaries; offset/page pagination can skip or duplicate records when rows are inserted mid-scan. Link-header pagination follows the next URL the API returns. If the API offers a cursor, prefer it.' },
  { q: 'Where do secrets go?', a: 'Environment variables — API_TOKEN, API_KEY, API_USER/API_PASSWORD, or API_CLIENT_ID/API_CLIENT_SECRET for OAuth client-credentials. The generator never embeds a secret in the code, and you should never paste one into this form. Set them in your shell, Airflow connections, or a secrets manager.' },
  { q: 'How do I schedule this in Airflow?', a: 'Wrap main() in a PythonOperator or run the script with BashOperator on your DAG schedule. Keep ingestion_state.json on durable storage (or swap load_state/save_state for a warehouse state table) so the watermark survives worker restarts. The retry logic inside handles API flakiness; Airflow retries handle infrastructure failure.' },
  { q: 'What do I still need to adapt?', a: 'The results field name if your API wraps records differently, the sink (JSONL file here — swap for S3, Snowflake stage or a table write), and any API-specific rate-limit budget. Read the generated comments: they mark each decision point.' },
];

const PRESETS = [
  { label: 'Cursor + bearer + incremental', v: { baseUrl: 'https://api.example.com', endpoint: '/v1/orders', auth: 'bearer', pagination: 'cursor', pageSize: '100', resultsField: 'data', cursorField: 'next_cursor', cursorParam: 'cursor', incremental: true, watermarkField: 'updated_at', watermarkParam: 'updated_since', dedupeKey: 'id', apiKeyHeader: 'X-Api-Key' } },
  { label: 'Page + API key', v: { baseUrl: 'https://api.example.com', endpoint: '/v2/customers', auth: 'api-key', pagination: 'page', pageSize: '250', resultsField: 'results', cursorField: 'next_cursor', cursorParam: 'cursor', incremental: false, watermarkField: 'updated_at', watermarkParam: 'updated_since', dedupeKey: '', apiKeyHeader: 'X-Api-Key' } },
  { label: 'OAuth + offset', v: { baseUrl: 'https://api.example.com', endpoint: '/api/events', auth: 'oauth', pagination: 'offset', pageSize: '500', resultsField: 'items', cursorField: 'next_cursor', cursorParam: 'cursor', incremental: true, watermarkField: 'event_time', watermarkParam: 'since', dedupeKey: 'event_id', apiKeyHeader: 'X-Api-Key' } },
];

export default function ApiIngestionCodeGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('api-ingestion-code-generator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const r = useMemo(() => generateApiIngestionPython(v), [v]);

  return (
    <ToolPageShell
      slug="api-ingestion-code-generator"
      name="API Ingestion Code Generator (Python)"
      seoTitle="API Ingestion Code Generator — Python requests Pipeline with Pagination & Watermark"
      seoDescription="Generate a production-shaped Python API ingestion script: cursor/page/offset pagination, bearer/API-key/OAuth auth, retry with backoff, incremental watermark state."
      keywords="python api ingestion, api pagination python example, incremental load watermark python, requests retry backoff, cursor pagination"
      icon={FileCode2}
      intro="Describe the API — endpoint, auth, pagination, incremental field — and get a Python requests pipeline with the parts tutorials skip: retry with backoff and Retry-After, watermark state that only advances after a successful write, and secrets read from the environment."
      guide={[
        { h: 'The gap between a snippet and a pipeline', p: [
          'Most API-ingestion examples stop at requests.get in a loop. Production starts where they stop: the API returns 429 at 2 a.m., a page boundary shifts while you scan, the worker dies after writing half the records, and the next run must neither lose data nor duplicate it. The generated script is built around those four failures — backoff with jitter and Retry-After for rate limits, cursor pagination where the API offers it, and a watermark that advances only after the write completes.',
          'That watermark rule is the core design decision. Advancing state before writing loses data on crash; advancing after writing re-reads a window on crash, which a downstream merge or dedupe on the primary key absorbs. At-least-once plus idempotent downstream is how real ingestion behaves like exactly-once without distributed transactions.',
        ] },
        { h: 'Choosing the options honestly', p: [
          'Pagination is dictated by the API, but when you have a choice, cursor beats offset: offsets are positions in a list that other writers are mutating, so records slide across page boundaries and get skipped or read twice. Incremental load needs a trustworthy watermark field — updated_at maintained by the source, not created_at, or updates to old records never arrive. If the API has no updated-since filter, run full extracts and merge, and say so in the design doc rather than pretending incremental works.',
        ], list: [
          'Secrets via environment variables or Airflow connections — never in code or git.',
          'Persist state somewhere durable; a watermark on ephemeral disk resets to full reload.',
          'Land raw JSONL first, model second — replay beats re-calling the API.',
          'Log records written and the watermark each run; silent zero-record runs are the classic failure.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className={panelCls}>
          <h2 className="font-serif text-xl font-semibold text-ink">Describe the API</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Base URL" value={v.baseUrl} onChange={set('baseUrl')} placeholder="https://api.example.com" />
            <Field label="Endpoint path" value={v.endpoint} onChange={set('endpoint')} placeholder="/v1/orders" />
            <SelectField label="Auth" value={v.auth} onChange={set('auth')}>
              <option value="bearer">Bearer token (API_TOKEN)</option>
              <option value="api-key">API key header (API_KEY)</option>
              <option value="basic">Basic auth (API_USER / API_PASSWORD)</option>
              <option value="oauth">OAuth client credentials</option>
              <option value="none">No auth</option>
            </SelectField>
            {v.auth === 'api-key' && <Field label="API key header name" value={v.apiKeyHeader} onChange={set('apiKeyHeader')} />}
            <SelectField label="Pagination" value={v.pagination} onChange={set('pagination')}>
              <option value="cursor">Cursor</option>
              <option value="page">Page number</option>
              <option value="offset">Offset / limit</option>
              <option value="link">Link header (next URL)</option>
              <option value="none">None — single response</option>
            </SelectField>
            <Field label="Page size" type="number" min="1" max="10000" value={v.pageSize} onChange={set('pageSize')} />
            <Field label="Results field in response" value={v.resultsField} onChange={set('resultsField')} hint='e.g. data, results, items — blank for a bare list' />
            {v.pagination === 'cursor' && (
              <>
                <Field label="Next-cursor field" value={v.cursorField} onChange={set('cursorField')} />
                <Field label="Cursor query parameter" value={v.cursorParam} onChange={set('cursorParam')} />
              </>
            )}
            <Field label="Dedupe key (optional)" value={v.dedupeKey} onChange={set('dedupeKey')} hint="Primary key field, e.g. id" />
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={v.incremental} onChange={set('incremental')} />
              Incremental load with watermark
            </label>
            {v.incremental && (
              <>
                <Field label="Watermark field on records" value={v.watermarkField} onChange={set('watermarkField')} hint="e.g. updated_at" />
                <Field label="Watermark query parameter" value={v.watermarkParam} onChange={set('watermarkParam')} hint="e.g. updated_since" />
              </>
            )}
          </div>
          <PrivacyNote>code generation is local. Do not paste real tokens anywhere — the script reads secrets from environment variables.</PrivacyNote>
        </div>
        <ErrorBox errors={r.errors} />
        {!r.errors?.length && (
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Your pipeline</h2>
            <CodeBlock code={r.code} filename="api_ingestion.py" />
          </div>
        )}
        <RelatedLinks links={[
          { href: '/cheatsheets/python-for-data-engineers', label: 'Python for Data Engineers (cheat sheet)', why: 'the language patterns behind this script' },
          { href: '/glossary/api-ingestion', label: 'API ingestion (glossary)', why: 'concepts: pagination, watermarks, idempotency' },
          { href: '/how-to/how-to-ingest-rest-api-data-in-airflow', label: 'Ingest REST API data in Airflow', why: 'schedule the generated script' },
          { href: '/tools/synthetic-test-data-generator', label: 'Synthetic Test Data Generator', why: 'fake API-shaped records to test against' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
