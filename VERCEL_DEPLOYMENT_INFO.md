# Vercel Deployment Information — SkillBridge

- **Project Name:** SkillBridge (`@skillbridge/monorepo`)
- **GitHub Repo & Branch to Deploy:** `https://github.com/Balaji1718/skill-bridge-connect.git` — branch `main`
- **Architecture:** Full-stack monorepo (npm workspaces) — React 18 + Vite + TypeScript SPA (`frontend/`) with Firebase Auth/Firestore/Analytics (client-side) and an Express 5 Node.js API (`backend/server.js`) exposed on Vercel as a Serverless Function via `api/index.js`. No Python workers, cron jobs, WebSockets, or local database files.

- **Vercel Project Setup (Recommended: Single Full-Stack Project):**
  - Root Directory: `.` (repository root)
  - Framework Preset: `Other` (or `Vite` — `vercel.json` overrides commands, output directory, and rewrites)
  - Install Command: `npm install` (explicitly set in `vercel.json` so npm workspaces hoist backend dependencies and Vercel does not select `bun.lock`/`bun.lockb`)
  - Build Command: `npm run build`
  - Output Directory: `frontend/dist`
  - Node.js Version: `22.x` (local dev verified on `v22.21.0`; `20.x` also compatible — no `engines` field is pinned in `package.json`)

  *(Optional Alternative: Separate Backend & Frontend Projects — only needed if you want independent deploys. For a separate frontend project, set Root Directory `frontend`, Build Command `npm run build`, Output Directory `dist`, and set `VITE_API_URL` to the backend project URL.)*

- **Required Environment Variables:**

| KEY | Required/Optional | Where used (frontend/backend) | Description / Format |
| --- | --- | --- | --- |
| `GROQ_API_KEY` | Required (for AI features) | backend (`backend/services/groqService.js`, `backend/lib/groq.ts`) | Groq API key string (`gsk_...`) used by `POST /api/groq`. |
| `FRONTEND_URL` | Optional (Recommended if separate domains) | backend (`backend/server.js`) | Allowed CORS origin URL, e.g. `https://<your-app>.vercel.app`. Supports comma-separated values. Defaults to same-origin (`VERCEL_URL`) on Vercel and `http://localhost:8080` / `http://localhost:5173` in local dev. |
| `ALLOWED_ORIGINS` | Optional | backend (`backend/server.js`) | Additional comma-separated CORS origin URLs (e.g. custom domain + preview URLs). |
| `SMTP_HOST` | Optional (Required to send real emails) | backend (`backend/services/emailService.js`) | SMTP server hostname (e.g. `smtp.gmail.com`). If unset, email endpoints gracefully skip sending. |
| `SMTP_PORT` | Optional | backend (`backend/services/emailService.js`) | SMTP port number (default `587`; `465` enables TLS `secure: true`). |
| `SMTP_USER` | Optional (Required with `SMTP_HOST`) | backend (`backend/services/emailService.js`) | SMTP username / email account. |
| `SMTP_PASS` | Optional (Required with `SMTP_HOST`) | backend (`backend/services/emailService.js`) | SMTP password or provider app password. |
| `EMAIL_FROM` | Optional | backend (`backend/services/emailService.js`) | Sender header string, e.g. `SkillBridge <no-reply@yourdomain.com>`. |
| `VITE_API_URL` | Optional | frontend (`frontend/src/lib/groq.ts`) | Leave **unset** for single-project Vercel deploys (defaults to relative `/api/groq` in production builds and `http://localhost:3001` in local dev). Set to `https://<backend-host>` only if deploying backend separately. |
| `API_BASE` | Optional (unused helper) | backend (`backend/services/emailTriggers.js`) | Base URL for the standalone `emailTriggers.js` helper (defaults to `http://localhost:3001`). Not currently imported by app code. |
| `PORT` | Optional (local dev only) | backend (`backend/server.js`) | Local server port (default `3001`; ignored on Vercel). |
| `NODE_ENV` | Auto-set by Vercel | backend (`backend/server.js`, `backend/services/emailService.js`) | `production` on Vercel; disables dev localhost CORS fallback and Ethereal SMTP auto-account creation. |
| `VITE_GROQ_API_KEY` | Unused / Legacy | frontend (`frontend/src/vite-env.d.ts`) | Declared in `vite-env.d.ts` only — not read anywhere. Do **not** expose your Groq key to the client bundle. |

- **External Services & Hardcoded URLs to Update:**
  - **Firebase Authentication (`skillbridge-ad868`):** Add your production Vercel domain (`<your-app>.vercel.app`, and any custom domain) to **Firebase Console → Authentication → Settings → Authorized domains**. (Currently only email/password auth is wired in `AuthContext.tsx`, so no OAuth callback URLs are registered in code, but Authorized Domains should still be updated.)
  - **Firebase Hosting (`firebase.json`):** Legacy static hosting config pointing to `frontend/dist` remains in repo; no code changes needed, just stop deploying to Firebase Hosting once cut over to Vercel (Firestore & Auth remain hosted on Firebase).
  - **Local `frontend/.env` (untracked):** Currently contains a `VITE_API_URL` pointing to an old `*.onrender.com` URL. Update or remove it locally after migration so local builds do not point at Render.
  - **No `*.onrender.com` URLs hardcoded in source code:** Verified across `frontend/` and `backend/`.
  - **Local `http://localhost:3001` fallbacks:**
    - `frontend/src/lib/groq.ts` — now falls back to `http://localhost:3001` **only** when `import.meta.env.DEV` is true; production builds default to same-origin `""` (`/api/groq`).
    - `backend/services/emailTriggers.js` — still defaults `API_BASE` to `http://localhost:3001` (helper is not currently imported).
  - **Firebase client config:** Currently hardcoded in `frontend/src/lib/firebase.ts` and `backend/lib/firebase.ts` (project `skillbridge-ad868`, `authDomain: skillbridge-ad868.firebaseapp.com`). These are client-side identifiers, not server secrets; keep Firestore rules (`firestore.rules`) enforced.

- **Serverless Blockers / Limitations Found:**
  - **Fire-and-forget email sending (resolved for Vercel):** Previously `/api/email/*` kicked off `emailService.sendTemplate(...)` without awaiting and returned `202` immediately, which gets terminated early in serverless functions. `backend/server.js` now awaits email sends when `process.env.VERCEL` is set (keeping non-blocking behavior locally).
  - **In-memory email deduplication cache (`backend/services/emailService.js`):** Uses a process-local `Map` with a 30s TTL. On Vercel serverless, memory is ephemeral and not shared across instances/cold starts, so deduplication is best-effort only. For strict idempotency, back it with Firestore or Upstash Redis.
  - **ESM dotenv timing issue (resolved):** `backend/services/emailService.js` previously read `process.env.SMTP_*` at module evaluation time before `dotenv.config()` executed in `backend/server.js`, and initiated an Ethereal test account call at startup outside production. Refactored to lazy `getTransporter()` initialization and disabled Ethereal auto-creation on Vercel.
  - **Dynamic template file reads (`backend/templates/*.{html,txt}`):** `emailService.js` reads templates dynamically via `fs.readFileSync(path.join(__dirname, "..", "templates", ...))`. Mitigated by adding `"includeFiles": "backend/templates/**"` under `functions["api/index.js"]` in `vercel.json`.
  - **Circular workspace self-dependency (`frontend/package.json`):** Contains `"@skillbridge/monorepo": "file:.."` (never imported anywhere in code), which creates a nested symlink path locally under `frontend/node_modules/@skillbridge/monorepo/...`. Consider removing that unused dependency (and regenerating `package-lock.json`) in a follow-up cleanup if `npm install` ever hits symlink issues.
  - **Multiple lockfiles:** Both npm (`package-lock.json` at root, `frontend/`, `backend/`) and Bun (`bun.lock`, `bun.lockb`) exist. `vercel.json` pins `"installCommand": "npm install"` to avoid ambiguity.
  - **Unused files/dirs:** `backend/controllers/`, `backend/routes/`, and `backend/server/` are empty. `backend/lib/firebase.ts`, `backend/lib/groq.ts`, `backend/lib/utils.ts`, and `backend/services/emailTriggers.js` are not imported by `backend/server.js`.
  - **No `build` script in `backend/package.json`:** Root `npm run build:all` fails because `backend` has no `build` script; Vercel uses `npm run build` (frontend only), which succeeds.
  - **No backend filesystem writes, cron jobs, `setInterval`, WebSockets, or heavy native/Python binaries found.**

- **Files Modified / Added:**
  - Modified: `backend/server.js` (exported Express `app`, guarded `app.listen()` with `!process.env.VERCEL && isMainModule`, added multi-origin CORS support via `ALLOWED_ORIGINS`/`FRONTEND_URL`/`VERCEL_URL`, awaited email sends on Vercel)
  - Modified: `backend/services/emailService.js` (lazy `getTransporter()` so env vars load reliably after `dotenv.config()`, guarded Ethereal auto-init with `!VERCEL` and `try/catch`, preserved 30s dedupe cache and template loading)
  - Modified: `frontend/src/lib/groq.ts` (default to relative `/api/groq` in production builds, `http://localhost:3001` only in dev, strip trailing slash from `VITE_API_URL`)
  - Modified: `frontend/src/vite-env.d.ts` (added `VITE_API_URL` type declaration)
  - Modified: `.gitignore` (added `.vercel`)
  - Added: `api/index.js` (Vercel serverless entrypoint re-exporting `backend/server.js`)
  - Added: `vercel.json` (install/build/output config, `includeFiles` for `backend/templates/**`, `/api/(.*)` and `/health` rewrites to `/api/index.js`, SPA fallback to `/index.html`)
  - Added: `.vercelignore` (excludes local env files, caches, `node_modules`, build outputs, `bun.lock`/`bun.lockb`, and docs from CLI uploads)
  - Added: `VERCEL_DEPLOYMENT_INFO.md` (this deployment manifest)

- **Build & Test Verification Result:**
  - `node --check api/index.js backend/server.js backend/services/emailService.js` — **PASS**
  - Serverless import smoke test (`import('./api/index.js')`) — **PASS** (default export is Express `app` function; does not call `app.listen()` when imported)
  - API smoke test (`GET /health` with allowed origin `http://localhost:8080` and blocked origin `https://evil.example.com`) — **PASS** (`200 OK`, CORS header reflected only for allowed origin)
  - Vercel email route smoke test (`POST /api/email/welcome` with `VERCEL=1` and no SMTP configured) — **PASS** (`202 {"status":"skipped"}`, no Ethereal call)
  - Frontend typecheck (`./frontend/node_modules/.bin/tsc -p frontend/tsconfig.app.json --noEmit`) — **PASS**
  - Production build (`npm run build`) — **PASS** (`frontend/dist` generated; non-blocking Vite >500 kB chunk warning on `dist/assets/index-DCVPB5Ch.js`)
  - Test suite (`npm test` / Vitest) — **PASS** (`1 passed (1)`)
