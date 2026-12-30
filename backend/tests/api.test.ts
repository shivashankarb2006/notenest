import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { NotesDatabase } from '../src/db';
import type { Note } from '../src/types';

function createTempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notenest-api-test-'));
  return path.join(dir, 'test.sqlite');
}

describe('NoteNest REST API', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir && fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  async function setupTestApp() {
    const dbPath = createTempDbPath();
    tempDirs.push(path.dirname(dbPath));
    const db = await NotesDatabase.open(dbPath);
    const app = createApp({ db });
    return { app, db, dbPath };
  }

  it('GET /health returns ok status, connected database, and note count', async () => {
    const { app, db } = await setupTestApp();
    try {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.service).toBe('NoteNest API');
      expect(res.body.database).toBe('connected');
      expect(res.body.databaseEngine).toBe('sqlite');
      expect(res.body.notesCount).toBe(0);
    } finally {
      db.close();
    }
  });

  it('POST /notes creates a valid note with defaults and returns 201', async () => {
    const { app, db } = await setupTestApp();
    try {
      const res = await request(app).post('/notes').send({
        title: '  My First Note  ',
        content: '# Hello NoteNest\n\nSome **bold** text.',
        tags: ['Study', 'study', ' Personal '],
        colour: '#FEF9C3',
        pinned: true,
      });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeTypeOf('string');
      expect(res.body.id.length).toBeGreaterThan(10);
      expect(res.body.title).toBe('My First Note');
      expect(res.body.content).toBe('# Hello NoteNest\n\nSome **bold** text.');
      expect(res.body.tags).toEqual(['study', 'personal']);
      expect(res.body.colour).toBe('#fef9c3');
      expect(res.body.pinned).toBe(true);
      expect(res.body.version).toBe(1);
      expect(Number.isNaN(Date.parse(res.body.createdAt))).toBe(false);
    } finally {
      db.close();
    }
  });

  it('GET /notes retrieves all notes with pinned notes ordered first', async () => {
    const { app, db } = await setupTestApp();
    try {
      await request(app).post('/notes').send({
        title: 'Regular Note',
        content: 'Unpinned item',
        pinned: false,
      });
      await request(app).post('/notes').send({
        title: 'Important Pinned Note',
        content: 'Always on top',
        pinned: true,
      });

      const res = await request(app).get('/notes');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body).toHaveLength(2);
      expect((res.body[0] as Note).title).toBe('Important Pinned Note');
      expect((res.body[0] as Note).pinned).toBe(true);
      expect((res.body[1] as Note).title).toBe('Regular Note');
    } finally {
      db.close();
    }
  });

  it('PUT /notes/:id updates an existing note and preserves createdAt', async () => {
    const { app, db } = await setupTestApp();
    try {
      const created = await request(app).post('/notes').send({
        title: 'Original Title',
        content: 'Original body',
        tags: ['draft'],
        colour: '#ffffff',
        pinned: false,
      });

      const originalCreatedAt = created.body.createdAt as string;
      const noteId = created.body.id as string;

      const updated = await request(app).put(`/notes/${noteId}`).send({
        title: 'Updated Title',
        content: 'Updated body',
        tags: ['final', 'review'],
        colour: '#dcfce7',
        pinned: true,
        createdAt: '1999-01-01T00:00:00.000Z', // attempt to tamper createdAt
      });

      expect(updated.status).toBe(200);
      expect(updated.body.id).toBe(noteId);
      expect(updated.body.title).toBe('Updated Title');
      expect(updated.body.content).toBe('Updated body');
      expect(updated.body.tags).toEqual(['final', 'review']);
      expect(updated.body.colour).toBe('#dcfce7');
      expect(updated.body.pinned).toBe(true);
      expect(updated.body.createdAt).toBe(originalCreatedAt);
      expect(updated.body.version).toBe(2);
    } finally {
      db.close();
    }
  });

  it('DELETE /notes/:id deletes a note and returns 404 on repeat deletion', async () => {
    const { app, db } = await setupTestApp();
    try {
      const created = await request(app).post('/notes').send({
        title: 'Temporary Note',
      });
      const noteId = created.body.id as string;

      const firstDelete = await request(app).delete(`/notes/${noteId}`);
      expect(firstDelete.status).toBe(200);
      expect(firstDelete.body.id).toBe(noteId);

      const secondDelete = await request(app).delete(`/notes/${noteId}`);
      expect(secondDelete.status).toBe(404);
      expect(secondDelete.body.code).toBe('NOT_FOUND');

      const listAfter = await request(app).get('/notes');
      expect(listAfter.body).toHaveLength(0);
    } finally {
      db.close();
    }
  });

  it('POST /notes rejects empty or whitespace-only titles with 400', async () => {
    const { app, db } = await setupTestApp();
    try {
      const emptyRes = await request(app).post('/notes').send({
        title: '',
        content: 'Some text',
      });
      expect(emptyRes.status).toBe(400);
      expect(emptyRes.body.code).toBe('VALIDATION_ERROR');

      const whitespaceRes = await request(app).post('/notes').send({
        title: '    ',
      });
      expect(whitespaceRes.status).toBe(400);

      const missingRes = await request(app).post('/notes').send({
        content: 'No title provided',
      });
      expect(missingRes.status).toBe(400);
    } finally {
      db.close();
    }
  });

  it('PUT /notes/:id returns 404 for nonexistent IDs', async () => {
    const { app, db } = await setupTestApp();
    try {
      const res = await request(app)
        .put('/notes/nonexistent-id-12345')
        .send({ title: 'Does not exist' });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    } finally {
      db.close();
    }
  });

  it('DELETE /notes/:id returns 404 for nonexistent IDs', async () => {
    const { app, db } = await setupTestApp();
    try {
      const res = await request(app).delete('/notes/nonexistent-id-12345');
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    } finally {
      db.close();
    }
  });

  it('rejects invalid field types, colours, tags, and empty PUT payloads', async () => {
    const { app, db } = await setupTestApp();
    try {
      const badColour = await request(app).post('/notes').send({
        title: 'Bad colour',
        colour: 'javascript:alert(1)',
      });
      expect(badColour.status).toBe(400);

      const badPinned = await request(app).post('/notes').send({
        title: 'Bad pinned',
        pinned: 'true',
      });
      expect(badPinned.status).toBe(400);

      const badTags = await request(app).post('/notes').send({
        title: 'Bad tags',
        tags: ['ok', 42],
      });
      expect(badTags.status).toBe(400);

      const badContent = await request(app).post('/notes').send({
        title: 'Bad content',
        content: { nested: true },
      });
      expect(badContent.status).toBe(400);

      const emptyTag = await request(app).post('/notes').send({
        title: 'Empty tag',
        tags: ['   '],
      });
      expect(emptyTag.status).toBe(400);

      const emptyPut = await request(app).put('/notes/some-id').send({});
      expect(emptyPut.status).toBe(400);
    } finally {
      db.close();
    }
  });

  it('handles malformed JSON and unknown routes cleanly without crashing', async () => {
    const { app, db } = await setupTestApp();
    try {
      const malformed = await request(app)
        .post('/notes')
        .set('Content-Type', 'application/json')
        .send('{ invalid json');

      expect(malformed.status).toBe(400);
      expect(malformed.body.code).toBe('MALFORMED_JSON');

      const unknown = await request(app).get('/does-not-exist');
      expect(unknown.status).toBe(404);
      expect(unknown.body.code).toBe('ROUTE_NOT_FOUND');
    } finally {
      db.close();
    }
  });

  it('persists notes in SQLite across database close and reopen (restart)', async () => {
    const dbPath = createTempDbPath();
    tempDirs.push(path.dirname(dbPath));

    const db1 = await NotesDatabase.open(dbPath);
    const app1 = createApp({ db: db1 });
    const created = await request(app1).post('/notes').send({
      title: 'Persistent Note',
      content: 'Must survive server restart',
      tags: ['sqlite', 'persistence'],
      colour: '#e0f2fe',
      pinned: true,
    });
    expect(created.status).toBe(201);
    const savedId = created.body.id as string;
    db1.close();

    // Confirm real SQLite file was written to disk
    expect(fs.existsSync(dbPath)).toBe(true);
    expect(fs.statSync(dbPath).size).toBeGreaterThan(0);

    // Reopen fresh NotesDatabase instance pointing at the same SQLite file
    const db2 = await NotesDatabase.open(dbPath);
    try {
      const app2 = createApp({ db: db2 });
      const res = await request(app2).get('/notes');
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].id).toBe(savedId);
      expect(res.body[0].title).toBe('Persistent Note');
      expect(res.body[0].pinned).toBe(true);
      expect(res.body[0].tags).toEqual(['sqlite', 'persistence']);
    } finally {
      db2.close();
    }
  });
});
