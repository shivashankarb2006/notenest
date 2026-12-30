# NoteNest — Two Minds, One AI

**Collaborative AI-Assisted Note-Taking Application (Frontend-Only Production Build)**
*AI-Assisted Software Development Lab — Program 08*

- **Live Production Website:** https://notenest-weld.vercel.app
- **GitHub Repository:** https://github.com/shivashankarb2006/notenest

NoteNest is a self-contained, responsive Markdown note-taking dashboard built with **React 19, TypeScript, and Vite**. It persists notes directly in the browser using **`localStorage` (`notenest-notes-v1`)**, synchronizes changes across open browser tabs via the **`BroadcastChannel` API** (with `storage` event fallback), safely renders GitHub Flavoured Markdown, and exports all notes to **PDF** and **Markdown** completely client-side — with **zero backend or database setup required**.

> **Historical Backend Reference:** The original Express + SQLite/PostgreSQL + Socket.IO server from earlier lab iterations is preserved untouched inside `backend/` for reference only. It is **not** required or used by the production frontend deployed at `https://notenest-weld.vercel.app`.

---

## Features

- **100% Frontend-Only & Offline-Ready** — runs purely in the browser with no REST API, no Render server, and no external database dependency (`Local Storage Active` indicator in the header).
- **Robust `localStorage` Persistence (`notenest-notes-v1`)** — instant load/save, UUID generation, schema validation, safe handling of corrupted JSON (never wipes raw browser data silently), legacy storage-key migration, and minimal redundant writes.
- **Cross-Tab Browser Synchronization** — real-time sync between open tabs on the same origin using **`BroadcastChannel`** + **`storage` event fallback** (with self-echo suppression, event deduplication, and version/timestamp stale-update protection). *Note: this is browser-level cross-tab sync, not server-based Socket.IO.*
- **Full Note Management** — create, edit, delete (with confirmation dialog), pin/unpin (pinned notes always appear first), 8 soft pastel colour presets, clickable tag chips, live case-insensitive search (titles, content, tags), and Grid/List view toggle.
- **Safe Markdown Editor & Preview** — Edit/Preview toggle, formatting toolbar, and GitHub Flavoured Markdown (`react-markdown` + `remark-gfm`). Raw HTML is disabled, `dangerouslySetInnerHTML` is unused, and `sanitizeUrl` blocks `javascript:`, `data:`, `vbscript:`, and protocol-relative `//` URLs.
- **Client-Side Exports** — multi-page formatted PDF export (`notenest-notes.pdf` via `jsPDF`) and UTF-8 Blob Markdown export (`notenest-notes.md`), both safely disabled when there are 0 notes.
- **Resilient UX & Accessibility** — React `ErrorBoundary`, keyboard Escape closing for modals, inline validation alerts, accessible labels, responsive mobile slide-over drawer, and toast notifications.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **UI Framework** | React 19, TypeScript 5.8, Vite 6 |
| **Styling & Icons** | CSS3 design system (light lavender/blue theme), Lucide React |
| **Persistence** | Browser `localStorage` (`notenest-notes-v1`) |
| **Cross-Tab Sync** | Web `BroadcastChannel` API + `window` `storage` event fallback |
| **Markdown & Security** | `react-markdown`, `remark-gfm`, custom `sanitizeUrl()` |
| **Exports** | `jsPDF` (vector multi-page PDF), Web `Blob` & Object URL (`.md`) |
| **Testing** | Vitest 3, React Testing Library, `@testing-library/user-event`, `jsdom` |
| **Hosting** | Vercel (`https://notenest-weld.vercel.app`, root directory: `frontend`) |

---

## Architecture Overview

```text
Tab A (React + TypeScript)                 Tab B (React + TypeScript)
  notesService.ts                            notesService.ts
        │                                          │
        ├──► localStorage ("notenest-notes-v1") ◄──┤
        │                                          │
        └──► BroadcastChannel + storage event ─────┘
```

All note operations go through [frontend/src/services/notesService.ts](frontend/src/services/notesService.ts) (`getNotes`, `createNote`, `updateNote`, `deleteNote`, `getCategories`, `saveNotes`, `exportNotes`). Cross-tab updates flow through [frontend/src/services/tabSync.ts](frontend/src/services/tabSync.ts).

---

## Local Development

### Prerequisites
- **Node.js** 18+

### Commands

From `P8/`:

```bash
# Install frontend dependencies
npm --prefix frontend install

# Start Vite dev server (no backend terminal needed)
npm --prefix frontend run dev

# Typecheck
npm --prefix frontend run typecheck

# Run automated tests
npm --prefix frontend test

# Build production bundle to frontend/dist
npm --prefix frontend run build
```

No environment variables are required for local development or Vercel production deployment.

---

## Exporting Notes

- **PDF Export (`notenest-notes.pdf`):** Click **Export PDF** in the sidebar. Generates a multi-page selectable-text PDF with cover banner, export date, colour-accented note headers, tags, pinned status, creation dates, Markdown-styled content & code blocks, and page footers.
- **Markdown Export (`notenest-notes.md`):** Click **Export Markdown** in the sidebar. Downloads a UTF-8 Markdown file with `# Title`, verbatim content/special characters, `Tags:`, `Pinned: Yes/No`, `Created:`, and `---` separators.

---

## Project Documentation

- [PROJECT_ARCHITECTURE.md](PROJECT_ARCHITECTURE.md) — Frontend-only architecture, storage model, cross-tab sync, Markdown security, and export design
- [PROJECT_AUDIT_REPORT.md](PROJECT_AUDIT_REPORT.md) — Root-cause investigation of the original production JSON parse error
- [TESTING_REPORT.md](TESTING_REPORT.md) — Actual executed test cases and verification results
- [PROMPT_LOG.md](PROMPT_LOG.md) — Honest record of the AI-assisted development and refactoring stages
- [PAIR_PROGRAMMING_REPORT.md](PAIR_PROGRAMMING_REPORT.md) — Asha / Ravi / AI role model and review notes
- [LAB_RECORD.md](LAB_RECORD.md) — Lab record, screenshots checklist, and reflection
- [VIVA_PREPARATION.md](VIVA_PREPARATION.md) — Beginner-friendly viva Q&A
