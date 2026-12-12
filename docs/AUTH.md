# Accounts & coins: setup guide

Login is **optional**. Anyone can hit **Quick play** and play as a guest, exactly as before. Guests still earn coins
(+1 per snowball hit on another player), but those live only in that browser and show as "(not saved)". Logging in
saves coins to the account. On the first login, the guest coins move into the account once (up to 500).

```
 Browser (game, src/account/)                   Auth0 (hosted login)
   │  1. "Log in to save progress" ───────────►  Universal Login (Google, email/password, ...)
   │  ◄──────────── 2. redirect back with ?code, exchanged for access + refresh tokens
   │
   │  3. Authorization: Bearer <access token>
   ▼
 Coins API (server/, Node + Hono)  ──►  SQLite file (users, coin_events)
   verifies the token against Auth0's JWKS (issuer + audience)
```

- **Client:** `src/account/` uses `@auth0/auth0-spa-js` with redirect login. Tokens are cached in `localStorage`
  with **rotating refresh tokens**, because Safari's ITP blocks the third-party cookies that iframe-based silent
  login needs. The `#room` hash (the multiplayer room id) survives the round trip to Auth0.
- **Server:** `server/` is a small Node API with its own `package.json`. It uses the built-in `node:sqlite` (no native
  modules) and `jose` to check Auth0 access tokens.
- Without the `VITE_AUTH0_*` / `VITE_API_URL` settings, the login button is hidden and guests keep playing with local coins.

---

## 1. Auth0 dashboard

You need a free Auth0 account and tenant (<https://manage.auth0.com>). Pick the US region unless you have a reason not to.

### 1a. Create the API (this defines the token audience)

1. **Applications → APIs → + Create API**
   - **Name:** `Brr-zerker API`
   - **Identifier:** `https://brr-zerker-api.lmartins18.com`. This is only a name for the audience; it doesn't have
     to resolve, and **it can't be changed later**. Use the same value for `VITE_AUTH0_AUDIENCE` and `AUTH0_AUDIENCE`.
   - **JSON Web Token (JWT) Profile:** Auth0 (default) · **Signing algorithm:** `RS256` (default)
2. Open the new API → **Settings → Access Settings** → turn on **Allow Offline Access** → **Save**.
   Without this, Auth0 issues no refresh token, and Safari players are logged out whenever the access token expires.

### 1b. Create the application (the game)

1. **Applications → Applications → + Create Application**
   - **Name:** `Brr-zerker` · **Type:** **Single Page Web Applications** → **Create**
2. **Settings** tab:
   - Copy **Domain** (e.g. `brr-zerker.us.auth0.com`) and **Client ID**.
   - **Application URIs** (comma-separated; add the deployed game URL once you have one):

     | Field | Value |
     | --- | --- |
     | Allowed Callback URLs | `http://localhost:5173, http://localhost:5173/, https://lmartins18.github.io/brr-zerker/` |
     | Allowed Logout URLs | `http://localhost:5173, http://localhost:5173/, https://lmartins18.github.io/brr-zerker/` |
     | Allowed Web Origins | `http://localhost:5173, https://lmartins18.github.io` |
     | Allowed Origins (CORS) | `http://localhost:5173, https://lmartins18.github.io` |

     The game sends `redirect_uri` = page origin + path, e.g. `http://localhost:5173/` (with the slash). Listing
     both spellings avoids a "Callback URL mismatch". The deployed game is the GitHub Pages site
     (`https://lmartins18.github.io/brr-zerker/`); its origin is just `https://lmartins18.github.io`.
   - **Refresh Token Rotation:** turn **Rotation** on. The defaults for reuse interval and expiration are fine.
   - **Save Changes**.
3. **Settings → Advanced Settings → Grant Types:** check that **Authorization Code** and **Refresh Token** are
   ticked (they are by default for SPAs).
4. **Connections** tab: enable the login methods you want, e.g. `Username-Password-Authentication` and
   `google-oauth2`. Google works out of the box with Auth0's dev keys, which is fine for a demo.

**Auth0 CLI:** it isn't installed on this machine (`which auth0` finds nothing), so this guide only covers the dashboard.

---

## 2. Configuration

### Client (`.env.local` in the repo root, gitignored; template in `.env.example`)

| Variable | Example | Notes |
| --- | --- | --- |
| `VITE_AUTH0_DOMAIN` | `brr-zerker.us.auth0.com` | Application → Settings → Domain |
| `VITE_AUTH0_CLIENT_ID` | `AbC123...` | Application → Settings → Client ID (public, not a secret) |
| `VITE_AUTH0_AUDIENCE` | `https://brr-zerker-api.lmartins18.com` | The API identifier from 1a |
| `VITE_API_URL` | `http://localhost:8787` | Where the coins API runs. Deployed: `https://brr-zerker-api.lmartins18.com` |

All four must be set, or the login UI stays hidden. Restart `npm run dev` after changing them, because Vite reads env files at startup.

### Server (`server/.env`, gitignored; template in `server/.env.example`)

| Variable | Default | Notes |
| --- | --- | --- |
| `AUTH0_DOMAIN` | *(required)* | Same domain as the client |
| `AUTH0_AUDIENCE` | *(required)* | Same identifier as `VITE_AUTH0_AUDIENCE` |
| `ALLOWED_ORIGINS` | `http://localhost:5173` | Comma-separated origins allowed by CORS (no trailing slash) |
| `DATABASE_PATH` | `./data/brr-zerker.db` | SQLite file; the folder is created automatically. `/data/brr-zerker.db` in Docker |
| `PORT` | `8787` | |

The server has no secrets. It only needs Auth0's public signing keys, which it fetches from
`https://<AUTH0_DOMAIN>/.well-known/jwks.json`.

---

## 3. Run locally (two terminals)

Requires Node ≥ 22.18 (for built-in TypeScript type stripping and `node:sqlite`). You have v26.

```bash
# Terminal 1: coins API on http://localhost:8787
cd server
npm install
cp .env.example .env        # fill in AUTH0_DOMAIN and AUTH0_AUDIENCE
npm run dev                 # node --watch, loads .env
```

```bash
# Terminal 2: the game on http://localhost:5173
npm install
cp .env.example .env.local  # fill in the four VITE_ values
npm run dev
```

Open <http://localhost:5173> (Safari is fine). In the overlay, click **Log in to save progress**. After logging in,
it shows `Name · 🪙 N · Log out`, and the HUD shows the coin count while you play.

Quick checks:

```bash
curl http://localhost:8787/health          # {"ok":true}
curl http://localhost:8787/leaderboard     # {"leaders":[...]}
sqlite3 server/data/brr-zerker.db 'SELECT display_name, coins FROM users; SELECT * FROM coin_events ORDER BY id DESC LIMIT 10;'
```

Tests: `npm test` (client) and `cd server && npm test` (API, against an in-memory DB with locally signed tokens).

---

## 4. Deploy the API to the homelab (Komodo + Cloudflare Tunnel)

The repo ships `server/Dockerfile` (node:24-slim, runs as the non-root `node` user, SQLite on a `/data` volume) and
`server/docker-compose.yml` (service and container name `brr-zerker-api`, port 8787, nothing published on the host).

**Hostname:** use **`brr-zerker-api.lmartins18.com`**, not `api.brr-zerker.lmartins18.com`. Cloudflare's free
Universal SSL certificate covers `lmartins18.com` and `*.lmartins18.com` only. A two-level subdomain gets no edge
certificate unless you pay for Advanced Certificate Manager.

1. **Find the Docker network cloudflared is on** (the API must share it so the tunnel can reach `brr-zerker-api:8787`):
   ```bash
   docker inspect <cloudflared-container> --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}'
   ```
2. **Komodo → Stacks → New Stack** `brr-zerker-api`:
   - **Source:** Git repo `lmartins18/brr-zerker`, branch `main` (or `feature/auth` before it's merged). The repo
     is private, so Komodo needs a GitHub token under **Settings → Git Providers** (or clone it on the host and use
     a "files on server" stack).
   - **Run directory:** `server` · **Compose file:** `docker-compose.yml`
   - **Environment:**
     ```
     AUTH0_DOMAIN=brr-zerker.us.auth0.com
     AUTH0_AUDIENCE=https://brr-zerker-api.lmartins18.com
     ALLOWED_ORIGINS=https://lmartins18.github.io,http://localhost:5173
     TUNNEL_NETWORK=<network from step 1>
     ```
   - **Deploy.** Komodo runs `docker compose up -d --build`. The logs should show
     `brr-zerker-api listening on :8787`, and the container should turn healthy (the image has a `/health` healthcheck).
3. **Cloudflare Zero Trust → Networks → Tunnels →** your tunnel → **Public Hostname → Add**:
   subdomain `brr-zerker-api`, domain `lmartins18.com`, service **HTTP** → `brr-zerker-api:8787`.
   For a locally managed tunnel (`config.yml`), add the same as an ingress rule:
   `- hostname: brr-zerker-api.lmartins18.com` / `service: http://brr-zerker-api:8787`.
4. **Verify:** `curl https://brr-zerker-api.lmartins18.com/health` → `{"ok":true}`.
5. **Turn login on for the deployed game** (GitHub Pages, <https://lmartins18.github.io/brr-zerker/>). The Pages
   workflow (`.github/workflows/deploy.yml`) passes four **repository variables** to the build. They are variables,
   not secrets, because the values end up in the public JS anyway. In GitHub → repo **Settings → Secrets and
   variables → Actions → Variables**, add:

   | Variable | Value |
   | --- | --- |
   | `VITE_AUTH0_DOMAIN` | your tenant domain |
   | `VITE_AUTH0_CLIENT_ID` | the SPA's Client ID |
   | `VITE_AUTH0_AUDIENCE` | `https://brr-zerker-api.lmartins18.com` |
   | `VITE_API_URL` | `https://brr-zerker-api.lmartins18.com` |

   Then re-run the "Deploy to GitHub Pages" workflow (or push to `main`). Set these only once the API answers on its
   public URL. Until then, leave them unset and the deployed game stays guest-only.

Notes:
- If Cloudflare Access protects `*.lmartins18.com`, add a **Bypass** policy for this hostname, because the API
  does its own auth. If requests still fail from the browser, check **Security → Events** for Bot Fight Mode or WAF blocks.
- Data lives in the named volume `brr-zerker-data`. To back it up, stop the stack, then copy the file:
  `docker run --rm -v brr-zerker-data:/data -v "$PWD":/backup alpine cp /data/brr-zerker.db /backup/`.
- To use a bind mount instead of the named volume, `chown 1000:1000` the host folder first; the container runs as uid 1000.

---

## API reference

All responses are JSON. Authenticated routes need `Authorization: Bearer <Auth0 access token for the API audience>`.

| Route | Auth | Does |
| --- | --- | --- |
| `GET /health` | – | `{ ok: true }` |
| `GET /me?name=<display name>` | ✔ | Creates or updates the user (`sub` from the token; `name` optional, max 32 chars). Returns `{ sub, name, coins, guestClaimed, createdAt, lastSeenAt }` |
| `POST /coins` `{ amount, reason }` | ✔ | Awards coins and returns `{ awarded, coins }`. `amount` is floored and capped at 10; ≤ 0 or non-numeric → 400. Each user is capped at 200 coins per rolling minute: the last award is trimmed to fit, then 429 `{ error: "rate_limited", coins }`. Every award is logged in `coin_events` |
| `POST /coins` `{ amount, reason: "guest-claim" }` | ✔ | One-time transfer of guest coins: capped at 500, outside the per-minute cap, 409 `{ error: "guest_coins_already_claimed", coins }` after the first |
| `GET /leaderboard` | – | Top 10 by coins: `{ leaders: [{ rank, name, coins }] }`, with no account ids |

### Client API (`src/account`)

```ts
import { account } from './account';
account.init();                          // mounts the overlay panel + HUD counter, restores the session
account.awardCoins(1, 'snowball-hit');   // call when your snowball hits another player
```

`awardCoins` is cheap to call every hit. When logged in, coins show immediately and are sent in batches every 2 s
(and when the tab is hidden). As a guest, they go to `localStorage`.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| No login button | One of the four `VITE_` values is empty; restart `npm run dev` after editing `.env.local` |
| "Callback URL mismatch" on Auth0 | Add the exact URL from the error (check the trailing slash) to Allowed Callback URLs |
| Logged out on reload, or after ~24 h, in Safari | API → **Allow Offline Access** on, and application → **Refresh Token Rotation** on |
| API answers 401 `invalid_token` | `AUTH0_AUDIENCE` ≠ `VITE_AUTH0_AUDIENCE`, or `AUTH0_DOMAIN` differs from the client's domain (the issuer must match) |
| Browser console: CORS error | Add the game's exact origin (scheme + host + port, no slash) to `ALLOWED_ORIGINS` and restart the API |
| Guest coins vanished after logging in | Each account claims guest coins once; later guest coins can't be claimed into the same account |
