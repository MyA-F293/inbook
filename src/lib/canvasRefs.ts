import type Konva from 'konva';

/**
 * Registry node Konva aktif. Dipakai oleh Toolbar untuk ekspor
 * tanpa perlu mengoper ref lewat banyak komponen.
 */
export const canvasRefs: {
  stage: Konva.Stage | null;
  page: Konva.Group | null;
} = {
  stage: null,
  page: null,
};
