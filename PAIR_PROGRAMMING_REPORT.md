# NoteNest — Pair Programming Report ("Two Minds, One AI")

> **Honesty Note:** This project was generated and verified in a single automated AI-assisted session using the master prompt provided by the user. The role descriptions below define the required **Asha / Ravi / GPT** academic lab workflow model and do not claim fabricated historical conversations with separate human participants.

---

## 1. The Three Roles in NoteNest

| Role | Responsibility | Key Deliverables |
| --- | --- | --- |
| **Asha — Prompter** | Translates assignment objectives into clear, structured, incremental prompts; defines data models, edge cases, and security constraints; maintains `PROMPT_LOG.md`. | Clear stage prompts, acceptance criteria, updated prompt log. |
| **Ravi — Reviewer** | Inspects generated frontend and backend code; verifies REST status codes, database persistence, two-tab synchronization, XSS defenses, and export output; executes tests and reports defects. | Code review findings, edge-case checks, test execution verification (`TESTING_REPORT.md`). |
| **GPT — AI Pair Partner** | Generates cohesive full-stack TypeScript code, explains trade-offs, writes automated tests, debugs failures, and prepares documentation under human review. | Working implementation across `backend/` and `frontend/`, unit/integration tests, documentation drafts. |

---

## 2. How the Pair-Programming Workflow Operates Across Stages

1. **Stage 1 — Notes API (Express + SQLite)**
   - *Asha (Prompter)* specifies the exact note schema, four REST routes, validation rules, and 400/404 expectations.
   - *GPT (AI)* implements `config.ts`, `types.ts`, `errors.ts`, `validation.ts`, `db.ts`, `routes/notes.ts`, and `app.ts`.
   - *Ravi (Reviewer)* checks empty titles, malformed JSON, nonexistent IDs, tampered `createdAt`, and database persistence across close/reopen.

2. **Stage 2 — React Interface (Role Switch Example)**
   In accordance with the lab's role-switching exercise, **Asha and Ravi swap roles** during the React Interface phase:
   - **Ravi becomes Prompter:** Designs prompts focused on component structure, card colour presets, pin-to-top ordering, tag chip filtering, live case-insensitive search, accessible Add/Edit modal UX, and responsive breakpoints.
   - **Asha becomes Reviewer:** Reviews the generated React components from a user and accessibility perspective — checking keyboard Escape handling, inline validation alerts, edit-vs-create duplication prevention, clear-filter buttons, and empty states.
   - **GPT remains AI:** Implements the components (`Header`, `Sidebar`, `NoteCard`, `NoteModal`, `DeleteModal`, `EmptyState`, `ToastContainer`, `App.tsx`, `index.css`) and updates tests based on reviewer feedback.

   **Why role switching helps beginners:** Switching between prompting and reviewing forces both teammates to practice specification writing *and* critical defect detection, ensuring neither teammate becomes passive during AI-assisted development.

3. **Stage 3 — Live Synchronization (Socket.IO)**
   - *Prompter* requires true server-mediated broadcasting (`note:created`, `note:updated`, `note:deleted`) without `localStorage` simulation.
   - *AI* integrates Socket.IO into `http.Server`, adds client lifecycle cleanup for React `StrictMode`, and introduces `version`-based stale-update guards and reconnect reconciliation.
   - *Reviewer* verifies duplicate-event safety, stale overwrite protection, multi-client tests, and real two-tab browser behavior.

4. **Stage 4 — Markdown Preview & Security**
   - *Prompter* mandates GFM rendering alongside strict XSS prevention (no raw HTML, no unsafe links, no `dangerouslySetInnerHTML`).
   - *AI* builds `MarkdownView.tsx` with `react-markdown` + `remark-gfm` and `sanitizeUrl()`.
   - *Reviewer* tests `<script>`, `<img onerror=...>`, `<iframe>`, `javascript:`, `data:`, `vbscript:`, and obfuscated control-character URLs.

5. **Stage 5 — Export Functionality**
   - *Prompter* specifies downloadable PDF export (multi-page, metadata, long notes) and `notenest-notes.md` Blob download, plus empty-list guards.
   - *AI* implements `export.ts` with `jsPDF` and `Blob` download APIs.
   - *Reviewer* verifies empty-state disabling, special-character preservation in Markdown, and multi-page pagination in PDF generation.

---

## 3. Concrete Real-Time Engineering Decisions Reviewed During Implementation

1. **Driver Swap After Native Build Failure (`better-sqlite3` -> `sql.js`)**
   During backend installation on Windows + Node.js v22.23.2, `better-sqlite3` attempted a native `node-gyp` C++ compile and failed due to network reset during header fetch. Switching to `sql.js` (genuine SQLite 3 compiled to WebAssembly) kept real `.sqlite` file persistence while eliminating native C++ toolchain requirements for beginners and faculty machines.

2. **Test Selector Ambiguity (`Clear search`)**
   Frontend integration testing caught two accessible buttons matching `/clear search/i` (one inside the header search input and one inside the active filter pill). The test assertion was tightened to target the exact button label `'Clear search'`.

3. **React `act(...)` Warnings on Simulated Socket Events**
   The real-time integration test emitted Socket.IO callbacks directly outside React's `act(...)` helper, producing console warnings. Wrapping the test helper's listener dispatch in `act(...)` eliminated the warnings and ensured deterministic assertions.

---

## 4. Reflection on Human Oversight in AI-Assisted Coding

AI speeds up boilerplate generation, test creation, and documentation, while human reviewers remain essential for:
- Confirming architectural constraints (real Socket.IO vs. `localStorage` mocks, real SQLite vs. in-memory arrays).
- Auditing security defaults (raw HTML disabled, strict URL sanitization, strict backend type validation).
- Running automated tests and real browser checks instead of trusting unverified claims.
