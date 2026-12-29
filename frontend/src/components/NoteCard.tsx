import { Calendar, Pencil, Pin, Trash2 } from 'lucide-react';
import { getColourPreset } from '../constants';
import type { Note, ViewMode } from '../types';
import { formatNoteDate } from '../utils/notes';
import { MarkdownView } from './MarkdownView';

interface NoteCardProps {
  note: Note;
  viewMode: ViewMode;
  activeTag: string | null;
  onTagClick: (tag: string) => void;
  onTogglePin: (note: Note) => void;
  onEdit: (note: Note) => void;
  onDelete: (note: Note) => void;
}

export function NoteCard({
  note,
  viewMode,
  activeTag,
  onTagClick,
  onTogglePin,
  onEdit,
  onDelete,
}: NoteCardProps) {
  const preset = getColourPreset(note.colour);

  return (
    <article
      className={`note-card ${viewMode === 'list' ? 'note-card-list' : ''} ${
        note.pinned ? 'note-card-pinned' : ''
      }`}
      style={{
        backgroundColor: preset.hex,
        borderColor: preset.border,
        ['--card-accent' as string]: preset.accent,
      }}
      data-note-id={note.id}
    >
      <div className="note-card-accent-bar" aria-hidden="true" />

      <div className="note-card-header">
        <div className="note-card-title-wrap">
          {note.pinned && (
            <span className="pin-badge" title="Pinned note">
              <Pin size={12} aria-hidden="true" />
              Pinned
            </span>
          )}
          <h3 className="note-card-title">{note.title}</h3>
        </div>

        <div className="note-card-actions">
          <button
            type="button"
            className={`card-icon-btn ${note.pinned ? 'pinned' : ''}`}
            onClick={() => onTogglePin(note)}
            aria-label={note.pinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
            aria-pressed={note.pinned}
            title={note.pinned ? 'Unpin note' : 'Pin to top'}
          >
            <Pin size={15} />
          </button>

          <button
            type="button"
            className="card-icon-btn"
            onClick={() => onEdit(note)}
            aria-label={`Edit ${note.title}`}
            title="Edit note"
          >
            <Pencil size={15} />
          </button>

          <button
            type="button"
            className="card-icon-btn danger"
            onClick={() => onDelete(note)}
            aria-label={`Delete ${note.title}`}
            title="Delete note"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="note-card-body">
        <MarkdownView content={note.content} compact />
      </div>

      {note.tags.length > 0 && (
        <div className="note-card-tags" aria-label="Note tags">
          {note.tags.map((tag) => {
            const isSelected = activeTag?.toLowerCase() === tag.toLowerCase();
            return (
              <button
                key={tag}
                type="button"
                className={`tag-chip ${isSelected ? 'active' : ''}`}
                onClick={() => onTagClick(tag)}
                aria-pressed={isSelected}
                title={`Filter notes by tag "${tag}"`}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      )}

      <footer className="note-card-footer">
        <span className="note-date">
          <Calendar size={13} aria-hidden="true" />
          {formatNoteDate(note.createdAt)}
        </span>
        <span
          className="colour-dot"
          style={{ backgroundColor: preset.accent }}
          title={`Card colour: ${preset.name}`}
          aria-label={`Card colour: ${preset.name}`}
        />
      </footer>
    </article>
  );
}
