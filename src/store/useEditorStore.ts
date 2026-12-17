import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safePersistStorage } from '../lib/safePersistStorage';
import type { BookPage, MasterPage, StatisticalTableBlock } from '../types/book';
import type {
  CanvasElement,
  ChartElement,
  DocumentPage,
  ProjectSettings,
  TableElement,
  TextElement,
} from '../types/document';
import {
  B5_BPS,
  B5_BPS_MARGINS,
  DEFAULT_PROJECT_SETTINGS,
  DOCUMENT_FONT_FAMILY,
} from '../types/document';
import {
  BPS_TABLE_PRESENTATION,
  BPS_TABLE_PRESENTATION_VERSION,
} from '../lib/tablePresets';
import { localizeBpsLabel, translateBpsTitle } from '../lib/bpsGlossary';
import { inferColumnAlignments } from '../lib/tableUtils';
import { createDefaultChartProps } from '../lib/chartUtils';
import { collectTocEntries } from '../lib/tocEntries';
import type { InbookProjectFile } from '../lib/projectPersistence';

const HISTORY_LIMIT = 50;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 8;

const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

const createId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const masterText = (
  id: string,
  name: string,
  text: string,
  x: number,
  y: number,
  width: number,
  align: TextElement['align'] = 'left',
): TextElement => ({
  id,
  type: 'text',
  name,
  x,
  y,
  width,
  height: 16,
  rotation: 0,
  text,
  fontSize: 9,
  fontFamily: DOCUMENT_FONT_FAMILY,
  fill: '#374151',
  align,
  lineHeight: 1.1,
});

const createDefaultMasters = (): MasterPage[] => [
  {
    id: 'master-none',
    prefix: 'None',
    name: '[None]',
    isFacingPages: false,
    leftPageElements: [],
    rightPageElements: [],
  },
  {
    id: 'master-roman',
    prefix: 'A',
    name: 'A-Romawi',
    isFacingPages: false,
    leftPageElements: [],
    rightPageElements: [
      masterText('master-a-title', 'Judul publikasi', '{{book_title_id}}', 62, 24, 375),
      masterText('master-a-folio', 'Folio', '{{folio}}', 62, 678, 375, 'center'),
    ],
  },
  {
    id: 'master-body',
    prefix: 'B',
    name: 'B-Isi-Buku',
    isFacingPages: true,
    leftPageElements: [
      masterText('master-b-left-header', 'Header halaman genap', '{{book_title_id}}', 62, 24, 375),
      masterText('master-b-left-footer', 'Footer halaman genap', '{{book_title_en}}', 62, 678, 330),
      masterText('master-b-left-folio', 'Folio halaman genap', '{{folio}}', 405, 678, 32, 'right'),
    ],
    rightPageElements: [
      masterText('master-b-right-header', 'Header halaman ganjil', '{{bab}}', 62, 24, 375, 'right'),
      masterText('master-b-right-footer', 'Footer halaman ganjil', '{{chapter_name_en}}', 62, 678, 330),
      masterText('master-b-right-folio', 'Folio halaman ganjil', '{{folio}}', 405, 678, 32, 'right'),
    ],
  },
  {
    id: 'master-divider',
    prefix: 'C',
    name: 'C-Pembatas',
    isFacingPages: false,
    leftPageElements: [],
    rightPageElements: [
      {
        id: 'master-c-background',
        type: 'rect',
        name: 'Latar pembatas',
        x: 0,
        y: 0,
        width: B5_BPS.width,
        height: B5_BPS.height,
        rotation: 0,
        fill: '#312e81',
      },
      {
        ...masterText('master-c-title', 'Judul bab', '{{bab}}', 62, 90, 375),
        fill: '#ffffff',
        fontSize: 28,
        height: 48,
      },
    ],
  },
];

const createInitialPages = (): BookPage[] => [
  {
    id: 'book-page-cover',
    pageIndex: 0,
    masterId: 'master-none',
    numberingStyle: 'none',
    displayPageNumber: '',
    label: 'Kover depan',
    localElements: [],
  },
  {
    id: 'book-page-preface',
    pageIndex: 1,
    masterId: 'master-roman',
    numberingStyle: 'roman',
    displayPageNumber: '',
    label: 'Kata Pengantar',
    localElements: [],
  },
  {
    id: 'book-page-toc',
    pageIndex: 2,
    masterId: 'master-roman',
    numberingStyle: 'roman',
    displayPageNumber: '',
    label: 'Daftar Isi',
    localElements: [],
  },
  {
    id: 'book-page-divider-1',
    pageIndex: 3,
    masterId: 'master-divider',
    numberingStyle: 'none',
    displayPageNumber: '',
    chapterId: 'chapter-1',
    chapterTitleId: 'GEOGRAFI DAN IKLIM',
    chapterTitleEn: 'GEOGRAPHY AND CLIMATE',
    label: 'Pembatas · Bab I',
    localElements: [],
  },
  {
    id: 'book-page-body-1',
    pageIndex: 4,
    masterId: 'master-body',
    numberingStyle: 'arabic',
    displayPageNumber: '',
    chapterId: 'chapter-1',
    chapterTitleId: 'GEOGRAFI DAN IKLIM',
    chapterTitleEn: 'GEOGRAPHY AND CLIMATE',
    label: 'Ulasan · Bab I',
    localElements: [
      {
        id: 'text-chapter-title',
        type: 'text',
        name: 'Judul Bab',
        x: 62,
        y: 92,
        width: 375,
        height: 48,
        rotation: 0,
        text: 'Geografi dan Iklim',
        fontSize: 26,
        fontFamily: 'Georgia, serif',
        fill: '#111827',
        align: 'left',
        lineHeight: 1.2,
      },
    ],
  },
];

const toRoman = (value: number) => {
  const numerals: Array<[number, string]> = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let remainder = value;
  let result = '';
  for (const [number, symbol] of numerals) {
    while (remainder >= number) {
      result += symbol;
      remainder -= number;
    }
  }
  return result.toLowerCase();
};

const reindexPages = (pages: BookPage[]) => {
  let romanCount = 0;
  let arabicCount = 0;
  return pages.map((page, pageIndex) => {
    let displayPageNumber = page.displayPageNumber ?? '';
    if (page.numberingStyle === 'roman') {
      displayPageNumber = toRoman(++romanCount);
    } else if (page.numberingStyle === 'arabic') {
      displayPageNumber = String(++arabicCount);
    }
    return { ...page, pageIndex, displayPageNumber };
  });
};

const masterElementsForPage = (page: BookPage, masters: MasterPage[]) => {
  const master = masters.find((item) => item.id === page.masterId);
  if (!master) return [];
  const isEvenPhysicalPage = (page.pageIndex + 1) % 2 === 0;
  if (master.isFacingPages && isEvenPhysicalPage) return master.leftPageElements;
  return master.rightPageElements;
};

interface EditorSnapshot {
  pages: BookPage[];
  masterPages: MasterPage[];
  activePageId: string;
  editingMasterId: string | null;
  editingMasterSide: 'left' | 'right';
}

export interface EditorToast {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'error';
}

export interface EditorState {
  page: DocumentPage;
  masterElements: CanvasElement[];
  pages: BookPage[];
  masterPages: MasterPage[];
  projectSettings: ProjectSettings;
  activePageId: string;
  editingMasterId: string | null;
  editingMasterSide: 'left' | 'right';
  tableEditorId: string | null;
  datasetCatalogOpen: boolean;
  datasetCatalogTableId: string | null;
  settingsOpen: boolean;
  importPublicationOpen: boolean;
  showMargins: boolean;
  spreadMode: boolean;
  snapEnabled: boolean;
  clipboard: CanvasElement | null;
  toast: EditorToast | null;
  selectedId: string | null;
  editingId: string | null;
  zoom: number;
  pan: { x: number; y: number };
  viewport: { width: number; height: number };
  past: EditorSnapshot[];
  future: EditorSnapshot[];
  transactionSnapshot: EditorSnapshot | null;
  transactionDirty: boolean;

  select: (id: string | null) => void;
  selectPage: (id: string) => void;
  editMaster: (id: string) => void;
  setEditingMasterSide: (side: 'left' | 'right') => void;
  addMaster: () => void;
  addBookPage: (
    templateKind?: 'blank' | 'table' | 'subchapter-table',
  ) => void;
  duplicateBookPage: (pageId: string) => void;
  reorderBookPage: (fromPageId: string, toPageId: string) => void;
  renameBookPage: (pageId: string, label: string) => void;
  addPageBlock: (
    kind: PageBlockKind,
    position?: { x: number; y: number },
  ) => void;
  deleteBookPage: (pageId: string) => void;
  deleteBookPages: (pageIds: string[]) => void;
  clearAllBookPages: () => void;
  applyMasterToPage: (pageId: string, masterId: string) => void;
  openTableEditor: (id: string) => void;
  closeTableEditor: () => void;
  openDatasetCatalog: (id: string) => void;
  openGlobalDatasetCatalog: () => void;
  closeDatasetCatalog: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  openImportPublication: () => void;
  closeImportPublication: () => void;
  importPublicationPages: (
    importedPages: BookPage[],
    options: { mode: 'append' | 'replace'; title?: string },
  ) => void;
  updateProjectSettings: (patch: Partial<ProjectSettings>) => void;
  setShowMargins: (show: boolean) => void;
  toggleShowMargins: () => void;
  setSpreadMode: (enabled: boolean) => void;
  toggleSpreadMode: () => void;
  toggleSnapEnabled: () => void;
  showToast: (message: string, tone?: EditorToast['tone']) => void;
  clearToast: () => void;
  insertTableBlock: (table: StatisticalTableBlock) => void;
  updateTableBlock: (id: string, table: StatisticalTableBlock) => void;
  generateTocPage: (mode: 'toc' | 'tables') => void;
  loadProject: (project: InbookProjectFile) => void;
  resetProject: () => void;
  beginEdit: (id: string) => void;
  endEdit: () => void;
  addElement: (element: CanvasElement) => void;
  duplicateElement: (id: string) => void;
  copyElement: (id: string) => void;
  pasteElement: () => void;
  nudgeElement: (id: string, dx: number, dy: number) => void;
  updateElement: (
    id: string,
    patch: Partial<CanvasElement>,
    options?: { commit?: boolean },
  ) => void;
  removeElement: (id: string) => void;
  moveLayer: (id: string, direction: 'up' | 'down') => void;
  beginTransaction: () => void;
  endTransaction: () => void;
  setZoom: (zoom: number, pan?: { x: number; y: number }) => void;
  setPan: (pan: { x: number; y: number }) => void;
  setViewport: (viewport: { width: number; height: number }) => void;
  fitView: () => void;
  zoomBy: (factor: number) => void;
  setZoomLevel: (zoom: number) => void;
  undo: () => void;
  redo: () => void;
}

type PageViewState = Pick<
  EditorState,
  'pages' | 'masterPages' | 'activePageId' | 'editingMasterId' | 'editingMasterSide'
>;

const makePageView = (state: PageViewState) => {
  const activePage = state.pages.find((page) => page.id === state.activePageId);
  if (state.editingMasterId) {
    const master = state.masterPages.find((item) => item.id === state.editingMasterId);
    if (master) {
      const elements =
        master.isFacingPages && state.editingMasterSide === 'left'
          ? master.leftPageElements
          : master.rightPageElements;
      return {
        page: {
          id: `editing-${master.id}-${state.editingMasterSide}`,
          width: B5_BPS.width,
          height: B5_BPS.height,
          margins: B5_BPS_MARGINS,
          elements,
        },
        masterElements: [],
      };
    }
  }
  if (!activePage) {
    return {
      page: {
        id: 'empty-book-page',
        width: B5_BPS.width,
        height: B5_BPS.height,
        margins: B5_BPS_MARGINS,
        elements: [],
      },
      masterElements: [],
    };
  }
  return {
    page: {
      id: activePage.id,
      width: B5_BPS.width,
      height: B5_BPS.height,
      margins: B5_BPS_MARGINS,
      elements: activePage.localElements,
    },
    masterElements: masterElementsForPage(activePage, state.masterPages),
  };
};

const activeElements = (state: EditorState) => {
  if (state.editingMasterId) {
    const master = state.masterPages.find((item) => item.id === state.editingMasterId);
    if (!master) return [];
    return master.isFacingPages && state.editingMasterSide === 'left'
      ? master.leftPageElements
      : master.rightPageElements;
  }
  return state.pages.find((page) => page.id === state.activePageId)?.localElements ?? [];
};

const replaceActiveElements = (state: EditorState, elements: CanvasElement[]) => {
  if (state.editingMasterId) {
    const masterPages = state.masterPages.map((master) => {
      if (master.id !== state.editingMasterId) return master;
      if (master.isFacingPages && state.editingMasterSide === 'left') {
        return { ...master, leftPageElements: elements };
      }
      return { ...master, rightPageElements: elements };
    });
    const next = { ...state, masterPages };
    return { ...next, ...makePageView(next) };
  }

  const pages = state.pages.map((page) =>
    page.id === state.activePageId ? { ...page, localElements: elements } : page,
  );
  const next = { ...state, pages };
  return { ...next, ...makePageView(next) };
};

const tableFragments = (table: StatisticalTableBlock) => {
  const visibleColumns = table.columns.filter((column) => column.visible);
  const columnSize = Math.max(1, table.layoutConfig.maxColsPerPage);
  const rowSize = Math.max(1, table.layoutConfig.maxRowsPerPage);
  const columnChunks = Array.from(
    { length: Math.ceil(visibleColumns.length / columnSize) },
    (_, index) => ({
      start: index * columnSize,
      end: Math.min(visibleColumns.length, (index + 1) * columnSize),
    }),
  );
  const rowChunks = Array.from(
    { length: Math.ceil(table.rows.length / rowSize) },
    (_, index) => ({
      start: index * rowSize,
      end: Math.min(table.rows.length, (index + 1) * rowSize),
    }),
  );
  const chunks = rowChunks.flatMap((rowChunk) =>
    columnChunks.map((columnChunk) => ({
      rowStart: rowChunk.start,
      rowEnd: rowChunk.end,
      columnStart: columnChunk.start,
      columnEnd: columnChunk.end,
    })),
  );
  return chunks.length ? chunks : [{ rowStart: 0, rowEnd: 0, columnStart: 0, columnEnd: 0 }];
};

const numberTableBlocks = (pages: BookPage[]) => {
  const tableSequence = new Map<string, number>();
  const tableNumbers = new Map<string, string>();

  for (const page of pages) {
    for (const element of page.localElements) {
      if (
        element.type !== 'table' ||
        tableNumbers.has(element.table.id)
      ) continue;
      const subchapterNumber =
        element.table.subchapterNumber || page.subchapterNumber || '';
      const groupKey =
        subchapterNumber ||
        element.table.subchapterId ||
        page.subchapterId ||
        'table';
      const sequence = (tableSequence.get(groupKey) ?? 0) + 1;
      tableSequence.set(groupKey, sequence);
      tableNumbers.set(
        element.table.id,
        subchapterNumber ? `${subchapterNumber}.${sequence}` : String(sequence),
      );
    }
  }

  return pages.map((page) => {
    const tableElement = page.localElements.find(
      (element) => element.type === 'table',
    );
    if (!tableElement || tableElement.type !== 'table') return page;
    if (tableElement.table.isPlaceholder) {
      const placeholderSubchapter =
        tableElement.table.subchapterNumber || page.subchapterNumber || '';
      const tableNumber = placeholderSubchapter
        ? `${placeholderSubchapter}.1`
        : '';
      return {
        ...page,
        label: 'Tabel · Pilih Dataset',
        localElements: page.localElements.map((element) =>
          element.type === 'table'
            ? {
                ...element,
                name: tableNumber ? `Tabel ${tableNumber}` : 'Tabel · Pilih Dataset',
                table: {
                  ...element.table,
                  tableNumber,
                },
              }
            : element,
        ),
      };
    }
    const tableNumber =
      tableNumbers.get(tableElement.table.id) ?? tableElement.table.tableNumber;
    const fragment = tableElement.fragment;
    const label =
      fragment && fragment.count > 1
        ? `Lanjutan Tabel ${tableNumber || tableElement.table.datasetId} · ${fragment.index + 1}`
        : `Tabel ${tableNumber || tableElement.table.datasetId}`;

    return {
      ...page,
      label,
      localElements: page.localElements.map((element) => {
        if (element.type !== 'table') return element;
        const currentTableNumber =
          tableNumbers.get(element.table.id) ?? element.table.tableNumber;
        return {
          ...element,
          name: `Tabel ${currentTableNumber || element.table.datasetId}`,
          table: {
            ...element.table,
            tableNumber: currentTableNumber,
            columns: element.table.columns.map((column, index) => ({
              ...column,
              columnNumber: `(${index + 1})`,
            })),
          },
        };
      }),
    };
  });
};

const tableElement = (
  table: StatisticalTableBlock,
  fragment: ReturnType<typeof tableFragments>[number],
  index: number,
  count: number,
): TableElement => ({
  id: createId('table-element'),
  type: 'table',
  name: `Tabel ${table.tableNumber || table.datasetId}`,
  x: B5_BPS_MARGINS.left,
  y: B5_BPS_MARGINS.top + 54,
  width: B5_BPS.width - B5_BPS_MARGINS.left - B5_BPS_MARGINS.right,
  height: 430,
  rotation: 0,
  table,
  fragment: { index, count, ...fragment },
});

const createPlaceholderTable = (
  subchapterNumber?: string,
  subchapterTitleId?: string,
  subchapterTitleEn?: string,
): StatisticalTableBlock => ({
  id: createId('table'),
  datasetId: 0,
  tableNumber: '',
  subchapterNumber,
  subchapterTitleId,
  subchapterTitleEn,
  titleId: 'JUDUL TABEL',
  titleEn: 'TABLE TITLE',
  columns: [
    {
      id: createId('column'),
      sourceKey: 'column_1',
      labelId: 'Kolom 1',
      labelEn: 'Column 1',
      columnNumber: '(1)',
      widthPt: 120,
      align: 'left',
      visible: true,
      isStickyKey: true,
    },
    {
      id: createId('column'),
      sourceKey: 'column_2',
      labelId: 'Kolom 2',
      labelEn: 'Column 2',
      columnNumber: '(2)',
      widthPt: 120,
      align: 'center',
      visible: true,
    },
    {
      id: createId('column'),
      sourceKey: 'column_3',
      labelId: 'Kolom 3',
      labelEn: 'Column 3',
      columnNumber: '(3)',
      widthPt: 120,
      align: 'center',
      visible: true,
    },
  ],
  rows: [
    {
      id: createId('row'),
      cells: {},
    },
    {
      id: createId('row'),
      cells: {},
    },
    {
      id: createId('row'),
      cells: {},
    },
  ],
  notesId: '',
  notesEn: '',
  sourceId: '',
  sourceEn: '',
  layoutConfig: {
    fontSizePt: 8.5,
    maxRowsPerPage: 15,
    maxColsPerPage: 3,
    formatIndonesianNumber: true,
  },
  templateId: 'bps-standard',
  presentation: BPS_TABLE_PRESENTATION,
  isPlaceholder: true,
});

export type PageBlockKind =
  | 'chapter-title'
  | 'subchapter-title'
  | 'heading'
  | 'subtitle'
  | 'text'
  | 'table'
  | 'chart';

const createPageBlockElement = (
  kind: PageBlockKind,
  position: { x: number; y: number },
  subchapterNumber = '1.1',
): CanvasElement => {
  const base = {
    id: createId(kind),
    x: position.x,
    y: position.y,
    rotation: 0,
  };

  if (kind === 'table') {
    const table = createPlaceholderTable();
    return {
      ...base,
      type: 'table',
      name: 'Tabel',
      width: B5_BPS.width - B5_BPS_MARGINS.left - B5_BPS_MARGINS.right,
      height: 430,
      table,
    };
  }

  if (kind === 'chart') {
    const chartEl: ChartElement = {
      ...base,
      type: 'chart',
      name: 'Grafik Data',
      width: B5_BPS.width - B5_BPS_MARGINS.left - B5_BPS_MARGINS.right,
      height: 230,
      chart: createDefaultChartProps('bar'),
    };
    return chartEl;
  }

  const settings: Record<
    Exclude<PageBlockKind, 'table' | 'chart'>,
    Pick<TextElement, 'name' | 'text' | 'fontSize' | 'height' | 'semanticRole'> & {
      fontStyle?: 'normal' | 'italic';
    }
  > = {
    'chapter-title': {
      name: 'Judul Bab',
      text: 'JUDUL BAB',
      fontSize: 20,
      height: 28,
      semanticRole: 'chapter-title',
    },
    'subchapter-title': {
      name: 'Subbab',
      text: `${subchapterNumber} SUBBAB BARU`,
      fontSize: 11,
      height: 30,
      semanticRole: 'subchapter-title',
    },
    heading: {
      name: 'Heading',
      text: 'HEADING',
      fontSize: 12,
      height: 18,
      semanticRole: 'heading',
    },
    subtitle: {
      name: 'Subjudul',
      text: 'Subjudul',
      fontSize: 10,
      height: 16,
      semanticRole: 'subtitle',
      fontStyle: 'italic',
    },
    text: {
      name: 'Teks',
      text: 'Tulis narasi di sini',
      fontSize: 9,
      height: 32,
      semanticRole: 'body',
    },
  };
  const setting = settings[kind];
  return {
    ...base,
    type: 'text',
    name: setting.name,
    width: B5_BPS.width - B5_BPS_MARGINS.left - B5_BPS_MARGINS.right,
    height: setting.height,
    text: setting.text,
    fontSize: setting.fontSize,
    fontFamily: DOCUMENT_FONT_FAMILY,
    fill: '#111827',
    align: 'left',
    lineHeight: 1.25,
    semanticRole: setting.semanticRole,
    fontStyle: setting.fontStyle,
    subchapterNumber:
      kind === 'subchapter-title' ? subchapterNumber : undefined,
    subchapterTitleId:
      kind === 'subchapter-title' ? 'SUBBAB BARU' : undefined,
    subchapterTitleEn:
      kind === 'subchapter-title' ? 'NEW SUBCHAPTER' : undefined,
  } as TextElement;
};

const subchapterFromPage = (page: BookPage) => {
  const subchapterElement = page.localElements.find(
    (element) =>
      element.type === 'text' &&
      element.semanticRole === 'subchapter-title',
  );
  if (subchapterElement?.type !== 'text') {
    return {
      subchapterNumber: page.subchapterNumber,
      subchapterTitleId: page.subchapterTitleId,
      subchapterTitleEn: page.subchapterTitleEn,
    };
  }
  const match = subchapterElement.text.match(/^(\d+(?:\.\d+)*)\s*(.+)$/);
  return {
    subchapterNumber: page.subchapterNumber ?? match?.[1],
    subchapterTitleId: page.subchapterTitleId ?? match?.[2],
    subchapterTitleEn: page.subchapterTitleEn,
  };
};

const nextSubchapterNumber = (pages: BookPage[]) => {
  const numbers = new Set<string>();
  for (const page of pages) {
    if (page.subchapterNumber) numbers.add(page.subchapterNumber);
    for (const element of page.localElements) {
      if (
        element.type === 'text' &&
        element.semanticRole === 'subchapter-title'
      ) {
        const match = element.text.match(/^(\d+(?:\.\d+)*)\s*/);
        if (match) numbers.add(match[1]);
      }
    }
  }
  const used = Array.from(numbers)
    .map((number) => Number(number.split('.')[1]))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  let sequence = 1;
  while (used.includes(sequence)) sequence += 1;
  return `1.${sequence}`;
};

const normalizeSubchapterBlocks = (pages: BookPage[]) =>
  pages.map((page) => {
    const subchapters = page.localElements.filter(
      (element) =>
        element.type === 'text' &&
        element.semanticRole === 'subchapter-title',
    );
    if (subchapters.length === 0) return page;
    const kept = subchapters[subchapters.length - 1];
    const match =
      kept.type === 'text'
        ? kept.text.match(/^(\d+(?:\.\d+)*)\s*(.+)$/)
        : null;
    const number = kept.type === 'text'
      ? kept.subchapterNumber ?? match?.[1] ?? ''
      : '';
    const titleId = kept.type === 'text'
      ? kept.subchapterTitleId ?? match?.[2] ?? ''
      : '';
    const titleEn = kept.type === 'text'
      ? kept.subchapterTitleEn ?? ''
      : '';
    return {
      ...page,
      subchapterNumber: number,
      subchapterTitleId: titleId,
      subchapterTitleEn: titleEn,
      localElements: page.localElements
        .filter(
          (element) =>
            element.type !== 'text' ||
            element.semanticRole !== 'subchapter-title' ||
            subchapters.length === 1 ||
            element.id === kept.id,
        )
        .map((element) =>
          element.type === 'text' && element.id === kept.id
            ? {
                ...element,
                subchapterNumber: number,
                subchapterTitleId: titleId,
                subchapterTitleEn: titleEn,
              }
            : element.type === 'table'
            ? {
                ...element,
                table: {
                  ...element.table,
                  subchapterNumber: number,
                  subchapterTitleId: titleId,
                  subchapterTitleEn: titleEn,
                  renderSubchapter: false,
                },
              }
            : element,
        ),
    };
  });

const normalizeTablePages = (pages: BookPage[]) => {
  const normalized: BookPage[] = [];
  for (const page of pages) {
    const tableElements = page.localElements.filter(
      (element) => element.type === 'table',
    );
    if (tableElements.length <= 1) {
      normalized.push(page);
      continue;
    }
    const [firstTable, ...additionalTables] = tableElements;
    normalized.push({
      ...page,
      localElements: page.localElements.filter(
        (element) =>
          element.type !== 'table' || element.id === firstTable.id,
      ),
      tableSlotId:
        firstTable.type === 'table'
          ? firstTable.table.id
          : page.tableSlotId,
    });
    for (const tableElement of additionalTables) {
      if (tableElement.type !== 'table') continue;
      normalized.push({
        ...page,
        id: createId('book-page'),
        pageIndex: normalized.length,
        label: tableElement.table.tableNumber
          ? `Tabel ${tableElement.table.tableNumber}`
          : 'Tabel · Pilih Dataset',
        templateKind: 'table',
        tableSlotId: tableElement.table.id,
        localElements: [
          {
            ...tableElement,
            table: {
              ...tableElement.table,
              renderSubchapter: false,
            },
          },
        ],
      });
    }
  }
  return reindexPages(normalized);
};

/**
 * Melengkapi judul dan label kolom berbahasa Inggris pada tabel BPS yang
 * tersimpan sebelum glosarium tersedia. Hanya nilai kosong atau yang masih
 * menyalin teks Indonesia yang diisi; terjemahan manual pengguna dipertahankan.
 */
const backfillBilingualTableLabels = (table: StatisticalTableBlock) => {
  const titleId = table.titleId.trim();
  const titleEn = table.titleEn.trim();
  const enTitle =
    titleEn && titleEn !== titleId ? titleEn : translateBpsTitle(titleId);
  const columns = table.columns.map((column) => {
    const labelId = column.labelId.trim();
    const labelEn = column.labelEn.trim();
    if (labelEn && labelEn !== labelId) return column;
    const localized = localizeBpsLabel(labelId);
    return {
      ...column,
      labelId: localized.id || column.labelId,
      labelEn: localized.en || labelId,
    };
  });
  const changedTitle = enTitle !== table.titleEn;
  const changedColumns = columns.some(
    (column, index) => column.labelEn !== table.columns[index].labelEn,
  );
  if (!changedTitle && !changedColumns) return table;
  return { ...table, titleEn: enTitle, columns };
};

/**
 * Memutakhirkan tabel BPS yang tersimpan: presentasi, alignment, batas kolom
 * per halaman, dan posisi tabel agar tidak menimpa blok Subbab.
 */
const upgradeBpsTablePresentation = (pages: BookPage[]): BookPage[] =>
  pages.map((page) => {
    // Elemen non-tabel (Subbab/heading/narasi) menjadi batas atas tabel agar
    // tabel lama yang dulu menimpa Subbab ikut digeser ke bawah.
    const contentBottom = page.localElements
      .filter((element) => element.type !== 'table')
      .reduce((bottom, element) => Math.max(bottom, element.y + element.height), 0);
    return {
      ...page,
      localElements: page.localElements.map((element) => {
        // Subbab mengikuti ukuran referensi BPS (±11 pt); blok lama yang dibuat
        // dengan 14 pt diperkecil agar sebanding dengan tabel.
        if (
          element.type === 'text' &&
          element.semanticRole === 'subchapter-title'
        ) {
          if (element.fontSize <= 12) return element;
          return { ...element, fontSize: 11 };
        }
        if (element.type !== 'table') return element;
        const moved =
          contentBottom > 0 && element.y < contentBottom + 8
            ? { ...element, y: contentBottom + 8 }
            : element;
        const localized = {
          ...moved,
          table: backfillBilingualTableLabels(moved.table),
        };
        if (localized.table.templateId !== 'bps-standard') return localized;
        if (
          localized.table.presentation?.presetVersion ===
          BPS_TABLE_PRESENTATION_VERSION
        ) {
          return localized;
        }
        return {
          ...localized,
          table: {
            ...localized.table,
            presentation: BPS_TABLE_PRESENTATION,
            // Maksimal 3 kolom per halaman; sisanya menjadi tabel lanjutan.
            layoutConfig: {
              ...localized.table.layoutConfig,
              maxColsPerPage: 3,
            },
            columns: inferColumnAlignments(
              localized.table.columns,
              localized.table.rows,
            ),
          },
        };
      }),
    };
  });

const createTablePages = (
  state: EditorState,
  table: StatisticalTableBlock,
) => {
  const fragments = tableFragments(table);
  const existingTablePages = state.pages.filter(
    (page) => page.tableSlotId === table.id,
  );
  const firstPageId = existingTablePages[0]?.id ?? state.activePageId;
  const firstPageIndex = state.pages.findIndex(
    (page) => page.id === firstPageId,
  );
  const firstPage = state.pages.find((page) => page.id === firstPageId);
  const basePage =
    firstPage ??
    state.pages[state.pages.length - 1];
  if (!basePage) return state.pages;

  const pagesWithoutOldFragments = state.pages.filter(
    (page) =>
      page.tableSlotId !== table.id && page.id !== firstPageId,
  );
  // Elemen non-tabel pada halaman asal (Subbab, heading, narasi) harus
  // dipertahankan saat tabel diterapkan/di-sync. Tanpa ini blok Subbab hilang.
  const keptElements = basePage.localElements.filter(
    (element) => element.type !== 'table',
  );
  const baseTableElement = basePage.localElements.find(
    (element) => element.type === 'table',
  );
  const contentBottom = keptElements.reduce(
    (bottom, element) => Math.max(bottom, element.y + element.height),
    0,
  );
  const newPages = fragments.map((fragment, index) => {
    const pageId =
      index === 0
        ? firstPageId
        : createId('book-page');
    const pageNumber = index + 1;
    const element = tableElement(table, fragment, index, fragments.length);
    const positionedElement =
      index === 0 && baseTableElement
        ? {
            ...element,
            x: baseTableElement.x,
            y: Math.max(baseTableElement.y, contentBottom > 0 ? contentBottom + 8 : 0),
            width: baseTableElement.width,
            height: baseTableElement.height,
          }
        : element;
    return {
      ...basePage,
      id: pageId,
      pageIndex: 0,
      label:
        fragments.length > 1
          ? `Lanjutan Tabel ${table.tableNumber || table.datasetId} · ${pageNumber}`
          : `Tabel ${table.tableNumber || table.datasetId}`,
      tableSlotId: table.id,
      localElements:
        index === 0 ? [...keptElements, positionedElement] : [positionedElement],
    };
  });
  const insertionIndex = Math.min(
    Math.max(0, firstPageIndex),
    pagesWithoutOldFragments.length,
  );
  return numberTableBlocks([
    ...pagesWithoutOldFragments.slice(0, insertionIndex),
    ...newPages,
    ...pagesWithoutOldFragments.slice(insertionIndex),
  ]);
};

/**
 * Menghitung ulang fragmen tabel BPS (mis. setelah batas kolom per halaman
 * berubah) sehingga tiap kelompok kolom menempati halaman sendiri dan tidak
 * ada satu halaman memuat dua tabel.
 */
const repaginateBpsTables = (state: EditorState): BookPage[] => {
  const targets = new Map<
    string,
    { table: StatisticalTableBlock; pageId: string }
  >();
  for (const page of state.pages) {
    for (const element of page.localElements) {
      if (element.type !== 'table') continue;
      const table = element.table;
      if (table.templateId !== 'bps-standard' || table.isPlaceholder) continue;
      if (targets.has(table.id)) continue;
      targets.set(table.id, { table, pageId: page.id });
    }
  }

  let pages = state.pages;
  for (const { table, pageId } of targets.values()) {
    const expected = tableFragments(table).length;
    const existing = pages.filter((page) =>
      page.localElements.some(
        (element) => element.type === 'table' && element.table.id === table.id,
      ),
    ).length;
    if (existing === expected) continue;
    pages = createTablePages({ ...state, pages, activePageId: pageId }, table);
  }
  return pages;
};

const snapshot = (state: EditorState): EditorSnapshot =>
  structuredClone({
    pages: state.pages,
    masterPages: state.masterPages,
    activePageId: state.activePageId,
    editingMasterId: state.editingMasterId,
    editingMasterSide: state.editingMasterSide,
  });

const makeMasterPrefix = (masters: MasterPage[]) => {
  let code = 65;
  while (masters.some((master) => master.prefix === String.fromCharCode(code))) code += 1;
  return String.fromCharCode(code);
};

const initialMasterPages = createDefaultMasters();
const initialPages = reindexPages(createInitialPages());
const initialActivePageId = 'book-page-body-1';
const initialView = makePageView({
  pages: initialPages,
  masterPages: initialMasterPages,
  activePageId: initialActivePageId,
  editingMasterId: null,
  editingMasterSide: 'right',
});

export const useEditorStore = create<EditorState>()(
  persist(
    (set, get) => ({
  ...initialView,
  pages: initialPages,
  masterPages: initialMasterPages,
  projectSettings: DEFAULT_PROJECT_SETTINGS,
  activePageId: initialActivePageId,
  editingMasterId: null,
  editingMasterSide: 'right',
  tableEditorId: null,
  datasetCatalogOpen: false,
  datasetCatalogTableId: null,
  settingsOpen: false,
  importPublicationOpen: false,
  showMargins: true,
  spreadMode: false,
  snapEnabled: true,
  clipboard: null,
  toast: null,
  selectedId: null,
  editingId: null,
  zoom: 1,
  pan: { x: 0, y: 0 },
  viewport: { width: 0, height: 0 },
  past: [],
  future: [],
  transactionSnapshot: null,
  transactionDirty: false,

  select: (id) => set({ selectedId: id }),

  selectPage: (id) =>
    set((state) => {
      if (!state.pages.some((page) => page.id === id)) return state;
      const next = {
        ...state,
        activePageId: id,
        editingMasterId: null,
        editingMasterSide: 'right' as const,
      };
      return {
        ...makePageView(next),
        activePageId: id,
        editingMasterId: null,
        editingMasterSide: 'right',
        selectedId: null,
        editingId: null,
      };
    }),

  editMaster: (id) =>
    set((state) => {
      const master = state.masterPages.find((item) => item.id === id);
      if (!master || master.prefix === 'None') return state;
      const next = {
        ...state,
        editingMasterId: id,
        editingMasterSide: 'right' as const,
      };
      return {
        ...makePageView(next),
        editingMasterId: id,
        editingMasterSide: 'right',
        selectedId: null,
        editingId: null,
      };
    }),

  setEditingMasterSide: (side) =>
    set((state) => {
      if (!state.editingMasterId) return state;
      const master = state.masterPages.find(
        (item) => item.id === state.editingMasterId,
      );
      if (!master?.isFacingPages) return state;
      const next = { ...state, editingMasterSide: side };
      return {
        ...makePageView(next),
        editingMasterSide: side,
        selectedId: null,
        editingId: null,
      };
    }),

  addMaster: () =>
    set((state) => {
      const prefix = makeMasterPrefix(state.masterPages);
      const master: MasterPage = {
        id: createId('master'),
        prefix,
        name: `${prefix}-Parent Baru`,
        isFacingPages: false,
        leftPageElements: [],
        rightPageElements: [],
      };
      const next = {
        ...state,
        masterPages: [...state.masterPages, master],
        editingMasterId: master.id,
        editingMasterSide: 'right' as const,
      };
      return {
        ...makePageView(next),
        masterPages: next.masterPages,
        editingMasterId: master.id,
        editingMasterSide: 'right',
        selectedId: null,
        editingId: null,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  addBookPage: (templateKind = 'blank') =>
    set((state) => {
      const templateLabels = {
        blank: 'Halaman Kosong',
        table: 'Template Tabel',
        'subchapter-table': 'Subbab + Tabel',
      };
      const subchapterNumber =
        templateKind === 'subchapter-table'
          ? `1.${new Set(
              state.pages
                .filter((item) => item.chapterId === 'chapter-1')
                .map((item) => item.subchapterId)
                .filter(Boolean),
            ).size + 1}`
          : undefined;
      const subchapterId =
        templateKind === 'subchapter-table'
          ? createId('subchapter')
          : undefined;
      const subchapterTitleId =
        templateKind === 'subchapter-table' ? 'SUBBAB BARU' : undefined;
      const subchapterTitleEn =
        templateKind === 'subchapter-table' ? 'NEW SUBCHAPTER' : undefined;
      const placeholderTable =
        templateKind === 'subchapter-table'
          ? createPlaceholderTable(
              subchapterNumber,
              subchapterTitleId,
              subchapterTitleEn,
            )
          : null;
      const page: BookPage = {
        id: createId('book-page'),
        pageIndex: state.pages.length,
        masterId: 'master-body',
        numberingStyle: 'arabic',
        displayPageNumber: '',
        chapterId: 'chapter-1',
        chapterTitleId: 'GEOGRAFI DAN IKLIM',
        chapterTitleEn: 'GEOGRAPHY AND CLIMATE',
        subchapterId,
        subchapterNumber,
        subchapterTitleId,
        subchapterTitleEn,
        label: templateLabels[templateKind],
        templateKind,
        tableSlotId: placeholderTable?.id,
        localElements: placeholderTable
          ? [tableElement(placeholderTable, { rowStart: 0, rowEnd: 0, columnStart: 0, columnEnd: 0 }, 0, 1)]
          : [],
      };
      const activeIndex = state.pages.findIndex(
        (item) => item.id === state.activePageId,
      );
      const insertAt = activeIndex >= 0 ? activeIndex + 1 : state.pages.length;
      const pages = reindexPages([
        ...state.pages.slice(0, insertAt),
        page,
        ...state.pages.slice(insertAt),
      ]);
      const next = {
        ...state,
        pages,
        activePageId: page.id,
        editingMasterId: null,
        editingMasterSide: 'right' as const,
      };
      return {
        ...makePageView(next),
        pages,
        activePageId: page.id,
        editingMasterId: null,
        editingMasterSide: 'right',
        selectedId: null,
        editingId: null,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  duplicateBookPage: (pageId) =>
    set((state) => {
      const index = state.pages.findIndex((item) => item.id === pageId);
      if (index < 0) return state;
      const source = state.pages[index];
      const clonedElements = structuredClone(source.localElements).map((el) => ({
        ...el,
        id: createId(el.type),
        ...(el.type === 'table'
          ? { table: { ...el.table, id: createId('table') } }
          : {}),
      }));
      const firstTable = clonedElements.find((el) => el.type === 'table');
      const duplicated: BookPage = {
        ...structuredClone(source),
        id: createId('book-page'),
        label: `${source.label} (Salinan)`,
        tableSlotId:
          firstTable?.type === 'table' ? firstTable.table.id : undefined,
        localElements: clonedElements,
      };
      const pages = numberTableBlocks(
        reindexPages([
          ...state.pages.slice(0, index + 1),
          duplicated,
          ...state.pages.slice(index + 1),
        ]),
      );
      const next = {
        ...state,
        pages,
        activePageId: duplicated.id,
        editingMasterId: null,
      };
      return {
        ...makePageView(next),
        pages,
        activePageId: duplicated.id,
        editingMasterId: null,
        selectedId: null,
        editingId: null,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  reorderBookPage: (fromPageId, toPageId) =>
    set((state) => {
      if (fromPageId === toPageId) return state;
      const fromIndex = state.pages.findIndex((p) => p.id === fromPageId);
      const toIndex = state.pages.findIndex((p) => p.id === toPageId);
      if (fromIndex < 0 || toIndex < 0) return state;
      const reordered = [...state.pages];
      const [moved] = reordered.splice(fromIndex, 1);
      reordered.splice(toIndex, 0, moved);
      const pages = numberTableBlocks(reindexPages(reordered));
      const next = { ...state, pages };
      return {
        ...makePageView(next),
        pages,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  renameBookPage: (pageId, label) =>
    set((state) => {
      const trimmed = label.trim();
      if (!trimmed) return state;
      const pages = state.pages.map((p) =>
        p.id === pageId ? { ...p, label: trimmed } : p,
      );
      return {
        pages,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  addPageBlock: (kind, position) =>
    set((state) => {
      if (state.editingMasterId) {
        if (kind === 'table' || kind === 'subchapter-title') {
          return {
            toast: {
              id: Date.now(),
              message:
                'Blok tabel dan subbab hanya dapat ditambahkan ke halaman buku, bukan halaman master.',
              tone: 'info',
            },
          };
        }
        const currentMasterElements = activeElements(state);
        const contentBottom = currentMasterElements.reduce(
          (bottom, item) => Math.max(bottom, item.y + item.height),
          0,
        );
        const element = createPageBlockElement(kind, {
          x: position?.x ?? B5_BPS_MARGINS.left,
          y:
            position?.y ??
            Math.min(
              B5_BPS.height - B5_BPS_MARGINS.bottom - 48,
              Math.max(
                B5_BPS_MARGINS.top + 40,
                contentBottom > 0 ? contentBottom + 12 : 0,
              ),
            ),
        });
        const next = replaceActiveElements(state, [
          ...currentMasterElements,
          element,
        ]);
        return {
          ...next,
          selectedId: element.id,
          editingId: null,
          past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
          future: [],
        };
      }
      if (kind === 'subchapter-title') {
        const existing = state.page.elements.find(
          (element) =>
            element.type === 'text' &&
            element.semanticRole === 'subchapter-title',
        );
        if (existing) {
          return {
            selectedId: existing.id,
            editingId: null,
          };
        }
      }
      const subchapterNumber = nextSubchapterNumber(state.pages);
      const activePage = state.pages.find(
        (page) => page.id === state.activePageId,
      );
      // Blok baru diletakkan di bawah konten yang sudah ada agar tidak menimpa
      // Subbab/heading/narasi (dulu semua blok jatuh di y yang sama).
      const contentBottom = (activePage?.localElements ?? []).reduce(
        (bottom, item) => Math.max(bottom, item.y + item.height),
        0,
      );
      const element = createPageBlockElement(kind, {
        x: position?.x ?? B5_BPS_MARGINS.left,
        y:
          position?.y ??
          Math.max(
            B5_BPS_MARGINS.top + 80,
            contentBottom > 0 ? contentBottom + 12 : 0,
          ),
      }, subchapterNumber);
      const pageElement =
        element.type === 'table'
          ? {
              ...element,
              table: {
                ...element.table,
                subchapterId: activePage?.subchapterId,
                subchapterNumber: activePage?.subchapterNumber,
                subchapterTitleId: activePage?.subchapterTitleId,
                subchapterTitleEn: activePage?.subchapterTitleEn,
                renderSubchapter: false,
              },
            }
          : element;
      const existingTable = state.page.elements.some(
        (item) => item.type === 'table',
      );
      if (kind === 'table' && existingTable) {
        const tableElement = {
          ...pageElement,
          table: {
            ...(pageElement.type === 'table'
              ? pageElement.table
              : createPlaceholderTable()),
            subchapterId: activePage?.subchapterId,
            subchapterNumber: activePage?.subchapterNumber,
            subchapterTitleId: activePage?.subchapterTitleId,
            subchapterTitleEn: activePage?.subchapterTitleEn,
            renderSubchapter: false,
          },
        } as TableElement;
        const page: BookPage = {
          id: createId('book-page'),
          pageIndex: state.pages.length,
          masterId: activePage?.masterId ?? 'master-body',
          numberingStyle: activePage?.numberingStyle ?? 'arabic',
          displayPageNumber: '',
          chapterId: activePage?.chapterId,
          chapterTitleId: activePage?.chapterTitleId,
          chapterTitleEn: activePage?.chapterTitleEn,
          subchapterId: activePage?.subchapterId,
          subchapterNumber: activePage?.subchapterNumber,
          subchapterTitleId: activePage?.subchapterTitleId,
          subchapterTitleEn: activePage?.subchapterTitleEn,
          label: 'Tabel · Pilih Dataset',
          templateKind: 'table',
          tableSlotId: tableElement.table.id,
          localElements: [tableElement],
        };
        const pages = numberTableBlocks(
          reindexPages([...state.pages, page]),
        );
        const next = { ...state, pages, activePageId: page.id };
        return {
          ...makePageView(next),
          pages,
          activePageId: page.id,
          selectedId: tableElement.id,
          editingId: null,
          past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
          future: [],
        };
      }
      const pages = numberTableBlocks(
        state.pages.map((page) =>
        page.id === state.activePageId
          ? {
              ...page,
              subchapterNumber:
                kind === 'subchapter-title'
                  ? subchapterNumber
                  : page.subchapterNumber,
              subchapterTitleId:
                kind === 'subchapter-title'
                  ? 'SUBBAB BARU'
                  : page.subchapterTitleId,
              subchapterTitleEn:
                kind === 'subchapter-title'
                  ? 'NEW SUBCHAPTER'
                  : page.subchapterTitleEn,
              templateKind:
                kind === 'table'
                  ? ('table' as const)
                  : page.templateKind,
              tableSlotId:
                pageElement.type === 'table'
                  ? pageElement.table.id
                  : page.tableSlotId,
              localElements: [
                ...page.localElements.map((item) =>
                  kind === 'subchapter-title' && item.type === 'table'
                    ? {
                        ...item,
                        table: {
                          ...item.table,
                          subchapterNumber,
                          subchapterTitleId: 'SUBBAB BARU',
                          subchapterTitleEn: 'NEW SUBCHAPTER',
                        },
                      }
                    : item,
                ),
                pageElement,
              ],
            }
          : page,
        ),
      );
      const next = { ...state, pages };
      return {
        ...makePageView(next),
        pages,
        selectedId: pageElement.id,
        editingId: null,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  deleteBookPage: (pageId) =>
    set((state) => {
      if (state.pages.length <= 1) return state;
      const target = state.pages.find((page) => page.id === pageId);
      if (!target) return state;
      const tableSlotId = target.tableSlotId;
      const filtered = state.pages.filter(
        (page) =>
          page.id !== pageId &&
          (!tableSlotId || page.tableSlotId !== tableSlotId),
      );
      const ensuredPages: BookPage[] =
        filtered.length > 0
          ? filtered
          : [
              {
                id: createId('book-page'),
                pageIndex: 0,
                masterId: 'master-body',
                numberingStyle: 'arabic',
                displayPageNumber: '1',
                label: 'Halaman 1',
                templateKind: 'blank',
                localElements: [],
              },
            ];
      const pages = reindexPages(
        normalizeSubchapterBlocks(numberTableBlocks(ensuredPages)),
      );
      const activeStillExists = pages.some(
        (page) => page.id === state.activePageId,
      );
      const activePageId = activeStillExists
        ? state.activePageId
        : pages[Math.min(target.pageIndex, pages.length - 1)]?.id ??
          pages[0].id;
      const next = { ...state, pages, activePageId };
      return {
        ...makePageView(next),
        pages,
        activePageId,
        editingMasterId: null,
        selectedId: null,
        editingId: null,
        tableEditorId: null,
        datasetCatalogOpen: false,
        datasetCatalogTableId: null,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  deleteBookPages: (pageIds) =>
    set((state) => {
      if (pageIds.length === 0) return state;
      const targetSet = new Set(pageIds);
      const boundTableSlots = new Set<string>();
      for (const page of state.pages) {
        if (targetSet.has(page.id) && page.tableSlotId) {
          boundTableSlots.add(page.tableSlotId);
        }
      }

      const filtered = state.pages.filter(
        (page) =>
          !targetSet.has(page.id) &&
          (!page.tableSlotId || !boundTableSlots.has(page.tableSlotId)),
      );
      const deletedCount = state.pages.length - filtered.length;
      if (deletedCount === 0) return state;

      const ensuredPages: BookPage[] =
        filtered.length > 0
          ? filtered
          : [
              {
                id: `book-page-blank-${Date.now().toString(36)}`,
                pageIndex: 0,
                masterId: 'master-body',
                numberingStyle: 'arabic',
                displayPageNumber: '1',
                label: 'Halaman 1',
                templateKind: 'blank',
                localElements: [],
              },
            ];

      const pages = reindexPages(
        normalizeSubchapterBlocks(numberTableBlocks(ensuredPages)),
      );
      const activePageId = pages.some((p) => p.id === state.activePageId)
        ? state.activePageId
        : pages[0].id;
      const next = { ...state, pages, activePageId };

      return {
        ...makePageView(next),
        pages,
        activePageId,
        editingMasterId: null,
        selectedId: null,
        editingId: null,
        tableEditorId: null,
        datasetCatalogOpen: false,
        datasetCatalogTableId: null,
        toast: {
          id: Date.now(),
          message:
            filtered.length === 0
              ? `Semua ${deletedCount} halaman dihapus · Disisakan 1 halaman kosong (Ctrl+Z untuk batal).`
              : `${deletedCount} halaman dihapus (Ctrl+Z untuk membatalkan).`,
          tone: 'info',
        },
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  clearAllBookPages: () => {
    const allIds = get().pages.map((p) => p.id);
    get().deleteBookPages(allIds);
  },

  applyMasterToPage: (pageId, masterId) =>
    set((state) => {
      if (!state.masterPages.some((master) => master.id === masterId)) return state;
      if (!state.pages.some((page) => page.id === pageId)) return state;
      const pages = reindexPages(
        state.pages.map((page) =>
          page.id === pageId
            ? {
                ...page,
                masterId,
              }
            : page,
        ),
      );
      const next = {
        ...state,
        pages,
        editingMasterId: null,
        editingMasterSide: 'right' as const,
      };
      return {
        ...makePageView(next),
        pages,
        editingMasterId: null,
        editingMasterSide: 'right',
        selectedId: null,
        editingId: null,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  openTableEditor: (id) =>
    set((state) => ({
      tableEditorId: state.page.elements.some(
        (element) => element.id === id && element.type === 'table',
      )
        ? id
        : null,
    })),

  closeTableEditor: () => set({ tableEditorId: null }),

  openDatasetCatalog: (id) =>
    set((state) => {
      const matched = state.page.elements.some(
        (element) =>
          element.id === id &&
          element.type === 'table' &&
          element.table.isPlaceholder,
      );
      return {
        datasetCatalogOpen: matched,
        datasetCatalogTableId: matched ? id : null,
      };
    }),

  openGlobalDatasetCatalog: () =>
    set({ datasetCatalogOpen: true, datasetCatalogTableId: null }),

  closeDatasetCatalog: () =>
    set({ datasetCatalogOpen: false, datasetCatalogTableId: null }),

  openSettings: () => set({ settingsOpen: true }),
  closeSettings: () => set({ settingsOpen: false }),
  openImportPublication: () => set({ importPublicationOpen: true }),
  closeImportPublication: () => set({ importPublicationOpen: false }),
  importPublicationPages: (importedPages, options) =>
    set((state) => {
      if (importedPages.length === 0) return state;
      const combined =
        options.mode === 'replace'
          ? importedPages
          : [...state.pages, ...importedPages];
      const upgraded = {
        ...state,
        pages: upgradeBpsTablePresentation(combined),
        editingMasterId: null,
      };
      const normalized = reindexPages(
        normalizeSubchapterBlocks(
          numberTableBlocks(
            normalizeTablePages(repaginateBpsTables(upgraded)),
          ),
        ),
      );
      const firstImportedId = importedPages[0].id;
      const activePageId = normalized.some((p) => p.id === firstImportedId)
        ? firstImportedId
        : normalized[0]?.id ?? state.activePageId;
      const nextSettings =
        options.mode === 'replace' && options.title?.trim()
          ? {
              ...state.projectSettings,
              titleId: options.title.trim().toUpperCase(),
            }
          : state.projectSettings;
      const next = {
        ...state,
        pages: normalized,
        projectSettings: nextSettings,
        activePageId,
        editingMasterId: null,
        editingMasterSide: 'right' as const,
      };
      return {
        ...makePageView(next),
        pages: normalized,
        projectSettings: nextSettings,
        activePageId,
        editingMasterId: null,
        editingMasterSide: 'right',
        importPublicationOpen: false,
        selectedId: null,
        editingId: null,
        tableEditorId: null,
        datasetCatalogOpen: false,
        datasetCatalogTableId: null,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),
  updateProjectSettings: (patch) =>
    set((state) => ({
      projectSettings: { ...state.projectSettings, ...patch },
    })),

  setShowMargins: (showMargins) => set({ showMargins }),
  toggleShowMargins: () =>
    set((state) => ({ showMargins: !state.showMargins })),
  setSpreadMode: (spreadMode) => set({ spreadMode }),
  toggleSpreadMode: () =>
    set((state) => ({ spreadMode: !state.spreadMode })),
  toggleSnapEnabled: () =>
    set((state) => ({ snapEnabled: !state.snapEnabled })),

  showToast: (message, tone = 'info') =>
    set({ toast: { id: Date.now(), message, tone } }),
  clearToast: () => set({ toast: null }),

  generateTocPage: (mode) =>
    set((state) => {
      const isTables = mode === 'tables';
      const titleId = isTables ? 'DAFTAR TABEL' : 'DAFTAR ISI';
      const titleEn = isTables ? 'LIST OF TABLES' : 'CONTENTS';
      const pageLabel = isTables ? 'Daftar Tabel' : 'Daftar Isi';

      const rows = collectTocEntries(state.pages, mode);

      const contentWidth = B5_BPS.width - B5_BPS_MARGINS.left - B5_BPS_MARGINS.right;
      const elements: CanvasElement[] = [
        {
          id: createId('toc-title'),
          type: 'text',
          name: titleId,
          x: B5_BPS_MARGINS.left,
          y: B5_BPS_MARGINS.top + 8,
          width: contentWidth,
          height: 22,
          rotation: 0,
          text: titleId,
          fontSize: 15,
          fontFamily: DOCUMENT_FONT_FAMILY,
          fill: '#111827',
          align: 'center',
          lineHeight: 1.2,
          semanticRole: 'heading',
        },
        {
          id: createId('toc-subtitle'),
          type: 'text',
          name: titleEn,
          x: B5_BPS_MARGINS.left,
          y: B5_BPS_MARGINS.top + 30,
          width: contentWidth,
          height: 16,
          rotation: 0,
          text: titleEn,
          fontSize: 11,
          fontFamily: DOCUMENT_FONT_FAMILY,
          fill: '#4b5563',
          align: 'center',
          lineHeight: 1.2,
          fontStyle: 'italic',
          semanticRole: 'subtitle',
        },
        {
          id: createId('toc-rule'),
          type: 'rect',
          name: 'Garis pemisah',
          x: B5_BPS_MARGINS.left,
          y: B5_BPS_MARGINS.top + 50,
          width: contentWidth,
          height: 1.5,
          rotation: 0,
          fill: '#ea580c',
        },
      ];

      let cursorY = B5_BPS_MARGINS.top + 64;
      const bodyLines =
        rows.length > 0
          ? rows
          : [{ left: 'Belum ada entri terindeks pada buku.', folio: '—' }];

      for (const row of bodyLines.slice(0, 26)) {
        elements.push({
          id: createId('toc-entry'),
          type: 'text',
          name: row.left.slice(0, 32),
          x: B5_BPS_MARGINS.left,
          y: cursorY,
          width: contentWidth - 42,
          height: row.sub ? 22 : 14,
          rotation: 0,
          text: row.sub ? `${row.left}\n${row.sub}` : row.left,
          fontSize: 8.5,
          fontFamily: DOCUMENT_FONT_FAMILY,
          fill: '#111827',
          align: 'left',
          lineHeight: 1.25,
        });
        elements.push({
          id: createId('toc-folio'),
          type: 'text',
          name: `Halaman ${row.folio}`,
          x: B5_BPS_MARGINS.left + contentWidth - 36,
          y: cursorY,
          width: 36,
          height: 14,
          rotation: 0,
          text: row.folio,
          fontSize: 8.5,
          fontFamily: DOCUMENT_FONT_FAMILY,
          fill: '#111827',
          align: 'right',
          lineHeight: 1.25,
        });
        cursorY += row.sub ? 26 : 16;
        if (cursorY > B5_BPS.height - B5_BPS_MARGINS.bottom - 20) break;
      }

      const existingTarget = state.pages.find(
        (p) => p.label.toLowerCase() === pageLabel.toLowerCase(),
      );

      let pages: BookPage[];
      let targetPageId: string;
      if (existingTarget) {
        targetPageId = existingTarget.id;
        pages = state.pages.map((p) =>
          p.id === existingTarget.id ? { ...p, localElements: elements } : p,
        );
      } else {
        targetPageId = createId('book-page');
        const newPage: BookPage = {
          id: targetPageId,
          pageIndex: 0,
          masterId: 'master-roman',
          numberingStyle: 'roman',
          displayPageNumber: '',
          label: pageLabel,
          localElements: elements,
        };
        const tocIdx = state.pages.findIndex((p) => p.id === 'book-page-toc');
        const insertAt = tocIdx >= 0 ? tocIdx + 1 : Math.min(2, state.pages.length);
        pages = reindexPages([
          ...state.pages.slice(0, insertAt),
          newPage,
          ...state.pages.slice(insertAt),
        ]);
      }

      const next = {
        ...state,
        pages,
        activePageId: targetPageId,
        editingMasterId: null,
      };
      return {
        ...makePageView(next),
        pages,
        activePageId: targetPageId,
        editingMasterId: null,
        selectedId: null,
        editingId: null,
        toast: {
          id: Date.now(),
          message: `Halaman ${pageLabel} berhasil diperbarui (${rows.length} entri).`,
          tone: 'success',
        },
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  loadProject: (project) =>
    set((state) => {
      const upgraded = {
        ...state,
        pages: upgradeBpsTablePresentation(project.pages),
        masterPages: project.masterPages,
        activePageId: project.activePageId,
        editingMasterId: null,
      };
      const pages = normalizeSubchapterBlocks(
        numberTableBlocks(
          normalizeTablePages(repaginateBpsTables(upgraded)),
        ),
      );
      const activePageId = pages.some((p) => p.id === project.activePageId)
        ? project.activePageId
        : pages[0]?.id ?? state.activePageId;
      const next = {
        ...state,
        pages,
        masterPages: project.masterPages,
        projectSettings: {
          ...DEFAULT_PROJECT_SETTINGS,
          ...project.projectSettings,
        },
        activePageId,
        editingMasterId: null,
        editingMasterSide: 'right' as const,
      };
      return {
        ...makePageView(next),
        pages,
        masterPages: project.masterPages,
        projectSettings: next.projectSettings,
        activePageId,
        editingMasterId: null,
        editingMasterSide: 'right',
        selectedId: null,
        editingId: null,
        tableEditorId: null,
        datasetCatalogOpen: false,
        datasetCatalogTableId: null,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  resetProject: () =>
    set((state) => {
      const freshMasters = createDefaultMasters();
      const freshPages = reindexPages(createInitialPages());
      const activePageId = 'book-page-body-1';
      const next = {
        ...state,
        pages: freshPages,
        masterPages: freshMasters,
        projectSettings: DEFAULT_PROJECT_SETTINGS,
        activePageId,
        editingMasterId: null,
        editingMasterSide: 'right' as const,
      };
      return {
        ...makePageView(next),
        pages: freshPages,
        masterPages: freshMasters,
        projectSettings: DEFAULT_PROJECT_SETTINGS,
        activePageId,
        editingMasterId: null,
        editingMasterSide: 'right',
        selectedId: null,
        editingId: null,
        tableEditorId: null,
        datasetCatalogOpen: false,
        datasetCatalogTableId: null,
        toast: {
          id: Date.now(),
          message: 'Proyek baru B5 BPS telah dibuat.',
          tone: 'info',
        },
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  insertTableBlock: (table) =>
    set((state) => {
      const activePage = state.pages.find(
        (page) => page.id === state.activePageId,
      );
      const placeholder =
        activePage?.localElements.find(
          (element) =>
            element.type === 'table' && element.table.isPlaceholder,
        ) as TableElement | undefined;
      const canUseActivePage =
        activePage &&
        (Boolean(placeholder) ||
          ((activePage.templateKind === 'table' ||
            activePage.templateKind === 'subchapter-table') &&
            !activePage.localElements.some(
              (element) => element.type === 'table',
            )));
      const subchapter = activePage
        ? subchapterFromPage(activePage)
        : {
            subchapterNumber: undefined,
            subchapterTitleId: undefined,
            subchapterTitleEn: undefined,
          };
      const preparedTable =
        placeholder
          ? {
              ...table,
              id: placeholder.table.id,
              subchapterNumber:
                subchapter.subchapterNumber ?? table.subchapterNumber,
              subchapterTitleId:
                subchapter.subchapterTitleId ?? table.subchapterTitleId,
              subchapterTitleEn:
                subchapter.subchapterTitleEn ?? table.subchapterTitleEn,
              renderSubchapter: false,
            }
          : {
              ...table,
              renderSubchapter:
                !activePage?.localElements.some(
                  (element) =>
                    element.type === 'text' &&
                    element.semanticRole === 'subchapter-title',
                ),
            };
      const targetState = canUseActivePage
        ? state
        : {
            ...state,
            pages: reindexPages([
              ...state.pages,
              {
                id: createId('book-page'),
                pageIndex: state.pages.length,
                masterId: 'master-body',
                numberingStyle: 'arabic' as const,
                displayPageNumber: '',
                chapterId: state.pages[state.pages.length - 1]?.chapterId,
                chapterTitleId:
                  state.pages[state.pages.length - 1]?.chapterTitleId,
                chapterTitleEn:
                  state.pages[state.pages.length - 1]?.chapterTitleEn,
                label: 'Template Tabel',
                templateKind: 'table' as const,
                localElements: [],
              },
            ]),
            activePageId: state.pages[state.pages.length - 1]?.id ?? state.activePageId,
          };
      const targetPageId =
        targetState.pages[targetState.pages.length - 1]?.id ??
        targetState.activePageId;
      const pages = reindexPages(
        createTablePages(
          {
            ...targetState,
            activePageId: canUseActivePage
              ? targetState.activePageId
              : targetPageId,
          },
          preparedTable,
        ),
      );
      const tablePage = pages.find(
        (page) => page.tableSlotId === preparedTable.id,
      );
      const element = tablePage?.localElements.find(
        (item): item is TableElement =>
          item.type === 'table' && item.table.id === preparedTable.id,
      );
      const next = {
        ...state,
        pages,
        activePageId: tablePage?.id ?? state.activePageId,
        editingMasterId: null,
      };
      return {
        ...makePageView(next),
        pages,
        activePageId: next.activePageId,
        editingMasterId: null,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
        selectedId: element?.id ?? null,
        tableEditorId: element?.id ?? null,
        datasetCatalogOpen: false,
        datasetCatalogTableId: null,
      };
    }),

  updateTableBlock: (id, table) =>
    set((state) => {
      const oldTablePage = state.pages.find((page) =>
        page.localElements.some((element) => element.id === id),
      );
      const pages = reindexPages(
        createTablePages(
          {
            ...state,
            activePageId: oldTablePage?.id ?? state.activePageId,
          },
          table,
        ),
      );
      const tablePage = pages.find((page) => page.tableSlotId === table.id);
      const element = tablePage?.localElements.find(
        (item): item is TableElement =>
          item.type === 'table' && item.table.id === table.id,
      );
      const next = {
        ...state,
        pages,
        activePageId: tablePage?.id ?? state.activePageId,
      };
      return {
        ...makePageView(next),
        pages,
        activePageId: next.activePageId,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
        selectedId: element?.id ?? null,
      };
    }),

  beginEdit: (id) => set({ selectedId: id, editingId: id }),
  endEdit: () => set({ editingId: null }),

  addElement: (element) =>
    set((state) => {
      const next = replaceActiveElements(state, [...activeElements(state), element]);
      return {
        ...next,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
        selectedId: element.id,
        editingId: null,
      };
    }),

  duplicateElement: (id) =>
    set((state) => {
      const source = activeElements(state).find((el) => el.id === id);
      if (!source) return state;
      const cloned = structuredClone(source);
      cloned.id = createId(cloned.type);
      cloned.x = Math.min(B5_BPS.width - 24, cloned.x + 14);
      cloned.y = Math.min(B5_BPS.height - 24, cloned.y + 14);
      cloned.name = `${cloned.name} (Salinan)`;
      if (cloned.type === 'table') {
        if (state.editingMasterId) {
          return {
            toast: {
              id: Date.now(),
              message:
                'Tabel hanya dapat ditempatkan di halaman buku, bukan halaman master.',
              tone: 'info',
            },
          };
        }
        cloned.table.id = createId('table');
        cloned.table.renderSubchapter = false;
        cloned.x = source.x;
        cloned.y = B5_BPS_MARGINS.top + 54;
        const activeIndex = state.pages.findIndex(
          (page) => page.id === state.activePageId,
        );
        const activePage = state.pages[activeIndex];
        const newPage: BookPage = {
          id: createId('book-page'),
          pageIndex: activeIndex >= 0 ? activeIndex + 1 : state.pages.length,
          masterId: activePage?.masterId ?? 'master-body',
          numberingStyle: activePage?.numberingStyle ?? 'arabic',
          displayPageNumber: '',
          chapterId: activePage?.chapterId,
          chapterTitleId: activePage?.chapterTitleId,
          chapterTitleEn: activePage?.chapterTitleEn,
          subchapterId: activePage?.subchapterId,
          subchapterNumber: activePage?.subchapterNumber,
          subchapterTitleId: activePage?.subchapterTitleId,
          subchapterTitleEn: activePage?.subchapterTitleEn,
          label: cloned.table.isPlaceholder
            ? 'Tabel · Pilih Dataset'
            : `Tabel ${cloned.table.tableNumber || cloned.table.datasetId}`,
          templateKind: 'table',
          tableSlotId: cloned.table.id,
          localElements: [cloned],
        };
        const insertAt = activeIndex >= 0 ? activeIndex + 1 : state.pages.length;
        const pages = numberTableBlocks(
          reindexPages([
            ...state.pages.slice(0, insertAt),
            newPage,
            ...state.pages.slice(insertAt),
          ]),
        );
        const next = { ...state, pages, activePageId: newPage.id };
        return {
          ...makePageView(next),
          pages,
          activePageId: newPage.id,
          past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
          future: [],
          selectedId: cloned.id,
          editingId: null,
        };
      }
      const next = replaceActiveElements(state, [...activeElements(state), cloned]);
      return {
        ...next,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
        selectedId: cloned.id,
        editingId: null,
      };
    }),

  copyElement: (id) =>
    set((state) => {
      const source = activeElements(state).find((el) => el.id === id);
      if (!source) return state;
      return {
        clipboard: structuredClone(source),
        toast: {
          id: Date.now(),
          message: `Disalin: ${source.name}`,
          tone: 'info',
        },
      };
    }),

  pasteElement: () =>
    set((state) => {
      if (!state.clipboard) return state;
      const cloned = structuredClone(state.clipboard);
      cloned.id = createId(cloned.type);
      cloned.x = Math.min(B5_BPS.width - 24, cloned.x + 14);
      cloned.y = Math.min(B5_BPS.height - 24, cloned.y + 14);
      if (cloned.type === 'table') {
        if (state.editingMasterId) {
          return {
            toast: {
              id: Date.now(),
              message:
                'Tabel hanya dapat ditempatkan di halaman buku, bukan halaman master.',
              tone: 'info',
            },
          };
        }
        cloned.table.id = createId('table');
        cloned.table.renderSubchapter = false;
        const activeIndex = state.pages.findIndex(
          (page) => page.id === state.activePageId,
        );
        const activePage = state.pages[activeIndex];
        const hasTableOnPage = activePage?.localElements.some(
          (el) => el.type === 'table',
        );
        if (hasTableOnPage) {
          cloned.x = B5_BPS_MARGINS.left;
          cloned.y = B5_BPS_MARGINS.top + 54;
          const newPage: BookPage = {
            id: createId('book-page'),
            pageIndex: activeIndex >= 0 ? activeIndex + 1 : state.pages.length,
            masterId: activePage?.masterId ?? 'master-body',
            numberingStyle: activePage?.numberingStyle ?? 'arabic',
            displayPageNumber: '',
            chapterId: activePage?.chapterId,
            chapterTitleId: activePage?.chapterTitleId,
            chapterTitleEn: activePage?.chapterTitleEn,
            subchapterId: activePage?.subchapterId,
            subchapterNumber: activePage?.subchapterNumber,
            subchapterTitleId: activePage?.subchapterTitleId,
            subchapterTitleEn: activePage?.subchapterTitleEn,
            label: cloned.table.isPlaceholder
              ? 'Tabel · Pilih Dataset'
              : `Tabel ${cloned.table.tableNumber || cloned.table.datasetId}`,
            templateKind: 'table',
            tableSlotId: cloned.table.id,
            localElements: [cloned],
          };
          const insertAt = activeIndex >= 0 ? activeIndex + 1 : state.pages.length;
          const pages = numberTableBlocks(
            reindexPages([
              ...state.pages.slice(0, insertAt),
              newPage,
              ...state.pages.slice(insertAt),
            ]),
          );
          const next = { ...state, pages, activePageId: newPage.id };
          return {
            ...makePageView(next),
            pages,
            activePageId: newPage.id,
            clipboard: cloned,
            past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
            future: [],
            selectedId: cloned.id,
            editingId: null,
          };
        }
        const pages = numberTableBlocks(
          state.pages.map((page) =>
            page.id === state.activePageId
              ? {
                  ...page,
                  templateKind: 'table' as const,
                  tableSlotId: cloned.table.id,
                  localElements: [...page.localElements, cloned],
                }
              : page,
          ),
        );
        const next = { ...state, pages };
        return {
          ...makePageView(next),
          pages,
          clipboard: cloned,
          past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
          future: [],
          selectedId: cloned.id,
          editingId: null,
        };
      }
      const next = replaceActiveElements(state, [...activeElements(state), cloned]);
      return {
        ...next,
        clipboard: cloned,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
        selectedId: cloned.id,
        editingId: null,
      };
    }),

  nudgeElement: (id, dx, dy) =>
    set((state) => {
      const target = activeElements(state).find((el) => el.id === id);
      if (!target) return state;
      const elements = activeElements(state).map((el) =>
        el.id === id ? { ...el, x: el.x + dx, y: el.y + dy } : el,
      );
      const next = replaceActiveElements(state, elements);
      return {
        ...next,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  updateElement: (id, patch, options) =>
    set((state) => {
      const commit = options?.commit ?? true;
      const elements = activeElements(state).map((element) =>
        element.id === id ? ({ ...element, ...patch } as CanvasElement) : element,
      );
      const next = replaceActiveElements(state, elements);
      return {
        ...next,
        past: commit
          ? [...state.past, snapshot(state)].slice(-HISTORY_LIMIT)
          : state.past,
        future: commit ? [] : state.future,
        transactionDirty:
          state.transactionSnapshot !== null
            ? true
            : state.transactionDirty,
      };
    }),

  removeElement: (id) =>
    set((state) => {
      const removed = activeElements(state).find(
        (element) => element.id === id,
      );
      const removedSubchapter =
        removed?.type === 'text' &&
        removed.semanticRole === 'subchapter-title';
      const elements = activeElements(state).filter(
        (element) => element.id !== id,
      );
      const next = replaceActiveElements(state, elements);
      if (!removedSubchapter) {
        return {
          ...next,
          past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
          future: [],
          selectedId: state.selectedId === id ? null : state.selectedId,
          editingId: state.editingId === id ? null : state.editingId,
        };
      }
      const pages = numberTableBlocks(
        state.pages.map((page) =>
        page.id === state.activePageId
          ? {
              ...page,
              subchapterId: undefined,
              subchapterNumber: undefined,
              subchapterTitleId: undefined,
              subchapterTitleEn: undefined,
              localElements: page.localElements
                .filter((element) => element.id !== id)
                .map((element) =>
                  element.type === 'table'
                    ? {
                        ...element,
                        table: {
                          ...element.table,
                          subchapterId: undefined,
                          subchapterNumber: undefined,
                          subchapterTitleId: undefined,
                          subchapterTitleEn: undefined,
                          renderSubchapter: false,
                        },
                      }
                    : element,
                ),
            }
          : page,
        ),
      );
      const updated = { ...state, pages };
      return {
        ...makePageView(updated),
        pages,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
        selectedId: null,
        editingId: null,
      };
    }),

  moveLayer: (id, direction) =>
    set((state) => {
      const elements = [...activeElements(state)];
      const index = elements.findIndex((element) => element.id === id);
      if (index < 0) return state;
      const target = direction === 'up' ? index + 1 : index - 1;
      if (target < 0 || target >= elements.length) return state;
      [elements[index], elements[target]] = [elements[target], elements[index]];
      const next = replaceActiveElements(state, elements);
      return {
        ...next,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: [],
      };
    }),

  beginTransaction: () =>
    set((state) => ({
      transactionSnapshot: snapshot(state),
      transactionDirty: false,
      future: [],
    })),

  endTransaction: () =>
    set((state) => {
      if (!state.transactionSnapshot || !state.transactionDirty) {
        return { transactionSnapshot: null, transactionDirty: false };
      }
      return {
        past: [...state.past, state.transactionSnapshot].slice(-HISTORY_LIMIT),
        future: [],
        transactionSnapshot: null,
        transactionDirty: false,
      };
    }),

  setZoom: (zoom, pan) =>
    set((state) => ({ zoom: clampZoom(zoom), pan: pan ?? state.pan })),

  setPan: (pan) => set({ pan }),

  setViewport: (viewport) => {
    const prev = get().viewport;
    if (prev.width === 0 && viewport.width > 0) {
      set({ viewport });
      get().fitView();
      return;
    }
    if (
      prev.width > 0 &&
      prev.height > 0 &&
      viewport.width > 0 &&
      viewport.height > 0
    ) {
      const dx = (viewport.width - prev.width) / 2;
      const dy = (viewport.height - prev.height) / 2;
      set((state) => ({
        viewport,
        pan: {
          x: state.pan.x + dx,
          y: state.pan.y + dy,
        },
      }));
      return;
    }
    set({ viewport });
  },

  fitView: () => {
    const { page, pages, activePageId, editingMasterId, spreadMode, viewport } =
      get();
    if (!viewport.width || !viewport.height) return;
    const padding = 96;
    const activeIndex = pages.findIndex((p) => p.id === activePageId);
    const activeIsEven = activeIndex >= 0 && (activeIndex + 1) % 2 === 0;
    const companionIndex =
      spreadMode && !editingMasterId && activeIndex >= 0
        ? activeIsEven
          ? activeIndex + 1
          : activeIndex - 1
        : -1;
    const hasCompanion = companionIndex >= 0 && companionIndex < pages.length;
    const contentWidth = hasCompanion ? page.width * 2 + 2 : page.width;
    const zoom = clampZoom(
      Math.min(
        (viewport.width - padding) / contentWidth,
        (viewport.height - padding) / page.height,
      ),
    );
    const spreadLeft = (viewport.width - contentWidth * zoom) / 2;
    const activePageX = hasCompanion
      ? activeIsEven
        ? spreadLeft
        : spreadLeft + (page.width + 2) * zoom
      : (viewport.width - page.width * zoom) / 2;
    set({
      zoom,
      pan: {
        x: activePageX,
        y: (viewport.height - page.height * zoom) / 2,
      },
    });
  },

  zoomBy: (factor) => {
    const { zoom, pan, viewport } = get();
    const next = clampZoom(zoom * factor);
    const cx = viewport.width / 2;
    const cy = viewport.height / 2;
    set({
      zoom: next,
      pan: {
        x: cx - (cx - pan.x) * (next / zoom),
        y: cy - (cy - pan.y) * (next / zoom),
      },
    });
  },

  setZoomLevel: (zoom) => {
    const { zoom: currentZoom, pan, viewport } = get();
    const next = clampZoom(zoom);
    const cx = viewport.width / 2;
    const cy = viewport.height / 2;
    set({
      zoom: next,
      pan: {
        x: cx - (cx - pan.x) * (next / currentZoom),
        y: cy - (cy - pan.y) * (next / currentZoom),
      },
    });
  },

  undo: () =>
    set((state) => {
      if (!state.past.length) return state;
      const previous = state.past[state.past.length - 1];
      const current = snapshot(state);
      const activePageId = previous.pages.some(
        (page) => page.id === previous.activePageId,
      )
        ? previous.activePageId
        : previous.pages[0]?.id ?? state.activePageId;
      const editingMasterId = previous.masterPages.some(
        (master) => master.id === previous.editingMasterId,
      )
        ? previous.editingMasterId
        : null;
      const next = {
        ...state,
        pages: previous.pages,
        masterPages: previous.masterPages,
        activePageId,
        editingMasterId,
        editingMasterSide: previous.editingMasterSide,
      };
      return {
        ...makePageView(next),
        pages: previous.pages,
        masterPages: previous.masterPages,
        activePageId,
        editingMasterId,
        editingMasterSide: previous.editingMasterSide,
        past: state.past.slice(0, -1),
        future: [current, ...state.future].slice(0, HISTORY_LIMIT),
        selectedId: null,
        editingId: null,
      };
    }),

  redo: () =>
    set((state) => {
      if (!state.future.length) return state;
      const nextSnapshot = state.future[0];
      const current = snapshot(state);
      const activePageId = nextSnapshot.pages.some(
        (page) => page.id === nextSnapshot.activePageId,
      )
        ? nextSnapshot.activePageId
        : nextSnapshot.pages[0]?.id ?? state.activePageId;
      const editingMasterId = nextSnapshot.masterPages.some(
        (master) => master.id === nextSnapshot.editingMasterId,
      )
        ? nextSnapshot.editingMasterId
        : null;
      const next = {
        ...state,
        pages: nextSnapshot.pages,
        masterPages: nextSnapshot.masterPages,
        activePageId,
        editingMasterId,
        editingMasterSide: nextSnapshot.editingMasterSide,
      };
      return {
        ...makePageView(next),
        pages: nextSnapshot.pages,
        masterPages: nextSnapshot.masterPages,
        activePageId,
        editingMasterId,
        editingMasterSide: nextSnapshot.editingMasterSide,
        past: [...state.past, current].slice(-HISTORY_LIMIT),
        future: state.future.slice(1),
        selectedId: null,
        editingId: null,
      };
    }),
    }),
    {
      name: 'inbook-editor-template-v1',
      storage: createJSONStorage(() => safePersistStorage),
      partialize: (state) => ({
        pages: state.pages,
        masterPages: state.masterPages,
        projectSettings: state.projectSettings,
        activePageId: state.activePageId,
        editingMasterSide: state.editingMasterSide,
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<EditorState>;
        const upgraded = {
          ...currentState,
          ...persisted,
          projectSettings: {
            ...DEFAULT_PROJECT_SETTINGS,
            ...(persisted.projectSettings ?? {}),
          },
          pages: upgradeBpsTablePresentation(
            persisted.pages ?? currentState.pages,
          ),
        };
        const pages = normalizeSubchapterBlocks(
          numberTableBlocks(
            normalizeTablePages(repaginateBpsTables(upgraded)),
          ),
        );
        const next = {
          ...currentState,
          ...persisted,
          projectSettings: upgraded.projectSettings,
          pages,
        };
        return { ...next, ...makePageView(next) };
      },
    },
  ),
);

export const createElementId = createId;
