# NoteNest — Viva Preparation Guide (Updated for Frontend-Only Production)

### 1. Why did the earlier deployment show `Unexpected token '<', "<!doctype "... is not valid JSON`?
Because the frontend tried calling `GET /notes` on the same Vercel origin when no backend URL (`VITE_API_URL`) was configured. Vercel's SPA fallback rewrite returned `index.html` (`<!doctype html>...`, `text/html`), and calling `response.json()` on HTML threw a syntax error.

### 2. How does the production version of NoteNest store notes now?
Production NoteNest (`https://notenest-weld.vercel.app`) is **frontend-only** and stores notes directly in the browser's **`localStorage`** under the key **`notenest-notes-v1`**. No Express server, SQLite database, PostgreSQL server, or Render backend is required in production. *(The `backend/` folder is preserved only as historical lab reference.)*

### 3. What is `localStorage` and what are its limitations?
`localStorage` is a synchronous key-value store built into every modern browser that persists data across page refreshes and restarts on the same origin. Its limitations are a ~5 MB storage limit per origin and that data stays local to one browser/device (not synced to a cloud database across different phones/laptops).

### 4. How does NoteNest handle corrupted `localStorage` data?
`loadNotesSafe()` wraps `JSON.parse()` inside a `try/catch`, validates every note field (`title`, `tags`, `#RRGGBB` colour, `pinned`, timestamps), skips malformed entries safely, and displays a warning banner without silently wiping the raw stored string if the whole JSON payload is corrupted.

### 5. How does cross-tab synchronization work without Socket.IO?
NoteNest uses the browser's **`BroadcastChannel` API** (`notenest-notes-sync-v1`) alongside the **`window` `storage` event** as a fallback. Each tab uses a unique `senderId` to prevent echoing its own messages, tracks `eventId`s to prevent duplicates, and compares `version`/`updatedAt` to block stale overwrites.

### 6. What is the difference between `BroadcastChannel` cross-tab sync and Socket.IO?
- **`BroadcastChannel` / `storage` events** synchronize multiple tabs inside the **same browser on the same device** with zero server required.
- **Socket.IO** runs over a persistent backend server (WebSockets) to synchronize **different users and different devices** over the internet.

### 7. What is React?
React is a component-based UI library. In NoteNest, each part of the UI (`Header`, `Sidebar`, `NoteCard`, `NoteModal`, `MarkdownView`, `DeleteModal`, `ErrorBoundary`, `ToastContainer`) manages clean responsibilities and updates automatically when state changes.

### 8. What is an ErrorBoundary?
An `ErrorBoundary` is a React class component that catches unexpected JavaScript errors inside child components during rendering and shows a friendly recovery screen instead of a blank white page, keeping saved notes safe in `localStorage`.

### 9. What is Markdown and how is Markdown preview secured?
Markdown is a lightweight plain-text syntax (`# Heading`, `**bold**`, `- list`, `` `code` ``). NoteNest uses `react-markdown` + `remark-gfm` **without** `rehype-raw` and **without** `dangerouslySetInnerHTML`, so malicious tags like `<script>alert(1)</script>` display safely as literal text. `sanitizeUrl()` also blocks `javascript:`, `data:`, `vbscript:`, and `//` URLs.

### 10. What is XSS (Cross-Site Scripting)?
XSS occurs when untrusted user input is rendered as executable HTML/JavaScript in a victim's browser. Disabling raw HTML rendering and validating link URL protocols prevents script execution completely.

### 11. How do PDF and Markdown exports work without a backend?
- **PDF (`notenest-notes.pdf`):** Generated client-side using **jsPDF** with a cover banner, export date, colour-accented headers, tags, pinned status, creation dates, Markdown-styled body text/code blocks, automatic multi-page wrapping, and running page numbers.
- **Markdown (`notenest-notes.md`):** Formatted into `# Title`, content, `Tags:`, `Pinned:`, `Created:`, and `---` separators, wrapped in a UTF-8 **`Blob`**, and downloaded via a temporary `URL.createObjectURL` anchor element.

### 12. How does pinning work?
Each note stores a boolean `pinned` property. `sortNotes()` always orders pinned notes above unpinned notes (sorted newest-first inside each group) across All Notes, search results, and tag filters — and persists that flag in `localStorage`.

### 13. What is pair programming and AI-assisted development?
Pair programming pairs a **Prompter/Driver** (writes specs/prompts) with a **Reviewer/Navigator** (inspects logic, edge cases, security, and tests) alongside an **AI partner** that generates code and accelerates iteration. Roles swap across stages so every teammate learns both specification and debugging.
