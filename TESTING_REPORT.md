# NoteNest — Testing & Quality Assurance Report

## Summary of Executed Checks

| Suite | Command | Result |
| --- | --- | --- |
| **Backend Automated Tests** | `npm --prefix backend test` | **PASS — 13 / 13 tests (2 files)** |
| **Frontend Automated Tests** | `npm --prefix frontend test` | **PASS — 16 / 16 tests (3 files)** |
| **Backend TypeScript Build** | `npm --prefix backend run build` | **PASS — `tsc` exited 0** |
| **Frontend TypeCheck & Production Build** | `npm --prefix frontend run build` | **PASS — `tsc --noEmit && vite build` exited 0 (4.63s)** |
| **Live Proxy + Dual Socket.IO Smoke Check** | Node `fetch` + 2 `socket.io-client` instances against `http://127.0.0.1:5174` | **PASS — health, create, update, delete sync all verified** |
| **Live OS Restart SQLite Persistence Check** | Stopped backend, restarted `dist/server.js`, queried `GET /notes`, cleaned up | **PASS — note survived restart in 16,384-byte `notenest.sqlite`** |
| **Interactive Browser Two-Tab & Visual Responsive QA** | Browser QA subagent (`http://127.0.0.1:5174/`) | **NOT COMPLETED — canceled by user before running on port 5174** |

---

## 1. Backend REST API & Database Tests (`backend/tests/api.test.ts`)

| # | Test Case | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| 1 | `GET /health` returns service status | `200 OK`, `status: "ok"`, `notesCount: 0` | Returned `200 OK` with `status: "ok"`, `notesCount: 0` | PASS |
| 2 | `POST /notes` creates a valid note | `201 Created`, generated UUID, trimmed title, deduplicated lowercase tags, lowercase hex colour, boolean `pinned`, `version: 1`, valid ISO `createdAt` | Matched all fields and returned `201` | PASS |
| 3 | `GET /notes` retrieves notes pinned-first | `200 OK`, array with pinned note at index `0` | Returned pinned note before unpinned note | PASS |
| 4 | `PUT /notes/:id` updates note & preserves `createdAt` | `200 OK`, updated fields, original `createdAt` preserved even when client sends `'1999-01-01...'`, `version: 2` | Updated cleanly, preserved `createdAt`, incremented `version` to `2` | PASS |
| 5 | `DELETE /notes/:id` removes note; second delete returns 404 | First delete `200 OK`; repeat delete `404` (`NOT_FOUND`); `GET /notes` returns `[]` | Matched expected status codes and empty list | PASS |
| 6 | `POST /notes` rejects empty/whitespace/missing titles | `400 Bad Request` (`VALIDATION_ERROR`) | All three invalid payloads returned `400` | PASS |
| 7 | `PUT /notes/:id` with nonexistent ID | `404 Not Found` (`NOT_FOUND`) | Returned `404` | PASS |
| 8 | `DELETE /notes/:id` with nonexistent ID | `404 Not Found` (`NOT_FOUND`) | Returned `404` | PASS |
| 9 | Rejects invalid colour, pinned, tags, content, empty tag, empty PUT | `400 Bad Request` for each malformed input | All six invalid payloads rejected with `400` | PASS |
| 10 | Malformed JSON body & unknown route | `400` (`MALFORMED_JSON`) and `404` (`ROUTE_NOT_FOUND`), no server crash | Returned clean JSON error responses | PASS |
| 11 | SQLite persistence across close & reopen | Real `.sqlite` file exists on disk; fresh `NotesDatabase.open()` reads saved note intact | File verified non-empty and saved note restored with identical fields | PASS |

---

## 2. Backend Socket.IO Real-Time Tests (`backend/tests/socket.test.ts`)

| # | Test Case | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| 12 | Broadcasts `note:created`, `note:updated`, `note:deleted` to two clients | Both Client A and Client B receive all 3 events with matching IDs and `version: 2` | Both clients received create, update (`version: 2`), and delete payloads | PASS |
| 13 | Disconnect, reconnect, and no duplicate events | Client disconnects, reconnects, receives exactly one `note:created` event for subsequent POST | `receivedIds` matched `[res.body.id]` with length `1` | PASS |

---

## 3. Frontend Tests (`frontend/src/__tests__/`)

### A. App Integration (`App.test.tsx`)

| # | Test Case | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| 14 | Renders fetched notes pinned-first | Both notes displayed; `Pinned` badge shown | Rendered both notes with pinned badge | PASS |
| 15 | Add note modal validation, Markdown preview, tags, colour, pin, create | Blocks empty title; Preview tab renders heading; submits trimmed payload | Exact payload passed to `createNote` and card rendered | PASS |
| 16 | Edit existing note without duplication | Replaces title via `updateNote`; old title removed | Single updated card shown, old title absent | PASS |
| 17 | Delete confirmation dialog | Confirms deletion via `alertdialog` and removes card | `deleteNote` invoked and card removed | PASS |
| 18 | Live search, tag chip filter, and clear buttons | Case-insensitive filter across title/content/tags; tag filter & clear restore all notes | Matched exact filtering and restore behavior | PASS |
| 19 | Pin toggle & export buttons | Pin button triggers `PUT` `{ pinned: true }`; PDF/Markdown buttons invoke export helpers | Both pin toggle and export handlers executed once | PASS |
| 20 | Empty state disables exports | Shows empty workspace message, disables both exports, displays empty-export notice | Verified both buttons disabled and text present | PASS |
| 21 | Real-time Socket.IO events deduplication & stale-update guard | Duplicate `note:created` yields 1 card; `version: 1` update ignored after `version: 2`; `note:deleted` removes card | Exact expected DOM state with zero duplicates and zero `act(...)` warnings | PASS |
| 22 | Backend failure displays retry banner | Error alert rendered with Retry button | Alert and Retry button rendered | PASS |

### B. Markdown & Security (`MarkdownView.test.tsx`)

| # | Test Case | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| 23 | GFM formatting (headings, bold, italic, code, lists, task list, quote, code block, table) | All elements render semantically | Every element matched expected role/tag | PASS |
| 24 | Raw HTML & XSS payloads (`<script>`, `<img onerror>`, `<iframe>`) | Zero injected `<script>`, `<img>`, or `<iframe>` elements; raw HTML shown safely as text | Confirmed `null` DOM queries for dangerous tags and literal text rendered | PASS |
| 25 | Unsafe URL schemes (`javascript:`, `java\tscript:`, `data:`, `vbscript:`, `//evil.example`) | Blocked by `sanitizeUrl`; unsafe link renders as inert `<span>`; safe `https://` gets `rel="noopener noreferrer"` | All unsafe schemes returned `''`, safe links preserved securely | PASS |

### C. Export Utilities (`export.test.ts`)

| # | Test Case | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| 26 | Markdown formatter output | Includes `# Title`, verbatim special chars, `Tags:`, `Pinned:`, `Created:`, and `---` separators | Matched required Markdown format verbatim | PASS |
| 27 | Empty export guard | Both `exportNotesToMarkdown([])` and `exportNotesToPdf([])` return `{ ok: false, reason: 'empty' }` | Both blocked safely | PASS |
| 28 | Markdown Blob download | Calls `URL.createObjectURL`, clicks anchor, returns `notenest-notes.md` | Returned `{ ok: true, filename: 'notenest-notes.md' }` | PASS |
| 29 | Multi-page PDF export for long notes | `jsPDF` produces `> 1` page and valid non-empty ArrayBuffer | Multi-page PDF generated (`> 1000` bytes) | PASS |

---

## 4. Live Server Integration Smoke Checks

| # | Check | Observed Output | Status |
| --- | --- | --- | --- |
| 30 | Vite proxy `/health` (`127.0.0.1:5174` -> `localhost:4000`) | `{"status":"ok","service":"NoteNest API","notesCount":0,...}` | PASS |
| 31 | Two real Socket.IO clients over Vite proxy | `SOCKETS_CONNECTED: true true`, `CREATE_SYNC_MATCH: true`, `UPDATE_SYNC_MATCH: true`, `DELETE_SYNC_MATCH: true` | PASS |
| 32 | Full OS process restart persistence | `backend/data/notenest.sqlite` (`16384` bytes); note `a07339ca-7fe5-4e92-a352-316ebdc612b2` survived backend restart; cleaned up to `0` notes | PASS |

---

## 5. Defects Found and Fixed During Verification

1. **`better-sqlite3` native build failure on Node v22.23.2 (Windows):** Replaced with `sql.js` (SQLite 3 WASM) for zero-toolchain `.sqlite` file persistence.
2. **`sql.js` subpath export error (`ERR_PACKAGE_PATH_NOT_EXPORTED`):** Updated `locateFile` in `backend/src/db.ts` to resolve `require.resolve('sql.js')` instead of `sql.js/package.json`.
3. **Express / Socket.IO attach order in `backend/src/server.ts`:** Switched to creating `http.createServer(app)` first and attaching Socket.IO afterwards using an emitter reference.
4. **Double-close error on server shutdown (`Error: Server is not running.`):** Removed redundant `httpServer.close()` inside `io.close()` callback because Socket.IO v4 closes the HTTP server automatically.
5. **Port `5173` conflict on local machine:** Another local project (`Program 04`) was occupying port `5173`, so Vite started on `5174`. Added `http://localhost:5174` and `http://127.0.0.1:5174` to `DEFAULT_CORS_ORIGINS` in `backend/src/config.ts`.
6. **Frontend test query & `act(...)` warnings:** Disambiguated `'Clear search'` button selector and wrapped simulated socket listener emissions in `act(...)`.

---

## 6. Remaining Manual Checks & Limitations

Because the interactive browser QA subagent was canceled by the user before completing its run on `http://127.0.0.1:5174/`, the following visual/interactive checks were **not** verified inside a live browser window during this session and should be verified manually before final submission:

- [ ] Visual inspection of **two real browser tabs** side-by-side (create in Tab A -> appears in Tab B; edit in Tab B -> updates in Tab A; delete in Tab A -> disappears in Tab B; `"Live · 2 tabs"` pill visible).
- [ ] Manual click-through of **Export PDF** and **Export Markdown** in a browser to inspect the downloaded `notenest-notes.pdf` layout and `notenest-notes.md` file visually.
- [ ] Manual visual verification of responsive layouts across **Desktop (1440px)**, **Laptop (1280px)**, **Tablet (768px)**, and **Mobile (390px)** including the slide-over sidebar drawer.
- [ ] Known minor Vite build notice: `jspdf` bundles chunks >500 KB (`index-*.js` ~855 KB / 270 KB gzipped). Functional in dev/prod; dynamic `import('jspdf')` could be added as an optional future optimization.
- [ ] Authentication/multi-user accounts are intentionally out of scope for Lab Program 08 (all connected tabs share one collaborative workspace).
- [ ] `npm audit` reported transitive advisories in dev/build dependencies (`jspdf`/tooling packages); no runtime arbitrary HTML execution is enabled (`dangerouslySetInnerHTML` is unused).
