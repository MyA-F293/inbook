import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BookDown,
  BookOpen,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Eye,
  FileImage,
  FilePlus,
  FileSpreadsheet,
  FileText,
  FileUp,
  FolderOpen,
  Magnet,
  Maximize,
  Maximize2,
  Monitor,
  Moon,
  PanelBottom,
  PanelLeft,
  PanelRight,
  PanelTop,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Scan,
  Settings2,
  Sun,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useRef } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from '@/components/ui/menubar';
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
  downloadProjectJson,
  parseAndValidateProjectJson,
  serializeProjectFile,
} from '@/lib/projectPersistence';
import { importSpreadsheetFile } from '@/lib/spreadsheetImport';
import { syncAllApiTables } from '@/lib/syncAllTables';
import { useEditorStore } from '@/store/useEditorStore';
import {
  useThemeStore,
  type ThemePreference,
} from '@/store/useThemeStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

function BrandMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="size-5 shrink-0"
    >
      <rect
        width="24"
        height="24"
        rx="6"
        className="fill-primary/15 stroke-primary/40"
        strokeWidth="1.25"
      />
      <path
        d="M5.5 7C5.5 6.44772 5.94772 6 6.5 6H11.25V18H6.5C5.94772 18 5.5 17.5523 5.5 17V7Z"
        className="fill-primary"
      />
      <path
        d="M12.75 6H17.5C18.0523 6 18.5 6.44772 18.5 7V17C18.5 17.5523 18.0523 18 17.5 18H12.75V6Z"
        className="fill-foreground/85"
      />
      <rect x="14.25" y="8.5" width="2.75" height="1.25" rx="0.625" className="fill-background/80" />
      <rect x="14.25" y="11" width="2.75" height="1.25" rx="0.625" className="fill-background/55" />
      <rect x="14.25" y="13.5" width="2" height="1.25" rx="0.625" className="fill-background/40" />
    </svg>
  );
}

export function MenuBar() {
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);
  const hasClipboard = useEditorStore((s) => s.clipboard !== null);
  const spreadMode = useEditorStore((s) => s.spreadMode);
  const showMargins = useEditorStore((s) => s.showMargins);
  const snapEnabled = useEditorStore((s) => s.snapEnabled);
  const projectTitle = useEditorStore((s) => s.projectSettings.titleId);
  const themePreference = useThemeStore((s) => s.preference);
  const setThemePreference = useThemeStore((s) => s.setPreference);
  const showLeftPanel = useWorkspaceStore((s) => s.showLeftPanel);
  const showInspector = useWorkspaceStore((s) => s.showInspector);
  const showToolbar = useWorkspaceStore((s) => s.showToolbar);
  const showStatusBar = useWorkspaceStore((s) => s.showStatusBar);
  const focusMode = useWorkspaceStore((s) => s.focusMode);
  const toggleLeftPanel = useWorkspaceStore((s) => s.toggleLeftPanel);
  const toggleInspector = useWorkspaceStore((s) => s.toggleInspector);
  const toggleToolbar = useWorkspaceStore((s) => s.toggleToolbar);
  const toggleStatusBar = useWorkspaceStore((s) => s.toggleStatusBar);
  const toggleFocusMode = useWorkspaceStore((s) => s.toggleFocusMode);
  const showAllPanels = useWorkspaceStore((s) => s.showAllPanels);
  const anyPanelHidden =
    !showLeftPanel || !showInspector || !showToolbar || !showStatusBar || focusMode;
  const selected = useEditorStore(
    (s) => s.page.elements.find((el) => el.id === s.selectedId) ?? null,
  );

  const ThemeIcon =
    themePreference === 'light'
      ? Sun
      : themePreference === 'system'
        ? Monitor
        : Moon;

  const themeLabel =
    themePreference === 'light'
      ? 'Tema: Terang'
      : themePreference === 'system'
        ? 'Tema: Ikuti Sistem'
        : 'Tema: Gelap';

  const projectFileInputRef = useRef<HTMLInputElement>(null);
  const spreadsheetInputRef = useRef<HTMLInputElement>(null);

  const run = (fn: () => void) => () => fn();

  const align = (value: 'left' | 'center' | 'right') => {
    const state = useEditorStore.getState();
    if (state.selectedId) {
      state.updateElement(state.selectedId, { align: value } as never);
    }
  };

  const handleSaveProject = () => {
    const state = useEditorStore.getState();
    const project = serializeProjectFile({
      projectSettings: state.projectSettings,
      pages: state.pages,
      masterPages: state.masterPages,
      activePageId: state.activePageId,
    });
    const filename = downloadProjectJson(project);
    state.showToast(`Proyek disimpan ke ${filename}`, 'success');
  };

  const handleOpenProject = async (file: File | undefined) => {
    if (!file) return;
    const state = useEditorStore.getState();
    try {
      const text = await file.text();
      const project = parseAndValidateProjectJson(text);
      state.loadProject(project);
    } catch (error) {
      state.showToast(
        error instanceof Error ? error.message : 'Gagal membuka file proyek.',
        'error',
      );
    }
  };

  const handleImportSpreadsheet = async (file: File | undefined) => {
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
        error instanceof Error ? error.message : 'Gagal mengimpor file tabel.',
        'error',
      );
    }
  };

  return (
    <Menubar className="shrink-0 justify-between">
      <div className="flex items-center gap-0.5">
        <div className="mr-1.5 flex items-center gap-2 border-r border-border/80 pr-3 pl-0.5">
          <BrandMark />
          <span className="text-[12.5px] font-semibold tracking-tight text-foreground whitespace-nowrap">
            inbook
          </span>
        </div>

        <MenubarMenu>
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onSelect={run(() => useEditorStore.getState().resetProject())}>
              <FilePlus /> Proyek Baru
            </MenubarItem>
            <MenubarItem onSelect={() => projectFileInputRef.current?.click()}>
              <FolderOpen /> Buka Proyek (.inbook.json)
            </MenubarItem>
            <MenubarItem onSelect={handleSaveProject}>
              <Save /> Simpan Proyek (.inbook.json)
              <MenubarShortcut>Ctrl+S</MenubarShortcut>
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem
              onSelect={run(() =>
                useEditorStore.getState().openImportPublication(),
              )}
            >
              <FileUp /> Impor Publikasi (PDF / Word / Teks)...
              <MenubarShortcut>Ctrl+I</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onSelect={() => spreadsheetInputRef.current?.click()}>
              <FileSpreadsheet /> Impor Tabel CSV / Excel...
            </MenubarItem>
            <MenubarItem onSelect={() => void syncAllApiTables()}>
              <RefreshCw /> Sinkronkan Semua Tabel API
            </MenubarItem>
            <MenubarItem onSelect={run(() => useEditorStore.getState().openSettings())}>
              <Settings2 /> Pengaturan Buku & API...
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem onSelect={() => void exportPagePNG()}>
              <FileImage /> Ekspor PNG (3×)
              <MenubarShortcut>Ctrl+Shift+E</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onSelect={() => void exportPagePDF()}>
              <FileText /> Ekspor PDF Halaman Ini (B5)
              <MenubarShortcut>Ctrl+Shift+P</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onSelect={() => void exportBookPDF()}>
              <BookDown /> Ekspor PDF Semua Halaman (B5)
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger>Edit</MenubarTrigger>
          <MenubarContent>
            <MenubarItem
              disabled={!canUndo}
              onSelect={run(() => useEditorStore.getState().undo())}
            >
              <Undo2 /> Undo
              <MenubarShortcut>Ctrl+Z</MenubarShortcut>
            </MenubarItem>
            <MenubarItem
              disabled={!canRedo}
              onSelect={run(() => useEditorStore.getState().redo())}
            >
              <Redo2 /> Redo
              <MenubarShortcut>Ctrl+Shift+Z</MenubarShortcut>
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem
              disabled={!selected}
              onSelect={run(() => {
                const { selectedId, copyElement } = useEditorStore.getState();
                if (selectedId) copyElement(selectedId);
              })}
            >
              <Copy /> Salin Objek
              <MenubarShortcut>Ctrl+C</MenubarShortcut>
            </MenubarItem>
            <MenubarItem
              disabled={!hasClipboard}
              onSelect={run(() => useEditorStore.getState().pasteElement())}
            >
              <ClipboardPaste /> Tempel Objek
              <MenubarShortcut>Ctrl+V</MenubarShortcut>
            </MenubarItem>
            <MenubarItem
              disabled={!selected}
              onSelect={run(() => {
                const { selectedId, duplicateElement } = useEditorStore.getState();
                if (selectedId) duplicateElement(selectedId);
              })}
            >
              <CopyPlus /> Duplikat Objek
              <MenubarShortcut>Ctrl+D</MenubarShortcut>
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem
              disabled={!selected}
              onSelect={run(() => {
                const { selectedId, removeElement } = useEditorStore.getState();
                if (selectedId) removeElement(selectedId);
              })}
              className="text-destructive focus:text-destructive [&_svg]:text-destructive/80"
            >
              <Trash2 /> Hapus Objek
              <MenubarShortcut>Del</MenubarShortcut>
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onSelect={run(() => useEditorStore.getState().zoomBy(1.2))}>
              <ZoomIn /> Zoom In
              <MenubarShortcut>Ctrl++</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onSelect={run(() => useEditorStore.getState().zoomBy(1 / 1.2))}>
              <ZoomOut /> Zoom Out
              <MenubarShortcut>Ctrl+-</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onSelect={run(() => useEditorStore.getState().setZoomLevel(1))}>
              <Scan /> Ukuran Asli (100%)
            </MenubarItem>
            <MenubarItem onSelect={run(() => useEditorStore.getState().fitView())}>
              <Maximize2 /> Fit ke Layar
              <MenubarShortcut>Ctrl+0</MenubarShortcut>
            </MenubarItem>
            <MenubarSeparator />
            <MenubarCheckboxItem
              checked={spreadMode}
              onCheckedChange={() => useEditorStore.getState().toggleSpreadMode()}
            >
              <BookOpen /> Tampilan Spread (2 Halaman)
            </MenubarCheckboxItem>
            <MenubarCheckboxItem
              checked={showMargins}
              onCheckedChange={() => useEditorStore.getState().toggleShowMargins()}
            >
              <Eye /> Tampilkan Garis Margin
            </MenubarCheckboxItem>
            <MenubarCheckboxItem
              checked={snapEnabled}
              onCheckedChange={() => useEditorStore.getState().toggleSnapEnabled()}
            >
              <Magnet /> Smart Snap Guides
            </MenubarCheckboxItem>
            <MenubarSeparator />
            <MenubarCheckboxItem
              checked={showLeftPanel}
              onCheckedChange={toggleLeftPanel}
            >
              <PanelLeft /> Panel Kiri
              <MenubarShortcut>Ctrl+B</MenubarShortcut>
            </MenubarCheckboxItem>
            <MenubarCheckboxItem
              checked={showInspector}
              onCheckedChange={toggleInspector}
            >
              <PanelRight /> Panel Inspektor
              <MenubarShortcut>Alt+2</MenubarShortcut>
            </MenubarCheckboxItem>
            <MenubarCheckboxItem
              checked={showToolbar}
              onCheckedChange={toggleToolbar}
            >
              <PanelTop /> Toolbar Alat
              <MenubarShortcut>Alt+T</MenubarShortcut>
            </MenubarCheckboxItem>
            <MenubarCheckboxItem
              checked={showStatusBar}
              onCheckedChange={toggleStatusBar}
            >
              <PanelBottom /> Bar Status
            </MenubarCheckboxItem>
            <MenubarItem onSelect={toggleFocusMode}>
              <Maximize /> Mode Fokus (Sembunyikan Semua)
              <MenubarShortcut>Ctrl+\</MenubarShortcut>
            </MenubarItem>
            {anyPanelHidden && (
              <MenubarItem onSelect={showAllPanels}>
                <RotateCcw /> Tampilkan Semua Panel
              </MenubarItem>
            )}
            <MenubarSeparator />
            <MenubarSub>
              <MenubarSubTrigger>
                <ThemeIcon /> Tema Tampilan
              </MenubarSubTrigger>
              <MenubarSubContent>
                <MenubarRadioGroup
                  value={themePreference}
                  onValueChange={(value) =>
                    setThemePreference(value as ThemePreference)
                  }
                >
                  <MenubarRadioItem value="dark">
                    <Moon /> Gelap
                  </MenubarRadioItem>
                  <MenubarRadioItem value="light">
                    <Sun /> Terang
                  </MenubarRadioItem>
                  <MenubarRadioItem value="system">
                    <Monitor /> Ikuti Sistem
                  </MenubarRadioItem>
                </MenubarRadioGroup>
              </MenubarSubContent>
            </MenubarSub>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger>Object</MenubarTrigger>
          <MenubarContent>
            <MenubarItem
              disabled={!selected}
              onSelect={run(() => {
                const { selectedId, moveLayer } = useEditorStore.getState();
                if (selectedId) moveLayer(selectedId, 'up');
              })}
            >
              <ArrowUp /> Naikkan Lapisan
              <MenubarShortcut>Ctrl+]</MenubarShortcut>
            </MenubarItem>
            <MenubarItem
              disabled={!selected}
              onSelect={run(() => {
                const { selectedId, moveLayer } = useEditorStore.getState();
                if (selectedId) moveLayer(selectedId, 'down');
              })}
            >
              <ArrowDown /> Turunkan Lapisan
              <MenubarShortcut>Ctrl+[</MenubarShortcut>
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem
              disabled={!selected}
              onSelect={run(() => {
                const { selectedId, duplicateElement } = useEditorStore.getState();
                if (selectedId) duplicateElement(selectedId);
              })}
            >
              <CopyPlus /> Duplikat Objek
              <MenubarShortcut>Ctrl+D</MenubarShortcut>
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger>Type</MenubarTrigger>
          <MenubarContent>
            <MenubarItem
              disabled={selected?.type !== 'text'}
              onSelect={run(() => align('left'))}
            >
              <AlignLeft /> Rata Kiri
            </MenubarItem>
            <MenubarItem
              disabled={selected?.type !== 'text'}
              onSelect={run(() => align('center'))}
            >
              <AlignCenter /> Rata Tengah
            </MenubarItem>
            <MenubarItem
              disabled={selected?.type !== 'text'}
              onSelect={run(() => align('right'))}
            >
              <AlignRight /> Rata Kanan
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </div>

      <div className="flex min-w-0 items-center gap-1.5 pr-1">
        <button
          type="button"
          onClick={() => useEditorStore.getState().openSettings()}
          title="Buka Pengaturan Publikasi & API"
          className="hidden min-w-0 items-center gap-2 rounded-md px-2 py-1 font-mono text-[10.5px] tabular-nums text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground whitespace-nowrap md:flex"
        >
          <span className="max-w-36 truncate font-sans text-[11px] font-medium text-foreground/80 lg:max-w-48">
            {projectTitle}
          </span>
          <span aria-hidden="true" className="hidden text-border xl:inline">·</span>
          <span className="hidden xl:inline">B5 BPS</span>
          <span aria-hidden="true" className="hidden text-border 2xl:inline">·</span>
          <span className="hidden 2xl:inline">176 × 250 mm</span>
        </button>

        <span aria-hidden="true" className="hidden h-4 w-px bg-border/80 md:block" />

        <div
          className="flex items-center gap-0.5"
          role="group"
          aria-label="Tampilkan atau sembunyikan panel"
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={toggleLeftPanel}
                aria-pressed={showLeftPanel}
                aria-label={showLeftPanel ? 'Sembunyikan panel kiri' : 'Tampilkan panel kiri'}
                className={`grid size-7 shrink-0 place-items-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                  showLeftPanel
                    ? 'bg-primary/14 text-primary hover:bg-primary/22'
                    : 'text-muted-foreground hover:bg-accent/80 hover:text-foreground'
                }`}
              >
                <PanelLeft className="size-3.5 stroke-[1.75]" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <span>{showLeftPanel ? 'Sembunyikan panel kiri' : 'Tampilkan panel kiri'}</span>
              <kbd className="rounded border border-border/80 bg-muted/70 px-1 py-px font-mono text-[9.5px] text-muted-foreground">
                Ctrl+B
              </kbd>
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={toggleToolbar}
                aria-pressed={showToolbar}
                aria-label={showToolbar ? 'Sembunyikan toolbar' : 'Tampilkan toolbar'}
                className={`grid size-7 shrink-0 place-items-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                  showToolbar
                    ? 'bg-primary/14 text-primary hover:bg-primary/22'
                    : 'text-muted-foreground hover:bg-accent/80 hover:text-foreground'
                }`}
              >
                <PanelTop className="size-3.5 stroke-[1.75]" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <span>{showToolbar ? 'Sembunyikan toolbar' : 'Tampilkan toolbar'}</span>
              <kbd className="rounded border border-border/80 bg-muted/70 px-1 py-px font-mono text-[9.5px] text-muted-foreground">
                Alt+T
              </kbd>
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={toggleInspector}
                aria-pressed={showInspector}
                aria-label={showInspector ? 'Sembunyikan inspektor' : 'Tampilkan inspektor'}
                className={`grid size-7 shrink-0 place-items-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                  showInspector
                    ? 'bg-primary/14 text-primary hover:bg-primary/22'
                    : 'text-muted-foreground hover:bg-accent/80 hover:text-foreground'
                }`}
              >
                <PanelRight className="size-3.5 stroke-[1.75]" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <span>{showInspector ? 'Sembunyikan inspektor' : 'Tampilkan inspektor'}</span>
              <kbd className="rounded border border-border/80 bg-muted/70 px-1 py-px font-mono text-[9.5px] text-muted-foreground">
                Alt+2
              </kbd>
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={toggleFocusMode}
                aria-label="Mode Fokus — sembunyikan semua menu"
                className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <Maximize className="size-3.5 stroke-[1.75]" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <span>Mode Fokus (sembunyikan semua menu)</span>
              <kbd className="rounded border border-border/80 bg-muted/70 px-1 py-px font-mono text-[9.5px] text-muted-foreground">
                Ctrl+\
              </kbd>
            </TooltipContent>
          </Tooltip>
        </div>

        <span aria-hidden="true" className="h-4 w-px bg-border/80" />

        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={themeLabel}
                  className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <ThemeIcon className="size-3.5 stroke-[1.75]" />
                </button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>{themeLabel}</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end" className="min-w-40">
            <DropdownMenuLabel>Tema Tampilan</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup
              value={themePreference}
              onValueChange={(value) =>
                setThemePreference(value as ThemePreference)
              }
            >
              <DropdownMenuRadioItem value="dark">
                <Moon /> Gelap
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="light">
                <Sun /> Terang
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system">
                <Monitor /> Ikuti Sistem
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <input
        ref={projectFileInputRef}
        type="file"
        accept=".json,.inbook.json,application/json"
        hidden
        onChange={(e) => {
          void handleOpenProject(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={spreadsheetInputRef}
        type="file"
        accept=".csv,.xlsx,.xls"
        hidden
        onChange={(e) => {
          void handleImportSpreadsheet(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </Menubar>
  );
}
