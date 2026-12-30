import {
  DEFAULT_COLOUR,
  LEGACY_STORAGE_KEYS,
  MAX_CONTENT_LENGTH,
  MAX_TAG_LENGTH,
  MAX_TAGS,
  MAX_TITLE_LENGTH,
  STORAGE_KEY,
} from '../constants';
import type { ExportResult, Note, NotePayload } from '../types';
import { exportNotesToMarkdown, exportNotesToPdf } from '../utils/export';
import { collectTagCounts, sortNotes, type TagCount } from '../utils/notes';

const HEX_COLOUR_REGEX = /^#[0-9a-fA-F]{6}$/;

let inMemoryFallback: Note[] = [];
let lastSerializedSnapshot: string | null = null;

export interface LoadNotesResult {
  notes: Note[];
  storageAvailable: boolean;
  migratedFrom?: string;
  warning?: string;
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `note-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function isStorageAvailable(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    const probeKey = '__notenest_storage_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of raw) {
    if (typeof item !== 'string') {
      continue;
    }
    const clean = item.trim().toLowerCase();
    if (!clean || clean.length > MAX_TAG_LENGTH || seen.has(clean)) {
      continue;
    }
    seen.add(clean);
    result.push(clean);
    if (result.length >= MAX_TAGS) {
      break;
    }
  }

  return result;
}

function sanitizeStoredNote(raw: unknown): Note | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const rawTitle = typeof record.title === 'string' ? record.title.trim() : '';
  if (!rawTitle) {
    return null;
  }

  const id =
    typeof record.id === 'string' && record.id.trim().length > 0
      ? record.id.trim()
      : generateId();

  const title = rawTitle.slice(0, MAX_TITLE_LENGTH);
  const content =
    typeof record.content === 'string'
      ? record.content.slice(0, MAX_CONTENT_LENGTH)
      : '';
  const tags = normalizeTags(record.tags);
  const rawColour =
    typeof record.colour === 'string'
      ? record.colour.trim().toLowerCase()
      : typeof record.color === 'string'
        ? record.color.trim().toLowerCase()
        : DEFAULT_COLOUR;
  const colour = HEX_COLOUR_REGEX.test(rawColour) ? rawColour : DEFAULT_COLOUR;
  const pinned = Boolean(record.pinned);

  const fallbackIso = new Date().toISOString();
  const createdAt =
    typeof record.createdAt === 'string' && !Number.isNaN(Date.parse(record.createdAt))
      ? new Date(record.createdAt).toISOString()
      : fallbackIso;
  const updatedAt =
    typeof record.updatedAt === 'string' && !Number.isNaN(Date.parse(record.updatedAt))
      ? new Date(record.updatedAt).toISOString()
      : createdAt;
  const version =
    typeof record.version === 'number' && Number.isInteger(record.version) && record.version >= 1
      ? record.version
      : 1;

  return {
    id,
    title,
    content,
    tags,
    colour,
    pinned,
    createdAt,
    updatedAt,
    version,
  };
}

export function parseStoredNotes(rawJson: string): {
  notes: Note[];
  valid: boolean;
  skippedCount: number;
} {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) {
      return { notes: [], valid: false, skippedCount: 0 };
    }

    const seenIds = new Set<string>();
    const notes: Note[] = [];
    let skippedCount = 0;

    for (const item of parsed) {
      const normalized = sanitizeStoredNote(item);
      if (!normalized || seenIds.has(normalized.id)) {
        skippedCount += 1;
        continue;
      }
      seenIds.add(normalized.id);
      notes.push(normalized);
    }

    return { notes: sortNotes(notes), valid: true, skippedCount };
  } catch {
    return { notes: [], valid: false, skippedCount: 0 };
  }
}

function validatePayload(
  payload: Partial<NotePayload>,
  requireTitle: boolean,
): Partial<NotePayload> {
  const result: Partial<NotePayload> = {};

  if (requireTitle || payload.title !== undefined) {
    if (typeof payload.title !== 'string') {
      throw new Error('Note title is required.');
    }
    const trimmed = payload.title.trim();
    if (!trimmed) {
      throw new Error('Please enter a note title before saving.');
    }
    if (trimmed.length > MAX_TITLE_LENGTH) {
      throw new Error(`Title must be at most ${MAX_TITLE_LENGTH} characters.`);
    }
    result.title = trimmed;
  }

  if (payload.content !== undefined) {
    if (typeof payload.content !== 'string') {
      throw new Error('Note content must be text.');
    }
    if (payload.content.length > MAX_CONTENT_LENGTH) {
      throw new Error(`Content must be at most ${MAX_CONTENT_LENGTH} characters.`);
    }
    result.content = payload.content;
  }

  if (payload.tags !== undefined) {
    if (!Array.isArray(payload.tags)) {
      throw new Error('Tags must be a list of text labels.');
    }
    result.tags = normalizeTags(payload.tags);
  }

  if (payload.colour !== undefined) {
    const trimmedColour =
      typeof payload.colour === 'string' ? payload.colour.trim().toLowerCase() : '';
    if (!HEX_COLOUR_REGEX.test(trimmedColour)) {
      throw new Error('Please choose a valid hex colour preset.');
    }
    result.colour = trimmedColour;
  }

  if (payload.pinned !== undefined) {
    if (typeof payload.pinned !== 'boolean') {
      throw new Error('Pinned status must be true or false.');
    }
    result.pinned = payload.pinned;
  }

  return result;
}

export function loadNotesSafe(): LoadNotesResult {
  if (!isStorageAvailable()) {
    return {
      notes: sortNotes(inMemoryFallback),
      storageAvailable: false,
      warning:
        'Browser localStorage is unavailable. Notes will stay in memory for this session only.',
    };
  }

  try {
    const existingRaw = window.localStorage.getItem(STORAGE_KEY);

    if (existingRaw !== null) {
      const parsed = parseStoredNotes(existingRaw);
      if (!parsed.valid) {
        // Preserve raw value in memory warning instead of silently wiping potentially recoverable data.
        return {
          notes: [],
          storageAvailable: true,
          warning:
            'Stored notes data appeared corrupted and could not be parsed. Your previous raw browser entry was preserved without overwriting.',
        };
      }

      lastSerializedSnapshot = existingRaw;
      inMemoryFallback = parsed.notes;

      if (parsed.skippedCount > 0) {
        return {
          notes: parsed.notes,
          storageAvailable: true,
          warning: `Recovered ${parsed.notes.length} valid note(s); skipped ${parsed.skippedCount} invalid stored entry(ies).`,
        };
      }

      return { notes: parsed.notes, storageAvailable: true };
    }

    // Safe migration from older storage keys only when primary key does not yet exist
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      const legacyRaw = window.localStorage.getItem(legacyKey);
      if (legacyRaw === null) {
        continue;
      }
      const migrated = parseStoredNotes(legacyRaw);
      if (migrated.valid && migrated.notes.length > 0) {
        saveNotes(migrated.notes);
        return {
          notes: migrated.notes,
          storageAvailable: true,
          migratedFrom: legacyKey,
        };
      }
    }

    lastSerializedSnapshot = null;
    inMemoryFallback = [];
    return { notes: [], storageAvailable: true };
  } catch {
    return {
      notes: sortNotes(inMemoryFallback),
      storageAvailable: false,
      warning: 'Could not read browser storage. Running in temporary memory mode.',
    };
  }
}

export function getNotes(): Note[] {
  return loadNotesSafe().notes;
}

export function saveNotes(notes: Note[]): boolean {
  const ordered = sortNotes(notes);
  inMemoryFallback = ordered;

  const serialized = JSON.stringify(ordered);
  if (serialized === lastSerializedSnapshot) {
    return true;
  }

  if (!isStorageAvailable()) {
    return false;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
    lastSerializedSnapshot = serialized;
    return true;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new Error(
        'Browser storage is full. Export your notes and delete unused items to free space.',
      );
    }
    throw new Error('Failed to save notes to browser localStorage.');
  }
}

export function createNote(payload: NotePayload): Note {
  const validated = validatePayload(payload, true);
  const now = new Date().toISOString();

  const note: Note = {
    id: generateId(),
    title: validated.title as string,
    content: validated.content ?? '',
    tags: validated.tags ?? [],
    colour: validated.colour ?? DEFAULT_COLOUR,
    pinned: validated.pinned ?? false,
    createdAt: now,
    updatedAt: now,
    version: 1,
  };

  const current = getNotes();
  saveNotes([note, ...current]);
  return note;
}

export function updateNote(id: string, updates: Partial<NotePayload>): Note {
  const current = getNotes();
  const index = current.findIndex((item) => item.id === id);
  if (index === -1) {
    throw new Error('The note you tried to edit no longer exists.');
  }

  const validated = validatePayload(updates, false);
  const existing = current[index];
  const nowMs = Date.now();
  const prevMs = Date.parse(existing.updatedAt);
  const nextUpdatedAt = new Date(
    Number.isNaN(prevMs) ? nowMs : Math.max(nowMs, prevMs + 1),
  ).toISOString();

  const updated: Note = {
    id: existing.id,
    title: validated.title ?? existing.title,
    content: validated.content ?? existing.content,
    tags: validated.tags ?? existing.tags,
    colour: validated.colour ?? existing.colour,
    pinned: validated.pinned ?? existing.pinned,
    createdAt: existing.createdAt,
    updatedAt: nextUpdatedAt,
    version: existing.version + 1,
  };

  const nextList = [...current];
  nextList[index] = updated;
  saveNotes(nextList);
  return updated;
}

export function deleteNote(id: string): { id: string; deleted: boolean } {
  const current = getNotes();
  const nextList = current.filter((item) => item.id !== id);
  if (nextList.length === current.length) {
    return { id, deleted: false };
  }
  saveNotes(nextList);
  return { id, deleted: true };
}

export function getCategories(notes?: Note[]): TagCount[] {
  return collectTagCounts(notes ?? getNotes());
}

export function exportNotes(
  format: 'pdf' | 'markdown',
  notes?: Note[],
): ExportResult {
  const source = notes ?? getNotes();
  return format === 'pdf'
    ? exportNotesToPdf(source)
    : exportNotesToMarkdown(source);
}

/**
 * Helper used exclusively by tests to reset cached snapshot state between test runs.
 */
export function __resetStorageCacheForTests(): void {
  inMemoryFallback = [];
  lastSerializedSnapshot = null;
}
