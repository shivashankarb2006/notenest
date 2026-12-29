import { FilePlus2, Pin, Plus, SearchX } from 'lucide-react';

interface EmptyStateProps {
  variant: 'empty' | 'filtered' | 'pinned';
  onCreateNote: () => void;
  onClearFilters: () => void;
  onShowAll: () => void;
}

export function EmptyState({
  variant,
  onCreateNote,
  onClearFilters,
  onShowAll,
}: EmptyStateProps) {
  if (variant === 'filtered') {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">
          <SearchX size={28} aria-hidden="true" />
        </div>
        <h3>No matching notes</h3>
        <p>
          We couldn&apos;t find any notes matching your current search or tag filter.
        </p>
        <button type="button" className="btn btn-secondary" onClick={onClearFilters}>
          Clear filters
        </button>
      </div>
    );
  }

  if (variant === 'pinned') {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">
          <Pin size={28} aria-hidden="true" />
        </div>
        <h3>No pinned notes yet</h3>
        <p>
          Pin important notes to keep them anchored right at the top of your workspace.
        </p>
        <button type="button" className="btn btn-secondary" onClick={onShowAll}>
          View all notes
        </button>
      </div>
    );
  }

  return (
    <div className="empty-state">
      <div className="empty-state-icon">
        <FilePlus2 size={30} aria-hidden="true" />
      </div>
      <h3>Your workspace is empty</h3>
      <p>
        Create your first Markdown note to start organizing ideas, tasks, and study notes with real-time tab sync.
      </p>
      <button type="button" className="btn btn-primary" onClick={onCreateNote}>
        <Plus size={18} aria-hidden="true" />
        <span>Create your first note</span>
      </button>
    </div>
  );
}
