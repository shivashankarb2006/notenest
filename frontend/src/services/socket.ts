import { io, type Socket } from 'socket.io-client';
import { SOCKET_URL } from '../constants';
import type { Note, NoteDeletedPayload, PresencePayload } from '../types';

export interface ServerToClientEvents {
  'note:created': (note: Note) => void;
  'note:updated': (note: Note) => void;
  'note:deleted': (payload: NoteDeletedPayload) => void;
  'presence:count': (payload: PresencePayload) => void;
}

export interface ClientToServerEvents {
  'presence:request': () => void;
}

export type NoteNestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function createNoteNestSocket(): NoteNestSocket {
  const options = {
    path: '/socket.io',
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    autoConnect: true,
  };

  return SOCKET_URL ? io(SOCKET_URL, options) : io(options);
}
