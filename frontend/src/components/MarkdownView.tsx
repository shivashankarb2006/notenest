import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { sanitizeUrl } from '../utils/markdown';

interface MarkdownViewProps {
  content: string;
  compact?: boolean;
}

const markdownComponents: Components = {
  a({ href, children }) {
    const safeHref = sanitizeUrl(href ?? '');
    if (!safeHref) {
      return (
        <span
          className="md-unsafe-link"
          title="Potentially unsafe link was blocked for your security"
        >
          {children}
        </span>
      );
    }

    const isAnchor = safeHref.startsWith('#');
    return (
      <a
        href={safeHref}
        target={isAnchor ? undefined : '_blank'}
        rel={isAnchor ? undefined : 'noopener noreferrer'}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </a>
    );
  },
  img({ alt }) {
    // Disallow arbitrary external image tracking/injection; render descriptive alt text safely.
    return <span className="md-blocked-media">[Image: {alt || 'image'}]</span>;
  },
  input({ type, checked }) {
    if (type === 'checkbox') {
      return (
        <input
          type="checkbox"
          checked={Boolean(checked)}
          readOnly
          disabled
          aria-label={checked ? 'Completed task' : 'Incomplete task'}
          className="md-checkbox"
        />
      );
    }
    return null;
  },
};

export function MarkdownView({ content, compact = false }: MarkdownViewProps) {
  if (!content.trim()) {
    return (
      <p className="md-empty-text">
        {compact ? 'No additional content.' : 'Nothing to preview yet. Switch to Edit mode and start writing in Markdown.'}
      </p>
    );
  }

  return (
    <div className={`markdown-body ${compact ? 'markdown-compact' : ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={(url) => sanitizeUrl(url)}
        skipHtml={false}
        components={markdownComponents}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
