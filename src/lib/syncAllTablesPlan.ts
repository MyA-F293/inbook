import type { BookPage, StatisticalTableBlock } from '../types/book';

export interface BoundApiTableEntry {
  pageId: string;
  elementId: string;
  table: StatisticalTableBlock;
}

export interface PlaceholderTableTarget {
  pageId: string;
  elementId: string;
}

export interface ApiTableSyncPlan {
  boundTables: BoundApiTableEntry[];
  placeholderTarget: PlaceholderTableTarget | null;
}

/**
 * Menganalisis seluruh halaman buku untuk menentukan daftar tabel Bolata API
 * unik (datasetId > 0) yang dapat disinkronkan serta slot tabel placeholder
 * terdekat bila belum ada tabel API yang terhubung.
 */
export function planApiTableSync(
  pages: BookPage[],
  activePageId: string,
): ApiTableSyncPlan {
  const uniqueTables = new Map<string, BoundApiTableEntry>();
  let activePlaceholder: PlaceholderTableTarget | null = null;
  let firstPlaceholder: PlaceholderTableTarget | null = null;

  for (const page of pages) {
    for (const element of page.localElements) {
      if (element.type !== 'table') continue;

      if (element.table.isPlaceholder) {
        if (!firstPlaceholder) {
          firstPlaceholder = { pageId: page.id, elementId: element.id };
        }
        if (page.id === activePageId && !activePlaceholder) {
          activePlaceholder = { pageId: page.id, elementId: element.id };
        }
        continue;
      }

      if (element.table.datasetId > 0 && !uniqueTables.has(element.table.id)) {
        uniqueTables.set(element.table.id, {
          pageId: page.id,
          elementId: element.id,
          table: element.table,
        });
      }
    }
  }

  return {
    boundTables: Array.from(uniqueTables.values()),
    placeholderTarget: activePlaceholder ?? firstPlaceholder,
  };
}
