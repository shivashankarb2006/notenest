import type { Note } from '../types';

export interface TagCount {
  tag: string;
  count: number;
}

export interface FilterOptions {
  query: string;
  activeTag: string | null;
  scope: 'all' | 'pinned';
}

export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }
    const timeDiff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    if (!Number.isNaN(timeDiff) && timeDiff !== 0) {
      return timeDiff;
    }
    return a.id.localeCompare(b.id);
  });
}

export function filterNotes(notes: Note[], options: FilterOptions): Note[] {
  const normalizedQuery = options.query.trim().toLowerCase();
  const normalizedTag = options.activeTag?.trim().toLowerCase() ?? null;

  const filtered = notes.filter((note) => {
    if (options.scope === 'pinned' && !note.pinned) {
      return false;
    }

    if (normalizedTag) {
      const hasTag = note.tags.some((tag) => tag.toLowerCase() === normalizedTag);
      if (!hasTag) {
        return false;
      }
    }

    if (normalizedQuery.length > 0) {
      const titleMatch = note.title.toLowerCase().includes(normalizedQuery);
      const contentMatch = note.content.toLowerCase().includes(normalizedQuery);
      const tagMatch = note.tags.some((tag) =>
        tag.toLowerCase().includes(normalizedQuery),
      );
      if (!titleMatch && !contentMatch && !tagMatch) {
        return false;
      }
    }

    return true;
  });

  return sortNotes(filtered);
}

export function collectTagCounts(notes: Note[]): TagCount[] {
  const counts = new Map<string, number>();

  for (const note of notes) {
    const seenOnNote = new Set<string>();
    for (const rawTag of note.tags) {
      const tag = rawTag.trim().toLowerCase();
      if (!tag || seenOnNote.has(tag)) {
        continue;
      }
      seenOnNote.add(tag);
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return a.tag.localeCompare(b.tag);
    });
}

export function isIncomingNoteNewer(existing: Note, incoming: Note): boolean {
  if (incoming.version !== existing.version) {
    return incoming.version > existing.version;
  }
  const incomingTime = Date.parse(incoming.updatedAt);
  const existingTime = Date.parse(existing.updatedAt);
  if (!Number.isNaN(incomingTime) && !Number.isNaN(existingTime)) {
    return incomingTime >= existingTime;
  }
  return true;
}

export function mergeNoteUpsert(
  notes: Note[],
  incoming: Note,
  deletedIds: ReadonlySet<string> = new Set(),
): Note[] {
  if (deletedIds.has(incoming.id)) {
    return notes;
  }

  const index = notes.findIndex((item) => item.id === incoming.id);
  if (index === -1) {
    return sortNotes([incoming, ...notes]);
  }

  const existing = notes[index];
  if (!isIncomingNoteNewer(existing, incoming)) {
    return notes;
  }

  const next = [...notes];
  next[index] = incoming;
  return sortNotes(next);
}

export function removeNoteById(notes: Note[], id: string): Note[] {
  const exists = notes.some((item) => item.id === id);
  if (!exists) {
    return notes;
  }
  return notes.filter((item) => item.id !== id);
}

export function reconcileServerNotes(
  localNotes: Note[],
  serverNotes: Note[],
): Note[] {
  const localById = new Map<string, Note>(
    localNotes.map((note) => [note.id, note]),
  );

  const merged = serverNotes.map((serverNote) => {
    const local = localById.get(serverNote.id);
    if (local && !isIncomingNoteNewer(local, serverNote)) {
      return local;
    }
    return serverNote;
  });

  return sortNotes(merged);
}

export function formatNoteDate(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed);
}

export function normalizeTagInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of raw.split(',')) {
    const clean = part.trim().toLowerCase();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }
  return result;
}
