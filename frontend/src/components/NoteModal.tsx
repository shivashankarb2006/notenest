import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertCircle,
  Bold,
  Check,
  CheckSquare,
  Code,
  Edit3,
  Eye,
  FileCode,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Pin,
  Quote,
  X,
} from 'lucide-react';
import {
  COLOUR_PRESETS,
  DEFAULT_COLOUR,
  MAX_CONTENT_LENGTH,
  MAX_TAG_LENGTH,
  MAX_TAGS,
  MAX_TITLE_LENGTH,
} from '../constants';
import type { Note, NotePayload } from '../types';
import { normalizeTagInput } from '../utils/notes';
import { MarkdownView } from './MarkdownView';

interface NoteModalProps {
  isOpen: boolean;
  editingNote: Note | null;
  onClose: () => void;
  onSave: (payload: NotePayload, existingId?: string) => Promise<void>;
}

type EditorTab = 'edit' | 'preview';

export function NoteModal({
  isOpen,
  editingNote,
  onClose,
  onSave,
}: NoteModalProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [colour, setColour] = useState(DEFAULT_COLOUR);
  const [pinned, setPinned] = useState(false);
  const [editorTab, setEditorTab] = useState<EditorTab>('edit');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    if (editingNote) {
      setTitle(editingNote.title);
      setContent(editingNote.content);
      setTags([...editingNote.tags]);
      setColour(editingNote.colour);
      setPinned(editingNote.pinned);
    } else {
      setTitle('');
      setContent('');
      setTags([]);
      setColour(DEFAULT_COLOUR);
      setPinned(false);
    }

    setTagDraft('');
    setEditorTab('edit');
    setErrorMessage(null);
    setIsSaving(false);

    const focusTimer = window.setTimeout(() => {
      titleInputRef.current?.focus();
    }, 10);

    return () => window.clearTimeout(focusTimer);
  }, [isOpen, editingNote]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) {
    return null;
  }

  const commitDraftTags = (raw: string, currentTags: string[]): string[] => {
    const incoming = normalizeTagInput(raw);
    const merged = [...currentTags];
    for (const item of incoming) {
      if (item.length > MAX_TAG_LENGTH) {
        setErrorMessage(`Each tag must be at most ${MAX_TAG_LENGTH} characters.`);
        return currentTags;
      }
      if (!merged.includes(item)) {
        if (merged.length >= MAX_TAGS) {
          setErrorMessage(`You can add up to ${MAX_TAGS} tags per note.`);
          return merged;
        }
        merged.push(item);
      }
    }
    return merged;
  };

  const handleAddTagKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      if (!tagDraft.trim()) {
        return;
      }
      const nextTags = commitDraftTags(tagDraft, tags);
      setTags(nextTags);
      setTagDraft('');
    } else if (event.key === 'Backspace' && tagDraft === '' && tags.length > 0) {
      setTags((prev) => prev.slice(0, -1));
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((tag) => tag !== tagToRemove));
  };

  const insertMarkdown = (prefix: string, suffix = '', placeholder = '') => {
    setEditorTab('edit');
    const textarea = textareaRef.current;
    if (!textarea) {
      setContent((prev) => `${prev}${prefix}${placeholder}${suffix}`);
      return;
    }

    const start = textarea.selectionStart ?? content.length;
    const end = textarea.selectionEnd ?? content.length;
    const selected = content.slice(start, end) || placeholder;
    const replacement = `${prefix}${selected}${suffix}`;
    const updated = content.slice(0, start) + replacement + content.slice(end);
    setContent(updated);

    window.setTimeout(() => {
      textarea.focus();
      const cursorStart = start + prefix.length;
      const cursorEnd = cursorStart + selected.length;
      textarea.setSelectionRange(cursorStart, cursorEnd);
    }, 0);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMessage('Please enter a note title before saving.');
      titleInputRef.current?.focus();
      return;
    }
    if (trimmedTitle.length > MAX_TITLE_LENGTH) {
      setErrorMessage(`Title must be at most ${MAX_TITLE_LENGTH} characters.`);
      return;
    }
    if (content.length > MAX_CONTENT_LENGTH) {
      setErrorMessage(`Content must be at most ${MAX_CONTENT_LENGTH} characters.`);
      return;
    }

    let finalTags = tags;
    if (tagDraft.trim()) {
      const beforeDraft = tagDraft.trim();
      const candidateTags = commitDraftTags(beforeDraft, tags);
      if (candidateTags === tags && normalizeTagInput(beforeDraft).some((t) => !tags.includes(t))) {
        return;
      }
      finalTags = candidateTags;
    }

    setIsSaving(true);
    try {
      await onSave(
        {
          title: trimmedTitle,
          content,
          tags: finalTags,
          colour,
          pinned,
        },
        editingNote?.id,
      );
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not save note. Please try again.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const hasCustomColour = !COLOUR_PRESETS.some(
    (preset) => preset.hex === colour.toLowerCase(),
  );

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <div
        className="modal-dialog note-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="note-modal-title"
      >
        <div className="modal-header">
          <div>
            <h2 id="note-modal-title" className="modal-title">
              {editingNote ? 'Edit Note' : 'Create New Note'}
            </h2>
            <p className="modal-subtitle">
              {editingNote
                ? 'Updates save to SQLite and sync across open tabs instantly.'
                : 'Supports GitHub Flavoured Markdown, tags, colours, and pinning.'}
            </p>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form" noValidate>
          {errorMessage && (
            <div className="form-error-banner" role="alert">
              <AlertCircle size={17} aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="form-field">
            <div className="field-label-row">
              <label htmlFor="note-title-input" className="field-label">
                Title <span className="required-star">*</span>
              </label>
              <span className="char-count">
                {title.length}/{MAX_TITLE_LENGTH}
              </span>
            </div>
            <input
              ref={titleInputRef}
              id="note-title-input"
              type="text"
              className="text-input"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="e.g. Sprint Planning Notes"
              maxLength={MAX_TITLE_LENGTH}
              required
            />
          </div>

          <div className="form-field">
            <div className="field-label-row">
              <label htmlFor="note-content-input" className="field-label">
                Content (Markdown)
              </label>

              <div className="editor-mode-tabs" role="tablist" aria-label="Editor mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={editorTab === 'edit'}
                  className={`mode-tab-btn ${editorTab === 'edit' ? 'active' : ''}`}
                  onClick={() => setEditorTab('edit')}
                >
                  <Edit3 size={14} aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={editorTab === 'preview'}
                  className={`mode-tab-btn ${editorTab === 'preview' ? 'active' : ''}`}
                  onClick={() => setEditorTab('preview')}
                >
                  <Eye size={14} aria-hidden="true" />
                  Preview
                </button>
              </div>
            </div>

            {editorTab === 'edit' ? (
              <div className="editor-shell">
                <div className="editor-toolbar" role="toolbar" aria-label="Markdown formatting">
                  <button
                    type="button"
                    className="toolbar-btn"
                    title="Heading"
                    aria-label="Insert heading"
                    onClick={() => insertMarkdown('## ', '', 'Heading')}
                  >
                    <Heading2 size={15} />
                  </button>
                  <button
                    type="button"
                    className="toolbar-btn"
                    title="Bold"
                    aria-label="Insert bold text"
                    onClick={() => insertMarkdown('**', '**', 'bold text')}
                  >
                    <Bold size={15} />
                  </button>
                  <button
                    type="button"
                    className="toolbar-btn"
                    title="Italic"
                    aria-label="Insert italic text"
                    onClick={() => insertMarkdown('*', '*', 'italic text')}
                  >
                    <Italic size={15} />
                  </button>
                  <button
                    type="button"
                    className="toolbar-btn"
                    title="Bullet list"
                    aria-label="Insert bullet list"
                    onClick={() => insertMarkdown('- ', '', 'List item')}
                  >
                    <List size={15} />
                  </button>
                  <button
                    type="button"
                    className="toolbar-btn"
                    title="Numbered list"
                    aria-label="Insert numbered list"
                    onClick={() => insertMarkdown('1. ', '', 'First item')}
                  >
                    <ListOrdered size={15} />
                  </button>
                  <button
                    type="button"
                    className="toolbar-btn"
                    title="Task checklist"
                    aria-label="Insert task checklist"
                    onClick={() => insertMarkdown('- [ ] ', '', 'Task item')}
                  >
                    <CheckSquare size={15} />
                  </button>
                  <button
                    type="button"
                    className="toolbar-btn"
                    title="Blockquote"
                    aria-label="Insert blockquote"
                    onClick={() => insertMarkdown('> ', '', 'Quote')}
                  >
                    <Quote size={15} />
                  </button>
                  <button
                    type="button"
                    className="toolbar-btn"
                    title="Inline code"
                    aria-label="Insert inline code"
                    onClick={() => insertMarkdown('`', '`', 'code')}
                  >
                    <Code size={15} />
                  </button>
                  <button
                    type="button"
                    className="toolbar-btn"
                    title="Code block"
                    aria-label="Insert code block"
                    onClick={() => insertMarkdown('\n```\n', '\n```\n', 'code here')}
                  >
                    <FileCode size={15} />
                  </button>
                  <button
                    type="button"
                    className="toolbar-btn"
                    title="Link"
                    aria-label="Insert link"
                    onClick={() => insertMarkdown('[', '](https://example.com)', 'link text')}
                  >
                    <Link2 size={15} />
                  </button>
                </div>

                <textarea
                  ref={textareaRef}
                  id="note-content-input"
                  className="markdown-textarea"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  placeholder="Write your note in Markdown… Try # Headings, **bold**, - lists, > quotes, or ```code```."
                  rows={8}
                />
              </div>
            ) : (
              <div className="preview-shell" aria-label="Markdown preview">
                <MarkdownView content={content} />
              </div>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="note-tags-input" className="field-label">
              Tags
            </label>
            <div className="tags-input-wrapper">
              {tags.map((tag) => (
                <span key={tag} className="tag-editor-chip">
                  #{tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    aria-label={`Remove tag ${tag}`}
                    className="tag-remove-btn"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              <input
                id="note-tags-input"
                type="text"
                className="tags-inline-input"
                value={tagDraft}
                onChange={(event) => setTagDraft(event.target.value)}
                onKeyDown={handleAddTagKeyDown}
                onBlur={() => {
                  if (tagDraft.trim()) {
                    const nextTags = commitDraftTags(tagDraft, tags);
                    setTags(nextTags);
                    setTagDraft('');
                  }
                }}
                placeholder={tags.length === 0 ? 'Type a tag and press Enter…' : 'Add tag…'}
              />
            </div>
            <span className="field-hint">
              Press Enter or comma to add multiple tags (e.g. study, ideas, project).
            </span>
          </div>

          <div className="form-row-split">
            <div className="form-field">
              <span className="field-label" id="colour-selector-label">
                Card Colour
              </span>
              <div
                className="colour-swatch-group"
                role="radiogroup"
                aria-labelledby="colour-selector-label"
              >
                {COLOUR_PRESETS.map((preset) => {
                  const selected = colour.toLowerCase() === preset.hex;
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={preset.name}
                      title={preset.name}
                      className={`colour-swatch ${selected ? 'selected' : ''}`}
                      style={{
                        backgroundColor: preset.hex,
                        borderColor: selected ? preset.accent : preset.border,
                      }}
                      onClick={() => setColour(preset.hex)}
                    >
                      {selected && (
                        <Check
                          size={14}
                          style={{ color: preset.accent }}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
                {hasCustomColour && (
                  <span
                    className="colour-swatch selected"
                    style={{ backgroundColor: colour, borderColor: '#4f46e5' }}
                    title={`Custom colour (${colour})`}
                  >
                    <Check size={14} style={{ color: '#4f46e5' }} aria-hidden="true" />
                  </span>
                )}
              </div>
            </div>

            <div className="form-field pin-toggle-field">
              <span className="field-label">Pin to Top</span>
              <button
                type="button"
                role="switch"
                aria-checked={pinned}
                className={`pin-switch ${pinned ? 'active' : ''}`}
                onClick={() => setPinned((prev) => !prev)}
              >
                <Pin size={15} aria-hidden="true" />
                <span>{pinned ? 'Pinned' : 'Not pinned'}</span>
              </button>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSaving}
            >
              {isSaving && <Loader2 size={16} className="spin" aria-hidden="true" />}
              <span>{editingNote ? 'Save Changes' : 'Create Note'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
