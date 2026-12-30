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

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const raw = error instanceof Error ? error.message : String(error);
    let friendly = 'Terjadi gangguan saat memuat aplikasi.';
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed.error && parsed.operationType) {
        friendly = `Akses data cloud gagal (${parsed.operationType} ${parsed.path ?? ''}): ${parsed.error}`;
      }
    } catch {
      if (raw && raw.length < 240) friendly = raw;
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: unknown): void {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] dark:bg-[#0B0C0E] px-4 py-10">
          <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] dark:border-[#262A31] bg-white dark:bg-[#14171C] p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#C80405] dark:text-[#FF4D4F]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-bold">Aplikasi Mengalami Kendala</h1>
            </div>
            <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full h-11 rounded-xl bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Muat Ulang Aplikasi</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
