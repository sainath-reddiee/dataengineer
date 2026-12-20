// src/pages/CurlToPythonConverterPage.jsx (Batch T3 · K5)
import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { convertCurlToPython, convertPythonToCurl } from '@/lib/tools/curlToPython';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Are my API keys safe to paste here?', a: 'Conversion runs entirely in your browser, and the output redacts secrets by default: Authorization and cookie headers, -u passwords, and sensitive JSON, form and query keys become os.environ[...] lookups, listed by name only. Still, treat any pasted production key as exposed if it has travelled through chat or tickets, and rotate it.' },
  { q: 'Which curl flags are converted?', a: '-X, -H, -d/--data/--data-raw, --data-urlencode, --json, -F multipart, -u basic auth, -b cookies, -G, -k and -L. Unrecognised flags are reported as warnings rather than silently dropped, so you can decide whether they matter.' },
  { q: 'Why does the code read secrets from environment variables?', a: 'Because converted snippets get committed. A literal Bearer token in a repo is a credential leak; os.environ["AUTHORIZATION"] keeps the code shareable and forces the secret into your secret store, Airflow connection or CI variables where it belongs.' },
  { q: 'Does it handle JSON bodies?', a: 'Yes. A JSON -d payload becomes a json={...} argument with sensitive fields redacted; form-encoded data becomes data={...}; multipart -F becomes files={...} with @file parts opened in binary mode.' },
  { q: 'Can it convert Python back to curl?', a: 'For the common literal shape — requests.post(url, headers={...}, json={...}) with literal values — yes, with the same redaction applied as $ENV_VAR placeholders. Dynamic values built by code are not guessed; paste the resolved call.' },
  { q: 'What should I add before production use?', a: 'A timeout is already set. Add retry with backoff for idempotent calls, pagination handling, and status-code-specific error handling. The API ingestion generator on this site scaffolds that full pipeline shape.' },
];

const PRESETS = [
  { label: 'Bearer token POST', v: { mode: 'curl-to-python', text: "curl -X POST 'https://api.example.com/v1/orders?api_key=demo-key-123' \\\n  -H 'Authorization: Bearer demo-token-abc' \\\n  -H 'Content-Type: application/json' \\\n  -d '{\"customer_id\": 42, \"client_secret\": \"demo-secret\"}'" } },
  { label: 'Basic auth + form', v: { mode: 'curl-to-python', text: "curl -u svc_loader:demo-password -d 'grant_type=client_credentials&scope=read' https://auth.example.com/oauth/token" } },
  { label: 'Python back to curl', v: { mode: 'python-to-curl', text: 'response = requests.post("https://api.example.com/v1/events", headers={"Authorization": "Bearer demo", "Content-Type": "application/json"}, json={"event": "order_created", "api_key": "demo"})' } },
];

export default function CurlToPythonConverterPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('curl-to-python-converter', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const r = useMemo(() => (v.mode === 'python-to-curl' ? convertPythonToCurl(v.text) : convertCurlToPython(v.text)), [v]);

  return (
    <ToolPageShell
      slug="curl-to-python-converter"
      name="curl to Python requests Converter"
      seoTitle="curl to Python Converter — requests Code, Secrets Redacted"
      seoDescription="Convert a curl command to Python requests code with Authorization headers, passwords and API keys automatically replaced by environment-variable lookups. Reverse mode included."
      keywords="convert curl to python requests, curl to python converter, requests post example, redact api key"
      icon={ArrowLeftRight}
      intro="Vendor docs speak curl; your pipeline speaks Python. Paste the command and get requests code you can actually commit — because every secret in it (auth headers, cookies, passwords, API keys in the URL, body or form) is replaced with an environment-variable lookup and listed by name, never echoed back."
      guide={[
        { h: 'Redaction is the feature, not a footnote', p: [
          'The usual path from a docs page to a leaked credential is copy, convert, commit. Generic converters faithfully reproduce your Bearer token into the generated code, and from there into git history. This converter treats secret-bearing parts — Authorization, Cookie and API-key headers, -u passwords, and any JSON, form or query key that looks like a token, secret or password — as values that must not survive conversion. They become os.environ lookups with sensible names, and the redaction list tells you exactly which environment variables to set.',
          'That also makes the output reviewable: a teammate can read the generated call, see the shape of the request, and run it with their own credentials. In Airflow or dbt-adjacent Python, feed those variables from your connection or secret backend rather than a .env file committed beside the code.',
        ] },
        { h: 'What conversion can and cannot promise', p: [
          'Headers, JSON and form bodies, multipart uploads, basic auth, query strings and the common flags convert mechanically. Behavioural flags do not always have a requests equivalent, so unrecognised flags surface as warnings instead of vanishing. And a converted one-shot call is not yet an ingestion pipeline: pagination, retries, rate limits and incremental state are the production layer the API ingestion generator adds on top.',
        ], list: [
          'Check the redaction list — every entry is an env var you must provide.',
          '-k becomes verify=False with a warning; fix the certificate instead.',
          'Multipart @file parts become open(..., "rb") — close them or use a with block.',
          'Timeout is set to 30s; tune it to the API you are calling.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Input</h2>
            <SelectField label="Direction" value={v.mode} onChange={(e) => setV((s) => ({ ...s, mode: e.target.value }))}>
              <option value="curl-to-python">curl → Python requests</option>
              <option value="python-to-curl">Python requests → curl</option>
            </SelectField>
            <label className="block">
              <span className="text-sm font-medium text-ink">{v.mode === 'python-to-curl' ? 'requests call' : 'curl command'}</span>
              <textarea className={inputCls} rows={12} value={v.text} onChange={(e) => setV((s) => ({ ...s, text: e.target.value }))} spellCheck={false} />
            </label>
            <PrivacyNote>conversion is client-side and secrets are redacted from the output — but rotate any real key you have pasted into chats or tickets.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">{v.mode === 'python-to-curl' ? 'curl command' : 'Python code'}</h2>
            <ErrorBox errors={r.errors} />
            {r.warnings?.length > 0 && (
              <div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted">
                <ul className="list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
              </div>
            )}
            {r.redacted?.length > 0 && (
              <div className="rounded-xl border border-rust-200 bg-rust-50 p-4 text-sm text-ink-muted">
                <p className="font-semibold text-ink">Secrets redacted ({r.redacted.length}) — set these environment variables:</p>
                <ul className="mt-1 list-disc space-y-1 pl-5">{r.redacted.map((x) => <li key={x} className="font-mono text-xs">{x}</li>)}</ul>
              </div>
            )}
            {r.code && <CodeBlock code={r.code} filename={v.mode === 'python-to-curl' ? 'request.sh' : 'request.py'} />}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/how-to/how-to-ingest-rest-api-data-in-airflow', label: 'Ingest REST API data in Airflow', why: 'from one call to a scheduled pipeline' },
          { href: '/glossary/api-ingestion', label: 'API ingestion (glossary)', why: 'pagination, cursors and watermarks' },
          { href: '/tools/api-ingestion-code-generator', label: 'API Ingestion Code Generator', why: 'retries + incremental load scaffold' },
          { href: '/tools/jwt-base64-decoder', label: 'JWT / Base64 Decoder', why: 'inspect the token before wiring auth' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
