import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import initSqlJs, { type Database as SqlJsDatabase, type SqlJsStatic } from 'sql.js';
import type { CreateNoteInput, Note, NotesRepository, UpdateNoteInput } from './types';

interface NoteRow {
  id: string;
  title: string;
  content: string;
  tags: string;
  colour: string;
  pinned: number;
  created_at: string;
  updated_at: string;
  version: number;
}

let sqlJsInstancePromise: Promise<SqlJsStatic> | null = null;

function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsInstancePromise) {
    sqlJsInstancePromise = initSqlJs({
      locateFile: (file: string) =>
        path.join(path.dirname(require.resolve('sql.js')), file),
    });
  }
  return sqlJsInstancePromise;
}

function parseTags(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === 'string');
    }
    return [];
  } catch {
    return [];
  }
}

function mapRowToNote(row: NoteRow): Note {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    tags: parseTags(row.tags),
    colour: row.colour,
    pinned: Number(row.pinned) === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    version: Number(row.version),
  };
}

export class NotesDatabase implements NotesRepository {
  public readonly engine = 'sqlite' as const;
  private readonly db: SqlJsDatabase;
  public readonly dbPath: string;
  private closed = false;

  private constructor(db: SqlJsDatabase, dbPath: string) {
    this.db = db;
    this.dbPath = dbPath;
    this.initializeSchema();
    this.persist();
  }

  static async open(dbPath: string): Promise<NotesDatabase> {
    const SQL = await getSqlJs();
    let existingBuffer: Uint8Array | undefined;

    if (dbPath !== ':memory:') {
      const dir = path.dirname(dbPath);
      fs.mkdirSync(dir, { recursive: true });
      if (fs.existsSync(dbPath)) {
        existingBuffer = fs.readFileSync(dbPath);
      }
    }

    const db = existingBuffer ? new SQL.Database(existingBuffer) : new SQL.Database();
    return new NotesDatabase(db, dbPath);
  }

  private initializeSchema(): void {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]',
        colour TEXT NOT NULL DEFAULT '#ffffff',
        pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1
      );

      CREATE INDEX IF NOT EXISTS idx_notes_pinned_created
        ON notes (pinned DESC, created_at DESC);
    `);
  }

  private persist(): void {
    if (this.closed || this.dbPath === ':memory:') {
      return;
    }
    const data = this.db.export();
    const buffer = Buffer.from(data);
    const tempPath = `${this.dbPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tempPath, buffer);
    fs.renameSync(tempPath, this.dbPath);
  }

  listNotes(): Note[] {
    const stmt = this.db.prepare(`
      SELECT id, title, content, tags, colour, pinned, created_at, updated_at, version
      FROM notes
      ORDER BY pinned DESC, created_at DESC, id ASC
    `);

    const notes: Note[] = [];
    try {
      while (stmt.step()) {
        notes.push(mapRowToNote(stmt.getAsObject() as unknown as NoteRow));
      }
    } finally {
      stmt.free();
    }
    return notes;
  }

  getNoteById(id: string): Note | null {
    const stmt = this.db.prepare(`
      SELECT id, title, content, tags, colour, pinned, created_at, updated_at, version
      FROM notes
      WHERE id = ?
    `);

    try {
      stmt.bind([id]);
      if (!stmt.step()) {
        return null;
      }
      return mapRowToNote(stmt.getAsObject() as unknown as NoteRow);
    } finally {
      stmt.free();
    }
  }

  createNote(input: CreateNoteInput): Note {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    const stmt = this.db.prepare(`
      INSERT INTO notes (id, title, content, tags, colour, pinned, created_at, updated_at, version)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);

    try {
      stmt.run([
        id,
        input.title,
        input.content,
        JSON.stringify(input.tags),
        input.colour,
        input.pinned ? 1 : 0,
        now,
        now,
      ]);
    } finally {
      stmt.free();
    }

    this.persist();

    return {
      id,
      title: input.title,
      content: input.content,
      tags: [...input.tags],
      colour: input.colour,
      pinned: input.pinned,
      createdAt: now,
      updatedAt: now,
      version: 1,
    };
  }

  updateNote(id: string, input: UpdateNoteInput): Note | null {
    const existing = this.getNoteById(id);
    if (!existing) {
      return null;
    }

    const nextTitle = input.title ?? existing.title;
    const nextContent = input.content ?? existing.content;
    const nextTags = input.tags ?? existing.tags;
    const nextColour = input.colour ?? existing.colour;
    const nextPinned = input.pinned ?? existing.pinned;
    const nextVersion = existing.version + 1;

    const nowMs = Date.now();
    const prevMs = Date.parse(existing.updatedAt);
    const nextUpdatedAt = new Date(
      Number.isNaN(prevMs) ? nowMs : Math.max(nowMs, prevMs + 1),
    ).toISOString();

    const stmt = this.db.prepare(`
      UPDATE notes
      SET title = ?,
          content = ?,
          tags = ?,
          colour = ?,
          pinned = ?,
          updated_at = ?,
          version = ?
      WHERE id = ?
    `);

    try {
      stmt.run([
        nextTitle,
        nextContent,
        JSON.stringify(nextTags),
        nextColour,
        nextPinned ? 1 : 0,
        nextUpdatedAt,
        nextVersion,
        id,
      ]);
    } finally {
      stmt.free();
    }

    this.persist();

    // Preserve original id and createdAt
    return {
      id: existing.id,
      title: nextTitle,
      content: nextContent,
      tags: [...nextTags],
      colour: nextColour,
      pinned: nextPinned,
      createdAt: existing.createdAt,
      updatedAt: nextUpdatedAt,
      version: nextVersion,
    };
  }

  deleteNote(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM notes WHERE id = ?');
    try {
      stmt.run([id]);
    } finally {
      stmt.free();
    }

    const changes = this.db.getRowsModified();
    if (changes > 0) {
      this.persist();
      return true;
    }
    return false;
  }

  countNotes(): number {
    const stmt = this.db.prepare('SELECT COUNT(*) AS count FROM notes');
    try {
      if (!stmt.step()) {
        return 0;
      }
      const row = stmt.getAsObject() as { count?: number };
      return Number(row.count ?? 0);
    } finally {
      stmt.free();
    }
  }

  close(): void {
    if (!this.closed) {
      this.persist();
      this.closed = true;
      this.db.close();
    }
  }
}
