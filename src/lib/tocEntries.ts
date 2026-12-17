import type { BookPage } from '@/types/book';
import { parseSubchapterText } from './subchapter';

export interface TocEntry {
  left: string;
  sub?: string;
  folio: string;
}

const IGNORED_TOC_LABELS = new Set(['daftar isi', 'daftar tabel']);

export const isGeneratedTocPage = (page: BookPage): boolean =>
  page.id === 'book-page-toc' ||
  IGNORED_TOC_LABELS.has(page.label.trim().toLowerCase());

/**
 * Mengumpulkan entri Daftar Isi atau Daftar Tabel dari seluruh halaman buku,
 * sambil mengecualikan halaman Daftar Isi / Daftar Tabel itu sendiri agar
 * pembaruan berulang tidak mengindeks judulnya sendiri.
 */
export const collectTocEntries = (
  pages: BookPage[],
  mode: 'toc' | 'tables',
): TocEntry[] => {
  const isTables = mode === 'tables';
  const rows: TocEntry[] = [];
  const seen = new Set<string>();

  for (const page of pages) {
    if (isGeneratedTocPage(page)) continue;
    const folio = page.displayPageNumber || String(page.pageIndex + 1);

    if (!isTables) {
      for (const el of page.localElements) {
        if (
          el.type === 'text' &&
          el.semanticRole &&
          el.semanticRole !== 'body' &&
          !el.id.startsWith('toc-') &&
          !seen.has(el.id)
        ) {
          seen.add(el.id);
          const sub =
            el.semanticRole === 'subchapter-title'
              ? parseSubchapterText(el)
              : null;
          rows.push({
            left: sub ? `${sub.number}  ${sub.titleId}` : el.text,
            sub: sub?.titleEn || undefined,
            folio,
          });
        }
      }
    }

    for (const el of page.localElements) {
      if (
        el.type === 'table' &&
        !el.table.isPlaceholder &&
        !seen.has(el.table.id)
      ) {
        seen.add(el.table.id);
        rows.push({
          left: `Tabel ${el.table.tableNumber || el.table.datasetId}  ${el.table.titleId}`,
          sub: el.table.titleEn || undefined,
          folio,
        });
      }
    }
  }

  return rows;
};
