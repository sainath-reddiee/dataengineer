// src/pages/JwtBase64DecoderPage.jsx
// JWT decoder and Base64 / Base64URL encoder-decoder. Fully client-side, no signature verification.
import { useMemo, useState } from 'react';
import { FileJson, AlertTriangle } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import useToolExample from '@/hooks/useToolExample';

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzEyMyIsImlzcyI6Imh0dHBzOi8vYXV0aC5leGFtcGxlLmNvbSIsImF1ZCI6ImRhdGEtYXBpIiwiaWF0IjoxNzY3MjI1NjAwLCJleHAiOjE3NjcyMjkyMDAsInNjb3BlIjoicmVhZDpvcmRlcnMifQ.c2lnbmF0dXJlLXBsYWNlaG9sZGVy';

const FAQ = [
  {
    q: 'Is it safe to paste a JWT into this tool?',
    a: 'Decoding happens entirely in your browser; the token is not sent to any server. Even so, treat tokens as credentials. A valid access token lets anyone use the API until it expires, so avoid pasting live production tokens into any online tool, and prefer tokens from a test environment.',
  },
  {
    q: 'Does this verify the JWT signature?',
    a: 'No. It only decodes the header and payload, which are Base64URL-encoded JSON and are not encrypted. A decoded token proves nothing about authenticity. Always verify the signature, issuer, audience and expiry on the server with a vetted library and the correct key.',
  },
  {
    q: 'What is the difference between Base64 and Base64URL?',
    a: 'Base64URL replaces + with - and / with _ and usually drops the = padding so the value is safe in URLs and filenames. JWTs always use Base64URL. Standard Base64 is common in email, data URIs, Kafka message keys and API payloads.',
  },
  {
    q: 'Is Base64 encryption?',
    a: 'No. Base64 is a reversible encoding with no key, used to carry binary data through text channels. Anyone can decode it. Never use it to hide secrets, and do not log Base64-encoded credentials.',
  },
  {
    q: 'What do exp, iat and nbf mean?',
    a: 'They are standard registered claims holding Unix time in seconds. exp is when the token expires, iat is when it was issued, and nbf is the earliest time it is valid. This tool converts them to UTC and tells you whether the token is currently expired.',
  },
];

function b64urlToBytes(str) {
  const clean = str.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
  const bin = atob(padded);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
const decodeUtf8 = (bytes) => new TextDecoder('utf-8', { fatal: true }).decode(bytes);
function bytesToB64(bytes) {
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
}

function decodeJwt(token) {
  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    throw new Error(parts.length === 5 ? 'This looks like an encrypted JWE token (5 parts). Its payload cannot be decoded without the key.' : 'A JWT has three dot-separated parts: header.payload.signature.');
  }
  const header = JSON.parse(decodeUtf8(b64urlToBytes(parts[0])));
  const payload = JSON.parse(decodeUtf8(b64urlToBytes(parts[1])));
  return { header, payload, signature: parts[2] };
}

const CLAIMS = {
  iss: 'Issuer', sub: 'Subject', aud: 'Audience', jti: 'Token ID',
  exp: 'Expires at', iat: 'Issued at', nbf: 'Not valid before',
};

function when(sec) {
  if (typeof sec !== 'number') return null;
  return new Date(sec * 1000).toISOString().replace('.000Z', 'Z');
}

export default function JwtBase64DecoderPage() {
  // Defaults must match the shell's worked example (base64-text in
  // toolArticleLinks: "Base64-encode a label", already filled in,
  // URL-safe on). The registry calls the tab "base64"; this page's
  // tab id is "b64" — normalize so ?ex=base64-text (Reload this
  // example) selects a real panel instead of blanking both.
  const [tab, setTab] = useState('b64');
  const [token, setToken] = useState(SAMPLE_JWT);
  const [text, setText] = useState('data-engineer-hub');
  const [urlSafe, setUrlSafe] = useState(true);
  const [mode, setMode] = useState('encode');
  useToolExample('jwt-base64-decoder', {
    tab: (v) => setTab(v === 'base64' ? 'b64' : v),
    text: setText, mode: setMode, urlSafe: setUrlSafe,
  });

  const jwt = useMemo(() => {
    if (!token.trim()) return null;
    try { return { ok: true, ...decodeJwt(token) }; } catch (e) { return { ok: false, error: e.message }; }
  }, [token]);

  const b64 = useMemo(() => {
    try {
      if (mode === 'encode') {
        let out = bytesToB64(new TextEncoder().encode(text));
        if (urlSafe) out = out.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        return { ok: true, value: out };
      }
      return { ok: true, value: decodeUtf8(b64urlToBytes(text)) };
    } catch {
      return { ok: false, error: 'Input is not valid Base64 or does not decode to UTF-8 text.' };
    }
  }, [text, mode, urlSafe]);

  const now = Math.floor(Date.now() / 1000);
  const p = jwt?.ok ? jwt.payload : null;
  const expired = p && typeof p.exp === 'number' ? p.exp < now : null;
  const notYet = p && typeof p.nbf === 'number' ? p.nbf > now : false;

  return (
    <ToolPageShell
      slug="jwt-base64-decoder"
      name="JWT and Base64 Decoder"
      seoTitle="JWT Decoder & Base64 Encoder/Decoder 2026 - Client-Side, No Upload"
      seoDescription="Free JWT decoder and Base64 / Base64URL encoder and decoder. See header, payload and exp, iat, nbf claims as UTC dates and an expired flag. Runs in your browser, no upload, no signature verification."
      keywords="jwt decoder, decode jwt online, base64 decode, base64 encode, base64url, jwt exp claim, jwt expiry checker"
      icon={FileJson}
      intro="Decode a JSON Web Token to inspect its header, payload and time claims, or encode and decode Base64 and Base64URL text. Everything runs in your browser. This tool reads tokens; it does not verify signatures."
      guide={[
        {
          h: 'What is inside a JWT',
          p: [
            'A JWT is three Base64URL segments joined by dots: a header naming the signing algorithm, a payload of claims, and a signature. The header and payload are plain JSON, readable by anyone who holds the token. Only the signature, checked with the right key, shows the contents were issued by a trusted party and not altered.',
            'The registered time claims exp, nbf and iat are Unix timestamps in seconds. When a pipeline rejects a token, compare exp to the current UTC time first; clock skew between services of even a minute is a common cause of intermittent 401 errors.',
          ],
        },
        {
          h: 'Where data engineers meet these formats',
          p: ['Base64 and JWTs turn up whenever services hand data to pipelines.'],
          list: [
            'API ingestion: bearer tokens for REST sources, and expiry handling in long-running extracts.',
            'Event data: Base64 payloads in Kafka, Pub/Sub, Kinesis and webhook bodies.',
            'Warehouse auth: key-pair and OAuth flows for Snowflake, Databricks and BigQuery produce signed JWTs.',
            'Secrets in config: Kubernetes secrets are Base64 encoded, not encrypted.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-5 space-y-4">
        <div className="flex gap-2" role="tablist">
          {[['jwt', 'JWT decoder'], ['b64', 'Base64 / Base64URL']].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`px-4 py-2 rounded-lg text-sm border ${tab === k ? 'bg-cyan-600 border-cyan-500 text-white' : 'bg-slate-900 border-slate-700 text-gray-300'}`}>
              {l}
            </button>
          ))}
        </div>

        {tab === 'jwt' && (
          <div className="space-y-4">
            <p className="flex gap-2 text-xs text-amber-300"><AlertTriangle className="w-4 h-4 shrink-0" />Tokens are credentials. Prefer test-environment tokens. Nothing here is sent to a server, and the signature is not verified.</p>
            <label className="block">
              <span className="text-sm text-gray-300">Encoded token</span>
              <textarea value={token} onChange={(e) => setToken(e.target.value)} rows={4} spellCheck={false} className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-cyan-200 px-3 py-2 font-mono text-xs break-all" />
            </label>
            {jwt && !jwt.ok && <p className="text-sm text-red-400">{jwt.error}</p>}
            {jwt && jwt.ok && (
              <div className="space-y-4">
                {jwt.header.alg === 'none' && <p className="text-sm text-red-400">alg is "none": this token is unsigned and must never be trusted.</p>}
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-white mb-1">Header</h2>
                    <pre className="bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs font-mono text-gray-200 overflow-x-auto">{JSON.stringify(jwt.header, null, 2)}</pre>
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-white mb-1">Payload</h2>
                    <pre className="bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs font-mono text-gray-200 overflow-x-auto">{JSON.stringify(jwt.payload, null, 2)}</pre>
                  </div>
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white mb-2">Registered claims</h2>
                  <table className="w-full text-sm text-left text-gray-300">
                    <tbody>
                      {Object.entries(CLAIMS).filter(([k]) => p[k] !== undefined).map(([k, label]) => (
                        <tr key={k} className="border-b border-slate-800 align-top">
                          <td className="py-2 pr-3 font-mono text-cyan-200">{k}</td>
                          <td className="py-2 pr-3 text-gray-400">{label}</td>
                          <td className="py-2 font-mono text-xs break-all">
                            {['exp', 'iat', 'nbf'].includes(k) ? `${p[k]}  (${when(p[k]) || 'not a number'})` : JSON.stringify(p[k])}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {expired !== null && (
                    <p className={`mt-2 text-sm ${expired ? 'text-red-400' : 'text-green-400'}`}>
                      {expired ? `Expired ${Math.max(now - p.exp, 0).toLocaleString()} seconds ago (compared with your device clock).` : `Not expired; ${(p.exp - now).toLocaleString()} seconds remain on your device clock.`}
                    </p>
                  )}
                  {notYet && <p className="mt-1 text-sm text-amber-300">Not valid yet: nbf is in the future.</p>}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'b64' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3 items-center">
              {[['encode', 'Encode text'], ['decode', 'Decode Base64']].map(([k, l]) => (
                <button key={k} onClick={() => setMode(k)} className={`px-3 py-1.5 rounded-lg text-sm border ${mode === k ? 'bg-cyan-600 border-cyan-500 text-white' : 'bg-slate-900 border-slate-700 text-gray-300'}`}>{l}</button>
              ))}
              {mode === 'encode' && (
                <label className="inline-flex items-center gap-2 text-sm text-gray-300">
                  <input type="checkbox" checked={urlSafe} onChange={(e) => setUrlSafe(e.target.checked)} /> URL-safe (Base64URL, no padding)
                </label>
              )}
            </div>
            <label className="block">
              <span className="text-sm text-gray-300">{mode === 'encode' ? 'Text (UTF-8)' : 'Base64 or Base64URL string'}</span>
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} spellCheck={false} className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-white px-3 py-2 font-mono text-xs" />
            </label>
            <div>
              <h2 className="text-sm font-semibold text-white mb-1">Result</h2>
              {b64.ok
                ? <pre className="bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs font-mono text-cyan-100 whitespace-pre-wrap break-all">{b64.value}</pre>
                : <p className="text-sm text-red-400">{b64.error}</p>}
            </div>
          </div>
        )}
      </div>
    </ToolPageShell>
  );
}
