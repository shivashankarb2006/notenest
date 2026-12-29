export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  colour: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface CreateNoteInput {
  title: string;
  content: string;
  tags: string[];
  colour: string;
  pinned: boolean;
}

export interface UpdateNoteInput {
  title?: string;
  content?: string;
  tags?: string[];
  colour?: string;
  pinned?: boolean;
}

export interface NoteDeletedPayload {
  id: string;
  deletedAt: string;
}

export interface PresencePayload {
  count: number;
}

export interface ServerToClientEvents {
  'note:created': (note: Note) => void;
  'note:updated': (note: Note) => void;
  'note:deleted': (payload: NoteDeletedPayload) => void;
  'presence:count': (payload: PresencePayload) => void;
}

export interface ClientToServerEvents {
  'presence:request': () => void;
}

export interface NoteEventEmitter {
  noteCreated: (note: Note) => void;
  noteUpdated: (note: Note) => void;
  noteDeleted: (payload: NoteDeletedPayload) => void;
}

export type DatabaseEngine = 'sqlite' | 'postgresql';

export interface NotesRepository {
  readonly engine: DatabaseEngine;
  listNotes: () => Note[] | Promise<Note[]>;
  getNoteById: (id: string) => Note | null | Promise<Note | null>;
  createNote: (input: CreateNoteInput) => Note | Promise<Note>;
  updateNote: (id: string, input: UpdateNoteInput) => Note | null | Promise<Note | null>;
  deleteNote: (id: string) => boolean | Promise<boolean>;
  countNotes: () => number | Promise<number>;
  close: () => void | Promise<void>;
}
