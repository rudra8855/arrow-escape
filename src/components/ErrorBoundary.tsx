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
    let friendlyMessage =
      'Something interrupted the game session. Your local progress is safe.';
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
      };
      if (parsed.error && parsed.operationType) {
        friendlyMessage =
          'A cloud sync permission or connection error occurred. You can reload to continue playing safely.';
      }
    } catch {
      if (error.message && error.message.length < 180) {
        friendlyMessage = error.message;
      }
    }
    return { hasError: true, message: friendlyMessage };
  }

  componentDidCatch(error: Error) {
    console.error('Arrow Escape ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center bg-white dark:bg-[#0B1220] px-6">
          <div className="max-w-md w-full rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C33] p-8 text-center shadow-lg">
            <div className="mx-auto mb-4 h-12 w-12 rounded-2xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2">
              Arrow Escape Hit a Snag
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-11 px-6 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Reload Arrow Escape
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
