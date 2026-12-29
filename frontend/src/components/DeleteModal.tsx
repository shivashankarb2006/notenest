import { useEffect } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import type { Note } from '../types';

interface DeleteModalProps {
  note: Note | null;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteModal({
  note,
  isDeleting,
  onCancel,
  onConfirm,
}: DeleteModalProps) {
  useEffect(() => {
    if (!note) {
      return;
    }

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !isDeleting) {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [note, isDeleting, onCancel]);

  if (!note) {
    return null;
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isDeleting) {
          onCancel();
        }
      }}
    >
      <div
        className="modal-dialog delete-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-modal-title"
        aria-describedby="delete-modal-desc"
      >
        <div className="modal-header">
          <div className="delete-heading">
            <span className="delete-icon-wrap" aria-hidden="true">
              <AlertTriangle size={20} />
            </span>
            <h2 id="delete-modal-title" className="modal-title">
              Delete Note?
            </h2>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onCancel}
            disabled={isDeleting}
            aria-label="Close confirmation dialog"
          >
            <X size={18} />
          </button>
        </div>

        <p id="delete-modal-desc" className="delete-modal-body">
          Are you sure you want to delete <strong>&ldquo;{note.title}&rdquo;</strong>?
          It will be permanently removed from SQLite and disappear from all connected browser tabs.
        </p>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting && <Loader2 size={16} className="spin" aria-hidden="true" />}
            <span>Delete Note</span>
          </button>
        </div>
      </div>
    </div>
  );
}
