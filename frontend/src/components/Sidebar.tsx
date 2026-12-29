import {
  FileCode2,
  FileText,
  Hash,
  Layers,
  Pin,
  Sparkles,
  X,
} from 'lucide-react';
import type { NavScope } from '../types';
import type { TagCount } from '../utils/notes';

interface SidebarProps {
  scope: NavScope;
  onScopeChange: (scope: NavScope) => void;
  totalCount: number;
  pinnedCount: number;
  tagCounts: TagCount[];
  activeTag: string | null;
  onTagSelect: (tag: string | null) => void;
  onExportPdf: () => void;
  onExportMarkdown: () => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  scope,
  onScopeChange,
  totalCount,
  pinnedCount,
  tagCounts,
  activeTag,
  onTagSelect,
  onExportPdf,
  onExportMarkdown,
  isOpenMobile,
  onCloseMobile,
}: SidebarProps) {
  const hasNotes = totalCount > 0;

  const handleNavClick = (nextScope: NavScope) => {
    onScopeChange(nextScope);
    onCloseMobile();
  };

  const handleTagClick = (tag: string) => {
    onTagSelect(activeTag === tag ? null : tag);
    onCloseMobile();
  };

  return (
    <>
      {isOpenMobile && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isOpenMobile ? 'sidebar-open' : ''}`}
        aria-label="Note navigation and filters"
      >
        <div className="sidebar-mobile-header">
          <span className="sidebar-mobile-title">Workspace</span>
          <button
            type="button"
            className="icon-btn"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-section" aria-label="Note views">
          <h2 className="sidebar-heading">Library</h2>
          <button
            type="button"
            className={`nav-item ${scope === 'all' && !activeTag ? 'active' : ''}`}
            onClick={() => {
              onTagSelect(null);
              handleNavClick('all');
            }}
          >
            <span className="nav-item-label">
              <Layers size={17} aria-hidden="true" />
              All Notes
            </span>
            <span className="nav-count">{totalCount}</span>
          </button>

          <button
            type="button"
            className={`nav-item ${scope === 'pinned' ? 'active' : ''}`}
            onClick={() => handleNavClick('pinned')}
          >
            <span className="nav-item-label">
              <Pin size={17} aria-hidden="true" />
              Pinned Notes
            </span>
            <span className="nav-count">{pinnedCount}</span>
          </button>
        </nav>

        <section className="sidebar-section sidebar-tags-section" aria-label="Tag filters">
          <div className="sidebar-heading-row">
            <h2 className="sidebar-heading">Tags</h2>
            {activeTag && (
              <button
                type="button"
                className="text-link-btn"
                onClick={() => onTagSelect(null)}
              >
                Clear filter
              </button>
            )}
          </div>

          {tagCounts.length === 0 ? (
            <p className="sidebar-empty-hint">
              Add tags to your notes to organize and filter them here.
            </p>
          ) : (
            <div className="sidebar-tag-list">
              {tagCounts.map(({ tag, count }) => {
                const isActive = activeTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    className={`sidebar-tag-btn ${isActive ? 'active' : ''}`}
                    onClick={() => handleTagClick(tag)}
                    aria-pressed={isActive}
                  >
                    <span className="sidebar-tag-name">
                      <Hash size={13} aria-hidden="true" />
                      {tag}
                    </span>
                    <span className="tag-count-pill">{count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="sidebar-section" aria-label="Export notes">
          <h2 className="sidebar-heading">Export</h2>
          <div className="export-buttons">
            <button
              type="button"
              className="btn btn-export"
              onClick={onExportPdf}
              disabled={!hasNotes}
              title={
                hasNotes
                  ? 'Download all notes as a formatted PDF'
                  : 'There are no notes to export yet'
              }
            >
              <FileText size={16} aria-hidden="true" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              className="btn btn-export"
              onClick={onExportMarkdown}
              disabled={!hasNotes}
              title={
                hasNotes
                  ? 'Download all notes as notenest-notes.md'
                  : 'There are no notes to export yet'
              }
            >
              <FileCode2 size={16} aria-hidden="true" />
              <span>Export Markdown</span>
            </button>
          </div>

          {!hasNotes && (
            <p className="sidebar-empty-hint">
              There are no notes to export yet.
            </p>
          )}
        </section>

        <div className="sidebar-footer">
          <div className="pair-badge">
            <Sparkles size={14} aria-hidden="true" />
            <div>
              <strong>AI-Assisted Lab</strong>
              <span>Asha · Ravi · AI Pair Workflow</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
