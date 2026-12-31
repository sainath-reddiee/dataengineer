// CORS + cache policy for the Worker API — the Cloudflare replacement for
// the WordPress/LiteSpeed layer in functions.php (dehub_send_cors_headers)
// and the WP root .htaccess CORS block (79 lines, LiteSpeed+CORS+WP,
// browser capture 31 Dec 2026; full text not in workspace).
//
// Parity decisions, deliberate:
// - Same origin allowlist as functions.php. No Allow-Credentials, ever:
//   the site never sends WP cookies cross-origin, and credentialed CORS
//   would let any script on the public site act as a logged-in user.
// - No '*' here. The '*' in functions.php existed only because LiteSpeed
//   cached public GETs and served one origin-less copy to everyone.
//   A Worker response is generated per request, so the allowlist is
//   always correct and the workaround retires with LiteSpeed.
// - Cache-Control: no-store on every API response replaces
//   litespeed_control_set_nocache / X-LiteSpeed-Cache-Control: no-cache.
//   Nothing this Worker returns (subscribe/confirm/unsubscribe/preferences,
//   seed/admin, SES events, health) may sit in a shared or browser cache.
// - Same-origin calls need no CORS at all; these headers only matter for
//   www/app/localhost frontends during the bridge, and for admin tooling.

export const CORS_ALLOWED_ORIGINS = [
  'https://dataengineerhub.blog',
  'https://www.dataengineerhub.blog',
  'https://app.dataengineerhub.blog',
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
];

export const CORS_ALLOW_METHODS = 'GET, POST, OPTIONS, PUT, PATCH, DELETE';
export const CORS_ALLOW_HEADERS =
  'Authorization, Content-Type, X-WP-Nonce, X-Requested-With, Cache-Control, Pragma';
export const CORS_EXPOSE_HEADERS = 'X-WP-Total, X-WP-TotalPages';
export const CORS_MAX_AGE = '86400';

export function corsAllowedOrigin(req) {
  const origin = (req.headers.get('origin') ?? '').trim();
  return CORS_ALLOWED_ORIGINS.includes(origin) ? origin : '';
}

export function isPreflight(req) {
  return req.method === 'OPTIONS'
    && !!req.headers.get('origin')
    && !!req.headers.get('access-control-request-method');
}

// Preflight answer. A disallowed origin gets the same 204 with no
// Access-Control-Allow-Origin, so the browser blocks it — matching
// functions.php, which sent methods/headers but no ACAO off-allowlist.
export function preflightResponse(req) {
  const headers = new Headers({
    'access-control-allow-methods': CORS_ALLOW_METHODS,
    'access-control-allow-headers': CORS_ALLOW_HEADERS,
    'access-control-max-age': CORS_MAX_AGE,
    'cache-control': 'no-store',
    vary: 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers',
  });
  const origin = corsAllowedOrigin(req);
  if (origin) headers.set('access-control-allow-origin', origin);
  return new Response(null, { status: 204, headers });
}

// Decorate an actual response: allowlisted ACAO + Vary: Origin, exposed
// pagination headers (WP REST parity), and no-store. Never sets
// Allow-Credentials; strips it if an inner handler ever adds it.
export function withCors(req, res) {
  const headers = new Headers(res.headers);
  headers.delete('access-control-allow-credentials');
  headers.set('cache-control', 'no-store');
  const origin = corsAllowedOrigin(req);
  if (origin) {
    headers.set('access-control-allow-origin', origin);
    headers.set('access-control-expose-headers', CORS_EXPOSE_HEADERS);
    const vary = headers.get('vary');
    if (!vary) headers.set('vary', 'Origin');
    else if (!/(^|,)\s*origin\s*(,|$)/i.test(vary)) headers.set('vary', `${vary}, Origin`);
  }
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
