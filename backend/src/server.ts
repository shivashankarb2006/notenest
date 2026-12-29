import http from 'http';
import { createApp } from './app';
import {
  CORS_ORIGINS,
  DATABASE_URL,
  DB_PATH,
  IS_PRODUCTION,
  NODE_ENV,
  PORT,
} from './config';
import { NotesDatabase } from './db';
import { PostgresNotesDatabase } from './pgDb';
import { createSocketServer, noopEmitter } from './socket';
import type { NoteEventEmitter, NotesRepository } from './types';

export interface NoteNestServerInstance {
  httpServer: http.Server;
  db: NotesRepository;
  close: () => Promise<void>;
}

async function openRepository(
  dbPath: string,
  databaseUrl: string,
): Promise<NotesRepository> {
  if (databaseUrl) {
    return PostgresNotesDatabase.open(databaseUrl);
  }
  return NotesDatabase.open(dbPath);
}

export async function startServer(
  port = PORT,
  dbPath = DB_PATH,
  corsOrigins = CORS_ORIGINS,
  databaseUrl = DATABASE_URL,
): Promise<NoteNestServerInstance> {
  const db = await openRepository(dbPath, databaseUrl);
  const host = '0.0.0.0';

  return new Promise((resolve, reject) => {
    let emitterRef: NoteEventEmitter = noopEmitter;

    const app = createApp({
      db,
      emitter: {
        noteCreated: (note) => emitterRef.noteCreated(note),
        noteUpdated: (note) => emitterRef.noteUpdated(note),
        noteDeleted: (payload) => emitterRef.noteDeleted(payload),
      },
      corsOrigins,
    });

    const httpServer = http.createServer(app);
    const { io, emitter } = createSocketServer(httpServer, corsOrigins);
    emitterRef = emitter;

    httpServer.on('error', (err) => {
      void Promise.resolve(db.close()).finally(() => reject(err));
    });

    httpServer.listen(port, host, () => {
      const address = httpServer.address();
      const boundPort =
        typeof address === 'object' && address !== null ? address.port : port;
      console.log(
        `NoteNest backend running on http://${host}:${boundPort} (env=${NODE_ENV})`,
      );
      console.log(
        `Database engine: ${db.engine}${db.engine === 'sqlite' ? ` (${dbPath})` : ' (managed DATABASE_URL)'}`,
      );
      if (IS_PRODUCTION) {
        console.log(`Allowed CORS origins (${corsOrigins.length}): ${corsOrigins.join(', ')}`);
      }

      resolve({
        httpServer,
        db,
        close: () =>
          new Promise<void>((closeResolve, closeReject) => {
            io.close((err) => {
              Promise.resolve(db.close())
                .then(() => {
                  if (
                    err &&
                    (err as NodeJS.ErrnoException).code !== 'ERR_SERVER_NOT_RUNNING'
                  ) {
                    closeReject(err);
                    return;
                  }
                  closeResolve();
                })
                .catch(closeReject);
            });
          }),
      });
    });
  });
}

if (require.main === module) {
  startServer()
    .then((instance) => {
      let shuttingDown = false;
      const shutdown = async (signal: string) => {
        if (shuttingDown) {
          return;
        }
        shuttingDown = true;
        console.log(`\nReceived ${signal}, shutting down NoteNest server...`);
        try {
          await instance.close();
          process.exit(0);
        } catch (err) {
          console.error('Error during shutdown:', err);
          process.exit(1);
        }
      };

      process.on('SIGINT', () => void shutdown('SIGINT'));
      process.on('SIGTERM', () => void shutdown('SIGTERM'));
      process.on('unhandledRejection', (reason) => {
        console.error('[NoteNest Unhandled Rejection]', reason);
      });
      process.on('uncaughtException', (err) => {
        console.error('[NoteNest Uncaught Exception]', err);
        void shutdown('uncaughtException');
      });
    })
    .catch((err) => {
      console.error('Failed to start NoteNest server:', err);
      process.exit(1);
    });
}
