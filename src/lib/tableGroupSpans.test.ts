import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTableGroupSpans } from './tableGroupSpans';

test('buildTableGroupSpans merges adjacent bilingual group headers and deduplicates identical EN', () => {
  const spans = buildTableGroupSpans([
    { groupTitleId: undefined, groupTitleEn: undefined },
    { groupTitleId: 'Jenis Kelamin', groupTitleEn: 'Sex' },
    { groupTitleId: 'Jenis Kelamin', groupTitleEn: 'Sex' },
    { groupTitleId: 'Total', groupTitleEn: 'Total' },
  ]);

  assert.deepEqual(spans, [
    { start: 1, end: 3, titleId: 'Jenis Kelamin', titleEn: 'Sex' },
    { start: 3, end: 4, titleId: 'Total', titleEn: '' },
  ]);
});
