import { useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  FilePlus2,
  GripVertical,
  LayoutGrid,
  LayoutTemplate,
  List,
  MoreHorizontal,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useEditorStore } from '@/store/useEditorStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { BookOutlinePanel } from './BookOutlinePanel';
import { LayersPanel } from './LayersPanel';
import { PageBlockPalette } from './PageBlockPalette';
import { PageThumbnailPreview } from './PageThumbnailPreview';
import { TableOfContentsPanel } from './TableOfContentsPanel';

export type LeftPanelTab =
  | 'pages'
  | 'blocks'
  | 'masters'
  | 'layers'
  | 'toc'
  | 'outline';

interface LeftPanelProps {
  tab: LeftPanelTab;
}

const SectionHeader = ({
  title,
  count,
  action,
}: {
  title: string;
  count?: number;
  action?: React.ReactNode;
}) => (
  <div className="flex h-10 shrink-0 items-center justify-between gap-1 border-b border-border px-3">
    <div className="flex min-w-0 items-baseline gap-1.5">
      <h2 className="truncate text-[11.5px] font-semibold tracking-tight text-foreground">
        {title}
      </h2>
      {typeof count === 'number' && (
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
          {count}
        </span>
      )}
    </div>
    <div className="flex shrink-0 items-center gap-0.5">
      {action}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Sembunyikan panel kiri"
            className="size-6 text-muted-foreground hover:text-foreground"
            onClick={() => useWorkspaceStore.getState().setLeftPanel(false)}
          >
            <PanelLeftClose className="size-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <span>Sembunyikan panel kiri</span>
          <kbd className="rounded border border-border/80 bg-muted/70 px-1 py-px font-mono text-[9.5px] text-muted-foreground">
            Ctrl+B
          </kbd>
        </TooltipContent>
      </Tooltip>
    </div>
  </div>
);

/**
 * Panel kiri kontekstual. Navigasi antar-panel dilakukan oleh `EditorRail`
 * (rail ikon di sisi paling kiri), bukan tab di dalam panel.
 */
export function LeftPanel({ tab }: LeftPanelProps) {
  const [openPageMenuId, setOpenPageMenuId] = useState<string | null>(null);
  const [draggingPageId, setDraggingPageId] = useState<string | null>(null);
  const [dragOverPageId, setDragOverPageId] = useState<string | null>(null);
  const [renamingPageId, setRenamingPageId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const cancelRenameRef = useRef(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
  const [lastSelectedPageId, setLastSelectedPageId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [pageViewMode, setPageViewMode] = useState<'list' | 'grid'>('list');
  const [pageQuery, setPageQuery] = useState('');

  const pages = useEditorStore((state) => state.pages);
  const masterPages = useEditorStore((state) => state.masterPages);
  const activePageId = useEditorStore((state) => state.activePageId);
  const editingMasterId = useEditorStore((state) => state.editingMasterId);
  const editingMasterSide = useEditorStore((state) => state.editingMasterSide);
  const addMaster = useEditorStore((state) => state.addMaster);
  const addBookPage = useEditorStore((state) => state.addBookPage);
  const duplicateBookPage = useEditorStore((state) => state.duplicateBookPage);
  const reorderBookPage = useEditorStore((state) => state.reorderBookPage);
  const renameBookPage = useEditorStore((state) => state.renameBookPage);
  const addPageBlock = useEditorStore((state) => state.addPageBlock);
  const deleteBookPage = useEditorStore((state) => state.deleteBookPage);
  const deleteBookPages = useEditorStore((state) => state.deleteBookPages);
  const clearAllBookPages = useEditorStore((state) => state.clearAllBookPages);
  const applyMasterToPage = useEditorStore((state) => state.applyMasterToPage);
  const editMaster = useEditorStore((state) => state.editMaster);
  const setEditingMasterSide = useEditorStore(
    (state) => state.setEditingMasterSide,
  );
  const selectPage = useEditorStore((state) => state.selectPage);
  const editingMaster = masterPages.find(
    (master) => master.id === editingMasterId,
  );

  // Filter agar ID terpilih selalu sinkron dengan halaman yang masih ada
  const validSelectedIds = selectedPageIds.filter((id) =>
    pages.some((p) => p.id === id),
  );
  const allSelected =
    pages.length > 0 && validSelectedIds.length === pages.length;

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedPageIds([]);
    setLastSelectedPageId(null);
    setConfirmClearAll(false);
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedPageIds([]);
    } else {
      setSelectedPageIds(pages.map((p) => p.id));
    }
  };

  const togglePageSelection = (pageId: string, shiftKey: boolean) => {
    setSelectMode(true);
    setConfirmClearAll(false);
    if (shiftKey && lastSelectedPageId) {
      const startIdx = pages.findIndex((p) => p.id === lastSelectedPageId);
      const endIdx = pages.findIndex((p) => p.id === pageId);
      if (startIdx >= 0 && endIdx >= 0) {
        const lo = Math.min(startIdx, endIdx);
        const hi = Math.max(startIdx, endIdx);
        const rangeIds = pages.slice(lo, hi + 1).map((p) => p.id);
        setSelectedPageIds((prev) =>
          Array.from(new Set([...prev, ...rangeIds])),
        );
        setLastSelectedPageId(pageId);
        return;
      }
    }
    setSelectedPageIds((prev) =>
      prev.includes(pageId)
        ? prev.filter((id) => id !== pageId)
        : [...prev, pageId],
    );
    setLastSelectedPageId(pageId);
  };

  const handleDeleteSelected = () => {
    if (validSelectedIds.length === 0) return;
    deleteBookPages(validSelectedIds);
    exitSelectMode();
  };

  const handleConfirmClearAll = () => {
    clearAllBookPages();
    exitSelectMode();
  };

  const commitRename = () => {
    if (cancelRenameRef.current) {
      cancelRenameRef.current = false;
      setRenamingPageId(null);
      setRenameDraft('');
      return;
    }
    if (renamingPageId && renameDraft.trim()) {
      renameBookPage(renamingPageId, renameDraft.trim());
    }
    setRenamingPageId(null);
    setRenameDraft('');
  };

  const cancelRename = () => {
    cancelRenameRef.current = true;
    setRenamingPageId(null);
    setRenameDraft('');
  };

  if (tab === 'layers') {
    return (
      <div className="flex h-full min-h-0 flex-col bg-panel">
        <SectionHeader title="Layer" />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <LayersPanel />
        </div>
      </div>
    );
  }

  if (tab === 'toc') {
    return (
      <div className="flex h-full min-h-0 flex-col bg-panel">
        <SectionHeader title="Daftar Isi" count={pages.length} />
        <div className="min-h-0 flex-1 overflow-hidden">
          <TableOfContentsPanel />
        </div>
      </div>
    );
  }

  if (tab === 'outline') {
    return (
      <div className="flex h-full min-h-0 flex-col bg-panel">
        <SectionHeader title="Outline Buku" />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <BookOutlinePanel />
        </div>
      </div>
    );
  }

  if (tab === 'blocks') {
    return (
      <div className="flex h-full min-h-0 flex-col bg-panel">
        <SectionHeader title="Blok Halaman" />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <PageBlockPalette onAdd={addPageBlock} />
        </div>
      </div>
    );
  }

  if (tab === 'masters') {
    return (
      <div className="flex h-full min-h-0 flex-col bg-panel">
        <SectionHeader
          title="Master Pages"
          count={masterPages.length}
          action={
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="xs"
                  className="h-6 gap-1 px-1.5 text-[10.5px] text-muted-foreground hover:text-foreground"
                  onClick={addMaster}
                >
                  <Plus className="size-3.5" />
                  <span>Master</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Tambah dan edit master page</TooltipContent>
            </Tooltip>
          }
        />
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
          {masterPages.map((master) => {
            const isEditing = editingMasterId === master.id;
            return (
              <button
                type="button"
                key={master.id}
                disabled={master.prefix === 'None'}
                aria-pressed={isEditing}
                title={
                  master.prefix === 'None'
                    ? 'Master kosong; tidak dapat diedit'
                    : `Edit ${master.name}`
                }
                onClick={() => editMaster(master.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg border px-2 py-2 text-left text-[11px] outline-none transition-[color,background-color,border-color] duration-150 focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-default disabled:opacity-65 ${
                  isEditing
                    ? 'border-primary/40 bg-primary/12 text-foreground'
                    : 'border-transparent hover:bg-accent/60'
                }`}
              >
                <span
                  className={`grid size-6 shrink-0 place-items-center rounded-md border font-mono text-[10px] font-semibold ${
                    isEditing
                      ? 'border-primary/40 bg-primary/20 text-primary'
                      : 'border-border bg-background/80 text-muted-foreground'
                  }`}
                >
                  {master.prefix === 'None' ? '—' : master.prefix}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block truncate font-medium leading-tight">
                    {master.name}
                  </span>
                  {master.isFacingPages && (
                    <span className="mt-0.5 block text-[9.5px] text-muted-foreground">
                      2 sisi · genap & ganjil
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
        {editingMaster && (
          <div className="shrink-0 border-t border-border bg-background/40 p-2.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 truncate text-[10.5px] font-medium text-foreground">
                <LayoutTemplate className="size-3.5 shrink-0 text-primary" />
                <span className="truncate">{editingMaster.name}</span>
              </span>
              <Button
                variant="secondary"
                size="xs"
                className="h-6 px-2 text-[10px]"
                onClick={() => selectPage(activePageId)}
              >
                Selesai
              </Button>
            </div>
            {editingMaster.isFacingPages && (
              <div className="grid grid-cols-2 gap-1 rounded-md border border-border/70 bg-background/70 p-0.5">
                <Button
                  variant={editingMasterSide === 'left' ? 'secondary' : 'ghost'}
                  size="xs"
                  className="h-6 px-1.5 text-[10px]"
                  onClick={() => setEditingMasterSide('left')}
                >
                  Kiri / genap
                </Button>
                <Button
                  variant={editingMasterSide === 'right' ? 'secondary' : 'ghost'}
                  size="xs"
                  className="h-6 px-1.5 text-[10px]"
                  onClick={() => setEditingMasterSide('right')}
                >
                  Kanan / ganjil
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-panel">
      <SectionHeader
        title="Halaman"
        count={pages.length}
        action={
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className={`size-6 ${
                    selectMode
                      ? 'bg-primary/16 text-primary hover:bg-primary/22 hover:text-primary'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                  aria-label={selectMode ? 'Keluar mode pilih halaman' : 'Pilih banyak halaman'}
                  aria-pressed={selectMode}
                  onClick={() => {
                    if (selectMode) exitSelectMode();
                    else {
                      setConfirmClearAll(false);
                      setSelectMode(true);
                    }
                  }}
                >
                  <CheckSquare className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {selectMode ? 'Keluar mode pilih' : 'Pilih banyak halaman (atau Ctrl/Shift+Klik)'}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="size-6 text-muted-foreground hover:text-destructive"
                  aria-label="Hapus semua halaman"
                  onClick={() => setConfirmClearAll((prev) => !prev)}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Hapus semua halaman</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="size-6 text-muted-foreground hover:text-foreground"
                  aria-label="Tambah halaman kosong"
                  onClick={() => addBookPage('blank')}
                >
                  <Plus className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Tambah halaman kosong</TooltipContent>
            </Tooltip>
          </>
        }
      />

      {/* Compact Search + List / Thumbnail Grid Toggle */}
      <div className="flex shrink-0 items-center gap-1 border-b border-border/80 bg-background/40 px-2 py-1.5">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={pageQuery}
            onChange={(e) => setPageQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const q = pageQuery.trim().toLowerCase();
                if (!q) return;
                const firstMatch = pages.find((p) => {
                  const numStr = p.displayPageNumber || String(p.pageIndex + 1);
                  return (
                    numStr.toLowerCase() === q ||
                    String(p.pageIndex + 1) === q ||
                    p.label.toLowerCase().includes(q)
                  );
                });
                if (firstMatch) selectPage(firstMatch.id);
              }
              if (e.key === 'Escape' && pageQuery) {
                setPageQuery('');
              }
            }}
            placeholder="Cari hal. / judul..."
            aria-label="Cari halaman atau nomor"
            className="h-6.5 w-full rounded-md border border-border/80 bg-panel pr-6 pl-6 text-[10.5px] text-foreground placeholder:text-muted-foreground/75 outline-none transition-colors focus:border-primary/60 focus:ring-1 focus:ring-primary/25"
          />
          {pageQuery && (
            <button
              type="button"
              onClick={() => setPageQuery('')}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-1.5 grid size-4 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:text-foreground"
            >
              <X className="size-3" />
            </button>
          )}
        </div>

        <div
          className="flex shrink-0 items-center rounded-md border border-border/80 bg-panel p-0.5"
          role="group"
          aria-label="Mode tampilan daftar halaman"
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="Tampilan daftar"
                aria-pressed={pageViewMode === 'list'}
                onClick={() => setPageViewMode('list')}
                className={`grid size-5.5 place-items-center rounded-[4px] transition-colors ${
                  pageViewMode === 'list'
                    ? 'bg-primary/16 text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <List className="size-3" />
              </button>
            </TooltipTrigger>
            <TooltipContent>Tampilan daftar</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="Tampilan thumbnail B5"
                aria-pressed={pageViewMode === 'grid'}
                onClick={() => setPageViewMode('grid')}
                className={`grid size-5.5 place-items-center rounded-[4px] transition-colors ${
                  pageViewMode === 'grid'
                    ? 'bg-primary/16 text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <LayoutGrid className="size-3" />
              </button>
            </TooltipTrigger>
            <TooltipContent>Tampilan thumbnail B5</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Inline confirmation banner for Clear All Pages */}
      {confirmClearAll && (
        <div className="shrink-0 space-y-2 border-b border-destructive/30 bg-destructive/10 px-2.5 py-2">
          <p className="text-[10.5px] leading-snug font-medium text-foreground">
            Hapus semua <span className="font-mono font-semibold">{pages.length}</span> halaman dan sisakan 1 halaman kosong?
          </p>
          <div className="flex items-center justify-end gap-1.5">
            <Button
              variant="ghost"
              size="xs"
              className="h-6 px-2 text-[10px]"
              onClick={() => setConfirmClearAll(false)}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              size="xs"
              className="h-6 gap-1 px-2 text-[10px]"
              onClick={handleConfirmClearAll}
            >
              <Trash2 className="size-3" />
              <span>Hapus Semua</span>
            </Button>
          </div>
        </div>
      )}

      {/* Multi-select action bar */}
      {selectMode && (
        <div className="flex shrink-0 items-center justify-between gap-1 border-b border-border bg-background/60 px-2 py-1.5">
          <button
            type="button"
            onClick={toggleSelectAll}
            className="flex items-center gap-1.5 rounded px-1 py-0.5 text-[10.5px] font-medium text-foreground hover:bg-accent/70"
          >
            {allSelected ? (
              <CheckSquare className="size-3.5 text-primary" />
            ) : (
              <Square className="size-3.5 text-muted-foreground" />
            )}
            <span>
              {allSelected
                ? `Semua (${validSelectedIds.length})`
                : validSelectedIds.length > 0
                  ? `${validSelectedIds.length} dipilih`
                  : 'Pilih semua'}
            </span>
          </button>

          <div className="flex items-center gap-1">
            <Button
              variant="destructive"
              size="xs"
              disabled={validSelectedIds.length === 0}
              onClick={handleDeleteSelected}
              className="h-6 gap-1 px-2 text-[10px]"
            >
              <Trash2 className="size-3" />
              <span>Hapus ({validSelectedIds.length})</span>
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Tutup mode pilih"
              onClick={exitSelectMode}
              className="size-6 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {(() => {
        const normalizedQuery = pageQuery.trim().toLowerCase();
        const filteredPages = normalizedQuery
          ? pages.filter((page) => {
              const physicalNum = String(page.pageIndex + 1);
              const displayNum = page.displayPageNumber || physicalNum;
              const master = masterPages.find((m) => m.id === page.masterId);
              if (
                physicalNum === normalizedQuery ||
                displayNum.toLowerCase().includes(normalizedQuery) ||
                page.label.toLowerCase().includes(normalizedQuery) ||
                (master?.prefix &&
                  master.prefix !== 'None' &&
                  master.prefix.toLowerCase() === normalizedQuery)
              ) {
                return true;
              }
              return page.localElements.some(
                (el) =>
                  (el.type === 'text' &&
                    el.text.toLowerCase().includes(normalizedQuery)) ||
                  (el.type === 'table' &&
                    el.table.titleId.toLowerCase().includes(normalizedQuery)),
              );
            })
          : pages;

        if (filteredPages.length === 0) {
          return (
            <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
              <Search className="size-5 text-muted-foreground/50" />
              <p className="mt-2 text-[11px] font-medium text-foreground/85">
                Halaman tidak ditemukan
              </p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                Tidak ada hasil untuk &ldquo;{pageQuery}&rdquo;
              </p>
              <Button
                variant="ghost"
                size="xs"
                className="mt-2 h-6 text-[10.5px] text-primary"
                onClick={() => setPageQuery('')}
              >
                Tampilkan semua halaman
              </Button>
            </div>
          );
        }

        const renderPageMenu = (page: (typeof pages)[number], isActive: boolean, menuOpen: boolean) => (
          <DropdownMenu
            open={menuOpen}
            onOpenChange={(open) => setOpenPageMenuId(open ? page.id : null)}
          >
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={(e) => e.stopPropagation()}
                className={`size-5.5 shrink-0 text-muted-foreground transition-opacity hover:bg-accent/80 hover:text-foreground ${
                  isActive || menuOpen
                    ? 'opacity-100'
                    : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                }`}
                aria-label={`Opsi halaman: ${page.label}`}
                title="Opsi halaman & Master"
              >
                <MoreHorizontal className="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={() => {
                  setRenamingPageId(page.id);
                  setRenameDraft(page.label);
                }}
              >
                <Pencil /> Ganti nama halaman
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => duplicateBookPage(page.id)}>
                <Copy /> Duplikat halaman
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Terapkan Master Page</DropdownMenuLabel>
              {masterPages.map((item) => (
                <DropdownMenuItem
                  key={item.id}
                  onSelect={() => applyMasterToPage(page.id, item.id)}
                >
                  <span className="grid size-4 place-items-center rounded border border-border bg-background/70 font-mono text-[8.5px] font-semibold">
                    {item.prefix === 'None' ? '—' : item.prefix}
                  </span>
                  <span className="flex-1 truncate">{item.name}</span>
                  {item.id === page.masterId && (
                    <Check className="ml-auto size-3.5 text-primary" />
                  )}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={pages.length <= 1}
                onSelect={() => deleteBookPage(page.id)}
                className="text-destructive focus:text-destructive [&_svg]:text-destructive/80"
              >
                <Trash2 /> Hapus halaman
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );

        if (pageViewMode === 'grid') {
          return (
            <ol className="grid min-h-0 flex-1 grid-cols-2 content-start gap-2 overflow-y-auto p-2">
              {filteredPages.map((page) => {
                const master = masterPages.find((item) => item.id === page.masterId);
                const hasRealMaster = Boolean(master && master.prefix !== 'None');
                const pageNum = page.displayPageNumber || String(page.pageIndex + 1);
                const isActive = !editingMasterId && activePageId === page.id;
                const isChecked = validSelectedIds.includes(page.id);
                const menuOpen = openPageMenuId === page.id;
                const isRenaming = renamingPageId === page.id;
                const isDropTarget =
                  dragOverPageId === page.id &&
                  draggingPageId !== null &&
                  draggingPageId !== page.id;

                return (
                  <li
                    key={page.id}
                    draggable={!isRenaming && !selectMode}
                    onDragStart={(event) => {
                      if (selectMode) return;
                      setDraggingPageId(page.id);
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('text/plain', page.id);
                    }}
                    onDragOver={(event) => {
                      if (!draggingPageId || draggingPageId === page.id) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'move';
                      setDragOverPageId(page.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverPageId === page.id) setDragOverPageId(null);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (draggingPageId && draggingPageId !== page.id) {
                        reorderBookPage(draggingPageId, page.id);
                      }
                      setDraggingPageId(null);
                      setDragOverPageId(null);
                    }}
                    onDragEnd={() => {
                      setDraggingPageId(null);
                      setDragOverPageId(null);
                    }}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      setOpenPageMenuId(page.id);
                    }}
                    className={`group relative flex flex-col rounded-lg border p-1.5 transition-colors ${
                      isChecked
                        ? 'border-primary/60 bg-primary/14'
                        : isActive
                          ? 'border-primary/50 bg-primary/10 ring-1 ring-primary/25'
                          : 'border-border/70 bg-background/45 hover:border-border hover:bg-accent/50'
                    } ${isDropTarget ? 'ring-2 ring-primary/80' : ''} ${
                      draggingPageId === page.id ? 'opacity-50' : ''
                    }`}
                  >
                    <button
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={(event) => {
                        if (selectMode || event.ctrlKey || event.metaKey || event.shiftKey) {
                          event.preventDefault();
                          togglePageSelection(page.id, event.shiftKey);
                          return;
                        }
                        selectPage(page.id);
                      }}
                      onDoubleClick={() => {
                        if (selectMode) return;
                        setRenamingPageId(page.id);
                        setRenameDraft(page.label);
                      }}
                      className="relative w-full text-left outline-none"
                    >
                      <PageThumbnailPreview page={page} master={master} />
                      {selectMode && (
                        <span className="absolute top-1 left-1 grid size-4.5 place-items-center rounded bg-panel/90 shadow-xs">
                          {isChecked ? (
                            <CheckSquare className="size-3.5 text-primary" />
                          ) : (
                            <Square className="size-3.5 text-muted-foreground" />
                          )}
                        </span>
                      )}
                      {hasRealMaster && (
                        <span
                          title={`Master: ${master?.name}`}
                          className="absolute top-1 right-1 grid size-4 place-items-center rounded border border-border/80 bg-panel/90 font-mono text-[8px] font-semibold text-foreground shadow-xs"
                        >
                          {master?.prefix}
                        </span>
                      )}
                    </button>

                    <div className="mt-1.5 flex items-center gap-1">
                      <span
                        className={`shrink-0 font-mono text-[9.5px] font-semibold tabular-nums ${
                          isActive || isChecked ? 'text-primary' : 'text-muted-foreground'
                        }`}
                      >
                        {pageNum}
                      </span>
                      {isRenaming ? (
                        <Input
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onBlur={commitRename}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitRename();
                            }
                            if (e.key === 'Escape') {
                              e.preventDefault();
                              e.stopPropagation();
                              cancelRename();
                            }
                          }}
                          autoFocus
                          className="h-5 px-1 text-[10px]"
                        />
                      ) : (
                        <span
                          title={page.label}
                          className="min-w-0 flex-1 truncate text-[10px] font-medium text-foreground/90"
                        >
                          {page.label}
                        </span>
                      )}
                      {renderPageMenu(page, isActive, menuOpen)}
                    </div>
                  </li>
                );
              })}
            </ol>
          );
        }

        return (
          <ol className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-1.5">
            {filteredPages.map((page) => {
              const master = masterPages.find((item) => item.id === page.masterId);
              const hasRealMaster = Boolean(master && master.prefix !== 'None');
              const pageNum = page.displayPageNumber || String(page.pageIndex + 1);
              const isBlank =
                page.localElements.length === 0 ||
                page.label.toLowerCase().startsWith('halaman kosong');
              const isActive = !editingMasterId && activePageId === page.id;
              const isChecked = validSelectedIds.includes(page.id);
              const menuOpen = openPageMenuId === page.id;
              const isRenaming = renamingPageId === page.id;
              const isDropTarget =
                dragOverPageId === page.id &&
                draggingPageId !== null &&
                draggingPageId !== page.id;

              return (
                <li
                  key={page.id}
                  draggable={!isRenaming && !selectMode}
                  onDragStart={(event) => {
                    if (selectMode) return;
                    setDraggingPageId(page.id);
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', page.id);
                  }}
                  onDragOver={(event) => {
                    if (!draggingPageId || draggingPageId === page.id) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    setDragOverPageId(page.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverPageId === page.id) setDragOverPageId(null);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (draggingPageId && draggingPageId !== page.id) {
                      reorderBookPage(draggingPageId, page.id);
                    }
                    setDraggingPageId(null);
                    setDragOverPageId(null);
                  }}
                  onDragEnd={() => {
                    setDraggingPageId(null);
                    setDragOverPageId(null);
                  }}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    setOpenPageMenuId(page.id);
                  }}
                  className={`group flex items-center gap-1 rounded-lg border px-1 py-1 transition-[color,background-color,border-color] duration-150 ${
                    isChecked
                      ? 'border-primary/50 bg-primary/16 text-foreground'
                      : isActive
                        ? 'border-primary/35 bg-primary/12 text-foreground'
                        : 'border-transparent text-foreground/85 hover:bg-accent/60 hover:text-foreground'
                  } ${isDropTarget ? 'ring-2 ring-primary/70 bg-primary/10' : ''} ${
                    draggingPageId === page.id ? 'opacity-50' : ''
                  }`}
                >
                  {isRenaming ? (
                    <div className="flex flex-1 items-center gap-1 px-0.5">
                      <Input
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onBlur={commitRename}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitRename();
                          }
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            e.stopPropagation();
                            cancelRename();
                          }
                        }}
                        autoFocus
                        className="h-6.5 text-[11px]"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      aria-pressed={selectMode ? isChecked : undefined}
                      onClick={(event) => {
                        if (selectMode || event.ctrlKey || event.metaKey || event.shiftKey) {
                          event.preventDefault();
                          togglePageSelection(page.id, event.shiftKey);
                          return;
                        }
                        selectPage(page.id);
                      }}
                      onDoubleClick={() => {
                        if (selectMode) return;
                        setRenamingPageId(page.id);
                        setRenameDraft(page.label);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[11px] outline-none"
                    >
                      {selectMode ? (
                        isChecked ? (
                          <CheckSquare className="size-3.5 shrink-0 text-primary" />
                        ) : (
                          <Square className="size-3.5 shrink-0 text-muted-foreground/70" />
                        )
                      ) : (
                        <GripVertical className="size-3 shrink-0 cursor-grab text-muted-foreground/35 opacity-0 transition-opacity group-hover:opacity-100" />
                      )}
                      <span
                        className={`w-5 shrink-0 text-right font-mono text-[10.5px] font-semibold tabular-nums ${
                          isActive || isChecked ? 'text-primary' : 'text-muted-foreground'
                        }`}
                      >
                        {pageNum}
                      </span>
                      <span
                        title={page.label}
                        className={`min-w-0 flex-1 truncate ${
                          isBlank
                            ? 'italic text-muted-foreground'
                            : 'font-medium'
                        }`}
                      >
                        {page.label}
                      </span>
                      {hasRealMaster && (
                        <span
                          title={`Master: ${master?.name}`}
                          className={`grid size-4.5 shrink-0 place-items-center rounded border font-mono text-[8.5px] font-semibold ${
                            isActive
                              ? 'border-primary/35 bg-primary/15 text-primary'
                              : 'border-border/80 bg-background/70 text-muted-foreground'
                          }`}
                        >
                          {master?.prefix}
                        </span>
                      )}
                    </button>
                  )}

                  {renderPageMenu(page, isActive, menuOpen)}
                </li>
              );
            })}
          </ol>
        );
      })()}

      <div className="shrink-0 border-t border-border p-2">
        <Button
          variant="outline"
          size="sm"
          className="h-7 w-full justify-center gap-1.5 border-dashed text-[11px] font-medium text-muted-foreground hover:border-border hover:text-foreground"
          onClick={() => addBookPage('blank')}
        >
          <FilePlus2 className="size-3.5" />
          <span>Tambah halaman</span>
        </Button>
      </div>
    </div>
  );
}
