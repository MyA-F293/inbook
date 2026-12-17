import { localizeBpsLabel, translateBpsTitle } from './bpsGlossary';
import {
  computeHorizontalTextScale,
  parsePageRange,
} from './pdfTextLayout';
import { applyBpsTableTemplate } from './tablePresets';
import { inferColumnAlignments } from './tableUtils';

export { computeHorizontalTextScale, parsePageRange };
import type {
  BookPage,
  StatisticalTableBlock,
  TableColumnConfig,
  TableRowItem,
} from '@/types/book';
import {
  B5_BPS,
  B5_BPS_MARGINS,
  DOCUMENT_FONT_FAMILY,
  type CanvasElement,
  type ImageElement,
  type TableElement,
  type TextElement,
} from '@/types/document';

export type PdfImportMode = 'smart-editable' | 'visual-page' | 'editable-text';

export interface PdfDetectedSection {
  id: string;
  label: string;
  shortLabel: string;
  chapterNumber?: string;
  titleId?: string;
  titleEn?: string;
  startPage: number;
  endPage: number;
  kind: 'front-matter' | 'chapter' | 'section';
}

export interface PdfInspectionResult {
  pageCount: number;
  title: string;
  pageWidthMm: number;
  pageHeightMm: number;
  previewDataUrl: string | null;
  sections: PdfDetectedSection[];
}

export interface PublicationImportProgress {
  current: number;
  total: number;
  label: string;
}

export interface PublicationImportResult {
  title: string;
  pages: BookPage[];
  summary: {
    pageCount: number;
    textCount: number;
    tableCount: number;
    imageCount: number;
    skippedBlankCount?: number;
  };
}

export interface PdfImportOptions {
  mode: PdfImportMode;
  pageNumbers: number[];
  applyMaster: boolean;
  skipBlankPages?: boolean;
  sections?: PdfDetectedSection[];
  signal?: AbortSignal;
}

export interface TextDocImportOptions {
  applyMaster: boolean;
}

const createId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const cleanFilenameTitle = (filename: string) =>
  filename
    .replace(/\.(pdf|docx|txt|md)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

let pdfjsReady: Promise<typeof import('pdfjs-dist')> | null = null;

async function getPdfJs() {
  if (!pdfjsReady) {
    pdfjsReady = (async () => {
      const [pdfjs, workerModule] = await Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
      ]);
      pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
      return pdfjs;
    })();
  }
  return pdfjsReady;
}

const toHexByte = (value: number) =>
  Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0');

const normalizeCssColorToHex = (raw: string): string => {
  const trimmed = raw.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.toLowerCase();
  const shortHex = trimmed.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  if (shortHex) {
    return `#${shortHex[1]}${shortHex[1]}${shortHex[2]}${shortHex[2]}${shortHex[3]}${shortHex[3]}`.toLowerCase();
  }
  const rgbMatch = trimmed.match(
    /^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)/i,
  );
  if (rgbMatch) {
    return `#${toHexByte(Number(rgbMatch[1]))}${toHexByte(Number(rgbMatch[2]))}${toHexByte(Number(rgbMatch[3]))}`;
  }
  return '#111827';
};

const rgbArgsToHex = (args: unknown[]): string => {
  if (typeof args[0] === 'string') return normalizeCssColorToHex(args[0]);
  if (
    typeof args[0] === 'number' &&
    typeof args[1] === 'number' &&
    typeof args[2] === 'number'
  ) {
    const scale = args[0] <= 1 && args[1] <= 1 && args[2] <= 1 ? 255 : 1;
    return `#${toHexByte(args[0] * scale)}${toHexByte(args[1] * scale)}${toHexByte(args[2] * scale)}`;
  }
  return '#111827';
};

const grayArgsToHex = (args: unknown[]): string => {
  const g = typeof args[0] === 'number' ? args[0] : 0;
  const byte = g <= 1 ? g * 255 : g;
  const h = toHexByte(byte);
  return `#${h}${h}${h}`;
};

const cmykArgsToHex = (args: unknown[]): string => {
  const c = typeof args[0] === 'number' ? args[0] : 0;
  const m = typeof args[1] === 'number' ? args[1] : 0;
  const y = typeof args[2] === 'number' ? args[2] : 0;
  const k = typeof args[3] === 'number' ? args[3] : 0;
  const r = 255 * (1 - c) * (1 - k);
  const g = 255 * (1 - m) * (1 - k);
  const b = 255 * (1 - y) * (1 - k);
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
};

let measureCtx: CanvasRenderingContext2D | null = null;
const ensureMeasureCtx = (): CanvasRenderingContext2D | null => {
  if (!measureCtx && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    measureCtx = c.getContext('2d');
  }
  return measureCtx;
};

const measureTextWidth = (
  text: string,
  fontSize: number,
  bold: boolean,
  italic: boolean,
): number => {
  const ctx = ensureMeasureCtx();
  if (!ctx) {
    return text.length * fontSize * (bold ? 0.56 : 0.51);
  }
  const stylePrefix = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}`;
  ctx.font = `${stylePrefix}${fontSize}px ${DOCUMENT_FONT_FAMILY}`;
  return ctx.measureText(text).width;
};

/**
 * Menghitung offset vertikal persis dari Y atas elemen `<Text>` Konva 10 ke garis dasar
 * alfabet (`baseline`), mengikuti rumus internal `Konva.Text._sceneFunc`.
 */
const measureKonvaBaselineOffset = (
  fontSize: number,
  bold: boolean,
  italic: boolean,
  lineHeight = 1.0,
): number => {
  const lineHeightPx = fontSize * lineHeight;
  const ctx = ensureMeasureCtx();
  if (!ctx) {
    return fontSize * 0.78;
  }
  const stylePrefix = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}`;
  ctx.font = `${stylePrefix}${fontSize}px ${DOCUMENT_FONT_FAMILY}`;
  const metrics = ctx.measureText('M');
  const ascent =
    metrics.fontBoundingBoxAscent ??
    metrics.actualBoundingBoxAscent ??
    fontSize * 0.78;
  const descent =
    metrics.fontBoundingBoxDescent ??
    metrics.actualBoundingBoxDescent ??
    fontSize * 0.22;
  return (ascent - descent) / 2 + lineHeightPx / 2;
};

type PdfDocumentProxy = Awaited<
  ReturnType<typeof import('pdfjs-dist')['getDocument']>['promise']
>;

type PdfPageProxy = Awaited<ReturnType<PdfDocumentProxy['getPage']>>;

const extractPagePlainText = async (doc: PdfDocumentProxy, pageNum: number) => {
  const page = await doc.getPage(pageNum);
  const content = await page.getTextContent();
  const lines: Array<{ text: string; y: number }> = [];
  const vp = page.getViewport({ scale: 1 });
  for (const item of content.items) {
    if (!('str' in item) || !item.str.trim()) continue;
    const y = vp.height - item.transform[5];
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - y) <= 4) {
      last.text += ` ${item.str.trim()}`;
    } else {
      lines.push({ text: item.str.trim(), y });
    }
  }
  page.cleanup();
  return lines;
};

/**
 * Mendeteksi struktur bab / bagian dari bookmark PDF atau memindai cepat halaman Daftar Isi BPS.
 */
async function detectPdfSections(
  doc: PdfDocumentProxy,
): Promise<PdfDetectedSection[]> {
  const numPages = doc.numPages;
  if (numPages <= 3) return [];

  // 1. Coba baca PDF native outline/bookmark terlebih dahulu
  try {
    const outline = await doc.getOutline();
    if (outline && outline.length > 0) {
      const rawEntries: Array<{ title: string; startPage: number }> = [];
      for (const item of outline.slice(0, 24)) {
        try {
          let dest = item.dest;
          if (typeof dest === 'string') {
            dest = await doc.getDestination(dest);
          }
          if (Array.isArray(dest) && dest[0]) {
            const pageIdx = await doc.getPageIndex(dest[0]);
            const startPage = pageIdx + 1;
            const title = (item.title ?? '').replace(/\s+/g, ' ').trim();
            if (title && startPage >= 1 && startPage <= numPages) {
              rawEntries.push({ title, startPage });
            }
          }
        } catch {
          // Lewati bookmark rusak
        }
      }
      if (rawEntries.length >= 2) {
        rawEntries.sort((a, b) => a.startPage - b.startPage);
        return rawEntries.map((entry, i) => {
          const nextStart = rawEntries[i + 1]?.startPage;
          const endPage = nextStart
            ? Math.max(entry.startPage, nextStart - 1)
            : numPages;
          const babMatch = entry.title.match(/^(?:bab\s+)?(\d+)[.\s]+(.+)/i);
          return {
            id: `sec-outline-${i + 1}`,
            label: entry.title,
            shortLabel: babMatch ? `Bab ${babMatch[1]}` : entry.title.slice(0, 18),
            chapterNumber: babMatch?.[1],
            titleId: babMatch?.[2]?.trim() || entry.title,
            startPage: entry.startPage,
            endPage,
            kind: babMatch ? 'chapter' : 'section',
          };
        });
      }
    }
  } catch {
    // Lanjut ke pemindaian Daftar Isi
  }

  // 2. Pindai cepat 18 halaman pertama untuk menemukan halaman "DAFTAR ISI / CONTENTS"
  let tocPageNum: number | null = null;
  let tocLines: Array<{ text: string; y: number }> = [];
  const scanLimit = Math.min(numPages, 20);
  for (let p = 1; p <= scanLimit; p += 1) {
    try {
      const lines = await extractPagePlainText(doc, p);
      const joined = lines.map((l) => l.text).join(' ');
      if (
        /daftar\s+isi/i.test(joined) &&
        /\.{4,}/.test(joined) &&
        /\b1\.\s+/.test(joined)
      ) {
        tocPageNum = p;
        tocLines = lines;
        break;
      }
    } catch {
      // Lewati halaman bermasalah
    }
  }

  if (!tocPageNum || tocLines.length === 0) return [];

  // Kumpulkan juga halaman lanjutan Daftar Isi jika ada (p+1)
  if (tocPageNum + 1 <= numPages) {
    try {
      const nextLines = await extractPagePlainText(doc, tocPageNum + 1);
      const nextJoined = nextLines.map((l) => l.text).join(' ');
      if (/\.{4,}/.test(nextJoined) && !/daftar\s+tabel/i.test(nextJoined)) {
        tocLines = [...tocLines, ...nextLines];
      }
    } catch {
      // Abaikan
    }
  }

  // Urutkan garis Daftar Isi atas -> bawah dan gabungkan teks
  const sortedTocText = [...tocLines]
    .sort((a, b) => a.y - b.y)
    .map((l) => l.text)
    .join('\n');

  // Parse entri bernomor bab (termasuk judul yang terlipat 2 baris seperti Bab 5, Bab 9, Bab 13)
  interface ParsedTocChapter {
    num: string;
    titleId: string;
    titleEn: string;
    printedPage: number;
  }
  const chapters: ParsedTocChapter[] = [];
  const chapterRegex =
    /(?:^|\n)\s*(\d{1,2})\.\s+((?:[^\n.]+\n?){1,3}?)(?:\.{2,}|\s+)\s*(\d{1,4})(?=\s*(?:\n|$))/gm;
  let match: RegExpExecArray | null = chapterRegex.exec(sortedTocText);
  while (match !== null) {
    const num = match[1];
    const rawTitle = match[2].replace(/\s+/g, ' ').trim();
    const printedPage = Number(match[3]);
    if (
      Number.isInteger(printedPage) &&
      printedPage >= 1 &&
      printedPage <= numPages &&
      !chapters.some((c) => c.num === num)
    ) {
      const slashIdx = rawTitle.indexOf('/');
      const titleId = (slashIdx > 0 ? rawTitle.slice(0, slashIdx) : rawTitle).trim();
      const titleEn = (slashIdx > 0 ? rawTitle.slice(slashIdx + 1) : '').trim();
      chapters.push({ num, titleId, titleEn, printedPage });
    }
    match = chapterRegex.exec(sortedTocText);
  }

  if (chapters.length === 0) return [];

  // Cek apakah ada Statistik Kunci di halaman cetak 1
  const keyStatMatch = sortedTocText.match(
    /statistik\s+kunci[^\n.]*\.{4,}\s*(\d{1,3})\b/i,
  );
  const keyStatPrinted = keyStatMatch ? Number(keyStatMatch[1]) : null;

  // 3. Temukan offset antara nomor halaman cetak (arabic) dengan nomor halaman PDF fisik
  // Cari halaman tempat "STATISTIK KUNCI" atau Bab 1 muncul (mulai setelah tocPageNum)
  let arabicOffset: number | null = null;
  const firstChapter = chapters[0];
  const probeEnd = Math.min(numPages, tocPageNum + 90);
  const firstTitleToken = firstChapter.titleId.split(/\s+/)[0]?.toLowerCase() ?? '';

  for (let p = tocPageNum + 2; p <= probeEnd; p += 1) {
    try {
      const lines = await extractPagePlainText(doc, p);
      if (lines.length === 0) continue;
      const joined = lines.map((l) => l.text).join(' ');
      if (keyStatPrinted && /statistik\s+kunci/i.test(joined) && !/\.{4,}/.test(joined)) {
        arabicOffset = p - keyStatPrinted;
        break;
      }
      if (
        firstTitleToken.length >= 4 &&
        new RegExp(`\\b${firstChapter.num}\\.\\s+${firstTitleToken}`, 'i').test(joined) &&
        !/daftar\s+tabel/i.test(joined)
      ) {
        arabicOffset = p - firstChapter.printedPage;
        break;
      }
    } catch {
      // Lewati
    }
  }

  if (arabicOffset === null || arabicOffset < 0) return [];

  const sections: PdfDetectedSection[] = [];
  const firstArabicStart = Math.max(
    1,
    Math.min(
      numPages,
      (keyStatPrinted ?? firstChapter.printedPage) + arabicOffset,
    ),
  );

  if (firstArabicStart > 1) {
    sections.push({
      id: 'sec-front-matter',
      label: 'Bagian Depan (Kover, Pengantar, Daftar Isi & Tabel)',
      shortLabel: 'Bagian Depan',
      titleId: 'Bagian Depan',
      startPage: 1,
      endPage: firstArabicStart - 1,
      kind: 'front-matter',
    });
  }

  if (keyStatPrinted !== null) {
    const start = Math.max(1, Math.min(numPages, keyStatPrinted + arabicOffset));
    const bab1Start = Math.max(
      start,
      Math.min(numPages, firstChapter.printedPage + arabicOffset),
    );
    if (bab1Start > start) {
      sections.push({
        id: 'sec-key-stats',
        label: 'Statistik Kunci',
        shortLabel: 'Statistik Kunci',
        titleId: 'Statistik Kunci',
        titleEn: 'Key Statistics',
        startPage: start,
        endPage: bab1Start - 1,
        kind: 'section',
      });
    }
  }

  chapters.forEach((chap, idx) => {
    const startPage = Math.max(
      1,
      Math.min(numPages, chap.printedPage + arabicOffset!),
    );
    const nextChap = chapters[idx + 1];
    const endPage = nextChap
      ? Math.max(
          startPage,
          Math.min(numPages, nextChap.printedPage + arabicOffset! - 1),
        )
      : numPages;
    sections.push({
      id: `chapter-${chap.num}`,
      label: `Bab ${chap.num} · ${chap.titleId}`,
      shortLabel: `Bab ${chap.num}`,
      chapterNumber: chap.num,
      titleId: chap.titleId,
      titleEn: chap.titleEn,
      startPage,
      endPage,
      kind: 'chapter',
    });
  });

  return sections;
}

/**
 * Membaca metadata, jumlah halaman, pratinjau halaman pertama, dan struktur bab file PDF secara cepat.
 */
export async function inspectPdfFile(file: File): Promise<PdfInspectionResult> {
  const pdfjs = await getPdfJs();
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    fontExtraProperties: true,
  });
  const doc = await loadingTask.promise;

  try {
    const firstPage = await doc.getPage(1);
    const viewport = firstPage.getViewport({ scale: 1 });
    const pageWidthMm = Math.round((viewport.width * 25.4) / 72);
    const pageHeightMm = Math.round((viewport.height * 25.4) / 72);

    let title = cleanFilenameTitle(file.name);
    try {
      const meta = await doc.getMetadata();
      const info = meta.info as Record<string, unknown> | undefined;
      if (info && typeof info.Title === 'string' && info.Title.trim().length > 2) {
        title = info.Title.trim();
      }
    } catch {
      // Gunakan nama file bila metadata tidak tersedia
    }

    let previewDataUrl: string | null = null;
    try {
      const thumbScale = Math.min(0.45, 220 / Math.max(viewport.width, 1));
      const thumbViewport = firstPage.getViewport({ scale: thumbScale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(thumbViewport.width));
      canvas.height = Math.max(1, Math.round(thumbViewport.height));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await firstPage.render({
          canvasContext: ctx,
          canvas,
          viewport: thumbViewport,
        }).promise;
        previewDataUrl = canvas.toDataURL('image/jpeg', 0.84);
      }
      canvas.width = 0;
      canvas.height = 0;
    } catch {
      previewDataUrl = null;
    }

    firstPage.cleanup();

    const sections = await detectPdfSections(doc).catch(() => []);

    return {
      pageCount: doc.numPages,
      title,
      pageWidthMm,
      pageHeightMm,
      previewDataUrl,
      sections,
    };
  } finally {
    await loadingTask.destroy();
  }
}

interface CapturedGlyphColor {
  x: number;
  y: number;
  color: string;
}

interface OperatorTextMeta {
  text: string;
  color: string;
  renderMode: number;
}

interface PageOperatorAnalysis {
  textMetas: OperatorTextMeta[];
  hasVisualGraphics: boolean;
}

/**
 * Membaca operator PDF secara langsung untuk memperoleh warna teks eksak,
 * mode render (mendeteksi teks tak terlihat), serta mendeteksi halaman kosong 0-byte.
 */
async function analyzePageOperators(
  pdfPage: PdfPageProxy,
  OPS: (typeof import('pdfjs-dist'))['OPS'],
): Promise<PageOperatorAnalysis> {
  const ops = await pdfPage.getOperatorList();
  const stack: Array<{ fillColor: string; renderMode: number }> = [
    { fillColor: '#111827', renderMode: 0 },
  ];
  const textMetas: OperatorTextMeta[] = [];
  let hasVisualGraphics = false;
  let pathCount = 0;

  for (let i = 0; i < ops.fnArray.length; i += 1) {
    const fn = ops.fnArray[i];
    const args = ops.argsArray[i];
    const top = stack[stack.length - 1];

    if (fn === OPS.save) {
      stack.push({ ...top });
    } else if (fn === OPS.restore) {
      if (stack.length > 1) stack.pop();
    } else if (fn === OPS.setFillRGBColor) {
      top.fillColor = rgbArgsToHex(args);
    } else if (fn === OPS.setFillGray) {
      top.fillColor = grayArgsToHex(args);
    } else if (fn === OPS.setFillCMYKColor) {
      top.fillColor = cmykArgsToHex(args);
    } else if (fn === OPS.setTextRenderingMode) {
      top.renderMode = typeof args[0] === 'number' ? args[0] : 0;
    } else if (
      fn === OPS.paintImageXObject ||
      fn === OPS.paintInlineImageXObject ||
      fn === OPS.paintImageMaskXObject ||
      fn === OPS.shadingFill
    ) {
      hasVisualGraphics = true;
    } else if (
      fn === OPS.fill ||
      fn === OPS.eoFill ||
      fn === OPS.stroke ||
      fn === OPS.fillStroke
    ) {
      pathCount += 1;
      if (pathCount >= 2 || top.fillColor !== '#ffffff') {
        hasVisualGraphics = true;
      }
    } else if (fn === OPS.showText || fn === OPS.showSpacedText) {
      const glyphs = Array.isArray(args[0]) ? args[0] : [];
      let text = '';
      for (const g of glyphs) {
        if (typeof g === 'object' && g !== null && 'unicode' in g) {
          text += String((g as { unicode?: string }).unicode ?? '');
        }
      }
      if (text.trim()) {
        textMetas.push({
          text: text.replace(/\s+/g, ' ').trim(),
          color: top.fillColor,
          renderMode: top.renderMode,
        });
      }
    }
  }

  return { textMetas, hasVisualGraphics };
}

interface RawPdfSpan {
  str: string;
  x: number;
  y: number;
  baselineY: number;
  width: number;
  fontSize: number;
  fontKey: string;
  italic: boolean;
  bold: boolean;
  condensed: boolean;
  isDotLeader: boolean;
  rotation: number;
  color: string;
}

interface MergedLineRun {
  text: string;
  x: number;
  baselineY: number;
  right: number;
  fontSize: number;
  fontKey: string;
  italic: boolean;
  bold: boolean;
  condensed: boolean;
  isDotLeader: boolean;
  rotation: number;
  color: string;
  maxRightBound: number;
}

/**
 * Merender halaman PDF menjadi gambar latar B5 HD dan (opsional) menyaring keluar
 * 100% operator teks PDF (`stripText: true`) lewat `operationsFilter` bawaan PDF.js v5 —
 * termasuk teks di dalam Form XObject & Transparency Group — sehingga foto kover,
 * pita oranye, header tabel, garis, logo, dan grafik tetap utuh tanpa teks ganda.
 */
async function renderPdfLayerAndCaptureColors(
  pdfPage: PdfPageProxy,
  options: {
    OPS: (typeof import('pdfjs-dist'))['OPS'];
    dpiMultiplier: number;
    jpegQuality: number;
    stripText: boolean;
    name: string;
    locked: boolean;
    produceImage: boolean;
  },
): Promise<{
  imageElement: ImageElement | null;
  capturedColors: CapturedGlyphColor[];
}> {
  const viewport = pdfPage.getViewport({ scale: 1 });
  const fitScale = Math.min(
    B5_BPS.width / Math.max(viewport.width, 1),
    B5_BPS.height / Math.max(viewport.height, 1),
  );
  const drawWidth = Math.round(viewport.width * fitScale);
  const drawHeight = Math.round(viewport.height * fitScale);
  const offsetX = (B5_BPS.width - viewport.width * fitScale) / 2;
  const offsetY = (B5_BPS.height - viewport.height * fitScale) / 2;

  const renderViewport = pdfPage.getViewport({
    scale: fitScale * options.dpiMultiplier,
  });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(renderViewport.width));
  canvas.height = Math.max(1, Math.round(renderViewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Gagal membuat konteks kanvas untuk merender halaman PDF.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const textOps = new Set<number>([
    options.OPS.showText,
    options.OPS.showSpacedText,
    options.OPS.nextLineShowText,
    options.OPS.nextLineSetSpacingShowText,
  ]);

  try {
    const renderParams = {
      canvasContext: ctx,
      canvas,
      viewport: renderViewport,
      ...(options.stripText
        ? {
            operationsFilter: (
              i: number,
              opList: { fnArray: number[] },
            ) => !textOps.has(opList.fnArray[i]),
          }
        : {}),
    } as Parameters<PdfPageProxy['render']>[0];

    await pdfPage.render(renderParams).promise;

    if (!options.produceImage) {
      return { imageElement: null, capturedColors: [] };
    }

    const dataUrl = canvas.toDataURL('image/jpeg', options.jpegQuality);

    return {
      capturedColors: [],
      imageElement: {
        id: createId('pdf-bg'),
        type: 'image',
        name: options.name,
        x: Math.round(offsetX),
        y: Math.round(offsetY),
        width: drawWidth,
        height: drawHeight,
        rotation: 0,
        opacity: 1,
        locked: options.locked,
        src: dataUrl,
      },
    };
  } finally {
    // Bebaskan memori bitmap offscreen segera agar impor puluhan/ratusan halaman ringan
    canvas.width = 0;
    canvas.height = 0;
  }
}

const findNearestCapturedColor = (
  x: number,
  baselineY: number,
  fontSize: number,
  capturedColors: CapturedGlyphColor[],
): string | null => {
  if (capturedColors.length === 0) return null;
  const maxDistSq = Math.pow(Math.max(fontSize * 1.8, 16), 2);
  let bestColor: string | null = null;
  let bestDistSq = maxDistSq;
  for (let i = 0; i < capturedColors.length; i += 1) {
    const sample = capturedColors[i];
    const dx = sample.x - x;
    const dy = sample.y - baselineY;
    const distSq = dx * dx + dy * dy;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestColor = sample.color;
      if (distSq < 4) break;
    }
  }
  return bestColor;
};

const toKonvaFontStyle = (
  bold: boolean,
  italic: boolean,
): TextElement['fontStyle'] => {
  if (bold && italic) return 'bold italic';
  if (bold) return 'bold';
  if (italic) return 'italic';
  return 'normal';
};

const resolveFontTraits = (
  pdfPage: PdfPageProxy,
  fontName: string | undefined,
  fallbackFamily: string | undefined,
): { bold: boolean; italic: boolean; condensed: boolean } => {
  let realFontName = '';
  let flagBold = false;
  let flagItalic = false;

  if (fontName) {
    try {
      if (pdfPage.commonObjs.has(fontName)) {
        const fontObj = pdfPage.commonObjs.get(fontName) as {
          name?: string;
          bold?: boolean;
          black?: boolean;
          italic?: boolean;
        } | null;
        if (fontObj) {
          realFontName = fontObj.name ?? '';
          flagBold = Boolean(fontObj.bold || fontObj.black);
          flagItalic = Boolean(fontObj.italic);
        }
      }
    } catch {
      // Abaikan jika font belum termuat di commonObjs
    }
  }

  const fontMeta = `${realFontName} ${fontName ?? ''} ${fallbackFamily ?? ''}`;
  const bold =
    flagBold ||
    /bold|black|heavy|semibold|demi|extrabold|[-_]bd\b/i.test(fontMeta);
  const italic =
    flagItalic ||
    /italic|oblique|slant|[-_]it\b|boldit|condit|semiboldit|regularit|lightit/i.test(
      fontMeta,
    );
  const condensed = /cond|narrow|[-_]cn\b/i.test(fontMeta);

  return { bold, italic, condensed };
};

const isInvisibleInDesignHelperText = (
  text: string,
  y: number,
  color: string,
): boolean => {
  if (color !== '#ffffff') return false;
  // Teks putih tersembunyi di margin sangat atas halaman (dipakai InDesign untuk TOC)
  if (y < 24) return true;
  // Garis dot-leader putih tersembunyi di area margin atas
  if (y < 60 && /\.{4,}/.test(text)) return true;
  return false;
};

const classifyPdfTextSemanticRole = (
  text: string,
  y: number,
  fontSize: number,
  pageNumber: number,
): TextElement['semanticRole'] => {
  const firstLine = collapseSpacedLetters(text.split('\n')[0] ?? '');
  if (!firstLine || firstLine.length < 3) return 'body';
  // Abaikan kover depan & running header/footer di tepi atas/bawah halaman
  if (pageNumber === 1) return 'body';
  if (y < 42 || y > B5_BPS.height - 46) return 'body';

  if (/^(BAB|CHAPTER)\s+[IVXLCDM0-9]+/i.test(firstLine)) {
    return 'chapter-title';
  }
  for (const section of KNOWN_BPS_SECTIONS) {
    if (section.pattern.test(firstLine) && firstLine.length <= 45) {
      return 'heading';
    }
  }
  if (
    /^(?:Tabel|Table|Lanjutan\s+Tabel)\s+\d+\.\d+/i.test(firstLine) ||
    /^\d+\.\d+\s+[A-Z][A-Z\s,&/-]{3,}$/.test(firstLine)
  ) {
    return 'heading';
  }
  if (fontSize >= 15 && firstLine.length >= 5 && firstLine.length <= 65) {
    return 'heading';
  }
  return 'body';
};

const isPureDotLeader = (value: string) =>
  /^[\s.·…]+$/.test(value) && (value.match(/[.·…]/g)?.length ?? 0) >= 3;

async function extractEditableTextElements(
  pdfPage: PdfPageProxy,
  capturedColors: CapturedGlyphColor[],
  operatorMetas: OperatorTextMeta[],
  pageNumber: number,
): Promise<TextElement[]> {
  const viewport = pdfPage.getViewport({ scale: 1 });
  const uniformScale = Math.min(
    B5_BPS.width / Math.max(viewport.width, 1),
    B5_BPS.height / Math.max(viewport.height, 1),
  );
  const offsetX = (B5_BPS.width - viewport.width * uniformScale) / 2;
  const offsetY = (B5_BPS.height - viewport.height * uniformScale) / 2;

  const content = await pdfPage.getTextContent();
  const styles = content.styles ?? {};
  const spans: RawPdfSpan[] = [];
  let opCursor = 0;

  const matchOperatorMeta = (rawStr: string): OperatorTextMeta | null => {
    const needle = rawStr.replace(/\s+/g, ' ').trim();
    if (!needle || operatorMetas.length === 0) return null;
    const lookahead = Math.min(operatorMetas.length, opCursor + 12);
    for (let i = opCursor; i < lookahead; i += 1) {
      const candidate = operatorMetas[i];
      if (
        candidate.text === needle ||
        candidate.text.includes(needle) ||
        needle.includes(candidate.text)
      ) {
        opCursor = i + 1;
        return candidate;
      }
    }
    return null;
  };

  for (const item of content.items) {
    if (!('str' in item)) continue;
    const rawStr = item.str;
    if (!rawStr || !rawStr.trim()) continue;

    const tx = item.transform;
    // Gunakan tinggi vertikal font (tx[2], tx[3]) agar skala baseline konsisten meski font dikompres horizontal
    const verticalSize = Math.hypot(tx[2], tx[3]);
    const horizSize = Math.hypot(tx[0], tx[1]);
    const rawFontSize = verticalSize || horizSize || 10;
    const fontSize = Math.max(4.5, Math.min(64, rawFontSize * uniformScale));
    const angleRad = Math.atan2(tx[1], tx[0]);
    const rotation = Math.round((-angleRad * 180) / Math.PI);
    const x = offsetX + tx[4] * uniformScale;
    const baselineY = offsetY + (viewport.height - tx[5]) * uniformScale;
    const y = baselineY - fontSize * 0.82;
    const width = Math.max(
      fontSize * 0.3,
      (item.width > 0 ? item.width : rawStr.length * rawFontSize * 0.48) *
        uniformScale,
    );

    const traits = resolveFontTraits(
      pdfPage,
      item.fontName,
      styles[item.fontName]?.fontFamily,
    );

    const opMeta = matchOperatorMeta(rawStr);
    // Lewati teks tak terlihat (PDF textRenderingMode === 3)
    if (opMeta && opMeta.renderMode === 3) continue;

    const spatialColor = findNearestCapturedColor(
      x,
      baselineY,
      fontSize,
      capturedColors,
    );
    const color = opMeta?.color ?? spatialColor ?? '#111827';

    // Lewati teks helper InDesign putih-di-atas-putih di margin atas
    if (isInvisibleInDesignHelperText(rawStr, y, color)) continue;

    const dotLeader = isPureDotLeader(rawStr);
    const fontKey = `${item.fontName ?? 'default'}|${traits.bold ? 'b' : 'n'}|${traits.italic ? 'i' : 'n'}`;

    spans.push({
      str: rawStr,
      x,
      y,
      baselineY,
      width,
      fontSize,
      fontKey,
      italic: traits.italic,
      bold: traits.bold,
      condensed: traits.condensed,
      isDotLeader: dotLeader,
      rotation: Math.abs(rotation) <= 2 ? 0 : rotation,
      color,
    });
  }

  if (spans.length === 0) return [];

  // Pisahkan teks berotasi (label sumbu vertikal grafik, dll.)
  const horizontalSpans = spans.filter((s) => s.rotation === 0);
  const rotatedSpans = spans.filter((s) => s.rotation !== 0);

  // 1. Urutkan span horizontal atas→bawah, kiri→kanan (toleransi ketat agar superskrip tidak terserap)
  horizontalSpans.sort((a, b) => {
    const tol = Math.max(Math.min(a.fontSize, b.fontSize) * 0.32, 1.6);
    if (Math.abs(a.baselineY - b.baselineY) <= tol) {
      return a.x - b.x;
    }
    return a.baselineY - b.baselineY;
  });

  // 2. Gabungkan HANYA span inline pada baseline yang sama dengan font, warna, & gaya identik,
  //    dan JANGAN gabungkan melompati superskrip (mis. "Jumlah Desa" + "1" + "/Kelurahan").
  const hasInterveningSpan = (
    leftStartX: number,
    leftRightX: number,
    rightStartX: number,
    baselineY: number,
    fontSize: number,
    skipSpan: RawPdfSpan,
  ) =>
    horizontalSpans.some(
      (other) =>
        other !== skipSpan &&
        other.x > leftStartX + 1 &&
        other.x >= leftRightX - 2 &&
        other.x <= rightStartX + 1 &&
        Math.abs(other.baselineY - baselineY) <= fontSize * 0.7,
    );

  const runs: MergedLineRun[] = [];
  for (const span of horizontalSpans) {
    const last = runs[runs.length - 1];
    const sameBaseline =
      last &&
      Math.abs(last.baselineY - span.baselineY) <=
        Math.max(Math.min(last.fontSize, span.fontSize) * 0.32, 1.6);

    if (
      sameBaseline &&
      !last.isDotLeader &&
      !span.isDotLeader &&
      last.fontKey === span.fontKey &&
      last.color === span.color &&
      last.bold === span.bold &&
      last.italic === span.italic &&
      Math.abs(last.fontSize - span.fontSize) <= 0.75
    ) {
      const gap = span.x - last.right;
      const maxInlineGap = Math.max(last.fontSize * 0.85, 5.5);
      if (
        gap >= -last.fontSize * 0.35 &&
        gap <= maxInlineGap &&
        !hasInterveningSpan(
          last.x,
          last.right,
          span.x,
          last.baselineY,
          last.fontSize,
          span,
        )
      ) {
        const needsSpace =
          gap > last.fontSize * 0.14 &&
          !last.text.endsWith(' ') &&
          !span.str.startsWith(' ');
        last.text += (needsSpace ? ' ' : '') + span.str;
        last.right = Math.max(last.right, span.x + span.width);
        continue;
      }
    }

    runs.push({
      text: span.str.replace(/\s+/g, ' ').trim(),
      x: span.x,
      baselineY: span.baselineY,
      right: span.x + span.width,
      fontSize: span.fontSize,
      fontKey: span.fontKey,
      italic: span.italic,
      bold: span.bold,
      condensed: span.condensed,
      isDotLeader: span.isDotLeader,
      rotation: 0,
      color: span.color,
      maxRightBound: B5_BPS.width - 4,
    });
  }

  // 3. Kalibrasi rasio lebar font per-fontKey terhadap font sistem browser saat ini.
  //    Abaikan run yang mengandung deretan titik-titik agar titik Daftar Isi tidak mendistorsi skala teks.
  const fontWidthTotals = new Map<string, { pdfW: number; browserW: number }>();
  for (const run of runs) {
    if (run.isDotLeader || /\.{4,}/.test(run.text) || run.text.length < 4) continue;
    const pdfW = Math.max(1, run.right - run.x);
    const browserW = measureTextWidth(
      run.text,
      run.fontSize,
      run.bold,
      run.italic,
    );
    if (browserW <= 0) continue;
    const entry = fontWidthTotals.get(run.fontKey) ?? { pdfW: 0, browserW: 0 };
    entry.pdfW += pdfW;
    entry.browserW += browserW;
    fontWidthTotals.set(run.fontKey, entry);
  }

  const fontScaleMap = new Map<string, number>();
  for (const [key, totals] of fontWidthTotals.entries()) {
    const ratio = totals.pdfW / Math.max(totals.browserW, 1);
    fontScaleMap.set(key, Math.max(0.6, Math.min(1.12, ratio)));
  }

  // 4. Hitung batas kanan aman untuk tiap run berdasarkan tetangga kanan SEBENARNYA
  //    (toleransi tepi kanan sedikit longgar agar transisi bilingual rapat seperti "Tebing/" → "Satellite" selalu tertangkap!)
  for (let i = 0; i < runs.length; i += 1) {
    const current = runs[i];
    let nearestRightX = B5_BPS.width - 4;
    const rightEdgeTol = Math.max(4, current.fontSize * 0.55);
    for (let j = 0; j < runs.length; j += 1) {
      if (i === j) continue;
      const other = runs[j];
      const sameRow =
        Math.abs(current.baselineY - other.baselineY) <=
        Math.max(current.fontSize, other.fontSize) * 0.55;
      if (
        sameRow &&
        other.x >= current.right - rightEdgeTol &&
        other.x > current.x + 2 &&
        other.x < nearestRightX
      ) {
        nearestRightX = other.x - 0.6;
      }
    }
    current.maxRightBound = nearestRightX;
  }

  // Tambahkan span berotasi sebagai run mandiri
  for (const span of rotatedSpans) {
    runs.push({
      text: span.str.replace(/\s+/g, ' ').trim(),
      x: span.x,
      baselineY: span.baselineY,
      right: span.x + span.width,
      fontSize: span.fontSize,
      fontKey: span.fontKey,
      italic: span.italic,
      bold: span.bold,
      condensed: span.condensed,
      isDotLeader: span.isDotLeader,
      rotation: span.rotation,
      color: span.color,
      maxRightBound: B5_BPS.width - 4,
    });
  }

  // 5. Konversi tiap baris menjadi TextElement Konva dengan tinggi huruf asli PDF (`fontSize`),
  //    skala horizontal presisi (`horizontalScale`), wrap='none', & baseline eksak Konva 10.
  const elements: TextElement[] = [];
  for (let index = 0; index < runs.length; index += 1) {
    const run = runs[index];
    let text = run.text.trim();
    if (!text) continue;

    const clampedX = Math.max(
      2,
      Math.min(B5_BPS.width - 8, Math.round(run.x * 10) / 10),
    );
    const pdfSpanWidth = Math.max(4, run.right - run.x);
    const defaultFallbackScale = run.condensed ? 0.78 : 0.94;
    const calibratedScale = fontScaleMap.get(run.fontKey) ?? defaultFallbackScale;
    const roundedFontSize = Math.round(Math.max(4.5, run.fontSize) * 10) / 10;

    const hasRightNeighbor =
      run.rotation === 0 && run.maxRightBound < B5_BPS.width - 4;
    const neighborRoom = hasRightNeighbor
      ? Math.max(6, run.maxRightBound - clampedX)
      : B5_BPS.width - clampedX - 2;
    const pageRoom = Math.max(8, B5_BPS.width - clampedX - 2);
    const hardLimit = Math.min(pageRoom, neighborRoom);

    let horizontalScale = 1;
    let effectiveWidth: number;
    const trailingDotMatch =
      !run.isDotLeader ? text.match(/^(.*?)(\s*\.{4,}\s*)$/) : null;

    if (run.isDotLeader) {
      horizontalScale = Math.round(calibratedScale * 1000) / 1000;
      const dotW =
        Math.max(
          1.5,
          measureTextWidth('.', roundedFontSize, run.bold, run.italic),
        ) * horizontalScale;
      const targetDotSpace = Math.min(pdfSpanWidth, Math.max(4, hardLimit - 1.5));
      const dotCount = Math.max(2, Math.floor(targetDotSpace / dotW));
      text = '.'.repeat(dotCount);
      effectiveWidth = dotCount * dotW;
    } else if (trailingDotMatch) {
      // Teks + titik-titik dalam 1 span (mis. "KESEHATAN ......" atau "in Barru Regency, 2021–2025......")
      horizontalScale = Math.round(calibratedScale * 1000) / 1000;
      const prefix = trailingDotMatch[1].trimEnd();
      const prefixW =
        measureTextWidth(prefix, roundedFontSize, run.bold, run.italic) *
        horizontalScale;
      const dotW =
        Math.max(
          1.5,
          measureTextWidth('.', roundedFontSize, run.bold, run.italic),
        ) * horizontalScale;
      const maxTotalRight = hasRightNeighbor
        ? Math.min(pdfSpanWidth, hardLimit - 1.5)
        : Math.min(pageRoom, pdfSpanWidth);
      const remainingForDots = Math.max(0, maxTotalRight - prefixW - 2);
      const dotCount = Math.floor(remainingForDots / dotW);
      text = dotCount >= 2 ? `${prefix} ${'.'.repeat(dotCount)}` : prefix;
      effectiveWidth =
        measureTextWidth(text, roundedFontSize, run.bold, run.italic) *
        horizontalScale;
    } else {
      const browserW = measureTextWidth(
        text,
        roundedFontSize,
        run.bold,
        run.italic,
      );
      horizontalScale =
        run.rotation === 0
          ? computeHorizontalTextScale({
              textLength: text.length,
              pdfSpanWidth,
              browserWidth: browserW,
              calibratedFontScale: calibratedScale,
              hasRightNeighbor,
              hardLimit,
            })
          : Math.round(calibratedScale * 1000) / 1000;
      effectiveWidth = browserW * horizontalScale;
    }

    const baselineOffset = measureKonvaBaselineOffset(
      roundedFontSize,
      run.bold,
      run.italic,
      1.0,
    );
    const clampedY = Math.max(
      1,
      Math.min(
        B5_BPS.height - 6,
        Math.round((run.baselineY - baselineOffset) * 10) / 10,
      ),
    );
    const width = Math.max(
      8,
      Math.min(pageRoom, Math.ceil(Math.max(effectiveWidth + 3, pdfSpanWidth))),
    );
    const height = Math.max(
      Math.ceil(roundedFontSize * 1.15),
      Math.min(B5_BPS.height - clampedY, Math.ceil(roundedFontSize * 1.2)),
    );
    const previewName = text.replace(/\s+/g, ' ').slice(0, 30);

    elements.push({
      id: createId(`pdf-txt-${index + 1}`),
      type: 'text',
      name: previewName || `Teks ${index + 1}`,
      x: clampedX,
      y: clampedY,
      width,
      height,
      rotation: run.rotation,
      text,
      fontSize: roundedFontSize,
      fontFamily: DOCUMENT_FONT_FAMILY,
      fill: run.color,
      align: 'left',
      lineHeight: 1.0,
      fontStyle: toKonvaFontStyle(run.bold, run.italic),
      wrap: 'none',
      ...(Math.abs(horizontalScale - 1) >= 0.01 ? { horizontalScale } : {}),
      semanticRole: classifyPdfTextSemanticRole(
        text,
        clampedY,
        roundedFontSize,
        pageNumber,
      ),
    });
  }

  return elements;
}

const collapseSpacedLetters = (value: string) => {
  // Ubah teks berjarak seperti "P R E F A C E" menjadi "PREFACE"
  if (/^(?:[A-Za-z]\s+){3,}[A-Za-z]$/.test(value.trim())) {
    return value.replace(/\s+/g, '');
  }
  return value.replace(/\s+/g, ' ').trim();
};

const KNOWN_BPS_SECTIONS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /^kata\s+pengantar\b/i, label: 'Kata Pengantar' },
  { pattern: /^preface\b/i, label: 'Preface' },
  { pattern: /^daftar\s+isi\b/i, label: 'Daftar Isi' },
  { pattern: /^daftar\s+tabel\b/i, label: 'Daftar Tabel' },
  { pattern: /^daftar\s+gambar\b/i, label: 'Daftar Gambar' },
  { pattern: /^tim\s+penyusun\b/i, label: 'Tim Penyusun' },
  { pattern: /^kontributor\s+data\b/i, label: 'Kontributor Data' },
  { pattern: /^penjelasan\s+umum\b/i, label: 'Penjelasan Umum' },
  { pattern: /^daftar\s+singkatan\b/i, label: 'Daftar Singkatan' },
  { pattern: /^statistik\s+kunci\b/i, label: 'Statistik Kunci' },
  { pattern: /^penjelasan\s+teknis\b/i, label: 'Penjelasan Teknis' },
  { pattern: /^ulasan\b/i, label: 'Ulasan' },
];

const SKIP_GENERIC_LABELS = new Set([
  'tabel',
  'table',
  'halaman',
  'page',
  'lanjutan',
  'continued',
  'gambar',
  'figures',
  'figure',
  'sumber',
  'source',
  'catatan',
  'note',
]);

interface PageSnippet {
  text: string;
  x: number;
  y: number;
  fontSize: number;
}

/**
 * Mendeteksi nomor halaman cetak asli dari sudut bawah halaman PDF (mis. "vii", "xi", "1", "11").
 */
function detectPrintedFolio(snippets: PageSnippet[]): string {
  const bottomCandidates = snippets.filter(
    (s) => s.y >= B5_BPS.height * 0.88 && s.text.trim().length <= 8,
  );
  for (const cand of bottomCandidates) {
    const clean = cand.text.trim();
    if (/^\d{1,4}$/.test(clean) || /^[ivxlcdm]{1,7}$/i.test(clean)) {
      return clean;
    }
  }
  return '';
}

/**
 * Mendeteksi metadata Subbab (mis. "1.1 KEADAAN GEOGRAFI / GEOGRAPHY CONDITION") untuk Outline buku.
 */
function detectSubchapterFromSnippets(snippets: PageSnippet[]): {
  subchapterId: string;
  subchapterNumber: string;
  subchapterTitleId: string;
  subchapterTitleEn: string;
} | null {
  const mainArea = snippets.filter(
    (s) => s.y > 42 && s.y < B5_BPS.height * 0.45,
  );
  const numItem = mainArea.find((s) => /^\d{1,2}\.\d{1,2}$/.test(s.text.trim()));
  if (!numItem) return null;

  const num = numItem.text.trim();
  const sameRow = mainArea.find(
    (s) =>
      s !== numItem &&
      Math.abs(s.y - numItem.y) <= 8 &&
      s.x > numItem.x + 8 &&
      s.text.trim().length >= 3,
  );
  if (!sameRow) return null;

  const titleId = collapseSpacedLetters(sameRow.text.split('\n')[0] ?? '');
  const enRow = mainArea.find(
    (s) =>
      s !== sameRow &&
      s !== numItem &&
      s.y > sameRow.y + 4 &&
      s.y <= sameRow.y + 24 &&
      Math.abs(s.x - sameRow.x) <= 14 &&
      s.text.trim().length >= 3,
  );
  const titleEn = enRow
    ? collapseSpacedLetters(enRow.text.split('\n')[0] ?? '')
    : '';

  return {
    subchapterId: `sub-${num}`,
    subchapterNumber: num,
    subchapterTitleId: titleId,
    subchapterTitleEn: titleEn,
  };
}

function inferSmartPdfPageLabel(
  textSnippets: PageSnippet[],
  pageNumber: number,
  bookTitle: string,
  matchedSection?: PdfDetectedSection,
): string {
  const cleaned = textSnippets
    .map((item) => ({
      ...item,
      text: collapseSpacedLetters(item.text.split('\n')[0] ?? ''),
    }))
    .filter((item) => item.text.length > 0);

  if (cleaned.length === 0) {
    return pageNumber % 2 === 0
      ? 'Halaman Kosong (Genap)'
      : 'Halaman Kosong (Ganjil)';
  }

  const fullText = cleaned.map((c) => c.text).join(' ');

  // 1. Kover Depan & Halaman Kolofon / Hak Cipta
  if (pageNumber === 1) {
    return 'Kover Depan';
  }
  if (
    /nomor\s+publikasi|penyusun\s+naskah|diterbitkan\s+oleh|ukuran\s+buku/i.test(
      fullText,
    )
  ) {
    return 'Info Publikasi / Kolofon';
  }
  if (
    pageNumber <= 4 &&
    /dalam\s+angka|in\s+figures/i.test(fullText) &&
    !/daftar\s+isi|kata\s+pengantar/i.test(fullText)
  ) {
    return 'Halaman Judul';
  }

  // Halaman pembatas bab sesuai hasil deteksi Daftar Isi
  if (
    matchedSection &&
    matchedSection.kind === 'chapter' &&
    matchedSection.startPage === pageNumber
  ) {
    return `Pembatas · ${matchedSection.label}`;
  }

  // 2. Cek judul bagian BPS yang dikenal (di area konten utama)
  const contentItems = cleaned.filter(
    (item) => item.y > B5_BPS.height * 0.055 && item.y < B5_BPS.height * 0.92,
  );
  const candidates = contentItems.length > 0 ? contentItems : cleaned;

  for (const item of candidates) {
    for (const section of KNOWN_BPS_SECTIONS) {
      if (section.pattern.test(item.text)) {
        return section.label;
      }
    }
  }

  // 3. Halaman Lanjutan Daftar Tabel / Daftar Gambar (punya header Tabel/Halaman + dot leaders)
  const hasDotLeaders = /\.{4,}/.test(fullText);
  if (hasDotLeaders && /\btabel\b/i.test(fullText) && /\bhalaman\b/i.test(fullText)) {
    return 'Daftar Tabel (Lanjutan)';
  }
  if (hasDotLeaders && /\bgambar\b/i.test(fullText) && /\bhalaman\b/i.test(fullText)) {
    return 'Daftar Gambar (Lanjutan)';
  }

  // 4. Lanjutan Tabel atau Tabel Statistik (mis. "Lanjutan Tabel 1.1.1" / "Tabel 1.1.1 Luas...")
  const continuedMatch = fullText.match(
    /(?:lanjutan\s+tabel|continued\s+table)[^\d]*(\d+(?:\.\d+)+)/i,
  );
  if (continuedMatch) {
    return `Lanjutan Tabel ${continuedMatch[1]}`;
  }

  const tableNumItem = candidates.find((item) =>
    /^\d+\.\d+\.\d+$/.test(item.text),
  );
  if (tableNumItem) {
    const titleNeighbor = candidates.find(
      (item) =>
        item !== tableNumItem &&
        Math.abs(item.y - tableNumItem.y) <= 22 &&
        item.text.length > 5 &&
        !SKIP_GENERIC_LABELS.has(item.text.toLowerCase()),
    );
    const label = titleNeighbor
      ? `Tabel ${tableNumItem.text} ${titleNeighbor.text}`
      : `Tabel ${tableNumItem.text}`;
    return label.length > 38 ? `${label.slice(0, 38).trim()}…` : label;
  }

  // 5. Pembatas Bab atau Gambar
  const babMatch = fullText.match(/\b(BAB|CHAPTER)\s+([IVXLCDM0-9]+)\b/i);
  if (babMatch) {
    return `Bab ${babMatch[2]}`;
  }
  const figMatch = fullText.match(/\b(?:gambar|figures?)\s+(\d+\.\d+)\b/i);
  if (figMatch) {
    return `Gambar ${figMatch[1]}`;
  }

  // 6. Fallback cerdas: ambil teks paling menonjol di konten utama, lewati kata generik & judul buku berulang
  const normalizedBookTitle = bookTitle.toLowerCase();
  const meaningful = candidates.filter((item) => {
    const lower = item.text.toLowerCase();
    if (item.text.length < 3) return false;
    if (SKIP_GENERIC_LABELS.has(lower)) return false;
    if (/^\d+$/.test(item.text) || /^[ivxlcdm]+$/i.test(item.text)) return false;
    if (normalizedBookTitle.length > 8 && normalizedBookTitle.includes(lower)) {
      return false;
    }
    return true;
  });

  const prominent = [...meaningful].sort((a, b) => b.fontSize - a.fontSize)[0];
  const fallback = prominent?.text || candidates[0]?.text || `Halaman ${pageNumber}`;
  return fallback.length > 38 ? `${fallback.slice(0, 38).trim()}…` : fallback;
}

/**
 * Mengimpor halaman PDF pilihan menjadi halaman BookPage B5 yang dapat diedit di inbook.
 */
export async function importPdfPublication(
  file: File,
  options: PdfImportOptions,
  onProgress?: (progress: PublicationImportProgress) => void,
): Promise<PublicationImportResult> {
  const pdfjs = await getPdfJs();
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    fontExtraProperties: true,
  });
  const doc = await loadingTask.promise;

  let title = cleanFilenameTitle(file.name);
  try {
    const meta = await doc.getMetadata();
    const info = meta.info as Record<string, unknown> | undefined;
    if (info && typeof info.Title === 'string' && info.Title.trim().length > 2) {
      title = info.Title.trim();
    }
  } catch {
    // Abaikan jika metadata tidak tersedia
  }

  const pageNumbers = options.pageNumbers.filter(
    (num) => num >= 1 && num <= doc.numPages,
  );
  if (pageNumbers.length === 0) {
    await loadingTask.destroy();
    throw new Error('Tidak ada nomor halaman PDF yang valid untuk diimpor.');
  }

  const sections =
    options.sections && options.sections.length > 0
      ? options.sections
      : await detectPdfSections(doc).catch(() => []);

  // DPI adaptif agar impor 100-432 halaman tetap tajam namun tidak membebani memori browser
  const dpiMultiplier =
    pageNumbers.length > 80 ? 1.3 : pageNumbers.length > 25 ? 1.6 : 2.0;
  const jpegQuality =
    pageNumbers.length > 80 ? 0.8 : pageNumbers.length > 25 ? 0.85 : 0.91;

  const pages: BookPage[] = [];
  let textCount = 0;
  let imageCount = 0;
  let skippedBlankCount = 0;

  let activeSubchapter: {
    subchapterId: string;
    subchapterNumber: string;
    subchapterTitleId: string;
    subchapterTitleEn: string;
  } | null = null;
  let lastChapterId: string | undefined;

  try {
    for (let idx = 0; idx < pageNumbers.length; idx += 1) {
      if (options.signal?.aborted) {
        throw new Error('Impor dibatalkan oleh pengguna.');
      }

      const pageNumber = pageNumbers[idx];
      onProgress?.({
        current: idx + 1,
        total: pageNumbers.length,
        label: `Memproses halaman PDF ${pageNumber} (${idx + 1}/${pageNumbers.length})...`,
      });

      const pdfPage = await doc.getPage(pageNumber);
      const opAnalysis = await analyzePageOperators(pdfPage, pdfjs.OPS);
      const isEffectivelyBlank =
        opAnalysis.textMetas.length === 0 && !opAnalysis.hasVisualGraphics;

      const matchedSection = sections.find(
        (sec) => pageNumber >= sec.startPage && pageNumber <= sec.endPage,
      );

      if (matchedSection?.id !== lastChapterId) {
        activeSubchapter = null;
        lastChapterId = matchedSection?.id;
      }

      if (isEffectivelyBlank) {
        pdfPage.cleanup();
        if (options.skipBlankPages) {
          skippedBlankCount += 1;
          continue;
        }
        pages.push({
          id: createId(`imp-pdf-${pageNumber}`),
          pageIndex: pages.length,
          masterId: options.applyMaster ? 'master-body' : 'master-none',
          numberingStyle: options.applyMaster ? 'arabic' : 'none',
          displayPageNumber: '',
          chapterId: matchedSection?.id,
          chapterTitleId: matchedSection?.titleId,
          chapterTitleEn: matchedSection?.titleEn,
          label:
            pageNumber % 2 === 0
              ? 'Halaman Kosong (Genap)'
              : 'Halaman Kosong (Ganjil)',
          templateKind: 'blank',
          localElements: [],
        });
        continue;
      }

      const localElements: CanvasElement[] = [];
      let labelSnippets: PageSnippet[] = [];

      if (options.mode === 'visual-page') {
        const { imageElement } = await renderPdfLayerAndCaptureColors(pdfPage, {
          OPS: pdfjs.OPS,
          dpiMultiplier,
          jpegQuality,
          stripText: false,
          name: `Halaman PDF ${pageNumber}`,
          locked: true,
          produceImage: true,
        });
        if (imageElement) {
          localElements.push(imageElement);
          imageCount += 1;
        }
        // Ambil teks cepat untuk menamai halaman & mendeteksi folio/subbab
        try {
          const vp = pdfPage.getViewport({ scale: 1 });
          const scale = Math.min(
            B5_BPS.width / Math.max(vp.width, 1),
            B5_BPS.height / Math.max(vp.height, 1),
          );
          const content = await pdfPage.getTextContent();
          for (const item of content.items) {
            if (!('str' in item) || !item.str.trim()) continue;
            const fs = Math.hypot(item.transform[0], item.transform[1]) * scale;
            const x = item.transform[4] * scale;
            const y = (vp.height - item.transform[5]) * scale;
            labelSnippets.push({ text: item.str, x, y, fontSize: fs });
          }
        } catch {
          labelSnippets = [];
        }
      } else if (options.mode === 'smart-editable') {
        const { imageElement, capturedColors } =
          await renderPdfLayerAndCaptureColors(pdfPage, {
            OPS: pdfjs.OPS,
            dpiMultiplier,
            jpegQuality,
            stripText: true,
            name: `Latar Desain Hal. ${pageNumber}`,
            locked: true,
            produceImage: true,
          });
        const texts = await extractEditableTextElements(
          pdfPage,
          capturedColors,
          opAnalysis.textMetas,
          pageNumber,
        );
        if (imageElement) {
          localElements.push(imageElement);
          imageCount += 1;
        }
        localElements.push(...texts);
        textCount += texts.length;
        labelSnippets = texts.map((t) => ({
          text: t.text,
          x: t.x,
          y: t.y,
          fontSize: t.fontSize,
        }));
      } else {
        // Hanya teks bersih: langsung pakai warna dari operator list (tanpa merender kanvas → 5x lebih cepat!)
        const texts = await extractEditableTextElements(
          pdfPage,
          [],
          opAnalysis.textMetas,
          pageNumber,
        );
        localElements.push(...texts);
        textCount += texts.length;
        labelSnippets = texts.map((t) => ({
          text: t.text,
          x: t.x,
          y: t.y,
          fontSize: t.fontSize,
        }));
      }

      const detectedSub = detectSubchapterFromSnippets(labelSnippets);
      if (detectedSub) {
        activeSubchapter = detectedSub;
      }

      const printedFolio = detectPrintedFolio(labelSnippets);
      const pageLabel = inferSmartPdfPageLabel(
        labelSnippets,
        pageNumber,
        title,
        matchedSection,
      );

      pages.push({
        id: createId(`imp-pdf-${pageNumber}`),
        pageIndex: pages.length,
        masterId: options.applyMaster ? 'master-body' : 'master-none',
        numberingStyle: options.applyMaster ? 'arabic' : 'none',
        displayPageNumber: printedFolio || String(pageNumber),
        chapterId: matchedSection?.id,
        chapterTitleId: matchedSection?.titleId,
        chapterTitleEn: matchedSection?.titleEn,
        subchapterId: activeSubchapter?.subchapterId,
        subchapterNumber: activeSubchapter?.subchapterNumber,
        subchapterTitleId: activeSubchapter?.subchapterTitleId,
        subchapterTitleEn: activeSubchapter?.subchapterTitleEn,
        label: pageLabel,
        templateKind: 'blank',
        localElements,
      });

      pdfPage.cleanup();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  } finally {
    await loadingTask.destroy();
  }

  return {
    title,
    pages,
    summary: {
      pageCount: pages.length,
      textCount,
      tableCount: 0,
      imageCount,
      skippedBlankCount,
    },
  };
}

/* ==================== Word (.docx) & Teks/Markdown (.txt / .md) Importer ==================== */

interface FlowTextItem {
  kind: 'text';
  text: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  semanticRole: TextElement['semanticRole'];
  subchapterNumber?: string;
  subchapterTitleId?: string;
  spaceAfter: number;
}

interface FlowTableItem {
  kind: 'table';
  table: StatisticalTableBlock;
}

type FlowItem = FlowTextItem | FlowTableItem;

const CONTENT_X = Math.round(B5_BPS_MARGINS.left);
const CONTENT_Y = Math.round(B5_BPS_MARGINS.top);
const CONTENT_W = Math.round(
  B5_BPS.width - B5_BPS_MARGINS.left - B5_BPS_MARGINS.right,
);
const CONTENT_MAX_Y = Math.round(B5_BPS.height - B5_BPS_MARGINS.bottom);

const detectDocSemanticRole = (
  text: string,
  fontSize: number,
  bold: boolean,
): Pick<
  TextElement,
  'semanticRole' | 'subchapterNumber' | 'subchapterTitleId'
> => {
  const firstLine = text.split('\n')[0]?.trim() ?? '';
  const subMatch = firstLine.match(/^(\d+\.\d+)\s+(.{3,})$/);
  if (subMatch && (fontSize >= 9.5 || bold)) {
    return {
      semanticRole: 'subchapter-title',
      subchapterNumber: subMatch[1],
      subchapterTitleId: subMatch[2].trim(),
    };
  }
  if (/^(BAB|CHAPTER)\s+[IVXLCDM0-9]+/i.test(firstLine) || fontSize >= 15) {
    return { semanticRole: 'chapter-title' };
  }
  if ((fontSize >= 11.5 && bold) || fontSize >= 13) {
    return { semanticRole: 'heading' };
  }
  return { semanticRole: 'body' };
};

function estimateTextBlockHeight(
  text: string,
  widthPt: number,
  fontSizePt: number,
  lineHeight: number,
): number {
  const avgCharWidth = fontSizePt * 0.52;
  const charsPerLine = Math.max(12, Math.floor(widthPt / avgCharWidth));
  const paragraphs = text.split('\n');
  let totalLines = 0;
  for (const para of paragraphs) {
    totalLines += Math.max(1, Math.ceil(para.length / charsPerLine));
  }
  return Math.ceil(totalLines * fontSizePt * lineHeight + 6);
}

function paginateFlowItems(
  items: FlowItem[],
  baseTitle: string,
  applyMaster: boolean,
): PublicationImportResult {
  const pages: BookPage[] = [];
  let currentElements: CanvasElement[] = [];
  let cursorY = CONTENT_Y;
  let currentLabel = baseTitle;
  let textCount = 0;
  let tableCount = 0;

  const flushPage = (templateKind: BookPage['templateKind'] = 'blank') => {
    if (currentElements.length === 0) return;
    const subEl = currentElements.find(
      (el): el is TextElement =>
        el.type === 'text' && el.semanticRole === 'subchapter-title',
    );
    pages.push({
      id: createId(`imp-doc-${pages.length + 1}`),
      pageIndex: pages.length,
      masterId: applyMaster ? 'master-body' : 'master-none',
      numberingStyle: applyMaster ? 'arabic' : 'none',
      displayPageNumber: String(pages.length + 1),
      label:
        currentLabel.length > 34
          ? `${currentLabel.slice(0, 34).trim()}…`
          : currentLabel,
      templateKind,
      subchapterNumber: subEl?.subchapterNumber,
      subchapterTitleId: subEl?.subchapterTitleId,
      localElements: currentElements,
    });
    currentElements = [];
    cursorY = CONTENT_Y;
    currentLabel = `${baseTitle} (${pages.length + 1})`;
  };

  for (const item of items) {
    if (item.kind === 'table') {
      flushPage('blank');
      const tableEl: TableElement = {
        id: createId('doc-table'),
        type: 'table',
        name: item.table.titleId || 'Tabel Impor',
        x: CONTENT_X,
        y: CONTENT_Y,
        width: CONTENT_W,
        height: Math.min(540, CONTENT_MAX_Y - CONTENT_Y),
        rotation: 0,
        table: item.table,
      };
      currentElements = [tableEl];
      currentLabel = item.table.titleId || `Tabel ${tableCount + 1}`;
      tableCount += 1;
      flushPage('table');
      continue;
    }

    const lineHeight = item.fontSize >= 12 ? 1.28 : 1.45;
    const height = estimateTextBlockHeight(
      item.text,
      CONTENT_W,
      item.fontSize,
      lineHeight,
    );

    if (currentElements.length > 0 && cursorY + height > CONTENT_MAX_Y) {
      flushPage('blank');
    }

    if (
      currentElements.length === 0 &&
      (item.semanticRole === 'chapter-title' ||
        item.semanticRole === 'subchapter-title' ||
        item.semanticRole === 'heading')
    ) {
      currentLabel = item.text.split('\n')[0]?.trim() || currentLabel;
    }

    const el: TextElement = {
      id: createId(`doc-txt-${textCount + 1}`),
      type: 'text',
      name: item.text.replace(/\s+/g, ' ').slice(0, 28) || 'Teks',
      x: CONTENT_X,
      y: cursorY,
      width: CONTENT_W,
      height: Math.min(CONTENT_MAX_Y - CONTENT_Y, height),
      rotation: 0,
      text: item.text,
      fontSize: item.fontSize,
      fontFamily: DOCUMENT_FONT_FAMILY,
      fill: '#111827',
      align: 'left',
      lineHeight,
      semanticRole: item.semanticRole,
      fontStyle: toKonvaFontStyle(item.bold, item.italic),
      subchapterNumber: item.subchapterNumber,
      subchapterTitleId: item.subchapterTitleId,
    };

    currentElements.push(el);
    textCount += 1;
    cursorY += height + item.spaceAfter;
  }

  flushPage('blank');

  if (pages.length === 0) {
    throw new Error('Dokumen tidak memiliki konten teks atau tabel yang dapat diimpor.');
  }

  return {
    title: baseTitle,
    pages,
    summary: {
      pageCount: pages.length,
      textCount,
      tableCount,
      imageCount: 0,
    },
  };
}

function parseHtmlTableToBpsBlock(
  tableNode: HTMLTableElement,
  fallbackTitle: string,
  filename: string,
): StatisticalTableBlock | null {
  const rowNodes = Array.from(tableNode.querySelectorAll('tr'));
  const matrix = rowNodes
    .map((tr) =>
      Array.from(tr.querySelectorAll('th, td')).map((cell) =>
        (cell.textContent ?? '').replace(/\s+/g, ' ').trim(),
      ),
    )
    .filter((row) => row.some((cell) => cell.length > 0));

  if (matrix.length < 2) return null;

  const headerRow = matrix[0];
  const dataRows = matrix.slice(1);
  const colCount = Math.max(headerRow.length, ...dataRows.map((r) => r.length));
  if (colCount === 0) return null;

  const columns: TableColumnConfig[] = Array.from({ length: colCount }, (_, index) => {
    const rawLabel = headerRow[index] || `Kolom ${index + 1}`;
    const localized = localizeBpsLabel(rawLabel);
    const labelId = localized.id || rawLabel;
    const labelEn = localized.en || labelId;
    return {
      id: createId(`wcol-${index + 1}`),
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

  const rows: TableRowItem[] = dataRows.map((rawRow, rowIdx) => {
    const cells: Record<string, string | number | null> = {};
    columns.forEach((col, colIdx) => {
      const raw = rawRow[colIdx] ?? '';
      if (!raw) {
        cells[col.id] = null;
      } else {
        const numeric = raw.replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
        if (/^-?\d+(\.\d+)?$/.test(numeric) && !raw.includes('/')) {
          const parsed = Number(numeric);
          cells[col.id] = Number.isFinite(parsed) ? parsed : raw;
        } else {
          cells[col.id] = raw;
        }
      }
    });
    const first = String(cells[columns[0]?.id] ?? '').toLowerCase();
    return {
      id: createId(`wrow-${rowIdx + 1}`),
      isTotalRow:
        first.includes('jumlah') ||
        first.includes('total') ||
        first.includes('kabupaten'),
      cells,
    };
  });

  const titleId = fallbackTitle || 'Tabel Word Impor';
  const titleEn = translateBpsTitle(titleId);

  return applyBpsTableTemplate({
    id: createId('wtable'),
    datasetId: 0,
    tableNumber: '',
    titleId,
    titleEn,
    columns: inferColumnAlignments(columns, rows),
    rows,
    notesId: '',
    notesEn: '',
    sourceId: `Impor Word: ${filename}`,
    sourceEn: `Word import: ${filename}`,
    layoutConfig: {
      fontSizePt: 8.5,
      maxRowsPerPage: 15,
      maxColsPerPage: 4,
      formatIndonesianNumber: true,
    },
  });
}

/**
 * Mengimpor file Word (.docx) ke halaman B5 editable (judul, paragraf, serta tabel BPS native).
 */
export async function importDocxPublication(
  file: File,
  options: TextDocImportOptions,
): Promise<PublicationImportResult> {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer });
  const parser = new DOMParser();
  const doc = parser.parseFromString(result.value, 'text/html');

  const items: FlowItem[] = [];
  let lastHeadingText = '';

  for (const child of Array.from(doc.body.children)) {
    const tag = child.tagName.toLowerCase();

    if (tag === 'table') {
      const block = parseHtmlTableToBpsBlock(
        child as HTMLTableElement,
        lastHeadingText || `Tabel dari ${cleanFilenameTitle(file.name)}`,
        file.name,
      );
      if (block) {
        items.push({ kind: 'table', table: block });
      }
      continue;
    }

    if (tag === 'ul' || tag === 'ol') {
      const listLines = Array.from(child.querySelectorAll('li'))
        .map((li, i) => {
          const text = (li.textContent ?? '').replace(/\s+/g, ' ').trim();
          if (!text) return '';
          return tag === 'ol' ? `${i + 1}. ${text}` : `• ${text}`;
        })
        .filter(Boolean);
      if (listLines.length > 0) {
        items.push({
          kind: 'text',
          text: listLines.join('\n'),
          fontSize: 9.5,
          bold: false,
          italic: false,
          semanticRole: 'body',
          spaceAfter: 8,
        });
      }
      continue;
    }

    const text = (child.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!text) continue;

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      lastHeadingText = text;
      const fontSize = tag === 'h1' ? 16 : tag === 'h2' ? 13 : 11;
      const semantic = detectDocSemanticRole(text, fontSize, true);
      items.push({
        kind: 'text',
        text,
        fontSize,
        bold: true,
        italic: false,
        semanticRole: semantic.semanticRole,
        subchapterNumber: semantic.subchapterNumber,
        subchapterTitleId: semantic.subchapterTitleId,
        spaceAfter: 8,
      });
      continue;
    }

    const isItalicOnly =
      child.children.length === 1 &&
      (child.children[0].tagName === 'EM' || child.children[0].tagName === 'I');
    const semantic = detectDocSemanticRole(text, 9.5, false);
    if (semantic.semanticRole === 'subchapter-title') {
      lastHeadingText = text;
    }
    items.push({
      kind: 'text',
      text,
      fontSize: semantic.semanticRole === 'subchapter-title' ? 11.5 : 9.5,
      bold: semantic.semanticRole === 'subchapter-title',
      italic: isItalicOnly,
      semanticRole: semantic.semanticRole,
      subchapterNumber: semantic.subchapterNumber,
      subchapterTitleId: semantic.subchapterTitleId,
      spaceAfter: 7,
    });
  }

  return paginateFlowItems(
    items,
    cleanFilenameTitle(file.name) || 'Dokumen Word',
    options.applyMaster,
  );
}

/**
 * Mengimpor file teks (.txt) atau Markdown (.md) menjadi halaman B5 yang dapat diedit.
 */
export async function importTextPublication(
  file: File,
  options: TextDocImportOptions,
): Promise<PublicationImportResult> {
  const rawText = await file.text();
  const blocks = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  const items: FlowItem[] = blocks.map((block) => {
    const h1 = block.match(/^#\s+(.+)/);
    if (h1) {
      return {
        kind: 'text',
        text: h1[1].trim(),
        fontSize: 16,
        bold: true,
        italic: false,
        semanticRole: 'chapter-title',
        spaceAfter: 10,
      };
    }
    const h2 = block.match(/^##\s+(.+)/);
    if (h2) {
      const cleaned = h2[1].trim();
      const semantic = detectDocSemanticRole(cleaned, 12.5, true);
      return {
        kind: 'text',
        text: cleaned,
        fontSize: 12.5,
        bold: true,
        italic: false,
        semanticRole: semantic.semanticRole,
        subchapterNumber: semantic.subchapterNumber,
        subchapterTitleId: semantic.subchapterTitleId,
        spaceAfter: 8,
      };
    }
    const h3 = block.match(/^###\s+(.+)/);
    if (h3) {
      return {
        kind: 'text',
        text: h3[1].trim(),
        fontSize: 11,
        bold: true,
        italic: false,
        semanticRole: 'heading',
        spaceAfter: 6,
      };
    }

    const semantic = detectDocSemanticRole(block, 9.5, false);
    return {
      kind: 'text',
      text: block,
      fontSize: semantic.semanticRole === 'subchapter-title' ? 11.5 : 9.5,
      bold: semantic.semanticRole === 'subchapter-title',
      italic: false,
      semanticRole: semantic.semanticRole,
      subchapterNumber: semantic.subchapterNumber,
      subchapterTitleId: semantic.subchapterTitleId,
      spaceAfter: 7,
    };
  });

  return paginateFlowItems(
    items,
    cleanFilenameTitle(file.name) || 'Naskah Impor',
    options.applyMaster,
  );
}
