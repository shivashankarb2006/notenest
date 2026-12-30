import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Pin, X } from 'lucide-react';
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
  exportNotes,
  getCategories,
  loadNotesSafe,
  updateNote,
} from './services/notesService';
import { createTabSyncClient, type TabSyncClient } from './services/tabSync';
import type {
  CrossTabEvent,
  NavScope,
  Note,
  NotePayload,
  StorageStatus,
  ToastKind,
  ToastMessage,
  ViewMode,
} from './types';
import {
  filterNotes,
  mergeNoteUpsert,
  reconcileServerNotes,
  removeNoteById,
} from './utils/notes';

export function App() {
  const initialLoadRef = useRef<ReturnType<typeof loadNotesSafe> | null>(null);
  if (initialLoadRef.current === null) {
    initialLoadRef.current = loadNotesSafe();
  }

  const [notes, setNotes] = useState<Note[]>(initialLoadRef.current.notes);
  const [storageStatus, setStorageStatus] = useState<StorageStatus>(
    initialLoadRef.current.storageAvailable ? 'active' : 'unavailable',
  );
  const [storageWarning, setStorageWarning] = useState<string | null>(
    initialLoadRef.current.warning ?? null,
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [scope, setScope] = useState<NavScope>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [deletingNote, setDeletingNote] = useState<Note | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const deletedIdsRef = useRef<Set<string>>(new Set());
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const tabSyncRef = useRef<TabSyncClient | null>(null);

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

  // Notify once if notes were safely migrated from a legacy localStorage key
  useEffect(() => {
    if (initialLoadRef.current?.migratedFrom) {
      pushToast(
        'info',
        'Notes migrated',
        `Imported existing notes from "${initialLoadRef.current.migratedFrom}".`,
      );
    }
  }, [pushToast]);

  // Cross-tab browser synchronization via BroadcastChannel + storage event fallback
  useEffect(() => {
    const syncClient = createTabSyncClient();
    tabSyncRef.current = syncClient;

    const unsubscribe = syncClient.subscribe((event: CrossTabEvent) => {
      switch (event.type) {
        case 'note:created':
          deletedIdsRef.current.delete(event.note.id);
          setNotes((prev) => mergeNoteUpsert(prev, event.note, deletedIdsRef.current));
          break;
        case 'note:updated':
          setNotes((prev) => mergeNoteUpsert(prev, event.note, deletedIdsRef.current));
          break;
        case 'note:deleted':
          deletedIdsRef.current.add(event.id);
          setNotes((prev) => removeNoteById(prev, event.id));
          setDeletingNote((prev) => (prev?.id === event.id ? null : prev));
          break;
        case 'notes:replaced':
          setNotes((prev) => reconcileServerNotes(prev, event.notes));
          break;
      }
    });

    return () => {
      unsubscribe();
      syncClient.destroy();
      tabSyncRef.current = null;
    };
  }, []);

  const tagCounts = useMemo(() => getCategories(notes), [notes]);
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
      const updated = updateNote(existingId, payload);
      setNotes((prev) => mergeNoteUpsert(prev, updated, deletedIdsRef.current));
      tabSyncRef.current?.emitNoteUpdated(updated);
      setStorageStatus('active');
      setStorageWarning(null);
      pushToast('success', 'Note updated', `"${updated.title}" saved in your browser.`);
    } else {
      const created = createNote(payload);
      deletedIdsRef.current.delete(created.id);
      setNotes((prev) => mergeNoteUpsert(prev, created, deletedIdsRef.current));
      tabSyncRef.current?.emitNoteCreated(created);
      setStorageStatus('active');
      setStorageWarning(null);
      pushToast('success', 'Note created', `"${created.title}" added to your workspace.`);
    }
  };

  const handleTogglePin = (note: Note) => {
    try {
      const updated = updateNote(note.id, { pinned: !note.pinned });
      setNotes((prev) => mergeNoteUpsert(prev, updated, deletedIdsRef.current));
      tabSyncRef.current?.emitNoteUpdated(updated);
      pushToast(
        'info',
        updated.pinned ? 'Note pinned' : 'Note unpinned',
        `"${updated.title}" ${updated.pinned ? 'moved to Pinned.' : 'returned to All Notes.'}`,
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to update pin state.';
      setStorageWarning(message);
      pushToast('error', 'Pin update failed', message);
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingNote) {
      return;
    }

    const target = deletingNote;
    setIsDeleting(true);
    try {
      deleteNote(target.id);
      deletedIdsRef.current.add(target.id);
      setNotes((prev) => removeNoteById(prev, target.id));
      tabSyncRef.current?.emitNoteDeleted(target.id);
      setDeletingNote(null);
      pushToast('success', 'Note deleted', `"${target.title}" was removed.`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to delete note.';
      setStorageWarning(message);
      pushToast('error', 'Delete failed', message);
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
    const result = exportNotes('pdf', notes);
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
    const result = exportNotes('markdown', notes);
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
        storageStatus={storageStatus}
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
          {storageWarning && (
            <div className="warning-banner" role="alert">
              <div className="error-banner-text">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>{storageWarning}</span>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setStorageWarning(null)}
                aria-label="Dismiss storage notice"
              >
                <X size={16} />
              </button>
            </div>
          )}

          <div className="content-header">
            <div>
              <h2 className="content-title">{sectionTitle}</h2>
              <p className="content-meta">
                {visibleNotes.length} {visibleNotes.length === 1 ? 'note' : 'notes'}
                {hasActiveFilter
                  ? ' matching current filters'
                  : storageStatus === 'active'
                    ? ' saved in browser storage'
                    : ' in temporary session memory'}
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

          {notes.length === 0 ? (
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
                      onTogglePin={handleTogglePin}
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
                        onTogglePin={handleTogglePin}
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
                  onTogglePin={handleTogglePin}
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
        onConfirm={handleConfirmDelete}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
