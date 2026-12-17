import type {
  StatisticalTableBlock,
  TableTransformRules,
} from '../types/book';

export const BARRU_REGION_ORDER = [
  'Tanete Riaja',
  'Pujananting',
  'Tanete Rilau',
  'Barru',
  'Soppeng Riaja',
  'Balusu',
  'Mallusetasi',
  'Kabupaten Barru',
] as const;

export const formatIndonesianNumber = (value: string | number | null) => {
  if (value == null || value === '') return '-';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return String(value);
    if (value === 0) return '-';
    return value.toLocaleString('id-ID', {
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2,
    });
  }
  const trimmed = value.trim();
  if (trimmed === '' || trimmed === '0') return '-';
  const numeric = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(numeric)) return value;
  return numeric.toLocaleString('id-ID', {
    minimumFractionDigits: Number.isInteger(numeric) ? 0 : 2,
    maximumFractionDigits: 2,
  });
};

/**
 * Kolom paling kiri (kolom kunci) rata kiri, kolom lainnya rata tengah —
 * termasuk bila isinya angka, mengikuti tata letak baku tabel statistik.
 */
export const inferColumnAlignments = (
  columns: StatisticalTableBlock['columns'],
  _rows: StatisticalTableBlock['rows'],
): StatisticalTableBlock['columns'] =>
  columns.map((column, index) => ({
    ...column,
    align:
      index === 0 || column.isStickyKey
        ? ('left' as const)
        : ('center' as const),
  }));

export const createTableTransformRules = (
  table: StatisticalTableBlock,
  original?: StatisticalTableBlock,
): TableTransformRules => ({
  columnOrder: table.columns.map((column) => column.id),
  rowOrder: table.rows.map((row) => row.id),
  hiddenColumnIds: table.columns
    .filter((column) => !column.visible)
    .map((column) => column.id),
  columnLabels: Object.fromEntries(
    table.columns.map((column) => [
      column.id,
      { id: column.labelId, en: column.labelEn },
    ]),
  ),
  columnGroups: Object.fromEntries(
    table.columns.map((column) => [
      column.id,
      { id: column.groupTitleId, en: column.groupTitleEn },
    ]),
  ),
  columnWidths: Object.fromEntries(
    table.columns.map((column) => [column.id, column.widthPt]),
  ),
  columnAlignments: Object.fromEntries(
    table.columns.map((column) => [column.id, column.align]),
  ),
  stickyColumnIds: table.columns
    .filter((column) => column.isStickyKey)
    .map((column) => column.id),
  totalRowIds: table.rows
    .filter((row) => row.isTotalRow)
    .map((row) => row.id),
  cellOverrides: original
    ? Object.fromEntries(
        table.rows.flatMap((row) =>
          Object.entries(row.cells).flatMap(([columnId, value]) => {
            const originalRow = original.rows.find((item) => item.id === row.id);
            if (!originalRow || originalRow.cells[columnId] === value) return [];
            return [[`${row.id}:${columnId}`, String(value ?? '')]];
          }),
        ),
      )
    : {},
  layout: table.layoutConfig,
  presentation: table.presentation,
  metadata: {
    tableNumber: table.tableNumber,
    subchapterNumber: table.subchapterNumber,
    subchapterTitleId: table.subchapterTitleId,
    subchapterTitleEn: table.subchapterTitleEn,
    renderSubchapter: table.renderSubchapter,
    titleId: table.titleId,
    titleEn: table.titleEn,
    notesId: table.notesId,
    notesEn: table.notesEn,
    sourceId: table.sourceId,
    sourceEn: table.sourceEn,
  },
});

export const applyTableTransformRules = (
  table: StatisticalTableBlock,
  rules: TableTransformRules,
) => {
  const columnById = new Map(table.columns.map((column) => [column.id, column]));
  const rowById = new Map(table.rows.map((row) => [row.id, row]));
  const orderedColumns = rules.columnOrder
    .map((id) => columnById.get(id))
    .filter((column): column is (typeof table.columns)[number] => Boolean(column));
  const remainingColumns = table.columns.filter(
    (column) => !rules.columnOrder.includes(column.id),
  );
  const orderedRows = rules.rowOrder
    .map((id) => rowById.get(id))
    .filter((row): row is (typeof table.rows)[number] => Boolean(row));
  const remainingRows = table.rows.filter((row) => !rules.rowOrder.includes(row.id));

  return {
    ...table,
    columns: [...orderedColumns, ...remainingColumns].map((column) => ({
      ...column,
      labelId: rules.columnLabels[column.id]?.id ?? column.labelId,
      labelEn: rules.columnLabels[column.id]?.en ?? column.labelEn,
      groupTitleId: rules.columnGroups[column.id]?.id,
      groupTitleEn: rules.columnGroups[column.id]?.en,
      widthPt: rules.columnWidths[column.id] ?? column.widthPt,
      align: rules.columnAlignments[column.id] ?? column.align,
      visible: !rules.hiddenColumnIds.includes(column.id),
      isStickyKey: rules.stickyColumnIds.includes(column.id),
    })),
    rows: [...orderedRows, ...remainingRows].map((row) => ({
      ...row,
      isTotalRow: rules.totalRowIds.includes(row.id),
      cells: Object.fromEntries(
        Object.entries(row.cells).map(([columnId, value]) => [
          columnId,
          rules.cellOverrides[`${row.id}:${columnId}`] ?? value,
        ]),
      ),
    })),
    layoutConfig: rules.layout,
    presentation: rules.presentation,
    tableNumber: rules.metadata.tableNumber,
    subchapterNumber: rules.metadata.subchapterNumber,
    subchapterTitleId: rules.metadata.subchapterTitleId,
    subchapterTitleEn: rules.metadata.subchapterTitleEn,
    renderSubchapter: rules.metadata.renderSubchapter,
    titleId: rules.metadata.titleId,
    titleEn: rules.metadata.titleEn,
    notesId: rules.metadata.notesId,
    notesEn: rules.metadata.notesEn,
    sourceId: rules.metadata.sourceId,
    sourceEn: rules.metadata.sourceEn,
  };
};

export const sortBarruRegions = (table: StatisticalTableBlock) => {
  const keyColumn = table.columns.find((column) => column.isStickyKey);
  const rank = (row: StatisticalTableBlock['rows'][number]) => {
    const value = keyColumn ? String(row.cells[keyColumn.id] ?? '') : '';
    const normalized = value.toLowerCase();
    const index = BARRU_REGION_ORDER.findIndex((region) =>
      normalized.includes(region.toLowerCase()),
    );
    return index < 0 ? Number.MAX_SAFE_INTEGER : index;
  };
  return {
    ...table,
    rows: [...table.rows].sort((a, b) => rank(a) - rank(b)),
  };
};

export const moveItem = <T>(items: T[], from: number, to: number) => {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const result = [...items];
  const [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
};
