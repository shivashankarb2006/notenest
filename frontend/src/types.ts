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

export interface NotePayload {
  title: string;
  content: string;
  tags: string[];
  colour: string;
  pinned: boolean;
}

export interface ColourPreset {
  name: string;
  hex: string;
  border: string;
  accent: string;
}

export type ViewMode = 'grid' | 'list';
export type NavScope = 'all' | 'pinned';
export type StorageStatus = 'active' | 'unavailable';
export type ToastKind = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  kind: ToastKind;
  title: string;
  description?: string;
}

export interface ExportResult {
  ok: boolean;
  filename?: string;
  reason?: 'empty' | 'error';
  message?: string;
}

export type CrossTabEvent =
  | { type: 'note:created'; eventId: string; senderId: string; note: Note }
  | { type: 'note:updated'; eventId: string; senderId: string; note: Note }
  | {
      type: 'note:deleted';
      eventId: string;
      senderId: string;
      id: string;
      deletedAt: string;
    }
  | {
      type: 'notes:replaced';
      eventId: string;
      senderId: string;
      notes: Note[];
    };
