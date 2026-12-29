import { describe, expect, it, vi } from 'vitest';
import type { Note } from '../types';
import {
  buildNotesPdfDocument,
  exportNotesToMarkdown,
  exportNotesToPdf,
} from '../utils/export';
import { formatNotesAsMarkdown } from '../utils/markdown';

const sampleNotes: Note[] = [
  {
    id: 'n1',
    title: 'Algorithm Revision',
    content: '# Sorting\n\nUse **Merge Sort** (`O(n log n)`) & preserve *special* chars: <tag> [x]',
    tags: ['study', 'cs'],
    colour: '#fef9c3',
    pinned: true,
    createdAt: '2026-12-29T09:00:00.000Z',
    updatedAt: '2026-12-29T09:00:00.000Z',
    version: 1,
  },
  {
    id: 'n2',
    title: 'Grocery List',
    content: '- Milk\n- Apples\n- Coffee',
    tags: ['personal'],
    colour: '#dcfce7',
    pinned: false,
    createdAt: '2026-12-28T09:00:00.000Z',
    updatedAt: '2026-12-28T09:00:00.000Z',
    version: 1,
  },
];

describe('Export Utilities', () => {
  it('formats Markdown export with required headings, metadata, and horizontal rules', () => {
    const md = formatNotesAsMarkdown(sampleNotes);
    expect(md).toContain('# Algorithm Revision');
    expect(md).toContain('Use **Merge Sort** (`O(n log n)`) & preserve *special* chars: <tag> [x]');
    expect(md).toContain('Tags: study, cs');
    expect(md).toContain('Pinned: Yes');
    expect(md).toContain('\n\n---\n\n');
    expect(md).toContain('# Grocery List');
    expect(md).toContain('Pinned: No');
  });

  it('prevents empty Markdown and PDF exports', () => {
    const mdResult = exportNotesToMarkdown([]);
    expect(mdResult.ok).toBe(false);
    expect(mdResult.reason).toBe('empty');

    const pdfResult = exportNotesToPdf([]);
    expect(pdfResult.ok).toBe(false);
    expect(pdfResult.reason).toBe('empty');
  });

  it('downloads notenest-notes.md using Blob URL', () => {
    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true });

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    const result = exportNotesToMarkdown(sampleNotes);
    expect(result).toEqual({ ok: true, filename: 'notenest-notes.md' });
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    clickSpy.mockRestore();
  });

  it('builds a multi-page PDF document for long notes without dropping content', () => {
    const longParagraph = 'This is a long study note paragraph intended to test automatic PDF pagination across multiple pages. ';
    const longNote: Note = {
      id: 'long-1',
      title: 'Comprehensive Exam Guide',
      content: Array.from({ length: 85 }, (_, i) => `Section ${i + 1}: ${longParagraph}`).join('\n\n'),
      tags: ['exam', 'long-note'],
      colour: '#e0f2fe',
      pinned: true,
      createdAt: '2026-12-29T10:00:00.000Z',
      updatedAt: '2026-12-29T10:00:00.000Z',
      version: 1,
    };

    const doc = buildNotesPdfDocument([longNote, sampleNotes[1]], new Date('2026-12-29T10:30:00.000Z'));
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    const pdfOutput = doc.output('arraybuffer');
    expect(pdfOutput.byteLength).toBeGreaterThan(1000);
  });
});
