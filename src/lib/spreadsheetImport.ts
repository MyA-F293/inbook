import * as XLSX from 'xlsx';
import type {
  StatisticalTableBlock,
  TableColumnConfig,
  TableRowItem,
} from '@/types/book';
import { localizeBpsLabel, translateBpsTitle } from './bpsGlossary';
import { applyBpsTableTemplate } from './tablePresets';
import { inferColumnAlignments } from './tableUtils';

const createId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const cleanFilenameTitle = (filename: string) =>
  filename
    .replace(/\.(xlsx|xls|csv)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const normalizeCell = (value: unknown): string | number | null => {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const text = String(value).trim();
  if (!text) return null;
  const normalizedNum = text.replace(/\s/g, '');
  if (/^-?\d+(\.\d+)?$/.test(normalizedNum)) {
    const parsed = Number(normalizedNum);
    if (Number.isFinite(parsed)) return parsed;
  }
  return text;
};

/**
 * Mengimpor file .csv, .xlsx, atau .xls menjadi StatisticalTableBlock
 * berformat standar BPS (header bilingual, alignment otomatis, deteksi total).
 */
export async function importSpreadsheetFile(
  file: File,
): Promise<StatisticalTableBlock> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File spreadsheet tidak memiliki lembar kerja (sheet).');
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  const nonEmptyRows = rawMatrix.filter(
    (row) =>
      Array.isArray(row) &&
      row.some((cell) => String(cell ?? '').trim().length > 0),
  );

  if (nonEmptyRows.length < 2) {
    throw new Error(
      'File harus memiliki minimal 1 baris header dan 1 baris data.',
    );
  }

  // Jika baris pertama hanya berisi 1 sel (judul tabel di Excel), pakai sebagai judul
  let explicitTitle = '';
  let headerRowIndex = 0;
  const firstRowNonEmpty = nonEmptyRows[0].filter(
    (cell) => String(cell ?? '').trim().length > 0,
  );
  if (firstRowNonEmpty.length === 1 && nonEmptyRows.length >= 3) {
    explicitTitle = String(firstRowNonEmpty[0]).trim();
    headerRowIndex = 1;
  }

  const headerRow = nonEmptyRows[headerRowIndex];
  const dataRows = nonEmptyRows.slice(headerRowIndex + 1);
  const colCount = Math.max(
    headerRow.length,
    ...dataRows.map((row) => row.length),
  );

  if (colCount === 0) {
    throw new Error('Tidak ditemukan kolom yang valid pada file spreadsheet.');
  }

  const columns: TableColumnConfig[] = Array.from({ length: colCount }, (_, index) => {
    const rawLabel = String(headerRow[index] ?? '').trim() || `Kolom ${index + 1}`;
    const localized = localizeBpsLabel(rawLabel);
    const labelId = localized.id || rawLabel;
    const labelEn = localized.en || labelId;
    return {
      id: createId(`col-${index + 1}`),
      sourceKey: `col_${index + 1}`,
      labelId,
      labelEn,
      columnNumber: `(${index + 1})`,
      widthPt: Math.max(54, Math.min(130, labelId.length * 5.2 + 24)),
      align: index === 0 ? 'left' : 'center',
      visible: true,
      isStickyKey: index === 0,
    };
  });

  const rows: TableRowItem[] = dataRows.map((rawRow, rowIndex) => {
    const cells: Record<string, string | number | null> = {};
    columns.forEach((col, colIndex) => {
      cells[col.id] = normalizeCell(rawRow[colIndex]);
    });
    const firstLabel = String(cells[columns[0]?.id] ?? '').toLowerCase();
    return {
      id: createId(`row-${rowIndex + 1}`),
      isTotalRow:
        firstLabel.includes('jumlah') ||
        firstLabel.includes('total') ||
        firstLabel.includes('kabupaten'),
      cells,
    };
  });

  const titleId = explicitTitle || cleanFilenameTitle(file.name) || 'Tabel Impor';
  const titleEn = translateBpsTitle(titleId);

  return applyBpsTableTemplate({
    id: createId('table'),
    datasetId: 0,
    tableNumber: '',
    titleId,
    titleEn,
    columns: inferColumnAlignments(columns, rows),
    rows,
    notesId: '',
    notesEn: '',
    sourceId: `Impor file: ${file.name}`,
    sourceEn: `Imported file: ${file.name}`,
    layoutConfig: {
      fontSizePt: 8.5,
      maxRowsPerPage: 15,
      maxColsPerPage: 3,
      formatIndonesianNumber: true,
    },
  });
}
