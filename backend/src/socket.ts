import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { isOriginAllowed } from './config';
import type {
  ClientToServerEvents,
  NoteEventEmitter,
  ServerToClientEvents,
} from './types';

export interface SocketBundle {
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents>;
  emitter: NoteEventEmitter;
}

export function createSocketServer(
  httpServer: HttpServer,
  allowedOrigins: string[],
): SocketBundle {
  const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(
    httpServer,
    {
      allowEIO3: false,
      transports: ['websocket', 'polling'],
      cors: {
        origin(origin, callback) {
          if (isOriginAllowed(origin, allowedOrigins)) {
            callback(null, true);
            return;
          }
          callback(new Error('CORS: origin not allowed'));
        },
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
      },
      pingInterval: 25_000,
      pingTimeout: 20_000,
    },
  );

  const broadcastPresence = () => {
    io.emit('presence:count', { count: io.of('/').sockets.size });
  };

  io.on('connection', (socket) => {
    broadcastPresence();

    socket.on('presence:request', () => {
      socket.emit('presence:count', { count: io.of('/').sockets.size });
    });

    socket.on('disconnect', () => {
      broadcastPresence();
    });
  });

  const emitter: NoteEventEmitter = {
    noteCreated(note) {
      io.emit('note:created', note);
    },
    noteUpdated(note) {
      io.emit('note:updated', note);
    },
    noteDeleted(payload) {
      io.emit('note:deleted', payload);
    },
  };

  return { io, emitter };
}

export const noopEmitter: NoteEventEmitter = {
  noteCreated: () => undefined,
  noteUpdated: () => undefined,
  noteDeleted: () => undefined,
};
