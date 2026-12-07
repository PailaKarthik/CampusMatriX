# Campus Matrix 🗺️

Draw campus buildings on satellite imagery, map floors and rooms, publish
weekly timetables, and share **one link** students open on any device —
with live GPS guidance and an AI campus assistant.

- **Viewer** (`/`, `/view/:token`) — public campus directory + full-screen
  explore map: staged building targeting, floor picker, bottom-sheet rooms,
  per-room photos, faculty, grouped timetables, live location, Ask-campus AI.
- **Creator** (`/creator`) — dashboard, site-plan editor, floor workbench
  (rooms, timetables, faculty, photos), share-link publishing.
- **Admin** (`/admin`) — campus layout review, creator approvals, analytics.

## Stack

| Layer | Tech |
| --- | --- |
| Frontend | React 19 + Vite, React Router, Redux Toolkit, Konva, Leaflet |
| Backend | Node 18+, Express 4, `pg`, JWT sessions, helmet, rate limits |
| Data | PostgreSQL (Neon), idempotent SQL migrations in `Server/database/migrations` |
| AI (optional) | Google Gemini (`gemini-3.5-flash-lite`) — grounded Q&A over live campus data |
| Photos (optional) | Neon Object Storage (S3 presigned PUTs) with inline data-URL fallback |

## Run locally

**1. Database** — create a Neon project (free) and copy the pooled URL.

**2. Server**

```bash
cd Server
cp .env.example .env        # then fill DATABASE_URL (pooled) + DATABASE_URL_DIRECT
npm install
npm run db:init             # idempotent — safe to re-run after every pull
npm run dev                 # :5000
```

**3. Client**

```bash
cd Client
cp .env.example .env        # VITE_API_URL=/api works with the Vite proxy
npm install
npm run dev                 # :5173, /api proxied to :5000
```

Open `http://localhost:5173`.

### Environment reference

| File | Required | Optional |
| --- | --- | --- |
| `Server/.env` | `DATABASE_URL`, `JWT_SECRET` (≥32 chars in production), `CORS_ORIGIN` | `DATABASE_URL_DIRECT`, `GEMINI_API_KEY` (+`GEMINI_MODEL`), `STORAGE_BUCKET/ENDPOINT/REGION/ACCESS_KEY_ID/SECRET_ACCESS_KEY`, `BODY_LIMIT`, rate-limit + shutdown tunables |
| `Client/.env` | — (`/api` proxy default) | `VITE_API_URL` (production backend URL, baked in at **build** time) |

Details + examples live in `Server/.env.example` and `Client/.env.example`.
Neither `.env` is committed — see `.gitignore`.

## Deploy free on Render (+ Neon)

Backend = Render **Web Service** (Node). Frontend = Render **Static Site**.
Database stays on Neon (free tier, no expiry games).

**A. Push this repo to GitHub** (it is the deploy source).

**B. Backend** — Render Dashboard → New + → Web Service → select repo:
- Root Directory: `Server`
- Build Command: `npm install`
- Start Command: `npm start`
- Add a **Pre-Deploy Command**: `npm run db:init` (runs migrations every deploy)
- Environment (all under Service → Environment):
  - `NODE_ENV=production`
  - `DATABASE_URL` = Neon **pooled** URL (`…-pooler…?sslmode=require`)
  - `DATABASE_URL_DIRECT` = Neon **direct** URL (for `db:init`)
  - `JWT_SECRET` = Generate (or a 32+ char secret)
  - `CORS_ORIGIN` = your frontend URL (step C), e.g. `https://campus-matrix-app.onrender.com`
  - Optional: `GEMINI_API_KEY`, `STORAGE_*` (same names as `.env.example`)
- Deploy. Note the API URL: `https://<name>.onrender.com`, health at `/health/live`.

**C. Frontend** — New + → Static Site → select repo:
- Root Directory: `Client`
- Build Command: `npm install && npm run build`
- Publish Directory: `dist`
- Environment: `VITE_API_URL=https://<your-api>.onrender.com/api` (with `/api`)
- Redirects/Rewrites: `/* → /index.html` (Rewrite) so deep links work
- Deploy, then go back to **B** and set the API's `CORS_ORIGIN` to the
  static-site URL, redeploy the API.

**Or one click:** New + → Blueprint → select repo (`render.yaml` declares both
services). You still fill the `sync: false` values and wire the two URLs as above.

### Free-tier realities (read before demo day)

- **Cold starts:** free web services sleep after ~15 min idle; the first
  request can take up to ~60 s. The app's API timeout (30 s) and retry wording
  account for this — warm it with one `/health/live` hit before presenting.
- **Build minutes:** 500 hrs/month shared across free services is plenty here.
- **Neon free:** 0.5 GB storage, sleeps after inactivity (same warm-up note);
  `db:init` + pooled URL keep reconnects cheap.
- **CORS is strict in production:** the API refuses to boot with
  `CORS_ORIGIN=*` + credentials — set the exact frontend origin.
- **JWT rotation:** changing `JWT_SECRET` signs everyone out (sessions are
  token-bound). Fine on first deploy; plan maintenance windows later.
- **Assistant/storage are optional:** without `GEMINI_API_KEY` the Ask button
  hides itself; without `STORAGE_*` photos fall back to inline uploads.

## Production checklist (already in the codebase)

- [x] `NODE_ENV=production` validation (strong JWT, no wildcard CORS+creds)
- [x] Helmet, HPP, compression, per-route rate limits (global/auth/assistant)
- [x] Central error handler — 5xx messages scrubbed in production, request IDs on every response
- [x] Graceful shutdown (SIGTERM/SIGINT), unhandled-rejection guards, idle-safe pg pool
- [x] Parameterized SQL throughout; strict input parsing (ids, coords, colors, photo URLs ≤5 MB)
- [x] Client error boundary + suspense fallback; no `window.confirm` (two-tap deletes everywhere)
- [x] Lockfiles committed for reproducible installs; `.env` files never committed
- [x] `render.yaml` blueprint + `/health/live` + `/health/ready` probes
