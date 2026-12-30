import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected interface error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[NoteNest ErrorBoundary]', error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: null });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="error-boundary-screen" role="alert">
          <div className="error-boundary-card">
            <div className="error-boundary-icon" aria-hidden="true">
              <AlertTriangle size={28} />
            </div>
            <h1>Something went wrong</h1>
            <p>
              NoteNest ran into an unexpected error while rendering the page. Your saved notes in browser storage were not deleted.
            </p>
            {this.state.errorMessage && (
              <code className="error-boundary-detail">{this.state.errorMessage}</code>
            )}
            <div className="error-boundary-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={this.handleReset}
              >
                Try Again
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => window.location.reload()}
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>Reload NoteNest</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
