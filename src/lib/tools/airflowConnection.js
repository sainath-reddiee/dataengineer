// Airflow connection URI builder. Pure functions, no I/O, no storage.
// Redaction-first: the masked URI is the default output; the real password
// only appears if the caller explicitly asks for the unmasked string, and
// nothing here persists or transmits it.
export const CONNECTION_TYPES = {
  postgres: { label: 'Postgres', scheme: 'postgres', defaultPort: 5432, hostLabel: 'Host', dbLabel: 'Database', extraHint: '{"sslmode": "require"}' },
  mysql: { label: 'MySQL', scheme: 'mysql', defaultPort: 3306, hostLabel: 'Host', dbLabel: 'Database', extraHint: '{"charset": "utf8mb4"}' },
  snowflake: { label: 'Snowflake', scheme: 'snowflake', defaultPort: 443, hostLabel: 'Account (e.g. xy12345.ap-south-1)', dbLabel: 'Database', extraHint: '{"warehouse": "COMPUTE_WH", "role": "TRANSFORMER", "region": "ap-south-1"}' },
  aws: { label: 'AWS', scheme: 'aws', defaultPort: null, hostLabel: 'Host (usually blank)', dbLabel: 'Schema / blank', extraHint: '{"region_name": "ap-south-1"}' },
  http: { label: 'HTTP API', scheme: 'http', defaultPort: 443, hostLabel: 'Host (api.example.com)', dbLabel: 'Base path / blank', extraHint: '{"Authorization": "Bearer <token>"}' },
  redis: { label: 'Redis', scheme: 'redis', defaultPort: 6379, hostLabel: 'Host', dbLabel: 'DB index (0)', extraHint: '{}' },
  mongo: { label: 'MongoDB', scheme: 'mongo', defaultPort: 27017, hostLabel: 'Host', dbLabel: 'Database', extraHint: '{"authSource": "admin"}' },
  ssh: { label: 'SSH / SFTP', scheme: 'ssh', defaultPort: 22, hostLabel: 'Host', dbLabel: 'Blank', extraHint: '{"key_file": "/opt/airflow/keys/id_rsa"}' },
};

export const MASK = '••••••••';

export function buildAirflowConnection(input = {}) {
  const errors = []; const warnings = [];
  const type = CONNECTION_TYPES[input.connType] ? input.connType : 'postgres';
  const meta = CONNECTION_TYPES[type];
  const connId = String(input.connId || '').trim() || 'my_connection';
  const login = String(input.login || '').trim();
  const password = String(input.password || '');
  const host = String(input.host || '').trim();
  const schema = String(input.schema || '').trim();
  const portRaw = String(input.port ?? '').trim();
  const port = portRaw === '' ? meta.defaultPort : Number(portRaw);
  if (!/^[A-Za-z0-9_.-]+$/.test(connId)) errors.push('Connection ID may only contain letters, digits, _ . - (it becomes part of the env var name).');
  if (type !== 'aws' && !host) errors.push(`${meta.hostLabel} is required for ${meta.label}.`);
  if (portRaw !== '' && (!Number.isInteger(port) || port < 1 || port > 65535)) errors.push('Port must be an integer between 1 and 65535.');
  if (!login) warnings.push('No login — fine for public HTTP endpoints, wrong for almost everything else.');
  if (!password && type !== 'http') warnings.push('No password entered — the URI is shown with a placeholder. Prefer a secrets backend over baking passwords into env vars.');

  let extra = {};
  const extraRaw = String(input.extra || '').trim();
  if (extraRaw) {
    try {
      extra = JSON.parse(extraRaw);
      if (!extra || typeof extra !== 'object' || Array.isArray(extra)) throw new Error('not an object');
    } catch {
      errors.push('Extra must be a JSON object, e.g. {"sslmode": "require"} — Airflow URL-encodes it into the query string.');
    }
  }
  if (errors.length) return { errors, warnings };

  const enc = encodeURIComponent;
  const build = (pw) => {
    const auth = login ? `${enc(login)}${pw ? `:${enc(pw)}` : ''}@` : '';
    const hostPart = host ? `${host}${port ? `:${port}` : ''}` : '';
    const path = schema ? `/${enc(schema)}` : '';
    const qs = Object.keys(extra).length
      ? `?${Object.entries(extra).map(([k, v]) => `${enc(k)}=${enc(typeof v === 'string' ? v : JSON.stringify(v))}`).join('&')}`
      : '';
    return `${meta.scheme}://${auth}${hostPart}${path}${qs}`;
  };
  const uri = build(password || MASK);
  const maskedUri = build(MASK);
  const envName = `AIRFLOW_CONN_${connId.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
  if (password && /[@:/?#[\]]/.test(password)) {
    warnings.push('Your password contains URI-reserved characters — they are percent-encoded in the URI. That is correct for Airflow, but do not hand-edit the encoded form.');
  }
  if (type === 'snowflake' && !extra.warehouse) warnings.push('Snowflake without a warehouse in Extra: queries fail with "no active warehouse" unless the role has a default.');
  if (type === 'aws' && !extra.region_name) warnings.push('AWS without region_name in Extra: boto3 falls back to env/config and may silently target the wrong region.');

  return {
    errors: [], warnings, connId, type,
    uri, maskedUri,
    envVar: `${envName}=${uri}`,
    envVarMasked: `${envName}=${maskedUri}`,
    cli: `airflow connections add ${connId} --conn-uri '${uri}'`,
    cliMasked: `airflow connections add ${connId} --conn-uri '${maskedUri}'`,
    notes: [
      'Env-var connections are read at task runtime and never stored in the metadata DB — good for secrets managers, invisible in the Airflow UI.',
      'The masked version is safe for tickets and chat. The unmasked one is a credential: treat it like one.',
    ],
  };
}
