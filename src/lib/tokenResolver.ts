import type { BookPage } from '@/types/book';
import type { CanvasElement, ProjectSettings } from '@/types/document';

export function buildTokenValues(
  settings: ProjectSettings,
  bookPage?: BookPage,
): Record<string, string> {
  return {
    folio: bookPage?.displayPageNumber ?? '',
    bab: bookPage?.chapterTitleId ?? bookPage?.chapterId ?? '',
    chapter_name_en: bookPage?.chapterTitleEn ?? '',
    book_title_id: settings.titleId,
    book_title_en: settings.titleEn,
    region_name: settings.regionName,
    region_name_en: settings.regionNameEn,
    year: settings.year,
    volume: settings.volume,
    catalog_number: settings.catalogNumber,
    issn: settings.issn,
    publication_number: settings.publicationNumber,
    publisher_id: settings.publisherId,
    publisher_en: settings.publisherEn,
  };
}

export function interpolateTokens(
  text: string,
  values: Record<string, string>,
): string {
  if (!text.includes('{{')) return text;
  return text.replace(/\{\{([a-z0-9_]+)\}\}/gi, (token, key: string) => {
    const normalized = key.toLowerCase();
    return Object.prototype.hasOwnProperty.call(values, normalized)
      ? values[normalized]
      : token;
  });
}

export function resolveElementsTokens(
  elements: CanvasElement[],
  settings: ProjectSettings,
  bookPage?: BookPage,
): CanvasElement[] {
  const values = buildTokenValues(settings, bookPage);
  return elements.map((element) => {
    if (element.type !== 'text') return element;
    const resolved = interpolateTokens(element.text, values);
    if (resolved === element.text) return element;
    return { ...element, text: resolved };
  });
}
