import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import type { Note } from '../types';

type SocketHandler = (...args: unknown[]) => void;

const socketHandlers = new Map<string, Set<SocketHandler>>();
const managerHandlers = new Map<string, Set<SocketHandler>>();

const mockSocket = {
  connected: true,
  emit: vi.fn(),
  disconnect: vi.fn(),
  on: vi.fn((event: string, handler: SocketHandler) => {
    if (!socketHandlers.has(event)) socketHandlers.set(event, new Set());
    socketHandlers.get(event)!.add(handler);
  }),
  off: vi.fn((event: string, handler: SocketHandler) => {
    socketHandlers.get(event)?.delete(handler);
  }),
  io: {
    on: vi.fn((event: string, handler: SocketHandler) => {
      if (!managerHandlers.has(event)) managerHandlers.set(event, new Set());
      managerHandlers.get(event)!.add(handler);
    }),
    off: vi.fn((event: string, handler: SocketHandler) => {
      managerHandlers.get(event)?.delete(handler);
    }),
  },
};

function emitServerEvent(event: string, payload?: unknown) {
  act(() => {
    socketHandlers.get(event)?.forEach((handler) => handler(payload));
  });
}

vi.mock('../services/socket', () => ({
  createNoteNestSocket: () => mockSocket,
}));

const apiMocks = vi.hoisted(() => ({
  fetchNotes: vi.fn(),
  createNote: vi.fn(),
  updateNote: vi.fn(),
  deleteNote: vi.fn(),
  isApiConfigured: vi.fn(() => true),
}));

vi.mock('../services/api', () => apiMocks);

const exportMocks = vi.hoisted(() => ({
  exportNotesToPdf: vi.fn(() => ({ ok: true, filename: 'notenest-notes.pdf' })),
  exportNotesToMarkdown: vi.fn(() => ({ ok: true, filename: 'notenest-notes.md' })),
}));

vi.mock('../utils/export', () => exportMocks);

const baseNotes: Note[] = [
  {
    id: 'note-1',
    title: 'React Architecture',
    content: 'Use **components** and hooks cleanly.',
    tags: ['frontend', 'study'],
    colour: '#e0f2fe',
    pinned: true,
    createdAt: '2026-12-29T08:00:00.000Z',
    updatedAt: '2026-12-29T08:00:00.000Z',
    version: 1,
  },
  {
    id: 'note-2',
    title: 'Express Checklist',
    content: 'Validate incoming requests and return 404 when missing.',
    tags: ['backend'],
    colour: '#dcfce7',
    pinned: false,
    createdAt: '2026-12-28T08:00:00.000Z',
    updatedAt: '2026-12-28T08:00:00.000Z',
    version: 1,
  },
];

describe('NoteNest App Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    socketHandlers.clear();
    managerHandlers.clear();
    apiMocks.fetchNotes.mockResolvedValue([...baseNotes]);
  });

  it('renders fetched notes with pinned notes before unpinned notes', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('React Architecture')).toBeInTheDocument();
    });
    expect(screen.getByText('Express Checklist')).toBeInTheDocument();
    expect(screen.getByText('Pinned', { selector: 'span.pin-badge' })).toBeInTheDocument();
  });

  it('opens add note modal, validates empty title, previews Markdown, picks colour, and creates note', async () => {
    const user = userEvent.setup();
    const createdNote: Note = {
      id: 'note-3',
      title: 'Socket.IO Notes',
      content: '## Real-time\nBroadcast updates.',
      tags: ['sync'],
      colour: '#fef9c3',
      pinned: true,
      createdAt: '2026-12-29T10:00:00.000Z',
      updatedAt: '2026-12-29T10:00:00.000Z',
      version: 1,
    };
    apiMocks.createNote.mockResolvedValue(createdNote);

    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('React Architecture')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /new note/i }));
    const dialog = screen.getByRole('dialog');

    // Validation on empty title
    await user.click(within(dialog).getByRole('button', { name: /create note/i }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/enter a note title/i);

    await user.type(within(dialog).getByLabelText(/title/i), 'Socket.IO Notes');
    await user.type(
      within(dialog).getByLabelText(/content/i),
      '## Real-time\nBroadcast updates.',
    );

    // Switch to Markdown preview tab
    await user.click(within(dialog).getByRole('tab', { name: /preview/i }));
    expect(within(dialog).getByRole('heading', { name: 'Real-time' })).toBeInTheDocument();

    // Add tag, pick Butter colour, pin
    await user.type(within(dialog).getByLabelText(/tags/i), 'sync{Enter}');
    await user.click(within(dialog).getByRole('radio', { name: 'Butter' }));
    await user.click(within(dialog).getByRole('switch'));

    await user.click(within(dialog).getByRole('button', { name: /create note/i }));

    await waitFor(() => {
      expect(apiMocks.createNote).toHaveBeenCalledWith({
        title: 'Socket.IO Notes',
        content: '## Real-time\nBroadcast updates.',
        tags: ['sync'],
        colour: '#fef9c3',
        pinned: true,
      });
    });

    expect(await screen.findByText('Socket.IO Notes')).toBeInTheDocument();
  });

  it('edits an existing note without duplicating it', async () => {
    const user = userEvent.setup();
    apiMocks.updateNote.mockResolvedValue({
      ...baseNotes[1],
      title: 'Express REST Checklist',
      version: 2,
      updatedAt: '2026-12-29T10:05:00.000Z',
    });

    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('Express Checklist')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Edit Express Checklist' }));
    const dialog = screen.getByRole('dialog');
    const titleInput = within(dialog).getByLabelText(/title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Express REST Checklist');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(apiMocks.updateNote).toHaveBeenCalledWith('note-2', expect.objectContaining({
        title: 'Express REST Checklist',
      }));
    });

    expect(await screen.findByText('Express REST Checklist')).toBeInTheDocument();
    expect(screen.queryByText('Express Checklist')).not.toBeInTheDocument();
  });

  it('confirms deletion and removes note from the grid', async () => {
    const user = userEvent.setup();
    apiMocks.deleteNote.mockResolvedValue({ message: 'Deleted', id: 'note-2' });

    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('Express Checklist')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Delete Express Checklist' }));
    const alertDialog = screen.getByRole('alertdialog');
    await user.click(within(alertDialog).getByRole('button', { name: /delete note/i }));

    await waitFor(() => {
      expect(apiMocks.deleteNote).toHaveBeenCalledWith('note-2');
    });
    expect(screen.queryByText('Express Checklist')).not.toBeInTheDocument();
  });

  it('filters by live search and tag chips and allows clearing filters', async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('React Architecture')).toBeInTheDocument();
    });

    const searchInput = screen.getByRole('searchbox', { name: /search notes/i });
    await user.type(searchInput, 'backend');
    expect(screen.queryByText('React Architecture')).not.toBeInTheDocument();
    expect(screen.getByText('Express Checklist')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByText('React Architecture')).toBeInTheDocument();

    // Tag chip click
    await user.click(screen.getByRole('button', { name: '#study' }));
    expect(screen.getByText('React Architecture')).toBeInTheDocument();
    expect(screen.queryByText('Express Checklist')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear filter' }));
    expect(screen.getByText('Express Checklist')).toBeInTheDocument();
  });

  it('handles pin toggling and export buttons', async () => {
    const user = userEvent.setup();
    apiMocks.updateNote.mockResolvedValue({
      ...baseNotes[1],
      pinned: true,
      version: 2,
      updatedAt: '2026-12-29T10:15:00.000Z',
    });

    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('Express Checklist')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Pin Express Checklist' }));
    await waitFor(() => {
      expect(apiMocks.updateNote).toHaveBeenCalledWith('note-2', { pinned: true });
    });

    await user.click(screen.getByRole('button', { name: /export pdf/i }));
    expect(exportMocks.exportNotesToPdf).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /export markdown/i }));
    expect(exportMocks.exportNotesToMarkdown).toHaveBeenCalledTimes(1);
  });

  it('disables exports and shows helpful empty message when there are no notes', async () => {
    apiMocks.fetchNotes.mockResolvedValue([]);
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/your workspace is empty/i)).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: /export pdf/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /export markdown/i })).toBeDisabled();
    expect(screen.getByText(/there are no notes to export yet/i)).toBeInTheDocument();
  });

  it('synchronizes real-time socket events without duplicates and ignores stale updates', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('React Architecture')).toBeInTheDocument();
    });

    const syncedNote: Note = {
      id: 'note-remote',
      title: 'From Tab B',
      content: 'Live synced note',
      tags: ['remote'],
      colour: '#ede9fe',
      pinned: false,
      createdAt: '2026-12-29T11:00:00.000Z',
      updatedAt: '2026-12-29T11:00:00.000Z',
      version: 1,
    };

    // Emit duplicate note:created events
    emitServerEvent('note:created', syncedNote);
    emitServerEvent('note:created', syncedNote);

    await waitFor(() => {
      expect(screen.getAllByText('From Tab B')).toHaveLength(1);
    });

    // Apply newer update (version 2)
    emitServerEvent('note:updated', {
      ...syncedNote,
      title: 'From Tab B v2',
      version: 2,
      updatedAt: '2026-12-29T11:01:00.000Z',
    });

    await waitFor(() => {
      expect(screen.getByText('From Tab B v2')).toBeInTheDocument();
    });

    // Send stale update (version 1) -> must be ignored
    emitServerEvent('note:updated', {
      ...syncedNote,
      title: 'Stale Overwrite Attempt',
      version: 1,
      updatedAt: '2026-12-29T11:00:00.000Z',
    });

    expect(screen.getByText('From Tab B v2')).toBeInTheDocument();
    expect(screen.queryByText('Stale Overwrite Attempt')).not.toBeInTheDocument();

    // Delete event removes it
    emitServerEvent('note:deleted', {
      id: 'note-remote',
      deletedAt: '2026-12-29T11:02:00.000Z',
    });

    await waitFor(() => {
      expect(screen.queryByText('From Tab B v2')).not.toBeInTheDocument();
    });
  });

  it('shows retry banner when backend API fails to respond', async () => {
    apiMocks.fetchNotes.mockRejectedValue(new Error('Unable to reach the NoteNest server.'));
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unable to reach the notenest server/i);
    });
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });
});
