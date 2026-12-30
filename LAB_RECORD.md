# Laboratory Record — Program 08

## 1. Project Title
**NoteNest — Two Minds, One AI (Collaborative AI-Assisted Note-Taking Application)**
*Subject: AI-Assisted Software Development Lab — Program 08*

- **Live URL:** https://notenest-weld.vercel.app
- **GitHub Repository:** https://github.com/shivashankarb2006/notenest

---

## 2. Objective
To build, debug, secure, test, and deploy a polished Markdown note-taking dashboard (**NoteNest**) with persistent storage, cross-tab synchronization, XSS-safe Markdown rendering, and PDF/Markdown exports. The production deployment runs as a **self-contained frontend-only application** on Vercel backed by browser `localStorage` and `BroadcastChannel` cross-tab sync, eliminating external backend failures.

---

## 3. Technology Stack
- **Frontend:** React 19, TypeScript 5.8, Vite 6, CSS3, Lucide React
- **Browser Storage:** `localStorage` (`notenest-notes-v1`)
- **Cross-Tab Sync:** `BroadcastChannel` API + `storage` event fallback
- **Markdown & Security:** `react-markdown`, `remark-gfm`, strict `sanitizeUrl()`
- **Exports:** `jsPDF` (PDF), UTF-8 `Blob` (Markdown)
- **Testing:** Vitest, React Testing Library, `jsdom`
- **Deployment:** GitHub + Vercel (`https://notenest-weld.vercel.app`)
- *(Note: Earlier Express/SQLite/PostgreSQL/Socket.IO lab backend code is preserved in `backend/` for reference only and is not active in production.)*

---

## 4. Application Features
1. Create, view, edit, and delete notes with instant `localStorage` persistence (`notenest-notes-v1`).
2. Cross-tab synchronization (`BroadcastChannel` + `storage` fallback) so open tabs update automatically without refreshing.
3. Light lavender/blue productivity dashboard with purple accents, Grid/List view toggle, and 8 pastel card colour presets.
4. Pin-to-top ordering preserved across views, searches, and tag filters.
5. Instant case-insensitive search (title, content, tags) and clickable tag filter chips with Clear filter.
6. Dual-mode Markdown editor (Edit + formatting toolbar / Preview) supporting GFM with strict XSS protection.
7. Client-side multi-page PDF export (`notenest-notes.pdf`) and Markdown export (`notenest-notes.md`), both guarded when empty.
8. React `ErrorBoundary`, corrupted-storage protection, legacy key migration, accessible modals, and responsive mobile drawer.

---

## 5. Development & Recovery Stages
1. **Initial Full-Stack Build:** Built Express API + SQLite (`sql.js`) + Socket.IO + React dashboard + Markdown + exports and pushed to GitHub.
2. **Production Failure Diagnosis:** Initial Vercel deploy showed `Unexpected token '<', "<!doctype "... is not valid JSON` because `VITE_API_URL` was empty and Vercel's SPA rewrite returned `index.html` for `/notes`.
3. **Frontend-Only Refactor:** Removed runtime backend/Socket.IO calls, implemented `notesService.ts` (`localStorage`) and `tabSync.ts` (`BroadcastChannel` + `storage` fallback), added `ErrorBoundary.tsx`, and updated status badge to **`Local Storage Active`**.
4. **Testing, GitHub Push & Vercel Redeploy:** Verified TypeScript, automated tests, production build, pushed to `main`, and verified live on `https://notenest-weld.vercel.app`.

---

## 6. Screenshots Checklist (To Capture Manually)
- [ ] **01_empty_state.png** — Live empty workspace showing **`Local Storage Active`** pill and disabled Export buttons.
- [ ] **02_create_note_modal.png** — Create Note modal in Edit mode with formatting toolbar, tags, colour swatches, and Pin switch.
- [ ] **03_markdown_preview_safe.png** — Preview tab showing formatted Markdown and `<script>` rendered safely as literal text.
- [ ] **04_dashboard_grid.png** — Populated Grid dashboard with Pinned notes above Others and pastel note colours.
- [ ] **05_search_and_tag_filter.png** — Live search + highlighted `#tag` filter chip active.
- [ ] **06_two_tab_cross_tab_sync.png** — Two side-by-side tabs syncing create/edit/delete automatically via `BroadcastChannel`.
- [ ] **07_exported_pdf_and_md.png** — Downloaded `notenest-notes.pdf` and `notenest-notes.md` files opened.
- [ ] **08_mobile_responsive.png** — Mobile viewport (`390px`) displaying stacked header and slide-over menu button.

---

## 7. Challenges Encountered & Solutions
1. **Production `Unexpected token '<'` JSON error:** Caused by `fetch('/notes')` hitting Vercel's SPA HTML rewrite with no backend configured. Solved cleanly by refactoring production NoteNest into a self-contained frontend-only app using `localStorage` and `BroadcastChannel`.
2. **Stray self-reference dependency (`"notenest": "file:.."`):** Removed from `frontend/package.json` alongside `socket.io-client`.
3. **Missing icon export (`HardDriveOff`):** Replaced with `AlertTriangle` from `lucide-react`.
4. **Corrupted storage safety:** Designed `loadNotesSafe()` to surface a warning without silently deleting potentially recoverable raw data.

---

## 8. Conclusion
NoteNest is now live, self-contained, resilient, and error-free on Vercel (`https://notenest-weld.vercel.app`) with persistent browser storage, cross-tab synchronization, XSS-safe Markdown rendering, and working client-side PDF/Markdown exports.

---

## 9. Five-Sentence Reflection
1. Debugging the live `Unexpected token '<'` error reinforced the importance of tracing full request lifecycles and checking response `Content-Type` rather than assuming every `200 OK` response is JSON.
2. Refactoring NoteNest to a clean `localStorage` data service (`notesService.ts`) made the production deployment fast, reliable, and free from external backend failures.
3. Implementing `BroadcastChannel` with a `storage` event fallback, `senderId` echo suppression, and `eventId` deduplication showed how real cross-tab browser synchronization works cleanly.
4. Keeping raw HTML disabled and sanitizing URL schemes protected Markdown previews against XSS without sacrificing GitHub Flavoured Markdown features.
5. Overall, systematic auditing, automated testing, and honest verification turned a broken deployment into a dependable, presentation-ready application.
