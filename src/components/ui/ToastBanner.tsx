import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect } from 'react';
import { useEditorStore } from '@/store/useEditorStore';

const TONE_STYLE = {
  success: {
    icon: CheckCircle2,
    iconClass: 'text-emerald-600 dark:text-emerald-400',
    borderClass: 'border-emerald-600/35 dark:border-emerald-500/35',
  },
  error: {
    icon: AlertCircle,
    iconClass: 'text-destructive',
    borderClass: 'border-destructive/45',
  },
  info: {
    icon: Info,
    iconClass: 'text-primary',
    borderClass: 'border-primary/35',
  },
} as const;

export function ToastBanner() {
  const toast = useEditorStore((s) => s.toast);
  const clearToast = useEditorStore((s) => s.clearToast);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      clearToast();
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  if (!toast) return null;

  const style = TONE_STYLE[toast.tone];
  const Icon = style.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-9 z-50 flex justify-center px-4"
    >
      <div
        className={`pointer-events-auto flex max-w-md items-center gap-2.5 rounded-lg border bg-popover/95 px-3 py-2 text-xs text-popover-foreground shadow-[var(--shadow-overlay)] backdrop-blur-sm ${style.borderClass}`}
      >
        <Icon className={`size-4 shrink-0 stroke-[1.75] ${style.iconClass}`} />
        <span className="leading-snug">{toast.message}</span>
        <button
          type="button"
          onClick={clearToast}
          aria-label="Tutup notifikasi"
          className="ml-1 grid size-5 shrink-0 place-items-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
