import assert from 'node:assert/strict';
import test from 'node:test';
import type { BookPage, StatisticalTableBlock } from '../types/book';
import type { TableElement } from '../types/document';
import { planApiTableSync } from './syncAllTablesPlan';

function makeTableBlock(
  overrides: Partial<StatisticalTableBlock> = {},
): StatisticalTableBlock {
  return {
    id: overrides.id ?? 'tbl-1',
    datasetId: overrides.datasetId ?? 0,
    datasetType: overrides.datasetType,
    isPlaceholder: overrides.isPlaceholder,
    tableNumber: '1.1',
    titleId: 'Tabel Uji',
    titleEn: 'Test Table',
    notesId: '',
    notesEn: '',
    sourceId: '',
    sourceEn: '',
    columns: [],
    rows: [],
    layoutConfig: {
      maxRowsPerPage: 20,
      maxColsPerPage: 8,
      headerBg: '#f97316',
      headerTextColor: '#ffffff',
      zebraBg: '#fff7ed',
      fontSize: 8.5,
      formatIndonesianNumber: true,
    },
  };
}

function makeTableElement(
  id: string,
  table: StatisticalTableBlock,
): TableElement {
  return {
    id,
    type: 'table',
    name: 'Tabel',
    x: 56,
    y: 72,
    width: 387,
    height: 240,
    rotation: 0,
    table,
    slice: { rowStart: 0, rowEnd: 0, columnStart: 0, columnEnd: 0 },
    continuationIndex: 0,
    continuationCount: 1,
  };
}

function makePage(
  id: string,
  elements: BookPage['localElements'] = [],
): BookPage {
  return {
    id,
    pageIndex: 0,
    masterId: 'master-body',
    numberingStyle: 'arabic',
    displayPageNumber: '1',
    label: id,
    localElements: elements,
  };
}

test('planApiTableSync returns empty boundTables and null placeholder when book has no tables', () => {
  const pages = [makePage('p1'), makePage('p2')];
  const plan = planApiTableSync(pages, 'p1');
  assert.equal(plan.boundTables.length, 0);
  assert.equal(plan.placeholderTarget, null);
});

test('planApiTableSync prioritizes placeholder on active page over earlier pages', () => {
  const placeholder1 = makeTableElement(
    'el-ph-1',
    makeTableBlock({ id: 'tbl-ph-1', datasetId: 0, isPlaceholder: true }),
  );
  const placeholder2 = makeTableElement(
    'el-ph-2',
    makeTableBlock({ id: 'tbl-ph-2', datasetId: 0, isPlaceholder: true }),
  );
  const pages = [
    makePage('p1', [placeholder1]),
    makePage('p2', [placeholder2]),
  ];

  const planOnP2 = planApiTableSync(pages, 'p2');
  assert.equal(planOnP2.boundTables.length, 0);
  assert.deepEqual(planOnP2.placeholderTarget, {
    pageId: 'p2',
    elementId: 'el-ph-2',
  });

  const planOnOther = planApiTableSync(pages, 'p999');
  assert.deepEqual(planOnOther.placeholderTarget, {
    pageId: 'p1',
    elementId: 'el-ph-1',
  });
});

test('planApiTableSync deduplicates multi-page API table fragments and excludes CSV tables (datasetId = 0)', () => {
  const apiTable = makeTableBlock({
    id: 'tbl-api-366',
    datasetId: 366,
    datasetType: 'bda',
    isPlaceholder: false,
  });
  const csvTable = makeTableBlock({
    id: 'tbl-csv-1',
    datasetId: 0,
    isPlaceholder: false,
  });

  const pages = [
    makePage('p1', [makeTableElement('el-csv', csvTable)]),
    makePage('p2', [makeTableElement('el-api-part1', apiTable)]),
    makePage('p3', [makeTableElement('el-api-part2', apiTable)]),
  ];

  const plan = planApiTableSync(pages, 'p1');
  assert.equal(plan.boundTables.length, 1);
  assert.equal(plan.boundTables[0].table.datasetId, 366);
  assert.equal(plan.boundTables[0].table.datasetType, 'bda');
  assert.equal(plan.boundTables[0].elementId, 'el-api-part1');
});
