import test from 'node:test';
import assert from 'node:assert/strict';
import type { BookPage } from '@/types/book';
import { collectTocEntries } from './tocEntries';

const makePage = (overrides: Partial<BookPage>): BookPage => ({
  id: 'page-1',
  pageIndex: 0,
  masterId: 'master-body',
  numberingStyle: 'arabic',
  displayPageNumber: '1',
  label: 'Halaman 1',
  localElements: [],
  ...overrides,
});

test('collectTocEntries skips generated Daftar Isi and Daftar Tabel pages to prevent self-indexing', () => {
  const pages: BookPage[] = [
    makePage({
      id: 'book-page-toc',
      pageIndex: 0,
      displayPageNumber: 'ii',
      label: 'Daftar Isi',
      localElements: [
        {
          id: 'toc-title-1',
          type: 'text',
          name: 'DAFTAR ISI',
          x: 62,
          y: 70,
          width: 375,
          height: 22,
          rotation: 0,
          text: 'DAFTAR ISI',
          fontSize: 15,
          fontFamily: 'Myriad Pro',
          fill: '#111827',
          align: 'center',
          lineHeight: 1.2,
          semanticRole: 'heading',
        },
      ],
    }),
    makePage({
      id: 'book-page-list-tables',
      pageIndex: 1,
      displayPageNumber: 'iii',
      label: 'Daftar Tabel',
      localElements: [
        {
          id: 'toc-title-2',
          type: 'text',
          name: 'DAFTAR TABEL',
          x: 62,
          y: 70,
          width: 375,
          height: 22,
          rotation: 0,
          text: 'DAFTAR TABEL',
          fontSize: 15,
          fontFamily: 'Myriad Pro',
          fill: '#111827',
          align: 'center',
          lineHeight: 1.2,
          semanticRole: 'heading',
        },
      ],
    }),
    makePage({
      id: 'book-page-body-1',
      pageIndex: 2,
      displayPageNumber: '1',
      label: 'Bab I',
      localElements: [
        {
          id: 'sub-1',
          type: 'text',
          name: 'Subbab',
          x: 62,
          y: 80,
          width: 375,
          height: 30,
          rotation: 0,
          text: '1.1 GEOGRAFI',
          fontSize: 11,
          fontFamily: 'Myriad Pro',
          fill: '#111827',
          align: 'left',
          lineHeight: 1.25,
          semanticRole: 'subchapter-title',
          subchapterNumber: '1.1',
          subchapterTitleId: 'GEOGRAFI',
          subchapterTitleEn: 'GEOGRAPHY',
        },
      ],
    }),
  ];

  const entries = collectTocEntries(pages, 'toc');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].left, '1.1  GEOGRAFI');
  assert.equal(entries[0].sub, 'GEOGRAPHY');
  assert.equal(entries[0].folio, '1');
});
