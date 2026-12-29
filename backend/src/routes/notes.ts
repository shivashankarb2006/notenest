import { Router, type NextFunction, type Request, type Response } from 'express';
import { notFoundError } from '../errors';
import type { NoteEventEmitter, NotesRepository } from '../types';
import {
  validateCreateNote,
  validateNoteId,
  validateUpdateNote,
} from '../validation';

export function createNotesRouter(
  db: NotesRepository,
  emitter: NoteEventEmitter,
): Router {
  const router = Router();

  router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const notes = await db.listNotes();
      res.status(200).json(notes);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = validateNoteId(req.params.id);
      const note = await db.getNoteById(id);
      if (!note) {
        throw notFoundError(`Note with ID '${id}' was not found`);
      }
      res.status(200).json(note);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = validateCreateNote(req.body);
      const created = await db.createNote(input);
      emitter.noteCreated(created);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = validateNoteId(req.params.id);
      const input = validateUpdateNote(req.body);
      const updated = await db.updateNote(id, input);
      if (!updated) {
        throw notFoundError(`Note with ID '${id}' was not found`);
      }
      emitter.noteUpdated(updated);
      res.status(200).json(updated);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = validateNoteId(req.params.id);
      const deleted = await db.deleteNote(id);
      if (!deleted) {
        throw notFoundError(`Note with ID '${id}' was not found`);
      }
      emitter.noteDeleted({ id, deletedAt: new Date().toISOString() });
      res.status(200).json({
        message: 'Note deleted successfully',
        id,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
