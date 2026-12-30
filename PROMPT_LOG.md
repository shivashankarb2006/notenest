# NoteNest — AI-Assisted Development Prompt Log

> **Honesty Disclosure:** This log records the actual prompts and implementation stages executed in this workspace without fabricating historical multi-person transcripts.

---

## Stage 1 — Initial Full-Stack Build (Master Prompt)
- Built the original full-stack NoteNest application (`backend/` Express + `sql.js` SQLite + Socket.IO; `frontend/` React 19 + TypeScript + Vite + safe Markdown + jsPDF/Blob exports).
- Key debugging outcomes: replaced `better-sqlite3` with `sql.js` (zero native C++ build on Windows/Node 22), fixed `sql.js` subpath export resolution, and fixed Socket.IO shutdown double-close.
- Created GitHub repository `https://github.com/shivashankarb2006/notenest` and initial Vercel project `notenest` (`https://notenest-weld.vercel.app`).

## Stage 2 — Production Recovery Audit
- Investigated the live production error on `https://notenest-weld.vercel.app`: `Unexpected token '<', "<!doctype "... is not valid JSON`.
- Root cause confirmed via Vercel MCP (`filter_project_envs` returned `envs: []`): with no `VITE_API_URL` configured and no Render backend deployed, `fetch('/notes')` hit Vercel's SPA rewrite (`/(.*) -> /index.html`) and received `text/html` instead of JSON.
- Documented findings in [PROJECT_AUDIT_REPORT.md](PROJECT_AUDIT_REPORT.md).

## Stage 3 — Conversion to Frontend-Only Architecture (Current Production Build)
Per the user's **Frontend Repair + GitHub + Vercel** master prompt:
- **Removed runtime backend dependencies:** deleted `frontend/src/services/api.ts`, `frontend/src/services/socket.ts`, and `frontend/src/__tests__/api.test.ts`; removed `socket.io-client` and stray `"notenest": "file:.."` from `frontend/package.json`; removed Vite dev proxies; cleared backend URL constants from `constants.ts`.
- **Preserved `backend/`** untouched for academic reference only (excluded from Vercel's `frontend` build).
- **Implemented `localStorage` persistence (`frontend/src/services/notesService.ts`):** `getNotes()`, `createNote()`, `updateNote()`, `deleteNote()`, `getCategories()`, `saveNotes()`, `exportNotes()`, corrupted JSON protection, legacy key migration, and snapshot write deduplication.
- **Implemented cross-tab browser sync (`frontend/src/services/tabSync.ts`):** `BroadcastChannel('notenest-notes-sync-v1')` + `window` `storage` event fallback with `senderId` self-echo suppression and `eventId` deduplication.
- **Added `ErrorBoundary.tsx`** and updated `Header.tsx` / `App.tsx` / `NoteModal.tsx` / `DeleteModal.tsx` to replace the misleading `Offline` / SQLite labels with **`Local Storage Active`** and accurate browser-storage descriptions.
- **Bug Caught During Typecheck:** `lucide-react` v0.487.0 does not export `HardDriveOff`; replaced with `AlertTriangle`.
- **Codebase Audit Sweep:** confirmed zero remaining `fetch(`, `axios`, `API_BASE_URL`, `VITE_API_URL`, `VITE_SOCKET_URL`, `socket.io`, or `SQLite` references in `frontend/src/`.
