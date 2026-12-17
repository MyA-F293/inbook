import type Konva from 'konva';
import type { DocumentPage } from '../types/document';

/**
 * Mengambil snapshot area halaman saja (tanpa workspace),
 * dengan mengembalikan transform group ke kondisi semula setelahnya.
 */
export function capturePageImage(
  pageGroup: Konva.Group,
  page: Pick<DocumentPage, 'width' | 'height'>,
  pixelRatio = 3,
): string {
  const prevPosition = pageGroup.position();
  const prevScale = pageGroup.scale();

  pageGroup.position({ x: 0, y: 0 });
  pageGroup.scale({ x: 1, y: 1 });
  pageGroup.getLayer()?.batchDraw();

  const dataURL = pageGroup.toDataURL({
    x: 0,
    y: 0,
    width: page.width,
    height: page.height,
    pixelRatio,
  });

  pageGroup.position(prevPosition);
  pageGroup.scale(prevScale);
  pageGroup.getLayer()?.batchDraw();

  return dataURL;
}

export function dataURLToBlob(dataURL: string): Blob | null {
  const commaIdx = dataURL.indexOf(',');
  if (commaIdx < 0) return null;
  const header = dataURL.slice(0, commaIdx);
  const body = dataURL.slice(commaIdx + 1);
  const mimeMatch = header.match(/data:([^;]+)/i);
  const mime = mimeMatch?.[1] || 'application/octet-stream';
  if (header.includes(';base64')) {
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  }
  return new Blob([decodeURIComponent(body)], { type: mime });
}

export function downloadDataURL(dataURL: string, filename: string) {
  const blob = dataURLToBlob(dataURL);
  const href = blob ? URL.createObjectURL(blob) : dataURL;
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  if (blob) {
    window.setTimeout(() => URL.revokeObjectURL(href), 1500);
  }
}

export async function exportPageAsPDF(
  dataURL: string,
  page: Pick<DocumentPage, 'width' | 'height'>,
  filename = 'inbook.pdf',
) {
  const { jsPDF } = await import('jspdf');
  const orientation = page.width > page.height ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    unit: 'pt',
    format: [page.width, page.height],
    orientation,
  });
  pdf.addImage(dataURL, 'PNG', 0, 0, page.width, page.height);
  pdf.save(filename);
}

export async function exportMultiPageAsPDF(
  images: Array<{ dataURL: string; width: number; height: number }>,
  filename = 'inbook-buku-b5.pdf',
) {
  if (images.length === 0) return;
  const { jsPDF } = await import('jspdf');
  const first = images[0];
  const pdf = new jsPDF({
    unit: 'pt',
    format: [first.width, first.height],
    orientation: first.width > first.height ? 'landscape' : 'portrait',
  });

  images.forEach((img, index) => {
    if (index > 0) {
      pdf.addPage(
        [img.width, img.height],
        img.width > img.height ? 'landscape' : 'portrait',
      );
    }
    pdf.addImage(img.dataURL, 'PNG', 0, 0, img.width, img.height);
  });

  pdf.save(filename);
}
