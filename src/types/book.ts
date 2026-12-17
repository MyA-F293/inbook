import type { CanvasElement } from './document';

export const BOOK_TEMPLATE_SCHEMA_VERSION = 1 as const;

export const BPS_PAGE_PRESET = {
  widthMm: 176,
  heightMm: 250,
  widthPt: 499,
  heightPt: 709,
  marginTopMm: 20,
  marginBottomMm: 20,
  marginInnerMm: 22,
  marginOuterMm: 18,
} as const;

export type NumberingStyle = 'roman' | 'arabic';
export type NumberFormatLocale = 'id-ID' | 'en-US';
export type ChartType = 'bar' | 'donut' | 'horizontal-bar' | 'pyramid';
export type JsonPrimitive = string | number | boolean | null;
export type JsonValue =
  | JsonPrimitive
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface ApiDataSourceConfig {
  baseUrl: string;
  authHeader?: {
    name: string;
    credentialRef: string;
  };
  globalParams: Record<string, string>;
}

export interface BookMetadataTemplate {
  templateName: string;
  titleId: string;
  titleEn: string;
  volume: string;
  catalogNumber: string;
  issn: string;
  publicationNumber: string;
  publisherId: string;
  publisherEn: string;
  pageSize: {
    widthMm: number;
    heightMm: number;
    marginTopMm: number;
    marginBottomMm: number;
    marginInnerMm: number;
    marginOuterMm: number;
  };
}

export interface BilingualText {
  id: string;
  en: string;
}

export interface ApiTableHeaderCell {
  labelId: string;
  labelEn: string;
  colSpan?: number;
  rowSpan?: number;
  columnNumber?: string;
}

export type ApiTableCellValue = string | number | null;

export interface ApiTablePayload {
  tableNumber: string;
  titleId: string;
  titleEn: string;
  headers: ApiTableHeaderCell[][];
  rows: ApiTableCellValue[][];
  notesId?: string;
  notesEn?: string;
  sourceId: string;
  sourceEn: string;
}

export interface ApiBinding {
  endpoint: string;
  method: 'GET' | 'POST';
  queryParams?: Record<string, string>;
  responseDataPath?: string;
}

export interface TableTemplateStyling {
  fontSizePt: number;
  repeatFirstColumn: boolean;
  repeatHeaderOnPageBreak: boolean;
  numberFormat: NumberFormatLocale;
}

export interface TableTemplateSlot {
  id: string;
  tableNumber: string;
  subchapterNumber?: string;
  subchapterTitleId?: string;
  subchapterTitleEn?: string;
  renderSubchapter?: boolean;
  apiBinding: ApiBinding;
  styling: TableTemplateStyling;
  cachedPayload?: ApiTablePayload;
  lastFetchedAt?: string;
  transformRules?: TableTransformRules;
}

export interface TableColumnConfig {
  id: string;
  sourceKey: string;
  labelId: string;
  labelEn: string;
  groupTitleId?: string;
  groupTitleEn?: string;
  columnNumber?: string;
  widthPt: number;
  align: 'left' | 'center' | 'right';
  visible: boolean;
  isStickyKey?: boolean;
}

export interface TableRowItem {
  id: string;
  isTotalRow?: boolean;
  cells: Record<string, string | number | null>;
}

export interface TablePresentationConfig {
  headerFill: string;
  headerTextColor: string;
  rowLineColor: string;
  alternateRowFill: string;
  totalFill: string;
  titleTextColor: string;
  mutedTextColor: string;
  tableNumberWidthPt: number;
  titleGapPt: number;
  fontFamily: string;
  /** Versi preset; dipakai untuk memutakhirkan tampilan tabel lama. */
  presetVersion?: number;
  /** Warna band nomor kolom (baris tipis di bawah header). */
  columnNumberFill?: string;
  columnNumberTextColor?: string;
  /** Warna garis pemisah di bawah band nomor kolom. */
  columnNumberRuleColor?: string;
  /** Lebar kolom label "Tabel / Table" pada caption. */
  captionLabelWidthPt?: number;
  /** Indentasi judul subbab terhadap tepi kiri tabel. */
  subchapterIndentPt?: number;
}

export interface StatisticalTableBlock {
  id: string;
  datasetId: number;
  datasetType?: 'bda' | 'kda' | 'reguler';
  tableNumber: string;
  subchapterId?: string;
  subchapterNumber?: string;
  subchapterTitleId?: string;
  subchapterTitleEn?: string;
  renderSubchapter?: boolean;
  titleId: string;
  titleEn: string;
  columns: TableColumnConfig[];
  rows: TableRowItem[];
  notesId: string;
  notesEn: string;
  sourceId: string;
  sourceEn: string;
  layoutConfig: {
    fontSizePt: number;
    maxRowsPerPage: number;
    maxColsPerPage: number;
    formatIndonesianNumber: boolean;
  };
  templateId?: 'bps-standard';
  presentation?: TablePresentationConfig;
  isPlaceholder?: boolean;
  transformRules?: TableTransformRules;
}

export interface TableTransformRules {
  columnOrder: string[];
  rowOrder: string[];
  hiddenColumnIds: string[];
  columnLabels: Record<string, { id: string; en: string }>;
  columnGroups: Record<string, { id?: string; en?: string }>;
  columnWidths: Record<string, number>;
  columnAlignments: Record<string, 'left' | 'center' | 'right'>;
  stickyColumnIds: string[];
  totalRowIds: string[];
  cellOverrides: Record<string, string>;
  layout: StatisticalTableBlock['layoutConfig'];
  presentation?: TablePresentationConfig;
  metadata: {
    tableNumber: string;
    subchapterNumber?: string;
    subchapterTitleId?: string;
    subchapterTitleEn?: string;
    renderSubchapter?: boolean;
    titleId: string;
    titleEn: string;
    notesId: string;
    notesEn: string;
    sourceId: string;
    sourceEn: string;
  };
}

export interface ApiValueBinding {
  endpoint: string;
  valuePath: string;
  method?: 'GET' | 'POST';
  queryParams?: Record<string, string>;
}

export interface VisualNodeBase {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

export interface RectVisualProps {
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  cornerRadius?: number;
}

export interface CircleVisualProps {
  fill: string;
  stroke?: string;
  strokeWidth?: number;
}

export interface TextVisualProps {
  text: string;
  fontSize: number;
  fontFamily: string;
  fill: string;
  align: 'left' | 'center' | 'right';
  lineHeight: number;
}

export interface ImageVisualProps {
  src: string;
  fit: 'cover' | 'contain';
}

export interface ChartSeries {
  id: string;
  labelId: string;
  labelEn: string;
  values: Array<number | null>;
  color?: string;
}

export interface ChartVisualProps {
  chartType: ChartType;
  titleId: string;
  titleEn: string;
  categories: BilingualText[];
  series: ChartSeries[];
}

export type KonvaVisualNode =
  | (VisualNodeBase & { type: 'rect'; props: RectVisualProps })
  | (VisualNodeBase & { type: 'circle'; props: CircleVisualProps })
  | (VisualNodeBase & {
      type: 'text';
      props: TextVisualProps;
      dataBinding?: ApiValueBinding;
    })
  | (VisualNodeBase & { type: 'image'; props: ImageVisualProps })
  | (VisualNodeBase & {
      type: 'chart';
      props: ChartVisualProps;
      dataBinding?: ApiValueBinding;
    });

export interface VisualPageTemplate {
  id: string;
  backgroundColor: string;
  widthMm: number;
  heightMm: number;
  coordinateUnit: 'pt-at-72dpi';
  elements: KonvaVisualNode[];
}

export type FrontMatterSectionType =
  | 'cover'
  | 'inner-title'
  | 'publication-info'
  | 'compilers'
  | 'preface'
  | 'toc'
  | 'list-of-tables'
  | 'list-of-figures'
  | 'explanatory-notes'
  | 'abbreviations';

export interface FrontMatterSection {
  id: string;
  type: FrontMatterSectionType;
  titleId: string;
  titleEn: string;
  showInToc: boolean;
  startOnOddPage: boolean;
  visualCanvas?: VisualPageTemplate;
  contentId?: string;
  contentEn?: string;
}

export interface StatisticalFigure {
  id: string;
  figureNumber: string;
  titleId: string;
  titleEn: string;
  sourceId: string;
  sourceEn: string;
  visualCanvas: VisualPageTemplate;
  dataBinding?: ApiValueBinding;
}

export interface BookChapterTemplate {
  id: string;
  chapterNumberRoman: string;
  chapterNumberArabic: number;
  titleId: string;
  titleEn: string;
  dividerCanvas: VisualPageTemplate;
  technicalNotes: BilingualText;
  description: BilingualText;
  tables: TableTemplateSlot[];
  figures: StatisticalFigure[];
}

export interface PageNumberingRule {
  style: NumberingStyle;
  startAt: number;
  show: boolean;
}

export interface PageNumberingConfig {
  frontMatter: PageNumberingRule;
  bodyMatter: PageNumberingRule;
}

export interface MasterPageTemplate {
  showHeader: boolean;
  headerSource: 'book-title' | 'chapter-title' | 'none';
  headerAlignment: 'left' | 'right';
  showEnglishSubtitle: boolean;
  showFooter: boolean;
  showPageNumber: boolean;
}

export interface BookMasterPages {
  odd: MasterPageTemplate;
  even: MasterPageTemplate;
  divider: MasterPageTemplate;
}

export interface MasterPage {
  id: string;
  prefix: string;
  name: string;
  isFacingPages: boolean;
  leftPageElements: CanvasElement[];
  rightPageElements: CanvasElement[];
}

export interface BookPage {
  id: string;
  pageIndex: number;
  masterId: string;
  numberingStyle: 'none' | NumberingStyle;
  displayPageNumber: string;
  chapterId?: string;
  chapterTitleId?: string;
  chapterTitleEn?: string;
  subchapterId?: string;
  subchapterNumber?: string;
  subchapterTitleId?: string;
  subchapterTitleEn?: string;
  label: string;
  templateKind?: 'blank' | 'table' | 'subchapter-table';
  localElements: CanvasElement[];
  tableSlotId?: string;
}

export interface StatisticalBookTemplate {
  schemaVersion: typeof BOOK_TEMPLATE_SCHEMA_VERSION;
  id: string;
  createdAt: string;
  updatedAt: string;
  apiConfig: ApiDataSourceConfig;
  metadata: BookMetadataTemplate;
  pageNumbering: PageNumberingConfig;
  masterPageDefaults: BookMasterPages;
  masterPages: MasterPage[];
  pages: BookPage[];
  frontMatter: FrontMatterSection[];
  chapters: BookChapterTemplate[];
  tableTemplates?: Array<{
    id: 'bps-standard';
    name: string;
    description: string;
    presentation: TablePresentationConfig;
    layoutConfig: StatisticalTableBlock['layoutConfig'];
  }>;
}

export interface PaginationAnchor {
  targetId: string;
  physicalPageIndex: number;
  printedPageNumber: string;
}

export interface PaginationPage {
  physicalPageIndex: number;
  matter: 'front-matter' | 'body-matter';
  chapterId: string | null;
  contentIds: string[];
  printedPageNumber: string | null;
  masterPage: 'odd' | 'even' | 'divider';
}

export interface BookPaginationResult {
  pages: PaginationPage[];
  anchors: PaginationAnchor[];
}
