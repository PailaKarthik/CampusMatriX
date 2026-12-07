# 🧭 Campus Matrix
### 📍 Interactive Campus Mapping & Navigation Platform

<p align="center">
  <b>Design • Manage • Explore Campus Maps in Real Time</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Frontend-React-blue?logo=react"/>
  <img src="https://img.shields.io/badge/Backend-Node.js-green?logo=node.js"/>
  <img src="https://img.shields.io/badge/Database-PostgreSQL-blue?logo=postgresql"/>
  <img src="https://img.shields.io/badge/AI-Gemini-purple"/>
  <img src="https://img.shields.io/badge/License-MIT-success"/>
</p>

---

# 📌 Overview

**Campus Matrix** is a modern **digital campus navigation platform** that allows administrators to visually design campus layouts and share them with students, visitors, and staff.

Instead of relying on outdated printed maps or confusing directions, users can explore buildings, floors, classrooms, and facilities directly from their devices using an **interactive campus map**.

---

# ❗ Problem

Large campuses often face navigation issues:

- 🏫 Visitors cannot easily locate buildings
- 📚 Students struggle to find classrooms and labs
- 🔄 Departments frequently change locations
- 🗺 Printed maps quickly become outdated
- 🔍 Searching for rooms or schedules is inefficient

---

# 💡 Solution

**Campus Matrix replaces static campus maps with a dynamic digital navigation system.**

Creators draw buildings on satellite imagery, map floors, rooms, timetables, faculty and photos, then publish **one shareable link**. Every update is reflected instantly for everyone opening the map.

---

# 🚀 Key Features

## 🧑‍💻 Creator Studio

- 🏢 Draw buildings/blocks on satellite imagery
- 🏗 Define floors inside buildings
- 🚪 Design rooms: type, branch, capacity, rotation, color
- 📅 Weekly timetables (Mon–Sat, templates + custom grids, overlap blocking)
- 👥 Staff rooms get a multi-faculty roster
- 📸 Room photos (Neon Object Storage, inline fallback)
- 🔗 Publish read-only public links, regenerate or unpublish anytime

## 🗺 Interactive Campus Map (viewer)

- 🔍 Zoom/pan, staged building targeting with a floating *Show rooms* pill
- 🏢 Floor picker + bottom-sheet rooms (desktop side panel)
- 📋 Room details: photo, faculty, grouped timetable, today's status
- ✨ **Ask-campus assistant** — grounded AI answers + *Show on map* navigation
- 🧭 Live GPS dot with distance/bearing/ETA guidance

## 🛠 Admin Console

- 🖼 Campus layout review, creator approvals, usage analytics

---

## 📍 GPS Location Tracking

Users can view their **real-time position on the campus map**.

```
User opens campus link
        ↓
Browser requests GPS permission
        ↓
Location detected
        ↓
Converted to campus coordinates
        ↓
📍 "You Are Here" marker appears
```

This helps visitors understand their location relative to campus buildings.

---

## 🔎 AI Campus Assistant

Users ask natural language questions answered **only from the live campus data**
(rooms, timetables, faculty) — the model can't invent places.

**Example queries**

```
Where is VDLH-1?
What class is happening in E3 right now?
Which labs are free today?
Take me to the CSE staff room
```

Endpoint: `POST /api/assistant/ask` (share-token scoped, rate-limited).
Enable with `GEMINI_API_KEY` in `Server/.env` — without it the Ask button
hides itself and nothing breaks.

---

## 📱 Mobile Friendly Viewer

The viewer is mobile-first: full-screen map with a drag-to-snap bottom sheet
(peek / collapsed / open), and a floating side panel on laptop/desktop.

---

# 🏗 System Architecture

```
        ┌────────────────────┐
        │   React Frontend   │
        │  (Vite SPA, Konva, │
        │   Leaflet, Redux)  │
        └──────────┬─────────┘
                   │  REST / JSON
                   ▼
           ┌─────────────────┐
           │  Node.js Server │
           │   Express API   │
           └────────┬────────┘
                    │
        ┌───────────┴───────────┐
        ▼                       ▼
  PostgreSQL (Neon)     Gemini AI Assistant
  + Object Storage      (grounded Q&A)
```

---

# 🧩 Tech Stack

## 🎨 Frontend

| Technology | Purpose |
|------------|--------|
| ⚛ React 19 | UI framework |
| 🧠 Redux Toolkit | State management |
| 🗺 Konva + Leaflet | Canvas map engine + satellite/guidance |
| 🎨 TailwindCSS | Styling |
| 🔗 Axios | API communication |

---

## 🖥 Backend

| Technology | Purpose |
|------------|--------|
| 🟢 Node.js 18+ | Backend runtime |
| 🚏 Express.js 4 | REST API |
| 🐘 PostgreSQL (Neon) | Database + S3-style object storage |
| 🔐 JWT (session-bound) | Authentication |

---

## 🤖 AI Layer

| Technology | Purpose |
|------------|--------|
| ✨ Gemini (`gemini-3.8-flash`, auto-fallback) | Grounded campus Q&A, JSON map targets |
| 🧠 Legacy RAG hook | `POST /api/search` → external ML service (optional) |

---

# 📂 Project Structure

```
CampusMatriX
├── Client/               # Vite SPA (Viewer / Creator / Admin)
│   ├── src/pages/        # viewer, creator, admin, auth
│   ├── src/components/   # floor, creator, editor, layout, modals
│   ├── src/api/          # axios client + per-domain modules
│   └── .env.example
├── Server/               # Express API
│   ├── src/controllers | routes | models | middleware | services | config
│   ├── database/migrations/   # idempotent SQL (run via npm run db:init)
│   └── .env.example
├── render.yaml           # Render blueprint (backend API; frontend lives on Vercel)
└── README.md
```

---

# ⚙ Installation

## 1️⃣ Clone Repository

```bash
git clone https://github.com/PailaKarthik/CampusMatriX.git
cd CampusMatriX
```

---

## 2️⃣ Database (Neon, free)

Create a Neon project and copy two connection strings:

- **Pooled** (`…-pooler…?sslmode=require`) → `DATABASE_URL`
- **Direct** (no `-pooler`) → `DATABASE_URL_DIRECT` (used by `db:init`)

---

## 3️⃣ Backend

```bash
cd Server
cp .env.example .env   # fill DATABASE_URL, DATABASE_URL_DIRECT, JWT_SECRET (32+ chars)
npm install
npm run db:init        # idempotent — safe to re-run after every pull
npm run dev            # http://127.0.0.1:5000
```

## 4️⃣ Frontend

```bash
cd ../Client
cp .env.example .env   # VITE_API_URL=/api works with the Vite proxy
npm install
npm run dev            # http://localhost:5173  (/api → :5000)
```

### Environment reference

| File | Required | Optional |
| --- | --- | --- |
| `Server/.env` | `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN` | `DATABASE_URL_DIRECT`, `GEMINI_API_KEY` (+`GEMINI_MODEL`), `STORAGE_BUCKET/ENDPOINT/REGION/ACCESS_KEY_ID/SECRET_ACCESS_KEY`, `BODY_LIMIT`, rate-limit/shutdown tunables |
| `Client/.env` | — | `VITE_API_URL` (production backend URL, baked in at **build** time) |

`.env` files are never committed — see `.gitignore` and the `.env.example` files.

---

# 🔗 Example API Endpoints

### 🔐 Authentication

```
POST /api/auth/register
POST /api/auth/login
```

---

### 🏢 Projects / Map Data

```
POST /api/projects
GET  /api/projects
GET  /api/public/:token          # share-link campus payload
GET  /api/public/block/:blockId
GET  /api/public/floor/:floorId
POST /api/assistant/ask         # { token, question, day?, time? }
GET  /api/assistant/status      # { enabled }
POST /api/storage/sign          # presigned photo upload (creator)
```

---

### 🤖 AI Q&A

```json
POST /api/assistant/ask
{ "token": "campus-share-token", "question": "Where is VDLH-1?" }
```

---

# 📈 Scalability

- 🏫 Multiple campuses per account, share links per campus
- ⚙ Modular frontend/backend; idempotent migrations
- 🤖 AI + storage are optional add-ons with graceful fallbacks
- 🗺 Efficient canvas rendering for large maps
- 📱 Mobile-first viewer, desktop side panel

---

# 🔒 Security

- 🔐 Session-bound JWT, bcrypt password hashing
- 📖 Public map links are read-only; creator routes need approval
- 🛡 Strict input parsing on every write (ids, coordinates, colors, ≤5 MB photos)
- 🧱 Helmet, HPP, compression, per-route rate limits; 5xx details scrubbed in production
- 🌍 Production refuses wildcard CORS with credentials — set the exact frontend origin

---

# 🚀 Deploy free: Render API + Vercel frontend (+ Neon DB)

Backend = Render **Web Service** (Node). Frontend = Vercel (edge CDN).
Database stays on Neon.

**1. Backend** — Render Dashboard → New + → Blueprint → select repo
(`render.yaml` declares the API service):
- Env: `NODE_ENV=production`, `DATABASE_URL` (Neon pooled),
  `DATABASE_URL_DIRECT` (Neon direct, for `db:init`), `JWT_SECRET` (Generate),
  `CORS_ORIGIN` = placeholder for now (step 3),
  optional `GEMINI_API_KEY`, `STORAGE_*`
- Deploy. Copy the API URL, e.g. `https://campus-matrix-api.onrender.com`.
  Health lives at `/health/live`. Pre-deploy runs `npm run db:init` every deploy.

**2. Frontend** — Vercel Dashboard → Add New → Project → import repo:
- Root Directory: `Client` (Framework preset: Vite — `Client/vercel.json`
  already sets build `npm run build`, output `dist`, SPA rewrite to `/index.html`)
- Environment: `VITE_API_URL=https://<your-api>.onrender.com/api` (with `/api`)
- Deploy. Copy the app URL, e.g. `https://campus-matrix.vercel.app`.

**3. Wire them** — back on Render API → Environment → set
`CORS_ORIGIN=https://<your-app>.vercel.app` → Manual Deploy → redeploy.
(Vite bakes `VITE_API_URL` at build time, so changing it needs a Vercel
redeploy; changing `CORS_ORIGIN` needs a Render redeploy.)

**Free-tier notes:** Render sleeps after ~15 min idle (first request can take
up to ~60 s — the client’s 30 s API timeout and loaders account for this, warm
with one `/health/live` hit before demos); Vercel stays instant on the edge;
set `CORS_ORIGIN` exactly; rotating `JWT_SECRET` signs everyone out.
**Assistant region blocks:** Google checks the *server's* egress IP, and
rejects some cloud IP ranges with `User location is not supported` — even in
supported countries (flaky geo-IP; widely reported from Singapore/US hosts).
Retrying can't fix it. Fix = recreate the API service in another Render region
(Oregon is the safest bet) or set `AI_PROXY_URL` to route just the Gemini call
through a proxy; the real Google wording lands in the server logs.

---

# ✅ Production Checklist

- [x] Production env validation (strong JWT, no wildcard CORS + credentials)
- [x] Central error handler, request IDs, graceful shutdown, pg pool guards
- [x] Parameterized SQL, strict validators, photo index sized for multi-MB URLs
- [x] Client error boundary + suspense fallback, two-tap deletes (no `window.confirm`)
- [x] Lockfiles committed, `.env` never committed, `render.yaml` + `vercel.json` + health probes

---

# 🌟 Future Improvements

- 🧭 Indoor navigation routes
- 🥽 AR campus navigation
- 📅 Room booking system
- 🎉 Event discovery features
- 📊 Richer campus analytics

---

# 🤝 Contributing

```
1. Fork the repository
2. Create a new branch
3. Commit your changes
4. Open a pull request
```

---

# 📜 License

MIT License — see [LICENSE](LICENSE).

---

# ⭐ Support

If you like this project, consider giving it a **star ⭐ on GitHub**.
