// UUID v4/v7 + ULID encode/decode helpers. Pure functions: randomness is
// injected as bytes (the page supplies crypto.getRandomValues output), so
// encoding, version/variant bits and timestamp handling are unit-testable.

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const ULID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/i;
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function bytesToUuid(bytes) {
  const b = [...bytes].slice(0, 16);
  if (b.length < 16) throw new Error('UUID needs 16 bytes.');
  const hex = b.map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// RFC 9562 v4: set version nibble 0100 and variant bits 10xx.
export function uuidV4FromBytes(bytes) {
  const b = [...bytes].slice(0, 16);
  if (b.length < 16) throw new Error('UUID v4 needs 16 random bytes.');
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  return bytesToUuid(b);
}

// RFC 9562 v7: 48-bit Unix ms timestamp, then version/variant + randomness.
// Time-ordered, so warehouse indexes/clustering see append-mostly keys.
export function uuidV7FromBytes(timestampMs, bytes) {
  const rand = [...bytes];
  if (rand.length < 10) throw new Error('UUID v7 needs at least 10 random bytes.');
  const ts = BigInt(Math.floor(timestampMs));
  if (ts < 0n || ts > 0xffffffffffffn) throw new Error('Timestamp out of 48-bit range.');
  const b = new Array(16).fill(0);
  for (let i = 0; i < 6; i++) b[i] = Number((ts >> BigInt(40 - i * 8)) & 0xffn);
  b[6] = 0x70 | (rand[0] & 0x0f);
  b[7] = rand[1];
  b[8] = 0x80 | (rand[2] & 0x3f);
  for (let i = 9; i < 16; i++) b[i] = rand[i - 6];
  return bytesToUuid(b);
}

export function parseUuid(uuid) {
  const s = String(uuid || '').trim();
  if (!UUID_RE.test(s)) return { valid: false };
  const hex = s.replace(/-/g, '');
  const version = parseInt(hex[12], 16);
  const variantBits = parseInt(hex[16], 16) >> 2;
  const variant = variantBits === 0b10 ? 'RFC 9562' : variantBits === 0b11 ? 'Microsoft' : 'NCS/reserved';
  const out = { valid: true, version, variant };
  if (version === 7) {
    out.timestampMs = Number(BigInt(`0x${hex.slice(0, 12)}`));
    out.timestampIso = new Date(out.timestampMs).toISOString();
  }
  return out;
}

// ULID: 48-bit ms timestamp (10 Crockford chars) + 80-bit randomness (16).
export function encodeUlid(timestampMs, randomBytes) {
  const rand = [...randomBytes];
  if (rand.length < 10) throw new Error('ULID needs 10 random bytes (80 bits).');
  let ts = BigInt(Math.floor(timestampMs));
  if (ts < 0n || ts > 0xffffffffffffn) throw new Error('Timestamp out of 48-bit range.');
  let timePart = '';
  for (let i = 0; i < 10; i++) { timePart = CROCKFORD[Number(ts & 31n)] + timePart; ts >>= 5n; }
  let randValue = 0n;
  for (let i = 0; i < 10; i++) randValue = (randValue << 8n) | BigInt(rand[i] & 0xff);
  let randPart = '';
  for (let i = 0; i < 16; i++) { randPart = CROCKFORD[Number(randValue & 31n)] + randPart; randValue >>= 5n; }
  return timePart + randPart;
}

export function decodeUlid(ulid) {
  const s = String(ulid || '').trim().toUpperCase();
  if (!ULID_RE.test(s)) return { valid: false };
  let ts = 0n;
  for (const ch of s.slice(0, 10)) ts = (ts << 5n) | BigInt(CROCKFORD.indexOf(ch));
  const timestampMs = Number(ts);
  return { valid: true, timestampMs, timestampIso: new Date(timestampMs).toISOString() };
}

// Warehouse-side generation expressions, so keys can be minted in SQL too.
export function sqlEquivalents(kind) {
  if (kind === 'ulid') {
    return [
      '-- No native ULID in most warehouses. Closest sortable options:',
      '-- Snowflake:  UUID_STRING() is v4 (random); for time-ordered keys use',
      '--             a timestamp prefix + UUID, or generate ULIDs in the loader.',
      '-- Postgres:   uuidv7() (PG 18+) or the pg_uuidv7 extension.',
      '-- BigQuery:   GENERATE_UUID() is v4.',
      '-- DuckDB:     uuidv7() / gen_random_uuid() (v4).',
    ].join('\n');
  }
  if (kind === 'uuid-v7') {
    return [
      '-- UUID v7 (time-ordered) in SQL:',
      '-- Postgres 18+:  SELECT uuidv7();',
      '-- DuckDB:        SELECT uuidv7();',
      '-- Snowflake:     no v7 yet — UUID_STRING() is v4; mint v7 in the loader',
      '--                if index locality matters.',
      '-- BigQuery:      GENERATE_UUID() is v4.',
    ].join('\n');
  }
  return [
    '-- UUID v4 (random) in SQL:',
    '-- Snowflake:  SELECT UUID_STRING();',
    '-- Postgres:   SELECT gen_random_uuid();',
    '-- BigQuery:   SELECT GENERATE_UUID();',
    '-- DuckDB:     SELECT gen_random_uuid();',
    '-- MySQL:      SELECT UUID();  (v1-style, time-based — not v4)',
  ].join('\n');
}
