import type { TextElement } from '../types/document';

export const parseSubchapterText = (element: TextElement) => {
  const match = element.text.match(/^(\d+(?:\.\d+)*)\s*(.+)$/);
  return {
    number:
      element.subchapterNumber ??
      match?.[1] ??
      '',
    titleId:
      element.subchapterTitleId ??
      match?.[2] ??
      '',
    titleEn: element.subchapterTitleEn ?? '',
  };
};

export const formatSubchapterText = (
  number: string,
  titleId: string,
) => `${number} ${titleId}`.trim();
