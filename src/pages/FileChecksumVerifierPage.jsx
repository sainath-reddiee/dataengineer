// src/pages/FileChecksumVerifierPage.jsx (Batch T4 · L4)
import { useMemo, useState } from 'react';
import { FileCheck2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls, btnCls } from '@/components/tools/ToolWidgets';
import { ALGORITHMS, bytesToHex, compareHashes, detectAlgorithm, formatManifest, parseManifest, verifyManifest } from '@/lib/tools/checksum';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Is my file uploaded anywhere?', a: 'No. Hashing uses the browser\'s WebCrypto API (crypto.subtle.digest) on your device. The file is read into memory locally and never sent over the network — which is the point of verifying a sensitive data drop here instead of on an upload site.' },
  { q: 'Which algorithms are supported?', a: 'SHA-256, SHA-384, SHA-512 and SHA-1 via WebCrypto. MD5 is recognised when you paste an expected hash, but browsers cannot compute MD5 through WebCrypto, so the tool says so instead of faking it — use md5sum locally for legacy manifests, and prefer SHA-256 for anything new.' },
  { q: 'What is manifest mode?', a: 'For multi-file drops: paste a sha256sum-style manifest (hash, two spaces, filename), select all the files, and get per-file ok / mismatch / missing / extra verdicts. You can also generate a manifest from selected files to send with your own drop.' },
  { q: 'The hash mismatched — is the file corrupt?', a: 'Not necessarily. Check you hashed the same artefact (compressed vs extracted), the same algorithm, and that line-ending conversion did not rewrite a text file in transit. A mismatch on a binary file with the right algorithm means re-download or re-export; do not load it.' },
  { q: 'How large a file can I verify?', a: 'WebCrypto digests the whole buffer in memory, so very large files (multiple GB) can strain the tab. For those, sha256sum on the command line streams properly. For typical CSV/Parquet drops this is fine.' },
  { q: 'SHA-1 or MD5 for integrity?', a: 'Neither for anything adversarial — both are broken for collision resistance. For accidental-corruption detection they still work, but SHA-256 costs nothing extra here and is what new manifests should use.' },
];

const PRESETS = [
  { label: 'Verify one file', v: { mode: 'single', algorithm: 'sha256', expected: '', manifest: '' } },
  { label: 'Verify a manifest', v: { mode: 'manifest', algorithm: 'sha256', expected: '', manifest: '# paste your sha256sum manifest, then select the files\n# e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  empty.txt' } },
  { label: 'Generate a manifest', v: { mode: 'generate', algorithm: 'sha256', expected: '', manifest: '' } },
];

export default function FileChecksumVerifierPage() {
  const [v, setV] = useState(PRESETS[0].v);
  const [computed, setComputed] = useState([]);
  const [hashing, setHashing] = useState(false);
  const [hashError, setHashError] = useState('');
  useToolExample('file-checksum-verifier', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));

  const expectedAlgo = detectAlgorithm(v.expected);
  const single = useMemo(() => {
    if (v.mode !== 'single' || !computed.length || !v.expected.trim()) return null;
    return compareHashes(v.expected, computed[0].hash);
  }, [v, computed]);
  const manifestCheck = useMemo(() => {
    if (v.mode !== 'manifest') return null;
    const parsed = parseManifest(v.manifest);
    return { ...parsed, ...(computed.length ? verifyManifest(parsed.entries, computed) : { results: [], summary: null }) };
  }, [v, computed]);

  async function onFiles(fileList) {
    const files = [...(fileList || [])];
    if (!files.length) return;
    const algo = ALGORITHMS[v.algorithm];
    if (!algo?.webCrypto) { setHashError(`${algo?.label || v.algorithm} cannot be computed with WebCrypto. Pick SHA-256, or use a local tool for MD5.`); return; }
    setHashing(true); setHashError('');
    try {
      const out = [];
      for (const file of files) {
        const digest = await crypto.subtle.digest(algo.webCrypto, await file.arrayBuffer());
        out.push({ file: file.name, size: file.size, hash: bytesToHex(digest) });
      }
      setComputed(out);
    } catch {
      setHashError('Hashing failed — the file may be too large for in-memory digest. Use sha256sum locally for multi-GB files.');
    } finally { setHashing(false); }
  }

  return (
    <ToolPageShell
      slug="file-checksum-verifier"
      name="File Checksum Verifier"
      seoTitle="SHA-256 Checksum Verifier Online — No Upload, Manifest Mode"
      seoDescription="Verify file checksums in your browser with WebCrypto: single-file SHA-256/384/512/SHA-1 checks, sha256sum manifest verification, and manifest generation. Nothing is uploaded."
      keywords="verify sha256 checksum online no upload, sha256sum manifest verify, file hash checker browser"
      icon={FileCheck2}
      intro="A data drop is not loaded until its hashes check out. Drop files here to hash them locally with WebCrypto — nothing is uploaded — compare against an expected hash, verify a whole sha256sum manifest at once, or generate the manifest to send with your own delivery."
      guide={[
        { h: 'Integrity checks belong before the load, not after', p: [
          'Truncated transfers, partial S3 uploads and line-ending rewrites all produce files that load successfully and answer queries wrongly. A checksum manifest turns "the file arrived" into "the file arrived intact": the sender hashes, the receiver verifies, and a mismatch stops the pipeline before bad data reaches a mart. That is why manifest mode reports missing and extra files as well as mismatches — a drop with the right hashes but the wrong file set is still the wrong drop.',
          'Doing this in the browser matters for the files data engineers actually move: customer extracts and finance drops that should not be uploaded to a random hash website. WebCrypto computes SHA-256 locally at native speed; the trade-off is memory, since the digest reads the whole file, so multi-GB artefacts still belong to sha256sum on the command line.',
        ] },
        { h: 'Choosing and reading hashes honestly', p: [
          'SHA-256 is the default for new manifests. SHA-1 and MD5 still detect accidental corruption but are broken against deliberate tampering, and MD5 cannot even be computed through WebCrypto — this tool recognises an MD5 expected hash and tells you to verify it locally rather than pretending. When a hash mismatches, check artefact identity first (compressed vs extracted, same algorithm) before declaring corruption.',
        ], list: [
          'Manifest format: hash, two spaces, filename — sha256sum -c compatible.',
          'Extra files in the folder are flagged, not ignored.',
          'Case and spacing in pasted hashes are normalised before comparison.',
          'Generate mode produces the manifest to ship with your drop.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => { setV(p.v); setComputed([]); }} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Files</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Mode" value={v.mode} onChange={set('mode')}>
                <option value="single">Verify one file</option>
                <option value="manifest">Verify a manifest</option>
                <option value="generate">Generate a manifest</option>
              </SelectField>
              <SelectField label="Algorithm" value={v.algorithm} onChange={set('algorithm')}>
                <option value="sha256">SHA-256</option>
                <option value="sha512">SHA-512</option>
                <option value="sha384">SHA-384</option>
                <option value="sha1">SHA-1 (legacy)</option>
                <option value="md5">MD5 (not computable in browser)</option>
              </SelectField>
            </div>
            <label className="block">
              <span className="text-sm font-medium text-ink">{v.mode === 'single' ? 'File to hash' : 'Files to hash'}</span>
              <input className={inputCls} type="file" multiple={v.mode !== 'single'} onChange={(e) => onFiles(e.target.files)} />
              <span className="mt-0.5 block text-xs text-ink-faint">Read locally via WebCrypto. Nothing is uploaded.</span>
            </label>
            {v.mode === 'single' && (
              <Field label="Expected hash" value={v.expected} onChange={set('expected')}
                hint={v.expected.trim() ? (expectedAlgo ? `Detected: ${ALGORITHMS[expectedAlgo].label}` : 'Not a recognised hash length') : 'Paste the hash from the sender'} />
            )}
            {v.mode === 'manifest' && (
              <label className="block">
                <span className="text-sm font-medium text-ink">Manifest (sha256sum format)</span>
                <textarea className={inputCls} rows={8} value={v.manifest} onChange={set('manifest')} spellCheck={false} />
              </label>
            )}
            <PrivacyNote>files are hashed on your device with WebCrypto and never leave it.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Result</h2>
            <ErrorBox errors={hashError ? [hashError] : []} />
            {hashing && <p className="text-sm text-ink-muted">Hashing…</p>}
            {!computed.length && !hashing && <p className="text-sm text-ink-muted">Select file(s) to compute {ALGORITHMS[v.algorithm]?.label} hashes.</p>}
            {computed.length > 0 && (
              <ul className="space-y-2 text-sm text-ink-muted">
                {computed.map((c) => (
                  <li key={c.file} className="rounded-xl border border-paper-600 bg-paper p-3">
                    <span className="font-medium text-ink">{c.file}</span> · {c.size.toLocaleString()} bytes
                    <span className="block break-all font-mono text-xs">{c.hash}</span>
                  </li>
                ))}
              </ul>
            )}
            {single && (
              <p className={`rounded-xl border p-4 text-sm font-semibold ${single.match ? 'border-rust-200 bg-rust-50 text-ink' : 'border-rust-300 bg-rust-50 text-rust-700'}`}>
                {single.match ? '✓ Match — the file is intact.' : `✗ No match (${single.reason}). Do not load this file until the sender re-issues it.`}
              </p>
            )}
            {manifestCheck && (
              <>
                <ErrorBox errors={manifestCheck.errors} />
                {manifestCheck.summary && (
                  <p className="text-sm text-ink-muted">
                    {manifestCheck.summary.ok}/{manifestCheck.summary.total} ok · {manifestCheck.summary.mismatch} mismatch ·{' '}
                    {manifestCheck.summary.missing} missing · {manifestCheck.summary.extra} extra
                    {manifestCheck.summary.allOk ? ' — drop verified.' : ''}
                  </p>
                )}
                <ul className="space-y-1 text-sm text-ink-muted">
                  {manifestCheck.results.map((r) => (
                    <li key={r.file + r.status}><span className="font-mono text-ink">{r.status.toUpperCase()}</span> {r.file}</li>
                  ))}
                </ul>
              </>
            )}
            {v.mode === 'generate' && computed.length > 0 && (
              <CodeBlock code={formatManifest(computed, v.algorithm)} filename="manifest.txt" />
            )}
            {computed.length > 0 && (
              <button type="button" className={btnCls} onClick={() => setComputed([])}>Clear files</button>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/parquet-file-inspector', label: 'Parquet File Inspector', why: 'inspect the verified file before loading' },
          { href: '/tools/csv-json-data-profiler', label: 'CSV / JSON Data Profiler', why: 'profile the drop once integrity checks pass' },
          { href: '/how-to/how-to-automate-ingestion-with-snowpipe-in-snowflake', label: 'Automate ingestion with Snowpipe', why: 'where verified files get loaded' },
          { href: '/tools/synthetic-test-data-generator', label: 'Synthetic Test Data Generator', why: 'safe fixtures with known hashes for tests' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
