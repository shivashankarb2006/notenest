# Laboratory Record — Program 08

## 1. Project Title
**NoteNest — Two Minds, One AI (Collaborative AI-Assisted Note-Taking Application)**
*Subject: AI-Assisted Software Development Lab — Program 08*

---

## 2. Objective
To design, build, test, secure, and document a full-stack collaborative note-taking web application using an AI-assisted pair-programming workflow across five incremental stages: **Notes API → React Interface → Live Synchronization → Markdown Preview → Export**, demonstrating persistent SQLite storage, real-time Socket.IO multi-tab synchronization, XSS-safe Markdown rendering, and PDF/Markdown exports.

---

## 3. Technology Stack
- **Frontend:** React 19, TypeScript, Vite 6, CSS3, Lucide React
- **Backend:** Node.js, Express 4, TypeScript (`tsx`)
- **Real-Time Communication:** Socket.IO 4
- **Database:** SQLite (`sql.js` WebAssembly engine persisting `backend/data/notenest.sqlite`)
- **Markdown:** `react-markdown`, `remark-gfm`
- **Export:** `jspdf` (PDF), UTF-8 `Blob` + Object URL (Markdown)
- **Testing:** Vitest, React Testing Library, Supertest, `socket.io-client`

---

## 4. Application Features
1. Create, view, edit, and delete notes backed by SQLite persistence.
2. Strict REST API validation (non-empty title, string content, tags array, hex colour, boolean pinned, preserved `createdAt`, proper 400/404 handling).
3. Modern card-based dashboard with Grid and List views, soft background palette, and 8 pastel note colour presets.
4. Pin-to-top ordering preserved across All Notes, search results, and tag filters.
5. Clickable tag chips and live case-insensitive search across titles, content, and tags.
6. Accessible Add/Edit modal with keyboard Escape handling, inline validation errors, and delete confirmation dialog.
7. Genuine Socket.IO real-time synchronization (`note:created`, `note:updated`, `note:deleted`) with reconnect reconciliation, tab counter, and version-based stale-update protection.
8. Dual-mode Markdown editor (Edit + formatting toolbar / Preview) supporting GitHub Flavoured Markdown with strict XSS defense (raw HTML disabled, unsafe URL schemes blocked, zero `dangerouslySetInnerHTML`).
9. Multi-page PDF export (`notenest-notes.pdf`) and Markdown export (`notenest-notes.md`), both guarded when the workspace has zero notes.
10. Responsive layout across desktop, laptop, tablet, and mobile viewports with slide-over drawer navigation.

---

## 5. Development Stages

| Stage | Scope | Outcome |
| --- | --- | --- |
| **Stage 1: Notes API** | Express REST API (`GET`, `POST`, `PUT`, `DELETE`), validation, centralized error handler, SQLite persistence | Implemented in `backend/src/` and verified with 11 Supertest + persistence tests |
| **Stage 2: React Interface** | Dashboard, Header, Sidebar, NoteCard, NoteModal, DeleteModal, EmptyState, ToastContainer, CSS design system | Implemented in `frontend/src/` with 8 colours, pinning, tags, live search, and responsive design |
| **Stage 3: Live Synchronization** | Socket.IO server & client events (`note:created`, `note:updated`, `note:deleted`), reconnect & stale guards | Verified with 2 Socket.IO tests + live dual-client test through Vite proxy |
| **Stage 4: Markdown Preview** | `react-markdown` + `remark-gfm`, Edit/Preview toggle, toolbar, URL sanitization, XSS protection | Verified with 3 rendering & security tests blocking `<script>`, `<img onerror>`, and `javascript:` URLs |
| **Stage 5: Export** | `jsPDF` multi-page PDF generator and `Blob` Markdown downloader (`notenest-notes.md`) with empty guards | Verified with 4 export unit tests covering format, empty guard, Blob click, and pagination |

---

## 6. Screenshots Checklist (To Capture Manually)
- [ ] **01_empty_state.png** — Empty workspace showing disabled Export buttons and `"Your workspace is empty"`.
- [ ] **02_create_note_modal.png** — Add Note modal in Edit mode with formatting toolbar, tags, colour swatch, and Pin switch.
- [ ] **03_markdown_preview_safe.png** — Preview tab displaying headings/lists/code and `<script>` rendered safely as literal text.
- [ ] **04_dashboard_grid.png** — Populated dashboard showing Pinned section above Others with pastel note cards.
- [ ] **05_search_and_tag_filter.png** — Filtered results with active search pill and highlighted `#tag` chip.
- [ ] **06_two_tab_realtime_sync.png** — Side-by-side browser windows showing `"Live · 2 tabs"` syncing create/edit/delete instantly.
- [ ] **07_exported_pdf_and_md.png** — Opened `notenest-notes.pdf` (cover + formatted pages) and `notenest-notes.md` contents.
- [ ] **08_mobile_responsive.png** — Mobile viewport (`~390px`) displaying stacked header and slide-over menu button.

---

## 7. Testing Observations
- **Automated Backend Suite:** 13 / 13 tests passed (`api.test.ts` + `socket.test.ts`).
- **Automated Frontend Suite:** 16 / 16 tests passed (`App.test.tsx`, `MarkdownView.test.tsx`, `export.test.ts`).
- **Production Builds:** Both `backend` (`tsc`) and `frontend` (`tsc --noEmit && vite build`) succeeded with exit code `0`.
- **Live Integration Checks:** Verified `/health`, dual Socket.IO client create/update/delete synchronization through the Vite proxy (`http://127.0.0.1:5174`), and SQLite persistence across a full OS restart of the backend server (`backend/data/notenest.sqlite`, `16384` bytes).
- **Manual Check Pending:** Interactive visual browser QA across two tabs and mobile breakpoints should be performed and captured using the screenshots checklist above (the automated browser subagent run was canceled before completing on port `5174`).

---

## 8. Challenges Encountered & Solutions
1. **`better-sqlite3` native compilation failure on Windows + Node v22.23.2:** `node-gyp` failed with `ECONNRESET` downloading headers. Migrated cleanly to `sql.js` (genuine SQLite 3 WASM) with atomic file writes, removing all native C++ build dependencies.
2. **`sql.js` package subpath export restriction:** Fixed `locateFile` to resolve `require.resolve('sql.js')` rather than `sql.js/package.json`.
3. **Socket.IO server shutdown ordering:** Removed duplicate `httpServer.close()` inside `io.close()` callback because Socket.IO v4 closes the attached HTTP server internally.
4. **Port `5173` conflict during verification:** Another local project (`Program 04`) was running on port `5173`, so Vite selected `5174`. Added `http://localhost:5174` and `http://127.0.0.1:5174` to backend CORS defaults.
5. **Test selector ambiguity & React `act(...)` warnings:** Tightened `'Clear search'` button lookup and wrapped simulated socket events inside `act(...)`.

---

## 9. Conclusion
NoteNest satisfies every core functional, architectural, real-time, security, export, testing, and documentation requirement of Program 08. It provides a reliable, beginner-friendly full-stack codebase with genuine SQLite persistence, real Socket.IO multi-tab synchronization, hardened Markdown rendering, multi-page PDF and Markdown exports, and 29 passing automated tests.

---

## 10. Five-Sentence Reflection
1. Building NoteNest in five ordered stages—Notes API, React interface, live synchronization, Markdown preview, and export—kept complex full-stack requirements manageable and easy to test.
2. Pairing AI-assisted implementation with rigorous verification caught real bugs early, including a native SQLite build failure, a `sql.js` subpath resolution error, and a Socket.IO shutdown double-close issue.
3. Implementing real Socket.IO broadcasting alongside version-based stale-update protection made clear why server-driven real-time architecture is far more reliable than `localStorage` workarounds.
4. Disabling raw HTML parsing and strictly sanitizing link URLs demonstrated how practical frontend security defenses prevent cross-site scripting without sacrificing rich GitHub Flavoured Markdown features.
5. Overall, this lab reinforced that AI accelerates software creation dramatically, while human judgment, automated testing, and honest reporting remain essential for trustworthy engineering.
