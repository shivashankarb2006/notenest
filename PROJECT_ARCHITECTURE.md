# NoteNest — Project Architecture

## 1. High-Level System Architecture

NoteNest uses a clean client-server full-stack architecture separating the React frontend, Express + Socket.IO backend, and persistent SQLite database file.

```mermaid
flowchart LR
  TabA["Browser Tab A (React + Vite)"] -->|"REST API (HTTP JSON)"| Server["Express + Socket.IO Server (Port 4000)"]
  TabB["Browser Tab B (React + Vite)"] -->|"REST API (HTTP JSON)"| Server
  Server <-->|"SQLite (sql.js WASM)"| DB[("backend/data/notenest.sqlite")]
  Server -->|"Socket.IO Events (note:created, note:updated, note:deleted)"| TabA
  Server -->|"Socket.IO Events (note:created, note:updated, note:deleted)"| TabB
```

During local development, Vite runs on `http://localhost:5173` and proxies `/notes`, `/health`, and `/socket.io` (with WebSocket upgrade support) directly to the backend on `http://localhost:4000`. This avoids cross-origin issues while preserving standalone CORS configuration for direct API clients.

---

## 2. Frontend Architecture (`frontend/`)

| File | Responsibility |
| --- | --- |
| `src/main.tsx` | Mounts the React 19 root inside `StrictMode`. |
| `src/App.tsx` | Coordinates initial REST load, Socket.IO listeners, stale-update prevention, offline retry banner, filtering, CRUD handlers, modals, exports, and toast notifications. |
| `src/constants.ts` | Defines the 8 curated card colour presets, API/Socket URL resolution, and validation limits. |
| `src/types.ts` | Shared TypeScript interfaces (`Note`, `NotePayload`, `SyncStatus`, `ViewMode`, `ToastMessage`, `ExportResult`). |
| `src/services/api.ts` | Typed REST client (`fetchNotes`, `createNote`, `updateNote`, `deleteNote`) with `ApiError` normalization for HTTP and network failures. |
| `src/services/socket.ts` | Typed Socket.IO client factory configured with automatic reconnection and WebSocket/polling transports. |
| `src/utils/notes.ts` | Pure utilities for pinned-first sorting, live search and tag filtering, tag counting, deduplicated upsert (`mergeNoteUpsert`), reconnect reconciliation (`reconcileServerNotes`), and date formatting. |
| `src/utils/markdown.ts` | Strict URL sanitizer (`sanitizeUrl`) blocking `javascript:`, `data:`, `vbscript:`, and protocol-relative links, plus the Markdown export formatter (`formatNotesAsMarkdown`). |
| `src/utils/export.ts` | Client-side PDF generator (`jsPDF`) and Blob-based Markdown downloader (`notenest-notes.md`), both guarded against empty note lists. |
| `src/components/Header.tsx` | Sticky header with logo, search field, live sync pill, connected tab counter, Grid/List toggle, New Note button, and mobile drawer trigger. |
| `src/components/Sidebar.tsx` | Library navigation (All Notes, Pinned Notes), clickable tag filter list with counts and Clear filter button, PDF/Markdown export actions, and responsive mobile drawer behavior. |
| `src/components/NoteCard.tsx` | Colour-tinted card displaying pinned indicator, safe Markdown preview, clickable tag chips, formatted creation date, and pin/edit/delete controls. |
| `src/components/NoteModal.tsx` | Accessible keyboard-friendly modal for creating and editing notes with Title validation, Markdown Edit/Preview tabs, formatting toolbar, tag chip input, colour swatches, and pin toggle. |
| `src/components/MarkdownView.tsx` | Safe `react-markdown` + `remark-gfm` renderer with no raw HTML parsing, strict `urlTransform`, disabled checkboxes, and safe handling of images and blocked links. |
| `src/components/DeleteModal.tsx` | Confirmation dialog shown before deleting any note. |
| `src/components/EmptyState.tsx` | Contextual empty states for empty workspace, no pinned notes, and no search/tag matches. |
| `src/components/ToastContainer.tsx` | Accessible auto-dismissing notifications for success, error, warning, and info events. |
| `src/index.css` | Design system variables, typography, glass header, pastel card theme, Markdown prose styles, modals, and responsive breakpoints (desktop, laptop, tablet, mobile). |

---

## 3. Backend Architecture (`backend/`)

| File | Responsibility |
| --- | --- |
| `src/config.ts` | Central configuration (`PORT`, `DB_PATH`, `CORS_ORIGINS`, limits, colour presets). |
| `src/types.ts` | Server-side note model, input DTOs, and typed Socket.IO event contracts. |
| `src/errors.ts` | `AppError` class, helper constructors (`validationError`, `notFoundError`), and centralized Express `errorHandler` (handles `AppError`, malformed JSON `SyntaxError`, payload size errors, CORS errors, and unexpected 500s). |
| `src/validation.ts` | Strict request validators for note IDs, creation payloads, and update payloads (non-empty trimmed title, string content, deduplicated string tag arrays, strict `#RRGGBB` hex colour, strict boolean `pinned`, non-empty PUT payload). |
| `src/db.ts` | `NotesDatabase` repository built on `sql.js` (SQLite 3 compiled to WebAssembly). Reads and writes a genuine SQLite database file (`backend/data/notenest.sqlite`) using atomic temp-file writes and `fs.renameSync`. |
| `src/socket.ts` | Configures Socket.IO on the shared `http.Server`, tracks connected tab counts (`presence:count`), and exposes typed event emitters (`note:created`, `note:updated`, `note:deleted`). |
| `src/routes/notes.ts` | Express router implementing `GET /notes`, `GET /notes/:id`, `POST /notes`, `PUT /notes/:id`, and `DELETE /notes/:id`. |
| `src/app.ts` | Express app factory adding security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`), disabling `x-powered-by`, configuring CORS, parsing JSON (`256kb` limit), mounting `/health` and `/notes`, 404 fallback, and centralized error middleware. |
| `src/server.ts` | Async HTTP bootstrap tying together SQLite, Express, and Socket.IO with graceful `SIGINT`/`SIGTERM` shutdown. |

---

## 4. Database Structure (SQLite)

Table: `notes`

| Column | Type | Constraints | Purpose |
| --- | --- | --- | --- |
| `id` | `TEXT` | `PRIMARY KEY` | Server-generated UUID (`crypto.randomUUID()`). |
| `title` | `TEXT` | `NOT NULL` | Trimmed non-empty note title (max 160 chars). |
| `content` | `TEXT` | `NOT NULL DEFAULT ''` | Markdown note body (max 50,000 chars). |
| `tags` | `TEXT` | `NOT NULL DEFAULT '[]'` | JSON-serialized array of normalized lowercase tags. |
| `colour` | `TEXT` | `NOT NULL DEFAULT '#ffffff'` | Lowercase `#RRGGBB` card background colour. |
| `pinned` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1))` | Boolean pin state stored as 0 or 1. |
| `created_at` | `TEXT` | `NOT NULL` | Server-generated ISO 8601 creation timestamp (immutable across updates). |
| `updated_at` | `TEXT` | `NOT NULL` | Server-maintained ISO 8601 last-modified timestamp. |
| `version` | `INTEGER` | `NOT NULL DEFAULT 1` | Monotonic integer incremented on every update for stale-write prevention. |

Index: `idx_notes_pinned_created ON notes (pinned DESC, created_at DESC)` accelerates pinned-first retrieval.

---

## 5. REST API Contract

| Method | Endpoint | Success Status | Response |
| --- | --- | --- | --- |
| `GET` | `/health` | `200 OK` | `{ status, service, notesCount, timestamp }` |
| `GET` | `/notes` | `200 OK` | Array of `Note` objects ordered pinned-first, newest-first |
| `GET` | `/notes/:id` | `200 OK` | Single `Note` object (or `404 Not Found`) |
| `POST` | `/notes` | `201 Created` | Newly created `Note` object (broadcasts `note:created`) |
| `PUT` | `/notes/:id` | `200 OK` | Updated `Note` object preserving `createdAt` (broadcasts `note:updated`) |
| `DELETE` | `/notes/:id` | `200 OK` | `{ message, id }` (broadcasts `note:deleted`) |

Error responses use a consistent JSON format:

```json
{
  "error": "title is required and cannot be empty",
  "code": "VALIDATION_ERROR",
  "details": ["title is required and cannot be empty"]
}
```

---

## 6. Real-Time Synchronization Flow (Socket.IO)

1. Every client fetches the authoritative note list via `GET /notes` on startup.
2. Each client opens a persistent Socket.IO connection to the backend server.
3. On mutations (`POST`, `PUT`, `DELETE`), the backend writes to SQLite **first**, then broadcasts:
   - `note:created` with the created `Note`
   - `note:updated` with the updated `Note` (incremented `version`)
   - `note:deleted` with `{ id, deletedAt }`
4. Clients handle incoming events using idempotent helpers:
   - `mergeNoteUpsert` deduplicates by `id`, ignores IDs already recorded in `deletedIdsRef`, and only replaces an existing note when `incoming.version > existing.version` (or equal version with newer `updatedAt`).
   - `removeNoteById` removes the note and records its `id` in `deletedIdsRef` so late responses cannot resurrect it.
5. On Socket.IO reconnection after a temporary disconnect or backend restart, the client automatically re-fetches `GET /notes` and reconciles state with SQLite.
6. The React `useEffect` cleanup detaches every listener (`socket.off(...)`) and closes the socket so React `StrictMode` double-mounts never create duplicate listeners.

---

## 7. Security & Markdown Rendering

- `react-markdown` runs **without** `rehype-raw`, so raw HTML (`<script>`, `<iframe>`, `<img onerror=...>`, `<svg onload=...>`) is rendered strictly as harmless escaped text rather than executable DOM nodes.
- No `dangerouslySetInnerHTML` is used anywhere in the application.
- `sanitizeUrl` allows only `http:`, `https:`, `mailto:`, same-page `#` anchors, and single-slash root-relative paths (`/path`). It strips control characters and rejects `javascript:`, `data:`, `vbscript:`, and protocol-relative `//` URLs.
- Unsafe links render as inert `<span>` text with an explanatory tooltip.
- Markdown images render as descriptive `[Image: alt]` placeholders rather than loading untrusted external resources.
- Backend API enforces strict input types, length caps, JSON body size limit (`256kb`), CORS allowlist, and HTTP security headers (`nosniff`, `DENY`, `strict-origin-when-cross-origin`).

---

## 8. Export Architecture

### PDF Export (`notenest-notes.pdf`)
- Built client-side using **jsPDF** (vector text, selectable and searchable output).
- Renders a NoteNest cover banner with export date, total note count, and pinned count.
- Draws colour-accented headers per note containing title, pinned status, creation date, and tags.
- Parses note content line-by-line to render headings, bullet/numbered/task lists, blockquotes, horizontal rules, and monospace shaded code blocks with automatic word wrapping and multi-page breaks.
- Normalizes characters outside WinAnsi encoding to avoid garbled glyphs in built-in PDF fonts.
- Adds running footers (`NoteNest | Exported <date>` and `Page X of Y`) across all pages.

### Markdown Export (`notenest-notes.md`)
- Orders notes pinned-first and formats each note as:
  ```markdown
  # Note Title

  Note content.

  Tags: personal, study

  Pinned: Yes

  Created: 29 Dec 2026, 3:30 pm

  ---
  ```
- Preserves Markdown special characters and body text verbatim.
- Generates a UTF-8 `Blob` (`text/markdown;charset=utf-8`), triggers browser download using a temporary anchor element, and revokes the object URL afterwards.
