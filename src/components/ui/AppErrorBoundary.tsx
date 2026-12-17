import { Component, type ErrorInfo, type ReactNode } from 'react';
import { safePersistStorage } from '@/lib/safePersistStorage';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[inbook] Uncaught render error:', error, info.componentStack);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetAndReload = async () => {
    try {
      await safePersistStorage.removeItem('inbook-editor-template-v1');
      window.localStorage.removeItem('inbook-workspace-ui');
      window.localStorage.removeItem('react-resizable-panels:inbook-layout');
    } catch {
      // Abaikan error storage pada mode privat
    }
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="flex min-h-screen w-screen items-center justify-center bg-background p-6 text-foreground">
        <div className="w-full max-w-md rounded-xl border border-border bg-panel p-5 shadow-xl">
          <h1 className="text-sm font-semibold text-foreground">
            Terjadi kendala saat memuat editor
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            {this.state.error.message ||
              'Aplikasi mengalami error tak terduga. Coba muat ulang atau bersihkan cache proyek lokal.'}
          </p>
          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent"
            >
              Muat Ulang
            </button>
            <button
              type="button"
              onClick={() => void this.handleResetAndReload()}
              className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              Bersihkan Cache &amp; Muat Ulang
            </button>
          </div>
        </div>
      </div>
    );
  }
}
