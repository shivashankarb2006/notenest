# NoteNest — Project Architecture (Frontend-Only Production Mode)

## 1. System Overview

NoteNest runs as a **100% self-contained client-side application** deployed on **Vercel** (`https://notenest-weld.vercel.app`). There are **no runtime backend calls**, no Express server, no SQLite/PostgreSQL database connection, and no Socket.IO server in production.

```mermaid
flowchart LR
  TabA["Browser Tab A (React 19 + Vite)"] <-->|"notesService.ts"| LS[("localStorage: notenest-notes-v1")]
  TabB["Browser Tab B (React 19 + Vite)"] <-->|"notesService.ts"| LS
  TabA <-->|"BroadcastChannel (notenest-notes-sync-v1) + storage event"| TabB
  TabA -->|"jsPDF / Blob Download"| ExportA["notenest-notes.pdf / .md"]
```

> **Note:** The earlier `backend/` directory (Express + SQLite/PostgreSQL + Socket.IO) remains in the repository strictly for academic reference and is excluded from Vercel's `frontend` build.

---

## 2. Frontend Modules (`frontend/src/`)

| File | Responsibility |
| --- | --- |
| `main.tsx` | Mounts React 19 root inside `StrictMode` and `<ErrorBoundary>`. |
| `components/ErrorBoundary.tsx` | Catches unexpected React render errors and offers safe retry/reload without deleting stored notes. |
| `App.tsx` | Orchestrates synchronous `loadNotesSafe()`, `tabSync` cross-tab listeners, stale-update protection (`deletedIdsRef`, version check), CRUD handlers, filters, modals, exports, and toast notifications. |
| `constants.ts` | Defines 8 pastel colour presets, `STORAGE_KEY` (`notenest-notes-v1`), `LEGACY_STORAGE_KEYS`, `SYNC_CHANNEL_NAME`, and length limits. Zero API/backend URLs exist. |
| `types.ts` | TypeScript interfaces for `Note`, `NotePayload`, `StorageStatus`, `CrossTabEvent`, `ViewMode`, `ToastMessage`, and `ExportResult`. |
| `services/notesService.ts` | Complete client-side data layer implementing `getNotes()`, `createNote()`, `updateNote()`, `deleteNote()`, `getCategories()`, `saveNotes()`, `exportNotes()`, `loadNotesSafe()`, `parseStoredNotes()`, and `isStorageAvailable()`. |
| `services/tabSync.ts` | Cross-tab browser synchronization using `BroadcastChannel` with `window` `storage` event fallback, `senderId` self-echo suppression, `eventId` deduplication, and clean unmount teardown. |
| `utils/notes.ts` | Pure helpers for pinned-first sorting, live search across title/content/tags, tag counts, `mergeNoteUpsert()`, `reconcileServerNotes()`, `removeNoteById()`, and date formatting. |
| `utils/markdown.ts` | Strict `sanitizeUrl()` blocking unsafe URL protocols and `formatNotesAsMarkdown()` formatter. |
| `utils/export.ts` | Client-side multi-page vector PDF generation (`jsPDF`) and UTF-8 `Blob` Markdown downloader, both guarded when empty. |
| `components/Header.tsx` | Logo, search bar, **`Local Storage Active`** / `Memory Mode` pill, Grid/List toggle, New Note CTA, and mobile drawer trigger. |
| `components/Sidebar.tsx` | All Notes, Pinned Notes, clickable tag filter list with Clear filter, Export PDF/Markdown buttons, and AI-Assisted Lab badge. |
| `components/NoteCard.tsx` | Colour-tinted card displaying pinned badge, safe Markdown preview, clickable tag chips, creation date, and pin/edit/delete actions. |
| `components/NoteModal.tsx` | Accessible Add/Edit modal with title validation, Markdown Edit/Preview toggle, formatting toolbar, tag chips, 8 colour presets, and pin switch. |
| `components/DeleteModal.tsx` | Confirmation dialog shown before deleting any note. |
| `components/EmptyState.tsx` | Contextual states for empty workspace, no pinned notes, and no matching search/tag results. |
| `components/ToastContainer.tsx` | Auto-dismissing status/error/warning notifications. |
| `index.css` | Soft lavender/blue gradient canvas, white & pastel cards, purple primary controls, Markdown prose typography, error boundary styles, and responsive breakpoints (1920px → 360px). |

---

## 3. Data Model & `localStorage` Schema

Storage key: **`notenest-notes-v1`** (JSON array of `Note` objects sorted pinned-first, newest-first).

```ts
interface Note {
  id: string;        // crypto.randomUUID() with timestamp fallback
  title: string;     // Required trimmed string (max 160 chars)
  content: string;   // Markdown body (max 50,000 chars)
  tags: string[];    // Deduplicated lowercase strings (max 20 tags, 32 chars each)
  colour: string;    // Lowercase 6-digit hex (#RRGGBB)
  pinned: boolean;   // Pinned notes always sort above unpinned notes
  createdAt: string; // ISO 8601 timestamp (immutable on edit)
  updatedAt: string; // ISO 8601 timestamp (advances monotonically on edit)
  version: number;   // Incremented on every update for stale-write prevention
}
```

### Safety & Resilience
- **Corrupted JSON:** If `notenest-notes-v1` contains invalid JSON, `loadNotesSafe()` returns `notes: []` with a user-visible warning banner and leaves the raw entry untouched instead of silently overwriting it.
- **Malformed Entries:** Individual corrupted note entries inside an array are skipped while valid notes are recovered and surfaced with a warning count.
- **Legacy Migration:** Checks `notenest-notes` and `notenest_notes` **only** when `notenest-notes-v1` is absent; never overwrites valid v1 data.
- **Minimal Writes:** Tracks `lastSerializedSnapshot` so `saveNotes()` skips redundant `localStorage.setItem()` calls.
- **Unavailable Storage:** Falls back to an in-memory session array and switches the header indicator to **`Memory Mode`**.

---

## 4. Cross-Tab Browser Synchronization

- **Primary channel:** `BroadcastChannel('notenest-notes-sync-v1')` emits `note:created`, `note:updated`, and `note:deleted` events after every `localStorage` save.
- **Fallback channel:** `window` `storage` events catch updates written by sibling tabs in environments where `BroadcastChannel` is unavailable or fails.
- **Loop & Duplicate Prevention:** Every tab creates a unique `senderId` and ignores its own broadcasts; incoming `eventId`s are deduplicated in a 200-entry ring buffer.
- **Stale-Update Protection:** `mergeNoteUpsert()` ignores older `version` payloads and skips IDs recorded in `deletedIdsRef`.
- **Important distinction:** Synchronizes tabs in the **same browser origin on the same device** — it is client-side browser sync, not server-hosted Socket.IO across separate devices.

---

## 5. Markdown Rendering & Security

- `react-markdown` runs with `remark-gfm` and **without** `rehype-raw`, so raw HTML (`<script>`, `<iframe>`, `<img onerror=...>`) renders strictly as escaped literal text.
- No `dangerouslySetInnerHTML` is used anywhere in the codebase.
- `sanitizeUrl()` permits only `http:`, `https:`, `mailto:`, `#anchor`, and single-slash `/path` URLs; rejects `javascript:`, control-character obfuscated schemes, `data:`, `vbscript:`, and `//protocol-relative` links.
- Blocked links render as non-clickable `<span>` text with an explanatory tooltip; images render as safe `[Image: alt]` placeholders.

---

## 6. Deployment Architecture (Vercel)

- **Project:** `notenest` (`prj_WcoALP7pozik8463rQaqbPaprYWp`)
- **Production URL:** `https://notenest-weld.vercel.app`
- **Root Directory:** `frontend`
- **Framework Preset:** `vite`
- **Build Command:** `npm run build` (`tsc --noEmit && vite build`)
- **Output Directory:** `dist`
- **Environment Variables:** None required.
- **Headers & SPA Rewrite:** Configured in `frontend/vercel.json` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, SPA fallback to `/index.html`).
