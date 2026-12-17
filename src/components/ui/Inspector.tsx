import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bold,
  BookDown,
  CopyPlus,
  FileImage,
  FileText,
  FileUp,
  FolderOpen,
  Image as ImageIcon,
  Italic,
  Keyboard,
  Maximize2,
  MousePointer2,
  PanelRightClose,
  RefreshCw,
  Save,
  Scan,
  Settings2,
  SlidersHorizontal,
  Square,
  Table2,
  Trash2,
  Type,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { ChartInspector } from '@/components/ui/ChartInspector';
import { ColorField } from '@/components/ui/color-field';
import { ScrubbyInput } from '@/components/ui/scrubby-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { syncAllApiTables } from '@/lib/syncAllTables';
import { useEditorStore } from '@/store/useEditorStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { TableInspector } from '@/components/ui/TableInspector';
import {
  B5_BPS,
  FONT_FAMILIES,
  type CanvasElement,
  type TextElement,
} from '@/types/document';

const ELEMENT_META: Record<
  CanvasElement['type'],
  { label: string; icon: typeof Type; tone: string }
> = {
  text: { label: 'Teks', icon: Type, tone: 'text-sky-600 dark:text-sky-400' },
  rect: { label: 'Kotak', icon: Square, tone: 'text-slate-600 dark:text-slate-300' },
  image: { label: 'Gambar', icon: ImageIcon, tone: 'text-emerald-600 dark:text-emerald-400' },
  table: { label: 'Tabel Statistik', icon: Table2, tone: 'text-amber-600 dark:text-amber-400' },
  chart: { label: 'Grafik Data', icon: BarChart3, tone: 'text-violet-600 dark:text-violet-400' },
};

const Kbd = ({ children }: { children: React.ReactNode }) => (
  <kbd className="rounded border border-border/80 bg-background/70 px-1.5 py-0.5 font-mono text-[10px] text-foreground/85">
    {children}
  </kbd>
);

export function Inspector() {
  const editingMasterId = useEditorStore((s) => s.editingMasterId);
  const element = useEditorStore(
    useShallow((state) =>
      state.selectedId
        ? state.page.elements.find((item) => item.id === state.selectedId) ?? null
        : null,
    ),
  );
  const page = useEditorStore((state) => state.page);

  return (
    <div className="flex h-full flex-col bg-panel">
      <Tabs defaultValue="properties" className="h-full">
        <div className="flex h-10 shrink-0 items-center justify-between gap-1.5 border-b border-border px-2">
          <TabsList className="h-7 min-w-0 flex-1">
            <TabsTrigger value="properties" className="min-w-0 truncate px-2">
              <SlidersHorizontal /> Properti
            </TabsTrigger>
            <TabsTrigger value="document" className="min-w-0 truncate px-2">
              <FileText /> Dokumen
            </TabsTrigger>
          </TabsList>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Sembunyikan inspektor"
                className="size-6 shrink-0 text-muted-foreground hover:text-foreground"
                onClick={() => useWorkspaceStore.getState().setInspector(false)}
              >
                <PanelRightClose className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <span>Sembunyikan inspektor</span>
              <kbd className="rounded border border-border/80 bg-muted/70 px-1 py-px font-mono text-[9.5px] text-muted-foreground">
                Alt+2
              </kbd>
            </TooltipContent>
          </Tooltip>
        </div>

        <TabsContent value="properties" className="overflow-y-auto">
          {element ? (
            <ElementPanel
              key={element.id}
              element={element}
              isMaster={Boolean(editingMasterId)}
            />
          ) : (
            <EmptyState />
          )}
        </TabsContent>

        <TabsContent value="document" className="overflow-y-auto p-3">
          <DocumentPanel
            pageWidth={page.width}
            pageHeight={page.height}
            count={page.elements.length}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center px-5 pt-10 text-center">
      <div className="grid size-10 place-items-center rounded-xl border border-border/80 bg-background/60">
        <MousePointer2 className="size-4 stroke-[1.75] text-muted-foreground" />
      </div>
      <p className="mt-3 text-xs font-semibold text-foreground">
        Tidak ada objek terpilih
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
        Pilih objek di kanvas untuk mengatur posisi, ukuran, tipografi, grafik,
        atau data tabel.
      </p>

      <div className="mt-7 w-full border-t border-border/70 pt-4 text-left">
        <p className="mb-2.5 flex items-center gap-1.5 text-[10.5px] font-semibold text-muted-foreground">
          <Keyboard className="size-3.5 stroke-[1.75]" />
          <span>Pintasan Cepat</span>
        </p>
        <div className="space-y-2 text-[11px] text-muted-foreground">
          <div className="flex items-center justify-between gap-2">
            <span>Geser kanvas</span> <Kbd>Space</Kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Pindah halaman</span> <Kbd>Scroll</Kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Perbesar / perkecil</span> <Kbd>Ctrl+Scroll</Kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Duplikat objek</span> <Kbd>Ctrl+D</Kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Geser presisi (1 / 10pt)</span> <Kbd>Panah</Kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Simpan proyek JSON</span> <Kbd>Ctrl+S</Kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Edit teks langsung</span> <Kbd>Double-click</Kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Sembunyikan semua menu</span> <Kbd>Ctrl+\</Kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Tampil/sembunyi panel kiri</span> <Kbd>Ctrl+B</Kbd>
          </div>
        </div>
      </div>
    </div>
  );
}

function ElementPanel({
  element,
  isMaster = false,
}: {
  element: CanvasElement;
  isMaster?: boolean;
}) {
  const {
    updateElement,
    beginTransaction,
    endTransaction,
    removeElement,
    moveLayer,
    duplicateElement,
  } = useEditorStore.getState();

  const live = (patch: Partial<CanvasElement>) =>
    updateElement(element.id, patch, { commit: false });
  const commit = (patch: Partial<CanvasElement>) =>
    updateElement(element.id, patch);

  const scrubCommit = {
    onCommitStart: beginTransaction,
    onCommitEnd: endTransaction,
  };

  const opacity = Math.round((element.opacity ?? 1) * 100);
  const meta = ELEMENT_META[element.type];
  const MetaIcon = meta.icon;

  const handleOpacityChange = (values: number[]) => {
    const state = useEditorStore.getState();
    if (!state.transactionSnapshot) state.beginTransaction();
    state.updateElement(element.id, { opacity: values[0] / 100 }, { commit: false });
  };

  return (
    <div className="px-3 pb-5">
      <div className="flex items-center justify-between gap-2 border-b border-border/80 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-border/80 bg-background/60">
            <MetaIcon className={`size-3.5 stroke-[1.75] ${meta.tone}`} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold leading-tight text-foreground">
              {element.name}
            </p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              {meta.label}
              {isMaster ? ' · Master' : ''}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Duplikat objek"
                onClick={() => duplicateElement(element.id)}
                className="text-muted-foreground hover:text-foreground"
              >
                <CopyPlus />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Duplikat objek (Ctrl+D)</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Naikkan lapisan"
                onClick={() => moveLayer(element.id, 'up')}
                className="text-muted-foreground hover:text-foreground"
              >
                <ArrowUp />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Naikkan lapisan (Ctrl+])</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Turunkan lapisan"
                onClick={() => moveLayer(element.id, 'down')}
                className="text-muted-foreground hover:text-foreground"
              >
                <ArrowDown />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Turunkan lapisan (Ctrl+[)</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Hapus objek"
                onClick={() => removeElement(element.id)}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Hapus objek (Del)</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {element.type === 'table' && <TableInspector element={element} />}
      {element.type === 'chart' && <ChartInspector element={element} />}

      <Accordion
        type="multiple"
        defaultValue={['transform', 'content', 'appearance']}
        className="w-full"
      >
        <AccordionItem value="transform">
          <AccordionTrigger>Transformasi</AccordionTrigger>
          <AccordionContent>
            <div className="grid grid-cols-2 gap-1.5">
              <ScrubbyInput
                label="X"
                value={element.x}
                {...scrubCommit}
                onChange={(v) => live({ x: v })}
                suffix="pt"
              />
              <ScrubbyInput
                label="Y"
                value={element.y}
                {...scrubCommit}
                onChange={(v) => live({ y: v })}
                suffix="pt"
              />
              <ScrubbyInput
                label="W"
                value={element.width}
                min={8}
                {...scrubCommit}
                onChange={(v) => live({ width: v })}
                suffix="pt"
              />
              <ScrubbyInput
                label="H"
                value={element.height}
                min={8}
                {...scrubCommit}
                onChange={(v) => live({ height: v })}
                suffix="pt"
              />
              <ScrubbyInput
                label="R"
                value={element.rotation}
                min={-360}
                max={360}
                {...scrubCommit}
                onChange={(v) => live({ rotation: v })}
                suffix="°"
              />
              <ScrubbyInput
                label="O"
                value={opacity}
                min={0}
                max={100}
                {...scrubCommit}
                onChange={(v) => live({ opacity: v / 100 })}
                suffix="%"
              />
            </div>
          </AccordionContent>
        </AccordionItem>

        {element.type === 'text' && (
          <TextSection element={element} live={live} commit={commit} />
        )}

        {element.type === 'rect' && (
          <AccordionItem value="appearance">
            <AccordionTrigger>Isi & Garis</AccordionTrigger>
            <AccordionContent>
              <div className="space-y-2.5">
                <Field label="Warna Isi">
                  <ColorField
                    value={element.fill}
                    onChange={(fill) => commit({ fill })}
                  />
                </Field>
                <Field label="Warna Garis">
                  <ColorField
                    value={element.stroke ?? '#000000'}
                    onChange={(stroke) => commit({ stroke })}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-1.5">
                  <ScrubbyInput
                    label="Tebal"
                    value={element.strokeWidth ?? 0}
                    min={0}
                    {...scrubCommit}
                    onChange={(v) => live({ strokeWidth: v })}
                  />
                  <ScrubbyInput
                    label="Radius"
                    value={element.cornerRadius ?? 0}
                    min={0}
                    {...scrubCommit}
                    onChange={(v) => live({ cornerRadius: v })}
                  />
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        )}

        {element.type === 'image' && (
          <AccordionItem value="appearance">
            <AccordionTrigger>Tampilan</AccordionTrigger>
            <AccordionContent>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Opasitas</span>
                  <span className="font-mono tabular-nums text-foreground">
                    {opacity}%
                  </span>
                </div>
                <Slider
                  value={[opacity]}
                  max={100}
                  step={1}
                  onValueChange={handleOpacityChange}
                  onValueCommit={() => endTransaction()}
                />
              </div>
            </AccordionContent>
          </AccordionItem>
        )}
      </Accordion>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <span className="block text-[10.5px] font-medium text-muted-foreground">
        {label}
      </span>
      {children}
    </div>
  );
}

function TextSection({
  element,
  live,
  commit,
}: {
  element: TextElement;
  live: (patch: Partial<CanvasElement>) => void;
  commit: (patch: Partial<CanvasElement>) => void;
}) {
  const [draft, setDraft] = useState(element.text);
  const [englishDraft, setEnglishDraft] = useState(
    element.subchapterTitleEn ?? '',
  );

  const { beginTransaction, endTransaction } = useEditorStore.getState();
  const scrubCommit = {
    onCommitStart: beginTransaction,
    onCommitEnd: endTransaction,
  };

  useEffect(() => {
    setDraft(element.text);
    setEnglishDraft(element.subchapterTitleEn ?? '');
  }, [element.id, element.text, element.subchapterTitleEn]);

  const align = element.align;
  const styleToken = element.fontStyle ?? 'normal';
  const isBold = styleToken.includes('bold');
  const isItalic = styleToken.includes('italic');
  const toggleStyle = (nextBold: boolean, nextItalic: boolean) => {
    const nextStyle =
      nextBold && nextItalic
        ? 'bold italic'
        : nextBold
          ? 'bold'
          : nextItalic
            ? 'italic'
            : 'normal';
    commit({ fontStyle: nextStyle });
  };
  const fontOptions = (FONT_FAMILIES as readonly string[]).includes(
    element.fontFamily,
  )
    ? FONT_FAMILIES
    : [element.fontFamily, ...FONT_FAMILIES];

  return (
    <>
      <AccordionItem value="content">
        <AccordionTrigger>Teks</AccordionTrigger>
        <AccordionContent>
          <div className="space-y-2.5">
            <textarea
              value={draft}
              rows={3}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => {
                if (draft === element.text) return;
                const match = draft.match(/^(\d+(?:\.\d+)*)\s*(.+)$/);
                commit({
                  text: draft,
                  ...(element.semanticRole === 'subchapter-title'
                    ? {
                        subchapterNumber: match?.[1],
                        subchapterTitleId: match?.[2],
                      }
                    : {}),
                });
              }}
              className="w-full resize-y rounded-md border border-border/90 bg-background/60 px-2.5 py-1.5 text-xs leading-relaxed outline-none transition-[border-color,box-shadow] focus-visible:border-ring focus-visible:bg-background/90 focus-visible:ring-2 focus-visible:ring-ring/25"
            />
            {element.semanticRole === 'subchapter-title' && (
              <textarea
                value={englishDraft}
                rows={2}
                onChange={(event) => setEnglishDraft(event.target.value)}
                onBlur={() =>
                  englishDraft !== element.subchapterTitleEn &&
                  commit({ subchapterTitleEn: englishDraft })
                }
                placeholder="Judul subbab Bahasa Inggris"
                className="w-full resize-y rounded-md border border-border/90 bg-background/60 px-2.5 py-1.5 text-xs italic leading-relaxed outline-none transition-[border-color,box-shadow] focus-visible:border-ring focus-visible:bg-background/90 focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            )}
            <div className="grid grid-cols-[1fr_5.5rem] gap-1.5">
              <Field label="Font">
                <Select
                  value={element.fontFamily}
                  onValueChange={(fontFamily) => commit({ fontFamily })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {fontOptions.map((font) => (
                      <SelectItem key={font} value={font}>
                        <span style={{ fontFamily: font }}>{font.split(',')[0]}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Ukuran">
                <ScrubbyInput
                  label="Pt"
                  value={element.fontSize}
                  min={4}
                  {...scrubCommit}
                  onChange={(v) => live({ fontSize: v })}
                />
              </Field>
            </div>
          </div>
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="appearance">
        <AccordionTrigger>Tipografi</AccordionTrigger>
        <AccordionContent>
          <div className="space-y-2.5">
            <Field label="Warna Teks">
              <ColorField value={element.fill} onChange={(fill) => commit({ fill })} />
            </Field>
            <div className="grid grid-cols-2 gap-1.5">
              <Field label="Gaya Huruf">
                <div className="grid h-7 grid-cols-2 gap-0.5 rounded-md border border-border/90 bg-background/60 p-0.5">
                  <button
                    type="button"
                    title="Tebal (Bold)"
                    aria-label="Tebal"
                    aria-pressed={isBold}
                    onClick={() => toggleStyle(!isBold, isItalic)}
                    className={`grid place-items-center rounded-[4px] transition-colors ${
                      isBold
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Bold className="size-3.5 stroke-[2]" />
                  </button>
                  <button
                    type="button"
                    title="Miring (Italic)"
                    aria-label="Miring"
                    aria-pressed={isItalic}
                    onClick={() => toggleStyle(isBold, !isItalic)}
                    className={`grid place-items-center rounded-[4px] transition-colors ${
                      isItalic
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Italic className="size-3.5 stroke-[2]" />
                  </button>
                </div>
              </Field>
              <Field label="Jarak Baris">
                <ScrubbyInput
                  label="LH"
                  value={element.lineHeight}
                  step={0.1}
                  precision={2}
                  min={0.8}
                  max={4}
                  {...scrubCommit}
                  onChange={(v) => live({ lineHeight: v })}
                />
              </Field>
            </div>
            <Field label="Perataan">
              <div className="grid h-7 grid-cols-3 gap-0.5 rounded-md border border-border/90 bg-background/60 p-0.5">
                {(
                  [
                    ['left', 'Rata kiri', AlignLeft],
                    ['center', 'Rata tengah', AlignCenter],
                    ['right', 'Rata kanan', AlignRight],
                  ] as const
                ).map(([value, title, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    title={title}
                    aria-label={title}
                    aria-pressed={align === value}
                    onClick={() => commit({ align: value })}
                    className={`grid place-items-center rounded-[4px] transition-colors ${
                      align === value
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="size-3.5 stroke-[1.75]" />
                  </button>
                ))}
              </div>
            </Field>
          </div>
        </AccordionContent>
      </AccordionItem>
    </>
  );
}

function DocumentPanel({
  pageWidth,
  pageHeight,
  count,
}: {
  pageWidth: number;
  pageHeight: number;
  count: number;
}) {
  const [syncing, setSyncing] = useState(false);
  const projectFileRef = useRef<HTMLInputElement>(null);
  const isB5 = pageWidth === B5_BPS.width && pageHeight === B5_BPS.height;
  const zoom = useEditorStore((s) => s.zoom);
  const totalPages = useEditorStore((s) => s.pages.length);
  const boundApiTableCount = useEditorStore((s) => {
    const ids = new Set<string>();
    for (const p of s.pages) {
      for (const el of p.localElements) {
        if (
          el.type === 'table' &&
          !el.table.isPlaceholder &&
          el.table.datasetId > 0
        ) {
          ids.add(el.table.id);
        }
      }
    }
    return ids.size;
  });
  const projectSettings = useEditorStore((s) => s.projectSettings);
  const fitView = useEditorStore((s) => s.fitView);
  const setZoomLevel = useEditorStore((s) => s.setZoomLevel);
  const openSettings = useEditorStore((s) => s.openSettings);
  const openGlobalDatasetCatalog = useEditorStore(
    (s) => s.openGlobalDatasetCatalog,
  );
  const openImportPublication = useEditorStore((s) => s.openImportPublication);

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

  const handleSyncAll = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await syncAllApiTables();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[11px] font-semibold text-foreground/90">
            Spesifikasi Publikasi
          </p>
          <Button
            variant="ghost"
            size="xs"
            onClick={openSettings}
            className="h-6 px-1.5 text-[10.5px] text-primary hover:text-primary"
          >
            <Settings2 className="size-3" /> Edit
          </Button>
        </div>
        <dl className="divide-y divide-border/70 border-y border-border/70 text-[11px]">
          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="shrink-0 text-muted-foreground">Judul</dt>
            <dd className="truncate text-right text-foreground">
              {projectSettings.titleId}
            </dd>
          </div>
          <div className="flex items-center justify-between py-2">
            <dt className="text-muted-foreground">Dimensi</dt>
            <dd className="font-mono tabular-nums text-foreground">
              {pageWidth} × {pageHeight} pt
            </dd>
          </div>
          <div className="flex items-center justify-between py-2">
            <dt className="text-muted-foreground">Format</dt>
            <dd className="text-foreground">
              {isB5 ? 'B5 BPS · 176 × 250 mm' : 'Kustom · 72 DPI'}
            </dd>
          </div>
          <div className="flex items-center justify-between py-2">
            <dt className="text-muted-foreground">Total Halaman</dt>
            <dd className="font-mono tabular-nums text-foreground">
              {totalPages} hal · {count} objek aktif
            </dd>
          </div>
          <div className="flex items-center justify-between py-2">
            <dt className="text-muted-foreground">Skala Tampilan</dt>
            <dd className="font-mono tabular-nums text-foreground">
              {Math.round(zoom * 100)}%
            </dd>
          </div>
        </dl>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold text-foreground/90">
          Proyek & Data API
        </p>
        <div className="space-y-1.5">
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={openImportPublication}
          >
            <FileUp /> Impor Publikasi (PDF / Word / Teks)
          </Button>
          <div className="grid grid-cols-2 gap-1.5">
            <Button variant="outline" size="sm" onClick={handleSaveProject}>
              <Save /> Simpan JSON
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => projectFileRef.current?.click()}
            >
              <FolderOpen /> Buka JSON
            </Button>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={openGlobalDatasetCatalog}
          >
            <Table2 /> Katalog Dataset Bolata
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            disabled={syncing}
            onClick={() => void handleSyncAll()}
          >
            <RefreshCw className={syncing ? 'animate-spin' : ''} />
            {syncing
              ? 'Menyinkronkan Tabel...'
              : boundApiTableCount > 0
                ? `Sinkronkan Tabel API (${boundApiTableCount})`
                : 'Sinkronkan Semua Tabel API'}
          </Button>
        </div>
        <input
          ref={projectFileRef}
          type="file"
          accept=".json,.inbook.json,application/json"
          hidden
          onChange={(e) => {
            void handleOpenProject(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold text-foreground/90">
          Tampilan Kanvas
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          <Button variant="outline" size="sm" onClick={fitView}>
            <Maximize2 /> Fit Layar
          </Button>
          <Button variant="outline" size="sm" onClick={() => setZoomLevel(1)}>
            <Scan /> 100%
          </Button>
        </div>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold text-foreground/90">
          Ekspor Publikasi
        </p>
        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <Button variant="outline" size="sm" onClick={() => void exportPagePNG()}>
              <FileImage /> PNG 3×
            </Button>
            <Button variant="outline" size="sm" onClick={() => void exportPagePDF()}>
              <FileText /> PDF Hal. Ini
            </Button>
          </div>
          <Button
            variant="default"
            size="sm"
            className="w-full"
            onClick={() => void exportBookPDF()}
          >
            <BookDown /> Ekspor PDF Semua Halaman ({totalPages})
          </Button>
        </div>
      </div>
    </div>
  );
}
