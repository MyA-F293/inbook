import type {
  DocumentPage,
  ImageElement,
  ShapeElement,
  TextElement,
} from '../types/document';

import { DEFAULT_PAGE_MARGINS } from '../types/document';
import { DOCUMENT_FONT_FAMILY } from '../types/document';
import { createElementId } from '../store/useEditorStore';

const placeAtCenter = (
  page: DocumentPage,
  width: number,
  height: number,
  offset = 0,
) => ({
  x: Math.round(page.width / 2 - width / 2 + offset),
  y: Math.round(page.height / 2 - height / 2 + offset),
});

export function createTextElement(page: DocumentPage): TextElement {
  const margins = page.margins ?? DEFAULT_PAGE_MARGINS;
  const width = Math.min(
    320,
    page.width - margins.left - margins.right,
  );
  const height = 44;
  return {
    id: createElementId('text'),
    type: 'text',
    name: 'Teks',
    ...placeAtCenter(page, width, height),
    width,
    height,
    rotation: 0,
    text: 'Tulis teks di sini',
    fontSize: 24,
    fontFamily: DOCUMENT_FONT_FAMILY,
    fill: '#111827',
    align: 'left',
    lineHeight: 1.3,
  };
}

export function createRectElement(page: DocumentPage): ShapeElement {
  const width = 200;
  const height = 140;
  return {
    id: createElementId('rect'),
    type: 'rect',
    name: 'Kotak',
    ...placeAtCenter(page, width, height),
    width,
    height,
    rotation: 0,
    fill: '#c7d2fe',
    stroke: '#4f46e5',
    strokeWidth: 2,
    cornerRadius: 8,
  };
}

export function createImageElement(
  page: DocumentPage,
  src: string,
  naturalWidth: number,
  naturalHeight: number,
): ImageElement {
  const margins = page.margins ?? DEFAULT_PAGE_MARGINS;
  const maxWidth = (page.width - margins.left - margins.right) * 0.8;
  const scale = Math.min(1, maxWidth / naturalWidth);
  const width = Math.round(naturalWidth * scale);
  const height = Math.round(naturalHeight * scale);
  return {
    id: createElementId('image'),
    type: 'image',
    name: 'Gambar',
    ...placeAtCenter(page, width, height),
    width,
    height,
    rotation: 0,
    src,
  };
}
