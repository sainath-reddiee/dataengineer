// src/pages/AirflowConnectionUriBuilderPage.jsx (Batch T3 · D6)
// Redaction-first: masked output is the default everywhere; revealing the
// real URI is an explicit toggle and copy buttons copy what is shown.
import { useMemo, useState } from 'react';
import { KeyRound } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls, btnCls } from '@/components/tools/ToolWidgets';
import { buildAirflowConnection, CONNECTION_TYPES } from '@/lib/tools/airflowConnection';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'What is the Airflow connection URI format?', a: 'scheme://login:password@host:port/schema?extra_key=extra_value. The scheme is the connection type (postgres, snowflake, aws…), schema is the database for most types, and the Extra JSON is flattened into the query string. Env-var form is AIRFLOW_CONN_<CONN_ID>=<uri> with the ID uppercased.' },
  { q: 'Why is the password masked by default?', a: 'Because connection URIs get pasted into tickets, chat and screenshots. The masked version is safe to share for debugging format problems; revealing the real one is an explicit toggle, and the copy buttons copy exactly what is on screen — masked unless you revealed it.' },
  { q: 'My password has @ or : in it — will the URI break?', a: 'Not if it is percent-encoded, which this builder does for login, password and schema. Airflow decodes it back. The trap is hand-editing the encoded form later; regenerate instead.' },
  { q: 'Env var vs UI connection vs secrets backend?', a: 'Env-var connections are read at task runtime, never stored in the metadata DB, and invisible in the UI — good with a secrets manager injecting them. UI/DB connections are convenient but sit in the metadata database (Fernet-encrypted). A secrets backend (Vault, AWS Secrets Manager, GCP Secret Manager) is the production answer; the URI format is the same either way.' },
  { q: 'What goes in Extra for Snowflake and AWS?', a: 'Snowflake: warehouse, role, region, account parameters — without a warehouse, queries fail unless the role has a default. AWS: region_name, plus role_arn/session settings as needed. Extra must be a JSON object; it is URL-encoded into the query string.' },
  { q: 'Is my password sent or stored anywhere?', a: 'No. Building the URI is string formatting in this tab. Nothing is transmitted, logged or persisted — close the tab and it is gone. Still treat the revealed URI as a credential.' },
];

const PRESETS = [
  { label: 'Postgres', v: { connType: 'postgres', connId: 'warehouse_postgres', login: 'etl_user', password: '', host: 'db.example.com', port: '5432', schema: 'analytics', extra: '{"sslmode": "require"}' } },
  { label: 'Snowflake', v: { connType: 'snowflake', connId: 'snowflake_default', login: 'TRANSFORMER_SVC', password: '', host: 'xy12345.ap-south-1', port: '', schema: 'ANALYTICS', extra: '{"warehouse": "COMPUTE_WH", "role": "TRANSFORMER", "region": "ap-south-1"}' } },
  { label: 'AWS', v: { connType: 'aws', connId: 'aws_default', login: 'AKIAEXAMPLE', password: '', host: '', port: '', schema: '', extra: '{"region_name": "ap-south-1"}' } },
];

export default function AirflowConnectionUriBuilderPage() {
  const [v, setV] = useState(PRESETS[0].v);
  const [revealed, setRevealed] = useState(false);
  useToolExample('airflow-connection-uri-builder', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => buildAirflowConnection(v), [v]);
  const meta = CONNECTION_TYPES[v.connType] || CONNECTION_TYPES.postgres;

  return (
    <ToolPageShell
      slug="airflow-connection-uri-builder"
      name="Airflow Connection URI Builder"
      seoTitle="Airflow Connection URI Builder — Postgres, Snowflake, AWS (Masked)"
      seoDescription="Build Airflow connection URIs and AIRFLOW_CONN_ env vars for Postgres, MySQL, Snowflake, AWS, HTTP, Redis, Mongo and SSH. Password masked by default, Extra JSON encoded correctly."
      keywords="airflow connection uri format, AIRFLOW_CONN env var, airflow snowflake connection uri, airflow connections add conn-uri"
      icon={KeyRound}
      intro="Connection URIs are simple until a password contains an @, the Extra JSON needs encoding, or Snowflake wants its warehouse in the query string. Build it correctly here — masked by default, because URIs end up in tickets."
      guide={[
        { h: 'The format, and where it bites', p: [
          'An Airflow connection URI is scheme://login:password@host:port/schema?extra=value. Three things bite in practice. Reserved characters in passwords (@, :, /, ?) must be percent-encoded or the URI parses into the wrong host. The Extra JSON is flattened into the query string, so warehouse/role/region for Snowflake and region_name for AWS live there, not in dedicated fields. And the env-var name is derived from the connection ID — AIRFLOW_CONN_WAREHOUSE_POSTGRES — so the ID you pick here is the name your deployment must set.',
          'This builder handles the encoding, validates the ID and port, warns about the provider-specific omissions that fail at runtime (Snowflake without a warehouse, AWS without a region), and emits all three forms: raw URI, env var, and the airflow connections add CLI command.',
        ] },
        { h: 'Redaction-first, deliberately', p: [
          'Most connection debugging is format debugging, which never needs the real password. So the masked URI is the default output and the default copy. Revealing is an explicit toggle for the moment you actually deploy it. Nothing you type is sent or stored — but a revealed URI is a credential, and should travel like one: secrets manager in, never chat or git.',
        ], list: [
          'Env-var connections: runtime-read, not in the metadata DB, invisible in the UI.',
          'Secrets backend (Vault/AWS/GCP) is the production home; URI format is unchanged.',
          'Percent-encoded password looks wrong and is right — do not hand-edit it.',
          'Test after adding: airflow connections test <conn_id> (Airflow 2.6+).',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => { setV(p.v); setRevealed(false); }} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Connection</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Type" value={v.connType} onChange={set('connType')}>
                {Object.entries(CONNECTION_TYPES).map(([id, m]) => <option key={id} value={id}>{m.label}</option>)}
              </SelectField>
              <Field label="Connection ID" value={v.connId} onChange={set('connId')} />
              <Field label="Login" value={v.login} onChange={set('login')} autoComplete="off" />
              <Field label="Password" type="password" value={v.password} onChange={set('password')} autoComplete="off" hint="Masked in output by default" />
              <Field label={meta.hostLabel} value={v.host} onChange={set('host')} />
              <Field label="Port" type="number" min="1" max="65535" value={v.port} onChange={set('port')} placeholder={meta.defaultPort ? String(meta.defaultPort) : '—'} />
              <Field label={meta.dbLabel} value={v.schema} onChange={set('schema')} />
            </div>
            <label className="block">
              <span className="text-sm font-medium text-ink">Extra (JSON object)</span>
              <textarea className={`${inputCls} font-mono`} rows={3} value={v.extra} onChange={set('extra')} spellCheck={false} placeholder={meta.extraHint} />
            </label>
            <PrivacyNote>Built in this tab only — the password is never transmitted or stored. Masked output is safe to share; revealed output is a credential.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">URI {revealed ? '(revealed)' : '(masked)'}</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <button type="button" className={btnCls} onClick={() => setRevealed((s) => !s)}>
                  {revealed ? 'Mask password again' : 'Reveal password in output'}
                </button>
                <h3 className="text-sm font-semibold text-ink">Connection URI</h3>
                <CodeBlock code={revealed ? r.uri : r.maskedUri} />
                <h3 className="text-sm font-semibold text-ink">Environment variable</h3>
                <CodeBlock code={revealed ? r.envVar : r.envVarMasked} />
                <h3 className="text-sm font-semibold text-ink">CLI</h3>
                <CodeBlock code={revealed ? r.cli : r.cliMasked} />
                {r.warnings.length > 0 && (
                  <ul className="list-disc space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-4 pl-8 text-sm text-amber-800">
                    {r.warnings.map((w) => <li key={w}>{w}</li>)}
                  </ul>
                )}
                <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                  {r.notes.map((n) => <li key={n}>{n}</li>)}
                </ul>
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/airflow-dag-generator', label: 'Airflow DAG Generator', why: 'generate a DAG that uses this connection' },
          { href: '/how-to/how-to-manage-connections-and-secrets-backends-in-airflow', label: 'Manage connections and secrets backends in Airflow', why: 'where URIs should live in production' },
          { href: '/errors/airflow-connection-not-found-error', label: 'Airflow connection not found error', why: 'when the conn_id does not resolve at runtime' },
          { href: '/reference/airflow-connections-cli-reference', label: 'Airflow connections CLI reference', why: 'add/list/test commands' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
