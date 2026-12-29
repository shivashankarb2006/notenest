import { jsPDF } from 'jspdf';
import type { ExportResult, Note } from '../types';
import { formatNotesAsMarkdown } from './markdown';
import { formatNoteDate, sortNotes } from './notes';

function hexToRgb(hex: string): [number, number, number] {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!match) {
    return [99, 102, 241];
  }
  return [
    parseInt(match[1], 16),
    parseInt(match[2], 16),
    parseInt(match[3], 16),
  ];
}

function darkenRgb([r, g, b]: [number, number, number], factor = 0.72): [number, number, number] {
  return [
    Math.max(0, Math.round(r * factor)),
    Math.max(0, Math.round(g * factor)),
    Math.max(0, Math.round(b * factor)),
  ];
}

/**
 * Normalize Unicode characters unsupported by jsPDF's built-in WinAnsi Helvetica/Courier fonts
 * so exported PDFs remain clean and readable without garbled glyphs.
 */
function sanitizePdfText(value: string): string {
  return value
    .replace(/\r\n/g, '\n')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2013/g, '-')
    .replace(/\u2014/g, '--')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/\u00a0/g, ' ')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\t/g, '  ')
    .replace(/[^\x20-\x7E\xA1-\xFF\n]/g, '?');
}

export function exportNotesToMarkdown(notes: Note[]): ExportResult {
  if (notes.length === 0) {
    return {
      ok: false,
      reason: 'empty',
      message: 'There are no notes to export. Create a note first.',
    };
  }

  try {
    const ordered = sortNotes(notes);
    const markdown = formatNotesAsMarkdown(ordered) + '\n';
    const filename = 'notenest-notes.md';
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);

    return { ok: true, filename };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Failed to export Markdown file.',
    };
  }
}

export function buildNotesPdfDocument(notes: Note[], exportDate = new Date()): jsPDF {
  const ordered = sortNotes(notes);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 48;
  const marginTop = 50;
  const marginBottom = 56;
  const contentWidth = pageWidth - marginX * 2;
  const maxY = pageHeight - marginBottom;

  const exportDateLabel = sanitizePdfText(formatNoteDate(exportDate.toISOString()));
  const pinnedCount = ordered.filter((n) => n.pinned).length;

  let y = marginTop;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > maxY) {
      doc.addPage();
      y = marginTop;
    }
  };

  // Document Cover Banner
  doc.setFillColor(79, 70, 229);
  doc.roundedRect(marginX, y, contentWidth, 74, 8, 8, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('NoteNest', marginX + 20, y + 32);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    sanitizePdfText(`Exported on ${exportDateLabel}`),
    marginX + 20,
    y + 52,
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(
    `${ordered.length} note${ordered.length === 1 ? '' : 's'}  |  ${pinnedCount} pinned`,
    marginX + contentWidth - 20,
    y + 52,
    { align: 'right' },
  );

  y += 96;

  ordered.forEach((note, index) => {
    ensureSpace(88);

    const cardBg = hexToRgb(note.colour);
    const isWhite = note.colour.toLowerCase() === '#ffffff';
    const accent = isWhite ? ([79, 70, 229] as [number, number, number]) : darkenRgb(cardBg, 0.7);

    // Note Header Band
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    const titleLines: string[] = doc.splitTextToSize(
      sanitizePdfText(note.title),
      contentWidth - 24,
    );
    const headerHeight = Math.max(46, titleLines.length * 18 + 26);

    ensureSpace(headerHeight + 24);

    if (isWhite) {
      doc.setFillColor(248, 250, 252);
    } else {
      doc.setFillColor(cardBg[0], cardBg[1], cardBg[2]);
    }
    doc.rect(marginX, y, contentWidth, headerHeight, 'F');

    doc.setFillColor(accent[0], accent[1], accent[2]);
    doc.rect(marginX, y, 5, headerHeight, 'F');

    doc.setTextColor(24, 28, 46);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    titleLines.forEach((line, i) => {
      doc.text(line, marginX + 16, y + 20 + i * 17);
    });

    const metaY = y + 20 + (titleLines.length - 1) * 17 + 16;
    const tagText = note.tags.length > 0 ? note.tags.join(', ') : 'none';
    const metaLine = sanitizePdfText(
      `Pinned: ${note.pinned ? 'Yes' : 'No'}   |   Created: ${formatNoteDate(note.createdAt)}   |   Tags: ${tagText}`,
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const metaLines: string[] = doc.splitTextToSize(metaLine, contentWidth - 24);
    doc.text(metaLines[0] ?? metaLine, marginX + 16, metaY);

    y += headerHeight + 14;

    // Render note body line-by-line for multi-page fidelity and Markdown styling
    const rawContent = note.content.trim().length > 0 ? note.content : '(No content)';
    const sourceLines = sanitizePdfText(rawContent).split('\n');
    let inCodeBlock = false;

    for (const rawLine of sourceLines) {
      if (rawLine.trim().startsWith('```')) {
        inCodeBlock = !inCodeBlock;
        y += 4;
        continue;
      }

      if (inCodeBlock) {
        doc.setFont('courier', 'normal');
        doc.setFontSize(9.5);
        const wrapped: string[] = doc.splitTextToSize(rawLine || ' ', contentWidth - 36);
        for (const chunk of wrapped) {
          ensureSpace(14);
          doc.setFillColor(241, 245, 249);
          doc.rect(marginX + 12, y - 9.5, contentWidth - 24, 13.5, 'F');
          doc.setTextColor(30, 41, 59);
          doc.text(chunk, marginX + 18, y);
          y += 13.5;
        }
        continue;
      }

      if (rawLine.trim() === '') {
        y += 8;
        continue;
      }

      // Headings
      const headingMatch = /^(#{1,6})\s+(.*)$/.exec(rawLine);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const size = level === 1 ? 13 : level === 2 ? 12 : 11;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(size);
        doc.setTextColor(15, 23, 42);
        const wrapped: string[] = doc.splitTextToSize(headingMatch[2], contentWidth - 16);
        for (const chunk of wrapped) {
          ensureSpace(size + 6);
          doc.text(chunk, marginX + 10, y);
          y += size + 4;
        }
        y += 2;
        continue;
      }

      // Horizontal rule
      if (/^([-*_]){3,}\s*$/.test(rawLine.trim())) {
        ensureSpace(12);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.75);
        doc.line(marginX + 10, y - 2, marginX + contentWidth - 10, y - 2);
        y += 10;
        continue;
      }

      // Blockquote
      if (rawLine.startsWith('>')) {
        const quoteText = rawLine.replace(/^>\s?/, '');
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(10.5);
        doc.setTextColor(71, 85, 105);
        const wrapped: string[] = doc.splitTextToSize(quoteText, contentWidth - 36);
        for (const chunk of wrapped) {
          ensureSpace(15);
          doc.setDrawColor(148, 163, 184);
          doc.setLineWidth(2);
          doc.line(marginX + 14, y - 9, marginX + 14, y + 3);
          doc.text(chunk, marginX + 24, y);
          y += 14.5;
        }
        continue;
      }

      // Bullet / checklist / numbered lists
      const taskMatch = /^(\s*)[-*+]\s+\[([ xX])\]\s+(.*)$/.exec(rawLine);
      if (taskMatch) {
        const indent = Math.min(taskMatch[1].length * 6, 24);
        const marker = taskMatch[2].toLowerCase() === 'x' ? '[x]' : '[ ]';
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10.5);
        doc.setTextColor(30, 41, 59);
        const wrapped: string[] = doc.splitTextToSize(
          `${marker} ${taskMatch[3]}`,
          contentWidth - 28 - indent,
        );
        wrapped.forEach((chunk, lineIdx) => {
          ensureSpace(15);
          doc.text(chunk, marginX + 18 + indent + (lineIdx > 0 ? 14 : 0), y);
          y += 14.5;
        });
        continue;
      }

      const listMatch = /^(\s*)([-*+]|\d+\.)\s+(.*)$/.exec(rawLine);
      if (listMatch) {
        const indent = Math.min(listMatch[1].length * 6, 24);
        const bullet = /^\d+\./.test(listMatch[2]) ? listMatch[2] : '-';
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10.5);
        doc.setTextColor(30, 41, 59);
        const wrapped: string[] = doc.splitTextToSize(
          `${bullet} ${listMatch[3]}`,
          contentWidth - 28 - indent,
        );
        wrapped.forEach((chunk, lineIdx) => {
          ensureSpace(15);
          doc.text(chunk, marginX + 18 + indent + (lineIdx > 0 ? 10 : 0), y);
          y += 14.5;
        });
        continue;
      }

      // Normal paragraph line
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(30, 41, 59);
      const wrapped: string[] = doc.splitTextToSize(rawLine, contentWidth - 16);
      for (const chunk of wrapped) {
        ensureSpace(15);
        doc.text(chunk, marginX + 10, y);
        y += 14.5;
      }
    }

    // Divider between notes
    if (index < ordered.length - 1) {
      y += 10;
      ensureSpace(22);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(1);
      doc.line(marginX, y, marginX + contentWidth, y);
      y += 22;
    }
  });

  // Add running footers across all pages
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      sanitizePdfText(`NoteNest  |  Exported ${exportDateLabel}`),
      marginX,
      pageHeight - 22,
    );
    doc.text(
      `Page ${page} of ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 22,
      { align: 'right' },
    );
  }

  return doc;
}

export function exportNotesToPdf(notes: Note[]): ExportResult {
  if (notes.length === 0) {
    return {
      ok: false,
      reason: 'empty',
      message: 'There are no notes to export. Create a note first.',
    };
  }

  try {
    const filename = 'notenest-notes.pdf';
    const doc = buildNotesPdfDocument(notes, new Date());
    doc.save(filename);
    return { ok: true, filename };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Failed to generate PDF export.',
    };
  }
}
