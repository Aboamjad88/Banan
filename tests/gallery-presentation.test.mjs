import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { galleryIndex, galleryIndexAtOffset } from '../mobile/src/galleryPresentation.js';

test('gallery navigation clamps to actual signed image count', () => {
  assert.equal(galleryIndex(-1, 4), 0);
  assert.equal(galleryIndex(2, 4), 2);
  assert.equal(galleryIndex(4, 4), 3);
  assert.equal(galleryIndex(3, 1), 0);
  assert.equal(galleryIndex(3, 0), 0);
  assert.equal(galleryIndex(NaN, 4), 0);
});
test('gallery paging handles overscroll and unmeasured widths', () => {
  assert.equal(galleryIndexAtOffset(630, 320, 4), 2);
  assert.equal(galleryIndexAtOffset(-100, 320, 4), 0);
  assert.equal(galleryIndexAtOffset(1800, 320, 4), 3);
  assert.equal(galleryIndexAtOffset(300, 0, 4), 0);
  assert.equal(galleryIndexAtOffset(Infinity, 320, 4), 0);
});
test('gallery viewer is dismissible, focus scoped, and shares private signed photo URLs', () => {
  const source = readFileSync(new URL('../mobile/src/app/listings/[id].jsx', import.meta.url), 'utf8');
  assert.match(source, /useFocusEffect\(useCallback\(\(\) => \(\) => setExpanded\(false\)/);
  assert.match(source, /<Modal visible=\{expanded\}.*onRequestClose/);
  assert.match(source, /accessibilityViewIsModal/);
  assert.match(source, /accessibilityState=\{\{ selected: selected === index \}\}/);
  assert.match(source, /source=\{\{ uri: currentUrl, cache: 'reload' \}\}/);
  assert.match(source, /const currentUrl = urls\[selected\]/);
});
