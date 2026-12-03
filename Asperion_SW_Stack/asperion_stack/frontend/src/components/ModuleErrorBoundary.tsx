import React from 'react';

interface ModuleErrorBoundaryProps {
  resetKey: string;
  title?: string;
  retryLabel?: string;
  children: React.ReactNode;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Reusable error boundary for top-level Asperion modules and Finance sub-pages.
 * Automatically resets when `resetKey` (e.g. active module or sub-route) changes.
 */
export class ModuleErrorBoundary extends React.Component<
  ModuleErrorBoundaryProps,
  ModuleErrorBoundaryState
> {
  constructor(props: ModuleErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ModuleErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected render error',
    };
  }

  componentDidUpdate(prevProps: ModuleErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    const { title = 'Module Render Error', retryLabel = 'Retry Module', children } = this.props;
    if (this.state.hasError) {
      return (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-rose-900 space-y-3">
          <div className="font-bold text-sm flex items-center gap-2">
            <i className="fa-solid fa-triangle-exclamation text-rose-600" />
            <span>{title}</span>
          </div>
          <div className="text-xs font-mono bg-white p-3 rounded-lg border border-rose-200">
            {this.state.message}
          </div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-3.5 py-2 bg-rose-700 hover:bg-rose-600 text-white rounded-lg text-xs font-semibold"
          >
            {retryLabel}
          </button>
        </div>
      );
    }
    return children;
  }
}

export default ModuleErrorBoundary;
