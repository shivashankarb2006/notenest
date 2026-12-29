# NoteNest — AI-Assisted Development Prompt Log

> **Honesty Disclosure:** This project was built inside one Antigravity session using the single **Complete Project Development Master Prompt** supplied by the user rather than six separate historical chat sessions. Below is the actual master prompt breakdown and how each required stage was executed, debugged, and verified.

---

## Master Prompt Summary

- **Project:** NoteNest — Collaborative AI-Assisted Note-Taking Application (`Two Minds, One AI`)
- **Subject:** AI-Assisted Software Development Lab — Program 08
- **Core Requirement:** Build, install, test, debug, verify in browser, and document a complete full-stack note-taking app following the 5 stages in order:
  `NOTES API → REACT INTERFACE → LIVE SYNCHRONIZATION → MARKDOWN PREVIEW → EXPORT`

---

## Stage-by-Stage Execution & Outcomes

### 1. Notes API Stage (Express + TypeScript + SQLite)
- **Prompt Objective:** Implement `GET /notes`, `POST /notes`, `PUT /notes/:id`, and `DELETE /notes/:id` with persistent SQLite storage, strict request validation (non-empty title, content string, tags array, hex colour, boolean pinned), preserved `createdAt`, proper 200/201/400/404 responses, and centralized error handling.
- **Files Produced:**
  - `backend/src/config.ts`
  - `backend/src/types.ts`
  - `backend/src/errors.ts`
  - `backend/src/validation.ts`
  - `backend/src/db.ts`
  - `backend/src/routes/notes.ts`
  - `backend/src/app.ts`
  - `backend/src/server.ts`
- **Issue Encountered & Outcome:** Installing `better-sqlite3` on Windows + Node.js v22.23.2 aborted prebuild lookup and failed inside `node-gyp` with `ECONNRESET` while downloading headers. Rather than forcing C++ build tools, `backend/src/db.ts` was migrated to `sql.js` (genuine SQLite 3 compiled to WebAssembly) writing an atomic `.sqlite` file to `backend/data/notenest.sqlite`. Backend install then completed cleanly in 18 seconds.

### 2. React Interface Stage
- **Prompt Objective:** Create a polished, responsive NoteNest dashboard connected to the Express API with a card grid/list toggle, pin-to-top ordering, colour presets, clickable tag chips with clear filter, live case-insensitive search (title, content, tags), Add/Edit modal with validation, delete confirmation, loading/empty states, and offline retry handling.
- **Files Produced:**
  - `frontend/src/constants.ts`, `frontend/src/types.ts`, `frontend/src/services/api.ts`, `frontend/src/utils/notes.ts`
  - `frontend/src/components/Header.tsx`, `Sidebar.tsx`, `NoteCard.tsx`, `NoteModal.tsx`, `DeleteModal.tsx`, `EmptyState.tsx`, `ToastContainer.tsx`
  - `frontend/src/App.tsx`, `frontend/src/index.css`, `frontend/src/main.tsx`
- **Outcome:** Full responsive dashboard built and wired to `/notes`.

### 3. Live Synchronization Stage (Socket.IO)
- **Prompt Objective:** Real server-based synchronization using Socket.IO (`note:created`, `note:updated`, `note:deleted`) without `localStorage` simulation. Handle connect/disconnect/reconnect, prevent duplicate listeners and duplicate notes, and block stale updates.
- **Files Produced / Updated:**
  - `backend/src/socket.ts` (attached to `http.Server`, also emits `presence:count`)
  - `frontend/src/services/socket.ts`
  - `frontend/src/App.tsx` (`useEffect` cleanup, `deletedIdsRef`, `reconcileServerNotes` on reconnect)
  - `frontend/src/utils/notes.ts` (`mergeNoteUpsert` version guard)
- **Outcome:** Real-time broadcasting wired cleanly across backend and frontend with React `StrictMode` listener cleanup.

### 4. Markdown Preview & Security Stage
- **Prompt Objective:** Add Edit and Preview modes supporting headings, paragraphs, bold, italic, lists, numbered lists, links, blockquotes, inline code, code blocks, and GitHub Flavoured Markdown. Disable raw HTML, sanitize URLs, prevent XSS, and never use `dangerouslySetInnerHTML`.
- **Files Produced:**
  - `frontend/src/components/MarkdownView.tsx`
  - `frontend/src/utils/markdown.ts` (`sanitizeUrl`)
  - Formatting toolbar inside `frontend/src/components/NoteModal.tsx`
- **Outcome:** Unsafe HTML renders strictly as escaped text; `javascript:`, `data:`, `vbscript:`, control-character obfuscated schemes, and protocol-relative `//` URLs are blocked.

### 5. Export Functionality Stage
- **Prompt Objective:** Implement PDF export (application title, export date, titles, contents, tags, dates, pinned status, multi-page support, long notes) and Markdown export (`notenest-notes.md`, required format with `---` separators, special chars preserved), plus empty-state protection.
- **Files Produced:**
  - `frontend/src/utils/export.ts` (`buildNotesPdfDocument`, `exportNotesToPdf`, `exportNotesToMarkdown`)
  - `frontend/src/utils/markdown.ts` (`formatNotesAsMarkdown`)
- **Outcome:** Both client-side exports implemented with empty-note guards and multi-page pagination verified by unit tests.

### 6. Testing & Debugging Prompts (Executed Checks)
- **Backend tests:** `backend/tests/api.test.ts` (Supertest CRUD, validation, 404s, malformed JSON, SQLite close/reopen persistence) and `backend/tests/socket.test.ts` (multi-client real-time create/update/delete + disconnect/reconnect).
- **Frontend tests:** `frontend/src/__tests__/App.test.tsx`, `MarkdownView.test.tsx`, and `export.test.ts`.
- **Bugs Caught & Fixed During Testing:**
  1. `App.test.tsx`: `getByRole('button', { name: /clear search/i })` matched two buttons (`"Clear search"` in the header and `"Clear search query"` in the active filter pill). Fixed selector to exact `'Clear search'`.
  2. `App.test.tsx`: Direct simulated Socket.IO callbacks triggered React `act(...)` warnings. Wrapped `emitServerEvent` in `act(...)`.
  3. **Re-run Result:** Frontend Vitest suite passed **16 / 16 tests** across 3 files with zero warnings, and `tsc --noEmit && vite build` succeeded.
  4. **Backend Re-run Result:** After switching from `better-sqlite3` to `sql.js`, fixing `locateFile` (`require.resolve('sql.js')`), attaching Socket.IO after `http.createServer(app)`, and removing redundant `httpServer.close()` inside `io.close()`, backend Vitest passed **13 / 13 tests** across 2 files and `tsc` built cleanly.
  5. **Live Proxy & Restart Persistence Checks:** Verified `GET /health`, two real Socket.IO clients syncing create/update/delete events through Vite proxy `http://127.0.0.1:5174` (after adding port `5174` to backend CORS defaults because port `5173` was occupied by another app), and confirmed SQLite persistence across a full backend process restart (`backend/data/notenest.sqlite`, `16384` bytes).
  6. **Interactive Browser QA Status:** The browser subagent run was canceled by the user before completing on `http://127.0.0.1:5174/`; remaining visual/two-tab manual checks are documented in `TESTING_REPORT.md` and `LAB_RECORD.md`.
