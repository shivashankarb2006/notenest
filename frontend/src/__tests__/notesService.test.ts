import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '../constants';
import {
  __resetStorageCacheForTests,
  createNote,
  deleteNote,
  exportNotes,
  getCategories,
  getNotes,
  loadNotesSafe,
  parseStoredNotes,
  saveNotes,
  updateNote,
} from '../services/notesService';

describe('notesService (localStorage persistence)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    __resetStorageCacheForTests();
    vi.restoreAllMocks();
  });

  it('starts empty when no notes exist in localStorage', () => {
    const result = loadNotesSafe();
    expect(result.storageAvailable).toBe(true);
    expect(result.notes).toEqual([]);
    expect(result.warning).toBeUndefined();
  });

  it('creates, persists across simulated refresh, updates, and deletes notes', () => {
    const created = createNote({
      title: '  Lab 08 Study  ',
      content: 'Use **localStorage** cleanly.',
      tags: ['Study', 'study', ' Lab '],
      colour: '#FEF9C3',
      pinned: true,
    });

    expect(created.id.length).toBeGreaterThan(8);
    expect(created.title).toBe('Lab 08 Study');
    expect(created.tags).toEqual(['study', 'lab']);
    expect(created.colour).toBe('#fef9c3');
    expect(created.pinned).toBe(true);
    expect(created.version).toBe(1);

    // Confirm real localStorage entry under notenest-notes-v1
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(raw).toContain('Lab 08 Study');

    // Simulate full browser refresh by clearing in-memory cache
    __resetStorageCacheForTests();
    const afterRefresh = getNotes();
    expect(afterRefresh).toHaveLength(1);
    expect(afterRefresh[0].id).toBe(created.id);

    // Update note -> preserves id & createdAt, bumps version
    const updated = updateNote(created.id, {
      title: 'Lab 08 Study (Updated)',
      pinned: false,
      colour: '#dcfce7',
    });
    expect(updated.id).toBe(created.id);
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.title).toBe('Lab 08 Study (Updated)');
    expect(updated.pinned).toBe(false);
    expect(updated.colour).toBe('#dcfce7');
    expect(updated.version).toBe(2);

    // Categories sorted by count
    createNote({
      title: 'Second Note',
      content: 'More notes',
      tags: ['study', 'personal'],
      colour: '#ffffff',
      pinned: false,
    });
    expect(getCategories()).toEqual([
      { tag: 'study', count: 2 },
      { tag: 'lab', count: 1 },
      { tag: 'personal', count: 1 },
    ]);

    // Delete first note
    expect(deleteNote(created.id)).toEqual({ id: created.id, deleted: true });
    expect(deleteNote('missing-id')).toEqual({ id: 'missing-id', deleted: false });
    expect(getNotes()).toHaveLength(1);
  });

  it('rejects empty titles and missing note updates cleanly', () => {
    expect(() =>
      createNote({
        title: '   ',
        content: 'Body',
        tags: [],
        colour: '#ffffff',
        pinned: false,
      }),
    ).toThrow(/title/i);

    expect(() => updateNote('nonexistent-id', { title: 'Hi' })).toThrow(/no longer exists/i);
  });

  it('handles corrupted localStorage JSON without crashing or overwriting raw entry', () => {
    const corrupted = '{not-valid-json';
    window.localStorage.setItem(STORAGE_KEY, corrupted);

    const loaded = loadNotesSafe();
    expect(loaded.notes).toEqual([]);
    expect(loaded.warning).toMatch(/corrupted/i);
    // Original raw value preserved for manual recovery
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(corrupted);
  });

  it('skips malformed items inside stored arrays while preserving valid notes', () => {
    const mixed = JSON.stringify([
      { id: 'bad-1', title: '   ' },
      'not-an-object',
      {
        id: 'good-1',
        title: 'Valid Recovered',
        content: 'Safe',
        tags: ['ok', 123],
        color: '#e0f2fe',
        pinned: true,
        createdAt: '2026-12-29T10:00:00.000Z',
      },
    ]);

    const parsed = parseStoredNotes(mixed);
    expect(parsed.valid).toBe(true);
    expect(parsed.skippedCount).toBe(2);
    expect(parsed.notes).toHaveLength(1);
    expect(parsed.notes[0].title).toBe('Valid Recovered');
    expect(parsed.notes[0].tags).toEqual(['ok']);
    expect(parsed.notes[0].colour).toBe('#e0f2fe');
  });

  it('migrates legacy storage key safely only when primary key is absent', () => {
    window.localStorage.setItem(
      'notenest-notes',
      JSON.stringify([
        {
          id: 'legacy-1',
          title: 'Migrated Note',
          content: 'From old format',
          tags: ['legacy'],
          colour: '#ede9fe',
          pinned: false,
          createdAt: '2026-12-20T00:00:00.000Z',
        },
      ]),
    );

    const loaded = loadNotesSafe();
    expect(loaded.migratedFrom).toBe('notenest-notes');
    expect(loaded.notes).toHaveLength(1);
    expect(loaded.notes[0].title).toBe('Migrated Note');
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('Migrated Note');
  });

  it('avoids unnecessary localStorage writes when content is unchanged', () => {
    const note = createNote({
      title: 'Stable Note',
      content: 'Unchanged',
      tags: [],
      colour: '#ffffff',
      pinned: false,
    });
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    saveNotes([note]);
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it('guards empty exports cleanly via exportNotes()', () => {
    expect(exportNotes('pdf', [])).toMatchObject({ ok: false, reason: 'empty' });
    expect(exportNotes('markdown', [])).toMatchObject({ ok: false, reason: 'empty' });
  });
});
