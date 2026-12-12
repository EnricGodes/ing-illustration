/**
 * Cloudflare Worker: serves the built `dist/` (static assets binding) behind a
 * single shared password. Port of the old Node `server.mjs` gate.
 *
 * `run_worker_first: true` in wrangler.jsonc makes every request pass through
 * here, so no asset is reachable without a valid cookie.
 *
 * Secrets / vars:
 *   ACCESS_PASSWORD  shared password (default: rocbrand)
 *   SESSION_SECRET   signing key for the auth cookie (required in production)
 */

const COOKIE = 'ing_auth';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const enc = new TextEncoder();

async function hmacHex(secret, value) {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(value));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time compare via HMAC of both sides (tolerates differing lengths). */
async function safeEqual(a, b) {
  const k = 'cmp';
  const [x, y] = await Promise.all([hmacHex(k, String(a)), hmacHex(k, String(b))]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

async function issueToken(secret) {
  const expiry = String(Date.now() + MAX_AGE * 1000);
  return `${expiry}.${await hmacHex(secret, expiry)}`;
}

async function tokenIsValid(secret, token) {
  if (!token) return false;
  const [expiry, mac] = token.split('.');
  if (!expiry || !mac) return false;
  if (!(await safeEqual(mac, await hmacHex(secret, expiry)))) return false;
  return Number(expiry) > Date.now();
}

function readCookie(header, name) {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

function loginPage({ error = false } = {}) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>ING Women Illustration Builder</title>
<style>
  body {
    margin: 0; min-height: 100vh; display: grid; place-items: center;
    font: 16px/1.5 "Segoe UI", system-ui, -apple-system, sans-serif;
    background: #ff6200; color: #1a1a1a;
  }
  form {
    background: #fff; padding: 2.5rem; border-radius: 12px; width: min(22rem, 90vw);
    box-shadow: 0 12px 40px rgba(0, 0, 0, .18);
  }
  h1 { font-size: 1.15rem; margin: 0 0 1.5rem; }
  label { display: block; font-size: .8rem; font-weight: 600; margin-bottom: .4rem; }
  input {
    width: 100%; box-sizing: border-box; padding: .7rem .8rem; font-size: 1rem;
    border: 1px solid #c9c9c9; border-radius: 6px;
  }
  input:focus { outline: 2px solid #ff6200; outline-offset: 1px; border-color: #ff6200; }
  button {
    margin-top: 1.2rem; width: 100%; padding: .75rem; font-size: 1rem; font-weight: 600;
    color: #fff; background: #ff6200; border: 0; border-radius: 6px; cursor: pointer;
  }
  button:hover { background: #e65800; }
  p.error { margin: 1rem 0 0; color: #b00020; font-size: .85rem; }
</style>
</head>
<body>
  <form method="POST" action="/login">
    <h1>ING Women Illustration Builder</h1>
    <label for="password">Access password</label>
    <input id="password" name="password" type="password" autocomplete="current-password" autofocus required />
    <button type="submit">Enter</button>
    ${error ? '<p class="error">Incorrect password. Try again.</p>' : ''}
  </form>
</body>
</html>`;
}

function html(status, body) {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const password = env.ACCESS_PASSWORD ?? 'rocbrand';
    const secret = env.SESSION_SECRET;
    if (!secret) return new Response('SESSION_SECRET not configured', { status: 500 });

    if (url.pathname === '/healthz') return new Response('ok');

    if (request.method === 'POST' && url.pathname === '/login') {
      const body = await request.text();
      if (body.length > 4096) return new Response(null, { status: 413 });
      const given = new URLSearchParams(body).get('password') ?? '';
      if (!(await safeEqual(given, password))) return html(401, loginPage({ error: true }));
      return new Response(null, {
        status: 303,
        headers: {
          Location: '/',
          'Set-Cookie': `${COOKIE}=${await issueToken(secret)}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${MAX_AGE}`,
        },
      });
    }

    if (url.pathname === '/logout') {
      return new Response(null, {
        status: 303,
        headers: { Location: '/', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0` },
      });
    }

    const authed = await tokenIsValid(secret, readCookie(request.headers.get('Cookie'), COOKIE));
    if (!authed) return html(200, loginPage());

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405 });
    }

    const res = await env.ASSETS.fetch(request);
    const p = url.pathname;
    const immutable = p.startsWith('/assets/') || /\.(wasm|task|tflite)$/.test(p);
    const out = new Response(res.body, res);
    out.headers.set('Cache-Control', immutable ? 'public, max-age=31536000, immutable' : 'private, no-cache');
    return out;
  },
};
