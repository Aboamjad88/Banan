import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { browseGrid, GRID_GAP, GRID_PADDING } from '../mobile/src/browseGrid.js';

test('two-column browse cards fit within the measured width, even on small phones', () => {
  for (const width of [320, 360, 375, 390, 393, 414, 430, 440, 768]) {
    const { columns, cardWidth } = browseGrid(width, 1);
    assert.equal(columns, 2);
    assert.ok(cardWidth > 100);
    assert.ok(cardWidth * columns + GRID_PADDING * 2 + GRID_GAP <= width);
  }
});
test('large accessibility fonts and especially narrow containers use a single bounded card', () => {
  for (const [width, scale] of [[280, 1], [390, 1.6], [440, 2]]) {
    const { columns, cardWidth } = browseGrid(width, scale);
    assert.equal(columns, 1);
    assert.equal(cardWidth, width - GRID_PADDING * 2);
  }
});
test('native cards and photo placeholders use explicit measured dimensions', () => {
  const source = readFileSync(new URL('../mobile/src/app/index.jsx', import.meta.url), 'utf8');
  assert.match(source, /onLayout=\{event => setMeasuredWidth\(event.nativeEvent.layout.width\)\}/);
  assert.match(source, /styles.card, \{ width: cardWidth \}/);
  assert.match(source, /styles.thumbnail, \{ height: size \}/);
  assert.match(source, /styles.placeholder, \{ height: size \}/);
  assert.doesNotMatch(source, /flexBasis: '48%'/);
});
