import {
  BarChart3,
  BookDown,
  BookOpen,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  FileImage,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FileUp,
  ImagePlus,
  Magnet,
  Maximize2,
  Redo2,
  RefreshCw,
  Settings2,
  Square,
  Table2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  exportBookPDF,
  exportPagePDF,
  exportPagePNG,
} from '@/lib/exportActions';
import {
  createImageElement,
  createRectElement,
  createTextElement,
} from '@/lib/factory';
import { importSpreadsheetFile } from '@/lib/spreadsheetImport';
import { syncAllApiTables } from '@/lib/syncAllTables';
import { useEditorStore } from '@/store/useEditorStore';

function ToolButton({
  label,
  shortcut,
  onClick,
  disabled,
  active,
  children,
}: {
  label: string;
  shortcut?: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          aria-pressed={active}
          onClick={onClick}
          disabled={disabled}
          className={`size-[26px] rounded-[5px] [&_svg]:size-[14px] ${
            active
              ? 'bg-primary/18 text-primary hover:bg-primary/25 hover:text-primary'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground'
          }`}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <span>{label}</span>
        {shortcut && (
          <kbd className="rounded border border-border/80 bg-muted/70 px-1 py-px font-mono text-[9.5px] text-muted-foreground">
            {shortcut}
          </kbd>
        )}
      </TooltipContent>
    </Tooltip>
  );
}

function ToolGroup({ children }: { children: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-border/70 bg-background/55 p-0.5">
      {children}
    </div>
  );
}

export function ToolStrip() {
  const [syncingAll, setSyncingAll] = useState(false);

  const addElement = useEditorStore((s) => s.addElement);
  const addBookPage = useEditorStore((s) => s.addBookPage);
  const addPageBlock = useEditorStore((s) => s.addPageBlock);
  const openSettings = useEditorStore((s) => s.openSettings);
  const openGlobalDatasetCatalog = useEditorStore(
    (s) => s.openGlobalDatasetCatalog,
  );
  const openImportPublication = useEditorStore((s) => s.openImportPublication);
  const spreadMode = useEditorStore((s) => s.spreadMode);
  const showMargins = useEditorStore((s) => s.showMargins);
  const snapEnabled = useEditorStore((s) => s.snapEnabled);
  const toggleSpreadMode = useEditorStore((s) => s.toggleSpreadMode);
  const toggleShowMargins = useEditorStore((s) => s.toggleShowMargins);
  const toggleSnapEnabled = useEditorStore((s) => s.toggleSnapEnabled);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);
  const zoom = useEditorStore((s) => s.zoom);
  const zoomBy = useEditorStore((s) => s.zoomBy);
  const fitView = useEditorStore((s) => s.fitView);
  const setZoomLevel = useEditorStore((s) => s.setZoomLevel);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const spreadsheetInputRef = useRef<HTMLInputElement>(null);

  const addText = () =>
    addElement(createTextElement(useEditorStore.getState().page));
  const addRect = () =>
    addElement(createRectElement(useEditorStore.getState().page));

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onload = () => {
        addElement(
          createImageElement(
            useEditorStore.getState().page,
            src,
            img.naturalWidth,
            img.naturalHeight,
          ),
        );
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const handleSpreadsheetImport = async (file: File | undefined) => {
    if (!file) return;
    const state = useEditorStore.getState();
    try {
      const table = await importSpreadsheetFile(file);
      state.insertTableBlock(table);
      state.showToast(
        `Tabel "${table.titleId}" (${table.rows.length} baris) berhasil diimpor.`,
        'success',
      );
    } catch (error) {
      state.showToast(
        error instanceof Error ? error.message : 'Gagal mengimpor file spreadsheet.',
        'error',
      );
    }
  };

  const handleSyncAll = async () => {
    if (syncingAll) return;
    setSyncingAll(true);
    try {
      await syncAllApiTables();
    } finally {
      setSyncingAll(false);
    }
  };

  return (
    <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border bg-panel px-2">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ToolGroup>
        <ToolButton label="Undo" shortcut="Ctrl+Z" onClick={undo} disabled={!canUndo}>
          <Undo2 />
        </ToolButton>
        <ToolButton
          label="Redo"
          shortcut="Ctrl+Shift+Z"
          onClick={redo}
          disabled={!canRedo}
        >
          <Redo2 />
        </ToolButton>
      </ToolGroup>

      <ToolGroup>
        <ToolButton
          label="Tambah halaman"
          onClick={() => addBookPage('blank')}
        >
          <FilePlus2 />
        </ToolButton>
        <ToolButton label="Tambah teks" shortcut="T" onClick={addText}>
          <Type />
        </ToolButton>
        <ToolButton label="Tambah kotak" shortcut="R" onClick={addRect}>
          <Square />
        </ToolButton>
        <ToolButton
          label="Tambah grafik data"
          onClick={() => addPageBlock('chart')}
        >
          <BarChart3 />
        </ToolButton>
        <ToolButton
          label="Impor gambar"
          onClick={() => fileInputRef.current?.click()}
        >
          <ImagePlus />
        </ToolButton>
      </ToolGroup>

      <ToolGroup>
        <ToolButton
          label="Impor publikasi (PDF / Word / Teks)"
          shortcut="Ctrl+I"
          onClick={openImportPublication}
        >
          <FileUp />
        </ToolButton>
        <ToolButton label="Tabel API Bolata" onClick={openGlobalDatasetCatalog}>
          <Table2 />
        </ToolButton>
        <ToolButton
          label="Impor tabel CSV / Excel"
          onClick={() => spreadsheetInputRef.current?.click()}
        >
          <FileSpreadsheet />
        </ToolButton>
        <ToolButton
          label="Sinkronkan semua tabel API"
          disabled={syncingAll}
          onClick={() => void handleSyncAll()}
        >
          <RefreshCw className={syncingAll ? 'animate-spin' : ''} />
        </ToolButton>
        <ToolButton
          label="Pengaturan buku & API"
          onClick={openSettings}
        >
          <Settings2 />
        </ToolButton>
      </ToolGroup>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={spreadsheetInputRef}
        type="file"
        accept=".csv,.xlsx,.xls"
        hidden
        onChange={(e) => {
          void handleSpreadsheetImport(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <ToolGroup>
        <ToolButton
          label="Mode Spread (2 halaman berdampingan)"
          active={spreadMode}
          onClick={toggleSpreadMode}
        >
          <BookOpen />
        </ToolButton>
        <ToolButton
          label={showMargins ? 'Mode pratinjau cetak (sembunyikan margin)' : 'Tampilkan garis margin'}
          active={!showMargins}
          onClick={toggleShowMargins}
        >
          {showMargins ? <Eye /> : <EyeOff />}
        </ToolButton>
        <ToolButton
          label={snapEnabled ? 'Smart Snap Guides aktif' : 'Aktifkan Smart Snap Guides'}
          active={snapEnabled}
          onClick={toggleSnapEnabled}
        >
          <Magnet />
        </ToolButton>
      </ToolGroup>

      <ToolGroup>
        <ToolButton label="Zoom out" shortcut="Ctrl+-" onClick={() => zoomBy(1 / 1.2)}>
          <ZoomOut />
        </ToolButton>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="xs"
              className="h-[26px] min-w-12 justify-center gap-0.5 rounded-[5px] px-1.5 font-mono text-[10.5px] tabular-nums text-foreground/85 hover:bg-accent hover:text-foreground"
            >
              <span>{Math.round(zoom * 100)}%</span>
              <ChevronDown className="size-3 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>Tingkat Zoom</DropdownMenuLabel>
            {[0.5, 0.75, 1, 1.5, 2].map((level) => (
              <DropdownMenuItem
                key={level}
                onSelect={() => setZoomLevel(level)}
                className="font-mono tabular-nums"
              >
                {Math.round(level * 100)}%
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={fitView}>
              <Maximize2 /> Fit ke Layar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <ToolButton label="Zoom in" shortcut="Ctrl++" onClick={() => zoomBy(1.2)}>
          <ZoomIn />
        </ToolButton>
        <ToolButton label="Fit ke layar" shortcut="Ctrl+0" onClick={fitView}>
          <Maximize2 />
        </ToolButton>
      </ToolGroup>
      </div>

      <div className="flex shrink-0 items-center border-l border-border/70 pl-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="default" className="h-7 shrink-0 gap-1.5 px-2.5">
              <Download className="size-3.5" />
              <span>Ekspor</span>
              <ChevronDown className="size-3 opacity-80" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => void exportPagePNG()}>
              <FileImage /> Ekspor PNG (3×)
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void exportPagePDF()}>
              <FileText /> Ekspor PDF Halaman Ini (B5)
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void exportBookPDF()}>
              <BookDown /> Ekspor PDF Semua Halaman (B5)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
