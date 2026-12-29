import type { Note } from '../types';
import { formatNoteDate } from './notes';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export function sanitizeUrl(rawUrl: string): string {
  if (typeof rawUrl !== 'string') {
    return '';
  }

  // Strip ASCII control characters and surrounding whitespace to block obfuscated schemes like "java\tscript:"
  const cleaned = rawUrl.replace(/[\u0000-\u001f\u007f]+/g, '').trim();
  if (!cleaned) {
    return '';
  }

  // Allow safe same-page anchors and root-relative paths (reject protocol-relative "//evil.com")
  if (cleaned.startsWith('#')) {
    return cleaned;
  }
  if (cleaned.startsWith('/') && !cleaned.startsWith('//')) {
    return cleaned;
  }

  // Reject bare relative strings containing a colon scheme before any slash/query/hash
  const colonIndex = cleaned.indexOf(':');
  const slashIndex = cleaned.indexOf('/');
  if (colonIndex !== -1 && (slashIndex === -1 || colonIndex < slashIndex)) {
    try {
      const parsed = new URL(cleaned);
      if (ALLOWED_PROTOCOLS.has(parsed.protocol.toLowerCase())) {
        return parsed.toString();
      }
      return '';
    } catch {
      return '';
    }
  }

  try {
    const parsed = new URL(cleaned);
    if (ALLOWED_PROTOCOLS.has(parsed.protocol.toLowerCase())) {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function formatNotesAsMarkdown(notes: Note[]): string {
  return notes
    .map((note) => {
      const lines: string[] = [];
      lines.push(`# ${note.title}`);
      lines.push('');
      if (note.content.trim().length > 0) {
        lines.push(note.content);
        lines.push('');
      }
      lines.push(
        `Tags: ${note.tags.length > 0 ? note.tags.join(', ') : 'none'}`,
      );
      lines.push('');
      lines.push(`Pinned: ${note.pinned ? 'Yes' : 'No'}`);
      lines.push('');
      lines.push(`Created: ${formatNoteDate(note.createdAt)}`);
      return lines.join('\n');
    })
    .join('\n\n---\n\n');
}
