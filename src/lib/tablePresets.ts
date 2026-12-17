import type {
  StatisticalTableBlock,
  TablePresentationConfig,
} from '../types/book';
import { DOCUMENT_FONT_FAMILY } from '../types/document';

/**
 * Versi tampilan tabel BPS. Naikkan bila preset berubah agar tabel lama yang
 * tersimpan di localStorage ikut dimutakhirkan saat proyek dimuat.
 */
export const BPS_TABLE_PRESENTATION_VERSION = 4;

/**
 * Referensi visual: tabel buku statistik BPS (header oranye pekat, band nomor
 * kolom oranye muda, baris belang krem, baris total oranye, teks hitam).
 */
export const BPS_TABLE_PRESENTATION: TablePresentationConfig = {
  headerFill: '#f5821f',
  headerTextColor: '#231f20',
  rowLineColor: '#f6ddc6',
  alternateRowFill: '#fdf3e9',
  totalFill: '#f5821f',
  titleTextColor: '#231f20',
  mutedTextColor: '#4b5563',
  tableNumberWidthPt: 30,
  titleGapPt: 19,
  fontFamily: DOCUMENT_FONT_FAMILY,
  presetVersion: BPS_TABLE_PRESENTATION_VERSION,
  columnNumberFill: '#fbcb9e',
  columnNumberTextColor: '#231f20',
  columnNumberRuleColor: '#231f20',
  captionLabelWidthPt: 36,
  subchapterIndentPt: 44,
};

export const BPS_TABLE_TEMPLATE = {
  id: 'bps-standard',
  name: 'Tabel Statistik BPS',
  description:
    'Header oranye, band nomor kolom, judul bilingual, baris total, dan catatan/sumber.',
  presentation: BPS_TABLE_PRESENTATION,
  layoutConfig: {
    fontSizePt: 8.5,
    maxRowsPerPage: 15,
    maxColsPerPage: 3,
    formatIndonesianNumber: true,
  },
} as const;

/**
 * Tabel dengan template BPS memakai preset terkini; presentasi kustom yang
 * sudah bertanda versi tetap dihormati.
 */
export const resolveTablePresentation = (
  table: StatisticalTableBlock,
): TablePresentationConfig => {
  const presentation = table.presentation;
  if (!presentation) return BPS_TABLE_PRESENTATION;
  if (presentation.presetVersion === BPS_TABLE_PRESENTATION_VERSION) {
    return presentation;
  }
  // Preset lama (tanpa versi) diganti penuh agar warna/ukuran baru berlaku.
  return BPS_TABLE_PRESENTATION;
};

export const applyBpsTableTemplate = (
  table: StatisticalTableBlock,
): StatisticalTableBlock => ({
  ...table,
  templateId: 'bps-standard',
  presentation: BPS_TABLE_PRESENTATION,
  layoutConfig: {
    ...table.layoutConfig,
    fontSizePt: 8.5,
    maxRowsPerPage: 15,
    maxColsPerPage: 3,
    formatIndonesianNumber: true,
  },
});
