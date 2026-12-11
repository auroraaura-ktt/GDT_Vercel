# Deploy MiitVerse on Vercel with Docker (Container Images)

This project is **monolithic**: the Node.js/Express server already serves the
built React frontend (from `server/public`) **and** the `/api` routes. So we
deploy a **single OCI container** to Vercel using a `Dockerfile.vercel`. Vercel
auto-detects that file at the repo root, routes **all traffic** to the
container, and injects `$PORT` at runtime.

> No `vercel.json` is required for this setup. Rewrites/services are only needed
> when a project is split into multiple separately-built backends/frontends. Our
> single container handles the whole app on one origin, so relative `/api` calls
> just work.

---

## 1. Files in this repo (already created)

| File | Purpose |
|------|---------|
| `Dockerfile.vercel` | Multi-stage build: (1) build React/Vite frontend, (2) run the Express server serving `server/public` + `/api`. Listens on `$PORT` / `0.0.0.0`. |
| `server/src/server.js` | Updated to bind `0.0.0.0` and keep using `process.env.PORT` (default 3001). |
| `.dockerignore` / `.gitignore` | Exclude secrets (`*.env`, `atlas-credentials.*`) and runtime data (`server/data/uploads`) so they never reach git or the image. `server/atlas-credentials.env` has been untracked from git. |
| `server/.env.example` | Template of every environment variable the server reads. |

The frontend already calls the API relative to the same origin
(`import.meta.env.VITE_API_BASE_URL || '/api'` in `src/lib/api.js`, plus direct
`fetch('/api/...')`), so no frontend change is needed for Vercel.

---

## 2. Environment variables

**Do not bake secrets into the image.** Add them in Vercel:

1. Open the project in Vercel → **Settings → Environment Variables**.
2. Add each key for **Production** (and Preview/Development if you want them):

```
MONGODB_URI          # e.g. mongodb+srv://user:pass@cluster.mongodb.net/MiitVerse?...
JWT_SECRET           # long random string (REQUIRED)
SENDGRID_API_KEY
SENDGRID_FROM_EMAIL
SENDGRID_FROM_NAME
DATABASE_URL          # Neon PostgreSQL connection string for video posts
```

Alternative (if you don't use a full `MONGODB_URI`):
`MONGODB_HOST`, `MONGODB_USERNAME`, `MONGODB_PASSWORD`, `MONGODB_DATABASE`,
`MONGODB_PROTOCOL`, `MONGODB_OPTIONS`.

---

## 3. Deploy

### Choose a nearby Vercel region

Set the Vercel project region close to your users and database. Vercel
cannot make a request fast when the container and MongoDB Atlas cluster are on
distant continents. A VPN changing the response time is a
strong sign of ISP routing or geographic distance, not something the React
bundle can fix. Check `/api/health` and a normal authenticated API request from
both networks to identify which path is slow.

Keep `MONGODB_URI` and Neon `DATABASE_URL` configured in Vercel. MongoDB stores
accounts and existing non-video posts; Neon stores video post records and video
bytes.

Before publishing video posts, run `npm run migrate:video-posts` from `server/`
with the Neon `DATABASE_URL` configured. The server also verifies/creates the
table and indexes when the feed first reads Neon video posts.

### Option A — GitHub (recommended)
1. Commit and push (see **Security note** below), then in Vercel:
   **Add New → Project → Import** your repo.
2. Vercel detects `Dockerfile.vercel` automatically. Set the env vars above.
3. Deploy. Vercel builds the image, pushes to Vercel Container Registry (VCR),
   and runs it as a Function listening on `$PORT`.

### Option B — Vercel CLI (`vercel deploy`)
Requires Docker on your machine (Vercel runs the container build through it):
```bash
vercel link
vercel deploy --prod
```

### Option C — Build & push the image yourself (VCR)
```bash
vercel link
vercel vcr login docker
vercel vcr build docker . --push
```

---

## 4. Verify

- `https://<your-project>.vercel.app/api/health` → `{ "status": "ok" }`
- `https://<your-project>.vercel.app/` → loads the MiitVerse frontend.
- Register/login flow, email verification (SendGrid), MongoDB-backed legacy
  reads, and Neon-backed video-post reads/playback.

---

## ⚠️ Important limitations (Vercel containers are STATELESS)

1. **Do not rely on the local JSON or upload-directory fallbacks in production.**
   MongoDB stores accounts and existing non-video posts; Neon stores video-post
   metadata and video bytes. The local JSON and disk stores are development
   compatibility fallbacks and are not shared across container instances.

2. **Stateless perception.** Do not rely on any file or in-memory state persisting
   between requests or after a cold start.

3. **Keep the image lean.** The 250 MB function size limit can be hit; the
   `.dockerignore` already excludes `node_modules`, uploads, and build output.

---

## 🔐 Security note (important)

`server/atlas-credentials.env` contained **real MongoDB credentials** and was
previously committed to git. It has been **untracked** and added to
`.gitignore` / `.dockerignore`. If this repository is (or ever was) public, or
if you are unsure, **rotate those MongoDB credentials** and update them via the
Vercel env vars. Also, `node_modules` and `server/node_modules` have been
untracked from git — they are installed at build time.
