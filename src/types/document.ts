import type { ChartVisualProps, StatisticalTableBlock } from './book';

export const DOCUMENT_FONT_FAMILY =
  'Myriad Pro, Myriad, Segoe UI, Arial, sans-serif';

export type ElementType = 'rect' | 'text' | 'image' | 'table' | 'chart';

export interface BaseElement {
  id: string;
  type: ElementType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity?: number;
  locked?: boolean;
}

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: string;
  fill: string;
  align: 'left' | 'center' | 'right';
  lineHeight: number;
  semanticRole?: 'chapter-title' | 'subchapter-title' | 'heading' | 'subtitle' | 'body';
  fontStyle?: 'normal' | 'bold' | 'italic' | 'bold italic';
  wrap?: 'word' | 'none';
  /** Skala horizontal tipografi (mis. 0.72 untuk font Condensed seperti MyriadPro-Cond) agar lebar teks presisi tanpa mengecilkan tinggi huruf. */
  horizontalScale?: number;
  subchapterNumber?: string;
  subchapterTitleId?: string;
  subchapterTitleEn?: string;
}

export interface ShapeElement extends BaseElement {
  type: 'rect';
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  cornerRadius?: number;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  src: string;
}

export interface TableElement extends BaseElement {
  type: 'table';
  table: StatisticalTableBlock;
  fragment?: {
    index: number;
    count: number;
    rowStart: number;
    rowEnd: number;
    columnStart: number;
    columnEnd: number;
  };
}

export interface ChartElement extends BaseElement {
  type: 'chart';
  chart: ChartVisualProps & {
    sourceId?: string;
    sourceEn?: string;
    boundTableId?: string;
  };
}

export type CanvasElement =
  | TextElement
  | ShapeElement
  | ImageElement
  | TableElement
  | ChartElement;

export interface ProjectSettings {
  titleId: string;
  titleEn: string;
  regionName: string;
  regionNameEn: string;
  year: string;
  volume: string;
  catalogNumber: string;
  issn: string;
  publicationNumber: string;
  publisherId: string;
  publisherEn: string;
  apiBaseUrl: string;
  apiCredentialRef: string;
}

export const DEFAULT_PROJECT_SETTINGS: ProjectSettings = {
  titleId: 'KABUPATEN BARRU DALAM ANGKA 2025',
  titleEn: 'BARRU REGENCY IN FIGURES 2025',
  regionName: 'Kabupaten Barru',
  regionNameEn: 'Barru Regency',
  year: '2025',
  volume: 'Volume 45',
  catalogNumber: '1102001.7311',
  issn: '0215-5613',
  publicationNumber: '73110.25001',
  publisherId: 'BPS Kabupaten Barru',
  publisherEn: 'BPS-Statistics Barru Regency',
  apiBaseUrl: '/api-bolata',
  apiCredentialRef: 'BOLATA_API_TOKEN',
};

export interface DocumentPage {
  id: string;
  /** Lebar halaman dalam pt/px @72 DPI. */
  width: number;
  height: number;
  margins?: PageMarginsPt;
  elements: CanvasElement[];
}

export interface PageMarginsPt {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Ukuran halaman B5 BPS dibulatkan ke pt terdekat. */
export const B5_BPS = {
  width: 499,
  height: 709,
  widthMm: 176,
  heightMm: 250,
} as const;

/** Ukuran A4 dalam pt/px @72 DPI (1 pt = 1 px). */
export const A4 = { width: 595, height: 842 } as const;

export const millimetersToPoints = (millimeters: number) =>
  (millimeters * 72) / 25.4;

export const B5_BPS_MARGINS: PageMarginsPt = {
  top: millimetersToPoints(20),
  right: millimetersToPoints(18),
  bottom: millimetersToPoints(20),
  left: millimetersToPoints(22),
};

export const DEFAULT_PAGE_MARGINS = B5_BPS_MARGINS;

export const FONT_FAMILIES = [
  DOCUMENT_FONT_FAMILY,
  'Inter, system-ui, sans-serif',
  'Georgia, serif',
  'Arial, Helvetica, sans-serif',
  'Times New Roman, serif',
  'Courier New, monospace',
] as const;
