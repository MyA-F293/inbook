import type { ChartType, StatisticalTableBlock } from '@/types/book';
import type { ChartElement } from '@/types/document';

export const CHART_PALETTE = [
  '#ea580c', // BPS orange
  '#2563eb', // sapphire blue
  '#0d9488', // teal
  '#d97706', // amber
  '#7c3aed', // violet
  '#059669', // emerald
  '#dc2626', // crimson
  '#4f46e5', // indigo
];

export function createDefaultChartProps(
  chartType: ChartType = 'bar',
): ChartElement['chart'] {
  if (chartType === 'pyramid') {
    return {
      chartType: 'pyramid',
      titleId: 'Piramida Penduduk Menurut Kelompok Umur',
      titleEn: 'Population Pyramid by Age Group',
      categories: [
        { id: '0–14', en: '0–14' },
        { id: '15–29', en: '15–29' },
        { id: '30–44', en: '30–44' },
        { id: '45–59', en: '45–59' },
        { id: '60+', en: '60+' },
      ],
      series: [
        {
          id: 'male',
          labelId: 'Laki-laki',
          labelEn: 'Male',
          values: [24200, 22800, 20400, 15100, 9200],
          color: '#2563eb',
        },
        {
          id: 'female',
          labelId: 'Perempuan',
          labelEn: 'Female',
          values: [23100, 22100, 20900, 16200, 10800],
          color: '#ea580c',
        },
      ],
      sourceId: 'BPS Kabupaten Barru',
      sourceEn: 'BPS-Statistics Barru Regency',
    };
  }

  return {
    chartType,
    titleId: 'Luas Wilayah Menurut Kecamatan (km²)',
    titleEn: 'Total Area by District (sq.km)',
    categories: [
      { id: 'Tanete Riaja', en: 'Tanete Riaja' },
      { id: 'Pujananting', en: 'Pujananting' },
      { id: 'Tanete Rilau', en: 'Tanete Rilau' },
      { id: 'Barru', en: 'Barru' },
      { id: 'Soppeng Riaja', en: 'Soppeng Riaja' },
      { id: 'Balusu', en: 'Balusu' },
      { id: 'Mallusetasi', en: 'Mallusetasi' },
    ],
    series: [
      {
        id: 'series-1',
        labelId: 'Luas (km²)',
        labelEn: 'Area (sq.km)',
        values: [174.29, 314.26, 79.17, 199.32, 78.9, 112.2, 216.58],
        color: '#ea580c',
      },
    ],
    sourceId: 'BPS Kabupaten Barru',
    sourceEn: 'BPS-Statistics Barru Regency',
  };
}

const toNumber = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const cleaned = value.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '');
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * Mengonversi StatisticalTableBlock menjadi data grafik siap render.
 * Mengabaikan baris total dan mengambil hingga 10 kategori + 2 seri numerik pertama.
 */
export function buildChartFromTable(
  table: StatisticalTableBlock,
  chartType: ChartType = 'bar',
): ChartElement['chart'] {
  const visibleCols = table.columns.filter((c) => c.visible);
  const keyCol = visibleCols.find((c) => c.isStickyKey) ?? visibleCols[0];
  const dataRows = table.rows.filter((r) => !r.isTotalRow).slice(0, 10);

  const numericCols = visibleCols
    .filter((col) => col.id !== keyCol?.id)
    .filter((col) =>
      dataRows.some((row) => toNumber(row.cells[col.id]) !== null),
    )
    .slice(0, chartType === 'donut' ? 1 : 2);

  const categories = dataRows.map((row, idx) => {
    const label = keyCol ? String(row.cells[keyCol.id] ?? `Item ${idx + 1}`) : `Item ${idx + 1}`;
    return { id: label, en: label };
  });

  const series = numericCols.map((col, idx) => ({
    id: col.id,
    labelId: col.labelId,
    labelEn: col.labelEn,
    values: dataRows.map((row) => toNumber(row.cells[col.id]) ?? 0),
    color: CHART_PALETTE[idx % CHART_PALETTE.length],
  }));

  return {
    chartType,
    titleId: table.titleId,
    titleEn: table.titleEn,
    categories:
      categories.length > 0
        ? categories
        : [{ id: 'Data', en: 'Data' }],
    series:
      series.length > 0
        ? series
        : [
            {
              id: 'empty',
              labelId: 'Nilai',
              labelEn: 'Value',
              values: categories.map(() => 0),
              color: CHART_PALETTE[0],
            },
          ],
    sourceId: table.sourceId,
    sourceEn: table.sourceEn,
    boundTableId: table.id,
  };
}
