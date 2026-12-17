import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHorizontalTextScale,
  parsePageRange,
} from './pdfTextLayout';

test('parsePageRange parses ranges, singles, reversed ranges, and all', () => {
  assert.deepEqual(parsePageRange('1-3, 7, 5-4', 10), [1, 2, 3, 4, 5, 7]);
  assert.deepEqual(parsePageRange('semua', 4), [1, 2, 3, 4]);
  assert.deepEqual(parsePageRange('all', 3), [1, 2, 3]);
  assert.deepEqual(parsePageRange('0, 99, 2', 5), [2]);
});

test('computeHorizontalTextScale fits MyriadPro-Cond footnote cleanly without colliding with right neighbor', () => {
  // Real BPS Table 1.1.4 footnote: "Data citra satelit ... Tebing/" (302.7pt PDF width, 445pt browser width)
  // followed immediately by "Satellite" at x = 412.1 (hardLimit = 302.1pt)
  const scale = computeHorizontalTextScale({
    textLength: 104,
    pdfSpanWidth: 302.7,
    browserWidth: 445,
    calibratedFontScale: 0.72,
    hasRightNeighbor: true,
    hardLimit: 302.1,
  });
  assert.ok(scale >= 0.6 && scale <= 0.7, `expected condensed scale, got ${scale}`);
  assert.ok(
    445 * scale <= 302.1,
    `rendered width ${445 * scale} must not exceed right neighbor limit 302.1`,
  );
});

test('computeHorizontalTextScale uses calibrated font scale for short 1-3 char numbers', () => {
  const scale = computeHorizontalTextScale({
    textLength: 2,
    pdfSpanWidth: 12,
    browserWidth: 8,
    calibratedFontScale: 0.85,
    hasRightNeighbor: false,
    hardLimit: 200,
  });
  assert.equal(scale, 0.85);
});

test('computeHorizontalTextScale caps scale strictly below hardLimit when neighbor is tight', () => {
  const scale = computeHorizontalTextScale({
    textLength: 40,
    pdfSpanWidth: 160,
    browserWidth: 240,
    calibratedFontScale: 0.75,
    hasRightNeighbor: true,
    hardLimit: 150,
  });
  assert.ok(
    240 * scale <= 150,
    `rendered width ${240 * scale} must fit within hardLimit 150`,
  );
});
