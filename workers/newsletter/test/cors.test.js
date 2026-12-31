import { test } from 'node:test';
import assert from 'node:assert/strict';
import { corsAllowedOrigin, isPreflight, preflightResponse, withCors }
  from '../src/cors.js';
import { handleFetch } from '../src/worker.js';

const req = (headers = {}, method = 'GET') =>
  new Request('https://dataengineerhub.blog/api/newsletter/subscribe', { method, headers });

test('allowlist mirrors functions.php exactly, nothing else', () => {
  for (const o of ['https://dataengineerhub.blog', 'https://www.dataengineerhub.blog',
    'https://app.dataengineerhub.blog', 'http://localhost:3000', 'http://localhost:5173',
    'http://127.0.0.1:3000', 'http://127.0.0.1:5173'])
    assert.equal(corsAllowedOrigin(req({ origin: o })), o);
  for (const o of ['https://evil.example', 'https://dataengineerhub.blog.evil.example',
    'http://dataengineerhub.blog', 'http://localhost:9999', 'null', ''])
    assert.equal(corsAllowedOrigin(req(o ? { origin: o } : {})), '');
});

test('preflight: allowlisted origin gets full parity headers, no credentials', () => {
  const r = req({ origin: 'https://www.dataengineerhub.blog',
    'access-control-request-method': 'POST' }, 'OPTIONS');
  assert.equal(isPreflight(r), true);
  const res = preflightResponse(r);
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'),
    'https://www.dataengineerhub.blog');
  assert.equal(res.headers.get('access-control-allow-methods'),
    'GET, POST, OPTIONS, PUT, PATCH, DELETE');
  assert.equal(res.headers.get('access-control-allow-headers'),
    'Authorization, Content-Type, X-WP-Nonce, X-Requested-With, Cache-Control, Pragma');
  assert.equal(res.headers.get('access-control-max-age'), '86400');
  assert.equal(res.headers.get('access-control-allow-credentials'), null);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.match(res.headers.get('vary'), /Origin/);
});

test('preflight: off-allowlist origin gets no ACAO (browser blocks)', () => {
  const res = preflightResponse(req({ origin: 'https://evil.example',
    'access-control-request-method': 'POST' }, 'OPTIONS'));
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), null);
});

test('plain OPTIONS without request-method is not a preflight', () => {
  assert.equal(isPreflight(req({ origin: 'https://dataengineerhub.blog' }, 'OPTIONS')), false);
  assert.equal(isPreflight(req({}, 'OPTIONS')), false);
});

test('actual response: ACAO + expose + Vary + no-store, credentials stripped', () => {
  const inner = new Response('{}', { status: 201, headers: {
    'content-type': 'application/json',
    'access-control-allow-credentials': 'true',
    'cache-control': 'public, max-age=300',
  } });
  const res = withCors(req({ origin: 'https://app.dataengineerhub.blog' }, 'POST'), inner);
  assert.equal(res.status, 201);
  assert.equal(res.headers.get('access-control-allow-origin'),
    'https://app.dataengineerhub.blog');
  assert.equal(res.headers.get('access-control-expose-headers'),
    'X-WP-Total, X-WP-TotalPages');
  assert.equal(res.headers.get('access-control-allow-credentials'), null);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('vary'), 'Origin');
});

test('actual response: no Origin (SNS/curl) gets no ACAO, still no-store', () => {
  const res = withCors(req({}, 'POST'), new Response('{}'));
  assert.equal(res.headers.get('access-control-allow-origin'), null);
  assert.equal(res.headers.get('cache-control'), 'no-store');
});

test('handleFetch answers preflight without touching env/DB', async () => {
  const res = await handleFetch(req({ origin: 'http://localhost:5173',
    'access-control-request-method': 'POST' }, 'OPTIONS'), {});
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
});
