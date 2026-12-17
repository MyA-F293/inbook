import { FileText, LayoutTemplate, Maximize2, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useEditorStore } from '@/store/useEditorStore';
import { B5_BPS } from '@/types/document';

export function StatusBar() {
  const page = useEditorStore((s) => s.page);
  const pages = useEditorStore((s) => s.pages);
  const masterPages = useEditorStore((s) => s.masterPages);
  const activePageId = useEditorStore((s) => s.activePageId);
  const editingMasterId = useEditorStore((s) => s.editingMasterId);
  const zoom = useEditorStore((s) => s.zoom);
  const selectedId = useEditorStore((s) => s.selectedId);
  const zoomBy = useEditorStore((s) => s.zoomBy);
  const setZoomLevel = useEditorStore((s) => s.setZoomLevel);
  const fitView = useEditorStore((s) => s.fitView);
  const selected = page.elements.find((el) => el.id === selectedId);
  const activeBookPage = pages.find((bookPage) => bookPage.id === activePageId);
  const editingMaster = masterPages.find((master) => master.id === editingMasterId);
  const isB5 = page.width === B5_BPS.width && page.height === B5_BPS.height;

  return (
    <footer className="flex h-7 shrink-0 items-center gap-2 border-t border-border bg-panel px-3 text-[10.5px] text-muted-foreground">
      <span className="flex items-center gap-1.5 whitespace-nowrap text-foreground/85">
        {editingMaster ? (
          <LayoutTemplate className="size-3.5 stroke-[1.75] text-primary" />
        ) : (
          <FileText className="size-3.5 stroke-[1.75] text-muted-foreground" />
        )}
        <span className="font-medium">
          {editingMaster
            ? `Master ${editingMaster.prefix}`
            : `Halaman ${
                activeBookPage
                  ? activeBookPage.displayPageNumber ||
                    String(activeBookPage.pageIndex + 1)
                  : '—'
              } / ${pages.length}`}
        </span>
      </span>

      <span aria-hidden="true" className="text-border">·</span>

      <span className="font-mono text-[10px] tabular-nums whitespace-nowrap">
        {page.width} × {page.height} pt ({isB5 ? 'B5 BPS' : 'Kustom'})
      </span>

      <span aria-hidden="true" className="text-border">·</span>

      <span className="font-mono text-[10px] tabular-nums whitespace-nowrap">
        {page.elements.length} objek
      </span>

      <span aria-hidden="true" className="text-border">·</span>

      <span className="min-w-0 truncate text-muted-foreground">
        {selected ? `${selected.name} (${selected.type})` : 'Tidak ada seleksi'}
      </span>

      <div className="flex-1" />

      <div className="flex items-center gap-0.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              className="size-5 text-muted-foreground hover:text-foreground [&_svg]:size-3"
              onClick={() => zoomBy(1 / 1.2)}
              aria-label="Zoom out"
            >
              <Minus />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom out (Ctrl+-)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="xs"
              className="h-5 min-w-11 px-1.5 font-mono text-[10px] tabular-nums text-foreground/85 hover:text-foreground"
              onClick={() => setZoomLevel(1)}
              aria-label="Reset zoom ke 100%"
            >
              {Math.round(zoom * 100)}%
            </Button>
          </TooltipTrigger>
          <TooltipContent>Kembali ke 100%</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              className="size-5 text-muted-foreground hover:text-foreground [&_svg]:size-3"
              onClick={() => zoomBy(1.2)}
              aria-label="Zoom in"
            >
              <Plus />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom in (Ctrl++)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              className="ml-0.5 size-5 text-muted-foreground hover:text-foreground [&_svg]:size-3"
              onClick={fitView}
              aria-label="Fit ke layar"
            >
              <Maximize2 />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Fit ke layar (Ctrl+0)</TooltipContent>
        </Tooltip>
      </div>
    </footer>
  );
}
