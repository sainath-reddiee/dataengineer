// Synthetic test-data generator: seeded, FK-consistent, deterministic.
// Same seed + same schema = same rows, so a failing test reproduces.

export function mulberry32(seed) {
  let a = Number(seed) >>> 0 || 1;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ['Aarav', 'Priya', 'Rohan', 'Sneha', 'Kiran', 'Ananya', 'Vikram', 'Meera', 'Arjun', 'Divya', 'Rahul', 'Kavya', 'Nikhil', 'Pooja', 'Sanjay', 'Lakshmi'];
const LAST = ['Sharma', 'Reddy', 'Iyer', 'Patel', 'Nair', 'Khan', 'Das', 'Rao', 'Menon', 'Gupta', 'Kumar', 'Shetty'];
const CITIES = ['Hyderabad', 'Bengaluru', 'Chennai', 'Pune', 'Mumbai', 'Delhi', 'Kochi', 'Jaipur'];
const PRODUCTS = ['widget', 'gadget', 'sensor', 'cable', 'adapter', 'module', 'kit', 'panel'];

export const PRESETS = {
  'customers-orders': {
    label: 'Customers + Orders (FK-consistent)',
    tables: [
      { name: 'customers', rows: 20, schema: 'customer_id:seq\nfull_name:name\nemail:email\ncity:choice(Hyderabad|Bengaluru|Chennai|Pune|Mumbai)\nsignup_date:date(2024-01-01,2026-12-01)\nis_active:bool(0.85)' },
      { name: 'orders', rows: 60, schema: 'order_id:seq\ncustomer_id:fk(customers.customer_id)\nproduct:choice(widget|gadget|sensor|cable|adapter)\nquantity:int(1,5)\nunit_price:decimal(99,4999,2)\norder_ts:timestamp(2026-01-01,2026-12-01)\nstatus:choice(placed|shipped|delivered|cancelled)' },
    ],
  },
  events: {
    label: 'Product events (clickstream)',
    tables: [
      { name: 'events', rows: 100, schema: 'event_id:uuid\nuser_id:int(1000,1099)\nevent_type:choice(page_view|click|add_to_cart|purchase|search)\npage:choice(/home|/pricing|/tools|/blog|/checkout)\nevent_ts:timestamp(2026-12-01,2026-12-19)\nsession_id:uuid' },
    ],
  },
  scd2: {
    label: 'SCD Type 2 history (customer dimension)',
    tables: [
      { name: 'dim_customer_scd2', rows: 30, schema: 'customer_id:int(1,10)\ncity:choice(Hyderabad|Bengaluru|Chennai|Pune)\nsegment:choice(bronze|silver|gold)\neffective_from:date(2024-01-01,2026-06-01)' },
    ],
    scd2: true,
  },
  'late-arriving': {
    label: 'Late-arriving events (event time vs ingest time)',
    tables: [
      { name: 'events_late', rows: 60, schema: 'event_id:seq\nuser_id:int(1000,1099)\nevent_type:choice(page_view|click|purchase)\nevent_ts:timestamp(2026-12-01,2026-12-15)' },
    ],
    lateArriving: true,
  },
};

export function parseSchema(text) {
  const errors = []; const fields = [];
  for (const rawLine of String(text || '').split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^([A-Za-z_][\w]*)\s*:\s*([a-z_]+)(?:\(([^)]*)\))?$/i);
    if (!m) { errors.push(`Cannot parse schema line: "${line}" (expected name:type or name:type(args))`); continue; }
    fields.push({ name: m[1], type: m[2].toLowerCase(), args: m[3] ? m[3].split(',').map((s) => s.trim()) : [], rawArgs: m[3] || '' });
  }
  if (!fields.length && !errors.length) errors.push('Schema is empty — one field per line, e.g. customer_id:seq');
  return { fields, errors };
}

const pad = (n) => String(n).padStart(2, '0');
function fmtDate(d) { return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; }
function fmtTs(d) { return `${fmtDate(d)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`; }

function genValue(field, rng, i, generated) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const [a, b, c] = field.args;
  switch (field.type) {
    case 'seq': return i + 1;
    case 'int': { const lo = Number(a ?? 0); const hi = Number(b ?? 100); return lo + Math.floor(rng() * (hi - lo + 1)); }
    case 'decimal': { const lo = Number(a ?? 0); const hi = Number(b ?? 1000); const dp = Number(c ?? 2); return Number((lo + rng() * (hi - lo)).toFixed(dp)); }
    case 'bool': return rng() < Number(a ?? 0.5);
    case 'name': return `${pick(FIRST)} ${pick(LAST)}`;
    case 'email': return `${pick(FIRST).toLowerCase()}.${pick(LAST).toLowerCase()}${Math.floor(rng() * 900 + 100)}@example.com`;
    case 'city': return pick(CITIES);
    case 'product': return pick(PRODUCTS);
    case 'string': return `${a || 'value'}_${i + 1}`;
    case 'choice': return pick(field.rawArgs.split('|').map((s) => s.trim()).filter(Boolean));
    case 'uuid': {
      const h = () => Math.floor(rng() * 0xffff).toString(16).padStart(4, '0');
      return `${h()}${h()}-${h()}-4${h().slice(1)}-${h()}-${h()}${h()}${h()}`;
    }
    case 'date': case 'timestamp': {
      const start = Date.parse(a || '2026-01-01'); const end = Date.parse(b || '2026-12-31');
      const d = new Date(start + rng() * Math.max(end - start, 1));
      return field.type === 'date' ? fmtDate(d) : fmtTs(d);
    }
    case 'fk': {
      const [table, col] = (a || '').split('.');
      const parent = generated[table];
      if (!parent || !parent.length) throw new Error(`FK ${field.name} references ${a}, but that table has no generated rows yet — generate the parent table first.`);
      return pick(parent)[col];
    }
    default: throw new Error(`Unknown type "${field.type}" for field ${field.name}. Types: seq, int, decimal, bool, name, email, city, product, string, choice, uuid, date, timestamp, fk`);
  }
}

export function generateTables(tables, seed = 42, options = {}) {
  const errors = [];
  const rng = mulberry32(seed);
  const generated = {}; const order = [];
  for (const table of tables) {
    const rows = Math.min(Math.max(Math.round(Number(table.rows) || 0), 0), 10000);
    if (rows !== Number(table.rows)) errors.push(`${table.name}: rows clamped to ${rows} (max 10,000 per table in-browser).`);
    const { fields, errors: schemaErrors } = parseSchema(table.schema);
    errors.push(...schemaErrors.map((e) => `${table.name}: ${e}`));
    if (schemaErrors.length) continue;
    try {
      const out = [];
      for (let i = 0; i < rows; i++) {
        const row = {};
        for (const f of fields) row[f.name] = genValue(f, rng, i, generated);
        out.push(row);
      }
      generated[table.name] = out; order.push(table.name);
    } catch (e) { errors.push(`${table.name}: ${e.message}`); }
  }

  if (options.scd2 && order.length) {
    // Turn the first table into a proper SCD2 chain per business key:
    // sort versions, close each with the next effective_from, flag current.
    const name = order[0]; const rows = generated[name];
    const keyCol = Object.keys(rows[0] || {}).find((k) => /_id$/.test(k)) || Object.keys(rows[0] || {})[0];
    const byKey = new Map();
    for (const r of rows) { if (!byKey.has(r[keyCol])) byKey.set(r[keyCol], []); byKey.get(r[keyCol]).push(r); }
    const chained = [];
    for (const versions of byKey.values()) {
      versions.sort((x, y) => String(x.effective_from).localeCompare(String(y.effective_from)));
      versions.forEach((v, idx) => {
        const next = versions[idx + 1];
        chained.push({ ...v, effective_to: next ? next.effective_from : '9999-12-31', is_current: !next });
      });
    }
    generated[name] = chained;
  }
  if (options.lateArriving && order.length) {
    const name = order[0];
    generated[name] = generated[name].map((r) => {
      const event = new Date(String(r.event_ts).replace(' ', 'T') + 'Z');
      const lagHours = rng() < 0.25 ? Math.floor(rng() * 72) + 1 : Math.floor(rng() * 2);
      const ingest = new Date(event.getTime() + lagHours * 3600 * 1000);
      return { ...r, ingest_ts: fmtTs(ingest), is_late: lagHours > 24 };
    }).sort((x, y) => String(x.ingest_ts).localeCompare(String(y.ingest_ts)));
  }
  return { tables: generated, order, errors };
}

export function toCsv(rows) {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}

export function toSqlInserts(table, rows, dialect = 'ansi') {
  if (!rows.length) return `-- ${table}: no rows`;
  const cols = Object.keys(rows[0]);
  const q = dialect === 'mysql' ? '`' : '"';
  const lit = (v) => v == null ? 'NULL' : typeof v === 'number' ? String(v)
    : typeof v === 'boolean' ? (dialect === 'mysql' ? (v ? '1' : '0') : String(v).toUpperCase())
    : `'${String(v).replace(/'/g, "''")}'`;
  const chunks = [];
  for (let i = 0; i < rows.length; i += 100) {
    const values = rows.slice(i, i + 100).map((r) => `  (${cols.map((c) => lit(r[c])).join(', ')})`);
    chunks.push(`INSERT INTO ${q}${table}${q} (${cols.map((c) => `${q}${c}${q}`).join(', ')}) VALUES\n${values.join(',\n')};`);
  }
  return chunks.join('\n');
}
