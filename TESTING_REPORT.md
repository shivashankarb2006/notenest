# NoteNest — Testing & Verification Report (Frontend-Only Production Build)

## Summary of Executed Checks

| Check | Command / Target | Result |
| --- | --- | --- |
| **Static Reference Audit** | PowerShell `Select-String` across `frontend/src/` | **PASS — 0 `fetch(`, `axios`, `API_BASE_URL`, `VITE_API_URL`, `socket.io`, or `SQLite` refs** |
| **TypeScript Check** | `npm --prefix frontend run typecheck` | **PASS — `tsc --noEmit` exited 0** |
| **ESLint Check** | Not configured in `frontend/package.json` | **NOT APPLICABLE (strict TypeScript enabled instead)** |
| **Frontend Automated Tests** | `npm --prefix frontend test` | **PASS — 22 / 22 tests (5 files)** |
| **Frontend Production Build** | `npm --prefix frontend run build` | **PASS — `2102` modules transformed (`index-*.js` 818.22 kB / 259.06 kB gzip)** |
| **Live Website Verification** | `https://notenest-weld.vercel.app` (2 tabs + mobile) | *Pending Vercel deployment verification* |

---

## Automated Test Matrix (`22 / 22 PASS`)

### 1. `frontend/src/__tests__/notesService.test.ts` (8 / 8 PASS)
- Starts empty when `localStorage` has no notes (`storageAvailable: true`).
- Creates note with UUID, trims title, normalizes tags/colour, persists under `notenest-notes-v1`, survives simulated refresh, updates while preserving `id` & `createdAt` and incrementing `version`, computes `getCategories()`, deletes cleanly.
- Rejects empty titles and missing-ID updates with clear errors.
- Handles corrupted JSON without crashing or wiping the raw stored string.
- Skips malformed entries inside stored arrays while recovering valid notes.
- Migrates legacy `notenest-notes` key only when primary key is absent.
- Avoids unnecessary `localStorage.setItem()` calls (and probe writes) when serialized state is unchanged.
- Guards empty PDF/Markdown exports via `exportNotes()`.

### 2. `frontend/src/__tests__/tabSync.test.ts` (2 / 2 PASS)
- Synchronizes `note:created`, `note:updated`, and `note:deleted` across two simulated tabs via `BroadcastChannel` with zero self-echo.
- Falls back to `window` `storage` events (`notes:replaced`) and cleans up listeners on `destroy()`.

### 3. `frontend/src/__tests__/App.test.tsx` (5 / 5 PASS)
- Loads cleanly with **`Local Storage Active`**, zero `fetch()` calls, no `Offline` warning, and disabled export buttons when empty.
- Creates note with title validation, Markdown preview, colour selection, tags, pinning, and survives full unmount/remount refresh.
- Edits without duplication, searches content (`xss`), filters by tag (`#study`), clears filters, toggles List/Grid view, pins/unpins, invokes PDF & Markdown exports, and deletes with confirmation dialog.
- Synchronizes cross-tab `storage` events without duplicates.
- Displays graceful warning banner on corrupted `localStorage` (no `Unexpected token` crash).

### 4. `frontend/src/__tests__/MarkdownView.test.tsx` (3 / 3 PASS)
- Renders headings, bold, italic, inline code, bullet/numbered/task lists, blockquotes, fenced code blocks, and GFM tables.
- Displays raw HTML (`<script>`, `<img onerror>`, `<iframe>`) harmlessly as literal text with zero injected dangerous DOM nodes.
- Blocks `javascript:`, `java\tscript:`, `data:`, `vbscript:`, and `//evil.example` URLs while preserving safe `https://`, `mailto:`, and `#anchor` links.

### 5. `frontend/src/__tests__/export.test.ts` (4 / 4 PASS)
- Formats Markdown export with `# Title`, verbatim special characters, `Tags:`, `Pinned:`, `Created:`, and `---` separators.
- Prevents empty PDF and Markdown exports.
- Downloads `notenest-notes.md` via `Blob` and `URL.createObjectURL`.
- Generates multi-page vector PDF (`> 1` page) for long notes via `jsPDF`.

---

## Bugs Caught & Fixed During Refactor
1. **`lucide-react` missing icon (`HardDriveOff`):** Replaced with `AlertTriangle` in `Header.tsx`.
2. **Stray self-reference dependency (`"notenest": "file:.."`):** Removed from `frontend/package.json` alongside `socket.io-client`.
3. **Probe write on no-op `saveNotes()`:** Moved the `serialized === lastSerializedSnapshot` check ahead of `isStorageAvailable()` so unchanged saves perform zero `localStorage` calls.

---

## Historical Note
The earlier full-stack backend test suites (`backend/tests/api.test.ts` and `backend/tests/socket.test.ts`: 13 / 13 passing prior to the frontend-only pivot) remain preserved inside `backend/` for reference only and are **not** used by the deployed frontend.
