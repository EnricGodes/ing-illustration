/**
 * Local production-mode server (any Node host). Production runs on the
 * Cloudflare Worker in worker/index.js; this file mirrors its password gate.
 *
 * Serves the built `dist/` folder behind a single shared password. The gate is
 * server-side on purpose: the static bundle is never sent to a client that has
 * not posted the right password, so the assets are not reachable by guessing
 * URLs.
 *
 * Env:
 *   ACCESS_PASSWORD  shared password (default: rocbrand)
 *   SESSION_SECRET   signing key for the auth cookie (default: random per boot)
 *   PORT             port to listen on (default 8080)
 */

import { createServer } from 'node:http';
import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT ?? 8080);
const PASSWORD = process.env.ACCESS_PASSWORD ?? 'rocbrand';
const SECRET = process.env.SESSION_SECRET ?? randomBytes(32).toString('hex');
const COOKIE = 'ing_auth';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.tflite': 'application/octet-stream',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/** Constant-time compare that tolerates differing lengths. */
function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

function sign(value) {
  return createHmac('sha256', SECRET).update(value).digest('hex');
}

/** Token is `<expiry>.<hmac>`; it carries no secret and cannot be forged. */
function issueToken() {
  const expiry = String(Date.now() + MAX_AGE * 1000);
  return `${expiry}.${sign(expiry)}`;
}

function tokenIsValid(token) {
  if (!token) return false;
  const [expiry, mac] = token.split('.');
  if (!expiry || !mac) return false;
  if (!safeEqual(mac, sign(expiry))) return false;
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

function sendHtml(res, status, html) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(html);
}

async function readBody(req, limit = 4096) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('Body too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Resolve a URL path inside dist/, refusing anything that escapes it. */
async function resolveFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const target = path.join(DIST, path.normalize(decoded).replace(/^[/\\]+/, ''));
  if (!target.startsWith(DIST)) return undefined;
  try {
    const info = await stat(target);
    if (info.isDirectory()) return undefined;
    return target;
  } catch {
    return undefined;
  }
}

const server = createServer(async (req, res) => {
  const url = req.url ?? '/';
  const authed = tokenIsValid(readCookie(req.headers.cookie, COOKIE));

  if (req.method === 'POST' && url === '/login') {
    let password = '';
    try {
      password = new URLSearchParams(await readBody(req)).get('password') ?? '';
    } catch {
      res.writeHead(413).end();
      return;
    }
    if (!safeEqual(password, PASSWORD)) {
      sendHtml(res, 401, loginPage({ error: true }));
      return;
    }
    const secure = String(req.headers['x-forwarded-proto'] ?? '').includes('https') ? ' Secure;' : '';
    res.writeHead(303, {
      Location: '/',
      'Set-Cookie': `${COOKIE}=${issueToken()}; Path=/; HttpOnly; SameSite=Lax;${secure} Max-Age=${MAX_AGE}`,
    });
    res.end();
    return;
  }

  if (url === '/logout') {
    res.writeHead(303, { Location: '/', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0` });
    res.end();
    return;
  }

  if (url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
    return;
  }

  if (!authed) {
    sendHtml(res, 200, loginPage());
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end();
    return;
  }

  // Serve the file if it exists, otherwise fall back to the SPA entry point.
  const file = (await resolveFile(url)) ?? path.join(DIST, 'index.html');
  const ext = path.extname(file).toLowerCase();
  const immutable =
    file.includes(`${path.sep}assets${path.sep}`) || ext === '.wasm' || ext === '.task' || ext === '.tflite';
  res.writeHead(200, {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(file).pipe(res);
});

server.listen(PORT, () => {
  console.log(`Serving dist/ on http://localhost:${PORT} (password gate enabled)`);
});
