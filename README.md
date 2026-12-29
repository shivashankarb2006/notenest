# NoteNest — Two Minds, One AI

**Collaborative AI-Assisted Note-Taking Application**
*AI-Assisted Software Development Lab — Program 08*

NoteNest is a full-stack, real-time note-taking dashboard built with React, TypeScript, Express, Socket.IO, and SQLite. It supports creating, editing, pinning, colour-coding, tagging, searching, safely previewing GitHub Flavoured Markdown, exporting notes to PDF and Markdown, and instant synchronization across multiple browser tabs.

---

## Features

- **Full CRUD REST API** (`GET`, `POST`, `PUT`, `DELETE`) with strict validation and centralized error handling.
- **Persistent SQLite Storage** (`backend/data/notenest.sqlite` via `sql.js`) — notes survive server restarts.
- **Real-Time Multi-Tab Sync** powered by **Socket.IO** (`note:created`, `note:updated`, `note:deleted`) with reconnect reconciliation, connected-tab count indicator, and version-based stale-update protection.
- **Modern Card Dashboard** with 8 soft pastel colour presets, Grid and List views, responsive sidebar drawer, and smooth transitions.
- **Pin to Top** — pinned notes always appear above unpinned notes across all views, searches, and tag filters.
- **Clickable Tag Chips & Live Search** — case-insensitive search across titles, content, and tags; filter by any tag chip with one-click clear.
- **Safe Markdown Editor & Preview** — Edit/Preview toggle, formatting toolbar, full GitHub Flavoured Markdown (`react-markdown` + `remark-gfm`), raw HTML disabled, `dangerouslySetInnerHTML` avoided, and strict URL scheme sanitization (`javascript:`, `data:`, `vbscript:` blocked).
- **Exports** — client-side multi-page PDF export (`notenest-notes.pdf` via `jsPDF`) and Blob-based Markdown export (`notenest-notes.md`), both safely guarded when no notes exist.
- **Accessible & Resilient UX** — keyboard Escape closing for modals, inline form validation, delete confirmation dialogs, offline retry banner, and toast notifications.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 6, CSS3, Lucide React |
| **Backend** | Node.js, Express 4, TypeScript, `tsx` |
| **Real-Time** | Socket.IO 4 (`socket.io` & `socket.io-client`) |
| **Database** | SQLite (`sql.js` WebAssembly engine — real `.sqlite` file, zero C++ build tools) |
| **Markdown** | `react-markdown`, `remark-gfm` |
| **Export** | `jspdf` (PDF), Web `Blob` & Object URL (Markdown) |
| **Testing** | Vitest, React Testing Library, Supertest, `socket.io-client` |

---

## Project Structure

```text
P8/
├── package.json                 # Convenience scripts for backend & frontend
├── backend/                     # Express + Socket.IO + SQLite API
│   ├── src/                     # server, app, db, validation, errors, socket, routes
│   ├── tests/                   # Supertest API + Socket.IO real-time tests
│   └── data/notenest.sqlite     # Auto-created persistent SQLite database
├── frontend/                    # React + TypeScript + Vite dashboard
│   ├── src/components/          # Header, Sidebar, NoteCard, NoteModal, MarkdownView, etc.
│   ├── src/services/            # REST API client & Socket.IO manager
│   ├── src/utils/               # Sorting/filtering, URL sanitizer, PDF & MD export
│   └── src/__tests__/           # UI, XSS security, and export tests
├── PROJECT_ARCHITECTURE.md
├── PROMPT_LOG.md
├── TESTING_REPORT.md
├── PAIR_PROGRAMMING_REPORT.md
├── LAB_RECORD.md
└── VIVA_PREPARATION.md
```

---

## Installation & Setup

### Prerequisites
- **Node.js** 18+ (tested with Node.js v22.23.2 and npm 10.9.8)

### 1. Install Dependencies

From the project root (`P8/`):

```bash
npm run install:all
```

Or install each directory separately:

```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Start the Backend Server (Terminal 1)

```bash
npm run dev:backend
```

- Runs on `http://localhost:4000`
- Automatically creates `backend/data/notenest.sqlite` on startup
- Health check: `http://localhost:4000/health`

### 3. Start the Frontend Dev Server (Terminal 2)

```bash
npm run dev:frontend
```

- Runs on `http://localhost:5173` (if port `5173` is already in use, Vite automatically selects the next port such as `5174`, which is also allowed in backend CORS defaults)
- Proxies `/notes`, `/health`, and `/socket.io` (WebSocket) to `http://localhost:4000`

### 4. Production Build

```bash
npm run build
```

To run the compiled backend production build:

```bash
npm --prefix backend start
```

### 5. Run Automated Tests

```bash
npm test
```

Or individually:

```bash
npm run test:backend
npm run test:frontend
```

---

## REST API Endpoints

| Method | Path | Purpose | Status Codes |
| --- | --- | --- | --- |
| `GET` | `/health` | Server health & note count | `200` |
| `GET` | `/notes` | Retrieve all notes (pinned first) | `200` |
| `GET` | `/notes/:id` | Retrieve a single note | `200`, `400`, `404` |
| `POST` | `/notes` | Create a new note | `201`, `400` |
| `PUT` | `/notes/:id` | Update note (preserves `createdAt`) | `200`, `400`, `404` |
| `DELETE` | `/notes/:id` | Delete a note | `200`, `400`, `404` |

### Note Data Model

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "title": "Sprint Planning",
  "content": "# Agenda\n\n- Review backlog\n- Assign tasks",
  "tags": ["work", "planning"],
  "colour": "#fef9c3",
  "pinned": true,
  "createdAt": "2026-12-29T10:00:00.000Z",
  "updatedAt": "2026-12-29T10:00:00.000Z",
  "version": 1
}
```

---

## Real-Time Synchronization

When you open NoteNest in **two browser tabs** (`http://localhost:5173`):
1. Creating a note in Tab A saves to SQLite, broadcasts `note:created`, and immediately displays it in Tab B.
2. Editing or pinning a note in Tab B saves to SQLite (incrementing `version`), broadcasts `note:updated`, and refreshes Tab A automatically.
3. Deleting a note in Tab A removes it from SQLite, broadcasts `note:deleted`, and removes it from Tab B automatically.
4. No `localStorage` or browser storage events are used. Reconnecting after a network interruption automatically re-fetches `GET /notes`.

---

## Exporting Notes

- **PDF Export (`notenest-notes.pdf`)**: Click **Export PDF** in the sidebar. Produces a formatted multi-page PDF with cover banner, export date, colour-accented note headers, pinned status, tags, creation dates, Markdown-styled body text/code blocks, and page numbers.
- **Markdown Export (`notenest-notes.md`)**: Click **Export Markdown** in the sidebar. Downloads a UTF-8 Markdown file with each note separated by `---` and special characters preserved verbatim.
- When there are **0 notes**, both buttons are disabled and a clear message informs you that there are no notes to export yet.
