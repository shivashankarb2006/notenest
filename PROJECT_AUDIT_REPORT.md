# NoteNest — Project Audit & Production Failure Report

**Audit Date:** 30 December 2026
**Live Frontend Audited:** `https://notenest-weld.vercel.app` (Vercel project `notenest`, ID `prj_WcoALP7pozik8463rQaqbPaprYWp`)
**GitHub Repository:** `https://github.com/shivashankarb2006/notenest` (branch `main`, base commit `93ae378`)

---

## 1. Existing Architecture Identified

| Layer | Technology | Location | Status |
| --- | --- | --- | --- |
| **Frontend** | React 19 + TypeScript + Vite 6 + Lucide React + `react-markdown` + `remark-gfm` + `jsPDF` | `frontend/` | Working locally; deployed to Vercel (`https://notenest-weld.vercel.app`) |
| **Backend** | Node.js + Express 4 + TypeScript + Socket.IO 4 | `backend/` | Working locally; **NOT yet deployed** on Render |
| **Local Database** | SQLite (`sql.js` WebAssembly engine) | `backend/data/notenest.sqlite` | Working locally; currently contains **0 notes** |
| **Production Database Adapter** | PostgreSQL (`pg` Pool, auto SSL, JSONB tags, TIMESTAMPTZ, atomic `version + 1`) | `backend/src/pgDb.ts` | Ready; **Neon PostgreSQL instance NOT yet provisioned** |
| **Migration Tool** | SQLite → PostgreSQL idempotent upserter (`npm run migrate:pg`) | `backend/src/migrate-sqlite-to-postgres.ts` | Ready |
| **Git Repository** | Isolated repo in `P8/` (`origin` → `shivashankarb2006/notenest`) | `.git/` | Clean commit `93ae378` pushed to `main` |
| **Vercel Config** | Vite preset, `dist` output, SPA rewrite `/(.*) -> /index.html`, security headers | `frontend/vercel.json` | Linked to `main`; **`0` environment variables configured** |
| **Render Config** | Free Node Web Service blueprint (`rootDir: backend`, `/health` check) | `render.yaml` | Updated to `DATABASE_URL` (`sync: false`) for **Neon PostgreSQL** |

---

## 2. Production Failure Root-Cause Trace

### Reported Error
```text
Unexpected token '<', "<!doctype "... is not valid JSON
```
Observed symptoms on `https://notenest-weld.vercel.app`:
- **Offline** sync indicator pill
- **Zero** notes
- API loading failure banner

### Complete Request Lifecycle Trace

1. `frontend/src/constants.ts` evaluated `import.meta.env.VITE_API_URL`.
2. Vercel `filter_project_envs` confirmed `envs: []` (**zero** environment variables set on project `notenest`).
3. Therefore `API_BASE_URL` defaulted to `""` (empty string), and `SOCKET_URL` became `undefined`.
4. `fetchNotes()` sent `GET https://notenest-weld.vercel.app/notes` (same-origin on Vercel instead of an Express backend).
5. `frontend/vercel.json` rewrites `/(.*) -> /index.html` for SPA routing, so Vercel answered `GET /notes` with HTTP `200 OK` and `Content-Type: text/html` containing `<!doctype html>...` (non-browser `curl` probes also hit Vercel's `403 X-Vercel-Mitigated: challenge` bot checkpoint, which returns `text/html`).
6. Previously, `frontend/src/services/api.ts` only checked `if (!response.ok)` — it did **not** check `Content-Type` before calling `response.json()`. Parsing `<!doctype html>...` as JSON threw `SyntaxError: Unexpected token '<', "<!doctype "... is not valid JSON`.
7. Simultaneously, `createNoteNestSocket()` attempted to connect Socket.IO to `https://notenest-weld.vercel.app/socket.io` (Vercel does not host a persistent Socket.IO server), forcing the sync pill to **Offline**.
8. `curl https://notenest-backend.onrender.com/health` timed out with `0` bytes after 15s, confirming no Render backend is live at that URL yet.

---

## 3. Feature-by-Feature Audit

| Feature | Local Implementation | Production Status |
| --- | --- | --- |
| Create / Read / Update / Delete notes | Complete (`backend/src/routes/notes.ts`, `App.tsx`, `NoteModal.tsx`, `DeleteModal.tsx`) | Blocked until Render + Neon are deployed and `VITE_API_URL` is set |
| Search (title, content, tags) | Complete (`utils/notes.ts`) | Ready |
| Tag filter chips & clear filter | Complete (`Sidebar.tsx`, `NoteCard.tsx`) | Ready |
| Pin to top ordering | Complete (backend SQL `ORDER BY pinned DESC` + frontend `sortNotes`) | Ready |
| 8 Card colour presets | Complete (`constants.ts`, `NoteModal.tsx`) | Ready |
| Markdown editor + toolbar + Preview | Complete (`NoteModal.tsx`, `MarkdownView.tsx`) | Ready |
| XSS & unsafe URL protection | Complete (no `rehype-raw`, no `dangerouslySetInnerHTML`, `sanitizeUrl`) | Ready |
| PDF export (`notenest-notes.pdf`) | Complete (`jsPDF`, multi-page, empty guard) | Ready |
| Markdown export (`notenest-notes.md`) | Complete (UTF-8 Blob, empty guard) | Ready |
| Real-time Socket.IO sync | Complete (`socket.ts`, deduplication, `version` guard, reconnect) | Blocked until Render backend is deployed and `VITE_SOCKET_URL` is set |
| Database persistence | SQLite locally (`0` notes) + PostgreSQL adapter (`pgDb.ts`) | Blocked until Neon PostgreSQL `DATABASE_URL` is supplied to Render |
| Health endpoint (`/health`) | Updated to return `"database": "connected"` + `"databaseEngine"` after real `COUNT(*)` query | Ready |
| Frontend HTML/non-JSON API guard | **Fixed** in `frontend/src/services/api.ts` + `App.tsx` | Fixed in code; covered by unit tests |

---

## 4. Fixes Applied in This Recovery Pass

1. **Hardened API Client (`frontend/src/services/api.ts`):**
   - Explicitly checks `isApiConfigured()` in production builds (`MISSING_API_URL` diagnostic error instead of calling same-origin SPA `/notes`).
   - Checks HTTP status, inspects `Content-Type`, detects `text/html` / `<!doctype html` bodies on **both** OK and error responses, logs failing method/endpoint/status/content-type to console, and throws structured `ApiError` (`UNEXPECTED_HTML_RESPONSE`, `INVALID_CONTENT_TYPE`, `INVALID_JSON`). Never leaks raw HTML as a JSON syntax error.
2. **Prevented Spurious Socket.IO Loop When Unconfigured (`frontend/src/App.tsx`):**
   - When `VITE_API_URL` is absent in production, Socket.IO stays cleanly `offline` instead of hammering Vercel with doomed WebSocket attempts.
3. **Standardized `/health` Contract (`backend/src/app.ts`):**
   - Returns `{ status: "ok", service: "NoteNest API", database: "connected", databaseEngine: "sqlite" | "postgresql", notesCount, timestamp }` after querying the live database (`503` with `database: "disconnected"` on failure).
4. **Updated Render Blueprint for Neon PostgreSQL (`render.yaml`, `backend/.env.example`):**
   - Replaced Render's 30-day expiring free Postgres with `DATABASE_URL` (`sync: false`) so the user can supply a free persistent **Neon PostgreSQL** connection string securely in Render's dashboard, and pre-filled `FRONTEND_URL: https://notenest-weld.vercel.app`.
5. **Added API Client Guardrail Tests (`frontend/src/__tests__/api.test.ts`):**
   - Verifies HTML 200, HTML 404, non-JSON content-type, invalid JSON, valid JSON, and structured backend error handling.

---

## 5. Remaining External Steps Required for Full Go-Live

No Neon CLI/MCP or Render CLI/MCP plugin is installed in this environment (and paid provisioning / third-party logins require user action). To bring NoteNest fully online:
1. Provision a free **Neon PostgreSQL** database and copy its pooled/direct connection string (`DATABASE_URL`).
2. Create **Render Web Service** (`notenest-backend`) from `shivashankarb2006/notenest` using `render.yaml`, paste `DATABASE_URL` securely inside Render (never in chat), and deploy.
3. Share the resulting Render URL (e.g., `https://notenest-backend.onrender.com`) so `VITE_API_URL` and `VITE_SOCKET_URL` can be saved on Vercel (`notenest-weld`), redeployed, and live-verified across two browser tabs.
