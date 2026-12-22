import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5EEDC] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl border border-[#741F36]/45 bg-white p-8 space-y-4 shadow-sm">
            <div className="flex items-center gap-3 text-[#741F36]">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <h1 className="hc-title-subsection">
                Something interrupted the workspace
              </h1>
            </div>
            <p className="hc-body text-[#57534E]">
              An unexpected error interrupted this view. Your saved records remain safe.
            </p>
            <pre className="rounded-xl bg-[#FAF6EC] border border-[#C6A04A]/50 p-3.5 text-[15px] text-[#741F36] overflow-x-auto whitespace-pre-wrap font-mono-tabular">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="hc-btn-primary"
            >
              <RotateCcw className="h-4 w-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
