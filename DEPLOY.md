# Deployment

The app builds to a static bundle (`dist/`) that is served by `server.mjs`, a
zero-dependency Node server which puts the whole site behind a shared password.

## Build and run locally (production mode)

```bash
npm ci
npm run build     # normalise assets -> fetch MediaPipe models -> typecheck -> vite build
npm start         # serves dist/ on http://localhost:8080 behind the password gate
```

`npm run dev` still runs the ungated Vite dev server on port 5173.

## Commands Railway needs

| Setting        | Value                        |
| -------------- | ---------------------------- |
| Install        | `npm ci`                     |
| Build          | `npm run build`              |
| Start          | `npm start`                  |
| Health check   | `/healthz`                   |
| Node version   | 20 or newer (pinned to 22)   |

These are already committed in `railway.json` and `nixpacks.toml`, so a Railway
service created from this repo picks them up automatically — no manual setup
beyond the environment variables below.

## Environment variables

| Variable          | Required | Default              | Purpose                                                        |
| ----------------- | -------- | -------------------- | -------------------------------------------------------------- |
| `ACCESS_PASSWORD` | no       | `rocbrand`           | The shared password for the access gate.                        |
| `SESSION_SECRET`  | **yes**  | random on each boot  | Signs the auth cookie. Without it every redeploy logs everyone out. |
| `PORT`            | no       | `8080`               | Railway sets this automatically; do not override.               |

Set `SESSION_SECRET` to any long random string, e.g.:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Deploying on Railway

1. **New Project → Deploy from GitHub repo** → `EnricGodes/ing-illustration`.
2. Railway detects `railway.json` / `nixpacks.toml` and uses the commands above.
3. Under **Variables**, add `SESSION_SECRET` (and `ACCESS_PASSWORD` if you want
   something other than the default).
4. Under **Settings → Networking**, click **Generate Domain**.
5. First build takes a few minutes: it downloads ~19 MB of MediaPipe models
   (`npm run fetch-models`) so the app never calls a CDN at runtime.

## How the password gate works

- Any request without a valid cookie gets the login page — the built bundle,
  the models and the WASM runtime are never served to an unauthenticated
  client, so nothing is reachable by guessing asset URLs.
- Posting the correct password to `/login` sets an `HttpOnly`, `SameSite=Lax`,
  `Secure` (behind HTTPS) cookie containing an HMAC-signed expiry, valid for 30
  days. The password itself is never stored in the cookie.
- `/logout` clears the cookie. `/healthz` stays public for Railway's health check.

This is a single shared password, not per-user accounts: treat it as a soft gate
for sharing a preview, not as protection for confidential data.
