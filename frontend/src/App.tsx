import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  Pin,
  RefreshCw,
  X,
} from 'lucide-react';
import { DeleteModal } from './components/DeleteModal';
import { EmptyState } from './components/EmptyState';
import { Header } from './components/Header';
import { NoteCard } from './components/NoteCard';
import { NoteModal } from './components/NoteModal';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import {
  createNote,
  deleteNote,
  fetchNotes,
  isApiConfigured,
  updateNote,
} from './services/api';
import { createNoteNestSocket } from './services/socket';
import type {
  NavScope,
  Note,
  NoteDeletedPayload,
  NotePayload,
  PresencePayload,
  SyncStatus,
  ToastKind,
  ToastMessage,
  ViewMode,
} from './types';
import { exportNotesToMarkdown, exportNotesToPdf } from './utils/export';
import {
  collectTagCounts,
  filterNotes,
  mergeNoteUpsert,
  reconcileServerNotes,
  removeNoteById,
} from './utils/notes';

export function App() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [scope, setScope] = useState<NavScope>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [deletingNote, setDeletingNote] = useState<Note | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('connecting');
  const [connectedClients, setConnectedClients] = useState(1);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const deletedIdsRef = useRef<Set<string>>(new Set());
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const hasLoadedOnceRef = useRef(false);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (kind: ToastKind, title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { id, kind, title, description }]);

      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
      toastTimersRef.current.set(id, timer);
    },
    [dismissToast],
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const loadNotes = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setIsLoading(true);
    }
    try {
      const serverNotes = await fetchNotes();
      setNotes((prev) => {
        if (!hasLoadedOnceRef.current) {
          return reconcileServerNotes([], serverNotes);
        }
        return reconcileServerNotes(prev, serverNotes);
      });
      hasLoadedOnceRef.current = true;
      setApiError(null);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not load notes from the server.';
      setApiError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  // Real-time Socket.IO connection with deduplication and reconnect reconciliation
  useEffect(() => {
    if (!isApiConfigured()) {
      setSyncStatus('offline');
      return;
    }

    const socket = createNoteNestSocket();

    const handleConnect = () => {
      setSyncStatus('connected');
      socket.emit('presence:request');
      // Refresh on reconnect so missed events while offline are reconciled with SQLite.
      if (hasLoadedOnceRef.current) {
        void loadNotes({ silent: true });
      }
    };

    const handleDisconnect = () => {
      setSyncStatus('offline');
    };

    const handleReconnectAttempt = () => {
      setSyncStatus('reconnecting');
    };

    const handleConnectError = () => {
      setSyncStatus('offline');
    };

    const handleNoteCreated = (note: Note) => {
      deletedIdsRef.current.delete(note.id);
      setNotes((prev) => mergeNoteUpsert(prev, note, deletedIdsRef.current));
    };

    const handleNoteUpdated = (note: Note) => {
      setNotes((prev) => mergeNoteUpsert(prev, note, deletedIdsRef.current));
    };

    const handleNoteDeleted = (payload: NoteDeletedPayload) => {
      deletedIdsRef.current.add(payload.id);
      setNotes((prev) => removeNoteById(prev, payload.id));
      setDeletingNote((prev) => (prev?.id === payload.id ? null : prev));
    };

    const handlePresence = (payload: PresencePayload) => {
      if (typeof payload?.count === 'number' && payload.count >= 1) {
        setConnectedClients(payload.count);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.io.on('reconnect_attempt', handleReconnectAttempt);
    socket.on('connect_error', handleConnectError);
    socket.on('note:created', handleNoteCreated);
    socket.on('note:updated', handleNoteUpdated);
    socket.on('note:deleted', handleNoteDeleted);
    socket.on('presence:count', handlePresence);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.io.off('reconnect_attempt', handleReconnectAttempt);
      socket.off('connect_error', handleConnectError);
      socket.off('note:created', handleNoteCreated);
      socket.off('note:updated', handleNoteUpdated);
      socket.off('note:deleted', handleNoteDeleted);
      socket.off('presence:count', handlePresence);
      socket.disconnect();
    };
  }, [loadNotes]);

  const tagCounts = useMemo(() => collectTagCounts(notes), [notes]);
  const pinnedTotal = useMemo(
    () => notes.filter((note) => note.pinned).length,
    [notes],
  );

  // Clear active tag automatically if all notes with that tag were deleted
  useEffect(() => {
    if (activeTag && !tagCounts.some((item) => item.tag === activeTag)) {
      setActiveTag(null);
    }
  }, [activeTag, tagCounts]);

  const visibleNotes = useMemo(
    () =>
      filterNotes(notes, {
        query: searchQuery,
        activeTag,
        scope,
      }),
    [notes, searchQuery, activeTag, scope],
  );

  const pinnedVisibleNotes = useMemo(
    () => visibleNotes.filter((note) => note.pinned),
    [visibleNotes],
  );

  const unpinnedVisibleNotes = useMemo(
    () => visibleNotes.filter((note) => !note.pinned),
    [visibleNotes],
  );

  const hasActiveFilter = Boolean(searchQuery.trim() || activeTag);

  const handleOpenNewNote = () => {
    setEditingNote(null);
    setIsNoteModalOpen(true);
  };

  const handleOpenEditNote = (note: Note) => {
    setEditingNote(note);
    setIsNoteModalOpen(true);
  };

  const handleSaveNote = async (payload: NotePayload, existingId?: string) => {
    if (existingId) {
      const updated = await updateNote(existingId, payload);
      setNotes((prev) => mergeNoteUpsert(prev, updated, deletedIdsRef.current));
      setApiError(null);
      pushToast('success', 'Note updated', `"${updated.title}" saved and synced.`);
    } else {
      const created = await createNote(payload);
      deletedIdsRef.current.delete(created.id);
      setNotes((prev) => mergeNoteUpsert(prev, created, deletedIdsRef.current));
      setApiError(null);
      pushToast('success', 'Note created', `"${created.title}" added to your workspace.`);
    }
  };

  const handleTogglePin = async (note: Note) => {
    try {
      const updated = await updateNote(note.id, { pinned: !note.pinned });
      setNotes((prev) => mergeNoteUpsert(prev, updated, deletedIdsRef.current));
      pushToast(
        'info',
        updated.pinned ? 'Note pinned' : 'Note unpinned',
        `"${updated.title}" ${updated.pinned ? 'moved to Pinned.' : 'returned to All Notes.'}`,
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to update pin state.';
      setApiError(message);
      pushToast('error', 'Pin update failed', message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingNote) {
      return;
    }

    const target = deletingNote;
    setIsDeleting(true);
    try {
      await deleteNote(target.id);
      deletedIdsRef.current.add(target.id);
      setNotes((prev) => removeNoteById(prev, target.id));
      setDeletingNote(null);
      setApiError(null);
      pushToast('success', 'Note deleted', `"${target.title}" was removed.`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to delete note.';
      pushToast('error', 'Delete failed', message);
      setApiError(message);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleTagClick = (tag: string) => {
    const normalized = tag.trim().toLowerCase();
    setActiveTag((prev) => (prev === normalized ? null : normalized));
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setActiveTag(null);
  };

  const handleExportPdf = () => {
    const result = exportNotesToPdf(notes);
    if (!result.ok) {
      pushToast(
        result.reason === 'empty' ? 'warning' : 'error',
        result.reason === 'empty' ? 'No notes to export' : 'PDF export failed',
        result.message,
      );
      return;
    }
    pushToast('success', 'PDF exported', `Downloaded ${result.filename}.`);
  };

  const handleExportMarkdown = () => {
    const result = exportNotesToMarkdown(notes);
    if (!result.ok) {
      pushToast(
        result.reason === 'empty' ? 'warning' : 'error',
        result.reason === 'empty' ? 'No notes to export' : 'Markdown export failed',
        result.message,
      );
      return;
    }
    pushToast('success', 'Markdown exported', `Downloaded ${result.filename}.`);
  };

  const sectionTitle =
    scope === 'pinned'
      ? 'Pinned Notes'
      : activeTag
        ? `Tagged #${activeTag}`
        : 'All Notes';

  return (
    <div className="app-shell">
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        syncStatus={syncStatus}
        connectedClients={connectedClients}
        onNewNote={handleOpenNewNote}
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
      />

      <div className="app-body">
        <Sidebar
          scope={scope}
          onScopeChange={setScope}
          totalCount={notes.length}
          pinnedCount={pinnedTotal}
          tagCounts={tagCounts}
          activeTag={activeTag}
          onTagSelect={setActiveTag}
          onExportPdf={handleExportPdf}
          onExportMarkdown={handleExportMarkdown}
          isOpenMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        <main className="main-content">
          {apiError && (
            <div className="error-banner" role="alert">
              <div className="error-banner-text">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>{apiError}</span>
              </div>
              <button
                type="button"
                className="btn btn-retry"
                onClick={() => void loadNotes()}
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          )}

          <div className="content-header">
            <div>
              <h2 className="content-title">{sectionTitle}</h2>
              <p className="content-meta">
                {visibleNotes.length} {visibleNotes.length === 1 ? 'note' : 'notes'}
                {hasActiveFilter ? ' matching current filters' : ' stored in SQLite'}
              </p>
            </div>

            {hasActiveFilter && (
              <div className="active-filter-bar">
                {activeTag && (
                  <span className="filter-pill">
                    Tag: #{activeTag}
                    <button
                      type="button"
                      onClick={() => setActiveTag(null)}
                      aria-label="Clear tag filter"
                    >
                      <X size={13} />
                    </button>
                  </span>
                )}
                {searchQuery.trim() && (
                  <span className="filter-pill">
                    Search: &ldquo;{searchQuery.trim()}&rdquo;
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search query"
                    >
                      <X size={13} />
                    </button>
                  </span>
                )}
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={handleClearFilters}
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          {isLoading ? (
            <div className="loading-state" role="status" aria-live="polite">
              <Loader2 size={28} className="spin" aria-hidden="true" />
              <p>Loading your notes…</p>
            </div>
          ) : notes.length === 0 ? (
            <EmptyState
              variant="empty"
              onCreateNote={handleOpenNewNote}
              onClearFilters={handleClearFilters}
              onShowAll={() => setScope('all')}
            />
          ) : scope === 'pinned' && pinnedVisibleNotes.length === 0 && !hasActiveFilter ? (
            <EmptyState
              variant="pinned"
              onCreateNote={handleOpenNewNote}
              onClearFilters={handleClearFilters}
              onShowAll={() => setScope('all')}
            />
          ) : visibleNotes.length === 0 ? (
            <EmptyState
              variant="filtered"
              onCreateNote={handleOpenNewNote}
              onClearFilters={handleClearFilters}
              onShowAll={() => setScope('all')}
            />
          ) : scope === 'all' && pinnedVisibleNotes.length > 0 ? (
            <div className="notes-sections">
              <section aria-labelledby="pinned-section-heading">
                <div className="section-label-row">
                  <h3 id="pinned-section-heading" className="section-label">
                    <Pin size={14} aria-hidden="true" />
                    Pinned
                  </h3>
                  <span className="section-label-count">
                    {pinnedVisibleNotes.length}
                  </span>
                </div>
                <div className={`notes-grid ${viewMode === 'list' ? 'notes-list' : ''}`}>
                  {pinnedVisibleNotes.map((note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      viewMode={viewMode}
                      activeTag={activeTag}
                      onTagClick={handleTagClick}
                      onTogglePin={(item) => void handleTogglePin(item)}
                      onEdit={handleOpenEditNote}
                      onDelete={setDeletingNote}
                    />
                  ))}
                </div>
              </section>

              {unpinnedVisibleNotes.length > 0 && (
                <section aria-labelledby="others-section-heading">
                  <div className="section-label-row">
                    <h3 id="others-section-heading" className="section-label">
                      Others
                    </h3>
                    <span className="section-label-count">
                      {unpinnedVisibleNotes.length}
                    </span>
                  </div>
                  <div className={`notes-grid ${viewMode === 'list' ? 'notes-list' : ''}`}>
                    {unpinnedVisibleNotes.map((note) => (
                      <NoteCard
                        key={note.id}
                        note={note}
                        viewMode={viewMode}
                        activeTag={activeTag}
                        onTagClick={handleTagClick}
                        onTogglePin={(item) => void handleTogglePin(item)}
                        onEdit={handleOpenEditNote}
                        onDelete={setDeletingNote}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : (
            <div className={`notes-grid ${viewMode === 'list' ? 'notes-list' : ''}`}>
              {visibleNotes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  viewMode={viewMode}
                  activeTag={activeTag}
                  onTagClick={handleTagClick}
                  onTogglePin={(item) => void handleTogglePin(item)}
                  onEdit={handleOpenEditNote}
                  onDelete={setDeletingNote}
                />
              ))}
            </div>
          )}
        </main>
      </div>

      <NoteModal
        isOpen={isNoteModalOpen}
        editingNote={editingNote}
        onClose={() => {
          setIsNoteModalOpen(false);
          setEditingNote(null);
        }}
        onSave={handleSaveNote}
      />

      <DeleteModal
        note={deletingNote}
        isDeleting={isDeleting}
        onCancel={() => {
          if (!isDeleting) {
            setDeletingNote(null);
          }
        }}
        onConfirm={() => void handleConfirmDelete()}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
