import { Database, RefreshCw, TableProperties } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { applyTableTransformRules } from '@/lib/tableUtils';
import { fetchBolataDataset } from '@/services/bolataApi';
import { useEditorStore } from '@/store/useEditorStore';
import type { TableElement } from '@/types/document';

export function TableInspector({ element }: { element: TableElement }) {
  const [syncing, setSyncing] = useState(false);
  const openTableEditor = useEditorStore((state) => state.openTableEditor);
  const openDatasetCatalog = useEditorStore(
    (state) => state.openDatasetCatalog,
  );
  const apiBaseUrl = useEditorStore(
    (state) => state.projectSettings.apiBaseUrl,
  );

  const { table } = element;
  const isApiBound = !table.isPlaceholder && table.datasetId > 0;
  const typeLabel = (table.datasetType ?? 'bda').toUpperCase();

  const handleSyncSingle = async () => {
    if (syncing || !isApiBound) return;
    setSyncing(true);
    try {
      const fresh = await fetchBolataDataset(
        {
          id: table.datasetId,
          datasetType: table.datasetType ?? 'bda',
          title: table.titleId,
        },
        apiBaseUrl,
      );
      const merged = table.transformRules
        ? applyTableTransformRules(fresh, table.transformRules)
        : {
            ...fresh,
            id: table.id,
            tableNumber: table.tableNumber,
            subchapterId: table.subchapterId,
            subchapterNumber: table.subchapterNumber,
            subchapterTitleId: table.subchapterTitleId,
            subchapterTitleEn: table.subchapterTitleEn,
            renderSubchapter: table.renderSubchapter,
          };

      const store = useEditorStore.getState();
      store.updateTableBlock(element.id, {
        ...merged,
        id: table.id,
        datasetType: table.datasetType ?? fresh.datasetType,
        isPlaceholder: false,
      });
      store.showToast(
        `Tabel #${table.datasetId} (${typeLabel}) berhasil disinkronkan.`,
        'success',
      );
    } catch (reason) {
      useEditorStore
        .getState()
        .showToast(
          reason instanceof Error
            ? reason.message
            : 'Gagal menyinkronkan tabel dari API.',
          'error',
        );
    } finally {
      setSyncing(false);
    }
  };

  const sourceMeta = table.isPlaceholder
    ? 'Slot kosong · Belum terhubung API'
    : isApiBound
      ? `Dataset #${table.datasetId} (${typeLabel})`
      : 'Tabel lokal (CSV / Excel)';

  return (
    <div className="space-y-1.5 border-b border-border/80 py-2.5">
      {table.isPlaceholder && (
        <Button
          variant="default"
          size="sm"
          className="w-full justify-center"
          onClick={() => openDatasetCatalog(element.id)}
        >
          <Database /> Pilih Dataset API
        </Button>
      )}
      <Button
        variant="outline"
        size="sm"
        className="w-full justify-center"
        onClick={() => openTableEditor(element.id)}
      >
        <TableProperties /> Edit Data & Struktur Tabel
      </Button>
      {isApiBound && (
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-center"
          disabled={syncing}
          onClick={() => void handleSyncSingle()}
        >
          <RefreshCw className={syncing ? 'animate-spin' : ''} />
          {syncing ? 'Menyinkronkan...' : 'Sync Tabel Ini dari API'}
        </Button>
      )}
      <p className="pt-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
        {sourceMeta} · {table.rows.length} baris · {table.columns.length} kolom
      </p>
    </div>
  );
}
