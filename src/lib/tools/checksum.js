// File checksum verifier — pure helpers. The page hashes files with
// WebCrypto (crypto.subtle.digest); everything testable without a browser
// lives here: algorithm detection, hash comparison, manifest parsing and
// manifest-vs-computed verification. MD5 is recognised for comparison but
// WebCrypto cannot compute it, and the UI says so rather than faking it.

export const ALGORITHMS = {
  md5: { hexLength: 32, webCrypto: null, label: 'MD5' },
  sha1: { hexLength: 40, webCrypto: 'SHA-1', label: 'SHA-1' },
  sha256: { hexLength: 64, webCrypto: 'SHA-256', label: 'SHA-256' },
  sha384: { hexLength: 96, webCrypto: 'SHA-384', label: 'SHA-384' },
  sha512: { hexLength: 128, webCrypto: 'SHA-512', label: 'SHA-512' },
};

export function normalizeHash(raw) {
  return String(raw || '').trim().toLowerCase().replace(/^0x/, '').replace(/[\s:-]/g, '');
}

export function detectAlgorithm(raw) {
  const h = normalizeHash(raw);
  if (!/^[0-9a-f]+$/.test(h)) return null;
  return Object.keys(ALGORITHMS).find((a) => ALGORITHMS[a].hexLength === h.length) || null;
}

// Length-aware comparison that does not short-circuit on first difference.
export function compareHashes(expected, actual) {
  const e = normalizeHash(expected);
  const a = normalizeHash(actual);
  if (!e || !a) return { match: false, reason: 'missing' };
  if (!/^[0-9a-f]+$/.test(e) || !/^[0-9a-f]+$/.test(a)) return { match: false, reason: 'not-hex' };
  if (e.length !== a.length) return { match: false, reason: 'length', expectedAlgorithm: detectAlgorithm(e), actualAlgorithm: detectAlgorithm(a) };
  let diff = 0;
  for (let i = 0; i < e.length; i++) diff |= e.charCodeAt(i) ^ a.charCodeAt(i);
  return { match: diff === 0, reason: diff === 0 ? 'match' : 'mismatch', algorithm: detectAlgorithm(e) };
}

export function bytesToHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Manifest lines in sha256sum format ("<hash>  <file>", "<hash> *<file>"),
// BSD format ("SHA256 (file) = hash"), or CSV ("file,hash").
export function parseManifest(text) {
  const entries = [];
  const errors = [];
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    let m = line.match(/^([0-9a-fA-F]{32,128})\s+\*?(.+)$/);
    if (m) { entries.push({ file: m[2].trim(), hash: normalizeHash(m[1]), algorithm: detectAlgorithm(m[1]) }); continue; }
    m = line.match(/^(MD5|SHA1|SHA256|SHA384|SHA512)\s*\((.+)\)\s*=\s*([0-9a-fA-F]+)$/i);
    if (m) { entries.push({ file: m[2].trim(), hash: normalizeHash(m[3]), algorithm: m[1].toLowerCase() }); continue; }
    m = line.match(/^([^,]+),\s*([0-9a-fA-F]{32,128})$/);
    if (m) { entries.push({ file: m[1].trim(), hash: normalizeHash(m[2]), algorithm: detectAlgorithm(m[2]) }); continue; }
    errors.push(`Could not parse manifest line: "${line.slice(0, 60)}"`);
  }
  return { entries, errors };
}

const baseName = (p) => String(p).split(/[\\/]/).pop();

// computed: [{file, hash}] from the page's WebCrypto pass.
export function verifyManifest(entries, computed) {
  const byBase = new Map(computed.map((c) => [baseName(c.file), c]));
  const results = entries.map((e) => {
    const hit = byBase.get(baseName(e.file));
    if (!hit) return { file: e.file, status: 'missing', expected: e.hash };
    const cmp = compareHashes(e.hash, hit.hash);
    return { file: e.file, status: cmp.match ? 'ok' : 'mismatch', expected: e.hash, actual: normalizeHash(hit.hash) };
  });
  const manifestBases = new Set(entries.map((e) => baseName(e.file)));
  const extra = computed.filter((c) => !manifestBases.has(baseName(c.file)))
    .map((c) => ({ file: c.file, status: 'extra', actual: normalizeHash(c.hash) }));
  const all = [...results, ...extra];
  return {
    results: all,
    summary: {
      total: entries.length,
      ok: all.filter((r) => r.status === 'ok').length,
      mismatch: all.filter((r) => r.status === 'mismatch').length,
      missing: all.filter((r) => r.status === 'missing').length,
      extra: extra.length,
      allOk: entries.length > 0 && all.every((r) => r.status === 'ok'),
    },
  };
}

export function formatManifest(computed, algorithm = 'sha256') {
  return computed.map((c) => `${normalizeHash(c.hash)}  ${baseName(c.file)}`).join('\n')
    + (computed.length ? `\n# ${algorithm} manifest — verify with: ${algorithm}sum -c manifest.txt` : '');
}
