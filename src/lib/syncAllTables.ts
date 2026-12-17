import { fetchBolataDataset } from '@/services/bolataApi';
import { useEditorStore } from '@/store/useEditorStore';
import { planApiTableSync } from './syncAllTablesPlan';
import { applyTableTransformRules } from './tableUtils';

export interface SyncAllResult {
  total: number;
  updated: number;
  failed: number;
  errors: string[];
  openedCatalog?: boolean;
}

/**
 * Menyinkronkan seluruh tabel API (datasetId > 0) pada buku secara berurutan
 * sambil mempertahankan TableTransformRules setiap tabel.
 * Jika belum ada tabel API yang terhubung, katalog dataset Bolata dibuka
 * otomatis agar pengguna dapat langsung memilih dataset.
 */
export async function syncAllApiTables(): Promise<SyncAllResult> {
  const store = useEditorStore.getState();
  const baseUrl = store.projectSettings.apiBaseUrl;
  const plan = planApiTableSync(store.pages, store.activePageId);

  const entries = plan.boundTables;
  if (entries.length === 0) {
    if (plan.placeholderTarget) {
      if (plan.placeholderTarget.pageId !== store.activePageId) {
        store.selectPage(plan.placeholderTarget.pageId);
      }
      useEditorStore
        .getState()
        .openDatasetCatalog(plan.placeholderTarget.elementId);
      useEditorStore
        .getState()
        .showToast(
          'Slot tabel masih kosong — pilih dataset Bolata untuk mengisinya.',
          'info',
        );
    } else {
      store.openGlobalDatasetCatalog();
      store.showToast(
        'Belum ada tabel API Bolata di buku — pilih dataset dari katalog untuk ditambahkan.',
        'info',
      );
    }
    return { total: 0, updated: 0, failed: 0, errors: [], openedCatalog: true };
  }

  store.showToast(`Menyinkronkan ${entries.length} tabel dari API...`, 'info');

  let updated = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const { elementId, table } of entries) {
    try {
      const fresh = await fetchBolataDataset(
        {
          id: table.datasetId,
          datasetType: table.datasetType ?? 'bda',
          title: table.titleId,
        },
        baseUrl,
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

      useEditorStore.getState().updateTableBlock(elementId, {
        ...merged,
        id: table.id,
        datasetType: table.datasetType ?? fresh.datasetType,
        isPlaceholder: false,
      });
      updated += 1;
    } catch (reason) {
      failed += 1;
      errors.push(
        `Dataset ${table.datasetId}: ${
          reason instanceof Error ? reason.message : 'Gagal sinkronisasi'
        }`,
      );
    }
  }

  if (failed === 0) {
    useEditorStore
      .getState()
      .showToast(`Berhasil menyinkronkan ${updated} tabel API.`, 'success');
  } else {
    useEditorStore
      .getState()
      .showToast(
        `Sinkronisasi selesai: ${updated} berhasil, ${failed} gagal.`,
        'error',
      );
  }

  return { total: entries.length, updated, failed, errors };
}
