import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { STORAGE_KEY } from '../constants';
import { __resetStorageCacheForTests, createNote } from '../services/notesService';

const exportMocks = vi.hoisted(() => ({
  exportNotesToPdf: vi.fn(() => ({ ok: true, filename: 'notenest-notes.pdf' })),
  exportNotesToMarkdown: vi.fn(() => ({ ok: true, filename: 'notenest-notes.md' })),
}));

vi.mock('../utils/export', () => exportMocks);

describe('NoteNest Frontend-Only App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    __resetStorageCacheForTests();
  });

  it('loads cleanly with Local Storage Active, no fetch requests, and disabled empty exports', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    render(<App />);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(screen.getByText('Local Storage Active')).toBeInTheDocument();
    expect(screen.queryByText(/offline/i)).not.toBeInTheDocument();
    expect(screen.getByText(/your workspace is empty/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /export pdf/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /export markdown/i })).toBeDisabled();

    fetchSpy.mockRestore();
  });

  it('creates a note with validation, Markdown preview, colour, tags, pinning, and survives refresh', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await user.click(screen.getByRole('button', { name: /new note/i }));
    const dialog = screen.getByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: /create note/i }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/enter a note title/i);

    await user.type(within(dialog).getByLabelText(/title/i), 'Frontend Only Note');
    await user.type(
      within(dialog).getByLabelText(/content/i),
      '## Local First\nSaved in **browser**.',
    );

    await user.click(within(dialog).getByRole('tab', { name: /preview/i }));
    expect(within(dialog).getByRole('heading', { name: 'Local First' })).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/tags/i), 'study{Enter}');
    await user.click(within(dialog).getByRole('radio', { name: 'Butter' }));
    await user.click(within(dialog).getByRole('switch'));

    await user.click(within(dialog).getByRole('button', { name: /create note/i }));

    expect(await screen.findByText('Frontend Only Note')).toBeInTheDocument();
    expect(screen.getByText('Pinned', { selector: 'span.pin-badge' })).toBeInTheDocument();

    // Simulate page refresh
    unmount();
    __resetStorageCacheForTests();
    render(<App />);

    expect(screen.getByText('Frontend Only Note')).toBeInTheDocument();
    expect(screen.getByText('Local Storage Active')).toBeInTheDocument();
  });

  it('edits, pins/unpins, searches, filters by tag, toggles view, exports, and deletes notes', async () => {
    const user = userEvent.setup();

    createNote({
      title: 'React Architecture',
      content: 'Use components and hooks.',
      tags: ['frontend', 'study'],
      colour: '#e0f2fe',
      pinned: true,
    });
    createNote({
      title: 'Revision Guide',
      content: 'Review Markdown XSS security.',
      tags: ['security'],
      colour: '#dcfce7',
      pinned: false,
    });

    render(<App />);

    // Edit without duplicating
    await user.click(screen.getByRole('button', { name: 'Edit Revision Guide' }));
    const dialog = screen.getByRole('dialog');
    const titleInput = within(dialog).getByLabelText(/title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Security Revision Guide');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    expect(screen.getByText('Security Revision Guide')).toBeInTheDocument();
    expect(screen.queryByText('Revision Guide')).not.toBeInTheDocument();

    // Search title/content/tag
    const search = screen.getByRole('searchbox', { name: /search notes/i });
    await user.type(search, 'xss');
    expect(screen.getByText('Security Revision Guide')).toBeInTheDocument();
    expect(screen.queryByText('React Architecture')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search' }));

    // Tag filter & clear
    await user.click(screen.getByRole('button', { name: '#study' }));
    expect(screen.getByText('React Architecture')).toBeInTheDocument();
    expect(screen.queryByText('Security Revision Guide')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filter' }));

    // View toggle & pin toggle
    await user.click(screen.getByRole('button', { name: 'List view' }));
    expect(screen.getByRole('button', { name: 'List view' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Grid view' }));

    await user.click(screen.getByRole('button', { name: 'Pin Security Revision Guide' }));
    expect(screen.getAllByText('Pinned', { selector: 'span.pin-badge' })).toHaveLength(2);

    // Exports
    await user.click(screen.getByRole('button', { name: /export pdf/i }));
    expect(exportMocks.exportNotesToPdf).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: /export markdown/i }));
    expect(exportMocks.exportNotesToMarkdown).toHaveBeenCalledTimes(1);

    // Delete with confirmation
    await user.click(screen.getByRole('button', { name: 'Delete Security Revision Guide' }));
    const confirmDialog = screen.getByRole('alertdialog');
    await user.click(within(confirmDialog).getByRole('button', { name: /delete note/i }));
    expect(screen.queryByText('Security Revision Guide')).not.toBeInTheDocument();
  });

  it('synchronizes updates from another browser tab via storage events without duplicates', () => {
    render(<App />);

    const remoteNote = {
      id: 'tab-b-1',
      title: 'Created in Tab B',
      content: 'Synced cross-tab',
      tags: ['sync'],
      colour: '#ede9fe',
      pinned: false,
      createdAt: '2026-12-30T02:00:00.000Z',
      updatedAt: '2026-12-30T02:00:00.000Z',
      version: 1,
    };

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: STORAGE_KEY,
          newValue: JSON.stringify([remoteNote]),
        }),
      );
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: STORAGE_KEY,
          newValue: JSON.stringify([remoteNote]),
        }),
      );
    });

    expect(screen.getAllByText('Created in Tab B')).toHaveLength(1);
  });

  it('displays a graceful warning banner when stored JSON is corrupted', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupted');
    render(<App />);

    expect(screen.getByRole('alert')).toHaveTextContent(/corrupted/i);
    expect(screen.queryByText(/unexpected token/i)).not.toBeInTheDocument();
  });
});
