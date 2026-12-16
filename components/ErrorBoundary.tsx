import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { CopyErrorButton } from './CopyErrorButton';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an unhandled error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public render() {
    if (this.state.hasError) {
      const errorDetails = this.state.error?.message || this.props.fallbackMessage || 'Unexpected rendering error.';
      return (
        <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-rose-500/30 text-center max-w-lg mx-auto my-8 shadow-xl space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              {this.props.fallbackTitle || 'Display Notice'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {this.props.fallbackMessage || 'The view encountered an unexpected formatting issue with one of the records. Click reload to refresh the data.'}
            </p>
          </div>
          {this.state.error?.message && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-left text-[11px] font-mono text-rose-700 dark:text-rose-300 break-words">
              {this.state.error.message}
            </div>
          )}
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <CopyErrorButton errorText={errorDetails} />
            <button
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-all cursor-pointer border border-slate-200 dark:border-slate-700"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload View</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
