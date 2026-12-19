// src/lib/parquetFooter.js
// Client-side Parquet footer inspector. A Parquet file is:
//   "PAR1" | column chunks ... | FileMetaData (Thrift compact protocol)
//   | 4-byte little-endian footer length | "PAR1"
// This module decodes that footer metadata only — schema tree, row
// groups, column codecs/encodings, sizes and min/max/null statistics.
// It deliberately does NOT decode data pages, so it cannot show rows,
// verify checksums, or read encrypted footers. No file ever leaves the
// browser; the caller reads the File as an ArrayBuffer locally.

export const MAX_PARQUET_BYTES = 64 * 1024 * 1024; // 64 MB cap, stated in UI
const MAX_FOOTER_BYTES = 32 * 1024 * 1024;
const MAX_ELEMENTS = 200000;

export const PHYSICAL_TYPES = ['BOOLEAN', 'INT32', 'INT64', 'INT96', 'FLOAT', 'DOUBLE', 'BYTE_ARRAY', 'FIXED_LEN_BYTE_ARRAY'];
export const REPETITION = ['REQUIRED', 'OPTIONAL', 'REPEATED'];
export const CODECS = ['UNCOMPRESSED', 'SNAPPY', 'GZIP', 'LZO', 'BROTLI', 'LZ4', 'ZSTD', 'LZ4_RAW'];
export const ENCODINGS = ['PLAIN', 'GROUP_VAR_INT', 'PLAIN_DICTIONARY', 'RLE', 'BIT_PACKED', 'DELTA_BINARY_PACKED', 'DELTA_LENGTH_BYTE_ARRAY', 'DELTA_BYTE_ARRAY', 'RLE_DICTIONARY', 'BYTE_STREAM_SPLIT'];
const CONVERTED = ['UTF8', 'MAP', 'MAP_KEY_VALUE', 'LIST', 'ENUM', 'DECIMAL', 'DATE', 'TIME', 'TIME_MILLIS', 'TIMESTAMP', 'TIMESTAMP_MILLIS', 'UINT_8', 'UINT_16', 'UINT_32', 'UINT_64', 'INT_8', 'INT_16', 'INT_32', 'INT_64', 'JSON', 'BSON', 'INTERVAL'];
const LOGICAL = { 1: 'STRING', 2: 'MAP', 3: 'LIST', 4: 'ENUM', 5: 'DECIMAL', 6: 'DATE', 7: 'TIME', 8: 'TIMESTAMP', 10: 'INTEGER', 11: 'UNKNOWN', 12: 'JSON', 13: 'BSON', 14: 'UUID', 15: 'FLOAT16', 16: 'VARIANT', 17: 'GEOMETRY', 18: 'GEOGRAPHY' };

// ---- Thrift compact protocol decoder (generic, bounded) ----
// Returns nested Maps: struct -> Map<fieldId, value>; list -> array;
// binary -> Uint8Array; i64 -> BigInt when it exceeds Number range.
const CT = { STOP: 0, TRUE: 1, FALSE: 2, BYTE: 3, I16: 4, I32: 5, I64: 6, DOUBLE: 7, BINARY: 8, LIST: 9, SET: 10, MAP: 11, STRUCT: 12 };

class Reader {
  constructor(bytes) { this.b = bytes; this.pos = 0; this.count = 0; }
  byte() {
    if (this.pos >= this.b.length) throw new Error('Unexpected end of footer metadata (truncated file?)');
    return this.b[this.pos++];
  }
  varint() {
    let result = 0n; let shift = 0n;
    for (let i = 0; i < 10; i += 1) {
      const byte = this.byte();
      result |= BigInt(byte & 0x7f) << shift;
      if (!(byte & 0x80)) return result;
      shift += 7n;
    }
    throw new Error('Varint too long — footer is corrupt or not Thrift compact metadata.');
  }
  zigzag() {
    const n = this.varint();
    const v = (n >> 1n) ^ -(n & 1n);
    return v > BigInt(Number.MAX_SAFE_INTEGER) || v < BigInt(Number.MIN_SAFE_INTEGER) ? v : Number(v);
  }
  value(type, depth) {
    if (depth > 64) throw new Error('Footer nesting too deep — corrupt or hostile file.');
    this.count += 1;
    if (this.count > MAX_ELEMENTS) throw new Error('Footer has too many elements to inspect safely in the browser.');
    switch (type) {
      case CT.TRUE: return true;
      case CT.FALSE: return false;
      case CT.BYTE: { const v = this.byte(); return v > 127 ? v - 256 : v; }
      case CT.I16: case CT.I32: case CT.I64: return this.zigzag();
      case CT.DOUBLE: {
        const buf = new DataView(this.b.buffer, this.b.byteOffset + this.pos, 8);
        this.pos += 8;
        return buf.getFloat64(0, true);
      }
      case CT.BINARY: {
        const len = Number(this.varint());
        if (len < 0 || this.pos + len > this.b.length) throw new Error('Binary field overruns footer — corrupt file.');
        const out = this.b.slice(this.pos, this.pos + len);
        this.pos += len;
        return out;
      }
      case CT.LIST: case CT.SET: {
        const head = this.byte();
        let size = head >> 4;
        const elemType = head & 0x0f;
        if (size === 15) size = Number(this.varint());
        if (size > MAX_ELEMENTS) throw new Error('List in footer is implausibly large — corrupt file.');
        const arr = [];
        for (let i = 0; i < size; i += 1) arr.push(this.value(elemType, depth + 1));
        return arr;
      }
      case CT.MAP: {
        const size = Number(this.varint());
        if (size === 0) return new Map();
        const kv = this.byte();
        const map = new Map();
        for (let i = 0; i < size; i += 1) {
          const k = this.value(kv >> 4, depth + 1);
          map.set(typeof k === 'object' ? String(k) : k, this.value(kv & 0x0f, depth + 1));
        }
        return map;
      }
      case CT.STRUCT: return this.struct(depth + 1);
      default: throw new Error(`Unknown Thrift compact type ${type} — not valid Parquet footer metadata.`);
    }
  }
  struct(depth = 0) {
    const fields = new Map();
    let lastId = 0;
    for (;;) {
      const head = this.byte();
      if (head === CT.STOP) break;
      const delta = head >> 4;
      const type = head & 0x0f;
      let fieldId;
      if (delta === 0) {
        const raw = this.zigzag(); // i16 field id, zigzag varint
        fieldId = Number(raw);
      } else fieldId = lastId + delta;
      lastId = fieldId;
      fields.set(fieldId, type === CT.TRUE ? true : type === CT.FALSE ? false : this.value(type, depth));
    }
    return fields;
  }
}

const get = (struct, id, fallback = undefined) => (struct instanceof Map && struct.has(id) ? struct.get(id) : fallback);
const asText = (v) => (v instanceof Uint8Array ? new TextDecoder('utf-8', { fatal: false }).decode(v) : v == null ? null : String(v));
const asNum = (v) => (typeof v === 'bigint' ? Number(v) : v);

// Decode a statistics min/max byte blob by physical + logical type.
export function decodeStatValue(bytes, physicalType, logicalName, scale) {
  if (!(bytes instanceof Uint8Array) || !bytes.length) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    switch (physicalType) {
      case 'BOOLEAN': return bytes[0] !== 0;
      case 'INT32': {
        const v = view.getInt32(0, true);
        if (logicalName === 'DATE') return new Date(v * 86400000).toISOString().slice(0, 10);
        if (logicalName === 'DECIMAL') return v / 10 ** (scale || 0);
        return v;
      }
      case 'INT64': {
        const v = view.getBigInt64(0, true);
        if (logicalName === 'TIMESTAMP') {
          // Unit is not passed here; micros is the overwhelmingly common
          // writer default. Caller annotates the unit separately.
          return v.toString();
        }
        if (logicalName === 'DECIMAL') return Number(v) / 10 ** (scale || 0);
        return v > BigInt(Number.MAX_SAFE_INTEGER) ? v.toString() : Number(v);
      }
      case 'FLOAT': return view.getFloat32(0, true);
      case 'DOUBLE': return view.getFloat64(0, true);
      case 'INT96': return `INT96(${[...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')})`;
      default: {
        if (logicalName === 'DECIMAL') {
          // BYTE_ARRAY / FIXED_LEN_BYTE_ARRAY decimals are big-endian
          // two's-complement unscaled integers.
          let v = 0n;
          for (const b of bytes) v = (v << 8n) | BigInt(b);
          if (bytes[0] & 0x80) v -= 1n << BigInt(bytes.length * 8);
          return Number(v) / 10 ** (scale || 0);
        }
        const text = asText(bytes);
        return text.length > 80 ? `${text.slice(0, 80)}…` : text;
      }
    }
  } catch { return '(undecodable bytes)'; }
}

function logicalOf(element) {
  const logical = get(element, 10);
  if (logical instanceof Map) {
    for (const [id, body] of logical) {
      const name = LOGICAL[id] || `LOGICAL_${id}`;
      let detail = '';
      if (name === 'DECIMAL' && body instanceof Map) detail = `(${get(body, 2)},${get(body, 1)})`;
      if (name === 'INTEGER' && body instanceof Map) detail = `(${get(body, 1)}-bit ${get(body, 2) ? 'signed' : 'unsigned'})`;
      if ((name === 'TIMESTAMP' || name === 'TIME') && body instanceof Map) {
        const unit = get(body, 2);
        const unitName = unit instanceof Map ? ({ 1: 'MILLIS', 2: 'MICROS', 3: 'NANOS' })[[...unit.keys()][0]] || '' : '';
        detail = `(${unitName}${get(body, 1) ? ', UTC' : ''})`;
      }
      return { name, label: name + detail, scale: name === 'DECIMAL' && body instanceof Map ? get(body, 1) : undefined };
    }
  }
  const converted = get(element, 6);
  if (converted != null) {
    const name = CONVERTED[converted] || `CONVERTED_${converted}`;
    return { name: name === 'UTF8' ? 'STRING' : name, label: name, scale: get(element, 7) };
  }
  return { name: null, label: null, scale: get(element, 7) };
}

// Build the schema tree from the flat SchemaElement list (pre-order).
function buildSchema(elements) {
  let idx = 0;
  const build = () => {
    if (idx >= elements.length) return null;
    const el = elements[idx++];
    const numChildren = asNum(get(el, 5)) || 0;
    const logical = logicalOf(el);
    const node = {
      name: asText(get(el, 4)) || '(unnamed)',
      physicalType: get(el, 1) != null ? PHYSICAL_TYPES[get(el, 1)] || `TYPE_${get(el, 1)}` : null,
      repetition: get(el, 3) != null ? REPETITION[get(el, 3)] : null,
      logicalType: logical.label,
      logicalName: logical.name,
      scale: logical.scale,
      typeLength: asNum(get(el, 2)),
      children: [],
    };
    for (let i = 0; i < numChildren; i += 1) {
      const child = build();
      if (child) node.children.push(child);
    }
    return node;
  };
  return elements.length ? build() : null;
}

function leafPaths(node, prefix = [], out = []) {
  if (!node) return out;
  const path = prefix.length || node.children.length ? [...prefix, node.name] : [node.name];
  if (!node.children.length) { out.push({ path: path.slice(1).join('.') || node.name, node }); return out; }
  for (const child of node.children) leafPaths(child, path, out);
  return out;
}

/**
 * Inspect a Parquet file held in an ArrayBuffer/Uint8Array.
 * Returns { ok, error?, ...metadata }. Never throws on bad input.
 */
export function inspectParquet(buffer) {
  try {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (bytes.length > MAX_PARQUET_BYTES) {
      return { ok: false, error: `File is ${(bytes.length / 1048576).toFixed(1)} MB; the in-browser cap is ${MAX_PARQUET_BYTES / 1048576} MB. Inspect a smaller file or one row-group sample — the footer alone would be enough, but browsers should not hold whole production files in memory.` };
    }
    if (bytes.length < 12) return { ok: false, error: 'File is too small to be Parquet (minimum 12 bytes: two PAR1 magics + footer length).' };
    const magic = (off) => String.fromCharCode(...bytes.slice(off, off + 4));
    if (magic(0) !== 'PAR1' || magic(bytes.length - 4) !== 'PAR1') {
      const head = magic(0);
      return { ok: false, error: `Missing PAR1 magic (file starts with "${head.replace(/[^\x20-\x7e]/g, '·')}"). This is not a Parquet file — check it is not CSV/JSON/Avro with a .parquet name, and that the download was not truncated.` };
    }
    const footerLen = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(bytes.length - 8, true);
    if (footerLen === 0 || footerLen > MAX_FOOTER_BYTES || footerLen > bytes.length - 12) {
      return { ok: false, error: `Footer length field says ${footerLen.toLocaleString()} bytes, which does not fit this ${bytes.length.toLocaleString()}-byte file. The file is truncated or the footer is encrypted (encrypted footers cannot be inspected without keys).` };
    }
    const footerBytes = bytes.slice(bytes.length - 8 - footerLen, bytes.length - 8);
    const meta = new Reader(footerBytes).struct();
    const schemaElements = get(meta, 2) || [];
    const schema = buildSchema(schemaElements);
    const leaves = leafPaths(schema);
    const leafByPath = new Map(leaves.map((l) => [l.path, l.node]));

    const rowGroups = (get(meta, 4) || []).map((rg, rgIndex) => {
      const columns = (get(rg, 1) || []).map((chunk) => {
        const md = get(chunk, 3) || new Map();
        const path = (get(md, 3) || []).map(asText).join('.');
        const physicalType = PHYSICAL_TYPES[get(md, 1)] || `TYPE_${get(md, 1)}`;
        const leaf = leafByPath.get(path);
        const stats = get(md, 12);
        let statistics = null;
        if (stats instanceof Map) {
          const maxRaw = get(stats, 5) ?? get(stats, 1);
          const minRaw = get(stats, 6) ?? get(stats, 2);
          statistics = {
            min: decodeStatValue(minRaw, physicalType, leaf?.logicalName, leaf?.scale),
            max: decodeStatValue(maxRaw, physicalType, leaf?.logicalName, leaf?.scale),
            nullCount: asNum(get(stats, 3)),
            distinctCount: asNum(get(stats, 4)),
            legacyMinMax: get(stats, 5) == null && get(stats, 1) != null,
          };
        }
        const uncompressed = asNum(get(md, 6)) || 0;
        const compressed = asNum(get(md, 7)) || 0;
        return {
          path, physicalType,
          codec: CODECS[get(md, 4)] || `CODEC_${get(md, 4)}`,
          encodings: (get(md, 2) || []).map((e) => ENCODINGS[e] || `ENCODING_${e}`),
          numValues: asNum(get(md, 5)),
          uncompressedBytes: uncompressed,
          compressedBytes: compressed,
          compressionRatio: compressed ? uncompressed / compressed : null,
          dictionaryPageOffset: asNum(get(md, 11)),
          dataPageOffset: asNum(get(md, 9)),
          statistics,
        };
      });
      return {
        index: rgIndex,
        numRows: asNum(get(rg, 3)),
        totalByteSize: asNum(get(rg, 2)),
        totalCompressedSize: asNum(get(rg, 6)),
        columns,
      };
    });

    const keyValues = (get(meta, 5) || []).map((kv) => ({ key: asText(get(kv, 1)), value: asText(get(kv, 2)) }));
    const totalCompressed = rowGroups.reduce((s, rg) => s + rg.columns.reduce((a, c) => a + (c.compressedBytes || 0), 0), 0);
    const totalUncompressed = rowGroups.reduce((s, rg) => s + rg.columns.reduce((a, c) => a + (c.uncompressedBytes || 0), 0), 0);
    const codecs = [...new Set(rowGroups.flatMap((rg) => rg.columns.map((c) => c.codec)))];
    const warnings = [];
    if (rowGroups.some((rg) => rg.columns.some((c) => !c.statistics))) warnings.push('Some column chunks have no statistics — predicate pushdown / row-group pruning cannot skip them; check the writer settings (statistics enabled?).');
    if (rowGroups.some((rg) => rg.columns.some((c) => c.statistics?.legacyMinMax))) warnings.push('Some statistics use the legacy min/max fields (pre-2.0 writers, possibly truncated/sort-order-unsafe for strings) — treat those bounds as approximate.');
    if (codecs.includes('LZO')) warnings.push('LZO codec: many readers need a separate LZO library (licensing) — a common reason a file opens in Spark but not elsewhere.');
    if (leaves.some((l) => l.node.physicalType === 'INT96')) warnings.push('INT96 timestamps detected (legacy Impala/Hive) — several modern readers reject or misread them; rewrite as INT64 TIMESTAMP.');

    return {
      ok: true,
      fileBytes: bytes.length,
      footerBytes: footerLen,
      version: asNum(get(meta, 1)),
      numRows: asNum(get(meta, 3)),
      createdBy: asText(get(meta, 6)),
      schema, leaves: leaves.map((l) => ({ path: l.path, physicalType: l.node.physicalType, logicalType: l.node.logicalType, repetition: l.node.repetition })),
      rowGroups, keyValues, codecs,
      totalCompressed, totalUncompressed,
      warnings,
    };
  } catch (e) {
    return { ok: false, error: `Could not parse the footer: ${e.message}` };
  }
}

// ---- Synthetic sample file (clearly labelled; metadata only) ----
// Builds a structurally valid PAR1 container whose footer describes a
// small orders table. Data pages are placeholder bytes — the inspector
// reads only the footer, and the UI says so.
function encodeVarint(n) {
  let v = BigInt(n);
  const out = [];
  do { let b = Number(v & 0x7fn); v >>= 7n; if (v) b |= 0x80; out.push(b); } while (v);
  return out;
}
const zz = (n) => encodeVarint((BigInt(n) << 1n) ^ (BigInt(n) >> 63n));
function fieldHead(delta, type) { return [(delta << 4) | type]; }
function encStruct(fields) {
  // fields: [id, type, encodedBytes[]] sorted by id
  const out = [];
  let last = 0;
  for (const [id, type, body] of fields) {
    out.push(...fieldHead(id - last, type), ...body);
    last = id;
  }
  out.push(0);
  return out;
}
const encI32 = (n) => zz(n);
const encI64 = (n) => zz(n);
const encBin = (bytes) => [...encodeVarint(bytes.length), ...bytes];
const encStr = (s) => encBin([...new TextEncoder().encode(s)]);
const encList = (elemType, items) => [
  ...((items.length < 15 ? [(items.length << 4) | elemType] : [0xf0 | elemType, ...encodeVarint(items.length)])),
  ...items.flat(),
];

export function buildSampleParquet() {
  const schemaEl = (name, type, repetition, converted) => encStruct([
    ...(type != null ? [[1, CT.I32, encI32(type)]] : []),
    ...(repetition != null ? [[3, CT.I32, encI32(repetition)]] : []),
    [4, CT.BINARY, encStr(name)],
    ...(converted != null ? [[6, CT.I32, encI32(converted)]] : []),
  ]);
  const root = encStruct([[4, CT.BINARY, encStr('schema')], [5, CT.I32, encI32(4)]]);
  const schema = [
    root,
    schemaEl('order_id', 2, 0, null),          // INT64 REQUIRED
    schemaEl('customer', 6, 1, 0),            // BYTE_ARRAY OPTIONAL UTF8
    schemaEl('amount', 5, 1, null),           // DOUBLE OPTIONAL
    schemaEl('order_date', 1, 1, 6),          // INT32 OPTIONAL DATE
  ];
  const statBytes = {
    i64: (n) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigInt64(0, BigInt(n), true); return [...b]; },
    f64: (n) => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, n, true); return [...b]; },
    i32: (n) => { const b = new Uint8Array(4); new DataView(b.buffer).setInt32(0, n, true); return [...b]; },
    str: (s) => [...new TextEncoder().encode(s)],
  };
  const column = (type, path, codec, numValues, uncomp, comp, min, max, nulls) => encStruct([
    [3, CT.STRUCT, encStruct([
      [1, CT.I32, encI32(type)],
      [2, CT.LIST, encList(CT.I32, [encI32(0), encI32(3), encI32(8)])],
      [3, CT.LIST, encList(CT.BINARY, [encStr(path)])],
      [4, CT.I32, encI32(codec)],
      [5, CT.I64, encI64(numValues)],
      [6, CT.I64, encI64(uncomp)],
      [7, CT.I64, encI64(comp)],
      [9, CT.I64, encI64(4)],
      [12, CT.STRUCT, encStruct([
        [3, CT.I64, encI64(nulls)],
        [5, CT.BINARY, encBin(max)],
        [6, CT.BINARY, encBin(min)],
      ])],
    ])],
  ]);
  const rowGroup = encStruct([
    [1, CT.LIST, encList(CT.STRUCT, [
      column(2, 'order_id', 6, 3, 96, 61, statBytes.i64(1001), statBytes.i64(1003), 0),
      column(6, 'customer', 6, 3, 88, 54, statBytes.str('alice'), statBytes.str('carol'), 0),
      column(5, 'amount', 6, 3, 72, 49, statBytes.f64(19.99), statBytes.f64(249.5), 1),
      column(1, 'order_date', 1, 3, 60, 38, statBytes.i32(20500), statBytes.i32(20502), 0),
    ])],
    [2, CT.I64, encI64(316)],
    [3, CT.I64, encI64(3)],
    [6, CT.I64, encI64(202)],
  ]);
  const meta = encStruct([
    [1, CT.I32, encI32(1)],
    [2, CT.LIST, encList(CT.STRUCT, schema)],
    [3, CT.I64, encI64(3)],
    [4, CT.LIST, encList(CT.STRUCT, [rowGroup])],
    [5, CT.LIST, encList(CT.STRUCT, [encStruct([[1, CT.BINARY, encStr('sample')], [2, CT.BINARY, encStr('synthetic footer-only sample from DataEngineer Hub')]])])],
    [6, CT.BINARY, encStr('dataengineerhub sample writer (synthetic)')],
  ]);
  const magic = [0x50, 0x41, 0x52, 0x31];
  const placeholderPages = new Array(202).fill(0);
  const lenBytes = [meta.length & 0xff, (meta.length >> 8) & 0xff, (meta.length >> 16) & 0xff, (meta.length >> 24) & 0xff];
  return new Uint8Array([...magic, ...placeholderPages, ...meta, ...lenBytes, ...magic]);
}
