import type { TableColumnConfig } from '@/types/book';

export interface TableGroupSpan {
  start: number;
  end: number;
  titleId: string;
  titleEn: string;
}

/**
 * Mengelompokkan kolom bersebelahan dengan induk header (ID + EN) yang sama
 * untuk dirender sebagai header grup bilingual di atas kolom tabel BPS.
 */
export const buildTableGroupSpans = (
  columns: Pick<TableColumnConfig, 'groupTitleId' | 'groupTitleEn'>[],
): TableGroupSpan[] => {
  const spans: TableGroupSpan[] = [];

  columns.forEach((column, index) => {
    const titleId = (column.groupTitleId ?? '').trim();
    const rawEn = (column.groupTitleEn ?? '').trim();
    const titleEn = rawEn && rawEn !== titleId ? rawEn : '';
    if (!titleId) return;

    const previous = spans[spans.length - 1];
    if (
      previous &&
      previous.end === index &&
      previous.titleId === titleId &&
      previous.titleEn === titleEn
    ) {
      previous.end = index + 1;
      return;
    }

    spans.push({ start: index, end: index + 1, titleId, titleEn });
  });

  return spans;
};
