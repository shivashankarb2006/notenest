import {
  AlertTriangle,
  HardDrive,
  LayoutGrid,
  List,
  Menu,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { StorageStatus, ViewMode } from '../types';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  storageStatus: StorageStatus;
  onNewNote: () => void;
  onOpenMobileSidebar: () => void;
}

export function Header({
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  storageStatus,
  onNewNote,
  onOpenMobileSidebar,
}: HeaderProps) {
  const isStorageActive = storageStatus === 'active';
  const statusLabel = isStorageActive ? 'Local Storage Active' : 'Memory Mode';
  const statusTitle = isStorageActive
    ? 'Saved locally in your browser (localStorage) with cross-tab synchronization via BroadcastChannel'
    : 'localStorage is unavailable; notes remain in memory for this session only';

  return (
    <header className="app-header">
      <div className="header-left">
        <button
          type="button"
          className="icon-btn mobile-menu-btn"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>

        <div className="brand">
          <div className="brand-logo" aria-hidden="true">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect
                x="3"
                y="3"
                width="18"
                height="18"
                rx="5"
                fill="currentColor"
                fillOpacity="0.16"
              />
              <path
                d="M7.5 8.5H16.5M7.5 12H14M7.5 15.5H11.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="16.5" cy="15.5" r="2" fill="currentColor" />
            </svg>
          </div>
          <div className="brand-text">
            <h1 className="brand-title">NoteNest</h1>
            <span className="brand-subtitle">Two Minds, One AI</span>
          </div>
        </div>
      </div>

      <div className="header-search">
        <Search size={17} className="search-icon" aria-hidden="true" />
        <input
          type="search"
          className="search-input"
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search titles, content, or tags…"
          aria-label="Search notes"
        />
        {searchQuery && (
          <button
            type="button"
            className="search-clear-btn"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
          >
            <X size={15} />
          </button>
        )}
      </div>

      <div className="header-actions">
        <div
          className={`sync-pill ${isStorageActive ? 'sync-connected' : 'sync-reconnecting'}`}
          role="status"
          aria-live="polite"
          title={statusTitle}
        >
          {isStorageActive ? (
            <HardDrive size={14} aria-hidden="true" />
          ) : (
            <AlertTriangle size={14} aria-hidden="true" />
          )}
          <span>{statusLabel}</span>
        </div>

        <div className="view-toggle" role="group" aria-label="View options">
          <button
            type="button"
            className={`view-toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
            onClick={() => onViewModeChange('grid')}
            aria-pressed={viewMode === 'grid'}
            aria-label="Grid view"
            title="Grid view"
          >
            <LayoutGrid size={17} />
          </button>
          <button
            type="button"
            className={`view-toggle-btn ${viewMode === 'list' ? 'active' : ''}`}
            onClick={() => onViewModeChange('list')}
            aria-pressed={viewMode === 'list'}
            aria-label="List view"
            title="List view"
          >
            <List size={17} />
          </button>
        </div>

        <button
          type="button"
          className="btn btn-primary new-note-btn"
          onClick={onNewNote}
        >
          <Plus size={18} aria-hidden="true" />
          <span>New Note</span>
        </button>
      </div>
    </header>
  );
}
