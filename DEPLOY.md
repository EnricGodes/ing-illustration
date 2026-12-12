# Deployment

Live at **https://ing-illustration.godes.org**, served by the Cloudflare Worker
`ing-illustration` (account `354ce431545e9fc37911fb93ae82bfd8`, zone `godes.org`).

The app builds to a static bundle (`dist/`). The Worker in `worker/index.js`
serves it through the static-assets binding with `run_worker_first: true`, so
every request, including models and WASM, passes the shared-password gate first.

## Deploy

```bash
npm ci
npm run deploy    # = npm run build && wrangler deploy
```

`npm run build` normalises assets, fetches the MediaPipe models (~19 MB, so the
app never calls a CDN at runtime), typechecks and runs `vite build`.
`wrangler deploy` uploads `dist/` and the Worker, and attaches the custom domain
`ing-illustration.godes.org` (configured in `wrangler.jsonc`).

Wrangler must be logged in to the Cloudflare account (`npx wrangler login`).

## Secrets

| Secret            | Required | Default    | Purpose                                         |
| ----------------- | -------- | ---------- | ----------------------------------------------- |
| `SESSION_SECRET`  | **yes**  | —          | Signs the auth cookie. The Worker returns 500 without it. |
| `ACCESS_PASSWORD` | no       | `rocbrand` | The shared password for the access gate.        |

Set or rotate them with:

```bash
npx wrangler secret put SESSION_SECRET
npx wrangler secret put ACCESS_PASSWORD
```

Rotating `SESSION_SECRET` logs everyone out.

## Run locally

- `npm run dev`: ungated Vite dev server on port 5173.
- `npx wrangler dev` (after `npm run build`): the Worker with its gate; put
  secrets in `.dev.vars`.
- `npm start`: the equivalent Node server (`server.mjs`) on port 8080.

## How the password gate works

- Any request without a valid cookie gets the login page. The built bundle,
  the models and the WASM runtime are never served to an unauthenticated
  client, so nothing is reachable by guessing asset URLs.
- Posting the correct password to `/login` sets an `HttpOnly`, `SameSite=Lax`,
  `Secure` cookie containing an HMAC-signed expiry, valid for 30 days. The
  password itself is never stored in the cookie.
- `/logout` clears the cookie. `/healthz` stays public.

This is a single shared password, not per-user accounts: treat it as a soft gate
for sharing a preview, not as protection for confidential data.
