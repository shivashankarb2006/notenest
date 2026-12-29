# NoteNest — Viva Preparation Guide (Beginner-Friendly Q&A)

### 1. What is pair programming?
Pair programming is a software development technique where two people work together on the same task: one writes or directs the code (**Driver / Prompter**) while the other continuously reviews logic, catches bugs, and suggests improvements (**Navigator / Reviewer**). Both swap roles regularly so both understand the entire system.

### 2. What is AI-assisted development?
AI-assisted development uses an AI coding partner to help generate code, explain concepts, write tests, debug errors, and draft documentation. The developer still owns the requirements, reviews every line for correctness and security, and verifies the application with real tests.

### 3. What is Express.js?
Express.js is a lightweight web framework for Node.js that simplifies building HTTP servers and REST APIs. It provides routing (`GET`, `POST`, `PUT`, `DELETE`), middleware (CORS, JSON body parsing, security headers), and centralized error handling.

### 4. What is a REST API?
A REST (Representational State Transfer) API lets a frontend communicate with a backend over HTTP using standard resource URLs (like `/notes` and `/notes/:id`), standard HTTP methods, and structured JSON responses with meaningful status codes (`200`, `201`, `400`, `404`, `500`).

### 5. What are GET, POST, PUT, and DELETE?
- **GET** — Retrieves data without changing it (e.g., `GET /notes` lists all notes).
- **POST** — Creates a new resource (e.g., `POST /notes` creates a note and returns `201 Created`).
- **PUT** — Updates an existing resource identified by ID (e.g., `PUT /notes/:id` edits a note while keeping its original `createdAt`).
- **DELETE** — Removes an existing resource (e.g., `DELETE /notes/:id` deletes a note and returns `404` if it no longer exists).

### 6. What is React?
React is a component-based JavaScript/TypeScript library for building interactive user interfaces. In NoteNest, each part of the screen (Header, Sidebar, NoteCard, NoteModal, MarkdownView, DeleteModal) is a reusable component that re-renders automatically when state changes.

### 7. What is Socket.IO?
Socket.IO is a library built on top of WebSockets (with HTTP polling fallback) that enables instant, two-way, event-based communication between a server and all connected browser clients. It also handles automatic reconnection if the network drops temporarily.

### 8. What is real-time synchronization?
Real-time synchronization means that when one browser tab creates, edits, or deletes a note, the server saves the change to SQLite and immediately broadcasts an event (`note:created`, `note:updated`, or `note:deleted`) to every other connected tab so all tabs stay in sync without manually refreshing the page.

### 9. What is SQLite?
SQLite is a self-contained, file-based relational SQL database engine. Unlike an in-memory JavaScript array (which disappears when the server stops), SQLite stores notes permanently inside `backend/data/notenest.sqlite`. NoteNest uses `sql.js` (SQLite 3 compiled to WebAssembly) so it produces a genuine `.sqlite` file without requiring C++ build tools.

### 10. What is Markdown?
Markdown is a lightweight plain-text formatting syntax. Instead of clicking rich-text buttons for every format, users type symbols like `# Heading`, `**bold**`, `*italic*`, `- list`, `> quote`, and `` `code` ``, which convert cleanly into formatted HTML.

### 11. What is Markdown preview?
Markdown preview renders the raw Markdown text into nicely formatted headings, lists, links, blockquotes, tables, and code blocks inside the UI. In NoteNest, clicking the **Preview** tab in the modal lets users inspect how their note will look before saving, and cards also show a safe rendered preview.

### 12. What is XSS (Cross-Site Scripting)?
XSS is a security vulnerability where an attacker injects malicious script code (such as `<script>alert('hacked')</script>` or `<img src="x" onerror="alert(1)">`) into user input so that it executes inside another user's browser, potentially stealing data or hijacking the session.

### 13. Why is unsafe HTML dangerous?
If an app inserts user-written HTML directly into the page (for example using `dangerouslySetInnerHTML` or enabling raw HTML parsing in Markdown), the browser treats attacker input as trusted code and executes embedded JavaScript or loads malicious frames/links (`javascript:alert(1)`). NoteNest prevents this by disabling raw HTML parsing, avoiding `dangerouslySetInnerHTML`, and sanitizing every URL scheme before rendering links.

### 14. How does PDF export work in NoteNest?
NoteNest uses the **jsPDF** library in the browser to generate a real, selectable vector-text PDF (`notenest-notes.pdf`). It builds a cover banner with the export date and note counts, draws a coloured header strip for each note (title, tags, pinned status, creation date), wraps long lines across multiple pages automatically, renders Markdown code blocks in monospace font, and adds page numbers to every footer.

### 15. How does Markdown export work in NoteNest?
NoteNest orders all notes pinned-first, formats each note with `# Title`, the verbatim Markdown content, `Tags:`, `Pinned:`, and `Created:`, separates notes with `---`, wraps the text in a UTF-8 `Blob`, creates a temporary download URL (`URL.createObjectURL`), triggers a download named `notenest-notes.md`, and cleans up the temporary URL.

### 16. How does pinning work?
Each note stores a boolean `pinned` field (saved as `0` or `1` in SQLite). Both the backend SQL query (`ORDER BY pinned DESC, created_at DESC`) and the frontend sorting helper (`sortNotes`) always place pinned notes before unpinned notes — including while searching and filtering by tag.

### 17. What is the difference between frontend and backend?
- **Frontend (`frontend/`)** runs in the user's browser (React + TypeScript + Vite). It handles layout, UI controls, forms, search/filter views, safe Markdown rendering, and file downloads.
- **Backend (`backend/`)** runs on a Node.js server (Express + Socket.IO + SQLite). It validates every request, generates UUIDs and timestamps, persists data in SQLite, returns proper HTTP status codes, and broadcasts live updates to all connected clients.

### 18. Why did NoteNest add `version` and `updatedAt` fields?
In real-time apps, network messages can occasionally arrive out of order. By incrementing `version` atomically inside SQLite on every update, the frontend can ignore any older (`version < current`) event or delayed response so stale data never overwrites a newer edit.

### 19. Why not simulate real-time sync using `localStorage`?
`localStorage` only works inside one browser profile on the same machine and cannot share updates across devices or survive clearing browser storage. NoteNest uses a real Express + Socket.IO server backed by SQLite so synchronization reflects true client-server architecture.
