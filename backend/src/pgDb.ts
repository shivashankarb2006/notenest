import crypto from 'crypto';
import { Pool, type PoolConfig } from 'pg';
import { DATABASE_SSL } from './config';
import type { CreateNoteInput, Note, NotesRepository, UpdateNoteInput } from './types';

interface PgNoteRow {
  id: string;
  title: string;
  content: string;
  tags: unknown;
  colour: string;
  pinned: boolean;
  created_at: Date | string;
  updated_at: Date | string;
  version: number;
}

function toIsoString(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

function parseTags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string');
  }
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === 'string')
        : [];
    } catch {
      return [];
    }
  }
  return [];
}

function mapPgRowToNote(row: PgNoteRow): Note {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    tags: parseTags(row.tags),
    colour: row.colour,
    pinned: Boolean(row.pinned),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
    version: Number(row.version),
  };
}

function shouldUseSsl(connectionString: string): boolean {
  if (DATABASE_SSL === 'false' || DATABASE_SSL === '0') {
    return false;
  }
  if (DATABASE_SSL === 'true' || DATABASE_SSL === '1') {
    return true;
  }
  try {
    const parsed = new URL(connectionString);
    return !['localhost', '127.0.0.1'].includes(parsed.hostname);
  } catch {
    return true;
  }
}

export class PostgresNotesDatabase implements NotesRepository {
  public readonly engine = 'postgresql' as const;
  private readonly pool: Pool;

  private constructor(pool: Pool) {
    this.pool = pool;
  }

  static async open(connectionString: string): Promise<PostgresNotesDatabase> {
    const useSsl = shouldUseSsl(connectionString);
    const config: PoolConfig = {
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    };

    const pool = new Pool(config);
    pool.on('error', (err) => {
      console.error('[NoteNest PostgreSQL Pool Error]', err.message);
    });

    const instance = new PostgresNotesDatabase(pool);
    await instance.initializeSchema();
    return instance;
  }

  private async initializeSchema(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT NOT NULL DEFAULT '',
        tags JSONB NOT NULL DEFAULT '[]'::jsonb,
        colour TEXT NOT NULL DEFAULT '#ffffff',
        pinned BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL,
        version INTEGER NOT NULL DEFAULT 1
      );

      CREATE INDEX IF NOT EXISTS idx_notes_pinned_created
        ON notes (pinned DESC, created_at DESC);
    `);
  }

  async listNotes(): Promise<Note[]> {
    const result = await this.pool.query<PgNoteRow>(`
      SELECT id, title, content, tags, colour, pinned, created_at, updated_at, version
      FROM notes
      ORDER BY pinned DESC, created_at DESC, id ASC
    `);
    return result.rows.map(mapPgRowToNote);
  }

  async getNoteById(id: string): Promise<Note | null> {
    const result = await this.pool.query<PgNoteRow>(
      `
        SELECT id, title, content, tags, colour, pinned, created_at, updated_at, version
        FROM notes
        WHERE id = $1
      `,
      [id],
    );
    return result.rows[0] ? mapPgRowToNote(result.rows[0]) : null;
  }

  async createNote(input: CreateNoteInput): Promise<Note> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    const result = await this.pool.query<PgNoteRow>(
      `
        INSERT INTO notes (id, title, content, tags, colour, pinned, created_at, updated_at, version)
        VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7::timestamptz, $8::timestamptz, 1)
        RETURNING id, title, content, tags, colour, pinned, created_at, updated_at, version
      `,
      [
        id,
        input.title,
        input.content,
        JSON.stringify(input.tags),
        input.colour,
        input.pinned,
        now,
        now,
      ],
    );

    return mapPgRowToNote(result.rows[0]);
  }

  async updateNote(id: string, input: UpdateNoteInput): Promise<Note | null> {
    const existing = await this.getNoteById(id);
    if (!existing) {
      return null;
    }

    const nextTitle = input.title ?? existing.title;
    const nextContent = input.content ?? existing.content;
    const nextTags = input.tags ?? existing.tags;
    const nextColour = input.colour ?? existing.colour;
    const nextPinned = input.pinned ?? existing.pinned;

    const nowMs = Date.now();
    const prevMs = Date.parse(existing.updatedAt);
    const nextUpdatedAt = new Date(
      Number.isNaN(prevMs) ? nowMs : Math.max(nowMs, prevMs + 1),
    ).toISOString();

    // Preserve original id and created_at; increment version atomically
    const result = await this.pool.query<PgNoteRow>(
      `
        UPDATE notes
        SET title = $1,
            content = $2,
            tags = $3::jsonb,
            colour = $4,
            pinned = $5,
            updated_at = $6::timestamptz,
            version = version + 1
        WHERE id = $7
        RETURNING id, title, content, tags, colour, pinned, created_at, updated_at, version
      `,
      [
        nextTitle,
        nextContent,
        JSON.stringify(nextTags),
        nextColour,
        nextPinned,
        nextUpdatedAt,
        id,
      ],
    );

    return result.rows[0] ? mapPgRowToNote(result.rows[0]) : null;
  }

  async deleteNote(id: string): Promise<boolean> {
    const result = await this.pool.query('DELETE FROM notes WHERE id = $1', [id]);
    return (result.rowCount ?? 0) > 0;
  }

  async countNotes(): Promise<number> {
    const result = await this.pool.query<{ count: string }>(
      'SELECT COUNT(*)::text AS count FROM notes',
    );
    return Number(result.rows[0]?.count ?? 0);
  }

  async upsertMigratedNote(note: Note): Promise<boolean> {
    const result = await this.pool.query(
      `
        INSERT INTO notes (id, title, content, tags, colour, pinned, created_at, updated_at, version)
        VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7::timestamptz, $8::timestamptz, $9)
        ON CONFLICT (id) DO NOTHING
      `,
      [
        note.id,
        note.title,
        note.content,
        JSON.stringify(note.tags),
        note.colour,
        note.pinned,
        note.createdAt,
        note.updatedAt,
        note.version,
      ],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
