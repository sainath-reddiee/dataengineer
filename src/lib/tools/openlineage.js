// OpenLineage RunEvent generator + validator. Pure functions, no I/O.
// Spec: https://openlineage.io/spec/ (RunEvent: eventType, eventTime, run,
// job, inputs, outputs, producer, schemaURL). Facets used here are the
// standard nominalTime, parent, errorMessage and schema facets.
export const EVENT_TYPES = ['START', 'RUNNING', 'COMPLETE', 'ABORT', 'FAIL', 'OTHER'];
export const SCHEMA_URL = 'https://openlineage.io/spec/2-0-2/OpenLineage.json#/definitions/RunEvent';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// "namespace:name" per line, or bare "name" (uses the job namespace).
export function parseDatasets(text, defaultNamespace) {
  const out = [];
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const scheme = line.match(/^([A-Za-z][\w+.-]*):\/\/(.*)$/);
    if (scheme) {
      // snowflake://account:DB.SCHEMA.TABLE -> namespace snowflake://account
      // s3://bucket/path/to/data          -> namespace s3://bucket, name path/to/data
      const rest = scheme[2];
      const colon = rest.indexOf(':');
      const slash = rest.indexOf('/');
      if (colon > 0 && (slash < 0 || colon < slash)) {
        out.push({ namespace: `${scheme[1]}://${rest.slice(0, colon)}`, name: rest.slice(colon + 1).trim() });
      } else if (slash > 0) {
        out.push({ namespace: `${scheme[1]}://${rest.slice(0, slash)}`, name: rest.slice(slash + 1).trim() });
      } else {
        out.push({ namespace: line, name: rest });
      }
    } else {
      const i = line.indexOf(':');
      if (i > 0) out.push({ namespace: line.slice(0, i).trim(), name: line.slice(i + 1).trim() });
      else out.push({ namespace: defaultNamespace, name: line });
    }
  }
  return out;
}

// "column:type" per line -> schema facet fields.
export function parseSchemaFields(text) {
  const fields = [];
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const i = line.indexOf(':');
    if (i < 0) fields.push({ name: line });
    else fields.push({ name: line.slice(0, i).trim(), type: line.slice(i + 1).trim() });
  }
  return fields;
}

export function buildOpenLineageEvent(input = {}) {
  const errors = [];
  const warnings = [];
  const eventType = String(input.eventType || 'COMPLETE').toUpperCase();
  if (!EVENT_TYPES.includes(eventType)) errors.push(`eventType must be one of ${EVENT_TYPES.join(', ')}.`);
  const namespace = String(input.namespace || '').trim();
  const jobName = String(input.jobName || '').trim();
  if (!namespace) errors.push('Job namespace is required (e.g. airflow://prod or snowflake://acct).');
  if (!jobName) errors.push('Job name is required.');
  const runId = String(input.runId || '').trim();
  if (!UUID_RE.test(runId)) errors.push('Run ID must be a UUID — generate a fresh one per run, reuse it across that run\'s START/COMPLETE events.');
  let eventTime = String(input.eventTime || '').trim();
  if (!eventTime) { eventTime = new Date().toISOString(); warnings.push('Event time was empty, so "now" was used. In production, stamp the real event time.'); }
  else if (Number.isNaN(Date.parse(eventTime))) errors.push('Event time must be ISO-8601, e.g. 2026-12-20T10:15:00Z.');
  else eventTime = new Date(eventTime).toISOString();

  const inputs = parseDatasets(input.inputsText, namespace);
  const outputs = parseDatasets(input.outputsText, namespace);
  if (!inputs.length && !outputs.length) warnings.push('No inputs or outputs: the event proves a job ran but records no lineage edges.');

  const runFacets = {};
  const nominalStart = String(input.nominalStart || '').trim();
  const nominalEnd = String(input.nominalEnd || '').trim();
  if (nominalStart || nominalEnd) {
    if (nominalStart && Number.isNaN(Date.parse(nominalStart))) errors.push('Nominal start must be ISO-8601.');
    if (nominalEnd && Number.isNaN(Date.parse(nominalEnd))) errors.push('Nominal end must be ISO-8601.');
    if (!errors.length) runFacets.nominalTime = {
      _producer: input.producer || 'https://dataengineerhub.blog/tools/openlineage-event-generator',
      _schemaURL: 'https://openlineage.io/spec/facets/1-0-0/NominalTimeRunFacet.json',
      ...(nominalStart ? { nominalStartTime: new Date(nominalStart).toISOString() } : {}),
      ...(nominalEnd ? { nominalEndTime: new Date(nominalEnd).toISOString() } : {}),
    };
  }
  const parentRunId = String(input.parentRunId || '').trim();
  const parentJob = String(input.parentJob || '').trim();
  if (parentRunId || parentJob) {
    if (!UUID_RE.test(parentRunId)) errors.push('Parent run ID must be a UUID when a parent facet is set.');
    if (!parentJob) errors.push('Parent job name is required with a parent run ID.');
    if (!errors.length) runFacets.parent = {
      _producer: input.producer || 'https://dataengineerhub.blog/tools/openlineage-event-generator',
      _schemaURL: 'https://openlineage.io/spec/facets/1-0-0/ParentRunFacet.json',
      run: { runId: parentRunId },
      job: { namespace, name: parentJob },
    };
  }
  const errorMessage = String(input.errorMessage || '').trim();
  if (errorMessage && eventType !== 'FAIL') warnings.push('An error message on a non-FAIL event is unusual; consumers may ignore it.');
  if (errorMessage) runFacets.errorMessage = {
    _producer: input.producer || 'https://dataengineerhub.blog/tools/openlineage-event-generator',
    _schemaURL: 'https://openlineage.io/spec/facets/1-0-0/ErrorMessageRunFacet.json',
    message: errorMessage,
    programmingLanguage: 'SQL',
  };

  const fields = parseSchemaFields(input.schemaFieldsText);
  const withSchema = outputs.map((d, idx) => (idx === 0 && fields.length ? {
    ...d,
    facets: { schema: {
      _producer: input.producer || 'https://dataengineerhub.blog/tools/openlineage-event-generator',
      _schemaURL: 'https://openlineage.io/spec/facets/1-0-1/SchemaDatasetFacet.json',
      fields,
    } },
  } : d));
  if (fields.length && outputs.length > 1) warnings.push('Schema fields were attached to the first output only.');

  if (errors.length) return { errors, warnings };
  const event = {
    eventType,
    eventTime,
    run: { runId, ...(Object.keys(runFacets).length ? { facets: runFacets } : {}) },
    job: { namespace, name: jobName },
    inputs,
    outputs: withSchema,
    producer: input.producer || 'https://dataengineerhub.blog/tools/openlineage-event-generator',
    schemaURL: SCHEMA_URL,
  };
  const python = [
    'import json, os, requests',
    '',
    '# Marquez: http://localhost:5000  ·  DataHub/OpenLineage backend: your GMS or collector URL',
    'OPENLINEAGE_URL = os.environ["OPENLINEAGE_URL"]  # e.g. http://marquez:5000/api/v1/lineage',
    '',
    `event = json.loads(r'''${JSON.stringify(event, null, 2)}''')`,
    '',
    'resp = requests.post(OPENLINEAGE_URL, json=event, timeout=10)',
    'resp.raise_for_status()',
  ].join('\n');
  return { errors, warnings, event, json: JSON.stringify(event, null, 2), python };
}

export function validateOpenLineageEvent(text) {
  const errors = [];
  const warnings = [];
  const checks = [];
  let ev;
  try { ev = typeof text === 'string' ? JSON.parse(text) : text; }
  catch { return { errors: ['Not valid JSON. Paste one complete RunEvent object.'], warnings, checks }; }
  if (!ev || typeof ev !== 'object' || Array.isArray(ev)) return { errors: ['Top level must be a JSON object (one RunEvent).'], warnings, checks };
  const ok = (label, cond, failMsg, warnOnly = false) => {
    checks.push({ label, ok: !!cond });
    if (!cond) (warnOnly ? warnings : errors).push(failMsg);
  };
  ok('eventType is a known lifecycle value', EVENT_TYPES.includes(ev.eventType), `eventType must be one of ${EVENT_TYPES.join(', ')}.`);
  ok('eventTime is ISO-8601', !!ev.eventTime && !Number.isNaN(Date.parse(ev.eventTime)), 'eventTime is missing or not ISO-8601.');
  ok('run.runId is a UUID', UUID_RE.test(ev.run?.runId || ''), 'run.runId must be a UUID, stable across the run\'s events.');
  ok('job.namespace present', !!ev.job?.namespace, 'job.namespace is required.');
  ok('job.name present', !!ev.job?.name, 'job.name is required.');
  ok('producer present', !!ev.producer, 'producer is required by the spec (a URI identifying the emitter).');
  ok('schemaURL present', !!ev.schemaURL, 'schemaURL is required by the spec.', true);
  for (const side of ['inputs', 'outputs']) {
    const list = ev[side];
    if (list == null) { warnings.push(`${side} omitted — treated as empty; include [] explicitly.`); continue; }
    if (!Array.isArray(list)) { errors.push(`${side} must be an array.`); continue; }
    list.forEach((d, i) => {
      if (!d?.namespace || !d?.name) errors.push(`${side}[${i}] needs both namespace and name.`);
    });
    checks.push({ label: `${side}: ${list.length} dataset(s), each namespaced`, ok: list.every((d) => d?.namespace && d?.name) });
  }
  if (!ev.inputs?.length && !ev.outputs?.length) warnings.push('No lineage edges: both inputs and outputs are empty.');
  if (ev.eventType === 'FAIL' && !ev.run?.facets?.errorMessage) warnings.push('FAIL event without an errorMessage facet — add one so the catalog shows why it failed.');
  return { errors, warnings, checks, valid: errors.length === 0 };
}
