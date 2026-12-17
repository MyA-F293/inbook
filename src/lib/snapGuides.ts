import type { CanvasElement, DocumentPage } from '@/types/document';
import { B5_BPS_MARGINS } from '@/types/document';

export interface SnapGuideLine {
  orientation: 'V' | 'H';
  position: number;
}

export interface SnapResult {
  x: number;
  y: number;
  guides: SnapGuideLine[];
}

const SNAP_THRESHOLD = 5;

/**
 * Menghitung snap koordinat X/Y terhadap tepi margin, titik tengah halaman,
 * dan tepi/tengah elemen saudara tanpa memicu update React state saat drag.
 */
export function computeSnap(
  target: { id: string; x: number; y: number; width: number; height: number },
  page: DocumentPage,
): SnapResult {
  const margins = page.margins ?? B5_BPS_MARGINS;
  const verticalStops: number[] = [
    0,
    margins.left,
    page.width / 2,
    page.width - margins.right,
    page.width,
  ];
  const horizontalStops: number[] = [
    0,
    margins.top,
    page.height / 2,
    page.height - margins.bottom,
    page.height,
  ];

  for (const el of page.elements) {
    if (el.id === target.id) continue;
    verticalStops.push(el.x, el.x + el.width / 2, el.x + el.width);
    horizontalStops.push(el.y, el.y + el.height / 2, el.y + el.height);
  }

  let bestX = target.x;
  let bestXDiff = SNAP_THRESHOLD + 1;
  let guideX: number | null = null;

  const targetXEdges = [
    { offset: 0, value: target.x },
    { offset: target.width / 2, value: target.x + target.width / 2 },
    { offset: target.width, value: target.x + target.width },
  ];

  for (const stop of verticalStops) {
    for (const edge of targetXEdges) {
      const diff = Math.abs(stop - edge.value);
      if (diff <= SNAP_THRESHOLD && diff < bestXDiff) {
        bestXDiff = diff;
        bestX = stop - edge.offset;
        guideX = stop;
      }
    }
  }

  let bestY = target.y;
  let bestYDiff = SNAP_THRESHOLD + 1;
  let guideY: number | null = null;

  const targetYEdges = [
    { offset: 0, value: target.y },
    { offset: target.height / 2, value: target.y + target.height / 2 },
    { offset: target.height, value: target.y + target.height },
  ];

  for (const stop of horizontalStops) {
    for (const edge of targetYEdges) {
      const diff = Math.abs(stop - edge.value);
      if (diff <= SNAP_THRESHOLD && diff < bestYDiff) {
        bestYDiff = diff;
        bestY = stop - edge.offset;
        guideY = stop;
      }
    }
  }

  const guides: SnapGuideLine[] = [];
  if (guideX !== null) guides.push({ orientation: 'V', position: guideX });
  if (guideY !== null) guides.push({ orientation: 'H', position: guideY });

  return { x: bestX, y: bestY, guides };
}

export function getElementBounds(element: CanvasElement) {
  return {
    id: element.id,
    x: element.x,
    y: element.y,
    width: element.width,
    height: element.height,
  };
}
