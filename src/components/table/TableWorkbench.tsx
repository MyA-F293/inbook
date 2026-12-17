import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Columns3,
  FileSpreadsheet,
  Hash,
  LayoutTemplate,
  Merge,
  RefreshCw,
  Save,
  Table2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrubbyInput } from '@/components/ui/scrubby-input';
import { importSpreadsheetFile } from '@/lib/spreadsheetImport';
import {
  createTableTransformRules,
  applyTableTransformRules,
  formatIndonesianNumber,
  moveItem,
  sortBarruRegions,
} from '@/lib/tableUtils';
import { applyBpsTableTemplate } from '@/lib/tablePresets';
import { fetchBolataDataset } from '@/services/bolataApi';
import { useEditorStore } from '@/store/useEditorStore';
import type { StatisticalTableBlock } from '@/types/book';

const inputClass = 'h-7 text-[11px]';

export function TableWorkbench({
  table,
  tableElementId,
}: {
  table: StatisticalTableBlock;
  tableElementId: string;
}) {
  const [draft, setDraft] = useState<StatisticalTableBlock>(() =>
    structuredClone(table),
  );
  const [activeTab, setActiveTab] = useState<'grid' | 'structure'>('grid');
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [groupTitleId, setGroupTitleId] = useState('Jenis Kelamin');
  const [groupTitleEn, setGroupTitleEn] = useState('Sex');
  const importInputRef = useRef<HTMLInputElement>(null);
  const close = useEditorStore((state) => state.closeTableEditor);
  const updateTableBlock = useEditorStore((state) => state.updateTableBlock);
  const apiBaseUrl = useEditorStore((state) => state.projectSettings.apiBaseUrl);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || syncing) return;
      event.preventDefault();
      if (groupDialogOpen) setGroupDialogOpen(false);
      else close();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [close, groupDialogOpen, syncing]);

  const visibleColumns = useMemo(
    () => draft.columns.filter((column) => column.visible),
    [draft.columns],
  );

  const updateColumn = (
    columnId: string,
    patch: Partial<StatisticalTableBlock['columns'][number]>,
  ) =>
    setDraft((current) => ({
      ...current,
      columns: current.columns.map((column) =>
        column.id === columnId ? { ...column, ...patch } : column,
      ),
    }));

  const updateCell = (
    rowId: string,
    columnId: string,
    value: string,
  ) =>
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row) =>
        row.id === rowId
          ? { ...row, cells: { ...row.cells, [columnId]: value } }
          : row,
      ),
    }));

  const moveColumn = (index: number, direction: -1 | 1) =>
    setDraft((current) => ({
      ...current,
      columns: moveItem(current.columns, index, index + direction),
    }));

  const moveRow = (index: number, direction: -1 | 1) =>
    setDraft((current) => ({
      ...current,
      rows: moveItem(current.rows, index, index + direction),
    }));

  const applyFormat = () =>
    setDraft((current) => ({
      ...current,
      layoutConfig: {
        ...current.layoutConfig,
        formatIndonesianNumber: true,
      },
    }));

  const applyTemplate = () =>
    setDraft((current) => applyBpsTableTemplate(current));

  const applyBpsRegionOrder = () =>
    setDraft((current) => sortBarruRegions(current));

  const syncDataset = async () => {
    setSyncing(true);
    setSyncError('');
    try {
      const generatedRules = createTableTransformRules(draft, table);
      const rules = draft.transformRules
        ? {
            ...draft.transformRules,
            ...generatedRules,
            cellOverrides: {
              ...draft.transformRules.cellOverrides,
              ...generatedRules.cellOverrides,
            },
          }
        : generatedRules;
      const fresh = await fetchBolataDataset(
        {
          id: draft.datasetId,
          datasetType: draft.datasetType ?? 'bda',
          title: draft.titleId,
        },
        apiBaseUrl,
      );
      setDraft({
        ...applyTableTransformRules(fresh, rules),
        datasetType: draft.datasetType ?? fresh.datasetType,
      });
    } catch (reason) {
      setSyncError(
        reason instanceof Error ? reason.message : 'Gagal sinkronisasi dataset',
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleImportSpreadsheet = async (file: File | undefined) => {
    if (!file) return;
    setSyncError('');
    try {
      const imported = await importSpreadsheetFile(file);
      setDraft((current) => ({
        ...imported,
        id: current.id,
        tableNumber: current.tableNumber,
        subchapterId: current.subchapterId,
        subchapterNumber: current.subchapterNumber,
        subchapterTitleId: current.subchapterTitleId,
        subchapterTitleEn: current.subchapterTitleEn,
        renderSubchapter: current.renderSubchapter,
      }));
    } catch (reason) {
      setSyncError(
        reason instanceof Error
          ? reason.message
          : 'Gagal mengimpor file CSV/Excel',
      );
    }
  };

  const applyGroupHeader = () => {
    setDraft((current) => ({
      ...current,
      columns: current.columns.map((column) =>
        column.visible
          ? { ...column, groupTitleId, groupTitleEn }
          : column,
      ),
    }));
    setGroupDialogOpen(false);
  };

  const save = () => {
    const transformRules = createTableTransformRules(draft, table);
    updateTableBlock(tableElementId, {
      ...draft,
      isPlaceholder: false,
      transformRules,
    });
    close();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-border bg-panel px-4">
        <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-primary/30 bg-primary/14 text-primary">
          <Table2 className="size-4 stroke-[1.75]" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xs font-semibold text-foreground">
            Table Workbench · {draft.titleId || `Dataset ${draft.datasetId}`}
          </h2>
          <p className="font-mono text-[10px] tabular-nums text-muted-foreground">
            Dataset {draft.datasetId} · {draft.rows.length} baris · {draft.columns.length} kolom
          </p>
        </div>

        <div className="flex items-center gap-0.5 rounded-lg border border-border/70 bg-background/60 p-0.5">
          <Button
            variant={activeTab === 'grid' ? 'secondary' : 'ghost'}
            size="xs"
            onClick={() => setActiveTab('grid')}
          >
            <Table2 /> Grid
          </Button>
          <Button
            variant={activeTab === 'structure' ? 'secondary' : 'ghost'}
            size="xs"
            onClick={() => setActiveTab('structure')}
          >
            <Columns3 /> Struktur
          </Button>
        </div>

        <Button size="sm" variant="default" onClick={save}>
          <Save /> Terapkan
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={close}
          aria-label="Tutup editor tabel"
          className="text-muted-foreground hover:text-foreground"
        >
          <X />
        </Button>
      </header>

      <div className="flex h-11 shrink-0 flex-wrap items-center gap-1.5 border-b border-border bg-panel/80 px-4">
        <Button variant="outline" size="xs" onClick={applyBpsRegionOrder}>
          <ArrowUpDown /> Urutkan Kecamatan Barru
        </Button>
        <Button variant="outline" size="xs" onClick={applyFormat}>
          <Hash /> Format Angka BPS
        </Button>
        <Button
          variant={groupDialogOpen ? 'secondary' : 'outline'}
          size="xs"
          onClick={() => setGroupDialogOpen((open) => !open)}
        >
          <Merge /> Group Header
        </Button>
        <Button variant="outline" size="xs" onClick={applyTemplate}>
          <LayoutTemplate /> Template BPS
        </Button>
        <Button
          variant="outline"
          size="xs"
          onClick={() => importInputRef.current?.click()}
        >
          <FileSpreadsheet /> Impor CSV/Excel
        </Button>
        <input
          ref={importInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          hidden
          onChange={(event) => {
            void handleImportSpreadsheet(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <Button
          variant="outline"
          size="xs"
          disabled={syncing || draft.datasetId <= 0}
          onClick={() => void syncDataset()}
        >
          <RefreshCw className={syncing ? 'animate-spin' : ''} />
          {syncing ? 'Sinkronisasi...' : 'Sync API'}
        </Button>

        <span className="mx-1 h-5 w-px bg-border" />

        <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground select-none hover:text-foreground">
          <input
            type="checkbox"
            checked={draft.layoutConfig.formatIndonesianNumber}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                layoutConfig: {
                  ...current.layoutConfig,
                  formatIndonesianNumber: event.target.checked,
                },
              }))
            }
            className="accent-primary"
          />
          <span>Format ID</span>
        </label>

        <div className="flex-1" />

        <div className="flex items-center gap-1.5">
          <ScrubbyInput
            label="Baris/hal"
            value={draft.layoutConfig.maxRowsPerPage}
            min={1}
            max={60}
            className="w-28"
            onChange={(value) =>
              setDraft((current) => ({
                ...current,
                layoutConfig: { ...current.layoutConfig, maxRowsPerPage: value },
              }))
            }
            onCommitStart={() => undefined}
            onCommitEnd={() => undefined}
          />
          <ScrubbyInput
            label="Kolom/hal"
            value={draft.layoutConfig.maxColsPerPage}
            min={1}
            max={20}
            className="w-28"
            onChange={(value) =>
              setDraft((current) => ({
                ...current,
                layoutConfig: { ...current.layoutConfig, maxColsPerPage: value },
              }))
            }
            onCommitStart={() => undefined}
            onCommitEnd={() => undefined}
          />
        </div>
      </div>

      {groupDialogOpen && (
        <div className="flex shrink-0 items-center gap-2 border-b border-border bg-accent/35 px-4 py-2">
          <Merge className="size-3.5 shrink-0 text-primary" />
          <span className="text-[11px] font-medium text-foreground">
            Induk header kolom tampil:
          </span>
          <Input
            value={groupTitleId}
            onChange={(e) => setGroupTitleId(e.target.value)}
            placeholder="Judul Indonesia"
            className="h-7 w-48 text-[11px]"
          />
          <Input
            value={groupTitleEn}
            onChange={(e) => setGroupTitleEn(e.target.value)}
            placeholder="English title"
            className="h-7 w-48 text-[11px] italic"
          />
          <Button size="xs" variant="default" onClick={applyGroupHeader}>
            Terapkan
          </Button>
          <Button
            size="xs"
            variant="ghost"
            onClick={() => setGroupDialogOpen(false)}
          >
            Batal
          </Button>
        </div>
      )}

      {activeTab === 'grid' ? (
        <div className="min-h-0 flex-1 overflow-auto p-4">
          <div className="mb-4 grid grid-cols-2 gap-2.5 rounded-lg border border-border bg-panel p-3.5">
            <label className="text-[10.5px] font-medium text-muted-foreground">
              Nomor tabel (otomatis)
              <Input
                value={draft.tableNumber}
                readOnly
                className={`${inputClass} mt-1 font-mono tabular-nums`}
                placeholder="Dihitung dari subbab"
              />
            </label>
            <label className="text-[10.5px] font-medium text-muted-foreground">
              Nomor subbab
              <Input
                value={draft.subchapterNumber ?? ''}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    subchapterNumber: event.target.value,
                  }))
                }
                className={`${inputClass} mt-1 font-mono tabular-nums`}
              />
            </label>
            <label className="text-[10.5px] font-medium text-muted-foreground">
              Subbab Indonesia
              <Input
                value={draft.subchapterTitleId ?? ''}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    subchapterTitleId: event.target.value,
                  }))
                }
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className="text-[10.5px] font-medium text-muted-foreground">
              Subbab Inggris
              <Input
                value={draft.subchapterTitleEn ?? ''}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    subchapterTitleEn: event.target.value,
                  }))
                }
                className={`${inputClass} mt-1 italic`}
              />
            </label>
            <label className="text-[10.5px] font-medium text-muted-foreground">
              Judul Indonesia
              <Input
                value={draft.titleId}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, titleId: event.target.value }))
                }
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className="text-[10.5px] font-medium text-muted-foreground">
              Judul Inggris
              <Input
                value={draft.titleEn}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, titleEn: event.target.value }))
                }
                className={`${inputClass} mt-1 italic`}
              />
            </label>
            <label className="text-[10.5px] font-medium text-muted-foreground">
              Sumber Indonesia
              <Input
                value={draft.sourceId}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    sourceId: event.target.value,
                  }))
                }
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className="text-[10.5px] font-medium text-muted-foreground">
              Sumber Inggris
              <Input
                value={draft.sourceEn}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    sourceEn: event.target.value,
                  }))
                }
                className={`${inputClass} mt-1 italic`}
              />
            </label>
            <label className="text-[10.5px] font-medium text-muted-foreground">
              Catatan Indonesia
              <Input
                value={draft.notesId}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    notesId: event.target.value,
                  }))
                }
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className="text-[10.5px] font-medium text-muted-foreground">
              Catatan Inggris
              <Input
                value={draft.notesEn}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    notesEn: event.target.value,
                  }))
                }
                className={`${inputClass} mt-1 italic`}
              />
            </label>
          </div>
          <div className="inline-block min-w-full overflow-hidden rounded-lg border border-border bg-card">
            <table className="border-collapse text-[11px]">
              <thead>
                <tr className="bg-muted/50">
                  <th className="sticky left-0 z-10 w-10 border-r border-b border-border bg-muted px-2 py-2 text-center font-mono text-[10px] text-muted-foreground">
                    #
                  </th>
                  {draft.columns.map((column, index) => (
                    <th
                      key={column.id}
                      className={`min-w-40 border-r border-b border-border px-2 py-1.5 font-normal ${
                        column.visible ? '' : 'bg-muted/30 opacity-50'
                      }`}
                    >
                      <div className="flex items-center gap-1">
                        <Input
                          value={column.labelId}
                          onChange={(event) =>
                            updateColumn(column.id, { labelId: event.target.value })
                          }
                          className={inputClass}
                          aria-label={`Header Indonesia kolom ${index + 1}`}
                        />
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          disabled={index === 0}
                          onClick={() => moveColumn(index, -1)}
                          aria-label="Geser kolom ke kiri"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <ArrowLeft />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          disabled={index === draft.columns.length - 1}
                          onClick={() => moveColumn(index, 1)}
                          aria-label="Geser kolom ke kanan"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <ArrowRight />
                        </Button>
                      </div>
                      <Input
                        value={column.labelEn}
                        onChange={(event) =>
                          updateColumn(column.id, { labelEn: event.target.value })
                        }
                        className={`${inputClass} mt-1 italic`}
                        aria-label={`Header Inggris kolom ${index + 1}`}
                      />
                      <Input
                        value={column.groupTitleId ?? ''}
                        onChange={(event) =>
                          updateColumn(column.id, { groupTitleId: event.target.value })
                        }
                        placeholder="Induk header ID"
                        className={`${inputClass} mt-1`}
                      />
                      <Input
                        value={column.groupTitleEn ?? ''}
                        onChange={(event) =>
                          updateColumn(column.id, { groupTitleEn: event.target.value })
                        }
                        placeholder="Group header EN"
                        className={`${inputClass} mt-1 italic`}
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {draft.rows.map((row, rowIndex) => (
                  <tr
                    key={row.id}
                    className={
                      row.isTotalRow
                        ? 'bg-primary/10 font-semibold'
                        : 'hover:bg-accent/25'
                    }
                  >
                    <th className="sticky left-0 z-10 border-r border-b border-border bg-card px-1 py-1 font-normal">
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                          {rowIndex + 1}
                        </span>
                        <div className="flex items-center">
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            disabled={rowIndex === 0}
                            onClick={() => moveRow(rowIndex, -1)}
                            aria-label="Geser baris ke atas"
                            className="size-5 text-muted-foreground [&_svg]:size-3"
                          >
                            <ArrowUp />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            disabled={rowIndex === draft.rows.length - 1}
                            onClick={() => moveRow(rowIndex, 1)}
                            aria-label="Geser baris ke bawah"
                            className="size-5 text-muted-foreground [&_svg]:size-3"
                          >
                            <ArrowDown />
                          </Button>
                        </div>
                      </div>
                    </th>
                    {draft.columns.map((column) => (
                      <td
                        key={column.id}
                        className={`border-r border-b border-border p-0 ${
                          column.visible ? '' : 'hidden'
                        }`}
                      >
                        <Input
                          value={String(row.cells[column.id] ?? '')}
                          onChange={(event) =>
                            updateCell(row.id, column.id, event.target.value)
                          }
                          className="h-8 rounded-none border-0 bg-transparent text-[11px] tabular-nums focus-visible:ring-1 focus-visible:ring-inset"
                          style={{ textAlign: column.align }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="mx-auto max-w-4xl space-y-2">
            {draft.columns.map((column, index) => (
              <section
                key={column.id}
                className="grid grid-cols-[36px_1fr_1fr_104px_88px_88px_92px] items-center gap-2.5 rounded-lg border border-border bg-panel p-2.5"
              >
                <span className="text-center font-mono text-[10.5px] tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[11.5px] font-medium text-foreground">
                    {column.labelId}
                  </p>
                  <p className="truncate text-[10px] italic text-muted-foreground">
                    {column.labelEn}
                  </p>
                </div>
                <Input
                  value={column.groupTitleId ?? ''}
                  onChange={(event) =>
                    updateColumn(column.id, { groupTitleId: event.target.value })
                  }
                  placeholder="Induk header"
                  className={inputClass}
                />
                <ScrubbyInput
                  label="W"
                  value={column.widthPt}
                  min={32}
                  max={240}
                  suffix="pt"
                  onChange={(value) =>
                    updateColumn(column.id, { widthPt: value })
                  }
                />
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-foreground/90">
                  <input
                    type="checkbox"
                    checked={column.visible}
                    onChange={(event) =>
                      updateColumn(column.id, { visible: event.target.checked })
                    }
                    className="accent-primary"
                  />
                  <span>Tampil</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-foreground/90">
                  <input
                    type="checkbox"
                    checked={column.isStickyKey ?? false}
                    onChange={(event) =>
                      updateColumn(column.id, { isStickyKey: event.target.checked })
                    }
                    className="accent-primary"
                  />
                  <span>Kunci</span>
                </label>
                <select
                  value={column.align}
                  onChange={(event) =>
                    updateColumn(column.id, {
                      align: event.target.value as 'left' | 'center' | 'right',
                    })
                  }
                  className="h-7 rounded-md border border-border/90 bg-background/60 px-2 text-[11px] text-foreground outline-none focus-visible:border-ring"
                >
                  <option value="left">Kiri</option>
                  <option value="center">Tengah</option>
                  <option value="right">Kanan</option>
                </select>
              </section>
            ))}
            <section className="rounded-lg border border-border bg-panel p-3.5">
              <h3 className="mb-2.5 text-[11.5px] font-semibold text-foreground">
                Penanda Baris Total
              </h3>
              <div className="grid grid-cols-2 gap-1">
                {draft.rows.map((row, index) => (
                  <label
                    key={row.id}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[11px] hover:bg-accent/45"
                  >
                    <input
                      type="checkbox"
                      checked={row.isTotalRow ?? false}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          rows: current.rows.map((item) =>
                            item.id === row.id
                              ? { ...item, isTotalRow: event.target.checked }
                              : item,
                          ),
                        }))
                      }
                      className="accent-primary"
                    />
                    <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                      {index + 1}.
                    </span>
                    <span className="truncate">
                      {String(row.cells[draft.columns[0]?.id] ?? '')}
                    </span>
                  </label>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      <footer className="flex h-11 shrink-0 items-center gap-3 border-t border-border bg-panel px-4">
        {syncError && (
          <span role="alert" className="truncate text-[11px] text-destructive">
            {syncError}
          </span>
        )}
        <span className="font-mono text-[10.5px] tabular-nums text-muted-foreground">
          Pratinjau: {visibleColumns.length} kolom × {draft.rows.length} baris
        </span>
        <span aria-hidden="true" className="text-border">·</span>
        <span className="font-mono text-[10.5px] tabular-nums text-muted-foreground">
          Format angka:{' '}
          {draft.layoutConfig.formatIndonesianNumber
            ? formatIndonesianNumber(1234.56)
            : '1234.56'}
        </span>
        <div className="flex-1" />
        <Button variant="ghost" size="sm" onClick={close}>
          Batal
        </Button>
        <Button variant="default" size="sm" onClick={save}>
          <Save /> Terapkan & Tutup
        </Button>
      </footer>
    </div>
  );
}
