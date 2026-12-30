import cors from 'cors';
import express, { type Express, type Request, type Response } from 'express';
import { CORS_ORIGINS, isOriginAllowed } from './config';
import { errorHandler } from './errors';
import { createNotesRouter } from './routes/notes';
import { noopEmitter } from './socket';
import type { NoteEventEmitter, NotesRepository } from './types';

export interface CreateAppOptions {
  db: NotesRepository;
  emitter?: NoteEventEmitter;
  corsOrigins?: string[];
}

export function createApp({
  db,
  emitter = noopEmitter,
  corsOrigins = CORS_ORIGINS,
}: CreateAppOptions): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    cors({
      origin(origin, callback) {
        if (isOriginAllowed(origin, corsOrigins)) {
          callback(null, true);
          return;
        }
        callback(new Error('CORS: origin not allowed'));
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    }),
  );

  app.use(express.json({ limit: '256kb' }));

  app.get('/health', async (_req: Request, res: Response) => {
    try {
      const notesCount = await db.countNotes();
      res.status(200).json({
        status: 'ok',
        service: 'NoteNest API',
        database: 'connected',
        databaseEngine: db.engine,
        notesCount,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      console.error(
        '[NoteNest Health Check Error]',
        err instanceof Error ? err.message : 'Database ping failed',
      );
      res.status(503).json({
        status: 'error',
        service: 'NoteNest API',
        database: 'disconnected',
        databaseEngine: db.engine,
        timestamp: new Date().toISOString(),
      });
    }
  });

  app.use('/notes', createNotesRouter(db, emitter));

  app.use((req: Request, res: Response) => {
    res.status(404).json({
      error: `Route not found: ${req.method} ${req.originalUrl}`,
      code: 'ROUTE_NOT_FOUND',
    });
  });

  app.use(errorHandler);

  return app;
}
