import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Maximize2,
  Minus,
  PanelTopOpen,
  Plus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useEditorStore } from '@/store/useEditorStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

/**
 * Floating compact HUD displayed only when Focus Mode hides all menus and panels,
 * allowing effortless page browsing, zoom, preview toggles, and one-click restore.
 */
export function FocusModeHud() {
  const pages = useEditorStore((s) => s.pages);
  const activePageId = useEditorStore((s) => s.activePageId);
  const selectPage = useEditorStore((s) => s.selectPage);
  const zoom = useEditorStore((s) => s.zoom);
  const zoomBy = useEditorStore((s) => s.zoomBy);
  const setZoomLevel = useEditorStore((s) => s.setZoomLevel);
  const fitView = useEditorStore((s) => s.fitView);
  const spreadMode = useEditorStore((s) => s.spreadMode);
  const showMargins = useEditorStore((s) => s.showMargins);
  const toggleSpreadMode = useEditorStore((s) => s.toggleSpreadMode);
  const toggleShowMargins = useEditorStore((s) => s.toggleShowMargins);
  const setFocusMode = useWorkspaceStore((s) => s.setFocusMode);

  const activeIndex = pages.findIndex((p) => p.id === activePageId);
  const activeBookPage = activeIndex >= 0 ? pages[activeIndex] : null;
  const canPrev = activeIndex > 0;
  const canNext = activeIndex >= 0 && activeIndex < pages.length - 1;

  return (
    <div
      role="toolbar"
      aria-label="Kontrol Mode Fokus"
      className="fixed bottom-4 left-1/2 z-40 flex h-9 -translate-x-1/2 items-center gap-1 rounded-xl border border-border/90 bg-panel/92 px-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.35)] backdrop-blur-md dark:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.7)]"
    >
      {/* Page navigation */}
      <div className="flex items-center gap-0.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={!canPrev}
              aria-label="Halaman sebelumnya"
              onClick={() => canPrev && selectPage(pages[activeIndex - 1].id)}
              className="size-6 text-muted-foreground hover:text-foreground"
            >
              <ChevronLeft className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Halaman sebelumnya</TooltipContent>
        </Tooltip>

        <span className="min-w-16 px-1 text-center font-mono text-[10.5px] font-medium tabular-nums text-foreground/90 whitespace-nowrap">
          {activeBookPage
            ? `Hal. ${activeBookPage.displayPageNumber || activeIndex + 1} / ${pages.length}`
            : `— / ${pages.length}`}
        </span>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={!canNext}
              aria-label="Halaman berikutnya"
              onClick={() => canNext && selectPage(pages[activeIndex + 1].id)}
              className="size-6 text-muted-foreground hover:text-foreground"
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Halaman berikutnya</TooltipContent>
        </Tooltip>
      </div>

      <span aria-hidden="true" className="h-4 w-px bg-border/80" />

      {/* Zoom controls */}
      <div className="flex items-center gap-0.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Zoom out"
              onClick={() => zoomBy(1 / 1.2)}
              className="size-6 text-muted-foreground hover:text-foreground"
            >
              <Minus className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom out (Ctrl+-)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="xs"
              aria-label="Reset zoom ke 100%"
              onClick={() => setZoomLevel(1)}
              className="h-6 min-w-11 px-1.5 font-mono text-[10.5px] tabular-nums text-foreground/90"
            >
              {Math.round(zoom * 100)}%
            </Button>
          </TooltipTrigger>
          <TooltipContent>Ukuran asli (100%)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Zoom in"
              onClick={() => zoomBy(1.2)}
              className="size-6 text-muted-foreground hover:text-foreground"
            >
              <Plus className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom in (Ctrl++)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Fit ke layar"
              onClick={fitView}
              className="size-6 text-muted-foreground hover:text-foreground"
            >
              <Maximize2 className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Fit ke layar (Ctrl+0)</TooltipContent>
        </Tooltip>
      </div>

      <span aria-hidden="true" className="h-4 w-px bg-border/80" />

      {/* Quick reading toggles */}
      <div className="flex items-center gap-0.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Mode Spread (2 halaman)"
              aria-pressed={spreadMode}
              onClick={toggleSpreadMode}
              className={`size-6 ${
                spreadMode
                  ? 'bg-primary/18 text-primary hover:bg-primary/25 hover:text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <BookOpen className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Mode Spread (2 halaman)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={showMargins ? 'Sembunyikan garis margin' : 'Tampilkan garis margin'}
              aria-pressed={!showMargins}
              onClick={toggleShowMargins}
              className={`size-6 ${
                !showMargins
                  ? 'bg-primary/18 text-primary hover:bg-primary/25 hover:text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {showMargins ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {showMargins ? 'Sembunyikan garis margin' : 'Tampilkan garis margin'}
          </TooltipContent>
        </Tooltip>
      </div>

      <span aria-hidden="true" className="h-4 w-px bg-border/80" />

      {/* Exit Focus Mode */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="default"
            size="xs"
            onClick={() => setFocusMode(false)}
            className="h-6 gap-1.5 rounded-lg px-2.5 text-[11px] font-medium"
          >
            <PanelTopOpen className="size-3.5" />
            <span>Tampilkan Menu</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <span>Tampilkan kembali semua panel & menu</span>
          <kbd className="rounded border border-border/80 bg-muted/70 px-1 py-px font-mono text-[9.5px] text-muted-foreground">
            Ctrl+\
          </kbd>
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
