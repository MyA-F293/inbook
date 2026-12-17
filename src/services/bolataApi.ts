import type {
  StatisticalTableBlock,
  TableColumnConfig,
  TableRowItem,
} from '../types/book';
import { localizeBpsLabel, translateBpsTitle } from '../lib/bpsGlossary';
import { applyBpsTableTemplate } from '../lib/tablePresets';
import { inferColumnAlignments } from '../lib/tableUtils';

export type BolataDatasetType = 'bda' | 'kda' | 'reguler';

export interface BolataDataset {
  /** Kunci unik `${datasetType}:${id}` agar 228 ID bentrok antara bda_kda & reguler tidak saling menimpa. */
  uid: string;
  id: number;
  datasetType: BolataDatasetType;
  title: string;
  titleEn?: string;
  category?: string;
  skpd?: string;
  year?: number;
  month?: string;
  description?: string;
  views?: number;
  downloads?: number;
  updatedAt?: string;
}

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toText = (value: unknown) => {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
};

const toOptionalNumber = (value: unknown): number | undefined => {
  if (value == null || value === '') return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
};

const findArray = (value: unknown): unknown[] => {
  if (Array.isArray(value)) return value;
  if (!isRecord(value)) return [];
  for (const key of ['data', 'rows', 'items', 'datasets', 'result', 'results']) {
    const nested = findArray(value[key]);
    if (nested.length) return nested;
  }
  return [];
};

const resolveBolataDatasetType = (record: UnknownRecord): BolataDatasetType => {
  const tipe = toText(record.tipe ?? record.type).trim().toLowerCase();
  if (tipe === 'bda') return 'bda';
  if (tipe === 'kda') return 'kda';
  if (tipe === 'reguler' || tipe === 'dataset') return 'reguler';
  const jenis = toText(record.jenis_data ?? record.jenisData).trim().toLowerCase();
  if (jenis === 'reguler') return 'reguler';
  return 'bda';
};

const normalizeCatalogItem = (value: unknown): BolataDataset | null => {
  if (!isRecord(value)) return null;
  const idValue =
    value.id ?? value.dataset_id ?? value.datasetId ?? value.kode ?? value.code;
  const id = Number(idValue);
  if (!Number.isFinite(id)) return null;
  const datasetType = resolveBolataDatasetType(value);
  const rawTitle = toText(
    value.title ?? value.title_id ?? value.judul ?? value.nama ?? value.name,
  )
    .replace(/\s+/g, ' ')
    .trim();

  return {
    uid: `${datasetType}:${id}`,
    id,
    datasetType,
    title: rawTitle || `Dataset ${id}`,
    titleEn: toText(value.title_en ?? value.titleEn ?? value.name_en).trim() || undefined,
    category: toText(value.category ?? value.kategori).trim() || undefined,
    skpd: toText(value.skpd ?? value.instansi ?? value.opd).trim() || undefined,
    year: toOptionalNumber(value.tahun ?? value.year),
    month: toText(value.bulan ?? value.month).trim() || undefined,
    description: toText(value.keterangan ?? value.description).trim() || undefined,
    views: toOptionalNumber(value.views),
    downloads: toOptionalNumber(value.downloads),
    updatedAt:
      toText(value.updated_at ?? value.updatedAt ?? value.upload_time).trim() || undefined,
  };
};

/**
 * Menormalisasi payload katalog Bolata dan menjaga seluruh dataset unik lintas tipe
 * (`bda`, `kda`, `reguler`) meskipun angka `id` bertabrakan antar-tabel database.
 */
export function normalizeBolataCatalog(payload: unknown): BolataDataset[] {
  const items = findArray(payload);
  const seen = new Set<string>();
  const result: BolataDataset[] = [];
  for (const raw of items) {
    const item = normalizeCatalogItem(raw);
    if (!item || seen.has(item.uid)) continue;
    seen.add(item.uid);
    result.push(item);
  }
  return result;
}

const normalizeBaseUrl = (baseUrl?: string) =>
  (baseUrl?.trim() || '/api-bolata').replace(/\/+$/, '');

export async function fetchBolataCatalog(baseUrl?: string): Promise<BolataDataset[]> {
  const response = await fetch(`${normalizeBaseUrl(baseUrl)}/datasets_get.php`);
  if (!response.ok) throw new Error(`Gagal mengambil katalog Bolata (${response.status})`);
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('json')) {
    throw new Error(
      'Endpoint /api-bolata tidak mengembalikan JSON. Pastikan konfigurasi proxy (vercel.json / reverse proxy) aktif di hosting.',
    );
  }
  const payload: unknown = await response.json();
  return normalizeBolataCatalog(payload);
}

const toCellValue = (value: unknown): string | number | null => {
  if (value == null || value === '') return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return String(value);
  return String(value);
};

const createId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const stableId = (prefix: string, value: string, fallback: number) => {
  const slug = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  return `${prefix}-${slug || fallback}`;
};

const isPureNumericKey = (key: string) => /^\d+$/.test(key.trim());

const isNumericCell = (value: unknown): boolean => {
  if (typeof value === 'number') return true;
  if (typeof value !== 'string') return false;
  const cleaned = value.trim();
  if (!cleaned || cleaned === '-' || cleaned === '—' || cleaned === '...') return true;
  return /^-?\d+(?:[.,]\d+)*\s*%?$/.test(cleaned);
};

const DESCRIPTIVE_KEY_RE =
  /kecamatan|desa|kelurahan|wilayah|komoditas|uraian|rincian|jenis|kelompok|kategori|pangkat|golongan|nama|instansi|sektor|lapangan|bulan|kabupaten|provinsi/i;

/**
 * Memperbaiki urutan kolom akibat perilaku JavaScript yang selalu memindahkan key
 * integer/tahun (mis. `"2025"`) ke posisi paling awal pada `Object.keys(row)`.
 * Kolom label/dimensi selalu ditempatkan di awal, diikuti kolom non-angka lalu kolom tahun/angka terurut.
 */
export function orderBolataColumnKeys(
  keys: string[],
  rows: UnknownRecord[],
): string[] {
  if (keys.length <= 1) return keys;
  // Hanya susun ulang jika key pertama berupa angka murni (mis. tahun "2024"/"2025")
  // yang terangkat ke depan oleh V8/JS property ordering.
  if (!isPureNumericKey(keys[0])) return keys;

  const numericKeys: string[] = [];
  const nonNumericKeys: string[] = [];

  for (const key of keys) {
    if (isPureNumericKey(key)) {
      numericKeys.push(key);
    } else {
      nonNumericKeys.push(key);
    }
  }

  if (nonNumericKeys.length === 0) return keys;

  // Pilih kolom label utama (utamakan nama dimensi BPS atau kolom berisi teks non-angka)
  const scoreLabelKey = (key: string): number => {
    let score = DESCRIPTIVE_KEY_RE.test(key) ? 10 : 0;
    let textCount = 0;
    let nonEmpty = 0;
    for (const row of rows.slice(0, 12)) {
      const val = row[key];
      if (val == null || String(val).trim() === '') continue;
      nonEmpty += 1;
      if (!isNumericCell(val)) textCount += 1;
    }
    if (nonEmpty > 0 && textCount / nonEmpty >= 0.5) score += 5;
    return score;
  };

  let bestLabelIndex = 0;
  let bestScore = scoreLabelKey(nonNumericKeys[0]);
  for (let i = 1; i < nonNumericKeys.length; i += 1) {
    const score = scoreLabelKey(nonNumericKeys[i]);
    if (score > bestScore) {
      bestScore = score;
      bestLabelIndex = i;
    }
  }

  const primaryLabel = nonNumericKeys[bestLabelIndex];
  const otherNonNumeric = nonNumericKeys.filter((_, idx) => idx !== bestLabelIndex);
  const sortedNumeric = [...numericKeys].sort((a, b) => Number(a) - Number(b));

  return [primaryLabel, ...sortedNumeric, ...otherNonNumeric];
}

const titleFromPayload = (payload: UnknownRecord) => {
  const dataset = isRecord(payload.dataset) ? payload.dataset : {};
  return toText(
    payload.title ??
      payload.title_id ??
      payload.titleId ??
      payload.judul ??
      payload.nama ??
      dataset.title ??
      dataset.title_id ??
      dataset.titleId ??
      dataset.judul ??
      dataset.nama,
  )
    .replace(/\s+/g, ' ')
    .trim();
};

const extractColumns = (
  payload: UnknownRecord,
  rows: UnknownRecord[],
): TableColumnConfig[] => {
  const rawColumns = findArray(payload.columns);
  const sourceKeys =
    rawColumns.length > 0
      ? rawColumns.map((column, index) =>
          isRecord(column)
            ? toText(column.key ?? column.sourceKey ?? column.field ?? column.name) ||
              `column_${index + 1}`
            : `column_${index + 1}`,
        )
      : orderBolataColumnKeys(
          Array.from(new Set(rows.flatMap((row) => Object.keys(row)))),
          rows,
        );

  return sourceKeys.map((sourceKey, index) => {
    const rawColumn = rawColumns[index];
    const column = isRecord(rawColumn) ? rawColumn : {};
    const rawLabel = toText(
      column.labelId ?? column.label_id ?? column.label ?? column.title ?? sourceKey,
    );
    // API Bolata tidak menyediakan label Inggris; padanan Inggris diambil dari
    // glosarium istilah BPS, dan label campuran seperti "Luas Total Area" dipecah.
    const localized = localizeBpsLabel(rawLabel || sourceKey);
    const explicitEn = toText(
      column.labelEn ?? column.label_en ?? column.titleEn ?? column.title_en,
    );
    const labelId = localized.id || sourceKey;
    return {
      id: stableId('column', sourceKey, index + 1),
      sourceKey,
      labelId,
      labelEn: explicitEn.trim() || localized.en || labelId,
      columnNumber: `(${index + 1})`,
      widthPt: Math.max(54, Math.min(120, labelId.length * 5 + 24)),
      align: index === 0 ? 'left' : 'center',
      visible: true,
      isStickyKey: index === 0,
    };
  });
};

const extractRows = (payload: UnknownRecord, columns: TableColumnConfig[]) => {
  const rawRows = findArray(payload.rows);
  const candidates = rawRows.length > 0 ? rawRows : findArray(payload.data);
  return candidates
    .filter(isRecord)
    .map((row, index): TableRowItem => {
      const cells = Object.fromEntries(
        columns.map((column) => [
          column.id,
          toCellValue(row[column.sourceKey]),
        ]),
      );
      const rowLabel = columns[0]
        ? toText(row[columns[0].sourceKey]).toLowerCase()
        : '';
      return {
        id: stableId('row', rowLabel, index + 1),
        isTotalRow:
          rowLabel.includes('kabupaten') ||
          rowLabel.includes('jumlah') ||
          rowLabel.includes('total'),
        cells,
      };
    });
};

export type BolataDatasetRef = Pick<BolataDataset, 'id' | 'title'> &
  Partial<Omit<BolataDataset, 'id' | 'title'>>;

export function parseBolataDataset(
  dataset: BolataDatasetRef,
  payload: unknown,
): StatisticalTableBlock {
  const root = isRecord(payload) ? payload : {};
  const meta = isRecord(root.dataset) ? root.dataset : {};
  const nestedData = isRecord(root.data) ? root.data : root;
  const rawRows = findArray(root.rows).length
    ? findArray(root.rows)
    : findArray(nestedData.rows).length
      ? findArray(nestedData.rows)
      : Array.isArray(root.data)
        ? root.data
        : findArray(nestedData);
  const rows = rawRows.filter(isRecord);
  const columns = extractColumns(
    isRecord(nestedData) ? nestedData : root,
    rows,
  );
  const tableRows = extractRows(
    isRecord(nestedData) ? nestedData : root,
    columns,
  );
  const titleId = titleFromPayload(root) || titleFromPayload(nestedData) || dataset.title;
  const apiTitleEn =
    toText(
      root.titleEn ??
        root.title_en ??
        root.judulEn ??
        root.judul_en ??
        nestedData.titleEn ??
        nestedData.title_en ??
        nestedData.judulEn ??
        nestedData.judul_en,
    ) ||
    dataset.titleEn ||
    '';
  // Bila API tidak punya judul Inggris, terjemahkan judul Indonesia agar caption
  // pada kanvas langsung bilingual sesuai template buku statistik.
  const titleEn = apiTitleEn.trim() || translateBpsTitle(titleId);

  const resolvedType: BolataDatasetType =
    dataset.datasetType ?? resolveBolataDatasetType(meta);
  const skpd = toText(meta.skpd ?? dataset.skpd).trim();
  const noteText = toText(meta.keterangan ?? dataset.description).trim();
  const sourceLabel = skpd
    ? `${skpd} (Bolata #${dataset.id})`
    : `Portal Bolata Kabupaten Barru (Dataset #${dataset.id})`;

  return applyBpsTableTemplate({
    id: createId('table'),
    datasetId: dataset.id,
    datasetType: resolvedType,
    tableNumber: '',
    titleId,
    titleEn,
    columns: inferColumnAlignments(columns, tableRows),
    rows: tableRows,
    notesId: noteText,
    notesEn: '',
    sourceId: sourceLabel,
    sourceEn: sourceLabel,
    layoutConfig: {
      fontSizePt: 8.5,
      maxRowsPerPage: 15,
      maxColsPerPage: 3,
      formatIndonesianNumber: true,
    },
  });
}

export async function fetchBolataDataset(
  dataset: BolataDatasetRef,
  baseUrl?: string,
): Promise<StatisticalTableBlock> {
  const datasetType: BolataDatasetType = dataset.datasetType ?? 'bda';
  const response = await fetch(
    `${normalizeBaseUrl(baseUrl)}/apidataset.php?id=${encodeURIComponent(dataset.id)}&type=${encodeURIComponent(datasetType)}`,
  );
  if (!response.ok) {
    throw new Error(
      `Gagal mengambil dataset #${dataset.id} (${datasetType.toUpperCase()}, HTTP ${response.status})`,
    );
  }
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('json')) {
    throw new Error(
      `Dataset #${dataset.id} (${datasetType.toUpperCase()}) tidak mengembalikan JSON valid.`,
    );
  }
  const payload: unknown = await response.json();
  if (isRecord(payload) && payload.status === 'error') {
    throw new Error(
      toText(payload.message) ||
        `API Bolata menolak permintaan dataset #${dataset.id} (${datasetType.toUpperCase()}).`,
    );
  }
  return parseBolataDataset({ ...dataset, datasetType }, payload);
}
