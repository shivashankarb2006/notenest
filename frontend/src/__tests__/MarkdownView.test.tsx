import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MarkdownView } from '../components/MarkdownView';
import { sanitizeUrl } from '../utils/markdown';

describe('MarkdownView Security & GFM Rendering', () => {
  it('renders Markdown headings, bold, italic, lists, quotes, code, and GFM tables', () => {
    const content = [
      '# Main Heading',
      '',
      'Paragraph with **bold**, *italic*, and `inline code`.',
      '',
      '- Bullet one',
      '- [x] Completed task',
      '',
      '1. Numbered one',
      '',
      '> A thoughtful quote',
      '',
      '```ts',
      'const answer = 42;',
      '```',
      '',
      '| Col A | Col B |',
      '| ----- | ----- |',
      '| 1     | 2     |',
    ].join('\n');

    render(<MarkdownView content={content} />);

    expect(screen.getByRole('heading', { name: 'Main Heading', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('bold').tagName).toBe('STRONG');
    expect(screen.getByText('italic').tagName).toBe('EM');
    expect(screen.getByText('inline code').tagName).toBe('CODE');
    expect(screen.getByText('Bullet one')).toBeInTheDocument();
    expect(screen.getByText('Completed task')).toBeInTheDocument();
    expect(screen.getByText('Numbered one')).toBeInTheDocument();
    expect(screen.getByText('A thoughtful quote')).toBeInTheDocument();
    expect(screen.getByText('const answer = 42;')).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('displays raw HTML / script payloads safely as text without executing or injecting DOM nodes', () => {
    const malicious =
      'Test <script>window.__xss = true;</script> and <img src="x" onerror="alert(1)" /> and <iframe src="https://evil.test"></iframe>';

    const { container } = render(<MarkdownView content={malicious} />);

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByText(/<script>window\.__xss = true;<\/script>/)).toBeInTheDocument();
    expect(screen.getByText(/<img src="x" onerror="alert\(1\)" \/>/)).toBeInTheDocument();
  });

  it('blocks unsafe URL schemes (javascript:, data:, vbscript:, protocol-relative)', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('java\tscript:alert(1)')).toBe('');
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeUrl('vbscript:msgbox(1)')).toBe('');
    expect(sanitizeUrl('//evil.example/phish')).toBe('');
    expect(sanitizeUrl('https://example.com/docs')).toBe('https://example.com/docs');
    expect(sanitizeUrl('http://localhost:5173')).toBe('http://localhost:5173/');
    expect(sanitizeUrl('mailto:student@example.edu')).toBe('mailto:student@example.edu');
    expect(sanitizeUrl('#section-1')).toBe('#section-1');

    const content =
      '[Click bad](javascript:alert(1)) and [Safe link](https://example.com)';
    const { container } = render(<MarkdownView content={content} />);

    expect(screen.getByText('Click bad').tagName).toBe('SPAN');
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull();

    const safeAnchor = screen.getByRole('link', { name: 'Safe link' });
    expect(safeAnchor).toHaveAttribute('href', 'https://example.com/');
    expect(safeAnchor).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
