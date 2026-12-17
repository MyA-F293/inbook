/**
 * Pure PDF text layout & page-range math utilities (decoupled from browser/Canvas/PDF.js
 * for fast deterministic unit testing).
 */

/**
 * Mengurai string rentang halaman seperti "1-5, 9, 12-15" menjadi daftar nomor halaman 1-based unik & terurut.
 */
export function parsePageRange(input: string, maxPages: number): number[] {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed || trimmed === 'all' || trimmed === 'semua') {
    return Array.from({ length: maxPages }, (_, idx) => idx + 1);
  }
  const picked = new Set<number>();
  const parts = trimmed.split(/[,;]+/);
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    const rangeMatch = part.match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if (rangeMatch) {
      const start = Math.max(1, Math.min(maxPages, Number(rangeMatch[1])));
      const end = Math.max(1, Math.min(maxPages, Number(rangeMatch[2])));
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      for (let p = lo; p <= hi; p += 1) picked.add(p);
      continue;
    }
    const single = Number(part);
    if (Number.isInteger(single) && single >= 1 && single <= maxPages) {
      picked.add(single);
    }
  }
  return Array.from(picked).sort((a, b) => a - b);
}

/**
 * Menghitung skala horizontal (`horizontalScale`) agar teks fallback browser tepat
 * mencocokkan lebar rentang PDF asli tanpa mengecilkan tinggi huruf dan tanpa
 * pernah menabrak tetangga kanan pada baris yang sama.
 */
export function computeHorizontalTextScale(params: {
  textLength: number;
  pdfSpanWidth: number;
  browserWidth: number;
  calibratedFontScale: number;
  hasRightNeighbor: boolean;
  hardLimit: number;
}): number {
  const {
    textLength,
    pdfSpanWidth,
    browserWidth,
    calibratedFontScale,
    hasRightNeighbor,
    hardLimit,
  } = params;
  if (browserWidth <= 0.5) return 1;

  // Untuk teks pendek (1-3 karakter seperti angka kolom tunggal), pakai kalibrasi font halaman agar stabil
  const rawScale =
    textLength >= 4 ? pdfSpanWidth / browserWidth : calibratedFontScale;

  let scale = Math.max(0.6, Math.min(1.12, rawScale));

  // Pastikan ujung kanan teks tidak pernah menabrak elemen sebelah kanan (mis. transisi bilingual "Tebing/Satellite")
  if (hasRightNeighbor && browserWidth * scale > hardLimit && hardLimit > 4) {
    const safeCap = Math.max(0.54, (hardLimit - 0.5) / browserWidth);
    scale = Math.min(scale, safeCap);
  }

  return Math.round(scale * 1000) / 1000;
}
