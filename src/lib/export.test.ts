import assert from 'node:assert/strict';
import test from 'node:test';
import { dataURLToBlob } from './export';

test('dataURLToBlob decodes base64 PNG data URLs accurately', async () => {
  const sample = 'data:image/png;base64,iVBORw0KGgo=';
  const blob = dataURLToBlob(sample);
  assert.ok(blob);
  assert.equal(blob.type, 'image/png');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  // PNG magic header bytes: 137 80 78 71 13 10 26 10
  assert.deepEqual(Array.from(bytes), [137, 80, 78, 71, 13, 10, 26, 10]);
});

test('dataURLToBlob handles plain percent-encoded data URLs and rejects invalid input', async () => {
  const textBlob = dataURLToBlob('data:text/plain,Halo%20BPS');
  assert.ok(textBlob);
  assert.equal(textBlob.type, 'text/plain');
  assert.equal(await textBlob.text(), 'Halo BPS');
  assert.equal(dataURLToBlob('not-a-data-url'), null);
});
