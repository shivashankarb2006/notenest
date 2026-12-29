import {
  LayoutGrid,
  List,
  Menu,
  Plus,
  Search,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { SyncStatus, ViewMode } from '../types';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  syncStatus: SyncStatus;
  connectedClients: number;
  onNewNote: () => void;
  onOpenMobileSidebar: () => void;
}

function getSyncLabel(status: SyncStatus, clients: number): string {
  switch (status) {
    case 'connected':
      return clients > 1 ? `Live · ${clients} tabs` : 'Live';
    case 'reconnecting':
      return 'Reconnecting…';
    case 'connecting':
      return 'Connecting…';
    case 'offline':
      return 'Offline';
  }
}

export function Header({
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  syncStatus,
  connectedClients,
  onNewNote,
  onOpenMobileSidebar,
}: HeaderProps) {
  const syncLabel = getSyncLabel(syncStatus, connectedClients);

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
          className={`sync-pill sync-${syncStatus}`}
          role="status"
          aria-live="polite"
          title={`Real-time sync status: ${syncLabel}`}
        >
          {syncStatus === 'offline' ? (
            <WifiOff size={14} aria-hidden="true" />
          ) : (
            <Wifi size={14} aria-hidden="true" />
          )}
          <span>{syncLabel}</span>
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
