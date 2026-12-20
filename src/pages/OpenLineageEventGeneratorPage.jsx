// src/pages/OpenLineageEventGeneratorPage.jsx (Batch T3 · J4)
import { useMemo, useState } from 'react';
import { GitBranch } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls, btnCls } from '@/components/tools/ToolWidgets';
import { buildOpenLineageEvent, validateOpenLineageEvent } from '@/lib/tools/openlineage';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'What does a valid OpenLineage event need?', a: 'A RunEvent needs eventType (START, RUNNING, COMPLETE, FAIL, ABORT), an ISO-8601 eventTime, run.runId as a UUID, job.namespace and job.name, inputs and outputs as namespaced datasets, plus producer and schemaURL. The validator mode checks each of these and names what is missing.' },
  { q: 'Should START and COMPLETE share a run ID?', a: 'Yes. One runId per job run, reused across that run\'s START, RUNNING and COMPLETE/FAIL events — that is how Marquez, DataHub and other consumers stitch the lifecycle together. A new execution gets a new UUID.' },
  { q: 'What goes in the namespace?', a: 'A URI-like scope identifying the system: airflow://prod, snowflake://myaccount, s3://bucket. Job namespaces and dataset namespaces are separate — a Snowflake job can read an S3 dataset. Consistency matters more than the exact scheme, because lineage joins on namespace + name.' },
  { q: 'What are facets?', a: 'Facets are typed metadata attachments. nominalTime records the scheduled window (not when the job happened to run), parent links a task run to its DAG run, errorMessage explains a FAIL, and the schema facet lists output columns. Each facet carries its own _producer and _schemaURL.' },
  { q: 'Where do I send the event?', a: 'POST it as JSON to an OpenLineage-compatible endpoint: Marquez at /api/v1/lineage, DataHub through its OpenLineage backend, or a collector your platform team runs. The generated Python snippet does exactly that, reading the URL from an environment variable.' },
  { q: 'Why does my event show no lineage edges?', a: 'Because inputs or outputs are empty. An event with neither proves a job ran but connects nothing. List at least the datasets the run read and wrote, with the same namespace + name other jobs use for them, or the graph will not join up.' },
];

const PRESETS = [
  { label: 'Airflow task completes', v: { mode: 'generate', eventType: 'COMPLETE', namespace: 'airflow://prod', jobName: 'orders_daily.load_orders', runId: '3f6b2c8e-7a1d-4e5f-9b0c-1d2e3f4a5b6c', eventTime: '2026-12-20T10:15:00Z', inputsText: 's3://raw-bucket/orders/', outputsText: 'snowflake://myaccount:ANALYTICS.MART.ORDERS', schemaFieldsText: 'order_id:NUMBER\ncustomer_id:NUMBER\norder_total:FLOAT', nominalStart: '2026-12-20T00:00:00Z', nominalEnd: '2026-12-21T00:00:00Z', parentRunId: '', parentJob: '', errorMessage: '', validateText: '' } },
  { label: 'dbt model fails', v: { mode: 'generate', eventType: 'FAIL', namespace: 'dbt://analytics', jobName: 'model.analytics.fct_orders', runId: '8a1d4e5f-9b0c-4d2e-8f3a-5b6c7d8e9f0a', eventTime: '2026-12-20T11:02:00Z', inputsText: 'snowflake://myaccount:ANALYTICS.STAGING.STG_ORDERS', outputsText: 'snowflake://myaccount:ANALYTICS.MART.FCT_ORDERS', schemaFieldsText: '', nominalStart: '', nominalEnd: '', parentRunId: '', parentJob: '', errorMessage: 'Database Error: column CUSTOMER_ID does not exist', validateText: '' } },
  { label: 'Validate a broken event', v: { mode: 'validate', eventType: 'COMPLETE', namespace: '', jobName: '', runId: '', eventTime: '', inputsText: '', outputsText: '', schemaFieldsText: '', nominalStart: '', nominalEnd: '', parentRunId: '', parentJob: '', errorMessage: '', validateText: '{\n  "eventType": "DONE",\n  "eventTime": "yesterday",\n  "run": { "runId": "run-42" },\n  "job": { "name": "load_orders" },\n  "inputs": [],\n  "outputs": [{ "name": "ORDERS" }]\n}' } },
];

export default function OpenLineageEventGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('openlineage-event-generator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const built = useMemo(() => buildOpenLineageEvent(v), [v]);
  const checked = useMemo(() => (v.mode === 'validate' ? validateOpenLineageEvent(v.validateText) : null), [v]);

  return (
    <ToolPageShell
      slug="openlineage-event-generator"
      name="OpenLineage Event Generator & Validator"
      seoTitle="OpenLineage Event Generator — Valid RunEvent JSON + Validator"
      seoDescription="Build a spec-valid OpenLineage RunEvent from a form (facets included), validate a pasted event, and get the Python snippet to POST it to Marquez or DataHub."
      keywords="openlineage event example json, openlineage generator, runevent validator, marquez lineage event, datahub openlineage"
      icon={GitBranch}
      intro="Lineage tools join on namespace + name, so a hand-written event with one field wrong silently produces an empty graph. Fill the form for a spec-valid RunEvent with nominalTime, parent, errorMessage and schema facets — or paste an event you already emit and see exactly which checks it fails."
      guide={[
        { h: 'The five fields that make or break an event', p: [
          'Consumers such as Marquez and DataHub are strict in quiet ways. A non-UUID runId, a missing producer, or a dataset without a namespace can mean the event is accepted over HTTP and then dropped or orphaned in the graph. That is why this generator refuses to emit an event with a bad runId or timestamp instead of letting you discover it in an empty lineage view a week later.',
          'The other silent failure is naming drift. If the loader writes snowflake://myaccount:ANALYTICS.MART.ORDERS and the dbt job reads ANALYTICS.MART.ORDERS under a different namespace, no edge forms — both events are individually valid. Pick one namespace convention per system and use it everywhere; the form makes the namespace explicit on every dataset line for exactly this reason.',
        ] },
        { h: 'Facets: the metadata that makes lineage useful', p: [
          'A bare START/COMPLETE pair tells you a job ran. Facets tell you what it meant: nominalTime separates the scheduled window from the actual runtime (essential for backfills), the parent facet nests task runs inside their DAG run, errorMessage puts the failure reason in the catalog instead of a log file, and the schema facet records the output columns so column-level views have something to show.',
        ], list: [
          'One runId per execution, reused across its lifecycle events.',
          'FAIL events should always carry an errorMessage facet.',
          'Backfill runs: nominalTime is the window being processed, eventTime is now.',
          'Attach schema fields to the output dataset, not the job.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Event</h2>
            <SelectField label="Mode" value={v.mode} onChange={set('mode')}>
              <option value="generate">Generate an event</option>
              <option value="validate">Validate a pasted event</option>
            </SelectField>
            {v.mode === 'validate' ? (
              <label className="block">
                <span className="text-sm font-medium text-ink">RunEvent JSON</span>
                <textarea className={inputCls} rows={14} value={v.validateText} onChange={set('validateText')} spellCheck={false} />
              </label>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <SelectField label="Event type" value={v.eventType} onChange={set('eventType')}>
                    {['START', 'RUNNING', 'COMPLETE', 'FAIL', 'ABORT'].map((t) => <option key={t} value={t}>{t}</option>)}
                  </SelectField>
                  <Field label="Event time (ISO-8601)" value={v.eventTime} onChange={set('eventTime')} hint="Blank = now" />
                  <Field label="Job namespace" value={v.namespace} onChange={set('namespace')} hint="e.g. airflow://prod" />
                  <Field label="Job name" value={v.jobName} onChange={set('jobName')} />
                </div>
                <Field label="Run ID (UUID)" value={v.runId} onChange={set('runId')} hint="Same ID across this run's events" />
                <button type="button" className={btnCls} onClick={() => setV((s) => ({ ...s, runId: crypto.randomUUID() }))}>Generate a fresh run ID</button>
                <label className="block">
                  <span className="text-sm font-medium text-ink">Inputs — one per line, namespace:name</span>
                  <textarea className={inputCls} rows={3} value={v.inputsText} onChange={set('inputsText')} spellCheck={false} />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-ink">Outputs — one per line, namespace:name</span>
                  <textarea className={inputCls} rows={3} value={v.outputsText} onChange={set('outputsText')} spellCheck={false} />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-ink">Output schema fields (optional, column:type per line)</span>
                  <textarea className={inputCls} rows={3} value={v.schemaFieldsText} onChange={set('schemaFieldsText')} spellCheck={false} />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Nominal start (optional)" value={v.nominalStart} onChange={set('nominalStart')} />
                  <Field label="Nominal end (optional)" value={v.nominalEnd} onChange={set('nominalEnd')} />
                  <Field label="Parent run ID (optional)" value={v.parentRunId} onChange={set('parentRunId')} />
                  <Field label="Parent job (optional)" value={v.parentJob} onChange={set('parentJob')} />
                </div>
                <Field label="Error message (FAIL events)" value={v.errorMessage} onChange={set('errorMessage')} />
              </>
            )}
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">{v.mode === 'validate' ? 'Validation' : 'RunEvent JSON'}</h2>
            {v.mode === 'validate' && checked ? (
              <>
                <ErrorBox errors={checked.errors} />
                {checked.warnings?.length > 0 && (
                  <div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted">
                    <ul className="list-disc space-y-1 pl-5">{checked.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
                  </div>
                )}
                <ul className="space-y-1 text-sm text-ink-muted">
                  {checked.checks.map((c) => <li key={c.label}>{c.ok ? '✓' : '✗'} {c.label}</li>)}
                </ul>
                {checked.valid && <p className="text-sm font-medium text-ink">Valid RunEvent — safe to POST to your lineage endpoint.</p>}
              </>
            ) : (
              <>
                <ErrorBox errors={built.errors} />
                {built.warnings?.length > 0 && (
                  <div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted">
                    <ul className="list-disc space-y-1 pl-5">{built.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
                  </div>
                )}
                {built.json && <CodeBlock code={built.json} filename="openlineage-event.json" />}
                {built.python && (
                  <>
                    <h3 className="font-serif text-lg font-semibold text-ink">Emit it from Python (Marquez / DataHub)</h3>
                    <CodeBlock code={built.python} filename="emit_lineage.py" />
                  </>
                )}
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/how-to/how-to-emit-lineage-with-openlineage-in-airflow', label: 'Emit lineage with OpenLineage in Airflow', why: 'wire emission into real DAGs' },
          { href: '/glossary/data-lineage', label: 'Data lineage (glossary)', why: 'the concept behind the event model' },
          { href: '/glossary/column-lineage', label: 'Column lineage (glossary)', why: 'where schema facets lead' },
          { href: '/tools/sql-lineage-extractor', label: 'SQL Lineage Extractor', why: 'derive the inputs/outputs from SQL first' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
