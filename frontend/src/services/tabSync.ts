import { STORAGE_KEY, SYNC_CHANNEL_NAME } from '../constants';
import type { CrossTabEvent, Note } from '../types';
import { parseStoredNotes } from './notesService';

export type CrossTabHandler = (event: CrossTabEvent) => void;

export interface TabSyncClient {
  readonly senderId: string;
  emitNoteCreated: (note: Note) => void;
  emitNoteUpdated: (note: Note) => void;
  emitNoteDeleted: (id: string) => void;
  subscribe: (handler: CrossTabHandler) => () => void;
  destroy: () => void;
}

function makeEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function isValidCrossTabEvent(raw: unknown): raw is CrossTabEvent {
  if (typeof raw !== 'object' || raw === null) {
    return false;
  }
  const msg = raw as Record<string, unknown>;
  if (typeof msg.eventId !== 'string' || typeof msg.senderId !== 'string') {
    return false;
  }
  return (
    msg.type === 'note:created' ||
    msg.type === 'note:updated' ||
    msg.type === 'note:deleted' ||
    msg.type === 'notes:replaced'
  );
}

export function createTabSyncClient(): TabSyncClient {
  const senderId = makeEventId();
  const handlers = new Set<CrossTabHandler>();
  const seenEventIds: string[] = [];
  const seenSet = new Set<string>();

  const recordSeen = (eventId: string): boolean => {
    if (seenSet.has(eventId)) {
      return false;
    }
    seenSet.add(eventId);
    seenEventIds.push(eventId);
    if (seenEventIds.length > 200) {
      const oldest = seenEventIds.shift();
      if (oldest) seenSet.delete(oldest);
    }
    return true;
  };

  const dispatchIncoming = (event: CrossTabEvent) => {
    if (event.senderId === senderId) {
      return;
    }
    if (!recordSeen(event.eventId)) {
      return;
    }
    handlers.forEach((handler) => handler(event));
  };

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = (messageEvent: MessageEvent<unknown>) => {
        if (isValidCrossTabEvent(messageEvent.data)) {
          dispatchIncoming(messageEvent.data);
        }
      };
    } catch {
      channel = null;
    }
  }

  const handleStorageEvent = (storageEvent: StorageEvent) => {
    if (storageEvent.key !== STORAGE_KEY) {
      return;
    }
    if (storageEvent.newValue === null) {
      dispatchIncoming({
        type: 'notes:replaced',
        eventId: makeEventId(),
        senderId: 'storage-event',
        notes: [],
      });
      return;
    }
    const parsed = parseStoredNotes(storageEvent.newValue);
    if (!parsed.valid) {
      return;
    }
    dispatchIncoming({
      type: 'notes:replaced',
      eventId: makeEventId(),
      senderId: 'storage-event',
      notes: parsed.notes,
    });
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorageEvent);
  }

  const postEvent = (event: CrossTabEvent) => {
    recordSeen(event.eventId);
    if (channel) {
      try {
        channel.postMessage(event);
      } catch {
        // Storage event fallback continues to synchronize other tabs.
      }
    }
  };

  return {
    senderId,
    emitNoteCreated(note) {
      postEvent({
        type: 'note:created',
        eventId: makeEventId(),
        senderId,
        note,
      });
    },
    emitNoteUpdated(note) {
      postEvent({
        type: 'note:updated',
        eventId: makeEventId(),
        senderId,
        note,
      });
    },
    emitNoteDeleted(id) {
      postEvent({
        type: 'note:deleted',
        eventId: makeEventId(),
        senderId,
        id,
        deletedAt: new Date().toISOString(),
      });
    },
    subscribe(handler) {
      handlers.add(handler);
      return () => {
        handlers.delete(handler);
      };
    },
    destroy() {
      handlers.clear();
      if (channel) {
        channel.onmessage = null;
        channel.close();
        channel = null;
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorageEvent);
      }
    },
  };
}
